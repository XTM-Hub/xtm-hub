import express from 'express';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logApp } from '../utils/app-logger.util';
import { errorHandlerMiddleware } from './error-handler.middleware';

const LOOPBACK_IP = '127.0.0.1';
const SECRET_IN_BODY = 'p4ssw0rd-in-variables';

describe('errorHandlerMiddleware', () => {
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '1kb' }));
    app.post('/ok', (_req, res) => {
      res.json({ ok: true });
    });
    app.post('/boom', () => {
      throw new Error('secret internal detail');
    });
    app.post('/partial', (_req, res) => {
      res.write('partial');
      throw new Error('late failure');
    });
    app.use(errorHandlerMiddleware);
    server = app.listen(0, LOOPBACK_IP);
    await once(server, 'listening');
    baseUrl = `http://${LOOPBACK_IP}:${(server.address() as AddressInfo).port}`;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    server.close();
  });

  const post = (path: string, body: string) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

  it('should answer a malformed JSON body with a generic JSON error and no stack trace', async () => {
    // Given a body cut in the middle, holding a secret
    const warn = vi.spyOn(logApp, 'warn').mockImplementation(() => {});

    // When
    const res = await post(
      '/ok',
      `{"variables":{"password":"${SECRET_IN_BODY}"`
    );

    // Then
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(res.headers.get('x-powered-by')).toBeNull();
    expect(await res.json()).toEqual({
      errors: [{ message: 'Bad request', extensions: { code: 'BAD_REQUEST' } }],
    });
    expect(warn).toHaveBeenCalledWith('[HTTP] Request rejected', {
      status: 400,
      type: 'entity.parse.failed',
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain(SECRET_IN_BODY);
  });

  it('should keep the status of another client error, with the same generic body', async () => {
    // Given a body over the parser limit
    vi.spyOn(logApp, 'warn').mockImplementation(() => {});

    // When
    const res = await post('/ok', JSON.stringify({ query: 'x'.repeat(2048) }));

    // Then
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({
      errors: [{ message: 'Bad request', extensions: { code: 'BAD_REQUEST' } }],
    });
  });

  it('should hide the message of an unexpected error and log it', async () => {
    // Given a route that throws
    const error = vi.spyOn(logApp, 'error').mockImplementation(() => {});

    // When
    const res = await post('/boom', '{}');

    // Then
    expect(res.status).toBe(500);
    const body = await res.text();
    expect(body).not.toContain('secret internal detail');
    expect(JSON.parse(body)).toEqual({
      errors: [
        {
          message: 'Internal server error',
          extensions: { code: 'UNKNOWN_ERROR' },
        },
      ],
    });
    expect(error).toHaveBeenCalledOnce();
  });

  it('should only close a response that has already started', async () => {
    // Given a route that fails after writing part of its body
    const error = vi.spyOn(logApp, 'error').mockImplementation(() => {});

    // When the request is made and its body read
    const outcome = await post('/partial', '{}')
      .then((res) => res.text())
      .then(
        () => 'completed',
        () => 'aborted'
      );

    // Then the connection is cut, whether before or after the headers arrive, and the handler logs nothing
    expect(outcome).toBe('aborted');
    expect(error).not.toHaveBeenCalled();
  });
});
