'use client';

import { formatTier } from '@/components/competitor/competitor.utils';
import { AutoForm } from '@/components/ui/auto-form';
import { useFormField } from '@/components/ui/form';
import { SelectField } from '@/components/ui/SelectField';
import { useDialogContext } from '@/components/ui/SheetWithPreventingDialog';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { Button, DrawerBody, DrawerFooter } from '@filigran/design-system';
import { CompetitorRowFragment, CompetitorTier } from '@graphql/generated';
import { useEffect } from 'react';
import { ControllerRenderProps, FieldValues } from 'react-hook-form';
import { z } from 'zod';

export const TIER_VALUES = Object.values(CompetitorTier);
export const TIERS = Object.values(CompetitorTier).map((tier) => ({
  value: tier,
  label: formatTier(tier),
}));

export const competitorFormSchema = z.object({
  name: z.string().min(2, { error: 'Name must be at least 2 characters.' }),
  domain: z
    .string()
    .min(2, { error: 'Domain must be at least 2 characters.' })
    .regex(
      /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/,
      { error: 'Domain must be a valid mail domain (e.g. example.com).' }
    ),
  tier: z.enum(TIER_VALUES),
});

const TierField = ({
  field,
  defaultTier,
}: {
  field: ControllerRenderProps<FieldValues, string>;
  defaultTier: string;
}) => {
  const t = useTranslate();
  const { error } = useFormField();

  return (
    <SelectField
      formField
      label={t('CompetitorForm.Tier')}
      required
      placeholder={t('CompetitorForm.Tier')}
      options={TIERS}
      value={field.value}
      defaultValue={defaultTier}
      onValueChange={field.onChange}
      error={error?.message}
    />
  );
};

const CompetitorFormFooter = ({
  isDirty,
  isCreation,
}: {
  isDirty: boolean;
  isCreation: boolean;
}) => {
  const t = useTranslate();
  const { handleCloseSheet, setIsDirty } = useDialogContext();

  // The sheet unmounts its content on close: the cleanup resets the dirty
  // state so the next opening does not inherit the previous draft's.
  useEffect(() => {
    setIsDirty(isDirty);
    return () => setIsDirty(false);
  }, [isDirty, setIsDirty]);

  return (
    <DrawerFooter>
      <Button
        priority="secondary"
        type="button"
        {...analyticsId('admin_form_cancel')}
        onClick={(e) => handleCloseSheet(e)}>
        {t('Utils.Cancel')}
      </Button>
      <Button
        type="submit"
        {...analyticsId('admin_competitor_form_submit')}>
        {isCreation
          ? t('CompetitorForm.AddButton')
          : t('CompetitorForm.EditButton')}
      </Button>
    </DrawerFooter>
  );
};

const CompetitorForm = ({
  competitor,
  handleSubmit,
}: {
  competitor?: CompetitorRowFragment;
  handleSubmit: (values: z.infer<typeof competitorFormSchema>) => void;
}) => {
  const t = useTranslate();
  const isCreation = competitor === undefined;
  return (
    <DrawerBody asChild>
      <AutoForm
        className="space-y-0"
        formSchema={competitorFormSchema}
        values={{
          name: competitor?.name ?? '',
          domain: competitor?.domain ?? '',
          tier: competitor?.tier ?? CompetitorTier.Tier1,
        }}
        onSubmit={(values) => handleSubmit(values)}
        fieldConfig={{
          name: {
            label: t('CompetitorForm.Name'),
            inputProps: {
              placeholder: t('CompetitorForm.Name'),
            },
          },
          domain: {
            label: t('CompetitorForm.Domain'),
            inputProps: {
              placeholder: t('CompetitorForm.Domain'),
            },
          },
          tier: {
            fieldType: ({ field }) => (
              <TierField
                field={field}
                defaultTier={competitor?.tier ?? CompetitorTier.Tier1}
              />
            ),
          },
        }}>
        {({ isDirty }) => (
          <CompetitorFormFooter
            isDirty={isDirty}
            isCreation={isCreation}
          />
        )}
      </AutoForm>
    </DrawerBody>
  );
};

export default CompetitorForm;
