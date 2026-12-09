/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { FlightPlanModule } from './components/FlightPlanModule';
import { FuelCalculatorModule } from './components/FuelCalculatorModule';
import { HomeOverview } from './components/HomeOverview';
import { MassBalanceModule } from './components/MassBalanceModule';
import { RoutePlannerModule } from './components/RoutePlannerModule';
import { Sidebar } from './components/Sidebar';
import { WeatherModule } from './components/WeatherModule';
import {
  DEFAULT_AIRCRAFT_TYPE,
  FEATURED_WEATHER_ICAOS,
  findAirportByIcao,
} from './data/airports';
import { getAircraftPerformanceReference } from './data/aircraftPerformance';
import { createInitialMassBalanceRecord } from './data/massBalanceProfiles';
import {
  generatePlanId,
  loadFlightPlans,
  persistFlightPlans,
} from './services/flightPlanStorage';
import {
  loadMassBalanceRecords,
  loadSavedAircraftConfigs,
  persistMassBalanceRecords,
  persistSavedAircraftConfigs,
} from './services/massBalanceStorage';
import { fetchMultipleStationsWeather } from './services/weatherApi';
import {
  FlightPlanRecord,
  FuelInputs,
  ModuleId,
  RouteCalculation,
  WeatherStationReport,
} from './types/flightOps';
import {
  AircraftMassBalanceConfig,
  MassBalanceRecord,
} from './types/massBalance';
import {
  calculateArrivalTimeUtc,
  calculateRouteMetrics,
} from './utils/aviationMath';

const MODULE_TITLES: Record<ModuleId, string> = {
  overview: 'Home',
  route: 'Route Planning',
  fuel: 'Fuel Calculator',
  'mass-balance': 'Mass & Balance Calculator',
  weather: 'Weather Briefing',
  'flight-plan': 'Flight Plan Preparation',
};

function createInitialDraft(
  route: RouteCalculation | null,
  fuel: FuelInputs
): FlightPlanRecord {
  const now = new Date();
  const depDate = now.toISOString().slice(0, 10);
  const nextHour = (now.getUTCHours() + 1) % 24;
  const depTime = `${String(nextHour).padStart(2, '0')}:00`;
  const duration = route?.estimatedMinutes ?? 55;
  const depIcao = route?.departure.icao ?? 'HKJK';
  const destIcao = route?.destination.icao ?? 'HKMO';
  const fuelTotal =
    Math.round(
      (fuel.trip +
        fuel.contingency +
        fuel.alternate +
        fuel.finalReserve +
        fuel.additional) *
        10
    ) / 10;

  return {
    id: generatePlanId(),
    flightId: 'KQA604',
    aircraftRegistration: '5Y-KZA',
    aircraftType: fuel.aircraftType || DEFAULT_AIRCRAFT_TYPE,
    departureIcao: depIcao,
    destinationIcao: destIcao,
    alternateIcao: destIcao === 'HTDA' ? 'HKMO' : 'HTDA',
    departureDateUtc: depDate,
    departureTimeUtc: depTime,
    estimatedDurationMin: duration,
    estimatedArrivalUtc: calculateArrivalTimeUtc(depTime, duration),
    cruiseSpeedKt: route?.cruiseSpeedKt ?? 453,
    distanceNm: route?.distanceNm ?? null,
    distanceKm: route?.distanceKm ?? null,
    routeDescription: `${depIcao} DCT ${destIcao}`,
    fuel: {
      unit: fuel.unit,
      trip: fuel.trip,
      contingency: fuel.contingency,
      alternate: fuel.alternate,
      finalReserve: fuel.finalReserve,
      additional: fuel.additional,
      total: fuelTotal,
    },
    weatherSummary: '',
    remarks: '',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('flightops_sidebar_collapsed');
      if (saved !== null) return saved === 'true';
      return window.innerWidth < 900;
    } catch {
      return false;
    }
  });
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('flightops_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  // Route state
  const [departureIcao, setDepartureIcao] = useState('HKJK');
  const [destinationIcao, setDestinationIcao] = useState('HKMO');
  const [aircraftType, setAircraftType] = useState(DEFAULT_AIRCRAFT_TYPE);
  const [cruiseSpeedKt, setCruiseSpeedKt] = useState(
    () =>
      getAircraftPerformanceReference(DEFAULT_AIRCRAFT_TYPE)?.referenceCruiseSpeedKt ??
      453
  );

  // Fuel state
  const [fuelInputs, setFuelInputs] = useState<FuelInputs>({
    aircraftType: DEFAULT_AIRCRAFT_TYPE,
    unit: 'kg',
    trip: 2400,
    contingency: 120,
    alternate: 1150,
    finalReserve: 1280,
    additional: 300,
  });

  // Weather overview state
  const [selectedWeatherIcao, setSelectedWeatherIcao] = useState('HKJK');
  const [overviewWeather, setOverviewWeather] = useState<WeatherStationReport[]>([]);
  const [overviewWeatherLoading, setOverviewWeatherLoading] = useState(false);
  const [overviewWeatherError, setOverviewWeatherError] = useState<string | null>(null);
  const [overviewWeatherFetchedAt, setOverviewWeatherFetchedAt] = useState<string | null>(null);

  // Active route derived calculation
  const activeRoute = useMemo<RouteCalculation | null>(() => {
    const dep = findAirportByIcao(departureIcao);
    const dest = findAirportByIcao(destinationIcao);
    if (!dep || !dest || dep.icao === dest.icao || cruiseSpeedKt < 40) return null;
    return calculateRouteMetrics(dep, dest, cruiseSpeedKt);
  }, [departureIcao, destinationIcao, cruiseSpeedKt]);

  // Saved flight plans & composer draft
  const [savedPlans, setSavedPlans] = useState<FlightPlanRecord[]>(() => loadFlightPlans());
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planDraft, setPlanDraft] = useState<FlightPlanRecord>(() =>
    createInitialDraft(activeRoute, fuelInputs)
  );

  // Mass & Balance state, saved records, and tail-specific aircraft configurations
  const [savedMassBalanceRecords, setSavedMassBalanceRecords] = useState<MassBalanceRecord[]>(
    () => loadMassBalanceRecords()
  );
  const [savedAircraftConfigs, setSavedAircraftConfigs] = useState<
    AircraftMassBalanceConfig[]
  >(() => loadSavedAircraftConfigs());
  const [editingMassBalanceId, setEditingMassBalanceId] = useState<string | null>(null);
  const [massBalanceDraft, setMassBalanceDraft] = useState<MassBalanceRecord>(() =>
    createInitialMassBalanceRecord('Cessna 172')
  );

  // Listen for Maps Platform quota limit event (Demo Key defense)
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const loadOverviewWeather = useCallback(async () => {
    setOverviewWeatherLoading(true);
    setOverviewWeatherError(null);
    try {
      const data = await fetchMultipleStationsWeather(FEATURED_WEATHER_ICAOS);
      setOverviewWeather(data.stations);
      setOverviewWeatherFetchedAt(data.fetchedAt);
      if (!data.upstreamReachable) {
        setOverviewWeatherError(
          'Live aviation weather service could not be reached. Station rows show unavailable status rather than simulated data.'
        );
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to load regional weather summary.';
      setOverviewWeatherError(msg);
      setOverviewWeather(
        FEATURED_WEATHER_ICAOS.map((icao) => ({
          icao,
          available: false,
          source: 'AviationWeather.gov (NOAA AWC)',
          fetchedAt: new Date().toISOString(),
          metar: null,
          taf: null,
        }))
      );
    } finally {
      setOverviewWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverviewWeather();
  }, [loadOverviewWeather]);

  const handleSavePlan = (plan: FlightPlanRecord) => {
    const nowIso = new Date().toISOString();
    setSavedPlans((prev) => {
      const exists = prev.some((p) => p.id === plan.id);
      const next = exists
        ? prev.map((p) => (p.id === plan.id ? { ...plan, updatedAt: nowIso } : p))
        : [{ ...plan, createdAt: nowIso, updatedAt: nowIso }, ...prev];
      persistFlightPlans(next);
      return next;
    });
    setEditingPlanId(plan.id);
  };

  const handleDeletePlan = (id: string) => {
    setSavedPlans((prev) => {
      const next = prev.filter((p) => p.id !== id);
      persistFlightPlans(next);
      return next;
    });
    if (editingPlanId === id) {
      setEditingPlanId(null);
      setPlanDraft(createInitialDraft(activeRoute, fuelInputs));
    }
  };

  const handleSendRouteToPlan = (route: RouteCalculation) => {
    const eta = calculateArrivalTimeUtc(
      planDraft.departureTimeUtc,
      route.estimatedMinutes
    );
    setPlanDraft((prev) => ({
      ...prev,
      aircraftType: aircraftType || prev.aircraftType,
      departureIcao: route.departure.icao,
      destinationIcao: route.destination.icao,
      cruiseSpeedKt: route.cruiseSpeedKt,
      distanceNm: route.distanceNm,
      distanceKm: route.distanceKm,
      estimatedDurationMin: route.estimatedMinutes,
      estimatedArrivalUtc: eta,
      routeDescription: `${route.departure.icao} DCT ${route.destination.icao}`,
    }));
    setActiveModule('flight-plan');
  };

  const handleSendFuelToPlan = (fuel: FuelInputs, total: number) => {
    setPlanDraft((prev) => ({
      ...prev,
      aircraftType: fuel.aircraftType || prev.aircraftType,
      fuel: {
        unit: fuel.unit,
        trip: fuel.trip,
        contingency: fuel.contingency,
        alternate: fuel.alternate,
        finalReserve: fuel.finalReserve,
        additional: fuel.additional,
        total,
      },
    }));
    setActiveModule('flight-plan');
  };

  const handleAttachWeatherToPlan = (briefingText: string) => {
    setPlanDraft((prev) => ({
      ...prev,
      weatherSummary: prev.weatherSummary.trim()
        ? `${prev.weatherSummary.trim()}\n\n${briefingText}`
        : briefingText,
    }));
    setActiveModule('flight-plan');
  };

  const handleInspectStationWeather = (icao: string) => {
    setSelectedWeatherIcao(icao);
    setActiveModule('weather');
  };

  const handleEditPlanFromOverview = (plan: FlightPlanRecord) => {
    setPlanDraft(plan);
    setEditingPlanId(plan.id);
    setActiveModule('flight-plan');
  };

  // Mass & Balance persistence and integration handlers
  const handleSaveMassBalanceRecord = (record: MassBalanceRecord) => {
    const nowIso = new Date().toISOString();
    setSavedMassBalanceRecords((prev) => {
      const exists = prev.some((r) => r.id === record.id);
      const next = exists
        ? prev.map((r) => (r.id === record.id ? { ...record, updatedAt: nowIso } : r))
        : [{ ...record, createdAt: nowIso, updatedAt: nowIso }, ...prev];
      persistMassBalanceRecords(next);
      return next;
    });
    setEditingMassBalanceId(record.id);
  };

  const handleDeleteMassBalanceRecord = (id: string) => {
    setSavedMassBalanceRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      persistMassBalanceRecords(next);
      return next;
    });
    if (editingMassBalanceId === id) {
      setEditingMassBalanceId(null);
      setMassBalanceDraft(createInitialMassBalanceRecord('Cessna 172'));
    }
  };

  const handleSaveAircraftConfig = (cfg: AircraftMassBalanceConfig) => {
    setSavedAircraftConfigs((prev) => {
      const exists = prev.some((c) => c.id === cfg.id);
      const next = exists ? prev.map((c) => (c.id === cfg.id ? cfg : c)) : [cfg, ...prev];
      persistSavedAircraftConfigs(next);
      return next;
    });
  };

  const handleDeleteAircraftConfig = (cfgId: string) => {
    setSavedAircraftConfigs((prev) => {
      const next = prev.filter((c) => c.id !== cfgId);
      persistSavedAircraftConfigs(next);
      return next;
    });
  };

  const handleAttachMassBalanceToPlan = (payload: {
    aircraftType: string;
    registration: string;
    flightId: string;
    summaryText: string;
  }) => {
    setPlanDraft((prev) => ({
      ...prev,
      aircraftType: payload.aircraftType || prev.aircraftType,
      aircraftRegistration: payload.registration || prev.aircraftRegistration,
      flightId: payload.flightId || prev.flightId,
      massBalanceSummary: payload.summaryText,
    }));
    setActiveModule('flight-plan');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-slate-900">
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex flex-1 min-w-0">
        <Sidebar
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          savedPlansCount={savedPlans.length}
          savedMassBalanceCount={savedMassBalanceRecords.length}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapsed}
        />

        <div className="flex-1 flex flex-col min-w-0">
          {/* Compact Contextual Workspace Header */}
          <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-label={sidebarCollapsed ? 'Expand sidebar menu' : 'Retract sidebar menu'}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Retract sidebar'}
                className="inline-flex p-2 -ml-2 rounded-lg text-slate-600 hover:text-[#0B1F3A] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-[18px] w-[18px]" />
                ) : (
                  <PanelLeftClose className="h-[18px] w-[18px]" />
                )}
              </button>

              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                  FlightOps Assistant
                </span>
                <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-[#0B1F3A] truncate">
                  {MODULE_TITLES[activeModule]}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {activeModule !== 'flight-plan' ? (
                <button
                  type="button"
                  onClick={() => setActiveModule('flight-plan')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open Flight Plan
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveModule('overview')}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Back to Home
                </button>
              )}
            </div>
          </header>

          {/* Main Workspace Content */}
          <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
            {activeModule === 'overview' && (
              <HomeOverview
                weatherStations={overviewWeather}
                weatherLoading={overviewWeatherLoading}
                weatherError={overviewWeatherError}
                weatherFetchedAt={overviewWeatherFetchedAt}
                onRefreshWeather={() => void loadOverviewWeather()}
                onInspectStationWeather={handleInspectStationWeather}
                activeRoute={activeRoute}
                activeFuel={fuelInputs}
                savedPlans={savedPlans}
                savedMassBalanceCount={savedMassBalanceRecords.length}
                onNavigate={setActiveModule}
                onEditPlan={handleEditPlanFromOverview}
              />
            )}

            {activeModule === 'route' && (
              <RoutePlannerModule
                departureIcao={departureIcao}
                destinationIcao={destinationIcao}
                cruiseSpeedKt={cruiseSpeedKt}
                aircraftType={aircraftType}
                onUpdateRouteInputs={(next) => {
                  setDepartureIcao(next.departureIcao);
                  setDestinationIcao(next.destinationIcao);
                  setCruiseSpeedKt(next.cruiseSpeedKt);
                  setAircraftType(next.aircraftType);
                  setFuelInputs((prev) => ({
                    ...prev,
                    aircraftType: next.aircraftType,
                  }));
                }}
                onSendToFlightPlan={handleSendRouteToPlan}
                onCheckAirportWeather={handleInspectStationWeather}
              />
            )}

            {activeModule === 'fuel' && (
              <FuelCalculatorModule
                fuelInputs={fuelInputs}
                onChangeFuelInputs={setFuelInputs}
                onSendToFlightPlan={handleSendFuelToPlan}
              />
            )}

            {activeModule === 'mass-balance' && (
              <MassBalanceModule
                draft={massBalanceDraft}
                editingRecordId={editingMassBalanceId}
                savedRecords={savedMassBalanceRecords}
                savedAircraftConfigs={savedAircraftConfigs}
                activeFuel={fuelInputs}
                activeFlightPlan={planDraft}
                onChangeDraft={setMassBalanceDraft}
                onSaveRecord={handleSaveMassBalanceRecord}
                onDeleteRecord={handleDeleteMassBalanceRecord}
                onSelectEditRecord={(rec) => {
                  setMassBalanceDraft(rec);
                  setEditingMassBalanceId(rec.id);
                }}
                onResetDraft={() => {
                  setEditingMassBalanceId(null);
                  setMassBalanceDraft(createInitialMassBalanceRecord('Cessna 172'));
                }}
                onSaveAircraftConfig={handleSaveAircraftConfig}
                onDeleteAircraftConfig={handleDeleteAircraftConfig}
                onAttachToFlightPlan={handleAttachMassBalanceToPlan}
              />
            )}

            {activeModule === 'weather' && (
              <WeatherModule
                selectedIcao={selectedWeatherIcao}
                onSelectIcao={setSelectedWeatherIcao}
                onAttachWeatherToPlan={handleAttachWeatherToPlan}
              />
            )}

            {activeModule === 'flight-plan' && (
              <FlightPlanModule
                draft={planDraft}
                editingPlanId={editingPlanId}
                onChangeDraft={setPlanDraft}
                onSavePlan={handleSavePlan}
                onResetDraft={() => {
                  setEditingPlanId(null);
                  setPlanDraft(createInitialDraft(activeRoute, fuelInputs));
                }}
                onSelectEditPlan={(plan) => {
                  setPlanDraft(plan);
                  setEditingPlanId(plan.id);
                }}
                onDeletePlan={handleDeletePlan}
                savedPlans={savedPlans}
                activeRoute={activeRoute}
                activeFuel={fuelInputs}
              />
            )}
          </main>

          {/* Quiet Operational Disclaimer Footer */}
          <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4">
            <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
              <span>FlightOps Assistant · Flight Planning &amp; Dispatch Preparation</span>
              <span>
                For planning preparation only — verify with official AIP, NOTAMs, and certified aviation meteorological services.
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
