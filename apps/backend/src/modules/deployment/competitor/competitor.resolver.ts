import {
  MutationResolvers,
  PortalCapability,
  QueryResolvers,
  Resolvers,
} from '../../../__generated__/resolvers-types';

import { CompetitorId } from '../../../model/kanel/public/Competitor';
import { Guarded } from '../../../security/guarded/guarded.decorator';
import { portalCapabilityGuard } from '../../../security/guarded/guards/portal.guard';
import { mapToGraphQLError } from '../../../utils/error/error.mapping';
import { createRelayIdScalar } from '../../../utils/scalar.util';
import { CompetitorApp } from './competitor.app';
import { CompetitorDomain } from './competitor.domain';

class CompetitorQueries {
  @Guarded(portalCapabilityGuard([PortalCapability.ModifyCompetitors]))
  static readonly competitors: NonNullable<QueryResolvers['competitors']> =
    async (_, args) => {
      try {
        return await CompetitorDomain.loadCompetitors(args);
      } catch (error) {
        throw mapToGraphQLError(error);
      }
    };
}

class CompetitorMutations {
  @Guarded(portalCapabilityGuard([PortalCapability.ModifyCompetitors]))
  static readonly createCompetitor: NonNullable<
    MutationResolvers['createCompetitor']
  > = async (_, { input }) => {
    try {
      return await CompetitorApp.insertCompetitor(input);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(portalCapabilityGuard([PortalCapability.ModifyCompetitors]))
  static readonly updateCompetitor: NonNullable<
    MutationResolvers['updateCompetitor']
  > = async (_, { input }) => {
    try {
      return await CompetitorApp.updateCompetitorById(input);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };

  @Guarded(portalCapabilityGuard([PortalCapability.ModifyCompetitors]))
  static readonly deleteCompetitor: NonNullable<
    MutationResolvers['deleteCompetitor']
  > = async (_, { id }) => {
    try {
      return await CompetitorApp.deleteCompetitorById(id);
    } catch (error) {
      throw mapToGraphQLError(error);
    }
  };
}

const resolvers: Resolvers = {
  CompetitorId: createRelayIdScalar<CompetitorId>('Competitor'),
  Query: { ...CompetitorQueries },
  Mutation: { ...CompetitorMutations },
};

export default resolvers;
