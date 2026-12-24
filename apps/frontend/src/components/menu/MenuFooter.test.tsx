import { MenuFooter } from '@/components/menu/MenuFooter';
import {
  mockTranslations,
  translateWithValues,
} from '@/utils/test/mock-translations';
import testRender from '@/utils/test/test-render';
import { Navbar } from '@filigran/design-system';
import { screen } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const renderFooter = (collapsed: boolean) =>
  testRender(
    <Navbar
      aria-label="Menu.MainNavigation"
      collapsed={collapsed}
      footer={<MenuFooter />}>
      {null}
    </Navbar>
  );

describe('MenuFooter', () => {
  beforeEach(() => {
    vi.mocked(useTranslations).mockReturnValue(
      mockTranslations({ translate: translateWithValues })
    );
  });

  it('should show the "Made by" attribution next to the brand name when the navbar is expanded', () => {
    // Given / When
    renderFooter(false);

    // Then
    expect(screen.getByText(/App\.MadeBy/)).toHaveTextContent(/Filigran/);
  });

  it('should name the collapsed logo through the single "Made by {brand}" message', () => {
    // Given / When
    renderFooter(true);

    // Then
    expect(
      screen.getByText('App.MadeByBrand:{"brand":"Filigran"}')
    ).toBeInTheDocument();
  });

  it.each([true, false])(
    'should hide the Filigran logo from assistive technology when the navbar collapsed is %s',
    (collapsed) => {
      // Given / When
      renderFooter(collapsed);

      // Then the logo sits in the same block as the attribution text: the sr-only
      // span's parent when collapsed, the text block itself when expanded
      const attribution = screen.getByText(/App\.MadeBy/);
      const block = collapsed ? attribution.parentElement : attribution;
      expect(block?.querySelector('svg')).toHaveAttribute(
        'aria-hidden',
        'true'
      );
    }
  );
});
