import { SaasProductLogo } from '@/components/subcription/saas/datatable/SaasProductLogo';
import testRender from '@/utils/test/test-render';
import { TooltipProvider } from '@filigran/design-system';
import { SaasProduct } from '@graphql/generated';
import { fireEvent, screen, within } from '@testing-library/react';
import { useTranslations } from 'next-intl';

const VERSION = '6.8.1';

const renderProductLogo = (product: SaasProduct, version: string | null) =>
  testRender(
    <TooltipProvider>
      <SaasProductLogo
        product={product}
        version={version}
      />
    </TooltipProvider>
  );

const mockTranslationsWithValues = () =>
  vi
    .mocked(useTranslations)
    .mockReturnValue(((key: string, values?: Record<string, unknown>) =>
      values ? `${key}:${JSON.stringify(values)}` : key) as ReturnType<
      typeof useTranslations
    >);

describe('SaasProductLogo', () => {
  afterEach(() => {
    // Back to the translator of setup-vitest, which gives back the bare key
    vi.mocked(useTranslations).mockReset();
  });

  it.each`
    product             | name
    ${SaasProduct.Octi} | ${'OpenCTI'}
    ${SaasProduct.Oaev} | ${'OpenAEV'}
  `(
    'should display the logo of the $name product alone, named for assistive technologies',
    ({ product, name }) => {
      // Given the product of a saas platform
      renderProductLogo(product, null);

      // When the product is displayed
      const logo = screen.getByRole('img', { name });

      // Then only its logo is drawn, without the name of the product as text
      expect(logo.querySelector('svg')).toBeInTheDocument();
      expect(logo).not.toHaveTextContent(name);
    }
  );

  it('should display the name and the version of a saas platform registered in the Hub in a tooltip on its logo', async () => {
    // Given the product of a saas platform registered in the Hub
    mockTranslationsWithValues();
    renderProductLogo(SaasProduct.Octi, VERSION);

    // When the user focuses the logo
    fireEvent.focus(screen.getByRole('img', { name: 'OpenCTI' }));

    // Then a tooltip shows the product and the version reported to the Hub
    const tooltip = await screen.findByRole('tooltip');
    expect(within(tooltip).getByText('OpenCTI')).toBeInTheDocument();
    expect(
      within(tooltip).getByText(
        `CSMBoard.ProductVersion:${JSON.stringify({ version: VERSION })}`
      )
    ).toBeInTheDocument();
  });

  it('should display only the name of the product in the tooltip of a saas platform that is not registered in the Hub', async () => {
    // Given the product of a saas platform the Hub does not know
    renderProductLogo(SaasProduct.Oaev, null);

    // When the user focuses the logo
    fireEvent.focus(screen.getByRole('img', { name: 'OpenAEV' }));

    // Then the tooltip names the product, without any version
    const tooltip = await screen.findByRole('tooltip');
    expect(within(tooltip).getByText('OpenAEV')).toBeInTheDocument();
    expect(
      within(tooltip).queryByText(/CSMBoard\.ProductVersion/)
    ).not.toBeInTheDocument();
  });
});
