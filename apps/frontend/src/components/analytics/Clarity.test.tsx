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

const renderTracker = (clarityAllowed: boolean) =>
  testRender(
    <CookieConsentProvider
      initialConsent={{
        version: CONSENT_VERSION,
        timestamp: NOW.toISOString(),
        services: { 'microsoft-clarity': clarityAllowed },
      }}>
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

  it('should send the granted consent once when the visitor accepts after mount', async () => {
    // Given
    const { user } = renderTracker(false);
    expect(clarityMock.consentV2).not.toHaveBeenCalled();

    // When
    await user.click(screen.getByRole('button', { name: 'accept' }));

    // Then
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

  it('should send nothing to a visitor who never accepted', async () => {
    // Given
    const { user } = renderTracker(false);

    // When
    await user.click(screen.getByRole('button', { name: 'reject' }));

    // Then
    expect(clarityMock.init).toHaveBeenCalledWith(PROJECT_ID);
    expect(clarityMock.consentV2).not.toHaveBeenCalled();
  });
});
