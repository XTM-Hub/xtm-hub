import type { ApolloServer } from '@apollo/server';
import { afterAll, beforeAll, expect, it, type MockInstance } from 'vitest';
import {
  PortalCapability,
  ServiceRestriction,
} from '../../src/__generated__/resolvers-types';
import { requestContext } from '../../src/context/request.context';
import type { OrganizationId } from '../../src/model/kanel/public/Organization';
import type { ServiceInstanceId } from '../../src/model/kanel/public/ServiceInstance';
import type { SubscriptionId } from '../../src/model/kanel/public/Subscription';
import type { UserId } from '../../src/model/kanel/public/User';
import { getApiTokenAuthentication } from '../../src/modules/api-token/api-token.auth';
import { UserDomain } from '../../src/modules/organization-management/user/user-domain/user.domain';
import { GenericServiceCapabilityIds } from '../../src/modules/security-management/service-capability/generic-service-capability.const';
import type { PlatformAuthenticationErrorCode } from '../../src/modules/security-management/token/platform-authentication.util';
import {
  PLATFORM_ASSERTION_HEADER,
  PLATFORM_ID_HEADER,
  PLATFORM_TOKEN_HEADER,
} from '../../src/modules/security-management/token/platform-headers.const';
import { SYSTEM_TOKEN_HEADER } from '../../src/security/system-token';
import type { Context } from '../../src/server/apollo-plugins/log';
import { buildRequestContext } from '../../src/server/request-context.middleware';
import {
  ForbiddenErrorCode,
  NotFoundErrorCode,
  UnauthenticatedErrorCode,
} from '../../src/utils/error/error.code';
import { ErrorType } from '../../src/utils/error/error.type';
import {
  ACCESS_MATRIX,
  TEST_DATA_LOADERS,
  TEST_ORGANIZATIONS,
  TEST_SYSTEM_TOKEN,
} from '../tests.const';
import {
  type AccessMatrixCapabilities,
  type AccessOutcome,
  assertEveryPersonaListed,
  EXPECTED_ACCESS,
  type Grants,
  holderOfToken,
  isTokenPersona,
  MACHINES_REFUSED,
  optionalPersonasOf,
  type OrganizationGrant,
  organizationGrantsOf,
  type Persona,
  personasOf,
  type PortalGrant,
  portalGrantsOf,
  type ServiceCapability,
  serviceGrantsOf,
  tokenScopeOf,
} from './test.access-matrix.personas';
import {
  type ApiTokenRequest,
  TestApiTokenHelper,
} from './test.api-token.helper';
import { TestPlatformCallerHelper } from './test.platform-caller.helper';
import { TestServiceHelper } from './test.service.helper';
import { TestUserHelper } from './test.user.helper';

export type {
  AccessMatrixCapabilities,
  AccessOutcome,
  Persona,
} from './test.access-matrix.personas';

// What `extensions.code` holds for a refusal: an error family, or the platform code itself
const ERROR_FAMILY: Record<
  Exclude<AccessOutcome, 'allowed'>,
  ErrorType | PlatformAuthenticationErrorCode
> = {
  [UnauthenticatedErrorCode.Unauthenticated]: ErrorType.Unauthenticated,
  [ForbiddenErrorCode.ForbiddenAccess]: ErrorType.ForbiddenAccess,
  [ForbiddenErrorCode.MissingCapabilityOnOrganization]:
    ErrorType.ForbiddenAccess,
  [ForbiddenErrorCode.MissingCapabilityOnService]: ErrorType.ForbiddenAccess,
  [ForbiddenErrorCode.NotAllowedWithApiToken]: ErrorType.ForbiddenAccess,
  [NotFoundErrorCode.NotFound]: ErrorType.NotFound,
  [UnauthenticatedErrorCode.PlatformAssertionInvalid]:
    UnauthenticatedErrorCode.PlatformAssertionInvalid,
  [UnauthenticatedErrorCode.PlatformKeyMismatch]:
    UnauthenticatedErrorCode.PlatformKeyMismatch,
  [UnauthenticatedErrorCode.PlatformTokenRefused]:
    UnauthenticatedErrorCode.PlatformTokenRefused,
};

// Starts the real schema with the real formatError, as the API does
const useGraphqlServer = () => {
  let server: ApolloServer<Context>;

  beforeAll(async () => {
    const [{ createApolloServer }, { default: createSchema }] =
      await Promise.all([
        import('../../src/server/apollo-server'),
        import('../../src/server/graphql-schema'),
      ]);
    server = createApolloServer({
      schema: createSchema(),
      exposeSchemaDetails: false,
    });
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  return async (
    operation: string,
    variables: Record<string, unknown>,
    contextValue: Context
  ) => {
    const previousRequestContext = requestContext.get();
    // A call that sends a token runs with the request context of its request, which carries the reach of the token
    const { req } = contextValue;
    requestContext.set(
      req && getApiTokenAuthentication(req)
        ? buildRequestContext(req)
        : { user: contextValue.user ?? undefined }
    );
    try {
      const response = await server.executeOperation(
        { query: operation, variables },
        { contextValue }
      );
      if (response.body.kind !== 'single') {
        throw new Error('Expected a single GraphQL response');
      }
      return response.body.singleResult;
    } finally {
      requestContext.set(previousRequestContext);
    }
  };
};

// The users behind the personas a fixture may own data of, or send data to. A fixture never changes their rights
export interface PersonaUsers {
  filigranMember: UserId;
  // Same rights as filigranMember: the owner or recipient of a fixture is always filigranMember
  otherFiligranMember: UserId;
  secondOrgaAdmin: UserId;
  platformAdmin: UserId;
  serviceStranger: UserId;
}

export interface AccessMatrixFixture {
  variables: Record<string, unknown>;
  // What the operation answers to a persona that is allowed
  expectedData: Record<string, unknown>;
  expectedDataByPersona?: Partial<Record<Persona, Record<string, unknown>>>;
  // The instance the service personas are granted on: required when capabilities.service is set
  serviceInstanceId?: ServiceInstanceId;
  // Replaces the registrations of the file for the platform personas, e.g. a deployment request credential. Both are
  // required together, so that platform and platform.assertion never act as different registrations
  platform?: {
    credentials: { platformId: string; token: string };
    assertion: { sign: () => Promise<string> };
  };
  cleanup: () => Promise<void>;
}

export interface AccessMatrixOptions {
  operation: string;
  // Spies on the app or domain function behind the operation: not called when the persona is refused,
  // e.g. () => vi.spyOn(solutionCategoryDomain, 'insertSolutionCategory')
  guarded: () => MockInstance;
  capabilities?: AccessMatrixCapabilities;
  // Every required persona of the run, plus the optional ones to run: checked when the matrix is declared
  expected: Partial<Record<Persona, AccessOutcome>>;
  prepare: (personas: PersonaUsers) => Promise<AccessMatrixFixture>;
}

const PERSONA_USERS: PersonaUsers = {
  filigranMember: ACCESS_MATRIX.USERS.FILIGRAN_MEMBER.ID,
  otherFiligranMember: ACCESS_MATRIX.USERS.OTHER_FILIGRAN_MEMBER.ID,
  secondOrgaAdmin: TEST_ORGANIZATIONS.SECOND_ORGANIZATION.USERS.ADMIN_ORGA.ID,
  platformAdmin: ACCESS_MATRIX.USERS.PLATFORM_ADMIN.ID,
  serviceStranger: ACCESS_MATRIX.USERS.SERVICE_STRANGER.ID,
};

const FIXED_PERSONA_USER_IDS: Partial<Record<Persona, UserId>> = {
  ...PERSONA_USERS,
  otherPortalCapabilitiesHolder:
    ACCESS_MATRIX.USERS.OTHER_PORTAL_CAPABILITIES_HOLDER.ID,
  otherOrganizationCapabilitiesHolder:
    ACCESS_MATRIX.USERS.OTHER_ORGANIZATION_CAPABILITIES_HOLDER.ID,
  otherServiceCapabilitiesHolder:
    ACCESS_MATRIX.USERS.OTHER_SERVICE_CAPABILITIES_HOLDER.ID,
};

// A token of secondOrgaAdmin is for its own organization, every other one for Filigran
const tokenOrganizationOf = (persona: Persona): OrganizationId =>
  persona === 'secondOrgaAdmin.token'
    ? TEST_ORGANIZATIONS.SECOND_ORGANIZATION.ID
    : TEST_ORGANIZATIONS.FILIGRAN.ID;

const GENERIC_SERVICE_CAPABILITY: Record<
  ServiceCapability,
  GenericServiceCapabilityIds
> = {
  [ServiceRestriction.Access]: GenericServiceCapabilityIds.AccessId,
  [ServiceRestriction.ManageAccess]: GenericServiceCapabilityIds.ManageAccessId,
};

const HOLDER_ROLE_IDS = [
  ACCESS_MATRIX.USERS.OTHER_PORTAL_CAPABILITIES_HOLDER.ROLE_ID,
  ...ACCESS_MATRIX.PORTAL_HOLDERS.map(({ ROLE_ID }) => ROLE_ID),
];
const HOLDER_ORGANIZATION_USER_IDS = [
  ACCESS_MATRIX.USERS.OTHER_ORGANIZATION_CAPABILITIES_HOLDER.ID,
  ...ACCESS_MATRIX.ORGANIZATION_HOLDER_USER_IDS,
];

const resetGrants = async () => {
  for (const roleId of HOLDER_ROLE_IDS) {
    await TestUserHelper.rolePortal_CapabilityPortal.delete({
      role_portal_id: roleId,
    });
  }
  for (const userId of HOLDER_ORGANIZATION_USER_IDS) {
    const membership = await TestUserHelper.user_Organization.load({
      user_id: userId,
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
    });
    if (membership) {
      await TestUserHelper.user_OrganizationCapability.delete({
        user_organization_id: membership.id,
      });
    }
  }
};

type CapabilityPortalRows = Awaited<
  ReturnType<typeof TestUserHelper.capabilityPortal.loadAll>
>;

const grantablePortalCapabilities = (
  rows: CapabilityPortalRows
): PortalCapability[] => {
  const known: string[] = Object.values(PortalCapability);
  return rows
    .map(({ name }) => name)
    .filter((name): name is PortalCapability => known.includes(name));
};

const grantPortal = async (
  { holders, other }: Grants<PortalGrant>,
  capabilityRows: CapabilityPortalRows
) => {
  const grants = [...holders, other].filter(
    ({ capabilities }) => capabilities.length > 0
  );
  const rows = grants.flatMap(({ roleId, capabilities }) =>
    capabilities.map((capability) => {
      const row = capabilityRows.find(({ name }) => name === capability);
      if (!row) {
        throw new Error(
          `The capability ${capability} has no CapabilityPortal row: it cannot be granted`
        );
      }
      return { role_portal_id: roleId, capability_portal_id: row.id };
    })
  );
  for (const row of rows) {
    await TestUserHelper.rolePortal_CapabilityPortal.create(row);
  }
};

const grantOrganization = async ({
  holders,
  other,
}: Grants<OrganizationGrant>) => {
  const grants = [...holders, other].filter(
    ({ capabilities }) => capabilities.length > 0
  );
  const rows = [];
  for (const { userId, capabilities } of grants) {
    const membership = await TestUserHelper.user_Organization.load({
      user_id: userId,
      organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
    });
    if (!membership) {
      throw new Error(
        `The user ${userId} is not a member of Filigran: ${capabilities.join(', ')} cannot be granted`
      );
    }
    for (const name of capabilities) {
      rows.push({ user_organization_id: membership.id, name });
    }
  }
  for (const row of rows) {
    await TestUserHelper.user_OrganizationCapability.create(row);
  }
};

const loadFiligranSubscriptionId = async (
  serviceInstanceId: ServiceInstanceId
): Promise<SubscriptionId> => {
  const subscription = await TestServiceHelper.subscription.load({
    organization_id: TEST_ORGANIZATIONS.FILIGRAN.ID,
    service_instance_id: serviceInstanceId,
  });
  if (!subscription) {
    throw new Error(
      `Filigran has no subscription to the service instance ${serviceInstanceId}: the service personas cannot be granted`
    );
  }
  return subscription.id;
};

// A machine request has no session: its headers are all the guard reads
const machineContext = (headers: Record<string, string>): Context =>
  ({ req: { headers } }) as unknown as Context;

// Not a JWS: the platform sends an assertion that cannot be read
const UNREADABLE_ASSERTION = 'not-an-assertion';

// The non-user parts of a context: what the resolvers read besides the caller
const contextWithoutUser = {
  dataLoaders: TEST_DATA_LOADERS,
} as unknown as Context;

const contextOfUser = (user: Context['user'] | undefined): Context =>
  ({ ...contextWithoutUser, user }) as Context;

// The call of an API client: the request the middleware authenticated is the one the operation runs with
const contextOfToken = ({ req }: ApiTokenRequest): Context => {
  const authentication = getApiTokenAuthentication(req);
  if (!authentication) {
    throw new Error('The token of the request was refused');
  }
  return { ...contextWithoutUser, user: authentication.user, req };
};

const loadSessionUser = async (userId: UserId, label: string) => {
  // Like login: the session holds the user as the database knows it now
  const user = await UserDomain.loadUserBy({ 'User.id': userId });
  if (!user) {
    throw new Error(`The ${label} ${userId} does not exist`);
  }
  return user;
};

// Set while a describe holds the grants: the grants of the holders are shared by every describe of the file
let grantsActive = false;

const listsNothing = ({
  portal,
  organization,
  service,
}: AccessMatrixCapabilities) =>
  !portal?.length && !organization?.length && !service?.length;

// The grants of the capabilities an operation depends on, made once for the describe that calls it. A matrix always
// grants: the "other" holders hold every capability the operation does not list. With `grantsOnlyListed`, a call that
// lists nothing grants nothing
const useCapabilityGrants = (
  capabilities: AccessMatrixCapabilities = {},
  { grantsOnlyListed = false } = {}
) => {
  const organization = organizationGrantsOf(capabilities.organization);
  const service = serviceGrantsOf(capabilities.service);
  let portal: Grants<PortalGrant> | undefined;

  if (!(grantsOnlyListed && listsNothing(capabilities))) {
    let holdsGrants = false;

    beforeAll(async () => {
      if (grantsActive) {
        throw new Error(
          'The capability grants are held by another describe: declare this one beside it, not inside it'
        );
      }
      grantsActive = true;
      holdsGrants = true;
      const capabilityRows = await TestUserHelper.capabilityPortal.loadAll();
      portal = portalGrantsOf(
        grantablePortalCapabilities(capabilityRows),
        capabilities.portal
      );
      await resetGrants();
      await grantPortal(portal, capabilityRows);
      await grantOrganization(organization);
    });

    afterAll(async () => {
      if (!holdsGrants) {
        return;
      }
      try {
        await resetGrants();
      } finally {
        grantsActive = false;
      }
    });
  }

  const userIdOf = (persona: Persona): UserId => {
    const holders = [
      ...(portal?.holders ?? []),
      ...organization.holders,
      ...service.holders,
    ];
    const base = isTokenPersona(persona) ? holderOfToken(persona) : persona;
    const userId =
      FIXED_PERSONA_USER_IDS[base] ??
      holders.find(({ persona: holder }) => holder === base)?.userId;
    if (!userId) {
      throw new Error(`The ${persona} persona is not built by this run`);
    }
    return userId;
  };

  // Granted on the instance of the call, removed with the call: returns what removes them
  const grantService = async (
    serviceInstanceId: ServiceInstanceId | undefined
  ): Promise<() => Promise<void>> => {
    if (!capabilities.service?.length) {
      return () => Promise.resolve();
    }
    if (!serviceInstanceId) {
      throw new Error(
        'capabilities.service is set: the fixture must return the serviceInstanceId'
      );
    }
    const subscriptionId = await loadFiligranSubscriptionId(serviceInstanceId);
    const grants = [...service.holders, service.other];
    const remove = async () => {
      for (const { userId } of grants) {
        await TestUserHelper.user_Service.delete({
          subscription_id: subscriptionId,
          user_id: userId,
        });
      }
    };
    try {
      for (const { userId, capabilities: held } of grants) {
        await TestUserHelper.user_Service.createWithGenericCapabilities({
          user_id: userId,
          subscription_id: subscriptionId,
          capabilities: held.map(
            (capability) => GENERIC_SERVICE_CAPABILITY[capability]
          ),
        });
      }
    } catch (error) {
      await remove();
      throw error;
    }
    return remove;
  };

  return { userIdOf, grantService };
};

// What a persona calls with: a session loaded from the database, a token created on first use and removed with
// the describe, or the headers of a machine
const useCallers = (userIdOf: (persona: Persona) => UserId) => {
  const tokens = new Map<Persona, Promise<ApiTokenRequest>>();
  let registration: ReturnType<
    typeof TestPlatformCallerHelper.platformCaller.create
  > | null = null;
  let keyedRegistration: ReturnType<
    typeof TestPlatformCallerHelper.keyedPlatformCaller.create
  > | null = null;

  afterAll(async () => {
    const created = await Promise.allSettled([...tokens.values()]);
    for (const result of created) {
      if (result.status === 'fulfilled') {
        await result.value.cleanup();
      }
    }
    tokens.clear();
    const registrations = await Promise.allSettled(
      [registration, keyedRegistration].filter((created) => created !== null)
    );
    for (const result of registrations) {
      if (result.status === 'fulfilled') {
        await result.value.cleanup();
      }
    }
    registration = null;
    keyedRegistration = null;
  });

  const tokenOf = (persona: Persona): Promise<ApiTokenRequest> => {
    let token = tokens.get(persona);
    if (!token) {
      token = TestApiTokenHelper.apiToken.send({
        userId: userIdOf(persona),
        organizationId: tokenOrganizationOf(persona),
        scope: tokenScopeOf(persona),
      });
      tokens.set(persona, token);
    }
    return token;
  };

  return async (
    persona: Persona,
    platform?: AccessMatrixFixture['platform']
  ): Promise<Context> => {
    switch (persona) {
      case 'anonymous':
        return contextOfUser(undefined);
      case 'system':
        return machineContext({ [SYSTEM_TOKEN_HEADER]: TEST_SYSTEM_TOKEN });
      case 'platform': {
        if (platform) {
          return machineContext({
            [PLATFORM_ID_HEADER]: platform.credentials.platformId,
            [PLATFORM_TOKEN_HEADER]: platform.credentials.token,
          });
        }
        registration ??= TestPlatformCallerHelper.platformCaller.create();
        const { platformId, token } = await registration;
        return machineContext({
          [PLATFORM_ID_HEADER]: platformId,
          [PLATFORM_TOKEN_HEADER]: token,
        });
      }
      // A registration that enrolled a key, created once per describe; an assertion is consumed once, so each call signs its own
      case 'platform.assertion': {
        const signer =
          platform?.assertion ??
          (await (keyedRegistration ??=
            TestPlatformCallerHelper.keyedPlatformCaller.create()));
        return machineContext(
          TestPlatformCallerHelper.keyedPlatformCaller.assertionHeaders(
            await signer.sign()
          )
        );
      }
      case 'platform.refusedAssertion':
        return machineContext({
          [PLATFORM_ASSERTION_HEADER]: UNREADABLE_ASSERTION,
        });
      default:
        return isTokenPersona(persona)
          ? contextOfToken(await tokenOf(persona))
          : contextOfUser(
              await loadSessionUser(
                userIdOf(persona),
                `user of the ${persona} persona`
              )
            );
    }
  };
};

// Call inside a describe named after the operation. Runs it as every persona the capabilities of the operation build
function expectAccessMatrix(options: AccessMatrixOptions): void {
  const { operation, prepare, guarded, capabilities, expected } = options;
  assertEveryPersonaListed(personasOf(capabilities), expected);

  const execute = useGraphqlServer();
  const { userIdOf, grantService } = useCapabilityGrants(capabilities);
  const contextOf = useCallers(userIdOf);

  const personas = [
    ...personasOf(capabilities),
    ...optionalPersonasOf(expected),
  ].map((persona) => {
    const outcome = expected[persona];
    if (outcome === undefined) {
      throw new Error(`No expected outcome for the ${persona} persona`);
    }
    return { persona, outcome };
  });
  const refused = personas.flatMap(({ persona, outcome }) =>
    outcome === 'allowed'
      ? []
      : [{ persona, code: outcome, family: ERROR_FAMILY[outcome] }]
  );
  const allowed = personas
    .filter(({ outcome }) => outcome === 'allowed')
    .map(({ persona }) => ({ persona }));

  // The fixture is prepared before the spy and the service grants, so that neither counts its own setup
  const runAsPersona = async <T>(
    persona: Persona,
    assert: (
      result: Awaited<ReturnType<typeof execute>>,
      fixture: AccessMatrixFixture,
      spy: MockInstance
    ) => T
  ): Promise<T> => {
    const cleanups: (() => Promise<void>)[] = [];
    let failed = false;
    try {
      const fixture = await prepare(PERSONA_USERS);
      cleanups.push(fixture.cleanup);
      const spy = guarded();
      cleanups.push(await grantService(fixture.serviceInstanceId));
      const context = await contextOf(persona, fixture.platform);
      const result = await execute(operation, fixture.variables, context);
      return assert(result, fixture, spy);
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      // Every cleanup runs, so that one that throws leaves none of the next ones undone
      const cleanupErrors: unknown[] = [];
      for (const cleanup of cleanups.reverse()) {
        try {
          await cleanup();
        } catch (error) {
          cleanupErrors.push(error);
        }
      }
      // The error of the call or of its assertions comes first: it is not replaced by a cleanup error
      if (!failed && cleanupErrors.length > 0) {
        throw cleanupErrors[0];
      }
    }
  };

  it.each(refused)(
    'should refuse with $code and not call the guarded function when the caller is $persona',
    async ({ persona, code, family }) => {
      await runAsPersona(persona, ({ errors }, _fixture, spy) => {
        // Then
        expect(errors).toMatchObject([
          { message: code, extensions: { code: family } },
        ]);
        expect(spy).not.toHaveBeenCalled();
      });
    }
  );

  it.each(allowed)(
    'should answer with the data and call the guarded function once when the caller is $persona',
    async ({ persona }) => {
      await runAsPersona(persona, ({ data, errors }, fixture, spy) => {
        // Then
        expect(errors).toBeUndefined();
        expect(data).toMatchObject(
          fixture.expectedDataByPersona?.[persona] ?? fixture.expectedData
        );
        expect(spy).toHaveBeenCalledTimes(1);
      });
    }
  );
}

export const TestAccessMatrixHelper = {
  // The outcomes of the guards that do not depend on the operation, one line per persona. `MACHINES_REFUSED` is the
  // four machine lines only, for a guard that lets users in: spread it into the lines an operation writes out
  expectedAccess: { ...EXPECTED_ACCESS, MACHINES_REFUSED },

  // Call inside a describe: runs an operation through the real schema as one persona. The capabilities are granted for
  // the describe; the service ones per call, on the instance the call names
  useGraphqlAs: (options?: { capabilities?: AccessMatrixCapabilities }) => {
    const execute = useGraphqlServer();
    const { userIdOf, grantService } = useCapabilityGrants(
      options?.capabilities,
      { grantsOnlyListed: true }
    );
    const contextOf = useCallers(userIdOf);
    const grantsNothing = listsNothing(options?.capabilities ?? {});
    return async (
      persona: Persona,
      operation: string,
      variables: Record<string, unknown>,
      call?: { serviceInstanceId?: ServiceInstanceId }
    ) => {
      if (
        grantsNothing &&
        (persona === 'otherPortalCapabilitiesHolder' ||
          persona === 'otherOrganizationCapabilitiesHolder')
      ) {
        throw new Error(
          `useGraphqlAs lists no capabilities, so ${persona} holds nothing: its refusal would prove nothing`
        );
      }
      const removeServiceGrants = await grantService(call?.serviceInstanceId);
      try {
        return await execute(operation, variables, await contextOf(persona));
      } finally {
        await removeServiceGrants();
      }
    };
  },

  // Call inside a describe: runs an operation as a session of a user the test created, loaded from the database
  useGraphqlAsUser: () => {
    const execute = useGraphqlServer();
    return async (
      userId: UserId,
      operation: string,
      variables: Record<string, unknown>
    ) =>
      execute(
        operation,
        variables,
        contextOfUser(await loadSessionUser(userId, 'user'))
      );
  },
  // Call inside a describe: runs an operation as an arbitrary context, for a capability useGraphqlAs cannot
  // grant (its holder personas are Filigran-only) or a hand-built PortalContext with no session behind it,
  // such as the SECOND_ORGANIZATION contexts in tests.const.ts
  useGraphqlAsContext: () => {
    const execute = useGraphqlServer();
    return (
      context: Context,
      operation: string,
      variables: Record<string, unknown> = {}
    ) => execute(operation, variables, context);
  },

  // Call inside a describe: runs an operation as a call that sends the token of `TestApiTokenHelper.apiToken.send`
  useGraphqlAsToken: () => {
    const execute = useGraphqlServer();
    return (
      tokenRequest: ApiTokenRequest,
      operation: string,
      variables: Record<string, unknown>
    ) => execute(operation, variables, contextOfToken(tokenRequest));
  },

  // Call inside a describe: runs an operation as a platform that sends these headers, without session
  useGraphqlAsPlatform: () => {
    const execute = useGraphqlServer();
    return (
      headers: Record<string, string>,
      operation: string,
      variables: Record<string, unknown> = {}
    ) =>
      execute(operation, variables, {
        req: { headers },
      } as unknown as Context);
  },

  expectAccessMatrix,
};
