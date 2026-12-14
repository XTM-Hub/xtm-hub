import {
  FeatureFlag,
  QueryResolvers,
  Resolvers,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../portal.const';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { allOf } from '../../security/guarded/guards/combinators';
import { featureFlagGuard } from '../../security/guarded/guards/feature-flag.guard';
import { serviceGuard } from '../../security/guarded/guards/service.guard';
import { ProductReleaseApp } from './product-release.app';

class ProductReleaseQueries {
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      serviceGuard({
        serviceInstance: () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
        capabilities: [
          ServiceRestriction.ManageOpencti,
          ServiceRestriction.ManageOpenaev,
          ServiceRestriction.ManageXtmhub,
          ServiceRestriction.ManageXtmone,
          ServiceRestriction.ManageMarketing,
        ],
      })
    )
  )
  static readonly draftProductRelease: NonNullable<
    QueryResolvers['draftProductRelease']
  > = () => ProductReleaseApp.loadDraftProductRelease();
}

const resolvers: Resolvers = {
  ProductRelease: {
    date: (productRelease) => ProductReleaseApp.getDate(productRelease),
    sections: ({ id }) => ProductReleaseApp.loadSections(id),
  },

  Query: { ...ProductReleaseQueries },
};

export default resolvers;
