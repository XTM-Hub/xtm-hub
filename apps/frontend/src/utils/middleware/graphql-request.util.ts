import { NextRequest, NextResponse } from 'next/server';

export const GRAPHQL_API = '/graphql-api';
export const GRAPHQL_SSE = '/graphql-sse';
export const SERVER_HTTP_API =
  process.env.SERVER_HTTP_API ?? 'http://localhost:4002';
const MANIFEST_PATH = /^\/[^/]+\/[^/]+\/[^/]+\/manifests(?:\/|$)/;
const VERSIONS_MATRIX_PATH = /^\/[^/]+\/versions-matrix(?:\/|$)/;
const NEWS_FEED_REDIRECT_PATH = /^\/redirect\/news-feed\/[^/]+\/?$/;
const PRODUCT_RELEASE_REDIRECT_PATH =
  /^\/redirect\/xtm_platform_releases\/[^/]+\/?$/;
const NEWS_FEED_BLOGPOST_SYNC_PATH = /^\/webhooks\/news-feed\/blogposts\/?$/;
const PRODUCT_RELEASE_IMAGE_PATH = /^\/productRelease\/images\/[^/]+\/?$/;

export const manageRequest = async (request: NextRequest) => {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith(GRAPHQL_API)) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + GRAPHQL_API + search, request.url)
    );
  }
  if (pathname.startsWith(GRAPHQL_SSE)) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + GRAPHQL_SSE + search, request.url)
    );
  }

  if (pathname.startsWith('/auth')) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }

  if (pathname.startsWith('/document')) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  if (pathname.startsWith('/user/picture')) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  if (PRODUCT_RELEASE_IMAGE_PATH.test(pathname)) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  if (MANIFEST_PATH.test(pathname)) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  if (VERSIONS_MATRIX_PATH.test(pathname)) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  // Public routes, answered by the backend with a 302 (relayed untouched, no login, no session)
  if (
    NEWS_FEED_REDIRECT_PATH.test(pathname) ||
    PRODUCT_RELEASE_REDIRECT_PATH.test(pathname)
  ) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  // Webhook called by n8n, answered by the backend (token in the x-xtm-hub-token header, no login, no session)
  if (NEWS_FEED_BLOGPOST_SYNC_PATH.test(pathname)) {
    return NextResponse.rewrite(
      new URL(SERVER_HTTP_API + pathname + search, request.url)
    );
  }
  return undefined;
};
