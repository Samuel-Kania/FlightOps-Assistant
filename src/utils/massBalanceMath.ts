import {
  AircraftMassBalanceConfig,
  AssessmentDetailItem,
  AssessmentOutcome,
  CgEnvelopePoint,
  CgLimitBounds,
  MassBalanceCalculationResult,
  MassBalanceRecord,
  MassUnit,
  ParameterStatus,
  StationCalculationRow,
} from '../types/massBalance';

const KG_PER_LB = 0.45359237;
const M_PER_IN = 0.0254;

function roundTo(val: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function convertMass(value: number, from: MassUnit, to: MassUnit): number {
  if (from === to) return value;
  return from === 'lbs' ? value * KG_PER_LB : value / KG_PER_LB;
}

export function convertArm(value: number, from: 'm' | 'in', to: 'm' | 'in'): number {
  if (from === to) return value;
  return from === 'in' ? value * M_PER_IN : value / M_PER_IN;
}

/**
 * Converts a MassBalanceRecord cleanly between Metric (kg, m) and Imperial (lbs, in).
 */
export function convertRecordUnitSystem(
  record: MassBalanceRecord,
  targetMassUnit: MassUnit,
  targetArmUnit: 'm' | 'in'
): MassBalanceRecord {
  const { config } = record;
  const fromM = config.massUnit;
  const fromA = config.armUnit;
  if (fromM === targetMassUnit && fromA === targetArmUnit) return record;

  const cvM = (v: number | null) =>
    v === null ? null : roundTo(convertMass(v, fromM, targetMassUnit), 1);
  const cvA = (v: number | null) =>
    v === null ? null : roundTo(convertArm(v, fromA, targetArmUnit), 3);

  const nextConfig: AircraftMassBalanceConfig = {
    ...config,
    massUnit: targetMassUnit,
    armUnit: targetArmUnit,
    bem: cvM(config.bem),
    bemArm: cvA(config.bemArm),
    bemMomentOverride: null,
    lemac: cvA(config.lemac),
    macLength: cvA(config.macLength),
    indexDatum: cvA(config.indexDatum),
    mzfm: cvM(config.mzfm),
    mtom: cvM(config.mtom),
    mlm: cvM(config.mlm),
    cgEnvelope: config.cgEnvelope.map((pt) => ({
      ...pt,
      mass: roundTo(convertMass(pt.mass, fromM, targetMassUnit), 1),
      fwdLimit: roundTo(convertArm(pt.fwdLimit, fromA, targetArmUnit), 3),
      aftLimit: roundTo(convertArm(pt.aftLimit, fromA, targetArmUnit), 3),
    })),
    passengerZones: config.passengerZones.map((z) => ({
      ...z,
      arm: cvA(z.arm),
      maxMass: cvM(z.maxMass),
    })),
    compartments: config.compartments.map((c) => ({
      ...c,
      arm: cvA(c.arm),
      maxMass: cvM(c.maxMass),
    })),
    combinedRestrictions: config.combinedRestrictions.map((r) => ({
      ...r,
      maxCombinedMass: roundTo(convertMass(r.maxCombinedMass, fromM, targetMassUnit), 1),
    })),
    fuelTanks: config.fuelTanks.map((t) => ({
      ...t,
      arm: cvA(t.arm),
      maxMass: cvM(t.maxMass),
    })),
  };

  return {
    ...record,
    config: nextConfig,
    standardPassengerMasses: {
      adult: roundTo(convertMass(record.standardPassengerMasses.adult, fromM, targetMassUnit), 1),
      child: roundTo(convertMass(record.standardPassengerMasses.child, fromM, targetMassUnit), 1),
      infant: roundTo(convertMass(record.standardPassengerMasses.infant, fromM, targetMassUnit), 1),
    },
    passengerLoads: record.passengerLoads.map((p) => ({
      ...p,
      individualMasses: p.individualMasses.map((w) =>
        roundTo(convertMass(w, fromM, targetMassUnit), 1)
      ),
    })),
    compartmentLoads: record.compartmentLoads.map((c) => ({
      ...c,
      mass: roundTo(convertMass(c.mass, fromM, targetMassUnit), 1),
    })),
    fuelTankLoads: record.fuelTankLoads.map((t) => ({
      ...t,
      mass: roundTo(convertMass(t.mass, fromM, targetMassUnit), 1),
      customMomentOverride: null,
    })),
    tripFuelBurnMass: roundTo(convertMass(record.tripFuelBurnMass, fromM, targetMassUnit), 1),
  };
}

/**
 * Interpolates forward and aft CG envelope limits at a given aircraft mass.
 */
export function interpolateCgBounds(
  envelope: CgEnvelopePoint[],
  mass: number
): CgLimitBounds | null {
  const validPts = envelope
    .filter(
      (p) =>
        Number.isFinite(p.mass) &&
        Number.isFinite(p.fwdLimit) &&
        Number.isFinite(p.aftLimit) &&
        p.mass > 0 &&
        p.aftLimit > p.fwdLimit
    )
    .sort((a, b) => a.mass - b.mass);

  if (validPts.length < 2) return null;

  const first = validPts[0];
  const last = validPts[validPts.length - 1];

  if (mass <= first.mass) {
    return { fwd: first.fwdLimit, aft: first.aftLimit };
  }
  if (mass >= last.mass) {
    return { fwd: last.fwdLimit, aft: last.aftLimit };
  }

  for (let i = 0; i < validPts.length - 1; i++) {
    const p1 = validPts[i];
    const p2 = validPts[i + 1];
    if (mass >= p1.mass && mass <= p2.mass) {
      const span = p2.mass - p1.mass;
      if (span <= 0) {
        return { fwd: p2.fwdLimit, aft: p2.aftLimit };
      }
      const t = (mass - p1.mass) / span;
      return {
        fwd: roundTo(p1.fwdLimit + (p2.fwdLimit - p1.fwdLimit) * t, 3),
        aft: roundTo(p1.aftLimit + (p2.aftLimit - p1.aftLimit) * t, 3),
      };
    }
  }

  return null;
}

export function computeMacPercent(
  cgArm: number | null,
  lemac: number | null,
  macLength: number | null
): number | null {
  if (cgArm === null || lemac === null || macLength === null || macLength <= 0) {
    return null;
  }
  return roundTo(((cgArm - lemac) / macLength) * 100, 2);
}

export function computeIndexDelta(
  mass: number,
  arm: number | null,
  indexDatum: number | null,
  indexConstant: number | null
): number | null {
  if (
    arm === null ||
    indexDatum === null ||
    indexConstant === null ||
    indexConstant === 0
  ) {
    return null;
  }
  return roundTo((mass * (arm - indexDatum)) / indexConstant, 2);
}

export function formatMassDisplay(value: number | null, unit: MassUnit): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${unit}`;
}

export function formatArmDisplay(
  value: number | null,
  armUnit: 'm' | 'in',
  macPct?: number | null
): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const base = `${value.toFixed(armUnit === 'm' ? 3 : 2)} ${armUnit}`;
  if (macPct !== undefined && macPct !== null && Number.isFinite(macPct)) {
    return `${base} (${macPct.toFixed(1)}% MAC)`;
  }
  return base;
}

export function formatMomentDisplay(
  value: number | null,
  massUnit: MassUnit,
  armUnit: 'm' | 'in'
): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const unitLabel = `${massUnit}·${armUnit}`;
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${unitLabel}`;
}

export function formatUtilisationPercent(value: number, limit: number): string {
  if (!Number.isFinite(value) || !Number.isFinite(limit) || limit <= 0) return '—';
  const pct = (value / limit) * 100;
  return `${pct.toFixed(1)}%`;
}

export function calculateMassAndBalance(
  record: MassBalanceRecord
): MassBalanceCalculationResult {
  const { config } = record;
  const mUnit = config.massUnit;
  const aUnit = config.armUnit;
  const useIndex =
    config.calculationMethod === 'index-mac' &&
    config.indexDatum !== null &&
    config.indexConstant !== null &&
    config.indexConstant !== 0;

  const stationRows: StationCalculationRow[] = [];
  const missingItems: string[] = [];

  // 1. Basic Empty Mass
  const hasBem = config.bem !== null && config.bem > 0;
  let bemMoment: number | null = null;
  if (hasBem && config.bem !== null) {
    if (config.bemMomentOverride !== null && Number.isFinite(config.bemMomentOverride)) {
      bemMoment = config.bemMomentOverride;
    } else if (config.bemArm !== null && Number.isFinite(config.bemArm)) {
      bemMoment = config.bem * config.bemArm;
    }
    const effectiveBemArm =
      config.bemArm !== null
        ? config.bemArm
        : bemMoment !== null && config.bem > 0
          ? bemMoment / config.bem
          : null;

    stationRows.push({
      id: 'bem',
      group: 'bem',
      name: 'Basic Empty Mass (BEM)',
      detail: config.registration ? `Reg ${config.registration}` : 'Empty aircraft',
      mass: config.bem,
      arm: effectiveBemArm,
      moment: bemMoment,
      indexDelta: config.bemIndex,
      maxLimit: null,
    });
  } else {
    missingItems.push('Basic Empty Mass (BEM)');
  }

  if (hasBem && bemMoment === null) {
    missingItems.push('Basic Empty Mass Arm or Moment');
  }

  // 2. Passengers by Zone
  let totalAdults = 0;
  let totalChildren = 0;
  let totalInfants = 0;
  let totalOccupiedSeats = 0;
  let totalPassengerMass = 0;
  let totalPassengerMoment: number | null = 0;
  let passengerArmMissing = false;

  const zoneSeatExceeded: Array<{ name: string; occupied: number; maxSeats: number }> = [];
  const zoneMassExceeded: Array<{ name: string; mass: number; maxMass: number }> = [];

  for (const zone of config.passengerZones) {
    const load = record.passengerLoads.find((p) => p.zoneId === zone.id) ?? {
      zoneId: zone.id,
      adults: 0,
      children: 0,
      infants: 0,
      individualMasses: [],
    };

    const adults = Math.max(0, Math.floor(load.adults || 0));
    const children = Math.max(0, Math.floor(load.children || 0));
    const infants = Math.max(0, Math.floor(load.infants || 0));
    const occupiedSeats = adults + children;

    let zoneMass = 0;
    if (record.passengerMassMode === 'individual') {
      const individualCount = load.individualMasses.length;
      zoneMass = load.individualMasses.reduce(
        (sum, w) => sum + (Number.isFinite(w) && w > 0 ? w : 0),
        0
      );
      if (infants > 0 && individualCount === occupiedSeats) {
        zoneMass += infants * Math.max(0, record.standardPassengerMasses.infant || 0);
      }
    } else {
      zoneMass =
        adults * Math.max(0, record.standardPassengerMasses.adult || 0) +
        children * Math.max(0, record.standardPassengerMasses.child || 0) +
        infants * Math.max(0, record.standardPassengerMasses.infant || 0);
    }

    zoneMass = roundTo(zoneMass, 1);

    totalAdults += adults;
    totalChildren += children;
    totalInfants += infants;
    totalOccupiedSeats += occupiedSeats;
    totalPassengerMass += zoneMass;

    if (occupiedSeats > zone.maxSeats) {
      zoneSeatExceeded.push({ name: zone.name, occupied: occupiedSeats, maxSeats: zone.maxSeats });
    }
    if (zone.maxMass !== null && zoneMass > zone.maxMass) {
      zoneMassExceeded.push({ name: zone.name, mass: zoneMass, maxMass: zone.maxMass });
    }

    let zoneMoment: number | null = null;
    if (zoneMass > 0) {
      if (zone.arm !== null && Number.isFinite(zone.arm)) {
        zoneMoment = zoneMass * zone.arm;
        if (totalPassengerMoment !== null) {
          totalPassengerMoment += zoneMoment;
        }
      } else {
        passengerArmMissing = true;
        totalPassengerMoment = null;
      }
    }

    const detailParts: string[] = [];
    if (adults > 0) detailParts.push(`${adults}A`);
    if (children > 0) detailParts.push(`${children}C`);
    if (infants > 0) detailParts.push(`${infants}I`);

    stationRows.push({
      id: `pax-${zone.id}`,
      group: 'passenger',
      name: zone.name,
      detail: detailParts.length > 0 ? detailParts.join(' · ') : 'No passengers',
      mass: zoneMass,
      arm: zone.arm,
      moment: zoneMoment,
      indexDelta: useIndex
        ? computeIndexDelta(zoneMass, zone.arm, config.indexDatum, config.indexConstant)
        : null,
      maxLimit: zone.maxMass,
    });
  }

  if (passengerArmMissing) {
    missingItems.push('Verified station arm for one or more loaded passenger zones');
  }

  // 3. Baggage & Cargo Compartments
  let totalBaggageMass = 0;
  let totalBaggageMoment: number | null = 0;
  let totalCargoMass = 0;
  let totalCargoMoment: number | null = 0;
  let totalOtherCargoMass = 0;
  let totalBaggageAndCargoMass = 0;
  let totalBaggageAndCargoMoment: number | null = 0;
  let compartmentArmMissing = false;

  const compartmentStatusList: Array<{
    id: string;
    name: string;
    mass: number;
    maxMass: number | null;
  }> = [];

  for (const comp of config.compartments) {
    const load = record.compartmentLoads.find((c) => c.compartmentId === comp.id);
    const compMass = roundTo(Math.max(0, load?.mass || 0), 1);

    const isBaggage =
      comp.category === 'forward-baggage' || comp.category === 'aft-baggage';
    const isCargo = comp.category === 'cargo';

    if (isBaggage) {
      totalBaggageMass += compMass;
    } else if (isCargo) {
      totalCargoMass += compMass;
    } else {
      totalOtherCargoMass += compMass;
    }
    totalBaggageAndCargoMass += compMass;

    let compMoment: number | null = null;
    if (compMass > 0) {
      if (comp.arm !== null && Number.isFinite(comp.arm)) {
        compMoment = compMass * comp.arm;
        if (totalBaggageAndCargoMoment !== null) {
          totalBaggageAndCargoMoment += compMoment;
        }
        if (isBaggage && totalBaggageMoment !== null) {
          totalBaggageMoment += compMoment;
        }
        if (isCargo && totalCargoMoment !== null) {
          totalCargoMoment += compMoment;
        }
      } else {
        compartmentArmMissing = true;
        totalBaggageAndCargoMoment = null;
        if (isBaggage) totalBaggageMoment = null;
        if (isCargo) totalCargoMoment = null;
      }
    }

    compartmentStatusList.push({
      id: comp.id,
      name: comp.name,
      mass: compMass,
      maxMass: comp.maxMass,
    });

    stationRows.push({
      id: `comp-${comp.id}`,
      group: isBaggage ? 'baggage' : isCargo ? 'cargo' : 'other',
      name: comp.name,
      detail:
        comp.maxMass !== null ? `Limit ${formatMassDisplay(comp.maxMass, mUnit)}` : 'Limit unavailable',
      mass: compMass,
      arm: comp.arm,
      moment: compMoment,
      indexDelta: useIndex
        ? computeIndexDelta(compMass, comp.arm, config.indexDatum, config.indexConstant)
        : null,
      maxLimit: comp.maxMass,
    });
  }

  if (compartmentArmMissing) {
    missingItems.push('Verified station arm for one or more loaded baggage/cargo compartments');
  }

  totalPassengerMass = roundTo(totalPassengerMass, 1);
  totalBaggageMass = roundTo(totalBaggageMass, 1);
  totalCargoMass = roundTo(totalCargoMass, 1);
  totalOtherCargoMass = roundTo(totalOtherCargoMass, 1);
  totalBaggageAndCargoMass = roundTo(totalBaggageAndCargoMass, 1);

  const totalPayloadMass = roundTo(totalPassengerMass + totalBaggageAndCargoMass, 1);

  // 4. Zero Fuel Mass (ZFM)
  const zfm = hasBem && config.bem !== null ? roundTo(config.bem + totalPayloadMass, 1) : null;
  const zfmMoment =
    bemMoment !== null &&
    totalPassengerMoment !== null &&
    totalBaggageAndCargoMoment !== null
      ? roundTo(bemMoment + totalPassengerMoment + totalBaggageAndCargoMoment, 1)
      : null;
  const zfmCg = zfm !== null && zfm > 0 && zfmMoment !== null ? roundTo(zfmMoment / zfm, 3) : null;
  const zfmMacPct = computeMacPercent(zfmCg, config.lemac, config.macLength);
  const zfmCgBounds = zfm !== null ? interpolateCgBounds(config.cgEnvelope, zfm) : null;

  // 5. Fuel Loading (Tanks)
  let takeoffFuelMass = 0;
  let takeoffFuelMoment: number | null = 0;
  let fuelArmMissing = false;
  const tankStatusList: Array<{ id: string; name: string; mass: number; maxMass: number | null }> = [];

  for (const tank of config.fuelTanks) {
    const load = record.fuelTankLoads.find((t) => t.tankId === tank.id);
    const tankMass = roundTo(Math.max(0, load?.mass || 0), 1);
    takeoffFuelMass += tankMass;

    let tankMoment: number | null = null;
    if (tankMass > 0) {
      if (
        load?.customMomentOverride !== null &&
        load?.customMomentOverride !== undefined &&
        Number.isFinite(load.customMomentOverride)
      ) {
        tankMoment = load.customMomentOverride;
        if (takeoffFuelMoment !== null) takeoffFuelMoment += tankMoment;
      } else if (tank.arm !== null && Number.isFinite(tank.arm)) {
        tankMoment = tankMass * tank.arm;
        if (takeoffFuelMoment !== null) takeoffFuelMoment += tankMoment;
      } else {
        fuelArmMissing = true;
        takeoffFuelMoment = null;
      }
    }

    tankStatusList.push({
      id: tank.id,
      name: tank.name,
      mass: tankMass,
      maxMass: tank.maxMass,
    });

    stationRows.push({
      id: `fuel-${tank.id}`,
      group: 'fuel',
      name: tank.name,
      detail:
        tank.maxMass !== null ? `Tank max ${formatMassDisplay(tank.maxMass, mUnit)}` : 'Fuel tank',
      mass: tankMass,
      arm: tank.arm,
      moment: tankMoment,
      indexDelta: useIndex
        ? computeIndexDelta(tankMass, tank.arm, config.indexDatum, config.indexConstant)
        : null,
      maxLimit: tank.maxMass,
    });
  }

  if (fuelArmMissing) {
    missingItems.push('Verified fuel tank arm or fuel moment');
  }

  takeoffFuelMass = roundTo(takeoffFuelMass, 1);
  const density =
    Number.isFinite(record.fuelDensityKgPerL) && record.fuelDensityKgPerL > 0
      ? record.fuelDensityKgPerL
      : 0.8;
  const takeoffFuelKg = convertMass(takeoffFuelMass, mUnit, 'kg');
  const takeoffFuelVolumeL = roundTo(takeoffFuelKg / density, 1);

  // 6. Take-off Mass (TOM)
  const tom = zfm !== null ? roundTo(zfm + takeoffFuelMass, 1) : null;
  const tomMoment =
    zfmMoment !== null && takeoffFuelMoment !== null
      ? roundTo(zfmMoment + takeoffFuelMoment, 1)
      : null;
  const tomCg = tom !== null && tom > 0 && tomMoment !== null ? roundTo(tomMoment / tom, 3) : null;
  const tomMacPct = computeMacPercent(tomCg, config.lemac, config.macLength);
  const tomCgBounds = tom !== null ? interpolateCgBounds(config.cgEnvelope, tom) : null;

  // 7. Estimated Landing Mass (LM)
  const tripFuelBurnMass = roundTo(Math.max(0, record.tripFuelBurnMass || 0), 1);
  const landingFuelMass = roundTo(takeoffFuelMass - tripFuelBurnMass, 1);
  const lm = tom !== null ? roundTo(tom - tripFuelBurnMass, 1) : null;

  // Proportional fuel burn moment using effective fuel CG arm
  let tripFuelBurnMoment: number | null = null;
  if (tripFuelBurnMass === 0) {
    tripFuelBurnMoment = 0;
  } else if (takeoffFuelMass > 0 && takeoffFuelMoment !== null) {
    const effectiveFuelArm = takeoffFuelMoment / takeoffFuelMass;
    tripFuelBurnMoment = tripFuelBurnMass * effectiveFuelArm;
  } else if (config.fuelTanks[0]?.arm !== null && config.fuelTanks[0]?.arm !== undefined) {
    tripFuelBurnMoment = tripFuelBurnMass * config.fuelTanks[0].arm;
  }

  const lmMoment =
    tomMoment !== null && tripFuelBurnMoment !== null
      ? roundTo(tomMoment - tripFuelBurnMoment, 1)
      : null;
  const lmCg = lm !== null && lm > 0 && lmMoment !== null ? roundTo(lmMoment / lm, 3) : null;
  const lmMacPct = computeMacPercent(lmCg, config.lemac, config.macLength);
  const lmCgBounds = lm !== null ? interpolateCgBounds(config.cgEnvelope, lm) : null;

  // Index totals if Index method is configured
  const zfmIndex =
    useIndex && config.bemIndex !== null
      ? roundTo(
          config.bemIndex +
            stationRows
              .filter((r) => r.group !== 'bem' && r.group !== 'fuel')
              .reduce((acc, r) => acc + (r.indexDelta ?? 0), 0),
          2
        )
      : null;
  const tomIndex =
    zfmIndex !== null
      ? roundTo(
          zfmIndex +
            stationRows
              .filter((r) => r.group === 'fuel')
              .reduce((acc, r) => acc + (r.indexDelta ?? 0), 0),
          2
        )
      : null;
  const lmIndex =
    tomIndex !== null &&
    config.indexDatum !== null &&
    config.indexConstant !== null &&
    config.indexConstant !== 0 &&
    takeoffFuelMass > 0 &&
    takeoffFuelMoment !== null
      ? roundTo(
          tomIndex -
            (tripFuelBurnMass * (takeoffFuelMoment / takeoffFuelMass - config.indexDatum)) /
              config.indexConstant,
          2
        )
      : null;

  // Check mandatory aircraft-specific configuration completeness
  if (config.mtom === null || config.mtom <= 0) {
    missingItems.push('Maximum Take-off Mass (MTOM)');
  }
  if (config.mlm === null || config.mlm <= 0) {
    missingItems.push('Maximum Landing Mass (MLM)');
  }
  const mzfmApplicable =
    config.calculationMethod === 'index-mac' ||
    (config.mzfm !== null && config.mzfm > 0);
  if (mzfmApplicable && (config.mzfm === null || config.mzfm <= 0)) {
    missingItems.push('Maximum Zero Fuel Mass (MZFM)');
  }

  const validEnvelopeCount = config.cgEnvelope.filter(
    (p) => p.mass > 0 && p.aftLimit > p.fwdLimit
  ).length;
  if (validEnvelopeCount < 2) {
    missingItems.push('Verified CG Envelope (minimum 2 mass/CG limit breakpoints)');
  }

  // 8. Independent Parameter Assessments
  const details: AssessmentDetailItem[] = [];
  const recommendations: string[] = [];

  let anyOverLimit = false;
  let anyInsufficientData = missingItems.length > 0;
  let anyReviewRequired = false;

  // BEM independent check
  const bemStatus: ParameterStatus =
    !hasBem || bemMoment === null
      ? 'insufficient-data'
      : config.isVerified
        ? 'within-limit'
        : 'review-required';
  if (bemStatus === 'insufficient-data') anyInsufficientData = true;
  if (bemStatus === 'review-required') anyReviewRequired = true;

  details.push({
    id: 'param-bem',
    parameter: 'Basic Empty Mass (BEM)',
    calculatedDisplay: formatMassDisplay(config.bem, mUnit),
    limitDisplay: !hasBem || bemMoment === null
      ? 'Weighing report required'
      : config.isVerified
        ? 'Verified weighing report'
        : 'Pending W&B verification',
    marginDisplay:
      config.bemArm !== null ? `Arm ${formatArmDisplay(config.bemArm, aUnit)}` : 'Arm unavailable',
    utilisationDisplay: '—',
    status: bemStatus,
  });

  // Independent Mass Limit evaluator:
  // Remaining Margin = Maximum Permitted Mass - Calculated Mass
  // Mass Utilisation = (Calculated Mass / Maximum Permitted Mass) × 100
  // Positive or zero remaining margin is ALWAYS WITHIN LIMIT (never REVIEW REQUIRED).
  const evaluateMassLimit = (
    id: string,
    label: string,
    value: number | null,
    limit: number | null
  ) => {
    if (value === null || limit === null || limit <= 0) {
      anyInsufficientData = true;
      details.push({
        id,
        parameter: label,
        calculatedDisplay: formatMassDisplay(value, mUnit),
        limitDisplay:
          limit !== null && limit > 0
            ? `Max ${formatMassDisplay(limit, mUnit)}`
            : 'Unavailable',
        marginDisplay: '—',
        utilisationDisplay: '—',
        status: 'insufficient-data',
        note: 'Cannot be verified without aircraft-specific mass and limit data.',
      });
      return;
    }

    const margin = roundTo(limit - value, 1);
    const utilisationDisplay = formatUtilisationPercent(value, limit);

    let status: ParameterStatus = 'within-limit';
    if (margin < 0) {
      status = 'over-limit';
      anyOverLimit = true;
      recommendations.push(
        `${label} (${formatMassDisplay(value, mUnit)}) exceeds the maximum permitted mass (${formatMassDisplay(limit, mUnit)}) by ${formatMassDisplay(Math.abs(margin), mUnit)} (${utilisationDisplay} utilisation).`
      );
    }

    details.push({
      id,
      parameter: label,
      calculatedDisplay: formatMassDisplay(value, mUnit),
      limitDisplay: `Max ${formatMassDisplay(limit, mUnit)}`,
      marginDisplay:
        margin >= 0
          ? `+${formatMassDisplay(margin, mUnit)}`
          : `−${formatMassDisplay(Math.abs(margin), mUnit)}`,
      utilisationDisplay,
      status,
    });
  };

  // Evaluate Zero Fuel Mass (where applicable), Take-off Mass, and Landing Mass independently
  if (mzfmApplicable) {
    evaluateMassLimit('param-zfm', 'Zero Fuel Mass (ZFM)', zfm, config.mzfm);
  }
  evaluateMassLimit('param-tom', 'Take-off Mass (TOM)', tom, config.mtom);
  evaluateMassLimit('param-lm', 'Estimated Landing Mass (LM)', lm, config.mlm);

  // Independent CG envelope evaluator
  const evaluateCgPoint = (
    id: string,
    label: string,
    cgVal: number | null,
    macPct: number | null,
    bounds: CgLimitBounds | null,
    massVal: number | null
  ) => {
    if (cgVal === null || bounds === null || massVal === null) {
      anyInsufficientData = true;
      details.push({
        id,
        parameter: label,
        calculatedDisplay: formatArmDisplay(cgVal, aUnit, macPct),
        limitDisplay: 'CG envelope unavailable',
        marginDisplay: '—',
        utilisationDisplay: '—',
        status: 'insufficient-data',
        note: 'Cannot be verified without verified station arms and CG envelope limits.',
      });
      return;
    }

    const fwdMargin = roundTo(cgVal - bounds.fwd, 3);
    const aftMargin = roundTo(bounds.aft - cgVal, 3);
    const minMargin = Math.min(fwdMargin, aftMargin);

    let status: ParameterStatus = 'within-limit';
    let marginDisplay = '';

    if (fwdMargin < 0) {
      status = 'over-limit';
      anyOverLimit = true;
      marginDisplay = `Fwd by ${Math.abs(fwdMargin).toFixed(aUnit === 'm' ? 3 : 2)} ${aUnit}`;
      recommendations.push(
        `${label} (${formatArmDisplay(cgVal, aUnit, macPct)}) is forward of the approved CG limit (${formatArmDisplay(bounds.fwd, aUnit)}) at ${formatMassDisplay(massVal, mUnit)}.`
      );
    } else if (aftMargin < 0) {
      status = 'over-limit';
      anyOverLimit = true;
      marginDisplay = `Aft by ${Math.abs(aftMargin).toFixed(aUnit === 'm' ? 3 : 2)} ${aUnit}`;
      recommendations.push(
        `${label} (${formatArmDisplay(cgVal, aUnit, macPct)}) is aft of the approved CG limit (${formatArmDisplay(bounds.aft, aUnit)}) at ${formatMassDisplay(massVal, mUnit)}.`
      );
    } else {
      const closestEdge = fwdMargin <= aftMargin ? 'from fwd' : 'from aft';
      marginDisplay = `+${minMargin.toFixed(aUnit === 'm' ? 3 : 2)} ${aUnit} ${closestEdge}`;
    }

    details.push({
      id,
      parameter: label,
      calculatedDisplay: formatArmDisplay(cgVal, aUnit, macPct),
      limitDisplay: `${bounds.fwd.toFixed(aUnit === 'm' ? 3 : 2)} – ${bounds.aft.toFixed(aUnit === 'm' ? 3 : 2)} ${aUnit}`,
      marginDisplay,
      utilisationDisplay: '—',
      status,
    });
  };

  evaluateCgPoint('param-cg-zfm', 'Zero Fuel CG', zfmCg, zfmMacPct, zfmCgBounds, zfm);
  evaluateCgPoint('param-cg-tom', 'Take-off CG', tomCg, tomMacPct, tomCgBounds, tom);
  evaluateCgPoint('param-cg-lm', 'Landing CG', lmCg, lmMacPct, lmCgBounds, lm);

  // Compartment individual limits
  for (const comp of compartmentStatusList) {
    if (comp.maxMass !== null && comp.maxMass > 0) {
      const margin = roundTo(comp.maxMass - comp.mass, 1);
      const utilisationDisplay = formatUtilisationPercent(comp.mass, comp.maxMass);
      let status: ParameterStatus = 'within-limit';
      if (margin < 0) {
        status = 'over-limit';
        anyOverLimit = true;
        recommendations.push(
          `${comp.name} load (${formatMassDisplay(comp.mass, mUnit)}) exceeds its maximum compartment limit (${formatMassDisplay(comp.maxMass, mUnit)}) by ${formatMassDisplay(Math.abs(margin), mUnit)}.`
        );
      }

      details.push({
        id: `param-comp-${comp.id}`,
        parameter: comp.name,
        calculatedDisplay: formatMassDisplay(comp.mass, mUnit),
        limitDisplay: `Max ${formatMassDisplay(comp.maxMass, mUnit)}`,
        marginDisplay:
          margin >= 0
            ? `+${formatMassDisplay(margin, mUnit)}`
            : `−${formatMassDisplay(Math.abs(margin), mUnit)}`,
        utilisationDisplay,
        status,
      });
    } else if (comp.mass > 0) {
      anyInsufficientData = true;
      details.push({
        id: `param-comp-${comp.id}`,
        parameter: comp.name,
        calculatedDisplay: formatMassDisplay(comp.mass, mUnit),
        limitDisplay: 'Limit unavailable',
        marginDisplay: '—',
        utilisationDisplay: '—',
        status: 'insufficient-data',
        note: 'Compartment limit not configured; load cannot be verified.',
      });
    }
  }

  // Combined compartment restrictions (e.g., C172S Baggage 1 + 2 <= 120 lbs)
  for (const restriction of config.combinedRestrictions) {
    const combinedMass = roundTo(
      restriction.compartmentIds.reduce((sum, cid) => {
        const found = compartmentStatusList.find((c) => c.id === cid);
        return sum + (found?.mass ?? 0);
      }, 0),
      1
    );
    const margin = roundTo(restriction.maxCombinedMass - combinedMass, 1);
    const utilisationDisplay = formatUtilisationPercent(
      combinedMass,
      restriction.maxCombinedMass
    );
    let status: ParameterStatus = 'within-limit';
    if (margin < 0) {
      status = 'over-limit';
      anyOverLimit = true;
      recommendations.push(
        `${restriction.label} (${formatMassDisplay(combinedMass, mUnit)}) exceeds the combined limit (${formatMassDisplay(restriction.maxCombinedMass, mUnit)}) by ${formatMassDisplay(Math.abs(margin), mUnit)}.`
      );
    }

    details.push({
      id: `param-comb-${restriction.id}`,
      parameter: restriction.label,
      calculatedDisplay: formatMassDisplay(combinedMass, mUnit),
      limitDisplay: `Max ${formatMassDisplay(restriction.maxCombinedMass, mUnit)}`,
      marginDisplay:
        margin >= 0
          ? `+${formatMassDisplay(margin, mUnit)}`
          : `−${formatMassDisplay(Math.abs(margin), mUnit)}`,
      utilisationDisplay,
      status,
    });
  }

  // Fuel tank limits
  for (const tank of tankStatusList) {
    if (tank.maxMass !== null && tank.maxMass > 0) {
      const margin = roundTo(tank.maxMass - tank.mass, 1);
      const utilisationDisplay = formatUtilisationPercent(tank.mass, tank.maxMass);
      let status: ParameterStatus = 'within-limit';
      if (margin < 0) {
        status = 'over-limit';
        anyOverLimit = true;
        recommendations.push(
          `${tank.name} fuel load (${formatMassDisplay(tank.mass, mUnit)}) exceeds maximum tank capacity (${formatMassDisplay(tank.maxMass, mUnit)}).`
        );
      }
      details.push({
        id: `param-tank-${tank.id}`,
        parameter: tank.name,
        calculatedDisplay: formatMassDisplay(tank.mass, mUnit),
        limitDisplay: `Max ${formatMassDisplay(tank.maxMass, mUnit)}`,
        marginDisplay:
          margin >= 0
            ? `+${formatMassDisplay(margin, mUnit)}`
            : `−${formatMassDisplay(Math.abs(margin), mUnit)}`,
        utilisationDisplay,
        status,
      });
    } else if (tank.mass > 0) {
      anyInsufficientData = true;
      details.push({
        id: `param-tank-${tank.id}`,
        parameter: tank.name,
        calculatedDisplay: formatMassDisplay(tank.mass, mUnit),
        limitDisplay: 'Tank limit unavailable',
        marginDisplay: '—',
        utilisationDisplay: '—',
        status: 'insufficient-data',
      });
    }
  }

  // Seat capacity & zone structural mass restrictions
  for (const exc of zoneSeatExceeded) {
    anyOverLimit = true;
    recommendations.push(
      `${exc.name} has ${exc.occupied} seated occupants, exceeding the configured seat capacity (${exc.maxSeats} seats).`
    );
    details.push({
      id: `param-seats-${exc.name}`,
      parameter: `${exc.name} Occupancy`,
      calculatedDisplay: `${exc.occupied} seats`,
      limitDisplay: `Max ${exc.maxSeats} seats`,
      marginDisplay: `−${exc.occupied - exc.maxSeats} seats`,
      utilisationDisplay: formatUtilisationPercent(exc.occupied, exc.maxSeats),
      status: 'over-limit',
    });
  }

  for (const exc of zoneMassExceeded) {
    anyOverLimit = true;
    recommendations.push(
      `${exc.name} passenger load (${formatMassDisplay(exc.mass, mUnit)}) exceeds its structural zone limit (${formatMassDisplay(exc.maxMass, mUnit)}).`
    );
    details.push({
      id: `param-zmass-${exc.name}`,
      parameter: `${exc.name} Mass Limit`,
      calculatedDisplay: formatMassDisplay(exc.mass, mUnit),
      limitDisplay: `Max ${formatMassDisplay(exc.maxMass, mUnit)}`,
      marginDisplay: `−${formatMassDisplay(roundTo(exc.mass - exc.maxMass, 1), mUnit)}`,
      utilisationDisplay: formatUtilisationPercent(exc.mass, exc.maxMass),
      status: 'over-limit',
    });
  }

  // Essential operational & verification checks (independent of positive mass margins)
  if (takeoffFuelMass <= 0) {
    anyReviewRequired = true;
    recommendations.push(
      'Take-off fuel mass is 0. Enter take-off fuel or import fuel from the Fuel Calculator.'
    );
  } else if (tripFuelBurnMass > takeoffFuelMass) {
    anyOverLimit = true;
    recommendations.push(
      `Planned trip fuel burn (${formatMassDisplay(tripFuelBurnMass, mUnit)}) exceeds total take-off fuel (${formatMassDisplay(takeoffFuelMass, mUnit)}).`
    );
    details.push({
      id: 'param-fuel-reserve',
      parameter: 'Remaining Fuel at Landing',
      calculatedDisplay: formatMassDisplay(landingFuelMass, mUnit),
      limitDisplay: `Min > 0 ${mUnit}`,
      marginDisplay: `${formatMassDisplay(landingFuelMass, mUnit)}`,
      utilisationDisplay: formatUtilisationPercent(tripFuelBurnMass, takeoffFuelMass),
      status: 'over-limit',
    });
  } else if (tripFuelBurnMass <= 0) {
    anyReviewRequired = true;
    recommendations.push(
      'Planned trip fuel burn is 0. Enter planned trip fuel burn to complete the Landing Mass and Landing CG check.'
    );
  }

  if (!config.registration.trim()) {
    anyReviewRequired = true;
    recommendations.push(
      'Aircraft registration is blank. Enter the tail registration to match its individual weighing report.'
    );
  }

  if (!config.isVerified && !anyInsufficientData) {
    anyReviewRequired = true;
    recommendations.push(
      'Aircraft configuration has not been confirmed against the official Weight & Balance Manual and Weighing Report.'
    );
  }

  if (missingItems.length > 0) {
    recommendations.unshift(
      `Unavailable aircraft-specific data prevents full verification: ${missingItems.join('; ')}.`
    );
  }

  // Overall Aircraft Loading Assessment (distinct from individual parameter statuses)
  // Never shows PASS if any mandatory check failed or is incomplete.
  let outcome: AssessmentOutcome;
  let label: string;
  let headline: string;

  if (anyOverLimit) {
    outcome = 'over-limit';
    label = 'OVER LIMIT';
    headline =
      'One or more mandatory aircraft mass, Centre of Gravity, or loading limitations have been exceeded. Reduce or redistribute load before dispatch.';
  } else if (anyInsufficientData) {
    outcome = 'insufficient-data';
    label = 'INSUFFICIENT DATA';
    headline =
      'Required aircraft-specific mass limits, station arms, or CG envelope data are unavailable. Incomplete checks cannot be verified.';
  } else if (anyReviewRequired) {
    outcome = 'review-required';
    label = 'REVIEW REQUIRED';
    headline =
      'Calculated mass and CG parameters are within limits, but essential operational inputs or aircraft configuration verification remain incomplete.';
  } else {
    outcome = 'pass';
    label = 'PASS';
    headline =
      'All required mass, Centre of Gravity, and aircraft-specific loading checks are complete and within approved limits.';
  }

  return {
    totalAdults,
    totalChildren,
    totalInfants,
    totalOccupiedSeats,
    totalPassengerMass,
    totalPassengerMoment:
      totalPassengerMoment !== null ? roundTo(totalPassengerMoment, 1) : null,
    totalBaggageMass,
    totalBaggageMoment:
      totalBaggageMoment !== null ? roundTo(totalBaggageMoment, 1) : null,
    totalCargoMass,
    totalCargoMoment: totalCargoMoment !== null ? roundTo(totalCargoMoment, 1) : null,
    totalOtherCargoMass,
    totalBaggageAndCargoMass,
    totalBaggageAndCargoMoment:
      totalBaggageAndCargoMoment !== null ? roundTo(totalBaggageAndCargoMoment, 1) : null,
    totalPayloadMass,
    takeoffFuelMass,
    takeoffFuelVolumeL,
    takeoffFuelMoment:
      takeoffFuelMoment !== null ? roundTo(takeoffFuelMoment, 1) : null,
    tripFuelBurnMass,
    landingFuelMass,
    bem: config.bem,
    bemMoment: bemMoment !== null ? roundTo(bemMoment, 1) : null,
    zfm,
    zfmMoment,
    zfmCg,
    zfmMacPct,
    zfmIndex,
    zfmCgBounds,
    tom,
    tomMoment,
    tomCg,
    tomMacPct,
    tomIndex,
    tomCgBounds,
    lm,
    lmMoment,
    lmCg,
    lmMacPct,
    lmIndex,
    lmCgBounds,
    stationRows,
    assessment: {
      outcome,
      label,
      headline,
      details,
      recommendations,
      missingItems,
    },
  };
}

export function buildMassBalancePlanSummaryText(
  record: MassBalanceRecord,
  calc: MassBalanceCalculationResult
): string {
  const { config } = record;
  const u = config.massUnit;
  const a = config.armUnit;
  return [
    `Mass & Balance (${config.aircraftType} / ${config.registration || 'Reg N/A'} — ${config.configurationName})`,
    `Assessment: ${calc.assessment.label}`,
    `BEM: ${formatMassDisplay(calc.bem, u)} | Pax: ${calc.totalAdults}A/${calc.totalChildren}C/${calc.totalInfants}I (${formatMassDisplay(calc.totalPassengerMass, u)}) | Bag/Cargo: ${formatMassDisplay(calc.totalBaggageAndCargoMass, u)}`,
    `ZFM: ${formatMassDisplay(calc.zfm, u)} (CG ${formatArmDisplay(calc.zfmCg, a, calc.zfmMacPct)})`,
    `TOM: ${formatMassDisplay(calc.tom, u)} (CG ${formatArmDisplay(calc.tomCg, a, calc.tomMacPct)}) | Fuel: ${formatMassDisplay(calc.takeoffFuelMass, u)}`,
    `Est. LM: ${formatMassDisplay(calc.lm, u)} (CG ${formatArmDisplay(calc.lmCg, a, calc.lmMacPct)}) | Trip Burn: ${formatMassDisplay(calc.tripFuelBurnMass, u)}`,
  ].join('\n');
}
