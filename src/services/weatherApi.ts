import { WeatherStationReport } from '../types/flightOps';
import { formatUtcTimeShort } from '../utils/aviationMath';

export interface MultiWeatherResponse {
  fetchedAt: string;
  upstreamReachable: boolean;
  stations: WeatherStationReport[];
}

export async function fetchMultipleStationsWeather(
  icaos: string[],
  signal?: AbortSignal
): Promise<MultiWeatherResponse> {
  const cleaned = icaos.map((c) => c.trim().toUpperCase()).filter(Boolean);
  const res = await fetch(`/api/weather?ids=${encodeURIComponent(cleaned.join(','))}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(
      typeof errPayload.error === 'string'
        ? errPayload.error
        : 'Unable to retrieve aviation weather data.'
    );
  }

  return (await res.json()) as MultiWeatherResponse;
}

export async function fetchSingleStationWeather(
  icao: string,
  signal?: AbortSignal
): Promise<WeatherStationReport> {
  const cleaned = icao.trim().toUpperCase();
  const res = await fetch(`/api/weather/${encodeURIComponent(cleaned)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(
      typeof errPayload.error === 'string'
        ? errPayload.error
        : `Unable to retrieve weather for ${cleaned}.`
    );
  }

  return (await res.json()) as WeatherStationReport;
}

export function formatWindText(
  dir: string | number | null,
  spd: number | null,
  gust: number | null
): string {
  if (spd === null && dir === null) return 'Not reported';
  if (spd === 0) return 'Calm (000° / 0 kt)';
  const dirStr =
    dir === 'VRB'
      ? 'VRB'
      : typeof dir === 'number'
      ? `${String(Math.round(dir)).padStart(3, '0')}°`
      : dir
      ? String(dir)
      : '---°';
  const spdStr = spd !== null ? `${spd} kt` : '-- kt';
  const gustStr = gust !== null ? ` G${gust} kt` : '';
  return `${dirStr} at ${spdStr}${gustStr}`;
}

function formatMetersDisplay(meters: number): string {
  if (meters >= 9999) return '10+ km (≥ 10,000 m)';
  if (meters < 1000) return `${Math.round(meters).toLocaleString('en-US')} m`;
  const km = Math.round((meters / 1000) * 10) / 10;
  const kmText = Number.isInteger(km) ? String(km) : km.toFixed(1);
  return `${kmText} km (${Math.round(meters).toLocaleString('en-US')} m)`;
}

function parseStatuteMilesValue(raw: string): number | null {
  const cleaned = raw.replace(/SM$/i, '').replace(/^[PM]/i, '').trim();
  const mixedMatch = /^(\d+)\s+(\d+)\/(\d+)$/.exec(cleaned);
  if (mixedMatch) {
    const whole = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    return den > 0 ? whole + num / den : null;
  }
  const fracMatch = /^(\d+)\/(\d+)$/.exec(cleaned);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    return den > 0 ? num / den : null;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractIcaoMetersFromRawMetar(rawMetar?: string | null): string | null {
  if (!rawMetar) return null;
  const tokens = rawMetar.trim().toUpperCase().split(/\s+/);
  if (tokens.includes('CAVOK')) return '10+ km (CAVOK)';

  // Locate wind token (e.g. 05010KT, VRB03KT, 22012G20MPS)
  const windIdx = tokens.findIndex((t) => /^(?:\d{3}|VRB)\d{2,3}(?:G\d{2,3})?(?:KT|MPS|KMH)$/.test(t));
  if (windIdx === -1) return null;

  let nextIdx = windIdx + 1;
  // Skip optional variable wind direction token (e.g. 180V260)
  if (nextIdx < tokens.length && /^\d{3}V\d{3}$/.test(tokens[nextIdx])) {
    nextIdx += 1;
  }

  const visToken = tokens[nextIdx];
  if (!visToken) return null;

  if (visToken === '9999') return '10+ km (≥ 10,000 m)';
  const meterMatch = /^(\d{4})(?:[NSEW]{1,2}|NDV)?$/.exec(visToken);
  if (meterMatch) {
    const meters = Number(meterMatch[1]);
    if (Number.isFinite(meters)) {
      return formatMetersDisplay(meters);
    }
  }
  return null;
}

export function formatVisibilityText(
  visib: string | number | null,
  rawMetar?: string | null
): string {
  const icaoFormatted = extractIcaoMetersFromRawMetar(rawMetar);
  if (icaoFormatted) return icaoFormatted;

  if (visib === null || visib === undefined || visib === '') return 'Not reported';
  const raw = String(visib).trim().toUpperCase();
  if (raw === 'CAVOK') return '10+ km (CAVOK)';
  if (raw === '9999' || raw === '6+') return '10+ km';
  if (raw === '10+' || raw === 'P6SM' || raw === '10SM') return '16+ km';

  const smValue = parseStatuteMilesValue(raw.replace(/\+$/, ''));
  if (smValue !== null) {
    const rawMeters = smValue * 1609.344;
    const roundedMeters = rawMeters < 1000 ? Math.round(rawMeters / 50) * 50 : Math.round(rawMeters / 100) * 100;
    if (raw.endsWith('+')) {
      const km = Math.round((roundedMeters / 1000) * 10) / 10;
      return `${km}+ km`;
    }
    return formatMetersDisplay(roundedMeters);
  }
  return 'Not reported';
}

export function formatCloudsText(
  clouds: Array<{ cover: string; baseFt: number | null }>
): string {
  if (!clouds || clouds.length === 0) return 'No significant cloud reported';
  const coverMap: Record<string, string> = {
    CLR: 'Clear',
    SKC: 'Sky Clear',
    CAVOK: 'CAVOK',
    FEW: 'Few',
    SCT: 'Scattered',
    BKN: 'Broken',
    OVC: 'Overcast',
    OVX: 'Obscured',
  };
  return clouds
    .map((layer) => {
      const label = coverMap[layer.cover] ?? layer.cover;
      if (layer.baseFt !== null) {
        return `${label} ${layer.baseFt.toLocaleString('en-US')} ft`;
      }
      return label;
    })
    .join(' · ');
}

export function buildWeatherBriefingText(report: WeatherStationReport): string {
  if (!report.available || (!report.metar && !report.taf)) {
    return `${report.icao}: Live aviation weather unavailable at ${formatUtcTimeShort(report.fetchedAt)}.`;
  }
  const lines: string[] = [];
  if (report.metar) {
    const m = report.metar;
    lines.push(
      `${report.icao} METAR (${formatUtcTimeShort(m.observationTime)}): ${m.raw}`
    );
    const wind = formatWindText(m.windDirection, m.windSpeedKt, m.windGustKt);
    const vis = formatVisibilityText(m.visibility, m.raw);
    const tempDew =
      m.temperatureC !== null || m.dewPointC !== null
        ? `${m.temperatureC ?? '--'}°C / ${m.dewPointC ?? '--'}°C`
        : 'N/A';
    const qnh = m.pressureHpa !== null ? `${m.pressureHpa} hPa` : 'N/A';
    lines.push(`Decoded: Wind ${wind} | Vis ${vis} | Temp/Dew ${tempDew} | QNH ${qnh} | Clouds: ${formatCloudsText(m.clouds)}`);
  }
  if (report.taf) {
    lines.push(`${report.icao} TAF: ${report.taf.raw}`);
  }
  return lines.join('\n');
}
