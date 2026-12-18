import config from 'config';
import express from 'express';
import { Mock, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import portalConfig from '../../../config';
import { UserLoadUserBy } from '../../../model/user';
import * as UserSecurity from '../../../security/util/user';
import { resolveSessionCookieName } from '../../../server/session/session-cookie-name';
import { ServiceGroupApp } from '../../deployment/group/service-group.app';
import { UserDomain } from './user-domain/user.domain';
import { UserAuthApp } from './user.auth.app';

vi.mock('config', async (importOriginal) => {
  const mod = await importOriginal<{ default: typeof config }>();
  return {
    default: {
      get: vi.fn(mod.default.get.bind(mod.default)),
      has: mod.default.has.bind(mod.default),
    },
  };
});

vi.mock('./user-domain/user.domain', () => ({
  UserDomain: {
    loadUserBy: vi.fn(),
    updateUserAtLogin: vi.fn(),
  },
}));

vi.mock('../../deployment/group/service-group.app', () => ({
  ServiceGroupApp: {
    grantAccessAtLogin: vi.fn(),
  },
}));

vi.mock('../../../security/util/user', () => ({
  validatePassword: vi.fn(),
}));

const mockRes = { cookie: vi.fn() } as unknown as express.Response;

const mockUser = {
  id: 'user-id',
  email: 'user@company.com',
  salt: 'somesalt',
  password: 'somehash',
  selected_language: 'en',
  status: null,
} as UserLoadUserBy;

const SSO_ONLY_SETTINGS = [{ provider: 'oidc' }];
const LOCAL_SETTINGS = [{ provider: 'local' }, { provider: 'oidc' }];
const REGENERATE_ERROR = 'session store unavailable';

describe('usersAuthApp', () => {
  describe('login', () => {
    let mockReq: express.Request;

    beforeEach(() => {
      vi.resetAllMocks();
      mockReq = TestHelper.session.buildRequest();
    });

    describe('when local auth is not enabled (SSO-only config)', () => {
      it('should throw ForbiddenAccess regardless of credentials', async () => {
        (config.get as Mock).mockReturnValue(SSO_ONLY_SETTINGS);

        await expect(
          UserAuthApp.login(mockReq, mockRes, {
            email: 'user@company.com',
            password: '',
          })
        ).rejects.toThrow('Local authentication is not enabled');
      });

      it('should throw even if login_settings is empty', async () => {
        (config.get as Mock).mockReturnValue([]);

        await expect(
          UserAuthApp.login(mockReq, mockRes, {
            email: 'user@company.com',
            password: 'somepassword',
          })
        ).rejects.toThrow('Local authentication is not enabled');
      });
    });

    describe('when local auth is enabled', () => {
      beforeEach(() => {
        (config.get as Mock).mockReturnValue(LOCAL_SETTINGS);
      });

      it('should return the user when credentials are valid', async () => {
        vi.mocked(UserDomain.loadUserBy).mockResolvedValue(mockUser);
        vi.mocked(UserDomain.updateUserAtLogin).mockResolvedValue(mockUser);
        vi.mocked(UserSecurity.validatePassword).mockReturnValue(true);

        const result = await UserAuthApp.login(mockReq, mockRes, {
          email: 'user@company.com',
          password: 'correctpassword',
        });

        expect(result).toBe(mockUser);
        expect(mockReq.session).toMatchObject({ user: mockUser });
        expect(
          ServiceGroupApp.grantAccessAtLogin
        ).toHaveBeenCalledExactlyOnceWith(mockUser);
      });

      it.each`
        reason              | user        | passwordValid
        ${'user not found'} | ${null}     | ${false}
        ${'wrong password'} | ${mockUser} | ${false}
      `(
        'should return undefined and keep the pre-login session when $reason',
        async ({ user, passwordValid }) => {
          vi.mocked(UserDomain.loadUserBy).mockResolvedValue(user);
          vi.mocked(UserSecurity.validatePassword).mockReturnValue(
            passwordValid
          );
          const preLoginSessionId = mockReq.sessionID;

          const result = await UserAuthApp.login(mockReq, mockRes, {
            email: 'user@company.com',
            password: 'wrongpassword',
          });

          expect(result).toBeUndefined();
          expect(mockReq.sessionID).toBe(preLoginSessionId);
          expect(UserDomain.updateUserAtLogin).not.toHaveBeenCalled();
          expect(ServiceGroupApp.grantAccessAtLogin).not.toHaveBeenCalled();
        }
      );

      it('should sign the user into a new session id when credentials are valid', async () => {
        // Given
        vi.mocked(UserDomain.loadUserBy).mockResolvedValue(mockUser);
        vi.mocked(UserDomain.updateUserAtLogin).mockResolvedValue(mockUser);
        vi.mocked(UserSecurity.validatePassword).mockReturnValue(true);
        const preLoginSessionId = mockReq.sessionID;

        // When
        await UserAuthApp.login(mockReq, mockRes, {
          email: 'user@company.com',
          password: 'correctpassword',
        });

        // Then
        expect(mockReq.sessionID).not.toBe(preLoginSessionId);
        expect(mockReq.session).toMatchObject({ user: mockUser });
      });

      it('should reject without signing the user in when the session cannot be regenerated', async () => {
        // Given
        vi.mocked(UserDomain.loadUserBy).mockResolvedValue(mockUser);
        vi.mocked(UserDomain.updateUserAtLogin).mockResolvedValue(mockUser);
        vi.mocked(UserSecurity.validatePassword).mockReturnValue(true);
        const req = TestHelper.session.buildRequest(
          {},
          { regenerateError: new Error(REGENERATE_ERROR) }
        );

        // When
        const loggingIn = UserAuthApp.login(req, mockRes, {
          email: 'user@company.com',
          password: 'correctpassword',
        });

        // Then
        await expect(loggingIn).rejects.toThrow(REGENERATE_ERROR);
        expect(req.session.user).toBeUndefined();
      });
    });
  });

  describe('logout', () => {
    const originalEnvironment = portalConfig.environment;
    const buildLogoutRequest = () =>
      ({
        session: { destroy: vi.fn((callback: () => void) => callback()) },
      }) as unknown as express.Request;
    const buildLogoutResponse = () =>
      ({ clearCookie: vi.fn() }) as unknown as express.Response;

    afterEach(() => {
      portalConfig.environment = originalEnvironment;
    });

    it('should clear the host-locked session cookie with Secure and Path=/ outside development', async () => {
      // Given a production environment
      portalConfig.environment = 'production';
      const res = buildLogoutResponse();

      // When the user logs out
      const result = await UserAuthApp.logout(
        mockUser,
        buildLogoutRequest(),
        res
      );

      // Then the cookie is cleared under the resolved name, with the options the __Host- prefix requires
      expect(result).toBe(mockUser.id);
      expect(res.clearCookie).toHaveBeenCalledWith(
        resolveSessionCookieName(portalConfig.session.name, 'production'),
        { path: '/', secure: true }
      );
    });

    it('should clear the session cookie under its configured name in the development environment', async () => {
      // Given the development environment
      portalConfig.environment = 'development';
      const res = buildLogoutResponse();

      // When the user logs out
      await UserAuthApp.logout(mockUser, buildLogoutRequest(), res);

      // Then the cookie keeps its configured name
      expect(res.clearCookie).toHaveBeenCalledWith(
        portalConfig.session.name,
        {}
      );
    });
  });
});
