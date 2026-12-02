import { beforeEach, describe, expect, it } from 'vitest';
import { NEWS_FEED_CREATION_DATE_ORDERING } from './knexfile';
import {
  CompetitorOrdering,
  DeploymentRequestOrdering,
  DocumentOrdering,
  EpicOrdering,
  OrderingMode,
  OrganizationOrdering,
  ServiceInstanceOrdering,
  SolutionCategoryOrdering,
  SubscriptionOrdering,
  UseCaseOrdering,
  UserOrdering,
  UserServiceOrdering,
} from './src/__generated__/resolvers-types';
import { requestContext } from './src/context/request.context';
import { CompetitorDomain } from './src/modules/deployment/competitor/competitor.domain';
import { DeploymentRequestDomain } from './src/modules/deployment/deployment.domain';
import { DocumentDomain } from './src/modules/document/domain/document.domain';
import { NewsFeedDomain } from './src/modules/news-feed/news-feed.domain';
import { OrganizationDomain } from './src/modules/organization-management/organization/organization.domain';
import { UserDomain } from './src/modules/organization-management/user/user-domain/user.domain';
import { UserOrganizationPendingDomain } from './src/modules/organization-management/user/user-pending/user-organization-pending.domain';
import { ServiceInstanceDomain } from './src/modules/service/instance/service-instance.domain';
import { solutionCategoryDomain } from './src/modules/solution-category/solution-category.domain';
import { SubscriptionDomain } from './src/modules/subscription/subscription.domain';
import { useCaseDomain } from './src/modules/use-case/use-case.domain';
import { UserServiceDomain } from './src/modules/user-service/user-service.domain';
import { EpicDomain } from './src/modules/xtm-platform-roadmap/epic.domain';
import {
  requestContextAdminSecondOrga,
  TEST_SUBSCRIPTIONS,
} from './tests/tests.const';

// The ordering tests of knexfile.test.ts read the SQL of a bare `database(type)`: nothing there ties a column such as
// `CancellationUser.email` to the join the real query makes. Here each ordering runs through the loader that serves it,
// and PostgreSQL parses the whole query, so a join or an alias that a loader drops fails the ordering that needs it.
// No row is needed: a column that the query does not define is an error whatever the table holds.
interface OrderedLoad {
  loader: string;
  orderBy: string;
  load: () => Promise<unknown>;
}

const orderedLoads = <T extends string>(
  loader: string,
  orderings: readonly T[],
  load: (orderBy: T) => Promise<unknown>
): OrderedLoad[] =>
  orderings.map((orderBy) => ({
    loader,
    orderBy,
    load: () => load(orderBy),
  }));

const PAGE = { first: 1, orderMode: OrderingMode.Asc };
const SUBSCRIPTION_ID = TEST_SUBSCRIPTIONS.FILIGRAN_COMMUNITY.ID;

const LOADS: OrderedLoad[] = [
  ...orderedLoads(
    'SubscriptionDomain.loadSubscriptions',
    Object.values(SubscriptionOrdering),
    (orderBy) => SubscriptionDomain.loadSubscriptions({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'DeploymentRequestDomain.loadDeploymentRequests',
    Object.values(DeploymentRequestOrdering),
    (orderBy) =>
      DeploymentRequestDomain.loadDeploymentRequests({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'UserDomain.loadUserConnection',
    Object.values(UserOrdering),
    (orderBy) => UserDomain.loadUserConnection({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'UserOrganizationPendingDomain.loadPendingUsers',
    Object.values(UserOrdering),
    (orderBy) =>
      UserOrganizationPendingDomain.loadPendingUsers({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'UserServiceDomain.loadUserServiceBySubscription',
    [
      UserServiceOrdering.FirstName,
      UserServiceOrdering.LastName,
      UserServiceOrdering.Email,
    ],
    (orderBy) =>
      UserServiceDomain.loadUserServiceBySubscription(
        { ...PAGE, orderBy },
        SUBSCRIPTION_ID
      )
  ),
  ...orderedLoads(
    'DocumentDomain.loadDocuments',
    // The download number is refused: no column of the query serves it
    Object.values(DocumentOrdering).filter(
      (orderBy) => orderBy !== DocumentOrdering.DownloadNumber
    ),
    (orderBy) => DocumentDomain.loadDocuments({ ...PAGE, orderBy }, {})
  ),
  ...orderedLoads(
    'DocumentDomain.loadPaginatedSeoDocumentsByServiceSlug',
    Object.values(DocumentOrdering).filter(
      (orderBy) => orderBy !== DocumentOrdering.DownloadNumber
    ),
    (orderBy) =>
      DocumentDomain.loadPaginatedSeoDocumentsByServiceSlug('x', 'x', {
        ...PAGE,
        orderBy,
      })
  ),
  ...orderedLoads(
    'ServiceInstanceDomain.loadServiceInstances',
    Object.values(ServiceInstanceOrdering),
    (orderBy) =>
      ServiceInstanceDomain.loadServiceInstances({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'CompetitorDomain.loadCompetitors',
    Object.values(CompetitorOrdering),
    (orderBy) => CompetitorDomain.loadCompetitors({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'EpicDomain.loadEpics',
    Object.values(EpicOrdering),
    (orderBy) =>
      EpicDomain.loadEpics({ ...PAGE, orderBy }, { includeInactive: true })
  ),
  ...orderedLoads(
    'OrganizationDomain.loadOrganizations',
    Object.values(OrganizationOrdering),
    (orderBy) => OrganizationDomain.loadOrganizations({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'solutionCategoryDomain.loadSolutionCategories',
    Object.values(SolutionCategoryOrdering),
    (orderBy) =>
      solutionCategoryDomain.loadSolutionCategories({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'useCaseDomain.loadUseCases',
    Object.values(UseCaseOrdering),
    (orderBy) => useCaseDomain.loadUseCases({ ...PAGE, orderBy })
  ),
  ...orderedLoads(
    'NewsFeedDomain.loadPaginatedNewsFeedItems',
    [NEWS_FEED_CREATION_DATE_ORDERING],
    () => NewsFeedDomain.loadPaginatedNewsFeedItems({ first: 1 })
  ),
];

describe('ordering through the domain loaders', () => {
  beforeEach(() => {
    requestContext.set(requestContextAdminSecondOrga);
  });

  it.each(LOADS)(
    'should let PostgreSQL run $loader ordered by $orderBy',
    async ({ load }) => {
      // Given / When
      const result = load();

      // Then
      await expect(result).resolves.toHaveProperty('edges');
    }
  );
});
