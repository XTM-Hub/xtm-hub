import fs from 'node:fs';
import path from 'node:path';

const generatedPath = path.resolve('graphql/generated.ts');

if (!fs.existsSync(generatedPath)) {
  process.exit(0);
}

const generatedContent = fs.readFileSync(generatedPath, 'utf8');
// The plugin imports GraphQLClient as a value: keep it a type import, so that the generated file never loads
// graphql-request, and expose the headers type the hooks use.
const withTypeImports = generatedContent.replace(
  /^import \{ GraphQLClient \} from 'graphql-request';$/m,
  'import type { GraphQLClient, RequestOptions } from "graphql-request";\n' +
    'type GraphQLClientRequestHeaders = RequestOptions["requestHeaders"];'
);

// graphql-request 7 has no `dist/types.dom`: the hooks take the global DOM RequestInit, as before.
const withoutDomImport = withTypeImports.replace(
  /^import \{ RequestInit \} from 'graphql-request\/dist\/types\.dom';\n/m,
  ''
);

// The plugin types the document as TypedDocumentString<unknown, unknown>, so request() would resolve to unknown.
const withHeaderFix = withoutDomImport.replace(
  /client\.request\(\{\s*document: query,\s*variables,\s*requestHeaders\s*\}\)/,
  'client.request<TData, TVariables>({\n' +
    '    document: query as TypedDocumentString<TData, TVariables>,\n' +
    '    variables,\n' +
    '    requestHeaders\n' +
    '  } as unknown as RequestOptions<TVariables, TData>)'
);

// Make reruns idempotent by removing previous injected getRootKey lines.
const withoutPreviousRootKeys = withHeaderFix.replace(
  /^\w+\.getRootKey\s*=\s*\(\)\s*=>\s*\[[^\]]*\]\s+as\s+const;\s*$/gm,
  ''
);

// Add hook.getRootKey() next to each generated hook.getKey().
// Example:
// useUseCasesListQuery.getKey = (variables) => ['UseCasesList', variables];
// useUseCasesListQuery.getRootKey = () => ['UseCasesList'] as const;
// Also handles the no-variable ternary form codegen emits when Variables = never:
// useEpicCountPerTimelineQueryQuery.getKey = (variables?) => variables === undefined ? ['EpicCountPerTimelineQuery'] : ['EpicCountPerTimelineQuery', variables];
// useEpicCountPerTimelineQueryQuery.getRootKey = () => ['EpicCountPerTimelineQuery'] as const;
const normalizedWithRootKeys = withoutPreviousRootKeys.replace(
  /^(\w+)(\.getKey\s*=\s*[^']*'([\w.]+)'[^;]*);\s*$/gm,
  (_match, hookName, getKeyExpr, rootKeyExpr) =>
    `${hookName}${getKeyExpr};\n${hookName}.getRootKey = () => ['${rootKeyExpr}'] as const;`
);

fs.writeFileSync(generatedPath, normalizedWithRootKeys);
