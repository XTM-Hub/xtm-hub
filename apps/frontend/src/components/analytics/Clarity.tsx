'use client';

import { useConsent } from '@/components/cookie-consent/CookieConsentProvider';
import { CLARITY_CONSENT_SERVICE_ID } from '@/lib/analytics/analytics.consts';
import Clarity from '@microsoft/clarity';
import { useEffect } from 'react';

interface ClarityTrackerProps {
  projectId: string;
}

// Clarity runs cookieless until the visitor accepts analytics: consent is only
// ever upgraded, never sent as denied.
export const ClarityTracker = ({ projectId }: ClarityTrackerProps) => {
  const { isServiceAllowed } = useConsent();
  const isAllowed = isServiceAllowed(CLARITY_CONSENT_SERVICE_ID);

  useEffect(() => {
    Clarity.init(projectId);
  }, [projectId]);

  useEffect(() => {
    if (isAllowed) {
      Clarity.consentV2({ ad_Storage: 'denied', analytics_Storage: 'granted' });
    }
  }, [isAllowed]);

  return null;
};
