import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const AWC_BASE_URL = 'https://aviationweather.gov/api/data';
const ICAO_PATTERN = /^[A-Z0-9]{4}$/;

interface AwcCloudLayer {
  cover?: string;
  base?: number | null;
}

interface AwcMetarRecord {
  icaoId?: string;
  name?: string;
  rawOb?: string;
  reportTime?: string;
  obsTime?: number;
  temp?: number | null;
  dewp?: number | null;
  wdir?: number | string | null;
  wspd?: number | null;
  wgst?: number | null;
  visib?: number | string | null;
  altim?: number | null;
  slp?: number | null;
  fltCat?: string | null;
  wxString?: string | null;
  clouds?: AwcCloudLayer[];
}

interface AwcTafRecord {
  icaoId?: string;
  rawTAF?: string;
  issueTime?: string;
  validTimeFrom?: number;
  validTimeTo?: number;
}

interface WeatherStationResponse {
  icao: string;
  available: boolean;
  source: string;
  fetchedAt: string;
  metar: {
    raw: string;
    stationName: string | null;
    observationTime: string | null;
    flightCategory: string | null;
    windDirection: string | number | null;
    windSpeedKt: number | null;
    windGustKt: number | null;
    visibility: string | number | null;
    temperatureC: number | null;
    dewPointC: number | null;
    pressureHpa: number | null;
    pressureInHg: number | null;
    weatherPhenomena: string | null;
    clouds: Array<{ cover: string; baseFt: number | null }>;
  } | null;
  taf: {
    raw: string;
    issueTime: string | null;
    validFrom: string | null;
    validTo: string | null;
  } | null;
  message?: string;
}

function parseIcaoList(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  const items = raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const unique = Array.from(new Set(items));
  return unique.slice(0, 10);
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FlightOps-Assistant/1.0',
      },
      signal: controller.signal,
    });
    if (response.status === 204) {
      return { ok: true, status: 204, data: null };
    }
    if (!response.ok) {
      return { ok: false, status: response.status, data: null };
    }
    const text = await response.text();
    if (!text.trim()) {
      return { ok: true, status: response.status, data: null };
    }
    const parsed = JSON.parse(text) as T;
    return { ok: true, status: response.status, data: parsed };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function formatIsoTime(epochOrIso?: number | string | null): string | null {
  if (epochOrIso === null || epochOrIso === undefined) return null;
  if (typeof epochOrIso === 'number') {
    const ms = epochOrIso > 1e12 ? epochOrIso : epochOrIso * 1000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const d = new Date(epochOrIso);
  return Number.isNaN(d.getTime()) ? String(epochOrIso) : d.toISOString();
}

function normalizePressure(altim?: number | null): { hpa: number | null; inHg: number | null } {
  if (typeof altim !== 'number' || !Number.isFinite(altim)) {
    return { hpa: null, inHg: null };
  }
  // AWC JSON altim is typically in hPa (e.g., 1018.2); guard against inHg values (< 100)
  if (altim < 100) {
    const hpa = Math.round(altim * 33.8639 * 10) / 10;
    return { hpa, inHg: Math.round(altim * 100) / 100 };
  }
  const hpa = Math.round(altim * 10) / 10;
  const inHg = Math.round((altim / 33.8639) * 100) / 100;
  return { hpa, inHg };
}

function buildStationResponse(
  icao: string,
  metarRecord: AwcMetarRecord | undefined,
  tafRecord: AwcTafRecord | undefined,
  upstreamReachable: boolean,
  fetchedAt: string
): WeatherStationResponse {
  if (!metarRecord && !tafRecord) {
    return {
      icao,
      available: false,
      source: 'AviationWeather.gov (NOAA AWC)',
      fetchedAt,
      metar: null,
      taf: null,
      message: upstreamReachable
        ? `No current live METAR or TAF observation was returned for station ${icao}. Verify the ICAO code or check official local meteorological services.`
        : 'Unable to reach the live aviation weather service right now. Please try again shortly.',
    };
  }

  const pressure = normalizePressure(metarRecord?.altim ?? metarRecord?.slp ?? null);
  const clouds = Array.isArray(metarRecord?.clouds)
    ? metarRecord.clouds
        .filter((c) => c && typeof c.cover === 'string')
        .map((c) => ({
          cover: String(c.cover),
          baseFt: typeof c.base === 'number' && Number.isFinite(c.base) ? c.base : null,
        }))
    : [];

  return {
    icao,
    available: true,
    source: 'AviationWeather.gov (NOAA AWC)',
    fetchedAt,
    metar: metarRecord?.rawOb
      ? {
          raw: metarRecord.rawOb,
          stationName: metarRecord.name ?? null,
          observationTime: formatIsoTime(metarRecord.obsTime ?? metarRecord.reportTime ?? null),
          flightCategory: metarRecord.fltCat ?? null,
          windDirection: metarRecord.wdir ?? null,
          windSpeedKt: typeof metarRecord.wspd === 'number' ? metarRecord.wspd : null,
          windGustKt: typeof metarRecord.wgst === 'number' ? metarRecord.wgst : null,
          visibility: metarRecord.visib ?? null,
          temperatureC: typeof metarRecord.temp === 'number' ? metarRecord.temp : null,
          dewPointC: typeof metarRecord.dewp === 'number' ? metarRecord.dewp : null,
          pressureHpa: pressure.hpa,
          pressureInHg: pressure.inHg,
          weatherPhenomena: metarRecord.wxString ?? null,
          clouds,
        }
      : null,
    taf: tafRecord?.rawTAF
      ? {
          raw: tafRecord.rawTAF,
          issueTime: formatIsoTime(tafRecord.issueTime ?? null),
          validFrom: formatIsoTime(tafRecord.validTimeFrom ?? null),
          validTo: formatIsoTime(tafRecord.validTimeTo ?? null),
        }
      : null,
  };
}

async function fetchStationsWeather(icaos: string[]): Promise<{
  fetchedAt: string;
  upstreamReachable: boolean;
  stations: WeatherStationResponse[];
}> {
  const fetchedAt = new Date().toISOString();
  const idsParam = encodeURIComponent(icaos.join(','));
  const metarUrl = `${AWC_BASE_URL}/metar?ids=${idsParam}&format=json`;
  const tafUrl = `${AWC_BASE_URL}/taf?ids=${idsParam}&format=json`;

  const [metarRes, tafRes] = await Promise.all([
    fetchJsonWithTimeout<AwcMetarRecord[]>(metarUrl),
    fetchJsonWithTimeout<AwcTafRecord[]>(tafUrl),
  ]);

  const upstreamReachable = metarRes.ok || tafRes.ok;

  const metarByIcao: Record<string, AwcMetarRecord> = {};
  if (Array.isArray(metarRes.data)) {
    for (const item of metarRes.data) {
      const code = item.icaoId?.toUpperCase();
      if (code && !metarByIcao[code]) {
        metarByIcao[code] = item;
      }
    }
  }

  const tafByIcao: Record<string, AwcTafRecord> = {};
  if (Array.isArray(tafRes.data)) {
    for (const item of tafRes.data) {
      const code = item.icaoId?.toUpperCase();
      if (code && !tafByIcao[code]) {
        tafByIcao[code] = item;
      }
    }
  }

  const stations = icaos.map((icao) =>
    buildStationResponse(icao, metarByIcao[icao], tafByIcao[icao], upstreamReachable, fetchedAt)
  );

  return { fetchedAt, upstreamReachable, stations };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timeUtc: new Date().toISOString() });
  });

  app.get('/api/weather', async (req: Request, res: Response) => {
    const icaos = parseIcaoList(req.query.ids);
    if (icaos.length === 0) {
      res.status(400).json({
        error: 'Provide at least one valid 4-character ICAO airport code using ?ids=HKJK,HKMO',
      });
      return;
    }
    const invalid = icaos.filter((code) => !ICAO_PATTERN.test(code));
    if (invalid.length > 0) {
      res.status(400).json({
        error: `Invalid ICAO code format: ${invalid.join(', ')}. ICAO codes must be 4 alphanumeric characters (e.g. HKJK).`,
      });
      return;
    }

    const result = await fetchStationsWeather(icaos);
    res.json(result);
  });

  app.get('/api/weather/:icao', async (req: Request, res: Response) => {
    const icao = String(req.params.icao ?? '').trim().toUpperCase();
    if (!ICAO_PATTERN.test(icao)) {
      res.status(400).json({
        error: 'Invalid ICAO code format. Enter a 4-character ICAO identifier such as HKJK or FAOR.',
      });
      return;
    }

    const result = await fetchStationsWeather([icao]);
    res.json(result.stations[0]);
  });

  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FlightOps Assistant listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FlightOps Assistant server:', err);
  process.exit(1);
});
