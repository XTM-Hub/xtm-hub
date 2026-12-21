import type { CookieOptions } from 'express';
import portalConfig from '../../config';

const HOST_PREFIX = '__Host-';
const DEVELOPMENT_ENVIRONMENT = 'development';

// Outside development the session cookie is host-locked: with the `__Host-` prefix a browser only accepts it over
// https, with Secure, Path=/ and no Domain, so it can only be set by the exact host that serves the app. Development
// (local dev and CI) runs over plain http, where a prefixed cookie would be rejected, so the name stays as configured.
export const resolveSessionCookieName = (
  name: string,
  environment: string
): string => {
  if (environment === DEVELOPMENT_ENVIRONMENT || name.startsWith(HOST_PREFIX)) {
    return name;
  }
  return `${HOST_PREFIX}${name}`;
};

// A host-locked cookie needs Secure, and Express sets Secure from the protocol it sees. With trust_proxy false the API
// ignores X-Forwarded-Proto, so behind a proxy that terminates TLS the cookie is never Secure and the browser drops it.
export const isHostLockedWithoutTrustedProxy = (
  resolvedName: string,
  trustProxy: number | false | string[]
): boolean => resolvedName.startsWith(HOST_PREFIX) && trustProxy === false;

// The name the session cookie is set and cleared under, read from the configuration at call time so that the session
// middleware and the logout always agree.
export const getSessionCookieName = (): string =>
  resolveSessionCookieName(portalConfig.session.name, portalConfig.environment);

// A host-locked cookie can only be overwritten, hence cleared, by a Set-Cookie that satisfies the same rules.
// A name that is not host-locked is cleared with the defaults, as it is set.
export const getSessionCookieClearOptions = (
  resolvedName: string
): CookieOptions =>
  resolvedName.startsWith(HOST_PREFIX) ? { path: '/', secure: true } : {};
