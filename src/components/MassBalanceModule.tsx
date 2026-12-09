import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  FilePlus2,
  Fuel,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import {
  createDefaultConfigForAircraft,
  getDefaultStandardPaxMasses,
  syncLoadsWithConfig,
} from '../data/massBalanceProfiles';
import { generateMassBalanceId } from '../services/massBalanceStorage';
import { FlightPlanRecord, FuelInputs } from '../types/flightOps';
import {
  AircraftMassBalanceConfig,
  ArmUnit,
  MassBalanceRecord,
  MassUnit,
  PassengerMassMode,
} from '../types/massBalance';
import { fuelToKg } from '../utils/aviationMath';
import {
  buildMassBalancePlanSummaryText,
  calculateMassAndBalance,
  convertMass,
  convertRecordUnitSystem,
  formatArmDisplay,
  formatMassDisplay,
  formatMomentDisplay,
} from '../utils/massBalanceMath';
import { exportMassBalancePdf } from '../utils/massBalancePdf';
import { AircraftConfigEditor } from './massBalance/AircraftConfigEditor';
import { AircraftLoadingVisuals } from './massBalance/AircraftLoadingVisuals';
import { CgEnvelopeChart } from './massBalance/CgEnvelopeChart';
import { LoadingAssessmentCard } from './massBalance/LoadingAssessmentCard';

interface MassBalanceModuleProps {
  draft: MassBalanceRecord;
  editingRecordId: string | null;
  savedRecords: MassBalanceRecord[];
  savedAircraftConfigs: AircraftMassBalanceConfig[];
  activeFuel: FuelInputs;
  activeFlightPlan: FlightPlanRecord;
  onChangeDraft: (next: MassBalanceRecord) => void;
  onSaveRecord: (record: MassBalanceRecord) => void;
  onDeleteRecord: (id: string) => void;
  onSelectEditRecord: (record: MassBalanceRecord) => void;
  onResetDraft: () => void;
  onSaveAircraftConfig: (config: AircraftMassBalanceConfig) => void;
  onDeleteAircraftConfig: (configId: string) => void;
  onAttachToFlightPlan: (payload: {
    aircraftType: string;
    registration: string;
    flightId: string;
    summaryText: string;
  }) => void;
}

export const MassBalanceModule: React.FC<MassBalanceModuleProps> = ({
  draft,
  editingRecordId,
  savedRecords,
  savedAircraftConfigs,
  activeFuel,
  activeFlightPlan,
  onChangeDraft,
  onSaveRecord,
  onDeleteRecord,
  onSelectEditRecord,
  onResetDraft,
  onSaveAircraftConfig,
  onDeleteAircraftConfig,
  onAttachToFlightPlan,
}) => {
  const [subTab, setSubTab] = useState<'calculator' | 'saved'>('calculator');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<MassBalanceRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const calc = useMemo(() => calculateMassAndBalance(draft), [draft]);

  const savedConfigsForType = useMemo(
    () =>
      savedAircraftConfigs.filter(
        (c) => c.aircraftType === draft.config.aircraftType
      ),
    [savedAircraftConfigs, draft.config.aircraftType]
  );

  const mUnit = draft.config.massUnit;
  const aUnit = draft.config.armUnit;

  // Aircraft selection handler: auto-loads matching saved tail config or aircraft-specific profile with estimates
  const handleSelectAircraftType = (aircraftType: string) => {
    const existingSaved = savedAircraftConfigs.find(
      (c) => c.aircraftType === aircraftType
    );
    const nextConfig = existingSaved
      ? { ...existingSaved }
      : createDefaultConfigForAircraft(aircraftType, draft.config.registration);

    const synced = syncLoadsWithConfig(
      {
        ...draft,
        standardPassengerMasses: getDefaultStandardPaxMasses(nextConfig.massUnit),
        fuelDensityKgPerL: nextConfig.defaultFuelDensityKgPerL,
      },
      nextConfig
    );
    onChangeDraft(synced);
  };

  const handleChangeConfig = (nextConfig: AircraftMassBalanceConfig) => {
    onChangeDraft(syncLoadsWithConfig(draft, nextConfig));
  };

  const handleSwitchUnitSystem = (targetM: MassUnit, targetA: ArmUnit) => {
    onChangeDraft(convertRecordUnitSystem(draft, targetM, targetA));
  };

  // Passenger Loading Updates
  const handlePassengerModeChange = (mode: PassengerMassMode) => {
    if (mode === 'individual') {
      // Seed individual masses array from current counts if empty
      const nextLoads = draft.passengerLoads.map((load) => {
        const seatCount = (load.adults || 0) + (load.children || 0);
        if (load.individualMasses.length === seatCount) return load;
        const seeded: number[] = [];
        for (let i = 0; i < (load.adults || 0); i++) {
          seeded.push(draft.standardPassengerMasses.adult);
        }
        for (let i = 0; i < (load.children || 0); i++) {
          seeded.push(draft.standardPassengerMasses.child);
        }
        return { ...load, individualMasses: seeded };
      });
      onChangeDraft({
        ...draft,
        passengerMassMode: mode,
        passengerLoads: nextLoads,
      });
    } else {
      onChangeDraft({ ...draft, passengerMassMode: mode });
    }
  };

  const handleZonePaxCount = (
    zoneId: string,
    field: 'adults' | 'children' | 'infants',
    raw: number
  ) => {
    const val = Math.max(0, Math.floor(Number.isFinite(raw) ? raw : 0));
    const nextLoads = draft.passengerLoads.map((load) => {
      if (load.zoneId !== zoneId) return load;
      const updated = { ...load, [field]: val };
      if (draft.passengerMassMode === 'individual' && field !== 'infants') {
        const targetSeats = updated.adults + updated.children;
        const nextArr = [...updated.individualMasses];
        while (nextArr.length < targetSeats) {
          nextArr.push(
            field === 'children'
              ? draft.standardPassengerMasses.child
              : draft.standardPassengerMasses.adult
          );
        }
        if (nextArr.length > targetSeats) {
          nextArr.length = targetSeats;
        }
        updated.individualMasses = nextArr;
      }
      return updated;
    });
    onChangeDraft({ ...draft, passengerLoads: nextLoads });
  };

  const handleIndividualPaxMass = (
    zoneId: string,
    seatIndex: number,
    mass: number
  ) => {
    const safeMass = Math.max(0, Number.isFinite(mass) ? mass : 0);
    const nextLoads = draft.passengerLoads.map((load) => {
      if (load.zoneId !== zoneId) return load;
      const nextArr = [...load.individualMasses];
      nextArr[seatIndex] = safeMass;
      return { ...load, individualMasses: nextArr };
    });
    onChangeDraft({ ...draft, passengerLoads: nextLoads });
  };

  // Baggage & Cargo Load Update
  const handleCompartmentMass = (compartmentId: string, mass: number) => {
    const safe = Math.max(0, Number.isFinite(mass) ? mass : 0);
    onChangeDraft({
      ...draft,
      compartmentLoads: draft.compartmentLoads.map((c) =>
        c.compartmentId === compartmentId ? { ...c, mass: safe } : c
      ),
    });
  };

  const handleAddQuickStation = () => {
    const newId = `comp-${Date.now()}`;
    const nextConfig: AircraftMassBalanceConfig = {
      ...draft.config,
      isPreloadedReference: false,
      compartments: [
        ...draft.config.compartments,
        {
          id: newId,
          name: `Additional Station ${draft.config.compartments.length + 1}`,
          category: 'other',
          arm: draft.config.compartments[0]?.arm ?? null,
          maxMass: null,
        },
      ],
    };
    onChangeDraft(syncLoadsWithConfig(draft, nextConfig));
  };

  const handleRemoveCompartment = (compartmentId: string) => {
    const nextConfig: AircraftMassBalanceConfig = {
      ...draft.config,
      isPreloadedReference: false,
      compartments: draft.config.compartments.filter((c) => c.id !== compartmentId),
      combinedRestrictions: draft.config.combinedRestrictions
        .map((r) => ({
          ...r,
          compartmentIds: r.compartmentIds.filter((id) => id !== compartmentId),
        }))
        .filter((r) => r.compartmentIds.length >= 2),
    };
    onChangeDraft(syncLoadsWithConfig(draft, nextConfig));
  };

  // Fuel Tank Load Update
  const handleFuelTankMass = (tankId: string, mass: number) => {
    const safe = Math.max(0, Number.isFinite(mass) ? mass : 0);
    onChangeDraft({
      ...draft,
      fuelTankLoads: draft.fuelTankLoads.map((t) =>
        t.tankId === tankId ? { ...t, mass: safe } : t
      ),
    });
  };

  const handleFuelTankMomentOverride = (tankId: string, raw: string) => {
    const parsed = raw.trim() === '' ? null : Number(raw);
    onChangeDraft({
      ...draft,
      fuelTankLoads: draft.fuelTankLoads.map((t) =>
        t.tankId === tankId
          ? {
              ...t,
              customMomentOverride:
                parsed !== null && Number.isFinite(parsed) ? parsed : null,
            }
          : t
      ),
    });
  };

  // Import Fuel from existing Fuel Calculator module
  const handleImportFromFuelCalculator = () => {
    const totalFuelInput =
      activeFuel.trip +
      activeFuel.contingency +
      activeFuel.alternate +
      activeFuel.finalReserve +
      activeFuel.additional;

    // Convert Fuel Calculator units using selected fuel density where volume units apply
    const convertFuelInputToKg = (val: number): number => {
      if (activeFuel.unit === 'L') return val * draft.fuelDensityKgPerL;
      if (activeFuel.unit === 'gal') return val * 3.785411784 * draft.fuelDensityKgPerL;
      return fuelToKg(val, activeFuel.unit);
    };

    const totalKg = convertFuelInputToKg(totalFuelInput);
    const tripKg = convertFuelInputToKg(activeFuel.trip);

    const totalInUnit = Math.round(convertMass(totalKg, 'kg', mUnit) * 10) / 10;
    const tripInUnit = Math.round(convertMass(tripKg, 'kg', mUnit) * 10) / 10;

    // Distribute fuel across configured tanks respecting tank max capacities where set
    let remaining = totalInUnit;
    const nextTankLoads = draft.config.fuelTanks.map((tank, idx) => {
      const isLast = idx === draft.config.fuelTanks.length - 1;
      let assigned = 0;
      if (isLast) {
        assigned = Math.max(0, Math.round(remaining * 10) / 10);
      } else if (tank.maxMass !== null && tank.maxMass > 0) {
        assigned = Math.min(remaining, tank.maxMass);
        remaining = Math.max(0, remaining - assigned);
      } else {
        assigned = Math.round(remaining * 10) / 10;
        remaining = 0;
      }
      return {
        tankId: tank.id,
        mass: Math.round(assigned * 10) / 10,
        customMomentOverride: null,
      };
    });

    onChangeDraft({
      ...draft,
      fuelTankLoads: nextTankLoads,
      tripFuelBurnMass: tripInUnit,
    });
    showNotice(
      `Imported ${formatMassDisplay(totalInUnit, mUnit)} take-off fuel and ${formatMassDisplay(tripInUnit, mUnit)} trip burn from Fuel Calculator.`
    );
  };

  // Import Aircraft, Flight ID, Route & Fuel from active Flight Plan
  const handleImportFromFlightPlan = () => {
    const planFuelTotal = activeFlightPlan.fuel.total;
    const convertPlanFuelToKg = (val: number): number => {
      if (activeFlightPlan.fuel.unit === 'L') return val * draft.fuelDensityKgPerL;
      if (activeFlightPlan.fuel.unit === 'gal')
        return val * 3.785411784 * draft.fuelDensityKgPerL;
      return fuelToKg(val, activeFlightPlan.fuel.unit);
    };

    const targetType = activeFlightPlan.aircraftType || draft.config.aircraftType;
    const existingSaved = savedAircraftConfigs.find(
      (c) =>
        c.aircraftType === targetType &&
        c.registration.toUpperCase() ===
          activeFlightPlan.aircraftRegistration.toUpperCase()
    );
    const sameType = targetType === draft.config.aircraftType;
    const nextConfig = existingSaved
      ? { ...existingSaved }
      : sameType
        ? {
            ...draft.config,
            registration:
              activeFlightPlan.aircraftRegistration || draft.config.registration,
          }
        : createDefaultConfigForAircraft(
            targetType,
            activeFlightPlan.aircraftRegistration
          );

    const targetMUnit = nextConfig.massUnit;
    const totalMass =
      Math.round(convertMass(convertPlanFuelToKg(planFuelTotal), 'kg', targetMUnit) * 10) /
      10;
    const tripMass =
      Math.round(
        convertMass(convertPlanFuelToKg(activeFlightPlan.fuel.trip), 'kg', targetMUnit) * 10
      ) / 10;

    let synced = syncLoadsWithConfig(
      {
        ...draft,
        flightId: activeFlightPlan.flightId || draft.flightId,
        departureIcao: activeFlightPlan.departureIcao || draft.departureIcao,
        destinationIcao: activeFlightPlan.destinationIcao || draft.destinationIcao,
        standardPassengerMasses: sameType
          ? draft.standardPassengerMasses
          : getDefaultStandardPaxMasses(targetMUnit),
        fuelDensityKgPerL: nextConfig.defaultFuelDensityKgPerL,
        tripFuelBurnMass: tripMass,
      },
      nextConfig
    );

    if (totalMass > 0 && synced.fuelTankLoads.length > 0) {
      synced = {
        ...synced,
        fuelTankLoads: synced.fuelTankLoads.map((t, i) => ({
          ...t,
          mass: i === 0 ? totalMass : 0,
        })),
      };
    }

    onChangeDraft(synced);
    showNotice(
      `Imported flight ${activeFlightPlan.flightId || 'details'} (${targetType} · ${activeFlightPlan.aircraftRegistration || 'no reg'}) from Flight Plan.`
    );
  };

  const handleSaveCurrentRecord = () => {
    const recordToSave: MassBalanceRecord = {
      ...draft,
      id: editingRecordId ?? draft.id ?? generateMassBalanceId(),
      updatedAt: new Date().toISOString(),
    };
    onSaveRecord(recordToSave);
    showNotice(
      editingRecordId
        ? `Updated saved Mass & Balance record (${recordToSave.flightId || recordToSave.config.registration || 'Loadsheet'}).`
        : `Saved Mass & Balance calculation (${recordToSave.flightId || recordToSave.config.registration || 'Loadsheet'}).`
    );
  };

  const handleSaveCurrentTailConfig = () => {
    const cfgToSave: AircraftMassBalanceConfig = {
      ...draft.config,
      id:
        draft.config.id.startsWith('ref-') || !draft.config.id
          ? `tail-${Date.now()}`
          : draft.config.id,
      isPreloadedReference: false,
    };
    onSaveAircraftConfig(cfgToSave);
    onChangeDraft({ ...draft, config: cfgToSave });
    showNotice(
      `Saved tail configuration for ${cfgToSave.registration || cfgToSave.aircraftType} (${cfgToSave.configurationName}).`
    );
  };

  const handleSendSummaryToFlightPlan = () => {
    const summaryText = buildMassBalancePlanSummaryText(draft, calc);
    onAttachToFlightPlan({
      aircraftType: draft.config.aircraftType,
      registration: draft.config.registration,
      flightId: draft.flightId,
      summaryText,
    });
  };

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedRecords;
    return savedRecords.filter(
      (r) =>
        r.flightId.toLowerCase().includes(q) ||
        r.config.aircraftType.toLowerCase().includes(q) ||
        r.config.registration.toLowerCase().includes(q) ||
        r.departureIcao.toLowerCase().includes(q) ||
        r.destinationIcao.toLowerCase().includes(q)
    );
  }, [savedRecords, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Module Header & Primary Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0B1F3A] [text-wrap:balance]">
            Mass &amp; Balance Calculator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Educational aircraft loading, moment, Centre of Gravity envelope plotting, and limit assessment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-tab Segmented Control */}
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('calculator')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'calculator'
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Calculator
            </button>
            <button
              type="button"
              onClick={() => setSubTab('saved')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'saved'
                  ? 'bg-white text-[#0B1F3A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saved Records ({savedRecords.length})
            </button>
          </div>
        </div>
      </div>

      {/* Transient Confirmation Notice */}
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-slate-300 hover:text-white cursor-pointer text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {subTab === 'calculator' ? (
        <div className="space-y-6">
          {/* Quick Sync & Report Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleImportFromFlightPlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#1B4275]" />
                Import from Flight Plan
              </button>
              <button
                type="button"
                onClick={handleImportFromFuelCalculator}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Fuel className="h-3.5 w-3.5 text-[#1B4275]" />
                Import Fuel Calculator
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDraft();
                  showNotice('Started a fresh Mass & Balance worksheet.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-slate-500" />
                New Sheet
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSendSummaryToFlightPlan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1B4275]/30 bg-white text-xs font-medium text-[#1B4275] hover:bg-sky-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                Attach to Flight Plan
              </button>
              <button
                type="button"
                onClick={() => exportMassBalancePdf(draft, calc)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export PDF
              </button>
              <button
                type="button"
                onClick={handleSaveCurrentRecord}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                {editingRecordId ? 'Update Record' : 'Save Calculation'}
              </button>
            </div>
          </div>

          {/* SECTION 1: Aircraft Selection & Basic Configuration */}
          <AircraftConfigEditor
            config={draft.config}
            flightId={draft.flightId}
            departureIcao={draft.departureIcao}
            destinationIcao={draft.destinationIcao}
            savedConfigsForType={savedConfigsForType}
            onChangeFlightMeta={(patch) => onChangeDraft({ ...draft, ...patch })}
            onSelectAircraftType={handleSelectAircraftType}
            onChangeConfig={handleChangeConfig}
            onSwitchUnitSystem={handleSwitchUnitSystem}
            onSaveTailConfig={handleSaveCurrentTailConfig}
            onLoadSavedConfig={(cfg) => {
              onChangeDraft(syncLoadsWithConfig(draft, { ...cfg }));
              showNotice(
                `Loaded saved tail configuration ${cfg.registration || cfg.configurationName}.`
              );
            }}
            onDeleteSavedConfig={(cfgId) => {
              onDeleteAircraftConfig(cfgId);
              showNotice('Removed saved tail configuration.');
            }}
          />

          {/* SECTION 2: Passenger Loading */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Users className="h-5 w-5 text-[#1B4275] mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-base font-semibold text-[#0B1F3A]">
                    2. Passenger Loading
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Total: {calc.totalAdults} Adults · {calc.totalChildren} Children ·{' '}
                    {calc.totalInfants} Infants ·{' '}
                    <span className="font-mono font-semibold text-slate-800 tabular-nums">
                      {formatMassDisplay(calc.totalPassengerMass, mUnit)}
                    </span>
                  </p>
                </div>
              </div>

              {/* Standard vs Individual Mass Mode Toggle */}
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200 self-start">
                <button
                  type="button"
                  onClick={() => handlePassengerModeChange('standard')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    draft.passengerMassMode === 'standard'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Standard Masses
                </button>
                <button
                  type="button"
                  onClick={() => handlePassengerModeChange('individual')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    draft.passengerMassMode === 'individual'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Individual Masses
                </button>
              </div>
            </div>

            {/* Configurable Standard Passenger Masses Bar */}
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Configurable Standard Passenger Masses ({mUnit}):
                </span>{' '}
                Educational defaults — adjust to match applicable aviation authority / operator standard masses.
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {(
                  [
                    ['adult', 'Adult'],
                    ['child', 'Child'],
                    ['infant', 'Infant'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-700"
                  >
                    <span>{label}</span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={draft.standardPassengerMasses[key]}
                      onChange={(e) =>
                        onChangeDraft({
                          ...draft,
                          standardPassengerMasses: {
                            ...draft.standardPassengerMasses,
                            [key]: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      className="w-16 h-8 px-2 rounded border border-slate-300 bg-white font-mono text-xs tabular-nums text-right"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Seating Zones Grid */}
            <div className="space-y-3">
              {draft.config.passengerZones.map((zone) => {
                const load = draft.passengerLoads.find((p) => p.zoneId === zone.id) ?? {
                  zoneId: zone.id,
                  adults: 0,
                  children: 0,
                  infants: 0,
                  individualMasses: [],
                };
                const stRow = calc.stationRows.find((r) => r.id === `pax-${zone.id}`);
                const occupied = load.adults + load.children;
                const overSeats = occupied > zone.maxSeats;

                return (
                  <div
                    key={zone.id}
                    className={`p-4 rounded-lg border ${
                      overSeats
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <div className="md:col-span-4">
                        <div className="text-sm font-medium text-slate-900">
                          {zone.name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          Arm: {formatArmDisplay(zone.arm, aUnit)} · Max {zone.maxSeats} seats
                          {zone.maxMass !== null
                            ? ` · Max ${formatMassDisplay(zone.maxMass, mUnit)}`
                            : ''}
                        </div>
                      </div>

                      <div className="md:col-span-5 grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Adults
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={load.adults}
                            onChange={(e) =>
                              handleZonePaxCount(zone.id, 'adults', Number(e.target.value))
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Children
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={load.children}
                            onChange={(e) =>
                              handleZonePaxCount(
                                zone.id,
                                'children',
                                Number(e.target.value)
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-1">
                            Infants
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={load.infants}
                            onChange={(e) =>
                              handleZonePaxCount(zone.id, 'infants', Number(e.target.value))
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-sm tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="md:col-span-3 text-left md:text-right">
                        <div className="font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums">
                          {formatMassDisplay(stRow?.mass ?? 0, mUnit)}
                        </div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatMomentDisplay(stRow?.moment ?? null, mUnit, aUnit)}
                        </div>
                      </div>
                    </div>

                    {/* Individual Passenger Mass Inputs when Individual Mode is active */}
                    {draft.passengerMassMode === 'individual' &&
                      load.individualMasses.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100">
                          <div className="text-[11px] font-medium text-slate-600 mb-2">
                            Individual Seated Passenger Masses ({mUnit})
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                            {load.individualMasses.map((w, idx) => (
                              <label
                                key={idx}
                                className="flex items-center gap-1.5 text-xs text-slate-600"
                              >
                                <span className="font-mono text-[11px] text-slate-400">
                                  #{idx + 1}
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={w}
                                  onChange={(e) =>
                                    handleIndividualPaxMass(
                                      zone.id,
                                      idx,
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full h-8 px-2 rounded border border-slate-300 font-mono text-xs tabular-nums text-right"
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION 3 & 4: Baggage/Cargo + Fuel Loading (2-column split on desktop) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Section 3: Baggage & Cargo Loading */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Package className="h-5 w-5 text-[#1B4275] mt-0.5 shrink-0" />
                    <div>
                      <h2 className="text-base font-semibold text-[#0B1F3A]">
                        3. Baggage &amp; Cargo Loading
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Baggage:{' '}
                        <span className="font-mono text-slate-700 tabular-nums">
                          {formatMassDisplay(calc.totalBaggageMass, mUnit)}
                        </span>{' '}
                        · Cargo:{' '}
                        <span className="font-mono text-slate-700 tabular-nums">
                          {formatMassDisplay(calc.totalCargoMass + calc.totalOtherCargoMass, mUnit)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddQuickStation}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#1B4275] hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Station
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draft.config.compartments.length === 0 ? (
                    <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] text-center text-xs text-slate-500">
                      No baggage or cargo stations configured. Click &ldquo;Add Station&rdquo; above to add one.
                    </div>
                  ) : (
                    draft.config.compartments.map((comp) => {
                      const load = draft.compartmentLoads.find(
                        (c) => c.compartmentId === comp.id
                      );
                      const mass = load?.mass ?? 0;
                      const stRow = calc.stationRows.find(
                        (r) => r.id === `comp-${comp.id}`
                      );
                      const exceeded = comp.maxMass !== null && mass > comp.maxMass;

                      return (
                        <div
                          key={comp.id}
                          className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            exceeded
                              ? 'border-red-300 bg-red-50/40'
                              : 'border-slate-200 bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 truncate">
                              {comp.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                              Arm {formatArmDisplay(comp.arm, aUnit)}
                              {comp.maxMass !== null
                                ? ` · Max ${formatMassDisplay(comp.maxMass, mUnit)}`
                                : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="relative">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={mass}
                                onChange={(e) =>
                                  handleCompartmentMass(comp.id, Number(e.target.value))
                                }
                                aria-label={`${comp.name} load mass`}
                                className="w-26 h-9 px-2.5 pr-9 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums text-right"
                              />
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                                {mUnit}
                              </span>
                            </div>
                            <div className="w-24 text-right font-mono text-[11px] text-slate-500 tabular-nums">
                              {formatMomentDisplay(stRow?.moment ?? null, mUnit, aUnit)}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveCompartment(comp.id)}
                              title={`Remove ${comp.name}`}
                              aria-label={`Remove ${comp.name}`}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  Total Baggage &amp; Cargo
                </span>
                <span className="font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {formatMassDisplay(calc.totalBaggageAndCargoMass, mUnit)} ·{' '}
                  {formatMomentDisplay(calc.totalBaggageAndCargoMoment, mUnit, aUnit)}
                </span>
              </div>
            </section>

            {/* Section 4: Fuel Loading */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Fuel className="h-5 w-5 text-[#1B4275] mt-0.5 shrink-0" />
                    <div>
                      <h2 className="text-base font-semibold text-[#0B1F3A]">
                        4. Fuel Loading
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Take-off Fuel:{' '}
                        <span className="font-mono text-slate-800 font-semibold tabular-nums">
                          {formatMassDisplay(calc.takeoffFuelMass, mUnit)}
                        </span>{' '}
                        ({calc.takeoffFuelVolumeL.toLocaleString('en-US')} L)
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleImportFromFuelCalculator}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#1B4275] hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Sync Fuel Calc
                  </button>
                </div>

                {/* Fuel Density & Planned Trip Burn */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Fuel Density (kg/L)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0.5"
                        max="1.0"
                        step="0.01"
                        value={draft.fuelDensityKgPerL}
                        onChange={(e) =>
                          onChangeDraft({
                            ...draft,
                            fuelDensityKgPerL: Math.max(0.5, Number(e.target.value) || 0.8),
                          })
                        }
                        className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white font-mono text-xs tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeDraft({ ...draft, fuelDensityKgPerL: 0.8 })
                        }
                        className="px-2 h-8 rounded border border-slate-300 bg-white text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        Jet-A1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeDraft({ ...draft, fuelDensityKgPerL: 0.72 })
                        }
                        className="px-2 h-8 rounded border border-slate-300 bg-white text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        100LL
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Planned Trip Fuel Burn ({mUnit})
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={draft.tripFuelBurnMass}
                      onChange={(e) =>
                        onChangeDraft({
                          ...draft,
                          tripFuelBurnMass: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white font-mono text-xs tabular-nums text-right"
                    />
                  </div>
                </div>

                {/* Fuel Tanks */}
                <div className="space-y-2.5">
                  {draft.config.fuelTanks.map((tank) => {
                    const load = draft.fuelTankLoads.find(
                      (t) => t.tankId === tank.id
                    );
                    const mass = load?.mass ?? 0;
                    const stRow = calc.stationRows.find(
                      (r) => r.id === `fuel-${tank.id}`
                    );
                    const exceeded = tank.maxMass !== null && mass > tank.maxMass;

                    return (
                      <div
                        key={tank.id}
                        className={`p-3 rounded-lg border space-y-2 ${
                          exceeded
                            ? 'border-red-300 bg-red-50/40'
                            : 'border-slate-200 bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 truncate">
                              {tank.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                              Arm {formatArmDisplay(tank.arm, aUnit)}
                              {tank.maxMass !== null
                                ? ` · Max ${formatMassDisplay(tank.maxMass, mUnit)}`
                                : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="relative">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={mass}
                                onChange={(e) =>
                                  handleFuelTankMass(tank.id, Number(e.target.value))
                                }
                                aria-label={`${tank.name} fuel mass`}
                                className="w-28 h-9 px-2.5 pr-9 rounded-lg border border-slate-300 bg-white font-mono text-sm tabular-nums text-right"
                              />
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 pointer-events-none">
                                {mUnit}
                              </span>
                            </div>
                            <div className="w-28 text-right font-mono text-[11px] text-slate-500 tabular-nums">
                              {formatMomentDisplay(stRow?.moment ?? null, mUnit, aUnit)}
                            </div>
                          </div>
                        </div>

                        {/* Optional verified fuel moment override */}
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>Verified Fuel Moment Override (optional):</span>
                          <input
                            type="number"
                            step="any"
                            value={load?.customMomentOverride ?? ''}
                            onChange={(e) =>
                              handleFuelTankMomentOverride(tank.id, e.target.value)
                            }
                            placeholder="Auto (Mass × Arm)"
                            className="w-36 h-7 px-2 rounded border border-slate-300 bg-white font-mono text-[11px] tabular-nums text-right"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">
                  Est. Remaining Fuel at Landing
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    calc.landingFuelMass < 0 ? 'text-red-700' : 'text-[#0B1F3A]'
                  }`}
                >
                  {formatMassDisplay(calc.landingFuelMass, mUnit)}
                </span>
              </div>
            </section>
          </div>

          {/* ========================================================== */}
          {/* CALCULATION RESULTS — STARTS WITH PROMINENT ASSESSMENT CARD */}
          {/* ========================================================== */}
          <div className="pt-2 space-y-6">
            <LoadingAssessmentCard assessment={calc.assessment} />

            {/* 4-Column Calculated Mass & CG Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Zero Fuel Mass (ZFM)</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
                  {formatMassDisplay(calc.zfm, mUnit)}
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                  CG {formatArmDisplay(calc.zfmCg, aUnit, calc.zfmMacPct)}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Take-off Mass (TOM)</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
                  {formatMassDisplay(calc.tom, mUnit)}
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                  CG {formatArmDisplay(calc.tomCg, aUnit, calc.tomMacPct)}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Estimated Landing Mass</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
                  {formatMassDisplay(calc.lm, mUnit)}
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                  CG {formatArmDisplay(calc.lmCg, aUnit, calc.lmMacPct)}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500">Total Take-off Moment</div>
                <div className="mt-1 font-mono text-xl font-bold text-[#0B1F3A] tabular-nums">
                  {formatMomentDisplay(calc.tomMoment, mUnit, aUnit)}
                </div>
                <div className="mt-1 text-xs font-mono text-slate-500 tabular-nums">
                  Payload {formatMassDisplay(calc.totalPayloadMass, mUnit)}
                </div>
              </div>
            </div>

            {/* Interactive Centre of Gravity Envelope Chart */}
            <CgEnvelopeChart config={draft.config} calc={calc} />

            {/* Longitudinal Diagram, Passenger Layout, Compartment Breakdown, Summary Table */}
            <AircraftLoadingVisuals record={draft} calc={calc} />

            {/* Dispatch Remarks Box */}
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <label
                htmlFor="mb-remarks"
                className="block text-sm font-semibold text-[#0B1F3A] mb-1.5"
              >
                Loadsheet Remarks &amp; Special Instructions
              </label>
              <textarea
                id="mb-remarks"
                rows={2}
                value={draft.remarks}
                onChange={(e) => onChangeDraft({ ...draft, remarks: e.target.value })}
                placeholder="Optional notes on special cargo, seating restrictions, ballast, or weighing report date..."
                className="w-full p-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
              />
            </section>
          </div>
        </div>
      ) : (
        /* SAVED MASS & BALANCE RECORDS TAB */
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Saved Mass &amp; Balance Calculations
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Retrieve, edit, export PDF loadsheets, or delete saved calculations
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search flight, reg, aircraft..."
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1B4275]"
              />
            </div>
          </div>

          {filteredSaved.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800">
                {savedRecords.length === 0
                  ? 'No saved Mass & Balance records yet'
                  : 'No saved records match your search'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Complete a calculation in the Calculator tab and click &ldquo;Save Calculation&rdquo; to store it here.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('calculator')}
                className="mt-4 px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-medium hover:bg-[#122E54] cursor-pointer"
              >
                Open Calculator
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Flight / Route</th>
                    <th className="py-3 px-4">Aircraft &amp; Reg</th>
                    <th className="py-3 px-4 text-right">TOM</th>
                    <th className="py-3 px-4 text-right">Take-off CG</th>
                    <th className="py-3 px-4">Assessment</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredSaved.map((rec) => {
                    const recCalc = calculateMassAndBalance(rec);
                    const outcomeColor =
                      recCalc.assessment.outcome === 'pass'
                        ? 'text-emerald-700 font-semibold'
                        : recCalc.assessment.outcome === 'review-required'
                          ? 'text-amber-700 font-semibold'
                          : recCalc.assessment.outcome === 'over-limit'
                            ? 'text-red-700 font-semibold'
                            : 'text-slate-600 font-semibold';

                    return (
                      <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-6 whitespace-nowrap">
                          <div className="font-mono font-semibold text-[#0B1F3A]">
                            {rec.flightId || 'Unassigned'}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {rec.departureIcao || '—'} → {rec.destinationIcao || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="text-slate-800 font-medium">
                            {rec.config.aircraftType}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {rec.config.registration || 'No registration'}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {formatMassDisplay(recCalc.tom, rec.config.massUnit)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatArmDisplay(
                            recCalc.tomCg,
                            rec.config.armUnit,
                            recCalc.tomMacPct
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`text-xs ${outcomeColor}`}>
                            {recCalc.assessment.label}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                onSelectEditRecord(rec);
                                setSubTab('calculator');
                              }}
                              className="text-xs font-medium text-[#1B4275] hover:text-[#0B1F3A] cursor-pointer"
                            >
                              Open / Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => exportMassBalancePdf(rec, recCalc)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(rec)}
                              className="text-xs font-medium text-red-600 hover:text-red-800 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion of Mass and Balance record"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-base font-semibold text-[#0B1F3A]">
              Delete Saved Loading Calculation?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Remove saved Mass &amp; Balance record for{' '}
              <span className="font-mono font-semibold text-slate-900">
                {pendingDelete.flightId || pendingDelete.config.registration || pendingDelete.config.aircraftType}
              </span>
              ? This action cannot be undone.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteRecord(pendingDelete.id);
                  setPendingDelete(null);
                  showNotice('Deleted saved Mass & Balance calculation.');
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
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
