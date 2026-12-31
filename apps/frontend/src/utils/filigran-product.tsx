import {
  LogoFiligranIcon,
  LogoXtmOneIcon,
  OpenAevIconIcon,
  OpenCtiIconIcon,
  OpenGrcIcon,
} from '@filigran/icon';
import { FiligranProduct } from '@graphql/generated';
import { ReactNode } from 'react';

export interface FiligranProductMetadata {
  name: string;
  logo: ReactNode;
  githubReleasesUrl: string;
  colorClassName: string;
}

export const FiligranProductMapping: Record<
  FiligranProduct,
  FiligranProductMetadata
> = {
  [FiligranProduct.Xtmhub]: {
    name: 'XTM Hub',
    logo: (
      <LogoFiligranIcon
        aria-hidden={true}
        className="w-5 h-5"
      />
    ),
    githubReleasesUrl: 'https://github.com/XTM-Hub/xtm-hub/releases',
    colorClassName: '[--product-color:var(--color-filigran-brand-primary)]',
  },
  [FiligranProduct.Opencti]: {
    name: 'OpenCTI',
    logo: (
      <OpenCtiIconIcon
        aria-hidden={true}
        className="w-5 h-5"
      />
    ),
    githubReleasesUrl: 'https://github.com/OpenCTI-Platform/opencti/releases',
    colorClassName: '[--product-color:var(--color-filigran-brand-primary)]',
  },
  [FiligranProduct.Openaev]: {
    name: 'OpenAEV',
    logo: (
      <OpenAevIconIcon
        aria-hidden={true}
        className="w-5 h-5"
      />
    ),
    githubReleasesUrl: 'https://github.com/OpenAEV-Platform/openaev/releases',
    colorClassName: '[--product-color:var(--color-filigran-brand-primary)]',
  },
  [FiligranProduct.Xtmone]: {
    name: 'XTM One',
    logo: (
      <LogoXtmOneIcon
        aria-hidden={true}
        className="w-5 h-5"
      />
    ),
    githubReleasesUrl: 'https://github.com/XTM-One-Platform/xtm-one/releases',
    colorClassName: '[--product-color:var(--color-filigran-ia-primary)]',
  },
  // OpenGRC is OpenCRQ's former name: its icon is still exported as OpenGrcIcon.
  [FiligranProduct.Opencrq]: {
    name: 'OpenCRQ',
    logo: (
      <OpenGrcIcon
        aria-hidden={true}
        className="w-5 h-5"
      />
    ),
    githubReleasesUrl: 'https://github.com/OpenCRQ-Platform/opencrq/releases',
    colorClassName: '[--product-color:var(--color-filigran-brand-primary)]',
  },
};
