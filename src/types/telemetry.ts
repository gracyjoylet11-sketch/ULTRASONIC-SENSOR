export type DetectionStatus = 'OBJECT_DETECTED' | 'NO_OBJECT_DETECTED' | 'UNAVAILABLE';

export type DeviceStatus = 'online' | 'stale' | 'offline';

export type TimeRangeFilter = '1h' | '6h' | '24h' | 'all';

export type NavSection =
  | 'overview'
  | 'live'
  | 'history'
  | 'analytics'
  | 'device'
  | 'about';

export interface TelemetryReading {
  entryId: number;
  createdAt: string;
  rawField1: string | null;
  distanceCm: number | null;
  isValid: boolean;
  status: DetectionStatus;
}

export interface ThingSpeakChannelInfo {
  id: number;
  name: string;
  description: string;
  field1Label: string;
  createdAt: string | null;
  updatedAt: string | null;
  lastEntryId: number | null;
}

export interface ThingSpeakSuccessResponse {
  ok: true;
  fetchedAt: string;
  channelId: string;
  hasReadKeyConfigured: boolean;
  deviceStatus: DeviceStatus;
  onlineWindowSeconds: number;
  channel: ThingSpeakChannelInfo;
  feeds: TelemetryReading[];
}

export interface ThingSpeakErrorResponse {
  ok: false;
  errorCode:
    | 'CHANNEL_PRIVATE_OR_INVALID'
    | 'UPSTREAM_HTTP_ERROR'
    | 'INVALID_JSON'
    | 'TIMEOUT'
    | 'NETWORK_ERROR'
    | 'NOT_FOUND';
  upstreamStatus?: number;
  upstreamBody?: string;
  channelId: string;
  hasReadKeyConfigured: boolean;
  message: string;
  fetchedAt: string;
}

export interface HealthResponse {
  status: string;
  channelId: string;
  readEndpointTemplate: string;
  hasReadKeyConfigured: boolean;
  detectionThresholdCm: number;
  pollIntervalSeconds: number;
  serverTime: string;
}

export interface TelemetryStats {
  currentDistanceCm: number | null;
  minDistanceCm: number | null;
  maxDistanceCm: number | null;
  avgDistanceCm: number | null;
  totalFeeds: number;
  validReadings: number;
  invalidReadings: number;
  objectDetectedCount: number;
  clearCount: number;
  detectionRatePercent: number | null;
  lastReadingTime: string | null;
  latestStatus: DetectionStatus;
  latestReading: TelemetryReading | null;
}
