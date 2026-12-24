import config from 'config';
import { Express, Request, RequestHandler, Response } from 'express';
import { ServiceDefinitionIdentifier } from '../../../__generated__/resolvers-types';
import { NewsFeedRedirectHelper } from '../../../modules/news-feed/news-feed-redirect.helper';
import { PRODUCT_RELEASE_REDIRECT_PATH } from '../../../modules/product-release/product-release.const';
import { XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID } from '../../../portal.const';
import { productReleaseRedirectRateLimiter } from '../../../utils/rate-limit.util';
import { buildServiceLink } from '../../mail-service';

const PUBLIC_LIBRARY_PATH = '/cybersecurity-solutions/xtm-platform-releases';

const buildLibraryUrl = (isSignedIn: boolean): URL => {
  if (isSignedIn) {
    return new URL(
      buildServiceLink({
        serviceDefinitionIdentifier:
          ServiceDefinitionIdentifier.XtmPlatformReleases,
        serviceInstanceId: XTM_PLATFORM_RELEASES_SERVICE_INSTANCE_ID,
      })
    );
  }
  return new URL(
    `${config.get<string>('base_url_front')}${PUBLIC_LIBRARY_PATH}`
  );
};

export const ProductReleaseRedirectEndpoint = {
  redirect: (req: Request, res: Response): void => {
    const url = buildLibraryUrl(Boolean(req.session?.user));
    url.searchParams.set('releaseId', String(req.params.releaseId));
    res.setHeader('Cache-Control', 'no-store');
    res.redirect(
      302,
      NewsFeedRedirectHelper.appendUtmParams(url.toString(), req.query)
    );
  },
};

export const productReleaseRedirectEndpoint = (
  app: Express,
  readOnlySessionMiddleware: RequestHandler
) => {
  app.get(
    `${PRODUCT_RELEASE_REDIRECT_PATH}/:releaseId`,
    productReleaseRedirectRateLimiter,
    readOnlySessionMiddleware,
    ProductReleaseRedirectEndpoint.redirect
  );
};
