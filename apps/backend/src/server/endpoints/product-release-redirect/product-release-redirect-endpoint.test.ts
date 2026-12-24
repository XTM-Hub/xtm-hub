import config from 'config';
import express from 'express';
import expressSession, {
  MemoryStore,
  type SessionOptions,
} from 'express-session/index.js';
import { toGlobalId } from 'graphql-relay/node/node.js';
import { createServer, type Server } from 'node:http';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { contextSimpleUserFiligran2 } from '../../../../tests/tests.const';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../../portal.const';
import { logApp } from '../../../utils/app-logger.util';
import { ReadOnlySessionStore } from '../../session/read-only-session.store';
import { productReleaseRedirectEndpoint } from './product-release-redirect-endpoint';

const BASE_URL_FRONT = config.get<string>('base_url_front');
const RELEASE_ID = toGlobalId(
  'ProductRelease',
  '5c1f7a2e-9d34-4b8a-a1f0-6e2d9c4b7a13'
);
const RELEASE_QUERY = `releaseId=${encodeURIComponent(RELEASE_ID)}`;
const PUBLIC_PAGE_URL = `${BASE_URL_FRONT}/cybersecurity-solutions/xtm-platform-releases`;
const PRIVATE_PAGE_URL = `${BASE_URL_FRONT}/app/service/xtm_platform_releases/${toGlobalId('ServiceInstance', XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID)}`;
const RATE_LIMIT = 60;
const SESSION_COOKIE_NAME = 'product-release-redirect-test';
const LOGIN_PATH = '/test-login';
const CLIENT_IP_HEADER = 'x-test-client-ip';

const sessionStore = new MemoryStore();
const SESSION_OPTIONS: SessionOptions = {
  name: SESSION_COOKIE_NAME,
  secret: 'product-release-redirect-test-secret',
  saveUninitialized: false,
  resave: false,
  proxy: true,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 1000 },
};

const buildApp = () => {
  const app = express();
  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: req.headers[CLIENT_IP_HEADER] });
    next();
  });
  productReleaseRedirectEndpoint(
    app,
    expressSession({
      ...SESSION_OPTIONS,
      store: new ReadOnlySessionStore(sessionStore),
    })
  );
  app.use(expressSession({ ...SESSION_OPTIONS, store: sessionStore }));
  app.get(LOGIN_PATH, (req, res) => {
    req.session.user = contextSimpleUserFiligran2.user;
    res.status(204).end();
  });
  return app;
};

let server: Server;
let baseUrl: string;
let nextClientIp = 1;

const newClientIp = () => `10.30.0.${nextClientIp++}`;

const request = (
  path: string,
  { ip = newClientIp(), cookie }: { ip?: string; cookie?: string } = {}
) =>
  fetch(`${baseUrl}${path}`, {
    redirect: 'manual',
    headers: {
      [CLIENT_IP_HEADER]: ip,
      ...(cookie ? { cookie } : {}),
    },
  });

const redirectPath = (releaseId: string, query = '') =>
  `/redirect/xtm_platform_releases/${encodeURIComponent(releaseId)}${query}`;

const summarize = (response: Response) => ({
  status: response.status,
  location: response.headers.get('location'),
  cacheControl: response.headers.get('cache-control'),
  setCookie: response.headers.getSetCookie(),
});

const loginAndGetCookie = async (): Promise<string> => {
  const response = await request(LOGIN_PATH);
  const [setCookie] = response.headers.getSetCookie();
  return setCookie!.split(';')[0]!;
};

const clearSessions = () =>
  new Promise<void>((resolve, reject) => {
    sessionStore.clear((error) => (error ? reject(error) : resolve()));
  });

describe('product release redirect endpoint', () => {
  beforeAll(async () => {
    server = createServer(buildApp());
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve)
    );
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('The test server has no port');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await clearSessions();
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('should answer a 302 with no-store to the public library page, without a session cookie, when the visitor is signed out', async () => {
    // When
    const response = await request(redirectPath(RELEASE_ID));

    // Then
    expect(summarize(response)).toEqual({
      status: 302,
      location: `${PUBLIC_PAGE_URL}?${RELEASE_QUERY}`,
      cacheControl: 'no-store',
      setCookie: [],
    });
  });

  it('should answer a 302 with no-store to the private library page, without renewing the session, when the user is signed in', async () => {
    // Given
    const cookie = await loginAndGetCookie();

    // When
    const response = await request(redirectPath(RELEASE_ID), { cookie });

    // Then
    expect(summarize(response)).toEqual({
      status: 302,
      location: `${PRIVATE_PAGE_URL}?${RELEASE_QUERY}`,
      cacheControl: 'no-store',
      setCookie: [],
    });
  });

  it('should forward the utm parameters and drop the other parameters of the link', async () => {
    // Given
    const query =
      '?utm_source=opencti&utm_medium=newsfeed&utm_campaign=product_releases&platform_id=9b0c7a3e&url=https://evil.example';

    // When
    const response = await request(redirectPath(RELEASE_ID, query));

    // Then
    expect(response.headers.get('location')).toBe(
      `${PUBLIC_PAGE_URL}?${RELEASE_QUERY}&utm_source=opencti&utm_medium=newsfeed&utm_campaign=product_releases`
    );
  });

  it.each([
    'https://evil.example/path',
    '../../admin?utm_source=forged#fragment',
    'x&releaseId=other',
  ])(
    'should keep the library page as destination and the id as releaseId when the id is "%s"',
    async (craftedId) => {
      // When
      const response = await request(redirectPath(craftedId));

      // Then
      const location = new URL(response.headers.get('location')!);
      expect({
        page: `${location.origin}${location.pathname}`,
        query: [...location.searchParams],
        hash: location.hash,
      }).toEqual({
        page: PUBLIC_PAGE_URL,
        query: [['releaseId', craftedId]],
        hash: '',
      });
    }
  );

  it('should answer a 429 above the limit', async () => {
    // Given
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
    const ip = newClientIp();
    for (let i = 0; i < RATE_LIMIT; i++) {
      expect((await request(redirectPath(RELEASE_ID), { ip })).status).toBe(
        302
      );
    }

    // When
    const limited = await request(redirectPath(RELEASE_ID), { ip });

    // Then
    expect(limited.status).toBe(429);
  });
});
