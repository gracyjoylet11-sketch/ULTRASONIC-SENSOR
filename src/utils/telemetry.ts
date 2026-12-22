import type {
  DetectionStatus,
  TelemetryReading,
  TelemetryStats,
  TimeRangeFilter,
} from '../types/telemetry';

export const DETECTION_THRESHOLD_CM = 50;
export const POLL_INTERVAL_SECONDS = 15;
export const DEFAULT_CHANNEL_ID = '3626947';

export function getDetectionLabel(status: DetectionStatus): string {
  switch (status) {
    case 'OBJECT_DETECTED':
      return 'OBJECT DETECTED';
    case 'NO_OBJECT_DETECTED':
      return 'NO OBJECT DETECTED';
    default:
      return 'SENSOR DATA UNAVAILABLE';
  }
}

export function formatDistance(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return value.toFixed(decimals);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatAxisTime(iso: string, range: TimeRangeFilter): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (range === '24h' || range === 'all') {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatRelativeAge(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return 'No readings received';
  const targetMs = Date.parse(iso);
  if (!Number.isFinite(targetMs)) return 'Invalid timestamp';
  const diffSec = Math.max(0, Math.floor((nowMs - targetMs) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ${diffMin % 60}m ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ${diffHr % 24}h ago`;
}

export function computeTelemetryStats(feeds: TelemetryReading[]): TelemetryStats {
  const valid = feeds.filter((f) => f.isValid && f.distanceCm !== null);
  const invalidCount = feeds.length - valid.length;

  if (valid.length === 0) {
    return {
      currentDistanceCm: null,
      minDistanceCm: null,
      maxDistanceCm: null,
      avgDistanceCm: null,
      totalFeeds: feeds.length,
      validReadings: 0,
      invalidReadings: invalidCount,
      objectDetectedCount: 0,
      clearCount: 0,
      detectionRatePercent: null,
      lastReadingTime: null,
      latestStatus: 'UNAVAILABLE',
      latestReading: null,
    };
  }

  let min = valid[0].distanceCm as number;
  let max = valid[0].distanceCm as number;
  let sum = 0;
  let detectedCount = 0;
  let clearCount = 0;

  for (const item of valid) {
    const d = item.distanceCm as number;
    if (d < min) min = d;
    if (d > max) max = d;
    sum += d;
    if (d < DETECTION_THRESHOLD_CM) {
      detectedCount += 1;
    } else {
      clearCount += 1;
    }
  }

  const latest = valid[valid.length - 1];
  const avg = sum / valid.length;

  return {
    currentDistanceCm: latest.distanceCm,
    minDistanceCm: min,
    maxDistanceCm: max,
    avgDistanceCm: Math.round(avg * 100) / 100,
    totalFeeds: feeds.length,
    validReadings: valid.length,
    invalidReadings: invalidCount,
    objectDetectedCount: detectedCount,
    clearCount,
    detectionRatePercent: Math.round((detectedCount / valid.length) * 1000) / 10,
    lastReadingTime: latest.createdAt,
    latestStatus: latest.status,
    latestReading: latest,
  };
}

export function filterReadingsByTimeRange(
  feeds: TelemetryReading[],
  range: TimeRangeFilter,
  nowMs: number
): TelemetryReading[] {
  if (range === 'all') return feeds;
  const durationMs =
    range === '1h' ? 3_600_000 : range === '6h' ? 21_600_000 : 86_400_000;
  const cutoff = nowMs - durationMs;
  return feeds.filter((entry) => {
    const ts = Date.parse(entry.createdAt);
    return Number.isFinite(ts) && ts >= cutoff;
  });
}

export function buildDistanceHistogram(feeds: TelemetryReading[]): Array<{
  range: string;
  count: number;
  isAlertZone: boolean;
}> {
  const bins = [
    { label: '0–25', min: 0, max: 25, count: 0, isAlertZone: true },
    { label: '25–50', min: 25, max: 50, count: 0, isAlertZone: true },
    { label: '50–100', min: 50, max: 100, count: 0, isAlertZone: false },
    { label: '100–200', min: 100, max: 200, count: 0, isAlertZone: false },
    { label: '200–300', min: 200, max: 300, count: 0, isAlertZone: false },
    { label: '300+', min: 300, max: Infinity, count: 0, isAlertZone: false },
  ];

  for (const item of feeds) {
    if (!item.isValid || item.distanceCm === null) continue;
    const d = item.distanceCm;
    const matched = bins.find((b) => d >= b.min && d < b.max);
    if (matched) matched.count += 1;
  }

  return bins.map((b) => ({
    range: `${b.label} cm`,
    count: b.count,
    isAlertZone: b.isAlertZone,
  }));
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function downloadReadingsCsv(feeds: TelemetryReading[], channelId: string): void {
  const headers = [
    'Serial Number',
    'Entry ID',
    'Timestamp (UTC)',
    'Distance (cm)',
    'Object Detection Status',
  ]
    .map(escapeCsvCell)
    .join(',');

  const sortedDesc = [...feeds].reverse();
  const rows = sortedDesc.map((feed, index) =>
    [
      index + 1,
      feed.entryId,
      feed.createdAt || 'N/A',
      feed.distanceCm !== null ? feed.distanceCm.toFixed(2) : 'N/A',
      getDetectionLabel(feed.status),
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const csv = [headers, ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `ultrasonic-readings-${channelId}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
