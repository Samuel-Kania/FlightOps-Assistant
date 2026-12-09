import { jsPDF } from 'jspdf';
import {
  AssessmentOutcome,
  MassBalanceCalculationResult,
  MassBalanceRecord,
} from '../types/massBalance';
import {
  formatArmDisplay,
  formatMassDisplay,
  formatMomentDisplay,
} from './massBalanceMath';

function getOutcomeRgb(outcome: AssessmentOutcome): {
  bg: [number, number, number];
  border: [number, number, number];
  text: [number, number, number];
} {
  switch (outcome) {
    case 'pass':
      return {
        bg: [236, 253, 245],
        border: [22, 163, 74],
        text: [21, 128, 61],
      };
    case 'review-required':
      return {
        bg: [255, 251, 235],
        border: [217, 119, 6],
        text: [180, 83, 9],
      };
    case 'over-limit':
      return {
        bg: [254, 242, 242],
        border: [220, 38, 38],
        text: [185, 28, 28],
      };
    case 'insufficient-data':
    default:
      return {
        bg: [241, 245, 249],
        border: [100, 116, 139],
        text: [51, 65, 85],
      };
  }
}

export function exportMassBalancePdf(
  record: MassBalanceRecord,
  calc: MassBalanceCalculationResult
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const { config } = record;
  const mUnit = config.massUnit;
  const aUnit = config.armUnit;

  let y = 0;

  // Navy header band
  doc.setFillColor(11, 31, 58);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('FLIGHTOPS ASSISTANT', margin, 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text('AIRCRAFT LOAD & BALANCE REPORT (EDUCATIONAL PLANNING)', margin, 19.5);

  const generatedUtc = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  doc.setFontSize(8.5);
  doc.text(`Flight ID: ${record.flightId || 'N/A'}`, pageWidth - margin, 11.5, {
    align: 'right',
  });
  doc.text(`Reg: ${config.registration || 'Unspecified'}`, pageWidth - margin, 17.5, {
    align: 'right',
  });
  doc.text(`Generated: ${generatedUtc}`, pageWidth - margin, 23.5, {
    align: 'right',
  });

  y = 36;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      y = 16;
    }
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(14);
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y + 7, margin + contentWidth, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(11, 31, 58);
    doc.text(title, margin + 2.5, y + 4.8);
    y += 10.5;
  };

  // Prominent Aircraft Loading Assessment Banner
  const badgeStyle = getOutcomeRgb(calc.assessment.outcome);
  const wrappedHeadline = doc.splitTextToSize(calc.assessment.headline, contentWidth - 8);
  const bannerH = 12 + wrappedHeadline.length * 4.2;
  ensureSpace(bannerH + 4);
  doc.setFillColor(...badgeStyle.bg);
  doc.setDrawColor(...badgeStyle.border);
  doc.setLineWidth(0.5);
  doc.rect(margin, y, contentWidth, bannerH, 'FD');
  doc.setLineWidth(0.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...badgeStyle.text);
  doc.text(`AIRCRAFT LOADING ASSESSMENT: ${calc.assessment.label}`, margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(wrappedHeadline, margin + 4, y + 11.5);
  y += bannerH + 6;

  // Section 1: Aircraft & Flight Identification
  drawSectionHeader('1. AIRCRAFT & FLIGHT IDENTIFICATION');
  const colW = contentWidth / 2;
  const idRows: Array<[string, string, string, string]> = [
    ['AIRCRAFT TYPE', config.aircraftType || '—', 'REGISTRATION', config.registration || 'Unspecified'],
    ['FLIGHT IDENTIFICATION', record.flightId || '—', 'ROUTE', `${record.departureIcao || '—'} → ${record.destinationIcao || '—'}`],
    ['CONFIGURATION PROFILE', (config.configurationName || '—').slice(0, 46), 'VERIFICATION', config.isVerified ? 'Verified Configuration' : 'Pending W&B Verification'],
    ['CALCULATION METHOD', config.calculationMethod === 'index-mac' ? 'Index & %MAC' : 'Arm & Moment (M = m × arm)', 'UNITS', `${mUnit} · ${aUnit}`],
  ];
  for (const [k1, v1, k2, v2] of idRows) {
    ensureSpace(10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k1, margin + 1, y);
    doc.text(k2, margin + colW + 2, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(v1, margin + 1, y + 4.3);
    doc.text(v2, margin + colW + 2, y + 4.3);

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 6.6, margin + contentWidth, y + 6.6);
    y += 9.5;
  }

  // Section 2: Mass & Balance Summary
  drawSectionHeader('2. MASS, MOMENT & CENTRE OF GRAVITY SUMMARY');
  ensureSpace(40);
  doc.setFillColor(18, 46, 84);
  doc.rect(margin, y, contentWidth, 6.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Load Condition', margin + 2, y + 4.6);
  doc.text(`Mass (${mUnit})`, margin + 72, y + 4.6, { align: 'right' });
  doc.text(`Limit (${mUnit})`, margin + 104, y + 4.6, { align: 'right' });
  doc.text(`Moment (${mUnit}·${aUnit})`, margin + 144, y + 4.6, { align: 'right' });
  doc.text(`CG (${aUnit})`, margin + contentWidth - 2, y + 4.6, { align: 'right' });
  y += 6.8;

  const summaryRows = [
    {
      label: 'Basic Empty Mass (BEM)',
      mass: formatMassDisplay(calc.bem, mUnit),
      limit: 'Weighing Report',
      moment: formatMomentDisplay(calc.bemMoment, mUnit, aUnit),
      cg: formatArmDisplay(config.bemArm, aUnit),
      bold: false,
    },
    {
      label: `Passengers (${calc.totalAdults}A / ${calc.totalChildren}C / ${calc.totalInfants}I)`,
      mass: formatMassDisplay(calc.totalPassengerMass, mUnit),
      limit: record.passengerMassMode === 'standard' ? 'Standard masses' : 'Individual masses',
      moment: formatMomentDisplay(calc.totalPassengerMoment, mUnit, aUnit),
      cg: '—',
      bold: false,
    },
    {
      label: 'Baggage & Cargo Total',
      mass: formatMassDisplay(calc.totalBaggageAndCargoMass, mUnit),
      limit: 'Per compartment',
      moment: formatMomentDisplay(calc.totalBaggageAndCargoMoment, mUnit, aUnit),
      cg: '—',
      bold: false,
    },
    {
      label: 'Zero Fuel Mass (ZFM)',
      mass: formatMassDisplay(calc.zfm, mUnit),
      limit: config.mzfm !== null ? formatMassDisplay(config.mzfm, mUnit) : 'N/A',
      moment: formatMomentDisplay(calc.zfmMoment, mUnit, aUnit),
      cg: formatArmDisplay(calc.zfmCg, aUnit, calc.zfmMacPct),
      bold: true,
    },
    {
      label: `Take-off Fuel (${config.fuelTypeLabel}, ${record.fuelDensityKgPerL} kg/L)`,
      mass: formatMassDisplay(calc.takeoffFuelMass, mUnit),
      limit: `${calc.takeoffFuelVolumeL.toLocaleString('en-US')} L`,
      moment: formatMomentDisplay(calc.takeoffFuelMoment, mUnit, aUnit),
      cg: '—',
      bold: false,
    },
    {
      label: 'Take-off Mass (TOM)',
      mass: formatMassDisplay(calc.tom, mUnit),
      limit: formatMassDisplay(config.mtom, mUnit),
      moment: formatMomentDisplay(calc.tomMoment, mUnit, aUnit),
      cg: formatArmDisplay(calc.tomCg, aUnit, calc.tomMacPct),
      bold: true,
    },
    {
      label: 'Less: Planned Trip Fuel Burn',
      mass: `−${formatMassDisplay(calc.tripFuelBurnMass, mUnit)}`,
      limit: 'Fuel burn',
      moment: '—',
      cg: '—',
      bold: false,
    },
    {
      label: 'Estimated Landing Mass (LM)',
      mass: formatMassDisplay(calc.lm, mUnit),
      limit: formatMassDisplay(config.mlm, mUnit),
      moment: formatMomentDisplay(calc.lmMoment, mUnit, aUnit),
      cg: formatArmDisplay(calc.lmCg, aUnit, calc.lmMacPct),
      bold: true,
    },
  ];

  for (let i = 0; i < summaryRows.length; i++) {
    const r = summaryRows[i];
    ensureSpace(7);
    if (r.bold) {
      doc.setFillColor(239, 246, 255);
      doc.rect(margin, y, contentWidth, 6.8, 'F');
    } else if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 6.4, 'F');
    }
    doc.setFont('helvetica', r.bold ? 'bold' : 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(r.label.slice(0, 40), margin + 2, y + 4.4);
    doc.text(r.mass, margin + 72, y + 4.4, { align: 'right' });
    doc.text(r.limit, margin + 104, y + 4.4, { align: 'right' });
    doc.text(r.moment, margin + 144, y + 4.4, { align: 'right' });
    doc.text(r.cg, margin + contentWidth - 2, y + 4.4, { align: 'right' });
    y += r.bold ? 6.8 : 6.4;
  }
  y += 5;

  // Section 3: Station Breakdown (Passengers, Baggage/Cargo, Fuel)
  drawSectionHeader('3. LOADING DISTRIBUTION BY STATION');
  ensureSpace(16);
  doc.setFillColor(18, 46, 84);
  doc.rect(margin, y, contentWidth, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Station / Compartment', margin + 2, y + 4.4);
  doc.text('Detail', margin + 76, y + 4.4);
  doc.text(`Mass (${mUnit})`, margin + 124, y + 4.4, { align: 'right' });
  doc.text(`Arm (${aUnit})`, margin + 149, y + 4.4, { align: 'right' });
  doc.text('Moment', margin + contentWidth - 2, y + 4.4, { align: 'right' });
  y += 6.5;

  const nonBemRows = calc.stationRows.filter((s) => s.group !== 'bem');
  for (let i = 0; i < nonBemRows.length; i++) {
    const st = nonBemRows[i];
    ensureSpace(6.5);
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 6.2, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(st.name.slice(0, 38), margin + 2, y + 4.2);
    doc.setTextColor(71, 85, 105);
    doc.text(st.detail.slice(0, 22), margin + 76, y + 4.2);
    doc.setTextColor(15, 23, 42);
    doc.text(formatMassDisplay(st.mass, mUnit), margin + 124, y + 4.2, { align: 'right' });
    doc.text(formatArmDisplay(st.arm, aUnit), margin + 149, y + 4.2, { align: 'right' });
    doc.text(formatMomentDisplay(st.moment, mUnit, aUnit), margin + contentWidth - 2, y + 4.2, {
      align: 'right',
    });
    y += 6.2;
  }
  y += 5;

  // Section 4: Individual Parameter Results, Margins & Utilisation
  drawSectionHeader('4. INDIVIDUAL PARAMETER RESULTS & MASS UTILISATION');
  ensureSpace(16);
  doc.setFillColor(18, 46, 84);
  doc.rect(margin, y, contentWidth, 6.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text('Parameter', margin + 2, y + 4.4);
  doc.text('Calculated', margin + 70, y + 4.4, { align: 'right' });
  doc.text('Limit', margin + 104, y + 4.4, { align: 'right' });
  doc.text('Margin', margin + 134, y + 4.4, { align: 'right' });
  doc.text('Util %', margin + 153, y + 4.4, { align: 'right' });
  doc.text('Status', margin + contentWidth - 2, y + 4.4, { align: 'right' });
  y += 6.5;

  for (let i = 0; i < calc.assessment.details.length; i++) {
    const item = calc.assessment.details[i];
    ensureSpace(6.5);
    if (i % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 6.2, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(15, 23, 42);
    doc.text(item.parameter.slice(0, 28), margin + 2, y + 4.2);
    doc.text(item.calculatedDisplay, margin + 70, y + 4.2, { align: 'right' });
    doc.text(item.limitDisplay.slice(0, 22), margin + 104, y + 4.2, { align: 'right' });
    doc.text(item.marginDisplay.slice(0, 18), margin + 134, y + 4.2, { align: 'right' });
    doc.text(item.utilisationDisplay, margin + 153, y + 4.2, { align: 'right' });

    const statusLabel =
      item.status === 'within-limit'
        ? 'WITHIN LIMIT'
        : item.status === 'review-required'
          ? 'REVIEW REQ'
          : item.status === 'over-limit'
            ? 'OVER LIMIT'
            : 'INSUFF DATA';
    if (item.status === 'over-limit') doc.setTextColor(185, 28, 28);
    else if (item.status === 'review-required') doc.setTextColor(180, 83, 9);
    else if (item.status === 'within-limit') doc.setTextColor(21, 128, 61);
    else doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.text(statusLabel, margin + contentWidth - 2, y + 4.2, { align: 'right' });
    y += 6.2;
  }
  y += 5;

  // Section 5: Recommendations, Assumptions & Warnings
  drawSectionHeader('5. RECOMMENDATIONS, ASSUMPTIONS & WARNINGS');
  const notesLines: string[] = [
    `Passenger Mass Basis: ${
      record.passengerMassMode === 'standard'
        ? `Configurable standard masses (Adult ${record.standardPassengerMasses.adult} ${mUnit}, Child ${record.standardPassengerMasses.child} ${mUnit}, Infant ${record.standardPassengerMasses.infant} ${mUnit}).`
        : 'Individual entered passenger masses.'
    }`,
    `Source Reference: ${config.sourceReference || 'Not specified — operator must verify against official Aircraft Weight & Balance Manual and Weighing Report.'}`,
    ...calc.assessment.recommendations.map((rec) => `• ${rec}`),
  ];
  if (record.remarks.trim()) {
    notesLines.push(`Dispatch Remarks: ${record.remarks.trim()}`);
  }

  for (const line of notesLines) {
    const wrapped = doc.splitTextToSize(line, contentWidth - 4);
    ensureSpace(wrapped.length * 4.2 + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    doc.text(wrapped, margin + 2, y + 3.5);
    y += wrapped.length * 4.2 + 1.8;
  }

  // Footer
  ensureSpace(15);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'FlightOps Assistant — Educational Mass & Balance Planning Summary. Not a substitute for certified airline loadsheets or approved AFM/POH calculations.',
    margin,
    pageHeight - 10
  );

  const safeFlight = (record.flightId || 'LOADSHEET').replace(/[^A-Za-z0-9_-]/g, '');
  const safeReg = (config.registration || config.aircraftType || 'ACFT').replace(
    /[^A-Za-z0-9_-]/g,
    ''
  );
  doc.save(`MassBalance_${safeFlight}_${safeReg}.pdf`);
}
