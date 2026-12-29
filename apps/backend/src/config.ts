// https://github.com/node-config/node-config
import config from 'config';
import { FiligranProduct } from './__generated__/resolvers-types';
import type { ProductReleaseProduct } from './modules/product-release/product-release.const';
import type { HashedTokenConfig } from './security/util/hashed-token';
import { EngineClientSetting } from './thirdparty/elasticsearch/engine-detection';
import {
  DevUser,
  parseAndValidateDevUsers,
  parseEsEngineClient,
  parseEsIndexPrefix,
  parseEsRequestTimeout,
  resolveTrustProxy,
} from './utils/config-validation.util';

interface PortalConfig {
  port: number;
  admin: {
    email: string;
    password: string;
  };
  database: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    seeds: string;
  };
  enabled_emails: {
    pending_user_digest: boolean;
    public_roadmap_monthly_reminder: boolean;
  };
  enabled_teams_notifications: {
    resource_not_published_reminder: boolean;
  };
  product_release_teams_channels: Record<
    ProductReleaseProduct,
    { channel_id: string; group_id: string }
  >;
  registration: {
    omitted_tenant_silence_hours: number;
  };
  auth0_sync: {
    enabled: boolean;
    max_users_per_run: number;
    concurrency: number;
    deadline_minutes: number;
  };
  user_management: {
    enforce_idp_subject: boolean;
  };
  elasticsearch: {
    protocol: string;
    host: string;
    port: number;
    username: string | null;
    password: string | null;
    index_prefix: string;
    engine_client: EngineClientSetting;
    request_timeout: number;
    tls: {
      ca_path: string | null;
      reject_unauthorized: boolean;
    };
  };
  session_store: {
    type: 'postgresql' | 'memory';
    cleanup_interval_minutes: number;
  };
  session: {
    name: string;
    secret: string;
  };
  system_token: HashedTokenConfig;
  marketing_token: HashedTokenConfig;
  trust_proxy: number | false | string[];
  local_dev: boolean;
  environment: string;
  enabled_features: string[];
  dev_users?: DevUser[];
}

const teamsChannelConfig = (product: ProductReleaseProduct) => ({
  channel_id: config.get<string>(
    `product_release_teams_channels.${product}.channel_id`
  ),
  group_id: config.get<string>(
    `product_release_teams_channels.${product}.group_id`
  ),
});

const localDev = process.env.LOCAL_DEV === 'true';

const portalConfig: PortalConfig = {
  port: config.get<number>('port'),
  admin: {
    email: config.get<string>('admin.email'),
    password: config.get<string>('admin.password'),
  },
  database: {
    host: config.get<string>('database.host'),
    port: config.get<number>('database.port'),
    user: config.get<string>('database.user'),
    password: config.get<string>('database.password'),
    database:
      process.env.VITEST_MODE || process.env.NODE_ENV === 'test'
        ? config.get<string>('database-test.database')
        : config.get<string>('database.database'),
    seeds:
      process.env.VITEST_MODE || process.env.NODE_ENV === 'test'
        ? config.get<string>('database-test.seeds')
        : 'src/seeds',
  },
  enabled_emails: {
    pending_user_digest:
      config.get<boolean>('enabled_emails.pending_user_digest') ?? false,
    public_roadmap_monthly_reminder:
      config.get<boolean>('enabled_emails.public_roadmap_monthly_reminder') ??
      false,
  },
  enabled_teams_notifications: {
    resource_not_published_reminder:
      config.get<boolean>(
        'enabled_teams_notifications.resource_not_published_reminder'
      ) ?? false,
  },
  registration: {
    omitted_tenant_silence_hours:
      config.get<number>('registration.omitted_tenant_silence_hours') ?? 3,
  },
  product_release_teams_channels: {
    [FiligranProduct.Opencti]: teamsChannelConfig(FiligranProduct.Opencti),
    [FiligranProduct.Openaev]: teamsChannelConfig(FiligranProduct.Openaev),
    [FiligranProduct.Xtmhub]: teamsChannelConfig(FiligranProduct.Xtmhub),
    [FiligranProduct.Xtmone]: teamsChannelConfig(FiligranProduct.Xtmone),
  },
  auth0_sync: {
    enabled: config.get<boolean>('auth0_sync.enabled') ?? false,
    max_users_per_run: config.get<number>('auth0_sync.max_users_per_run'),
    concurrency: config.get<number>('auth0_sync.concurrency'),
    deadline_minutes: config.get<number>('auth0_sync.deadline_minutes'),
  },
  user_management: {
    enforce_idp_subject:
      config.get<boolean>('user_management.enforce_idp_subject') ?? false,
  },
  elasticsearch: {
    protocol: config.get<string | null>('elasticsearch.protocol') ?? 'https',
    host: config.get<string>('elasticsearch.host'),
    port: config.get<number>('elasticsearch.port'),
    username: config.get<string | null>('elasticsearch.username'),
    password: config.get<string | null>('elasticsearch.password'),
    index_prefix: parseEsIndexPrefix(
      config.get<unknown>('elasticsearch.index_prefix')
    ),
    engine_client: parseEsEngineClient(
      config.get<unknown>('elasticsearch.engine_client')
    ),
    request_timeout: parseEsRequestTimeout(
      config.get<unknown>('elasticsearch.request_timeout')
    ),
    tls: {
      ca_path: config.get<string | null>('elasticsearch.tls.ca_path'),
      reject_unauthorized: config.get<boolean>(
        'elasticsearch.tls.reject_unauthorized'
      ),
    },
  },
  session_store: {
    type: config.get<'postgresql' | 'memory'>('session_store.type'),
    cleanup_interval_minutes: config.get<number>(
      'session_store.cleanup_interval_minutes'
    ),
  },
  session: {
    name: config.get<string>('session.name'),
    secret: config.get<string>('session.secret'),
  },
  system_token: {
    hash: config.get<string>('system_token.hash'),
    salt: config.get<string>('system_token.salt'),
  },
  marketing_token: {
    hash: config.get<string>('marketing_token.hash'),
    salt: config.get<string>('marketing_token.salt'),
  },
  local_dev: localDev,
  trust_proxy: resolveTrustProxy(config.get<unknown>('trust_proxy'), localDev),
  environment: config.get<string>('environment'),
  enabled_features: config.get<string[]>('enabled_features') ?? [],
  dev_users: parseAndValidateDevUsers(),
};
export default portalConfig;
