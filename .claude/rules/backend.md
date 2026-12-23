---
paths:
  - "apps/backend/**"
---

# Backend Instructions (`apps/backend`)

Express 5 + Apollo Server + GraphQL + Knex + PostgreSQL + Elasticsearch + RustFS (S3). Dev port **4002**.

## Commands

Run from `apps/backend` (or `yarn workspace @xtm-hub/backend <script>`).

| Command | What it does |
| --- | --- |
| `yarn check-ts` | `tsc --noEmit` type check |
| `yarn lint` / `yarn lint:fix` | ESLint (flat config, typescript-eslint strict) |
| `yarn test` | Vitest, sets `VITEST_MODE=true` |
| `yarn test:coverage` | Vitest + V8 coverage |
| `yarn test:ci` | `check-ts` + `lint` + coverage — the full gate |
| `yarn build` | `copy` + esbuild (`builder/prod/prod.js`) |
| `yarn generate:ts` | GraphQL codegen → `src/__generated__/resolvers-types.ts` |
| `yarn generate:module` | Scaffolds a new GraphQL module |

Prefer the narrowest command that covers your change. Use `yarn test:ci` before opening a pull request.

Tests need PostgreSQL and RustFS (S3) running (`docker compose -f xtm-hub-dev/docker-compose.yml up`). Vitest runs with
`fileParallelism: false` and hits a real `test_database` when `VITEST_MODE=true`.

## Layout

```
src/index.ts                 Entry point — Express + Apollo + SSE
src/config.ts                Configuration via node-config
src/crons.ts                 Scheduled jobs (node-cron)
src/portal.const.ts          Platform constants (UUIDs, roles, system user)
src/modules/                 Feature modules
src/security/                Authorization: @Guarded decorator (security/guarded), @auth directives, restrictions
src/context/                 AsyncLocalStorage (request, database transaction)
src/model/kanel/             Types generated from PostgreSQL via kanel
src/nodes/                   Relay-compatible GraphQL Node interface
src/server/                  Apollo plugins, Express endpoints, mail templates
src/thirdparty/              elasticsearch, minio, auth0, hubspot, copilot, pgboss
src/utils/                   Logger, hashing, formatting, feature flags
src/migrations/              Knex migrations (.js)
src/es-migrations/           Elasticsearch migrations
config/                      node-config JSON files
```

Module domains: `organization-management`, `service`, `service-link`, `deployment`, `document`,
`shareable-resource` (`opencti`, `openaev`), `registration`, `security-management`, `settings`, `subscription`,
`user-service`, `role-portal`, `telemetry`, `log`, `use-case`, `xtm-platform-roadmap`.

## Module structure

Each module directory holds `<name>.graphql` (schema), `<name>.resolver.ts` (resolvers), `<name>.app.ts`
(orchestration / business rules) and `<name>.domain.ts` (Knex data access). Keep resolvers thin — they validate and
delegate to the app layer; keep the app layer free of raw Knex queries — it delegates those to the domain layer.
In new domain code, return plain rows (the Kanel types, plus the columns the query adds) and take plain arguments: the
GraphQL-facing shapes (`__typename` models, Connection and Edge types, generated argument types) are declared in the
app layer: models as in `feature-voting.app.ts`, Connection types as in `product-release.app.ts`. Importing a
generated enum stays fine.
Optional siblings as needed: `<name>.dataloader.ts`, `<name>.helper.ts`, `<name>.security.ts`.

Adding a module:

1. `yarn generate:module`, or copy the shape produced by `src/scripts/generate-new-module.ts`.
2. Define types, queries and mutations in `<name>.graphql`.
3. Implement `<name>.resolver.ts`, `<name>.app.ts` and `<name>.domain.ts`.
4. Register the resolver in `src/server/graphql-schema.ts`.
5. Run `yarn generate:ts`.

## REST endpoint structure

Every REST endpoint (as opposed to a GraphQL operation) lives under `src/server/endpoints/<name>/`, named
`<name>-endpoint.ts`, with optional `<name>-endpoint.utils.ts` / `.errors.ts` siblings for non-trivial endpoints
(see `manifest/` or `versions-matrix/` for the fuller shape). Endpoints delegate to a module's `.domain.ts` (or
`.app.ts`) rather than querying the database directly.

Every rate limiter — the Express middleware of each endpoint and GraphQL, and the key limiters a resolver or app
calls — lives in `src/utils/rate-limit.util.ts`. Add a new one there and import it, rather than calling
`rateLimit()` next to the route.

All endpoints are wired in `src/server/endpoints/index.ts` (`registerEndpoints(app)`), the single place `src/index.ts`
calls to mount them — do not import or call an endpoint directly from `src/index.ts`.

Adding an endpoint: copy the shape of an existing one (e.g. `manifest/` or `versions-matrix/`) and register it in
`src/server/endpoints/index.ts`.

## Database access

Knex 3 as a query builder — **not** an ORM. `db()` from `knexfile.ts` is the primary accessor: it takes a
`DatabaseType` (table name), supports `paginate()`, and reads `databaseContext` (AsyncLocalStorage) so it joins the
ambient transaction implicitly. Do not open your own connection.

Each table has one owner, declared in `eslint-rules/table-owner.mjs`: a module, or `src/stores/` for `sessions`. Only
the owner may query it with `db('X')`, `database('X')`, `.from('X')` or raw `FROM`/`INTO`/`UPDATE "X"`, and in a module
only from a `.domain.ts` file; joins may appear in any module. Lint fails on a table without an owner. Tests,
migrations (SQL and Elasticsearch), seeds, `src/security/` and `src/server/initialize.helper.ts` are exempt.

A check followed by a write can race with another request, and a transaction alone does not prevent it. For anything
that must happen once, stay unique, keep at least one of something, respect a limit or quota, or update a counter, and
before adding a lock, read [`.claude/skills/postgres-concurrency/SKILL.md`](../skills/postgres-concurrency/SKILL.md).

`knexconfig.ts` holds the base connection; `knexfile.ts` layers on migrations, seeds, security and pagination.

### Filters

A filter key from a request is never used as a column name. `FILTER_ALLOW_LISTS` in `knexfile.ts` lists, per entity
(the queried table, or the `filterScope` a `paginate` call names when one table backs two queries), the keys that
entity accepts, each mapped to the handler that writes its column or join. `applyFilters`, `applyFilterJoins` and
`applyLogicalFilter` refuse any other key with `INVALID_FILTER_KEY` (a client error) before a condition is added, and
an entity with no list refuses every key. **A new filter is not usable until it is added to the list of its entity.**
A new key in a GraphQL filter enum changes nothing on its own, except for the entities that have an enum of their own
(`ServiceInstanceFilterKey`, `SubscriptionFilterKey`, `DeploymentRequestFilterKey`): their lists are typed
`Record<TheEnum, FilterHandler>`, so a new value without a handler fails `check-ts`. The lists keyed by the shared
`FilterKey` cannot be typed that way.

### Ordering

`paginate` never uses the `orderBy` of a request as a column name either. `ORDER_ALLOW_LISTS` in `knexfile.ts` lists, per
table, the value of its GraphQL ordering enum (or, for a query with no ordering argument, a constant exported from
`knexfile.ts`, as `PRODUCT_RELEASE_PUBLICATION_ORDERING`) mapped to the column it sorts, qualified with the table (or the
alias the query gives a join). `paginate` takes that **key** as `orderBy`, not a column — a caller does not map or prefix
it — and refuses any other value with `INVALID_ORDER_BY` (a client error) before the query is built; a table with no
list refuses every `orderBy`. **A new ordering value is not usable until it is added to the list of its table**, and its
column must exist in the query (add the join in the domain). A query that offers fewer columns than its table names its
own list with the `orderScope` of its `paginate` call, as `pendingUsers` does. An entry may carry `tieBreak` columns,
sorted in the same direction after it, for a list paged by offset whose sorted value can repeat.
A query that orders without `paginate` (the SaaS manager instances query) is outside this list: never feed it a request value as a column.

### Free-text search

`searchTerm` on a paginated query is served by `applySearch` in `knexfile.ts`, which builds its `ILIKE` clauses from
one global allow-list — `searchAttributes` (`name`, `file_name`, `description`, `short_description`, `email`,
`first_name`, `last_name`, `country`, `title`) — intersected with the columns the table actually has. **A new text
column is not searchable until its name is added to that list.** Declaring it on the GraphQL type and in the Kanel
model changes nothing.

A query whose caller may not read one of these columns takes it out of its own search with the `unsearchableColumns`
option of `paginate`, or the matching argument of `applySearch`, as `pendingUsers` and its bulk actions do with
`country`.

This bites hardest when a migration moves existing text out of a searchable column into a new one: the content stays
visible in the UI and silently stops matching any search. Adding a name to `searchAttributes` only affects tables that
own a column of that name, so the change stays table-local in practice.

## Elasticsearch index names

Every name the backend gives Elasticsearch — index, alias, index template, index pattern — goes through
`withIndexPrefix('<name>')` from `src/thirdparty/elasticsearch/index-prefix.ts`, never a literal. Application code
resolves it once at module level (`TELEMETRY_INDEX` in `telemetry.app.ts`); ES migrations wrap each name in place.
`ELASTIC_INDEX_PREFIX` lets several instances share one cluster: a literal name escapes the prefix and reads or writes
the indices of another instance. Without a prefix the names are unchanged.

## Elasticsearch client

The backend ships the 8.x and the 9.x Elastic clients. `esDbClient.init()` picks one at startup, before the ES
migrations (`src/thirdparty/elasticsearch/engine-detection.ts`): detected from the server's `GET /` by default,
forced with `ELASTIC_ENGINE_CLIENT` (`elasticsearch8`, `elasticsearch9`). OpenSearch is refused. Call Elasticsearch
through `esDbClient` only: its calls are typed in `src/thirdparty/elasticsearch/engine-api.ts` so that a request must
fit the types of both majors, and both clients satisfy them without a cast. A new call goes there first. The
`*.es.test.ts` suites (`yarn test:es`, run by the "Elasticsearch tests" CI job on each major) check the calls against a
real server.

## Configuration

`node-config` reads `config/*.json` (`default`, `development`, `production`, `staging`, `local`). Environment
variables map through `config/custom-environment-variables.json`:
`DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_BASE`, `ADMIN_EMAIL`,
`ADMIN_PASSWORD`, `S3_ENDPOINT`, `S3_PORT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET_NAME`, `S3_REGION`,
`S3_USE_SSL`, `ELASTIC_HOST`, `ELASTIC_PORT`, `ELASTIC_INDEX_PREFIX`, `ELASTIC_ENGINE_CLIENT`,
`ELASTIC_REQUEST_TIMEOUT`, `NODE_ENV`, `VITEST_MODE`, `DATA_SEEDING`, `SESSION_STORE_TYPE`, `BASE_URL_FRONT`.

The object storage settings (`s3` section) also accept their former `minio` names and `MINIO_*` variables: read them
with `getStorageConfig` from `src/thirdparty/minio/storage-config.ts`, never `config.get('s3.…')`. A new S3 client takes
its options from `getS3ClientConfig` in the same file (endpoint, SSL and credentials), as `client.ts` and the clean-up
script do, instead of rebuilding them. Knex migrations are plain JS outside the bundle and cannot import it: a migration
that reads them resolves both names with the same rule itself (see `20260119162707_add-integration-feed-url.js`).

Never read `process.env` directly in application code — go through `src/config.ts`.

## Authentication & security

- Providers: OIDC (`openid-client`) and local form-based, under `src/modules/security-management/authentication/`.
- Sessions: `express-session`, PostgreSQL or memory store (`src/session-store-manager.ts`).
- GraphQL authorization: `@Guarded` / `@Public()` on the resolver for migrated modules, the `@auth` directive
  transformer in `src/security/directive-graphql/` for the others. Never both on one operation. See
  [`access-control.md`](access-control.md). Put access control in that declaration, not scattered through resolvers.
- Subscriptions: GraphQL SSE (`graphql-sse`) on `/graphql-sse`, with PubSub in `src/pub.ts`.

## Logging

Use `logApp` from `src/utils/app-logger.util.ts`. `console.log` is never acceptable. `console.warn` and
`console.error` are tolerated only in standalone scripts and launch code that is not part of the running app.

## Background jobs (pgboss)

A pgboss worker builds its handler with `createBatchHandler(identity, processJob)` (`src/thirdparty/pgboss/workers.ts`).
Each job runs in a copy of that identity, so it always has a user in its request context.

## API collection (Bruno)

`bruno/` at the repo root (`bruno/bruno.json`) is a Bruno collection mirroring the real GraphQL and REST surface, one
folder per module (e.g. `bruno/manifest/`, `bruno/deployment/`, `bruno/solution-category/`). Whenever you add,
rename, or change the shape of a GraphQL operation (query/mutation/subscription) or a REST endpoint
(`src/server/endpoints/`, `*-endpoint.ts` files), add or update the matching `.bru` request(s) so the collection
keeps matching the API instead of going stale. Match the existing shape: `type: graphql` requests carry the exact
query/mutation in `body:graphql` and its variables in `body:graphql:vars`; `type: http` requests use the plain
`get`/`post`/... block. Reuse the variables already defined in `bruno/environments/local.bru` (`{{baseUrl}}`,
`{{cookie}}`, `{{xtm-hub-token}}`) rather than hardcoding a host or secret.

## Tests

See [`testing.md`](testing.md) for structure, mocking policy and backend-specific tooling
(`test_database`, `fileParallelism: false`).
