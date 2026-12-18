import {
  MutationResolvers,
  Resolvers,
  SendTelemetryMutationOneClickDeployArgs,
  SendTelemetryMutationResolvers,
} from '../../__generated__/resolvers-types';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { allOf, anyOf } from '../../security/guarded/guards/combinators';
import { loggedInGuard } from '../../security/guarded/guards/portal.guard';
import {
  publicServiceInstance,
  subscribedGuard,
} from '../../security/guarded/guards/service-instance.guard';
import { logApp } from '../../utils/app-logger.util';
import { getErrorMessage } from '../../utils/error/error-guard.util';
import { ErrorCode, UnknownErrorCode } from '../../utils/error/error.code';
import { extractId } from '../../utils/utils';
import { TelemetryApp } from './telemetry.app';

const runTelemetryMutation = async (
  send: () => Promise<void>
): Promise<{ result: boolean; message?: string }> => {
  try {
    await send();
    return { result: true };
  } catch (error) {
    const errorCode = getErrorMessage(error);
    if (
      errorCode === ErrorCode.PlatformConfigurationNotFound ||
      errorCode === ErrorCode.DocumentNotFound
    ) {
      logApp.warn('Error in sendTelemetryEvent resolver', { error });
    } else {
      logApp.error('Error in sendTelemetryEvent resolver', { error });
    }
    const errorMessage = getErrorMessage(error);
    const isGenericErrorMessage =
      !errorMessage || errorMessage === UnknownErrorCode.UnknownError;
    const message = !isGenericErrorMessage
      ? errorMessage
      : 'An error occurred while processing sendTelemetryEvent';

    return {
      result: false,
      message,
    };
  }
};

class TelemetryMutations {
  @Guarded(loggedInGuard())
  static readonly sendTelemetryEvent: NonNullable<
    MutationResolvers['sendTelemetryEvent']
  > = () => ({});
}

class SendTelemetryMutations {
  @Guarded(
    allOf(
      loggedInGuard(),
      subscribedGuard<SendTelemetryMutationOneClickDeployArgs>({
        serviceInstance: (_, { input }) =>
          extractId<ServiceInstanceId>(input.platform_service_instance_id),
      }),
      anyOf(
        publicServiceInstance<SendTelemetryMutationOneClickDeployArgs>({
          serviceInstance: (_, { input }) => input.service_instance_id,
        }),
        subscribedGuard<SendTelemetryMutationOneClickDeployArgs>({
          serviceInstance: (_, { input }) => input.service_instance_id,
        })
      )
    )
  )
  static readonly oneClickDeploy: NonNullable<
    SendTelemetryMutationResolvers['oneClickDeploy']
  > = async (_, { input }, context) =>
    runTelemetryMutation(() =>
      TelemetryApp.sendOneClickDeployEvent({
        userId: context.user.id as UserId,
        input,
      })
    );

  @Guarded(loggedInGuard())
  static readonly newsFeedRedirect: NonNullable<
    SendTelemetryMutationResolvers['newsFeedRedirect']
  > = async (_, { input }, context) =>
    runTelemetryMutation(() =>
      TelemetryApp.sendResourceNewsFeedRedirectEvent({
        user: context.user,
        input,
      })
    );
}

const resolvers: Resolvers = {
  Mutation: { ...TelemetryMutations },

  SendTelemetryMutation: { ...SendTelemetryMutations },
};

export default resolvers;
