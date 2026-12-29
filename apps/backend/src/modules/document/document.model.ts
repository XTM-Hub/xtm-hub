import {
  DocumentImageType,
  DocumentMetadataKeyCode,
} from '../../__generated__/resolvers-types';
import Document from '../../model/kanel/public/Document';
import Organization from '../../model/kanel/public/Organization';
import User from '../../model/kanel/public/User';
import { MetadataArray } from '../../utils/metadata';

export type DocumentListOptions = {
  publishedOnly?: boolean;
};

export type DocumentUploaderModel = Pick<
  User,
  'id' | 'first_name' | 'last_name' | 'picture'
> & {
  // The document the publisher is loaded for, used to resolve the author label
  _document_id: Document['id'];
  _service_instance_id: Document['service_instance_id'];
  _uploader_organization_id: Document['uploader_organization_id'];
};

export type DocumentUploaderOrganizationModel = Pick<
  Organization,
  'id' | 'name' | 'personal_space'
> & {
  // The document the organization is loaded for, used to resolve its name
  _document_id: Document['id'];
  _service_instance_id: Document['service_instance_id'];
};

// The catalog displays no organization for a personal space: its own name is for the editors
export const PERSONAL_SPACE_NAME = 'Personal space';

export type DocumentImage = Document & {
  image_type: DocumentImageType;
};

export type DocumentImageMetadata = MetadataArray<
  keyof Omit<DocumentImage, keyof Document>
>;

export const DOCUMENT_IMAGE_METADATA: DocumentImageMetadata = [
  { key: DocumentMetadataKeyCode.ImageType },
];

export const DOCUMENT_IMAGE_METADATA_KEYS: DocumentMetadataKeyCode[] =
  DOCUMENT_IMAGE_METADATA.map(({ key }) => key) as DocumentMetadataKeyCode[];
