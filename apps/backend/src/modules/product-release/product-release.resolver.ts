import {
  FeatureFlag,
  MutationResolvers,
  MutationShareProductReleaseSectionArgs,
  MutationUpdateProductReleaseSectionArgs,
  MutationUploadProductReleaseSectionImageArgs,
  QueryResolvers,
  Resolvers,
  ServiceRestriction,
} from '../../__generated__/resolvers-types';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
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
import { buildProductReleaseLink } from './product-release.helper';

const releasesServiceInstance = () => XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID;

const loadSectionOfArgs = ({ id }: { id: string }) =>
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

const marketingWriterGuard = () =>
  allOf(
    featureFlagGuard(FeatureFlag.ProductRelease),
    serviceGuard({
      serviceInstance: releasesServiceInstance,
      capabilities: [ServiceRestriction.ManageMarketing],
    })
  );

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

  // The channels are internal to Filigran: the readers of the draft only
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      serviceGuard({
        serviceInstance: releasesServiceInstance,
        capabilities: ProductReleaseReadCapabilities,
      })
    )
  )
  static readonly productReleaseTeamsChannels: NonNullable<
    QueryResolvers['productReleaseTeamsChannels']
  > = () => ProductReleaseApp.loadTeamsChannels();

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

  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      productReleaseSectionWriterGuard<MutationUploadProductReleaseSectionImageArgs>(
        { serviceInstance: releasesServiceInstance, product: productOfSection }
      )
    )
  )
  static readonly uploadProductReleaseSectionImage: NonNullable<
    MutationResolvers['uploadProductReleaseSectionImage']
  > = (_, { id, document }) =>
    run(() =>
      ProductReleaseApp.uploadSectionImage(
        assertUuid<ProductReleaseSectionId>(id),
        document
      )
    );

  @Guarded(marketingWriterGuard())
  static readonly uploadProductReleaseMarketingImage: NonNullable<
    MutationResolvers['uploadProductReleaseMarketingImage']
  > = (_, { id, document }) =>
    run(() =>
      ProductReleaseApp.uploadMarketingImage(
        assertUuid<ProductReleaseId>(id),
        document
      )
    );

  @Guarded(marketingWriterGuard())
  static readonly updateProductReleaseMarketing: NonNullable<
    MutationResolvers['updateProductReleaseMarketing']
  > = (_, { id, title, description }) =>
    run(() =>
      ProductReleaseApp.updateMarketing({
        id: assertUuid<ProductReleaseId>(id),
        title,
        description,
      })
    );

  @Guarded(marketingWriterGuard())
  static readonly publishProductRelease: NonNullable<
    MutationResolvers['publishProductRelease']
  > = (_, { id, title, description }) =>
    run(() =>
      ProductReleaseApp.publishProductRelease({
        id: assertUuid<ProductReleaseId>(id),
        title,
        description,
      })
    );

  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      productReleaseSectionWriterGuard<MutationShareProductReleaseSectionArgs>({
        serviceInstance: releasesServiceInstance,
        product: productOfSection,
      })
    )
  )
  static readonly shareProductReleaseSection: NonNullable<
    MutationResolvers['shareProductReleaseSection']
  > = (_, { id }) =>
    run(() =>
      ProductReleaseApp.shareSection(assertUuid<ProductReleaseSectionId>(id))
    );
}

const resolvers: Resolvers = {
  ProductRelease: {
    date: (productRelease) => ProductReleaseApp.getDate(productRelease),
    share_link: ({ id }) => buildProductReleaseLink(id),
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
