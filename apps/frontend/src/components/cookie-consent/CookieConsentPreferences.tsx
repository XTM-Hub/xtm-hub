'use client';

import {
  CONSENT_CATEGORIES,
  CONSENT_REGISTRY,
} from '@/components/cookie-consent/cookie-consent.consts';
import {
  type ConsentCategory,
  type ServiceConsent,
} from '@/components/cookie-consent/cookie-consent.types';
import {
  acceptAllConsent,
  getAllServices,
  getDefaultConsent,
  isCategoryAllowed,
  setCategoryConsent,
} from '@/components/cookie-consent/cookie-consent.utils';
import { useConsent } from '@/components/cookie-consent/CookieConsentProvider';
import { NewTabHint } from '@/components/ui/NewTabHint';
import { useTranslate } from '@/hooks/use-translate';
import { analyticsId } from '@/lib/analytics/analytics.ids';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  Switch,
} from '@filigran/design-system';
import { useState } from 'react';

const VISIBLE_CATEGORIES = CONSENT_CATEGORIES.filter(
  (category) => CONSENT_REGISTRY[category].services.length > 0
);

export const CookieConsentPreferences = () => {
  const t = useTranslate('CookieConsent');
  const { consent, isPreferencesOpen, closePreferences, save } = useConsent();
  const [draft, setDraft] = useState<ServiceConsent>(consent);
  const [openDrawers, setOpenDrawers] = useState<Record<string, boolean>>({});
  const [wasOpen, setWasOpen] = useState(isPreferencesOpen);

  if (isPreferencesOpen !== wasOpen) {
    setWasOpen(isPreferencesOpen);
    if (isPreferencesOpen) {
      setDraft(consent);
    }
  }

  const allServices = getAllServices();
  const allGranted =
    allServices.length > 0 &&
    allServices.every((service) => draft[service.id] === true);

  const setAll = (value: boolean) =>
    setDraft(value ? acceptAllConsent() : getDefaultConsent());

  const toggleCategory = (category: ConsentCategory, value: boolean) =>
    setDraft((current) => setCategoryConsent(current, category, value));

  const toggleService = (serviceId: string) =>
    setDraft((current) => ({ ...current, [serviceId]: !current[serviceId] }));

  const toggleDrawer = (category: ConsentCategory) =>
    setOpenDrawers((current) => ({
      ...current,
      [category]: !current[category],
    }));

  return (
    <Dialog
      open={isPreferencesOpen}
      onOpenChange={(open) => {
        if (!open) {
          closePreferences();
        }
      }}>
      <DialogContent>
        <DialogTitle>{t('Title')}</DialogTitle>
        <DialogDescription>{t('PreferencesIntro')}</DialogDescription>

        <DialogBody>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4 border-b border-elevation-subtle pb-4">
              <span className="body-compact">
                {t('PreferenceForAllServices')}
              </span>
              {/* eslint-disable-next-line no-restricted-syntax -- form field sent by its tagged submit button */}
              <Switch
                checked={allGranted}
                onCheckedChange={setAll}
                aria-label={t('PreferenceForAllServices')}
              />
            </div>

            <div className="flex flex-col gap-4 pl-6">
              {VISIBLE_CATEGORIES.map((category) => {
                const { required, services } = CONSENT_REGISTRY[category];
                return (
                  <div
                    key={category}
                    className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex flex-col gap-1">
                        <span className="body-base-medium">
                          {t(`Categories.${category}.Title`)}
                        </span>
                        <span className="body-base">
                          {t(`Categories.${category}.Description`)}
                        </span>
                        {services.length > 0 ? (
                          <Button
                            {...analyticsId('consent_category_services_toggle')}
                            priority="tertiary"
                            onClick={() => toggleDrawer(category)}
                            className="h-auto justify-start p-0 underline body-compact">
                            {t('ManageServices', { count: services.length })}
                          </Button>
                        ) : null}
                      </div>
                      {/* eslint-disable-next-line no-restricted-syntax -- form field sent by its tagged submit button */}
                      <Switch
                        checked={isCategoryAllowed(draft, category)}
                        disabled={required}
                        onCheckedChange={(value) =>
                          toggleCategory(category, value)
                        }
                        aria-label={t(`Categories.${category}.Title`)}
                      />
                    </div>

                    {services.length > 0 && openDrawers[category] ? (
                      <div className="ml-4 flex flex-col gap-3 border-l border-elevation-subtle pl-4">
                        {services.map((service) => (
                          <div
                            key={service.id}
                            className="flex items-start justify-between gap-4">
                            <div className="flex flex-col gap-1">
                              <span className="body-base-medium">
                                {service.name}
                              </span>
                              <div className="flex gap-3">
                                {service.readMoreUrl ? (
                                  <a
                                    {...analyticsId(
                                      'consent_service_details_open'
                                    )}
                                    href={service.readMoreUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="body-compact-link">
                                    {t('ReadMore')}
                                    <NewTabHint />
                                  </a>
                                ) : null}
                                {service.officialWebsiteUrl ? (
                                  <a
                                    {...analyticsId(
                                      'consent_service_website_open'
                                    )}
                                    href={service.officialWebsiteUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="body-compact-link">
                                    {t('ViewOfficialWebsite')}
                                    <NewTabHint />
                                  </a>
                                ) : null}
                              </div>
                            </div>
                            {/* eslint-disable-next-line no-restricted-syntax -- form field sent by its tagged submit button */}
                            <Switch
                              checked={draft[service.id] === true}
                              disabled={required}
                              onCheckedChange={() => toggleService(service.id)}
                              aria-label={service.name}
                            />
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            {...analyticsId('consent_preferences_submit')}
            onClick={() => save(draft)}>
            {t('Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
