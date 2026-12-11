import express from 'express';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { errorHandlerMiddleware } from './error-handler.middleware';

const LOOPBACK_IP = '127.0.0.1';

describe('errorHandlerMiddleware', () => {
  let server: Server;
  let baseUrl: string;

  beforeEach(async () => {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json());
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
    server.close();
  });

  const post = (body: string) =>
    fetch(`${baseUrl}/boom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });

  it('answers a malformed JSON body with a JSON 400 and no stack trace', async () => {
    const res = await post('{"query":');
    const text = await res.text();
    expect(res.status).toBe(400);
    expect(res.headers.get('content-type')).toContain('application/json');
    expect(text).not.toContain('SyntaxError');
    expect(text).not.toContain('node_modules');
    expect(res.headers.get('x-powered-by')).toBeNull();
  });

  it('hides the message of an unexpected error', async () => {
    const res = await post('{}');
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('secret internal detail');
  });

  it('leaves the response to Express when it has already started', async () => {
    const res = await fetch(`${baseUrl}/partial`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => undefined);
    // The connection is cut: the client never gets a JSON error body appended to the partial response
    const body = await res?.text().catch(() => '');
    expect(body).not.toContain('Internal server error');
  });
});
