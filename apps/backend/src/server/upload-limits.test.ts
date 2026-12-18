import express from 'express';
import graphqlUploadExpress from 'graphql-upload/graphqlUploadExpress.mjs';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Upload } from '../modules/document/document.uploads.helper';
import { toError } from '../utils/error/error-guard.util';
import { isClientErrorCode } from '../utils/error/error.mapping';
import {
  GRAPHQL_UPLOAD_OPTIONS,
  MAX_UPLOAD_FILE_SIZE_BYTES,
  MAX_UPLOAD_FILES_PER_REQUEST,
} from './upload-limits';

const TWO_HUNDRED_FIFTY_SIX_MEBIBYTES = 256 * 1024 * 1024;
// The mechanism is tested through the middleware of the API but with small limits, not to send hundreds of MiB
const TEST_LIMIT_BYTES = 4 * 1024;
const TEST_MAX_FILES = 2;

let server: Server;
let url: string;

// The multipart middleware of the API with small limits, in front of a handler that reads every uploaded file
beforeAll(async () => {
  const app = express();
  app.use(
    graphqlUploadExpress({
      ...GRAPHQL_UPLOAD_OPTIONS,
      maxFileSize: TEST_LIMIT_BYTES,
      maxFiles: TEST_MAX_FILES,
    })
  );
  app.post('/upload', async (req, res) => {
    try {
      const uploads: Upload[] = req.body.variables.files;
      let size = 0;
      for (const upload of uploads) {
        const file = await upload.promise;
        for await (const chunk of file.createReadStream()) {
          size += chunk.length;
        }
      }
      res.json({ size });
    } catch (error) {
      const failure = toError(error);
      res.json({
        message: failure.message,
        status: Reflect.get(failure, 'status'),
        isClientErrorCode: isClientErrorCode(failure.message),
      });
    }
  });
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  url = `http://127.0.0.1:${port}/upload`;
});

afterAll(
  () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    })
);

const uploadFiles = (count: number, sizeEach: number) => {
  const form = new FormData();
  form.append(
    'operations',
    JSON.stringify({
      query: 'mutation ($files: [Upload!]!) { upload(files: $files) }',
      variables: { files: Array.from({ length: count }, () => null) },
    })
  );
  form.append(
    'map',
    JSON.stringify(
      Object.fromEntries(
        Array.from({ length: count }, (_, index) => [
          String(index),
          [`variables.files.${index}`],
        ])
      )
    )
  );
  for (let index = 0; index < count; index += 1) {
    form.append(
      String(index),
      new Blob([Buffer.alloc(sizeEach)]),
      `file-${index}.bin`
    );
  }
  return fetch(url, { method: 'POST', body: form });
};

describe('upload limits', () => {
  it('should limit every upload to 256 MiB, as the ingress does', () => {
    expect(MAX_UPLOAD_FILE_SIZE_BYTES).toBe(TWO_HUNDRED_FIFTY_SIX_MEBIBYTES);
    expect(GRAPHQL_UPLOAD_OPTIONS).toMatchObject({
      maxFileSize: MAX_UPLOAD_FILE_SIZE_BYTES,
      maxFiles: MAX_UPLOAD_FILES_PER_REQUEST,
    });
  });

  it('should mount the upload middleware in the API with the options of the module', () => {
    const source = fs.readFileSync(
      fileURLToPath(new URL('../index.ts', import.meta.url)),
      'utf-8'
    );

    expect(source).toContain(
      'app.use(graphqlUploadExpress(GRAPHQL_UPLOAD_OPTIONS));'
    );
  });

  it('should accept a file just under the size limit', async () => {
    const response = await uploadFiles(1, TEST_LIMIT_BYTES - 1);

    expect(await response.json()).toStrictEqual({
      size: TEST_LIMIT_BYTES - 1,
    });
  });

  // The parser flags a file that reaches the limit as truncated, so a file of exactly the limit is refused too
  it.each([TEST_LIMIT_BYTES, TEST_LIMIT_BYTES + 1])(
    'should cut off a file of %i bytes with a 413 error that is not a client error code of the API',
    async (size) => {
      const response = await uploadFiles(1, size);

      expect(await response.json()).toMatchObject({
        status: 413,
        message: `File truncated as it exceeds the ${TEST_LIMIT_BYTES} byte size limit.`,
        isClientErrorCode: false,
      });
    }
  );

  it('should accept a request with as many files as allowed', async () => {
    const response = await uploadFiles(TEST_MAX_FILES, 1);

    expect(await response.json()).toStrictEqual({ size: TEST_MAX_FILES });
  });

  it('should refuse a request with more files than allowed with a 413 error', async () => {
    const response = await uploadFiles(TEST_MAX_FILES + 1, 1);

    expect(response.status).toBe(413);
  });
});
