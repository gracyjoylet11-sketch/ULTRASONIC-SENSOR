import { AlertCircle, CheckCircle2, Clock, Radio, ShieldAlert } from 'lucide-react';
import type { DetectionStatus, TelemetryReading } from '../types/telemetry';
import {
  DETECTION_THRESHOLD_CM,
  formatDateTime,
  formatDistance,
  formatRelativeAge,
  getDetectionLabel,
} from '../utils/telemetry';

interface LiveDistanceHeroProps {
  latestReading: TelemetryReading | null;
  status: DetectionStatus;
  channelId: string;
  lastSuccessfulUpdate: string | null;
  nextRefreshIn: number;
  pollIntervalSeconds: number;
  isLoading: boolean;
  cloudConnected: boolean;
  nowMs: number;
}

function UltrasonicBeamDiagram({
  distanceCm,
  status,
}: {
  distanceCm: number | null;
  status: DetectionStatus;
}) {
  const maxScaleCm = 200;
  const clamped =
    distanceCm !== null ? Math.max(4, Math.min(distanceCm, maxScaleCm)) : null;
  const ratio = clamped !== null ? clamped / maxScaleCm : 0.65;
  const beamStartX = 96;
  const beamEndMaxX = 438;
  const targetX =
    clamped !== null
      ? Math.round(beamStartX + 28 + ratio * (beamEndMaxX - beamStartX - 28))
      : beamEndMaxX - 10;
  const thresholdX = Math.round(
    beamStartX + 28 + (DETECTION_THRESHOLD_CM / maxScaleCm) * (beamEndMaxX - beamStartX - 28)
  );

  const accentColor =
    status === 'OBJECT_DETECTED'
      ? '#EF4444'
      : status === 'NO_OBJECT_DETECTED'
        ? '#22C55E'
        : '#64748B';

  return (
    <div className="rounded-md border border-white/10 bg-[#060D19]/70 p-4">
      <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
        <span>HC-SR04 Acoustic Beam Scale</span>
        <span className="font-mono tabular-nums">0 – {maxScaleCm} cm reference</span>
      </div>
      <svg
        viewBox="0 0 480 128"
        role="img"
        aria-label={
          distanceCm !== null
            ? `Ultrasonic sensor measuring ${distanceCm.toFixed(1)} centimetres`
            : 'Ultrasonic sensor awaiting live distance measurement'
        }
        className="h-[118px] w-full"
      >
        <defs>
          <linearGradient id="beamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.42" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.06" />
          </linearGradient>
        </defs>

        {/* Reference rail */}
        <line
          x1={beamStartX}
          y1="104"
          x2={beamEndMaxX}
          y2="104"
          stroke="#334155"
          strokeWidth="1"
        />
        {[0, 50, 100, 150, 200].map((mark) => {
          const x =
            mark === 0
              ? beamStartX
              : Math.round(
                  beamStartX + 28 + (mark / maxScaleCm) * (beamEndMaxX - beamStartX - 28)
                );
          return (
            <g key={mark}>
              <line x1={x} y1="99" x2={x} y2="109" stroke="#475569" strokeWidth="1" />
              <text
                x={x}
                y="122"
                textAnchor="middle"
                fill={mark === 50 ? '#F87171' : '#94A3B8'}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {mark}
              </text>
            </g>
          );
        })}

        {/* 50 cm threshold vertical guide */}
        <line
          x1={thresholdX}
          y1="16"
          x2={thresholdX}
          y2="100"
          stroke="#EF4444"
          strokeOpacity="0.55"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <text
          x={thresholdX}
          y="12"
          textAnchor="middle"
          fill="#FCA5A5"
          fontSize="9.5"
          fontFamily="IBM Plex Mono, monospace"
        >
          50 cm limit
        </text>

        {/* Acoustic beam cone */}
        {distanceCm !== null ? (
          <>
            <polygon
              points={`${beamStartX},50 ${targetX},26 ${targetX},86 ${beamStartX},62`}
              fill="url(#beamGrad)"
            />
            {[0, 1, 2].map((waveIdx) => {
              const offset = waveIdx * 18;
              return (
                <path
                  key={waveIdx}
                  className="sonar-wave"
                  style={{ animationDelay: `${waveIdx * 0.5}s` }}
                  d={`M ${beamStartX + 12 + offset} 42 Q ${beamStartX + 22 + offset} 56 ${beamStartX + 12 + offset} 70`}
                  fill="none"
                  stroke={accentColor}
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              );
            })}
          </>
        ) : (
          <line
            x1={beamStartX + 8}
            y1="56"
            x2={beamEndMaxX - 18}
            y2="56"
            stroke="#475569"
            strokeWidth="1.5"
            strokeDasharray="5 6"
          />
        )}

        {/* HC-SR04 Module Representation */}
        <rect
          x="16"
          y="30"
          width="74"
          height="52"
          rx="4"
          fill="#162A4C"
          stroke="#3B82F6"
          strokeWidth="1.2"
        />
        <rect x="88" y="37" width="8" height="16" rx="2" fill="#94A3B8" />
        <rect x="88" y="59" width="8" height="16" rx="2" fill="#94A3B8" />
        <circle cx="38" cy="56" r="10" fill="#0B1628" stroke="#64748B" strokeWidth="1" />
        <circle cx="64" cy="56" r="10" fill="#0B1628" stroke="#64748B" strokeWidth="1" />
        <text
          x="53"
          y="22"
          textAnchor="middle"
          fill="#CBD5E1"
          fontSize="10"
          fontFamily="IBM Plex Mono, monospace"
        >
          HC-SR04
        </text>

        {/* Detected Target Block */}
        {distanceCm !== null ? (
          <g>
            <rect
              x={targetX}
              y="26"
              width="12"
              height="60"
              rx="2"
              fill={accentColor}
              fillOpacity="0.9"
            />
            <text
              x={Math.min(targetX + 6, 444)}
              y="97"
              textAnchor="middle"
              fill={accentColor}
              fontSize="9.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              {distanceCm.toFixed(1)}
            </text>
          </g>
        ) : (
          <text
            x="275"
            y="49"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            Awaiting live reading
          </text>
        )}
      </svg>
    </div>
  );
}

export function LiveDistanceHero({
  latestReading,
  status,
  channelId,
  lastSuccessfulUpdate,
  nextRefreshIn,
  pollIntervalSeconds,
  isLoading,
  cloudConnected,
  nowMs,
}: LiveDistanceHeroProps) {
  const distanceValue = latestReading?.distanceCm ?? null;
  const detectionLabel = getDetectionLabel(status);
  const progressPct = Math.max(
    0,
    Math.min(100, ((pollIntervalSeconds - nextRefreshIn) / pollIntervalSeconds) * 100)
  );

  const statusStyles =
    status === 'OBJECT_DETECTED'
      ? {
          container: 'bg-[#DC2626] text-white border-[#EF4444]',
          icon: ShieldAlert,
          hint: 'Distance is below the 50 cm threshold.',
        }
      : status === 'NO_OBJECT_DETECTED'
        ? {
            container: 'bg-[#16A34A] text-white border-[#22C55E]',
            icon: CheckCircle2,
            hint: 'Distance is 50 cm or greater.',
          }
        : {
            container: 'bg-white/10 text-slate-200 border-white/15',
            icon: AlertCircle,
            hint: 'Waiting for a valid distance measurement from ThingSpeak.',
          };

  const StatusIcon = statusStyles.icon;

  return (
    <section
      aria-label="Live ultrasonic distance measurement"
      className="overflow-hidden rounded-lg bg-[#0B1628] text-white"
    >
      <div className="grid gap-6 p-6 lg:grid-cols-12 lg:items-center lg:gap-8 lg:p-7">
        {/* Primary Digital Readout */}
        <div className="space-y-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-300">
            <span className="inline-flex items-center gap-2 font-medium text-slate-200">
              <Radio className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
              Live Distance Reading
            </span>
            <span className="font-mono tabular-nums text-slate-400">
              Channel {channelId} · Field 1
            </span>
          </div>

          <div className="flex items-baseline gap-3">
            {isLoading && !latestReading ? (
              <div className="h-[72px] w-48 animate-pulse rounded bg-white/10" />
            ) : (
              <>
                <span className="font-mono text-[56px] font-semibold leading-none tracking-tight tabular-nums text-white sm:text-[72px]">
                  {formatDistance(distanceValue, 1)}
                </span>
                <span className="font-mono text-[22px] font-medium text-slate-400 sm:text-[26px]">
                  cm
                </span>
              </>
            )}
          </div>

          {/* Explicit Object Detection Condition */}
          <div
            className={`flex items-start gap-3 rounded-md border px-4 py-3 ${statusStyles.container}`}
          >
            <StatusIcon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[14px] font-bold tracking-[0.03em]">{detectionLabel}</p>
              <p className="mt-0.5 text-[12px] opacity-90">{statusStyles.hint}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Last reading:{' '}
              <strong className="font-mono font-medium tabular-nums text-white">
                {latestReading?.createdAt
                  ? `${formatDateTime(latestReading.createdAt)} (${formatRelativeAge(
                      latestReading.createdAt,
                      nowMs
                    )})`
                  : 'None'}
              </strong>
            </span>
            <span aria-hidden="true" className="hidden text-white/20 sm:inline">
              |
            </span>
            <span>
              Availability:{' '}
              <strong className="font-medium text-white">
                {distanceValue !== null
                  ? 'Valid reading received'
                  : cloudConnected
                    ? 'No valid data in channel'
                    : 'Unavailable'}
              </strong>
            </span>
          </div>
        </div>

        {/* Acoustic Scale Diagram */}
        <div className="space-y-3 lg:col-span-6">
          <UltrasonicBeamDiagram distanceCm={distanceValue} status={status} />
          <div className="flex items-center justify-between text-[12px] text-slate-400">
            <span>
              Last cloud sync:{' '}
              <span className="font-mono tabular-nums text-slate-200">
                {lastSuccessfulUpdate ? formatDateTime(lastSuccessfulUpdate) : 'Not synced yet'}
              </span>
            </span>
            <span className="font-mono tabular-nums text-slate-300">
              Next refresh in {nextRefreshIn}s
            </span>
          </div>
        </div>
      </div>

      {/* Subtle 15-second poll progress line */}
      <div className="h-[3px] w-full bg-white/10" aria-hidden="true">
        <div
          className="h-full bg-[#3B82F6] transition-[width] duration-700 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </section>
  );
}
