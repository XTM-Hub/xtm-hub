import * as s3 from '@aws-sdk/client-s3';
import { S3Client } from '@aws-sdk/client-s3';
import config from 'config';

// Storage settings: the `s3` section, or the former `minio` names (the Helm chart passes MINIO_*), resolved with the
// rule of src/thirdparty/minio/storage-config.ts: the highest node-config source setting either name decides, and `s3`
// wins inside a same source. Plain JS: knex migrations run outside the bundle and cannot import that TypeScript module.
const isSetIn = (source, section, key) => {
  const settings = source.parsed?.[section];
  return (
    typeof settings === 'object' &&
    settings !== null &&
    settings[key] !== undefined
  );
};

const storageConfig = (key) => {
  const source = [...config.util.getConfigSources()]
    .reverse()
    .find((s) => isSetIn(s, 's3', key) || isSetIn(s, 'minio', key));
  const section = source && !isSetIn(source, 's3', key) ? 'minio' : 's3';
  return config.get(`${section}.${key}`);
};

const getEndpoint = () => {
  // If using AWS S3, unset the endpoint to let the library choose the best endpoint
  if (storageConfig('endpoint') === 's3.amazonaws.com') {
    return undefined;
  }
  return `${storageConfig('useSsl') === 'true' ? 'https' : 'http'}://${storageConfig('endpoint')}:${storageConfig('port')}`;
};

const downloadFile = async (minio_name) => {
  const s3Client = new S3Client({
    region: storageConfig('region'),
    endpoint: getEndpoint(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: storageConfig('accessKeyId'),
      secretAccessKey: storageConfig('secretAccessKey'),
    },
    tls: storageConfig('useSsl') === 'true',
  });

  const object = await s3Client.send(
    new s3.GetObjectCommand({
      Bucket: storageConfig('bucketName'),
      Key: minio_name,
    })
  );
  return object.Body;
};

const updateDocument = async (knex, document) => {
  const minio_name = document.minio_name;
  try {
    const stream = await downloadFile(minio_name);
    const content = await stream.transformToString();
    const parsed = JSON.parse(content);
    if (!parsed || !parsed.configuration || !parsed.configuration.uri) {
      console.warn(
        `Skipping feed_url metadata insert: missing configuration.uri for document ${document.id} (minio_name: ${minio_name}).`
      );
      return;
    }

    const feedUrl = parsed.configuration.uri;
    await knex('Document_Metadata').insert({
      document_id: document.id,
      key: 'feed_url',
      value: feedUrl,
    });
  } catch (err) {
    console.error(
      `Failed to update feed_url metadata for document ${document.id} (minio_name: ${minio_name}):`,
      err
    );
  }
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function up(knex) {
  const documents = await knex('Document')
    .leftJoin(
      'Document_Metadata',
      'Document.id',
      '=',
      'Document_Metadata.document_id'
    )
    .where('Document_Metadata.key', '=', 'integration_type')
    .whereIn('Document_Metadata.value', ['csv_feed', 'taxii_feed', 'stream'])
    .select('Document.*')
    .groupBy('Document.id');

  await Promise.all(
    documents.map(async (document) => updateDocument(knex, document))
  );
}

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
export async function down(knex) {
  await knex('Document_Metadata')
    .where('Document_Metadata.key', '=', 'feed_url')
    .del();
}
