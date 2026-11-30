import { v4 as uuidv4 } from 'uuid';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestHelper } from '../../../tests/helper/test.helper';
import { TEST_ORGANIZATIONS } from '../../../tests/tests.const';
import {
  CommercialModel,
  OrderingMode,
  OrganizationCapability,
  PlatformConfigurationStatus,
  SaasPlatformOrdering,
  SaasProduct,
  ServiceInstanceCreationStatus,
} from '../../__generated__/resolvers-types';
import { OrganizationId } from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { SaasManagerInstanceDomain } from './saas-manager-instance.domain';

const CUSTOMER = 'Domain test customer';
const PLANS = ['XL', 'custom', 'S', 'XS', 'l', 'M'];

describe('saas manager instance domain', () => {
  describe('loadInServiceInstances', () => {
    const idsByPlan = new Map<string, string>();
    const otherIds: string[] = [];

    beforeAll(async () => {
      for (const plan of PLANS) {
        idsByPlan.set(
          plan,
          await TestHelper.saasManagerInstance.create({
            customer_name: CUSTOMER,
            product: plan === 'M' ? SaasProduct.Oaev : SaasProduct.Octi,
            data: { plan },
          })
        );
      }
      otherIds.push(
        await TestHelper.saasManagerInstance.create({
          customer_name: CUSTOMER,
          status_family: '__removed_family__',
        }),
        await TestHelper.saasManagerInstance.create({
          customer_name: 'Another customer',
          customer_techname: 'domain-test-techname',
        }),
        await TestHelper.saasManagerInstance.create({
          customer_name: 'Another customer',
          hostname: 'domain-test.example.com',
        })
      );
    });

    afterAll(async () => {
      await TestHelper.saasManagerInstance.delete([
        ...idsByPlan.values(),
        ...otherIds,
      ]);
    });

    const pagination = {
      first: 50,
      orderBy: SaasPlatformOrdering.Plan,
      orderMode: OrderingMode.Asc,
      searchTerm: CUSTOMER,
    };

    const idsOf = (connection: { edges: { node: { id: string } }[] }) =>
      connection.edges.map(({ node }) => node.id);

    it.each([
      [
        'from the smallest',
        OrderingMode.Asc,
        ['XS', 'S', 'M', 'l', 'XL', 'custom'],
      ],
      [
        'from the largest',
        OrderingMode.Desc,
        ['XL', 'l', 'M', 'S', 'XS', 'custom'],
      ],
    ])(
      'should order the plans named as a size %s, the others after them, leaving out the instances not in service',
      async (_, orderMode, expectedPlans) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            orderMode,
          });

        // Then
        expect({
          totalCount: connection.totalCount,
          ids: idsOf(connection),
        }).toEqual({
          totalCount: PLANS.length,
          ids: expectedPlans.map((plan) => idsByPlan.get(plan)),
        });
      }
    );

    it('should return the page after the cursor', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, first: 2, after: btoa('2') }
      );

      // Then
      expect({
        totalCount: connection.totalCount,
        ids: idsOf(connection),
        hasNextPage: connection.pageInfo.hasNextPage,
      }).toEqual({
        totalCount: PLANS.length,
        ids: [idsByPlan.get('M'), idsByPlan.get('l')],
        hasNextPage: true,
      });
    });

    it('should keep the instances of the product', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, product: SaasProduct.Oaev }
      );

      // Then
      expect(idsOf(connection)).toEqual([idsByPlan.get('M')]);
    });

    it.each([
      ['the technical name of the customer', 'DOMAIN-TEST-TECHNAME', 1],
    ])(
      'should search the instances on %s, whatever the case',
      async (_, searchTerm, expectedIndex) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            searchTerm,
          });

        // Then
        expect(idsOf(connection)).toEqual([otherIds[expectedIndex]]);
      }
    );

    it('should not search the instances on the hostname', async () => {
      // When
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        { ...pagination, searchTerm: 'domain-test.example' }
      );

      // Then
      expect(idsOf(connection)).toEqual([]);
    });

    describe('with a search term holding a LIKE wildcard', () => {
      const PERCENT_CUSTOMER = 'literal-search 100%';
      const DIGITS_CUSTOMER = 'literal-search 1000';
      const UNDERSCORE_CUSTOMER = 'literal-search 1_0';
      const idsByCustomer = new Map<string, string>();

      beforeAll(async () => {
        for (const customerName of [
          PERCENT_CUSTOMER,
          DIGITS_CUSTOMER,
          UNDERSCORE_CUSTOMER,
        ]) {
          idsByCustomer.set(
            customerName,
            await TestHelper.saasManagerInstance.create({
              customer_name: customerName,
            })
          );
        }
      });

      afterAll(async () => {
        await TestHelper.saasManagerInstance.delete([
          ...idsByCustomer.values(),
        ]);
      });

      it.each([
        ['a %', PERCENT_CUSTOMER],
        ['an _', UNDERSCORE_CUSTOMER],
      ])('should match %s literally', async (_, customerName) => {
        // When
        const connection =
          await SaasManagerInstanceDomain.loadInServiceInstances({
            ...pagination,
            searchTerm: customerName,
          });

        // Then
        expect(idsOf(connection)).toEqual([idsByCustomer.get(customerName)]);
      });
    });
  });

  describe('loadInServiceInstances searching the owner organization of the Hub', () => {
    const ORGANIZATION_NAME = 'Owner Search Organization';
    const ADMINISTRATOR_EMAIL = 'owner-search-admin@saas-owner.test';
    const MEMBER_EMAIL = 'owner-search-member@saas-owner.test';
    const OLDER_START_DATE = new Date('2026-01-01T00:00:00.000Z');
    const NEWER_START_DATE = new Date('2026-06-01T00:00:00.000Z');

    let organizationId: OrganizationId;
    const userIds: string[] = [];
    const userOrganizationIds: string[] = [];
    const serviceInstanceIds: ServiceInstanceId[] = [];
    const platformIds = {
      owned: '',
      inactive: '',
      nonSaas: '',
      disabled: '',
      formerOwner: '',
    };

    // A pushed platform, registered on a service instance the organizations subscribed to, in that order.
    const createRegisteredPlatform = async ({
      status = PlatformConfigurationStatus.Active,
      commercialModel = CommercialModel.Saas,
      creationStatus = ServiceInstanceCreationStatus.Ready,
      subscriptions,
    }: {
      status?: PlatformConfigurationStatus;
      commercialModel?: CommercialModel;
      creationStatus?: ServiceInstanceCreationStatus;
      subscriptions: { organizationId: OrganizationId; startDate: Date }[];
    }): Promise<string> => {
      const platformId = await TestHelper.saasManagerInstance.create({
        customer_name: 'Owner search customer',
      });
      const serviceInstanceId = uuidv4() as ServiceInstanceId;
      serviceInstanceIds.push(serviceInstanceId);
      await TestHelper.serviceInstance.create({
        id: serviceInstanceId,
        creation_status: creationStatus,
      });
      await TestHelper.platformConfiguration.create({
        service_instance_id: serviceInstanceId,
        platform_id: platformId,
        status,
        commercial_model: commercialModel,
      });
      for (const subscription of subscriptions) {
        await TestHelper.subscription.create({
          organization_id: subscription.organizationId,
          service_instance_id: serviceInstanceId,
          start_date: subscription.startDate,
        });
      }
      return platformId;
    };

    beforeAll(async () => {
      ({ id: organizationId } = await TestHelper.organization.create({
        name: ORGANIZATION_NAME,
      }));
      const administrator = await TestHelper.user.insertInOrganization(
        organizationId,
        { email: ADMINISTRATOR_EMAIL }
      );
      const member = await TestHelper.user.insertInOrganization(
        organizationId,
        { email: MEMBER_EMAIL }
      );
      for (const { user, userOrganization } of [administrator, member]) {
        userIds.push(user.id);
        userOrganizationIds.push(userOrganization.id);
      }
      await TestHelper.user_OrganizationCapability.create({
        user_organization_id: administrator.userOrganization.id,
        name: OrganizationCapability.AdministrateOrganization,
      });
      // A capability of the organization, but not the one of its administrators.
      await TestHelper.user_OrganizationCapability.create({
        user_organization_id: member.userOrganization.id,
        name: OrganizationCapability.ManageAccess,
      });

      const ownedBy = [{ organizationId, startDate: OLDER_START_DATE }];
      platformIds.owned = await createRegisteredPlatform({
        subscriptions: ownedBy,
      });
      platformIds.inactive = await createRegisteredPlatform({
        status: PlatformConfigurationStatus.Inactive,
        subscriptions: ownedBy,
      });
      platformIds.nonSaas = await createRegisteredPlatform({
        commercialModel: CommercialModel.Other,
        subscriptions: ownedBy,
      });
      platformIds.disabled = await createRegisteredPlatform({
        creationStatus: ServiceInstanceCreationStatus.Disabled,
        subscriptions: ownedBy,
      });
      platformIds.formerOwner = await createRegisteredPlatform({
        subscriptions: [
          ...ownedBy,
          {
            organizationId: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID,
            startDate: NEWER_START_DATE,
          },
        ],
      });
    });

    afterAll(async () => {
      for (const serviceInstanceId of serviceInstanceIds) {
        await TestHelper.subscription.delete({
          service_instance_id: serviceInstanceId,
        });
        await TestHelper.platformConfiguration.delete({
          service_instance_id: serviceInstanceId,
        });
        await TestHelper.serviceInstance.delete({ id: serviceInstanceId });
      }
      await TestHelper.saasManagerInstance.delete(Object.values(platformIds));
      for (const userOrganizationId of userOrganizationIds) {
        await TestHelper.user_OrganizationCapability.delete({
          user_organization_id: userOrganizationId,
        });
        await TestHelper.user_Organization.delete({ id: userOrganizationId });
      }
      for (const userId of userIds) {
        await TestHelper.user.delete({ id: userId });
      }
      await TestHelper.organization.delete({ id: organizationId });
    });

    const searchIds = async (searchTerm: string) => {
      const connection = await SaasManagerInstanceDomain.loadInServiceInstances(
        {
          first: 50,
          orderBy: SaasPlatformOrdering.Plan,
          orderMode: OrderingMode.Asc,
          searchTerm,
        }
      );
      return {
        totalCount: connection.totalCount,
        ids: connection.edges.map(({ node }) => node.id),
      };
    };

    it.each([
      ['a part of its name, whatever the case', 'OWNER SEARCH ORGAN'],
      ['a part of the email of its administrator', 'search-admin@saas-owner'],
    ])(
      'should find the platform when the search matches its owner organization on %s',
      async (_, searchTerm) => {
        // When
        const result = await searchIds(searchTerm);

        // Then
        expect(result).toEqual({ totalCount: 1, ids: [platformIds.owned] });
      }
    );

    it('should not find the platform when the search matches the email of a member who does not administrate its owner organization', async () => {
      // When
      const result = await searchIds('search-member@saas-owner');

      // Then
      expect(result).toEqual({ totalCount: 0, ids: [] });
    });

    it.each([
      ['an inactive registration', 'inactive'],
      ['a non-SaaS registration', 'nonSaas'],
      ['a disabled service instance', 'disabled'],
      [
        'a service instance another organization subscribed to since',
        'formerOwner',
      ],
    ] as const)(
      'should not find the platform when the organization owns it through %s',
      async (_, platform) => {
        // When
        const { ids } = await searchIds(ORGANIZATION_NAME);

        // Then
        expect(ids).not.toContain(platformIds[platform]);
      }
    );
  });
});
