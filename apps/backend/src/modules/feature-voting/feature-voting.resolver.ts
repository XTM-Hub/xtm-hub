import {
  MutationResolvers,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { VotableFeatureId } from '../../model/kanel/public/VotableFeature';
import { VotingRoundId } from '../../model/kanel/public/VotingRound';
import { Guarded, Public } from '../../security/guarded/guarded.decorator';
import {
  bypassOnlyGuard,
  loggedInGuard,
} from '../../security/guarded/guards/portal.guard';
import { UnknownErrorCode } from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { createRelayIdScalar } from '../../utils/scalar.util';
import { featureVotingApp } from './feature-voting.app';

class FeatureVotingQueries {
  @Public()
  static readonly currentVotingRound: NonNullable<
    QueryResolvers['currentVotingRound']
  > = (_, { service_instance_id }) =>
    featureVotingApp.loadCurrentVotingRound(service_instance_id);

  @Guarded(bypassOnlyGuard())
  static readonly votingRounds: NonNullable<QueryResolvers['votingRounds']> = (
    _,
    { service_instance_id }
  ) => featureVotingApp.loadVotingRounds(service_instance_id);

  @Guarded(bypassOnlyGuard())
  static readonly votingRound: NonNullable<QueryResolvers['votingRound']> = (
    _,
    { id }
  ) => featureVotingApp.loadVotingRound(id);

  @Guarded(bypassOnlyGuard())
  static readonly votingRoundResults: NonNullable<
    QueryResolvers['votingRoundResults']
  > = (_, { id }) => featureVotingApp.loadVotingRoundResults(id);
}

class FeatureVotingMutations {
  @Guarded(loggedInGuard())
  static readonly voteForFeature: NonNullable<
    MutationResolvers['voteForFeature']
  > = async (_, { feature_id }) => {
    try {
      return await featureVotingApp.voteForFeature(feature_id);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.VoteForFeatureError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly createVotingRound: NonNullable<
    MutationResolvers['createVotingRound']
  > = async (_, { input }) => {
    try {
      return await featureVotingApp.createVotingRound(input);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.VotingRoundMutationError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly updateVotingRound: NonNullable<
    MutationResolvers['updateVotingRound']
  > = async (_, { id, input }) => {
    try {
      return await featureVotingApp.updateVotingRound(id, input);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.VotingRoundMutationError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly setVotingRoundStatus: NonNullable<
    MutationResolvers['setVotingRoundStatus']
  > = async (_, { id, status }) => {
    try {
      return await featureVotingApp.setVotingRoundStatus(id, status);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.VotingRoundMutationError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly deleteVotingRound: NonNullable<
    MutationResolvers['deleteVotingRound']
  > = async (_, { id }) => {
    try {
      return await featureVotingApp.deleteVotingRound(id);
    } catch (error) {
      throw mapToGraphQLError(error, UnknownErrorCode.VotingRoundMutationError);
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly createVotableFeature: NonNullable<
    MutationResolvers['createVotableFeature']
  > = async (_, { input, document }) => {
    try {
      return await featureVotingApp.createVotableFeature(input, document ?? []);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.VotableFeatureMutationError
      );
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly updateVotableFeature: NonNullable<
    MutationResolvers['updateVotableFeature']
  > = async (_, { id, input, document }) => {
    try {
      return await featureVotingApp.updateVotableFeature(
        id,
        input,
        document ?? []
      );
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.VotableFeatureMutationError
      );
    }
  };

  @Guarded(bypassOnlyGuard())
  static readonly deleteVotableFeature: NonNullable<
    MutationResolvers['deleteVotableFeature']
  > = async (_, { id }) => {
    try {
      return await featureVotingApp.deleteVotableFeature(id);
    } catch (error) {
      throw mapToGraphQLError(
        error,
        UnknownErrorCode.VotableFeatureMutationError
      );
    }
  };
}

const resolvers: Resolvers = {
  VotableFeatureId: createRelayIdScalar<VotableFeatureId>('VotableFeature'),
  VotingRoundId: createRelayIdScalar<VotingRoundId>('VotingRound'),

  // Rounds come either with their features already resolved and filtered for
  // the audience, or as a bare row from the admin listing. Both fields fall
  // back to a DataLoader only when the value is missing, batched per request so
  // listing many rounds never pays for one feature query per round.
  VotingRound: {
    features: (round, _args, context) =>
      round.features ??
      context.dataLoaders.featureVoting.roundFeaturesByRoundIdLoader.load(
        round.id
      ),
    feature_count: (round) =>
      round.feature_count ?? round.features?.length ?? 0,
  },

  // Features arrive from a round with their use cases already batched in. The
  // fallback only covers the features returned on their own, by a mutation,
  // but still goes through a request-scoped DataLoader to keep the field
  // batchable regardless of where the feature came from.
  VotableFeature: {
    use_cases: (feature, _args, context) =>
      feature.use_cases ??
      context.dataLoaders.featureVoting.useCasesByFeatureIdLoader.load(
        feature.id
      ),
    illustration_document: async (feature, _args, context) => {
      if (!feature.illustration_document_id) {
        return null;
      }
      const document =
        await context.dataLoaders.document.documentByIdLoader.load(
          feature.illustration_document_id
        );
      return document ?? null;
    },
  },

  Query: { ...FeatureVotingQueries },

  Mutation: { ...FeatureVotingMutations },
};

export default resolvers;
