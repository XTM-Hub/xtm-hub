---
paths:
  - "apps/backend/src/modules/api-token/**"
  - "apps/backend/src/server/graphql-query-limits.ts"
  - "apps/backend/src/server/page-size-limit.ts"
  - "apps/backend/src/server/apollo-plugins/validation-error-throttle.ts"
  - "apps/backend/src/utils/rate-limit.util.ts"
  - "apps/frontend/src/components/profile/api-tokens/**"
  - "apps/frontend/graphql/api-token/**"
  - "docs/docs/user/api-tokens.md"
  - "docs/docs/user/rate-limits.md"
---

# API tokens and API limits — use case context

Owner: `@jpkha` · Backup: `@carinelebas`

Personal API tokens let a script or an integration (Filigran Copilot, the XTM One connector) call the GraphQL API as a
user, in one organization, with a scope. The same use case owns the limits every API caller meets: request rates,
operation size and cost, page sizes, and the throttle of malformed operations.

## Responsibilities

- Create, list and revoke personal API tokens; authenticate a request sent with `Authorization: Bearer xhp_...`.
- Narrow the token's user to the token's organization and scope on every call.
- Refuse, per scope, the operations a token may not run, and log every token call.
- Rate limits of `/graphql-api` and `/graphql-sse`, of refused tokens, and of the operations with their own limit
  (contact sales, share counter, downloads, manifests, version matrix, news feed endpoints, CSV export).
- Depth, alias, cost and page size limits of GraphQL operations.
- **Out of scope:** who may call an operation and which rows a caller sees: the generic mechanism is in
  [`access-control.md`](../access-control.md); the guards only read `callerIsGuard` / `sessionCallerGuard` to tell a
  token from a session. Platform credentials (platform token, enrolled keys) belong to the
  platform registration use case.

## Key concepts

| Concept | Meaning |
| --- | --- |
| `ApiToken` | A row per token: user, organization, name, `token_prefix`, `token_hash`, `scope`, `expires_at`, `last_used_at`, `revoked_at`. |
| Secret | `xhp_` + 32 random bytes in base64url (43 characters). Shown once at creation, only its SHA-256 is kept (`api-token.helper.ts`). |
| `ApiTokenScope` | `read`: queries only. `read_write`: queries and mutations, no organization or portal capability. `admin`: the user's organization and portal capabilities, `BYPASS` excepted (`api-token.graphql`). |
| Narrowed user | `narrowUserToToken` (`api-token.auth.ts`): the user loaded now, pinned to the token's organization, capabilities cut per scope. |
| Denied fields | `API_TOKEN_DENIED_FIELDS` (`api-token.plugin.ts`): mutations of modules not yet on `sessionCallerGuard` that no token runs. |
| Query cost | `graphql-query-limits.ts`: each field costs 1 plus its children once per item of a page. |

## Data model

- Table `ApiToken` (migration `apps/backend/src/migrations/20261118160000_add_api_token.js`): FKs to `User` and
  `Organization` with `ON DELETE CASCADE`, unique `token_hash`, indexes on `user_id` and `organization_id`.
- Rate limit counters are in memory, per replica (express-rate-limit `MemoryStore` and `createFailureCounter`):
  nothing in PostgreSQL or Redis.

## Entry points

| Kind | Name | Where |
| --- | --- | --- |
| GraphQL query | `apiTokens`, `organizationApiTokens`, `currentApiToken` | `apps/backend/src/modules/api-token/api-token.graphql` |
| GraphQL mutation | `createApiToken`, `revokeApiToken` | same |
| Express middleware | bearer authentication, refused-token throttle | `api-token.auth.ts`, `api-token.failure-limit.ts` |
| Apollo plugin | scope enforcement and audit line | `api-token.plugin.ts` |
| Apollo plugin | malformed operation throttle | `apps/backend/src/server/apollo-plugins/validation-error-throttle.ts` |
| Validation rules | `QUERY_LIMIT_RULES` (Apollo) and `withQueryLimitRules` (graphql-sse) | `apps/backend/src/server/graphql-query-limits.ts` |
| Schema transform | `limitPageSizes` | `apps/backend/src/server/page-size-limit.ts` |
| Frontend | Profile page, **API tokens** card and **Create an API token** dialog | `apps/frontend/src/components/profile/api-tokens/` |

## Access rules

- `apiTokens`, `currentApiToken`: any signed-in caller (`loggedInGuard`); a token sees only the tokens of its own
  organization (`listOwn` with the calling token's organization).
- `organizationApiTokens`: `ADMINISTRATE_ORGANIZATION` on the selected organization.
- `createApiToken`: session only, and the user must belong to the organization.
- `revokeApiToken`: the token's owner, or an administrator of its organization. Allowed to a `read_write` or `admin`
  token, because it only reduces access.

## Invariants

- A token never exceeds its user's live rights: the user is reloaded on each call, so a removed right, a disabled
  account or an ended membership applies on the next call (`narrowUserToToken`).
- A token never carries `BYPASS` nor the platform administrator role; `read` and `read_write` carry no organization
  capability at all.
- An invalid, revoked or expired token is answered `401` and never falls back to a session. A failure to load the
  token's user is a `5xx`, not a `401`.
- A token lives 366 days at most (`API_TOKEN_MAX_LIFETIME_MS`); its name is 1 to 100 characters (`api-token.app.ts`).
- `last_used_at` is written at most once a minute per token, read from the stored value, so it holds across replicas.
- Every page size argument (`first`, `last`, `limit`) is clamped to 0..`MAX_PAGE_SIZE` (500) before the resolver runs;
  a missing or null one gets its schema default, else 500. A literal out of range is refused at validation.
- The cost limit must stay above the heaviest frontend operation (documents list, about 37,000): check it when a
  screen adds a list nested in a list.
- A new mutation of a module still on directives that acts on the caller's account or issues a credential must be added
  to `API_TOKEN_DENIED_FIELDS`, or migrated to `sessionCallerGuard`.

## Design choices

- Personal tokens with three scopes, a hash-only secret with a recognisable `xhp_` prefix for secret scanning. Source:
  #4358 (`9d88751d`, `4118e439`).
- `read` and `read_write` drop every organization capability: each one administers the organization, and
  `read_write` is not administration. Source: #4369 (`6028ea0e`).
- No token runs account self-management mutations, whatever its scope. Source: #4370 (`0795e47f`).
- Refused tokens are throttled per client IP (30 in 15 minutes), counted synchronously so a burst sees its own hits;
  accepted tokens give their hit back. Source: #4372 (`b776ede3`).
- Token listing and revocation limited to the calling token's organization. Source: #4371 (`4fa8eaae`).
- Guards tell a token caller from a session caller. Source: #4437 (`083af3c8`).
- GraphQL rate limits (600/min per user, 300/min per anonymous IP, 300/min per token on top of its user) and depth,
  alias and cost limits. Source: #4303 (`8dfc1951`).
- Throttle of malformed operations (20 per minute per client) and audit logging. Source: #4541 (`be0715d1`).
- Public unpaginated lists by service slug count at least a fifth of the cost limit, because each loads every row of
  a service whatever is selected. Source: #4658 (`453c6d80`).

## Public documentation

- [`docs/docs/user/api-tokens.md`](../../../docs/docs/user/api-tokens.md): scopes, creating a token from the Profile
  page or the API, use, listing and revocation.
- [`docs/docs/user/rate-limits.md`](../../../docs/docs/user/rate-limits.md): rates, operation size, cost and page size,
  operations with their own limit, downloads.

## Related use cases

- Access control and authentication: sessions, guards and capabilities a token is narrowed from. Generic mechanism in
  [`access-control.md`](../access-control.md).
- Organizations and users: the memberships a token is pinned to.
- Libraries: the download and share limits apply to library resources.

Link their `use-cases/*.md` files here once they exist.

## To confirm by the owner

- The per-replica counting of every limiter is accepted as final (no shared store planned)?
- `organizationApiTokens` has no UI yet: intended for a later organization screen, or API only?
