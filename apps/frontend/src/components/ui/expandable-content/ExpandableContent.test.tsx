import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExpandableContent } from './ExpandableContent';

const TITLE = 'Release notes';
const BODY = 'The whole content';

describe('ExpandableContent', () => {
  it('should show the title in a heading of the requested level, h3 by default', () => {
    // When
    testRender(<ExpandableContent title={TITLE}>{BODY}</ExpandableContent>);

    // Then
    expect(
      screen.getByRole('heading', { level: 3, name: TITLE })
    ).toBeVisible();
  });

  it('should use the heading level given', () => {
    // When
    testRender(
      <ExpandableContent
        title={TITLE}
        level="h2">
        {BODY}
      </ExpandableContent>
    );

    // Then
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });

  it('should show the meta and the actions next to the title', () => {
    // When
    testRender(
      <ExpandableContent
        title={TITLE}
        meta={<span>Draft</span>}
        actions={<button type="button">Update</button>}>
        {BODY}
      </ExpandableContent>
    );

    // Then
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update' })).toBeInTheDocument();
  });

  it('should cut the content at four lines and make it inert while collapsed', () => {
    // When
    testRender(<ExpandableContent title={TITLE}>{BODY}</ExpandableContent>);

    // Then
    const region = screen.getByText(BODY).closest('[id]');
    expect(region).toHaveClass('max-h-[4lh]', 'overflow-hidden');
    expect(region).toHaveAttribute('inert');
    expect(
      screen.getByRole('button', { name: `SeeMore ${TITLE}` })
    ).toHaveAttribute('aria-expanded', 'false');
  });

  it('should link the toggle to the content region', () => {
    // When
    testRender(<ExpandableContent title={TITLE}>{BODY}</ExpandableContent>);

    // Then
    const region = screen.getByText(BODY).closest('[id]');
    expect(screen.getByRole('button')).toHaveAttribute(
      'aria-controls',
      region?.id
    );
  });

  it('should show the whole content and "See less" once expanded', async () => {
    // Given
    const { user } = testRender(
      <ExpandableContent title={TITLE}>{BODY}</ExpandableContent>
    );

    // When
    await user.click(screen.getByRole('button', { name: `SeeMore ${TITLE}` }));

    // Then
    const region = screen.getByText(BODY).closest('[id]');
    expect(region).not.toHaveClass('max-h-[4lh]');
    expect(region).not.toHaveAttribute('inert');
    expect(
      screen.getByRole('button', { name: `SeeLess ${TITLE}` })
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('should be expanded at mount when defaultExpanded is set', () => {
    // When
    testRender(
      <ExpandableContent
        title={TITLE}
        defaultExpanded>
        {BODY}
      </ExpandableContent>
    );

    // Then
    expect(
      screen.getByRole('button', { name: `SeeLess ${TITLE}` })
    ).toBeVisible();
  });

  it('should give the expanded state to a content function', async () => {
    // Given
    const { user } = testRender(
      <ExpandableContent title={TITLE}>
        {({ expanded }) => (expanded ? 'open content' : 'closed content')}
      </ExpandableContent>
    );
    expect(screen.getByText('closed content')).toBeInTheDocument();

    // When
    await user.click(screen.getByRole('button'));

    // Then
    expect(screen.getByText('open content')).toBeInTheDocument();
  });

  it('should move the focus to the toggle when it collapses with the focus inside the content', async () => {
    // Given
    const { user } = testRender(
      <ExpandableContent
        title={TITLE}
        defaultExpanded>
        <button type="button">Inside</button>
      </ExpandableContent>
    );
    screen.getByRole('button', { name: 'Inside' }).focus();
    const toggle = screen.getByRole('button', { name: `SeeLess ${TITLE}` });

    // When
    await user.click(toggle);

    // Then
    expect(toggle).toHaveFocus();
  });

  it('should carry the analytics id of the toggle', () => {
    // When
    testRender(
      <ExpandableContent
        title={TITLE}
        toggleAnalyticsId="release_item_toggle">
        {BODY}
      </ExpandableContent>
    );

    // Then
    expect(screen.getByRole('button')).toHaveAttribute(
      'data-analytics-id',
      'release_item_toggle'
    );
  });

  it('should name the toggle after its action and the title', () => {
    // When
    testRender(<ExpandableContent title={TITLE}>{BODY}</ExpandableContent>);

    // Then
    expect(screen.getByRole('button')).toHaveAccessibleName(`SeeMore ${TITLE}`);
  });
});
