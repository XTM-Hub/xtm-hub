import { ServerResponse } from 'node:http';

// Headers Next.js sets on the response it sends to the client, but that only describe its internals.
// x-middleware-rewrite: when the proxy rewrites a request to the backend (see graphql-request.util.ts), Next.js copies
// the rewrite target, the internal backend address, to the client response before relaying the request. It does this
// after the proxy has run and never reads the header back, so the proxy cannot remove it but the response can drop it.
// x-nextjs-rewrite: the same target, added when the request carries x-nextjs-data.
const INTERNAL_RESPONSE_HEADERS: ReadonlySet<string> = new Set([
  'x-middleware-rewrite',
  'x-nextjs-rewrite',
]);

const INSTALLED = Symbol.for('xtm-hub.hide-internal-response-headers');

type ResponsePrototype = ServerResponse & { [INSTALLED]?: true };

// Makes every response built from this prototype ignore the internal headers. Idempotent.
export const hideInternalResponseHeaders = (prototype: ResponsePrototype) => {
  if (prototype[INSTALLED]) {
    return;
  }
  const setHeader = prototype.setHeader;
  prototype.setHeader = function (
    this: ServerResponse,
    name: string,
    value: number | string | readonly string[]
  ) {
    if (INTERNAL_RESPONSE_HEADERS.has(name.toLowerCase())) {
      return this;
    }
    return setHeader.call(this, name, value);
  };
  prototype[INSTALLED] = true;
};

// Called from instrumentation.ts when the Next.js server starts. The Edge runtime has no Node.js response to patch.
export const registerInternalResponseHeadersFilter = (
  runtime = process.env.NEXT_RUNTIME
) => {
  if (runtime !== 'nodejs') {
    return false;
  }
  hideInternalResponseHeaders(ServerResponse.prototype);
  return true;
};
