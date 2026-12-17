import graphqlUploadExpress from 'graphql-upload/graphqlUploadExpress.mjs';
import type { ProcessRequestOptions } from 'graphql-upload/processRequest.mjs';

// The largest file, in bytes, that any Upload input of the GraphQL API accepts: 256 MiB.
// It matches the ingress `proxy-body-size` (chart/templates/ingress.yaml, nginx reads `m` as MiB): keep the two in
// step. A first value, to revisit.
// It also bounds the memory of the code that reads a whole upload into memory: parseJsonStream
// (thirdparty/minio/client.ts) for a JSON file, and streamToBlob and streamToBase64 (utils/process-upload-file.ts),
// roughly doubled by the JSON.stringify of the parsed content. Revisit those readers when this value changes.
export const MAX_UPLOAD_FILE_SIZE_BYTES = 256 * 1024 * 1024;

// The most files one request may carry. The largest legitimate request is createDocument or updateDocument: the
// source document, the logo and the images of the resource, a handful at most (the upload forms set no limit on the
// images); the other mutations carry one file. 20 is comfortably above that.
export const MAX_UPLOAD_FILES_PER_REQUEST = 20;

// A file over the size limit is cut off by graphql-upload: reading it fails with a 413 error. A request with more
// files than the limit is refused as a whole with a 413 error.
export const GRAPHQL_UPLOAD_OPTIONS: ProcessRequestOptions = {
  maxFileSize: MAX_UPLOAD_FILE_SIZE_BYTES,
  maxFiles: MAX_UPLOAD_FILES_PER_REQUEST,
};

// The multipart middleware of the API, mounted by index.ts. The options are only given by the tests.
export const uploadMiddleware = (options = GRAPHQL_UPLOAD_OPTIONS) =>
  graphqlUploadExpress(options);
