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
  telemetry: ['OneClickDeployment', 'PlatformMetadata'],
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
  'product-release': [
    'ProductRelease',
    'ProductReleaseSection',
    'ProductReleaseSection_ProductVersion',
    'ProductReleaseSection_Epic',
    'ProductRelease_Document',
    'ProductReleaseSection_Document',
  ],
  'saas-manager-instance': ['SaasManagerInstance'],
  'xtm-platform-roadmap': ['Epic'],
};

const NON_MODULE_OWNERS = { sessions: 'src/stores/' };

const OWNER_BY_TABLE = Object.fromEntries(
  Object.entries(TABLE_OWNERS)
    .flatMap(([module, tables]) =>
      tables.map((table) => [table, `${MODULES}${module}/`])
    )
    .concat(Object.entries(NON_MODULE_OWNERS))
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

const RAW_QUERY_ROOT = /(?<!DISTINCT\s+)\b(?:FROM|INTO|UPDATE)\s+"([^"]+)"/gi;

const NON_QUERY_FROM = /\b(?:EXTRACT|TRIM|SUBSTRING|OVERLAY)\s*\([^)]*\)/gi;

const ROOT_FUNCTIONS = new Set(['db', 'database']);

const calleeName = ({ callee }) =>
  callee.type === 'Identifier' ? callee.name : callee.property?.name;

const classPropertyText = (context, node) => {
  const classBody = context.sourceCode
    .getAncestors(node)
    .findLast((ancestor) => ancestor.type === 'ClassBody');
  const property = classBody?.body.find(
    (member) =>
      member.type === 'PropertyDefinition' &&
      member.key.name === node.property.name
  );
  return typeof property?.value?.value === 'string'
    ? property.value.value
    : null;
};

const constantText = (context, node) => {
  if (
    node?.type === 'MemberExpression' &&
    node.object.type === 'ThisExpression'
  ) {
    return classPropertyText(context, node);
  }
  if (node?.type !== 'Identifier') return null;
  let scope = context.sourceCode.getScope(node);
  while (scope) {
    const variable = scope.set.get(node.name);
    if (variable) {
      const [definition] = variable.defs;
      const init = definition?.node?.init;
      return definition?.parent?.kind === 'const' &&
        init?.type === 'Literal' &&
        typeof init.value === 'string'
        ? init.value
        : null;
    }
    scope = scope.upper;
  }
  return null;
};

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
      } else if (owner.startsWith(MODULES) && !file.endsWith('.domain.ts')) {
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
        const isQueryFrom =
          node.callee.type === 'MemberExpression' &&
          name === 'from' &&
          !/^[A-Z]/.test(node.callee.object.name ?? '');
        const isRoot =
          (node.callee.type === 'Identifier' && ROOT_FUNCTIONS.has(name)) ||
          isQueryFrom;
        if (isRoot) {
          const text =
            first?.type === 'Literal'
              ? staticText(first)
              : constantText(context, first);
          if (text) check(first, text.split(/\s+as\s+/i)[0]);
          return;
        }
        if (RAW_METHODS.has(name)) {
          const sql = staticText(first) ?? constantText(context, first);
          if (!sql) return;
          const query = sql.replace(NON_QUERY_FROM, '');
          for (const [, table] of query.matchAll(RAW_QUERY_ROOT)) {
            check(first, table);
          }
        }
      },
    };
  },
};
