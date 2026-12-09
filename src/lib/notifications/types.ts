/**
 * Shared types for watch alerts and notifications. Plain data so it can
 * cross the server/client boundary and be imported from both the cron job
 * and the browser-side provider/UI code.
 */

export type WatchTargetType = 'aircraft' | 'airport';

export interface AircraftAlertConditions {
  becomesActive?: boolean;
  becomesInactive?: boolean;
  appearsInArea?: boolean;
}

export interface AirportAlertConditions {
  activityNearby?: boolean;
  departuresArrivals?: boolean;
}

export type AlertConditions = AircraftAlertConditions | AirportAlertConditions;

export interface WatchAlert {
  id: string;
  userId: string;
  targetType: WatchTargetType;
  targetIdentifier: string;
  targetName: string | null;
  enabled: boolean;
  alertConditions: AlertConditions;
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRow {
  id: string;
  userId: string;
  notificationType: string;
  title: string;
  message: string;
  relatedIdentifier: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  updatedAt: string;
}

export interface PushSubscriptionRow {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: string;
}
