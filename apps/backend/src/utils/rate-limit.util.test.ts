import express, {
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import rateLimit, { type Options } from 'express-rate-limit';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  requestContext,
  type RequestContext,
} from '../context/request.context';
import { MANIFEST_ERRORS } from '../server/endpoints/manifest/manifest-endpoint.errors';
import { logApp } from './app-logger.util';
import { parseTrustProxy } from './config-validation.util';
import { ErrorCode } from './error/error.code';
import {
  API_TOKEN_RATE_LIMIT,
  buildApiTokenRateLimiterOptions,
  buildDocumentDownloadIpRateLimiterOptions,
  buildDocumentDownloadUserRateLimiterOptions,
  buildGraphqlAnonymousRateLimiterOptions,
  buildGraphqlUserRateLimiterOptions,
  buildManifestRateLimiterOptions,
  buildProductVersionRateLimiterOptions,
  buildRateLimiterOptions,
  buildVerificationEmailIpRateLimiterOptions,
  buildVerificationEmailSubjectRateLimiterOptions,
  createFailureThrottle,
  createGraphqlValidationErrorThrottleMiddleware,
  createKeyRateLimiter,
  graphqlClientKey,
  isGraphqlValidationError,
  isPrivateIp,
  recordGraphqlValidationErrors,
  throttledSecondsOf,
} from './rate-limit.util';

const CLIENT_A = '198.51.100.20';
const CLIENT_B = '198.51.100.21';
const FORGED_IP = '203.0.113.7';
const OTHER_FORGED_IP = '203.0.113.8';

const buildIpLimiter = () =>
  rateLimit(
    buildRateLimiterOptions({
      windowMs: 60 * 1000,
      limit: 1,
      logLabel: 'Test',
      sendRateLimitError: (res) => {
        res.status(429).end();
      },
    })
  );

// The /auth limiter relies on the express-rate-limit default key.
const buildDefaultKeyLimiter = () =>
  rateLimit({ windowMs: 60 * 1000, limit: 1 });

const startServer = async (
  limiter: RequestHandler,
  ...before: RequestHandler[]
) => {
  const app = express();
  // Same value the API gets from TRUST_PROXY=1.
  app.set('trust proxy', parseTrustProxy('1'));
  app.get('/limited', ...before, limiter, (_req, res) => {
    res.status(204).end();
  });
  const server = app.listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}/limited` };
};

const getStatus = async (url: string, forwardedFor: string) =>
  (await fetch(url, { headers: { 'x-forwarded-for': forwardedFor } })).status;

describe.each([
  ['buildRateLimiterOptions', buildIpLimiter],
  ['the default key generator', buildDefaultKeyLimiter],
])(
  'ip rate limiting behind one trusted proxy with %s',
  (_description, buildLimiter: () => RequestHandler) => {
    let server: Server | undefined;
    let url: string;

    beforeEach(async () => {
      vi.restoreAllMocks();
      vi.spyOn(logApp, 'warn').mockImplementation(() => {});
      ({ server, url } = await startServer(buildLimiter()));
    });

    afterEach(async () => {
      await new Promise((resolve) => server?.close(resolve));
    });

    it('should share one bucket when only the forged left-hand entries differ', async () => {
      // Given
      const firstForwardedFor = `${FORGED_IP}, ${CLIENT_A}`;
      const secondForwardedFor = `${OTHER_FORGED_IP}, ${CLIENT_A}`;

      // When
      const statuses = [
        await getStatus(url, firstForwardedFor),
        await getStatus(url, secondForwardedFor),
      ];

      // Then
      expect(statuses).toEqual([204, 429]);
    });

    it('should give each client its own bucket when their rightmost entries differ', async () => {
      // Given
      const clients = [CLIENT_A, CLIENT_B, CLIENT_A] as const;

      // When
      const statuses = [
        await getStatus(url, clients[0]),
        await getStatus(url, clients[1]),
        await getStatus(url, clients[2]),
      ];

      // Then
      expect(statuses).toEqual([204, 204, 429]);
    });
  }
);

// Only the default key generator runs the X-Forwarded-For validation: with a
// custom keyGenerator this test would pass whatever the trust proxy value.
describe('ip rate limiting validation with the default key generator', () => {
  let server: Server | undefined;
  let url: string;

  beforeEach(async () => {
    vi.restoreAllMocks();
    ({ server, url } = await startServer(buildDefaultKeyLimiter()));
  });

  afterEach(async () => {
    await new Promise((resolve) => server?.close(resolve));
  });

  it('should raise no express-rate-limit validation error when X-Forwarded-For is set', async () => {
    // Given
    const consoleError = vi.spyOn(console, 'error');

    // When
    await getStatus(url, `${FORGED_IP}, ${CLIENT_A}`);

    // Then
    expect(consoleError).not.toHaveBeenCalled();
  });
});

describe('isPrivateIp', () => {
  it.each`
    ip                      | expected
    ${'10.1.2.3'}           | ${true}
    ${'172.20.0.4'}         | ${true}
    ${'192.168.1.10'}       | ${true}
    ${'127.0.0.1'}          | ${true}
    ${'100.64.3.2'}         | ${true}
    ${'::1'}                | ${true}
    ${'fd00::12'}           | ${true}
    ${'::ffff:10.0.0.5'}    | ${true}
    ${undefined}            | ${true}
    ${'203.0.113.7'}        | ${false}
    ${'172.32.0.1'}         | ${false}
    ${'::ffff:203.0.113.7'} | ${false}
    ${'2001:db8::1'}        | ${false}
    ${'not-an-ip'}          | ${false}
  `(
    'should tell that $ip is private: $expected',
    ({ ip, expected }: { ip: string | undefined; expected: boolean }) => {
      // When
      const result = isPrivateIp(ip);

      // Then
      expect(result).toBe(expected);
    }
  );
});

describe('createKeyRateLimiter', () => {
  it('should refuse a key over the limit and keep the other keys apart', async () => {
    // Given
    const limiter = createKeyRateLimiter({ windowMs: 60 * 1000, limit: 2 });
    await limiter.tryConsumeForIp(CLIENT_A, 'a');
    await limiter.tryConsumeForIp(CLIENT_A, 'a');

    // When
    const third = await limiter.tryConsumeForIp(CLIENT_A, 'a');
    const other = await limiter.tryConsumeForIp(CLIENT_A, 'b');

    // Then
    expect(third).toBe(false);
    expect(other).toBe(true);
  });

  it('should allow a key again once reset', async () => {
    // Given
    const limiter = createKeyRateLimiter({ windowMs: 60 * 1000, limit: 1 });
    await limiter.tryConsumeForIp(CLIENT_A, 'a');
    await limiter.reset();

    // When
    const result = await limiter.tryConsumeForIp(CLIENT_A, 'a');

    // Then
    expect(result).toBe(true);
  });
});

describe('createKeyRateLimiter.consumeOrThrow', () => {
  it('should throw TOO_MANY_REQUESTS once the key is over the limit', async () => {
    // Given
    const limiter = createKeyRateLimiter({ windowMs: 60 * 1000, limit: 1 });
    await limiter.consumeOrThrow('a');

    // When
    const call = limiter.consumeOrThrow('a');

    // Then
    await expect(call).rejects.toThrow(ErrorCode.TooManyRequests);
  });
});

describe('createKeyRateLimiter.tryConsumeForIp', () => {
  it.each`
    description                                    | firstIp          | secondIp          | expected
    ${'the same key twice from one address'}       | ${'203.0.113.7'} | ${'203.0.113.7'}  | ${false}
    ${'the same key from two addresses'}           | ${'203.0.113.7'} | ${'198.51.100.2'} | ${true}
    ${'the same key twice from a private address'} | ${'10.0.3.12'}   | ${'10.0.3.12'}    | ${true}
  `(
    'should allow $description: $expected',
    async ({
      firstIp,
      secondIp,
      expected,
    }: {
      firstIp: string;
      secondIp: string;
      expected: boolean;
    }) => {
      // Given
      const limiter = createKeyRateLimiter({ windowMs: 60 * 1000, limit: 1 });
      await limiter.tryConsumeForIp(firstIp, 'document-1');

      // When
      const result = await limiter.tryConsumeForIp(secondIp, 'document-1');

      // Then
      expect(result).toBe(expected);
    }
  );
});

describe('buildRateLimiterOptions.skip', () => {
  const buildRequest = (ip: string, path = '/limited') =>
    ({ ip, path }) as unknown as Request;

  it.each`
    description                               | config                     | ip               | expected
    ${'nothing by default'}                   | ${{}}                      | ${'10.0.3.12'}   | ${false}
    ${'a private address with skipPrivateIp'} | ${{ skipPrivateIp: true }} | ${'10.0.3.12'}   | ${true}
    ${'a public address with skipPrivateIp'}  | ${{ skipPrivateIp: true }} | ${'203.0.113.7'} | ${false}
    ${'what the given skip leaves out'}       | ${{ skip: () => true }}    | ${'203.0.113.7'} | ${true}
  `(
    'should skip $description: $expected',
    async ({
      config,
      ip,
      expected,
    }: {
      config: { skipPrivateIp?: boolean; skip?: () => boolean };
      ip: string;
      expected: boolean;
    }) => {
      // Given
      const options = buildRateLimiterOptions({
        windowMs: 60 * 1000,
        limit: 1,
        logLabel: 'Test',
        ...config,
      });

      // When
      const skipped = await options.skip!(buildRequest(ip), {} as Response);

      // Then
      expect(skipped).toBe(expected);
    }
  );
});

// region Limiters

const PUBLIC_IP = '203.0.113.7';
const SESSION_USER_ID = 'c9e8fee1-8cb4-4fff-b335-5ea350615df4';
const PLATFORM_ID = 'c9e8fee1-8cb4-4fff-b335-5ea350615df4';
const USER_TOKEN = 'b6a1d0c2-3f4e-4a5b-9c8d-7e6f5a4b3c2d';
const OTHER_USER_TOKEN = '0f1e2d3c-4b5a-4968-8776-655443322110';
const IDP_SUBJECT = 'auth0|unverified-user';

const buildMockRequest = ({
  ip = PUBLIC_IP,
  method = 'GET',
  headers = {},
  sessionUserId,
  unverifiedIdpSubject,
}: {
  ip?: string;
  method?: string;
  headers?: Record<string, string>;
  sessionUserId?: string;
  unverifiedIdpSubject?: string;
}) => {
  const lowerCaseHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value])
  );
  return {
    ip,
    method,
    path: '/limited',
    headers: lowerCaseHeaders,
    header: (name: string) => lowerCaseHeaders[name.toLowerCase()],
    session: {
      ...(sessionUserId ? { user: { id: sessionUserId } } : {}),
      unverifiedIdpSubject,
    },
  } as unknown as Request;
};

/**
 * Runs the limiter in Express with a limit of one, so that express-rate-limit calls the handler with its resolved
 * options, and returns the answers to two requests from one public address.
 */
const sendTwiceOverLimit = async (
  options: Partial<Options>,
  ...before: RequestHandler[]
) => {
  const { server, url } = await startServer(
    rateLimit({ ...options, limit: 1 }),
    ...before
  );
  try {
    const send = () =>
      fetch(url, { headers: { 'x-forwarded-for': PUBLIC_IP } });
    const allowed = await send();
    const limited = await send();
    return { allowed, limited, send };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
};

describe('buildGraphqlUserRateLimiterOptions', () => {
  it('should key the limiter by the signed-in user, whatever the address', async () => {
    // Given
    const keyGenerator = buildGraphqlUserRateLimiterOptions().keyGenerator!;

    // When
    const first = await keyGenerator(
      buildMockRequest({ sessionUserId: SESSION_USER_ID, ip: PUBLIC_IP }),
      {} as Response
    );
    const second = await keyGenerator(
      buildMockRequest({ sessionUserId: SESSION_USER_ID, ip: CLIENT_A }),
      {} as Response
    );

    // Then
    expect(first).toBe(`user:${SESSION_USER_ID}`);
    expect(second).toBe(first);
  });

  it.each`
    description               | request                                                                    | expected
    ${'a signed-in request'}  | ${buildMockRequest({ sessionUserId: SESSION_USER_ID })}                    | ${false}
    ${'an anonymous request'} | ${buildMockRequest({})}                                                    | ${true}
    ${'a preflight request'}  | ${buildMockRequest({ sessionUserId: SESSION_USER_ID, method: 'OPTIONS' })} | ${true}
  `(
    'should skip $description: $expected',
    async ({ request, expected }: { request: Request; expected: boolean }) => {
      // When
      const skipped = await buildGraphqlUserRateLimiterOptions().skip!(
        request,
        {} as Response
      );

      // Then
      expect(skipped).toBe(expected);
    }
  );
});

describe('buildGraphqlAnonymousRateLimiterOptions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
  });

  it.each`
    description                                      | request                                                 | expected
    ${'an anonymous request from a public address'}  | ${buildMockRequest({})}                                 | ${false}
    ${'a signed-in request'}                         | ${buildMockRequest({ sessionUserId: SESSION_USER_ID })} | ${true}
    ${'the server rendering from a private address'} | ${buildMockRequest({ ip: '10.0.3.12' })}                | ${true}
    ${'a preflight request'}                         | ${buildMockRequest({ method: 'OPTIONS' })}              | ${true}
  `(
    'should skip $description: $expected',
    async ({ request, expected }: { request: Request; expected: boolean }) => {
      // When
      const skipped = await buildGraphqlAnonymousRateLimiterOptions().skip!(
        request,
        {} as Response
      );

      // Then
      expect(skipped).toBe(expected);
    }
  );

  it('should answer a GraphQL error with the TOO_MANY_REQUESTS code once over the limit', async () => {
    // When
    const { allowed, limited } = await sendTwiceOverLimit(
      buildGraphqlAnonymousRateLimiterOptions()
    );

    // Then
    expect(allowed.status).toBe(204);
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({
      errors: [
        {
          message: 'TOO_MANY_REQUESTS',
          extensions: { code: 'TOO_MANY_REQUESTS' },
        },
      ],
    });
  });
});

describe('buildGraphqlUserRateLimiterOptions for an API token request', () => {
  const API_TOKEN_USER_ID = 'token-user-1';
  // A Bearer token leaves the session empty: its user only reaches the request context
  const apiTokenContext = {
    apiToken: { userId: API_TOKEN_USER_ID },
  } as unknown as RequestContext;
  const withApiToken = <T>(callback: () => T): T =>
    requestContext.run(apiTokenContext, callback);

  it('should key the user limiter by the token user, whatever the address', async () => {
    // Given
    const keyGenerator = buildGraphqlUserRateLimiterOptions().keyGenerator!;

    // When
    const keys = await withApiToken(() =>
      Promise.all(
        [PUBLIC_IP, CLIENT_A].map((ip) =>
          keyGenerator(buildMockRequest({ ip }), {} as Response)
        )
      )
    );

    // Then
    expect(keys).toEqual([
      `user:${API_TOKEN_USER_ID}`,
      `user:${API_TOKEN_USER_ID}`,
    ]);
  });

  it('should count the request in the user limiter and leave the anonymous one', async () => {
    // When
    const [userLimiterSkips, anonymousLimiterSkips] = await withApiToken(() =>
      Promise.all([
        buildGraphqlUserRateLimiterOptions().skip!(
          buildMockRequest({}),
          {} as Response
        ),
        buildGraphqlAnonymousRateLimiterOptions().skip!(
          buildMockRequest({}),
          {} as Response
        ),
      ])
    );

    // Then
    expect(userLimiterSkips).toBe(false);
    expect(anonymousLimiterSkips).toBe(true);
  });
});

describe('buildDocumentDownloadUserRateLimiterOptions', () => {
  const platformRequest = (userToken: string, ip = PUBLIC_IP) =>
    buildMockRequest({
      ip,
      headers: {
        'XTM-Hub-Platform-Id': PLATFORM_ID,
        'XTM-Hub-User-Platform-Token': userToken,
      },
    });

  const keyOf = async (req: Request) =>
    buildDocumentDownloadUserRateLimiterOptions().keyGenerator!(
      req,
      {} as Response
    );

  it('should key a Hub session by its user', async () => {
    // When
    const key = await keyOf(buildMockRequest({ sessionUserId: 'user-1' }));

    // Then
    expect(key).toBe('user:user-1');
  });

  it('should give each user of one platform its own key, without the raw token', async () => {
    // When
    const first = await keyOf(platformRequest(USER_TOKEN));
    const second = await keyOf(platformRequest(OTHER_USER_TOKEN));

    // Then
    expect(first).not.toBe(second);
    expect(first).toMatch(/^platform-user:/);
    expect(first).not.toContain(USER_TOKEN);
  });

  it('should keep the key of a platform user when the platform id header changes', async () => {
    // Given: the header is not checked for an old OpenCTI that sends no platform token
    const withPlatformId = (platformId: string) =>
      buildMockRequest({
        headers: {
          'XTM-Hub-Platform-Id': platformId,
          'XTM-Hub-User-Platform-Token': USER_TOKEN,
        },
      });

    // When
    const first = await keyOf(withPlatformId(PLATFORM_ID));
    const second = await keyOf(withPlatformId('another-platform-id'));

    // Then
    expect(second).toBe(first);
  });

  it('should keep the key of a platform user when the address changes', async () => {
    // When
    const first = await keyOf(platformRequest(USER_TOKEN, PUBLIC_IP));
    const second = await keyOf(platformRequest(USER_TOKEN, CLIENT_A));

    // Then
    expect(second).toBe(first);
  });

  it('should key an anonymous caller by its address', async () => {
    // When
    const key = await keyOf(buildMockRequest({}));

    // Then
    expect(key).toBe(`ip:${PUBLIC_IP}`);
  });
});

describe('buildDocumentDownloadIpRateLimiterOptions', () => {
  it.each`
    ip             | expected
    ${PUBLIC_IP}   | ${false}
    ${'10.0.3.12'} | ${true}
  `(
    'should skip the address $ip: $expected',
    async ({ ip, expected }: { ip: string; expected: boolean }) => {
      // When
      const skipped = await buildDocumentDownloadIpRateLimiterOptions().skip!(
        buildMockRequest({ ip }),
        {} as Response
      );

      // Then
      expect(skipped).toBe(expected);
    }
  );
});

describe('buildVerificationEmailSubjectRateLimiterOptions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
  });

  it('should share one bucket per refused account whatever the IP', async () => {
    // Given
    const keyGenerator =
      buildVerificationEmailSubjectRateLimiterOptions().keyGenerator!;

    // When
    const first = await keyGenerator(
      buildMockRequest({ ip: CLIENT_A, unverifiedIdpSubject: IDP_SUBJECT }),
      {} as Response
    );
    const second = await keyGenerator(
      buildMockRequest({ ip: CLIENT_B, unverifiedIdpSubject: IDP_SUBJECT }),
      {} as Response
    );

    // Then
    expect(first).toBe(second);
  });

  it.each([
    ['without a refused account in the session', undefined, true],
    ['with a refused account in the session', IDP_SUBJECT, false],
  ])(
    'should skip the limiter %s: %s',
    async (_description, unverifiedIdpSubject, expected) => {
      // When
      const skipped = await buildVerificationEmailSubjectRateLimiterOptions()
        .skip!(buildMockRequest({ unverifiedIdpSubject }), {} as Response);

      // Then
      expect(skipped).toBe(expected);
    }
  );

  it.each([
    ['refused account', buildVerificationEmailSubjectRateLimiterOptions],
    ['IP', buildVerificationEmailIpRateLimiterOptions],
  ])(
    'should answer the error contract when the %s limit is reached',
    async (_description, buildOptions) => {
      // Given
      const withRefusedAccount: RequestHandler = (req, _res, next) => {
        Object.assign(req, {
          session: { unverifiedIdpSubject: IDP_SUBJECT },
        });
        next();
      };

      // When
      const { limited } = await sendTwiceOverLimit(
        buildOptions(),
        withRefusedAccount
      );

      // Then
      expect(limited.status).toBe(429);
      expect(await limited.json()).toEqual({ error: 'TOO_MANY_REQUESTS' });
    }
  );
});

describe('buildManifestRateLimiterOptions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('should key the limiter by IP only, ignoring the User-Agent', async () => {
    // Given
    const keyGenerator = buildManifestRateLimiterOptions().keyGenerator!;

    // When
    const first = await keyGenerator(
      buildMockRequest({ headers: { 'user-agent': 'agent-a' } }),
      {} as Response
    );
    const second = await keyGenerator(
      buildMockRequest({ headers: { 'user-agent': 'agent-b' } }),
      {} as Response
    );

    // Then
    expect(first).toBe(second);
  });

  it('should answer a body matching the error contract when the limit is reached', async () => {
    // Given
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);

    // When
    const { limited } = await sendTwiceOverLimit(
      buildManifestRateLimiterOptions()
    );

    // Then
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({
      code: 429,
      message: MANIFEST_ERRORS.TooManyRequests.message,
    });
  });

  it('should log a warning on the first rejection only, within the throttling interval', async () => {
    // Given
    const warn = vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
    const options = buildManifestRateLimiterOptions();
    const { server, url } = await startServer(
      rateLimit({ ...options, limit: 1 })
    );

    // When
    try {
      await getStatus(url, PUBLIC_IP);
      await getStatus(url, PUBLIC_IP);
      await getStatus(url, PUBLIC_IP);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }

    // Then
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('buildProductVersionRateLimiterOptions', () => {
  it('should answer a body matching the error contract when the limit is reached', async () => {
    // Given
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);

    // When
    const { limited } = await sendTwiceOverLimit(
      buildProductVersionRateLimiterOptions()
    );

    // Then
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({
      code: 429,
      message: 'Too many requests, please try again later',
    });
  });
});

// endregion

// region API token budget and validation error throttle

const TOKEN_ID = 'token-1';
const OTHER_TOKEN_ID = 'token-2';
const withApiTokenId = <T>(id: string, callback: () => T): T =>
  requestContext.run(
    { apiToken: { id, userId: SESSION_USER_ID } } as unknown as RequestContext,
    callback
  );

describe('buildApiTokenRateLimiterOptions', () => {
  it('should key the budget by the token, whoever owns it and wherever it comes from', async () => {
    // Given
    const keyGenerator = buildApiTokenRateLimiterOptions().keyGenerator!;

    // When
    const keys = await Promise.all(
      [TOKEN_ID, OTHER_TOKEN_ID].map((id) =>
        withApiTokenId(id, () =>
          keyGenerator(buildMockRequest({ ip: PUBLIC_IP }), {} as Response)
        )
      )
    );

    // Then
    expect(keys).toEqual([
      `api-token:${TOKEN_ID}`,
      `api-token:${OTHER_TOKEN_ID}`,
    ]);
  });

  it('should leave a request without a token to the other limiters', async () => {
    // When
    const skipped = await buildApiTokenRateLimiterOptions().skip!(
      buildMockRequest({ sessionUserId: SESSION_USER_ID }),
      {} as Response
    );

    // Then
    expect(skipped).toBe(true);
  });

  it('should refuse the token once its budget is spent, with the API token error body', async () => {
    // Given
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
    const { server, url } = await startServer(
      rateLimit({ ...buildApiTokenRateLimiterOptions(), limit: 1 }),
      (_req, _res, next) =>
        requestContext.run(
          {
            apiToken: { id: TOKEN_ID, userId: SESSION_USER_ID },
          } as unknown as RequestContext,
          next
        )
    );

    try {
      // When
      const allowed = await fetch(url, {
        headers: { 'x-forwarded-for': PUBLIC_IP },
      });
      const limited = await fetch(url, {
        headers: { 'x-forwarded-for': CLIENT_B },
      });

      // Then
      expect(allowed.status).toBe(204);
      expect(limited.status).toBe(429);
      expect(await limited.json()).toEqual({
        errors: [
          {
            message: 'TOO_MANY_REQUESTS',
            extensions: { code: 'TOO_MANY_REQUESTS' },
          },
        ],
      });
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('should hold a budget of 300 requests a minute for a token', () => {
    expect(buildApiTokenRateLimiterOptions()).toMatchObject({
      limit: API_TOKEN_RATE_LIMIT,
      windowMs: 60 * 1000,
    });
    expect(API_TOKEN_RATE_LIMIT).toBe(300);
  });
});

describe('isGraphqlValidationError', () => {
  it.each`
    description                               | error                                                                                   | expected
    ${'an unknown field'}                     | ${{ message: 'Cannot query field', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }} | ${true}
    ${'a document that does not parse'}       | ${{ message: 'Syntax Error', extensions: { code: 'GRAPHQL_PARSE_FAILED' } }}            | ${true}
    ${'a variable of the wrong type'}         | ${{ message: 'Variable $id', extensions: { code: 'BAD_USER_INPUT' } }}                  | ${true}
    ${'a malformed identifier in a resolver'} | ${{ message: 'INVALID_IDENTIFIER', extensions: { code: 'BAD_REQUEST' } }}               | ${true}
    ${'a value the database refused'}         | ${{ message: 'INVALID_INPUT', extensions: { code: 'BAD_REQUEST' } }}                    | ${true}
    ${'a rule of the business'}               | ${{ message: 'INVALID_EMAIL', extensions: { code: 'BAD_REQUEST' } }}                    | ${false}
    ${'an access denial'}                     | ${{ message: 'FORBIDDEN_ACCESS', extensions: { code: 'FORBIDDEN_ACCESS' } }}            | ${false}
    ${'an unknown error'}                     | ${{ message: 'UNKNOWN_ERROR', extensions: { code: 'UNKNOWN_ERROR' } }}                  | ${false}
  `('should answer $expected for $description', ({ error, expected }) => {
    expect(isGraphqlValidationError(error)).toBe(expected);
  });
});

describe('graphqlClientKey', () => {
  it('should prefer the token, then the user, then the public IP', () => {
    // When
    const keys = [
      withApiTokenId(TOKEN_ID, () =>
        graphqlClientKey(buildMockRequest({ sessionUserId: SESSION_USER_ID }))
      ),
      graphqlClientKey(buildMockRequest({ sessionUserId: SESSION_USER_ID })),
      graphqlClientKey(buildMockRequest({ ip: PUBLIC_IP })),
    ];

    // Then
    expect(keys).toEqual([
      `api-token:${TOKEN_ID}`,
      `user:${SESSION_USER_ID}`,
      expect.stringContaining(`ip:${PUBLIC_IP}`),
    ]);
  });

  it('should have no key for an anonymous caller on a private address, which tells visitors apart no better', () => {
    expect(
      graphqlClientKey(buildMockRequest({ ip: '10.0.3.12' }))
    ).toBeUndefined();
  });
});

describe('createFailureThrottle', () => {
  it('should refuse a key once it holds the limit of failures, and only that key', async () => {
    // Given
    const throttle = createFailureThrottle({ windowMs: 60 * 1000, limit: 2 });

    // When
    const crossed = [
      await throttle.recordFailure('a'),
      await throttle.recordFailure('a'),
      await throttle.recordFailure('a'),
    ];

    // Then
    expect(crossed).toEqual([false, true, false]);
    expect(await throttle.retryAfterSeconds('a')).toBeGreaterThan(0);
    expect(await throttle.retryAfterSeconds('b')).toBe(0);
  });

  it('should not refuse a key that stays under the limit', async () => {
    // Given
    const throttle = createFailureThrottle({ windowMs: 60 * 1000, limit: 3 });

    // When
    await throttle.recordFailure('a');
    await throttle.recordFailure('a');

    // Then
    expect(await throttle.retryAfterSeconds('a')).toBe(0);
  });

  it('should let the key call again once reset', async () => {
    // Given
    const throttle = createFailureThrottle({ windowMs: 60 * 1000, limit: 1 });
    await throttle.recordFailure('a');

    // When
    await throttle.reset();

    // Then
    expect(await throttle.retryAfterSeconds('a')).toBe(0);
  });

  describe('when the window has ended', () => {
    const WINDOW_MS = 1000;

    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should refuse the key for the time left of the window, rounded up', async () => {
      // Given a key at the limit
      const throttle = createFailureThrottle({ windowMs: WINDOW_MS, limit: 1 });
      await throttle.recordFailure('a');

      // When
      await vi.advanceTimersByTimeAsync(WINDOW_MS - 400);

      // Then
      expect(await throttle.retryAfterSeconds('a')).toBe(1);
    });

    it('should let the key call again although the store still holds its entry', async () => {
      // Given a key at the limit, whose entry the store keeps until its maps rotate
      const throttle = createFailureThrottle({ windowMs: WINDOW_MS, limit: 1 });
      await throttle.recordFailure('a');

      // When the window ends, as the store has rotated its maps once
      await vi.advanceTimersByTimeAsync(WINDOW_MS + 500);

      // Then
      expect(await throttle.retryAfterSeconds('a')).toBe(0);
    });

    it('should start a new window with the next failure', async () => {
      // Given a key at the limit whose window has ended
      const throttle = createFailureThrottle({ windowMs: WINDOW_MS, limit: 1 });
      await throttle.recordFailure('a');
      await vi.advanceTimersByTimeAsync(WINDOW_MS + 500);

      // When
      const crossed = await throttle.recordFailure('a');

      // Then
      expect(crossed).toBe(true);
      expect(await throttle.retryAfterSeconds('a')).toBeGreaterThan(0);
    });
  });
});

describe('the validation error throttle of GraphQL', () => {
  const VALIDATION_ERROR = {
    message: 'Cannot query field',
    extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
  };
  const BUSINESS_ERROR = {
    message: 'INVALID_EMAIL',
    extensions: { code: 'BAD_REQUEST' },
  };
  let throttle = createFailureThrottle({ windowMs: 60 * 1000, limit: 2 });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(logApp, 'warn').mockImplementation(() => undefined);
    throttle = createFailureThrottle({ windowMs: 60 * 1000, limit: 2 });
  });

  // Answers the seconds the middleware marked the request with, as the plugin of Apollo reads them
  const markedSecondsProbe: RequestHandler = (req, res) => {
    res.json({ seconds: throttledSecondsOf(req) });
  };
  const markedSeconds = async (url: string, forwardedFor: string) =>
    (
      (await (
        await fetch(url, { headers: { 'x-forwarded-for': forwardedFor } })
      ).json()) as { seconds: number }
    ).seconds;

  // The recorded client is the one of the request, like Apollo does once it has answered
  const recordFor = async (ip: string, errors: GraphqlTestError[]) =>
    recordGraphqlValidationErrors(buildMockRequest({ ip }), errors, throttle);
  type GraphqlTestError = typeof VALIDATION_ERROR;

  it('should mark the requests of a client that sent too many malformed operations, and let them through', async () => {
    // Given
    const { server, url } = await startServer(
      markedSecondsProbe,
      createGraphqlValidationErrorThrottleMiddleware(throttle)
    );
    try {
      await recordFor(PUBLIC_IP, [VALIDATION_ERROR]);
      await recordFor(PUBLIC_IP, [VALIDATION_ERROR]);

      // When
      const marked = await markedSeconds(url, PUBLIC_IP);
      const other = await markedSeconds(url, CLIENT_B);

      // Then
      expect(marked).toBeGreaterThan(0);
      expect(other).toBe(0);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('should count a request once, whatever its number of errors', async () => {
    // Given
    const { server, url } = await startServer(
      markedSecondsProbe,
      createGraphqlValidationErrorThrottleMiddleware(throttle)
    );
    try {
      // When
      await recordFor(PUBLIC_IP, [
        VALIDATION_ERROR,
        VALIDATION_ERROR,
        VALIDATION_ERROR,
      ]);

      // Then
      expect(await markedSeconds(url, PUBLIC_IP)).toBe(0);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('should not count the errors of a rule of the business', async () => {
    // Given
    const { server, url } = await startServer(
      markedSecondsProbe,
      createGraphqlValidationErrorThrottleMiddleware(throttle)
    );
    try {
      // When
      await recordFor(PUBLIC_IP, [BUSINESS_ERROR]);
      await recordFor(PUBLIC_IP, [BUSINESS_ERROR]);
      await recordFor(PUBLIC_IP, [BUSINESS_ERROR]);

      // Then
      expect(await markedSeconds(url, PUBLIC_IP)).toBe(0);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('should never throttle an anonymous caller on a private address', async () => {
    // Given
    const { server, url } = await startServer(
      markedSecondsProbe,
      createGraphqlValidationErrorThrottleMiddleware(throttle)
    );
    try {
      // When
      await recordFor('10.0.3.12', [VALIDATION_ERROR]);
      await recordFor('10.0.3.12', [VALIDATION_ERROR]);
      await recordFor('10.0.3.12', [VALIDATION_ERROR]);

      // Then
      expect(await markedSeconds(url, '10.0.3.12')).toBe(0);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('should log once, without the address, when a client reaches the limit', async () => {
    // Given
    const warn = vi.spyOn(logApp, 'warn');

    // When
    await recordFor(PUBLIC_IP, [VALIDATION_ERROR]);
    await recordFor(PUBLIC_IP, [VALIDATION_ERROR]);
    await recordFor(PUBLIC_IP, [VALIDATION_ERROR]);

    // Then
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(PUBLIC_IP);
  });

  it('should throttle a token and a user on their own, not by the address', async () => {
    // Given
    const record = (req: Request) =>
      recordGraphqlValidationErrors(req, [VALIDATION_ERROR], throttle);
    const userRequest = (ip: string) =>
      buildMockRequest({ sessionUserId: SESSION_USER_ID, ip });

    // When
    await record(userRequest(PUBLIC_IP));
    await record(userRequest(CLIENT_B));

    // Then
    expect(
      await throttle.retryAfterSeconds(`user:${SESSION_USER_ID}`)
    ).toBeGreaterThan(0);
    await withApiTokenId(TOKEN_ID, async () => {
      expect(await throttle.retryAfterSeconds(`api-token:${TOKEN_ID}`)).toBe(0);
    });
  });
});

// endregion
