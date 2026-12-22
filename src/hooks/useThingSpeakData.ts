import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DeviceStatus,
  HealthResponse,
  TelemetryReading,
  ThingSpeakChannelInfo,
  ThingSpeakErrorResponse,
  ThingSpeakSuccessResponse,
} from '../types/telemetry';
import { DEFAULT_CHANNEL_ID, POLL_INTERVAL_SECONDS } from '../utils/telemetry';

export interface ThingSpeakHookState {
  channelId: string;
  channel: ThingSpeakChannelInfo | null;
  feeds: TelemetryReading[];
  deviceStatus: DeviceStatus;
  cloudConnected: boolean;
  hasReadKeyConfigured: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  error: ThingSpeakErrorResponse | null;
  lastSuccessfulUpdate: string | null;
  lastAttemptTime: string | null;
  nextRefreshIn: number;
  retryCount: number;
  serverHealth: HealthResponse | null;
  refreshNow: () => void;
}

const CLIENT_TIMEOUT_MS = 10_000;
const MAX_QUICK_RETRIES = 2;

export function useThingSpeakData(): ThingSpeakHookState {
  const [channelId, setChannelId] = useState<string>(DEFAULT_CHANNEL_ID);
  const [channel, setChannel] = useState<ThingSpeakChannelInfo | null>(null);
  const [feeds, setFeeds] = useState<TelemetryReading[]>([]);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>('offline');
  const [cloudConnected, setCloudConnected] = useState<boolean>(false);
  const [hasReadKeyConfigured, setHasReadKeyConfigured] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<ThingSpeakErrorResponse | null>(null);
  const [lastSuccessfulUpdate, setLastSuccessfulUpdate] = useState<string | null>(null);
  const [lastAttemptTime, setLastAttemptTime] = useState<string | null>(null);
  const [nextRefreshIn, setNextRefreshIn] = useState<number>(POLL_INTERVAL_SECONDS);
  const [retryCount, setRetryCount] = useState<number>(0);
  const [serverHealth, setServerHealth] = useState<HealthResponse | null>(null);

  const inFlightRef = useRef(false);
  const retryTimeoutRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as HealthResponse;
      if (!mountedRef.current) return;
      setServerHealth(data);
      setChannelId(data.channelId || DEFAULT_CHANNEL_ID);
      setHasReadKeyConfigured(Boolean(data.hasReadKeyConfigured));
    } catch {
      // Health check failures are surfaced by main telemetry poll
    }
  }, []);

  const fetchFeeds = useCallback(
    async (options?: { manual?: boolean; attempt?: number }) => {
      if (inFlightRef.current && !options?.manual) return;
      const attempt = options?.attempt ?? 0;

      if (retryTimeoutRef.current !== null) {
        window.clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }

      inFlightRef.current = true;
      if (attempt === 0) {
        setIsRefreshing(true);
      }
      setLastAttemptTime(new Date().toISOString());

      const controller = new AbortController();
      const timeoutHandle = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

      try {
        const response = await fetch('/api/thingspeak/feeds?results=100', {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });

        const contentType = response.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('application/json')) {
          const isNotFound = response.status === 404;
          const fallbackError: ThingSpeakErrorResponse = {
            ok: false,
            errorCode: isNotFound ? 'NOT_FOUND' : 'NETWORK_ERROR',
            upstreamStatus: response.status,
            channelId: DEFAULT_CHANNEL_ID,
            hasReadKeyConfigured,
            message: isNotFound
              ? 'The telemetry API endpoint (/api/thingspeak/feeds) was not found on this deployment. Redeploy with the api/ serverless functions and vercel.json included.'
              : `Received an unexpected non-JSON response (HTTP ${response.status}) from the telemetry server.`,
            fetchedAt: new Date().toISOString(),
          };
          if (!mountedRef.current) return;
          setCloudConnected(false);
          setDeviceStatus('offline');
          setError(fallbackError);
          setRetryCount(0);
          return;
        }

        const payload = (await response.json()) as Partial<
          ThingSpeakSuccessResponse | ThingSpeakErrorResponse
        >;

        if (!mountedRef.current) return;

        if (payload && payload.ok === true && Array.isArray((payload as ThingSpeakSuccessResponse).feeds)) {
          const success = payload as ThingSpeakSuccessResponse;
          setChannelId(success.channelId);
          setChannel(success.channel);
          setFeeds(success.feeds);
          setDeviceStatus(success.deviceStatus);
          setCloudConnected(true);
          setHasReadKeyConfigured(success.hasReadKeyConfigured);
          setError(null);
          setRetryCount(0);
          setLastSuccessfulUpdate(success.fetchedAt);
        } else {
          const errPayload = payload as Partial<ThingSpeakErrorResponse>;
          const normalizedError: ThingSpeakErrorResponse = {
            ok: false,
            errorCode: errPayload.errorCode || (response.status === 404 ? 'NOT_FOUND' : 'NETWORK_ERROR'),
            upstreamStatus: errPayload.upstreamStatus ?? response.status,
            upstreamBody: errPayload.upstreamBody,
            channelId: errPayload.channelId || DEFAULT_CHANNEL_ID,
            hasReadKeyConfigured: Boolean(errPayload.hasReadKeyConfigured),
            message:
              errPayload.message ||
              `Telemetry server returned an error (HTTP ${response.status}).`,
            fetchedAt: errPayload.fetchedAt || new Date().toISOString(),
          };

          setChannelId(normalizedError.channelId);
          setHasReadKeyConfigured(normalizedError.hasReadKeyConfigured);
          setCloudConnected(false);
          setDeviceStatus('offline');
          setError(normalizedError);

          // Do not auto-retry quickly on private channel / auth denial or missing endpoint
          if (
            normalizedError.errorCode !== 'CHANNEL_PRIVATE_OR_INVALID' &&
            normalizedError.errorCode !== 'NOT_FOUND' &&
            attempt < MAX_QUICK_RETRIES
          ) {
            const delayMs = 2000 * (attempt + 1);
            setRetryCount(attempt + 1);
            retryTimeoutRef.current = window.setTimeout(() => {
              void fetchFeeds({ attempt: attempt + 1 });
            }, delayMs);
          } else {
            setRetryCount(0);
          }
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const isAbort = err instanceof Error && err.name === 'AbortError';
        const networkError: ThingSpeakErrorResponse = {
          ok: false,
          errorCode: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
          channelId: DEFAULT_CHANNEL_ID,
          hasReadKeyConfigured,
          message: isAbort
            ? 'Request timed out while waiting for telemetry data.'
            : 'Unable to reach the monitoring server. Check your internet connection.',
          fetchedAt: new Date().toISOString(),
        };
        setCloudConnected(false);
        setDeviceStatus('offline');
        setError(networkError);

        if (attempt < MAX_QUICK_RETRIES) {
          const delayMs = 2000 * (attempt + 1);
          setRetryCount(attempt + 1);
          retryTimeoutRef.current = window.setTimeout(() => {
            void fetchFeeds({ attempt: attempt + 1 });
          }, delayMs);
        } else {
          setRetryCount(0);
        }
      } finally {
        window.clearTimeout(timeoutHandle);
        inFlightRef.current = false;
        if (mountedRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
          setNextRefreshIn(POLL_INTERVAL_SECONDS);
        }
      }
    },
    [hasReadKeyConfigured]
  );

  useEffect(() => {
    mountedRef.current = true;
    void fetchHealth();
    void fetchFeeds();

    const countdownInterval = window.setInterval(() => {
      setNextRefreshIn((prev) => {
        if (prev <= 1) {
          void fetchFeeds();
          return POLL_INTERVAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      mountedRef.current = false;
      window.clearInterval(countdownInterval);
      if (retryTimeoutRef.current !== null) {
        window.clearTimeout(retryTimeoutRef.current);
      }
    };
  }, [fetchFeeds, fetchHealth]);

  const refreshNow = useCallback(() => {
    setNextRefreshIn(POLL_INTERVAL_SECONDS);
    void fetchHealth();
    void fetchFeeds({ manual: true, attempt: 0 });
  }, [fetchFeeds, fetchHealth]);

  return {
    channelId,
    channel,
    feeds,
    deviceStatus,
    cloudConnected,
    hasReadKeyConfigured,
    isLoading,
    isRefreshing,
    error,
    lastSuccessfulUpdate,
    lastAttemptTime,
    nextRefreshIn,
    retryCount,
    serverHealth,
    refreshNow,
  };
}
