import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import type { TelemetryReading, TelemetryStats } from '../types/telemetry';
import { buildDistanceHistogram, formatDistance } from '../utils/telemetry';

interface AnalyticsViewProps {
  feeds: TelemetryReading[];
  stats: TelemetryStats;
  cloudConnected: boolean;
}

export function AnalyticsView({ feeds, stats, cloudConnected }: AnalyticsViewProps) {
  const histogram = buildDistanceHistogram(feeds);
  const hasValid = stats.validReadings > 0;
  const clearRate =
    hasValid && stats.detectionRatePercent !== null
      ? Math.max(0, Math.round((100 - stats.detectionRatePercent) * 10) / 10)
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[20px] font-bold tracking-tight text-[#0B1628]">
          Distance Analytics
        </h2>
        <p className="mt-1 text-[13px] text-[#475569]">
          Statistical breakdown calculated strictly from actual ThingSpeak channel measurements.
        </p>
      </div>

      {/* Key Analytical Metrics */}
      <section className="grid grid-cols-1 divide-y divide-[#E2E8F0] overflow-hidden rounded-lg border border-[#E2E8F0] bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
        <div className="p-5">
          <p className="text-[12px] font-medium text-[#475569]">Detection Rate (&lt; 50 cm)</p>
          <p className="mt-2 font-mono text-[28px] font-semibold tabular-nums text-[#DC2626]">
            {stats.detectionRatePercent !== null ? `${stats.detectionRatePercent.toFixed(1)}%` : '—'}
          </p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            {stats.objectDetectedCount} of {stats.validReadings} valid readings
          </p>
        </div>

        <div className="border-[#E2E8F0] p-5">
          <p className="text-[12px] font-medium text-[#475569]">Clear Rate (≥ 50 cm)</p>
          <p className="mt-2 font-mono text-[28px] font-semibold tabular-nums text-[#16A34A]">
            {clearRate !== null ? `${clearRate.toFixed(1)}%` : '—'}
          </p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            {stats.clearCount} of {stats.validReadings} valid readings
          </p>
        </div>

        <div className="border-t border-[#E2E8F0] p-5 lg:border-t-0">
          <p className="text-[12px] font-medium text-[#475569]">Measured Span</p>
          <p className="mt-2 font-mono text-[28px] font-semibold tabular-nums text-[#0B1628]">
            {stats.minDistanceCm !== null && stats.maxDistanceCm !== null
              ? `${formatDistance(stats.maxDistanceCm - stats.minDistanceCm, 1)} cm`
              : '—'}
          </p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Max minus min distance
          </p>
        </div>

        <div className="border-t border-[#E2E8F0] p-5 lg:border-t-0">
          <p className="text-[12px] font-medium text-[#475569]">Data Integrity</p>
          <p className="mt-2 font-mono text-[28px] font-semibold tabular-nums text-[#0B1628]">
            {stats.totalFeeds > 0
              ? `${Math.round((stats.validReadings / stats.totalFeeds) * 100)}%`
              : '—'}
          </p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            {stats.invalidReadings} missing/invalid entries ignored
          </p>
        </div>
      </section>

      {/* Distance Distribution Histogram */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="mb-5">
          <h3 className="text-[16px] font-semibold text-[#0B1628]">
            Distance Distribution Histogram
          </h3>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Red bars represent readings below 50 cm (object detected). Blue bars represent clear
            readings (50 cm or above).
          </p>
        </div>

        {!hasValid ? (
          <div className="flex h-[280px] flex-col items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 text-center">
            <BarChart3 className="mb-3 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
            <p className="text-[14px] font-semibold text-[#0B1628]">
              {cloudConnected
                ? 'Not enough valid data to compute histogram'
                : 'Analytics unavailable while disconnected from ThingSpeak'}
            </p>
            <p className="mt-1 max-w-md text-[12px] text-[#64748B]">
              Real distance distribution buckets populate automatically once ThingSpeak returns
              valid readings.
            </p>
          </div>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogram} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="range"
                  tick={{ fontSize: 11, fill: '#475569', fontFamily: 'IBM Plex Mono, monospace' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as {
                      range: string;
                      count: number;
                      isAlertZone: boolean;
                    };
                    return (
                      <div className="rounded-md border border-[#CBD5E1] bg-[#0B1628] px-3 py-2 text-[12px] text-white shadow-lg">
                        <p className="font-mono text-slate-300">{row.range}</p>
                        <p className="mt-0.5 font-mono font-semibold tabular-nums">
                          {row.count} {row.count === 1 ? 'reading' : 'readings'}
                        </p>
                        <p
                          className={`mt-0.5 text-[11px] ${
                            row.isAlertZone ? 'text-[#F87171]' : 'text-[#60A5FA]'
                          }`}
                        >
                          {row.isAlertZone ? 'Detection Zone (< 50 cm)' : 'Clear Zone (≥ 50 cm)'}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {histogram.map((entry) => (
                    <Cell
                      key={entry.range}
                      fill={entry.isAlertZone ? '#DC2626' : '#2563EB'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Proportional Detection Split Bar */}
      {hasValid && stats.detectionRatePercent !== null && (
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
          <h3 className="text-[16px] font-semibold text-[#0B1628]">
            Object Detection Ratio
          </h3>
          <div className="mt-4 flex h-4 w-full overflow-hidden rounded bg-[#E2E8F0]">
            <div
              className="h-full bg-[#DC2626] transition-[width] duration-300"
              style={{ width: `${stats.detectionRatePercent}%` }}
            />
            <div
              className="h-full bg-[#16A34A] transition-[width] duration-300"
              style={{ width: `${clearRate ?? 0}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#475569]">
            <span className="font-medium text-[#B91C1C]">
              Object Detected (&lt; 50 cm):{' '}
              <span className="font-mono tabular-nums">
                {stats.objectDetectedCount} ({stats.detectionRatePercent.toFixed(1)}%)
              </span>
            </span>
            <span className="font-medium text-[#15803D]">
              No Object Detected (≥ 50 cm):{' '}
              <span className="font-mono tabular-nums">
                {stats.clearCount} ({(clearRate ?? 0).toFixed(1)}%)
              </span>
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
