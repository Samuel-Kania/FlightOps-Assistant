import React from 'react';
import {
  AircraftMassBalanceConfig,
  MassBalanceCalculationResult,
  MassBalanceRecord,
} from '../../types/massBalance';
import {
  formatArmDisplay,
  formatMassDisplay,
  formatMomentDisplay,
} from '../../utils/massBalanceMath';

interface AircraftLoadingVisualsProps {
  record: MassBalanceRecord;
  calc: MassBalanceCalculationResult;
}

export const AircraftLoadingVisuals: React.FC<AircraftLoadingVisualsProps> = ({
  record,
  calc,
}) => {
  const { config } = record;
  const mUnit = config.massUnit;
  const aUnit = config.armUnit;

  // Longitudinal arm range for Aircraft Loading Distribution Diagram
  const armStations = calc.stationRows.filter(
    (row) => row.group !== 'bem' && row.arm !== null
  );
  const allArms = [
    ...armStations.map((s) => s.arm as number),
    ...(calc.zfmCg !== null ? [calc.zfmCg] : []),
    ...(calc.tomCg !== null ? [calc.tomCg] : []),
    ...(calc.lmCg !== null ? [calc.lmCg] : []),
    ...(config.bemArm !== null ? [config.bemArm] : []),
  ];

  const hasLongitudinalData = allArms.length > 0;
  const minArm = hasLongitudinalData ? Math.min(...allArms) : 0;
  const maxArm = hasLongitudinalData ? Math.max(...allArms) : 100;
  const armSpan = Math.max(maxArm - minArm, aUnit === 'm' ? 1 : 20);
  const axisMin = minArm - armSpan * 0.12;
  const axisMax = maxArm + armSpan * 0.12;
  const maxStationMass = Math.max(
    1,
    ...armStations.map((s) => s.mass)
  );

  const mapArmX = (arm: number) => 56 + ((arm - axisMin) / (axisMax - axisMin)) * 452;

  const groupColor = (group: string) => {
    switch (group) {
      case 'passenger':
        return '#1B4275';
      case 'baggage':
        return '#0284C7';
      case 'cargo':
      case 'other':
        return '#475569';
      case 'fuel':
        return '#D97706';
      default:
        return '#64748B';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Longitudinal Aircraft Loading Distribution Diagram */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0B1F3A]">
              Aircraft Loading Distribution Diagram
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Station mass distribution along longitudinal arm ({aUnit}) relative to calculated CG positions
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#1B4275]" aria-hidden="true" />
              Passengers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-600" aria-hidden="true" />
              Baggage
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-600" aria-hidden="true" />
              Cargo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-600" aria-hidden="true" />
              Fuel
            </span>
          </div>
        </div>

        {!hasLongitudinalData ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-5 text-center text-xs text-slate-500">
            Enter station arms in Aircraft Configuration to render longitudinal loading positions.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 560 190"
              className="w-full h-auto min-w-[420px]"
              role="img"
              aria-label="Longitudinal aircraft fuselage loading distribution diagram"
            >
              {/* Subtle Fuselage Silhouette Reference */}
              <path
                d="M 40 128 Q 56 106 105 106 L 470 106 L 516 84 L 528 84 L 518 114 L 526 128 L 516 142 L 105 142 Q 56 142 40 128 Z"
                fill="#F1F5F9"
                stroke="#CBD5E1"
                strokeWidth="1.2"
              />
              <text x="48" y="158" className="fill-slate-400 text-[9.5px] font-medium">
                Nose (Fwd)
              </text>
              <text
                x="524"
                y="158"
                textAnchor="end"
                className="fill-slate-400 text-[9.5px] font-medium"
              >
                Tail (Aft)
              </text>

              {/* Baseline datum axis */}
              <line
                x1="44"
                y1="106"
                x2="524"
                y2="106"
                stroke="#94A3B8"
                strokeWidth="1"
              />

              {/* Station mass bars */}
              {armStations.map((st) => {
                const x = mapArmX(st.arm as number);
                const barH = st.mass > 0 ? Math.max(8, (st.mass / maxStationMass) * 66) : 3;
                return (
                  <g key={st.id}>
                    <rect
                      x={x - 9}
                      y={106 - barH}
                      width="18"
                      height={barH}
                      rx="2"
                      fill={groupColor(st.group)}
                      opacity={st.mass > 0 ? 0.9 : 0.25}
                    />
                    <text
                      x={x}
                      y={106 - barH - 4}
                      textAnchor="middle"
                      className="fill-slate-700 text-[8.5px] font-mono"
                    >
                      {st.mass > 0 ? Math.round(st.mass) : ''}
                    </text>
                    <circle cx={x} cy={124} r="3" fill={groupColor(st.group)} />
                    <text
                      x={x}
                      y={174}
                      textAnchor="middle"
                      className="fill-slate-500 text-[8.5px] font-mono"
                    >
                      {(st.arm as number).toFixed(aUnit === 'm' ? 1 : 0)}
                    </text>
                  </g>
                );
              })}

              {/* TOM CG vertical pointer */}
              {calc.tomCg !== null && (
                <g>
                  <line
                    x1={mapArmX(calc.tomCg)}
                    y1="16"
                    x2={mapArmX(calc.tomCg)}
                    y2="146"
                    stroke="#0B1F3A"
                    strokeWidth="2"
                    strokeDasharray="3 2"
                  />
                  <rect
                    x={mapArmX(calc.tomCg) - 32}
                    y="4"
                    width="64"
                    height="15"
                    rx="3"
                    fill="#0B1F3A"
                  />
                  <text
                    x={mapArmX(calc.tomCg)}
                    y="14"
                    textAnchor="middle"
                    className="fill-white text-[8.5px] font-mono font-semibold"
                  >
                    TOM CG
                  </text>
                </g>
              )}

              {/* ZFM CG pointer */}
              {calc.zfmCg !== null && (
                <g>
                  <line
                    x1={mapArmX(calc.zfmCg)}
                    y1="26"
                    x2={mapArmX(calc.zfmCg)}
                    y2="142"
                    stroke="#0284C7"
                    strokeWidth="1.4"
                  />
                  <circle cx={mapArmX(calc.zfmCg)} cy={142} r="3.5" fill="#0284C7" />
                </g>
              )}
            </svg>
          </div>
        )}
      </div>

      {/* 2. Passenger Seating Layout & Compartment Breakdown (2-column split) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Passenger Seating & Loading Layout */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#0B1F3A]">
              Passenger Seating &amp; Loading Layout
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {calc.totalAdults} Adult · {calc.totalChildren} Child · {calc.totalInfants} Infant · Total{' '}
              <span className="font-mono tabular-nums text-slate-700 font-medium">
                {formatMassDisplay(calc.totalPassengerMass, mUnit)}
              </span>
            </p>
          </div>

          <div className="space-y-3 flex-1">
            {config.passengerZones.map((zone) => {
              const load = record.passengerLoads.find((p) => p.zoneId === zone.id) ?? {
                zoneId: zone.id,
                adults: 0,
                children: 0,
                infants: 0,
                individualMasses: [],
              };
              const stRow = calc.stationRows.find((r) => r.id === `pax-${zone.id}`);
              const occupied = (load.adults || 0) + (load.children || 0);
              const overCapacity = occupied > zone.maxSeats;
              const visualSeatCount = Math.min(zone.maxSeats, 24);
              const scaledAdults =
                zone.maxSeats > 24
                  ? Math.round((load.adults / zone.maxSeats) * visualSeatCount)
                  : Math.min(load.adults, visualSeatCount);
              const scaledChildren =
                zone.maxSeats > 24
                  ? Math.round((load.children / zone.maxSeats) * visualSeatCount)
                  : Math.min(load.children, Math.max(0, visualSeatCount - scaledAdults));

              return (
                <div
                  key={zone.id}
                  className={`p-3.5 rounded-lg border ${
                    overCapacity
                      ? 'border-red-300 bg-red-50/50'
                      : 'border-slate-200 bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 truncate">
                      {zone.name}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums shrink-0">
                      Arm {formatArmDisplay(zone.arm, aUnit)}
                    </span>
                  </div>

                  {/* Seat Occupancy Visual Blocks */}
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {Array.from({ length: visualSeatCount }).map((_, idx) => {
                      const isAdult = idx < scaledAdults;
                      const isChild =
                        !isAdult && idx < scaledAdults + scaledChildren;
                      return (
                        <span
                          key={idx}
                          title={
                            isAdult
                              ? 'Adult seat'
                              : isChild
                                ? 'Child seat'
                                : 'Empty seat'
                          }
                          className={`h-3.5 w-3.5 rounded-[3px] border ${
                            isAdult
                              ? 'bg-[#0B1F3A] border-[#0B1F3A]'
                              : isChild
                                ? 'bg-sky-600 border-sky-600'
                                : 'bg-white border-slate-300'
                          }`}
                        />
                      );
                    })}
                    {zone.maxSeats > 24 && (
                      <span className="text-[11px] font-mono text-slate-500 ml-1">
                        ({occupied}/{zone.maxSeats} seats)
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                    <span className={overCapacity ? 'text-red-700 font-semibold' : ''}>
                      {occupied}/{zone.maxSeats} seats
                      {load.infants > 0 ? ` + ${load.infants} inf` : ''}
                    </span>
                    <span>
                      {formatMassDisplay(stRow?.mass ?? 0, mUnit)} ·{' '}
                      {formatMomentDisplay(stRow?.moment ?? null, mUnit, aUnit)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compartment & Fuel Tank Loading Breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-[#0B1F3A]">
              Compartment &amp; Tank Loading Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Baggage, cargo, and fuel tank utilization against configured maximum limits
            </p>
          </div>

          <div className="space-y-3.5 flex-1">
            {config.compartments.map((comp) => {
              const load = record.compartmentLoads.find((c) => c.compartmentId === comp.id);
              const mass = load?.mass ?? 0;
              const rawPct =
                comp.maxMass && comp.maxMass > 0 ? (mass / comp.maxMass) * 100 : 0;
              const barPct = Math.min(100, rawPct);
              const exceeded = comp.maxMass !== null && mass > comp.maxMass;

              return (
                <div key={comp.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-slate-800 truncate">
                      {comp.name}
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        exceeded
                          ? 'text-red-700 font-semibold'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatMassDisplay(mass, mUnit)}
                      {comp.maxMass !== null
                        ? ` / ${formatMassDisplay(comp.maxMass, mUnit)} (${rawPct.toFixed(0)}%)`
                        : ' (limit unavailable)'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        exceeded ? 'bg-red-600' : 'bg-[#1B4275]'
                      }`}
                      style={{ width: `${comp.maxMass ? barPct : mass > 0 ? 40 : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Combined Compartment Restrictions */}
            {config.combinedRestrictions.map((rest) => {
              const combinedMass = rest.compartmentIds.reduce((sum, cid) => {
                const found = record.compartmentLoads.find((c) => c.compartmentId === cid);
                return sum + (found?.mass ?? 0);
              }, 0);
              const pct = Math.min(100, (combinedMass / rest.maxCombinedMass) * 100);
              const exceeded = combinedMass > rest.maxCombinedMass;

              return (
                <div
                  key={rest.id}
                  className="pt-2 border-t border-slate-100 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-[#0B1F3A] truncate">
                      {rest.label}
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        exceeded ? 'text-red-700 font-semibold' : 'text-slate-700'
                      }`}
                    >
                      {formatMassDisplay(combinedMass, mUnit)} /{' '}
                      {formatMassDisplay(rest.maxCombinedMass, mUnit)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        exceeded ? 'bg-red-600' : 'bg-sky-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            {/* Fuel Tanks */}
            <div className="pt-2 border-t border-slate-200 space-y-3">
              {config.fuelTanks.map((tank) => {
                const load = record.fuelTankLoads.find((t) => t.tankId === tank.id);
                const mass = load?.mass ?? 0;
                const pct =
                  tank.maxMass && tank.maxMass > 0
                    ? Math.min(100, (mass / tank.maxMass) * 100)
                    : 0;
                const exceeded = tank.maxMass !== null && mass > tank.maxMass;

                return (
                  <div key={tank.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-slate-800 truncate">
                        {tank.name}
                      </span>
                      <span
                        className={`font-mono tabular-nums shrink-0 ${
                          exceeded ? 'text-red-700 font-semibold' : 'text-slate-700'
                        }`}
                      >
                        {formatMassDisplay(mass, mUnit)}
                        {tank.maxMass !== null
                          ? ` / ${formatMassDisplay(tank.maxMass, mUnit)}`
                          : ''}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          exceeded ? 'bg-red-600' : 'bg-amber-600'
                        }`}
                        style={{ width: `${tank.maxMass ? pct : mass > 0 ? 40 : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Complete Mass & Moment Summary Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#0B1F3A]">
              Mass &amp; Moment Summary Table
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Moment = Mass × Arm · Centre of Gravity = Total Moment / Total Mass
            </p>
          </div>
          {config.calculationMethod === 'index-mac' && (
            <span className="text-xs font-mono text-slate-600">
              Index &amp; %MAC Active
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Item / Station</th>
                <th className="py-3 px-4">Detail</th>
                <th className="py-3 px-4 text-right">Mass ({mUnit})</th>
                <th className="py-3 px-4 text-right">Arm ({aUnit})</th>
                <th className="py-3 px-4 text-right">
                  Moment ({mUnit}·{aUnit})
                </th>
                {config.calculationMethod === 'index-mac' && (
                  <th className="py-3 px-4 text-right">Index</th>
                )}
                <th className="py-3 px-6 text-right">CG / %MAC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {/* Station detail rows (BEM + Passengers + Baggage/Cargo) */}
              {calc.stationRows
                .filter((r) => r.group !== 'fuel')
                .map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-6 text-slate-800 font-medium">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 text-xs">
                      {row.detail}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {row.mass.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {row.arm !== null ? row.arm.toFixed(aUnit === 'm' ? 3 : 2) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.moment !== null
                        ? row.moment.toLocaleString('en-US', { maximumFractionDigits: 1 })
                        : '—'}
                    </td>
                    {config.calculationMethod === 'index-mac' && (
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {row.indexDelta !== null ? row.indexDelta.toFixed(2) : '—'}
                      </td>
                    )}
                    <td className="py-2.5 px-6 text-right font-mono tabular-nums text-slate-400">
                      —
                    </td>
                  </tr>
                ))}

              {/* Zero Fuel Mass Subtotal */}
              <tr className="bg-sky-50/60 font-semibold">
                <td className="py-3 px-6 text-[#0B1F3A]">Zero Fuel Mass (ZFM)</td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  BEM + Payload ({formatMassDisplay(calc.totalPayloadMass, mUnit)})
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {calc.zfm !== null
                    ? calc.zfm.toLocaleString('en-US', { maximumFractionDigits: 1 })
                    : '—'}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                  —
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {calc.zfmMoment !== null
                    ? calc.zfmMoment.toLocaleString('en-US', { maximumFractionDigits: 1 })
                    : '—'}
                </td>
                {config.calculationMethod === 'index-mac' && (
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                    {calc.zfmIndex !== null ? calc.zfmIndex.toFixed(2) : '—'}
                  </td>
                )}
                <td className="py-3 px-6 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {formatArmDisplay(calc.zfmCg, aUnit, calc.zfmMacPct)}
                </td>
              </tr>

              {/* Fuel Tanks */}
              {calc.stationRows
                .filter((r) => r.group === 'fuel')
                .map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-6 text-slate-800 font-medium">
                      {row.name}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 text-xs">
                      {row.detail}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {row.mass.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                      {row.arm !== null ? row.arm.toFixed(aUnit === 'm' ? 3 : 2) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.moment !== null
                        ? row.moment.toLocaleString('en-US', { maximumFractionDigits: 1 })
                        : '—'}
                    </td>
                    {config.calculationMethod === 'index-mac' && (
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        {row.indexDelta !== null ? row.indexDelta.toFixed(2) : '—'}
                      </td>
                    )}
                    <td className="py-2.5 px-6 text-right font-mono tabular-nums text-slate-400">
                      —
                    </td>
                  </tr>
                ))}

              {/* Take-off Mass Total */}
              <tr className="bg-[#0B1F3A]/5 font-semibold border-t border-slate-300">
                <td className="py-3 px-6 text-[#0B1F3A]">Take-off Mass (TOM)</td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  ZFM + Take-off Fuel ({formatMassDisplay(calc.takeoffFuelMass, mUnit)})
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {calc.tom !== null
                    ? calc.tom.toLocaleString('en-US', { maximumFractionDigits: 1 })
                    : '—'}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                  —
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {calc.tomMoment !== null
                    ? calc.tomMoment.toLocaleString('en-US', { maximumFractionDigits: 1 })
                    : '—'}
                </td>
                {config.calculationMethod === 'index-mac' && (
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                    {calc.tomIndex !== null ? calc.tomIndex.toFixed(2) : '—'}
                  </td>
                )}
                <td className="py-3 px-6 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {formatArmDisplay(calc.tomCg, aUnit, calc.tomMacPct)}
                </td>
              </tr>

              {/* Less Trip Fuel Burn */}
              <tr className="text-slate-600">
                <td className="py-2.5 px-6">Less: Planned Trip Fuel Burn</td>
                <td className="py-2.5 px-4 text-xs text-slate-500">
                  Remaining fuel {formatMassDisplay(calc.landingFuelMass, mUnit)}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                  −{calc.tripFuelBurnMass.toLocaleString('en-US', { maximumFractionDigits: 1 })}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">—</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums">—</td>
                {config.calculationMethod === 'index-mac' && (
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">—</td>
                )}
                <td className="py-2.5 px-6 text-right font-mono tabular-nums">—</td>
              </tr>

              {/* Estimated Landing Mass */}
              <tr className="bg-emerald-50/50 font-semibold border-t border-slate-200">
                <td className="py-3 px-6 text-[#0B1F3A]">Estimated Landing Mass (LM)</td>
                <td className="py-3 px-4 text-xs text-slate-600">
                  TOM − Trip Fuel Burn
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {calc.lm !== null
                    ? calc.lm.toLocaleString('en-US', { maximumFractionDigits: 1 })
                    : '—'}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                  —
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {calc.lmMoment !== null
                    ? calc.lmMoment.toLocaleString('en-US', { maximumFractionDigits: 1 })
                    : '—'}
                </td>
                {config.calculationMethod === 'index-mac' && (
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B1F3A]">
                    {calc.lmIndex !== null ? calc.lmIndex.toFixed(2) : '—'}
                  </td>
                )}
                <td className="py-3 px-6 text-right font-mono tabular-nums text-[#0B1F3A]">
                  {formatArmDisplay(calc.lmCg, aUnit, calc.lmMacPct)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
