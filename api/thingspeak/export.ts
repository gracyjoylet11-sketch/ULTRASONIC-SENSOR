const DEFAULT_CHANNEL_ID = '3626947';
const THINGSPEAK_BASE_URL = 'https://api.thingspeak.com';
const REQUEST_TIMEOUT_MS = 8500;
const DETECTION_THRESHOLD_CM = 50;

interface SimpleReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface SimpleRes {
  setHeader: (name: string, value: string) => unknown;
  status: (code: number) => SimpleRes;
  json: (body: unknown) => unknown;
  send: (body: string) => unknown;
}

interface ThingSpeakRawFeed {
  created_at?: string;
  entry_id?: number;
  field1?: string | null;
}

function getSafeChannelId(): string {
  const configured = (process.env.THINGSPEAK_CHANNEL_ID || DEFAULT_CHANNEL_ID).trim();
  return /^\d+$/.test(configured) ? configured : DEFAULT_CHANNEL_ID;
}

function parseResultsParam(raw: unknown, fallback: number, max: number): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const str = typeof value === 'string' ? value : '';
  if (!/^\d+$/.test(str)) return fallback;
  const parsed = Number.parseInt(str, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function parseDistanceCm(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text || !/^-?\d+(\.\d+)?$/.test(text)) return null;
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}

function csvEscape(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export default async function handler(req: SimpleReq, res: SimpleRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ ok: false, errorCode: 'METHOD_NOT_ALLOWED', message: 'Only GET requests are allowed.' });
    return;
  }

  const channelId = getSafeChannelId();
  const readApiKey = (process.env.THINGSPEAK_READ_API_KEY || '').trim();
  const resultsCount = parseResultsParam(req.query?.results, 100, 8000);

  const targetUrl = new URL(`/channels/${channelId}/feeds.json`, THINGSPEAK_BASE_URL);
  targetUrl.searchParams.set('results', String(resultsCount));
  if (readApiKey.length > 0) {
    targetUrl.searchParams.set('api_key', readApiKey);
  }

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    });

    const trimmed = (await upstream.text()).trim();
    if (!upstream.ok || trimmed === '-1' || trimmed === '0') {
      res.status(403).json({
        ok: false,
        errorCode: 'CHANNEL_PRIVATE_OR_INVALID',
        channelId,
        hasReadKeyConfigured: readApiKey.length > 0,
        message: `Unable to export readings from ThingSpeak channel ${channelId}.`,
        fetchedAt: new Date().toISOString(),
      });
      return;
    }

    const parsed = JSON.parse(trimmed) as { feeds?: ThingSpeakRawFeed[] };
    const rawFeeds = Array.isArray(parsed.feeds) ? parsed.feeds : [];

    const header = [
      'Serial Number',
      'Entry ID',
      'Timestamp (ISO 8601 UTC)',
      'Distance (cm)',
      'Object Detection Status',
      'Raw Field 1',
    ]
      .map(csvEscape)
      .join(',');

    const sortedDesc = [...rawFeeds].reverse();
    const rows = sortedDesc.map((entry, idx) => {
      const distanceCm = parseDistanceCm(entry.field1);
      const statusLabel =
        distanceCm === null
          ? 'SENSOR DATA UNAVAILABLE'
          : distanceCm < DETECTION_THRESHOLD_CM
            ? 'OBJECT DETECTED'
            : 'NO OBJECT DETECTED';
      return [
        idx + 1,
        typeof entry.entry_id === 'number' ? entry.entry_id : idx + 1,
        entry.created_at || 'N/A',
        distanceCm !== null ? distanceCm.toFixed(2) : 'N/A',
        statusLabel,
        entry.field1 ?? '',
      ]
        .map(csvEscape)
        .join(',');
    });

    const safeDate = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ultrasonic-channel-${channelId}-${safeDate}.csv"`
    );
    res.status(200).send([header, ...rows].join('\r\n'));
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'AbortError';
    res.status(isTimeout ? 504 : 503).json({
      ok: false,
      errorCode: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      channelId,
      message: isTimeout
        ? 'Export timed out while connecting to ThingSpeak.'
        : 'Unable to reach ThingSpeak Cloud for CSV export.',
      fetchedAt: new Date().toISOString(),
    });
  } finally {
    clearTimeout(timeoutHandle);
  }
}
