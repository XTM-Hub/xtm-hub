import { toGlobalId } from 'graphql-relay';
import { beforeEach, describe, expect, it } from 'vitest';
import { ServiceInstanceFilterKey } from './src/__generated__/resolvers-types';
import { requestContext } from './src/context/request.context';
import { OrganizationDomain } from './src/modules/organization-management/organization/organization.domain';
import { ServiceInstanceDomain } from './src/modules/service/instance/service-instance.domain';
import { requestContextAdminSecondOrga } from './tests/tests.const';

// The filter tests of knexfile.test.ts read the SQL of a bare `database(type)`: they do not show that a mapping names a
// column the real query can use, nor that the rows it keeps are the intended ones. Here the filters of the entities run
// through the loader that serves them, and the rows that come back are checked.
const ALL = 1000;

const loadServiceInstances = (
  filters?: { key: ServiceInstanceFilterKey; value: string[] }[]
) =>
  ServiceInstanceDomain.loadServiceInstances({
    first: ALL,
    filters,
    includeInaccessible: true,
  });

describe('filters through the domain loaders', () => {
  beforeEach(() => {
    requestContext.set(requestContextAdminSecondOrga);
  });

  describe('service instances', () => {
    it('should split the service instances between the public and the private ones', async () => {
      // Given
      const everyInstance = await loadServiceInstances();

      // When
      const publicInstances = await loadServiceInstances([
        { key: ServiceInstanceFilterKey.Public, value: ['true'] },
      ]);
      const privateInstances = await loadServiceInstances([
        { key: ServiceInstanceFilterKey.Public, value: ['false'] },
      ]);

      // Then
      expect(publicInstances.edges.every(({ node }) => node.public)).toBe(true);
      expect(privateInstances.edges.every(({ node }) => !node.public)).toBe(
        true
      );
      expect(
        Number(publicInstances.totalCount) + Number(privateInstances.totalCount)
      ).toBe(Number(everyInstance.totalCount));
    });

    it('should keep only the service instance of the Relay id it is given', async () => {
      // Given
      const [{ node: wanted }] = (await loadServiceInstances()).edges;

      // When
      const result = await loadServiceInstances([
        {
          key: ServiceInstanceFilterKey.Id,
          value: [toGlobalId('ServiceInstance', wanted.id)],
        },
      ]);

      // Then
      expect(result.edges.map(({ node }) => node.id)).toEqual([wanted.id]);
    });
  });

  describe('organizations', () => {
    it('should list no personal space, and every other organization', async () => {
      // Given / When
      const organizations = await OrganizationDomain.loadOrganizations({
        first: ALL,
      });

      // Then
      expect(organizations.edges.length).toBeGreaterThan(0);
      expect(
        organizations.edges.every(({ node }) => node.personal_space === false)
      ).toBe(true);
      expect(Number(organizations.totalCount)).toBe(organizations.edges.length);
    });
  });
});
