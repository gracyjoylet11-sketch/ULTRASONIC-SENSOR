import { AlertTriangle, WifiOff } from 'lucide-react';
import type { ThingSpeakErrorResponse } from '../types/telemetry';

interface CloudNoticeBannerProps {
  error: ThingSpeakErrorResponse;
  retryCount: number;
  onRetry: () => void;
  onOpenDeviceInfo: () => void;
}

export function CloudNoticeBanner({
  error,
  retryCount,
  onRetry,
  onOpenDeviceInfo,
}: CloudNoticeBannerProps) {
  const isPrivate = error.errorCode === 'CHANNEL_PRIVATE_OR_INVALID';

  return (
    <section
      role="alert"
      className="rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] p-5 text-[#78350F]"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          {isPrivate ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
          ) : (
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
          )}
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-[15px] font-semibold text-[#451A03]">
              {isPrivate
                ? `ThingSpeak Channel ${error.channelId} Requires Read Access`
                : 'ThingSpeak Cloud Connection Issue'}
            </h2>
            <p className="max-w-3xl text-[13px] leading-relaxed text-[#78350F]">
              {error.message ||
                'Unable to retrieve live readings from the telemetry API endpoint.'}
            </p>
            <p className="text-[12px] text-[#92400E]">
              No simulated or fabricated sensor readings are displayed.
              {isPrivate ? (
                <>
                  {' '}
                  Make channel <span className="font-mono font-medium">{error.channelId}</span>{' '}
                  public in ThingSpeak Sharing settings, or configure{' '}
                  <span className="font-mono font-medium">THINGSPEAK_READ_API_KEY</span> in your
                  server environment variables.
                </>
              ) : retryCount > 0 ? (
                <> Retrying automatically (attempt {retryCount}).</>
              ) : (
                <> The dashboard will automatically retry on the 15-second polling cycle.</>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 pl-8 md:pl-0">
          {isPrivate && (
            <button
              type="button"
              onClick={onOpenDeviceInfo}
              className="min-h-[38px] rounded-md border border-[#D97706]/40 bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#78350F] transition-colors hover:bg-[#FEF3C7] whitespace-nowrap shrink-0"
            >
              Setup Details
            </button>
          )}
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[38px] rounded-md bg-[#92400E] px-3.5 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-[#78350F] whitespace-nowrap shrink-0"
          >
            Retry Now
          </button>
        </div>
      </div>
    </section>
  );
}
