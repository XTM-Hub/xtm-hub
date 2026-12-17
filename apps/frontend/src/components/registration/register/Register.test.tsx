import { RegistrationContext } from '@/components/registration/Context';
import { PlatformMetadataMapping } from '@/components/registration/PlatformIdentifierMapping';
import { Register } from '@/components/registration/register';
import * as SnackbarStore from '@/components/ui/snackbar/snackbar-store';
import testRender from '@/utils/test/test-render';
import {
  IsPlatformRegisteredQuery,
  PlatformIdentifier,
  PlatformInput,
  PlatformPublicKeyInput,
  PlatformRegistrationStatus,
  UserOrganizationsQuery,
} from '@graphql/generated';
import { act, screen, waitFor } from '@testing-library/react';
import { Suspense } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const testState = vi.hoisted(() => ({
  isPlatformRegistered: {
    status: 'never_registered',
    platformTitle: null,
    organization: null,
  } as IsPlatformRegisteredQuery['isPlatformRegistered'],
  userOrganizations: [
    { id: 'org-1', name: 'Org One', personal_space: false },
    { id: 'org-2', name: 'Org Two', personal_space: true },
  ] as UserOrganizationsQuery['userOrganizations'],
  fetchUserOrganizations: null as
    (() => Promise<UserOrganizationsQuery>) | null,
  mutationMode: 'success' as
    'success' | 'missing-capability' | 'error' | 'pending',
  pendingRegistrations: [] as {
    onSuccess: (data: unknown) => void;
    onError: (error: Error) => void;
  }[],
  token: 'a-token' as string | null,
  organizationName: 'Org One' as string | null,
  errorMessage: 'SOME_ERROR',
  lastRegisterVariables: null as Record<string, unknown> | null,
}));

const registerPlatform = (
  variables: Record<string, unknown>,
  options: {
    onSuccess: (data: unknown) => void;
    onError: (error: Error) => void;
  }
) => {
  testState.lastRegisterVariables = variables;
  if (testState.mutationMode === 'pending') {
    testState.pendingRegistrations.push(options);
    return;
  }
  if (testState.mutationMode === 'missing-capability') {
    options.onError(new Error('MISSING_CAPABILITY_ON_ORGANIZATION'));
    return;
  }
  if (testState.mutationMode === 'error') {
    options.onError(new Error(testState.errorMessage));
    return;
  }
  options.onSuccess({
    registerPlatform: {
      token: testState.token,
      organizationName: testState.organizationName,
    },
  });
};

// The component suspends on the real query key, with a fetch the tests control.
vi.mock('@graphql/generated', async (importOriginal) => {
  const { mockGeneratedQueryHooks } =
    await import('@/utils/test/mock-generated-query');
  return mockGeneratedQueryHooks(importOriginal, {
    useUserOrganizationsQuery: Object.assign(vi.fn(), {
      fetcher: () => () =>
        testState.fetchUserOrganizations?.() ??
        Promise.resolve({ userOrganizations: testState.userOrganizations }),
    }),
    useRegisterPlatformMutation: () => ({ mutate: registerPlatform }),
  });
});

vi.mock('@/components/Loader', () => ({
  default: () => <div data-testid="loader" />,
}));

vi.mock('@/components/registration/register/MissingCapability', () => ({
  RegisterStateMissingCapability: ({
    organizationId,
    cancel,
  }: {
    organizationId: string;
    cancel: () => void;
  }) => (
    <div data-testid="missing-capability">
      <span>{organizationId}</span>
      <button onClick={cancel}>mock-cancel</button>
    </div>
  ),
}));

vi.mock('@/components/registration/register/OrganizationForm', () => ({
  RegisterOrganizationForm: ({
    userOrganizationsQueryData,
    cancel,
    confirm,
  }: {
    userOrganizationsQueryData: UserOrganizationsQuery;
    cancel: () => void;
    confirm: (organizationId: string) => void;
  }) => (
    <div data-testid="organization-form">
      <span>{userOrganizationsQueryData.userOrganizations.length}</span>
      <button onClick={cancel}>mock-cancel</button>
      <button onClick={() => confirm('org-1')}>mock-confirm</button>
    </div>
  ),
}));

const PLATFORM_ORIGIN = 'https://opencti.example.com';
const OTHER_ORIGIN = 'https://other.example.com';

const mockPlatform: PlatformInput = {
  url: `${PLATFORM_ORIGIN}/dashboard`,
};

const USER_ORGANIZATIONS_LOADING = 'user-organizations-loading';

const PUBLIC_KEY: PlatformPublicKeyInput = {
  kty: 'OKP',
  crv: 'Ed25519',
  x: '11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo',
  kid: 'instance-key',
  alg: null,
  use: null,
};

const renderRegisterSuspended = (
  identifier: PlatformIdentifier = PlatformIdentifier.Opencti,
  state?: string,
  platformOrigin: string = PLATFORM_ORIGIN,
  publicKey?: PlatformPublicKeyInput
) =>
  testRender(
    <RegistrationContext.Provider
      value={{
        identifier,
        displayedIdentifier: PlatformMetadataMapping[identifier].name,
      }}>
      <Suspense fallback={<div data-testid={USER_ORGANIZATIONS_LOADING} />}>
        <Register
          isPlatformRegistered={testState.isPlatformRegistered}
          platform={mockPlatform}
          platformOrigin={platformOrigin}
          state={state}
          publicKey={publicKey}
        />
      </Suspense>
    </RegistrationContext.Provider>
  );

// The component suspends until the user organizations are loaded.
const renderRegister = async (
  ...args: Parameters<typeof renderRegisterSuspended>
) => {
  const rendered = renderRegisterSuspended(...args);
  await waitFor(() =>
    expect(
      screen.queryByTestId(USER_ORGANIZATIONS_LOADING)
    ).not.toBeInTheDocument()
  );
  return rendered;
};

describe('Register', () => {
  beforeEach(() => {
    testState.isPlatformRegistered = {
      status: 'never_registered',
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.userOrganizations = [
      { id: 'org-1', name: 'Org One', personal_space: false },
      { id: 'org-2', name: 'Org Two', personal_space: true },
    ];
    testState.mutationMode = 'success';
    testState.pendingRegistrations = [];
    testState.token = 'a-token';
    testState.organizationName = 'Org One';
    testState.errorMessage = 'SOME_ERROR';
    testState.lastRegisterVariables = null;
    testState.fetchUserOrganizations = null;
    vi.spyOn(SnackbarStore, 'showSnackbar').mockImplementation(() => undefined);
  });

  it('renders the organization form when the platform was never registered', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    await renderRegister();
    expect(screen.getByTestId('organization-form')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('renders the organization form when the platform is unregistered with two or fewer organizations', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.Unregistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    await renderRegister();
    expect(screen.getByTestId('organization-form')).toBeInTheDocument();
  });

  it('calls window.opener postMessage with cancel action when cancel is triggered', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    const { user } = await renderRegister();
    await user.click(screen.getByRole('button', { name: 'mock-cancel' }));
    expect(postMessage).toHaveBeenCalledWith(
      { action: 'cancel' },
      PLATFORM_ORIGIN
    );
  });

  it('should post the register message to the given platform origin whatever the opener is', async () => {
    // Given
    // The page cannot know where its opener really is: the origin comes from the platform_url
    // query parameter. A page opening XTM Hub with its own origin as platform_url gets the token;
    // the browser only stops the message when the opener is no longer on that origin.
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.token = 'my-token';
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    const { user } = await renderRegister(
      PlatformIdentifier.Opencti,
      undefined,
      OTHER_ORIGIN
    );

    // When
    await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

    // Then
    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        { action: 'register', token: 'my-token', organizationName: 'Org One' },
        OTHER_ORIGIN
      );
    });
    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('renders the "too much organization" screen when unregistered with more than two organizations', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.Unregistered,
      platformTitle: 'My Platform',
      organization: { id: 'org-3' },
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.userOrganizations = [
      { id: 'org-1', name: 'Org One', personal_space: false },
      { id: 'org-2', name: 'Org Two', personal_space: false },
      { id: 'org-3', name: 'Org Three', personal_space: true },
    ];
    const { user } = await renderRegister();
    expect(
      screen.getByText('Register.TooManyOrganizations.Title')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Register.TooManyOrganizations.Description1/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Register.TooManyOrganizations.Description2/)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Utils.Confirm' }));
    await waitFor(() => {
      expect(testState.lastRegisterVariables).toEqual({
        input: {
          organizationId: 'org-3',
          platform: mockPlatform,
          identifier: PlatformIdentifier.Opencti,
          publicKey: null,
        },
      });
    });
  });

  it('posts a register message to window.opener once the mutation resolves with a token', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.mutationMode = 'success';
    testState.token = 'my-token';
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    const { user } = await renderRegister();

    await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        { action: 'register', token: 'my-token', organizationName: 'Org One' },
        PLATFORM_ORIGIN
      );
    });
  });

  it('should forward a null organization name in the register message when the API returns none', async () => {
    // Given
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.token = 'my-token';
    testState.organizationName = null;
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    const { user } = await renderRegister();

    // When
    await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

    // Then
    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        { action: 'register', token: 'my-token', organizationName: null },
        PLATFORM_ORIGIN
      );
    });
    expect(
      screen.getByRole('heading', { name: 'Register.Succeeded.Title' })
    ).toBeInTheDocument();
  });

  it('should start a single registration when the confirm button is clicked twice before the server answers', async () => {
    // Given
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.mutationMode = 'pending';
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    const { user } = await renderRegister();
    const confirm = screen.getByRole('button', { name: 'mock-confirm' });

    // When
    await user.click(confirm);
    await user.click(confirm);
    act(() =>
      testState.pendingRegistrations[0]?.onSuccess({
        registerPlatform: { token: 'my-token', organizationName: 'Org One' },
      })
    );

    // Then
    expect(testState.pendingRegistrations).toHaveLength(1);
    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        { action: 'register', token: 'my-token', organizationName: 'Org One' },
        PLATFORM_ORIGIN
      );
    });
    expect(
      screen.getByRole('heading', { name: 'Register.Succeeded.Title' })
    ).toBeInTheDocument();
  });

  it('automatically registers when the platform is already registered with an organization', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.Registered,
      platformTitle: 'My Platform',
      organization: { id: 'org-auto' },
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    await renderRegister();

    await waitFor(() => {
      expect(testState.lastRegisterVariables).toEqual({
        input: {
          organizationId: 'org-auto',
          platform: mockPlatform,
          identifier: PlatformIdentifier.Opencti,
          publicKey: null,
        },
      });
    });
    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith(
        {
          action: 'register',
          token: testState.token,
          organizationName: testState.organizationName,
        },
        PLATFORM_ORIGIN
      );
    });
    expect(
      screen.getByRole('heading', { name: 'Register.Succeeded.Title' })
    ).toBeInTheDocument();
  });

  it('calls the error toast when the mutation errors out', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.mutationMode = 'error';
    testState.errorMessage = 'SOME_ERROR';
    const { user } = await renderRegister();

    await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

    await waitFor(() => {
      expect(SnackbarStore.showSnackbar).toHaveBeenCalledWith({
        severity: 'error',
        title: 'Utils.Error',
        description: 'Error.Server.SOME_ERROR',
      });
    });
    expect(
      screen.getByRole('heading', { name: 'Register.Failed.Title' })
    ).toBeInTheDocument();
  });

  it('shows the missing-capability state when the mutation errors with MISSING_CAPABILITY_ON_ORGANIZATION', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.mutationMode = 'missing-capability';
    const { user } = await renderRegister();

    await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

    await waitFor(() => {
      expect(testState.lastRegisterVariables).toEqual({
        input: {
          organizationId: 'org-1',
          platform: mockPlatform,
          identifier: PlatformIdentifier.Opencti,
          publicKey: null,
        },
      });
    });
    expect(screen.getByTestId('missing-capability')).toBeInTheDocument();
  });

  it('calls window.opener postMessage with cancel action after a missing capability error', async () => {
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.NeverRegistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.mutationMode = 'missing-capability';
    const postMessage = vi.fn();
    Object.defineProperty(window, 'opener', {
      value: { postMessage },
      writable: true,
    });
    const { user } = await renderRegister();

    await user.click(screen.getByRole('button', { name: 'mock-confirm' }));
    await waitFor(() => {
      expect(testState.lastRegisterVariables).not.toBeNull();
    });
    expect(screen.getByTestId('missing-capability')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'mock-cancel' }));
    expect(postMessage).toHaveBeenCalledWith(
      { action: 'cancel' },
      PLATFORM_ORIGIN
    );
  });

  it('should render the organization form when the platform is registered by an organization the user is not in', async () => {
    // Given — the owner organization and the title are hidden from non-members
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.Registered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];

    // When
    await renderRegister();

    // Then
    expect(screen.getByTestId('organization-form')).toBeInTheDocument();
    expect(testState.lastRegisterVariables).toBeNull();
  });

  it('should render the organization form when the platform is unregistered from an organization the user is not in', async () => {
    // Given
    testState.isPlatformRegistered = {
      status: PlatformRegistrationStatus.Unregistered,
      platformTitle: null,
      organization: null,
    } as IsPlatformRegisteredQuery['isPlatformRegistered'];
    testState.userOrganizations = [
      { id: 'org-1', name: 'Org One', personal_space: false },
      { id: 'org-2', name: 'Org Two', personal_space: false },
      { id: 'org-3', name: 'Org Three', personal_space: true },
    ];

    // When
    await renderRegister();

    // Then
    expect(screen.getByTestId('organization-form')).toBeInTheDocument();
    expect(
      screen.queryByText('Register.TooManyOrganizations.Title')
    ).not.toBeInTheDocument();
  });

  it('should stay suspended until the user organizations are loaded', async () => {
    // Given
    let resolveUserOrganizations: (data: UserOrganizationsQuery) => void = () =>
      undefined;
    testState.fetchUserOrganizations = () =>
      new Promise((resolve) => {
        resolveUserOrganizations = resolve;
      });
    renderRegisterSuspended();
    expect(screen.getByTestId(USER_ORGANIZATIONS_LOADING)).toBeInTheDocument();
    expect(screen.queryByTestId('organization-form')).not.toBeInTheDocument();

    // When
    resolveUserOrganizations({
      userOrganizations: testState.userOrganizations,
    });

    // Then
    expect(await screen.findByTestId('organization-form')).toBeInTheDocument();
  });

  describe('with the public key of the platform', () => {
    beforeEach(() => {
      testState.isPlatformRegistered = {
        status: PlatformRegistrationStatus.NeverRegistered,
        platformTitle: null,
        organization: null,
      } as IsPlatformRegisteredQuery['isPlatformRegistered'];
      testState.token = null;
    });

    it('should register with the public key and post registered with no secret', async () => {
      // Given
      const postMessage = vi.fn();
      Object.defineProperty(window, 'opener', {
        value: { postMessage },
        writable: true,
      });
      const { user } = await renderRegister(
        PlatformIdentifier.Opencti,
        undefined,
        PLATFORM_ORIGIN,
        PUBLIC_KEY
      );

      // When
      await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

      // Then
      await waitFor(() => {
        expect(postMessage).toHaveBeenCalledWith(
          { action: 'registered', organizationName: 'Org One' },
          PLATFORM_ORIGIN
        );
      });
      expect(testState.lastRegisterVariables).toMatchObject({
        input: { publicKey: PUBLIC_KEY },
      });
    });

    it('should echo the state in the registered message for XTM One', async () => {
      // Given
      const postMessage = vi.fn();
      Object.defineProperty(window, 'opener', {
        value: { postMessage },
        writable: true,
      });
      const { user } = await renderRegister(
        PlatformIdentifier.Xtmone,
        's-1',
        PLATFORM_ORIGIN,
        PUBLIC_KEY
      );

      // When
      await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

      // Then
      await waitFor(() => {
        expect(postMessage).toHaveBeenCalledWith(
          { action: 'registered', organizationName: 'Org One', state: 's-1' },
          PLATFORM_ORIGIN
        );
      });
    });

    it('should not send a public key when the link carries none', async () => {
      // Given
      testState.token = 'my-token';
      Object.defineProperty(window, 'opener', {
        value: { postMessage: vi.fn() },
        writable: true,
      });
      const { user } = await renderRegister();

      // When
      await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

      // Then
      await waitFor(() => {
        expect(testState.lastRegisterVariables).not.toBeNull();
      });
      expect(testState.lastRegisterVariables).toMatchObject({
        input: { publicKey: null },
      });
    });
  });

  describe('state echo', () => {
    beforeEach(() => {
      testState.isPlatformRegistered = {
        status: PlatformRegistrationStatus.NeverRegistered,
        platformTitle: null,
        organization: null,
      } as IsPlatformRegisteredQuery['isPlatformRegistered'];
      testState.token = 'my-token';
    });

    it('echoes the state in the register message for XTM One', async () => {
      // Given an XTM One platform that opened the page with a state
      const postMessage = vi.fn();
      Object.defineProperty(window, 'opener', {
        value: { postMessage },
        writable: true,
      });
      const { user } = await renderRegister(PlatformIdentifier.Xtmone, 's-1');

      // When
      await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

      // Then
      await waitFor(() => {
        expect(postMessage).toHaveBeenCalledWith(
          {
            action: 'register',
            token: 'my-token',
            organizationName: 'Org One',
            state: 's-1',
          },
          PLATFORM_ORIGIN
        );
      });
    });

    it('echoes the state in the cancel message for XTM One', async () => {
      // Given
      const postMessage = vi.fn();
      Object.defineProperty(window, 'opener', {
        value: { postMessage },
        writable: true,
      });
      const { user } = await renderRegister(PlatformIdentifier.Xtmone, 's-1');

      // When
      await user.click(screen.getByRole('button', { name: 'mock-cancel' }));

      // Then
      expect(postMessage).toHaveBeenCalledWith(
        { action: 'cancel', state: 's-1' },
        PLATFORM_ORIGIN
      );
    });

    it('does not echo the state for OpenCTI', async () => {
      // Given an OpenCTI page opened with a state
      const postMessage = vi.fn();
      Object.defineProperty(window, 'opener', {
        value: { postMessage },
        writable: true,
      });
      const { user } = await renderRegister(PlatformIdentifier.Opencti, 's-1');

      // When
      await user.click(screen.getByRole('button', { name: 'mock-confirm' }));

      // Then
      await waitFor(() => {
        expect(postMessage).toHaveBeenCalledWith(
          {
            action: 'register',
            token: 'my-token',
            organizationName: 'Org One',
          },
          PLATFORM_ORIGIN
        );
      });
    });
  });
});
