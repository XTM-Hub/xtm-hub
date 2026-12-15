import { expect, test } from '../../fixtures/baseFixtures';

const PUBLIC_QUERY = '{"query":"query { settings { base_url_front } }"}';
const INTERNAL_HEADERS = [
  'x-powered-by',
  'x-middleware-rewrite',
  'x-nextjs-rewrite',
];

test.describe('Response headers and error pages', () => {
  test('should not disclose the framework or the backend address on the API', async ({
    request,
  }) => {
    const response = await request.post('/graphql-api', {
      headers: { 'Content-Type': 'application/json' },
      data: PUBLIC_QUERY,
    });

    expect(response.status()).toBe(200);
    for (const header of INTERNAL_HEADERS) {
      expect(response.headers()[header]).toBeUndefined();
    }
  });

  test('should not disclose the backend address on a Next.js data request', async ({
    request,
  }) => {
    const response = await request.get('/graphql-api', {
      headers: { 'x-nextjs-data': '1' },
    });

    for (const header of INTERNAL_HEADERS) {
      expect(response.headers()[header]).toBeUndefined();
    }
  });

  test('should not disclose the framework on a page', async ({ request }) => {
    const response = await request.get('/app', { maxRedirects: 0 });

    for (const header of INTERNAL_HEADERS) {
      expect(response.headers()[header]).toBeUndefined();
    }
  });

  test('should answer a malformed JSON body with a generic JSON error', async ({
    request,
  }) => {
    const response = await request.post('/graphql-api', {
      headers: { 'Content-Type': 'application/json' },
      data: '{"query":',
    });

    expect(response.status()).toBe(400);
    expect(response.headers()['content-type']).toContain('application/json');
    expect(await response.json()).toEqual({
      errors: [{ message: 'Bad request', extensions: { code: 'BAD_REQUEST' } }],
    });
  });
});
