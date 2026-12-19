/**
 * Pure-JS Vector PDF 1.4 Exporter (zero dependencies, zero UI screenshots).
 * Converts shared DrawingScene IR + fabrication schedules + BOM directly into vector PDF pages.
 * Page format: A4 Landscape (841.89 x 595.28 pt), Y-up PDF user space.
 */

import { buildAllViews } from './views.js?v=29';
import { formatCoordPair, formatDims2D, formatLength } from '../engine/units.js?v=29';

const PAGE_W = 841.89;
const PAGE_H = 595.28;

function hexToRgb01(hex) {
  if (!hex || hex === 'none') return null;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.09, 0.09, 0.09];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function fmt(n) {
  return Number(n).toFixed(2);
}

/**
 * Sanitize UTF-8 strings to PDF WinAnsiEncoding octal escapes & ASCII.
 */
function pdfStr(raw) {
  const s = String(raw ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/[—–]/g, '-')
    .replace(/≈/g, '~')
    .replace(/•/g, '*')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/Ω/g, 'Ohm')
    .replace(/µ/g, 'u')
    .replace(/↑/g, '^')
    .replace(/↓/g, 'v')
    .replace(/→/g, '->');

  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (s[i] === '\\') out += '\\\\';
    else if (s[i] === '(') out += '\\(';
    else if (s[i] === ')') out += '\\)';
    else if (code === 0x00b0) out += '\\260'; // degree
    else if (code === 0x00d7) out += '\\327'; // multiply
    else if (code === 0x00d8) out += '\\330'; // diameter
    else if (code >= 32 && code <= 126) out += s[i];
    else out += ' ';
  }
  return `(${out})`;
}

class PdfPageCanvas {
  constructor() {
    this.ops = [];
  }

  raw(line) {
    this.ops.push(line);
  }

  setStroke(hex, width = 1, dash = null) {
    const rgb = hexToRgb01(hex || '#161616');
    if (!rgb) return false;
    this.ops.push(`${fmt(rgb[0])} ${fmt(rgb[1])} ${fmt(rgb[2])} RG`);
    this.ops.push(`${fmt(width)} w`);
    if (dash) {
      this.ops.push(`[${dash}] 0 d`);
    } else {
      this.ops.push('[] 0 d');
    }
    return true;
  }

  setFill(hex) {
    const rgb = hexToRgb01(hex);
    if (!rgb) return false;
    this.ops.push(`${fmt(rgb[0])} ${fmt(rgb[1])} ${fmt(rgb[2])} rg`);
    return true;
  }

  line(x1, y1, x2, y2, hex = '#161616', width = 1, dash = null) {
    this.setStroke(hex, width, dash);
    this.ops.push(`${fmt(x1)} ${fmt(y1)} m ${fmt(x2)} ${fmt(y2)} l S`);
  }

  rect(x, y, w, h, { fill = null, stroke = '#161616', width = 0.8, dash = null } = {}) {
    const hasFill = fill && fill !== 'none' && this.setFill(fill);
    const hasStroke = stroke && stroke !== 'none' && this.setStroke(stroke, width, dash);
    if (!hasFill && !hasStroke) return;
    this.ops.push(`${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)} re ${hasFill && hasStroke ? 'B' : hasFill ? 'f' : 'S'}`);
  }

  polygon(points, { fill = null, stroke = '#161616', width = 0.8, dash = null } = {}) {
    if (!points || points.length < 2) return;
    const hasFill = fill && fill !== 'none' && this.setFill(fill);
    const hasStroke = stroke && stroke !== 'none' && this.setStroke(stroke, width, dash);
    if (!hasFill && !hasStroke) return;
    const [x0, y0] = points[0];
    const parts = [`${fmt(x0)} ${fmt(y0)} m`];
    for (let i = 1; i < points.length; i += 1) {
      parts.push(`${fmt(points[i][0])} ${fmt(points[i][1])} l`);
    }
    parts.push('h');
    parts.push(hasFill && hasStroke ? 'B' : hasFill ? 'f' : 'S');
    this.ops.push(parts.join(' '));
  }

  circle(cx, cy, r, { fill = null, stroke = '#161616', width = 0.8 } = {}) {
    const hasFill = fill && fill !== 'none' && this.setFill(fill);
    const hasStroke = stroke && stroke !== 'none' && this.setStroke(stroke, width, null);
    if (!hasFill && !hasStroke) return;
    const k = 0.5522847498 * r;
    const path = [
      `${fmt(cx + r)} ${fmt(cy)} m`,
      `${fmt(cx + r)} ${fmt(cy + k)} ${fmt(cx + k)} ${fmt(cy + r)} ${fmt(cx)} ${fmt(cy + r)} c`,
      `${fmt(cx - k)} ${fmt(cy + r)} ${fmt(cx - r)} ${fmt(cy + k)} ${fmt(cx - r)} ${fmt(cy)} c`,
      `${fmt(cx - r)} ${fmt(cy - k)} ${fmt(cx - k)} ${fmt(cy - r)} ${fmt(cx)} ${fmt(cy - r)} c`,
      `${fmt(cx + k)} ${fmt(cy - r)} ${fmt(cx + r)} ${fmt(cy - k)} ${fmt(cx + r)} ${fmt(cy)} c`,
      hasFill && hasStroke ? 'B' : hasFill ? 'f' : 'S'
    ].join(' ');
    this.ops.push(path);
  }

  arc(cx, cy, r, startDeg, endDeg, stroke = '#6c2bd9', width = 1.1) {
    this.setStroke(stroke, width, null);
    const steps = 24;
    const pts = [];
    for (let i = 0; i <= steps; i += 1) {
      const deg = startDeg + ((endDeg - startDeg) * i) / steps;
      const rad = (deg * Math.PI) / 180;
      pts.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)]);
    }
    const [x0, y0] = pts[0];
    const parts = [`${fmt(x0)} ${fmt(y0)} m`];
    for (let i = 1; i < pts.length; i += 1) {
      parts.push(`${fmt(pts[i][0])} ${fmt(pts[i][1])} l`);
    }
    parts.push('S');
    this.ops.push(parts.join(' '));
  }

  text(x, y, content, { size = 9, color = '#161616', bold = false, mono = false, align = 'left', rotateDeg = 0 } = {}) {
    const fontRef = mono ? (bold ? '/F4' : '/F3') : bold ? '/F2' : '/F1';
    this.setFill(color);
    const lines = String(content ?? '').split('\n');
    const charW = mono ? size * 0.6 : size * 0.51;

    lines.forEach((lineStr, idx) => {
      const estW = lineStr.length * charW;
      let dx = 0;
      if (align === 'center') dx = -estW / 2;
      else if (align === 'right') dx = -estW;

      const rad = (rotateDeg * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const lineYOffset = -idx * (size * 1.25);

      // Position adjusted along rotated text axis
      const px = x + dx * c - lineYOffset * s;
      const py = y + dx * s + lineYOffset * c;

      this.ops.push(
        `BT ${fontRef} ${fmt(size)} Tf ${fmt(c)} ${fmt(s)} ${fmt(-s)} ${fmt(c)} ${fmt(px)} ${fmt(py)} Tm ${pdfStr(lineStr)} Tj ET`
      );
    });
  }

  drawSceneInBox(scene, boxX, boxY, boxW, boxH, title) {
    // Frame box
    this.rect(boxX, boxY, boxW, boxH, { fill: '#ffffff', stroke: '#8d8d8d', width: 0.75 });
    // Header strip
    const headerH = 22;
    this.rect(boxX, boxY + boxH - headerH, boxW, headerH, { fill: '#f4f4f4', stroke: '#8d8d8d', width: 0.75 });
    this.text(boxX + 8, boxY + boxH - 14, title || scene.meta.title, { size: 8.5, bold: true });

    const pad = 22;
    const minX = Number.isFinite(scene.bounds.minX) ? scene.bounds.minX : 0;
    const maxX = Number.isFinite(scene.bounds.maxX) ? scene.bounds.maxX : 1000;
    const minY = Number.isFinite(scene.bounds.minY) ? scene.bounds.minY : 0;
    const maxY = Number.isFinite(scene.bounds.maxY) ? scene.bounds.maxY : 1000;

    const worldW = Math.max(100, maxX - minX);
    const worldH = Math.max(100, maxY - minY);
    const availW = Math.max(40, boxW - pad * 2);
    const availH = Math.max(40, boxH - headerH - pad * 2);
    const scale = Math.min(availW / worldW, availH / worldH);

    const drawnW = worldW * scale;
    const drawnH = worldH * scale;
    const ox = boxX + pad + (availW - drawnW) / 2;
    const oy = boxY + pad + (availH - drawnH) / 2;

    const toX = (wx) => ox + (wx - minX) * scale;
    const toY = (wy) => oy + (wy - minY) * scale;
    const toL = (wl) => wl * scale;

    for (const item of scene.items) {
      const st = item.style || {};
      if (item.kind === 'line') {
        this.line(
          toX(item.x1),
          toY(item.y1),
          toX(item.x2),
          toY(item.y2),
          st.stroke || '#161616',
          Math.max(0.35, (st.width || 1) * 0.55),
          st.dash || null
        );
      } else if (item.kind === 'rect') {
        this.rect(toX(item.x), toY(item.y), toL(item.w), toL(item.h), {
          fill: st.fill,
          stroke: st.stroke,
          width: Math.max(0.35, (st.width || 1) * 0.55),
          dash: st.dash
        });
      } else if (item.kind === 'polygon') {
        this.polygon(
          item.points.map(([px, py]) => [toX(px), toY(py)]),
          {
            fill: st.fill,
            stroke: st.stroke || '#161616',
            width: Math.max(0.35, (st.width || 1) * 0.55),
            dash: st.dash
          }
        );
      } else if (item.kind === 'circle') {
        this.circle(toX(item.cx), toY(item.cy), Math.max(1.0, toL(item.r)), {
          fill: st.fill,
          stroke: st.stroke || '#161616',
          width: Math.max(0.3, (st.width || 1) * 0.55)
        });
      } else if (item.kind === 'arc') {
        this.arc(
          toX(item.cx),
          toY(item.cy),
          toL(item.r),
          item.startDeg,
          item.endDeg,
          st.stroke || '#6c2bd9',
          Math.max(0.5, (st.width || 1.2) * 0.6)
        );
      } else if (item.kind === 'text') {
        const fontSize = Math.max(5.2, Math.min(8.2, (st.size || 9) * 0.65));
        this.text(toX(item.x), toY(item.y), item.content, {
          size: fontSize,
          color: st.color || '#161616',
          bold: Boolean(st.bold),
          mono: Boolean(st.mono),
          align: st.align || 'left',
          rotateDeg: st.rotateDeg || 0
        });
      }
    }

    const invScale = scale > 0 ? Math.round(1 / (scale * 0.352778)) : 1;
    this.text(boxX + boxW - 8, boxY + boxH - 14, `Scale ~1:${invScale} (mm)`, {
      size: 7.5,
      color: '#525252',
      mono: true,
      align: 'right'
    });
  }

  toStreamString() {
    return this.ops.join('\n');
  }
}

function drawPageChrome(page, pageNum, totalPages, spec, sheetTitle, docTitle = 'purple-print') {
  const m = 24;
  // Outer sheet border
  page.rect(m, m, PAGE_W - m * 2, PAGE_H - m * 2, { stroke: '#161616', width: 0.9 });

  // Top title banner
  page.rect(m, PAGE_H - m - 32, PAGE_W - m * 2, 32, { fill: '#f5f5f8', stroke: '#8d8d8d', width: 0.7 });
  page.text(m + 10, PAGE_H - m - 14, `${docTitle || 'purple-print'} - ${sheetTitle} | ClimbFit`, {
    size: 10.5,
    bold: true
  });
  page.text(
    m + 10,
    PAGE_H - m - 26,
    `${spec.sizePreset} (${spec.widthFt}x${spec.heightFt} ft) | ${spec.frameConfig === 'modular' ? 'Modular Frame' : 'Fixed Frame'
    } | ${spec.angleDeg} deg overhang`,
    { size: 8, color: '#525252', mono: true }
  );
  page.text(PAGE_W - m - 10, PAGE_H - m - 19, `Page ${pageNum} of ${totalPages}`, {
    size: 8.5,
    bold: true,
    mono: true,
    align: 'right'
  });

  // Footer note
  page.rect(m, m, PAGE_W - m * 2, 18, { fill: '#f4f4f4', stroke: '#c6c6c6', width: 0.5 });
  page.text(
    m + 8,
    m + 6,
    'Guide only - confirm structure with an engineer before building.',
    { size: 7, color: '#525252' }
  );
  page.text(PAGE_W - m - 8, m + 6, `Date: ${new Date().toISOString().slice(0, 10)}`, {
    size: 7,
    color: '#525252',
    mono: true,
    align: 'right'
  });
}

function drawTable(page, x, yTop, colWidths, headers, rows, { rowH = 16, fontSize = 7.5 } = {}) {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  // Header row
  page.rect(x, yTop - rowH, totalW, rowH, { fill: '#e0e0e0', stroke: '#8d8d8d', width: 0.5 });
  let cx = x;
  headers.forEach((h, idx) => {
    const align = typeof h === 'object' ? h.align || 'left' : 'left';
    const label = typeof h === 'object' ? h.label : h;
    const tx = align === 'right' ? cx + colWidths[idx] - 5 : cx + 5;
    page.text(tx, yTop - rowH + 5, label, { size: fontSize, bold: true, align });
    cx += colWidths[idx];
  });

  let cy = yTop - rowH;
  rows.forEach((row, rIdx) => {
    cy -= rowH;
    page.rect(x, cy, totalW, rowH, {
      fill: rIdx % 2 === 1 ? '#f9f9fb' : '#ffffff',
      stroke: '#d0d0d0',
      width: 0.4
    });
    let rx = x;
    row.forEach((cell, cIdx) => {
      const colMeta = headers[cIdx];
      const align = typeof colMeta === 'object' ? colMeta.align || 'left' : 'left';
      const mono = typeof colMeta === 'object' ? Boolean(colMeta.mono) : false;
      const tx = align === 'right' ? rx + colWidths[cIdx] - 5 : rx + 5;
      page.text(tx, cy + 5, String(cell), { size: fontSize, align, mono });
      rx += colWidths[cIdx];
    });
  });

  return cy;
}

export const PDF_SHEET_DEFS = [
  { id: 'summary', label: 'Specs & Comparison' },
  { id: 'front_side', label: 'Front & Side Views' },
  { id: 'rear_panels', label: 'Frame & Panels' },
  { id: 'drilling', label: 'Drilling & Cut List' },
  { id: 'bom', label: 'Materials & Cost' },
  { id: 'led', label: 'LED Wiring' }
];

/**
 * Generate a multi-page vector PDF Uint8Array from blueprint & validation data.
 * selectedSheets: optional array of sheet IDs from PDF_SHEET_DEFS.
 */
export function generateBlueprintPdfBytes(
  blueprint,
  validation,
  unit = 'mm',
  selectedSheets = null,
  docTitle = 'purple-print'
) {
  const { spec, angleGeometry, frame, bom, comparison, panelLayout, drillingGrid, ledLayout } = blueprint;
  const views = buildAllViews(blueprint, unit);
  const uLen = (mm) => formatLength(mm, unit);

  const activeSet = new Set(
    Array.isArray(selectedSheets) && selectedSheets.length > 0
      ? selectedSheets
      : PDF_SHEET_DEFS.map((s) => s.id)
  );
  const activeDefs = PDF_SHEET_DEFS.filter((s) => activeSet.has(s.id));
  const totalPages = activeDefs.length || 1;

  const builtPages = [];
  let pageNum = 0;

  if (activeSet.has('summary')) {
    pageNum += 1;
    const p1 = new PdfPageCanvas();
    drawPageChrome(p1, pageNum, totalPages, spec, 'Wall Specs & Comparison', docTitle);

    const topY = PAGE_H - 68;
    p1.text(36, topY, 'Wall Specs', { size: 9.5, bold: true, color: '#6c2bd9' });
    let yCursor = drawTable(
      p1,
      36,
      topY - 8,
      [185, 195],
      ['Item', { label: 'Details', mono: true }],
      [
        ['Wall Size', `${spec.sizePreset}: ${formatDims2D(spec.widthMm, spec.heightMm, unit)}${spec.includeKicker ? ` + ${uLen(spec.kickerHeightMm)} kicker` : ''}`],
        ['Area', `${spec.areaSqFt} sq ft (${spec.areaSqM} m2)`],
        ['Frame', spec.frameConfig === 'modular' ? 'Modular (8ft / 4ft)' : 'Fixed Frame'],
        ['Steel Pipe', `${spec.pipeProfile.label} (${spec.pipeKgPerM} kg/m)`],
        ['Plywood', `${spec.plywoodThicknessMm} mm BWP | ${panelLayout.totalStockSheets} sheets`],
        ['Hole Grid', `${drillingGrid.actualCols} cols x ${drillingGrid.actualRows} rows (${spec.gridPitchXMm} mm c/c)`],
        ['Holes & LEDs', `${drillingGrid.totalHoles} holes (M10) | ${drillingGrid.totalLeds} LEDs${spec.includeKicker ? ` (${drillingGrid.kickerHolesCount} on kicker)` : ''}`],
        ['Overhang Angle', `${angleGeometry.angleDeg} deg`],
        ['Overhang Reach / Height', `${uLen(angleGeometry.overhangProjectionMm)} / ${uLen(angleGeometry.wallTopHeightMm)}`],
        ['Hinge Point', formatCoordPair(angleGeometry.hinge.x, angleGeometry.hinge.y, unit)],
        ['Top Pulley', formatCoordPair(angleGeometry.sheave.x, angleGeometry.sheave.y, unit)],
        ['Winch Position', `${formatCoordPair(angleGeometry.winch.x, angleGeometry.winch.y, unit)}`],
        ['Cable Length (Span / Total)', `${uLen(angleGeometry.cableSpanMm)} / ${uLen(angleGeometry.cableTotalMm)}`],
        ['Lock Bar Length', `${uLen(angleGeometry.lockStrutMm)}`]
      ],
      { rowH: 14.5, fontSize: 7.3 }
    );

    p1.text(36, yCursor - 18, 'Cable & Lock Bar by Angle', { size: 9, bold: true, color: '#6c2bd9' });
    drawTable(
      p1,
      36,
      yCursor - 26,
      [110, 135, 135],
      ['Angle', { label: 'Cable Span (mm)', align: 'right', mono: true }, { label: 'Lock Bar (mm)', align: 'right', mono: true }],
      angleGeometry.lockPinTable.map((r) => [`${r.angleDeg} deg`, r.cableSpanMm, r.lockStrutMm]),
      { rowH: 14.5, fontSize: 7.3 }
    );

    const rightX = 434;
    p1.text(rightX, topY, 'Frame Comparison', { size: 9.5, bold: true, color: '#6c2bd9' });
    let ry = drawTable(
      p1,
      rightX,
      topY - 8,
      [142, 115, 115],
      [
        'Item',
        { label: 'Modular', align: 'right', mono: true },
        { label: 'Fixed', align: 'right', mono: true }
      ],
      [
        ['Pipe Length', `${comparison.modular.pipeLengthM} m`, `${comparison.fixed.pipeLengthM} m`],
        ['6 m Pipe Bars', `${comparison.modular.stockPipes6m}`, `${comparison.fixed.stockPipes6m}`],
        ['Pipe Weight', `${comparison.modular.pipeWeightKg} kg`, `${comparison.fixed.pipeWeightKg} kg`],
        ['Seam Bolts', `${comparison.modular.joiningHardwareCount}`, `${comparison.fixed.joiningHardwareCount}`],
        ['Sections', `${comparison.modular.sectionsCount} modules`, `${comparison.fixed.sectionsCount} bay(s)`],
        ['Material Cost', `INR ${comparison.modular.materialSubtotalInr.toLocaleString('en-IN')}`, `INR ${comparison.fixed.materialSubtotalInr.toLocaleString('en-IN')}`],
        ['Total Cost', `INR ${comparison.modular.grandTotalInr.toLocaleString('en-IN')}`, `INR ${comparison.fixed.grandTotalInr.toLocaleString('en-IN')}`]
      ],
      { rowH: 16, fontSize: 7.4 }
    );

    p1.text(rightX, ry - 22, `Checks (${validation.passedCount}/${validation.totalCount} Passed)`, {
      size: 9,
      bold: true,
      color: validation.valid ? '#198038' : '#da1e28'
    });
    drawTable(
      p1,
      rightX,
      ry - 30,
      [82, 238, 52],
      ['Area', 'Check', { label: 'Result', align: 'right', mono: true }],
      validation.checks.map((c) => [c.category, c.label, c.passed ? 'OK' : 'ISSUE']),
      { rowH: 15, fontSize: 7.1 }
    );

    builtPages.push(p1);
  }

  if (activeSet.has('front_side')) {
    pageNum += 1;
    const p2 = new PdfPageCanvas();
    drawPageChrome(p2, pageNum, totalPages, spec, 'Front & Side Views', docTitle);
    p2.drawSceneInBox(views.front, 28, 48, 386, PAGE_H - 110, 'Front View');
    p2.drawSceneInBox(views.side, 424, 48, 390, PAGE_H - 110, `Side View (${spec.angleDeg} deg)`);
    builtPages.push(p2);
  }

  if (activeSet.has('rear_panels')) {
    pageNum += 1;
    const p3 = new PdfPageCanvas();
    drawPageChrome(p3, pageNum, totalPages, spec, 'Frame & Panels', docTitle);
    p3.drawSceneInBox(views.rear, 28, 48, 386, PAGE_H - 110, views.rear.meta.title);
    p3.drawSceneInBox(views.panels, 424, 48, 390, PAGE_H - 110, 'Plywood Panels');
    builtPages.push(p3);
  }

  if (activeSet.has('drilling')) {
    pageNum += 1;
    const p4 = new PdfPageCanvas();
    drawPageChrome(p4, pageNum, totalPages, spec, 'Drilling & Cut List', docTitle);
    p4.drawSceneInBox(views.drilling, 28, 48, 386, PAGE_H - 110, 'Drilling Grid');

    p4.text(428, PAGE_H - 68, `Pipe Cut List (${frame.type === 'modular' ? 'By Module' : 'By Fixed Bay (45 deg Miter)'})`, {
      size: 9,
      bold: true,
      color: '#6c2bd9'
    });
    let schedY = PAGE_H - 80;
    for (const sched of frame.moduleSchedules) {
      if (schedY < 110) break;
      p4.text(
        428,
        schedY,
        `${sched.category} [${sched.typeLabel}] x ${sched.moduleCount} (${sched.moduleIds.join(', ')}) - ${sched.pipeLengthPerModuleM} m / ${sched.weightPerModuleKg} kg ea`,
        { size: 7.5, bold: true }
      );
      schedY = drawTable(
        p4,
        428,
        schedY - 6,
        [188, 92, 96],
        ['Part', { label: 'Length (mm)', align: 'right', mono: true }, { label: 'Qty', align: 'right', mono: true }],
        sched.cutList.map((c) => [c.role, c.cutLengthMm, c.qtyPerModule]),
        { rowH: 14, fontSize: 7.2 }
      );
      schedY -= 16;
    }
    builtPages.push(p4);
  }

  if (activeSet.has('bom')) {
    pageNum += 1;
    builtPages.push(buildBomPdfPage(blueprint, pageNum, totalPages, docTitle));
  }

  if (activeSet.has('led')) {
    pageNum += 1;
    const p6 = new PdfPageCanvas();
    drawPageChrome(p6, pageNum, totalPages, spec, 'LED Wiring', docTitle);
    p6.drawSceneInBox(
      views.led,
      28,
      48,
      PAGE_W - 56,
      PAGE_H - 110,
      `LED Wiring (${ledLayout.wiringMode === 'parallel' ? 'Parallel Rows' : 'Series Column'}) - ${ledLayout.totalLeds} LEDs`
    );
    builtPages.push(p6);
  }

  return assemblePdfBytes(builtPages);
}

function assemblePdfBytes(pages) {
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;

  const pushStr = (str) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    offset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const objOffsets = [0]; // 1-based index

  // Object 1: Catalog
  // Object 2: Pages
  // Object 3..6: Standard Type1 Fonts (/F1 Helvetica, /F2 Helvetica-Bold, /F3 Courier, /F4 Courier-Bold)
  const pageObjIds = [];
  const nextObjStart = 7;

  // Prepare page & stream object pairs
  const pageRecords = pages.map((page, idx) => {
    const pageId = nextObjStart + idx * 2;
    const contentId = pageId + 1;
    pageObjIds.push(pageId);
    return { pageId, contentId, stream: page.toStreamString() };
  });

  const writeObj = (id, body) => {
    objOffsets[id] = offset;
    pushStr(`${id} 0 obj\n${body}\nendobj\n`);
  };

  writeObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  writeObj(2, `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`);
  writeObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  writeObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  writeObj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
  writeObj(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');

  for (const rec of pageRecords) {
    const streamBytes = encoder.encode(rec.stream);
    writeObj(
      rec.pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(PAGE_W)} ${fmt(PAGE_H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${rec.contentId} 0 R >>`
    );
    objOffsets[rec.contentId] = offset;
    pushStr(`${rec.contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    chunks.push(streamBytes);
    offset += streamBytes.length;
    pushStr('\nendstream\nendobj\n');
  }

  const xrefOffset = offset;
  const totalObjs = objOffsets.length;
  pushStr(`xref\n0 ${totalObjs}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < totalObjs; i += 1) {
    pushStr(`${String(objOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const totalLen = chunks.reduce((s, c) => s + c.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of chunks) {
    result.set(chunk, pos);
    pos += chunk.length;
  }
  return result;
}

function buildBomPdfPage(blueprint, pageNum, totalPages, docTitle = 'purple-print') {
  const { spec, bom } = blueprint;
  const page = new PdfPageCanvas();
  drawPageChrome(page, pageNum, totalPages, spec, 'Materials & Cost', docTitle);
  page.text(32, PAGE_H - 68, 'Materials List', {
    size: 9.5,
    bold: true,
    color: '#6c2bd9'
  });

  const includedBomItems = bom.items.filter((item) => item.included !== false);
  const excludedBomItems = bom.items.filter((item) => item.included === false);
  const bomRows = (
    includedBomItems.length
      ? includedBomItems
      : [{ material: 'No items selected', qty: 0, unit: '-', weightKg: 0, unitPriceInr: 0, lineTotalInr: 0 }]
  ).map((item) => [
    item.material,
    item.qty,
    item.unit,
    item.weightKg.toFixed(1),
    item.unitPriceInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    item.lineTotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  ]);

  const bomBottomY = drawTable(
    page,
    32,
    PAGE_H - 78,
    [350, 62, 54, 80, 110, 120],
    [
      'Item',
      { label: 'Qty', align: 'right', mono: true },
      'Unit',
      { label: 'Weight (kg)', align: 'right', mono: true },
      { label: 'Rate (INR)', align: 'right', mono: true },
      { label: 'Total (INR)', align: 'right', mono: true }
    ],
    bomRows,
    { rowH: 19, fontSize: 7.6 }
  );

  const sumX = 480;
  const sumY = bomBottomY - 18;
  drawTable(
    page,
    sumX,
    sumY,
    [208, 120],
    ['Summary', { label: 'Amount', align: 'right', mono: true }],
    [
      ['Total Weight', `${bom.totalWeightKg.toFixed(1)} kg`],
      ['Subtotal', `INR ${bom.subtotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      [`Wastage (${bom.wastagePct}%)`, `INR ${bom.wastageInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      [`Labour (${bom.labourPct}%)`, `INR ${bom.labourInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      [`GST (${bom.gstPct}%)`, `INR ${bom.gstInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`],
      ['Grand Total', `INR ${bom.grandTotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`]
    ],
    { rowH: 17, fontSize: 8 }
  );

  page.text(32, sumY - 14, 'Notes:', { size: 8.5, bold: true });
  page.text(32, sumY - 28, '1. Mount winch to a separate post.', { size: 7.5, color: '#525252' });
  page.text(32, sumY - 40, '2. Lock safety bar before climbing.', { size: 7.5, color: '#525252' });
  if (excludedBomItems.length > 0) {
    page.text(32, sumY - 56, `Not included (${excludedBomItems.length}): ${excludedBomItems.map((i) => i.material).join(', ')}`, {
      size: 7.0,
      color: '#525252'
    });
  }
  return page;
}

function slugifyTitle(docTitle) {
  return (
    String(docTitle || 'purple-print')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-|-$/g, '') || 'purple-print'
  );
}

export function downloadBlueprintPdf(
  blueprint,
  validation,
  unit = 'mm',
  selectedSheets = null,
  docTitle = 'purple-print'
) {
  const bytes = generateBlueprintPdfBytes(blueprint, validation, unit, selectedSheets, docTitle);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const { spec } = blueprint;
  const filename = `${slugifyTitle(docTitle)}-${spec.sizePreset}-${spec.frameConfig}-${spec.angleDeg}deg.pdf`;

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return filename;
}

export function downloadSingleTabPdf(
  blueprint,
  validation,
  unit = 'mm',
  tabId = 'front',
  docTitle = 'purple-print',
  overlayLayers = null
) {
  const { spec } = blueprint;
  let bytes;

  if (tabId === 'drilling' || tabId === 'led' || tabId === 'materials') {
    const sheetId = tabId === 'materials' ? 'bom' : tabId;
    bytes = generateBlueprintPdfBytes(blueprint, validation, unit, [sheetId], docTitle);
  } else {
    const views = buildAllViews(blueprint, unit, overlayLayers);
    const scene = views[tabId] || views.front;
    const p = new PdfPageCanvas();
    const heading = (scene.meta?.title || `${tabId} view`).toUpperCase();
    drawPageChrome(p, 1, 1, spec, heading, docTitle);
    p.drawSceneInBox(scene, 28, 48, PAGE_W - 56, PAGE_H - 110, scene.meta?.title || heading);
    bytes = assemblePdfBytes([p]);
  }

  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const filename = `${slugifyTitle(docTitle)}-${tabId}.pdf`;

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return filename;
}
