import { AircraftCategoryGroup, Airport } from '../types/flightOps';

export const AIRPORTS: Airport[] = [
  {
    icao: 'HKJK',
    iata: 'NBO',
    name: 'Jomo Kenyatta International Airport',
    city: 'Nairobi',
    country: 'Kenya',
    lat: -1.3192,
    lng: 36.9278,
    elevationFt: 5330,
    featured: true,
  },
  {
    icao: 'HKMO',
    iata: 'MBA',
    name: 'Moi International Airport',
    city: 'Mombasa',
    country: 'Kenya',
    lat: -4.0348,
    lng: 39.5942,
    elevationFt: 200,
    featured: true,
  },
  {
    icao: 'HKNW',
    iata: 'WIL',
    name: 'Wilson Airport',
    city: 'Nairobi',
    country: 'Kenya',
    lat: -1.3217,
    lng: 36.8148,
    elevationFt: 5546,
    featured: true,
  },
  {
    icao: 'HAAB',
    iata: 'ADD',
    name: 'Addis Ababa Bole International Airport',
    city: 'Addis Ababa',
    country: 'Ethiopia',
    lat: 8.9779,
    lng: 38.7993,
    elevationFt: 7625,
    featured: true,
  },
  {
    icao: 'HUEN',
    iata: 'EBB',
    name: 'Entebbe International Airport',
    city: 'Entebbe',
    country: 'Uganda',
    lat: 0.0424,
    lng: 32.4435,
    elevationFt: 3782,
    featured: true,
  },
  {
    icao: 'HTDA',
    iata: 'DAR',
    name: 'Julius Nyerere International Airport',
    city: 'Dar es Salaam',
    country: 'Tanzania',
    lat: -6.8781,
    lng: 39.2026,
    elevationFt: 182,
    featured: true,
  },
  {
    icao: 'FAOR',
    iata: 'JNB',
    name: 'O.R. Tambo International Airport',
    city: 'Johannesburg',
    country: 'South Africa',
    lat: -26.1392,
    lng: 28.246,
    elevationFt: 5558,
    featured: true,
  },
  {
    icao: 'HKEL',
    iata: 'EDL',
    name: 'Eldoret International Airport',
    city: 'Eldoret',
    country: 'Kenya',
    lat: 0.4045,
    lng: 35.2389,
    elevationFt: 6941,
  },
  {
    icao: 'HKKI',
    iata: 'KIS',
    name: 'Kisumu International Airport',
    city: 'Kisumu',
    country: 'Kenya',
    lat: -0.0861,
    lng: 34.7289,
    elevationFt: 3795,
  },
  {
    icao: 'HTKJ',
    iata: 'JRO',
    name: 'Kilimanjaro International Airport',
    city: 'Kilimanjaro',
    country: 'Tanzania',
    lat: -3.4294,
    lng: 37.0745,
    elevationFt: 2932,
  },
  {
    icao: 'HTZA',
    iata: 'ZNZ',
    name: 'Abeid Amani Karume International Airport',
    city: 'Zanzibar',
    country: 'Tanzania',
    lat: -6.222,
    lng: 39.2249,
    elevationFt: 54,
  },
  {
    icao: 'HRYR',
    iata: 'KGL',
    name: 'Kigali International Airport',
    city: 'Kigali',
    country: 'Rwanda',
    lat: -1.9686,
    lng: 30.1395,
    elevationFt: 4859,
  },
  {
    icao: 'FACT',
    iata: 'CPT',
    name: 'Cape Town International Airport',
    city: 'Cape Town',
    country: 'South Africa',
    lat: -33.9648,
    lng: 18.6017,
    elevationFt: 151,
  },
  {
    icao: 'HECA',
    iata: 'CAI',
    name: 'Cairo International Airport',
    city: 'Cairo',
    country: 'Egypt',
    lat: 30.1219,
    lng: 31.4056,
    elevationFt: 382,
  },
  {
    icao: 'OMDB',
    iata: 'DXB',
    name: 'Dubai International Airport',
    city: 'Dubai',
    country: 'United Arab Emirates',
    lat: 25.2528,
    lng: 55.3644,
    elevationFt: 62,
  },
  {
    icao: 'EGLL',
    iata: 'LHR',
    name: 'London Heathrow Airport',
    city: 'London',
    country: 'United Kingdom',
    lat: 51.47,
    lng: -0.4543,
    elevationFt: 83,
  },
  {
    icao: 'KJFK',
    iata: 'JFK',
    name: 'John F. Kennedy International Airport',
    city: 'New York',
    country: 'United States',
    lat: 40.6413,
    lng: -73.7781,
    elevationFt: 13,
  },
];

export const FEATURED_WEATHER_ICAOS = ['HKJK', 'HKMO', 'HAAB', 'HUEN', 'HTDA', 'FAOR'];

export const AIRCRAFT_CATEGORIES: AircraftCategoryGroup[] = [
  {
    category: 'Commercial Jets',
    aircraft: [
      'Boeing 737-800',
      'Boeing 737 MAX 8',
      'Boeing 777-300ER',
      'Boeing 787-9',
      'Airbus A320-200',
      'Airbus A320neo',
      'Airbus A321neo',
      'Airbus A330-300',
      'Airbus A350-900',
    ],
  },
  {
    category: 'Regional Aircraft',
    aircraft: [
      'Embraer E170',
      'Embraer E190',
      'Embraer E195-E2',
      'De Havilland Canada DHC-8-100',
      'De Havilland Canada DHC-8-200',
      'De Havilland Canada DHC-8-300',
      'De Havilland Canada DHC-8-400 (Dash 8 Q400)',
      'ATR 42-600',
      'ATR 72-600',
      'Bombardier CRJ900',
    ],
  },
  {
    category: 'Cargo Aircraft',
    aircraft: [
      'Boeing 747-400F',
      'Boeing 767-300F',
      'Boeing 777F',
      'Airbus A330-200F',
    ],
  },
  {
    category: 'General Aviation',
    aircraft: [
      'Cessna 172',
      'Cessna 208 Caravan',
      'Beechcraft King Air 350',
      'Pilatus PC-12',
    ],
  },
];

export const ALL_AIRCRAFT_TYPES: string[] = AIRCRAFT_CATEGORIES.flatMap(
  (group) => group.aircraft
);

export const DEFAULT_AIRCRAFT_TYPE = 'Boeing 737-800';

export function isPredefinedAircraftType(value: string): boolean {
  return ALL_AIRCRAFT_TYPES.includes(value);
}

export function findAirportByIcao(icao: string): Airport | undefined {
  const target = icao.trim().toUpperCase();
  return AIRPORTS.find((a) => a.icao === target);
}

export function searchAirports(query: string): Airport[] {
  const q = query.trim().toLowerCase();
  if (!q) return AIRPORTS;
  return AIRPORTS.filter(
    (a) =>
      a.icao.toLowerCase().includes(q) ||
      a.iata.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.country.toLowerCase().includes(q)
  );
}
