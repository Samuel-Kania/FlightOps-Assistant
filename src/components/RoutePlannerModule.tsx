import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, CloudSun, FileText, RotateCcw } from 'lucide-react';
import { getAircraftPerformanceReference } from '../data/aircraftPerformance';
import { AIRPORTS, findAirportByIcao } from '../data/airports';
import { RouteCalculation } from '../types/flightOps';
import {
  calculateRouteMetrics,
  formatCoordinateDms,
  formatDecimalCoords,
  formatDurationClock,
  formatDurationHm,
} from '../utils/aviationMath';
import { AircraftTypeSelect } from './AircraftTypeSelect';
import { RouteMapView } from './RouteMapView';

interface RoutePlannerModuleProps {
  departureIcao: string;
  destinationIcao: string;
  cruiseSpeedKt: number;
  aircraftType: string;
  onUpdateRouteInputs: (next: {
    departureIcao: string;
    destinationIcao: string;
    cruiseSpeedKt: number;
    aircraftType: string;
  }) => void;
  onSendToFlightPlan: (route: RouteCalculation) => void;
  onCheckAirportWeather: (icao: string) => void;
}

const SAMPLE_ROUTES: Array<{ dep: string; dest: string; label: string }> = [
  { dep: 'HKJK', dest: 'HKMO', label: 'HKJK → HKMO' },
  { dep: 'HKJK', dest: 'HAAB', label: 'HKJK → HAAB' },
  { dep: 'HKJK', dest: 'FAOR', label: 'HKJK → FAOR' },
  { dep: 'HKNW', dest: 'HUEN', label: 'HKNW → HUEN' },
  { dep: 'HKMO', dest: 'HTDA', label: 'HKMO → HTDA' },
];

export const RoutePlannerModule: React.FC<RoutePlannerModuleProps> = ({
  departureIcao,
  destinationIcao,
  cruiseSpeedKt,
  aircraftType,
  onUpdateRouteInputs,
  onSendToFlightPlan,
  onCheckAirportWeather,
}) => {
  const [speedText, setSpeedText] = useState(String(cruiseSpeedKt));

  useEffect(() => {
    setSpeedText(String(cruiseSpeedKt));
  }, [cruiseSpeedKt]);

  const departureAirport = findAirportByIcao(departureIcao) ?? AIRPORTS[0];
  const destinationAirport = findAirportByIcao(destinationIcao) ?? AIRPORTS[1];

  const performanceRef = useMemo(
    () => getAircraftPerformanceReference(aircraftType),
    [aircraftType]
  );

  const parsedSpeed = Number(speedText);
  const speedValid = Number.isFinite(parsedSpeed) && parsedSpeed >= 40 && parsedSpeed <= 650;
  const sameAirport = departureAirport.icao === destinationAirport.icao;

  const isUsingReferenceSpeed =
    performanceRef !== null &&
    speedValid &&
    parsedSpeed === performanceRef.referenceCruiseSpeedKt;

  const routeMetrics = useMemo<RouteCalculation | null>(() => {
    if (sameAirport || !speedValid) return null;
    return calculateRouteMetrics(departureAirport, destinationAirport, parsedSpeed);
  }, [departureAirport, destinationAirport, parsedSpeed, sameAirport, speedValid]);

  const handleDepartureChange = (icao: string) => {
    onUpdateRouteInputs({
      departureIcao: icao,
      destinationIcao,
      cruiseSpeedKt: speedValid ? parsedSpeed : cruiseSpeedKt,
      aircraftType,
    });
  };

  const handleDestinationChange = (icao: string) => {
    onUpdateRouteInputs({
      departureIcao,
      destinationIcao: icao,
      cruiseSpeedKt: speedValid ? parsedSpeed : cruiseSpeedKt,
      aircraftType,
    });
  };

  const handleSwap = () => {
    onUpdateRouteInputs({
      departureIcao: destinationIcao,
      destinationIcao: departureIcao,
      cruiseSpeedKt: speedValid ? parsedSpeed : cruiseSpeedKt,
      aircraftType,
    });
  };

  const handleSpeedInput = (val: string) => {
    setSpeedText(val);
    const num = Number(val);
    if (Number.isFinite(num) && num >= 40 && num <= 650) {
      onUpdateRouteInputs({
        departureIcao,
        destinationIcao,
        cruiseSpeedKt: num,
        aircraftType,
      });
    }
  };

  const handleAircraftTypeChange = (type: string) => {
    const ref = getAircraftPerformanceReference(type);
    if (ref) {
      setSpeedText(String(ref.referenceCruiseSpeedKt));
      onUpdateRouteInputs({
        departureIcao,
        destinationIcao,
        cruiseSpeedKt: ref.referenceCruiseSpeedKt,
        aircraftType: type,
      });
    } else {
      // No reference cruise speed exists for custom/unlisted aircraft — keep manual entry
      onUpdateRouteInputs({
        departureIcao,
        destinationIcao,
        cruiseSpeedKt: speedValid ? parsedSpeed : cruiseSpeedKt,
        aircraftType: type,
      });
    }
  };

  const handleRestoreReferenceSpeed = () => {
    if (!performanceRef) return;
    setSpeedText(String(performanceRef.referenceCruiseSpeedKt));
    onUpdateRouteInputs({
      departureIcao,
      destinationIcao,
      cruiseSpeedKt: performanceRef.referenceCruiseSpeedKt,
      aircraftType,
    });
  };

  const applySampleRoute = (dep: string, dest: string) => {
    onUpdateRouteInputs({
      departureIcao: dep,
      destinationIcao: dest,
      cruiseSpeedKt: speedValid ? parsedSpeed : cruiseSpeedKt,
      aircraftType,
    });
  };

  return (
    <div className="space-y-6">
      {/* Route Parameters Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-[#0B1F3A]">
              Flight Route Planning
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Calculate great-circle distance, true track, and estimated flight duration between aerodromes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {SAMPLE_ROUTES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => applySampleRoute(sample.dep, sample.dest)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  departureAirport.icao === sample.dep &&
                  destinationAirport.icao === sample.dest
                    ? 'bg-[#0B1F3A] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          {/* Departure Airport */}
          <div className="md:col-span-4">
            <label
              htmlFor="route-dep"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Departure Airport
            </label>
            <select
              id="route-dep"
              value={departureAirport.icao}
              onChange={(e) => handleDepartureChange(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
            >
              {AIRPORTS.map((airport) => (
                <option key={airport.icao} value={airport.icao}>
                  {airport.icao} ({airport.iata}) — {airport.name}
                </option>
              ))}
            </select>
          </div>

          {/* Swap Button */}
          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              title="Swap departure and destination"
              aria-label="Swap departure and destination airports"
              className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-[#0B1F3A] transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          {/* Destination Airport */}
          <div className="md:col-span-4">
            <label
              htmlFor="route-dest"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Destination Airport
            </label>
            <select
              id="route-dest"
              value={destinationAirport.icao}
              onChange={(e) => handleDestinationChange(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
            >
              {AIRPORTS.map((airport) => (
                <option key={airport.icao} value={airport.icao}>
                  {airport.icao} ({airport.iata}) — {airport.name}
                </option>
              ))}
            </select>
          </div>

          {/* Cruise Speed */}
          <div className="md:col-span-3">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="route-speed"
                className="block text-xs font-medium text-slate-700"
              >
                Cruise Speed (kt)
              </label>
              <span className="text-[11px] font-medium text-slate-500">
                {isUsingReferenceSpeed
                  ? 'Reference value'
                  : performanceRef
                    ? 'Manual override'
                    : 'Manual entry'}
              </span>
            </div>
            <div className="relative">
              <input
                id="route-speed"
                type="number"
                min={40}
                max={650}
                step={5}
                value={speedText}
                onChange={(e) => handleSpeedInput(e.target.value)}
                className="w-full h-10 pl-3 pr-12 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                kt
              </span>
            </div>
          </div>
        </div>

        {/* Aircraft Type Selector, Reference Speed Note & Send to Flight Plan */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 flex-1">
            <div className="w-full sm:max-w-xs">
              <AircraftTypeSelect
                id="route-aircraft-type"
                label="Aircraft Type"
                value={aircraftType}
                onChange={handleAircraftTypeChange}
                compact
              />
            </div>

            <div className="text-xs text-slate-600 leading-relaxed pb-1">
              {performanceRef ? (
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>
                      Reference speed for{' '}
                      <span className="font-medium text-slate-800">
                        {performanceRef.aircraftType}
                      </span>
                      :{' '}
                      <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {performanceRef.referenceCruiseSpeedKt} kt
                      </span>{' '}
                      <span className="text-slate-500">({performanceRef.basisNote})</span>
                    </span>
                    {!isUsingReferenceSpeed && (
                      <button
                        type="button"
                        onClick={handleRestoreReferenceSpeed}
                        className="inline-flex items-center gap-1 text-[#1B4275] hover:text-[#0B1F3A] font-medium underline-offset-2 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset to reference
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Illustrative reference value only — edit manually for actual wind, altitude, and approved AFM/FCOM planning speeds.
                  </div>
                </div>
              ) : (
                <div className="text-slate-500">
                  No reference cruise speed is stored for{' '}
                  <span className="font-medium text-slate-700">
                    {aircraftType || 'this custom aircraft'}
                  </span>
                  . Enter the planned cruise speed manually in knots.
                </div>
              )}
            </div>
          </div>

          {routeMetrics && (
            <button
              type="button"
              onClick={() => onSendToFlightPlan(routeMetrics)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-end"
            >
              <FileText className="h-3.5 w-3.5" />
              Use Route in Flight Plan
            </button>
          )}
        </div>

        {/* Validation Messages */}
        {sameAirport && (
          <div className="mt-4 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Departure and destination airports are the same ({departureAirport.icao}). Select two distinct airports to calculate a flight route.
          </div>
        )}
        {!speedValid && (
          <div className="mt-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
            Enter a valid aircraft cruising speed between 40 and 650 knots to estimate flight duration.
          </div>
        )}
      </section>

      {/* Calculated Route Summary Metrics */}
      {routeMetrics && (
        <>
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Calculated Route Summary
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
                <span>
                  {routeMetrics.departure.icao} DCT {routeMetrics.destination.icao}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  {routeMetrics.cruiseSpeedKt} kt (
                  {isUsingReferenceSpeed ? 'Reference value' : 'Manual speed'})
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <div className="text-xs text-slate-500">Great-Circle Distance (NM)</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                  {routeMetrics.distanceNm.toLocaleString('en-US', {
                    maximumFractionDigits: 1,
                  })}{' '}
                  <span className="text-sm font-normal text-slate-500">NM</span>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Distance (Kilometres)</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                  {routeMetrics.distanceKm.toLocaleString('en-US', {
                    maximumFractionDigits: 1,
                  })}{' '}
                  <span className="text-sm font-normal text-slate-500">km</span>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Estimated Flight Duration</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                  {formatDurationHm(routeMetrics.estimatedMinutes)}
                </div>
                <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                  ETE {formatDurationClock(routeMetrics.estimatedMinutes)} ·{' '}
                  {routeMetrics.cruiseSpeedKt} kt{' '}
                  {isUsingReferenceSpeed ? '(reference)' : '(manual)'}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Initial True Track</div>
                <div className="mt-1 font-mono text-2xl font-semibold text-[#0B1F3A] tabular-nums">
                  {String(routeMetrics.initialTrackDeg).padStart(3, '0')}°
                  <span className="text-sm font-normal text-slate-500"> T</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Direct great-circle bearing
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Google Map */}
          <RouteMapView
            departure={routeMetrics.departure}
            destination={routeMetrics.destination}
            distanceNm={routeMetrics.distanceNm}
            initialTrackDeg={routeMetrics.initialTrackDeg}
          />

          {/* Departure & Destination Aerodrome Details */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { role: 'Departure Aerodrome', airport: routeMetrics.departure },
              { role: 'Destination Aerodrome', airport: routeMetrics.destination },
            ].map(({ role, airport }) => (
              <div
                key={role}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">{role}</span>
                    <span className="font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                      {airport.icao} / {airport.iata}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                    {airport.name}
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {airport.city}, {airport.country}
                  </p>

                  <dl className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <dt className="text-slate-500">Coordinates (DMS)</dt>
                      <dd className="mt-1 font-mono text-slate-800 tabular-nums">
                        {formatCoordinateDms(airport.lat, true)}{' '}
                        {formatCoordinateDms(airport.lng, false)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Decimal Degrees</dt>
                      <dd className="mt-1 font-mono text-slate-800 tabular-nums">
                        {formatDecimalCoords(airport.lat, airport.lng)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Field Elevation</dt>
                      <dd className="mt-1 font-mono text-slate-800 tabular-nums">
                        {airport.elevationFt.toLocaleString('en-US')} ft AMSL
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Identifiers</dt>
                      <dd className="mt-1 font-mono text-slate-800 tabular-nums">
                        ICAO {airport.icao} · IATA {airport.iata}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onCheckAirportWeather(airport.icao)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                  >
                    <CloudSun className="h-3.5 w-3.5" />
                    Check {airport.icao} Live Weather
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
};
