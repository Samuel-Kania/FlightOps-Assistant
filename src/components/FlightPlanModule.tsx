import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudSun,
  Download,
  Edit3,
  Eye,
  FilePlus2,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { AIRPORTS, findAirportByIcao } from '../data/airports';
import { AircraftTypeSelect } from './AircraftTypeSelect';
import {
  buildWeatherBriefingText,
  fetchMultipleStationsWeather,
} from '../services/weatherApi';
import {
  FlightPlanRecord,
  FuelInputs,
  FuelUnit,
  RouteCalculation,
} from '../types/flightOps';
import {
  FUEL_UNIT_SHORT,
  calculateArrivalTimeUtc,
  calculateRouteMetrics,
  formatDurationClock,
  formatDurationHm,
  getAllFuelEquivalents,
} from '../utils/aviationMath';
import { exportFlightPlanPdf } from '../utils/pdfExport';

interface FlightPlanModuleProps {
  draft: FlightPlanRecord;
  editingPlanId: string | null;
  onChangeDraft: (next: FlightPlanRecord) => void;
  onSavePlan: (plan: FlightPlanRecord) => void;
  onResetDraft: () => void;
  onSelectEditPlan: (plan: FlightPlanRecord) => void;
  onDeletePlan: (id: string) => void;
  savedPlans: FlightPlanRecord[];
  activeRoute: RouteCalculation | null;
  activeFuel: FuelInputs;
  initialSubTab?: 'composer' | 'history';
}

const FUEL_UNITS: FuelUnit[] = ['kg', 'lbs', 'L', 'gal'];

export const FlightPlanModule: React.FC<FlightPlanModuleProps> = ({
  draft,
  editingPlanId,
  onChangeDraft,
  onSavePlan,
  onResetDraft,
  onSelectEditPlan,
  onDeletePlan,
  savedPlans,
  activeRoute,
  activeFuel,
  initialSubTab = 'composer',
}) => {
  const [subTab, setSubTab] = useState<'composer' | 'history'>(initialSubTab);
  const [reviewMode, setReviewMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewPlan, setPreviewPlan] = useState<FlightPlanRecord | null>(null);
  const [pendingDeletePlan, setPendingDeletePlan] = useState<FlightPlanRecord | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [fetchingWx, setFetchingWx] = useState(false);

  const showNotice = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const recalcTiming = (
    nextDepIcao: string,
    nextDestIcao: string,
    nextSpeed: number,
    nextDepTimeUtc: string,
    explicitDuration?: number
  ) => {
    const dep = findAirportByIcao(nextDepIcao);
    const dest = findAirportByIcao(nextDestIcao);
    let distanceNm = draft.distanceNm;
    let distanceKm = draft.distanceKm;
    let durationMin = explicitDuration ?? draft.estimatedDurationMin;

    if (dep && dest && dep.icao !== dest.icao && nextSpeed >= 40) {
      const calc = calculateRouteMetrics(dep, dest, nextSpeed);
      distanceNm = calc.distanceNm;
      distanceKm = calc.distanceKm;
      if (explicitDuration === undefined) {
        durationMin = calc.estimatedMinutes;
      }
    }

    const eta = calculateArrivalTimeUtc(nextDepTimeUtc, durationMin);
    return { distanceNm, distanceKm, durationMin, eta };
  };

  const handleAirportOrSpeedChange = (
    field: 'departureIcao' | 'destinationIcao' | 'cruiseSpeedKt' | 'departureTimeUtc',
    value: string | number
  ) => {
    const nextDep = field === 'departureIcao' ? String(value) : draft.departureIcao;
    const nextDest = field === 'destinationIcao' ? String(value) : draft.destinationIcao;
    const nextSpeed = field === 'cruiseSpeedKt' ? Number(value) : draft.cruiseSpeedKt;
    const nextDepTime =
      field === 'departureTimeUtc' ? String(value) : draft.departureTimeUtc;

    const { distanceNm, distanceKm, durationMin, eta } = recalcTiming(
      nextDep,
      nextDest,
      nextSpeed,
      nextDepTime
    );

    const routeDesc =
      field === 'departureIcao' || field === 'destinationIcao'
        ? `${nextDep} DCT ${nextDest}`
        : draft.routeDescription;

    onChangeDraft({
      ...draft,
      departureIcao: nextDep,
      destinationIcao: nextDest,
      cruiseSpeedKt: nextSpeed,
      departureTimeUtc: nextDepTime,
      distanceNm,
      distanceKm,
      estimatedDurationMin: durationMin,
      estimatedArrivalUtc: eta,
      routeDescription: routeDesc,
    });
  };

  const handleDurationManualChange = (mins: number) => {
    const safeMins = Number.isFinite(mins) && mins >= 0 ? Math.round(mins) : 0;
    const eta = calculateArrivalTimeUtc(draft.departureTimeUtc, safeMins);
    onChangeDraft({
      ...draft,
      estimatedDurationMin: safeMins,
      estimatedArrivalUtc: eta,
    });
  };

  const handleFuelField = (
    key: 'trip' | 'contingency' | 'alternate' | 'finalReserve' | 'additional',
    raw: string
  ) => {
    const val = raw === '' ? 0 : Math.max(0, Number(raw) || 0);
    const updatedFuel = {
      ...draft.fuel,
      [key]: val,
    };
    updatedFuel.total =
      Math.round(
        (updatedFuel.trip +
          updatedFuel.contingency +
          updatedFuel.alternate +
          updatedFuel.finalReserve +
          updatedFuel.additional) *
          10
      ) / 10;

    onChangeDraft({
      ...draft,
      fuel: updatedFuel,
    });
  };

  const handleSyncRoute = () => {
    if (!activeRoute) return;
    const eta = calculateArrivalTimeUtc(
      draft.departureTimeUtc,
      activeRoute.estimatedMinutes
    );
    onChangeDraft({
      ...draft,
      departureIcao: activeRoute.departure.icao,
      destinationIcao: activeRoute.destination.icao,
      cruiseSpeedKt: activeRoute.cruiseSpeedKt,
      distanceNm: activeRoute.distanceNm,
      distanceKm: activeRoute.distanceKm,
      estimatedDurationMin: activeRoute.estimatedMinutes,
      estimatedArrivalUtc: eta,
      routeDescription: `${activeRoute.departure.icao} DCT ${activeRoute.destination.icao}`,
    });
    showNotice(
      `Imported route ${activeRoute.departure.icao} → ${activeRoute.destination.icao} from Route Planning.`
    );
  };

  const handleSyncFuel = () => {
    const total =
      Math.round(
        (activeFuel.trip +
          activeFuel.contingency +
          activeFuel.alternate +
          activeFuel.finalReserve +
          activeFuel.additional) *
          10
      ) / 10;
    onChangeDraft({
      ...draft,
      aircraftType: activeFuel.aircraftType || draft.aircraftType,
      fuel: {
        unit: activeFuel.unit,
        trip: activeFuel.trip,
        contingency: activeFuel.contingency,
        alternate: activeFuel.alternate,
        finalReserve: activeFuel.finalReserve,
        additional: activeFuel.additional,
        total,
      },
    });
    showNotice(
      `Imported fuel breakdown (${total.toLocaleString('en-US')} ${FUEL_UNIT_SHORT[activeFuel.unit]}) from Fuel Calculator.`
    );
  };

  const handleFetchRouteWeather = async () => {
    const stations = Array.from(
      new Set(
        [draft.departureIcao, draft.destinationIcao, draft.alternateIcao]
          .map((s) => s.trim().toUpperCase())
          .filter((s) => /^[A-Z0-9]{4}$/.test(s))
      )
    );
    if (stations.length === 0) return;

    setFetchingWx(true);
    try {
      const res = await fetchMultipleStationsWeather(stations);
      const summary = res.stations
        .map((st) => buildWeatherBriefingText(st))
        .join('\n\n');
      onChangeDraft({
        ...draft,
        weatherSummary: summary,
      });
      showNotice(`Loaded live weather briefing for ${stations.join(', ')}.`);
    } catch {
      showNotice('Could not reach live weather service. You can enter briefing notes manually.');
    } finally {
      setFetchingWx(false);
    }
  };

  const validatePlan = (): boolean => {
    const errors: string[] = [];
    if (!draft.flightId.trim()) errors.push('Flight identification is required (e.g., KQA101).');
    if (!draft.aircraftRegistration.trim())
      errors.push('Aircraft registration is required (e.g., 5Y-KZA).');
    if (!draft.aircraftType.trim()) errors.push('Aircraft type is required.');
    if (!draft.departureIcao || !draft.destinationIcao)
      errors.push('Departure and destination airports are required.');
    if (draft.departureIcao === draft.destinationIcao)
      errors.push('Departure and destination airports must be different.');
    if (!draft.departureTimeUtc || !/^\d{2}:\d{2}$/.test(draft.departureTimeUtc))
      errors.push('Planned departure time must be in HH:MM UTC format.');
    if (!Number.isFinite(draft.cruiseSpeedKt) || draft.cruiseSpeedKt < 40)
      errors.push('Cruising speed must be at least 40 knots.');
    if (draft.fuel.total <= 0)
      errors.push('Total estimated fuel must be greater than 0.');

    setFormErrors(errors);
    return errors.length === 0;
  };

  const handleSave = () => {
    if (!validatePlan()) return;
    onSavePlan(draft);
    showNotice(
      editingPlanId
        ? `Updated saved flight plan ${draft.flightId}.`
        : `Saved flight plan ${draft.flightId} to dispatch history.`
    );
  };

  const handleExportCurrentPdf = () => {
    if (!validatePlan()) return;
    exportFlightPlanPdf(draft);
    showNotice(`Downloaded PDF summary for ${draft.flightId}.`);
  };

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedPlans;
    return savedPlans.filter(
      (p) =>
        p.flightId.toLowerCase().includes(q) ||
        p.aircraftRegistration.toLowerCase().includes(q) ||
        p.aircraftType.toLowerCase().includes(q) ||
        p.departureIcao.toLowerCase().includes(q) ||
        p.destinationIcao.toLowerCase().includes(q) ||
        p.alternateIcao.toLowerCase().includes(q) ||
        p.routeDescription.toLowerCase().includes(q) ||
        p.remarks.toLowerCase().includes(q)
    );
  }, [savedPlans, searchQuery]);

  const depAirport = findAirportByIcao(draft.departureIcao);
  const destAirport = findAirportByIcao(draft.destinationIcao);
  const altAirport = findAirportByIcao(draft.alternateIcao);
  const totalEq = getAllFuelEquivalents(draft.fuel.total, draft.fuel.unit);

  return (
    <div className="space-y-6">
      {/* Module Header & Sub-Tabs */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[#0B1F3A]">
              Flight Plan Preparation &amp; History
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Compile route, fuel, and weather data into a structured dispatch plan, save records, and export PDF summaries.
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 shrink-0"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'composer'}
              onClick={() => setSubTab('composer')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'composer'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {editingPlanId ? 'Edit Flight Plan' : 'Prepare Flight Plan'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'history'}
              onClick={() => setSubTab('history')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'history'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saved Plans ({savedPlans.length})
            </button>
          </div>
        </div>

        {toastMessage && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}
      </section>

      {subTab === 'composer' ? (
        <div className="space-y-6">
          {/* Toolbar: Sync from Modules + Edit/Review Toggle */}
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {activeRoute && (
                <button
                  type="button"
                  onClick={handleSyncRoute}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sync Route ({activeRoute.departure.icao}→{activeRoute.destination.icao})
                </button>
              )}
              <button
                type="button"
                onClick={handleSyncFuel}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sync Fuel Calculator
              </button>
              <button
                type="button"
                onClick={handleFetchRouteWeather}
                disabled={fetchingWx}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {fetchingWx ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CloudSun className="h-3.5 w-3.5" />
                )}
                Load Live Route Weather
              </button>
            </div>

            <div className="flex items-center gap-2">
              {editingPlanId && (
                <button
                  type="button"
                  onClick={() => {
                    onResetDraft();
                    setReviewMode(false);
                    setFormErrors([]);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Start New Plan
                </button>
              )}
              <button
                type="button"
                onClick={() => setReviewMode((r) => !r)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0B1F3A] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {reviewMode ? (
                  <>
                    <Edit3 className="h-3.5 w-3.5" />
                    Back to Edit Form
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Review Summary
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Validation Errors */}
          {formErrors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-900 space-y-1">
              <div className="font-semibold">Please resolve the following before saving or exporting:</div>
              <ul className="list-disc pl-4 space-y-0.5">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {reviewMode ? (
            /* Structured Document Review View */
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-[#0B1F3A] text-white px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-300">
                    Operational Flight Plan &amp; Dispatch Summary
                  </div>
                  <h2 className="mt-0.5 text-lg font-semibold font-mono">
                    {draft.flightId || 'UNASSIGNED'} · {draft.departureIcao} → {draft.destinationIcao}
                  </h2>
                </div>
                <div className="text-xs font-mono text-slate-200 tabular-nums">
                  {draft.departureDateUtc} · STD {draft.departureTimeUtc} UTC
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-slate-200 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Flight Identification</div>
                    <div className="mt-1 font-mono font-semibold text-[#0B1F3A]">
                      {draft.flightId || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Aircraft Registration</div>
                    <div className="mt-1 font-mono font-semibold text-slate-900">
                      {draft.aircraftRegistration || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Aircraft Type &amp; Cruise</div>
                    <div className="mt-1 font-medium text-slate-900">
                      {draft.aircraftType || '—'} ·{' '}
                      <span className="font-mono tabular-nums">{draft.cruiseSpeedKt} kt</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-slate-200 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Departure</div>
                    <div className="mt-1 font-mono font-semibold text-[#0B1F3A]">
                      {draft.departureIcao}
                    </div>
                    <div className="text-xs text-slate-600">
                      {depAirport ? `${depAirport.name} (${depAirport.country})` : 'Custom aerodrome'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Destination</div>
                    <div className="mt-1 font-mono font-semibold text-[#0B1F3A]">
                      {draft.destinationIcao}
                    </div>
                    <div className="text-xs text-slate-600">
                      {destAirport ? `${destAirport.name} (${destAirport.country})` : 'Custom aerodrome'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Alternate</div>
                    <div className="mt-1 font-mono font-semibold text-slate-800">
                      {draft.alternateIcao || 'None'}
                    </div>
                    <div className="text-xs text-slate-600">
                      {altAirport ? `${altAirport.name} (${altAirport.country})` : 'Not specified'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-6 border-b border-slate-200 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Planned Departure (UTC)</div>
                    <div className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                      {draft.departureDateUtc} · {draft.departureTimeUtc} UTC
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Estimated Duration (ETE)</div>
                    <div className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                      {formatDurationHm(draft.estimatedDurationMin)} (
                      {formatDurationClock(draft.estimatedDurationMin)})
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Estimated Arrival (ETA)</div>
                    <div className="mt-1 font-mono font-semibold text-[#1D4ED8] tabular-nums">
                      {draft.estimatedArrivalUtc}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Route Distance</div>
                    <div className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                      {draft.distanceNm ? `${draft.distanceNm} NM (${draft.distanceKm} km)` : 'Manual'}
                    </div>
                  </div>
                </div>

                <div className="pb-6 border-b border-slate-200">
                  <div className="text-xs font-medium text-slate-500">Planned Route Description</div>
                  <div className="mt-1.5 font-mono text-sm text-slate-900">
                    {draft.routeDescription || `${draft.departureIcao} DCT ${draft.destinationIcao}`}
                  </div>
                </div>

                <div className="pb-6 border-b border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="text-xs font-medium text-slate-500">
                      Fuel Requirements ({FUEL_UNIT_SHORT[draft.fuel.unit]})
                    </div>
                    <div className="font-mono text-xs text-slate-600 tabular-nums">
                      {totalEq.kg.toLocaleString('en-US')} kg · {totalEq.lbs.toLocaleString('en-US')} lbs ·{' '}
                      {totalEq.L.toLocaleString('en-US')} L
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                    {[
                      ['Trip', draft.fuel.trip],
                      ['Contingency', draft.fuel.contingency],
                      ['Alternate', draft.fuel.alternate],
                      ['Final Reserve', draft.fuel.finalReserve],
                      ['Additional', draft.fuel.additional],
                      ['Total Fuel', draft.fuel.total],
                    ].map(([label, val]) => (
                      <div
                        key={String(label)}
                        className={`p-3 rounded-lg border ${
                          label === 'Total Fuel'
                            ? 'bg-[#F8FAFC] border-[#0B1F3A]/30 font-semibold'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="text-slate-500">{label}</div>
                        <div className="mt-1 font-mono text-sm text-[#0B1F3A] tabular-nums">
                          {Number(val).toLocaleString('en-US', { maximumFractionDigits: 1 })}{' '}
                          {FUEL_UNIT_SHORT[draft.fuel.unit]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pb-6 border-b border-slate-200">
                  <div className="text-xs font-medium text-slate-500">Weather Briefing Summary</div>
                  <pre className="mt-2 p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {draft.weatherSummary.trim() || 'No weather briefing attached.'}
                  </pre>
                </div>

                {draft.massBalanceSummary && draft.massBalanceSummary.trim() && (
                  <div className="pb-6 border-b border-slate-200">
                    <div className="text-xs font-medium text-slate-500">
                      Mass &amp; Balance Summary
                    </div>
                    <pre className="mt-2 p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {draft.massBalanceSummary.trim()}
                    </pre>
                  </div>
                )}

                <div>
                  <div className="text-xs font-medium text-slate-500">Additional Remarks</div>
                  <p className="mt-1.5 text-sm text-slate-800 whitespace-pre-wrap">
                    {draft.remarks.trim() || 'None.'}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            /* Flight Plan Composer Form */
            <div className="space-y-6">
              {/* Section 1: Identification & Aircraft */}
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-sm font-semibold text-[#0B1F3A] pb-3 border-b border-slate-200">
                  1. Flight &amp; Aircraft Identification
                </h2>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="fp-flight-id"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Flight Identification
                    </label>
                    <input
                      id="fp-flight-id"
                      type="text"
                      value={draft.flightId}
                      onChange={(e) =>
                        onChangeDraft({ ...draft, flightId: e.target.value.toUpperCase() })
                      }
                      placeholder="e.g. KQA604"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fp-reg"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Aircraft Registration
                    </label>
                    <input
                      id="fp-reg"
                      type="text"
                      value={draft.aircraftRegistration}
                      onChange={(e) =>
                        onChangeDraft({
                          ...draft,
                          aircraftRegistration: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="e.g. 5Y-KZA"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    />
                  </div>

                  <div>
                    <AircraftTypeSelect
                      id="fp-type"
                      label="Aircraft Type"
                      value={draft.aircraftType}
                      onChange={(nextType) =>
                        onChangeDraft({ ...draft, aircraftType: nextType })
                      }
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fp-speed"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Cruising Speed (kt TAS)
                    </label>
                    <input
                      id="fp-speed"
                      type="number"
                      min={40}
                      max={650}
                      value={draft.cruiseSpeedKt}
                      onChange={(e) =>
                        handleAirportOrSpeedChange('cruiseSpeedKt', Number(e.target.value))
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    />
                  </div>
                </div>
              </section>

              {/* Section 2: Aerodromes, Timing & Route */}
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="text-sm font-semibold text-[#0B1F3A] pb-3 border-b border-slate-200">
                  2. Aerodromes, Timing (UTC) &amp; Route
                </h2>
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="fp-dep"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Departure Airport
                    </label>
                    <select
                      id="fp-dep"
                      value={draft.departureIcao}
                      onChange={(e) =>
                        handleAirportOrSpeedChange('departureIcao', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    >
                      {AIRPORTS.map((a) => (
                        <option key={a.icao} value={a.icao}>
                          {a.icao} ({a.iata}) — {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="fp-dest"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Destination Airport
                    </label>
                    <select
                      id="fp-dest"
                      value={draft.destinationIcao}
                      onChange={(e) =>
                        handleAirportOrSpeedChange('destinationIcao', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    >
                      {AIRPORTS.map((a) => (
                        <option key={a.icao} value={a.icao}>
                          {a.icao} ({a.iata}) — {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="fp-alt"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Alternate Airport
                    </label>
                    <select
                      id="fp-alt"
                      value={draft.alternateIcao}
                      onChange={(e) =>
                        onChangeDraft({ ...draft, alternateIcao: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    >
                      <option value="">None selected</option>
                      {AIRPORTS.map((a) => (
                        <option key={a.icao} value={a.icao}>
                          {a.icao} ({a.iata}) — {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="fp-dep-date"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Planned Date (UTC)
                    </label>
                    <input
                      id="fp-dep-date"
                      type="date"
                      value={draft.departureDateUtc}
                      onChange={(e) =>
                        onChangeDraft({ ...draft, departureDateUtc: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fp-dep-time"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Planned Departure (UTC)
                    </label>
                    <input
                      id="fp-dep-time"
                      type="time"
                      value={draft.departureTimeUtc}
                      onChange={(e) =>
                        handleAirportOrSpeedChange('departureTimeUtc', e.target.value)
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fp-ete"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Estimated Duration (minutes)
                    </label>
                    <div className="relative">
                      <input
                        id="fp-ete"
                        type="number"
                        min={1}
                        value={draft.estimatedDurationMin}
                        onChange={(e) => handleDurationManualChange(Number(e.target.value))}
                        className="w-full h-10 pl-3 pr-20 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-slate-500 tabular-nums">
                        {formatDurationHm(draft.estimatedDurationMin)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      Estimated Arrival (ETA)
                    </span>
                    <div className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8FAFC] flex items-center font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">
                      {draft.estimatedArrivalUtc}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <label
                    htmlFor="fp-route-desc"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Planned Route Description
                  </label>
                  <input
                    id="fp-route-desc"
                    type="text"
                    value={draft.routeDescription}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, routeDescription: e.target.value })
                    }
                    placeholder="e.g. HKJK DCT NAVEX UA609 HKMO"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                  />
                </div>
              </section>

              {/* Section 3: Fuel Requirements */}
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <h2 className="text-sm font-semibold text-[#0B1F3A]">
                    3. Estimated Fuel Requirements
                  </h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Unit:</span>
                    <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
                      {FUEL_UNITS.map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() =>
                            onChangeDraft({
                              ...draft,
                              fuel: { ...draft.fuel, unit: u },
                            })
                          }
                          className={`px-2 py-1 text-xs font-mono rounded-xs cursor-pointer ${
                            draft.fuel.unit === u
                              ? 'bg-[#0B1F3A] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                  {(
                    [
                      ['trip', 'Trip Fuel'],
                      ['contingency', 'Contingency'],
                      ['alternate', 'Alternate'],
                      ['finalReserve', 'Final Reserve'],
                      ['additional', 'Additional'],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key}>
                      <label
                        htmlFor={`fp-fuel-${key}`}
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        {label} ({FUEL_UNIT_SHORT[draft.fuel.unit]})
                      </label>
                      <input
                        id={`fp-fuel-${key}`}
                        type="number"
                        min={0}
                        step="any"
                        value={draft.fuel[key]}
                        onChange={(e) => handleFuelField(key, e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                      />
                    </div>
                  ))}

                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      Total Fuel ({FUEL_UNIT_SHORT[draft.fuel.unit]})
                    </span>
                    <div className="h-10 px-3 rounded-lg border border-slate-200 bg-[#F8FAFC] flex items-center font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                      {draft.fuel.total.toLocaleString('en-US', {
                        maximumFractionDigits: 1,
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 4: Weather Briefing & Remarks */}
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-sm font-semibold text-[#0B1F3A] pb-3 border-b border-slate-200">
                  4. Weather Briefing Summary &amp; Operational Remarks
                </h2>

                <div>
                  <label
                    htmlFor="fp-weather"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Weather Briefing Summary
                  </label>
                  <textarea
                    id="fp-weather"
                    rows={4}
                    value={draft.weatherSummary}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, weatherSummary: e.target.value })
                    }
                    placeholder="Attach live METAR/TAF briefing using the button above or enter weather notes..."
                    className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="fp-mb-summary"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Mass &amp; Balance Summary (Optional — Attach from Mass &amp; Balance Calculator)
                  </label>
                  <textarea
                    id="fp-mb-summary"
                    rows={3}
                    value={draft.massBalanceSummary ?? ''}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, massBalanceSummary: e.target.value })
                    }
                    placeholder="Use 'Attach to Flight Plan' in the Mass & Balance Calculator or enter loadsheet summary here..."
                    className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="fp-remarks"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Additional Remarks
                  </label>
                  <textarea
                    id="fp-remarks"
                    rows={3}
                    value={draft.remarks}
                    onChange={(e) =>
                      onChangeDraft({ ...draft, remarks: e.target.value })
                    }
                    placeholder="e.g. PBN/B2C2D2O2S1, crew notes, NOTAM checks, payload remarks..."
                    className="w-full p-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                  />
                </div>
              </section>
            </div>
          )}

          {/* Bottom Action Bar */}
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {editingPlanId
                ? 'Editing an existing saved flight plan.'
                : 'Review details before saving or downloading the dispatch PDF.'}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#0B1F3A] bg-white text-[#0B1F3A] text-xs font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {editingPlanId ? 'Update Saved Plan' : 'Save Flight Plan'}
              </button>
              <button
                type="button"
                onClick={handleExportCurrentPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download PDF Summary
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Saved Plans & History Management Tab */
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flight ID, registration, ICAO route, aircraft..."
                aria-label="Search saved flight plans"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onResetDraft();
                setReviewMode(false);
                setSubTab('composer');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New Flight Plan
            </button>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800">
                {savedPlans.length === 0
                  ? 'No saved flight plans in history'
                  : 'No flight plans match your search'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {savedPlans.length === 0
                  ? 'Prepare and save a flight plan to build your dispatch history.'
                  : 'Try searching by flight ID, airport ICAO code, or aircraft registration.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Flight ID</th>
                    <th className="py-3 px-4">Aircraft</th>
                    <th className="py-3 px-4">Route</th>
                    <th className="py-3 px-4">STD (UTC)</th>
                    <th className="py-3 px-4 text-right">ETE</th>
                    <th className="py-3 px-4 text-right">Total Fuel</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredPlans.map((plan) => (
                    <tr key={plan.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-6 font-mono font-semibold text-[#0B1F3A] whitespace-nowrap">
                        {plan.flightId}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs text-slate-800">
                          {plan.aircraftRegistration}
                        </span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-xs text-slate-600">{plan.aircraftType}</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-800 whitespace-nowrap">
                        {plan.departureIcao} → {plan.destinationIcao}
                        {plan.alternateIcao && (
                          <span className="text-slate-500"> (ALT {plan.alternateIcao})</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {plan.departureDateUtc} · {plan.departureTimeUtc}Z
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {formatDurationHm(plan.estimatedDurationMin)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {plan.fuel.total.toLocaleString('en-US', {
                          maximumFractionDigits: 1,
                        })}{' '}
                        {FUEL_UNIT_SHORT[plan.fuel.unit]}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setPreviewPlan(plan)}
                            className="text-xs font-medium text-slate-600 hover:text-[#0B1F3A] cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectEditPlan(plan);
                              setReviewMode(false);
                              setSubTab('composer');
                            }}
                            className="text-xs font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => exportFlightPlanPdf(plan)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeletePlan(plan)}
                            aria-label={`Delete flight plan ${plan.flightId}`}
                            className="text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* View Plan Modal */}
      {previewPlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-plan-title"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-300">Saved Flight Plan Record</div>
                <h3 id="preview-plan-title" className="text-base font-semibold font-mono">
                  {previewPlan.flightId} · {previewPlan.departureIcao} → {previewPlan.destinationIcao}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPlan(null)}
                className="text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <div className="text-xs text-slate-500">Registration</div>
                  <div className="font-mono font-semibold text-slate-900">
                    {previewPlan.aircraftRegistration}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Aircraft Type</div>
                  <div className="text-slate-900">{previewPlan.aircraftType}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Cruise Speed</div>
                  <div className="font-mono tabular-nums text-slate-900">
                    {previewPlan.cruiseSpeedKt} kt
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Departure (UTC)</div>
                  <div className="font-mono tabular-nums text-slate-900">
                    {previewPlan.departureDateUtc} · {previewPlan.departureTimeUtc}Z
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">ETE / ETA</div>
                  <div className="font-mono tabular-nums text-slate-900">
                    {formatDurationHm(previewPlan.estimatedDurationMin)} · {previewPlan.estimatedArrivalUtc}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total Fuel</div>
                  <div className="font-mono font-semibold tabular-nums text-[#0B1F3A]">
                    {previewPlan.fuel.total.toLocaleString('en-US')}{' '}
                    {FUEL_UNIT_SHORT[previewPlan.fuel.unit]}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-500">Route Description</div>
                <div className="mt-1 font-mono text-xs text-slate-800">
                  {previewPlan.routeDescription}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <div className="text-xs text-slate-500">Weather Briefing</div>
                <pre className="mt-1 p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap">
                  {previewPlan.weatherSummary || 'No weather briefing recorded.'}
                </pre>
              </div>

              {previewPlan.remarks && (
                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs text-slate-500">Remarks</div>
                  <p className="mt-1 text-xs text-slate-700 whitespace-pre-wrap">
                    {previewPlan.remarks}
                  </p>
                </div>
              )}
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  const target = previewPlan;
                  setPreviewPlan(null);
                  onSelectEditPlan(target);
                  setReviewMode(false);
                  setSubTab('composer');
                }}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Edit Plan
              </button>
              <button
                type="button"
                onClick={() => exportFlightPlanPdf(previewPlan)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {pendingDeletePlan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-plan-title"
        >
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-6">
            <h3 id="delete-plan-title" className="text-base font-semibold text-[#0B1F3A]">
              Delete Saved Flight Plan?
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              This will permanently remove flight plan{' '}
              <span className="font-mono font-semibold text-slate-900">
                {pendingDeletePlan.flightId}
              </span>{' '}
              ({pendingDeletePlan.departureIcao} → {pendingDeletePlan.destinationIcao}) from your local dispatch history.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDeletePlan(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDeletePlan.id;
                  const fId = pendingDeletePlan.flightId;
                  onDeletePlan(id);
                  setPendingDeletePlan(null);
                  showNotice(`Deleted flight plan ${fId}.`);
                }}
                className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-medium hover:bg-red-800 cursor-pointer"
              >
                Delete Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
