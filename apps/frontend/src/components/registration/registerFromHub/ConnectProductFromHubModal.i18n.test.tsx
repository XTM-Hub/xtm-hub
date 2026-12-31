import { CONNECTABLE_PRODUCTS } from '@/components/registration/registerFromHub/ConnectFromHubForm';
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
import { fireEvent, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The global mock returns the message key: only the real messages show the version.
vi.unmock('next-intl');

const EXPECTED_TEXTS: [string, typeof en, string][] = [
  ['en', en, 'Minimum version required: 1.261228.0'],
  ['fr', fr, 'Version minimale requise : 1.261228.0'],
  ['ja', ja, '必要な最低バージョン：1.261228.0'],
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

  it.each(EXPECTED_TEXTS)(
    'should show the minimum version of the selected product when the locale is %s',
    (locale, messages, expectedText) => {
      // Given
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

      // When
      fireEvent.change(document.querySelector('select[name="product"]')!, {
        target: { value: CONNECTABLE_PRODUCTS.XtmOne },
      });

      // Then
      expect(screen.getByText(expectedText)).toBeInTheDocument();
    }
  );
});
