import type { CookieOptions } from 'express';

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

// A host-locked cookie can only be overwritten, hence cleared, by a Set-Cookie that satisfies the same rules.
// A name that is not host-locked is cleared with the defaults, as it is set.
export const getSessionCookieClearOptions = (
  resolvedName: string
): CookieOptions =>
  resolvedName.startsWith(HOST_PREFIX) ? { path: '/', secure: true } : {};
