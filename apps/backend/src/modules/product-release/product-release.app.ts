import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { withTransaction } from '../../context/database.context';
import { EpicId } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import ProductReleaseSection, {
  ProductReleaseSectionId,
} from '../../model/kanel/public/ProductReleaseSection';
import { isUniqueConstraintViolation } from '../../utils/error/error-guard.util';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  NotFoundErrorCode,
} from '../../utils/error/error.code';
import { isUuid } from '../../utils/uuid.util';
import {
  ProductReleaseProducts,
  ProductReleaseSectionDescriptionMaxLength,
} from './product-release.const';
import {
  ProductReleaseDomain,
  ProductReleaseModel,
  SingleDraftIndexName,
} from './product-release.domain';
import { sanitizeSectionDescription } from './product-release.helper';

const assertSelectableEpics = async (
  section: Pick<ProductReleaseSection, 'id' | 'product'>,
  epicIds: readonly string[]
): Promise<EpicId[]> => {
  const uniqueIds = [...new Set(epicIds)];
  const validIds = uniqueIds.filter((id): id is EpicId => isUuid(id));
  if (validIds.length !== uniqueIds.length) {
    throw new Error(BadRequestErrorCode.InvalidProductReleaseEpic);
  }
  if (validIds.length === 0) {
    return validIds;
  }
  const selectable = await ProductReleaseDomain.countSelectableEpics(
    section,
    validIds
  );
  if (selectable !== validIds.length) {
    throw new Error(BadRequestErrorCode.InvalidProductReleaseEpic);
  }
  return validIds;
};

export const ProductReleaseApp = {
  loadDraftProductRelease: () => ProductReleaseDomain.loadDraftProductRelease(),

  loadSections: (productReleaseId: ProductReleaseId) =>
    ProductReleaseDomain.loadSectionsByReleaseId(productReleaseId),

  loadSelectableEpics: (product: FiligranProduct) =>
    ProductReleaseDomain.loadSelectableEpics(product),

  loadSectionEpics: (id: ProductReleaseSectionId) =>
    ProductReleaseDomain.loadSectionEpics(id),

  createProductRelease: async (): Promise<ProductReleaseModel> => {
    try {
      return await withTransaction(async () => {
        const productRelease =
          await ProductReleaseDomain.insertDraftProductRelease();
        await ProductReleaseDomain.insertSections(
          productRelease.id,
          ProductReleaseProducts
        );
        return productRelease;
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error, SingleDraftIndexName)) {
        throw new Error(
          AlreadyExistsErrorCode.ProductReleaseDraftAlreadyExists,
          {
            cause: error,
          }
        );
      }
      throw error;
    }
  },

  updateSection: async ({
    id,
    description,
    epicIds,
  }: {
    id: ProductReleaseSectionId;
    description: string;
    epicIds: readonly string[];
  }): Promise<ProductReleaseSection> => {
    const sanitized = sanitizeSectionDescription(description);
    if (sanitized.length > ProductReleaseSectionDescriptionMaxLength) {
      throw new Error(
        BadRequestErrorCode.ProductReleaseSectionDescriptionTooLong
      );
    }
    return withTransaction(async () => {
      const section = await ProductReleaseDomain.lockSectionForUpdate(id);
      if (!section) {
        throw new Error(NotFoundErrorCode.NotFound);
      }
      if (
        section.shared_at !== null ||
        section.status !== ProductReleaseStatus.Draft
      ) {
        throw new Error(BadRequestErrorCode.ProductReleaseSectionShared);
      }
      const selectedEpicIds = await assertSelectableEpics(section, epicIds);
      const updated = await ProductReleaseDomain.updateSectionDescription(
        id,
        sanitized
      );
      await ProductReleaseDomain.replaceSectionEpics(id, selectedEpicIds);
      return updated;
    });
  },

  getDate: ({
    status,
    created_at,
    external_published_at,
  }: Pick<
    ProductReleaseModel,
    'status' | 'created_at' | 'external_published_at'
  >) =>
    status === ProductReleaseStatus.Draft ? created_at : external_published_at,
};
