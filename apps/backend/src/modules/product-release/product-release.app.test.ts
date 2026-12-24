import config from 'config';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeOffsetCursor } from '../../../knexfile';
import {
  buildImageUpload,
  HTML_CONTENT,
  PNG_CONTENT,
  SVG_CONTENT,
  WEBP_CONTENT,
} from '../../../tests/helper/image-upload.fixture';
import type { Cleanup } from '../../../tests/helper/test.helper';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  NewsFeedItemMetadataKey,
  NewsFeedItemType,
  PlatformIdentifier,
  ProductReleaseStatus,
  ServiceRestriction,
  Timeline,
} from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import { requestContext } from '../../context/request.context';
import { DocumentId } from '../../model/kanel/public/Document';
import { EpicId, EpicMutator } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ProductReleaseSectionId } from '../../model/kanel/public/ProductReleaseSection';
import { ProductVersionId } from '../../model/kanel/public/ProductVersion';
import { ADMIN_UUID } from '../../portal.const';
import { MinIOClient } from '../../thirdparty/minio/client';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import { TEAMS_NOTIFICATION_QUEUES } from '../../thirdparty/pgboss/teams-notification.jobs';
import { logApp } from '../../utils/app-logger.util';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  NotFoundErrorCode,
  UnknownErrorCode,
} from '../../utils/error/error.code';
import { assertUuid } from '../../utils/uuid.util';
import { DocumentDomain } from '../document/domain/document.domain';
import { NewsFeedDomain } from '../news-feed/news-feed.domain';
import {
  ProductReleaseApp,
  ProductReleaseModelConnection,
} from './product-release.app';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  ProductReleaseDescriptionMaxLength,
  ProductReleaseFirstShareBaselineVersion,
  ProductReleaseImageMaxBytes,
  ProductReleaseProducts,
  ProductReleaseSectionDescriptionMaxLength,
  ProductReleaseTitleMaxLength,
} from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';
import {
  buildProductReleaseLink,
  extractProductReleaseImageIds,
  productReleaseImageUrl,
} from './product-release.helper';

const CREATED_AT = new Date('2026-12-01T10:00:00.000Z');
const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');
const SHARED_AT = new Date('2026-12-10T10:00:00.000Z');
const SAVED_DESCRIPTION = '<p>Saved</p>';
const UNKNOWN_EPIC_ID = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b';
const BASE_URL_FRONT = config.get<string>('base_url_front');
const UNKNOWN_SECTION_ID = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

describe('loadPublishedProductReleases', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should ask the domain for a page between 1 and 20 releases', async () => {
    // Given
    const load = vi
      .spyOn(ProductReleaseDomain, 'loadPublishedProductReleases')
      .mockResolvedValue({ totalCount: 0, edges: [] });

    // When
    await ProductReleaseApp.loadPublishedProductReleases({
      first: -1,
      searchTerm: 'zebra',
    });
    await ProductReleaseApp.loadPublishedProductReleases({
      first: 21,
      searchTerm: 'zebra',
    });

    // Then
    expect(load).toHaveBeenNthCalledWith(1, {
      first: 1,
      after: encodeOffsetCursor(0),
      searchTerm: 'zebra',
    });
    expect(load).toHaveBeenNthCalledWith(2, {
      first: 20,
      after: encodeOffsetCursor(0),
      searchTerm: 'zebra',
    });
  });

  describe('around a shared release', () => {
    const PAGE_SIZE = 10;
    const PUBLISHED_COUNT = 14;
    const UNMATCHED_SEARCH = 'no release matches this search';
    const publicationDateAt = (index: number) =>
      new Date(Date.UTC(2099, 0, PUBLISHED_COUNT - index));

    let publishedIds: ProductReleaseId[];
    const createdIds: ProductReleaseId[] = [];

    const loadPage = (args: {
      first?: number;
      after?: string | null;
      before?: string | null;
      searchTerm?: string;
      releaseId?: string;
    }) =>
      ProductReleaseApp.loadPublishedProductReleases({
        first: PAGE_SIZE,
        ...args,
      });

    const idsOf = ({ edges }: ProductReleaseModelConnection) =>
      edges.map(({ node }) => node.id);

    beforeEach(async () => {
      publishedIds = [];
      for (let index = 0; index < PUBLISHED_COUNT; index++) {
        const release = await TestHelper.productRelease.create({
          status: ProductReleaseStatus.Published,
          external_published_at: publicationDateAt(index),
        });
        publishedIds.push(release.id);
      }
      createdIds.push(...publishedIds);
    });

    afterEach(async () => {
      for (const id of createdIds.splice(0)) {
        await TestHelper.productRelease.delete({ id });
      }
    });

    it('should return the 5 newer releases, the release and the older ones, ignoring the search, when the release is in the middle of the list', async () => {
      // Given
      const releaseId = toGlobalId('ProductRelease', publishedIds[8]!);

      // When
      const page = await loadPage({
        releaseId,
        searchTerm: UNMATCHED_SEARCH,
      });

      // Then
      expect(idsOf(page)).toEqual(publishedIds.slice(3, 3 + PAGE_SIZE));
    });

    it('should keep the release last in the page when the page holds fewer releases than the window', async () => {
      // Given
      const releaseId = toGlobalId('ProductRelease', publishedIds[8]!);

      // When
      const page = await loadPage({ releaseId, first: 3 });

      // Then
      expect(idsOf(page)).toEqual(publishedIds.slice(6, 9));
    });

    it('should return the first page when the release is among the 5 newest', async () => {
      // Given
      const releaseId = toGlobalId('ProductRelease', publishedIds[2]!);

      // When
      const page = await loadPage({ releaseId });

      // Then
      expect(idsOf(page)).toEqual(publishedIds.slice(0, PAGE_SIZE));
    });

    it.each([
      {
        label: 'unknown',
        givenReleaseId: async () => toGlobalId('ProductRelease', uuidv4()),
      },
      {
        label: 'the id of another type',
        givenReleaseId: async () => toGlobalId('Document', publishedIds[8]!),
      },
      { label: 'malformed', givenReleaseId: async () => 'not-an-id' },
    ])(
      'should return the first page, ignoring the search, when the release is $label',
      async ({ givenReleaseId }) => {
        // Given
        const releaseId = await givenReleaseId();

        // When
        const page = await loadPage({
          releaseId,
          searchTerm: UNMATCHED_SEARCH,
        });

        // Then
        expect(idsOf(page)).toEqual(publishedIds.slice(0, PAGE_SIZE));
      }
    );

    it('should return the newer releases when given the start cursor of a page as before', async () => {
      // Given
      const window = await loadPage({
        releaseId: toGlobalId('ProductRelease', publishedIds[8]!),
      });

      // When
      const page = await loadPage({ before: window.pageInfo.startCursor });

      // Then
      expect(idsOf(page)).toEqual(publishedIds.slice(0, 3));
    });

    it('should return the page size of newer releases when given a deep start cursor as before', async () => {
      // Given
      const before = encodeOffsetCursor(PUBLISHED_COUNT);

      // When
      const page = await loadPage({ first: 2, before });

      // Then
      expect(idsOf(page)).toEqual(
        publishedIds.slice(PUBLISHED_COUNT - 3, PUBLISHED_COUNT - 1)
      );
    });

    it.each([
      { label: 'the first page', after: undefined, hasPreviousPage: false },
      {
        label: 'a later page',
        after: encodeOffsetCursor(PAGE_SIZE),
        hasPreviousPage: true,
      },
    ])(
      'should report hasPreviousPage $hasPreviousPage when loading $label',
      async ({ after, hasPreviousPage }) => {
        // When
        const page = await loadPage({ after });

        // Then
        expect(page.pageInfo).toMatchObject({ hasPreviousPage });
      }
    );
  });
});

describe('loadTeamsChannels', () => {
  const channels = portalConfig.product_release_teams_channels;
  const initialChannels = { ...channels };

  afterEach(() => {
    Object.assign(channels, initialChannels);
  });

  it('should answer one entry per product, with no url for the products that are not configured', () => {
    // Given
    for (const product of ProductReleaseProducts) {
      channels[product] = { channel_id: '', group_id: '' };
    }
    channels[FiligranProduct.Opencti] = {
      channel_id: '19:abc@thread.tacv2',
      group_id: 'd1e2f3',
    };
    channels[FiligranProduct.Openaev] = {
      channel_id: '19:abc@thread.tacv2',
      group_id: '',
    };

    // When
    const result = ProductReleaseApp.loadTeamsChannels();

    // Then
    expect(result).toEqual(
      ProductReleaseProducts.map((product) => ({
        product,
        url:
          product === FiligranProduct.Opencti
            ? 'https://teams.microsoft.com/l/channel/19%3Aabc%40thread.tacv2/channel?groupId=d1e2f3'
            : null,
      }))
    );
  });
});

describe('getDate', () => {
  it.each([
    {
      status: ProductReleaseStatus.Draft,
      label: 'creation date',
      expected: CREATED_AT,
    },
    {
      status: ProductReleaseStatus.Published,
      label: 'external publication date',
      expected: EXTERNAL_PUBLISHED_AT,
    },
  ])(
    'should return the $label when the release is $status',
    ({ status, expected }) => {
      // Given
      const productRelease = {
        status,
        created_at: CREATED_AT,
        external_published_at: EXTERNAL_PUBLISHED_AT,
      };

      // When
      const result = ProductReleaseApp.getDate(productRelease);

      // Then
      expect(result).toEqual(expected);
    }
  );
});

describe('createProductRelease', () => {
  afterEach(async () => {
    await TestHelper.productRelease.delete({
      status: ProductReleaseStatus.Draft,
    });
  });

  it('should create a draft with one empty section per product of a release when no draft exists', async () => {
    // When
    const productRelease = await ProductReleaseApp.createProductRelease();

    // Then
    const sections = await TestHelper.productReleaseSection.loadAll({
      product_release_id: productRelease.id,
    });
    expect(
      sections
        .map(({ product, description, shared_at }) => ({
          product,
          description,
          shared_at,
        }))
        .sort((a, b) => a.product.localeCompare(b.product))
    ).toEqual(
      [...ProductReleaseProducts].sort().map((product) => ({
        product,
        description: '',
        shared_at: null,
      }))
    );
  });

  it('should refuse with PRODUCT_RELEASE_DRAFT_ALREADY_EXISTS when a draft exists', async () => {
    // Given
    await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });

    // When
    const creation = ProductReleaseApp.createProductRelease();

    // Then
    await expect(creation).rejects.toThrow(
      AlreadyExistsErrorCode.ProductReleaseDraftAlreadyExists
    );
  });

  it('should create one draft only when two creations run concurrently', async () => {
    // When
    const results = await Promise.allSettled([
      ProductReleaseApp.createProductRelease(),
      ProductReleaseApp.createProductRelease(),
    ]);

    // Then
    expect(
      results
        .map((result) =>
          result.status === 'rejected' ? result.reason.message : 'created'
        )
        .sort()
    ).toEqual(
      [
        'created',
        AlreadyExistsErrorCode.ProductReleaseDraftAlreadyExists,
      ].sort()
    );
  });
});

describe('updateSection', () => {
  const createdEpicIds: EpicId[] = [];

  const givenEpic = async (data: EpicMutator = {}) => {
    const epic = await TestHelper.epic.create({
      uploader_id: ADMIN_UUID,
      products: [FiligranProduct.Opencti],
      ...data,
    });
    if (!epic) {
      throw new Error('The epic was not created');
    }
    createdEpicIds.push(epic.id);
    return epic;
  };

  const givenSection = async ({
    status = ProductReleaseStatus.Draft,
    shared_at = null,
  }: {
    status?: ProductReleaseStatus;
    shared_at?: Date | null;
  } = {}) => {
    const release = await TestHelper.productRelease.create({
      status,
      external_published_at:
        status === ProductReleaseStatus.Published
          ? EXTERNAL_PUBLISHED_AT
          : null,
    });
    return TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      product: FiligranProduct.Opencti,
      description: SAVED_DESCRIPTION,
      shared_at,
    });
  };

  afterEach(async () => {
    await TestHelper.productRelease.delete({
      status: ProductReleaseStatus.Draft,
    });
    await TestHelper.productRelease.delete({
      external_published_at: EXTERNAL_PUBLISHED_AT,
    });
    for (const id of createdEpicIds.splice(0)) {
      await TestHelper.epic.delete({ id });
    }
  });

  it('should save the sanitized description when the section is not shared', async () => {
    // Given
    const section = await givenSection();

    // When
    const updated = await ProductReleaseApp.updateSection({
      id: section.id,
      description: '<p>New <b>OpenCTI</b></p><script>alert(1)</script>',
      epicIds: [],
    });

    // Then
    expect(updated).toMatchObject({
      id: section.id,
      description: '<p>New <b>OpenCTI</b></p>',
    });
  });

  it('should replace the linked epics of the section when epics are already linked', async () => {
    // Given
    const section = await givenSection();
    const previous = await givenEpic();
    const next = await givenEpic();
    await TestHelper.productReleaseSectionEpic.create({
      product_release_section_id: section.id,
      epic_id: previous.id,
    });

    // When
    await ProductReleaseApp.updateSection({
      id: section.id,
      description: SAVED_DESCRIPTION,
      epicIds: [next.id, next.id],
    });

    // Then
    const links = await TestHelper.productReleaseSectionEpic.loadAll({
      product_release_section_id: section.id,
    });
    expect(links).toMatchObject([
      { product_release_section_id: section.id, epic_id: next.id },
    ]);
  });

  it.each([
    {
      label: 'the section is shared',
      section: { shared_at: SHARED_AT },
    },
    {
      label: 'the release is published',
      section: { status: ProductReleaseStatus.Published },
    },
  ])(
    'should refuse with PRODUCT_RELEASE_SECTION_SHARED when $label',
    async ({ section: sectionState }) => {
      // Given
      const section = await givenSection(sectionState);

      // When
      const update = ProductReleaseApp.updateSection({
        id: section.id,
        description: 'Too late',
        epicIds: [],
      });

      // Then
      await expect(update).rejects.toThrow(
        BadRequestErrorCode.ProductReleaseSectionShared
      );
    }
  );

  it.each([
    { length: ProductReleaseSectionDescriptionMaxLength, saved: true },
    { length: ProductReleaseSectionDescriptionMaxLength + 1, saved: false },
  ])(
    'should answer saved=$saved when the sanitized description is $length characters long',
    async ({ length, saved }) => {
      // Given
      const section = await givenSection();
      const description = `<p>${'a'.repeat(length - '<p></p>'.length)}</p><script>${'b'.repeat(100)}</script>`;

      // When
      const update = ProductReleaseApp.updateSection({
        id: section.id,
        description,
        epicIds: [],
      }).then(
        () => 'saved',
        (error: Error) => error.message
      );

      // Then
      expect(await update).toBe(
        saved
          ? 'saved'
          : BadRequestErrorCode.ProductReleaseSectionDescriptionTooLong
      );
    }
  );

  it.each([
    { label: 'inactive', epic: { active: false } },
    { label: 'finished', epic: { timeline: Timeline.Finished } },
    {
      label: 'of another product',
      epic: { products: [FiligranProduct.Openaev] },
    },
  ])(
    'should refuse with INVALID_PRODUCT_RELEASE_EPIC when an epic is $label',
    async ({ epic: epicData }) => {
      // Given
      const section = await givenSection();
      const valid = await givenEpic();
      const invalid = await givenEpic(epicData);

      // When
      const update = ProductReleaseApp.updateSection({
        id: section.id,
        description: SAVED_DESCRIPTION,
        epicIds: [valid.id, invalid.id],
      });

      // Then
      await expect(update).rejects.toThrow(
        BadRequestErrorCode.InvalidProductReleaseEpic
      );
    }
  );

  it.each([
    { label: 'inactive', epic: { active: false } },
    { label: 'finished', epic: { timeline: Timeline.Finished } },
  ])(
    'should keep an epic already linked to the section when it has become $label',
    async ({ epic: epicData }) => {
      // Given
      const section = await givenSection();
      const linked = await givenEpic(epicData);
      await TestHelper.productReleaseSectionEpic.create({
        product_release_section_id: section.id,
        epic_id: linked.id,
      });

      // When
      await ProductReleaseApp.updateSection({
        id: section.id,
        description: SAVED_DESCRIPTION,
        epicIds: [linked.id],
      });

      // Then
      const links = await TestHelper.productReleaseSectionEpic.loadAll({
        product_release_section_id: section.id,
      });
      expect(links).toMatchObject([
        { product_release_section_id: section.id, epic_id: linked.id },
      ]);
    }
  );

  it.each([
    { label: 'not a uuid', epicId: 'not-a-uuid' },
    { label: 'unknown', epicId: UNKNOWN_EPIC_ID },
  ])(
    'should refuse with INVALID_PRODUCT_RELEASE_EPIC when an epic id is $label',
    async ({ epicId }) => {
      // Given
      const section = await givenSection();

      // When
      const update = ProductReleaseApp.updateSection({
        id: section.id,
        description: SAVED_DESCRIPTION,
        epicIds: [epicId],
      });

      // Then
      await expect(update).rejects.toThrow(
        BadRequestErrorCode.InvalidProductReleaseEpic
      );
    }
  );

  it('should keep the saved description when the epics are refused', async () => {
    // Given
    const section = await givenSection();

    // When
    await ProductReleaseApp.updateSection({
      id: section.id,
      description: 'Not saved',
      epicIds: [UNKNOWN_EPIC_ID],
    }).catch(() => undefined);

    // Then
    const [saved] = await TestHelper.productReleaseSection.loadAll({
      id: section.id,
    });
    expect(saved).toMatchObject({ description: SAVED_DESCRIPTION });
  });
});

describe('images missing from a description', () => {
  const REMOVED_IMAGE_MINIO_NAME = 'removed-release-image';

  const createdReleaseIds: ProductReleaseId[] = [];

  const givenDraft = async (description?: string | null) => {
    const release = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
      description,
    });
    createdReleaseIds.push(release.id);
    return release;
  };

  const givenSectionWithImages = async (
    description: (keptId: DocumentId) => string
  ) => {
    const keptId = assertUuid<DocumentId>(uuidv4());
    const release = await givenDraft();
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: release.id,
      description: description(keptId),
    });
    await TestHelper.productReleaseImage.create(
      { product_release_section_id: section.id },
      { id: keptId }
    );
    await TestHelper.productReleaseImage.create({
      product_release_section_id: section.id,
    });
    return { section, keptId };
  };

  const loadImageIds = async () =>
    (
      await TestHelper.document.loadAll({
        type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
      })
    ).map(({ id }) => id);

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const id of createdReleaseIds.splice(0)) {
      await TestHelper.productRelease.delete({ id });
    }
    await TestHelper.document.delete({
      type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
    });
  });

  it('should delete only the section image the description no longer shows when it still shows the other one', async () => {
    // Given
    vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
    const { section, keptId } = await givenSectionWithImages(
      (id) => `<p><img src="${productReleaseImageUrl(id)}" alt="diagram"></p>`
    );

    // When
    await ProductReleaseApp.deleteSectionImagesMissingFromDescription(
      section.id
    );

    // Then
    expect(await loadImageIds()).toEqual([keptId]);
  });

  it.each([
    { label: 'no image', description: 'No image left' },
    { label: 'no description', description: null },
  ])(
    'should delete every image of the release when the release shows $label',
    async ({ description }) => {
      // Given
      vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
      const release = await givenDraft(description);
      await TestHelper.productReleaseImage.create({
        product_release_id: release.id,
      });
      await TestHelper.productReleaseImage.create({
        product_release_id: release.id,
      });

      // When
      await ProductReleaseApp.deleteReleaseImagesMissingFromDescription(
        release.id
      );

      // Then
      expect(await loadImageIds()).toEqual([]);
    }
  );

  it('should delete the stored file of the release image the description no longer shows', async () => {
    // Given
    const deleteFile = vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
    const keptId = assertUuid<DocumentId>(uuidv4());
    const release = await givenDraft(
      `![diagram](${productReleaseImageUrl(keptId)})`
    );
    await TestHelper.productReleaseImage.create(
      { product_release_id: release.id },
      { id: keptId }
    );
    await TestHelper.productReleaseImage.create(
      { product_release_id: release.id },
      { minio_name: REMOVED_IMAGE_MINIO_NAME }
    );

    // When
    await ProductReleaseApp.deleteReleaseImagesMissingFromDescription(
      release.id
    );

    // Then
    expect(deleteFile).toHaveBeenCalledExactlyOnceWith(
      REMOVED_IMAGE_MINIO_NAME
    );
  });
});

describe('release marketing', () => {
  const MARKETING_TITLE = 'December release';
  const MARKETING_DESCRIPTION = '## What is new';
  const PUBLISHED_AT = new Date('2026-12-21T09:00:00.000Z');

  const createdReleaseIds: ProductReleaseId[] = [];

  const givenRelease = async ({
    status = ProductReleaseStatus.Draft,
    sharedAt = [SHARED_AT, SHARED_AT],
    description = null,
  }: {
    status?: ProductReleaseStatus;
    sharedAt?: (Date | null)[];
    description?: string | null;
  } = {}) => {
    const release = await TestHelper.productRelease.create({
      status,
      description,
      external_published_at:
        status === ProductReleaseStatus.Published
          ? EXTERNAL_PUBLISHED_AT
          : null,
    });
    createdReleaseIds.push(release.id);
    for (const [index, shared_at] of sharedAt.entries()) {
      await TestHelper.productReleaseSection.create({
        product_release_id: release.id,
        product: ProductReleaseProducts[index],
        shared_at,
      });
    }
    return release;
  };

  const givenReleaseShowingImage = async () => {
    const imageId = assertUuid<DocumentId>(uuidv4());
    const release = await givenRelease({
      description: `![diagram](${productReleaseImageUrl(imageId)})`,
    });
    await TestHelper.productReleaseImage.create(
      { product_release_id: release.id },
      { id: imageId }
    );
    return release;
  };

  const loadImageIds = async () =>
    (
      await TestHelper.document.loadAll({
        type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
      })
    ).map(({ id }) => id);

  const refusals = [
    {
      label: 'a section of the release is not shared',
      given: () => givenRelease({ sharedAt: [SHARED_AT, null] }),
      code: BadRequestErrorCode.ProductReleaseSectionsNotShared,
    },
    {
      label: 'the release is published',
      given: () => givenRelease({ status: ProductReleaseStatus.Published }),
      code: BadRequestErrorCode.ProductReleasePublished,
    },
    {
      label: 'the release does not exist',
      given: async () => ({ id: assertUuid<ProductReleaseId>(uuidv4()) }),
      code: NotFoundErrorCode.NotFound,
    },
  ];

  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await TestHelper.newsFeed.deleteItem({
      type: NewsFeedItemType.ProductRelease,
    });
    for (const id of createdReleaseIds.splice(0)) {
      await TestHelper.productRelease.delete({ id });
    }
    await TestHelper.document.delete({
      type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
    });
  });

  describe('updateMarketing', () => {
    it.each([
      {
        label: 'filled',
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
      },
      { label: 'empty', title: '', description: '' },
    ])(
      'should save the $label title and description when every section is shared',
      async ({ title, description }) => {
        // Given
        const release = await givenRelease();

        // When
        await ProductReleaseApp.updateMarketing({
          id: release.id,
          title,
          description,
        });

        // Then
        expect(
          await ProductReleaseDomain.loadProductReleaseById(release.id)
        ).toMatchObject({
          title,
          description,
          status: ProductReleaseStatus.Draft,
        });
      }
    );

    it.each(refusals)(
      'should refuse with $code when $label',
      async ({ given, code }) => {
        // Given
        const release = await given();

        // When
        const update = ProductReleaseApp.updateMarketing({
          id: release.id,
          title: MARKETING_TITLE,
          description: MARKETING_DESCRIPTION,
        });

        // Then
        await expect(update).rejects.toThrow(code);
      }
    );

    it.each([
      {
        label: 'the title and the description are at their maximum length',
        title: 'a'.repeat(ProductReleaseTitleMaxLength),
        description: 'a'.repeat(ProductReleaseDescriptionMaxLength),
        outcome: 'saved',
      },
      {
        label: 'the title is one character too long',
        title: 'a'.repeat(ProductReleaseTitleMaxLength + 1),
        description: MARKETING_DESCRIPTION,
        outcome: BadRequestErrorCode.ProductReleaseTitleTooLong,
      },
      {
        label: 'the description is one character too long',
        title: MARKETING_TITLE,
        description: 'a'.repeat(ProductReleaseDescriptionMaxLength + 1),
        outcome: BadRequestErrorCode.ProductReleaseDescriptionTooLong,
      },
    ])(
      'should answer $outcome when $label',
      async ({ title, description, outcome }) => {
        // Given
        const release = await givenRelease();

        // When
        const update = ProductReleaseApp.updateMarketing({
          id: release.id,
          title,
          description,
        }).then(
          () => 'saved',
          (error: Error) => error.message
        );

        // Then
        expect(await update).toBe(outcome);
      }
    );

    it('should delete the release image when the saved description no longer shows it', async () => {
      // Given
      vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
      const release = await givenReleaseShowingImage();

      // When
      await ProductReleaseApp.updateMarketing({
        id: release.id,
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
      });

      // Then
      expect(await loadImageIds()).toEqual([]);
    });
  });

  describe('publishProductRelease', () => {
    it('should publish the release with its title, description and publication date when every section is shared', async () => {
      // Given
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(PUBLISHED_AT);
      const release = await givenRelease();

      // When
      await ProductReleaseApp.publishProductRelease({
        id: release.id,
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
      });

      // Then
      expect(
        await ProductReleaseDomain.loadProductReleaseById(release.id)
      ).toMatchObject({
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
        status: ProductReleaseStatus.Published,
        external_published_at: PUBLISHED_AT,
      });
    });

    it('should enqueue the product_release_published event with public image urls when the release is published', async () => {
      // Given
      const send = vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      const imageId = assertUuid<DocumentId>(uuidv4());
      const description = `![diagram](${productReleaseImageUrl(imageId)})`;
      const release = await givenRelease();

      // When
      await ProductReleaseApp.publishProductRelease({
        id: release.id,
        title: MARKETING_TITLE,
        description,
      });

      // Then
      expect(send).toHaveBeenCalledExactlyOnceWith(
        TEAMS_NOTIFICATION_QUEUES.SEND,
        {
          event: 'product_release_published',
          payload: {
            title: MARKETING_TITLE,
            description: `![diagram](${BASE_URL_FRONT}${productReleaseImageUrl(imageId)})`,
            release_link: `${BASE_URL_FRONT}/redirect/xtm_platform_releases/${encodeURIComponent(toGlobalId('ProductRelease', release.id))}`,
          },
        }
      );
    });

    it('should keep the release a draft when the event cannot be enqueued', async () => {
      // Given
      vi.spyOn(PgBossProducer, 'send').mockRejectedValue(
        new Error('queue unavailable')
      );
      const release = await givenRelease();

      // When
      await ProductReleaseApp.publishProductRelease({
        id: release.id,
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
      }).catch(() => undefined);

      // Then
      expect(
        await ProductReleaseDomain.loadProductReleaseById(release.id)
      ).toMatchObject({
        title: null,
        status: ProductReleaseStatus.Draft,
      });
    });

    it.each([
      { label: 'title', title: '  ', description: MARKETING_DESCRIPTION },
      { label: 'description', title: MARKETING_TITLE, description: '\n' },
    ])(
      'should refuse with PRODUCT_RELEASE_MARKETING_INCOMPLETE when the $label is blank',
      async ({ title, description }) => {
        // Given
        const release = await givenRelease();

        // When
        const publication = ProductReleaseApp.publishProductRelease({
          id: release.id,
          title,
          description,
        });

        // Then
        await expect(publication).rejects.toThrow(
          BadRequestErrorCode.ProductReleaseMarketingIncomplete
        );
      }
    );

    it.each([
      {
        label: 'title',
        title: 'a'.repeat(ProductReleaseTitleMaxLength + 1),
        description: MARKETING_DESCRIPTION,
        code: BadRequestErrorCode.ProductReleaseTitleTooLong,
      },
      {
        label: 'description',
        title: MARKETING_TITLE,
        description: 'a'.repeat(ProductReleaseDescriptionMaxLength + 1),
        code: BadRequestErrorCode.ProductReleaseDescriptionTooLong,
      },
    ])(
      'should refuse with $code when the $label is one character too long',
      async ({ title, description, code }) => {
        // Given
        const send = vi
          .spyOn(PgBossProducer, 'send')
          .mockResolvedValue('job-id');
        const release = await givenRelease();

        // When
        const publication = ProductReleaseApp.publishProductRelease({
          id: release.id,
          title,
          description,
        });

        // Then
        await expect(publication).rejects.toThrow(code);
        expect(send).not.toHaveBeenCalled();
      }
    );

    it.each(refusals)(
      'should refuse with $code when $label',
      async ({ given, code }) => {
        // Given
        const send = vi
          .spyOn(PgBossProducer, 'send')
          .mockResolvedValue('job-id');
        const release = await given();

        // When
        const publication = ProductReleaseApp.publishProductRelease({
          id: release.id,
          title: MARKETING_TITLE,
          description: MARKETING_DESCRIPTION,
        });

        // Then
        await expect(publication).rejects.toThrow(code);
        expect(send).not.toHaveBeenCalled();
      }
    );

    describe('news feed items', () => {
      const createdVersionIds: ProductVersionId[] = [];

      const loadReleaseItems = () =>
        TestHelper.newsFeed.loadItems({
          type: NewsFeedItemType.ProductRelease,
        });

      const loadMetadataByProduct = async () => {
        const entries = await Promise.all(
          (await loadReleaseItems()).map(async (item) => {
            const metadata = await TestHelper.newsFeed.loadMetadata({
              news_feed_item_id: item.id,
            });
            return [
              item.platform_identifier,
              {
                item,
                metadata: Object.fromEntries(
                  metadata.map(({ key, value }) => [key, value])
                ),
              },
            ] as const;
          })
        );
        return Object.fromEntries(entries);
      };

      const givenSectionVersions = async (
        releaseId: ProductReleaseId,
        product: FiligranProduct,
        versions: string[]
      ) => {
        const [section] = await TestHelper.productReleaseSection.loadAll({
          product_release_id: releaseId,
          product,
        });
        for (const version of versions) {
          const productVersion = await TestHelper.productVersion.create({
            product,
            version,
          });
          createdVersionIds.push(productVersion.id);
          await TestHelper.productReleaseSectionProductVersion.create({
            section_id: section!.id,
            product_version_id: productVersion.id,
          });
        }
      };

      const givenReleaseOfAllProducts = () =>
        givenRelease({
          sharedAt: ProductReleaseProducts.map(() => SHARED_AT),
        });

      const publish = (id: ProductReleaseId) =>
        ProductReleaseApp.publishProductRelease({
          id,
          title: MARKETING_TITLE,
          description: MARKETING_DESCRIPTION,
        });

      beforeEach(() => {
        vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      });

      afterEach(async () => {
        for (const id of createdVersionIds.splice(0)) {
          await TestHelper.productVersion.delete({ id });
        }
      });

      it('should create one item per product with the title, the publication date and its versions, newest first', async () => {
        // Given
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(PUBLISHED_AT);
        const release = await givenReleaseOfAllProducts();
        await givenSectionVersions(release.id, FiligranProduct.Opencti, [
          '7.990101.0',
          '7.990102.0',
        ]);
        await givenSectionVersions(release.id, FiligranProduct.Openaev, [
          '3.990101.0',
        ]);

        // When
        await publish(release.id);

        // Then
        expect(await loadReleaseItems()).toHaveLength(2);
        const byProduct = await loadMetadataByProduct();
        for (const [platformIdentifier, versions] of [
          [PlatformIdentifier.Opencti, ['7.990102.0', '7.990101.0']],
          [PlatformIdentifier.Openaev, ['3.990101.0']],
        ] as const) {
          const { item, metadata } = byProduct[platformIdentifier]!;
          expect(item).toMatchObject({
            title: MARKETING_TITLE,
            key: release.id,
            creation_date: PUBLISHED_AT,
            is_deleted: false,
          });
          expect(metadata).toEqual({
            [NewsFeedItemMetadataKey.UrlPath]: `redirect/news-feed/${item.id}`,
            [NewsFeedItemMetadataKey.ProductReleaseId]: release.id,
            [NewsFeedItemMetadataKey.ProductVersions]: JSON.stringify(versions),
          });
        }
      });

      it('should create items without versions metadata when the release has no version', async () => {
        // Given
        const release = await givenReleaseOfAllProducts();

        // When
        await publish(release.id);

        // Then
        const byProduct = await loadMetadataByProduct();
        expect(Object.keys(byProduct).sort()).toEqual([
          PlatformIdentifier.Openaev,
          PlatformIdentifier.Opencti,
        ]);
        for (const { item, metadata } of Object.values(byProduct)) {
          expect(metadata).toEqual({
            [NewsFeedItemMetadataKey.UrlPath]: `redirect/news-feed/${item.id}`,
            [NewsFeedItemMetadataKey.ProductReleaseId]: release.id,
          });
        }
      });

      it('should keep the release a draft, without any item, when an item cannot be provisioned', async () => {
        // Given
        vi.spyOn(NewsFeedDomain, 'provisionNewsFeedItem')
          .mockResolvedValueOnce()
          .mockRejectedValueOnce(new Error('database unavailable'));
        const release = await givenReleaseOfAllProducts();

        // When
        const publication = publish(release.id);

        // Then
        await expect(publication).rejects.toThrow('database unavailable');
        expect(
          await ProductReleaseDomain.loadProductReleaseById(release.id)
        ).toMatchObject({ status: ProductReleaseStatus.Draft, title: null });
        expect(await loadReleaseItems()).toEqual([]);
      });

      it('should create no item when the publication is refused', async () => {
        // Given
        const release = await givenRelease({ sharedAt: [SHARED_AT, null] });

        // When
        const publication = publish(release.id);

        // Then
        await expect(publication).rejects.toThrow(
          BadRequestErrorCode.ProductReleaseSectionsNotShared
        );
        expect(await loadReleaseItems()).toEqual([]);
      });
    });

    it('should delete the release image when the published description no longer shows it', async () => {
      // Given
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
      const release = await givenReleaseShowingImage();

      // When
      await ProductReleaseApp.publishProductRelease({
        id: release.id,
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
      });

      // Then
      expect(await loadImageIds()).toEqual([]);
    });
  });

  it.each([
    { mutation: 'updateMarketing', run: ProductReleaseApp.updateMarketing },
    {
      mutation: 'publishProductRelease',
      run: ProductReleaseApp.publishProductRelease,
    },
  ])(
    'should return the saved release when $mutation cannot delete the removed images',
    async ({ run }) => {
      // Given
      vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');
      vi.spyOn(DocumentDomain, 'deleteDocumentsWhereIdIn').mockRejectedValue(
        new Error('database unavailable')
      );
      const release = await givenRelease();

      // When
      const saved = run({
        id: release.id,
        title: MARKETING_TITLE,
        description: MARKETING_DESCRIPTION,
      });

      // Then
      await expect(saved).resolves.toMatchObject({
        id: release.id,
        title: MARKETING_TITLE,
      });
    }
  );
});

describe('shareSection', () => {
  const PREVIOUS_SHARED_AT = new Date('2026-12-05T10:00:00.000Z');
  const SHARED_DESCRIPTION = '<p>What is new</p>';
  const RELEASE_TITLE = 'Release 7.1';
  const OWN_ORIGIN = new URL(config.get<string>('base_url_front')).origin;

  const createdReleaseIds: ProductReleaseId[] = [];
  const createdEpicIds: EpicId[] = [];
  const createdVersionIds: ProductVersionId[] = [];
  const cleanups: Cleanup[] = [];
  const BASELINE_VERSION = '7.261101.0';
  const baselines = { ...ProductReleaseFirstShareBaselineVersion };
  let send: ReturnType<typeof mockSend>;

  const mockSend = () =>
    vi.spyOn(PgBossProducer, 'send').mockResolvedValue('job-id');

  const givenRelease = async (status = ProductReleaseStatus.Draft) => {
    const release = await TestHelper.productRelease.create({
      status,
      title: RELEASE_TITLE,
      external_published_at:
        status === ProductReleaseStatus.Published
          ? EXTERNAL_PUBLISHED_AT
          : null,
    });
    createdReleaseIds.push(release.id);
    return release;
  };

  const givenEpic = async (product = FiligranProduct.Opencti) => {
    const epic = await TestHelper.epic.create({
      uploader_id: ADMIN_UUID,
      products: [product],
      timeline: Timeline.Now,
    });
    if (!epic) {
      throw new Error('The epic was not created');
    }
    createdEpicIds.push(epic.id);
    return epic;
  };

  const givenSection = async ({
    releaseId,
    product = FiligranProduct.Opencti,
    description = SHARED_DESCRIPTION,
    shared_at = null,
    withEpic = true,
  }: {
    releaseId: ProductReleaseId;
    product?: FiligranProduct;
    description?: string;
    shared_at?: Date | null;
    withEpic?: boolean;
  }) => {
    const section = await TestHelper.productReleaseSection.create({
      product_release_id: releaseId,
      product,
      description,
      shared_at,
    });
    const epic = withEpic ? await givenEpic(product) : undefined;
    if (epic) {
      await TestHelper.productReleaseSectionEpic.create({
        product_release_section_id: section.id,
        epic_id: epic.id,
      });
    }
    return { section, epic };
  };

  const givenVersion = async (
    product: FiligranProduct,
    version: string,
    created_at: Date
  ) => {
    const productVersion = await TestHelper.productVersion.create({
      product,
      version,
      created_at,
    });
    createdVersionIds.push(productVersion.id);
    return productVersion;
  };

  const queuedPayloads = (event: string) =>
    send.mock.calls
      .map(([, job]) => job as { event: string; payload: unknown })
      .filter((job) => job.event === event)
      .map(({ payload }) => payload);

  const sharedAtOf = async (id: ProductReleaseSectionId) =>
    (await TestHelper.productReleaseSection.loadAll({ id }))[0]?.shared_at;

  const timelineOf = async (id: EpicId) =>
    (await TestHelper.epic.load({ id }))?.timeline;

  // The migrations pre-register the OpenCTI versions, recorded after the dates of these tests
  beforeEach(async () => {
    await TestHelper.productVersion.delete({});
    for (const product of ProductReleaseProducts) {
      ProductReleaseFirstShareBaselineVersion[product] = BASELINE_VERSION;
    }
    send = mockSend();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    Object.assign(ProductReleaseFirstShareBaselineVersion, baselines);
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
    for (const id of createdReleaseIds.splice(0)) {
      await TestHelper.productRelease.delete({ id });
    }
    for (const id of createdEpicIds.splice(0)) {
      await TestHelper.epic.delete({ id });
    }
    for (const id of createdVersionIds.splice(0)) {
      await TestHelper.productVersion.delete({ id });
    }
  });

  it('should set shared_at and finish only the linked epics of the section', async () => {
    // Given
    const release = await givenRelease();
    const { section, epic } = await givenSection({ releaseId: release.id });
    const otherSection = await givenSection({
      releaseId: release.id,
      product: FiligranProduct.Openaev,
    });
    const unlinkedEpic = await givenEpic();

    // When
    const shared = await ProductReleaseApp.shareSection(section.id);

    // Then
    expect(shared).toMatchObject({ id: section.id });
    expect(await sharedAtOf(section.id)).toBeInstanceOf(Date);
    expect(await timelineOf(epic!.id)).toBe(Timeline.Finished);
    expect(await timelineOf(unlinkedEpic.id)).toBe(Timeline.Now);
    expect(await timelineOf(otherSection.epic!.id)).toBe(Timeline.Now);
    expect(await sharedAtOf(otherSection.section.id)).toBeNull();
  });

  it('should queue the product shared event with the description as stored and no version when none is recorded after the baseline', async () => {
    // Given
    const release = await givenRelease();
    const { section } = await givenSection({ releaseId: release.id });

    // When
    await ProductReleaseApp.shareSection(section.id);

    // Then
    expect(send).toHaveBeenCalledExactlyOnceWith(
      TEAMS_NOTIFICATION_QUEUES.SEND,
      {
        event: 'product_release_product_shared',
        payload: {
          product: FiligranProduct.Opencti,
          release_title: RELEASE_TITLE,
          author_email: requestContext.requireUser().email,
          description: SHARED_DESCRIPTION,
          images: [],
          latest_version: null,
          release_link: buildProductReleaseLink(release.id),
        },
      }
    );
    expect(
      await TestHelper.productReleaseSectionProductVersion.loadAll({
        section_id: section.id,
      })
    ).toEqual([]);
  });

  it('should refuse with PRODUCT_RELEASE_FIRST_SHARE_BASELINE_MISSING and write nothing when it is the first share of the product and no baseline is set', async () => {
    // Given
    ProductReleaseFirstShareBaselineVersion[FiligranProduct.Opencti] = null;
    await givenVersion(
      FiligranProduct.Opencti,
      '7.261201.0',
      new Date('2026-12-01T10:00:00.000Z')
    );
    const release = await givenRelease();
    const { section, epic } = await givenSection({ releaseId: release.id });

    // When
    const share = ProductReleaseApp.shareSection(section.id);

    // Then
    await expect(share).rejects.toThrow(
      UnknownErrorCode.ProductReleaseFirstShareBaselineMissing
    );
    expect(await sharedAtOf(section.id)).toBeNull();
    expect(await timelineOf(epic!.id)).toBe(Timeline.Now);
    expect(
      await TestHelper.productReleaseSectionProductVersion.loadAll({
        section_id: section.id,
      })
    ).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it('should attach the versions of the product created since its previous share and announce the highest one', async () => {
    // Given
    const previousRelease = await givenRelease(ProductReleaseStatus.Published);
    await givenSection({
      releaseId: previousRelease.id,
      shared_at: PREVIOUS_SHARED_AT,
      withEpic: false,
    });
    await givenVersion(
      FiligranProduct.Opencti,
      '7.261203.0',
      new Date('2026-12-04T10:00:00.000Z')
    );
    const highest = await givenVersion(
      FiligranProduct.Opencti,
      '7.261207.0',
      new Date('2026-12-06T10:00:00.000Z')
    );
    const createdLast = await givenVersion(
      FiligranProduct.Opencti,
      '7.261205.1',
      new Date('2026-12-07T10:00:00.000Z')
    );
    await givenVersion(
      FiligranProduct.Openaev,
      '3.261208.0',
      new Date('2026-12-08T10:00:00.000Z')
    );
    const release = await givenRelease();
    const { section } = await givenSection({ releaseId: release.id });

    // When
    await ProductReleaseApp.shareSection(section.id);

    // Then
    const links = await TestHelper.productReleaseSectionProductVersion.loadAll({
      section_id: section.id,
    });
    expect(
      links.map(({ product_version_id }) => product_version_id).sort()
    ).toEqual([highest.id, createdLast.id].sort());
    expect(queuedPayloads('product_release_product_shared')).toMatchObject([
      {
        latest_version: {
          version: '7.261207.0',
          created_at: '2026-12-06T10:00:00.000Z',
        },
      },
    ]);
  });

  it('should attach the versions after the baseline of the product when it is the first share', async () => {
    // Given
    ProductReleaseFirstShareBaselineVersion[FiligranProduct.Opencti] =
      '7.261201.0';
    await givenVersion(
      FiligranProduct.Opencti,
      '7.260901.0',
      new Date('2026-12-01T10:00:00.000Z')
    );
    await givenVersion(
      FiligranProduct.Opencti,
      '7.261201.0',
      new Date('2026-12-02T10:00:00.000Z')
    );
    const after = await givenVersion(
      FiligranProduct.Opencti,
      '7.261208.0',
      new Date('2026-12-03T10:00:00.000Z')
    );
    const release = await givenRelease();
    const { section } = await givenSection({ releaseId: release.id });

    // When
    await ProductReleaseApp.shareSection(section.id);

    // Then
    const links = await TestHelper.productReleaseSectionProductVersion.loadAll({
      section_id: section.id,
    });
    expect(links).toMatchObject([
      { section_id: section.id, product_version_id: after.id },
    ]);
  });

  it('should send the images of the description as absolute urls that all appear as a src of the description', async () => {
    // Given
    const firstId = assertUuid<DocumentId>(uuidv4());
    const secondId = assertUuid<DocumentId>(uuidv4());
    const release = await givenRelease();
    const { section } = await givenSection({
      releaseId: release.id,
      description: `<p>Intro</p><p><img src="${productReleaseImageUrl(firstId)}" alt="a"></p><p><img src="${OWN_ORIGIN}${productReleaseImageUrl(secondId)}" alt="b"></p><p><img src="${productReleaseImageUrl(firstId)}" alt="again"></p>`,
    });

    // When
    await ProductReleaseApp.shareSection(section.id);

    // Then
    const [payload] = queuedPayloads('product_release_product_shared') as {
      description: string;
      images: string[];
    }[];
    expect(payload?.images).toEqual([
      `${OWN_ORIGIN}${productReleaseImageUrl(firstId)}`,
      `${OWN_ORIGIN}${productReleaseImageUrl(secondId)}`,
    ]);
    for (const image of payload!.images) {
      expect(payload!.description).toContain(`src="${image}"`);
    }
    expect(payload?.description).not.toContain('src="/productRelease');
  });

  it.each([
    {
      label: 'the description is empty',
      description: '  ',
      withEpic: true,
      error: BadRequestErrorCode.ProductReleaseSectionDescriptionRequired,
    },
    {
      label: 'the description is an empty paragraph',
      description: '<p></p>',
      withEpic: true,
      error: BadRequestErrorCode.ProductReleaseSectionDescriptionRequired,
    },
    {
      label: 'the description is a paragraph with a line break only',
      description: '<p><br></p>',
      withEpic: true,
      error: BadRequestErrorCode.ProductReleaseSectionDescriptionRequired,
    },
    {
      label: 'no epic is linked',
      description: SHARED_DESCRIPTION,
      withEpic: false,
      error: BadRequestErrorCode.ProductReleaseSectionEpicRequired,
    },
  ])(
    'should refuse with $error and write nothing when $label',
    async ({ description, withEpic, error }) => {
      // Given
      const release = await givenRelease();
      const { section, epic } = await givenSection({
        releaseId: release.id,
        description,
        withEpic,
      });

      // When
      const share = ProductReleaseApp.shareSection(section.id);

      // Then
      await expect(share).rejects.toThrow(error);
      expect(await sharedAtOf(section.id)).toBeNull();
      if (epic) {
        expect(await timelineOf(epic.id)).toBe(Timeline.Now);
      }
      expect(send).not.toHaveBeenCalled();
    }
  );

  it.each([
    {
      label: 'already shared',
      status: ProductReleaseStatus.Draft,
      shared_at: SHARED_AT,
    },
    {
      label: 'of a published release',
      status: ProductReleaseStatus.Published,
      shared_at: null,
    },
  ])(
    'should refuse with PRODUCT_RELEASE_SECTION_SHARED and write nothing when the section is $label',
    async ({ status, shared_at }) => {
      // Given
      const release = await givenRelease(status);
      const { section, epic } = await givenSection({
        releaseId: release.id,
        shared_at,
      });

      // When
      const share = ProductReleaseApp.shareSection(section.id);

      // Then
      await expect(share).rejects.toThrow(
        BadRequestErrorCode.ProductReleaseSectionShared
      );
      expect(await sharedAtOf(section.id)).toEqual(shared_at);
      expect(await timelineOf(epic!.id)).toBe(Timeline.Now);
      expect(send).not.toHaveBeenCalled();
    }
  );

  it('should refuse with NOT_FOUND when the section does not exist', async () => {
    // When
    const share = ProductReleaseApp.shareSection(
      assertUuid<ProductReleaseSectionId>(UNKNOWN_SECTION_ID)
    );

    // Then
    await expect(share).rejects.toThrow(NotFoundErrorCode.NotFound);
  });

  it('should roll back the share when the message cannot be queued', async () => {
    // Given
    send.mockRejectedValue(new Error('queue down'));
    const release = await givenRelease();
    const { section, epic } = await givenSection({ releaseId: release.id });

    // When
    const share = ProductReleaseApp.shareSection(section.id);

    // Then
    await expect(share).rejects.toThrow('queue down');
    expect(await sharedAtOf(section.id)).toBeNull();
    expect(await timelineOf(epic!.id)).toBe(Timeline.Now);
  });

  it('should share once and queue one message when two shares of the section run concurrently', async () => {
    // Given
    const release = await givenRelease();
    const { section } = await givenSection({ releaseId: release.id });

    // When
    const results = await Promise.allSettled([
      ProductReleaseApp.shareSection(section.id),
      ProductReleaseApp.shareSection(section.id),
    ]);

    // Then
    expect(
      results.map((result) =>
        result.status === 'rejected' ? result.reason.message : 'shared'
      )
    ).toEqual(
      expect.arrayContaining([
        'shared',
        BadRequestErrorCode.ProductReleaseSectionShared,
      ])
    );
    expect(queuedPayloads('product_release_product_shared')).toHaveLength(1);
  });

  describe('when the fourth section is shared', () => {
    const givenFourSections = async () => {
      const release = await givenRelease();
      const sections = [];
      for (const product of ProductReleaseProducts) {
        sections.push(
          (await givenSection({ releaseId: release.id, product })).section
        );
      }
      return sections;
    };

    const givenMarketingMember = async () => {
      const scene = await TestHelper.releasesScene.create();
      cleanups.push(scene.cleanup);
      const marketing = await TestHelper.releasesScene.createMember(
        scene,
        ServiceRestriction.ManageMarketing
      );
      await TestHelper.releasesScene.createMember(
        scene,
        ServiceRestriction.ManageOpencti
      );
      return (await TestHelper.user.load({ id: marketing })).email;
    };

    it('should queue no marketing message before the fourth share', async () => {
      // Given
      const [first, second, third] = await givenFourSections();

      // When
      await ProductReleaseApp.shareSection(first!.id);
      await ProductReleaseApp.shareSection(second!.id);
      await ProductReleaseApp.shareSection(third!.id);

      // Then
      expect(queuedPayloads('product_release_product_shared')).toHaveLength(3);
      expect(queuedPayloads('product_release_ready_for_marketing')).toEqual([]);
    });

    it('should queue the marketing message with the emails of the MANAGE_MARKETING holders', async () => {
      // Given
      const marketingEmail = await givenMarketingMember();
      const sections = await givenFourSections();

      // When
      for (const { id } of sections) {
        await ProductReleaseApp.shareSection(id);
      }

      // Then
      expect(queuedPayloads('product_release_product_shared')).toHaveLength(4);
      expect(queuedPayloads('product_release_ready_for_marketing')).toEqual([
        {
          release_link: buildProductReleaseLink(
            sections[0]!.product_release_id
          ),
          emails: [marketingEmail],
        },
      ]);
    });

    it('should log a warning and still queue the marketing message when nobody holds MANAGE_MARKETING', async () => {
      // Given
      const warn = vi.spyOn(logApp, 'warn').mockReturnThis();
      const sections = await givenFourSections();

      // When
      for (const { id } of sections) {
        await ProductReleaseApp.shareSection(id);
      }

      // Then
      expect(warn).toHaveBeenCalledOnce();
      expect(queuedPayloads('product_release_ready_for_marketing')).toEqual([
        {
          release_link: buildProductReleaseLink(
            sections[0]!.product_release_id
          ),
          emails: [],
        },
      ]);
    });

    it('should queue the marketing message once when the last two shares run concurrently', async () => {
      // Given
      const [first, second, third, fourth] = await givenFourSections();
      await ProductReleaseApp.shareSection(first!.id);
      await ProductReleaseApp.shareSection(second!.id);

      // When
      await Promise.all([
        ProductReleaseApp.shareSection(third!.id),
        ProductReleaseApp.shareSection(fourth!.id),
      ]);

      // Then
      expect(queuedPayloads('product_release_product_shared')).toHaveLength(4);
      expect(
        queuedPayloads('product_release_ready_for_marketing')
      ).toHaveLength(1);
    });
  });
});

describe('image upload', () => {
  const STORED_MINIO_NAME = 'stored-release-image';

  const createdReleaseIds: ProductReleaseId[] = [];

  const givenRelease = async (sharedAt: (Date | null)[]) => {
    const release = await TestHelper.productRelease.create({
      status: ProductReleaseStatus.Draft,
    });
    createdReleaseIds.push(release.id);
    const sections = [];
    for (const [index, shared_at] of sharedAt.entries()) {
      sections.push(
        await TestHelper.productReleaseSection.create({
          product_release_id: release.id,
          product: ProductReleaseProducts[index],
          shared_at,
        })
      );
    }
    return { release, sections };
  };

  const loadImageIds = async () =>
    (
      await TestHelper.document.loadAll({
        type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
      })
    ).map(({ id }) => id);

  beforeEach(() => {
    vi.spyOn(MinIOClient, 'sendFile').mockResolvedValue({
      minioName: STORED_MINIO_NAME,
    });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    for (const id of createdReleaseIds.splice(0)) {
      await TestHelper.productRelease.delete({ id });
    }
    await TestHelper.document.delete({
      type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
    });
  });

  describe('uploadSectionImage', () => {
    it('should link the image to the section and return its url when the section is not shared', async () => {
      // Given
      const {
        sections: [section],
      } = await givenRelease([null]);

      // When
      const url = await ProductReleaseApp.uploadSectionImage(
        section!.id,
        buildImageUpload()
      );

      // Then
      const [imageId] = await loadImageIds();
      expect(url).toBe(productReleaseImageUrl(imageId!));
      expect(extractProductReleaseImageIds(`<img src="${url}">`)).toEqual([
        imageId,
      ]);
      expect(
        await TestHelper.productReleaseSectionDocument.loadAll({
          product_release_section_id: section!.id,
        })
      ).toMatchObject([
        { product_release_section_id: section!.id, document_id: imageId },
      ]);
    });

    it('should store the image under a generated name when the client sends its own file name', async () => {
      // Given
      const {
        sections: [section],
      } = await givenRelease([null]);

      // When
      await ProductReleaseApp.uploadSectionImage(
        section!.id,
        buildImageUpload()
      );

      // Then
      const [file] = vi.mocked(MinIOClient.sendFile).mock.calls[0]!;
      expect(file.filename).toMatch(/^[0-9a-f-]{36}\.png$/);
      const [image] = await TestHelper.document.loadAll({
        type: PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
      });
      expect(image!.file_name).toBe(file.filename);
    });

    it('should refuse the image and delete it when the section is shared right after the image is linked', async () => {
      // Given
      const {
        sections: [section],
      } = await givenRelease([null]);
      const deleteFile = vi
        .spyOn(MinIOClient, 'deleteFile')
        .mockResolvedValue();
      const insertLink = ProductReleaseDomain.insertImageLinkOfEditableSection;
      vi.spyOn(
        ProductReleaseDomain,
        'insertImageLinkOfEditableSection'
      ).mockImplementation(async (sectionId, documentId) => {
        const linked = await insertLink(sectionId, documentId);
        await ProductReleaseDomain.markEditableSectionShared(sectionId);
        return linked;
      });

      // When
      const upload = ProductReleaseApp.uploadSectionImage(
        section!.id,
        buildImageUpload()
      );

      // Then
      await expect(upload).rejects.toThrow(
        BadRequestErrorCode.ProductReleaseSectionShared
      );
      expect(await loadImageIds()).toEqual([]);
      expect(deleteFile).toHaveBeenCalledExactlyOnceWith(STORED_MINIO_NAME);
    });

    it.each([
      {
        label: 'a section that is shared',
        given: async () => {
          const {
            sections: [section],
          } = await givenRelease([SHARED_AT]);
          return section!.id;
        },
        code: BadRequestErrorCode.ProductReleaseSectionShared,
      },
      {
        label: 'a section that does not exist',
        given: async () => assertUuid<ProductReleaseSectionId>(uuidv4()),
        code: NotFoundErrorCode.NotFound,
      },
    ])(
      'should refuse the upload, keep no image and delete the stored file when the upload targets $label',
      async ({ given, code }) => {
        // Given
        const sectionId = await given();
        const deleteFile = vi
          .spyOn(MinIOClient, 'deleteFile')
          .mockResolvedValue();

        // When
        const upload = ProductReleaseApp.uploadSectionImage(
          sectionId,
          buildImageUpload()
        );

        // Then
        await expect(upload).rejects.toThrow(code);
        expect(await loadImageIds()).toEqual([]);
        expect(deleteFile).toHaveBeenCalledExactlyOnceWith(STORED_MINIO_NAME);
      }
    );

    it.each([
      {
        label: 'an SVG',
        mimetype: 'image/svg+xml',
        bytes: SVG_CONTENT,
      },
      {
        label: 'a WebP image',
        mimetype: 'image/webp',
        bytes: WEBP_CONTENT,
      },
      {
        label: 'a file whose bytes are not a picture',
        mimetype: 'image/png',
        bytes: HTML_CONTENT,
      },
    ])('should refuse $label before storing anything', async (data) => {
      // Given
      const {
        sections: [section],
      } = await givenRelease([null]);

      // When
      const upload = ProductReleaseApp.uploadSectionImage(
        section!.id,
        buildImageUpload({ mimetype: data.mimetype, content: data.bytes })
      );

      // Then
      await expect(upload).rejects.toThrow(
        BadRequestErrorCode.InvalidImageFile
      );
      expect(MinIOClient.sendFile).not.toHaveBeenCalled();
    });

    describe('with an image of the size limit', () => {
      const consumeUploadedFile = () =>
        vi.spyOn(MinIOClient, 'sendFile').mockImplementation(async (file) => {
          for await (const chunk of file.createReadStream()) {
            void chunk;
          }
          return { minioName: STORED_MINIO_NAME };
        });

      it('should accept an image when its size is exactly the limit', async () => {
        // Given
        const {
          sections: [section],
        } = await givenRelease([null]);
        consumeUploadedFile();
        const image = Buffer.concat([
          PNG_CONTENT,
          Buffer.alloc(ProductReleaseImageMaxBytes - PNG_CONTENT.length),
        ]);

        // When
        const url = await ProductReleaseApp.uploadSectionImage(
          section!.id,
          buildImageUpload({ content: image })
        );

        // Then
        const [imageId] = await loadImageIds();
        expect(url).toBe(productReleaseImageUrl(imageId!));
      });

      it('should refuse an image and keep no image when it is over the size limit', async () => {
        // Given
        const {
          sections: [section],
        } = await givenRelease([null]);
        consumeUploadedFile();
        vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
        const oversized = Buffer.concat([
          PNG_CONTENT,
          Buffer.alloc(ProductReleaseImageMaxBytes),
        ]);

        // When
        const upload = ProductReleaseApp.uploadSectionImage(
          section!.id,
          buildImageUpload({ content: oversized })
        );

        // Then
        await expect(upload).rejects.toThrow(
          BadRequestErrorCode.InvalidImageFile
        );
        expect(await loadImageIds()).toEqual([]);
      });
    });
  });

  describe('uploadMarketingImage', () => {
    it('should link the image to the release when every section is shared', async () => {
      // Given
      const { release } = await givenRelease([SHARED_AT, SHARED_AT]);

      // When
      const url = await ProductReleaseApp.uploadMarketingImage(
        release.id,
        buildImageUpload()
      );

      // Then
      const [imageId] = await loadImageIds();
      expect(url).toBe(productReleaseImageUrl(imageId!));
      expect(
        await TestHelper.productReleaseDocument.loadAll({
          product_release_id: release.id,
        })
      ).toMatchObject([
        { product_release_id: release.id, document_id: imageId },
      ]);
    });

    it('should refuse the image and delete it when the release is published right after the image is linked', async () => {
      // Given
      const { release } = await givenRelease([SHARED_AT, SHARED_AT]);
      const deleteFile = vi
        .spyOn(MinIOClient, 'deleteFile')
        .mockResolvedValue();
      const insertLink = ProductReleaseDomain.insertImageLinkOfFullySharedDraft;
      vi.spyOn(
        ProductReleaseDomain,
        'insertImageLinkOfFullySharedDraft'
      ).mockImplementation(async (releaseId, documentId) => {
        const linked = await insertLink(releaseId, documentId);
        await ProductReleaseDomain.publishFullySharedDraft(releaseId, {
          title: 'Release',
          description: 'Description',
        });
        return linked;
      });

      // When
      const upload = ProductReleaseApp.uploadMarketingImage(
        release.id,
        buildImageUpload()
      );

      // Then
      await expect(upload).rejects.toThrow(
        BadRequestErrorCode.ProductReleasePublished
      );
      expect(await loadImageIds()).toEqual([]);
      expect(deleteFile).toHaveBeenCalledExactlyOnceWith(STORED_MINIO_NAME);
    });

    it('should refuse the image when a section is not shared', async () => {
      // Given
      const { release } = await givenRelease([SHARED_AT, null]);
      vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();

      // When
      const upload = ProductReleaseApp.uploadMarketingImage(
        release.id,
        buildImageUpload()
      );

      // Then
      await expect(upload).rejects.toThrow(
        BadRequestErrorCode.ProductReleaseSectionsNotShared
      );
      expect(await loadImageIds()).toEqual([]);
    });
  });

  describe('updateSection image clean-up', () => {
    it('should delete the image the saved description no longer shows when a section is saved', async () => {
      // Given
      vi.spyOn(MinIOClient, 'deleteFile').mockResolvedValue();
      const {
        sections: [section],
      } = await givenRelease([null]);
      const keptUrl = await ProductReleaseApp.uploadSectionImage(
        section!.id,
        buildImageUpload()
      );
      await ProductReleaseApp.uploadSectionImage(
        section!.id,
        buildImageUpload()
      );
      const [keptId] = extractProductReleaseImageIds(keptUrl);

      // When
      await ProductReleaseApp.updateSection({
        id: section!.id,
        description: `<p><img src="${keptUrl}"></p>`,
        epicIds: [],
      });

      // Then
      expect(await loadImageIds()).toEqual([keptId]);
    });

    it('should save the description when the image clean-up fails', async () => {
      // Given
      const {
        sections: [section],
      } = await givenRelease([null]);
      vi.spyOn(
        ProductReleaseApp,
        'deleteSectionImagesMissingFromDescription'
      ).mockRejectedValue(new Error('clean-up failed'));

      // When
      const updated = await ProductReleaseApp.updateSection({
        id: section!.id,
        description: '<p>Saved</p>',
        epicIds: [],
      });

      // Then
      expect(updated.description).toBe('<p>Saved</p>');
    });
  });
});
