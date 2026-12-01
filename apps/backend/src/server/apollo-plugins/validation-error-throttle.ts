import type { ApolloServerPlugin } from '@apollo/server';
import { ErrorCode } from '../../utils/error/error.code';
import {
  isGraphqlValidationError,
  recordGraphqlValidationErrors,
  throttledSecondsOf,
} from '../../utils/rate-limit.util';
import { Context } from './log';

/**
 * The throttle of the clients that send malformed operations, on the Apollo side of
 * `graphqlValidationErrorThrottleMiddleware`:
 * - a client at the limit is refused with a 429 and a `Retry-After` only for the operation that fails validation (the
 *   answer is replaced, so it tells nothing of the schema); its valid operations are served, `login` included. An
 *   operation that answered some data keeps its answer, it has run;
 * - for the other clients, a request whose answer holds a validation error counts one for its client (API token, user
 *   or IP).
 */
export const validationErrorThrottlePlugin: ApolloServerPlugin<Context> = {
  async requestDidStart() {
    return {
      async willSendResponse({ response, contextValue }) {
        const req = contextValue?.req;
        if (!req || response.body.kind !== 'single') {
          return;
        }
        const { data, errors } = response.body.singleResult;
        if (!errors?.length) {
          return;
        }
        const retryAfter = throttledSecondsOf(req);
        if (retryAfter === 0) {
          await recordGraphqlValidationErrors(req, errors);
          return;
        }
        const answeredNothing =
          !data || Object.values(data).every((value) => value === null);
        if (answeredNothing && errors.some(isGraphqlValidationError)) {
          response.http.status = 429;
          response.http.headers.set('Retry-After', String(retryAfter));
          response.body = {
            kind: 'single',
            singleResult: {
              errors: [
                {
                  message: ErrorCode.TooManyRequests,
                  extensions: { code: ErrorCode.TooManyRequests },
                },
              ],
            },
          };
        }
      },
    };
  },
};
