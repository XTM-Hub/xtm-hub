import { mergeTypeDefs } from '@graphql-tools/merge';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { glob } from 'glob';
import { GraphQLInterfaceType, GraphQLObjectType } from 'graphql';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ServiceRestriction } from '../../__generated__/resolvers-types';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserLoadUserBy } from '../../model/user';
import { canEditDocument } from './document.security';

const typeDefs = (await glob('src/**/*.graphql')).map((file) =>
  readFileSync(file, 'utf-8')
);
const schema = makeExecutableSchema({ typeDefs: mergeTypeDefs(typeDefs) });
const documentTypes = schema.getPossibleTypes(
  schema.getType('Document') as GraphQLInterfaceType
);

const fieldsOf = (typeName: string) =>
  Object.keys(
    (schema.getType(typeName) as GraphQLObjectType).getFields()
  ).toSorted();

describe('publisher types of a document', () => {
  it('should hold the details the catalog displays, and the author label', () => {
    expect(fieldsOf('DocumentUploader')).toEqual([
      'email',
      'first_name',
      'id',
      'last_name',
      'picture',
    ]);
    expect(fieldsOf('DocumentUploaderOrganization')).toEqual([
      'id',
      'name',
      'personal_space',
    ]);
  });

  it.each(documentTypes.map(({ name }) => name))(
    'should be the ones %s returns',
    (typeName) => {
      const fields = (
        schema.getType(typeName) as GraphQLObjectType
      ).getFields();

      expect(String(fields.uploader?.type)).toBe('DocumentUploader');
      expect(String(fields.uploader_organization?.type)).toBe(
        'DocumentUploaderOrganization'
      );
    }
  );
});

describe('canEditDocument', () => {
  const ORGANIZATION_ID = 'organization' as OrganizationId;
  const document = {
    service_instance_id: 'service-instance' as ServiceInstanceId,
    uploader_organization_id: ORGANIZATION_ID,
  };
  const member = {
    id: 'user',
    disabled: false,
    selected_organization_id: ORGANIZATION_ID,
    organizations: [{ id: ORGANIZATION_ID }],
    capabilities: [],
  } as unknown as UserLoadUserBy;
  const withUpload = async () => [ServiceRestriction.Upload];

  it('should accept a member holding UPLOAD in the organization of the document', async () => {
    expect(await canEditDocument(member, document, withUpload)).toBe(true);
  });

  it('should accept a member holding UPLOAD on a document without organization', async () => {
    expect(
      await canEditDocument(
        member,
        { ...document, uploader_organization_id: null },
        withUpload
      )
    ).toBe(true);
  });

  it('should refuse a member without UPLOAD', async () => {
    expect(await canEditDocument(member, document, async () => [])).toBe(false);
  });

  it.each([
    { caller: 'a visitor', user: undefined },
    { caller: 'a disabled user', user: { ...member, disabled: true } },
    {
      caller: 'a user outside the selected organization',
      user: { ...member, organizations: [] },
    },
    {
      caller: 'a member of another organization',
      user: {
        ...member,
        selected_organization_id: 'other' as OrganizationId,
        organizations: [{ id: 'other' }],
      } as unknown as UserLoadUserBy,
    },
  ])(
    'should refuse $caller without loading the capabilities',
    async ({ user }) => {
      const loadCapabilities = vi.fn(withUpload);

      expect(await canEditDocument(user, document, loadCapabilities)).toBe(
        false
      );
      expect(loadCapabilities).not.toHaveBeenCalled();
    }
  );
});
