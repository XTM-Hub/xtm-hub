import {
  fromFilterSelection,
  toFilterSelection,
} from '@/components/subcription/saas/saas-list.utils';
import { LogicalMultiSelectFormField } from '@/components/ui/shareable-resource/logical-multi-select/LogicalMultiSelectFormField';
import { useTranslate } from '@/hooks/use-translate';
import { useMemo } from 'react';

interface SaasListFilterFieldProps<Value extends string> {
  label: string;
  options: readonly Value[];
  getOptionLabel: (option: Value) => string;
  selectedValues: Value[];
  onSelectedValuesChange: (values: Value[]) => void;
  // The number of platforms of each value, none while they load.
  facetCounts?: Record<string, number>;
}

export const SaasListFilterField = <Value extends string>({
  label,
  options,
  getOptionLabel,
  selectedValues,
  onSelectedValuesChange,
  facetCounts,
}: SaasListFilterFieldProps<Value>) => {
  const t = useTranslate();
  const fieldOptions = useMemo(
    () =>
      options.map((option) => ({
        value: option,
        label: getOptionLabel(option),
      })),
    [options, getOptionLabel]
  );

  return (
    <LogicalMultiSelectFormField
      options={fieldOptions}
      value={toFilterSelection(selectedValues)}
      noResultString={t('Utils.NotFound')}
      optionLabel={label}
      facetCounts={facetCounts}
      onValueChange={(selection) =>
        onSelectedValuesChange(fromFilterSelection(selection, options))
      }
    />
  );
};
