import config from 'config';
import express from 'express';
import { MutationLoginArgs } from '../../../__generated__/resolvers-types';
import portalConfig from '../../../config';
import { UserLoadUserBy } from '../../../model/user';
import { validatePassword } from '../../../security/util/user';
import {
  getSessionCookieClearOptions,
  resolveSessionCookieName,
} from '../../../server/session/session-cookie-name';
import { ForbiddenAccess } from '../../../utils/error/error.util';
import { startUserSession } from '../../../utils/session.util';
import { ServiceGroupApp } from '../../deployment/group/service-group.app';
import { UserDomain } from './user-domain/user.domain';

const validPassword = (user: UserLoadUserBy, password: string): boolean => {
  return validatePassword(user.salt, password, user.password);
};

const isLocalAuthEnabled = (): boolean => {
  const loginSettings =
    config.get<{ provider: string }[]>('login_settings') ?? [];
  return loginSettings.some((entry) => entry.provider === 'local');
};

export const UserAuthApp = {
  login: async (
    req: express.Request,
    res: express.Response,
    { email, password }: MutationLoginArgs
  ) => {
    if (!isLocalAuthEnabled()) {
      throw ForbiddenAccess('Local authentication is not enabled');
    }

    const loggedUser = await UserDomain.loadUserBy({ email });
    if (loggedUser && password && validPassword(loggedUser, password)) {
      const user = await UserDomain.updateUserAtLogin(loggedUser);
      // The grant clears the pending status on the user, so the session
      // snapshot is only written once it is done.
      await ServiceGroupApp.grantAccessAtLogin(user);
      await startUserSession(req, user);

      res.cookie('NEXT_LOCALE', loggedUser.selected_language);

      return loggedUser;
    }

    return undefined;
  },

  logout: async (
    user: UserLoadUserBy,
    req: express.Request,
    res: express.Response
  ): Promise<string> => {
    return new Promise((resolve) => {
      const sessionCookieName = resolveSessionCookieName(
        portalConfig.session.name,
        portalConfig.environment
      );
      res.clearCookie(
        sessionCookieName,
        getSessionCookieClearOptions(sessionCookieName)
      );
      req.session.destroy(() => {
        resolve(user ? user.id : 'anonymous');
      });
    });
  },
};
