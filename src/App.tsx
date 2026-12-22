/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { AboutProjectView } from './components/AboutProjectView';
import { AnalyticsView } from './components/AnalyticsView';
import { CloudNoticeBanner } from './components/CloudNoticeBanner';
import { DeviceInfoView } from './components/DeviceInfoView';
import { DistanceChart } from './components/DistanceChart';
import { LiveDistanceHero } from './components/LiveDistanceHero';
import { ProjectHeader } from './components/ProjectHeader';
import { ReadingsTable } from './components/ReadingsTable';
import { Sidebar } from './components/Sidebar';
import { StatsStrip } from './components/StatsStrip';
import { useThingSpeakData } from './hooks/useThingSpeakData';
import type { NavSection, TimeRangeFilter } from './types/telemetry';
import {
  POLL_INTERVAL_SECONDS,
  computeTelemetryStats,
  downloadReadingsCsv,
  filterReadingsByTimeRange,
} from './utils/telemetry';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const telemetry = useThingSpeakData();

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stats = useMemo(
    () => computeTelemetryStats(telemetry.feeds),
    [telemetry.feeds]
  );

  const filteredFeeds = useMemo(
    () => filterReadingsByTimeRange(telemetry.feeds, timeRange, nowMs),
    [telemetry.feeds, timeRange, nowMs]
  );

  const handleExportCsv = () => {
    if (telemetry.feeds.length === 0) return;
    downloadReadingsCsv(filteredFeeds.length > 0 ? filteredFeeds : telemetry.feeds, telemetry.channelId);
  };

  return (
    <div className="flex min-h-screen bg-[#F4F6FA] text-[#0B1628]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        channelId={telemetry.channelId}
        cloudConnected={telemetry.cloudConnected}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <ProjectHeader
          deviceStatus={telemetry.deviceStatus}
          cloudConnected={telemetry.cloudConnected}
          isRefreshing={telemetry.isRefreshing}
          nowMs={nowMs}
          canExport={telemetry.feeds.length > 0}
          onRefresh={telemetry.refreshNow}
          onExportCsv={handleExportCsv}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1320px] flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          {telemetry.error && (
            <CloudNoticeBanner
              error={telemetry.error}
              retryCount={telemetry.retryCount}
              onRetry={telemetry.refreshNow}
              onOpenDeviceInfo={() => setActiveSection('device')}
            />
          )}

          {activeSection === 'overview' && (
            <>
              <LiveDistanceHero
                latestReading={stats.latestReading}
                status={stats.latestStatus}
                channelId={telemetry.channelId}
                lastSuccessfulUpdate={telemetry.lastSuccessfulUpdate}
                nextRefreshIn={telemetry.nextRefreshIn}
                pollIntervalSeconds={POLL_INTERVAL_SECONDS}
                isLoading={telemetry.isLoading}
                cloudConnected={telemetry.cloudConnected}
                nowMs={nowMs}
              />

              <StatsStrip stats={stats} isLoading={telemetry.isLoading} />

              <DistanceChart
                feeds={filteredFeeds}
                timeRange={timeRange}
                onChangeTimeRange={setTimeRange}
                isLoading={telemetry.isLoading}
                cloudConnected={telemetry.cloudConnected}
                height={320}
              />

              <ReadingsTable
                feeds={telemetry.feeds}
                maxRows={20}
                title="Latest Sensor Readings"
                isLoading={telemetry.isLoading}
                onViewAll={() => setActiveSection('history')}
              />
            </>
          )}

          {activeSection === 'live' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight text-[#0B1628]">
                  Live Distance Monitoring
                </h2>
                <p className="mt-1 text-[13px] text-[#475569]">
                  Real-time HC-SR04 telemetry synchronized with ThingSpeak Channel{' '}
                  <span className="font-mono">{telemetry.channelId}</span> every 15 seconds.
                </p>
              </div>

              <LiveDistanceHero
                latestReading={stats.latestReading}
                status={stats.latestStatus}
                channelId={telemetry.channelId}
                lastSuccessfulUpdate={telemetry.lastSuccessfulUpdate}
                nextRefreshIn={telemetry.nextRefreshIn}
                pollIntervalSeconds={POLL_INTERVAL_SECONDS}
                isLoading={telemetry.isLoading}
                cloudConnected={telemetry.cloudConnected}
                nowMs={nowMs}
              />

              <DistanceChart
                feeds={filteredFeeds}
                timeRange={timeRange}
                onChangeTimeRange={setTimeRange}
                isLoading={telemetry.isLoading}
                cloudConnected={telemetry.cloudConnected}
                height={360}
              />
            </div>
          )}

          {activeSection === 'history' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight text-[#0B1628]">
                  Historical Sensor Data
                </h2>
                <p className="mt-1 text-[13px] text-[#475569]">
                  Inspect, filter, and export the latest 100 ultrasonic distance entries stored in
                  ThingSpeak Field 1.
                </p>
              </div>

              <StatsStrip stats={stats} isLoading={telemetry.isLoading} />

              <ReadingsTable
                feeds={filteredFeeds}
                maxRows={100}
                title="Complete Retrieved Dataset"
                showControls
                isLoading={telemetry.isLoading}
              />
            </div>
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              feeds={telemetry.feeds}
              stats={stats}
              cloudConnected={telemetry.cloudConnected}
            />
          )}

          {activeSection === 'device' && (
            <DeviceInfoView
              channelId={telemetry.channelId}
              channel={telemetry.channel}
              deviceStatus={telemetry.deviceStatus}
              cloudConnected={telemetry.cloudConnected}
              hasReadKeyConfigured={telemetry.hasReadKeyConfigured}
              serverHealth={telemetry.serverHealth}
              error={telemetry.error}
            />
          )}

          {activeSection === 'about' && <AboutProjectView />}
        </main>

        <footer className="border-t border-[#E2E8F0] bg-white px-4 py-4 text-[12px] text-[#64748B] sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2">
            <span>Smart Ultrasonic Distance Monitoring System · ESP32 &amp; HC-SR04</span>
            <span className="font-mono tabular-nums">
              ThingSpeak Channel {telemetry.channelId} · Field 1 (cm)
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
