import path from 'node:path';

const MODULES = 'src/modules/';

const TABLE_OWNERS = {
  'role-portal': [
    'CapabilityPortal',
    'RolePortal',
    'RolePortal_CapabilityPortal',
    'User_RolePortal',
    'SSOGroup_RolePortal',
  ],
  'security-management': [
    'UserOrganization_Capability',
    'Subscription_Capability',
    'Service_Capability',
    'UserService_Capability',
    'Generic_Service_Capability',
  ],
  document: ['Document', 'Document_Children', 'Document_Metadata'],
  'use-case': ['UseCase', 'Object_UseCase'],
  'solution-category': ['SolutionCategory', 'Object_SolutionCategory'],
  'organization-management': [
    'Organization',
    'User',
    'User_Organization',
    'User_Organization_Pending',
    'User_TransferRequest',
  ],
  registration: ['PlatformConfiguration', 'PlatformAssertionJti'],
  service: [
    'ServiceInstance',
    'ServiceDefinition',
    'Service_Link',
    'SEO_ServiceInstance',
  ],
  subscription: ['Subscription'],
  'user-service': ['User_Service'],
  telemetry: ['OneClickDeployment'],
  deployment: [
    'DeploymentRequest',
    'DeploymentRequestQuota',
    'ServiceGroup',
    'ServiceGroup_User',
    'Competitor',
  ],
  'api-token': ['ApiToken'],
  'content-translation': ['ContentTranslation', 'ContentTranslationDraft'],
  'manage-product-version': ['ProductVersion'],
  'news-feed': [
    'NewsFeedItem',
    'NewsFeedItemMetadata',
    'ProvisionedNewsFeedItem',
  ],
  'feature-voting': [
    'VotingRound',
    'VotableFeature',
    'VotableFeature_UseCase',
    'FeatureVote',
  ],
  'shareable-resource': [
    'Manifest',
    'Manifest_Document',
    'ManifestRebuildQueue',
  ],
  'product-release': ['ProductRelease', 'ProductReleaseSection'],
  'xtm-platform-roadmap': ['Epic'],
};

const OWNER_BY_TABLE = Object.fromEntries(
  Object.entries(TABLE_OWNERS).flatMap(([module, tables]) =>
    tables.map((table) => [table, `${MODULES}${module}/`])
  )
);

const RAW_METHODS = new Set([
  'raw',
  'dbRaw',
  'whereRaw',
  'joinRaw',
  'havingRaw',
  'selectRaw',
  'orderByRaw',
]);

const RAW_QUERY_ROOT = /\b(?:FROM|INTO|UPDATE)\s+"?([A-Za-z_]+)"?/gi;

const calleeName = ({ callee }) =>
  callee.type === 'Identifier' ? callee.name : callee.property?.name;

const staticText = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node?.type === 'TemplateLiteral') {
    return node.quasis.map((quasi) => quasi.value.raw).join(' ');
  }
  return null;
};

export default {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const file = path
      .relative(context.cwd, context.filename)
      .split(path.sep)
      .join('/');

    const check = (node, table) => {
      const owner = OWNER_BY_TABLE[table];
      if (!owner) {
        context.report({
          node,
          message: `Table "${table}" has no owner in eslint-rules/table-owner.mjs.`,
        });
      } else if (!file.startsWith(owner)) {
        context.report({
          node,
          message: `Table "${table}" can only be queried in ${owner}.`,
        });
      } else if (!file.endsWith('.domain.ts')) {
        context.report({
          node,
          message: `Table "${table}" can only be queried in a .domain.ts file.`,
        });
      }
    };

    return {
      CallExpression(node) {
        const name = calleeName(node);
        const [first] = node.arguments;
        const isRoot =
          (node.callee.type === 'Identifier' && name === 'db') ||
          (node.callee.type === 'MemberExpression' && name === 'from');
        if (isRoot) {
          const text = first?.type === 'Literal' ? staticText(first) : null;
          if (text) check(first, text.split(/\s+as\s+/i)[0]);
          return;
        }
        if (RAW_METHODS.has(name)) {
          const sql = staticText(first);
          if (!sql) return;
          for (const [, table] of sql.matchAll(RAW_QUERY_ROOT)) {
            if (OWNER_BY_TABLE[table]) check(first, table);
          }
        }
      },
    };
  },
};
