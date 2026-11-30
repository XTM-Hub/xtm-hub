import type { ApolloServerPlugin } from '@apollo/server';
import { recordGraphqlValidationErrors } from '../../utils/rate-limit.util';
import { Context } from './log';

/**
 * Feeds the throttle of `graphqlValidationErrorThrottleMiddleware`: once Apollo has answered, a request whose answer
 * holds a validation error counts one for its client (API token, user or IP).
 */
export const validationErrorThrottlePlugin: ApolloServerPlugin<Context> = {
  async requestDidStart() {
    return {
      async willSendResponse({ response, contextValue }) {
        const req = contextValue?.req;
        if (!req || response.body.kind !== 'single') {
          return;
        }
        const { errors } = response.body.singleResult;
        if (errors?.length) {
          await recordGraphqlValidationErrors(req, errors);
        }
      },
    };
  },
};
