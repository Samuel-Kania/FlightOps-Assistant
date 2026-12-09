import { jsPDF } from 'jspdf';
import { findAirportByIcao } from '../data/airports';
import { FlightPlanRecord } from '../types/flightOps';
import {
  FUEL_UNIT_SHORT,
  formatDurationClock,
  formatDurationHm,
  getAllFuelEquivalents,
} from './aviationMath';

export function exportFlightPlanPdf(plan: FlightPlanRecord): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const depAirport = findAirportByIcao(plan.departureIcao);
  const destAirport = findAirportByIcao(plan.destinationIcao);
  const altAirport = findAirportByIcao(plan.alternateIcao);

  let y = 0;

  // Navy header band
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('FLIGHTOPS ASSISTANT', margin, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text('OPERATIONAL FLIGHT PLAN & DISPATCH SUMMARY', margin, 20);

  const generatedUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  doc.setFontSize(8.5);
  doc.text(`Flight ID: ${plan.flightId || 'N/A'}`, pageWidth - margin, 12, { align: 'right' });
  doc.text(`Generated: ${generatedUtc}`, pageWidth - margin, 18, { align: 'right' });
  doc.text(`Ref: ${plan.id.slice(0, 8).toUpperCase()}`, pageWidth - margin, 24, { align: 'right' });

  y = 38;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7.5, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y + 7.5, margin + contentWidth, y + 7.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(11, 31, 58);
    doc.text(title, margin + 2.5, y + 5.1);
    y += 11;
  };

  const drawKeyValueGrid = (rows: Array<[string, string, string, string]>) => {
    const colW = contentWidth / 2;
    for (const [k1, v1, k2, v2] of rows) {
      ensureSpace(10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(k1, margin + 1, y);
      doc.text(k2, margin + colW + 2, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(v1 || '—', margin + 1, y + 4.5);
      doc.text(v2 || '—', margin + colW + 2, y + 4.5);

      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 7, margin + contentWidth, y + 7);
      y += 10.5;
    }
  };

  // Section 1: Flight & Aircraft Identification
  drawSectionHeader('1. FLIGHT & AIRCRAFT IDENTIFICATION');
  drawKeyValueGrid([
    ['FLIGHT IDENTIFICATION', plan.flightId || '—', 'AIRCRAFT REGISTRATION', plan.aircraftRegistration || '—'],
    ['AIRCRAFT TYPE', plan.aircraftType || '—', 'CRUISING SPEED', `${plan.cruiseSpeedKt} kt TAS`],
  ]);

  // Section 2: Route & Timing
  drawSectionHeader('2. ROUTE & SCHEDULE (UTC)');
  const depLabel = depAirport
    ? `${depAirport.icao} / ${depAirport.iata} — ${depAirport.name}`
    : plan.departureIcao || '—';
  const destLabel = destAirport
    ? `${destAirport.icao} / ${destAirport.iata} — ${destAirport.name}`
    : plan.destinationIcao || '—';
  const altLabel = altAirport
    ? `${altAirport.icao} / ${altAirport.iata} — ${altAirport.name}`
    : plan.alternateIcao || 'None specified';

  drawKeyValueGrid([
    ['DEPARTURE AERODROME', depLabel.slice(0, 48), 'DESTINATION AERODROME', destLabel.slice(0, 48)],
    ['ALTERNATE AERODROME', altLabel.slice(0, 48), 'GREAT-CIRCLE DISTANCE', plan.distanceNm ? `${plan.distanceNm} NM (${plan.distanceKm} km)` : 'Manual route'],
    [
      'PLANNED DEPARTURE (UTC)',
      `${plan.departureDateUtc || '—'} · ${plan.departureTimeUtc || '--:--'} UTC`,
      'ESTIMATED DURATION (ETE)',
      `${formatDurationHm(plan.estimatedDurationMin)} (${formatDurationClock(plan.estimatedDurationMin)})`,
    ],
    ['ESTIMATED ARRIVAL (ETA)', plan.estimatedArrivalUtc || '--:-- UTC', 'ROUTE STRING', (plan.routeDescription || 'Direct').slice(0, 48)],
  ]);

  if (plan.routeDescription && plan.routeDescription.length > 48) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('FULL PLANNED ROUTE DESCRIPTION', margin + 1, y);
    y += 4;
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const wrappedRoute = doc.splitTextToSize(plan.routeDescription, contentWidth - 2);
    doc.text(wrappedRoute, margin + 1, y);
    y += wrappedRoute.length * 4 + 4;
  }

  // Section 3: Fuel Requirements Breakdown
  drawSectionHeader(`3. ESTIMATED FUEL REQUIREMENTS (${FUEL_UNIT_SHORT[plan.fuel.unit].toUpperCase()})`);
  const u = plan.fuel.unit;
  const uShort = FUEL_UNIT_SHORT[u];
  const fuelRows: Array<{ label: string; value: number }> = [
    { label: 'Trip Fuel', value: plan.fuel.trip },
    { label: 'Contingency Fuel', value: plan.fuel.contingency },
    { label: 'Alternate Fuel', value: plan.fuel.alternate },
    { label: 'Final Reserve Fuel', value: plan.fuel.finalReserve },
    { label: 'Additional Fuel', value: plan.fuel.additional },
  ];

  // Table header
  ensureSpace(45);
  doc.setFillColor(18, 46, 84);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Fuel Component', margin + 2, y + 4.8);
  doc.text(`Entered (${uShort})`, margin + 78, y + 4.8, { align: 'right' });
  doc.text('Mass (kg)', margin + 108, y + 4.8, { align: 'right' });
  doc.text('Mass (lbs)', margin + 138, y + 4.8, { align: 'right' });
  doc.text('Volume (L)', margin + 165, y + 4.8, { align: 'right' });
  doc.text('Share', margin + contentWidth - 2, y + 4.8, { align: 'right' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  for (let i = 0; i < fuelRows.length; i++) {
    const row = fuelRows[i];
    const eq = getAllFuelEquivalents(row.value, u);
    const pct = plan.fuel.total > 0 ? ((row.value / plan.fuel.total) * 100).toFixed(1) : '0.0';
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 6.5, 'F');
    }
    doc.setTextColor(15, 23, 42);
    doc.text(row.label, margin + 2, y + 4.5);
    doc.text(row.value.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 78, y + 4.5, { align: 'right' });
    doc.text(eq.kg.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 108, y + 4.5, { align: 'right' });
    doc.text(eq.lbs.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 138, y + 4.5, { align: 'right' });
    doc.text(eq.L.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 165, y + 4.5, { align: 'right' });
    doc.text(`${pct}%`, margin + contentWidth - 2, y + 4.5, { align: 'right' });
    y += 6.5;
  }

  // Total row
  const totalEq = getAllFuelEquivalents(plan.fuel.total, u);
  doc.setFillColor(239, 246, 255);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setDrawColor(29, 78, 216);
  doc.line(margin, y, margin + contentWidth, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(11, 31, 58);
  doc.text('TOTAL ESTIMATED FUEL', margin + 2, y + 5.1);
  doc.text(`${plan.fuel.total.toLocaleString('en-US', { maximumFractionDigits: 1 })} ${uShort}`, margin + 78, y + 5.1, { align: 'right' });
  doc.text(totalEq.kg.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 108, y + 5.1, { align: 'right' });
  doc.text(totalEq.lbs.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 138, y + 5.1, { align: 'right' });
  doc.text(totalEq.L.toLocaleString('en-US', { maximumFractionDigits: 1 }), margin + 165, y + 5.1, { align: 'right' });
  doc.text('100.0%', margin + contentWidth - 2, y + 5.1, { align: 'right' });
  y += 12;

  // Section 4: Weather Briefing Summary
  drawSectionHeader('4. WEATHER BRIEFING SUMMARY');
  const weatherText = plan.weatherSummary.trim() || 'No live weather briefing attached at time of preparation.';
  const wrappedWeather = doc.splitTextToSize(weatherText, contentWidth - 6);
  const weatherBoxH = Math.max(14, wrappedWeather.length * 4.2 + 6);
  ensureSpace(weatherBoxH + 4);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, weatherBoxH, 'FD');
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text(wrappedWeather, margin + 3, y + 5);
  y += weatherBoxH + 6;

  // Section 5: Mass & Balance Summary (if attached)
  if (plan.massBalanceSummary && plan.massBalanceSummary.trim()) {
    drawSectionHeader('5. MASS & BALANCE SUMMARY');
    const wrappedMb = doc.splitTextToSize(plan.massBalanceSummary.trim(), contentWidth - 6);
    const mbBoxH = Math.max(14, wrappedMb.length * 4.2 + 6);
    ensureSpace(mbBoxH + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, mbBoxH, 'FD');
    doc.setFont('courier', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text(wrappedMb, margin + 3, y + 5);
    y += mbBoxH + 6;
  }

  // Additional Remarks
  drawSectionHeader(
    plan.massBalanceSummary && plan.massBalanceSummary.trim()
      ? '6. ADDITIONAL OPERATIONAL REMARKS'
      : '5. ADDITIONAL OPERATIONAL REMARKS'
  );
  const remarksText = plan.remarks.trim() || 'None.';
  const wrappedRemarks = doc.splitTextToSize(remarksText, contentWidth - 6);
  const remarksH = Math.max(12, wrappedRemarks.length * 4.4 + 6);
  ensureSpace(remarksH + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(wrappedRemarks, margin + 2, y + 4);
  y += remarksH + 6;

  // Sign-off footer
  ensureSpace(18);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, pageHeight - 18, pageWidth - margin, pageHeight - 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'FlightOps Assistant — Dispatch Planning Document. For planning preparation only; verify against official AIP, NOTAMs, and certified dispatch sources prior to flight.',
    margin,
    pageHeight - 12
  );

  const safeFlightId = (plan.flightId || 'FLIGHTPLAN').replace(/[^A-Za-z0-9_-]/g, '');
  const safeRoute = `${plan.departureIcao || 'DEP'}-${plan.destinationIcao || 'DEST'}`;
  doc.save(`FlightPlan_${safeFlightId}_${safeRoute}.pdf`);
}

