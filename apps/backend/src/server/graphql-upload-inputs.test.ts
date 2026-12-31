import {
  getNamedType,
  isInputObjectType,
  isInterfaceType,
  isObjectType,
} from 'graphql';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import createSchema from './graphql-schema';

const UPLOAD_SCALAR = 'Upload';
const PICTURE_CHECK = 'assertPictureUploads';
const REFUSAL_ERROR_CODE = 'InvalidImageFile';

// Paths of the table are relative to apps/backend, whatever the directory the tests run from
const fromBackendRoot = (path: string) =>
  fileURLToPath(new URL(`../../${path}`, import.meta.url));

type UploadInputClassification =
  | {
      kind: 'picture';
      // The app function that refuses a file that is not a picture of its declared type, in its source file
      appFunction: string;
      appFile: string;
      // The test file that proves the flow refuses a file that is not a picture of its declared type
      behaviourTest: string;
    }
  | { kind: 'not a picture'; reason: string };

// Every argument and input-object field of the `Upload` scalar, keyed `Type.field.argument` or `Input.field`.
// A new upload input must be added here, as a picture or as not a picture, or this test fails.
const UPLOAD_INPUTS: Record<string, UploadInputClassification> = {
  'Mutation.addServicePicture.document': {
    kind: 'picture',
    appFunction: 'ServiceInstanceApp.addServicePicture',
    appFile: 'src/modules/service/instance/service-instance.app.ts',
    behaviourTest: 'src/modules/service/instance/service-instance.app.test.ts',
  },
  'Mutation.uploadUserPicture.document': {
    kind: 'picture',
    appFunction: 'userProfileApp.uploadUserPicture',
    appFile:
      'src/modules/organization-management/user/user-profile/user.profile.app.ts',
    behaviourTest:
      'src/modules/organization-management/user/user-profile/user.profile.app.test.ts',
  },
  'Mutation.createDocument.logo': {
    kind: 'picture',
    appFunction: 'DocumentApp.createDocument',
    appFile: 'src/modules/document/document.app.ts',
    behaviourTest: 'src/modules/document/document.app.test.ts',
  },
  'Mutation.createDocument.images': {
    kind: 'picture',
    appFunction: 'DocumentApp.createDocument',
    appFile: 'src/modules/document/document.app.ts',
    behaviourTest: 'src/modules/document/document.app.test.ts',
  },
  'Mutation.updateDocument.logo': {
    kind: 'picture',
    appFunction: 'DocumentApp.updateDocument',
    appFile: 'src/modules/document/document.app.ts',
    behaviourTest: 'src/modules/document/document.app.test.ts',
  },
  'Mutation.updateDocument.images': {
    kind: 'picture',
    appFunction: 'DocumentApp.updateDocument',
    appFile: 'src/modules/document/document.app.ts',
    behaviourTest: 'src/modules/document/document.app.test.ts',
  },
  'Mutation.createVotableFeature.document': {
    kind: 'picture',
    appFunction: 'featureVotingApp.createVotableFeature',
    appFile: 'src/modules/feature-voting/feature-voting.app.ts',
    behaviourTest: 'src/modules/feature-voting/feature-voting.app.test.ts',
  },
  'Mutation.updateVotableFeature.document': {
    kind: 'picture',
    appFunction: 'featureVotingApp.updateVotableFeature',
    appFile: 'src/modules/feature-voting/feature-voting.app.ts',
    behaviourTest: 'src/modules/feature-voting/feature-voting.app.test.ts',
  },
  'Mutation.uploadProductReleaseSectionImage.document': {
    kind: 'picture',
    appFunction: 'ProductReleaseApp.uploadSectionImage',
    appFile: 'src/modules/product-release/product-release.app.ts',
    behaviourTest: 'src/modules/product-release/product-release.app.test.ts',
  },
  'Mutation.uploadProductReleaseMarketingImage.document': {
    kind: 'picture',
    appFunction: 'ProductReleaseApp.uploadMarketingImage',
    appFile: 'src/modules/product-release/product-release.app.ts',
    behaviourTest: 'src/modules/product-release/product-release.app.test.ts',
  },
  'Mutation.createDocument.sourceDocument': {
    kind: 'not a picture',
    reason: 'the resource file (csv, json, archive...) is not an image',
  },
  'Mutation.updateDocument.sourceDocument': {
    kind: 'not a picture',
    reason: 'the resource file (csv, json, archive...) is not an image',
  },
};

const listUploadInputs = (): string[] => {
  const typeMap = createSchema().getTypeMap();
  const found: string[] = [];
  for (const type of Object.values(typeMap)) {
    if (type.name.startsWith('__')) continue;
    if (isObjectType(type) || isInterfaceType(type)) {
      for (const field of Object.values(type.getFields())) {
        for (const argument of field.args) {
          if (getNamedType(argument.type).name === UPLOAD_SCALAR) {
            found.push(`${type.name}.${field.name}.${argument.name}`);
          }
        }
      }
    } else if (isInputObjectType(type)) {
      for (const field of Object.values(type.getFields())) {
        if (getNamedType(field.type).name === UPLOAD_SCALAR) {
          found.push(`${type.name}.${field.name}`);
        }
      }
    }
  }
  return found.sort();
};

describe('upload inputs of the GraphQL schema', () => {
  it('should classify every Upload input as a picture or not a picture', () => {
    const unclassified = listUploadInputs().filter(
      (input) => !(input in UPLOAD_INPUTS)
    );

    expect(
      unclassified,
      `Upload input(s) not classified in UPLOAD_INPUTS: add each as a picture (checked with ${PICTURE_CHECK}) or as not a picture, with the reason`
    ).toEqual([]);
  });

  it('should not classify an Upload input that no longer exists', () => {
    const existing = new Set(listUploadInputs());
    const stale = Object.keys(UPLOAD_INPUTS).filter(
      (input) => !existing.has(input)
    );

    expect(
      stale,
      'UPLOAD_INPUTS lists input(s) that are not in the schema anymore: remove them'
    ).toEqual([]);
  });

  // A coarse smoke guard, not per-function coverage: it only proves that the source file of the flow still mentions the
  // picture check and that its behaviour test still mentions the refusal. The behaviour tests of each flow, listed in
  // `behaviourTest`, are the real protection: they upload a file that does not match its declared type and assert that
  // it is refused and nothing is stored.
  it.each(
    Object.entries(UPLOAD_INPUTS).flatMap(([input, classification]) =>
      classification.kind === 'picture'
        ? [[input, classification] as const]
        : []
    )
  )(
    'should still mention the picture check and its refusal test for %s',
    (_input, { appFile, appFunction, behaviourTest }) => {
      const source = fs.readFileSync(fromBackendRoot(appFile), 'utf-8');
      const tests = fs.readFileSync(fromBackendRoot(behaviourTest), 'utf-8');

      expect(
        source,
        `${appFunction} takes a picture upload: ${appFile} must call ${PICTURE_CHECK}`
      ).toContain(PICTURE_CHECK);
      expect(
        tests,
        `${behaviourTest} must test that ${appFunction} refuses a file that is not a picture of its declared type`
      ).toContain(REFUSAL_ERROR_CODE);
    }
  );
});
