import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../../../tests/tests.const';
import {
  DocumentMetadataKeyCode,
  DocumentStatus,
  IntegrationType,
} from '../../../../__generated__/resolvers-types';
import { UnauthenticatedErrorCode } from '../../../../utils/error/error.code';
import { ErrorType } from '../../../../utils/error/error.type';
import { OPENCTI_INTEGRATION_DOCUMENT_TYPE } from './integration.model';

const REMOVER_ID = TEST_ORGANIZATIONS.FILIGRAN.USERS.BYPASS.ID;
const REMOVER_QUERY = `query ($serviceInstanceId: ServiceInstanceId!, $slug: String!) {
  publicDocumentBySlug(serviceInstanceId: $serviceInstanceId, slug: $slug) {
    __typename
    ... on Integration { remover_id }
  }
}`;

describe('integration remover_id field', () => {
  const executeAs = TestHelper.useGraphqlAs();
  const cleanups: (() => Promise<void>)[] = [];

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) {
      await cleanup();
    }
  });

  const givenRemovedIntegration = async (integrationType: IntegrationType) => {
    const serviceInstance = await TestHelper.serviceInstance.create({
      name: `integration-access-${uuidv4()}`,
      service_definition_id: SERVICES.DEFINITIONS.OPENCTI_INTEGRATIONS.ID,
      public: true,
    });
    cleanups.push(() =>
      TestHelper.serviceInstance.delete({ id: serviceInstance.id })
    );
    const document = await TestHelper.document.create({
      type: OPENCTI_INTEGRATION_DOCUMENT_TYPE,
      name: 'published integration',
      slug: `integration-access-${uuidv4()}`,
      status: DocumentStatus.Published,
      service_instance_id: serviceInstance.id,
      remover_id: REMOVER_ID,
    });
    cleanups.push(() => TestHelper.document.delete({ id: document.id }));
    await TestHelper.documentMetadata.create({
      document_id: document.id,
      key: DocumentMetadataKeyCode.IntegrationType,
      value: integrationType,
    });
    return {
      serviceInstanceId: toGlobalId('ServiceInstance', serviceInstance.id),
      slug: document.slug,
    };
  };

  describe.each`
    integrationType                          | typename
    ${IntegrationType.Connector}             | ${'Connector'}
    ${IntegrationType.CsvFeed}               | ${'CsvFeed'}
    ${IntegrationType.TaxiiFeed}             | ${'TaxiiFeed'}
    ${IntegrationType.RssFeed}               | ${'RssFeed'}
    ${IntegrationType.Stream}                | ${'Stream'}
    ${IntegrationType.ThirdPartyIntegration} | ${'ThirdPartyIntegration'}
  `('on an integration type', ({ integrationType, typename }) => {
    it(`should refuse remover_id to an anonymous caller when the integration is a ${typename}`, async () => {
      // Given
      const variables = await givenRemovedIntegration(integrationType);

      // When
      const { data, errors } = await executeAs(
        'anonymous',
        REMOVER_QUERY,
        variables
      );

      // Then
      expect(errors).toMatchObject([
        {
          message: UnauthenticatedErrorCode.Unauthenticated,
          extensions: { code: ErrorType.Unauthenticated },
          path: ['publicDocumentBySlug', 'remover_id'],
        },
      ]);
      expect(data).toMatchObject({
        publicDocumentBySlug: { __typename: typename, remover_id: null },
      });
    });

    it(`should answer remover_id to a member when the integration is a ${typename}`, async () => {
      // Given
      const variables = await givenRemovedIntegration(integrationType);

      // When
      const { data, errors } = await executeAs(
        'filigranMember',
        REMOVER_QUERY,
        variables
      );

      // Then
      expect(errors).toBeUndefined();
      expect(data).toMatchObject({
        publicDocumentBySlug: {
          __typename: typename,
          remover_id: REMOVER_ID,
        },
      });
    });
  });
});
