import type { TelemetryStats } from '../types/telemetry';
import { formatDateTime, formatDistance } from '../utils/telemetry';

interface StatsStripProps {
  stats: TelemetryStats;
  isLoading: boolean;
}

export function StatsStrip({ stats, isLoading }: StatsStripProps) {
  const items: Array<{ label: string; value: string; unit?: string; note: string }> = [
    {
      label: 'Current Distance',
      value: formatDistance(stats.currentDistanceCm, 1),
      unit: stats.currentDistanceCm !== null ? 'cm' : undefined,
      note: 'Latest valid feed',
    },
    {
      label: 'Minimum Distance',
      value: formatDistance(stats.minDistanceCm, 1),
      unit: stats.minDistanceCm !== null ? 'cm' : undefined,
      note: 'Closest recorded',
    },
    {
      label: 'Maximum Distance',
      value: formatDistance(stats.maxDistanceCm, 1),
      unit: stats.maxDistanceCm !== null ? 'cm' : undefined,
      note: 'Farthest recorded',
    },
    {
      label: 'Average Distance',
      value: formatDistance(stats.avgDistanceCm, 1),
      unit: stats.avgDistanceCm !== null ? 'cm' : undefined,
      note: `From ${stats.validReadings} valid`,
    },
    {
      label: 'Total Readings',
      value: String(stats.validReadings),
      note:
        stats.invalidReadings > 0
          ? `${stats.invalidReadings} invalid skipped`
          : `Of ${stats.totalFeeds} fetched`,
    },
    {
      label: 'Last Reading Time',
      value: stats.lastReadingTime ? formatDateTime(stats.lastReadingTime) : '—',
      note: stats.lastReadingTime ? 'Local browser time' : 'No timestamp',
    },
  ];

  return (
    <section
      aria-label="Distance statistics summary"
      className="grid grid-cols-2 divide-y divide-[#E2E8F0] overflow-hidden rounded-lg border border-[#E2E8F0] bg-white sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0"
    >
      {items.map((item, idx) => (
        <div
          key={item.label}
          className={`flex flex-col justify-between p-4 sm:p-5 ${
            idx % 2 === 1 ? 'border-l border-[#E2E8F0] sm:border-l-0' : ''
          } ${idx >= 3 ? 'sm:border-t sm:border-[#E2E8F0] lg:border-t-0' : ''}`}
        >
          <p className="text-[12px] font-medium text-[#475569]">{item.label}</p>
          <div className="mt-2 min-w-0">
            {isLoading && stats.totalFeeds === 0 ? (
              <div className="h-7 w-20 animate-pulse rounded bg-[#E2E8F0]" />
            ) : (
              <p
                className={`font-mono font-semibold tabular-nums text-[#0B1628] ${
                  item.label === 'Last Reading Time'
                    ? 'text-[13px] leading-snug'
                    : 'text-[24px] leading-tight'
                }`}
              >
                {item.value}
                {item.unit && (
                  <span className="ml-1 text-[13px] font-normal text-[#64748B]">
                    {item.unit}
                  </span>
                )}
              </p>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-[#64748B]">{item.note}</p>
        </div>
      ))}
    </section>
  );
}
