'use client';

import AnalyticsTracker from '@/components/analytics/AnalyticsTracker';
import { ClarityTracker } from '@/components/analytics/Clarity';
import { ConsentGate } from '@/components/cookie-consent/ConsentGate';
import { EMBED_SEGMENT } from '@/components/cookie-consent/cookie-consent.consts';
import Hubspot from '@/components/external/Hubspot';
import { ReactQueryProvider } from '@/components/ReactQueryProvider';
import { GA_CONSENT_SERVICE_ID } from '@/lib/analytics/analytics.consts';
import { useSelectedLayoutSegment } from 'next/navigation';

interface ManagedScriptsProps {
  gaMeasurementId?: string;
  clarityProjectId?: string;
}

export const ManagedScripts = ({
  gaMeasurementId,
  clarityProjectId,
}: ManagedScriptsProps) => {
  const isEmbedded = useSelectedLayoutSegment() === EMBED_SEGMENT;
  return (
    <>
      {gaMeasurementId && !isEmbedded && (
        <ConsentGate service={GA_CONSENT_SERVICE_ID}>
          <ReactQueryProvider>
            <AnalyticsTracker measurementId={gaMeasurementId} />
          </ReactQueryProvider>
        </ConsentGate>
      )}
      {clarityProjectId && !isEmbedded && (
        <ClarityTracker projectId={clarityProjectId} />
      )}
      <ConsentGate service="hubspot">
        <Hubspot />
      </ConsentGate>
    </>
  );
};
