import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ProductReleaseStatus,
} from '../../__generated__/resolvers-types';
import { EpicId, EpicMutator } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProductReleaseSectionId } from '../../model/kanel/public/ProductReleaseSection';
import { ProductVersionId } from '../../model/kanel/public/ProductVersion';
import { ADMIN_UUID } from '../../portal.const';
import { assertUuid } from '../../utils/uuid.util';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  ProductReleaseProducts,
} from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';

const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');

const createdReleaseIds: ProductReleaseId[] = [];
const createdVersionIds: ProductVersionId[] = [];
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

const givenRelease = async (
  status: ProductReleaseStatus,
  data: {
    title?: string;
    description?: string;
    external_published_at?: Date;
  } = {}
) => {
  const release = await TestHelper.productRelease.create({
    status,
    external_published_at:
      status === ProductReleaseStatus.Published ? EXTERNAL_PUBLISHED_AT : null,
    ...data,
  });
  createdReleaseIds.push(release.id);
  return release;
};

const givenVersion = async (product: FiligranProduct, version: string) => {
  const productVersion = await TestHelper.productVersion.create({
    product,
    version,
  });
  createdVersionIds.push(productVersion.id);
  return productVersion;
};

afterEach(async () => {
  for (const id of createdReleaseIds.splice(0)) {
    await TestHelper.productRelease.delete({ id });
  }
  for (const id of createdVersionIds.splice(0)) {
    await TestHelper.productVersion.delete({ id });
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

describe('loadPublishedProductReleases', () => {
  const countPublished = async (searchTerm?: string) =>
    Number(
      (
        await ProductReleaseDomain.loadPublishedProductReleases({
          first: 1,
          searchTerm,
        })
      ).totalCount
    );

  const NEWEST = new Date('2026-12-30T10:00:00.000Z');
  const MIDDLE = new Date('2026-12-20T10:00:00.000Z');
  const OLDEST = new Date('2026-12-10T10:00:00.000Z');

  it('should return the published releases newest first and never the draft', async () => {
    // Given
    const publishedBefore = await countPublished();
    await givenRelease(ProductReleaseStatus.Draft);
    const oldest = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: OLDEST,
    });
    const newest = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: NEWEST,
    });
    const middle = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: MIDDLE,
    });

    // When
    const result = await ProductReleaseDomain.loadPublishedProductReleases({
      first: 10,
    });

    // Then
    expect(result.totalCount).toBe(String(publishedBefore + 3));
    expect(result.edges).toMatchObject([
      { node: { id: newest.id, status: ProductReleaseStatus.Published } },
      { node: { id: middle.id } },
      { node: { id: oldest.id } },
    ]);
  });

  it('should serve releases published at the same time once each, in the same order, across pages', async () => {
    // Given
    // Later than any other release, so that the two are the first two of the list
    const TIED_NEWEST = new Date('2099-01-01T00:00:00.000Z');
    const first = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: TIED_NEWEST,
    });
    const second = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: TIED_NEWEST,
    });
    const publishedBefore = await countPublished();
    const loadPages = async () => {
      const firstPage = await ProductReleaseDomain.loadPublishedProductReleases(
        { first: 1 }
      );
      const secondPage =
        await ProductReleaseDomain.loadPublishedProductReleases({
          first: 1,
          after: firstPage.pageInfo.endCursor,
        });
      return [firstPage, secondPage].flatMap(({ edges }) =>
        edges.map(({ node }) => node.id)
      );
    };

    // When
    const firstRun = await loadPages();
    const secondRun = await loadPages();

    // Then
    expect(publishedBefore).toBeGreaterThanOrEqual(2);
    expect(firstRun).toHaveLength(2);
    expect(new Set(firstRun)).toEqual(new Set([first.id, second.id]));
    expect(secondRun).toEqual(firstRun);
    expect(firstRun).toEqual([first.id, second.id].sort().reverse());
  });

  it('should page through the releases with the cursor', async () => {
    // Given
    const publishedBefore = await countPublished();
    const newest = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: NEWEST,
    });
    const middle = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: MIDDLE,
    });
    const oldest = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: OLDEST,
    });

    // When
    const firstPage = await ProductReleaseDomain.loadPublishedProductReleases({
      first: 2,
    });
    const secondPage = await ProductReleaseDomain.loadPublishedProductReleases({
      first: 2,
      after: firstPage.pageInfo.endCursor,
    });

    // Then
    expect(firstPage).toMatchObject({
      totalCount: String(publishedBefore + 3),
      edges: [{ node: { id: newest.id } }, { node: { id: middle.id } }],
      pageInfo: { hasNextPage: true },
    });
    expect(secondPage).toMatchObject({
      totalCount: String(publishedBefore + 3),
      edges: [{ node: { id: oldest.id } }],
      pageInfo: { hasNextPage: false },
    });
  });

  it.each([
    { label: 'title', searchTerm: 'zebra' },
    { label: 'description', searchTerm: 'giraffe' },
  ])(
    'should return only the releases whose $label matches the search',
    async ({ searchTerm }) => {
      // Given
      const matchesBefore = await countPublished(searchTerm);
      const byTitle = await givenRelease(ProductReleaseStatus.Published, {
        title: 'Release zebra',
        description: 'Plain text',
        external_published_at: NEWEST,
      });
      const byDescription = await givenRelease(ProductReleaseStatus.Published, {
        title: 'Release plain',
        description: 'Now with a giraffe',
        external_published_at: MIDDLE,
      });
      await givenRelease(ProductReleaseStatus.Published, {
        title: 'Release other',
        description: 'Nothing',
        external_published_at: OLDEST,
      });
      const expected = searchTerm === 'zebra' ? byTitle : byDescription;

      // When
      const result = await ProductReleaseDomain.loadPublishedProductReleases({
        first: 10,
        searchTerm,
      });

      // Then
      expect(result.totalCount).toBe(String(matchesBefore + 1));
      expect(result.edges).toMatchObject([{ node: { id: expected.id } }]);
    }
  );

  it('should not return the draft when its title matches the search', async () => {
    // Given
    const matchesBefore = await countPublished('zebra');
    const draft = await givenRelease(ProductReleaseStatus.Draft, {
      title: 'Release zebra',
    });

    // When
    const result = await ProductReleaseDomain.loadPublishedProductReleases({
      first: 10,
      searchTerm: 'zebra',
    });

    // Then
    expect(result.totalCount).toBe(String(matchesBefore));
    expect(result.edges.map(({ node }) => node.id)).not.toContain(draft.id);
  });
});

describe('loadPublishedProductReleasePosition', () => {
  const NEWEST = new Date('2099-01-03T00:00:00.000Z');
  const TIED = new Date('2099-01-02T00:00:00.000Z');
  const OLDEST = new Date('2099-01-01T00:00:00.000Z');
  const UNKNOWN_RELEASE_ID = '7d3c2b1a-0f9e-4d8c-b7a6-5e4d3c2b1a0f';

  it('should return the number of published releases listed before it, ties included, when the release is published', async () => {
    // Given
    const oldest = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: OLDEST,
    });
    const tied = [
      await givenRelease(ProductReleaseStatus.Published, {
        external_published_at: TIED,
      }),
      await givenRelease(ProductReleaseStatus.Published, {
        external_published_at: TIED,
      }),
    ];
    const newest = await givenRelease(ProductReleaseStatus.Published, {
      external_published_at: NEWEST,
    });
    await givenRelease(ProductReleaseStatus.Draft);
    const listedIds = [
      newest.id,
      ...tied
        .map(({ id }) => id)
        .sort()
        .reverse(),
      oldest.id,
    ];

    // When
    const positions = await Promise.all(
      listedIds.map((id) =>
        ProductReleaseDomain.loadPublishedProductReleasePosition(id)
      )
    );

    // Then
    expect(positions).toEqual([0, 1, 2, 3]);
  });

  it.each([
    {
      label: 'a draft',
      givenId: async () => (await givenRelease(ProductReleaseStatus.Draft)).id,
    },
    {
      label: 'unknown',
      givenId: async () => assertUuid<ProductReleaseId>(UNKNOWN_RELEASE_ID),
    },
  ])(
    'should return undefined when the release is $label',
    async ({ givenId }) => {
      // Given
      const id = await givenId();

      // When
      const position =
        await ProductReleaseDomain.loadPublishedProductReleasePosition(id);

      // Then
      expect(position).toBeUndefined();
    }
  );
});

describe('loadSectionsByReleaseIds', () => {
  it('should return only the sections of the requested releases', async () => {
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
    const result = await ProductReleaseDomain.loadSectionsByReleaseIds([
      release.id,
    ]);

    // Then
    expect(result).toMatchObject([
      {
        product_release_id: release.id,
        product: FiligranProduct.Openaev,
      },
    ]);
  });

  it('should tag each section with its type, which the Node id is encoded from', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });

    // When
    const result = await ProductReleaseDomain.loadSectionsByReleaseIds([
      release.id,
    ]);

    // Then
    expect(result).toMatchObject([
      { id: section.id, __typename: 'ProductReleaseSection' },
    ]);
  });

  it('should return the sections of every requested release in one call', async () => {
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
    const result = await ProductReleaseDomain.loadSectionsByReleaseIds([
      release.id,
      otherRelease.id,
    ]);

    // Then
    expect(result).toHaveLength(2);
    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          product_release_id: release.id,
          product: FiligranProduct.Openaev,
        }),
        expect.objectContaining({
          product_release_id: otherRelease.id,
          product: FiligranProduct.Opencti,
        }),
      ])
    );
  });

  it('should ignore an attached version of another product than the section', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Published);
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
    const openaevVersion = await givenVersion(FiligranProduct.Openaev, '2.0.0');
    await TestHelper.productReleaseSectionProductVersion.create({
      section_id: section.id,
      product_version_id: openaevVersion.id,
    });

    // When
    const result = await ProductReleaseDomain.loadLatestVersionsBySectionIds([
      section.id,
    ]);

    // Then
    expect(result).toEqual([]);
  });

  it('should return the newest attached version of the product as latest version', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Published);
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
    const older = await givenVersion(FiligranProduct.Opencti, '91.9.2');
    const newer = await givenVersion(FiligranProduct.Opencti, '91.10.1');
    await givenVersion(FiligranProduct.Opencti, '92.0.0');
    await TestHelper.productReleaseSectionProductVersion.create({
      section_id: section.id,
      product_version_id: older.id,
    });
    await TestHelper.productReleaseSectionProductVersion.create({
      section_id: section.id,
      product_version_id: newer.id,
    });

    // When
    const result = await ProductReleaseDomain.loadLatestVersionsBySectionIds([
      section.id,
    ]);

    // Then
    expect(result).toMatchObject([
      { section_id: section.id, version: '91.10.1' },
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
    const result = await ProductReleaseDomain.loadSectionsByReleaseIds([
      release.id,
    ]);

    // Then
    expect(result.map(({ product }) => product)).toEqual([
      FiligranProduct.Xtmone,
      FiligranProduct.Opencti,
      FiligranProduct.Openaev,
      FiligranProduct.Xtmhub,
    ]);
  });
});

describe('section version link', () => {
  const UNIQUE_VIOLATION = '23505';

  it('should refuse to attach a version to a second section', async () => {
    // Given
    const release = await givenRelease(ProductReleaseStatus.Draft);
    const openctiSection = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
    const otherRelease = await givenRelease(ProductReleaseStatus.Published);
    const otherSection = await TestHelper.productReleaseSection.create({
      product_release_id: otherRelease.id,
      product: FiligranProduct.Opencti,
    });
    const version = await givenVersion(FiligranProduct.Opencti, '91.9.2');
    await TestHelper.productReleaseSectionProductVersion.create({
      section_id: openctiSection.id,
      product_version_id: version.id,
    });

    // When
    const secondLink = TestHelper.productReleaseSectionProductVersion.create({
      section_id: otherSection.id,
      product_version_id: version.id,
    });

    // Then
    await expect(secondLink).rejects.toMatchObject({ code: UNIQUE_VIOLATION });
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

describe('markEditableSectionShared', () => {
  const givenSection = async (status: ProductReleaseStatus) => {
    const release = await givenRelease(status);
    return TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
    });
  };

  it('should set shared_at once when the section is not shared and its release is a draft', async () => {
    // Given
    const section = await givenSection(ProductReleaseStatus.Draft);

    // When
    const first = await ProductReleaseDomain.markEditableSectionShared(
      section.id
    );
    const second = await ProductReleaseDomain.markEditableSectionShared(
      section.id
    );

    // Then
    expect(first).toMatchObject({ id: section.id });
    expect(first?.shared_at).toBeInstanceOf(Date);
    expect(second).toBeUndefined();
  });

  it('should leave the section untouched when its release is published', async () => {
    // Given
    const section = await givenSection(ProductReleaseStatus.Published);

    // When
    const shared = await ProductReleaseDomain.markEditableSectionShared(
      section.id
    );

    // Then
    expect(shared).toBeUndefined();
    const [saved] = await TestHelper.productReleaseSection.loadAll({
      id: section.id,
    });
    expect(saved).toMatchObject({ shared_at: null });
  });
});

describe('loadPreviousSharedAt', () => {
  it('should answer the latest share of the other sections of the product only', async () => {
    // Given
    const earlier = new Date('2026-11-01T10:00:00.000Z');
    const later = new Date('2026-12-01T10:00:00.000Z');
    const published = await givenRelease(ProductReleaseStatus.Published);
    const otherPublished = await givenRelease(ProductReleaseStatus.Published);
    const draft = await givenRelease(ProductReleaseStatus.Draft);
    const create = (
      releaseId: ProductReleaseId,
      product: FiligranProduct,
      shared_at: Date | null
    ) =>
      TestHelper.productReleaseSection.create({
        product_release_id: releaseId,
        product,
        shared_at,
      });
    await create(published.id, FiligranProduct.Opencti, earlier);
    await create(otherPublished.id, FiligranProduct.Opencti, later);
    await create(
      published.id,
      FiligranProduct.Openaev,
      new Date('2026-12-15T10:00:00.000Z')
    );
    const current = await create(draft.id, FiligranProduct.Opencti, null);

    // When
    const previousSharedAt =
      await ProductReleaseDomain.loadPreviousSharedAt(current);
    const noPreviousSharedAt = await ProductReleaseDomain.loadPreviousSharedAt({
      id: current.id,
      product: FiligranProduct.Xtmone,
    });

    // Then
    expect(previousSharedAt).toEqual(later);
    expect(noPreviousSharedAt).toBeNull();
  });
});
