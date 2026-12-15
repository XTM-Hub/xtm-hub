import { beforeEach, describe, expect, it, vi } from 'vitest';
// Outside src/migrations on purpose: knex loads every file of that folder as a migration
import { up } from '../../migrations/20260119162707_add-integration-feed-url.js';

const mocks = vi.hoisted(() => ({
  sources: [] as { name: string; parsed: Record<string, unknown> }[],
  values: {} as Record<string, unknown>,
  clientConfigs: [] as Record<string, unknown>[],
  buckets: [] as string[],
}));

vi.mock('config', () => ({
  default: {
    get: (path: string) => mocks.values[path],
    util: { getConfigSources: () => mocks.sources },
  },
}));

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    constructor(clientConfig: Record<string, unknown>) {
      mocks.clientConfigs.push(clientConfig);
    }

    send = async () => ({
      Body: {
        transformToString: async () =>
          JSON.stringify({ configuration: { uri: FEED_URI } }),
      },
    });
  },
  GetObjectCommand: class {
    readonly input: { Bucket: string };

    constructor(input: { Bucket: string }) {
      this.input = input;
      mocks.buckets.push(input.Bucket);
    }
  },
}));

const FEED_URI = 'https://feeds.example/taxii';
const DOCUMENT_ID = 'document-1';
const PACKAGED_BUCKET = 'xtmhubbucket';
const PACKAGED_REGION = 'us-east-1';
const CHART_ENDPOINT = 'storage.chart';
const CHART_PORT = '9000';
const CHART_ACCESS_KEY = 'chart-access-key';
const CHART_SECRET_KEY = 'chart-secret-key';

// Fake knex: the document query resolves to one feed document, inserts are recorded
const fakeKnex = () => {
  const inserts: Record<string, unknown>[] = [];
  const query = {
    leftJoin: () => query,
    where: () => query,
    whereIn: () => query,
    select: () => query,
    groupBy: () =>
      Promise.resolve([{ id: DOCUMENT_ID, minio_name: 'feeds/doc.json' }]),
    insert: async (row: Record<string, unknown>) => {
      inserts.push(row);
    },
  };
  const knex = () => query;
  return { knex, inserts };
};

beforeEach(() => {
  mocks.clientConfigs = [];
  mocks.buckets = [];
  // Defaults under `s3` (default.json), the Helm chart's MINIO_* variables, no bucket nor region in the chart
  mocks.sources = [
    {
      name: '/app/config/default.json',
      parsed: {
        s3: {
          bucketName: PACKAGED_BUCKET,
          region: PACKAGED_REGION,
          endpoint: 'localhost',
          port: 9000,
          accessKeyId: 'changeme',
          secretAccessKey: 'changeme',
          useSsl: false,
        },
      },
    },
    {
      name: '/app/config/custom-environment-variables.json',
      parsed: {
        minio: {
          endpoint: CHART_ENDPOINT,
          port: CHART_PORT,
          useSsl: 'false',
          accessKeyId: CHART_ACCESS_KEY,
          secretAccessKey: CHART_SECRET_KEY,
        },
      },
    },
  ];
  mocks.values = {
    's3.bucketName': PACKAGED_BUCKET,
    's3.region': PACKAGED_REGION,
    's3.endpoint': 'localhost',
    's3.port': 9000,
    's3.accessKeyId': 'changeme',
    's3.secretAccessKey': 'changeme',
    's3.useSsl': false,
    'minio.endpoint': CHART_ENDPOINT,
    'minio.port': CHART_PORT,
    'minio.useSsl': 'false',
    'minio.accessKeyId': CHART_ACCESS_KEY,
    'minio.secretAccessKey': CHART_SECRET_KEY,
  };
});

describe('migration 20260119162707_add-integration-feed-url', () => {
  it('should read the chart MINIO_* settings and the s3 defaults, then store the feed url', async () => {
    // Given
    const { knex, inserts } = fakeKnex();

    // When
    await up(knex);

    // Then
    expect(mocks.clientConfigs).toEqual([
      expect.objectContaining({
        region: PACKAGED_REGION,
        endpoint: `http://${CHART_ENDPOINT}:${CHART_PORT}`,
        credentials: {
          accessKeyId: CHART_ACCESS_KEY,
          secretAccessKey: CHART_SECRET_KEY,
        },
        tls: false,
      }),
    ]);
    expect(mocks.buckets).toEqual([PACKAGED_BUCKET]);
    expect(inserts).toEqual([
      { document_id: DOCUMENT_ID, key: 'feed_url', value: FEED_URI },
    ]);
  });
});
