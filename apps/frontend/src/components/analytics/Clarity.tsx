'use client';

import Clarity from '@microsoft/clarity';
import { useEffect } from 'react';

interface ClarityTrackerProps {
  projectId: string;
}

export const ClarityTracker = ({ projectId }: ClarityTrackerProps) => {
  useEffect(() => {
    Clarity.init(projectId);
  }, [projectId]);

  return null;
};
