import { AppCombobox } from '@/components/ui/AppCombobox';
import { AutoForm } from '@/components/ui/auto-form';
import { useFormField } from '@/components/ui/form';
import { SheetFormFooter } from '@/components/ui/SheetFormFooter';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { RolePortalsQuery, useRolePortalsQuery } from '@graphql/generated';
import { useMemo } from 'react';
import { ControllerRenderProps, FieldValues } from 'react-hook-form';
import { z } from 'zod';

type RolePortalOption = RolePortalsQuery['rolePortals'][number];

const ROLE_PORTALS_STALE_TIME = 5 * 60_000;

const buildSsoGroupRolePortalFormSchema = (t: (key: string) => string) =>
  z.object({
    ssoGroup: z
      .string()
      .trim()
      .min(1, { error: t('RoleListPage.Error.SsoGroup') }),
    rolePortal: z
      .string({ error: t('RoleListPage.Error.Role') })
      .trim()
      .min(1, { error: t('RoleListPage.Error.Role') }),
  });

export type SsoGroupRolePortalFormValues = z.infer<
  ReturnType<typeof buildSsoGroupRolePortalFormSchema>
>;

const RolePortalField = ({
  field,
}: {
  field: ControllerRenderProps<FieldValues, string>;
}) => {
  const t = useTranslate();
  const { error } = useFormField();
  const { data, isLoading } = useRolePortalsQuery(
    portalGraphqlClient,
    undefined,
    { staleTime: ROLE_PORTALS_STALE_TIME }
  );
  const rolePortalOptions = data?.rolePortals ?? [];

  return (
    <AppCombobox<RolePortalOption>
      formField
      label={t('RoleListPage.Role')}
      required
      placeholder={t('RoleListPage.Role')}
      error={error?.message}
      onBlur={field.onBlur}
      options={rolePortalOptions}
      value={
        rolePortalOptions.find(
          (rolePortal) => rolePortal.name === field.value
        ) ?? null
      }
      onValueChange={(rolePortal) => field.onChange(rolePortal?.name ?? '')}
      getOptionLabel={(rolePortal) => rolePortal.name}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      loading={isLoading}
      clearable
    />
  );
};

const SsoGroupRolePortalForm = ({
  ssoGroupRolePortal,
  handleSubmit,
}: {
  ssoGroupRolePortal?: SsoGroupRolePortalFormValues;
  handleSubmit: (values: SsoGroupRolePortalFormValues) => void;
}) => {
  const t = useTranslate();
  const formSchema = useMemo(() => buildSsoGroupRolePortalFormSchema(t), [t]);

  return (
    <AutoForm
      drawer
      formSchema={formSchema}
      values={ssoGroupRolePortal}
      onSubmit={(values) => handleSubmit(values)}
      fieldConfig={{
        ssoGroup: {
          label: t('RoleListPage.SsoGroup'),
          inputProps: { placeholder: t('RoleListPage.SsoGroup') },
        },
        rolePortal: {
          fieldType: RolePortalField,
        },
      }}>
      {({ isDirty }) => (
        <SheetFormFooter
          isDirty={isDirty}
          submitLabel={t('Utils.Validate')}
          submitAnalyticsId="admin_sso_group_mapping_submit"
        />
      )}
    </AutoForm>
  );
};

export default SsoGroupRolePortalForm;
