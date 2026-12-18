import config from 'config';
import { z } from 'zod';
import {
  NewsFeedItemType,
  NewsFeedRedirectInput,
  OneClickDeployInput,
  PlatformConfigurationStatus,
  PlatformIdentifier,
} from '../../__generated__/resolvers-types';
import portalConfig from '../../config';
import { requestContext } from '../../context/request.context';
import { DocumentId } from '../../model/kanel/public/Document';
import OneClickDeployment, {
  OneClickDeploymentInitializer,
} from '../../model/kanel/public/OneClickDeployment';
import Organization from '../../model/kanel/public/Organization';
import { ServiceInstanceId } from '../../model/kanel/public/ServiceInstance';
import { UserId } from '../../model/kanel/public/User';
import { UserLoadUserBy } from '../../model/user';
import { isRequesterAdminPlatform } from '../../security/access';
import { esDbClient } from '../../thirdparty/elasticsearch/client';
import { withIndexPrefix } from '../../thirdparty/elasticsearch/index-prefix';
import { PgBossProducer } from '../../thirdparty/pgboss/producer';
import { TELEMETRY_QUEUES } from '../../thirdparty/pgboss/telemetry.jobs';
import { logApp } from '../../utils/app-logger.util';
import { ErrorCode } from '../../utils/error/error.code';
import { extractId } from '../../utils/utils';
import { DocumentApp } from '../document/document.app';
import { DocumentDomain } from '../document/domain/document.domain';
import { OrganizationDomain } from '../organization-management/organization/organization.domain';
import { RegistrationDomain } from '../registration/registration.domain';
import { platformIdentifierMappedByServiceDefinitionIdentifier } from '../registration/registration.mapping';
import { ServiceInstanceDomain } from '../service/instance/service-instance.domain';
import { OneClickDeploymentDomain } from './one-click-deployment.domain';
import { loadInstanceIdentity } from './telemetry-snapshot.domain';
import { TelemetryHelper } from './telemetry.helper';
import {
  OneClickDeployEvent,
  TelemetryEvent,
  TelemetryEventType,
} from './telemetry.types';

const TELEMETRY_INDEX = withIndexPrefix('telemetry');

// The platform id is a UUID. It comes from the query string, so anything else is dropped
const PLATFORM_ID_SCHEMA = z.uuid();

const parsePlatformId = (platformId: string | null | undefined) => {
  const parsed = PLATFORM_ID_SCHEMA.safeParse(platformId);
  return parsed.success ? parsed.data : undefined;
};

// The event only identifies the user and the organization when a user is logged in
const loadLoggedInIdentity = async (
  user: Pick<UserLoadUserBy, 'id' | 'selected_organization_id'> | undefined
): Promise<{ organization?: Organization; userId?: UserId }> => {
  if (!user) {
    return {};
  }
  try {
    const organization = await OrganizationDomain.loadOrganizationBy({
      id: user.selected_organization_id,
    });
    return { organization, userId: user.id };
  } catch (error) {
    logApp.error('Unable to load the organization for a telemetry event', {
      error,
    });
    return { userId: user.id };
  }
};

type NewsFeedRedirectEventData = Parameters<
  typeof TelemetryHelper.buildNewsFeedRedirectEvent
>[2];

const sendNewsFeedRedirectEvent = async (
  user: Pick<UserLoadUserBy, 'id' | 'selected_organization_id'> | undefined,
  data: NewsFeedRedirectEventData
): Promise<void> => {
  const { organization, userId } = await loadLoggedInIdentity(user);
  const event = TelemetryHelper.buildNewsFeedRedirectEvent(
    organization,
    userId,
    data
  );
  await TelemetryApp.sendTelemetryEvent(event);
};

// The input does not name the service instance: the document is read with the access restriction in the query
const isResourceReadable = async (resourceId: DocumentId) => {
  const document = await DocumentDomain.loadDocumentBy(
    { id: resourceId },
    { accessibleOnly: true }
  );
  return !!document;
};

const toOneClickDeploymentInitializer = (
  event: OneClickDeployEvent
): OneClickDeploymentInitializer => ({
  resource_id: event.resource_id,
  platform_id: event.platform_id,
  tenant_id: event.tenant_id ?? null,
  user_id: event.user_id ?? null,
  deployed_at: new Date(event['@timestamp']),
});

const useQueueProcessing = (): boolean =>
  config.get<boolean>('telemetry_use_queue_processing');

const getQueuedEventTypes = (): string[] =>
  config.get<string[]>('telemetry_queued_event_types');

// The durable instance identity is loaded once and cached for the process
// lifetime (it is seeded by the add_platform_metadata migration and never
// changes). A failed load resolves to 'unknown' for the in-flight events and
// only retries after a backoff window, so a persistent database outage does
// not trigger one identity query + one error log per emitted event.
const UNKNOWN_HUB_INSTANCE_ID = 'unknown';
const FAILED_IDENTITY_LOAD_BACKOFF_MS = 60_000;

let hubInstanceIdPromise: Promise<string> | undefined;
let lastFailedIdentityLoadAtMs: number | undefined;

const getHubInstanceId = (): Promise<string> => {
  if (hubInstanceIdPromise === undefined) {
    if (
      lastFailedIdentityLoadAtMs !== undefined &&
      Date.now() - lastFailedIdentityLoadAtMs < FAILED_IDENTITY_LOAD_BACKOFF_MS
    ) {
      return Promise.resolve(UNKNOWN_HUB_INSTANCE_ID);
    }
    hubInstanceIdPromise = loadInstanceIdentity().then(
      ({ instanceId }) => {
        lastFailedIdentityLoadAtMs = undefined;
        return instanceId;
      },
      (error) => {
        hubInstanceIdPromise = undefined;
        lastFailedIdentityLoadAtMs = Date.now();
        logApp.error('Failed to load hub instance identity for telemetry', {
          error,
        });
        return UNKNOWN_HUB_INSTANCE_ID;
      }
    );
  }
  return hubInstanceIdPromise;
};

/** Test-only: reset the memoized hub identity between test cases. */
export const resetHubIdentityCacheForTests = (): void => {
  hubInstanceIdPromise = undefined;
  lastFailedIdentityLoadAtMs = undefined;
};

/**
 * Stamp the emitting hub instance on the event before it leaves the process
 * (both the pg-boss and the synchronous ES paths go through this). Without
 * it the warehouse cannot tell production events apart from staging/dev
 * hubs replicating into the same pipeline.
 */
const withHubIdentity = async (
  event: TelemetryEvent
): Promise<TelemetryEvent> => ({
  ...event,
  hub_instance_id: await getHubInstanceId(),
  hub_environment: portalConfig.environment,
});

export const TelemetryApp = {
  async indexTelemetryEvent(event: TelemetryEvent) {
    await esDbClient.index({
      index: TELEMETRY_INDEX,
      document: event,
    });
  },

  async sendTelemetryEvent(rawEvent: TelemetryEvent) {
    try {
      const event = await withHubIdentity(rawEvent);
      if (useQueueProcessing()) {
        const queuedTypes = getQueuedEventTypes();
        if (
          queuedTypes.length === 0 ||
          queuedTypes.includes(event.event_type)
        ) {
          try {
            await PgBossProducer.send(TELEMETRY_QUEUES.EVENTS, { event });
          } catch (error) {
            logApp.error('Failed to enqueue telemetry event', { event, error });
          }
          return;
        }
      }
      TelemetryApp.indexTelemetryEvent(event).catch((error) => {
        logApp.error('Error sending telemetry event synchronously', {
          event,
          error,
        });
      });
    } catch (error) {
      logApp.error('Error sending telemetry event ', {
        event: rawEvent,
        error,
      });
    }
  },

  async getLastDeployments(
    platformId: string,
    tenantId: string | null,
    limit: number
  ): Promise<OneClickDeployment[]> {
    return OneClickDeploymentDomain.loadOneClickDeployments({
      filter: { platform_id: platformId, tenant_id: tenantId },
      limit,
    });
  },

  async countEventsByDocumentId(
    eventType: TelemetryEventType,
    documentId: string
  ) {
    return await esDbClient.count({
      index: TELEMETRY_INDEX,
      query: {
        bool: {
          filter: [
            { term: { event_type: eventType } },
            { term: { resource_id: documentId } },
          ],
        },
      },
    });
  },

  async sendOneClickDeployEvent({
    userId,
    input,
  }: {
    userId: UserId;
    input: OneClickDeployInput;
  }) {
    const user = requestContext.requireUser();
    const selected_organization_id = user.selected_organization_id;

    const selectedOrga = await OrganizationDomain.loadOrganizationBy({
      id: selected_organization_id,
    });
    if (!selectedOrga) {
      throw new Error(ErrorCode.OrganizationNotFound);
    }

    const serviceDefinition =
      await ServiceInstanceDomain.loadServiceDefinitionByServiceInstance(
        input.service_instance_id
      );

    if (!serviceDefinition) {
      throw new Error(ErrorCode.ServiceNotFound);
    }
    const platformServiceInstanceId = extractId<ServiceInstanceId>(
      input.platform_service_instance_id
    );
    // Only a registration of the selected organization is found: a platform admin is the only caller acting across organizations here
    const [platformConfiguration] =
      await RegistrationDomain.loadRegisteredPlatform(
        platformServiceInstanceId,
        { skipOrganizationFilter: isRequesterAdminPlatform() }
      );
    // The product comes from the registration, the input cannot contradict it
    if (
      !platformConfiguration ||
      platformConfiguration.status !== PlatformConfigurationStatus.Active ||
      platformIdentifierMappedByServiceDefinitionIdentifier[
        platformConfiguration.identifier
      ] !== input.platform_identifier
    ) {
      throw new Error(ErrorCode.PlatformConfigurationNotFound);
    }

    // An unknown document, one of another service instance and one the caller cannot read are refused alike
    const document = await DocumentApp.loadReadableDocument(
      input.resource_id,
      input.service_instance_id
    );

    const event = await TelemetryHelper.buildOneClickDeployEvent(
      selectedOrga,
      userId,
      serviceDefinition.identifier,
      input.platform_identifier,
      platformConfiguration.platform_id,
      platformConfiguration.platform_version ?? undefined,
      input.resource_id,
      // The title comes from the document: the client input cannot forge it
      document.name ?? '',
      platformConfiguration.tenant_id ?? undefined
    );
    await TelemetryApp.sendTelemetryEvent(event);

    try {
      await OneClickDeploymentDomain.insert(
        toOneClickDeploymentInitializer(event)
      );
    } catch (error) {
      logApp.error('Failed to persist one-click deployment to Postgres', {
        resource_id: event.resource_id,
        error,
      });
    }
  },

  // The external one is fire and forget: callers must not await it on the response path.
  async sendExternalNewsFeedRedirectEvent({
    user,
    newsFeedItemId,
    newsFeedItemType,
    platformIdentifier,
    destinationHost,
    platformId,
  }: {
    user: Pick<UserLoadUserBy, 'id' | 'selected_organization_id'> | undefined;
    newsFeedItemId: string;
    newsFeedItemType: NewsFeedItemType;
    // The product the item was given to: buildNewsFeedRedirectEvent turns it into the target_product of the event,
    // which tells the clicks of OpenAEV and OpenCTI apart
    platformIdentifier: PlatformIdentifier;
    destinationHost: string;
    platformId: unknown;
  }): Promise<void> {
    await sendNewsFeedRedirectEvent(user, {
      news_feed_item_id: newsFeedItemId,
      news_feed_item_type: newsFeedItemType,
      platform_identifier: platformIdentifier,
      destination_host: destinationHost,
      platform_id: parsePlatformId(
        typeof platformId === 'string' ? platformId : undefined
      ),
    });
  },

  // The input comes from the query string of a link: it is validated, and a service without telemetry is ignored
  // (debug only, since anyone logged in can send one) rather than reported as an error
  async sendResourceNewsFeedRedirectEvent({
    user,
    input,
  }: {
    user: Pick<UserLoadUserBy, 'id' | 'selected_organization_id'>;
    input: NewsFeedRedirectInput;
  }): Promise<void> {
    if (!TelemetryHelper.shouldSendEventForService(input.service_identifier)) {
      logApp.debug(
        'Ignored a news feed redirect event for a service without telemetry',
        { service: input.service_identifier }
      );
      return;
    }

    // A stale link must not show an error: an unknown document and one the caller cannot read are dropped alike
    if (input.resource_id && !(await isResourceReadable(input.resource_id))) {
      logApp.warn(
        'Ignored a news feed redirect event for an unknown or unreadable document',
        { resource_id: input.resource_id }
      );
      return;
    }

    await sendNewsFeedRedirectEvent(user, {
      service: input.service_identifier,
      resource_id: input.resource_id ?? undefined,
      platform_id: parsePlatformId(input.platform_id),
      platform_identifier: input.platform_identifier ?? undefined,
      utm_content: input.utm_content ?? undefined,
    });
  },
};
