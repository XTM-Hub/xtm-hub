import type { DocumentStatus } from '../../__generated__/resolvers-types';

export interface TeamsResourceItem {
  name: string | null;
  type: string | null;
  status: DocumentStatus;
  short_description: string | null;
  link: string;
  author_email: string | null;
}

export interface TeamsNotificationPayloadMap {
  resource_in_validation: {
    library: string;
    resource: TeamsResourceItem;
  };
  resource_not_published: {
    library: string;
    total_by_status: { draft: number; in_validation: number };
    resources: TeamsResourceItem[];
  };
  product_release_published: {
    title: string;
    description: string;
    release_link: string;
  };
}

export type TeamsNotificationEvent = keyof TeamsNotificationPayloadMap;

export const TEAMS_NOTIFICATION_QUEUES = {
  SEND: 'teams_notification.send',
  DEAD_LETTER: 'teams_notification.deadletter',
} as const;

export interface TeamsNotificationJobData<
  T extends TeamsNotificationEvent = TeamsNotificationEvent,
> {
  event: T;
  payload: TeamsNotificationPayloadMap[T];
}
