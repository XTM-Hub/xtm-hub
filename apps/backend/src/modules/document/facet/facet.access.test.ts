import { toGlobalId } from 'graphql-relay/node/node.js';
import { v4 as uuidv4 } from 'uuid';
import { afterEach, describe, vi } from 'vitest';
import { TestHelper } from '../../../../tests/helper/test.helper';
import { FacetApp } from './facet.app';

const emptyFacets = {
  integration_type: [],
  license_type: [],
  manager_supported: [],
  verified: [],
  product_version: [],
  solution_category: [],
  use_case: [],
  entity_type: [],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('documentFacets query', () => {
  TestHelper.expectAccessMatrix({
    operation: `query ($input: LoadDocumentFacetInput!) {
      documentFacets(input: $input) { use_case { value } }
    }`,
    guarded: () =>
      vi.spyOn(FacetApp, 'loadDocumentFacets').mockResolvedValue(emptyFacets),
    expected: TestHelper.expectedAccess.PUBLIC,
    prepare: async () => ({
      variables: {
        input: {
          serviceInstanceId: toGlobalId('ServiceInstance', uuidv4()),
        },
      },
      expectedData: { documentFacets: { use_case: [] } },
      cleanup: () => Promise.resolve(),
    }),
  });
});
