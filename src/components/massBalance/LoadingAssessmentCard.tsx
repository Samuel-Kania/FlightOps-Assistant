import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  OctagonAlert,
} from 'lucide-react';
import {
  AssessmentOutcome,
  MassBalanceAssessment,
  ParameterStatus,
} from '../../types/massBalance';

interface LoadingAssessmentCardProps {
  assessment: MassBalanceAssessment;
}

const OUTCOME_STYLES: Record<
  AssessmentOutcome,
  {
    container: string;
    iconBg: string;
    titleColor: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pass: {
    container: 'bg-emerald-50/70 border-emerald-300',
    iconBg: 'bg-emerald-600 text-white',
    titleColor: 'text-emerald-900',
    icon: CheckCircle2,
  },
  'review-required': {
    container: 'bg-amber-50/80 border-amber-300',
    iconBg: 'bg-amber-600 text-white',
    titleColor: 'text-amber-950',
    icon: AlertTriangle,
  },
  'over-limit': {
    container: 'bg-red-50/80 border-red-300',
    iconBg: 'bg-red-600 text-white',
    titleColor: 'text-red-950',
    icon: OctagonAlert,
  },
  'insufficient-data': {
    container: 'bg-slate-100/90 border-slate-300',
    iconBg: 'bg-slate-600 text-white',
    titleColor: 'text-slate-900',
    icon: Info,
  },
};

function renderStatusText(status: ParameterStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'within-limit':
      return {
        label: 'WITHIN LIMIT',
        className: 'text-emerald-700 font-semibold',
      };
    case 'review-required':
      return {
        label: 'REVIEW REQUIRED',
        className: 'text-amber-700 font-semibold',
      };
    case 'over-limit':
      return {
        label: 'OVER LIMIT',
        className: 'text-red-700 font-semibold',
      };
    case 'insufficient-data':
    default:
      return {
        label: 'INSUFFICIENT DATA',
        className: 'text-slate-500 font-semibold',
      };
  }
}

export const LoadingAssessmentCard: React.FC<LoadingAssessmentCardProps> = ({
  assessment,
}) => {
  const style = OUTCOME_STYLES[assessment.outcome];
  const StatusIcon = style.icon;

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* 1. Overall Aircraft Loading Assessment */}
      <div className={`px-5 sm:px-6 py-5 border-b ${style.container}`}>
        <div className="flex items-start gap-4">
          <div
            className={`h-11 w-11 rounded-lg flex items-center justify-center shrink-0 ${style.iconBg}`}
            aria-hidden="true"
          >
            <StatusIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
              Overall Aircraft Loading Assessment
            </div>
            <h2
              className={`mt-0.5 text-lg sm:text-xl font-bold tracking-tight ${style.titleColor}`}
            >
              {assessment.label}
            </h2>
            <p className="mt-1 text-sm text-slate-700 leading-relaxed max-w-3xl">
              {assessment.headline}
            </p>
          </div>
        </div>
      </div>

      {/* Findings / Incomplete Checks (shown when overall status is not PASS) */}
      {assessment.recommendations.length > 0 && (
        <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-b border-slate-200">
          <h3 className="text-xs font-semibold text-[#0B1F3A]">
            Verification Findings &amp; Action Items
          </h3>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-700 leading-relaxed">
            {assessment.recommendations.map((rec, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-slate-400 select-none" aria-hidden="true">
                  •
                </span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 2. Individual Parameter Results (clearly separated from overall status) */}
      <div className="px-5 sm:px-6 py-3 bg-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#0B1F3A]">
          Individual Parameter Results
        </h3>
        <span className="text-[11px] text-slate-500">
          Each mass, CG, and station limit is evaluated independently
        </span>
      </div>

      {/* Desktop / Tablet Full-Fit Table (no horizontal scroll) */}
      <div className="hidden md:block">
        <table className="w-full table-fixed text-left border-collapse">
          <colgroup>
            <col className="w-[25%]" />
            <col className="w-[16%]" />
            <col className="w-[17%]" />
            <col className="w-[15%]" />
            <col className="w-[11%]" />
            <col className="w-[16%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-medium text-slate-500">
              <th className="py-2.5 pl-5 pr-2">Parameter</th>
              <th className="py-2.5 px-2 text-right">Calculated</th>
              <th className="py-2.5 px-2 text-right">Applicable Limit</th>
              <th className="py-2.5 px-2 text-right">Remaining Margin</th>
              <th className="py-2.5 px-2 text-right">Utilisation</th>
              <th className="py-2.5 pl-2 pr-5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {assessment.details.map((row) => {
              const st = renderStatusText(row.status);
              return (
                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors align-top">
                  <td className="py-2.5 pl-5 pr-2 font-medium text-slate-800 break-words leading-snug">
                    {row.parameter}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-900 tabular-nums break-words leading-snug">
                    {row.calculatedDisplay}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums break-words leading-snug">
                    {row.limitDisplay}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-mono tabular-nums break-words leading-snug ${
                      row.status === 'over-limit'
                        ? 'text-red-700 font-semibold'
                        : row.status === 'within-limit'
                          ? 'text-emerald-800 font-medium'
                          : 'text-slate-600'
                    }`}
                  >
                    {row.marginDisplay}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-mono tabular-nums leading-snug ${
                      row.status === 'over-limit'
                        ? 'text-red-700 font-semibold'
                        : 'text-slate-700'
                    }`}
                  >
                    {row.utilisationDisplay}
                  </td>
                  <td className="py-2.5 pl-2 pr-5 text-right leading-snug">
                    <span className={`text-[11px] tracking-wide ${st.className}`}>
                      {st.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Layout (no horizontal scroll) */}
      <div className="md:hidden divide-y divide-slate-100">
        {assessment.details.map((row) => {
          const st = renderStatusText(row.status);
          return (
            <div key={row.id} className="px-4 py-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 leading-snug">
                  {row.parameter}
                </span>
                <span className={`text-[11px] tracking-wide shrink-0 text-right ${st.className}`}>
                  {st.label}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                <div>
                  <div className="text-slate-400">Calculated</div>
                  <div className="font-mono tabular-nums text-slate-900 mt-0.5 break-words">
                    {row.calculatedDisplay}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400">Applicable Limit</div>
                  <div className="font-mono tabular-nums text-slate-600 mt-0.5 break-words">
                    {row.limitDisplay}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Remaining Margin</div>
                  <div
                    className={`font-mono tabular-nums mt-0.5 break-words ${
                      row.status === 'over-limit'
                        ? 'text-red-700 font-semibold'
                        : row.status === 'within-limit'
                          ? 'text-emerald-800 font-medium'
                          : 'text-slate-600'
                    }`}
                  >
                    {row.marginDisplay}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-slate-400">Utilisation</div>
                  <div
                    className={`font-mono tabular-nums mt-0.5 ${
                      row.status === 'over-limit'
                        ? 'text-red-700 font-semibold'
                        : 'text-slate-700'
                    }`}
                  >
                    {row.utilisationDisplay}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
