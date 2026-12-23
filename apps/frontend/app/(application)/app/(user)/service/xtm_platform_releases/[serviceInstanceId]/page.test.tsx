import { fetchServiceInstanceById } from '@/components/service/service-instance.server';
import testRender from '@/utils/test/test-render';
import {
  OrganizationCapability,
  PortalCapability,
  ServiceDefinitionIdentifier,
  type ServiceInstanceItemFragment,
  ServiceRestriction,
  type ServiceUserCapabilitiesQuery,
  useServiceUserCapabilitiesQuery,
} from '@graphql/generated';
import { screen } from '@testing-library/react';
import { notFound } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Page from './page';

vi.mock('@/components/service/service-instance.server', () => ({
  fetchServiceInstanceById: vi.fn(),
}));

vi.mock('@graphql/generated', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@graphql/generated')>()),
  useServiceUserCapabilitiesQuery: vi.fn(),
}));

vi.mock('@/components/product-release/ProductReleaseLibrary', () => ({
  ProductReleaseLibrary: ({
    showDraft,
    onUpdateDraft,
  }: {
    showDraft: boolean;
    onUpdateDraft?: () => void;
  }) => (
    <div data-testid="release-library">
      {String(showDraft)}
      {onUpdateDraft && (
        <button
          type="button"
          onClick={onUpdateDraft}>
          update-draft
        </button>
      )}
    </div>
  ),
}));

type UserServiceCapability = NonNullable<
  ServiceUserCapabilitiesQuery['userServiceCapabilities']
>['userServiceCapabilities'][number];

const NOT_FOUND_ERROR = new Error('NEXT_NOT_FOUND');
const SERVICE_INSTANCE_ID = 'releases 1';
const ENCODED_SERVICE_INSTANCE_ID = 'releases%201';
const SUBSCRIPTION_ID = 'subscription-1';
const TITLE = 'Service.Cards.xtm-platform-releases.Name';
const MANAGE_ACCESS = 'Service.Capabilities.ManageAccessName';
const CREATE_RELEASE = 'Utils.Create';
const SERVICE_INSTANCE: ServiceInstanceItemFragment = {
  id: SERVICE_INSTANCE_ID,
  name: 'XTM Platform Releases',
  description: null,
  slug: 'xtm-platform-releases',
  capabilities: [],
  service_definition: {
    identifier: ServiceDefinitionIdentifier.XtmPlatformReleases,
  },
};

const MANAGE_ACCESS_CAPABILITY: UserServiceCapability = {
  id: 'user-service-capability-1',
  user_service_id: 'user-service-1',
  generic_service_capability: {
    id: 'generic-capability-1',
    name: ServiceRestriction.ManageAccess,
  },
  subscription_capability: null,
};
const RELEASE_ROLE_CAPABILITY: UserServiceCapability = {
  id: 'user-service-capability-2',
  user_service_id: 'user-service-1',
  generic_service_capability: null,
  subscription_capability: {
    id: 'subscription-capability-1',
    service_capability: {
      id: 'service-capability-1',
      name: ServiceRestriction.ManageOpencti,
    },
  },
};
const ORGANIZATION_ADMIN = {
  selected_org_capabilities: [OrganizationCapability.AdministrateOrganization],
};

const givenCapabilitiesQuery = (data?: ServiceUserCapabilitiesQuery) =>
  vi.mocked(useServiceUserCapabilitiesQuery).mockReturnValue({
    data,
  } as ReturnType<typeof useServiceUserCapabilitiesQuery>);

const givenCapabilities = (userServiceCapabilities: UserServiceCapability[]) =>
  givenCapabilitiesQuery({
    userServiceCapabilities: {
      subscription_id: SUBSCRIPTION_ID,
      userServiceCapabilities,
    },
  });

const renderPage = async (options?: Parameters<typeof testRender>[1]) =>
  testRender(
    await Page({
      params: Promise.resolve({
        serviceInstanceId: ENCODED_SERVICE_INSTANCE_ID,
      }),
    }),
    options
  );

describe('XTM platform releases page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchServiceInstanceById).mockResolvedValue(SERVICE_INSTANCE);
    givenCapabilities([]);
  });

  it('should render the title for the decoded service instance when it can be read', async () => {
    // When
    await renderPage();

    // Then
    expect(fetchServiceInstanceById).toHaveBeenCalledWith(SERVICE_INSTANCE_ID);
    expect(
      screen.getByRole('heading', { level: 1, name: TITLE })
    ).toBeInTheDocument();
  });

  it('should lead to the not found page when the service instance cannot be read', async () => {
    // Given
    vi.mocked(fetchServiceInstanceById).mockResolvedValue(null);
    vi.mocked(notFound).mockImplementationOnce(() => {
      throw NOT_FOUND_ERROR;
    });

    // When
    const result = renderPage();

    // Then
    await expect(result).rejects.toBe(NOT_FOUND_ERROR);
  });

  it.each([
    {
      role: 'holds MANAGE_ACCESS on the service',
      capabilities: [MANAGE_ACCESS_CAPABILITY],
      me: {},
    },
    {
      role: 'administrates the organization',
      capabilities: [],
      me: ORGANIZATION_ADMIN,
    },
    {
      role: 'manages the subscriptions of the organization',
      capabilities: [],
      me: {
        selected_org_capabilities: [OrganizationCapability.ManageSubscription],
      },
    },
    {
      role: 'is a platform admin',
      capabilities: [],
      me: { capabilities: [{ id: 'bypass', name: PortalCapability.Bypass }] },
    },
  ])(
    'should link to the access management of the subscription when the user $role',
    async ({ capabilities, me }) => {
      // Given
      givenCapabilities(capabilities);

      // When
      await renderPage({ me });

      // Then
      expect(screen.getByRole('link', { name: MANAGE_ACCESS })).toHaveAttribute(
        'href',
        `/app/manage/service/${SERVICE_INSTANCE_ID}/subscription/${SUBSCRIPTION_ID}`
      );
    }
  );

  it('should not show the access management when the user holds a release role only', async () => {
    // Given
    givenCapabilities([RELEASE_ROLE_CAPABILITY]);

    // When
    await renderPage();

    // Then
    expect(
      screen.queryByRole('link', { name: MANAGE_ACCESS })
    ).not.toBeInTheDocument();
  });

  it('should not show the access management when the subscription is still loading for an organization administrator', async () => {
    // Given
    givenCapabilitiesQuery(undefined);

    // When
    await renderPage({ me: ORGANIZATION_ADMIN });

    // Then
    expect(
      screen.queryByRole('link', { name: MANAGE_ACCESS })
    ).not.toBeInTheDocument();
  });

  it('should render the release library', async () => {
    // When
    await renderPage();

    // Then
    expect(screen.getByTestId('release-library')).toBeInTheDocument();
  });

  it('should offer the release creation when the user opens the releases page', async () => {
    // When
    await renderPage();

    // Then
    expect(
      screen.getByRole('button', { name: CREATE_RELEASE })
    ).toBeInTheDocument();
  });

  it.each([
    {
      role: 'is a platform admin',
      me: { capabilities: [{ id: 'bypass', name: PortalCapability.Bypass }] },
      capabilities: [],
      expected: 'true',
    },
    {
      role: 'holds a release role on the service',
      me: {},
      capabilities: [RELEASE_ROLE_CAPABILITY],
      expected: 'true',
    },
    {
      role: 'holds no release role on the service',
      me: {},
      capabilities: [MANAGE_ACCESS_CAPABILITY],
      expected: 'false',
    },
  ])(
    'should pass the draft visibility to the library when the user $role',
    async ({ me, capabilities, expected }) => {
      // Given
      givenCapabilities(capabilities);

      // When
      await renderPage({ me });

      // Then
      expect(screen.getByTestId('release-library')).toHaveTextContent(expected);
    }
  );

  it('should let a product manager update the draft from the library', async () => {
    // Given
    givenCapabilities([RELEASE_ROLE_CAPABILITY]);

    // When
    await renderPage();

    // Then
    expect(
      screen.getByRole('button', { name: 'update-draft' })
    ).toBeInTheDocument();
  });

  it('should not let a user without a product role update the draft', async () => {
    // When
    await renderPage();

    // Then
    expect(
      screen.queryByRole('button', { name: 'update-draft' })
    ).not.toBeInTheDocument();
  });
});
