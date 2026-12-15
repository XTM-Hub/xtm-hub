import type { S3ClientConfig } from '@aws-sdk/client-s3';
import config from 'config';
import path from 'node:path';
import { logApp } from '../../utils/app-logger.util';

// Object storage settings: `s3` section, S3_* environment variables. The former `minio` section and its MINIO_*
// variables are read as an alias too.
// TODO(#4703): remove the alias once production runs on the RustFS instance with the S3_* names.
const SECTION = 's3';
const LEGACY_SECTION = 'minio';

// node-config names its packaged default files `default.<ext>`: every other source is set by the deployment
const PACKAGED_DEFAULTS_PREFIX = 'default.';

const STORAGE_SETTINGS = [
  { key: 'bucketName', variable: 'BUCKET_NAME' },
  { key: 'region', variable: 'REGION' },
  { key: 'endpoint', variable: 'ENDPOINT' },
  { key: 'port', variable: 'PORT' },
  { key: 'accessKeyId', variable: 'ACCESS_KEY' },
  { key: 'secretAccessKey', variable: 'SECRET_KEY' },
  { key: 'useSsl', variable: 'USE_SSL' },
] as const;

export type StorageSettingKey = (typeof STORAGE_SETTINGS)[number]['key'];

export interface StorageConfigSource {
  name: string;
  parsed: Record<string, unknown> | null | undefined;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isSetIn = (
  source: StorageConfigSource,
  section: string,
  key: string
): boolean => {
  const settings = source.parsed?.[section];
  return isRecord(settings) && settings[key] !== undefined;
};

const configSources = (): StorageConfigSource[] =>
  config.util.getConfigSources();

// node-config lists its sources from the lowest to the highest priority: configuration files, NODE_CONFIG, then the
// environment variables of custom-environment-variables.json (it skips empty variables). The highest source setting
// either name decides, and the new name wins inside a same source.
export const resolveStorageSection = (
  key: StorageSettingKey,
  sources: StorageConfigSource[] = configSources()
): string => {
  const source = [...sources]
    .reverse()
    .find((s) => isSetIn(s, SECTION, key) || isSetIn(s, LEGACY_SECTION, key));
  return source && !isSetIn(source, SECTION, key) ? LEGACY_SECTION : SECTION;
};

export const getStorageConfig = <T>(key: StorageSettingKey): T =>
  config.get<T>(`${resolveStorageSection(key)}.${key}`);

// Options of the S3 client, shared by the storage client and the scripts that talk to the bucket
export const getS3ClientConfig = (): S3ClientConfig => {
  const useSsl = getStorageConfig('useSsl') === 'true';
  const endpoint = getStorageConfig<string>('endpoint');
  return {
    region: getStorageConfig('region'),
    // If using AWS S3, unset the endpoint to let the library choose the best endpoint
    endpoint:
      endpoint === 's3.amazonaws.com'
        ? undefined
        : `${useSsl ? 'https' : 'http'}://${endpoint}:${getStorageConfig('port')}`,
    forcePathStyle: true,
    credentials: {
      accessKeyId: getStorageConfig('accessKeyId'),
      secretAccessKey: getStorageConfig('secretAccessKey'),
    },
    tls: useSsl,
  };
};

// Former names read (used), former names hidden by a new name (ignored), new names hidden by a former name of higher
// priority (shadowed). Names only, never values.
export const storageConfigDeprecations = (
  sources: StorageConfigSource[] = configSources()
) => {
  const deploymentSources = sources.filter(
    (s) => !path.basename(s.name).startsWith(PACKAGED_DEFAULTS_PREFIX)
  );
  const used: string[] = [];
  const ignored: string[] = [];
  const shadowed: string[] = [];
  STORAGE_SETTINGS.forEach(({ key, variable }) => {
    // Both spellings, without the source: the former name may come from a file or NODE_CONFIG, not the variable
    const legacyName = `${LEGACY_SECTION}.${key} / MINIO_${variable}`;
    if (resolveStorageSection(key, sources) === LEGACY_SECTION) {
      used.push(legacyName);
      if (deploymentSources.some((s) => isSetIn(s, SECTION, key))) {
        shadowed.push(`${SECTION}.${key} / S3_${variable}`);
      }
    } else if (sources.some((s) => isSetIn(s, LEGACY_SECTION, key))) {
      ignored.push(legacyName);
    }
  });
  return { used, ignored, shadowed };
};

export const logStorageConfigDeprecations = (
  sources: StorageConfigSource[] = configSources()
) => {
  const { used, ignored, shadowed } = storageConfigDeprecations(sources);
  if (used.length > 0) {
    logApp.warn('[S3] The minio configuration is deprecated, rename it to s3', {
      keys: used,
    });
  }
  if (ignored.length > 0) {
    logApp.warn('[S3] Former minio configuration ignored, the s3 name is set', {
      keys: ignored,
    });
  }
  if (shadowed.length > 0) {
    logApp.warn(
      '[S3] s3 configuration ignored, a minio name of higher priority is set',
      { keys: shadowed }
    );
  }
};
