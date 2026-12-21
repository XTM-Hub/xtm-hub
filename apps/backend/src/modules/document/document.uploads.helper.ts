import { FileUpload } from 'graphql-upload/processRequest.mjs';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { MinIOClient } from '../../thirdparty/minio/client';
import { BadRequestErrorCode } from '../../utils/error/error.code';
import { assertImageMatchesDeclaredType } from '../../utils/image-signature.util';

export interface Upload {
  file: FileUpload;
  promise: Promise<FileUpload>;
}

export const DocumentUploadsHelper = {
  waitForUploads: async (uploads: Upload[] | Upload) => {
    const uploadList = Array.isArray(uploads) ? uploads : [uploads];
    await Promise.all(uploadList.map((upload) => upload.promise));
  },

  // Refuses any upload whose leading bytes are not a picture of its declared type, before anything is stored
  assertPictureUploads: async (
    uploads: Upload[] | Upload | undefined | null
  ) => {
    if (uploads === undefined || uploads === null) {
      return;
    }

    const uploadList = Array.isArray(uploads) ? uploads : [uploads];
    await DocumentUploadsHelper.waitForUploads(uploadList);
    for (const upload of uploadList) {
      // Once the promise has resolved the real Upload has its file; none left means nothing can be checked: refuse
      if (!upload.file) {
        throw new Error(BadRequestErrorCode.InvalidImageFile);
      }
      await assertImageMatchesDeclaredType(upload.file);
    }
  },

  processUploads: async (
    uploads: Upload[] | Upload | undefined | null,
    serviceInstanceId: ServiceInstanceId
  ) => {
    if (uploads === undefined || uploads === null) {
      return [];
    }

    const uploadList = Array.isArray(uploads) ? uploads : [uploads];
    await DocumentUploadsHelper.waitForUploads(uploadList);

    return Promise.all(
      uploadList.map((doc) => MinIOClient.createFile(doc, serviceInstanceId))
    );
  },
};
