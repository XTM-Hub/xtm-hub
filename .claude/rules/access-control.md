---
paths:
  - "apps/backend/**/*.resolver.ts"
  - "apps/backend/**/*.graphql"
  - "apps/backend/src/security/**"
  - "apps/backend/**/*.domain.ts"
  - "apps/backend/tests/helper/test.access-matrix.helper.ts"
  - "apps/backend/tests/helper/test.platform-caller.helper.ts"
  - "apps/backend/**/*.access.test.ts"
---

# Access Control Instructions (`apps/backend`)

**The backend is the only place rights are enforced.** The frontend hides what a user cannot do or see for comfort
only: any user can call the API directly. Every right therefore exists twice, in two layers:

1. **Who may call an operation**: declared on the operation, see below.
2. **Which data the caller may see or change**: a row filter in `src/security/restriction/`, see
   [Filtering data](#filtering-data). A guard that lets a user in says nothing about the rows they get back.

A new feature that gates something in the UI is not done until the backend refuses it too, with a test.

Every GraphQL operation declares who may call it with a decorator or, until its module is migrated, a directive. Two
mechanisms coexist while modules migrate:

| Mechanism | Where | Used by |
| --- | --- | --- |
| `@Public()` / `@Guarded(guard)` on the resolver | `src/security/guarded/` | Migrated modules (`solution-category`, `telemetry`, `manage-product-version`, `subscription`, `news-feed`, `user-service`, `user-service-capability`, `api-token`, `saas-manager-instance`, `service`, `deployment`, `feature-voting`, `product-release`, `xtm-platform-roadmap` for `activeUnfinishedEpics` only, `user`; its four subscriptions keep `@auth`) |
| `@auth`, `@service_capa`, `@system_token`, `@platform_token` in the `.graphql` file | `src/security/directive-graphql/` | Every other module. A field with no directive can still be guarded by its field resolver (`OrganizationMember.status`); with neither, it is public there |

**An operation has a directive or a decorator, never both.** Migrating an operation removes its directive in the same
pull request.

## Declaring access

Resolvers of a migrated operation are typed static properties of a class, because decorators only apply to class
members. Write one class per root type and spread it into the module's resolver map, so each operation is named once.

```ts
class SolutionCategoryQueries {
  @Public()
  static readonly solutionCategories: NonNullable<QueryResolvers['solutionCategories']> = (_, opts) =>
    solutionCategoryDomain.loadSolutionCategories(opts);
}

class SolutionCategoryMutations {
  @Guarded(bypassOnlyGuard())
  static readonly addSolutionCategory: NonNullable<MutationResolvers['addSolutionCategory']> = (_, { input }) =>
    solutionCategoryDomain.insertSolutionCategory(input);
}

const resolvers: Resolvers = {
  SolutionCategoryId: createRelayIdScalar<SolutionCategoryId>('SolutionCategory'),
  Query: { ...SolutionCategoryQueries },
  Mutation: { ...SolutionCategoryMutations },
};
export default resolvers;
```

- Scalars, field resolvers and operations not migrated yet stay in the map, next to the spread.
- Members must be `static` fields: the spread copies a class's own static fields, not instance members or getters.
- Type each property as `NonNullable<QueryResolvers['x']>` / `MutationResolvers['x']`, or its parameters are untyped.
- The decorator runs the guard before the resolver, so a direct call of the resolver is guarded too: a test that
  calls it directly passes a context whose user passes the guard.
- A guard receives the caller (`Principal`, built from the context), never the session, and the arguments of the
  operation. It must not assume a full `PortalContext`: the SSE context is only `{ user, req }`.
- A user's memberships and capabilities are read from the session. Removing or demoting a member takes effect when
  `updateUserSession` or `destroyUserSessions` rewrites their sessions: a guard sees no change before that, and those
  helpers log a store error without failing the request.
- A namespace type (a root field returning `{}`, such as `sendTelemetryEvent`) has a root field that is only a login
  gate; each sub-field declares its own guard when its access differs. The root is guarded only while nothing else
  reaches that type (field, union or interface). Each one needs its own reachability test, as in
  `telemetry.access.test.ts`.

## Guards

| Declaration | Allows | Refuses with |
| --- | --- | --- |
| `@Public()` | Anyone, anonymous included. Nothing is built or loaded | Never |
| `@Guarded(loggedInGuard())` | Any logged-in user. Not a substitute for a capability check | `UNAUTHENTICATED` (anonymous or disabled user) |
| `@Guarded(bypassOnlyGuard())` | A `BYPASS` user only. Use it for admin-only operations rather than listing `BYPASS` | `UNAUTHENTICATED` (anonymous or disabled user), `FORBIDDEN_ACCESS` (not `BYPASS`) |
| `@Guarded(portalCapabilityGuard([PortalCapability.X, …]))` | A user holding one of the portal capabilities; `BYPASS` always. The list cannot be empty | `UNAUTHENTICATED` (anonymous or disabled user), `FORBIDDEN_ACCESS` (capability missing) |
| `@Guarded(systemCallerGuard([PortalCapability.X, …]))` | A machine with a valid `x-xtm-hub-token` holding every listed scope. The list cannot be empty | `UNAUTHENTICATED` (no or invalid token, session ignored), `FORBIDDEN_ACCESS` (scope missing) |
| `@Guarded(orgGuard({ organization: selectedOrganization, capabilities: [OrganizationCapability.X, …] }))` | A member of the selected organization holding one of the capabilities (`ADMINISTRATE_ORGANIZATION` implies them all, `[]` requires the membership only); `BYPASS` always, unless `bypass: false` | `UNAUTHENTICATED` (anonymous or disabled user), `NOT_FOUND` (not a member, or no organization from the source), `MISSING_CAPABILITY_ON_ORGANIZATION` (capability missing) |
| `@Guarded(serviceGuard({ serviceInstance: fromArg('service_instance_id'), capabilities: [ServiceRestriction.X, …] }))` | A user with an access row on the selected organization's subscription to the service instance, holding one of the service capabilities; `BYPASS` always. The list cannot be empty | `UNAUTHENTICATED` (anonymous or disabled user), `NOT_FOUND` (no such service instance, or no access row on it), `MISSING_CAPABILITY_ON_SERVICE` (capability missing) |
| `@Guarded(subscribedGuard({ serviceInstance: fromArg('service_instance_id') }))` | A member of the selected organization when it subscribes to the service instance, whatever the capabilities: use it to open a service to its subscribers, `serviceGuard` when a capability is needed. `BYPASS` always | `UNAUTHENTICATED` (anonymous or disabled user), `NOT_FOUND` (not a member, no subscription, no such service instance or no id) |
| `@Guarded(publicServiceInstance({ serviceInstance: fromArg('service_instance_id') }))` | Anyone, anonymous included, on a public service instance: use it for an operation visitors may call, and put `loggedInGuard()` before it in an `allOf` to keep them out. Hands no `checked` | `NOT_FOUND` (hidden or unknown service instance, or no id) |
| `@Guarded(allOf(featureFlagGuard(FeatureFlag.X), …))` | Anyone, anonymous included, while the feature flag is enabled: put it first in an `allOf` with the guard that decides who may call the operation, so a disabled feature answers like an unknown one. Hands no `checked` | `NOT_FOUND` (flag disabled, whoever the caller) |
| `@Guarded(allOf(…, productReleaseSectionWriterGuard({ serviceInstance: source, product: source })))` | A member holding the `MANAGE_<PRODUCT>` capability of the product the `product` source gives, on the service instance the `serviceInstance` source gives; `BYPASS` always. It runs the `serviceGuard` of that capability itself | `UNAUTHENTICATED` (anonymous or disabled user), `NOT_FOUND` (no product from the source, or no access row on the service), `MISSING_CAPABILITY_ON_SERVICE` (capability of another product) |
| `@Guarded(sessionCallerGuard())`, or `allOf(sessionCallerGuard(), …)` | A caller who is not authenticated by an API token. Never inside `anyOf`, which throws on it: see [Personal API tokens](#personal-api-tokens) | `UNAUTHENTICATED` (anonymous or disabled user), `NOT_ALLOWED_WITH_API_TOKEN` (API token caller) |
| `@Guarded(sessionOrPlatformCallerGuard())` | A user session, or a platform authenticated by `authenticatePlatform` with either credential: an `Active` registration with a subscribed organization, or a deployment request token in any hub status, trial deployments with no platform id included. Only for an operation both the Hub and the platforms call | `INVALID_PLATFORM_TOKEN` (anonymous or disabled user and no platform, system caller), the code of a refused assertion or token, see [Machine callers](#machine-callers) |
| `@Guarded(callerIsGuard({ user: source }))` | The user the source names and nobody else: `BYPASS` does not pass | `UNAUTHENTICATED` (anonymous or disabled user), `NOT_FOUND` (another user, or no user from the source) |
| `@Guarded(platformCallerGuard({ credential: 'registration' \| 'deploymentRequest' }))` | A platform sending a valid signed assertion (`xtm-hub-platform-assertion`), or valid `xtm-hub-platform-id` and `xtm-hub-platform-token` headers, for the required credential: an `Active` registration with a subscribed organization, or a deployment request token in the `Active`, `Pending` or `Provisioning` hub status | `UNAUTHENTICATED` (missing, invalid or unknown credentials, other credential, inactive registration or other hub status, session ignored); `PLATFORM_ASSERTION_INVALID`, `PLATFORM_KEY_MISMATCH` or `PLATFORM_TOKEN_REFUSED` when the platform sent an assertion or a token that is refused, see [Machine callers](#machine-callers) |

A guard returns `allow()` or `deny(code)`. An exception from the guard, or anything else it returns, is a denial.
An exception while building the principal (such as a database error) is not: it propagates and the resolver is not
called. Add each new guard to this table.

A rule that one or two operations need is a custom guard: one file per guard in `src/security/guarded/guards/custom/`,
returning `allow()` or `deny(code)` like the others, with a unit test for the allow and for each denial. A principal
only that guard builds sits next to it (`<name>.principal.ts`), with its own test, not in `principal.ts`.

`orgGuard` checks the caller's membership, not that the data belongs to the organization: keep the row filter in
`src/security/restriction/`. Whether `BYPASS` sees every row depends on the use case: some filters let it through
themselves, others leave it to their caller, so read the filter before calling it.

### Combining guards and checking the ids of the request

Type the arguments with an explicit generic (`orgGuard<MutationXArgs>(…)`), so a wrong key fails `check-ts`.

- **Sources.** `organization` of `orgGuard`, `serviceInstance` of `serviceGuard`, `subscribedGuard` and
  `publicServiceInstance`, and `user` of `callerIsGuard` take `fromArg('key')` or an inline function
  `(caller, args) => id` that returns an id of their own type (the caller of `publicServiceInstance`'s may be
  anonymous); `organization` also takes `selectedOrganization`. `orgGuard` and `callerIsGuard` also take an
  `AsyncSource`, such as `fromRecord` below. A missing id answers `NOT_FOUND`.
- **`anyOf(guardA, guardB)`** allows when one guard allows. It refuses with `UNAUTHENTICATED`, else the first
  `MISSING_CAPABILITY_*`, else `FORBIDDEN_ACCESS`, else `NOT_FOUND`. Guards run in written order and the first that
  allows wins: write the one that needs no query first, then the one most likely to allow. The guards must share one
  principal builder: a user guard cannot be combined with a system or platform guard. It throws when it contains a
  guard it does not support, such as `sessionCallerGuard()`.
- **`allOf(guardA, guardB)`** allows when every guard allows. Guards run in written order and the first denial wins, so
  write the one that needs no query first, then the one most likely to deny: it spares the queries of the next ones,
  and the code does not depend on a ranking. The result is the last guard's, which `.targets()` reads: write the
  `orgGuard` or `serviceGuard` last. Same principal builder rule as `anyOf`.
- **`orgGuard({ …, bypass: false })`** treats a `BYPASS` user as any member: use it when the operation acts as a member
  of the organization, whatever the platform rights (a platform admin who is not a member gets `NOT_FOUND`).
- **Sources of a record.** A source reads the id from the arguments; `fromRecord(load)` reads it from a record the
  arguments name: `const tokenOfId = fromRecord(loadTokenOfArgs)`, then
  `tokenOfId.pick(({ organization_id }) => organization_id)` is an `AsyncSource`. The record is loaded once per call of
  the operation, whatever the number of guards that read it. The loader returns `undefined` for an id it cannot use (a
  malformed uuid), which the guards answer with `NOT_FOUND`: it never lets a database error through.
- **`.targets(belongTo(table, args => ids, { serviceInstance? }))`** on `orgGuard`, `serviceGuard`, `anyOf` or `allOf`
  checks that every id the arguments name belongs to what the guard checked: the organization, or the service instance
  and the organization; anything for `BYPASS`. One missing, foreign or malformed id refuses the whole request with
  `NOT_FOUND`; an empty list is allowed. `serviceInstance` says where the request names the service instance, so the ids must be on
  it. Use it whenever a guard checks an organization or a service from one argument and the operation acts on other ids.
  A guard that can answer through a `callerIsGuard` or a `publicServiceInstance` (an `anyOf` that contains one, or an
  `allOf` that ends with it) takes no `.targets()`: they allow without what they checked, so the check refuses as soon
  as the request names an id.
- Add an entry to the ownership map (`src/security/guarded/ownership.domain.ts`) before using `belongTo` on a table.

## Filtering data

A guard decides whether a caller may run an operation. It does not decide which rows the operation returns: a
`loggedInGuard()` query that selects `Document.*` hands every document, drafts included, to every logged-in user.
**Every query, count, facet, search, export, dataloader, subscription payload and "by id" lookup that reads protected
data filters the rows to what the caller may see, in the query itself.** Never fetch everything and filter in the
resolver or in the frontend, and never trust an id the client sends: a user who guesses or reuses an id must get the
same `NOT_FOUND` as for a row that does not exist.

- The filter is a reusable function in `src/security/restriction/` (`restrictDocumentToPublished`,
  `restrictDocumentToAccessibleServiceInstance`, …), applied with `.tap(...)` on the Knex query. Reuse the existing
  one instead of rewriting its `where` inline, and write a new one there when none fits.
- The caller comes from `requestContext`, never from an argument the client sends.
- A filter that depends on a capability has two halves: the SQL restriction, and the check that decides whether to
  apply it. `isUserRestrictedToPublishedDocument` (`src/modules/document/document.security.ts`) is the example: a document
  is `draft`, `in_validation` or `published`, and on a manageable service (`MANAGEABLE_SERVICE_DEFINITION_IDENTIFIERS`)
  a user without the `UPLOAD` capability on the service instance only gets `published` ones (platform admins see
  everything). Keep that decision in a `<name>.security.ts` helper, next to the module, not in the resolver.
- Every path that reaches the same data applies the same filter. When a listing is restricted, check the by-id load,
  the count, the facets, the search, the children / related rows and the export: one unfiltered sibling leaks what the
  others hide. Search for the other readers of the table before declaring the filter done.
- The same goes for writes: a caller who may not see a row may not update, delete or change its status either. Filter
  the row (or check it) before the write, not after.
- `BYPASS` sees every row only if the filter says so: read it first (see `orgGuard` above).

## Machine callers

`systemCallerGuard(scopes)` is for an operation only a machine calls, with the `x-xtm-hub-token` header, such as
`newProductVersion` or `upsertSaasManagerInstances`.

- Only an operation guarded by `systemCallerGuard` reads the header, and it is judged on the token alone, never on the
  session: a valid token is a system caller, a missing, empty or invalid one is anonymous. The other guards and
  `@Public()` ignore the header.
- Until scoped tokens, the system caller holds exactly the declared scopes, and so does the user the resolver gets
  (`context.user`, `requireUser()`).

`platformCallerGuard({ credential })` is for an operation only a platform calls, with its platform headers, such as
`consumeProvisionedNewsFeedItems`. The credential is required, with no default.

The platform is authenticated by `authenticatePlatform`
(`src/modules/security-management/token/platform-authentication.util.ts`), which the `@platform_token` directive,
`contactUs` and the document download endpoint use too: a signed assertion when the request carries one, else the
platform id and token. It judges the credential itself: the `credential`, `acceptedStatusesOnly`, `activeOnly` and
`allowUnboundTrial` options say what the call accepts, so a caller never re-checks a match. A caller handles each
outcome (`MISSING`, `REFUSED` with a code, `REJECTED`, `AUTHENTICATED`) with `handlePlatformAuthentication`, one
handler per outcome. Do not write another lookup of the platform headers.

The platform connectivity refresh mutations (`registration.resolver.ts`) are `@Public()`: a platform that signs is
judged in the resolver, before the app is called, and the signing tenant must be one the call names. They alone pass
`acceptInactiveRegistration`, so a registration the Hub deactivated still learns it is inactive. An unsigned call names
each registration with the token of its input, looked up without `authenticatePlatform`; a token that matches nothing
answers `PLATFORM_TOKEN_REFUSED` only when the tenant it names enrolled a key, and fails the whole all-tenants call.

- `registration`: a registered platform. The registration must be `Active` and have a subscribed organization.
- `deploymentRequest`: a platform being deployed. The deployment request must be in a hub status
  `PLATFORM_ACCEPTED_HUB_STATUSES` lists (`src/security/platform-credential.ts`).
- A caller with the other credential, or whose status is not accepted, is anonymous: `UNAUTHENTICATED`, and the
  resolver is not called. A call without headers is just unauthenticated and logs nothing.
- A request with an assertion is judged on it alone: a refused assertion is never retried as a token. The assertion
  names its registration (`iss`, `tenant_id`, the key id); its signature, the product (`identifier`) and, for OpenAEV,
  the tenant must match that registration; its `jti` is consumed once. The organization is always the one of the
  authenticated registration, never one the request names.
- A refused assertion or token is thrown with its own code, not `UNAUTHENTICATED`, so the platform knows to reconnect:
  `PLATFORM_ASSERTION_INVALID` (unreadable, expired, replayed, wrong product or tenant, signed for another path),
  `PLATFORM_KEY_MISMATCH` (unknown key, bad signature, inactive registration) and `PLATFORM_TOKEN_REFUSED` (a token
  of a platform that enrolled a key: enrolling replaces the token of its registration and of its trial deployment
  request). Neither is ever echoed back.
- An assertion carrying an `htu` claim opens that path only: the document download endpoint passes its own path, and
  every other caller refuses such an assertion.
- The resolver gets a platform `context.user` bound to the matched organization. It reads the caller with
  `requirePlatformCaller(context, credential)`, which returns the principal narrowed to that credential.
- The token lookup is not scoped by tenant: never use `platformCaller` to pick tenant data.

`sessionOrPlatformCallerGuard()` tries the session first, then `authenticatePlatform` with `activeOnly` and
`allowUnboundTrial` and no credential, so a platform of either credential gets in, a trial deployment with no platform id
included. Its platform principal holds no organization capability: the platform user bound to the request holds its
organization and nothing in it, unlike `platformCallerGuard`'s. The resolver tells a session from a platform with
`context.platformCaller`.

```ts
@Guarded(platformCallerGuard({ credential: 'registration' }))
static readonly consumeProvisionedNewsFeedItems: NonNullable<MutationResolvers['consumeProvisionedNewsFeedItems']> =
  (_, __, context) => {
    const { registration } = requirePlatformCaller(context, 'registration');
    return NewsFeedApp.consumeProvisionedNewsFeedItems({ registration });
  };
```

## REST endpoints

REST endpoints have no `@Guarded` yet. In the meantime, `GET /productRelease/images/:documentId`, where `documentId` is
the Relay-encoded id of the document (`src/server/endpoints/product-release-image/`), declares its guards like a
resolver would and evaluates them with their own `principalFrom` and `runGuard`
(`src/security/guarded/guarded.decorator.ts`), with no lookup of its own of the session, the token or the capabilities:
with the `x-xtm-hub-token` header it uses `systemCallerGuard([PortalCapability.ReadProductReleaseImages])`, a system
scope with no `CapabilityPortal` row. Without it, the guard follows the status of the image's release: published, a
public service instance or a member of a subscribed organization (`anyOf(publicServiceInstance, subscribedGuard)` on the
releases service); draft or none, the `serviceGuard` of the releases service with `ProductReleaseReadCapabilities`
(`src/modules/product-release/product-release.const.ts`). A refused anonymous principal answers 401, any other refusal
404. `/document/visualize`, `/document/get` and the `document` query never serve a release image:
`DocumentApp.loadReadableDocument` answers `DocumentNotFound` for one, as `incrementShareNumberDocument` does, and
`/document/images` answers 404.

## Personal API tokens

A request with `Authorization: Bearer xhp_…` runs as the token's user, narrowed by `narrowUserToToken`
(`src/modules/api-token/api-token.auth.ts`) to the token's organization and scope. The database still knows every
organization and right of that user, so anything that reads them again must apply the token:

- `requestContext.get()?.apiToken` holds what the token reaches. It is set for a token request only, and kept apart
  from `context.user`, which a resolver may replace.
- Check the caller's membership or capabilities on an organization the client names with `securityGuard` or
  `AuthHelper`, which apply `ApiTokenReach` (`src/security/api-token-reach.ts`), never with
  `UserOrganizationDomain.loadUserOrganization` directly: a token of organization A would pass for organization B.
- The token user's own organizations, portal capabilities and roles are filtered in the query by
  `src/security/restriction/api-token.ts`. Reading them for another user, or for an invariant check, is unchanged.
- A guard reads the token from the principal: `apiToken?: { id, scope }`, built from `requestContext.get()?.apiToken`,
  which the request middleware sets when an API token authenticated the request; the restrictions and `securityGuard`
  read the same value. The principal's user is `context.user`, already narrowed to the token's organization, so
  `orgGuard` and `serviceGuard` are token-safe as they are: the token's memberships hold its organization only, and
  only an `admin` token keeps organization capabilities.
- A mutation that acts on the account itself (session, credentials, profile, personal space) is declared
  `@Guarded(sessionCallerGuard())` when nothing else is checked, else `@Guarded(allOf(sessionCallerGuard(), …))`, with
  `sessionCallerGuard()` first. `anyOf` throws when it is built with it, directly or through an `allOf`. A mutation
  that cannot carry a guard but must refuse token callers (a `@Public()` one) or a module not migrated yet lists its
  mutation in `API_TOKEN_DENIED_FIELDS`
  (`src/modules/api-token/api-token.plugin.ts`) instead, and never in both: the plugin refuses it before any
  resolver runs. A `@Public()` operation that authenticates from its own arguments (`login`) is not listed: a token
  holder can already call it anonymously.
- A read token is refused any mutation before the guard runs (`READ_ONLY_API_TOKEN`).
- An expired, revoked or disabled-user token is answered 401 by the middleware: it never reaches GraphQL.

## Errors

A guard denies with a `DenialCode` (`src/security/guarded/guard.types.ts`). The decorator builds the error with
`mapToGraphQLError` (`src/utils/error/error.mapping.ts`), like any other GraphQL error: the code is the `message`, so
the frontend shows `Error.Server.<code>`.

**A changed code is a frontend change.** When a migrated operation answers a different code or message than before,
add the `Error.Server.<code>` key to `apps/frontend/messages/{en,fr,ja}.json` in the same pull request, and say in the
pull request description if the change is in *who* can call it.

## Testing

Test every guarded operation with the access matrix. It runs the operation through the real schema and `formatError`,
once per **persona**: a seeded user or a kind of caller, its session loaded from the database like a login. The
personas and the shared outcomes are defined in `apps/backend/tests/helper/test.access-matrix.personas.ts` and seeded by
`apps/backend/tests/seeds/05-insert-access-matrix-personas.js`: read them before writing a line.

```ts
describe('addSolutionCategory mutation', () => {
  TestHelper.expectAccessMatrix({
    operation: `mutation ($input: AddSolutionCategoryInput!) { addSolutionCategory(input: $input) { name } }`,
    guarded: () => vi.spyOn(solutionCategoryDomain, 'insertSolutionCategory'),
    expected: TestHelper.expectedAccess.PLATFORM_ADMIN_ONLY,
    prepare: async () => ({ variables, expectedData, cleanup }),
  });
});
```

For an operation with `capabilities`, see `organizationApiTokens` in `api-token.access.test.ts`.

- `expected` has one line per persona: `'allowed'` or the exact denial code. **List every required persona**: the matrix
  throws when it is declared if one is missing, or if a name is unknown, so an access nobody listed cannot slip in. An
  optional persona (`otherFiligranMember`) runs only if `expected` lists it.
- `guarded` is a spy on the function behind the operation: a refused persona asserts it was not called, an allowed one
  that it was called once and answered `expectedData` (or `expectedDataByPersona[persona]`).
- `TestHelper.expectedAccess` holds the outcomes of the guards that do not depend on the operation (`PUBLIC`,
  `LOGGED_IN`, `PLATFORM_ADMIN_ONLY`, `SYSTEM_ONLY`, `PLATFORM_ONLY`). An operation that differs spreads
  the constant and overrides the differing persona. An operation guarded on capabilities writes its lines out and
  spreads `TestHelper.expectedAccess.MACHINES_REFUSED` for the four machine personas, which a guard that lets users in
  refuses with `UNAUTHENTICATED`.
- `capabilities` says what the guards accept. Each listed capability adds a persona that holds it only
  (`holds:<kind>:<CAPABILITY>` and its `.token`), and the "other" holders hold every other grantable one, so a guard
  that accepts too wide a list or checks the wrong capability fails a line. A service capability needs the
  `serviceInstanceId` the fixture returns.
- Use `TestHelper`, never the helper file directly, and wrap the call in a `describe` with a literal name.

Personas whose rights the name does not tell:

- `filigranMember`: member of Filigran, nothing else. `otherFiligranMember` has the same rights.
- `secondOrgaAdmin`: administrator of SECOND ORGA only. On an operation that **names** Filigran it is refused. On an
  operation guarded on the **selected** organization it acts in its own organization and is usually allowed: the filter
  test proves it gets none of Filigran's rows. It catches a guard that reads the selected organization instead of the
  named one, and a missing `.targets`.
- `platformAdmin`: `BYPASS`, member of no organization, so `orgGuard({ bypass: false })` refuses it.
- `platform`, `platform.assertion`, `platform.refusedAssertion`: a registered platform sending its id and token; a
  platform that enrolled a key, sending an assertion signed for each call; a platform sending an assertion that cannot be
  read. An operation that takes a platform allows the first two and answers the last `PLATFORM_ASSERTION_INVALID`, a
  public one allows all three, any other answers `UNAUTHENTICATED`.
- `*.token`: an API token of that persona, `admin` scope (`read_write` for service holders).

**A guard that contains `callerIsGuard`** (alone, or inside `anyOf` / `allOf`) names a user: its fixture makes
`filigranMember` that user (the owner, the recipient) and its matrix lists `otherFiligranMember`, to prove that another
member with the same rights does not get in. An operation that checks ownership in another way does the same.

A fixture (`prepare`) receives the users behind the personas. It may create data owned by or addressed to one of them,
never `otherFiligranMember`, and **never changes a persona's rights, memberships or roles**. It returns
`platform` (`credentials` for the `platform` persona and `assertion` for `platform.assertion`, both required) when the platform guard needs a credential other than the file's registration.

What does not depend on the operation is tested once: an invalid or missing system token (`guarded.test.ts`), why a
platform assertion or token is refused (`platform-authentication.util.test.ts`: the matrix only checks that the refusal
code reaches the client from each entry point), a read token refused a mutation (`api-token.access.test.ts`), the scope of a
token (`api-token.auth.test.ts`). To call an operation as one persona outside a matrix, use
`TestHelper.useGraphqlAs({ capabilities })`; as a user the test created, `TestHelper.useGraphqlAsUser()`.

The matrix proves who may call the operation. **A filter has its own test**: seed one row the caller must not see (a
`draft` document for a user without `UPLOAD`) next to one they may see, call the operation and every sibling path
(list, by-id, count, search) as that user, and assert the hidden row is absent everywhere, then that a user with the
capability gets both. A test that only seeds visible rows passes with the filter removed: remove it and rerun, the
test must fail.

## Adding or migrating an entry point

1. New module: `yarn workspace @xtm-hub/backend generate:module`. It generates a `<Name>Queries` class with one
   admin-only guarded query, its `type Query` field and an `expectAccessMatrix` call. Widen the guard on purpose.
2. Existing operation: declare the rule its directive checks today with a guard, remove the directive, add the matrix.
3. An operation open to anyone is written `@Public()`, never left bare.
4. An operation that returns or changes rows: name the rule that restricts them, apply the restriction from
   `src/security/restriction/`, and test a row the caller must not see.

Decorators need no compiler option (`experimentalDecorators` stays off). Vitest and the production bundle lower them
with esbuild: see the comments in `apps/backend/vitest.config.ts` and `apps/backend/builder/prod/prod.js`.
