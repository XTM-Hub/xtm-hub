import { useServiceListStorageKeyContext } from '@/components/service/components/ServiceListStorageKeyContext';
import { useServiceListStorage } from '@/hooks/use-service-list-storage';
import { useRef } from 'react';

export interface FiltersClearState {
  hasActiveFilters: boolean;
  clearFilters: () => void;
}

// A service list keeps its filters in its storage.
export const useServiceListFiltersClearState = (): FiltersClearState => {
  const { storageKey } = useServiceListStorageKeyContext();
  const { hasActiveFilters, clearFilters } = useServiceListStorage(storageKey);
  return { hasActiveFilters, clearFilters };
};

export const useClearAllFilters = ({
  hasActiveFilters,
  clearFilters,
}: FiltersClearState) => {
  const headingRef = useRef<HTMLHeadingElement>(null);

  const focusHeading = () => headingRef.current?.focus();

  const clearAll = () => {
    clearFilters();
    // The clicked button unmounts: keep the focus on the heading.
    focusHeading();
  };

  return { headingRef, hasActiveFilters, focusHeading, clearAll };
};
