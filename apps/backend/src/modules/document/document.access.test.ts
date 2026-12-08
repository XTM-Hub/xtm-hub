import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { SERVICES, TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import { DocumentStatus } from '../../__generated__/resolvers-types';
import { ErrorType } from '../../utils/error/error.type';
import { DocumentApp } from './document.app';

const SERVICE_INSTANCE_ID = toGlobalId(
  'ServiceInstance',
  SERVICES.INSTANCES.CUSTOM_DASHBOARDS.ID
);
const DOCUMENT_ID = toGlobalId('Document', uuidv4());

const CREATE = `mutation ($input: CreateDocumentInput!, $serviceInstanceId: ServiceInstanceId!) {
  createDocument(input: $input, metadata: [], serviceInstanceId: $serviceInstanceId) { id }
}`;
const UPDATE = `mutation ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
  updateDocument(documentId: $documentId, input: {}, metadata: [], serviceInstanceId: $serviceInstanceId) { id }
}`;
const DELETE = `mutation ($documentId: DocumentId!, $serviceInstanceId: ServiceInstanceId!) {
  deleteDocument(documentId: $documentId, service_instance_id: $serviceInstanceId) { id }
}`;

const OPERATIONS = [
  {
    name: 'createDocument',
    query: CREATE,
    variables: {
      serviceInstanceId: SERVICE_INSTANCE_ID,
      input: {
        name: 'name',
        slug: 'slug',
        short_description: 'short_description',
        meta_description: 'meta_description',
        description: 'description',
        status: DocumentStatus.Draft,
        use_cases: [],
        solution_categories: [],
        uploader_id: toGlobalId(
          'User',
          TEST_ORGANIZATIONS.FILIGRAN.USERS.SIMPLE2.ID
        ),
      },
    },
  },
  {
    name: 'updateDocument',
    query: UPDATE,
    variables: {
      documentId: DOCUMENT_ID,
      serviceInstanceId: SERVICE_INSTANCE_ID,
    },
  },
  {
    name: 'deleteDocument',
    query: DELETE,
    variables: {
      documentId: DOCUMENT_ID,
      serviceInstanceId: SERVICE_INSTANCE_ID,
    },
  },
] as const;

// Callers that hold no service capability on the service instance: a member of the organization
// with no access to the service, a member of another organization, and a user acting in an
// organization they do not belong to
const CALLERS_WITHOUT_CAPABILITY = [
  'serviceStranger',
  'otherOrganization',
  'nonMember',
] as const;

afterEach(() => {
  vi.restoreAllMocks();
});

// Runs the real schema, so it covers the directive in front of the resolver and not only the app layer
describe('document mutations access', () => {
  const executeAs = TestHelper.useGraphqlAs();

  it.each(OPERATIONS)(
    'should refuse $name to an anonymous visitor before the app is called',
    async ({ name, query, variables }) => {
      // Given
      const spy = vi.spyOn(DocumentApp, name);

      // When
      const { errors } = await executeAs('anonymous', query, variables);

      // Then
      expect(errors).toMatchObject([
        { extensions: { code: ErrorType.Unauthenticated } },
      ]);
      expect(spy).not.toHaveBeenCalled();
    }
  );

  describe.each(CALLERS_WITHOUT_CAPABILITY)('when the caller is %s', (row) => {
    it.each(OPERATIONS)(
      'should refuse $name before the app is called',
      async ({ name, query, variables }) => {
        // Given
        const spy = vi.spyOn(DocumentApp, name);

        // When
        const { errors } = await executeAs(row, query, variables);

        // Then: no access row on the service instance answers NOT_FOUND, a missing capability FORBIDDEN_ACCESS
        expect(errors).toHaveLength(1);
        expect([ErrorType.NotFound, ErrorType.ForbiddenAccess]).toContain(
          errors?.[0]?.extensions?.code
        );
        expect(spy).not.toHaveBeenCalled();
      }
    );
  });

  it.each(OPERATIONS)(
    'should call the app for $name when the caller is a platform admin',
    async ({ name, query, variables }) => {
      // Given
      const spy = vi
        .spyOn(DocumentApp, name)
        .mockResolvedValue({ id: uuidv4(), type: 'image' } as never);

      // When
      await executeAs('admin', query, variables);

      // Then
      expect(spy).toHaveBeenCalledTimes(1);
    }
  );
});
