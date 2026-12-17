import EeBadge from '@/components/service/document/one-click-deploy/EeBadge';
import { Form, FormField } from '@/components/ui/form';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { Separator } from '@/components/ui/separator';
import { showSnackbar } from '@/components/ui/snackbar/snackbar-store';
import { useTranslate } from '@/hooks/use-translate';
import { trackEvent } from '@/lib/analytics/analytics.client';
import { PRODUCT_LABELS } from '@/lib/analytics/analytics.consts';
import {
  analyticsProduct,
  analyticsResource,
  type AnalyticsResourceData,
} from '@/lib/analytics/analytics.context';
import {
  analyticsId,
  analyticsPanelClose,
} from '@/lib/analytics/analytics.ids';
import { portalGraphqlClient } from '@/lib/graphql-client';
import {
  FiligranWebsiteUtmCampaign,
  withFiligranWebsiteUtm,
} from '@/utils/filigran-website-utm';
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  Textarea,
} from '@filigran/design-system';
import {
  PlatformIdentifier,
  useReachSalesAboutPlatformMutation,
} from '@graphql/generated';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

interface EeLearnMoreSheetProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  platformIdentifier: PlatformIdentifier;
  resource: AnalyticsResourceData;
}

const EE_OPENCTI_LEARN_MORE_URL = withFiligranWebsiteUtm(
  'https://filigran.io/offerings/opencti-enterprise-edition/',
  {
    campaign: FiligranWebsiteUtmCampaign.OTHER,
    content: 'one_click_deploy_opencti_enterprise_edition',
  }
);

const interestFormSchema = z.object({
  message: z.string().min(1, 'Required'),
});

const EeLearnMoreSheet = ({
  open,
  setOpen,
  platformIdentifier,
  resource,
}: EeLearnMoreSheetProps) => {
  const t = useTranslate();
  const closeLabel = t('Utils.Close');
  const defaultMessage = t(
    'Service.ShareableResources.Deploy.EELearnMore.DefaultMessage'
  );

  const form = useForm<z.infer<typeof interestFormSchema>>({
    resolver: zodResolver(interestFormSchema),
    defaultValues: { message: '' },
  });

  useEffect(() => {
    if (open) {
      form.reset({ message: '' });
    }
  }, [open, form]);

  const { mutate: commitContactUs, isPending: isInFlight } =
    useReachSalesAboutPlatformMutation(portalGraphqlClient, {
      onError: (error) => {
        showSnackbar({
          severity: 'error',
          title: t('Utils.Error'),
          description: t(
            `Error.Server.${error instanceof Error ? error.message : 'UnknownError'}`
          ),
        });
      },
      onSuccess: () => {
        trackEvent('generate_lead', {
          lead_source: 'Enterprise Edition contact',
          product: PRODUCT_LABELS[platformIdentifier],
        });
        showSnackbar({
          severity: 'success',
          title: t('Service.Trials.ReachOutToSalesSuccessTitle'),
          description: t('Service.Trials.ReachOutToSalesSuccessMessage'),
        });
        setOpen(false);
      },
    });

  const message = useWatch({
    control: form.control,
    name: 'message',
  });

  const handleSubmit = (values: z.infer<typeof interestFormSchema>) => {
    commitContactUs({
      message: values.message,
      // No platform: the Hub sends the signed-in user as the contact.
      platformId: null,
      platformIdentifier,
    });
  };

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}>
      <DrawerContent
        busy={isInFlight}
        {...analyticsResource(resource)}
        {...analyticsProduct(platformIdentifier)}
        {...analyticsPanelClose(closeLabel)}
        // The Drawer has no description slot
        aria-describedby={undefined}>
        <DrawerHeader
          title={t('Service.ShareableResources.Deploy.EELearnMore.Title')}
          badge={<EeBadge />}
          closeLabel={closeLabel}
        />
        <DrawerBody>
          <p className="content-base text-default-primary">
            {t('Service.ShareableResources.Deploy.EELearnMore.Subtitle')}
          </p>
          <div className="flex flex-1 flex-col">
            <div className="flex flex-col gap-4">
              <p className="text-sm font-semibold">
                {t('Service.ShareableResources.Deploy.EELearnMore.Heading')}
              </p>
              <p className="text-sm text-default-secondary">
                {t(
                  'Service.ShareableResources.Deploy.EELearnMore.FirstParagraph'
                )}
              </p>
              <p className="text-sm text-default-secondary">
                {t(
                  'Service.ShareableResources.Deploy.EELearnMore.SecondParagraph'
                )}
              </p>
            </div>
            <div className="mt-auto flex flex-col gap-6">
              <Separator />
              <div className="flex flex-col">
                <h3 className="text-sm font-semibold mb-2">
                  {t(
                    'Service.ShareableResources.Deploy.EELearnMore.EnterpriseEditionTitle'
                  )}
                </h3>
                <p className="text-sm text-default-secondary">
                  {t(
                    'Service.ShareableResources.Deploy.EELearnMore.EnterpriseEditionDescription'
                  )}
                </p>
                <Link
                  {...analyticsId('ee_details_open')}
                  target="_blank"
                  rel="noopener noreferrer"
                  href={EE_OPENCTI_LEARN_MORE_URL}
                  className="text-sm underline text-filigran-brand-primary w-fit">
                  {t('Service.ShareableResources.Deploy.EELearnMore.Link')}
                  <NewTabHint />
                </Link>
              </div>
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">
                  {t(
                    'Service.ShareableResources.Deploy.EELearnMore.InterestedTitle'
                  )}
                </h3>
                <p className="text-sm text-default-secondary">
                  {t(
                    'Service.ShareableResources.Deploy.EELearnMore.InterestedSubtitle'
                  )}
                </p>
                <Form {...form}>
                  <form
                    onSubmit={form.handleSubmit(handleSubmit)}
                    className="flex flex-col gap-2">
                    <FormField
                      control={form.control}
                      name="message"
                      render={({ field, fieldState }) => (
                        <Textarea
                          aria-label={t(
                            'Service.ShareableResources.Deploy.EELearnMore.InterestedTitle'
                          )}
                          rows={4}
                          placeholder={defaultMessage}
                          error={fieldState.error?.message}
                          {...field}
                        />
                      )}
                    />
                    <div className="flex justify-end">
                      <Button
                        {...analyticsId('ee_contact_submit')}
                        type="submit"
                        disabled={isInFlight || !message?.trim()}>
                        {t(
                          'Service.ShareableResources.Deploy.EELearnMore.SendButton'
                        )}
                      </Button>
                    </div>
                  </form>
                </Form>
              </div>
            </div>
          </div>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
};

export default EeLearnMoreSheet;
