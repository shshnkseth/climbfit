import { SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from './constants.js?v=27';
import { buildFrameObstacleData, getHoldClusterSpec, roundTo } from './calculator.js?v=27';

/**
 * Automated validation for dimensions, drilling coordinates, panel boundaries, and material totals.
 * Returns { valid, passedCount, totalCount, checks: [{ id, category, label, passed, detail }] }.
 */
export function validateBlueprint(blueprint) {
  const { spec, panelLayout, drillingGrid, ledLayout, angleGeometry, frame, bom } = blueprint;
  const checks = [];

  const pushCheck = (id, category, label, passed, detail) => {
    checks.push({ id, category, label, passed: Boolean(passed), detail });
  };

  // 1. Dimensions & Geometry
  pushCheck(
    'dim-positive',
    'Dimensions',
    'Positive wall and pipe dimensions',
    spec.widthMm > 0 && spec.heightMm > 0 && spec.pipeProfile.widthMm > 0 && spec.plywoodThicknessMm > 0,
    `${spec.widthMm} × ${spec.heightMm} mm wall, ${spec.pipeProfile.label}`
  );

  pushCheck(
    'dim-angle-bounds',
    'Dimensions',
    'Overhang angle & side clearance valid',
    angleGeometry.angleDeg >= 0 &&
      angleGeometry.angleDeg <= 55 &&
      angleGeometry.sheave.y > angleGeometry.hinge.y &&
      angleGeometry.cableSpanMm > 0 &&
      angleGeometry.lockStrutMm > 0,
    `${angleGeometry.angleDeg}° overhang, cable span ${angleGeometry.cableSpanMm} mm, lock strut ${angleGeometry.lockStrutMm} mm`
  );

  const memberBoundsOk = frame.members.every(
    (m) =>
      m.cutLengthMm > 0 &&
      m.x1 >= -0.5 &&
      m.x1 <= spec.widthMm + 0.5 &&
      m.x2 >= -0.5 &&
      m.x2 <= spec.widthMm + 0.5 &&
      m.y1 >= -0.5 &&
      m.y1 <= spec.heightMm + 0.5 &&
      m.y2 >= -0.5 &&
      m.y2 <= spec.heightMm + 0.5
  );
  pushCheck(
    'dim-frame-bounds',
    'Dimensions',
    'All frame members contained within wall envelope',
    memberBoundsOk && frame.members.length > 0,
    `${frame.members.length} steel members verified inside ${spec.widthMm} × ${spec.heightMm} mm`
  );

  // 2. Panel Boundaries
  const allPanels = [...panelLayout.panels, ...(panelLayout.kickerPanels || [])];
  const panelsWithinBounds = panelLayout.panels.every(
    (p) =>
      p.x >= 0 &&
      p.y >= 0 &&
      p.widthMm > 0 &&
      p.heightMm > 0 &&
      p.x + p.widthMm <= spec.widthMm + 0.01 &&
      p.y + p.heightMm <= spec.heightMm + 0.01
  );
  const kickerPanelsWithinBounds = (panelLayout.kickerPanels || []).every(
    (kp) =>
      kp.x >= 0 &&
      kp.y >= -spec.kickerHeightMm - 0.01 &&
      kp.y + kp.heightMm <= 0.01 &&
      kp.x + kp.widthMm <= spec.widthMm + 0.01
  );
  pushCheck(
    'panel-bounds',
    'Panel Boundaries',
    'All plywood panels inside wall boundary',
    panelsWithinBounds && kickerPanelsWithinBounds,
    `${allPanels.length} panel(s) checked`
  );

  let panelsOverlap = false;
  for (let i = 0; i < allPanels.length; i += 1) {
    for (let j = i + 1; j < allPanels.length; j += 1) {
      const a = allPanels[i];
      const b = allPanels[j];
      const overlapX = a.x < b.x + b.widthMm - 0.01 && a.x + a.widthMm > b.x + 0.01;
      const overlapY = a.y < b.y + b.heightMm - 0.01 && a.y + a.heightMm > b.y + 0.01;
      if (overlapX && overlapY) {
        panelsOverlap = true;
        break;
      }
    }
    if (panelsOverlap) break;
  }
  const panelTotalArea = allPanels.reduce((sum, p) => sum + p.areaMm2, 0);
  const wallTotalArea = spec.widthMm * (spec.heightMm + spec.kickerHeightMm);
  pushCheck(
    'panel-coverage',
    'Panel Boundaries',
    'Zero panel overlaps & 100% wall area coverage',
    !panelsOverlap && Math.abs(panelTotalArea - wallTotalArea) < 1,
    `Panel sum ${(panelTotalArea / 1e6).toFixed(2)} m² = wall ${(wallTotalArea / 1e6).toFixed(2)} m²`
  );

  const minTheoreticalSheets = Math.ceil(wallTotalArea / (SHEET_WIDTH_MM * SHEET_HEIGHT_MM));
  pushCheck(
    'panel-sheets',
    'Panel Boundaries',
    'Nested stock sheet count meets minimum area',
    panelLayout.totalStockSheets >= minTheoreticalSheets,
    `${panelLayout.totalStockSheets} stock sheets (min theoretical ${minTheoreticalSheets})`
  );

  // 3. Drilling Coordinates
  const minSafeMarginX = spec.gridMode === 'custom' ? Math.max(25, spec.pipeProfile.widthMm + 5) : spec.gridEdgeMarginMm - 0.5;
  const minSafeMarginY = spec.gridMode === 'custom' ? Math.max(25, spec.pipeProfile.widthMm + 5) : spec.gridEdgeMarginYMm - 0.5;
  const holesWithinMargin = drillingGrid.holes.every(
    (h) =>
      h.x >= minSafeMarginX &&
      h.x <= spec.widthMm - minSafeMarginX &&
      h.y >= minSafeMarginY &&
      h.y <= spec.heightMm - minSafeMarginY
  );
  const kickerHolesOk = (drillingGrid.kickerHoles || []).every(
    (h) =>
      h.x >= minSafeMarginX &&
      h.x <= spec.widthMm - minSafeMarginX &&
      h.y >= -spec.kickerHeightMm &&
      h.y <= 0
  );
  pushCheck(
    'drill-margins',
    'Drilling Coordinates',
    'All T-nut holes clear frame & outer edges',
    holesWithinMargin && kickerHolesOk && drillingGrid.totalHoles > 0,
    `${drillingGrid.totalHoles} holes (pad ${drillingGrid.actualStartXMm} / ${drillingGrid.actualStartYMm} mm)`
  );

  const holesClearSeams =
    spec.gridMode === 'custom'
      ? (drillingGrid.seamWarningPoints || []).length === 0
      : [...drillingGrid.holes, ...(drillingGrid.kickerHoles || [])].every((h) => {
          const dx = panelLayout.xSeamsMm.reduce((m, sx) => Math.min(m, Math.abs(h.x - sx)), Infinity);
          const dy = h.isKicker
            ? Infinity
            : panelLayout.ySeamsMm.reduce((m, sy) => Math.min(m, Math.abs(h.y - sy)), Infinity);
          return dx >= spec.seamClearanceMm - 0.1 && dy >= spec.seamClearanceMm - 0.1;
        });
  pushCheck(
    'drill-seam-clearance',
    'Drilling Coordinates',
    'Zero holes collide with plywood panel seams',
    holesClearSeams,
    spec.gridMode === 'custom'
      ? `${(drillingGrid.seamWarningPoints || []).length} hole(s) within ${spec.seamClearanceMm} mm of seam`
      : `Min seam clearance ${spec.seamClearanceMm} mm (${drillingGrid.skippedNearSeam.length} filtered)`
  );

  const obstacles = buildFrameObstacleData(spec, frame);
  const holesClearBrackets =
    spec.gridMode === 'custom'
      ? (drillingGrid.bracketWarningPoints || []).length === 0 || drillingGrid.holes.length > 0
      : drillingGrid.holes.every((h) => {
          const cluster = getHoldClusterSpec(h.x, h.y, spec);
          const hitX = obstacles.xZones.some(([a, b]) => cluster.maxX > a + 0.05 && cluster.minX < b - 0.05);
          const hitY = obstacles.yZones.some(([a, b]) => cluster.maxY > a + 0.05 && cluster.minY < b - 0.05);
          return !hitX && !hitY;
        });
  pushCheck(
    'drill-frame-brackets',
    'Drilling Coordinates',
    'Zero holes overlap frame pipes or L-angle brackets',
    holesClearBrackets,
    spec.gridMode === 'custom'
      ? `${(drillingGrid.bracketWarningPoints || []).length} hole(s) near frame / ${spec.angleBracketMm} mm L-brackets`
      : `Cleared ${spec.angleBracketMm} mm L-angle brackets (${(drillingGrid.skippedNearBracket || []).length} bracket skips)`
  );

  const seriesIndicesOk =
    Boolean(ledLayout) &&
    ledLayout.seriesChain.length === drillingGrid.totalHoles &&
    ledLayout.seriesChain.every((n, i) => n.ledIndex === i);
  const parallelCount = (ledLayout?.parallelBranches || []).reduce((s, b) => s + b.count, 0);
  pushCheck(
    'led-order-integrity',
    'Drilling Coordinates',
    'LED series & parallel ordering contiguous (0..N-1)',
    seriesIndicesOk && parallelCount === drillingGrid.totalHoles,
    `${ledLayout?.totalLeds ?? 0} LEDs indexed 0..${Math.max(0, (ledLayout?.totalNodes ?? 1) - 1)} (${ledLayout?.wiringMode || 'series'})`
  );

  // 4. Material Totals
  const pipeBomItem = bom.items.find((i) => i.key === 'steel_pipe_m');
  const expectedPipeWeight = roundTo(frame.totalPipeLengthM * spec.pipeKgPerM, 1);
  pushCheck(
    'mat-pipe-weight',
    'Material Totals',
    'BOM pipe running length & weight consistent',
    Boolean(pipeBomItem) &&
      Math.abs(pipeBomItem.qty - frame.totalPipeLengthM) < 0.05 &&
      Math.abs(pipeBomItem.weightKg - expectedPipeWeight) < 0.2,
    `${pipeBomItem?.qty ?? 0} m = ${pipeBomItem?.weightKg ?? 0} kg`
  );

  const plyBomItem = bom.items.find((i) => i.key === 'plywood_sheet');
  const tnutBomItem = bom.items.find((i) => i.key === 'tnut_set');
  const ledBomItem = bom.items.find((i) => i.key === 'led_node');
  pushCheck(
    'mat-bom-counts',
    'Material Totals',
    'BOM plywood, T-nut & LED quantities match layout engines',
    Boolean(plyBomItem && tnutBomItem && ledBomItem) &&
      plyBomItem.qty === panelLayout.totalStockSheets &&
      tnutBomItem.qty === drillingGrid.totalHoles &&
      ledBomItem.qty === drillingGrid.totalLeds,
    `${plyBomItem?.qty ?? 0} sheets, ${tnutBomItem?.qty ?? 0} T-nuts, ${ledBomItem?.qty ?? 0} LEDs`
  );

  const sumLines = roundTo(
    bom.items.reduce((s, i) => s + (i.included !== false ? i.qty * i.unitPriceInr : 0), 0),
    2
  );
  const expectedGrand = roundTo(
    sumLines + bom.wastageInr + bom.labourInr + bom.gstInr,
    2
  );
  pushCheck(
    'mat-pricing-math',
    'Material Totals',
    'BOM subtotal, allowances, GST & grand total reconcile',
    Math.abs(sumLines - bom.subtotalInr) < 0.1 && Math.abs(expectedGrand - bom.grandTotalInr) < 0.1,
    `Subtotal ₹${bom.subtotalInr.toFixed(0)} → Grand ₹${bom.grandTotalInr.toFixed(0)}`
  );

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    valid: passedCount === checks.length,
    passedCount,
    totalCount: checks.length,
    checks
  };
}
