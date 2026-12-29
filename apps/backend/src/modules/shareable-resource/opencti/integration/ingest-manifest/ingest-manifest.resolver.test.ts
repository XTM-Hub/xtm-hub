import { describe, expect, it, vi } from 'vitest';
import {
  contextSystemToken,
  GRAPHQL_RESOLVE_INFO,
} from '../../../../../../tests/tests.const';
import { IngestManifestApp } from './ingest-manifest.app';
import ingestManifestResolver from './ingest-manifest.resolver';

describe('update open CTI manifest GraphQL query', () => {
  it('should call IngestManifestApp.updateOpenCTIManifest with tag and return success true', async () => {
    // Given
    const tag = '6.4.0';
    vi.spyOn(IngestManifestApp, 'updateOpenCTIManifest').mockResolvedValue({
      validContracts: [],
      errors: [],
    });

    // When
    const result = await ingestManifestResolver.Query!.updateOpenCTIManifest!(
      {},
      { tag },
      contextSystemToken,
      GRAPHQL_RESOLVE_INFO
    );

    // Then
    expect(IngestManifestApp.updateOpenCTIManifest).toHaveBeenCalledWith(tag);
    expect(result).toMatchObject({ success: true });
  });

  it('should propagate error thrown by IngestManifestApp', async () => {
    // Given
    const tag = '6.4.0';
    vi.spyOn(IngestManifestApp, 'updateOpenCTIManifest').mockRejectedValue(
      new Error('MANIFEST_ERROR')
    );

    // When
    const call = ingestManifestResolver.Query!.updateOpenCTIManifest!(
      {},
      { tag },
      contextSystemToken,
      GRAPHQL_RESOLVE_INFO
    );

    // Then
    await expect(call).rejects.toThrow('MANIFEST_ERROR');
  });
});
