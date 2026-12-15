import VotingRoundForm, {
  VotingRoundFormModel,
  votingRoundFormSchema,
} from '@/components/admin/voting-round/VotingRoundForm';
import { SheetWithPreventingDialog } from '@/components/ui/SheetWithPreventingDialog';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useSheetOpenState } from '@/hooks/use-sheet-open-state';
import { useTranslate } from '@/hooks/use-translate';
import { portalGraphqlClient } from '@/lib/graphql-client';
import {
  useVotingRoundDeleteMutation,
  useVotingRoundUpdateMutation,
} from '@graphql/generated';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { invalidateVotingRoundQueries } from './voting-round-query-invalidation';

const EditVotingRound = ({
  open,
  onClose,
  votingRound,
}: {
  open: boolean;
  onClose: () => void;
  votingRound: VotingRoundFormModel;
}) => {
  const t = useTranslate();
  const queryClient = useQueryClient();
  const sheet = useSheetOpenState(open, onClose);

  const handleError = (error: unknown) => {
    const errorMessage =
      error instanceof Error ? error.message : 'UnknownError';
    showSnackbar({
      severity: 'error',
      title: t('Utils.Error'),
      description: <>{t(`Error.Server.${errorMessage}`)}</>,
    });
  };

  const { mutate: updateVotingRound, isPending: updateVotingRoundPending } =
    useVotingRoundUpdateMutation(portalGraphqlClient, {
      onSuccess: () => {
        showSnackbar({ severity: 'success', title: t('Utils.Success') });
        invalidateVotingRoundQueries(queryClient);
        sheet.setOpen(false);
      },
      onError: handleError,
    });

  const { mutate: deleteVotingRound, isPending: deleteVotingRoundPending } =
    useVotingRoundDeleteMutation(portalGraphqlClient, {
      onSuccess: () => {
        showSnackbar({ severity: 'success', title: t('Utils.Success') });
        invalidateVotingRoundQueries(queryClient);
        sheet.setOpen(false);
      },
      onError: handleError,
    });

  const onUpdate = (values: z.infer<typeof votingRoundFormSchema>) => {
    updateVotingRound({
      id: votingRound.id,
      input: {
        name: values.name,
        description: values.description || null,
        theme: values.theme,
      },
    });
  };

  return (
    <SheetWithPreventingDialog
      busy={updateVotingRoundPending || deleteVotingRoundPending}
      title={t('VotingRound.Actions.Edit')}
      {...sheet}>
      <VotingRoundForm
        key={votingRound.id}
        votingRound={votingRound}
        onClose={() => sheet.setOpen(false)}
        handleDelete={() => deleteVotingRound({ id: votingRound.id })}
        handleSubmit={onUpdate}
      />
    </SheetWithPreventingDialog>
  );
};

export default EditVotingRound;
