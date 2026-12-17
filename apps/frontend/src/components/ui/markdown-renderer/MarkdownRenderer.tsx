'use client';

import { Separator } from '@/components/ui/separator';
import {
  analyticsId,
  type AnalyticsElementId,
} from '@/lib/analytics/analytics.ids';
import { cn } from '@/lib/utils';
import { Text } from '@filigran/design-system';
import MDEditor from '@uiw/react-md-editor';
import type * as React from 'react';
import { useMemo } from 'react';
import rehypeSanitize, {
  defaultSchema,
  type Options as SanitizeSchema,
} from 'rehype-sanitize';

export interface MarkdownRendererProps {
  source: string;
  className?: string;
  linkAnalyticsId: AnalyticsElementId;
  // Rewrites the href of every link written in the markdown
  transformLinkHref?: (href: string) => string;
  interactive?: boolean;
  linkClassName?: string;
}

type MarkdownPreviewProps = React.ComponentProps<typeof MDEditor.Markdown>;
type MarkdownComponents = NonNullable<MarkdownPreviewProps['components']>;
type MarkdownRewrite = NonNullable<MarkdownPreviewProps['rehypeRewrite']>;
type HastNode = Parameters<MarkdownRewrite>[0];
type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
type ElementProps<Tag extends keyof React.JSX.IntrinsicElements> =
  React.ComponentProps<Tag> & { node?: unknown };

const HEADING_VARIANTS = {
  h1: 'title-lg',
  h2: 'title-md',
  h3: 'title-sm',
  h4: 'title-xs',
  h5: 'title-xs',
  h6: 'title-xs',
} as const satisfies Record<HeadingTag, string>;

const HEADING_TAG = /^h[1-6]$/;
const TABLE_CELL_CLASSES = 'border border-elevation-subtle px-3 py-2 text-left';

// An attribute comment can set className as one string, which the default
// pattern checks as a whole: the class must be a single language token, or an
// author could smuggle utility classes past the sanitiser.
const SANITIZE_SCHEMA: SanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-\S+$/]],
  },
};

const REHYPE_PLUGINS: MarkdownPreviewProps['rehypePlugins'] = [
  [rehypeSanitize, SANITIZE_SCHEMA],
];

// The parser prepends a hash anchor to every heading with an id, which would
// otherwise show as an empty link next to the title. Only that generated anchor
// is aria-hidden, so an author link opening the heading stays.
const dropHeadingAnchor: MarkdownRewrite = (node) => {
  if (node.type !== 'element' || !HEADING_TAG.test(node.tagName)) {
    return;
  }
  const [firstChild] = node.children;
  if (
    firstChild?.type === 'element' &&
    firstChild.tagName === 'a' &&
    firstChild.properties?.ariaHidden === 'true'
  ) {
    node.children = node.children.slice(1);
  }
};

const EMPTIABLE_TAGS = new Set([
  'a',
  'li',
  'ul',
  'ol',
  'blockquote',
  'p',
  'em',
  'strong',
  'del',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
]);

// Drops the images, then the blocks they leave empty, which would still cost a gap.
const dropImages = (node: HastNode): void => {
  if (!('children' in node)) {
    return;
  }
  node.children.forEach(dropImages);
  node.children = node.children.filter(
    (child) =>
      !(
        child.type === 'element' &&
        (child.tagName === 'img' ||
          (EMPTIABLE_TAGS.has(child.tagName) &&
            child.children.every(
              (grandChild) =>
                grandChild.type === 'text' && grandChild.value.trim() === ''
            )))
      )
  );
};

const dropImagesPlugin = () => dropImages;

const REHYPE_PLUGINS_WITHOUT_IMAGES: MarkdownPreviewProps['rehypePlugins'] = [
  ...(REHYPE_PLUGINS ?? []),
  dropImagesPlugin,
];

const createPlainHeading = (tag: HeadingTag) => {
  const MarkdownPlainHeading = ({
    node: _node,
    children,
    ...props
  }: ElementProps<HeadingTag>) => (
    <Text
      as="p"
      variant="content-base-bold"
      {...props}>
      {children}
    </Text>
  );
  MarkdownPlainHeading.displayName = `MarkdownPlainHeading(${tag})`;
  return MarkdownPlainHeading;
};

const PLAIN_HEADING_COMPONENTS: MarkdownComponents = {
  h1: createPlainHeading('h1'),
  h2: createPlainHeading('h2'),
  h3: createPlainHeading('h3'),
  h4: createPlainHeading('h4'),
  h5: createPlainHeading('h5'),
  h6: createPlainHeading('h6'),
};

const createHeading = (tag: HeadingTag) => {
  const MarkdownHeading = ({
    node: _node,
    children,
    ...props
  }: ElementProps<HeadingTag>) => (
    <Text
      as={tag}
      variant={HEADING_VARIANTS[tag]}
      {...props}>
      {children}
    </Text>
  );
  MarkdownHeading.displayName = `MarkdownHeading(${tag})`;
  return MarkdownHeading;
};

const MarkdownLink = ({
  node: _node,
  children,
  ...props
}: ElementProps<'a'>) => (
  <Text
    as="a"
    variant="content-base-link"
    {...props}>
    {children}
  </Text>
);

const MARKDOWN_COMPONENTS: MarkdownComponents = {
  h1: createHeading('h1'),
  h2: createHeading('h2'),
  h3: createHeading('h3'),
  h4: createHeading('h4'),
  h5: createHeading('h5'),
  h6: createHeading('h6'),
  p: ({ node: _node, children, ...props }: ElementProps<'p'>) => (
    <Text
      variant="content-base"
      {...props}>
      {children}
    </Text>
  ),
  ul: ({ node: _node, className, ...props }: ElementProps<'ul'>) => (
    <ul
      className={cn('flex list-disc flex-col gap-1 pl-6', className)}
      {...props}
    />
  ),
  ol: ({ node: _node, className, ...props }: ElementProps<'ol'>) => (
    <ol
      className={cn('flex list-decimal flex-col gap-1 pl-6', className)}
      {...props}
    />
  ),
  li: ({ node: _node, children, className, ...props }: ElementProps<'li'>) => (
    <Text
      as="li"
      variant="content-base"
      className={cn(
        '[&>*+:is(p,ul,ol,pre,blockquote,table,div,details)]:mt-2 [&.task-list-item]:list-none',
        className
      )}
      {...props}>
      {children}
    </Text>
  ),
  blockquote: ({
    node: _node,
    className,
    ...props
  }: ElementProps<'blockquote'>) => (
    <blockquote
      className={cn(
        'flex flex-col gap-2 border-l-4 border-elevation-subtle pl-4 text-default-secondary',
        className
      )}
      {...props}
    />
  ),
  code: ({
    node: _node,
    children,
    className,
    ...props
  }: ElementProps<'code'>) => (
    <Text
      variant="content-code"
      className={cn('rounded-sm bg-elevation-highlight px-1', className)}
      {...props}>
      {children}
    </Text>
  ),
  pre: ({ node: _node, className, ...props }: ElementProps<'pre'>) => (
    <pre
      className={cn(
        'overflow-x-auto rounded-sm bg-elevation-highlight p-4 [&>code]:bg-transparent [&>code]:p-0',
        className
      )}
      {...props}
    />
  ),
  hr: ({ node: _node, ...props }: ElementProps<'hr'>) => (
    <Separator
      decorative={false}
      {...props}
    />
  ),
  table: ({ node: _node, className, ...props }: ElementProps<'table'>) => (
    <table
      className={cn('w-full border-collapse', className)}
      {...props}
    />
  ),
  th: ({ node: _node, children, className, ...props }: ElementProps<'th'>) => (
    <Text
      as="th"
      variant="content-base-bold"
      className={cn(TABLE_CELL_CLASSES, 'bg-elevation-highlight', className)}
      {...props}>
      {children}
    </Text>
  ),
  td: ({ node: _node, children, className, ...props }: ElementProps<'td'>) => (
    <Text
      as="td"
      variant="content-base"
      className={cn(TABLE_CELL_CLASSES, className)}
      {...props}>
      {children}
    </Text>
  ),
};

const MarkdownRenderer = ({
  source,
  className,
  linkAnalyticsId,
  transformLinkHref,
  interactive = true,
  linkClassName,
}: MarkdownRendererProps) => {
  // A new link component on every render would remount each link
  const components = useMemo<MarkdownComponents>(
    () => ({
      ...MARKDOWN_COMPONENTS,
      a: interactive
        ? ({ href, ...props }: ElementProps<'a'>) => (
            <MarkdownLink
              {...props}
              className={cn(props.className, linkClassName)}
              {...analyticsId(linkAnalyticsId)}
              href={href && transformLinkHref ? transformLinkHref(href) : href}
            />
          )
        : ({ node: _node, children }: ElementProps<'a'>) => <>{children}</>,
      ...(interactive ? {} : PLAIN_HEADING_COMPONENTS),
    }),
    [interactive, linkAnalyticsId, linkClassName, transformLinkHref]
  );

  return (
    <MDEditor.Markdown
      source={source}
      prefixCls=""
      className={cn(
        'flex flex-col gap-3 break-words [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-sm [&>a]:self-start [&>img]:self-start',
        className
      )}
      disableCopy
      rehypePlugins={
        interactive ? REHYPE_PLUGINS : REHYPE_PLUGINS_WITHOUT_IMAGES
      }
      rehypeRewrite={dropHeadingAnchor}
      components={components}
    />
  );
};

export { MarkdownRenderer };
