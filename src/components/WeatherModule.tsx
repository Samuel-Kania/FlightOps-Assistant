import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CloudSun,
  FileText,
  RefreshCw,
  Search,
} from 'lucide-react';
import { AIRPORTS, findAirportByIcao, searchAirports } from '../data/airports';
import {
  buildWeatherBriefingText,
  fetchSingleStationWeather,
  formatCloudsText,
  formatVisibilityText,
  formatWindText,
} from '../services/weatherApi';
import { WeatherStationReport } from '../types/flightOps';
import { formatUtcTimeShort } from '../utils/aviationMath';

interface WeatherModuleProps {
  selectedIcao: string;
  onSelectIcao: (icao: string) => void;
  onAttachWeatherToPlan: (briefingText: string) => void;
}

const FEATURED_STATIONS = AIRPORTS.filter((a) => a.featured);

export const WeatherModule: React.FC<WeatherModuleProps> = ({
  selectedIcao,
  onSelectIcao,
  onAttachWeatherToPlan,
}) => {
  const [searchInput, setSearchInput] = useState(selectedIcao);
  const [showDropdown, setShowDropdown] = useState(false);
  const [report, setReport] = useState<WeatherStationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    setSearchInput(selectedIcao);
  }, [selectedIcao]);

  useEffect(() => {
    const icao = selectedIcao.trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(icao)) return;

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchSingleStationWeather(icao, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setReport(data);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to contact live aviation weather service.';
        setError(msg);
        setReport(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedIcao, refreshTick]);

  const matchingAirports = useMemo(
    () => searchAirports(searchInput).slice(0, 7),
    [searchInput]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim().toUpperCase();
    setShowDropdown(false);

    if (/^[A-Z0-9]{4}$/.test(cleaned)) {
      if (cleaned === selectedIcao) {
        setRefreshTick((t) => t + 1);
      } else {
        onSelectIcao(cleaned);
      }
      return;
    }

    const firstMatch = matchingAirports[0];
    if (firstMatch) {
      setSearchInput(firstMatch.icao);
      onSelectIcao(firstMatch.icao);
      return;
    }

    setError(
      'Enter a valid 4-character ICAO airport code (e.g., HKJK, FAOR, EGLL) or select an airport from the list.'
    );
  };

  const handleSelectSuggestion = (icao: string) => {
    setSearchInput(icao);
    setShowDropdown(false);
    setError(null);
    if (icao === selectedIcao) {
      setRefreshTick((t) => t + 1);
    } else {
      onSelectIcao(icao);
    }
  };

  const knownAirport = findAirportByIcao(selectedIcao);
  const metar = report?.metar ?? null;
  const taf = report?.taf ?? null;

  return (
    <div className="space-y-6">
      {/* Search Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-[#0B1F3A]">
              Aviation Weather Information
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Retrieve live METAR observations and TAF terminal forecasts by ICAO code or airport name.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Report
          </button>
        </div>

        {/* Search Input + Autocomplete */}
        <form onSubmit={handleSearchSubmit} className="mt-5 relative">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => window.setTimeout(() => setShowDropdown(false), 180)}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setShowDropdown(true);
                }}
                placeholder="Search by ICAO code (e.g. HKJK, HAAB, EGLL) or airport name..."
                aria-label="Search airport by ICAO code or name"
                className="w-full h-11 pl-10 pr-4 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
              />

              {showDropdown && matchingAirports.length > 0 && (
                <ul className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden divide-y divide-slate-100">
                  {matchingAirports.map((airport) => (
                    <li key={airport.icao}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(airport.icao);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-semibold text-[#0B1F3A]">
                            {airport.icao}
                          </span>
                          <span className="text-slate-400 mx-1.5">·</span>
                          <span className="text-sm text-slate-800">{airport.name}</span>
                        </div>
                        <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                          {airport.city}, {airport.country}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="h-11 px-5 rounded-lg bg-[#0B1F3A] text-white text-sm font-medium hover:bg-[#122E54] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fetch Weather
            </button>
          </div>
        </form>

        {/* Regional Quick-Select Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 mr-1">Hub Airports:</span>
          {FEATURED_STATIONS.map((station) => (
            <button
              key={station.icao}
              type="button"
              onClick={() => handleSelectSuggestion(station.icao)}
              className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedIcao === station.icao
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {station.icao}
            </button>
          ))}
        </div>
      </section>

      {/* Error State */}
      {error && (
        <section className="bg-white border border-amber-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Weather Data Request Notice
              </h2>
              <p className="mt-1 text-sm text-slate-600">{error}</p>
            </div>
          </div>
        </section>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="h-5 w-64 bg-slate-100 rounded" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-16 bg-slate-50 border border-slate-100 rounded-lg" />
            ))}
          </div>
        </section>
      )}

      {/* Live Weather Result or Honest Unavailable Message */}
      {!loading && report && !error && (
        <>
          {!report.available || (!metar && !taf) ? (
            <section className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <CloudSun className="h-9 w-9 text-slate-400 mx-auto" />
              <h2 className="mt-3 text-base font-semibold text-[#0B1F3A]">
                Live Aviation Weather Unavailable for {report.icao}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                {report.message ??
                  `No live METAR or TAF observation is currently available from ${report.source} for station ${report.icao}.`}
              </p>
              <p className="mt-3 text-xs text-slate-500">
                FlightOps Assistant does not generate placeholder or fictional weather reports. Check official regional meteorological offices or try a nearby international hub.
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setRefreshTick((t) => t + 1)}
                  className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors cursor-pointer"
                >
                  Retry Live Lookup
                </button>
              </div>
            </section>
          ) : (
            <div className="space-y-6">
              {/* Station Header & Attach Action */}
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0B1F3A] text-base">
                        {report.icao}
                      </span>
                      {knownAirport && (
                        <>
                          <span>·</span>
                          <span>IATA {knownAirport.iata}</span>
                          <span>·</span>
                          <span>
                            {knownAirport.city}, {knownAirport.country}
                          </span>
                        </>
                      )}
                      {metar?.flightCategory && (
                        <>
                          <span>·</span>
                          <span
                            className={
                              metar.flightCategory === 'VFR'
                                ? 'text-emerald-700 font-semibold'
                                : metar.flightCategory === 'MVFR'
                                ? 'text-sky-700 font-semibold'
                                : metar.flightCategory === 'IFR'
                                ? 'text-amber-700 font-semibold'
                                : 'text-red-700 font-semibold'
                            }
                          >
                            Flight Category: {metar.flightCategory}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1 text-lg font-semibold text-slate-900">
                      {knownAirport?.name ?? metar?.stationName ?? `Station ${report.icao}`}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                      Observed:{' '}
                      {metar?.observationTime
                        ? formatUtcTimeShort(metar.observationTime)
                        : 'See raw report'}{' '}
                      · Source: {report.source}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAttachWeatherToPlan(buildWeatherBriefingText(report))}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Attach Briefing to Flight Plan
                  </button>
                </div>

                {/* Decoded Meteorological Parameters Grid */}
                {metar ? (
                  <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
                      <dt className="text-xs text-slate-500">Wind Direction &amp; Speed</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                        {formatWindText(
                          metar.windDirection,
                          metar.windSpeedKt,
                          metar.windGustKt
                        )}
                      </dd>
                    </div>

                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
                      <dt className="text-xs text-slate-500">Visibility</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                        {formatVisibilityText(metar.visibility, metar.raw)}
                      </dd>
                    </div>

                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
                      <dt className="text-xs text-slate-500">Temperature</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                        {metar.temperatureC !== null ? `${metar.temperatureC} °C` : 'Not reported'}
                      </dd>
                    </div>

                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
                      <dt className="text-xs text-slate-500">Dew Point</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                        {metar.dewPointC !== null ? `${metar.dewPointC} °C` : 'Not reported'}
                      </dd>
                    </div>

                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
                      <dt className="text-xs text-slate-500">Atmospheric Pressure (QNH)</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                        {metar.pressureHpa !== null
                          ? `${metar.pressureHpa} hPa`
                          : 'Not reported'}
                        {metar.pressureInHg !== null && (
                          <span className="block text-xs font-normal text-slate-500 mt-0.5">
                            {metar.pressureInHg.toFixed(2)} inHg
                          </span>
                        )}
                      </dd>
                    </div>

                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80 sm:col-span-2">
                      <dt className="text-xs text-slate-500">Cloud Conditions</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A]">
                        {formatCloudsText(metar.clouds)}
                      </dd>
                      {metar.weatherPhenomena && (
                        <div className="mt-1 text-xs text-slate-600 font-mono">
                          Weather phenomena: {metar.weatherPhenomena}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200/80">
                      <dt className="text-xs text-slate-500">Observation Time (UTC)</dt>
                      <dd className="mt-1.5 font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                        {formatUtcTimeShort(metar.observationTime)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-5 text-sm text-slate-600">
                    Current METAR observation is unavailable for {report.icao}, though a TAF forecast was retrieved below.
                  </p>
                )}
              </section>

              {/* Raw METAR & TAF Reports */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <h3 className="text-sm font-semibold text-[#0B1F3A]">
                      Current METAR Report
                    </h3>
                    <span className="font-mono text-xs text-slate-500">{report.icao}</span>
                  </div>
                  {metar ? (
                    <pre className="mt-4 p-4 rounded-lg bg-[#0B1F3A] text-slate-100 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {metar.raw}
                    </pre>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">
                      Live METAR observation is not currently reported for {report.icao}.
                    </p>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <h3 className="text-sm font-semibold text-[#0B1F3A]">
                      TAF Terminal Forecast
                    </h3>
                    {taf?.validFrom && taf?.validTo && (
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Valid {formatUtcTimeShort(taf.validFrom)} – {formatUtcTimeShort(taf.validTo)}
                      </span>
                    )}
                  </div>
                  {taf ? (
                    <pre className="mt-4 p-4 rounded-lg bg-[#0B1F3A] text-slate-100 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
                      {taf.raw}
                    </pre>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">
                      No active TAF terminal forecast was returned for {report.icao}. Smaller or domestic aerodromes may issue METAR reports only.
                    </p>
                  )}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
};
