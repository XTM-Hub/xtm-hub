'use client';

import { useConsent } from '@/components/cookie-consent/CookieConsentProvider';
import { CLARITY_CONSENT_SERVICE_ID } from '@/lib/analytics/analytics.consts';
import Clarity from '@microsoft/clarity';
import { useEffect, useRef } from 'react';

interface ClarityTrackerProps {
  projectId: string;
}

// Clarity runs cookieless until the visitor accepts analytics: nothing is sent
// for a visitor who never accepted. Consent is only withdrawn when it was
// granted earlier in this session, so Clarity stops setting its cookies again.
export const ClarityTracker = ({ projectId }: ClarityTrackerProps) => {
  const { isServiceAllowed } = useConsent();
  const isAllowed = isServiceAllowed(CLARITY_CONSENT_SERVICE_ID);

  useEffect(() => {
    Clarity.init(projectId);
  }, [projectId]);

  const wasAllowed = useRef(false);

  useEffect(() => {
    if (isAllowed) {
      Clarity.consentV2({ ad_Storage: 'denied', analytics_Storage: 'granted' });
    } else if (wasAllowed.current) {
      Clarity.consentV2({ ad_Storage: 'denied', analytics_Storage: 'denied' });
    }
    wasAllowed.current = isAllowed;
  }, [isAllowed]);

  return null;
};
