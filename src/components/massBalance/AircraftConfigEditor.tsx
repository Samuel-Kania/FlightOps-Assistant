import React, { useState } from 'react';
import {
  BookmarkPlus,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
} from 'lucide-react';
import { AircraftTypeSelect } from '../AircraftTypeSelect';
import {
  AircraftMassBalanceConfig,
  ArmUnit,
  CalculationMethod,
  CompartmentCategory,
  MassUnit,
} from '../../types/massBalance';

interface AircraftConfigEditorProps {
  config: AircraftMassBalanceConfig;
  flightId: string;
  departureIcao: string;
  destinationIcao: string;
  savedConfigsForType: AircraftMassBalanceConfig[];
  onChangeFlightMeta: (patch: {
    flightId?: string;
    departureIcao?: string;
    destinationIcao?: string;
  }) => void;
  onSelectAircraftType: (aircraftType: string) => void;
  onChangeConfig: (next: AircraftMassBalanceConfig) => void;
  onSwitchUnitSystem: (massUnit: MassUnit, armUnit: ArmUnit) => void;
  onSaveTailConfig: () => void;
  onLoadSavedConfig: (cfg: AircraftMassBalanceConfig) => void;
  onDeleteSavedConfig: (cfgId: string) => void;
}

const COMPARTMENT_CATEGORY_LABELS: Record<CompartmentCategory, string> = {
  'forward-baggage': 'Forward Baggage',
  'aft-baggage': 'Aft Baggage',
  cargo: 'Cargo Compartment',
  other: 'Other Approved Station',
};

function parseNullableNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export const AircraftConfigEditor: React.FC<AircraftConfigEditorProps> = ({
  config,
  flightId,
  departureIcao,
  destinationIcao,
  savedConfigsForType,
  onChangeFlightMeta,
  onSelectAircraftType,
  onChangeConfig,
  onSwitchUnitSystem,
  onSaveTailConfig,
  onLoadSavedConfig,
  onDeleteSavedConfig,
}) => {
  const [showAdvancedSpecs, setShowAdvancedSpecs] = useState<boolean>(false);

  const mUnit = config.massUnit;
  const aUnit = config.armUnit;

  const updateField = <K extends keyof AircraftMassBalanceConfig>(
    key: K,
    val: AircraftMassBalanceConfig[K]
  ) => {
    onChangeConfig({
      ...config,
      [key]: val,
      // If user edits preloaded reference numbers, mark it as customized
      isPreloadedReference:
        key === 'registration' || key === 'configurationName'
          ? config.isPreloadedReference
          : false,
    });
  };

  const handleAddEnvelopePoint = () => {
    const last = config.cgEnvelope[config.cgEnvelope.length - 1];
    onChangeConfig({
      ...config,
      isPreloadedReference: false,
      cgEnvelope: [
        ...config.cgEnvelope,
        {
          id: `env-${Date.now()}`,
          mass: last ? last.mass : config.mtom ?? 0,
          fwdLimit: last ? last.fwdLimit : 0,
          aftLimit: last ? last.aftLimit : 0,
        },
      ],
    });
  };

  const handleUpdateEnvelopePoint = (
    id: string,
    field: 'mass' | 'fwdLimit' | 'aftLimit',
    value: number
  ) => {
    onChangeConfig({
      ...config,
      isPreloadedReference: false,
      cgEnvelope: config.cgEnvelope.map((pt) =>
        pt.id === id ? { ...pt, [field]: Number.isFinite(value) ? value : 0 } : pt
      ),
    });
  };

  const handleRemoveEnvelopePoint = (id: string) => {
    onChangeConfig({
      ...config,
      isPreloadedReference: false,
      cgEnvelope: config.cgEnvelope.filter((pt) => pt.id !== id),
    });
  };

  const handleAddPassengerZone = () => {
    onChangeConfig({
      ...config,
      isPreloadedReference: false,
      passengerZones: [
        ...config.passengerZones,
        {
          id: `zone-${Date.now()}`,
          name: `Cabin Zone ${config.passengerZones.length + 1}`,
          arm: null,
          maxSeats: 12,
          maxMass: null,
        },
      ],
    });
  };

  const handleAddCompartment = () => {
    onChangeConfig({
      ...config,
      isPreloadedReference: false,
      compartments: [
        ...config.compartments,
        {
          id: `comp-${Date.now()}`,
          name: `Loading Station ${config.compartments.length + 1}`,
          category: 'other',
          arm: null,
          maxMass: null,
        },
      ],
    });
  };

  const handleAddFuelTank = () => {
    onChangeConfig({
      ...config,
      isPreloadedReference: false,
      fuelTanks: [
        ...config.fuelTanks,
        {
          id: `tank-${Date.now()}`,
          name: `Auxiliary Tank ${config.fuelTanks.length + 1}`,
          arm: null,
          maxMass: null,
        },
      ],
    });
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0B1F3A]">
            1. Aircraft Selection &amp; Configuration
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Individual aircraft registrations carry unique Basic Empty Mass, cabin seating, and compartment configurations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Unit System Segmented Toggle */}
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => onSwitchUnitSystem('kg', 'm')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mUnit === 'kg' && aUnit === 'm'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Metric (kg / m)
            </button>
            <button
              type="button"
              onClick={() => onSwitchUnitSystem('lbs', 'in')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mUnit === 'lbs' && aUnit === 'in'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Imperial (lbs / in)
            </button>
          </div>
        </div>
      </div>

      {/* Primary Aircraft & Registration Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="md:col-span-2">
          <AircraftTypeSelect
            id="mb-aircraft-type"
            label="Aircraft Type"
            value={config.aircraftType}
            onChange={onSelectAircraftType}
          />
        </div>

        <div>
          <label
            htmlFor="mb-registration"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Aircraft Registration
          </label>
          <input
            id="mb-registration"
            type="text"
            value={config.registration}
            onChange={(e) => updateField('registration', e.target.value.toUpperCase())}
            placeholder="e.g. 5Y-KZA or N172SP"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
          />
        </div>

        <div>
          <label
            htmlFor="mb-flight-id"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Flight Identification
          </label>
          <input
            id="mb-flight-id"
            type="text"
            value={flightId}
            onChange={(e) =>
              onChangeFlightMeta({ flightId: e.target.value.toUpperCase() })
            }
            placeholder="e.g. KQA604"
            className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
          />
        </div>
      </div>

      {/* Saved Tail Configurations for this Aircraft Type */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-slate-700">Tail / Layout Profile:</span>
          <input
            type="text"
            value={config.configurationName}
            onChange={(e) => updateField('configurationName', e.target.value)}
            aria-label="Configuration layout name"
            placeholder="e.g. 16J/138Y Cabin Layout"
            className="h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900 w-64 max-w-full focus:outline-none focus:border-[#1B4275]"
          />
          {savedConfigsForType.length > 0 && (
            <select
              aria-label="Load saved tail configuration"
              defaultValue=""
              onChange={(e) => {
                const chosen = savedConfigsForType.find((c) => c.id === e.target.value);
                if (chosen) onLoadSavedConfig(chosen);
                e.target.value = '';
              }}
              className="h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:border-[#1B4275]"
            >
              <option value="">Load saved tail config ({savedConfigsForType.length})...</option>
              {savedConfigsForType.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.registration || 'No Reg'} — {sc.configurationName}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSaveTailConfig}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-[#1B4275]" />
            Save Tail Config
          </button>
          {savedConfigsForType.some((sc) => sc.id === config.id) && (
            <button
              type="button"
              onClick={() => onDeleteSavedConfig(config.id)}
              title="Delete saved tail configuration"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-200 bg-white text-xs font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Structural Mass Limits & BEM Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            BEM ({mUnit})
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={config.bem ?? ''}
            onChange={(e) => updateField('bem', parseNullableNumber(e.target.value))}
            placeholder="Required"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#1B4275]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            BEM Arm ({aUnit})
          </label>
          <input
            type="number"
            step="any"
            value={config.bemArm ?? ''}
            onChange={(e) => updateField('bemArm', parseNullableNumber(e.target.value))}
            placeholder="Required"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#1B4275]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            MZFM ({mUnit})
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={config.mzfm ?? ''}
            onChange={(e) => updateField('mzfm', parseNullableNumber(e.target.value))}
            placeholder="Optional"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#1B4275]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            MTOM ({mUnit})
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={config.mtom ?? ''}
            onChange={(e) => updateField('mtom', parseNullableNumber(e.target.value))}
            placeholder="Required"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#1B4275]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            MLM ({mUnit})
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={config.mlm ?? ''}
            onChange={(e) => updateField('mlm', parseNullableNumber(e.target.value))}
            placeholder="Optional"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:border-[#1B4275]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Route (Dep / Dest)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={4}
              value={departureIcao}
              onChange={(e) =>
                onChangeFlightMeta({ departureIcao: e.target.value.toUpperCase() })
              }
              placeholder="DEP"
              aria-label="Departure ICAO"
              className="w-1/2 h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1B4275]"
            />
            <input
              type="text"
              maxLength={4}
              value={destinationIcao}
              onChange={(e) =>
                onChangeFlightMeta({ destinationIcao: e.target.value.toUpperCase() })
              }
              placeholder="DEST"
              aria-label="Destination ICAO"
              className="w-1/2 h-9 px-2 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1B4275]"
            />
          </div>
        </div>
      </div>

      {/* Verification Confirmation & Expandable Station Arms / CG Envelope Editor */}
      <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {(() => {
          const canVerify =
            config.bem !== null &&
            config.bem > 0 &&
            (config.bemArm !== null || config.bemMomentOverride !== null) &&
            config.mtom !== null &&
            config.mtom > 0 &&
            config.mlm !== null &&
            config.mlm > 0 &&
            config.cgEnvelope.filter((p) => p.mass > 0 && p.aftLimit > p.fwdLimit).length >= 2;
          return (
            <label
              className={`inline-flex items-start gap-2.5 text-xs ${
                canVerify ? 'text-slate-800 cursor-pointer' : 'text-slate-400 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={config.isVerified && canVerify}
                disabled={!canVerify}
                onChange={(e) =>
                  onChangeConfig({ ...config, isVerified: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0B1F3A]"
              />
              <span>
                <span className="font-semibold">
                  Verified against aircraft-specific Weight &amp; Balance Manual
                </span>
                {!canVerify && (
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    Enter verified BEM, BEM Arm, MTOM, MLM, and at least 2 CG envelope breakpoints to confirm configuration.
                  </span>
                )}
              </span>
            </label>
          );
        })()}

        <button
          type="button"
          onClick={() => setShowAdvancedSpecs((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#0B1F3A] hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {showAdvancedSpecs ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Hide Stations, Envelope &amp; MAC
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Edit Stations, Envelope &amp; MAC ({config.cgEnvelope.length} pts)
            </>
          )}
        </button>
      </div>

      {/* Expandable Detailed W&B Configuration Panel */}
      {showAdvancedSpecs && (
        <div className="pt-4 border-t border-slate-200 space-y-6">
          {/* Calculation Method & Reference Document */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Calculation Method
              </label>
              <select
                value={config.calculationMethod}
                onChange={(e) =>
                  updateField('calculationMethod', e.target.value as CalculationMethod)
                }
                className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B4275]"
              >
                <option value="arm-moment">Standard Arm &amp; Moment (M = Mass × Arm)</option>
                <option value="index-mac">Index &amp; %MAC (Transport Category)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Approved Source Document / Weighing Report Reference
              </label>
              <input
                type="text"
                value={config.sourceReference}
                onChange={(e) => updateField('sourceReference', e.target.value)}
                placeholder="e.g. Aircraft WBM Rev 12 / Weighing Report 2025-04-10"
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B4275]"
              />
            </div>
          </div>

          {/* Optional BEM Moment Override & Index / MAC Parameters */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                BEM Moment Override
              </label>
              <input
                type="number"
                step="any"
                value={config.bemMomentOverride ?? ''}
                onChange={(e) =>
                  updateField('bemMomentOverride', parseNullableNumber(e.target.value))
                }
                placeholder="Auto (BEM×Arm)"
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                BEM Index
              </label>
              <input
                type="number"
                step="any"
                value={config.bemIndex ?? ''}
                onChange={(e) =>
                  updateField('bemIndex', parseNullableNumber(e.target.value))
                }
                placeholder="Optional"
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                LEMAC ({aUnit})
              </label>
              <input
                type="number"
                step="any"
                value={config.lemac ?? ''}
                onChange={(e) =>
                  updateField('lemac', parseNullableNumber(e.target.value))
                }
                placeholder="Optional"
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                MAC Length ({aUnit})
              </label>
              <input
                type="number"
                step="any"
                value={config.macLength ?? ''}
                onChange={(e) =>
                  updateField('macLength', parseNullableNumber(e.target.value))
                }
                placeholder="Optional"
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Index Datum ({aUnit})
              </label>
              <input
                type="number"
                step="any"
                value={config.indexDatum ?? ''}
                onChange={(e) =>
                  updateField('indexDatum', parseNullableNumber(e.target.value))
                }
                placeholder="Optional"
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Index Constant (K)
              </label>
              <input
                type="number"
                step="any"
                value={config.indexConstant ?? ''}
                onChange={(e) =>
                  updateField('indexConstant', parseNullableNumber(e.target.value))
                }
                placeholder="e.g. 1000"
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          {/* CG Envelope Breakpoints Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-semibold text-[#0B1F3A]">
                  Centre of Gravity Envelope Limits (Mass vs. Forward &amp; Aft Arm)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Define at least two mass breakpoints from the aircraft AFM/WBM CG envelope.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddEnvelopePoint}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Breakpoint
              </button>
            </div>

            {config.cgEnvelope.length === 0 ? (
              <div className="p-3 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] text-xs text-slate-500">
                No CG envelope breakpoints entered yet. Click &ldquo;Add Breakpoint&rdquo; to enter approved forward and aft CG limits.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3">Mass ({mUnit})</th>
                      <th className="py-2 px-3">Forward CG Limit ({aUnit})</th>
                      <th className="py-2 px-3">Aft CG Limit ({aUnit})</th>
                      <th className="py-2 px-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {config.cgEnvelope.map((pt) => (
                      <tr key={pt.id}>
                        <td className="py-1.5 px-3">
                          <input
                            type="number"
                            step="any"
                            value={pt.mass}
                            onChange={(e) =>
                              handleUpdateEnvelopePoint(pt.id, 'mass', Number(e.target.value))
                            }
                            className="w-28 h-8 px-2 rounded border border-slate-300 font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="number"
                            step="any"
                            value={pt.fwdLimit}
                            onChange={(e) =>
                              handleUpdateEnvelopePoint(
                                pt.id,
                                'fwdLimit',
                                Number(e.target.value)
                              )
                            }
                            className="w-28 h-8 px-2 rounded border border-slate-300 font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-3">
                          <input
                            type="number"
                            step="any"
                            value={pt.aftLimit}
                            onChange={(e) =>
                              handleUpdateEnvelopePoint(
                                pt.id,
                                'aftLimit',
                                Number(e.target.value)
                              )
                            }
                            className="w-28 h-8 px-2 rounded border border-slate-300 font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveEnvelopePoint(pt.id)}
                            aria-label="Remove envelope point"
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Station Arms: Passenger Zones, Compartments, Fuel Tanks */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Passenger Zones Config */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5 bg-[#F8FAFC]">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#0B1F3A]">
                  Passenger Zones ({config.passengerZones.length})
                </h4>
                <button
                  type="button"
                  onClick={handleAddPassengerZone}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Zone
                </button>
              </div>
              <div className="space-y-2">
                {config.passengerZones.map((zone) => (
                  <div
                    key={zone.id}
                    className="p-2.5 rounded-md bg-white border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={zone.name}
                        onChange={(e) =>
                          onChangeConfig({
                            ...config,
                            isPreloadedReference: false,
                            passengerZones: config.passengerZones.map((z) =>
                              z.id === zone.id ? { ...z, name: e.target.value } : z
                            ),
                          })
                        }
                        className="flex-1 h-7 px-2 rounded border border-slate-300 text-xs"
                      />
                      {config.passengerZones.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              passengerZones: config.passengerZones.filter(
                                (z) => z.id !== zone.id
                              ),
                            })
                          }
                          aria-label="Remove zone"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          Arm ({aUnit})
                        </span>
                        <input
                          type="number"
                          step="any"
                          value={zone.arm ?? ''}
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              passengerZones: config.passengerZones.map((z) =>
                                z.id === zone.id
                                  ? { ...z, arm: parseNullableNumber(e.target.value) }
                                  : z
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">Seats</span>
                        <input
                          type="number"
                          min="0"
                          value={zone.maxSeats}
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              passengerZones: config.passengerZones.map((z) =>
                                z.id === zone.id
                                  ? { ...z, maxSeats: Math.max(0, Number(e.target.value) || 0) }
                                  : z
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          Max ({mUnit})
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={zone.maxMass ?? ''}
                          placeholder="—"
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              passengerZones: config.passengerZones.map((z) =>
                                z.id === zone.id
                                  ? { ...z, maxMass: parseNullableNumber(e.target.value) }
                                  : z
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Baggage & Cargo Compartments Config */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5 bg-[#F8FAFC]">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#0B1F3A]">
                  Baggage &amp; Cargo Stations ({config.compartments.length})
                </h4>
                <button
                  type="button"
                  onClick={handleAddCompartment}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Station
                </button>
              </div>
              <div className="space-y-2">
                {config.compartments.map((comp) => (
                  <div
                    key={comp.id}
                    className="p-2.5 rounded-md bg-white border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={comp.name}
                        onChange={(e) =>
                          onChangeConfig({
                            ...config,
                            isPreloadedReference: false,
                            compartments: config.compartments.map((c) =>
                              c.id === comp.id ? { ...c, name: e.target.value } : c
                            ),
                          })
                        }
                        className="flex-1 h-7 px-2 rounded border border-slate-300 text-xs"
                      />
                      {config.compartments.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              compartments: config.compartments.filter(
                                (c) => c.id !== comp.id
                              ),
                            })
                          }
                          aria-label="Remove station"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <div className="col-span-1">
                        <span className="block text-[10px] text-slate-500">Type</span>
                        <select
                          value={comp.category}
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              compartments: config.compartments.map((c) =>
                                c.id === comp.id
                                  ? {
                                      ...c,
                                      category: e.target.value as CompartmentCategory,
                                    }
                                  : c
                              ),
                            })
                          }
                          className="w-full h-7 px-1 rounded border border-slate-300 text-[11px]"
                        >
                          {Object.entries(COMPARTMENT_CATEGORY_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          Arm ({aUnit})
                        </span>
                        <input
                          type="number"
                          step="any"
                          value={comp.arm ?? ''}
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              compartments: config.compartments.map((c) =>
                                c.id === comp.id
                                  ? { ...c, arm: parseNullableNumber(e.target.value) }
                                  : c
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          Max ({mUnit})
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={comp.maxMass ?? ''}
                          placeholder="—"
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              compartments: config.compartments.map((c) =>
                                c.id === comp.id
                                  ? { ...c, maxMass: parseNullableNumber(e.target.value) }
                                  : c
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Fuel Tanks Config */}
            <div className="border border-slate-200 rounded-lg p-3.5 space-y-2.5 bg-[#F8FAFC]">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#0B1F3A]">
                  Fuel Tanks ({config.fuelTanks.length})
                </h4>
                <button
                  type="button"
                  onClick={handleAddFuelTank}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  Add Tank
                </button>
              </div>
              <div className="space-y-2">
                {config.fuelTanks.map((tank) => (
                  <div
                    key={tank.id}
                    className="p-2.5 rounded-md bg-white border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={tank.name}
                        onChange={(e) =>
                          onChangeConfig({
                            ...config,
                            isPreloadedReference: false,
                            fuelTanks: config.fuelTanks.map((t) =>
                              t.id === tank.id ? { ...t, name: e.target.value } : t
                            ),
                          })
                        }
                        className="flex-1 h-7 px-2 rounded border border-slate-300 text-xs"
                      />
                      {config.fuelTanks.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              fuelTanks: config.fuelTanks.filter((t) => t.id !== tank.id),
                            })
                          }
                          aria-label="Remove tank"
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          Arm ({aUnit})
                        </span>
                        <input
                          type="number"
                          step="any"
                          value={tank.arm ?? ''}
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              fuelTanks: config.fuelTanks.map((t) =>
                                t.id === tank.id
                                  ? { ...t, arm: parseNullableNumber(e.target.value) }
                                  : t
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-500">
                          Max ({mUnit})
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={tank.maxMass ?? ''}
                          placeholder="—"
                          onChange={(e) =>
                            onChangeConfig({
                              ...config,
                              isPreloadedReference: false,
                              fuelTanks: config.fuelTanks.map((t) =>
                                t.id === tank.id
                                  ? { ...t, maxMass: parseNullableNumber(e.target.value) }
                                  : t
                              ),
                            })
                          }
                          className="w-full h-7 px-1.5 rounded border border-slate-300 text-xs font-mono tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {config.isPreloadedReference && (
                <div className="pt-1 flex items-start gap-1.5 text-[11px] text-slate-500">
                  <CheckSquare className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>POH reference arms loaded for {config.aircraftType}.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
