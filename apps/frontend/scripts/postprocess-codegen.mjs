import fs from 'node:fs';
import path from 'node:path';

const generatedPath = path.resolve('graphql/generated.ts');

if (!fs.existsSync(generatedPath)) {
  process.exit(0);
}

const generatedContent = fs.readFileSync(generatedPath, 'utf8');

// A pattern that no longer matches means the plugin output changed: fail the codegen run instead of shipping a file
// without the fix (a silent `replace` would leave the hooks typed `unknown`).
const replaceOrThrow = (content, pattern, replacement, label) => {
  if (!pattern.test(content)) {
    throw new Error(
      `postprocess-codegen: "${label}" no longer matches the generated output, update scripts/postprocess-codegen.mjs`
    );
  }
  return content.replace(pattern, replacement);
};

// The plugin imports GraphQLClient as a value: keep it a type import, so that the generated file never loads
// graphql-request, and expose the headers type the hooks use.
const withTypeImports = replaceOrThrow(
  generatedContent,
  /^import \{ GraphQLClient \} from 'graphql-request';$/m,
  'import type { GraphQLClient, RequestOptions } from "graphql-request";\n' +
    'type GraphQLClientRequestHeaders = RequestOptions["requestHeaders"];',
  'GraphQLClient import'
);

// graphql-request 7 has no `dist/types.dom`: the hooks take the global DOM RequestInit, as before. Optional: a plugin
// that stops emitting this import needs no fix.
const withoutDomImport = withTypeImports.replace(
  /^import \{ RequestInit \} from 'graphql-request\/dist\/types\.dom';\n/m,
  ''
);

// The plugin types the document as TypedDocumentString<unknown, unknown>, so request() would resolve to unknown.
// The outer cast is needed because graphql-request 7 makes `variables` of RequestOptions a conditional type on
// TVariables, which a generic fetcher cannot satisfy.
const withHeaderFix = replaceOrThrow(
  withoutDomImport,
  /client\.request\(\{\s*document: query,\s*variables,\s*requestHeaders\s*\}\)/,
  'client.request<TData, TVariables>({\n' +
    '    document: query as TypedDocumentString<TData, TVariables>,\n' +
    '    variables,\n' +
    '    requestHeaders\n' +
    '  } as unknown as RequestOptions<TVariables, TData>)',
  'client.request call'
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
