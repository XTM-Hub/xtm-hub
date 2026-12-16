import {
  FeatureFlag,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { EpicId } from '../../model/kanel/public/Epic';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { allOf } from '../../security/guarded/guards/combinators';
import { featureFlagGuard } from '../../security/guarded/guards/feature-flag.guard';
import { UnknownErrorCode } from '../../utils/error/error.code';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { ProductReleaseReadCapabilities } from '../product-release/product-release.const';
import { releasesGuard } from '../product-release/product-release.guard';
import { EpicApp } from './epic.app';

class EpicQueries {
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      releasesGuard(ProductReleaseReadCapabilities)
    )
  )
  static readonly productReleaseEpics: NonNullable<
    QueryResolvers['productReleaseEpics']
  > = (_, { product }) => EpicApp.loadProductReleaseEpics(product);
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
