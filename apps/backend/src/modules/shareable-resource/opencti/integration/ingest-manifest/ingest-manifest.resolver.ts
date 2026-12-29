import {
  PortalCapability,
  QueryResolvers,
  Resolvers,
} from '../../../../../__generated__/resolvers-types';
import { Guarded } from '../../../../../security/guarded/guarded.decorator';
import { systemCallerGuard } from '../../../../../security/guarded/guards/caller.guard';
import { IngestManifestApp } from './ingest-manifest.app';

class IngestManifestQueries {
  @Guarded(systemCallerGuard([PortalCapability.ManageConnectorsIngestions]))
  static readonly updateOpenCTIManifest: NonNullable<
    QueryResolvers['updateOpenCTIManifest']
  > = async (_, { tag }) => {
    // Error handling is now done in the app layer
    await IngestManifestApp.updateOpenCTIManifest(tag);

    return {
      success: true,
    };
  };
}

const resolvers: Resolvers = {
  Query: { ...IngestManifestQueries },
};

export default resolvers;
