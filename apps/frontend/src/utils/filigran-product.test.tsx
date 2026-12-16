import { FiligranProductMapping } from '@/utils/filigran-product';
import {
  LogoFiligranIcon,
  LogoXtmOneIcon,
  OpenAevIconIcon,
  OpenCtiIconIcon,
  OpenGrcIcon,
} from '@filigran/icon';
import { FiligranProduct } from '@graphql/generated';
import { describe, expect, it } from 'vitest';

describe('FiligranProductMapping', () => {
  it('contains all Filigran products from enum', () => {
    expect(Object.keys(FiligranProductMapping).sort()).toEqual(
      Object.values(FiligranProduct).sort()
    );
  });

  it.each`
    product                    | expectedName | expectedLogoComponent
    ${FiligranProduct.Opencti} | ${'OpenCTI'} | ${OpenCtiIconIcon}
    ${FiligranProduct.Openaev} | ${'OpenAEV'} | ${OpenAevIconIcon}
    ${FiligranProduct.Xtmhub}  | ${'XTM Hub'} | ${LogoFiligranIcon}
    ${FiligranProduct.Xtmone}  | ${'XTM One'} | ${LogoXtmOneIcon}
    ${FiligranProduct.Opencrq} | ${'OpenCRQ'} | ${OpenGrcIcon}
  `(
    'maps $product with expected name and logo',
    ({
      product,
      expectedName,
      expectedLogoComponent,
    }: {
      product: FiligranProduct;
      expectedName: string;
      expectedLogoComponent: React.ElementType;
    }) => {
      const metadata = FiligranProductMapping[product];

      expect(metadata.name).toBe(expectedName);

      const logo = metadata.logo as React.ReactElement;

      expect(logo.type).toBe(expectedLogoComponent);
    }
  );

  it.each(Object.values(FiligranProduct))(
    'hides the %s logo from assistive technology as the product name is shown next to it',
    (product) => {
      // Given
      const logo = FiligranProductMapping[product].logo as React.ReactElement<{
        'aria-hidden'?: boolean;
      }>;

      // When / Then
      expect(logo.props['aria-hidden']).toBe(true);
    }
  );

  it.each([
    [
      FiligranProduct.Opencti,
      'https://github.com/OpenCTI-Platform/opencti/releases',
    ],
    [
      FiligranProduct.Openaev,
      'https://github.com/OpenAEV-Platform/openaev/releases',
    ],
    [
      FiligranProduct.Xtmone,
      'https://github.com/XTM-One-Platform/xtm-one/releases',
    ],
    [FiligranProduct.Xtmhub, 'https://github.com/XTM-Hub/xtm-hub/releases'],
  ])('gives the GitHub releases page of %s', (product, url) => {
    expect(FiligranProductMapping[product].githubReleasesUrl).toBe(url);
  });

  it('gives no GitHub releases page to a product without one', () => {
    expect(
      FiligranProductMapping[FiligranProduct.Opencrq].githubReleasesUrl
    ).toBeUndefined();
  });
});
