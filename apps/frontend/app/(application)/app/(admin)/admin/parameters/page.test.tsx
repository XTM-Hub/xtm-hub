import testRender from '@/utils/test/test-render';
import { PortalCapability } from '@graphql/generated';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Page from './page';

const ADMIN_USER = { capabilities: [{ name: PortalCapability.Bypass }] };
const STANDARD_USER = { capabilities: [] };

describe('Admin parameters page', () => {
  it('should show the platform parameters to an administrator', () => {
    // Given / When
    testRender(<Page />, { me: ADMIN_USER });

    // Then
    expect(
      screen.getByRole('heading', { name: 'MenuLinks.Parameters' })
    ).toBeInTheDocument();
  });

  it('should give the page a single h1 and no skipped heading level', () => {
    // Given / When
    testRender(<Page />, { me: ADMIN_USER });

    // Then
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const levels = screen
      .getAllByRole('heading')
      .map((heading) => Number(heading.tagName.slice(1)));
    levels.forEach((level, index) => {
      if (index > 0) {
        expect(level - levels[index - 1]).toBeLessThanOrEqual(1);
      }
    });
  });

  it('should tell a standard user that they are not authorized instead of showing the parameters', () => {
    // Given / When
    testRender(<Page />, { me: STANDARD_USER });

    // Then
    expect(screen.getByText('Error.YouAreNotAuthorized')).toBeInTheDocument();
    expect(screen.queryByText('Parameters.Version')).not.toBeInTheDocument();
  });
});
