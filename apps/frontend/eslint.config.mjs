import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import eslintConfigPrettier from 'eslint-config-prettier';
import unicorn from 'eslint-plugin-unicorn';

const restrictedGlobalTestMocks = new Set([
  'next-intl',
  'next/navigation',
  '@/hooks/use-registered-platforms',
  '@/hooks/use-is-feature-enabled',
]);

const filigranUiImportPattern = {
  group: ['@filigran/ui', '@filigran/ui/*'],
  message: 'Import from `@filigran/design-system` or `@/components/ui/`.',
};

const deepRelativeImportRestriction = {
  selector: 'ImportDeclaration[source.value=/^(\\.\\.\\/){2,}/]',
  message: "Avoid deep relative imports. Use '@/...'.",
};

const clickableComponentNamePattern =
  '/^(?:button|Button|IconButton|MenuItem|MenuSubTrigger|TabsTrigger|NavbarItem|NavbarSubmenuItem|ButtonGroupItem|IconActionsItem|Link|SheetTrigger|Switch|AccordionTrigger|SelectTrigger|ComboboxTrigger|MenuTrigger|PopoverTrigger|DialogTrigger|DialogClose)$/';

const untaggedClickableRestriction = {
  selector: [
    'JSXOpeningElement',
    `:matches([name.name=${clickableComponentNamePattern}], [name.name='a']:has(> JSXAttribute[name.name='href']), [name.name=/^[a-z]/]:has(> JSXAttribute[name.name='onClick']), :has(> JSXAttribute[name.name='role']:matches([value.value=/^(?:button|link|menuitem|tab)$/], [value.expression.value=/^(?:button|link|menuitem|tab)$/])))`,
    ':not(:has(> JSXAttribute[name.name=/^(?:analyticsId|\\w+AnalyticsId|asChild)$/]))',
    ":not(:has(> JSXAttribute[name.name='disabled']:matches(:not([value]), [value.expression.value=true])))",
    ":not(:has(> JSXSpreadAttribute:matches([argument.callee.name='analyticsId'], [argument.left.callee.name='analyticsId'], [argument.right.callee.name='analyticsId'], [argument.consequent.callee.name='analyticsId'], [argument.alternate.callee.name='analyticsId'])))",
  ].join(''),
  message:
    "Spread analyticsId() from '@/lib/analytics/analytics.ids' on this clickable element, or pass it an analyticsId prop.",
};

const getStringLiteralValue = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  return null;
};

const localTestRulesPlugin = {
  rules: {
    'no-remock-shared-globals': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow re-mocking modules already mocked globally in setup-vitest.ts',
        },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            if (
              node.callee.type !== 'MemberExpression' ||
              node.callee.object.type !== 'Identifier' ||
              node.callee.object.name !== 'vi' ||
              node.callee.property.type !== 'Identifier' ||
              node.callee.property.name !== 'mock'
            ) {
              return;
            }

            const moduleName = getStringLiteralValue(node.arguments[0]);
            if (!moduleName || !restrictedGlobalTestMocks.has(moduleName)) {
              return;
            }

            context.report({
              node: node.arguments[0],
              message:
                "'{{moduleName}}' is already mocked in setup-vitest.ts. Reuse the shared mock and override it with vi.mocked(...) in tests.",
              data: { moduleName },
            });
          },
        };
      },
    },
  },
};

const localI18nRulesPlugin = {
  rules: {
    'no-literal-string-in-jsx': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow untranslated literal strings in JSX while allowing configured punctuation tokens.',
        },
        schema: [
          {
            type: 'object',
            properties: {
              allowedStrings: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            additionalProperties: false,
          },
        ],
      },
      create(context) {
        // Examples from config:
        // - allowedStrings: ':' | '/' | '•' | '('
        // - useful for UI separators that must not be translated.
        const allowedStrings = new Set(
          context.options[0]?.allowedStrings ?? []
        );

        const isAllowedText = (value) => {
          if (typeof value !== 'string') {
            return false;
          }

          const trimmed = value.trim();
          if (!trimmed) {
            return true;
          }

          // Example allowed directly: " - ", "/", "•", "..."
          // because these are separators with no letters/digits.
          if (!/[\p{L}\p{N}]/u.test(trimmed)) {
            return true;
          }

          return allowedStrings.has(trimmed);
        };

        const reportIfLiteralString = (node) => {
          if (
            node.type === 'Literal' &&
            typeof node.value === 'string' &&
            !isAllowedText(node.value)
          ) {
            context.report({
              node,
              message: 'Cannot have untranslated text in JSX',
            });
            return;
          }

          if (
            node.type === 'TemplateLiteral' &&
            node.expressions.length === 0
          ) {
            const templateValue = node.quasis[0]?.value?.cooked ?? '';
            if (!isAllowedText(templateValue)) {
              context.report({
                node,
                message: 'Cannot have untranslated text in JSX',
              });
            }
            return;
          }

          if (node.type === 'BinaryExpression' && node.operator === '+') {
            reportIfLiteralString(node.left);
            reportIfLiteralString(node.right);
            return;
          }

          if (node.type === 'ConditionalExpression') {
            reportIfLiteralString(node.consequent);
            reportIfLiteralString(node.alternate);
            return;
          }

          if (node.type === 'LogicalExpression') {
            reportIfLiteralString(node.left);
            reportIfLiteralString(node.right);
          }
        };

        return {
          // Example flagged: <span>Deployable</span>
          // Example ignored: <span> | </span>
          JSXText(node) {
            if (!isAllowedText(node.value)) {
              context.report({
                node,
                message: 'Cannot have untranslated text in JSX',
              });
            }
          },
          'JSXElement > JSXExpressionContainer'(node) {
            if (node.expression.type === 'JSXEmptyExpression') {
              return;
            }

            reportIfLiteralString(node.expression);
          },
        };
      },
    },
  },
};

const fixedTailwindTextColors = new Set([
  'slate',
  'gray',
  'zinc',
  'neutral',
  'stone',
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
  'black',
  'white',
]);

const tailwindOpacityPattern = /^(?:\d{1,3}|\[[^\]]+\])$/u;
const tailwindColorWithOptionalScalePattern = /^([a-z]+)(?:-(\d{1,3}))?$/u;

const isFixedTailwindTextClass = (baseClass) => {
  if (!baseClass.startsWith('text-')) {
    return false;
  }

  const textColorPart = baseClass.slice(5);
  const [colorWithScale, opacity] = textColorPart.split('/', 2);
  if (opacity && !tailwindOpacityPattern.test(opacity)) {
    return false;
  }

  const match = tailwindColorWithOptionalScalePattern.exec(colorWithScale);
  if (!match) {
    return false;
  }

  const [, colorName] = match;
  return fixedTailwindTextColors.has(colorName);
};

const isFixedTailwindBgClass = (baseClass) => {
  if (!baseClass.startsWith('bg-')) {
    return false;
  }

  const bgColorPart = baseClass.slice(3);
  const [bgColor, opacity] = bgColorPart.split('/', 2);
  if (opacity && !tailwindOpacityPattern.test(opacity)) {
    return false;
  }

  return bgColor === 'white' || bgColor === 'gray-500';
};

const containsFixedTailwindColorClass = (classNameSourceCodeValue) =>
  classNameSourceCodeValue.split(/[\s'"`]+/u).some((token) => {
    if (!token) {
      return false;
    }

    const baseClass = token.includes(':')
      ? token.slice(token.lastIndexOf(':') + 1)
      : token;
    return (
      isFixedTailwindTextClass(baseClass) || isFixedTailwindBgClass(baseClass)
    );
  });

// The legacy filigran-ui theme generated these utilities; without it they render nothing, silently.
const legacySpacingClassPattern =
  /^-?(?:(?:p[xytrblse]?|m[xytrblse]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|right|bottom|left|start|end|translate-[xy]|scroll-[mp][xytrblse]?|indent)-(?:xxs|xs|s|m|l|xl|xxl)|(?:w|h|size|min-[wh]|max-[wh]|basis)-(?:xxs|s|m|l|xxl))$/u;
const legacyTypographyClassPattern =
  /^(?:txt-[a-z0-9-]+|heading-(?:2xl|xl|lg|md|sm|xs)|header-jumbo|(?:text-)?content-body-[a-z-]+|text-header-heading-[a-z0-9]+|font-(?:title|body)|tracking-default)$/u;
const legacyColourClassPattern =
  /^(?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|from|via|to|divide|shadow|decoration|accent|caret)-(?:border|border-(?:strong|medium-strong|medium|medium-light|light|focus)|input|ring|background|foreground|primary|primary-foreground|secondary|secondary-foreground|destructive|destructive-foreground|muted|muted-foreground|popover|popover-foreground|card|card-foreground|hover|text|text-[a-z-]+|page-background|box-background|menu-active|light|(?:gray|darkblue|blue|turquoise|green|red|orange|yellow|purple|grayblue|black|white)(?:-[0-9]+)?|ai(?:-[a-z]+)?|ee(?:-[a-z-]+)?|severity(?:-[a-z]+)?|alert-[a-z]+-[a-z]+|ds-[a-z0-9-]+|entity-[a-z]+|elevation-(?:background|surface|border|bg)[a-z0-9-]*|filigran-brand-primary-transparency|filigran-ia-(?:main|secondary-transparency)|feedback-[a-z]+-secondary-transparency|entities-[a-z-]+-transparency|input-bg-[a-z]+|gradient-(?:background|layer-0-white|layer-0-layer-1|legacy-focus))(?:\/[0-9]+)?$/u;

const findLegacyThemeClass = (value) =>
  value.split(/\s+/u).find((token) => {
    const baseClass = token
      .slice(token.lastIndexOf(':') + 1)
      .replace(/^!/u, '');
    return (
      legacySpacingClassPattern.test(baseClass) ||
      legacyTypographyClassPattern.test(baseClass) ||
      legacyColourClassPattern.test(baseClass)
    );
  });

const localThemeRulesPlugin = {
  rules: {
    'no-legacy-theme-class': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow the utility classes only the removed legacy filigran-ui theme generated.',
        },
        schema: [],
      },
      create(context) {
        const report = (node, value) => {
          const legacyClass = findLegacyThemeClass(value);
          if (legacyClass) {
            context.report({
              node,
              message: `\`${legacyClass}\` comes from the removed legacy theme and renders nothing. Use the @filigran/design-system token or Tailwind's numeric class.`,
            });
          }
        };

        return {
          Literal(node) {
            if (typeof node.value === 'string') {
              report(node, node.value);
            }
          },
          TemplateElement(node) {
            report(node, node.value.cooked ?? node.value.raw);
          },
        };
      },
    },
    'no-fixed-tailwind-color': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow fixed Tailwind text colors and fixed bg-white/bg-gray-500 classes.',
        },
        schema: [],
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (
              node.name.type !== 'JSXIdentifier' ||
              node.name.name !== 'className' ||
              !node.value
            ) {
              return;
            }

            const classNameValue = context.sourceCode.getText(node.value);
            if (containsFixedTailwindColorClass(classNameValue)) {
              context.report({
                node: node.value,
                message:
                  'Use theme color tokens instead of fixed Tailwind text colors or bg-white/bg-gray-500.',
              });
            }
          },
        };
      },
    },
  },
};

// A `target` value that opens a new tab in at least one branch: `"_blank"`,
// `{external ? '_blank' : undefined}`, `{external && '_blank'}`. A value held in
// a variable (`target={target}`) is out of reach and stays on review.
const mayOpenNewTab = (node) => {
  switch (node?.type) {
    case 'Literal':
      return node.value === '_blank';
    case 'JSXExpressionContainer':
      return mayOpenNewTab(node.expression);
    case 'ConditionalExpression':
      return mayOpenNewTab(node.consequent) || mayOpenNewTab(node.alternate);
    case 'LogicalExpression':
      return mayOpenNewTab(node.left) || mayOpenNewTab(node.right);
    default:
      return false;
  }
};

const containsNewTabHint = (node, visitorKeys) => {
  if (!node || typeof node.type !== 'string') {
    return false;
  }
  if (
    node.type === 'JSXOpeningElement' &&
    node.name.type === 'JSXIdentifier' &&
    node.name.name === 'NewTabHint'
  ) {
    return true;
  }
  return (visitorKeys[node.type] ?? []).some((key) => {
    const child = node[key];
    return Array.isArray(child)
      ? child.some((item) => containsNewTabHint(item, visitorKeys))
      : containsNewTabHint(child, visitorKeys);
  });
};

const localA11yRulesPlugin = {
  rules: {
    'new-tab-link-needs-hint': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Require a <NewTabHint /> inside every element opened in a new tab with target="_blank" (WCAG 3.2.5, G201).',
        },
        schema: [],
      },
      create(context) {
        return {
          JSXAttribute(node) {
            if (
              node.name.type !== 'JSXIdentifier' ||
              node.name.name !== 'target' ||
              !mayOpenNewTab(node.value)
            ) {
              return;
            }
            const element = node.parent.parent;
            const hasHint = element.children.some((child) =>
              containsNewTabHint(child, context.sourceCode.visitorKeys)
            );
            if (!hasHint) {
              context.report({
                node,
                message:
                  'A link opened in a new tab must warn screen reader users: add `<NewTabHint />` as its last child.',
              });
            }
          },
        };
      },
    },
  },
};

const eslintConfig = [
  {
    plugins: {
      unicorn,
    },
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  eslintConfigPrettier,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'react/destructuring-assignment': ['error', 'always'],
      'react/function-component-definition': [
        'error',
        {
          namedComponents: 'arrow-function',
          unnamedComponents: 'arrow-function',
        },
      ],
      'react/no-typos': 'error',
      '@typescript-eslint/no-restricted-types': [
        'error',
        {
          types: {
            'React.FC': {
              message: 'Use a function typed with Props instead',
            },
          },
        },
      ],
      'react-hooks/rules-of-hooks': 'off',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        {
          'ts-expect-error': false,
        },
      ],
      '@typescript-eslint/no-unused-expressions': [
        'error',
        {
          allowShortCircuit: true,
          allowTernary: true,
          allowTaggedTemplates: true,
        },
      ],
      'no-console': [
        'error',
        {
          allow: ['warn', 'error'],
        },
      ],
      'no-restricted-syntax': [
        'error',
        deepRelativeImportRestriction,
        untaggedClickableRestriction,
      ],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'next-intl',
              importNames: ['useTranslations'],
              message:
                "Use useTranslate from '@/hooks/use-translate' in client code, or getTranslate from '@/hooks/get-translate' in async Server Components, so texts stay editable in context.",
            },
          ],
          patterns: [filigranUiImportPattern],
        },
      ],
    },
  },
  {
    // The editing UI must never mark its own labels as editable.
    files: [
      'src/hooks/use-translate.ts',
      'src/components/content-translation/ContentEditDialog.tsx',
      'src/components/content-translation/DraftsConfirmDialog.tsx',
      'src/components/content-translation/EditionModeBanner.tsx',
      'src/components/content-translation/ExitEditModeDialog.tsx',
      'src/components/menu/EditTranslationsButton.tsx',
      // Tests override the shared next-intl mock.
      '**/*.test.{ts,tsx}',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [filigranUiImportPattern],
        },
      ],
    },
  },

  // Default → kebab-case (utils, hooks, etc.)
  {
    files: ['**/*.{ts,tsx}'],
    ignores: ['**/components/**'],
    rules: {
      'unicorn/filename-case': ['error', { case: 'kebabCase' }],
    },
  },
  // Components → PascalCase
  {
    files: ['**/components/**/*.tsx'],
    rules: {
      'unicorn/filename-case': ['error', { case: 'pascalCase' }],
    },
  },
  {
    files: ['**/components/**/*.tsx'],
    ignores: ['**/*.test.tsx', '**/*.spec.tsx'],
    plugins: {
      'xtm-hub-i18n-rules': localI18nRulesPlugin,
    },
    rules: {
      'xtm-hub-i18n-rules/no-literal-string-in-jsx': [
        'error',
        {
          allowedStrings: [
            ' ',
            '*',
            '-',
            ':',
            '/',
            '|',
            '•',
            '·',
            '(',
            ')',
            ',',
            '.',
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', '**/*.spec.{ts,tsx}'],
    plugins: {
      'xtm-hub-theme-rules': localThemeRulesPlugin,
    },
    rules: {
      'xtm-hub-theme-rules/no-fixed-tailwind-color': 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'xtm-hub-theme-rules': localThemeRulesPlugin,
    },
    rules: {
      'xtm-hub-theme-rules/no-legacy-theme-class': 'error',
    },
  },
  {
    files: ['**/*.tsx'],
    ignores: ['**/*.test.tsx', '**/*.spec.tsx'],
    plugins: {
      'xtm-hub-a11y-rules': localA11yRulesPlugin,
    },
    rules: {
      'xtm-hub-a11y-rules/new-tab-link-needs-hint': 'error',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    plugins: {
      'xtm-hub-test-rules': localTestRulesPlugin,
    },
    rules: {
      'no-restricted-syntax': ['error', deepRelativeImportRestriction],
      'xtm-hub-test-rules/no-remock-shared-globals': 'error',
    },
  },

  {
    files: ['scripts/**/*.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      'graphql/generated.ts',
      'graphql/mocks.ts',
    ],
  },
  {
    settings: {
      // Fix for ESLint 10+: eslint-plugin-react uses context.getFilename() (legacy API)
      // which was removed in ESLint 10 flat config. Declaring the version explicitly
      // prevents the plugin from trying to auto-detect it and failing.
      react: { version: '19' },
    },
  },
];

export default eslintConfig;
