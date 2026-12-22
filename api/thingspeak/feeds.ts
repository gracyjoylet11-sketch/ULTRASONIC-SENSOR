const DEFAULT_CHANNEL_ID = '3626947';
const THINGSPEAK_BASE_URL = 'https://api.thingspeak.com';
const REQUEST_TIMEOUT_MS = 8500;
const DETECTION_THRESHOLD_CM = 50;
const ONLINE_WINDOW_MS = 120_000;

interface SimpleReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface SimpleRes {
  setHeader: (name: string, value: string) => unknown;
  status: (code: number) => SimpleRes;
  json: (body: unknown) => unknown;
}

interface ThingSpeakRawChannel {
  id?: number;
  name?: string;
  description?: string;
  field1?: string;
  created_at?: string;
  updated_at?: string;
  last_entry_id?: number;
}

interface ThingSpeakRawFeed {
  created_at?: string;
  entry_id?: number;
  field1?: string | null;
}

interface ThingSpeakRawResponse {
  channel?: ThingSpeakRawChannel;
  feeds?: ThingSpeakRawFeed[];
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

function classifyDistance(distanceCm: number | null): 'OBJECT_DETECTED' | 'NO_OBJECT_DETECTED' | 'UNAVAILABLE' {
  if (distanceCm === null) return 'UNAVAILABLE';
  return distanceCm < DETECTION_THRESHOLD_CM ? 'OBJECT_DETECTED' : 'NO_OBJECT_DETECTED';
}

function deriveDeviceStatus(latestValidCreatedAt: string | null): 'online' | 'stale' | 'offline' {
  if (!latestValidCreatedAt) return 'offline';
  const parsedTime = Date.parse(latestValidCreatedAt);
  if (!Number.isFinite(parsedTime)) return 'offline';
  return Date.now() - parsedTime <= ONLINE_WINDOW_MS ? 'online' : 'stale';
}

export default async function handler(req: SimpleReq, res: SimpleRes) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ ok: false, errorCode: 'METHOD_NOT_ALLOWED', message: 'Only GET requests are allowed.' });
    return;
  }

  const channelId = getSafeChannelId();
  const readApiKey = (process.env.THINGSPEAK_READ_API_KEY || '').trim();
  const resultsCount = parseResultsParam(req.query?.results, 100, 1000);
  const fetchedAt = new Date().toISOString();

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
      headers: {
        Accept: 'application/json',
        'Cache-Control': 'no-cache',
      },
    });

    const rawBody = await upstream.text();
    const trimmed = rawBody.trim();

    if (!upstream.ok || trimmed === '-1' || trimmed === '0') {
      const isPrivateOrNotFound =
        upstream.status === 400 ||
        upstream.status === 401 ||
        upstream.status === 403 ||
        trimmed === '-1' ||
        trimmed === '0';

      res.status(isPrivateOrNotFound ? 403 : 502).json({
        ok: false,
        errorCode: isPrivateOrNotFound ? 'CHANNEL_PRIVATE_OR_INVALID' : 'UPSTREAM_HTTP_ERROR',
        upstreamStatus: upstream.status,
        upstreamBody: trimmed.slice(0, 64),
        channelId,
        hasReadKeyConfigured: readApiKey.length > 0,
        message: isPrivateOrNotFound
          ? readApiKey.length > 0
            ? `ThingSpeak denied access to channel ${channelId} (HTTP ${upstream.status}, response "${trimmed.slice(0, 16)}"). Verify THINGSPEAK_READ_API_KEY and channel ID in Vercel Environment Variables.`
            : `ThingSpeak channel ${channelId} returned HTTP ${upstream.status} ("${trimmed.slice(0, 16)}"). This channel is private or not yet public. Configure THINGSPEAK_READ_API_KEY in server environment variables or enable public sharing on ThingSpeak.`
          : `ThingSpeak API returned HTTP ${upstream.status}.`,
        fetchedAt,
      });
      return;
    }

    let parsed: ThingSpeakRawResponse;
    try {
      parsed = JSON.parse(trimmed) as ThingSpeakRawResponse;
    } catch {
      res.status(502).json({
        ok: false,
        errorCode: 'INVALID_JSON',
        channelId,
        hasReadKeyConfigured: readApiKey.length > 0,
        message: 'ThingSpeak returned a malformed response that could not be parsed as JSON.',
        fetchedAt,
      });
      return;
    }

    const rawFeeds = Array.isArray(parsed.feeds) ? parsed.feeds : [];
    const feeds = rawFeeds.map((entry, idx) => {
      const rawField1 =
        entry.field1 === null || entry.field1 === undefined ? null : String(entry.field1);
      const distanceCm = parseDistanceCm(entry.field1);
      const createdAt =
        typeof entry.created_at === 'string' && Number.isFinite(Date.parse(entry.created_at))
          ? entry.created_at
          : '';
      return {
        entryId: typeof entry.entry_id === 'number' ? entry.entry_id : idx + 1,
        createdAt,
        rawField1,
        distanceCm,
        isValid: distanceCm !== null && createdAt.length > 0,
        status: classifyDistance(distanceCm),
      };
    });

    const validFeeds = feeds.filter((f) => f.isValid);
    const latestValid = validFeeds.length > 0 ? validFeeds[validFeeds.length - 1] : null;
    const deviceStatus = deriveDeviceStatus(latestValid?.createdAt ?? null);

    res.status(200).json({
      ok: true,
      fetchedAt,
      channelId,
      hasReadKeyConfigured: readApiKey.length > 0,
      deviceStatus,
      onlineWindowSeconds: ONLINE_WINDOW_MS / 1000,
      channel: {
        id: parsed.channel?.id ?? Number(channelId),
        name: parsed.channel?.name || `ThingSpeak Channel ${channelId}`,
        description: parsed.channel?.description || '',
        field1Label: parsed.channel?.field1 || 'Distance (cm)',
        createdAt: parsed.channel?.created_at || null,
        updatedAt: parsed.channel?.updated_at || null,
        lastEntryId: parsed.channel?.last_entry_id ?? null,
      },
      feeds,
    });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'AbortError';
    res.status(isTimeout ? 504 : 503).json({
      ok: false,
      errorCode: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      channelId,
      hasReadKeyConfigured: readApiKey.length > 0,
      message: isTimeout
        ? `Connection to ThingSpeak Cloud timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds.`
        : 'Unable to reach ThingSpeak Cloud. Check internet connectivity and try again.',
      fetchedAt,
    });
  } finally {
    clearTimeout(timeoutHandle);
  }
}
