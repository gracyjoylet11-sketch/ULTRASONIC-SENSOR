import {
  Activity,
  BarChart3,
  Cpu,
  History,
  Info,
  LayoutDashboard,
  Radio,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/telemetry';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  channelId: string;
  cloudConnected: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Home Dashboard', icon: LayoutDashboard },
  { id: 'live', label: 'Live Monitoring', icon: Radio },
  { id: 'history', label: 'Historical Data', icon: History },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'device', label: 'Device Information', icon: Cpu },
  { id: 'about', label: 'About Project', icon: Info },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  channelId,
  cloudConnected,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-[#060D19]/60 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        aria-label="Dashboard navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-[256px] shrink-0 flex-col bg-[#0B1628] text-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[72px] items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#2563EB] text-white">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="truncate text-[15px] font-semibold tracking-tight text-white">
              Ultrasonic IoT
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="flex h-9 w-9 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-2.5 px-3 text-[11px] font-medium tracking-[0.06em] text-slate-400">
            Monitoring Views
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeSection === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full min-h-[42px] items-center gap-3 rounded-md px-3 py-2 text-left text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                      isActive
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate whitespace-nowrap">{label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-white/10 px-5 py-4 text-[12px] text-slate-300">
          <div className="flex items-center justify-between py-1">
            <span className="text-slate-400">Channel ID</span>
            <span className="font-mono tabular-nums text-white">{channelId}</span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-slate-400">Hardware</span>
            <span className="font-mono text-slate-200">ESP32 · HC-SR04</span>
          </div>
          <div className="flex items-center justify-between py-1">
            <span className="text-slate-400">Threshold</span>
            <span className="font-mono tabular-nums text-slate-200">&lt; 50 cm</span>
          </div>
          <div className="mt-2.5 flex items-center gap-2 border-t border-white/10 pt-3 text-[12px]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                cloudConnected ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
              }`}
              aria-hidden="true"
            />
            <span className="text-slate-200">
              {cloudConnected ? 'ThingSpeak connected' : 'ThingSpeak awaiting feed'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
