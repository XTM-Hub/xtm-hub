import {
  FeatureFlag,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { EpicId } from '../../model/kanel/public/Epic';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../portal.const';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { allOf } from '../../security/guarded/guards/combinators';
import { featureFlagGuard } from '../../security/guarded/guards/feature-flag.guard';
import { serviceGuard } from '../../security/guarded/guards/service.guard';
import { UnknownErrorCode } from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { ProductReleaseReadCapabilities } from '../product-release/product-release.const';
import { EpicApp } from './epic.app';

const releasesServiceInstance = () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID;

class EpicQueries {
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      serviceGuard({
        serviceInstance: releasesServiceInstance,
        capabilities: ProductReleaseReadCapabilities,
      })
    )
  )
  static readonly activeUnfinishedEpics: NonNullable<
    QueryResolvers['activeUnfinishedEpics']
  > = (_, { product }) => EpicApp.loadActiveUnfinishedEpics(product);
}

const resolvers: Resolvers = {
  Query: {
    ...EpicQueries,
    epics: async (_parent, opts, _context) => {
      return EpicApp.loadEpics(opts);
    },
    countEpicsPerTimeline: async () => {
      return EpicApp.countEpicsPerTimeline();
    },
  },
  Mutation: {
    createEpic: async (_, { input }) => {
      try {
        return await EpicApp.createEpic(input);
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.EpicCreateError);
      }
    },
    updateEpic: async (_, { id, input }) => {
      try {
        return await EpicApp.updateEpic(id as EpicId, input);
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.EpicUpdateError);
      }
    },
    deleteEpic: async (_, { id }) => {
      try {
        return (await EpicApp.deleteEpic(id as EpicId)) ?? null;
      } catch (error) {
        throw mapToGraphQLError(error, UnknownErrorCode.EpicDeleteError);
      }
    },
  },
};
export default resolvers;
