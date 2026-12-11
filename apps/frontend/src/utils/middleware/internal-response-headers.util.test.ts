import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  hideInternalResponseHeaders,
  registerInternalResponseHeadersFilter,
} from './internal-response-headers.util';

const BACKEND_URL = 'http://10.0.0.12:4001/graphql-api';

// A subclass, so that the test never changes the http module of the test process
const buildResponse = () => {
  class TestResponse extends ServerResponse {}
  hideInternalResponseHeaders(TestResponse.prototype);
  return new TestResponse(new IncomingMessage(new Socket()));
};

describe('hideInternalResponseHeaders', () => {
  it.each(['x-middleware-rewrite', 'X-Middleware-Rewrite', 'x-nextjs-rewrite'])(
    'should drop %s, which carries the internal backend address',
    (name) => {
      // Given
      const response = buildResponse();

      // When
      const result = response.setHeader(name, BACKEND_URL);

      // Then
      expect(result).toBe(response);
      expect(response.hasHeader(name)).toBe(false);
    }
  );

  it('should keep every other header', () => {
    // Given
    const response = buildResponse();

    // When
    response.setHeader('content-type', 'application/json');
    response.setHeader('set-cookie', ['a=1', 'b=2']);

    // Then
    expect(response.getHeader('content-type')).toBe('application/json');
    expect(response.getHeader('set-cookie')).toEqual(['a=1', 'b=2']);
  });

  it('should install only once on the same prototype', () => {
    // Given a prototype already set up
    class TestResponse extends ServerResponse {}
    hideInternalResponseHeaders(TestResponse.prototype);
    const installed = TestResponse.prototype.setHeader;

    // When
    hideInternalResponseHeaders(TestResponse.prototype);

    // Then
    expect(TestResponse.prototype.setHeader).toBe(installed);
  });
});

describe('registerInternalResponseHeadersFilter', () => {
  const installedMarker = Symbol.for('xtm-hub.hide-internal-response-headers');
  const originalSetHeader = ServerResponse.prototype.setHeader;

  // The registration patches the real prototype: put it back so no other test runs against the patched one
  afterEach(() => {
    ServerResponse.prototype.setHeader = originalSetHeader;
    delete (ServerResponse.prototype as unknown as Record<symbol, unknown>)[
      installedMarker
    ];
  });

  it('should do nothing outside the Node.js runtime', () => {
    // Given the Edge runtime
    const setHeader = ServerResponse.prototype.setHeader;

    // When
    const registered = registerInternalResponseHeadersFilter('edge');

    // Then
    expect(registered).toBe(false);
    expect(ServerResponse.prototype.setHeader).toBe(setHeader);
  });

  it('should filter every Node.js response of the server', () => {
    // Given the Node.js runtime
    // When
    const registered = registerInternalResponseHeadersFilter('nodejs');

    // Then
    const response = new ServerResponse(new IncomingMessage(new Socket()));
    response.setHeader('x-middleware-rewrite', BACKEND_URL);
    expect(registered).toBe(true);
    expect(response.hasHeader('x-middleware-rewrite')).toBe(false);
  });
});
