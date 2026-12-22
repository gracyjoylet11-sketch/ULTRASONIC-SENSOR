import { ArrowRight } from 'lucide-react';

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'HC-SR04 Sensor',
    detail: 'Emits 40 kHz ultrasonic pulse and captures echo return duration.',
  },
  {
    step: '02',
    title: 'ESP32 Controller',
    detail: 'Calculates distance in cm and connects over local Wi-Fi.',
  },
  {
    step: '03',
    title: 'ThingSpeak Cloud',
    detail: 'Stores timestamped distance measurements in Field 1.',
  },
  {
    step: '04',
    title: 'Secure Node Proxy',
    detail: 'Fetches Read API server-side and hides private credentials.',
  },
  {
    step: '05',
    title: 'React Dashboard',
    detail: 'Updates live readout, graph, alerts, table, and CSV exports.',
  },
];

export function AboutProjectView() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[20px] font-bold tracking-tight text-[#0B1628]">
          About This Project
        </h2>
        <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-[#475569]">
          Smart Ultrasonic Distance Monitoring System using ESP32 and ThingSpeak — engineered as a
          full-stack IoT application layer providing real-time visibility, threshold-based object
          detection, historical trend analysis, and CSV reporting.
        </p>
      </div>

      {/* System Architecture Flow */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <h3 className="text-[16px] font-semibold text-[#0B1628]">
          End-to-End IoT Data Pipeline
        </h3>
        <div className="mt-5 grid gap-3 md:grid-cols-5">
          {PIPELINE_STEPS.map((item, idx) => (
            <div key={item.step} className="relative flex items-stretch">
              <div className="flex w-full flex-col rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <span className="font-mono text-[11px] font-semibold text-[#2563EB]">
                  {item.step}
                </span>
                <p className="mt-1.5 text-[14px] font-semibold text-[#0B1628]">{item.title}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#475569]">{item.detail}</p>
              </div>
              {idx < PIPELINE_STEPS.length - 1 && (
                <ArrowRight
                  className="mx-1 hidden h-4 w-4 shrink-0 self-center text-[#94A3B8] md:block"
                  aria-hidden="true"
                />
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Operating Principle */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
          <h3 className="text-[16px] font-semibold text-[#0B1628]">
            Ultrasonic Measurement Principle
          </h3>
          <p className="mt-2.5 text-[13px] leading-relaxed text-[#475569]">
            The HC-SR04 module transmits an acoustic burst from its trigger transducer. The ESP32
            measures the round-trip travel time of the reflected echo and converts it to
            centimetres using the speed of sound in air (approximately 343 m/s or 0.0343 cm/µs):
          </p>
          <div className="my-4 rounded-md bg-[#0B1628] px-5 py-4 text-center font-mono text-[16px] text-white">
            Distance (cm) = (Duration_µs × 0.0343) / 2
          </div>
          <div className="space-y-2 text-[13px] text-[#475569]">
            <p>
              <strong className="text-[#B91C1C]">Below 50 cm:</strong> Dashboard flags{' '}
              <span className="font-mono font-semibold text-[#B91C1C]">OBJECT DETECTED</span>.
            </p>
            <p>
              <strong className="text-[#15803D]">50 cm or above:</strong> Dashboard displays{' '}
              <span className="font-mono font-semibold text-[#15803D]">NO OBJECT DETECTED</span>.
            </p>
            <p>
              <strong className="text-[#0B1628]">Invalid or missing feed:</strong> Displays{' '}
              <span className="font-mono font-semibold text-[#475569]">
                SENSOR DATA UNAVAILABLE
              </span>{' '}
              with zero fabricated data.
            </p>
          </div>
        </section>

        {/* Deployment & Setup Summary */}
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
          <h3 className="text-[16px] font-semibold text-[#0B1628]">
            Local Development & Environment Setup
          </h3>
          <div className="mt-3 space-y-3 text-[13px] text-[#475569]">
            <div>
              <p className="mb-1 text-[12px] font-semibold text-[#0B1628]">
                1. Environment variables (.env)
              </p>
              <pre className="overflow-x-auto rounded-md bg-[#0B1628] p-3.5 font-mono text-[12px] text-slate-200">
{`THINGSPEAK_CHANNEL_ID=3626947
THINGSPEAK_READ_API_KEY=your_read_key_if_private`}
              </pre>
            </div>
            <div>
              <p className="mb-1 text-[12px] font-semibold text-[#0B1628]">
                2. Install and run locally
              </p>
              <pre className="overflow-x-auto rounded-md bg-[#0B1628] p-3.5 font-mono text-[12px] text-slate-200">
{`npm install
npm run dev     # Starts Express + Vite on port 3000
npm run build   # Builds production client bundle
npm start       # Runs production server`}
              </pre>
            </div>
            <p className="text-[12px] leading-relaxed text-[#64748B]">
              Note: ThingSpeak free accounts accept uploads every 15 seconds. This dashboard polls
              on a matching 15-second cadence so readings stay synchronized with your ESP32 node.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
