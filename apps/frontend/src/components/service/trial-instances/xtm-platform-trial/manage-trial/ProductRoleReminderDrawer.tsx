'use client';

import { Separator } from '@/components/ui/separator';
import { useTranslate } from '@/hooks/use-translate';
import {
  analyticsId,
  analyticsPanelClose,
  type AnalyticsElementId,
} from '@/lib/analytics/analytics.ids';
import {
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTrigger,
} from '@filigran/design-system';
import { PlatformIdentifier } from '@graphql/generated';
import { Fragment } from 'react';
import { getBundleRolePanels } from './manage-trial.const';

interface ProductRoleReminderDrawerProps {
  products: PlatformIdentifier[];
  triggerAnalyticsId: AnalyticsElementId;
}

// Mounted inside the trial user dialog, the drawer is a React child of the
// dialog, so it opens above it and the form behind keeps its state
export const ProductRoleReminderDrawer = ({
  products,
  triggerAnalyticsId,
}: ProductRoleReminderDrawerProps) => {
  const t = useTranslate();
  const closeLabel = t('Utils.Close');
  const bundleRolePanels = getBundleRolePanels(products);

  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button
          {...analyticsId(triggerAnalyticsId)}
          type="button"
          priority="tertiary">
          {t('Service.Bundle.ManageTrial.RoleReminder.Button')}
        </Button>
      </DrawerTrigger>
      <DrawerContent
        size="md"
        {...analyticsPanelClose(closeLabel)}
        // The Drawer has no description slot
        aria-describedby={undefined}>
        <DrawerHeader
          title={t('Service.Bundle.ManageTrial.RoleReminder.Title')}
          closeLabel={closeLabel}
        />
        <DrawerBody>
          {bundleRolePanels.map(({ platform, roles, defaultRole }, index) => {
            const namespace = `Service.Bundle.ManageTrial.Roles.${platform}`;

            return (
              <Fragment key={platform}>
                {index > 0 && <Separator />}
                <section className="flex flex-col gap-2">
                  <h3 className="text-title-xs">
                    {t(`${namespace}.Title`, { count: roles.length })}
                  </h3>
                  {roles.map((role) => (
                    <p
                      key={role}
                      className="text-content-compact text-default-secondary">
                      <span className="font-bold text-title-xs">
                        {t(`${namespace}.${role}.Label`)}
                        {role === defaultRole &&
                          ` ${t('Service.Bundle.ManageTrial.Roles.DefaultSuffix')}`}
                        :{' '}
                      </span>
                      {t(`${namespace}.${role}.Description`)}
                    </p>
                  ))}
                </section>
              </Fragment>
            );
          })}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
};
