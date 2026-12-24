import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UploadedFile } from './types';

const storage = vi.hoisted(() => {
  const s3 = {
    bucketName: 'new-bucket',
    region: 'eu-west-3',
    endpoint: 'new-host',
    port: 9002,
    accessKeyId: 'new-access-key',
    secretAccessKey: 'new-secret-key',
    useSsl: 'false',
  };
  const minio = {
    bucketName: 'former-bucket',
    region: 'us-east-1',
    endpoint: 'former-host',
    port: 9000,
    accessKeyId: 'former-access-key',
    secretAccessKey: 'former-secret-key',
    // Differs from the s3 section, so that a TLS setting read from the wrong section shows
    useSsl: 'true',
  };
  return {
    s3,
    minio,
    // Values the client reads through node-config, per `<section>.<key>`
    values: {} as Record<string, unknown>,
    sources: [] as { name: string; parsed: unknown }[],
    clientConfigs: [] as Record<string, unknown>[],
    commands: [] as { command: string; input: Record<string, unknown> }[],
    uploads: [] as Record<string, unknown>[],
    missingBucket: false,
  };
});

vi.mock('config', () => ({
  default: {
    get: (path: string) => storage.values[path],
    util: { getConfigSources: () => storage.sources },
  },
}));

vi.mock('@aws-sdk/client-s3', () => {
  class Command {
    constructor(public input: Record<string, unknown>) {}
  }
  class HeadBucketCommand extends Command {}
  class CreateBucketCommand extends Command {}
  class GetObjectCommand extends Command {}
  class DeleteObjectCommand extends Command {}
  class S3Client {
    constructor(clientConfig: Record<string, unknown>) {
      storage.clientConfigs.push(clientConfig);
    }

    async send(command: Command) {
      storage.commands.push({
        command: command.constructor.name,
        input: command.input,
      });
      if (command instanceof HeadBucketCommand && storage.missingBucket) {
        throw Object.assign(new Error('missing bucket'), { name: 'NotFound' });
      }
      return { Body: 'content', Metadata: { mimetype: 'text/plain' } };
    }
  }
  return {
    S3Client,
    HeadBucketCommand,
    CreateBucketCommand,
    GetObjectCommand,
    DeleteObjectCommand,
  };
});

vi.mock('@aws-sdk/lib-storage', () => ({
  Upload: class {
    constructor(private options: { params: Record<string, unknown> }) {}

    async done() {
      storage.uploads.push(this.options.params);
    }
  },
}));

vi.mock('../../modules/document/document.helper', () => ({
  DocumentHelper: {
    normalizeDocumentName: (name: string) => name,
    getDocumentName: (name: string) => name,
  },
}));

vi.mock('../../utils/app-logger.util', () => ({
  logApp: { info: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const OBJECT_KEY = 'object-key';
const USER_ID = 'user-id';
const SERVICE_INSTANCE_ID = 'service-instance-id' as ServiceInstanceId;

const file = (): UploadedFile => ({
  createReadStream: () => Readable.from(['content']),
  filename: 'file.txt',
  mimetype: 'text/plain',
  encoding: '7bit',
});

// Loads the client with only one section set in the configuration file, as a deployment would
const loadClient = async (section: 's3' | 'minio') => {
  const settings = storage[section];
  storage.values = Object.fromEntries(
    Object.entries(settings).map(([key, value]) => [`${section}.${key}`, value])
  );
  storage.sources = [
    { name: '/app/config/local.json', parsed: { [section]: settings } },
  ];
  storage.clientConfigs = [];
  storage.commands = [];
  storage.uploads = [];
  storage.missingBucket = false;
  vi.resetModules();
  return (await import('./client')).MinIOClient;
};

describe.each(['s3', 'minio'] as const)(
  'storage client with the %s section only',
  (section) => {
    const settings = storage[section];
    let client: Awaited<ReturnType<typeof loadClient>>;

    beforeEach(async () => {
      client = await loadClient(section);
    });

    it('builds the S3 client from that section', () => {
      expect(storage.clientConfigs).toHaveLength(1);
      expect(storage.clientConfigs[0]).toMatchObject({
        region: settings.region,
        endpoint: `${settings.useSsl === 'true' ? 'https' : 'http'}://${settings.endpoint}:${settings.port}`,
        credentials: {
          accessKeyId: settings.accessKeyId,
          secretAccessKey: settings.secretAccessKey,
        },
        tls: settings.useSsl === 'true',
      });
    });

    it('checks the bucket of that section', async () => {
      await client.initializeBucket();
      expect(storage.commands).toEqual([
        {
          command: 'HeadBucketCommand',
          input: { Bucket: settings.bucketName },
        },
      ]);
    });

    it('creates the bucket of that section when it is missing', async () => {
      storage.missingBucket = true;
      await client.initializeBucket();
      expect(storage.commands.map((c) => [c.command, c.input.Bucket])).toEqual([
        ['HeadBucketCommand', settings.bucketName],
        ['CreateBucketCommand', settings.bucketName],
      ]);
    });

    it('reads objects from the bucket of that section', async () => {
      await client.downloadFile(OBJECT_KEY);
      await client.downloadFileWithMimeType(OBJECT_KEY);
      expect(storage.commands).toEqual([
        {
          command: 'GetObjectCommand',
          input: { Bucket: settings.bucketName, Key: OBJECT_KEY },
        },
        {
          command: 'GetObjectCommand',
          input: { Bucket: settings.bucketName, Key: OBJECT_KEY },
        },
      ]);
    });

    it('deletes objects from the bucket of that section', async () => {
      await client.deleteFile(OBJECT_KEY);
      expect(storage.commands).toEqual([
        {
          command: 'DeleteObjectCommand',
          input: { Bucket: settings.bucketName, Key: OBJECT_KEY },
        },
      ]);
    });

    it('uploads files to the bucket of that section', async () => {
      await client.sendFile(file(), 'file.txt', USER_ID, SERVICE_INSTANCE_ID);
      await client.uploadFile(file(), OBJECT_KEY, USER_ID, 'file.txt');
      expect(storage.uploads.map((params) => params.Bucket)).toEqual([
        settings.bucketName,
        settings.bucketName,
      ]);
    });
  }
);
