import React, { useMemo } from 'react';
import {
  AircraftMassBalanceConfig,
  MassBalanceCalculationResult,
} from '../../types/massBalance';
import { formatArmDisplay, formatMassDisplay } from '../../utils/massBalanceMath';

interface CgEnvelopeChartProps {
  config: AircraftMassBalanceConfig;
  calc: MassBalanceCalculationResult;
}

interface PlottedPoint {
  key: 'BEM' | 'ZFM' | 'TOM' | 'LM';
  label: string;
  mass: number;
  cg: number;
  inEnvelope: boolean | null;
  color: string;
}

export const CgEnvelopeChart: React.FC<CgEnvelopeChartProps> = ({
  config,
  calc,
}) => {
  const validEnvelope = useMemo(
    () =>
      config.cgEnvelope
        .filter(
          (p) =>
            Number.isFinite(p.mass) &&
            Number.isFinite(p.fwdLimit) &&
            Number.isFinite(p.aftLimit) &&
            p.mass > 0 &&
            p.aftLimit > p.fwdLimit
        )
        .sort((a, b) => a.mass - b.mass),
    [config.cgEnvelope]
  );

  const hasEnvelope = validEnvelope.length >= 2;

  const plottedPoints = useMemo<PlottedPoint[]>(() => {
    const pts: PlottedPoint[] = [];
    const checkInBounds = (
      cg: number | null,
      mass: number | null,
      bounds: { fwd: number; aft: number } | null,
      maxMass: number | null
    ): boolean | null => {
      if (cg === null || mass === null || !bounds) return null;
      const cgOk = cg >= bounds.fwd && cg <= bounds.aft;
      const massOk = maxMass === null || maxMass <= 0 || mass <= maxMass;
      return cgOk && massOk;
    };

    if (calc.bem !== null && config.bemArm !== null) {
      pts.push({
        key: 'BEM',
        label: 'BEM',
        mass: calc.bem,
        cg: config.bemArm,
        inEnvelope: null,
        color: '#64748B',
      });
    }
    if (calc.zfm !== null && calc.zfmCg !== null) {
      const ok = checkInBounds(calc.zfmCg, calc.zfm, calc.zfmCgBounds, config.mzfm);
      pts.push({
        key: 'ZFM',
        label: 'ZFM',
        mass: calc.zfm,
        cg: calc.zfmCg,
        inEnvelope: ok,
        color: ok === false ? '#DC2626' : '#0284C7',
      });
    }
    if (calc.tom !== null && calc.tomCg !== null) {
      const ok = checkInBounds(calc.tomCg, calc.tom, calc.tomCgBounds, config.mtom);
      pts.push({
        key: 'TOM',
        label: 'TOM',
        mass: calc.tom,
        cg: calc.tomCg,
        inEnvelope: ok,
        color: ok === false ? '#DC2626' : '#0B1F3A',
      });
    }
    if (calc.lm !== null && calc.lmCg !== null) {
      const ok = checkInBounds(calc.lmCg, calc.lm, calc.lmCgBounds, config.mlm);
      pts.push({
        key: 'LM',
        label: 'LM',
        mass: calc.lm,
        cg: calc.lmCg,
        inEnvelope: ok,
        color: ok === false ? '#DC2626' : '#16A34A',
      });
    }
    return pts;
  }, [calc, config]);

  if (!hasEnvelope) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#0B1F3A]">
            Centre of Gravity Envelope Chart
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            CG position plotted against verified aircraft-specific mass and CG limits
          </p>
        </div>
        <div className="my-8 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Insufficient Data — CG Envelope Unavailable
          </div>
          <p className="mt-1.5 text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            Verified forward and aft CG envelope limits for {config.aircraftType || 'this aircraft'} have not been entered. Add at least two mass breakpoints from the aircraft&apos;s Weight &amp; Balance Manual in Section 1 to verify CG position.
          </p>
        </div>
        <div className="text-xs text-slate-500 font-mono tabular-nums">
          TOM CG: {formatArmDisplay(calc.tomCg, config.armUnit, calc.tomMacPct)} · ZFM CG:{' '}
          {formatArmDisplay(calc.zfmCg, config.armUnit, calc.zfmMacPct)}
        </div>
      </div>
    );
  }

  // Compute SVG chart bounds
  const width = 560;
  const height = 340;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allX = [
    ...validEnvelope.flatMap((p) => [p.fwdLimit, p.aftLimit]),
    ...plottedPoints.map((p) => p.cg),
  ];
  const allY = [
    ...validEnvelope.map((p) => p.mass),
    ...plottedPoints.map((p) => p.mass),
    ...(config.mtom ? [config.mtom] : []),
    ...(config.mlm ? [config.mlm] : []),
    ...(config.mzfm ? [config.mzfm] : []),
  ];

  const rawMinX = Math.min(...allX);
  const rawMaxX = Math.max(...allX);
  const rawMinY = Math.min(...allY);
  const rawMaxY = Math.max(...allY);

  const spanX = Math.max(rawMaxX - rawMinX, config.armUnit === 'm' ? 0.5 : 4);
  const spanY = Math.max(rawMaxY - rawMinY, 200);

  const minX = rawMinX - spanX * 0.14;
  const maxX = rawMaxX + spanX * 0.14;
  const minY = Math.max(0, rawMinY - spanY * 0.12);
  const maxY = rawMaxY + spanY * 0.12;

  const scaleX = (x: number) => padLeft + ((x - minX) / (maxX - minX)) * plotW;
  const scaleY = (y: number) => padTop + plotH - ((y - minY) / (maxY - minY)) * plotH;

  const polygonCoords = [
    ...validEnvelope.map((p) => `${scaleX(p.fwdLimit).toFixed(1)},${scaleY(p.mass).toFixed(1)}`),
    ...[...validEnvelope]
      .reverse()
      .map((p) => `${scaleX(p.aftLimit).toFixed(1)},${scaleY(p.mass).toFixed(1)}`),
  ].join(' ');

  const xTicks = Array.from({ length: 5 }, (_, i) => minX + ((maxX - minX) * i) / 4);
  const yTicks = Array.from({ length: 5 }, (_, i) => minY + ((maxY - minY) * i) / 4);

  const vectorPoints = ['ZFM', 'TOM', 'LM']
    .map((k) => plottedPoints.find((p) => p.key === k))
    .filter((p): p is PlottedPoint => Boolean(p));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#0B1F3A]">
            Centre of Gravity Envelope Chart
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {config.isVerified
              ? 'Plotted against verified aircraft-specific CG envelope'
              : 'Plotted against entered CG envelope — confirm against official W&B Manual'}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600 font-medium">
          <span>ZFM</span>
          <span aria-hidden="true">·</span>
          <span>TOM</span>
          <span aria-hidden="true">·</span>
          <span>LM</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto min-w-[420px]"
          role="img"
          aria-label="Centre of Gravity Envelope Chart showing approved CG limits and calculated aircraft loading points"
        >
          {yTicks.map((yt, idx) => {
            const py = scaleY(yt);
            return (
              <g key={`y-${idx}`}>
                <line
                  x1={padLeft}
                  y1={py}
                  x2={width - padRight}
                  y2={py}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={py + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {Math.round(yt).toLocaleString('en-US')}
                </text>
              </g>
            );
          })}

          {xTicks.map((xt, idx) => {
            const px = scaleX(xt);
            return (
              <g key={`x-${idx}`}>
                <line
                  x1={px}
                  y1={padTop}
                  x2={px}
                  y2={padTop + plotH}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={px}
                  y={height - 24}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {xt.toFixed(config.armUnit === 'm' ? 2 : 1)}
                </text>
              </g>
            );
          })}

          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + plotH}
            stroke="#94A3B8"
            strokeWidth="1.2"
          />
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={padTop + plotH}
            stroke="#94A3B8"
            strokeWidth="1.2"
          />

          <polygon
            points={polygonCoords}
            fill="rgba(27, 66, 117, 0.12)"
            stroke="#1B4275"
            strokeWidth="2"
          />

          {config.mtom !== null && config.mtom > 0 && (
            <g>
              <line
                x1={padLeft}
                y1={scaleY(config.mtom)}
                x2={width - padRight}
                y2={scaleY(config.mtom)}
                stroke="#DC2626"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <text
                x={width - padRight - 4}
                y={scaleY(config.mtom) - 4}
                textAnchor="end"
                className="fill-red-700 text-[9.5px] font-mono font-semibold"
              >
                MTOM {config.mtom.toLocaleString('en-US')}
              </text>
            </g>
          )}

          {config.mzfm !== null &&
            config.mzfm > 0 &&
            config.mzfm !== config.mtom && (
              <g>
                <line
                  x1={padLeft}
                  y1={scaleY(config.mzfm)}
                  x2={width - padRight}
                  y2={scaleY(config.mzfm)}
                  stroke="#0284C7"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={width - padRight - 4}
                  y={scaleY(config.mzfm) - 4}
                  textAnchor="end"
                  className="fill-sky-700 text-[9.5px] font-mono"
                >
                  MZFM {config.mzfm.toLocaleString('en-US')}
                </text>
              </g>
            )}

          {vectorPoints.length >= 2 && (
            <polyline
              points={vectorPoints
                .map((p) => `${scaleX(p.cg).toFixed(1)},${scaleY(p.mass).toFixed(1)}`)
                .join(' ')}
              fill="none"
              stroke="#0B1F3A"
              strokeWidth="1.6"
              strokeDasharray="3 2"
            />
          )}

          {plottedPoints.map((pt, idx) => {
            const cx = scaleX(pt.cg);
            const cy = scaleY(pt.mass);
            const labelOffsetY = idx % 2 === 0 ? -10 : 15;
            return (
              <g key={pt.key}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={pt.key === 'TOM' ? 6 : 5}
                  fill={pt.color}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={cx + 8}
                  y={cy + (pt.key === 'TOM' ? -7 : labelOffsetY)}
                  className="fill-slate-900 text-[10px] font-mono font-semibold"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}

          <text
            x={padLeft + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            className="fill-slate-600 text-[10.5px] font-medium"
          >
            Centre of Gravity Arm ({config.armUnit})
          </text>
          <text
            x={16}
            y={padTop + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 16 ${padTop + plotH / 2})`}
            className="fill-slate-600 text-[10.5px] font-medium"
          >
            Aircraft Mass ({config.massUnit})
          </text>
        </svg>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {plottedPoints.map((pt) => (
          <div key={pt.key} className="space-y-0.5">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: pt.color }}
                aria-hidden="true"
              />
              <span>{pt.label}</span>
            </div>
            <div className="font-mono text-slate-700 tabular-nums">
              {formatMassDisplay(pt.mass, config.massUnit)}
            </div>
            <div className="font-mono text-slate-500 tabular-nums">
              CG {formatArmDisplay(pt.cg, config.armUnit)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
