import { Lock, Server, ShieldCheck } from 'lucide-react';
import type {
  DeviceStatus,
  HealthResponse,
  ThingSpeakChannelInfo,
  ThingSpeakErrorResponse,
} from '../types/telemetry';
import { formatDateTime } from '../utils/telemetry';

interface DeviceInfoViewProps {
  channelId: string;
  channel: ThingSpeakChannelInfo | null;
  deviceStatus: DeviceStatus;
  cloudConnected: boolean;
  hasReadKeyConfigured: boolean;
  serverHealth: HealthResponse | null;
  error: ThingSpeakErrorResponse | null;
}

const PINOUT_ROWS = [
  { sensorPin: 'VCC', espPin: '5V (VIN)', notes: 'Power supply for HC-SR04 transmitter/receiver' },
  { sensorPin: 'GND', espPin: 'GND', notes: 'Common ground reference' },
  { sensorPin: 'TRIG', espPin: 'GPIO 5 (Output)', notes: '10 µs ultrasonic trigger pulse' },
  { sensorPin: 'ECHO', espPin: 'GPIO 18 (via divider)', notes: '5V → 3.3V voltage divider recommended' },
];

export function DeviceInfoView({
  channelId,
  channel,
  deviceStatus,
  cloudConnected,
  hasReadKeyConfigured,
  serverHealth,
  error,
}: DeviceInfoViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[20px] font-bold tracking-tight text-[#0B1628]">
          Device & Cloud Information
        </h2>
        <p className="mt-1 text-[13px] text-[#475569]">
          Hardware specifications, ThingSpeak channel settings, and server-side API security
          configuration.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cloud Channel Card */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Server className="h-5 w-5 text-[#2563EB]" aria-hidden="true" />
            <h3 className="text-[16px] font-semibold text-[#0B1628]">
              ThingSpeak Channel Configuration
            </h3>
          </div>
          <dl className="divide-y divide-[#E2E8F0] text-[13px]">
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Channel ID</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#0B1628]">{channelId}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Channel Name</dt>
              <dd className="text-right font-medium text-[#0B1628]">
                {channel?.name || 'Not retrieved yet'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Distance Data Field</dt>
              <dd className="font-mono text-[#0B1628]">
                field1 ({channel?.field1Label || 'Distance in cm'})
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Read Endpoint (via Proxy)</dt>
              <dd className="font-mono text-[12px] text-[#0B1628]">/api/thingspeak/feeds</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Polling Interval</dt>
              <dd className="font-mono tabular-nums text-[#0B1628]">
                {serverHealth?.pollIntervalSeconds ?? 15} seconds
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Connection State</dt>
              <dd
                className={`font-semibold ${
                  cloudConnected ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {cloudConnected ? 'Connected' : error?.errorCode || 'Disconnected'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">ESP32 Telemetry Status</dt>
              <dd className="font-semibold capitalize text-[#0B1628]">{deviceStatus}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Last Entry ID</dt>
              <dd className="font-mono tabular-nums text-[#0B1628]">
                {channel?.lastEntryId ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-[#64748B]">Channel Updated</dt>
              <dd className="font-mono tabular-nums text-[#0B1628]">
                {channel?.updatedAt ? formatDateTime(channel.updatedAt) : '—'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Security & Private Channel Setup */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#16A34A]" aria-hidden="true" />
            <h3 className="text-[16px] font-semibold text-[#0B1628]">
              Security & Private Channel Access
            </h3>
          </div>

          <div className="space-y-4 text-[13px] leading-relaxed text-[#475569]">
            <p>
              This application routes all ThingSpeak reads through a dedicated Node.js backend
              proxy (<span className="font-mono text-[#0B1628]">server.ts</span>). Your
              ThingSpeak Write API Key is never stored, loaded, or exposed in browser JavaScript.
            </p>

            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="inline-flex items-center gap-2 font-medium text-[#0B1628]">
                  <Lock className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                  Server-Side Read API Key
                </span>
                <span
                  className={`font-semibold ${
                    hasReadKeyConfigured ? 'text-[#15803D]' : 'text-[#B45309]'
                  }`}
                >
                  {hasReadKeyConfigured ? 'Configured' : 'Not set'}
                </span>
              </div>
              <p className="mt-2 text-[12px] text-[#64748B]">
                Only required if ThingSpeak Channel <span className="font-mono">{channelId}</span>{' '}
                is private. Set <span className="font-mono">THINGSPEAK_READ_API_KEY</span> in your
                server environment variables (never with a <span className="font-mono">VITE_</span>{' '}
                prefix).
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-[12px] font-semibold text-[#0B1628]">
                Direct Upstream Read URL (used by server)
              </p>
              <code className="block break-all rounded-md bg-[#0B1628] px-3.5 py-2.5 font-mono text-[12px] text-slate-200">
                https://api.thingspeak.com/channels/{channelId}/feeds.json?results=100
              </code>
            </div>

            <ul className="list-disc space-y-1.5 pl-5 text-[12px] text-[#475569]">
              <li>Write API Key is excluded from the web app and used only on the ESP32 firmware.</li>
              <li>Server validates channel ID format, response JSON, and numeric distance bounds.</li>
              <li>CSV exports neutralize spreadsheet formula characters automatically.</li>
            </ul>
          </div>
        </section>
      </div>

      {/* Hardware Specifications & Wiring Table */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
        <div className="border-b border-[#E2E8F0] p-5">
          <h3 className="text-[16px] font-semibold text-[#0B1628]">
            ESP32 & HC-SR04 Reference Hardware Configuration
          </h3>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Standard wiring and sensor operating specifications for the IoT edge node.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <th scope="col" className="px-5 py-3">HC-SR04 Pin</th>
                <th scope="col" className="px-5 py-3">ESP32 Connection</th>
                <th scope="col" className="px-5 py-3">Engineering Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {PINOUT_ROWS.map((row) => (
                <tr key={row.sensorPin} className="hover:bg-[#F8FAFC]">
                  <td className="px-5 py-3 font-mono font-semibold text-[#0B1628]">
                    {row.sensorPin}
                  </td>
                  <td className="px-5 py-3 font-mono text-[#2563EB]">{row.espPin}</td>
                  <td className="px-5 py-3 text-[#475569]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
