import express from 'express';

import type { DeploymentRequestDataLoaders } from '../modules/deployment/deployment.dataloader';
import type { DocumentDataLoaders } from '../modules/document/document.dataloader';
import type { FeatureVotingDataLoaders } from '../modules/feature-voting/feature-voting.dataloader';
import type { NewsFeedDataLoaders } from '../modules/news-feed/news-feed.dataloader';
import type { OrganizationDataLoaders } from '../modules/organization-management/organization/organization.dataloader';
import type { ProductReleaseDataLoaders } from '../modules/product-release/product-release.dataloader';
import type { RegistrationDataLoaders } from '../modules/registration/registration.dataloader';
import type { ServiceInstanceDataLoaders } from '../modules/service/instance/service-instance.dataloader';
import type { SubscriptionDataLoaders } from '../modules/subscription/subscription.dataloader';
import type { PlatformPrincipal } from '../security/guarded/principal';
import { UserLoadUserBy } from './user';

export type PortalDataLoaders = {
  deploymentRequest: DeploymentRequestDataLoaders;
  document: DocumentDataLoaders;
  featureVoting: FeatureVotingDataLoaders;
  newsFeed: NewsFeedDataLoaders;
  organization: OrganizationDataLoaders;
  productRelease: ProductReleaseDataLoaders;
  registration: RegistrationDataLoaders;
  serviceInstance: ServiceInstanceDataLoaders;
  subscription: SubscriptionDataLoaders;
};

export interface PortalContext {
  user: UserLoadUserBy;
  referer?: string;
  req: express.Request;
  res: express.Response;
  dataLoaders: PortalDataLoaders;
  platformCaller?: PlatformPrincipal;
}
