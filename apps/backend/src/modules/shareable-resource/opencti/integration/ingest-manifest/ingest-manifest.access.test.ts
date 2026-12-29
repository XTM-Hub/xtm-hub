import { describe, vi } from 'vitest';
import { TestHelper } from '../../../../../../tests/helper/test.helper';
import { IngestManifestApp } from './ingest-manifest.app';

describe('updateOpenCTIManifest query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($tag: String!) { updateOpenCTIManifest(tag: $tag) { success } }`,
    guarded: () =>
      vi
        .spyOn(IngestManifestApp, 'updateOpenCTIManifest')
        .mockResolvedValue({ validContracts: [], errors: [] }),
    expected: TestHelper.expectedAccess.SYSTEM_ONLY,
    prepare: async () => ({
      variables: { tag: '6.4.0' },
      expectedData: { updateOpenCTIManifest: { success: true } },
      cleanup: () => Promise.resolve(),
    }),
  });
});
