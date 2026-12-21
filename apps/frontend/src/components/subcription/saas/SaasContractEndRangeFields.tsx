import {
  isContractEndRangeInvalid,
  type SaasContractEndRange,
} from '@/components/subcription/saas/saas-list.utils';
import { useTranslate } from '@/hooks/use-translate';
import { getDatePickerLabels } from '@/utils/design-system/date-picker';
import { DatePicker } from '@filigran/design-system';
import { useLocale } from 'next-intl';

interface SaasContractEndRangeFieldsProps {
  range: SaasContractEndRange;
  onRangeChange: (range: SaasContractEndRange) => void;
}

// The list follows a date once the user commits it (a pick, Enter, leaving the field or a clear), not on each keystroke.
export const SaasContractEndRangeFields = ({
  range,
  onRangeChange,
}: SaasContractEndRangeFieldsProps) => {
  const t = useTranslate();
  const locale = useLocale();
  const fromLabel = t('CSMBoard.ContractEndFrom');
  const toLabel = t('CSMBoard.ContractEndTo');

  return (
    <div className="flex flex-col gap-2 pt-2">
      <DatePicker
        {...getDatePickerLabels(t, fromLabel)}
        label={fromLabel}
        locale={locale}
        clearable
        value={range.from}
        onAccept={(from) => onRangeChange({ ...range, from })}
      />
      <DatePicker
        {...getDatePickerLabels(t, toLabel)}
        label={toLabel}
        locale={locale}
        clearable
        value={range.to}
        error={
          isContractEndRangeInvalid(range)
            ? t('CSMBoard.ContractEndRangeInvalid')
            : undefined
        }
        onAccept={(to) => onRangeChange({ ...range, to })}
      />
    </div>
  );
};
