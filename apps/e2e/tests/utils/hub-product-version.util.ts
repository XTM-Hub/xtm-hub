import { request } from '@playwright/test';
import { expect } from '../fixtures/baseFixtures';

// The header of the machine callers of XTM Hub (n8n announces the releases with it). The default is the token of the
// default configuration of the backend, which the e2e stack runs with.
const SYSTEM_TOKEN_HEADER = 'x-xtm-hub-token';

const NEW_PRODUCT_VERSION_MUTATION = `
  mutation NewProductVersionE2e($product: PlatformIdentifier!, $version: String!, $releasedAt: Date) {
    newProductVersion(product: $product, version: $version, releasedAt: $releasedAt) {
      success
    }
  }
`;

// Announces a release of OpenAEV to XTM Hub, as the release workflow does. XTM Hub only writes its own database: it
// calls no GitHub. The version must be new, XTM Hub creates the news feed item of a version once, and of the form
// x.y.z with 1 to 6 digits in y.
export const announceOpenaevRelease = async (
  version: string
): Promise<void> => {
  const context = await request.newContext({
    baseURL: process.env.E2E_API_URL ?? 'http://localhost:4002',
  });
  try {
    const response = await context.post('/graphql-api', {
      headers: {
        [SYSTEM_TOKEN_HEADER]: process.env.E2E_SYSTEM_TOKEN ?? 'changeMe',
      },
      data: {
        query: NEW_PRODUCT_VERSION_MUTATION,
        variables: {
          product: 'openaev',
          version,
          releasedAt: new Date().toISOString(),
        },
      },
    });
    expect(response.ok()).toBeTruthy();
    const { data, errors } = await response.json();
    expect(errors).toBeUndefined();
    expect(data.newProductVersion.success).toBe(true);
  } finally {
    await context.dispose();
  }
};
