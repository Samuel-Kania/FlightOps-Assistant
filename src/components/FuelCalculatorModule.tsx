import React, { useMemo, useState } from 'react';
import { FileText, RotateCcw } from 'lucide-react';
import { FuelInputs, FuelUnit } from '../types/flightOps';
import {
  FUEL_UNIT_LABELS,
  FUEL_UNIT_SHORT,
  convertFuelValue,
  getAllFuelEquivalents,
} from '../utils/aviationMath';
import { AircraftTypeSelect } from './AircraftTypeSelect';

interface FuelCalculatorModuleProps {
  fuelInputs: FuelInputs;
  onChangeFuelInputs: (next: FuelInputs) => void;
  onSendToFlightPlan: (fuel: FuelInputs, total: number) => void;
}

const UNITS: FuelUnit[] = ['kg', 'lbs', 'L', 'gal'];

const COMPONENT_META: Array<{
  key: 'trip' | 'contingency' | 'alternate' | 'finalReserve' | 'additional';
  label: string;
  hint: string;
  color: string;
}> = [
  {
    key: 'trip',
    label: 'Trip Fuel',
    hint: 'Departure to destination burn',
    color: '#0B1F3A',
  },
  {
    key: 'contingency',
    label: 'Contingency Fuel',
    hint: 'Unforeseen routing or wind deviations (typically 5% of trip)',
    color: '#1D4ED8',
  },
  {
    key: 'alternate',
    label: 'Alternate Fuel',
    hint: 'Missed approach & diversion to alternate aerodrome',
    color: '#0284C7',
  },
  {
    key: 'finalReserve',
    label: 'Final Reserve Fuel',
    hint: 'Minimum 30 min holding at 1,500 ft above alternate',
    color: '#475569',
  },
  {
    key: 'additional',
    label: 'Additional Fuel',
    hint: 'Extra operational margin, taxi, or holding buffer',
    color: '#94A3B8',
  },
];

export const FuelCalculatorModule: React.FC<FuelCalculatorModuleProps> = ({
  fuelInputs,
  onChangeFuelInputs,
  onSendToFlightPlan,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);

  const totalFuel = useMemo(() => {
    return (
      Math.round(
        (fuelInputs.trip +
          fuelInputs.contingency +
          fuelInputs.alternate +
          fuelInputs.finalReserve +
          fuelInputs.additional) *
          10
      ) / 10
    );
  }, [fuelInputs]);

  const totalEquivalents = useMemo(
    () => getAllFuelEquivalents(totalFuel, fuelInputs.unit),
    [totalFuel, fuelInputs.unit]
  );

  const handleUnitSwitch = (targetUnit: FuelUnit) => {
    if (targetUnit === fuelInputs.unit) return;
    const from = fuelInputs.unit;
    onChangeFuelInputs({
      ...fuelInputs,
      unit: targetUnit,
      trip: convertFuelValue(fuelInputs.trip, from, targetUnit),
      contingency: convertFuelValue(fuelInputs.contingency, from, targetUnit),
      alternate: convertFuelValue(fuelInputs.alternate, from, targetUnit),
      finalReserve: convertFuelValue(fuelInputs.finalReserve, from, targetUnit),
      additional: convertFuelValue(fuelInputs.additional, from, targetUnit),
    });
  };

  const handleNumericField = (
    key: 'trip' | 'contingency' | 'alternate' | 'finalReserve' | 'additional',
    rawValue: string
  ) => {
    if (rawValue === '') {
      setValidationError(null);
      onChangeFuelInputs({ ...fuelInputs, [key]: 0 });
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setValidationError('Fuel quantities must be zero or positive numbers.');
      return;
    }
    setValidationError(null);
    onChangeFuelInputs({ ...fuelInputs, [key]: parsed });
  };

  const handleAutoContingency = () => {
    const fivePct = Math.round(fuelInputs.trip * 0.05 * 10) / 10;
    onChangeFuelInputs({ ...fuelInputs, contingency: fivePct });
  };

  const handleReset = () => {
    onChangeFuelInputs({
      ...fuelInputs,
      trip: 0,
      contingency: 0,
      alternate: 0,
      finalReserve: 0,
      additional: 0,
    });
    setValidationError(null);
  };

  const breakdownRows = useMemo(() => {
    return COMPONENT_META.map((item) => {
      const value = fuelInputs[item.key];
      const eq = getAllFuelEquivalents(value, fuelInputs.unit);
      const pct = totalFuel > 0 ? (value / totalFuel) * 100 : 0;
      return {
        ...item,
        value,
        eq,
        pct,
      };
    });
  }, [fuelInputs, totalFuel]);

  // SVG Donut math
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let accumulatedPct = 0;

  const uShort = FUEL_UNIT_SHORT[fuelInputs.unit];

  return (
    <div className="space-y-6">
      {/* Header & Unit Selector */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-[#0B1F3A]">
              Fuel Calculator
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Compute total required block fuel with consistent Jet-A1 mass and volume unit conversions (0.80 kg/L).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200"
              role="group"
              aria-label="Fuel unit"
            >
              {UNITS.map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => handleUnitSwitch(unit)}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    fuelInputs.unit === unit
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Aircraft Type & Reset */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          <div className="md:col-span-6">
            <AircraftTypeSelect
              id="fuel-aircraft-type"
              label="Aircraft Type"
              value={fuelInputs.aircraftType}
              onChange={(nextType) =>
                onChangeFuelInputs({ ...fuelInputs, aircraftType: nextType })
              }
            />
            <p className="mt-1.5 text-[11px] text-slate-500">
              Enter fuel figures from verified aircraft-specific flight manuals and operator planning data.
            </p>
          </div>

          <div className="md:col-span-6 flex flex-wrap items-center md:justify-end gap-2.5 md:pt-6">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Fuel Values
            </button>
          </div>
        </div>

        {/* 5 Fuel Component Inputs */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {COMPONENT_META.map((item) => (
            <div key={item.key}>
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <label
                  htmlFor={`fuel-${item.key}`}
                  className="text-xs font-medium text-slate-700"
                >
                  {item.label}
                </label>
                {item.key === 'contingency' && fuelInputs.trip > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoContingency}
                    className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Set 5%
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id={`fuel-${item.key}`}
                  type="number"
                  min={0}
                  step="any"
                  value={fuelInputs[item.key]}
                  onChange={(e) => handleNumericField(item.key, e.target.value)}
                  className="w-full h-10 pl-3 pr-11 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                  {uShort}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 leading-snug">{item.hint}</p>
            </div>
          ))}
        </div>

        {validationError && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
            {validationError}
          </div>
        )}

        {totalFuel > 0 && fuelInputs.finalReserve === 0 && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Advisory: Final Reserve Fuel is currently 0 {uShort}. Standard ICAO planning requires a final reserve (typically 30 minutes holding fuel).
          </div>
        )}
      </section>

      {/* Total Fuel Summary & Unit Equivalents */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Total Summary & Visual Distribution */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Total Estimated Fuel
              </h2>
              <span className="text-xs text-slate-500">
                {FUEL_UNIT_LABELS[fuelInputs.unit]}
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-3xl font-semibold text-[#0B1F3A] tabular-nums">
                {totalFuel.toLocaleString('en-US', { maximumFractionDigits: 1 })}
              </span>
              <span className="font-mono text-base text-slate-500">{uShort}</span>
            </div>

            {/* Converted Equivalents Strip */}
            <dl className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500">Kilograms</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-800 tabular-nums">
                  {totalEquivalents.kg.toLocaleString('en-US', { maximumFractionDigits: 1 })} kg
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Pounds</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-800 tabular-nums">
                  {totalEquivalents.lbs.toLocaleString('en-US', { maximumFractionDigits: 1 })} lbs
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Litres (Jet-A1)</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-800 tabular-nums">
                  {totalEquivalents.L.toLocaleString('en-US', { maximumFractionDigits: 1 })} L
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">US Gallons</dt>
                <dd className="mt-0.5 font-mono font-medium text-slate-800 tabular-nums">
                  {totalEquivalents.gal.toLocaleString('en-US', { maximumFractionDigits: 1 })} gal
                </dd>
              </div>
            </dl>

            {/* Visual Distribution: Donut + Legend */}
            <div className="mt-6 pt-5 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-700 mb-4">
                Fuel Distribution
              </h3>
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative h-36 w-36 shrink-0">
                  <svg
                    viewBox="0 0 140 140"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label="Fuel distribution chart"
                  >
                    <circle
                      cx="70"
                      cy="70"
                      r={donutRadius}
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="18"
                    />
                    {totalFuel > 0 &&
                      breakdownRows.map((row) => {
                        const dashLength = (row.pct / 100) * donutCircumference;
                        const dashOffset = -(accumulatedPct / 100) * donutCircumference;
                        accumulatedPct += row.pct;
                        if (row.pct <= 0) return null;
                        return (
                          <circle
                            key={row.key}
                            cx="70"
                            cy="70"
                            r={donutRadius}
                            fill="none"
                            stroke={row.color}
                            strokeWidth="18"
                            strokeDasharray={`${dashLength} ${donutCircumference - dashLength}`}
                            strokeDashoffset={dashOffset}
                          />
                        );
                      })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-[10px] text-slate-500">Total</span>
                    <span className="font-mono text-xs font-semibold text-[#0B1F3A] tabular-nums">
                      {totalFuel.toLocaleString('en-US', { maximumFractionDigits: 0 })} {uShort}
                    </span>
                  </div>
                </div>

                <div className="flex-1 w-full space-y-2">
                  {breakdownRows.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="text-slate-700 truncate">{row.label}</span>
                      </span>
                      <span className="font-mono text-slate-900 tabular-nums shrink-0">
                        {row.pct.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onSendToFlightPlan(fuelInputs, totalFuel)}
              disabled={totalFuel <= 0}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Use Fuel Load in Flight Plan
            </button>
          </div>
        </div>

        {/* Breakdown Table & Stacked Proportion Bar */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Fuel Breakdown Table
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Trip + Contingency + Alternate + Final Reserve + Additional = Total Estimated Fuel
            </p>
          </div>

          {/* Horizontal Stacked Proportion Bar */}
          <div className="px-6 pt-5 pb-3">
            <div className="h-3.5 w-full rounded-md bg-slate-100 overflow-hidden flex">
              {totalFuel > 0 &&
                breakdownRows.map((row) =>
                  row.pct > 0 ? (
                    <div
                      key={row.key}
                      style={{
                        width: `${row.pct}%`,
                        backgroundColor: row.color,
                      }}
                      title={`${row.label}: ${row.value} ${uShort} (${row.pct.toFixed(1)}%)`}
                    />
                  ) : null
                )}
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-y border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Component</th>
                  <th className="py-3 px-4 text-right">Entered ({uShort})</th>
                  <th className="py-3 px-4 text-right">Mass (kg)</th>
                  <th className="py-3 px-4 text-right">Mass (lbs)</th>
                  <th className="py-3 px-4 text-right">Volume (L)</th>
                  <th className="py-3 px-6 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {breakdownRows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50">
                    <td className="py-3.5 px-6 font-medium text-slate-800 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        {row.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                      {row.value.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.eq.kg.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.eq.lbs.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.eq.L.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {row.pct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-[#F8FAFC] font-semibold text-sm">
                  <td className="py-3.5 px-6 text-[#0B1F3A] whitespace-nowrap">
                    Total Estimated Fuel
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-[#0B1F3A] tabular-nums whitespace-nowrap">
                    {totalFuel.toLocaleString('en-US', { maximumFractionDigits: 1 })} {uShort}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-[#0B1F3A] tabular-nums whitespace-nowrap">
                    {totalEquivalents.kg.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-[#0B1F3A] tabular-nums whitespace-nowrap">
                    {totalEquivalents.lbs.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-[#0B1F3A] tabular-nums whitespace-nowrap">
                    {totalEquivalents.L.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono text-xs text-[#0B1F3A] tabular-nums whitespace-nowrap">
                    {totalFuel > 0 ? '100.0%' : '0.0%'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
