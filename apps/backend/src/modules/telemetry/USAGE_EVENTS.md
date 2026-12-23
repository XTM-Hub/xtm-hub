# XTM Hub Usage Events

User/business events (`login`, `register`, `unregister`, `create_deployment`, `download`, ...) indexed into the hub's Elasticsearch (`telemetry` alias) via the pg-boss queue, replicated to the Filigran data warehouse. Events answer _"what happened"_ (funnels, activity). Every event is stamped by `TelemetryApp.sendTelemetryEvent` with `hub_instance_id` (the same durable PlatformMetadata identity the [telemetry snapshot](TELEMETRY_SNAPSHOT.md) exports as `service.instance.id`) and `hub_environment` (`production` / `staging` / ...), so the warehouse can attribute events to the production hub vs staging/dev deployments. Note the pre-existing `platform_id` event field identifies the _registered OpenCTI/OpenAEV platform_, not the hub instance.

This document covers usage events only. Snapshot gauges belong in [TELEMETRY_SNAPSHOT.md](TELEMETRY_SNAPSHOT.md).

## Events

### `news_feed_redirect`

A click on a news feed link, i.e. a user following a link given to OpenCTI or OpenAEV by the news feed. One event per click, emitted by two routes:

- **External redirect** (`GET /redirect/news-feed/:itemId`, public): emitted each time the endpoint answers a 302 to a destination built from the item (blog post on `filigran.io`, ...). Nothing is emitted for the fallback to the hub root nor for a 429.
- **Resource redirect** (`/redirect/<serviceDefinitionIdentifier>`, the existing login-gated route, link carrying `utm_medium=newsfeed`): emitted by the frontend through the `sendTelemetryEvent { newsFeedRedirect(input) }` GraphQL mutation, only when the user is sent to the resource page.

Both are fire and forget: a telemetry failure never changes the redirect. The IP and the user agent are never stored. `hub_instance_id` and `hub_environment` are stamped as for every event.

| Field                 | External redirect                                                                      | Resource redirect                                                  |
| :-------------------- | :------------------------------------------------------------------------------------- | :----------------------------------------------------------------- |
| `news_feed_item_id`   | The item clicked.                                                                      | Not set (the link carries no item id).                             |
| `news_feed_item_type` | Item type in lowercase: `blog-post`, `github-release` or `product-release`.            | Not set.                                                           |
| `destination_host`    | `filigran.io`, `github.com` for GitHub releases, or the hub host for product releases. | Not set.                                                           |
| `platform_id`         | The platform UUID of the query, when valid. Never forwarded to the destination.        | The platform UUID of the query, when valid.                        |
| `service`             | Not set.                                                                               | The service (`TelemetryEventService`).                             |
| `resource_id`         | Not set.                                                                               | The document the link targets.                                     |
| `target_product`      | The product the item was given to (`open-cti` or `open-aev`), whatever its type.       | The product of the link (`utm_source`).                            |
| `utm_content`         | Not set.                                                                               | Kind of resource (`custom_dashboard`, `playbook`, ... or `other`). |

Who the event identifies: when a user is logged in (the external route reads the existing session read-only, it never creates or modifies one), the event carries `user_id` and the organization (`organization_id`, `organization_name`, `organization_type`) of the selected organization. Otherwise it is anonymous: no `user_id`, no organization, and `organization_type` is `Public`. `platform_id` comes from the query string, so it is validated (UUID) and is best-effort analytics only.
