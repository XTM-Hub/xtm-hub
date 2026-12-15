import { useRoadmapServiceInstances } from '@/components/admin/voting-round/use-roadmap-service-instances';
import VotingRoundForm, {
  VotingRoundCopySource,
  votingRoundFormSchema,
} from '@/components/admin/voting-round/VotingRoundForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import { Button } from '@filigran/design-system';
import { useVotingRoundCreateMutation } from '@graphql/generated';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { invalidateVotingRoundQueries } from './voting-round-query-invalidation';

const AddVotingRound = ({
  copySources,
}: {
  copySources: VotingRoundCopySource[];
}) => {
  const t = useTranslate();
  const [openSheet, setOpenSheet] = useState(false);
  const queryClient = useQueryClient();
  const serviceInstances = useRoadmapServiceInstances();

  const { mutate: createVotingRound, isPending: createVotingRoundPending } =
    useVotingRoundCreateMutation(portalGraphqlClient, {
      onSuccess: () => {
        setOpenSheet(false);
        invalidateVotingRoundQueries(queryClient);
        showSnackbar({ severity: 'success', title: t('Utils.Success') });
      },
      onError: (error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : 'UnknownError';
        showSnackbar({
          severity: 'error',
          title: t('Utils.Error'),
          description: <>{t(`Error.Server.${errorMessage}`)}</>,
        });
      },
    });

  const onSubmit = (values: z.infer<typeof votingRoundFormSchema>) => {
    createVotingRound({
      input: {
        service_instance_id: values.service_instance_id,
        name: values.name,
        description: values.description || null,
        theme: values.theme,
        copy_features_from_round_id: values.copy_features_from_round_id ?? null,
      },
    });
  };

  return (
    <SheetWithPreventingDialog
      busy={createVotingRoundPending}
      title={t('VotingRound.Actions.Add')}
      setOpen={setOpenSheet}
      open={openSheet}
      trigger={
        <Button {...analyticsId('admin_voting_round_create')}>
          {t('VotingRound.Actions.Add')}
        </Button>
      }>
      <VotingRoundForm
        copySources={copySources}
        serviceInstances={serviceInstances}
        onClose={() => setOpenSheet(false)}
        handleSubmit={onSubmit}
      />
    </SheetWithPreventingDialog>
  );
};

export default AddVotingRound;
