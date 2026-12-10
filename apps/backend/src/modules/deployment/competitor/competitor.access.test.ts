import { describe, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import {
  CompetitorTier,
  PortalCapability,
} from '../../../__generated__/resolvers-types';
import {
  ForbiddenErrorCode,
  UnauthenticatedErrorCode,
} from '../../../utils/error/error.code';
import { CompetitorApp } from './competitor.app';
import { CompetitorDomain } from './competitor.domain';

const COMPETITOR_DOMAIN = 'access-competitor.example.io';
const COMPETITOR_NAME = 'Access Competitor';

const MODIFY_COMPETITORS_EXPECTED = {
  anonymous: UnauthenticatedErrorCode.Unauthenticated,
  filigranMember: ForbiddenErrorCode.ForbiddenAccess,
  secondOrgaAdmin: ForbiddenErrorCode.ForbiddenAccess,
  'secondOrgaAdmin.token': ForbiddenErrorCode.ForbiddenAccess,
  platformAdmin: 'allowed',
  system: UnauthenticatedErrorCode.Unauthenticated,
  platform: UnauthenticatedErrorCode.Unauthenticated,
  'platform.assertion': UnauthenticatedErrorCode.Unauthenticated,
  'platform.refusedAssertion': UnauthenticatedErrorCode.Unauthenticated,
  otherPortalCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
  otherOrganizationCapabilitiesHolder: ForbiddenErrorCode.ForbiddenAccess,
  'holds:portal:MODIFY_COMPETITORS': 'allowed',
  'holds:portal:MODIFY_COMPETITORS.token': 'allowed',
} as const;

const MODIFY_COMPETITORS = {
  portal: [PortalCapability.ModifyCompetitors],
};

const deleteTestCompetitor = () =>
  TestHelper.competitor.delete({ domain: COMPETITOR_DOMAIN });

const createTestCompetitor = () =>
  TestHelper.competitor.create({
    name: COMPETITOR_NAME,
    domain: COMPETITOR_DOMAIN,
    tier: CompetitorTier.Tier2,
  });

describe('competitors query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query {
      competitors(first: 10, orderBy: name, orderMode: asc) {
        edges { node { name domain tier } }
      }
    }`,
    guarded: () => vi.spyOn(CompetitorDomain, 'loadCompetitors'),
    capabilities: MODIFY_COMPETITORS,
    expected: MODIFY_COMPETITORS_EXPECTED,
    prepare: async () => {
      await createTestCompetitor();
      return {
        variables: {},
        expectedData: {
          competitors: {
            edges: [
              {
                node: {
                  name: COMPETITOR_NAME,
                  domain: COMPETITOR_DOMAIN,
                  tier: CompetitorTier.Tier2,
                },
              },
            ],
          },
        },
        cleanup: deleteTestCompetitor,
      };
    },
  });
});

describe('createCompetitor mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: CreateCompetitorInput!) {
      createCompetitor(input: $input) { name domain tier }
    }`,
    guarded: () => vi.spyOn(CompetitorApp, 'insertCompetitor'),
    capabilities: MODIFY_COMPETITORS,
    expected: MODIFY_COMPETITORS_EXPECTED,
    prepare: () =>
      Promise.resolve({
        variables: {
          input: {
            name: COMPETITOR_NAME,
            domain: COMPETITOR_DOMAIN,
            tier: CompetitorTier.Tier2,
          },
        },
        expectedData: {
          createCompetitor: {
            name: COMPETITOR_NAME,
            domain: COMPETITOR_DOMAIN,
            tier: CompetitorTier.Tier2,
          },
        },
        cleanup: deleteTestCompetitor,
      }),
  });
});

describe('updateCompetitor mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: UpdateCompetitorInput!) {
      updateCompetitor(input: $input) { name domain tier }
    }`,
    guarded: () => vi.spyOn(CompetitorApp, 'updateCompetitorById'),
    capabilities: MODIFY_COMPETITORS,
    expected: MODIFY_COMPETITORS_EXPECTED,
    prepare: async () => {
      const competitor = await createTestCompetitor();
      return {
        variables: {
          input: { id: competitor!.id, tier: CompetitorTier.Tier3 },
        },
        expectedData: {
          updateCompetitor: {
            name: COMPETITOR_NAME,
            domain: COMPETITOR_DOMAIN,
            tier: CompetitorTier.Tier3,
          },
        },
        cleanup: deleteTestCompetitor,
      };
    },
  });
});

describe('deleteCompetitor mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: CompetitorId!) {
      deleteCompetitor(id: $id) { name domain tier }
    }`,
    guarded: () => vi.spyOn(CompetitorApp, 'deleteCompetitorById'),
    capabilities: MODIFY_COMPETITORS,
    expected: MODIFY_COMPETITORS_EXPECTED,
    prepare: async () => {
      const competitor = await createTestCompetitor();
      return {
        variables: { id: competitor!.id },
        expectedData: {
          deleteCompetitor: {
            name: COMPETITOR_NAME,
            domain: COMPETITOR_DOMAIN,
            tier: CompetitorTier.Tier2,
          },
        },
        cleanup: deleteTestCompetitor,
      };
    },
  });
});
