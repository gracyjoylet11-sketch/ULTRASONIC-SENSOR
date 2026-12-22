import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LineChart as LineChartIcon } from 'lucide-react';
import type { TelemetryReading, TimeRangeFilter } from '../types/telemetry';
import {
  DETECTION_THRESHOLD_CM,
  formatAxisTime,
  formatDateTime,
  getDetectionLabel,
} from '../utils/telemetry';

interface DistanceChartProps {
  feeds: TelemetryReading[];
  timeRange: TimeRangeFilter;
  onChangeTimeRange: (range: TimeRangeFilter) => void;
  isLoading: boolean;
  cloudConnected: boolean;
  height?: number;
}

const FILTER_OPTIONS: Array<{ value: TimeRangeFilter; label: string }> = [
  { value: '1h', label: '1 Hour' },
  { value: '6h', label: '6 Hours' },
  { value: '24h', label: '24 Hours' },
  { value: 'all', label: 'All Data' },
];

interface ChartDatum {
  entryId: number;
  createdAt: string;
  timeLabel: string;
  distanceCm: number;
  statusLabel: string;
  isDetected: boolean;
}

export function DistanceChart({
  feeds,
  timeRange,
  onChangeTimeRange,
  isLoading,
  cloudConnected,
  height = 320,
}: DistanceChartProps) {
  const chartData: ChartDatum[] = feeds
    .filter((f) => f.isValid && f.distanceCm !== null)
    .map((f) => ({
      entryId: f.entryId,
      createdAt: f.createdAt,
      timeLabel: formatAxisTime(f.createdAt, timeRange),
      distanceCm: f.distanceCm as number,
      statusLabel: getDetectionLabel(f.status),
      isDetected: f.status === 'OBJECT_DETECTED',
    }));

  return (
    <section
      aria-label="Real-time ultrasonic distance chart"
      className="rounded-lg border border-[#E2E8F0] bg-white p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0B1628]">
            Distance vs. Time
          </h2>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Latest {feeds.length} readings · Auto-updates every 15 seconds · Dashed red line marks{' '}
            {DETECTION_THRESHOLD_CM} cm threshold
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart time range filter"
          className="inline-flex w-fit items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = timeRange === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onChangeTimeRange(option.value)}
                aria-pressed={active}
                className={`min-h-[32px] rounded px-3 py-1 text-[12px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB] ${
                  active
                    ? 'bg-[#0B1628] text-white'
                    : 'text-[#475569] hover:text-[#0B1628]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading && chartData.length === 0 ? (
        <div
          style={{ height }}
          className="flex animate-pulse items-center justify-center rounded-md bg-[#F8FAFC] text-[13px] text-[#64748B]"
        >
          Loading sensor readings from ThingSpeak...
        </div>
      ) : chartData.length === 0 ? (
        <div
          style={{ height }}
          className="flex flex-col items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 text-center"
        >
          <LineChartIcon className="mb-3 h-8 w-8 text-[#94A3B8]" aria-hidden="true" />
          <p className="text-[14px] font-semibold text-[#0B1628]">
            {cloudConnected
              ? timeRange === 'all'
                ? 'No valid readings in this ThingSpeak channel yet'
                : `No readings recorded in the selected ${
                    FILTER_OPTIONS.find((o) => o.value === timeRange)?.label.toLowerCase()
                  } window`
              : 'Chart unavailable while disconnected from ThingSpeak'}
          </p>
          <p className="mt-1.5 max-w-md text-[12px] leading-relaxed text-[#64748B]">
            {cloudConnected && timeRange !== 'all'
              ? 'Switch to All Data to inspect older measurements stored on the channel.'
              : 'Real ESP32 measurements will plot automatically here as soon as valid field1 entries are retrieved.'}
          </p>
          {cloudConnected && timeRange !== 'all' && (
            <button
              type="button"
              onClick={() => onChangeTimeRange('all')}
              className="mt-4 min-h-[36px] rounded-md bg-[#0B1628] px-4 py-1.5 text-[12px] font-medium text-white hover:bg-[#162A4C]"
            >
              Show All Data
            </button>
          )}
        </div>
      ) : (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 20, left: 4, bottom: 8 }}>
              <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="timeLabel"
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: '#CBD5E1' }}
                minTickGap={28}
              />
              <YAxis
                unit=" cm"
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                tickLine={false}
                axisLine={false}
                width={58}
                domain={[0, (dataMax: number) => Math.max(60, Math.ceil(dataMax * 1.15))]}
              />
              <ReferenceLine
                y={DETECTION_THRESHOLD_CM}
                stroke="#DC2626"
                strokeDasharray="5 4"
                strokeWidth={1.5}
                label={{
                  value: '50 cm threshold',
                  position: 'insideTopRight',
                  fill: '#DC2626',
                  fontSize: 11,
                  fontFamily: 'IBM Plex Mono, monospace',
                }}
              />
              <Tooltip
                cursor={{ stroke: '#94A3B8', strokeWidth: 1, strokeDasharray: '4 4' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as ChartDatum;
                  return (
                    <div className="rounded-md border border-[#CBD5E1] bg-[#0B1628] px-3.5 py-2.5 text-white shadow-lg">
                      <p className="font-mono text-[11px] text-slate-300">
                        {formatDateTime(item.createdAt)}
                      </p>
                      <p className="mt-1 font-mono text-[18px] font-semibold tabular-nums text-white">
                        {item.distanceCm.toFixed(1)}{' '}
                        <span className="text-[12px] font-normal text-slate-400">cm</span>
                      </p>
                      <p
                        className={`mt-1 text-[11px] font-semibold ${
                          item.isDetected ? 'text-[#F87171]' : 'text-[#4ADE80]'
                        }`}
                      >
                        {item.statusLabel}
                      </p>
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="distanceCm"
                name="Distance (cm)"
                stroke="#2563EB"
                strokeWidth={2.25}
                dot={chartData.length <= 45 ? { r: 2.5, fill: '#2563EB', strokeWidth: 0 } : false}
                activeDot={{ r: 5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
