import ConnectProductFromHubModal, {
  ConnectProductOrigin,
} from '@/components/registration/registerFromHub/ConnectProductFromHubModal';
import { mockGraphqlQuery } from '@/utils/test/msw/graphql-api';
import { mswServer } from '@/utils/test/msw/server';
import testRender from '@/utils/test/test-render';
import { OrganizationCapability } from '@graphql/generated';
import en from '@messages/en.json';
import fr from '@messages/fr.json';
import ja from '@messages/ja.json';
import { screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The global mock returns the message key: only the real messages show the versions.
vi.unmock('next-intl');

const LOCALES: [string, typeof en][] = [
  ['en', en],
  ['fr', fr],
  ['ja', ja],
];

describe('ConnectProductFromHubModal minimum versions', () => {
  beforeEach(() => {
    mswServer.use(
      mockGraphqlQuery({
        queryName: 'UsersWithCapabilitiesInOrganization',
        data: { usersWithCapabilitiesInOrganization: [] },
      })
    );
  });

  it.each(LOCALES)(
    'should show the minimum version of every product when the locale is %s',
    (locale, messages) => {
      // Given / When
      testRender(
        <NextIntlClientProvider
          locale={locale}
          messages={messages}>
          <ConnectProductFromHubModal
            isOpen={true}
            origin={ConnectProductOrigin.homepage}
          />
        </NextIntlClientProvider>,
        {
          me: {
            selected_org_capabilities: [
              OrganizationCapability.ManagePlatformRegistration,
            ],
          },
        }
      );

      // Then
      expect(
        screen.getByText(
          /OpenCTI\s?[:：]\s?7\.260728\.0\s+OpenAEV\s?[:：]\s?3\.260729\.0\s+XTM One\s?[:：]\s?1\.261228\.0/
        )
      ).toBeInTheDocument();
    }
  );
});
