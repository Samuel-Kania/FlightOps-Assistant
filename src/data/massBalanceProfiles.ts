import {
  AircraftMassBalanceConfig,
  CalculationMethod,
  CompartmentConfig,
  FuelTankConfig,
  MassBalanceRecord,
  MassUnit,
  PassengerZoneConfig,
  StandardPassengerMasses,
} from '../types/massBalance';
import { AIRCRAFT_CATEGORIES } from './airports';

export const DEFAULT_STANDARD_PAX_KG: StandardPassengerMasses = {
  adult: 84,
  child: 35,
  infant: 10,
};

export const DEFAULT_STANDARD_PAX_LBS: StandardPassengerMasses = {
  adult: 185,
  child: 77,
  infant: 22,
};

export function getDefaultStandardPaxMasses(unit: MassUnit): StandardPassengerMasses {
  return unit === 'lbs'
    ? { ...DEFAULT_STANDARD_PAX_LBS }
    : { ...DEFAULT_STANDARD_PAX_KG };
}

/**
 * Structural cabin/compartment layout templates for aircraft types where
 * tail-specific verified mass limits, station arms, and CG envelopes must
 * be entered from the operator's approved Weight & Balance Manual.
 * No aircraft-specific mass limits, arms, or CG envelopes are invented here.
 */
interface AircraftLayoutTemplate {
  configurationName: string;
  calculationMethod: CalculationMethod;
  fuelTypeLabel: string;
  defaultFuelDensityKgPerL: number;
  passengerZones: Array<{ name: string; maxSeats: number }>;
  compartments: Array<{
    name: string;
    category: CompartmentConfig['category'];
  }>;
  fuelTanks: Array<{ name: string }>;
}

const AIRCRAFT_LAYOUT_TEMPLATES: Record<string, AircraftLayoutTemplate> = {
  // 1. Commercial Jets
  'Boeing 737-800': {
    configurationName: 'Narrowbody 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone OA (Forward Cabin)', maxSeats: 54 },
      { name: 'Zone OB (Mid Cabin)', maxSeats: 60 },
      { name: 'Zone OC (Aft Cabin)', maxSeats: 60 },
    ],
    compartments: [
      { name: 'Forward Cargo Hold (Hold 1)', category: 'forward-baggage' },
      { name: 'Aft Cargo Hold (Hold 3/4)', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Left & Right Main Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Boeing 737 MAX 8': {
    configurationName: 'Narrowbody 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone OA (Forward Cabin)', maxSeats: 54 },
      { name: 'Zone OB (Mid Cabin)', maxSeats: 62 },
      { name: 'Zone OC (Aft Cabin)', maxSeats: 62 },
    ],
    compartments: [
      { name: 'Forward Cargo Hold (Hold 1)', category: 'forward-baggage' },
      { name: 'Aft Cargo Hold (Hold 3/4)', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Left & Right Main Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Boeing 777-300ER': {
    configurationName: 'Widebody 4-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward / Premium Cabin)', maxSeats: 48 },
      { name: 'Zone B (Forward-Mid Cabin)', maxSeats: 96 },
      { name: 'Zone C (Mid-Aft Cabin)', maxSeats: 111 },
      { name: 'Zone D (Aft Cabin)', maxSeats: 110 },
    ],
    compartments: [
      { name: 'Forward Lower Cargo Hold (Hold 1/2)', category: 'forward-baggage' },
      { name: 'Aft Lower Cargo Hold (Hold 3/4)', category: 'aft-baggage' },
      { name: 'Bulk Cargo Compartment (Hold 5)', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Left & Right Main Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Boeing 787-9': {
    configurationName: 'Widebody 4-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Business / Forward)', maxSeats: 36 },
      { name: 'Zone B (Premium Economy / Mid-Fwd)', maxSeats: 63 },
      { name: 'Zone C (Economy Mid)', maxSeats: 99 },
      { name: 'Zone D (Economy Aft)', maxSeats: 92 },
    ],
    compartments: [
      { name: 'Forward Cargo Hold', category: 'forward-baggage' },
      { name: 'Aft Cargo Hold', category: 'aft-baggage' },
      { name: 'Bulk Cargo Compartment', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Left & Right Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Airbus A320-200': {
    configurationName: 'Narrowbody 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone OA (Forward Cabin)', maxSeats: 60 },
      { name: 'Zone OB (Mid Cabin)', maxSeats: 60 },
      { name: 'Zone OC (Aft Cabin)', maxSeats: 60 },
    ],
    compartments: [
      { name: 'Hold 1 (Forward Baggage/Cargo)', category: 'forward-baggage' },
      { name: 'Hold 3/4 (Aft Baggage/Cargo)', category: 'aft-baggage' },
      { name: 'Hold 5 (Bulk Compartment)', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Inner & Outer Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Airbus A320neo': {
    configurationName: 'Narrowbody 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone OA (Forward Cabin)', maxSeats: 60 },
      { name: 'Zone OB (Mid Cabin)', maxSeats: 60 },
      { name: 'Zone OC (Aft Cabin)', maxSeats: 60 },
    ],
    compartments: [
      { name: 'Hold 1 (Forward Baggage/Cargo)', category: 'forward-baggage' },
      { name: 'Hold 3/4 (Aft Baggage/Cargo)', category: 'aft-baggage' },
      { name: 'Hold 5 (Bulk Compartment)', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Inner & Outer Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Airbus A321neo': {
    configurationName: 'Narrowbody 4-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone OA (Forward Cabin)', maxSeats: 48 },
      { name: 'Zone OB (Forward-Mid Cabin)', maxSeats: 54 },
      { name: 'Zone OC (Mid-Aft Cabin)', maxSeats: 54 },
      { name: 'Zone OD (Aft Cabin)', maxSeats: 44 },
    ],
    compartments: [
      { name: 'Hold 1/2 (Forward Cargo)', category: 'forward-baggage' },
      { name: 'Hold 3/4 (Aft Cargo)', category: 'aft-baggage' },
      { name: 'Hold 5 (Bulk Cargo)', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Wing Fuel Tanks' },
      { name: 'Center & Auxiliary Tanks' },
    ],
  },
  'Airbus A330-300': {
    configurationName: 'Widebody 4-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward / Business)', maxSeats: 36 },
      { name: 'Zone B (Forward Economy)', maxSeats: 84 },
      { name: 'Zone C (Mid Economy)', maxSeats: 96 },
      { name: 'Zone D (Aft Economy)', maxSeats: 84 },
    ],
    compartments: [
      { name: 'Forward Cargo Hold', category: 'forward-baggage' },
      { name: 'Aft Cargo Hold', category: 'aft-baggage' },
      { name: 'Bulk Cargo Compartment', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Wing Fuel Tanks' },
      { name: 'Center & Trim Tanks' },
    ],
  },
  'Airbus A350-900': {
    configurationName: 'Widebody 4-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Business / Forward)', maxSeats: 42 },
      { name: 'Zone B (Premium / Mid-Fwd)', maxSeats: 78 },
      { name: 'Zone C (Economy Mid)', maxSeats: 108 },
      { name: 'Zone D (Economy Aft)', maxSeats: 97 },
    ],
    compartments: [
      { name: 'Forward Lower Cargo Hold', category: 'forward-baggage' },
      { name: 'Aft Lower Cargo Hold', category: 'aft-baggage' },
      { name: 'Bulk Cargo Compartment', category: 'cargo' },
    ],
    fuelTanks: [
      { name: 'Left & Right Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },

  // 2. Regional Aircraft
  'Embraer E170': {
    configurationName: 'Regional Jet 2-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 36 },
      { name: 'Zone B (Aft Cabin)', maxSeats: 36 },
    ],
    compartments: [
      { name: 'Forward Baggage Compartment', category: 'forward-baggage' },
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'Embraer E190': {
    configurationName: 'Regional Jet 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 32 },
      { name: 'Zone B (Mid Cabin)', maxSeats: 36 },
      { name: 'Zone C (Aft Cabin)', maxSeats: 32 },
    ],
    compartments: [
      { name: 'Forward Cargo Compartment', category: 'forward-baggage' },
      { name: 'Aft Cargo Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'Embraer E195-E2': {
    configurationName: 'Regional Jet 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 44 },
      { name: 'Zone B (Mid Cabin)', maxSeats: 44 },
      { name: 'Zone C (Aft Cabin)', maxSeats: 44 },
    ],
    compartments: [
      { name: 'Forward Cargo Compartment', category: 'forward-baggage' },
      { name: 'Aft Cargo Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'De Havilland Canada DHC-8-100': {
    configurationName: 'Regional Turboprop 2-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 18 },
      { name: 'Zone B (Aft Cabin)', maxSeats: 19 },
    ],
    compartments: [
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'De Havilland Canada DHC-8-200': {
    configurationName: 'Regional Turboprop 2-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 18 },
      { name: 'Zone B (Aft Cabin)', maxSeats: 19 },
    ],
    compartments: [
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'De Havilland Canada DHC-8-300': {
    configurationName: 'Regional Turboprop 2-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 24 },
      { name: 'Zone B (Aft Cabin)', maxSeats: 26 },
    ],
    compartments: [
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'De Havilland Canada DHC-8-400 (Dash 8 Q400)': {
    configurationName: 'Regional Turboprop 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 24 },
      { name: 'Zone B (Mid Cabin)', maxSeats: 26 },
      { name: 'Zone C (Aft Cabin)', maxSeats: 28 },
    ],
    compartments: [
      { name: 'Forward Baggage Compartment', category: 'forward-baggage' },
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Main Wing Tanks' }],
  },
  'ATR 42-600': {
    configurationName: 'Regional Turboprop 2-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 24 },
      { name: 'Zone B (Aft Cabin)', maxSeats: 24 },
    ],
    compartments: [
      { name: 'Forward Cargo Compartment', category: 'forward-baggage' },
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'ATR 72-600': {
    configurationName: 'Regional Turboprop 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 24 },
      { name: 'Zone B (Mid Cabin)', maxSeats: 24 },
      { name: 'Zone C (Aft Cabin)', maxSeats: 24 },
    ],
    compartments: [
      { name: 'Forward Cargo Compartment', category: 'forward-baggage' },
      { name: 'Aft Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Tanks' }],
  },
  'Bombardier CRJ900': {
    configurationName: 'Regional Jet 3-Zone Cabin',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Zone A (Forward Cabin)', maxSeats: 28 },
      { name: 'Zone B (Mid Cabin)', maxSeats: 32 },
      { name: 'Zone C (Aft Cabin)', maxSeats: 30 },
    ],
    compartments: [
      { name: 'Forward Cargo Compartment', category: 'forward-baggage' },
      { name: 'Aft Cargo Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Left & Right Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },

  // 3. Cargo Aircraft
  'Boeing 747-400F': {
    configurationName: 'Freighter Main & Lower Deck',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Flight Deck & Supernumerary Crew', maxSeats: 6 },
    ],
    compartments: [
      { name: 'Main Deck Forward Cargo Zones', category: 'cargo' },
      { name: 'Main Deck Mid Cargo Zones', category: 'cargo' },
      { name: 'Main Deck Aft Cargo Zones', category: 'cargo' },
      { name: 'Lower Deck Forward Cargo Hold', category: 'forward-baggage' },
      { name: 'Lower Deck Aft & Bulk Hold', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Main Wing Tanks (1–4)' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Boeing 767-300F': {
    configurationName: 'Freighter Main & Lower Deck',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Flight Deck & Supernumerary Seats', maxSeats: 4 },
    ],
    compartments: [
      { name: 'Main Deck Forward Cargo Zone', category: 'cargo' },
      { name: 'Main Deck Aft Cargo Zone', category: 'cargo' },
      { name: 'Lower Deck Forward Hold', category: 'forward-baggage' },
      { name: 'Lower Deck Aft & Bulk Hold', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Left & Right Main Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Boeing 777F': {
    configurationName: 'Freighter Main & Lower Deck',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Flight Deck & Supernumerary Crew', maxSeats: 6 },
    ],
    compartments: [
      { name: 'Main Deck Forward Cargo Zone', category: 'cargo' },
      { name: 'Main Deck Mid Cargo Zone', category: 'cargo' },
      { name: 'Main Deck Aft Cargo Zone', category: 'cargo' },
      { name: 'Lower Deck Forward Cargo Hold', category: 'forward-baggage' },
      { name: 'Lower Deck Aft & Bulk Hold', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Left & Right Main Wing Tanks' },
      { name: 'Center Wing Tank' },
    ],
  },
  'Airbus A330-200F': {
    configurationName: 'Freighter Main & Lower Deck',
    calculationMethod: 'index-mac',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Flight Deck & Supernumerary Crew', maxSeats: 4 },
    ],
    compartments: [
      { name: 'Main Deck Forward Cargo Zone', category: 'cargo' },
      { name: 'Main Deck Aft Cargo Zone', category: 'cargo' },
      { name: 'Lower Deck Forward Cargo Hold', category: 'forward-baggage' },
      { name: 'Lower Deck Aft & Bulk Hold', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Wing Fuel Tanks' },
      { name: 'Center & Trim Tanks' },
    ],
  },

  // 4. General Aviation (non-C172)
  'Cessna 208 Caravan': {
    configurationName: 'Utility Turboprop Cabin & Pod',
    calculationMethod: 'arm-moment',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Crew Seats (Row 1)', maxSeats: 2 },
      { name: 'Forward Cabin (Rows 2–3)', maxSeats: 4 },
      { name: 'Aft Cabin (Rows 4–5)', maxSeats: 6 },
    ],
    compartments: [
      { name: 'Cargo Pod — Forward Zones (A/B)', category: 'forward-baggage' },
      { name: 'Cargo Pod — Aft Zones (C/D)', category: 'aft-baggage' },
      { name: 'Aft Cabin Baggage Area', category: 'cargo' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Fuel Tanks' }],
  },
  'Beechcraft King Air 350': {
    configurationName: 'Executive Turboprop Cabin',
    calculationMethod: 'arm-moment',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Cockpit Crew', maxSeats: 2 },
      { name: 'Forward Club Seating', maxSeats: 4 },
      { name: 'Aft Club Seating', maxSeats: 5 },
    ],
    compartments: [
      { name: 'Wing Locker Baggage (L/R)', category: 'forward-baggage' },
      { name: 'Aft Cabin Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [
      { name: 'Main Wing Fuel Tanks' },
      { name: 'Auxiliary Wing Tanks' },
    ],
  },
  'Pilatus PC-12': {
    configurationName: 'Executive Single Turboprop',
    calculationMethod: 'arm-moment',
    fuelTypeLabel: 'Jet-A1',
    defaultFuelDensityKgPerL: 0.8,
    passengerZones: [
      { name: 'Flight Crew Seats', maxSeats: 2 },
      { name: 'Forward Cabin Seating', maxSeats: 4 },
      { name: 'Aft Cabin Seating', maxSeats: 4 },
    ],
    compartments: [
      { name: 'Aft Cabin Baggage Compartment', category: 'aft-baggage' },
    ],
    fuelTanks: [{ name: 'Left & Right Wing Fuel Tanks' }],
  },
};

/**
 * Verified Educational Training Reference:
 * Cessna 172S Skyhawk SP (Normal Category) — FAA-Approved POH Section 6.
 */
export function createVerifiedC172SConfig(
  registration = 'N172SP'
): AircraftMassBalanceConfig {
  return {
    id: 'ref-c172s-poh',
    aircraftType: 'Cessna 172',
    registration,
    configurationName: 'C172S Skyhawk SP · 4-Seat Normal Category (POH Section 6)',
    sourceReference: 'Cessna 172S Information Manual (POH) Section 6 — Normal Category',
    isVerified: true,
    isPreloadedReference: true,
    massUnit: 'lbs',
    armUnit: 'in',
    calculationMethod: 'arm-moment',
    bem: 1665,
    bemArm: 40.0,
    bemMomentOverride: null,
    bemIndex: null,
    lemac: null,
    macLength: null,
    indexDatum: null,
    indexConstant: null,
    mzfm: null,
    mtom: 2550,
    mlm: 2550,
    cgEnvelope: [
      { id: 'c172-pt-1', mass: 1500, fwdLimit: 35.0, aftLimit: 47.3 },
      { id: 'c172-pt-2', mass: 1950, fwdLimit: 35.0, aftLimit: 47.3 },
      { id: 'c172-pt-3', mass: 2550, fwdLimit: 41.0, aftLimit: 47.3 },
    ],
    passengerZones: [
      {
        id: 'c172-row-1',
        name: 'Front Seats (Pilot & Front Passenger)',
        arm: 37.0,
        maxSeats: 2,
        maxMass: null,
      },
      {
        id: 'c172-row-2',
        name: 'Rear Passenger Seats',
        arm: 73.0,
        maxSeats: 2,
        maxMass: null,
      },
    ],
    compartments: [
      {
        id: 'c172-bag-1',
        name: 'Baggage Area 1 (Forward)',
        category: 'forward-baggage',
        arm: 95.0,
        maxMass: 120,
      },
      {
        id: 'c172-bag-2',
        name: 'Baggage Area 2 (Aft)',
        category: 'aft-baggage',
        arm: 123.0,
        maxMass: 50,
      },
    ],
    combinedRestrictions: [
      {
        id: 'c172-comb-bag',
        label: 'Combined Baggage Area 1 + Area 2 Limit',
        compartmentIds: ['c172-bag-1', 'c172-bag-2'],
        maxCombinedMass: 120,
      },
    ],
    fuelTanks: [
      {
        id: 'c172-wing-tanks',
        name: 'Wing Fuel Tanks (Standard 53 US gal usable)',
        arm: 48.0,
        maxMass: 318,
      },
    ],
    defaultFuelDensityKgPerL: 0.72,
    fuelTypeLabel: 'Avgas 100LL',
    notes:
      'Verified Cessna 172S POH Section 6 (Normal Category) reference. Confirm Basic Empty Mass and BEM Arm against the specific aircraft weighing report.',
  };
}

function getCategoryForAircraft(aircraftType: string): string {
  for (const group of AIRCRAFT_CATEGORIES) {
    if (group.aircraft.includes(aircraftType)) {
      return group.category;
    }
  }
  return 'Custom';
}

/**
 * Returns the verified POH configuration where available (Cessna 172S), or an
 * aircraft-specific cabin/compartment layout skeleton with unpopulated limits
 * and arms so users enter verified aircraft-specific data from the W&B Manual.
 */
export function createDefaultConfigForAircraft(
  aircraftType: string,
  registration = ''
): AircraftMassBalanceConfig {
  if (aircraftType === 'Cessna 172') {
    return createVerifiedC172SConfig(registration || 'N172SP');
  }

  const template = AIRCRAFT_LAYOUT_TEMPLATES[aircraftType];
  if (template) {
    const slug = aircraftType.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const passengerZones: PassengerZoneConfig[] = template.passengerZones.map((z, i) => ({
      id: `${slug}-zone-${i + 1}`,
      name: z.name,
      arm: null,
      maxSeats: z.maxSeats,
      maxMass: null,
    }));
    const compartments: CompartmentConfig[] = template.compartments.map((c, i) => ({
      id: `${slug}-comp-${i + 1}`,
      name: c.name,
      category: c.category,
      arm: null,
      maxMass: null,
    }));
    const fuelTanks: FuelTankConfig[] = template.fuelTanks.map((t, i) => ({
      id: `${slug}-tank-${i + 1}`,
      name: t.name,
      arm: null,
      maxMass: null,
    }));

    return {
      id: `cfg-${slug}-${Date.now()}`,
      aircraftType,
      registration,
      configurationName: template.configurationName,
      sourceReference: '',
      isVerified: false,
      isPreloadedReference: false,
      massUnit: 'kg',
      armUnit: 'm',
      calculationMethod: template.calculationMethod,
      bem: null,
      bemArm: null,
      bemMomentOverride: null,
      bemIndex: null,
      lemac: null,
      macLength: null,
      indexDatum: null,
      indexConstant: null,
      mzfm: null,
      mtom: null,
      mlm: null,
      cgEnvelope: [],
      passengerZones,
      compartments,
      combinedRestrictions: [],
      fuelTanks,
      defaultFuelDensityKgPerL: template.defaultFuelDensityKgPerL,
      fuelTypeLabel: template.fuelTypeLabel,
      notes:
        'Enter verified Basic Empty Mass, structural limits, station arms, and CG envelope from the operator Weight & Balance Manual and Weighing Report.',
    };
  }

  // Custom / Other Aircraft skeleton
  const category = getCategoryForAircraft(aircraftType);
  return {
    id: `cfg-custom-${Date.now()}`,
    aircraftType,
    registration,
    configurationName:
      category === 'Custom'
        ? 'Custom Aircraft Configuration'
        : `${category} Configuration`,
    sourceReference: '',
    isVerified: false,
    isPreloadedReference: false,
    massUnit: 'kg',
    armUnit: 'm',
    calculationMethod: 'arm-moment',
    bem: null,
    bemArm: null,
    bemMomentOverride: null,
    bemIndex: null,
    lemac: null,
    macLength: null,
    indexDatum: null,
    indexConstant: null,
    mzfm: null,
    mtom: null,
    mlm: null,
    cgEnvelope: [],
    passengerZones: [
      {
        id: 'zone-custom-front',
        name: 'Flight Crew / Front Row',
        arm: null,
        maxSeats: 2,
        maxMass: null,
      },
      {
        id: 'zone-custom-cabin',
        name: 'Passenger Cabin',
        arm: null,
        maxSeats: 6,
        maxMass: null,
      },
    ],
    compartments: [
      {
        id: 'comp-custom-fwd',
        name: 'Forward Baggage Compartment',
        category: 'forward-baggage',
        arm: null,
        maxMass: null,
      },
      {
        id: 'comp-custom-aft',
        name: 'Aft Baggage / Cargo Compartment',
        category: 'aft-baggage',
        arm: null,
        maxMass: null,
      },
    ],
    combinedRestrictions: [],
    fuelTanks: [
      { id: 'tank-custom-wing', name: 'Main Wing Fuel Tanks', arm: null, maxMass: null },
    ],
    defaultFuelDensityKgPerL: 0.8,
    fuelTypeLabel: 'Jet-A1',
    notes:
      'Enter verified Basic Empty Mass, structural limits, station arms, and CG envelope from the aircraft POH/AFM and Weighing Report.',
  };
}

export function createInitialMassBalanceRecord(
  aircraftType = 'Cessna 172',
  overrides?: Partial<{
    flightId: string;
    registration: string;
    departureIcao: string;
    destinationIcao: string;
  }>
): MassBalanceRecord {
  const nowIso = new Date().toISOString();
  const config = createDefaultConfigForAircraft(
    aircraftType,
    overrides?.registration ?? (aircraftType === 'Cessna 172' ? 'N172SP' : '')
  );

  const isC172 = aircraftType === 'Cessna 172';

  return {
    id: `mb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    flightId: overrides?.flightId ?? (isC172 ? 'TRN172' : ''),
    departureIcao: overrides?.departureIcao ?? 'HKNW',
    destinationIcao: overrides?.destinationIcao ?? 'HKMO',
    config,
    passengerMassMode: 'standard',
    standardPassengerMasses: getDefaultStandardPaxMasses(config.massUnit),
    passengerLoads: config.passengerZones.map((zone, idx) => ({
      zoneId: zone.id,
      adults: isC172 ? (idx === 0 ? 2 : 1) : 0,
      children: 0,
      infants: 0,
      individualMasses: isC172 ? (idx === 0 ? [180, 165] : [155]) : [],
    })),
    compartmentLoads: config.compartments.map((comp, idx) => ({
      compartmentId: comp.id,
      mass: isC172 && idx === 0 ? 45 : 0,
    })),
    fuelDensityKgPerL: config.defaultFuelDensityKgPerL,
    fuelTankLoads: config.fuelTanks.map((tank, idx) => ({
      tankId: tank.id,
      mass: isC172 && idx === 0 ? 240 : 0,
      customMomentOverride: null,
    })),
    tripFuelBurnMass: isC172 ? 110 : 0,
    remarks: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function syncLoadsWithConfig(
  record: MassBalanceRecord,
  nextConfig: AircraftMassBalanceConfig
): MassBalanceRecord {
  const existingPaxMap = new Map(record.passengerLoads.map((p) => [p.zoneId, p]));
  const existingCompMap = new Map(record.compartmentLoads.map((c) => [c.compartmentId, c]));
  const existingTankMap = new Map(record.fuelTankLoads.map((t) => [t.tankId, t]));

  return {
    ...record,
    config: nextConfig,
    passengerLoads: nextConfig.passengerZones.map(
      (z) =>
        existingPaxMap.get(z.id) ?? {
          zoneId: z.id,
          adults: 0,
          children: 0,
          infants: 0,
          individualMasses: [],
        }
    ),
    compartmentLoads: nextConfig.compartments.map(
      (c) =>
        existingCompMap.get(c.id) ?? {
          compartmentId: c.id,
          mass: 0,
        }
    ),
    fuelTankLoads: nextConfig.fuelTanks.map(
      (t) =>
        existingTankMap.get(t.id) ?? {
          tankId: t.id,
          mass: 0,
          customMomentOverride: null,
        }
    ),
  };
}
