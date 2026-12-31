import { UnauthenticatedError } from '@/lib/graphql-fetch.utils';
import { describe, expect, it } from 'vitest';
import {
  canListOrganizationMembers,
  retryUnlessOrganizationNotFound,
  throwOnFirstLoadErrorUnlessOrganizationNotFound,
} from './organization-member-picker.utils';

const PERSONAL_SPACE_ID = 'personal-space';
const ORGANIZATION_ID = 'organization';
const OTHER_ORGANIZATION_ID = 'other-organization';

const ME = {
  organizations: [
    { id: PERSONAL_SPACE_ID, name: 'me@filigran.io', personal_space: true },
    { id: ORGANIZATION_ID, name: 'Filigran', personal_space: false },
  ],
};

const ORGANIZATION_NOT_FOUND = new Error('ORGANIZATION_NOT_FOUND');
const OTHER_ERROR = new Error('UNKNOWN_ERROR');
const MEMBERS = { organizationMembers: { edges: [] } };

describe('canListOrganizationMembers', () => {
  it.each([
    {
      description: 'an organization of the user',
      organizationId: ORGANIZATION_ID,
      expected: true,
    },
    {
      description:
        'an organization the user is not a member of, as a platform administrator lists',
      organizationId: OTHER_ORGANIZATION_ID,
      expected: true,
    },
    {
      description: 'the personal space of the user',
      organizationId: PERSONAL_SPACE_ID,
      expected: false,
    },
    {
      description: 'a null organization',
      organizationId: null,
      expected: false,
    },
    {
      description: 'no organization',
      organizationId: undefined,
      expected: false,
    },
    {
      description: 'an empty organization id',
      organizationId: '',
      expected: false,
    },
  ])(
    'should answer $expected when the picker lists $description',
    ({ organizationId, expected }) => {
      // When
      const canList = canListOrganizationMembers(ME, organizationId);

      // Then
      expect(canList).toBe(expected);
    }
  );
});

describe('retryUnlessOrganizationNotFound', () => {
  it.each([
    {
      description: 'the organization has no member list',
      error: ORGANIZATION_NOT_FOUND,
      expected: false,
    },
    {
      description: 'the session has expired',
      error: new UnauthenticatedError(),
      expected: false,
    },
    {
      description: 'any other error',
      error: OTHER_ERROR,
      expected: true,
    },
  ])(
    'should answer $expected after a first failure when $description',
    ({ error, expected }) => {
      // When
      const retries = retryUnlessOrganizationNotFound(0, error);

      // Then
      expect(retries).toBe(expected);
    }
  );
});

describe('throwOnFirstLoadErrorUnlessOrganizationNotFound', () => {
  it.each([
    {
      description: 'the first load finds no member list',
      error: ORGANIZATION_NOT_FOUND,
      data: undefined,
      expected: false,
    },
    {
      description: 'the first load fails otherwise',
      error: OTHER_ERROR,
      data: undefined,
      expected: true,
    },
    {
      description: 'a refetch fails once members are shown',
      error: OTHER_ERROR,
      data: MEMBERS,
      expected: false,
    },
  ])(
    'should answer $expected when $description',
    ({ error, data, expected }) => {
      // When
      const throws = throwOnFirstLoadErrorUnlessOrganizationNotFound(error, {
        state: { data },
      });

      // Then
      expect(throws).toBe(expected);
    }
  );
});
