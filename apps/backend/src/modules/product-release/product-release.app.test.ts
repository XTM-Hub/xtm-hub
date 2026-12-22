import config from 'config';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  ProductReleaseStatus,
  Timeline,
} from '../../__generated__/resolvers-types';
import { DocumentId } from '../../model/kanel/public/Document';
import { EpicId, EpicMutator } from '../../model/kanel/public/Epic';
import { ProductReleaseId } from '../../model/kanel/public/ProductRelease';
import { ADMIN_UUID } from '../../portal.const';
import { MinIOClient } from '../../thirdparty/minio/client';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import { TEAMS_NOTIFICATION_QUEUES } from '../../thirdparty/pgboss/teams-notification.jobs';
import {
  AlreadyExistsErrorCode,
  BadRequestErrorCode,
  NotFoundErrorCode,
} from '../../utils/error/error.code';
import { assertUuid } from '../../utils/uuid.util';
import { DocumentDomain } from '../document/domain/document.domain';
import { ProductReleaseApp } from './product-release.app';
import {
  PRODUCT_RELEASE_IMAGE_DOCUMENT_TYPE,
  ProductReleaseDescriptionMaxLength,
  ProductReleaseProducts,
  ProductReleaseSectionDescriptionMaxLength,
  ProductReleaseTitleMaxLength,
} from './product-release.const';
import { ProductReleaseDomain } from './product-release.domain';
import { productReleaseImageUrl } from './product-release.helper';

const CREATED_AT = new Date('2026-12-01T10:00:00.000Z');
const EXTERNAL_PUBLISHED_AT = new Date('2026-12-20T10:00:00.000Z');
const SHARED_AT = new Date('2026-12-10T10:00:00.000Z');
const SAVED_DESCRIPTION = '<p>Saved</p>';
const UNKNOWN_EPIC_ID = '0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b';
const BASE_URL_FRONT = config.get<string>('base_url_front');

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
    expect(load).toHaveBeenNthCalledWith(1, { first: 1, searchTerm: 'zebra' });
    expect(load).toHaveBeenNthCalledWith(2, { first: 20, searchTerm: 'zebra' });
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
            description: `![diagram](${BASE_URL_FRONT}/productRelease/images/${imageId})`,
            release_link: `${BASE_URL_FRONT}/cybersecurity-solutions/xtm-platform-releases?releaseId=${release.id}`,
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
