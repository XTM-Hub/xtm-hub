import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { EpicId, EpicMutator } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProductReleaseSectionId } from '../../model/kanel/public/ProductReleaseSection';
import { ADMIN_UUID } from '../../portal.const';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  ProductReleaseProducts,
} from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';

const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');

const createdReleaseIds: ProductReleaseId[] = [];
const createdEpicIds: EpicId[] = [];

const givenEpic = async (data: EpicMutator) => {
  const epic = await TestHelper.epic.create({
    uploader_id: ADMIN_UUID,
    ...data,
  });
  if (!epic) {
    throw new Error('The epic was not created');
  }
  createdEpicIds.push(epic.id);
  return epic;
};

const givenRelease = async (status: ProductReleaseStatus) => {
  const release = await TestHelper.productRelease.create({
    status,
    external_published_at:
      status === ProductReleaseStatus.Published ? EXTERNAL_PUBLISHED_AT : null,
  });
  createdReleaseIds.push(release.id);
  return release;
};

afterEach(async () => {
  for (const id of createdReleaseIds.splice(0)) {
    await TestHelper.productRelease.delete({ id });
  }
  for (const id of createdEpicIds.splice(0)) {
    await TestHelper.epic.delete({ id });
  }
  await TestHelper.document.delete({
    type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  });
});

describe('loadDraftProductRelease', () => {
  it('should return undefined when only a published release exists', async () => {
    // Given
    await givenRelease(ProductReleaseStatus.Published);

    // When
    const result = await ProductReleaseDomain.loadDraftProductRelease();

    // Then
    expect(result).toBeUndefined();
  });
});

describe('single draft index', () => {
  const UNIQUE_VIOLATION = '23505';

  it('should refuse a second draft', async () => {
    // Given
    await givenRelease(ProductReleaseStatus.Draft);

    // When
    const secondDraft = givenRelease(ProductReleaseStatus.Draft);

    // Then
    await expect(secondDraft).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });
  });

  it('should accept a second published release', async () => {
    // Given
    await givenRelease(ProductReleaseStatus.Published);

    // When
    const secondPublished = await givenRelease(ProductReleaseStatus.Published);

    // Then
    expect(secondPublished).toMatchObject({
      status: ProductReleaseStatus.Published,
    });
  });
});

describe('published date check', () => {
  const CHECK_VIOLATION = '23514';

  it('should refuse a published release without its external publication date', async () => {
    // When
    const release = TestHelper.productRelease.create({
      status: ProductReleaseStatus.Published,
      external_published_at: null,
    });

    // Then
    await expect(release).rejects.toMatchObject({ code: CHECK_VIOLATION });
  });
});

describe('loadSectionsByReleaseId', () => {
  it('should return only the sections of the release when another release has sections too', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    const otherRelease = await givenRelease(ProductReleaseStatus.Published);
    await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Openaev,
    });
    await TestHelper.productReleaseSection.create({
      product_release_id: otherRelease.id,
      product: FiligranProduct.Opencti,
    });

    // When
    const result = await ProductReleaseDomain.loadSectionsByReleaseId(
      release.id
    );

    // Then
    expect(result).toMatchObject([
      {
        product_release_id: release.id,
        product: FiligranProduct.Openaev,
      },
    ]);
  });
  it('should return the sections in the display order when they were created in another order', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    for (const product of [...ProductReleaseProducts].reverse()) {
      await TestHelper.productReleaseSection.create({
        product_release_id: release.id,
        product,
      });
    }

    // When
    const result = await ProductReleaseDomain.loadSectionsByReleaseId(
      release.id
    );

    // Then
    expect(result.map(({ product }) => product)).toEqual([
      FiligranProduct.Xtmone,
      FiligranProduct.Opencti,
      FiligranProduct.Openaev,
      FiligranProduct.Xtmhub,
    ]);
  });
});

describe('replaceSectionEpics', () => {
  const givenLinkedEpic = async (
    sectionId: ProductReleaseSectionId
  ): Promise<EpicId> => {
    const epic = await givenEpic({ products: [FiligranProduct.Opencti] });
    await TestHelper.productReleaseSectionEpic.create({
      product_release_section_id: sectionId,
      epic_id: epic.id,
    });
    return epic.id;
  };

  const givenSection = async () => {
    const release = await givenRelease(ProductReleaseStatus.Draft);
    return TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
  };

  it('should unlink every epic of the section when the list is empty', async () => {
    // Given
    const section = await givenSection();
    await givenLinkedEpic(section.id);
    await givenLinkedEpic(section.id);

    // When
    await ProductReleaseDomain.replaceSectionEpics(section.id, []);

    // Then
    const links = await TestHelper.productReleaseSectionEpic.loadAll({
      product_release_section_id: section.id,
    });
    expect(links).toEqual([]);
  });
});

describe('image links', () => {
  const UNIQUE_VIOLATION = '23505';

  it.each([
    {
      label: 'a second section',
      linkTwice: async () => {
        const release = await givenRelease(ProductReleaseStatus.Draft);
        const section = await TestHelper.productReleaseSection.create({
          product_release_id: release.id,
          product: FiligranProduct.Opencti,
        });
        const otherSection = await TestHelper.productReleaseSection.create({
          product_release_id: release.id,
          product: FiligranProduct.Openaev,
        });
        const image = await TestHelper.productReleaseImage.create({
          product_release_section_id: section.id,
        });
        return TestHelper.productReleaseSectionDocument.create({
          product_release_section_id: otherSection.id,
          document_id: image.id,
        });
      },
    },
    {
      label: 'a second release',
      linkTwice: async () => {
        const release = await givenRelease(ProductReleaseStatus.Draft);
        const otherRelease = await givenRelease(ProductReleaseStatus.Published);
        const image = await TestHelper.productReleaseImage.create({
          product_release_id: release.id,
        });
        return TestHelper.productReleaseDocument.create({
          product_release_id: otherRelease.id,
          document_id: image.id,
        });
      },
    },
  ])('should refuse to link an image to $label', async ({ linkTwice }) => {
    // When
    const secondLink = linkTwice();

    // Then
    await expect(secondLink).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
  });
});

describe('loadStatusOfReleaseOfImage', () => {
  it.each([
    {
      label: 'its section',
      linkImage: async (productReleaseId: ProductReleaseId) => {
        const section = await TestHelper.productReleaseSection.create({
          product_release_id: productReleaseId,
        });
        return TestHelper.productReleaseImage.create({
          product_release_section_id: section.id,
        });
      },
    },
    {
      label: 'the release itself',
      linkImage: (productReleaseId: ProductReleaseId) =>
        TestHelper.productReleaseImage.create({
          product_release_id: productReleaseId,
        }),
    },
  ])(
    'should return the status of the release when the image is linked to $label',
    async ({ linkImage }) => {
      // Given
      await givenRelease(ProductReleaseStatus.Draft);
      const published = await givenRelease(ProductReleaseStatus.Published);
      const image = await linkImage(published.id);

      // When
      const status = await ProductReleaseDomain.loadStatusOfReleaseOfImage(
        image.id
      );

      // Then
      expect(status).toBe(ProductReleaseStatus.Published);
    }
  );
});
