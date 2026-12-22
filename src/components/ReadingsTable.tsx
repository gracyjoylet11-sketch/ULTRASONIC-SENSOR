import { useMemo, useState } from 'react';
import { Search, Table as TableIcon } from 'lucide-react';
import type { DetectionStatus, TelemetryReading } from '../types/telemetry';
import { formatDateTime, formatDistance, getDetectionLabel } from '../utils/telemetry';

interface ReadingsTableProps {
  feeds: TelemetryReading[];
  maxRows?: number;
  title?: string;
  showControls?: boolean;
  isLoading: boolean;
  onViewAll?: () => void;
}

type StatusFilter = 'all' | DetectionStatus;

export function ReadingsTable({
  feeds,
  maxRows = 20,
  title = 'Recent Sensor Readings',
  showControls = false,
  isLoading,
  onViewAll,
}: ReadingsTableProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const ordered = useMemo(() => [...feeds].reverse(), [feeds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ordered.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      const formattedTime = formatDateTime(row.createdAt).toLowerCase();
      const distanceStr = row.distanceCm !== null ? row.distanceCm.toFixed(2) : '';
      return (
        String(row.entryId).includes(q) ||
        formattedTime.includes(q) ||
        distanceStr.includes(q) ||
        getDetectionLabel(row.status).toLowerCase().includes(q)
      );
    });
  }, [ordered, query, statusFilter]);

  const displayed = maxRows > 0 ? filtered.slice(0, maxRows) : filtered;

  return (
    <section
      aria-label={title}
      className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white"
    >
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0B1628]">{title}</h2>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Showing {displayed.length} of {filtered.length} records (newest first)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showControls && (
            <>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search entry, time, distance"
                  aria-label="Search sensor readings"
                  className="min-h-[36px] w-full rounded-md border border-[#CBD5E1] bg-white py-1.5 pl-9 pr-3 text-[13px] text-[#0B1628] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none sm:w-[220px]"
                />
              </div>

              <div
                role="group"
                aria-label="Filter by object detection status"
                className="inline-flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-1"
              >
                {(
                  [
                    { value: 'all', label: 'All' },
                    { value: 'OBJECT_DETECTED', label: 'Detected' },
                    { value: 'NO_OBJECT_DETECTED', label: 'Clear' },
                    { value: 'UNAVAILABLE', label: 'Invalid' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatusFilter(opt.value)}
                    aria-pressed={statusFilter === opt.value}
                    className={`min-h-[28px] rounded px-2.5 py-1 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === opt.value
                        ? 'bg-[#0B1628] text-white'
                        : 'text-[#475569] hover:text-[#0B1628]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {onViewAll && feeds.length > maxRows && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-[13px] font-medium text-[#2563EB] underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              View all {feeds.length} records
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
              <th scope="col" className="w-[72px] px-5 py-3">
                S.No
              </th>
              <th scope="col" className="px-5 py-3">
                Timestamp
              </th>
              <th scope="col" className="px-5 py-3 text-right">
                Distance (cm)
              </th>
              <th scope="col" className="px-5 py-3">
                Object Detection Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {isLoading && feeds.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td colSpan={4} className="px-5 py-3.5">
                    <div className="h-4 w-full animate-pulse rounded bg-[#F1F5F9]" />
                  </td>
                </tr>
              ))
            ) : displayed.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-12 text-center">
                  <TableIcon
                    className="mx-auto mb-2.5 h-7 w-7 text-[#94A3B8]"
                    aria-hidden="true"
                  />
                  <p className="text-[14px] font-medium text-[#0B1628]">
                    No sensor readings to display
                  </p>
                  <p className="mt-1 text-[12px] text-[#64748B]">
                    {feeds.length === 0
                      ? 'Once valid ThingSpeak records are available, they will appear here.'
                      : 'Adjust your search or status filter to view matching rows.'}
                  </p>
                </td>
              </tr>
            ) : (
              displayed.map((row, idx) => {
                const statusColor =
                  row.status === 'OBJECT_DETECTED'
                    ? 'text-[#B91C1C]'
                    : row.status === 'NO_OBJECT_DETECTED'
                      ? 'text-[#15803D]'
                      : 'text-[#64748B]';

                return (
                  <tr
                    key={`${row.entryId}-${row.createdAt}-${idx}`}
                    className="h-[44px] transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-2.5 font-mono tabular-nums text-[#64748B]">
                      {idx + 1}
                    </td>
                    <td className="px-5 py-2.5 font-mono tabular-nums text-[#0B1628]">
                      {row.createdAt ? formatDateTime(row.createdAt) : 'Invalid timestamp'}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B1628]">
                      {row.distanceCm !== null ? `${formatDistance(row.distanceCm, 1)} cm` : '—'}
                    </td>
                    <td className={`px-5 py-2.5 text-[12px] font-semibold ${statusColor}`}>
                      {getDetectionLabel(row.status)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
