import { v4 as uuidv4 } from 'uuid';
import { describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import {
  FiligranProduct,
  VotingRoundStatus,
} from '../../__generated__/resolvers-types';
import { featureVotingApp } from './feature-voting.app';

// The matrix runs each fixture once per persona: every call builds its own service instance, so that the calls never
// share a round, a feature or a vote. Deleting the rounds of the instance cascades to its features and votes
const prepareInstance = async (isPublic = true) => {
  const serviceInstance = await TestHelper.serviceInstance.create({
    name: `access-matrix-feature-voting-${uuidv4()}`,
    public: isPublic,
  });
  const cleanup = async () => {
    await TestHelper.votingRound.delete({
      service_instance_id: serviceInstance.id,
    });
    await TestHelper.serviceInstance.delete({ id: serviceInstance.id });
  };
  return { serviceInstance, cleanup };
};

const prepareScene = async ({
  roundStatus = VotingRoundStatus.Draft,
  isPublic = true,
}: { roundStatus?: VotingRoundStatus; isPublic?: boolean } = {}) => {
  const { serviceInstance, cleanup } = await prepareInstance(isPublic);
  try {
    const round = await TestHelper.votingRound.create({
      service_instance_id: serviceInstance.id,
      name: `access-matrix-round-${uuidv4()}`,
      status: roundStatus,
      ...(roundStatus === VotingRoundStatus.Open && { opened_at: new Date() }),
    });
    const feature = await TestHelper.votableFeature.create({
      voting_round_id: round.id,
      title: `access-matrix-feature-${uuidv4()}`,
    });
    return { serviceInstance, round, feature, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
};

describe('currentVotingRound query', () => {
  const operation = `query ($service_instance_id: ServiceInstanceId!) {
    currentVotingRound(service_instance_id: $service_instance_id) {
      name
      status
      features { title }
    }
  }`;

  TestHelper.expectAccessMatrix({
    operation,
    guarded: () => vi.spyOn(featureVotingApp, 'loadCurrentVotingRound'),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => {
      const { serviceInstance, round, feature, cleanup } = await prepareScene({
        roundStatus: VotingRoundStatus.Open,
      });
      return {
        variables: { service_instance_id: serviceInstance.id },
        expectedData: {
          currentVotingRound: {
            name: round.name,
            status: VotingRoundStatus.Open,
            features: [{ title: feature.title }],
          },
        },
        cleanup,
      };
    },
  });

  describe('on a service instance that is not public', () => {
    const executeAs = TestHelper.useGraphqlAs();

    it('should answer null to an anonymous visitor', async () => {
      // Given
      const { serviceInstance, cleanup } = await prepareScene({
        roundStatus: VotingRoundStatus.Open,
        isPublic: false,
      });

      try {
        // When
        const { data, errors } = await executeAs('anonymous', operation, {
          service_instance_id: serviceInstance.id,
        });

        // Then
        expect(errors).toBeUndefined();
        expect(data).toEqual({ currentVotingRound: null });
      } finally {
        await cleanup();
      }
    });
  });
});

describe('votingRounds query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($service_instance_id: ServiceInstanceId) {
      votingRounds(service_instance_id: $service_instance_id) {
        name
        feature_count
      }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'loadVotingRounds'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { serviceInstance, round, cleanup } = await prepareScene();
      return {
        variables: { service_instance_id: serviceInstance.id },
        expectedData: {
          votingRounds: [{ name: round.name, feature_count: 1 }],
        },
        cleanup,
      };
    },
  });
});

describe('votingRound query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($id: VotingRoundId!) {
      votingRound(id: $id) {
        name
        status
        features { title }
      }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'loadVotingRound'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { round, feature, cleanup } = await prepareScene();
      return {
        variables: { id: round.id },
        expectedData: {
          votingRound: {
            name: round.name,
            status: VotingRoundStatus.Draft,
            features: [{ title: feature.title }],
          },
        },
        cleanup,
      };
    },
  });
});

describe('votingRoundResults query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($id: VotingRoundId!) {
      votingRoundResults(id: $id) {
        total_voters
        round { name }
        results { vote_count feature { title } }
      }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'loadVotingRoundResults'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { round, feature, cleanup } = await prepareScene();
      return {
        variables: { id: round.id },
        expectedData: {
          votingRoundResults: {
            total_voters: 0,
            round: { name: round.name },
            results: [{ vote_count: 0, feature: { title: feature.title } }],
          },
        },
        cleanup,
      };
    },
  });
});

describe('voteForFeature mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($feature_id: VotableFeatureId!) {
      voteForFeature(feature_id: $feature_id) { title has_my_vote }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'voteForFeature'),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: async () => {
      const { feature, cleanup } = await prepareScene({
        roundStatus: VotingRoundStatus.Open,
      });
      return {
        variables: { feature_id: feature.id },
        expectedData: {
          voteForFeature: [{ title: feature.title, has_my_vote: true }],
        },
        cleanup,
      };
    },
  });
});

describe('createVotingRound mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: CreateVotingRoundInput!) {
      createVotingRound(input: $input) { name status }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'createVotingRound'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { serviceInstance, cleanup } = await prepareInstance();
      const name = `access-matrix-create-${uuidv4()}`;
      return {
        variables: {
          input: { service_instance_id: serviceInstance.id, name },
        },
        expectedData: {
          createVotingRound: { name, status: VotingRoundStatus.Draft },
        },
        cleanup,
      };
    },
  });
});

describe('updateVotingRound mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: VotingRoundId!, $input: UpdateVotingRoundInput!) {
      updateVotingRound(id: $id, input: $input) { name }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'updateVotingRound'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { round, cleanup } = await prepareScene();
      const name = `access-matrix-update-${uuidv4()}`;
      return {
        variables: { id: round.id, input: { name } },
        expectedData: { updateVotingRound: { name } },
        cleanup,
      };
    },
  });
});

describe('setVotingRoundStatus mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: VotingRoundId!, $status: VotingRoundStatus!) {
      setVotingRoundStatus(id: $id, status: $status) { name status }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'setVotingRoundStatus'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { round, cleanup } = await prepareScene();
      return {
        variables: { id: round.id, status: VotingRoundStatus.Open },
        expectedData: {
          setVotingRoundStatus: [
            { name: round.name, status: VotingRoundStatus.Open },
          ],
        },
        cleanup,
      };
    },
  });
});

describe('deleteVotingRound mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: VotingRoundId!) {
      deleteVotingRound(id: $id) { name }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'deleteVotingRound'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { round, cleanup } = await prepareScene();
      return {
        variables: { id: round.id },
        expectedData: { deleteVotingRound: { name: round.name } },
        cleanup,
      };
    },
  });
});

describe('createVotableFeature mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: CreateVotableFeatureInput!) {
      createVotableFeature(input: $input) { title product }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'createVotableFeature'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { round, cleanup } = await prepareScene();
      const title = `access-matrix-create-feature-${uuidv4()}`;
      return {
        variables: {
          input: {
            voting_round_id: round.id,
            title,
            short_description: 'Short',
            description: 'Long',
            product: FiligranProduct.Opencti,
          },
        },
        expectedData: {
          createVotableFeature: { title, product: FiligranProduct.Opencti },
        },
        cleanup,
      };
    },
  });
});

describe('updateVotableFeature mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: VotableFeatureId!, $input: UpdateVotableFeatureInput!) {
      updateVotableFeature(id: $id, input: $input) { title }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'updateVotableFeature'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { feature, cleanup } = await prepareScene();
      const title = `access-matrix-update-feature-${uuidv4()}`;
      return {
        variables: { id: feature.id, input: { title } },
        expectedData: { updateVotableFeature: { title } },
        cleanup,
      };
    },
  });
});

describe('deleteVotableFeature mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($id: VotableFeatureId!) {
      deleteVotableFeature(id: $id) { title }
    }`,
    guarded: () => vi.spyOn(featureVotingApp, 'deleteVotableFeature'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => {
      const { feature, cleanup } = await prepareScene();
      return {
        variables: { id: feature.id },
        expectedData: { deleteVotableFeature: { title: feature.title } },
        cleanup,
      };
    },
  });
});
