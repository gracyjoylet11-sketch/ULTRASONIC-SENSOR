import { Download, Menu, RefreshCw } from 'lucide-react';
import type { DeviceStatus } from '../types/telemetry';
import { formatDateTime } from '../utils/telemetry';

interface ProjectHeaderProps {
  deviceStatus: DeviceStatus;
  cloudConnected: boolean;
  isRefreshing: boolean;
  nowMs: number;
  canExport: boolean;
  onRefresh: () => void;
  onExportCsv: () => void;
  onOpenMobileMenu: () => void;
}

export function ProjectHeader({
  deviceStatus,
  cloudConnected,
  isRefreshing,
  nowMs,
  canExport,
  onRefresh,
  onExportCsv,
  onOpenMobileMenu,
}: ProjectHeaderProps) {
  const formattedNow = formatDateTime(new Date(nowMs).toISOString());

  const espStatusMeta =
    deviceStatus === 'online'
      ? { label: 'ESP32 Online', color: 'text-[#15803D]', dot: 'bg-[#16A34A]' }
      : deviceStatus === 'stale'
        ? { label: 'ESP32 Idle', color: 'text-[#B45309]', dot: 'bg-[#D97706]' }
        : { label: 'ESP32 Offline', color: 'text-[#475569]', dot: 'bg-[#64748B]' };

  const cloudStatusMeta = cloudConnected
    ? { label: 'Cloud Connected', color: 'text-[#15803D]', dot: 'bg-[#16A34A]' }
    : { label: 'Cloud Disconnected', color: 'text-[#B91C1C]', dot: 'bg-[#DC2626]' };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] text-[#0B1628] hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-[16px] font-bold tracking-tight text-[#0B1628] sm:text-[18px]">
              Smart Ultrasonic Distance Monitoring System
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#475569]">
              <span className="whitespace-nowrap">ESP32 Based IoT Distance Monitoring</span>
              <span aria-hidden="true" className="hidden text-[#CBD5E1] sm:inline">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${espStatusMeta.color}`}
              >
                <span className={`h-2 w-2 rounded-full ${espStatusMeta.dot}`} aria-hidden="true" />
                {espStatusMeta.label}
              </span>
              <span aria-hidden="true" className="text-[#CBD5E1]">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${cloudStatusMeta.color}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${cloudStatusMeta.dot}`}
                  aria-hidden="true"
                />
                {cloudStatusMeta.label}
              </span>
              <span aria-hidden="true" className="hidden text-[#CBD5E1] md:inline">
                ·
              </span>
              <time
                dateTime={new Date(nowMs).toISOString()}
                className="hidden font-mono tabular-nums text-[#64748B] whitespace-nowrap md:inline"
              >
                {formattedNow}
              </time>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onExportCsv}
            disabled={!canExport}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[13px] font-medium text-[#0B1628] transition-colors duration-150 hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-[#475569]" aria-hidden="true" />
            <span className="hidden sm:inline">Export CSV</span>
            <span className="sm:hidden">CSV</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#0B1628] px-4 py-2 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#162A4C] disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isRefreshing ? 'Refreshing' : 'Refresh Data'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
