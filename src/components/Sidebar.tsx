import React, { useEffect, useState } from 'react';
import {
  CloudSun,
  Compass,
  FileText,
  Fuel,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
} from 'lucide-react';
import { ModuleId } from '../types/flightOps';

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (module: ModuleId) => void;
  savedPlansCount: number;
  savedMassBalanceCount?: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const NAV_ITEMS: Array<{
  id: ModuleId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'overview',
    label: 'Home',
    description: 'Dispatch home & weather',
    icon: Home,
  },
  {
    id: 'route',
    label: 'Route Planning',
    description: 'Distance, ETE & map',
    icon: Compass,
  },
  {
    id: 'fuel',
    label: 'Fuel Calculator',
    description: 'Components & units',
    icon: Fuel,
  },
  {
    id: 'mass-balance',
    label: 'Mass & Balance',
    description: 'Loading, CG & limits',
    icon: Scale,
  },
  {
    id: 'weather',
    label: 'Weather Briefing',
    description: 'Live METAR & TAF',
    icon: CloudSun,
  },
  {
    id: 'flight-plan',
    label: 'Flight Plan',
    description: 'Prepare, save & PDF',
    icon: FileText,
  },
];

function getFormattedUtcClock(): { time: string; shortTime: string; date: string } {
  const now = new Date();
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const ss = String(now.getUTCSeconds()).padStart(2, '0');
  const date = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return { time: `${hh}:${mm}:${ss} UTC`, shortTime: `${hh}:${mm}`, date };
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  savedPlansCount,
  savedMassBalanceCount = 0,
  collapsed,
  onToggleCollapse,
}) => {
  const [utc, setUtc] = useState(getFormattedUtcClock);

  useEffect(() => {
    const id = window.setInterval(() => {
      setUtc(getFormattedUtcClock());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleNavClick = (id: ModuleId, closeSmallOverlay = false) => {
    onSelectModule(id);
    if (closeSmallOverlay && !collapsed) {
      onToggleCollapse();
    }
  };

  const renderSidebarContent = (isCollapsed: boolean, closeOnNav = false) => (
    <div className="flex h-full flex-col bg-[#0B1F3A] text-slate-100 select-none overflow-hidden">
      {/* Brand Lockup & Retract Control */}
      <div
        className={`flex items-center border-b border-white/10 ${
          isCollapsed ? 'justify-center px-2 py-4' : 'justify-between px-4 py-4'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick('overview', closeOnNav)}
          title="FlightOps Assistant"
          aria-label="FlightOps Assistant — Home"
          className="flex items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded-md min-w-0 cursor-pointer"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1B4275] text-white shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
            </svg>
          </span>
          {!isCollapsed && (
            <span className="font-display text-[15px] font-semibold tracking-tight text-white whitespace-nowrap truncate">
              FlightOps Assistant
            </span>
          )}
        </button>

        {!isCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Retract sidebar"
            aria-label="Retract sidebar"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Expand Toggle Button when Retracted */}
      {isCollapsed && (
        <div className="px-2.5 pt-3 pb-1 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-full h-9 flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav
        aria-label="Primary modules"
        className={`flex-1 py-3 space-y-1.5 overflow-y-auto ${
          isCollapsed ? 'px-2.5' : 'px-3'
        }`}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id, closeOnNav)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              title={isCollapsed ? `${item.label} — ${item.description}` : undefined}
              className={`w-full flex items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-400 cursor-pointer ${
                isCollapsed
                  ? 'justify-center px-0 py-2.5 relative'
                  : 'justify-between gap-3 px-3 py-2.5 text-left'
              } ${
                isActive
                  ? 'bg-[#1B4275] text-white font-medium'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span
                className={`flex items-center min-w-0 ${
                  isCollapsed ? 'justify-center' : 'gap-3'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    isActive ? 'text-sky-300' : 'text-slate-300'
                  }`}
                />
                {!isCollapsed && (
                  <span className="min-w-0">
                    <span className="block text-sm leading-tight truncate whitespace-nowrap">
                      {item.label}
                    </span>
                    <span
                      className={`block text-[11px] leading-tight mt-0.5 truncate ${
                        isActive ? 'text-slate-200/80' : 'text-slate-400'
                      }`}
                    >
                      {item.description}
                    </span>
                  </span>
                )}
              </span>

              {!isCollapsed && item.id === 'flight-plan' && savedPlansCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-slate-300 shrink-0">
                  {savedPlansCount}
                </span>
              )}
              {isCollapsed && item.id === 'flight-plan' && savedPlansCount > 0 && (
                <span className="absolute top-1 right-1 font-mono text-[10px] leading-none text-sky-300 tabular-nums">
                  {savedPlansCount}
                </span>
              )}
              {!isCollapsed && item.id === 'mass-balance' && savedMassBalanceCount > 0 && (
                <span className="font-mono text-xs tabular-nums text-slate-300 shrink-0">
                  {savedMassBalanceCount}
                </span>
              )}
              {isCollapsed && item.id === 'mass-balance' && savedMassBalanceCount > 0 && (
                <span className="absolute top-1 right-1 font-mono text-[10px] leading-none text-sky-300 tabular-nums">
                  {savedMassBalanceCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Aviation Zulu Time Reference */}
      <div
        className={`border-t border-white/10 bg-[#071529] ${
          isCollapsed ? 'px-1.5 py-3.5 text-center' : 'px-5 py-4'
        }`}
      >
        {isCollapsed ? (
          <>
            <div className="font-mono text-[11px] font-medium text-white tabular-nums">
              {utc.shortTime}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-400">UTC</div>
          </>
        ) : (
          <>
            <div className="text-[11px] text-slate-400">Zulu Reference Time</div>
            <div className="mt-1 font-mono text-sm font-medium text-white tabular-nums tracking-wide">
              {utc.time}
            </div>
            <div className="mt-0.5 text-xs text-slate-400 tabular-nums">{utc.date}</div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Persistent Always-Visible Sidebar (Icon Rail when Retracted, Expanded Panel on md+) */}
      <aside
        className={`shrink-0 sticky top-0 h-screen border-r border-slate-200 transition-[width] duration-200 ease-out z-30 ${
          collapsed ? 'w-[68px]' : 'w-[68px] md:w-64'
        }`}
      >
        <div className="hidden md:block h-full">
          {renderSidebarContent(collapsed, false)}
        </div>
        <div className="md:hidden h-full">
          {renderSidebarContent(true, false)}
        </div>
      </aside>

      {/* Narrow-Screen Expanded Overlay Drawer (keeps icon rail visible whenever retracted) */}
      {!collapsed && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={onToggleCollapse}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full shadow-xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}
    </>
  );
};
