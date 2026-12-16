import {
  FeatureFlag,
  MutationResolvers,
  MutationUpdateProductReleaseSectionArgs,
  QueryResolvers,
  Resolvers,
} from '../../__generated__/resolvers-types';
import { ProductReleaseSectionId } from '../../model/kanel/public/ProductReleaseSection';
import { Guarded } from '../../security/guarded/guarded.decorator';
import { allOf } from '../../security/guarded/guards/combinators';
import { productReleaseSectionWriterGuard } from '../../security/guarded/guards/custom/product-release-section.guard';
import { featureFlagGuard } from '../../security/guarded/guards/feature-flag.guard';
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
import { releasesGuard } from './product-release.guard';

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
      releasesGuard(ProductReleaseReadCapabilities)
    )
  )
  static readonly draftProductRelease: NonNullable<
    QueryResolvers['draftProductRelease']
  > = () => ProductReleaseApp.loadDraftProductRelease();
}

class ProductReleaseMutations {
  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      releasesGuard(ProductReleaseWriteCapabilities)
    )
  )
  static readonly createProductRelease: NonNullable<
    MutationResolvers['createProductRelease']
  > = () => run(() => ProductReleaseApp.createProductRelease());

  @Guarded(
    allOf(
      featureFlagGuard(FeatureFlag.ProductRelease),
      releasesGuard<MutationUpdateProductReleaseSectionArgs>(
        ProductReleaseWriteCapabilities
      ),
      productReleaseSectionWriterGuard<MutationUpdateProductReleaseSectionArgs>(
        { product: productOfSection }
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
    sections: ({ id }) => ProductReleaseApp.loadSections(id),
  },

  ProductReleaseSection: {
    epics: ({ id }) => EpicApp.loadProductReleaseSectionEpics(id),
  },

  Query: { ...ProductReleaseQueries },
  Mutation: { ...ProductReleaseMutations },
};

export default resolvers;
