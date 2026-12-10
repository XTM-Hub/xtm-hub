import { CONSENT_VERSION } from '@/components/cookie-consent/cookie-consent.consts';
import { CookieConsentProvider } from '@/components/cookie-consent/CookieConsentProvider';
import { ManagedScripts } from '@/components/cookie-consent/ManagedScripts';
import testRender from '@/utils/test/test-render';
import { screen } from '@testing-library/react';
import { useSelectedLayoutSegment } from 'next/navigation';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Google Analytics and HubSpot load third-party code: stub them at that boundary.
vi.mock('@/components/analytics/AnalyticsTracker', () => ({
  default: () => <div data-testid="google-analytics-script" />,
}));
vi.mock('@/components/external/Hubspot', () => ({
  default: () => <div data-testid="hubspot-script" />,
}));

const clarityMock = vi.hoisted(() => ({
  init: vi.fn(),
  consentV2: vi.fn(),
}));
vi.mock('@microsoft/clarity', () => ({ default: clarityMock }));

const NOW = new Date('2026-06-16T00:00:00.000Z');
const MEASUREMENT_ID = 'G-TEST';

const renderManagedScripts = (
  services: Record<string, boolean>,
  {
    gaMeasurementId,
    clarityProjectId,
  }: { gaMeasurementId?: string; clarityProjectId?: string } = {
    gaMeasurementId: MEASUREMENT_ID,
  }
) =>
  testRender(
    <CookieConsentProvider
      initialConsent={{
        version: CONSENT_VERSION,
        timestamp: NOW.toISOString(),
        services,
      }}>
      <ManagedScripts
        gaMeasurementId={gaMeasurementId}
        clarityProjectId={clarityProjectId}
      />
    </CookieConsentProvider>
  );

describe('ManagedScripts', () => {
  beforeEach(() => {
    clarityMock.init.mockClear();
    clarityMock.consentV2.mockClear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each`
    services                                         | gaLoaded | hubspotLoaded
    ${{ 'google-analytics': false, hubspot: false }} | ${false} | ${false}
    ${{ 'google-analytics': true, hubspot: false }}  | ${true}  | ${false}
    ${{ 'google-analytics': false, hubspot: true }}  | ${false} | ${true}
    ${{ 'google-analytics': true, hubspot: true }}   | ${true}  | ${true}
  `(
    'should load Google Analytics: $gaLoaded and HubSpot: $hubspotLoaded when consent is $services',
    ({ services, gaLoaded, hubspotLoaded }) => {
      // Given / When
      renderManagedScripts(services);

      // Then
      expect(!!screen.queryByTestId('google-analytics-script')).toBe(gaLoaded);
      expect(!!screen.queryByTestId('hubspot-script')).toBe(hubspotLoaded);
    }
  );

  it('should not load Google Analytics when the page is embedded', () => {
    // Given
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('(embed)');

    // When
    renderManagedScripts({ 'google-analytics': true, hubspot: false });

    // Then
    expect(screen.queryByTestId('google-analytics-script')).toBeNull();
  });

  it('should not load Google Analytics when no measurement id is configured', () => {
    // Given / When
    renderManagedScripts(
      { 'google-analytics': true, hubspot: false },
      { gaMeasurementId: undefined }
    );

    // Then
    expect(screen.queryByTestId('google-analytics-script')).toBeNull();
  });

  it('should init Clarity with the project id', () => {
    // Given / When
    renderManagedScripts(
      { 'microsoft-clarity': true },
      { clarityProjectId: 'clarity-test' }
    );

    // Then
    expect(clarityMock.init).toHaveBeenCalledWith('clarity-test');
  });

  it('should not init Clarity when the visitor answered with Clarity off', () => {
    // Given / When
    renderManagedScripts(
      { 'microsoft-clarity': false },
      { clarityProjectId: 'clarity-test' }
    );

    // Then
    expect(clarityMock.init).not.toHaveBeenCalled();
    expect(clarityMock.consentV2).not.toHaveBeenCalled();
  });

  it('should send the analytics consent to Clarity when Clarity is allowed', () => {
    // Given / When
    renderManagedScripts(
      { 'microsoft-clarity': true },
      { clarityProjectId: 'clarity-test' }
    );

    // Then
    expect(clarityMock.consentV2).toHaveBeenCalledTimes(1);
    expect(clarityMock.consentV2).toHaveBeenCalledWith({
      ad_Storage: 'denied',
      analytics_Storage: 'granted',
    });
  });

  it('should not init Clarity when embedded', () => {
    // Given
    vi.mocked(useSelectedLayoutSegment).mockReturnValue('(embed)');

    // When
    renderManagedScripts(
      { 'microsoft-clarity': true },
      { clarityProjectId: 'clarity-test' }
    );

    // Then
    expect(clarityMock.init).not.toHaveBeenCalled();
  });

  it('should not init Clarity without a project id', () => {
    // Given / When
    renderManagedScripts(
      { 'microsoft-clarity': true },
      { clarityProjectId: undefined }
    );

    // Then
    expect(clarityMock.init).not.toHaveBeenCalled();
  });
});
