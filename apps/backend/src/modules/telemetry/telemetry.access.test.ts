import type { GraphQLType } from 'graphql';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  NewsFeedRedirectInput,
  NewsFeedUtmContent,
  PlatformIdentifier,
  ServiceDefinitionIdentifier,
} from '../../__generated__/resolvers-types';
import { DocumentId } from '../../model/kanel/public/Document';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { NotFoundErrorCode } from '../../utils/error/error.code';
import { TelemetryApp } from './telemetry.app';

const NAMESPACE_TYPE = 'SendTelemetryMutation';

// Not isObjectType() & co: the schema comes from another copy of graphql, which fails their instanceof check
const namedTypeName = (type: GraphQLType): string =>
  'ofType' in type ? namedTypeName(type.ofType) : type.name;

const RESOURCE_ID = '3e7f1a9c-2b4d-4c8e-a6f1-7d9b2e5c1a08' as DocumentId;

const NEWS_FEED_REDIRECT_INPUT: NewsFeedRedirectInput = {
  service_identifier: ServiceDefinitionIdentifier.OpenctiCustomDashboards,
  resource_id: RESOURCE_ID,
  platform_identifier: PlatformIdentifier.Opencti,
  utm_content: NewsFeedUtmContent.CustomDashboard,
};

describe('reachability of the SendTelemetryMutation namespace', () => {
  it('should be reachable only through sendTelemetryEvent when scanning every field, union and interface', async () => {
    // Given the real schema
    const { default: createSchema } =
      await import('../../server/graphql-schema');
    const types = Object.values(createSchema().getTypeMap());

    // When
    const paths = types.flatMap((type) => {
      if ('getTypes' in type) {
        return type.getTypes().some(({ name }) => name === NAMESPACE_TYPE)
          ? [`union:${type.name}`]
          : [];
      }
      if (!('getFields' in type)) {
        return [];
      }
      const interfaces =
        type.name === NAMESPACE_TYPE && 'getInterfaces' in type
          ? type.getInterfaces().map(({ name }) => `implements:${name}`)
          : [];
      const fields = Object.values(type.getFields())
        .filter((field) => namedTypeName(field.type) === NAMESPACE_TYPE)
        .map((field) => `${type.name}.${field.name}`);
      return [...interfaces, ...fields];
    });

    // Then
    expect(paths).toEqual(['Mutation.sendTelemetryEvent']);
  });
});

const ONE_CLICK_DEPLOY_OPERATION = `mutation ($input: OneClickDeployInput!) {
  sendTelemetryEvent { oneClickDeploy(input: $input) { result } }
}`;

const FILIGRAN = TEST_ORGANIZATIONS.FILIGRAN.ID;
const NOT_FOUND = NotFoundErrorCode.NotFound;

// Mocked: it reads the user from the request context, not from the row
const spyOnSendOneClickDeployEvent = () =>
  vi
    .spyOn(TelemetryApp, 'sendOneClickDeployEvent')
    .mockResolvedValue(undefined);

interface OneClickDeployScene {
  isPublic: boolean;
  serviceSubscribedBy: OrganizationId[];
  platformSubscribedBy?: OrganizationId[];
}

const prepareOneClickDeploy =
  ({
    isPublic,
    serviceSubscribedBy,
    platformSubscribedBy = [FILIGRAN],
  }: OneClickDeployScene) =>
  async () => {
    const service = await TestHelper.serviceInstanceScene.create({
      isPublic,
      subscribedBy: serviceSubscribedBy,
    });
    const platform = await TestHelper.serviceInstanceScene.create({
      isPublic: false,
      subscribedBy: platformSubscribedBy,
    });
    return {
      variables: {
        input: {
          service_instance_id: service.serviceInstance.id,
          platform_service_instance_id: toGlobalId(
            'RegisteredPlatform',
            platform.serviceInstance.id
          ),
          resource_id: uuidv4(),
          resource_title: 'My Resource',
          platform_identifier: PlatformIdentifier.Opencti,
        },
      },
      expectedData: {
        sendTelemetryEvent: { oneClickDeploy: { result: true } },
      },
      cleanup: async () => {
        await service.cleanup();
        await platform.cleanup();
      },
    };
  };

describe('sendTelemetryEvent oneClickDeploy mutation on a private service the organization subscribes to', () => {
  TestHelper.expectAccessMatrix({
    operation: ONE_CLICK_DEPLOY_OPERATION,
    guarded: spyOnSendOneClickDeployEvent,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      secondOrgaAdmin: NOT_FOUND,
      'secondOrgaAdmin.token': NOT_FOUND,
    },
    prepare: prepareOneClickDeploy({
      isPublic: false,
      serviceSubscribedBy: [FILIGRAN],
    }),
  });
});

describe('sendTelemetryEvent oneClickDeploy mutation on a private service the organization does not subscribe to', () => {
  TestHelper.expectAccessMatrix({
    operation: ONE_CLICK_DEPLOY_OPERATION,
    guarded: spyOnSendOneClickDeployEvent,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      filigranMember: NOT_FOUND,
      'filigranMember.token': NOT_FOUND,
      secondOrgaAdmin: NOT_FOUND,
      'secondOrgaAdmin.token': NOT_FOUND,
      otherPortalCapabilitiesHolder: NOT_FOUND,
      otherOrganizationCapabilitiesHolder: NOT_FOUND,
    },
    prepare: prepareOneClickDeploy({
      isPublic: false,
      serviceSubscribedBy: [],
    }),
  });
});

describe('sendTelemetryEvent oneClickDeploy mutation on a public service the organization does not subscribe to', () => {
  TestHelper.expectAccessMatrix({
    operation: ONE_CLICK_DEPLOY_OPERATION,
    guarded: spyOnSendOneClickDeployEvent,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      secondOrgaAdmin: NOT_FOUND,
      'secondOrgaAdmin.token': NOT_FOUND,
    },
    prepare: prepareOneClickDeploy({
      isPublic: true,
      serviceSubscribedBy: [],
    }),
  });
});

describe('sendTelemetryEvent oneClickDeploy mutation on a platform the organization does not subscribe to', () => {
  TestHelper.expectAccessMatrix({
    operation: ONE_CLICK_DEPLOY_OPERATION,
    guarded: spyOnSendOneClickDeployEvent,
    expected: {
      ...TestHelper.expectedAccess.LOGGED_IN,
      filigranMember: NOT_FOUND,
      'filigranMember.token': NOT_FOUND,
      secondOrgaAdmin: NOT_FOUND,
      'secondOrgaAdmin.token': NOT_FOUND,
      otherPortalCapabilitiesHolder: NOT_FOUND,
      otherOrganizationCapabilitiesHolder: NOT_FOUND,
    },
    prepare: prepareOneClickDeploy({
      isPublic: true,
      serviceSubscribedBy: [],
      platformSubscribedBy: [],
    }),
  });
});

describe('sendTelemetryEvent newsFeedRedirect mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: NewsFeedRedirectInput!) {
      sendTelemetryEvent { newsFeedRedirect(input: $input) { result } }
    }`,
    // Mocked: it writes the event to Elasticsearch
    guarded: () =>
      vi
        .spyOn(TelemetryApp, 'sendResourceNewsFeedRedirectEvent')
        .mockResolvedValue(undefined),
    expected: TestHelper.expectedAccess.LOGGED_IN,
    prepare: () =>
      Promise.resolve({
        variables: { input: NEWS_FEED_REDIRECT_INPUT },
        expectedData: {
          sendTelemetryEvent: { newsFeedRedirect: { result: true } },
        },
        cleanup: () => Promise.resolve(),
      }),
  });
});
