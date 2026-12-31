'use client';

import { AppCombobox } from '@/components/ui/AppCombobox';
import { Form, FormField } from '@/components/ui/form';
import { useTranslate } from '@/hooks/use-translate';
import {
  type AnalyticsElementId,
  analyticsId,
} from '@/lib/analytics/analytics.ids';
import { toComboboxOptionIds } from '@/utils/design-system/combobox';
import { Button } from '@filigran/design-system';
import { PlatformIdentifier } from '@graphql/generated';
import { ReactNode, useMemo } from 'react';
import { UseFormReturn, useFormState, useWatch } from 'react-hook-form';
import {
  RoleFormField,
  RolePanelConfig,
  TrialUserOption,
  TrialUserRolesFormValues,
} from './manage-trial.const';
import { MixedRoleDefault } from './manage-trial.utils';
import { ProductRoleReminderDrawer } from './ProductRoleReminderDrawer';
import { TrialUserRolePanelFields } from './TrialUserRolePanelFields';

interface TrialUserFormSkeletonProps {
  form: UseFormReturn<TrialUserRolesFormValues>;
  onSubmit: (values: TrialUserRolesFormValues) => void;
  usersOptions: TrialUserOption[];
  // When set, the options are searched on the server from the typed text
  onUsersInputChange?: (value: string) => void;
  onUsersChange?: (values: string[]) => void;
  pickerLabel?: string;
  pickerPlaceholder: string;
  pickerNotice?: ReactNode;
  products: PlatformIdentifier[];
  bundleRolePanels: RolePanelConfig[];
  mixedRoleDefaults?: Partial<Record<PlatformIdentifier, MixedRoleDefault>>;
  onCancel: () => void;
  isPending: boolean;
  submitAnalyticsId: AnalyticsElementId;
}

export const TrialUserFormSkeleton = ({
  form,
  onSubmit,
  usersOptions,
  onUsersInputChange,
  onUsersChange,
  pickerLabel,
  pickerPlaceholder,
  pickerNotice,
  products,
  bundleRolePanels,
  mixedRoleDefaults,
  onCancel,
  isPending,
  submitAnalyticsId,
}: TrialUserFormSkeletonProps) => {
  const t = useTranslate();
  const userIds = useWatch({ control: form.control, name: 'userIds' });
  const formState = useFormState({ control: form.control });
  const usersOptionIds = useMemo(
    () =>
      toComboboxOptionIds(
        usersOptions,
        (option) => option.value,
        (option) => option.label
      ),
    [usersOptions]
  );

  const hasUnresolvedMixedRole = bundleRolePanels.some(({ platform }) => {
    if (!mixedRoleDefaults?.[platform]?.isMixed) return false;
    const fieldName: RoleFormField = `${platform}Role`;
    return !form.getFieldState(fieldName, formState).isTouched;
  });

  return (
    <Form {...form}>
      <form
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="userIds"
          render={({ field, fieldState }) => (
            <div className="flex flex-col gap-2">
              <AppCombobox
                formField
                multiple
                label={pickerLabel || pickerPlaceholder}
                labelPosition={pickerLabel ? 'top' : 'none'}
                placeholder={pickerPlaceholder}
                error={fieldState.error?.message}
                options={usersOptionIds.ids}
                value={field.value ?? []}
                onValueChange={(values) => {
                  field.onChange(values);
                  onUsersChange?.(values);
                }}
                onInputChange={
                  onUsersInputChange
                    ? (text, meta) => {
                        if (meta.cause !== 'select') onUsersInputChange(text);
                      }
                    : undefined
                }
                filterOptions={
                  onUsersInputChange ? (options) => options : undefined
                }
                getOptionLabel={usersOptionIds.getOptionLabel}
              />
              {pickerNotice}
            </div>
          )}
        />

        <TrialUserRolePanelFields
          control={form.control}
          bundleRolePanels={bundleRolePanels}
          mixedRoleDefaults={mixedRoleDefaults}
        />

        <div className="flex items-center justify-between gap-2">
          <ProductRoleReminderDrawer
            products={products}
            triggerAnalyticsId="trial_user_role_reminder_open"
          />
          <div className="flex gap-2">
            <Button
              {...analyticsId('trial_user_form_cancel')}
              priority="secondary"
              type="button"
              onClick={onCancel}>
              {t('Utils.Cancel')}
            </Button>
            <Button
              {...analyticsId(submitAnalyticsId)}
              type="submit"
              disabled={
                userIds.length === 0 || isPending || hasUnresolvedMixedRole
              }>
              {t('Utils.Confirm')}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
};
