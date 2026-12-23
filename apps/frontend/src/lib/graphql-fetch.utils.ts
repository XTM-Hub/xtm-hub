import { isDevelopment } from '@/lib/utils';
import type { TypedDocumentString } from '@graphql/generated';

type Variables = Record<string, unknown>;

/** A generated document, or the plain text of one. The generated documents are `TypedDocumentString` objects. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type GraphqlDocument = string | TypedDocumentString<any, any>;

/**
 * The text of a document: what goes over the wire, and what the helpers below read. A generated document is a
 * `TypedDocumentString` object, so this hands them the primitive string.
 */
export const documentToString = (document: GraphqlDocument): string =>
  document.toString();

export const SENSITIVE_FIELD_KEYS = new Set([
  'password',
  'token',
  'secret',
  'apiKey',
  'api_key',
  'accessToken',
  'refreshToken',
  'access_token',
  'refresh_token',
]);

export function scrubSensitiveVariables(variables: Variables): Variables {
  if (!variables || typeof variables !== 'object') return variables;
  return Object.fromEntries(
    Object.entries(variables).map(([key, value]) => {
      if (SENSITIVE_FIELD_KEYS.has(key)) return [key, '[HIDDEN]'];
      if (Array.isArray(value)) {
        return [
          key,
          value.map((item) =>
            item !== null && typeof item === 'object'
              ? scrubSensitiveVariables(item as Variables)
              : item
          ),
        ];
      }
      if (value !== null && typeof value === 'object')
        return [key, scrubSensitiveVariables(value as Variables)];
      return [key, value];
    })
  );
}

export function buildCookieHeader(
  cookieList?: { name: string; value: string }[]
): string | undefined {
  if (!cookieList?.length) return undefined;
  return cookieList.map((ck) => `${ck.name}=${ck.value}`).join('; ');
}

// The API's answer for a record that does not exist or that the caller cannot see. Copied from apps/backend/src, since
// the frontend image is built from apps/frontend alone
export const NOT_FOUND_ERROR_CODE = 'NOT_FOUND';

// An IPv4 or IPv6 address (IPv4-mapped included) and nothing else: the value ends up in a header of the API call
const IP_ADDRESS = /^[0-9a-f:.]{2,45}$/i;

/**
 * The address of the visitor, from the `X-Forwarded-For` the ingress sent to this server: its last entry, the one the
 * ingress wrote itself. The entries before it were written by the visitor or by a proxy upstream, and are left out so
 * a forged value never reaches the API. Undefined when there is none, or when it is not an IP address.
 */
export function extractClientAddress(
  forwardedFor: string | null | undefined
): string | undefined {
  const address = forwardedFor?.split(',').at(-1)?.trim();
  return address && IP_ADDRESS.test(address) ? address : undefined;
}

export class UnauthenticatedError extends Error {
  constructor() {
    super('UNAUTHENTICATED');
    this.name = 'UnauthenticatedError';
  }
}

/** Keeps the API's `extensions.code`, when it sends one, beside its message. */
export class GraphqlRequestError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'GraphqlRequestError';
    this.code = code;
  }
}

export type GraphqlErrorLike = {
  message: string;
  extensions?: { code?: string };
};

/**
 * Throws UnauthenticatedError on an UNAUTHENTICATED error code, otherwise
 * throws a GraphqlRequestError with the first error's message and code.
 */
export function throwOnGraphqlErrors(errors?: GraphqlErrorLike[]): void {
  if (!Array.isArray(errors) || errors.length === 0) return;

  const unauthenticatedError = errors.find(
    (graphqlError) => graphqlError.extensions?.code === 'UNAUTHENTICATED'
  );
  if (unauthenticatedError) {
    throw new UnauthenticatedError();
  }

  const [firstError] = errors;
  throw new GraphqlRequestError(
    firstError?.message ?? 'GraphQL request failed',
    firstError?.extensions?.code
  );
}

export function prepareUri(uri: string | undefined): string {
  if (uri) {
    return uri.endsWith('/') ? uri : uri + '/';
  }
  return 'http://localhost:4002/';
}

type FetchCacheOptions = {
  cache?: RequestCache;
  next?: { revalidate?: number | false; tags?: string[] };
};

/**
 * Returns a copy of `options` with `no-store` forced in development so devs
 * always see fresh data, and without `next.revalidate` when the cache ends up
 * as `no-store` (Next.js throws if both are set). `options` is left untouched.
 */
export function resolveActiveCacheConfig<TOptions extends FetchCacheOptions>(
  options: TOptions
): TOptions {
  const cache = isDevelopment() ? 'no-store' : options.cache;

  if (cache !== 'no-store' || options.next?.revalidate === undefined) {
    return { ...options, cache };
  }

  const { revalidate: _revalidate, ...next } = options.next;
  return { ...options, cache, next };
}

export function extractOperationType(query: string): string {
  return (
    query
      .trim()
      .match(/^(query|mutation|subscription)/i)?.[1]
      ?.toUpperCase() || 'QUERY'
  );
}

/** The operation's name, or undefined for an anonymous operation or a document that starts otherwise. */
export function findOperationName(query: string): string | undefined {
  return query.trim().match(/^(?:query|mutation|subscription)\s+(\w+)/)?.[1];
}

export function extractOperationName(query: string): string {
  return findOperationName(query) ?? 'Anonymous';
}
