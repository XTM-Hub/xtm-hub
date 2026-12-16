import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  MockInstance,
  vi,
} from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  // eslint-disable-next-line no-restricted-imports
  requestContextAdminUser,
  requestContextSimpleUserFiligran2,
  TEST_ORGANIZATIONS,
} from '../../../tests/tests.const';
import {
  EditionType,
  EpicOrdering,
  EpicType,
  FiligranProduct,
  OrderingMode,
  ProductReleaseStatus,
  ServiceRestriction,
  Timeline,
} from '../../__generated__/resolvers-types';
import { requestContext } from '../../context/request.context';
import { EpicId } from '../../model/kanel/public/Epic';
import { ForbiddenErrorCode } from '../../utils/error/error.code';

const guardMock = vi.hoisted(() => ({
  assertUserHasCapaOnService: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../security/guard', async () => {
  const actual = await vi.importActual<typeof import('../../security/guard')>(
    '../../security/guard'
  );

  return {
    ...actual,
    assertUserHasCapaOnService: guardMock.assertUserHasCapaOnService,
  };
});

import { UserServiceCapabilityHelper } from '../security-management/user-service-capability/user-service-capability.helper';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import { EpicApp } from './epic.app';

describe('epicApp', () => {
  const basicInput = {
    title: 'Test Epic',
    short_description: 'Short desc',
    description: 'Long description for the epic',
    problem_to_solve: 'Problem to solve',
    proposed_solution: 'Proposed solution',
    expected_value: 'Expected value',
    active: true,
    products: [FiligranProduct.Opencti],
    timeline: Timeline.Now,
    uploader_id: TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID,
    edition_type: EditionType.CommunityEdition,
  };

  beforeEach(async () => {
    guardMock.assertUserHasCapaOnService.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    // Clean up the Epic table after each test
    await TestHelper.epic.delete({});
  });

  describe('createEpic', () => {
    it('should createEpic with correct data and return the created epic', async () => {
      // When
      const createdEpic = await EpicApp.createEpic(basicInput);

      // Check in DB
      const dbEpic = await TestHelper.epic.load({
        id: createdEpic.id,
      });

      // Then
      expect(createdEpic).toMatchObject({
        id: expect.anything(),
        title: 'Test Epic',
        products: [FiligranProduct.Opencti],
        active: true,
      });

      expect(dbEpic).toMatchObject({
        title: 'Test Epic',
        description: 'Long description for the epic',
        problem_to_solve: 'Problem to solve',
        proposed_solution: 'Proposed solution',
        expected_value: 'Expected value',
      });
    });

    it('should create an integration epic when is_integration is true', async () => {
      // Given
      const input = {
        ...basicInput,
        title: 'Integration Epic',
        is_integration: true,
      };

      // When
      const createdEpic = await EpicApp.createEpic(input);

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(createdEpic).toMatchObject({
        epic_type: EpicType.Integration,
      });

      expect(dbEpic?.epic_type).toBe(EpicType.Integration);
    });

    it('should create an epic with several products', async () => {
      // Given
      const input = {
        ...basicInput,
        title: 'Multi Product Epic',
        products: [FiligranProduct.Opencti, FiligranProduct.Openaev],
      };

      // When
      const createdEpic = await EpicApp.createEpic(input);

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(createdEpic.products).toEqual([
        FiligranProduct.Opencti,
        FiligranProduct.Openaev,
      ]);

      expect(dbEpic?.products).toEqual([
        FiligranProduct.Opencti,
        FiligranProduct.Openaev,
      ]);
    });

    it('should create an epic with a slack link', async () => {
      // Given
      const slackLink =
        'https://filigran-community.slack.com/archives/C08HU35NPD4';
      const input = {
        ...basicInput,
        title: 'Slack Link Epic',
        slack_link: slackLink,
      };

      // When
      const createdEpic = await EpicApp.createEpic(input);

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(createdEpic.slack_link).toBe(slackLink);

      expect(dbEpic?.slack_link).toBe(slackLink);
    });

    it('should create an epic without a slack link', async () => {
      // Given
      const input = { ...basicInput, title: 'No Slack Link Epic' };

      // When
      const createdEpic = await EpicApp.createEpic(input);

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(createdEpic.slack_link).toBeNull();

      expect(dbEpic?.slack_link).toBeNull();
    });

    it('should create an epic with an empty slack link stored as null', async () => {
      // Given
      const input = {
        ...basicInput,
        title: 'Empty Slack Link Epic',
        slack_link: '',
      };

      // When
      const createdEpic = await EpicApp.createEpic(input);

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(createdEpic.slack_link).toBeNull();

      expect(dbEpic?.slack_link).toBeNull();
    });
  });

  describe('updateEpic', () => {
    it('should update the specified epic with the provided data and return the updated epic', async () => {
      // Given
      const createdEpic = await EpicApp.createEpic(basicInput);
      const updateInput = {
        title: 'Updated Title',
        short_description: 'Updated short description',
        active: true,
        edition_type: EditionType.CommunityEdition,
      };

      // When
      const updatedEpic = await EpicApp.updateEpic(
        createdEpic.id as EpicId,
        updateInput
      );

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ title: 'Updated Title' });

      // Then
      expect(updatedEpic).toMatchObject({
        title: 'Updated Title',
        short_description: 'Updated short description',
        active: true,
        description: 'Long description for the epic',
      });

      expect(dbEpic).toMatchObject({
        title: 'Updated Title',
        active: true,
      });
    });
    it('should replace the products of the specified epic', async () => {
      // Given
      const createdEpic = await EpicApp.createEpic(basicInput);
      const updateInput = {
        products: [FiligranProduct.Openaev, FiligranProduct.Xtmhub],
        edition_type: EditionType.CommunityEdition,
      };

      // When
      const updatedEpic = await EpicApp.updateEpic(
        createdEpic.id as EpicId,
        updateInput
      );

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(updatedEpic.products).toEqual([
        FiligranProduct.Openaev,
        FiligranProduct.Xtmhub,
      ]);

      expect(dbEpic?.products).toEqual([
        FiligranProduct.Openaev,
        FiligranProduct.Xtmhub,
      ]);
    });
    it('should update the slack link of the specified epic', async () => {
      // Given
      const createdEpic = await EpicApp.createEpic(basicInput);
      const slackLink =
        'https://filigran-community.slack.com/archives/C0BMANSB4CW';
      const updateInput = {
        slack_link: slackLink,
        edition_type: EditionType.CommunityEdition,
      };

      // When
      const updatedEpic = await EpicApp.updateEpic(
        createdEpic.id as EpicId,
        updateInput
      );

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(updatedEpic.slack_link).toBe(slackLink);

      expect(dbEpic?.slack_link).toBe(slackLink);
    });
    it('should clear the slack link of the specified epic', async () => {
      // Given
      const createdEpic = await EpicApp.createEpic({
        ...basicInput,
        slack_link: 'https://filigran-community.slack.com/archives/C0BMANSB4CW',
      });
      const updateInput = {
        slack_link: '',
        edition_type: EditionType.CommunityEdition,
      };

      // When
      const updatedEpic = await EpicApp.updateEpic(
        createdEpic.id as EpicId,
        updateInput
      );

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(updatedEpic.slack_link).toBeNull();

      expect(dbEpic?.slack_link).toBeNull();
    });
    it('should update the description sections of the specified epic', async () => {
      // Given
      const createdEpic = await EpicApp.createEpic(basicInput);
      const updateInput = {
        description: 'Updated description',
        problem_to_solve: 'Updated problem',
        proposed_solution: 'Updated solution',
        expected_value: 'Updated value',
        edition_type: EditionType.CommunityEdition,
      };

      // When
      const updatedEpic = await EpicApp.updateEpic(
        createdEpic.id as EpicId,
        updateInput
      );

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(updatedEpic).toMatchObject(updateInput);
      expect(dbEpic).toMatchObject(updateInput);
    });
    it('should keep the slack link when the update does not provide it', async () => {
      // Given
      const slackLink =
        'https://filigran-community.slack.com/archives/C0BMANSB4CW';
      const createdEpic = await EpicApp.createEpic({
        ...basicInput,
        slack_link: slackLink,
      });
      const updateInput = {
        edition_type: EditionType.CommunityEdition,
      };

      // When
      const updatedEpic = await EpicApp.updateEpic(
        createdEpic.id as EpicId,
        updateInput
      );

      // Check in DB
      const dbEpic = await TestHelper.epic.load({ id: createdEpic.id });

      // Then
      expect(updatedEpic.slack_link).toBe(slackLink);

      expect(dbEpic?.slack_link).toBe(slackLink);
    });
  });

  describe('deleteEpic', () => {
    afterEach(async () => {
      await TestHelper.productRelease.delete({
        status: ProductReleaseStatus.Draft,
      });
    });

    it('should delete the specified epic and return the deleted epic', async () => {
      // Given
      const createdEpic = await EpicApp.createEpic(basicInput);

      expect(createdEpic.id).toBeDefined();

      // When
      const deletedEpic = await EpicApp.deleteEpic(createdEpic.id as EpicId);

      // Then
      expect(deletedEpic).toMatchObject({
        id: createdEpic.id,
      });
    });

    it('should refuse with DELETE_EPIC_BLOCKED_BY_PRODUCT_RELEASE when the epic is linked to a release section', async () => {
      // Given
      const epic = await EpicApp.createEpic(basicInput);
      const release = await TestHelper.productRelease.create({
        status: ProductReleaseStatus.Draft,
      });
      const section = await TestHelper.productReleaseSection.create({
        product_release_id: release.id,
      });
      await TestHelper.productReleaseSectionEpic.create({
        product_release_section_id: section.id,
        epic_id: epic.id,
      });

      // When
      const deletion = EpicApp.deleteEpic(epic.id);

      // Then
      await expect(deletion).rejects.toThrow(
        ForbiddenErrorCode.DeleteEpicBlockedByProductRelease
      );
    });
  });

  describe('countEpicsPerTimeline', () => {
    it('should return an empty list when no epics exist', async () => {
      // When
      const result = await EpicApp.countEpicsPerTimeline();

      // Then
      expect(result).toEqual([]);
    });

    it('should return counts grouped by timeline, excluding finished', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Now Epic 1',
        timeline: Timeline.Now,
      });
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Now Epic 2',
        timeline: Timeline.Now,
      });
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Next Epic',
        timeline: Timeline.Next,
      });
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Finished Epic',
        timeline: Timeline.Finished,
      });

      // When
      const result = await EpicApp.countEpicsPerTimeline();

      // Then
      expect(result).not.toContainEqual(
        expect.objectContaining({ timeline: Timeline.Finished })
      );

      const nowEntry = result.find((r) => r.timeline === Timeline.Now);
      const nextEntry = result.find((r) => r.timeline === Timeline.Next);

      expect(nowEntry).toMatchObject({ timeline: Timeline.Now, count: 2 });
      expect(nextEntry).toMatchObject({ timeline: Timeline.Next, count: 1 });
    });

    it('should not include finished epics even when they exist', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Finished 1',
        timeline: Timeline.Finished,
      });
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Finished 2',
        timeline: Timeline.Finished,
      });

      // When
      const result = await EpicApp.countEpicsPerTimeline();

      // Then
      expect(result).toEqual([]);
    });

    it('should return correct counts when only under_consideration epics exist', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'UC Epic',
        timeline: Timeline.UnderConsideration,
      });

      // When
      const result = await EpicApp.countEpicsPerTimeline();

      // Then
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        timeline: Timeline.UnderConsideration,
        count: 1,
      });
    });

    it('should not count inactive epics', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Active Now Epic',
        timeline: Timeline.Now,
      });
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Inactive Now Epic',
        timeline: Timeline.Now,
        active: false,
      });

      // When
      const result = await EpicApp.countEpicsPerTimeline();

      // Then
      const nowEntry = result.find((r) => r.timeline === Timeline.Now);
      expect(nowEntry).toMatchObject({ timeline: Timeline.Now, count: 1 });
    });
  });

  describe('loadEpics', () => {
    it('should return epics with pagination information using first and orderBy parameters', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Epic 1',
      });

      await EpicApp.createEpic({
        ...basicInput,
        title: 'Epic 2',
      });

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
      });

      // Then
      expect(epicsConnection).toMatchObject({
        pageInfo: {
          hasNextPage: false,
          hasPreviousPage: true,
        },
      });
      const titles = epicsConnection.edges.map((e) => e.node.title);

      expect(titles).toHaveLength(2);
      expect(titles).toEqual(expect.arrayContaining(['Epic 1', 'Epic 2']));
    });

    it('should return empty connection when no epics exist', async () => {
      // Given
      // no epic created

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
      });

      // Then
      expect(epicsConnection).toMatchObject({
        pageInfo: expect.anything(),
      });
      expect(epicsConnection.edges).toHaveLength(0);
    });

    it('should return epics ordered in descending order when orderMode is Desc', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Epic A',
      });

      await EpicApp.createEpic({
        ...basicInput,
        title: 'Epic B',
      });

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Desc,
      });

      // Then
      expect(epicsConnection.edges).toHaveLength(2);
      expect(epicsConnection.edges[0]?.node.title).toBe('Epic B');
      expect(epicsConnection.edges[1]?.node.title).toBe('Epic A');
    });

    it('should return only epics matching searchTerm on title', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Dashboard feature',
      });

      await EpicApp.createEpic({
        ...basicInput,
        title: 'Connector improvement',
      });

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
        searchTerm: 'Dashboard',
      });

      // Then
      expect(epicsConnection.edges).toHaveLength(1);
      expect(epicsConnection.edges[0]?.node.title).toBe('Dashboard feature');
    });

    it('should return epics matching searchTerm on epic short_description', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Some title',
        short_description: 'Hello there',
      });

      await EpicApp.createEpic({
        ...basicInput,
        title: 'Other title',
        short_description: 'Hi team',
      });

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
        searchTerm: 'Hi te',
      });

      // Then
      expect(epicsConnection.edges).toHaveLength(1);
      expect(epicsConnection.edges[0]?.node.title).toBe('Other title');
    });

    it('should return epics matching searchTerm on description', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Title A',
        description: 'threat intelligence',
      });

      await EpicApp.createEpic({
        ...basicInput,
        title: 'Title B',
      });

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
        searchTerm: 'threat intellig',
      });

      // Then
      expect(epicsConnection.edges).toHaveLength(1);
      expect(epicsConnection.edges[0]?.node.title).toBe('Title A');
    });

    it.each`
      field                  | searchTerm
      ${'problem_to_solve'}  | ${'blind spo'}
      ${'proposed_solution'} | ${'blind spo'}
      ${'expected_value'}    | ${'blind spo'}
    `(
      'should return epics matching searchTerm on $field',
      async ({ field, searchTerm }) => {
        // Given
        await EpicApp.createEpic({
          ...basicInput,
          title: 'Title A',
          [field]: 'a blind spot in the roadmap',
        });

        await EpicApp.createEpic({
          ...basicInput,
          title: 'Title B',
        });

        // When
        const epicsConnection = await EpicApp.loadEpics({
          first: 10,
          orderBy: EpicOrdering.Title,
          orderMode: OrderingMode.Asc,
          searchTerm,
        });

        // Then
        expect(epicsConnection.edges).toHaveLength(1);
        expect(epicsConnection.edges[0]?.node.title).toBe('Title A');
      }
    );

    it('should return empty results when searchTerm matches nothing', async () => {
      // Given
      await EpicApp.createEpic({
        ...basicInput,
        title: 'Some epic',
      });

      // When
      const epicsConnection = await EpicApp.loadEpics({
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
        searchTerm: 'nonexistent',
      });

      // Then
      expect(epicsConnection.edges).toHaveLength(0);
    });

    describe('inactive epics visibility', () => {
      const loadOpts = {
        first: 10,
        orderBy: EpicOrdering.Title,
        orderMode: OrderingMode.Asc,
      };
      const loadTitles = async () => {
        const epicsConnection = await EpicApp.loadEpics(loadOpts);
        return {
          titles: epicsConnection.edges.map((e) => e.node.title),
          totalCount: Number(epicsConnection.totalCount),
        };
      };
      const ACTIVE_ONLY = { titles: ['Active epic'], totalCount: 1 };
      const ACTIVE_AND_DRAFT = {
        titles: ['Active epic', 'Draft epic'],
        totalCount: 2,
      };
      let loadCapabilitiesSpy: MockInstance;
      let loadServiceInstanceSpy: MockInstance;

      beforeEach(async () => {
        loadCapabilitiesSpy = vi
          .spyOn(UserServiceCapabilityHelper, 'loadCapabilities')
          .mockResolvedValue([]);
        loadServiceInstanceSpy = vi.spyOn(
          ServiceInstanceDomain,
          'loadServiceInstanceBy'
        );
        await TestHelper.epic.create({
          title: 'Active epic',
          active: true,
          uploader_id: basicInput.uploader_id,
        });
        await TestHelper.epic.create({
          title: 'Draft epic',
          active: false,
          uploader_id: basicInput.uploader_id,
        });
      });

      afterEach(() => {
        loadCapabilitiesSpy.mockRestore();
        loadServiceInstanceSpy.mockRestore();
      });

      it('should return only active epics, without any lookup, when the caller is anonymous', async () => {
        // Given
        requestContext.set({});

        // When
        const result = await loadTitles();

        // Then
        expect(result).toEqual(ACTIVE_ONLY);
        expect(loadServiceInstanceSpy).not.toHaveBeenCalled();
        expect(loadCapabilitiesSpy).not.toHaveBeenCalled();
      });

      it('should return inactive epics, without any capability lookup, when the caller is a platform admin', async () => {
        // Given
        requestContext.set(requestContextAdminUser);

        // When
        const result = await loadTitles();

        // Then
        expect(result).toEqual(ACTIVE_AND_DRAFT);
        expect(loadCapabilitiesSpy).not.toHaveBeenCalled();
      });

      it('should return inactive epics when the caller holds the Upsert capability on the roadmap', async () => {
        // Given
        loadCapabilitiesSpy.mockResolvedValue([ServiceRestriction.Upsert]);
        const roadmap = await ServiceInstanceDomain.loadServiceInstanceBy({
          slug: 'xtm-platform-roadmap',
        });

        // When
        const result = await loadTitles();

        // Then
        expect(result).toEqual(ACTIVE_AND_DRAFT);
        expect(loadCapabilitiesSpy).toHaveBeenCalledWith(
          roadmap!.id,
          requestContextSimpleUserFiligran2.user.id,
          requestContextSimpleUserFiligran2.user.selected_organization_id
        );
      });

      it.each`
        capabilities                                              | description
        ${[ServiceRestriction.Upload, ServiceRestriction.Delete]} | ${'holds capabilities other than Upsert'}
        ${[]}                                                     | ${'holds no capability on the roadmap'}
        ${undefined}                                              | ${'has no capabilities loaded'}
      `(
        'should return only active epics when the caller $description',
        async ({ capabilities }) => {
          // Given
          loadCapabilitiesSpy.mockResolvedValue(capabilities);

          // When
          const result = await loadTitles();

          // Then
          expect(result).toEqual(ACTIVE_ONLY);
        }
      );

      it('should return only active epics when the caller has no subscription to the roadmap', async () => {
        // Given
        loadCapabilitiesSpy.mockRestore();

        // When
        const result = await loadTitles();

        // Then
        expect(result).toEqual(ACTIVE_ONLY);
      });

      it('should return only active epics, without throwing, when the roadmap service instance does not exist', async () => {
        // Given
        loadServiceInstanceSpy.mockResolvedValueOnce(undefined);

        // When
        const result = await loadTitles();

        // Then
        expect(result).toEqual(ACTIVE_ONLY);
        expect(loadCapabilitiesSpy).not.toHaveBeenCalled();
      });
    });
  });
});
