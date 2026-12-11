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
  /** Notify when any aircraft comes within PROXIMITY_ALERT_RADIUS_M of the user's last known location. */
  proximityAlertsEnabled: boolean;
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

/**
 * The signed-in user's last known device location, kept fresh by the
 * browser (via the Geolocation API) whenever ARCTIC GLASS is open. There is no
 * true background location access from a website, so the monitoring job
 * checks against this last-known point even when the app itself is closed.
 */
export interface UserLocation {
  userId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  lastTriggeredAt: string | null;
  updatedAt: string;
}
