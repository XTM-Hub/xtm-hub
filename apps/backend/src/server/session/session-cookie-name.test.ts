import express from 'express';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import portalConfig from '../../config';
import {
  getSessionCookieClearOptions,
  getSessionCookieName,
  isHostLockedWithoutTrustedProxy,
  resolveSessionCookieName,
} from './session-cookie-name';

const NAME = 'cloud-portal';
const HOST_LOCKED_NAME = `__Host-${NAME}`;

describe('resolveSessionCookieName', () => {
  it('should keep the configured name in the development environment', () => {
    expect(resolveSessionCookieName(NAME, 'development')).toBe(NAME);
  });

  it.each(['staging', 'production'])(
    'should prefix the configured name with __Host- in the %s environment',
    (environment) => {
      expect(resolveSessionCookieName(NAME, environment)).toBe(
        HOST_LOCKED_NAME
      );
    }
  );

  it('should not double an existing __Host- prefix', () => {
    expect(resolveSessionCookieName(HOST_LOCKED_NAME, 'production')).toBe(
      HOST_LOCKED_NAME
    );
  });
});

describe('getSessionCookieName', () => {
  const originalEnvironment = portalConfig.environment;

  afterEach(() => {
    portalConfig.environment = originalEnvironment;
  });

  it('should keep the configured name in the development environment', () => {
    portalConfig.environment = 'development';

    expect(getSessionCookieName()).toBe(portalConfig.session.name);
  });

  it('should resolve the configured name for a non-development environment', () => {
    portalConfig.environment = 'production';

    expect(getSessionCookieName()).toBe(
      resolveSessionCookieName(portalConfig.session.name, 'production')
    );
    expect(getSessionCookieName()).toMatch(/^__Host-/);
  });
});

describe('getSessionCookieClearOptions', () => {
  it('should clear a host-locked cookie with Secure and Path=/', () => {
    expect(getSessionCookieClearOptions(HOST_LOCKED_NAME)).toEqual({
      path: '/',
      secure: true,
    });
  });

  it('should clear a name that is not host-locked with the defaults', () => {
    expect(getSessionCookieClearOptions(NAME)).toEqual({});
  });
});

describe('clearing the session cookie', () => {
  const clearCookieHeader = async (name: string) => {
    const app = express();
    app.get('/logout', (_req, res) => {
      res.clearCookie(name, getSessionCookieClearOptions(name));
      res.sendStatus(204);
    });
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    try {
      const response = await fetch(`http://127.0.0.1:${port}/logout`);
      return response.headers.getSetCookie()[0];
    } finally {
      server.closeAllConnections();
      server.close();
    }
  };

  it('should expire the host-locked cookie with Secure, Path=/ and no Domain', async () => {
    const header = await clearCookieHeader(HOST_LOCKED_NAME);

    expect(header).toContain(`${HOST_LOCKED_NAME}=;`);
    expect(header).toContain('Path=/');
    expect(header).toContain('Secure');
    expect(header).toContain('Expires=Thu, 01 Jan 1970');
    expect(header).not.toContain('Domain');
  });
});

describe('isHostLockedWithoutTrustedProxy', () => {
  it.each([
    { name: HOST_LOCKED_NAME, trustProxy: false, expected: true },
    { name: HOST_LOCKED_NAME, trustProxy: 1, expected: false },
    { name: HOST_LOCKED_NAME, trustProxy: ['loopback'], expected: false },
    { name: NAME, trustProxy: false, expected: false },
  ])(
    'should be $expected for $name with trust_proxy $trustProxy',
    ({ name, trustProxy, expected }) => {
      expect(isHostLockedWithoutTrustedProxy(name, trustProxy)).toBe(expected);
    }
  );
});
