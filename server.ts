import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_CHANNEL_ID = '3626947';
const THINGSPEAK_BASE_URL = 'https://api.thingspeak.com';
const REQUEST_TIMEOUT_MS = 8500;
const DETECTION_THRESHOLD_CM = 50;
const ONLINE_WINDOW_MS = 120_000; // 2 minutes since latest valid upload

interface ThingSpeakRawChannel {
  id?: number;
  name?: string;
  description?: string;
  latitude?: string;
  longitude?: string;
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

interface NormalizedReading {
  entryId: number;
  createdAt: string;
  rawField1: string | null;
  distanceCm: number | null;
  isValid: boolean;
  status: 'OBJECT_DETECTED' | 'NO_OBJECT_DETECTED' | 'UNAVAILABLE';
}

function getSafeChannelId(): string {
  const configured = (process.env.THINGSPEAK_CHANNEL_ID || DEFAULT_CHANNEL_ID).trim();
  if (/^\d+$/.test(configured)) {
    return configured;
  }
  return DEFAULT_CHANNEL_ID;
}

function getReadApiKey(): string {
  return (process.env.THINGSPEAK_READ_API_KEY || '').trim();
}

function parseResultsParam(raw: unknown, fallback: number, max: number): number {
  const str = typeof raw === 'string' ? raw : '';
  if (!/^\d+$/.test(str)) return fallback;
  const parsed = Number.parseInt(str, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function parseDistanceCm(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  // Require strict decimal numeric syntax (rejects NaN, Infinity, mixed strings)
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value)) return null;
  // HC-SR04 valid physical range safety filter: negative values are invalid sensor errors
  if (value < 0) return null;
  return Math.round(value * 100) / 100;
}

function classifyDistance(distanceCm: number | null): 'OBJECT_DETECTED' | 'NO_OBJECT_DETECTED' | 'UNAVAILABLE' {
  if (distanceCm === null) return 'UNAVAILABLE';
  return distanceCm < DETECTION_THRESHOLD_CM ? 'OBJECT_DETECTED' : 'NO_OBJECT_DETECTED';
}

function csvEscape(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function deriveDeviceStatus(latestValidCreatedAt: string | null): 'online' | 'stale' | 'offline' {
  if (!latestValidCreatedAt) return 'offline';
  const parsedTime = Date.parse(latestValidCreatedAt);
  if (!Number.isFinite(parsedTime)) return 'offline';
  const ageMs = Date.now() - parsedTime;
  return ageMs <= ONLINE_WINDOW_MS ? 'online' : 'stale';
}

async function fetchThingSpeakFeeds(resultsCount: number) {
  const channelId = getSafeChannelId();
  const readApiKey = getReadApiKey();
  const fetchedAt = new Date().toISOString();

  // Construct URL strictly against hard-coded ThingSpeak origin (no user-controlled host)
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

      return {
        ok: false as const,
        status: isPrivateOrNotFound ? 403 : 502,
        payload: {
          ok: false,
          errorCode: isPrivateOrNotFound ? 'CHANNEL_PRIVATE_OR_INVALID' : 'UPSTREAM_HTTP_ERROR',
          upstreamStatus: upstream.status,
          upstreamBody: trimmed.slice(0, 64),
          channelId,
          hasReadKeyConfigured: readApiKey.length > 0,
          message: isPrivateOrNotFound
            ? readApiKey.length > 0
              ? `ThingSpeak denied access to channel ${channelId} (HTTP ${upstream.status}, response "${trimmed.slice(0, 16)}"). Verify THINGSPEAK_READ_API_KEY and channel ID on the server.`
              : `ThingSpeak channel ${channelId} returned HTTP ${upstream.status} ("${trimmed.slice(0, 16)}"). This channel is private or not yet public. Configure THINGSPEAK_READ_API_KEY in server environment variables or enable public sharing on ThingSpeak.`
            : `ThingSpeak API returned HTTP ${upstream.status}.`,
          fetchedAt,
        },
      };
    }

    let parsed: ThingSpeakRawResponse;
    try {
      parsed = JSON.parse(trimmed) as ThingSpeakRawResponse;
    } catch {
      return {
        ok: false as const,
        status: 502,
        payload: {
          ok: false,
          errorCode: 'INVALID_JSON',
          channelId,
          hasReadKeyConfigured: readApiKey.length > 0,
          message: 'ThingSpeak returned a malformed response that could not be parsed as JSON.',
          fetchedAt,
        },
      };
    }

    const rawFeeds = Array.isArray(parsed.feeds) ? parsed.feeds : [];
    const feeds: NormalizedReading[] = rawFeeds.map((entry, idx) => {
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

    return {
      ok: true as const,
      status: 200,
      payload: {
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
      },
    };
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'AbortError';
    return {
      ok: false as const,
      status: isTimeout ? 504 : 503,
      payload: {
        ok: false,
        errorCode: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
        channelId,
        hasReadKeyConfigured: readApiKey.length > 0,
        message: isTimeout
          ? `Connection to ThingSpeak Cloud timed out after ${REQUEST_TIMEOUT_MS / 1000} seconds.`
          : 'Unable to reach ThingSpeak Cloud. Check internet connectivity and try again.',
        fetchedAt,
      },
    };
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Security headers for proxied API responses
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const channelId = getSafeChannelId();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      channelId,
      readEndpointTemplate: `https://api.thingspeak.com/channels/${channelId}/feeds.json?results=100`,
      hasReadKeyConfigured: getReadApiKey().length > 0,
      detectionThresholdCm: DETECTION_THRESHOLD_CM,
      pollIntervalSeconds: 15,
      serverTime: new Date().toISOString(),
    });
  });

  app.get('/api/thingspeak/feeds', async (req: Request, res: Response) => {
    const resultsCount = parseResultsParam(req.query.results, 100, 1000);
    const result = await fetchThingSpeakFeeds(resultsCount);
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.payload);
  });

  app.get('/api/thingspeak/export.csv', async (req: Request, res: Response) => {
    const resultsCount = parseResultsParam(req.query.results, 100, 8000);
    const result = await fetchThingSpeakFeeds(resultsCount);
    res.setHeader('Cache-Control', 'no-store');

    if (!result.ok) {
      res.status(result.status).json(result.payload);
      return;
    }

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

    const sortedDesc = [...result.payload.feeds].reverse();
    const rows = sortedDesc.map((feed, idx) => {
      const statusLabel =
        feed.status === 'OBJECT_DETECTED'
          ? 'OBJECT DETECTED'
          : feed.status === 'NO_OBJECT_DETECTED'
            ? 'NO OBJECT DETECTED'
            : 'SENSOR DATA UNAVAILABLE';
      return [
        idx + 1,
        feed.entryId,
        feed.createdAt || 'N/A',
        feed.distanceCm !== null ? feed.distanceCm.toFixed(2) : 'N/A',
        statusLabel,
        feed.rawField1 ?? '',
      ]
        .map(csvEscape)
        .join(',');
    });

    const csvContent = [header, ...rows].join('\r\n');
    const safeDate = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="ultrasonic-channel-${result.payload.channelId}-${safeDate}.csv"`
    );
    res.status(200).send(csvContent);
  });

  // Return JSON 404 for unknown API paths so they don't fall through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, errorCode: 'NOT_FOUND', message: 'API endpoint not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('*', (_req: Request, res: Response) => {
      res.status(503).send('Application build output not found. Run npm run build first.');
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Ultrasonic Distance Monitoring server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
