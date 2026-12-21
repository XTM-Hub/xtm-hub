import {
  MutationGiveDeploymentFeedbackArgs,
  MutationResolvers,
  Resolvers,
} from '../../../__generated__/resolvers-types';
import { Guarded } from '../../../security/guarded/guarded.decorator';
import {
  orgGuard,
  selectedOrganization,
} from '../../../security/guarded/guards/organization.guard';
import { belongTo } from '../../../security/guarded/ownership';
import { UnknownErrorCode } from '../../../utils/error/error.code';
import { mapToGraphQLError } from '../../../utils/error/error.mapping';
import { DeploymentFeedbackApp } from './deployment-feedback.app';

class DeploymentFeedbackMutations {
  // Membership of the selected organization, which must own the request, whatever the platform rights
  @Guarded(
    orgGuard<MutationGiveDeploymentFeedbackArgs>({
      organization: selectedOrganization,
      capabilities: [],
      bypass: false,
    }).targets(
      belongTo('DeploymentRequest', ({ input }) => [input.deploymentRequestId])
    )
  )
  static readonly giveDeploymentFeedback: NonNullable<
    MutationResolvers['giveDeploymentFeedback']
  > = async (_, { input }) => {
    try {
      return await DeploymentFeedbackApp.giveDeploymentFeedback(input);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.DeploymentFeedbackUnknownError
      );
    }
  };
}

const resolvers: Resolvers = {
  Mutation: { ...DeploymentFeedbackMutations },
};

export default resolvers;
