'use client';

import { useConsent } from '@/components/cookie-consent/CookieConsentProvider';
import { CLARITY_CONSENT_SERVICE_ID } from '@/lib/analytics/analytics.consts';
import Clarity from '@microsoft/clarity';
import { useEffect, useRef } from 'react';

interface ClarityTrackerProps {
  projectId: string;
}

// A visitor who has not answered the banner yet gets Clarity with its consent
// denied: outside the EEA, the UK and Switzerland Clarity would otherwise set
// its cookies without any signal. A visitor who answered with Clarity off never
// loads it: Clarity cannot be unloaded, so the script must not start for them.
// When the visitor turns it off while it already runs, its consent is denied so
// it drops its cookies, and the next full page load does not start it.
export const ClarityTracker = ({ projectId }: ClarityTrackerProps) => {
  const { isServiceAllowed, showBanner } = useConsent();
  const isAllowed = isServiceAllowed(CLARITY_CONSENT_SERVICE_ID);
  const isDeclined = !showBanner && !isAllowed;
  const isInitialized = useRef(false);

  useEffect(() => {
    if (isDeclined && !isInitialized.current) {
      return;
    }
    if (!isInitialized.current) {
      Clarity.init(projectId);
      isInitialized.current = true;
    }
    Clarity.consentV2({
      ad_Storage: 'denied',
      analytics_Storage: isAllowed ? 'granted' : 'denied',
    });
  }, [projectId, isAllowed, isDeclined]);

  return null;
};
