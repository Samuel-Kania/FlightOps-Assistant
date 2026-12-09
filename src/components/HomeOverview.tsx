import React from 'react';
import {
  ArrowRight,
  CloudSun,
  Compass,
  Download,
  FileText,
  Fuel,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { findAirportByIcao } from '../data/airports';
import {
  formatVisibilityText,
  formatWindText,
} from '../services/weatherApi';
import {
  FlightPlanRecord,
  FuelInputs,
  ModuleId,
  RouteCalculation,
  WeatherStationReport,
} from '../types/flightOps';
import {
  FUEL_UNIT_SHORT,
  formatDurationHm,
  formatUtcTimeShort,
} from '../utils/aviationMath';
import { exportFlightPlanPdf } from '../utils/pdfExport';

interface HomeOverviewProps {
  weatherStations: WeatherStationReport[];
  weatherLoading: boolean;
  weatherError: string | null;
  weatherFetchedAt: string | null;
  onRefreshWeather: () => void;
  onInspectStationWeather: (icao: string) => void;
  activeRoute: RouteCalculation | null;
  activeFuel: FuelInputs;
  savedPlans: FlightPlanRecord[];
  savedMassBalanceCount?: number;
  onNavigate: (module: ModuleId) => void;
  onEditPlan: (plan: FlightPlanRecord) => void;
}

function getFlightCategoryStyle(cat: string | null): { label: string; colorClass: string } {
  switch (cat) {
    case 'VFR':
      return { label: 'VFR', colorClass: 'text-emerald-700 font-semibold' };
    case 'MVFR':
      return { label: 'MVFR', colorClass: 'text-sky-700 font-semibold' };
    case 'IFR':
      return { label: 'IFR', colorClass: 'text-amber-700 font-semibold' };
    case 'LIFR':
      return { label: 'LIFR', colorClass: 'text-red-700 font-semibold' };
    default:
      return { label: 'Reported', colorClass: 'text-slate-600 font-medium' };
  }
}

export const HomeOverview: React.FC<HomeOverviewProps> = ({
  weatherStations,
  weatherLoading,
  weatherError,
  weatherFetchedAt,
  onRefreshWeather,
  onInspectStationWeather,
  activeRoute,
  activeFuel,
  savedPlans,
  savedMassBalanceCount = 0,
  onNavigate,
  onEditPlan,
}) => {
  const totalFuel =
    activeFuel.trip +
    activeFuel.contingency +
    activeFuel.alternate +
    activeFuel.finalReserve +
    activeFuel.additional;

  const reportingCount = weatherStations.filter((s) => s.available && s.metar).length;

  return (
    <div className="space-y-8">
      {/* Operational Overview Header Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0B1F3A] [text-wrap:balance]">
              FlightOps Assistant
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Plan flight routes, estimate fuel requirements, monitor live aviation weather, calculate aircraft mass &amp; balance and prepare flight plans
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('flight-plan')}
              className="px-4 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Prepare Flight Plan
            </button>
          </div>
        </div>

        {/* Clean 5-Column Dispatch Module Shortcuts */}
        <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('route')}
            className="group text-left p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1B4275] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <Compass className="h-5 w-5 text-[#1B4275]" />
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0B1F3A] group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-900">Route Planning</div>
            <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              {activeRoute
                ? `${activeRoute.departure.icao} → ${activeRoute.destination.icao} · ${activeRoute.distanceNm} NM`
                : 'Select departure & destination'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('fuel')}
            className="group text-left p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1B4275] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <Fuel className="h-5 w-5 text-[#1B4275]" />
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0B1F3A] group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-900">Fuel Calculator</div>
            <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              {totalFuel > 0
                ? `${totalFuel.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${FUEL_UNIT_SHORT[activeFuel.unit]} planned`
                : 'Calculate trip & reserve fuel'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mass-balance')}
            className="group text-left p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1B4275] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <Scale className="h-5 w-5 text-[#1B4275]" />
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0B1F3A] group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-900">Mass &amp; Balance</div>
            <div className="mt-1 text-xs text-slate-600 tabular-nums">
              {savedMassBalanceCount > 0
                ? `${savedMassBalanceCount} saved ${savedMassBalanceCount === 1 ? 'loadsheet' : 'loadsheets'}`
                : 'Loading, CG envelope & limits'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('weather')}
            className="group text-left p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1B4275] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <CloudSun className="h-5 w-5 text-[#1B4275]" />
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0B1F3A] group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-900">Weather Briefing</div>
            <div className="mt-1 text-xs text-slate-600 tabular-nums">
              {weatherLoading
                ? 'Checking live METAR stations...'
                : `${reportingCount} of ${weatherStations.length} hub stations reporting`}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('flight-plan')}
            className="group text-left p-4 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-white hover:border-[#1B4275] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <FileText className="h-5 w-5 text-[#1B4275]" />
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0B1F3A] group-hover:translate-x-0.5 transition-all" />
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-900">Saved Flight Plans</div>
            <div className="mt-1 text-xs text-slate-600 tabular-nums">
              {savedPlans.length === 0
                ? 'No saved flight plans yet'
                : `${savedPlans.length} saved dispatch ${savedPlans.length === 1 ? 'record' : 'records'}`}
            </div>
          </button>
        </div>
      </section>

      {/* Primary Focal Anchor: Live Regional Aviation Weather Summary */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Regional Weather Summary
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live METAR observations across primary hub airports
              {weatherFetchedAt ? ` · Updated ${formatUtcTimeShort(weatherFetchedAt)}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRefreshWeather}
              disabled={weatherLoading}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
              Refresh Weather
            </button>
            <button
              type="button"
              onClick={() => onNavigate('weather')}
              className="text-xs font-medium text-[#1B4275] hover:text-[#0B1F3A] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search Any Station
            </button>
          </div>
        </div>

        {weatherError && (
          <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 text-sm text-amber-900">
            {weatherError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Station</th>
                <th className="py-3 px-4">Conditions</th>
                <th className="py-3 px-4">Wind</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4 text-right">Temp / Dew</th>
                <th className="py-3 px-4 text-right">QNH</th>
                <th className="py-3 px-6 text-right">Observed (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {weatherLoading && weatherStations.length === 0 ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-3.5 px-6">
                      <div className="h-4 w-36 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-14 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-28 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-20 bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-16 ml-auto bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-16 ml-auto bg-slate-100 rounded" />
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="h-4 w-24 ml-auto bg-slate-100 rounded" />
                    </td>
                  </tr>
                ))
              ) : (
                weatherStations.map((station) => {
                  const airport = findAirportByIcao(station.icao);
                  const metar = station.metar;
                  const cat = getFlightCategoryStyle(metar?.flightCategory ?? null);

                  return (
                    <tr
                      key={station.icao}
                      onClick={() => onInspectStationWeather(station.icao)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                            {station.icao}
                          </span>
                          {airport && (
                            <span className="text-xs text-slate-500">
                              {airport.city}, {airport.country}
                            </span>
                          )}
                        </div>
                        {airport && (
                          <div className="text-xs text-slate-500 truncate max-w-[240px]">
                            {airport.name}
                          </div>
                        )}
                      </td>

                      {station.available && metar ? (
                        <>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className={`text-xs ${cat.colorClass}`}>{cat.label}</span>
                            {metar.weatherPhenomena && (
                              <span className="ml-1.5 font-mono text-xs text-slate-500">
                                · {metar.weatherPhenomena}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {formatWindText(
                              metar.windDirection,
                              metar.windSpeedKt,
                              metar.windGustKt
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {formatVisibilityText(metar.visibility, metar.raw)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {metar.temperatureC !== null ? `${metar.temperatureC}°` : '--'} /{' '}
                            {metar.dewPointC !== null ? `${metar.dewPointC}°C` : '--'}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {metar.pressureHpa !== null ? `${metar.pressureHpa} hPa` : '--'}
                          </td>
                          <td className="py-3.5 px-6 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {formatUtcTimeShort(metar.observationTime)}
                          </td>
                        </>
                      ) : (
                        <td
                          colSpan={6}
                          className="py-3.5 px-4 text-xs text-slate-500"
                        >
                          Live weather observation currently unavailable for {station.icao}. Click to check details or retry.
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recent Saved Flight Plans */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Recent Flight Plans
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Saved dispatch plans stored locally in this workspace
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('flight-plan')}
            className="text-xs font-medium text-[#1B4275] hover:text-[#0B1F3A] underline-offset-4 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All Plans
          </button>
        </div>

        {savedPlans.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              No saved flight plans yet
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
              Start by calculating a route and fuel load, or open the Flight Plan module directly to create and export a dispatch PDF.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('flight-plan')}
              className="mt-4 px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors cursor-pointer"
            >
              Create First Flight Plan
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Flight ID</th>
                  <th className="py-3 px-4">Aircraft</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Departure (UTC)</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Total Fuel</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {savedPlans.slice(0, 5).map((plan) => (
                  <tr key={plan.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 font-mono font-semibold text-[#0B1F3A] whitespace-nowrap">
                      {plan.flightId}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      <span>{plan.aircraftRegistration}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="text-xs text-slate-500">{plan.aircraftType}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {plan.departureIcao} → {plan.destinationIcao}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {plan.departureDateUtc} · {plan.departureTimeUtc}Z
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {formatDurationHm(plan.estimatedDurationMin)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {plan.fuel.total.toLocaleString('en-US', { maximumFractionDigits: 1 })}{' '}
                      {FUEL_UNIT_SHORT[plan.fuel.unit]}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onEditPlan(plan)}
                          className="text-xs font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => exportFlightPlanPdf(plan)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          PDF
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
    </div>
  );
};
