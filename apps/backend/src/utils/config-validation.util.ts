import { z } from 'zod';
import {
  ENGINE_CLIENT_AUTO,
  ENGINE_CLIENT_SETTINGS,
  EngineClientSetting,
  OPENSEARCH_NOT_SUPPORTED_MESSAGE,
} from '../thirdparty/elasticsearch/engine-detection';
import { logApp } from './app-logger.util';

// Zod schema for DevUser organization
const DevUserOrganizationSchema = z.object({
  name: z.string().min(1, 'Organization name is required'),
  domains: z.array(z.string()).optional(),
});

// Zod schema for DevUser
const DevUserSchema = z.object({
  email: z.string().email('Must be a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  roles: z.array(z.string()).optional(),
  organization: DevUserOrganizationSchema.optional(),
});

// Zod schema for array of DevUsers
const DevUsersArraySchema = z.array(DevUserSchema);

// TypeScript types inferred from Zod schemas
export type DevUser = z.infer<typeof DevUserSchema>;
export type DevUserOrganization = z.infer<typeof DevUserOrganizationSchema>;

export interface DevUserValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates a single dev user configuration using Zod
 */
export const validateDevUser = (user: unknown): DevUserValidationResult => {
  try {
    DevUserSchema.parse(user);
    return {
      isValid: true,
      errors: [],
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = error.issues.map((issue) => {
        const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
        return `${path}${issue.message}`;
      });
      return {
        isValid: false,
        errors,
      };
    }
    return {
      isValid: false,
      errors: ['Unknown validation error'],
    };
  }
};

/**
 * Validates an array of dev users using Zod
 */
export const validateDevUsers = (users: unknown[]): DevUser[] => {
  const validUsers: DevUser[] = [];

  users.forEach((user, index) => {
    const validation = validateDevUser(user);

    if (validation.isValid) {
      // We know it's valid because Zod parsed it successfully
      validUsers.push(user as DevUser);
    } else {
      logApp.warn(
        `Invalid dev user at index ${index}: ${validation.errors.join(', ')}`
      );
    }
  });

  return validUsers;
};

/**
 * Parses and validates DEV_USERS environment variable using Zod
 */
export const parseAndValidateDevUsers = (): DevUser[] | undefined => {
  const devUsersEnv = process.env.DEV_USERS;
  if (!devUsersEnv || devUsersEnv.trim() === '') {
    return undefined;
  }

  try {
    const parsed = JSON.parse(devUsersEnv);

    // First check if it's an array
    if (!Array.isArray(parsed)) {
      logApp.warn('DEV_USERS should be an array, ignoring');
      return undefined;
    }

    if (parsed.length === 0) {
      return [];
    }

    // Validate the entire array with Zod
    try {
      const validUsers = DevUsersArraySchema.parse(parsed);
      logApp.info(`Loaded ${validUsers.length} dev users from configuration`);
      return validUsers;
    } catch (zodError) {
      if (zodError instanceof z.ZodError) {
        // Some users might be invalid, so let's validate them individually
        const validUsers = validateDevUsers(parsed);

        if (validUsers.length === 0) {
          logApp.warn('No valid dev users found in DEV_USERS configuration');
          return undefined;
        }

        if (validUsers.length < parsed.length) {
          const invalidCount = parsed.length - validUsers.length;
          logApp.warn(`${invalidCount} invalid dev users were filtered out`);
        }

        logApp.info(`Loaded ${validUsers.length} dev users from configuration`);
        return validUsers;
      }

      logApp.warn('Failed to validate DEV_USERS structure');
      return undefined;
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    logApp.warn(`Failed to parse DEV_USERS JSON: ${errorMessage}`);
    return undefined;
  }
};

/**
 * Type guard to check if a value is a valid DevUser
 */
export const isValidDevUser = (value: unknown): value is DevUser => {
  const { success } = DevUserSchema.safeParse(value);
  return success;
};

/**
 * Type guard to check if a value is a valid DevUserOrganization
 */
export const isValidDevUserOrganization = (
  value: unknown
): value is DevUserOrganization => {
  try {
    DevUserOrganizationSchema.parse(value);
    return true;
  } catch {
    return false;
  }
};

/**
 * Partial validation - useful for form validation or progressive validation
 */
export const validateDevUserPartial = (
  user: unknown
): DevUserValidationResult => {
  try {
    DevUserSchema.partial().parse(user);
    return {
      isValid: true,
      errors: [],
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = error.issues.map((issue) => {
        const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
        return `${path}${issue.message}`;
      });
      return {
        isValid: false,
        errors,
      };
    }
    return {
      isValid: false,
      errors: ['Unknown validation error'],
    };
  }
};

/**
 * The `internal` trust mode: the proxies are trusted by address, the Express presets for the loopback, link-local and
 * private ranges (10/8, 172.16/12, 192.168/16, fc00::/7) and the shared address space of carrier-grade NAT
 * (100.64/10), which some clusters use for their pods. These are the ranges `isPrivateIp` of the rate limiters treats
 * as inside the network: with one list the limiters never see a client where Express saw a proxy.
 * `req.ip` is then the first address of X-Forwarded-For, read from the right, that is not one of them: the client,
 * however many internal hops (ingress, frontend server, sidecar) sit in front of the API. A peer outside these ranges
 * is not a proxy: its X-Forwarded-For is ignored.
 *
 * A caller that is itself inside these ranges (a VPN or on-premises user) is read as a proxy: the walk goes on to the
 * left and `req.ip` is what that caller wrote there. Its address is client-asserted, not verified.
 */
export const TRUST_PROXY_INTERNAL = 'internal';
export const INTERNAL_PROXY_ADDRESSES = [
  'loopback',
  'linklocal',
  'uniquelocal',
  '100.64.0.0/10',
] as const;

/**
 * Parses the Express `trust proxy` setting: the keyword `internal`, or a non-negative integer hop count. Anything
 * else is refused: Express reads `true` as "trust everything" and a raw string such as "1" (node-config returns env
 * vars as strings) as a list of trusted addresses. 0 becomes `false` so express-rate-limit still flags an unexpected
 * X-Forwarded-For header.
 *
 * An invalid value logs an error and falls back to `false` (trust no proxy)
 * instead of failing the boot. Behind the ingress, `false` makes `req.ip` the
 * front pod IP, so every user then shares one rate-limit key: the error log is
 * the signal to fix TRUST_PROXY.
 */
export const parseTrustProxy = (value: unknown): number | false | string[] => {
  if (value === TRUST_PROXY_INTERNAL) {
    return [...INTERNAL_PROXY_ADDRESSES];
  }
  const hops =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof hops !== 'number' || !Number.isSafeInteger(hops) || hops < 0) {
    logApp.error(
      `[TRUST-PROXY] Invalid trust_proxy configuration (TRUST_PROXY): expected a non-negative integer hop count, got ${JSON.stringify(value)}, falling back to false`
    );
    return false;
  }
  return hops === 0 ? false : hops;
};

/**
 * Resolves the Express `trust proxy` setting. In local dev (LOCAL_DEV=true) there is no
 * ingress in front of the API, so no hop is trusted and `req.ip` stays the socket peer,
 * whatever trust_proxy holds.
 */
export const resolveTrustProxy = (
  configured: unknown,
  localDev: boolean
): number | false | string[] =>
  localDev ? false : parseTrustProxy(configured);

// Elasticsearch index name rules: lowercase, no leading '-', '_', '+' or '.',
// none of \ / * ? " < > | , # : or spaces. '_' is also refused, as it separates
// the prefix from the name: with it, a prefix such as 'hub_telemetry_v2' would
// make its index template pattern overlap the one of prefix 'hub', which
// Elasticsearch rejects. The length cap keeps every prefixed name well under
// the 255 bytes limit of an index name, for the names to come as well.
const ES_INDEX_PREFIX_MAX_LENGTH = 100;
const ES_INDEX_PREFIX_PATTERN = new RegExp(
  `^[a-z0-9][a-z0-9.-]{0,${ES_INDEX_PREFIX_MAX_LENGTH - 1}}$`
);

/**
 * Parses the Elasticsearch index prefix (ELASTIC_INDEX_PREFIX). Unset or empty
 * means no prefix, which keeps the names of existing installations.
 *
 * An invalid value fails the boot: falling back to no prefix would make the
 * instance write into the indices of an unprefixed instance of the same cluster.
 */
export const parseEsIndexPrefix = (value: unknown): string => {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  if (typeof value !== 'string' || !ES_INDEX_PREFIX_PATTERN.test(value)) {
    throw new Error(
      `[ELASTICSEARCH] Invalid elasticsearch.index_prefix configuration (ELASTIC_INDEX_PREFIX): expected at most ${ES_INDEX_PREFIX_MAX_LENGTH} lowercase letters, digits, '.' or '-', starting with a letter or a digit, got ${JSON.stringify(value)}`
    );
  }
  return value;
};

/**
 * Parses the Elasticsearch client setting (ELASTIC_ENGINE_CLIENT). Unset or
 * empty means `auto`: the client is detected from the server at startup.
 */
export const parseEsEngineClient = (value: unknown): EngineClientSetting => {
  if (value === undefined || value === null || value === '') {
    return ENGINE_CLIENT_AUTO;
  }
  if (value === 'opensearch') {
    throw new Error(OPENSEARCH_NOT_SUPPORTED_MESSAGE);
  }
  const setting = ENGINE_CLIENT_SETTINGS.find((allowed) => allowed === value);
  if (!setting) {
    throw new Error(
      `[ELASTICSEARCH] Invalid elasticsearch.engine_client configuration (ELASTIC_ENGINE_CLIENT): expected one of ${ENGINE_CLIENT_SETTINGS.join(', ')}, got ${JSON.stringify(value)}`
    );
  }
  return setting;
};

// The 8.x client's own default: the 9.x client has none and would wait forever
export const ES_DEFAULT_REQUEST_TIMEOUT_MS = 600_000;

/**
 * Parses the Elasticsearch request timeout in milliseconds
 * (ELASTIC_REQUEST_TIMEOUT), given to both client majors. Unset or empty means
 * the 8.x client's default, 10 minutes.
 */
export const parseEsRequestTimeout = (value: unknown): number => {
  if (value === undefined || value === null || value === '') {
    return ES_DEFAULT_REQUEST_TIMEOUT_MS;
  }
  const timeout =
    typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (
    typeof timeout !== 'number' ||
    !Number.isSafeInteger(timeout) ||
    timeout <= 0
  ) {
    throw new Error(
      `[ELASTICSEARCH] Invalid elasticsearch.request_timeout configuration (ELASTIC_REQUEST_TIMEOUT): expected a positive number of milliseconds, got ${JSON.stringify(value)}`
    );
  }
  return timeout;
};

// Export schemas for potential reuse
export { DevUserOrganizationSchema, DevUsersArraySchema, DevUserSchema };
