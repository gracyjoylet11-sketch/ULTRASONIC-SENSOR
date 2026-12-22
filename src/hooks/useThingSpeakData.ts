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

        const payload = (await response.json()) as
          | ThingSpeakSuccessResponse
          | ThingSpeakErrorResponse;

        if (!mountedRef.current) return;

        if (payload.ok) {
          setChannelId(payload.channelId);
          setChannel(payload.channel);
          setFeeds(payload.feeds);
          setDeviceStatus(payload.deviceStatus);
          setCloudConnected(true);
          setHasReadKeyConfigured(payload.hasReadKeyConfigured);
          setError(null);
          setRetryCount(0);
          setLastSuccessfulUpdate(payload.fetchedAt);
        } else {
          setChannelId(payload.channelId || DEFAULT_CHANNEL_ID);
          setHasReadKeyConfigured(payload.hasReadKeyConfigured);
          setCloudConnected(false);
          setDeviceStatus('offline');
          setError(payload);

          // Do not auto-retry quickly on private channel / auth denial; wait for next 15s cycle
          if (
            payload.errorCode !== 'CHANNEL_PRIVATE_OR_INVALID' &&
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
