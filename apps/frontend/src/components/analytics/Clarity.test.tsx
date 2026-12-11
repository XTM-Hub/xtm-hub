import { ClarityTracker } from '@/components/analytics/Clarity';
import { CONSENT_VERSION } from '@/components/cookie-consent/cookie-consent.consts';
import {
  CookieConsentProvider,
  useConsent,
} from '@/components/cookie-consent/CookieConsentProvider';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const clarityMock = vi.hoisted(() => ({
  init: vi.fn(),
  consentV2: vi.fn(),
}));
vi.mock('@microsoft/clarity', () => ({ default: clarityMock }));

const NOW = new Date('2026-06-16T00:00:00.000Z');
const PROJECT_ID = 'clarity-test';

const ConsentButtons = () => {
  const { acceptAll, rejectAll } = useConsent();
  return (
    <>
      <button onClick={acceptAll}>accept</button>
      <button onClick={rejectAll}>reject</button>
    </>
  );
};

// `null` is a visitor who has not answered the banner yet.
const renderTracker = (clarityAllowed: boolean | null) =>
  testRender(
    <CookieConsentProvider
      initialConsent={
        clarityAllowed === null
          ? null
          : {
              version: CONSENT_VERSION,
              timestamp: NOW.toISOString(),
              services: { 'microsoft-clarity': clarityAllowed },
            }
      }>
      <ClarityTracker projectId={PROJECT_ID} />
      <ConsentButtons />
    </CookieConsentProvider>
  );

describe('ClarityTracker', () => {
  beforeEach(() => {
    clarityMock.init.mockClear();
    clarityMock.consentV2.mockClear();
    // Only Date is faked: user-event still needs the real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should start Clarity and send the granted consent once when a visitor who turned it off accepts', async () => {
    // Given
    const { user } = renderTracker(false);
    expect(clarityMock.init).not.toHaveBeenCalled();

    // When
    await user.click(screen.getByRole('button', { name: 'accept' }));

    // Then
    expect(clarityMock.init).toHaveBeenCalledWith(PROJECT_ID);
    expect(clarityMock.consentV2).toHaveBeenCalledTimes(1);
    expect(clarityMock.consentV2).toHaveBeenCalledWith({
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    });
  });

  it('should withdraw the consent when the visitor rejects after accepting', async () => {
    // Given
    const { user } = renderTracker(true);
    clarityMock.consentV2.mockClear();

    // When
    await user.click(screen.getByRole('button', { name: 'reject' }));

    // Then
    expect(clarityMock.consentV2).toHaveBeenCalledTimes(1);
    expect(clarityMock.consentV2).toHaveBeenCalledWith({
      ad_Storage: 'denied',
      analytics_Storage: 'denied',
    });
  });

  it('should not start Clarity for a visitor who answered with Clarity off', () => {
    // Given / When
    renderTracker(false);

    // Then
    expect(clarityMock.init).not.toHaveBeenCalled();
    expect(clarityMock.consentV2).not.toHaveBeenCalled();
  });

  it('should start Clarity with its consent denied for a visitor who has not answered yet', () => {
    // Given / When
    renderTracker(null);

    // Then
    expect(clarityMock.init).toHaveBeenCalledWith(PROJECT_ID);
    expect(clarityMock.consentV2).toHaveBeenCalledTimes(1);
    expect(clarityMock.consentV2).toHaveBeenCalledWith({
      ad_Storage: 'denied',
      analytics_Storage: 'denied',
    });
  });

  it('should keep the consent denied when a visitor who has not answered rejects', async () => {
    // Given
    const { user } = renderTracker(null);
    clarityMock.consentV2.mockClear();

    // When
    await user.click(screen.getByRole('button', { name: 'reject' }));

    // Then
    expect(clarityMock.consentV2).toHaveBeenLastCalledWith({
      ad_Storage: 'denied',
      analytics_Storage: 'denied',
    });
  });
});
