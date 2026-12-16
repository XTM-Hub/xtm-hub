import {
  FeatureFlag,
  MutationResolvers,
  MutationUpdateProductReleaseSectionArgs,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { ProductReleaseSectionId } from '../../model/kanel/public/ProductReleaseSection';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../portal.const';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { allOf, anyOf } from '../../security/guarded/guards/combinators';
import { productReleaseSectionWriterGuard } from '../../security/guarded/guards/custom/product-release-section.guard';
import { featureFlagGuard } from '../../security/guarded/guards/feature-flag.guard';
import {
  publicServiceInstance,
  subscribedGuard,
} from '../../security/guarded/guards/service-instance.guard';
import { serviceGuard } from '../../security/guarded/guards/service.guard';
import { fromRecord } from '../../security/guarded/sources';
import { mapToGraphQLError } from '../../utils/error/error.mapping';
import { extractId } from '../../utils/utils';
import { assertUuid, isUuid } from '../../utils/uuid.util';
import { EpicApp } from '../xtm-platform-roadmap/epic.app';
import { ProductReleaseApp } from './product-release.app';
import {
  ProductReleaseProducts,
  ProductReleaseReadCapabilities,
  ProductReleaseWriteCapabilities,
} from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';

const releasesServiceInstance = () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID;

const loadSectionOfArgs = ({ id }: MutationUpdateProductReleaseSectionArgs) =>
  isUuid(id)
    ? ProductReleaseDomain.loadSectionById(
        assertUuid<ProductReleaseSectionId>(id)
      )
    : Promise.resolve(undefined);

const productOfSection = fromRecord(loadSectionOfArgs).pick(({ product }) =>
  ProductReleaseProducts.find((releaseProduct) => releaseProduct === product)
);

const run = async <T>(call: () => Promise<T>): Promise<T> => {
  try {
    return await call();
  } catch (error) {
    throw mapToGraphQLError(error);
  }
};

class ProductReleaseQueries {
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      serviceGuard({
        serviceInstance: releasesServiceInstance,
        capabilities: ProductReleaseReadCapabilities,
      })
    )
  )
  static readonly draftProductRelease: NonNullable<
    QueryResolvers['draftProductRelease']
  > = () => ProductReleaseApp.loadDraftProductRelease();

  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      anyOf(
        publicServiceInstance({ serviceInstance: releasesServiceInstance }),
        subscribedGuard({ serviceInstance: releasesServiceInstance })
      )
    )
  )
  static readonly productReleases: NonNullable<
    QueryResolvers['productReleases']
  > = (_, args) => ProductReleaseApp.loadPublishedProductReleases(args);
}

class ProductReleaseMutations {
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      serviceGuard({
        serviceInstance: releasesServiceInstance,
        capabilities: ProductReleaseWriteCapabilities,
      })
    )
  )
  static readonly createProductRelease: NonNullable<
    MutationResolvers['createProductRelease']
  > = () => run(() => ProductReleaseApp.createProductRelease());

  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      productReleaseSectionWriterGuard<MutationUpdateProductReleaseSectionArgs>(
        { serviceInstance: releasesServiceInstance, product: productOfSection }
      )
    )
  )
  static readonly updateProductReleaseSection: NonNullable<
    MutationResolvers['updateProductReleaseSection']
  > = (_, { id, description, epicIds }) =>
    run(() =>
      ProductReleaseApp.updateSection({
        id: assertUuid<ProductReleaseSectionId>(id),
        description,
        epicIds: epicIds.map((epicId) => extractId(epicId)),
      })
    );
}

const resolvers: Resolvers = {
  ProductRelease: {
    date: (productRelease) => ProductReleaseApp.getDate(productRelease),
    sections: ({ id }, _args, context) =>
      context.dataLoaders.productRelease.sectionsByProductReleaseIdLoader.load(
        id
      ),
  },

  ProductReleaseSection: {
    latestVersion: ({ id }, _args, context) =>
      context.dataLoaders.productRelease.latestVersionBySectionIdLoader.load(
        id
      ),
    epics: ({ id }) => EpicApp.loadProductReleaseSectionEpics(id),
  },

  Query: { ...ProductReleaseQueries },
  Mutation: { ...ProductReleaseMutations },
};

export default resolvers;
