/**
 * Wall Layout & LED Mapping Engine for Intractive Studio.
 * Integrates directly with Purple-Print's shared geometry engine so S, M, L, and Custom
 * grids preserve exact physical hold coordinates and series/parallel LED order.
 */

import { calculateBlueprint } from '../../../purple-print/src/engine/calculator.js?v=25';
import { WALL_SIZE_PRESETS } from '../../../purple-print/src/engine/constants.js?v=25';

const DEFAULT_HOLD_COLOR = '#27272e';

/**
 * Build an Intractive Studio WallLayout directly from a Purple-Print blueprint calculation.
 */
export const TRAINING_BOARD_GRIDS = {
  S: { widthFt: 8, heightFt: 12, cols: 11, rows: 19, nominalLabel: '8 ft × 12 ft' },
  M: { widthFt: 12, heightFt: 12, cols: 15, rows: 19, nominalLabel: '12 ft × 12 ft' },
  L: { widthFt: 15, heightFt: 12, cols: 23, rows: 19, nominalLabel: '15 ft × 12 ft' }
};

export function buildLayoutFromPurplePrint(
  blueprint,
  { id, name, sourceLabel, presetKey = null, wiringMode = 'series', ledsPerHold = 1, gridMode = 'auto' }
) {
  const { spec, drillingGrid, ledLayout } = blueprint;
  const pitchMm = spec.gridPitchXMm || 172.72;
  const channels = Math.max(1, Number(ledsPerHold) || 1);

  const seriesChain = ledLayout.seriesChain || [];
  const seriesIndexByCoord = new Map();
  seriesChain.forEach((n) => {
    seriesIndexByCoord.set(`${n.x.toFixed(1)}_${n.y.toFixed(1)}`, n.ledIndex);
  });

  const ledIndexByCoord = new Map();
  const sourceNodes =
    wiringMode === 'parallel'
      ? (ledLayout.parallelBranches || []).flatMap((br) => br.nodes || [])
      : seriesChain;

  sourceNodes.forEach((n) => {
    ledIndexByCoord.set(`${n.x.toFixed(1)}_${n.y.toFixed(1)}`, n.ledIndex);
  });

  const allHoles = [
    ...(drillingGrid.kickerHoles || []).map((h) => ({ ...h, isKicker: true })),
    ...drillingGrid.holes.map((h) => ({ ...h, isKicker: false }))
  ];

  // Match Purple-Print serpentine Hold/LED order: 0 at bottom-left, moving up Col 1, then down Col 2, up Col 3...
  const withSeriesOrder = allHoles.map((h, fallbackIdx) => {
    const coordKey = `${h.x.toFixed(1)}_${h.y.toFixed(1)}`;
    const seriesIdx = seriesIndexByCoord.has(coordKey) ? seriesIndexByCoord.get(coordKey) : fallbackIdx;
    const ledAddr = ledIndexByCoord.has(coordKey) ? ledIndexByCoord.get(coordKey) : seriesIdx;
    return { h, coordKey, seriesIdx, ledAddr };
  });

  withSeriesOrder.sort((a, b) => a.seriesIdx - b.seriesIdx);

  const holds = withSeriesOrder.map(({ h, seriesIdx, ledAddr }, idx) => ({
    id: seriesIdx ?? idx,
    row: h.row,
    col: h.col,
    x: h.x,
    y: h.y,
    isKicker: Boolean(h.isKicker),
    physicalShape: 'circle',
    color: DEFAULT_HOLD_COLOR,
    brightness: 80,
    ledAddress: ledAddr * channels,
    ledChannels: channels,
    enabled: true
  }));

  return {
    id,
    name,
    sourceLabel,
    presetKey: presetKey || (spec.useCustomDimensions ? 'CUSTOM' : spec.sizePreset),
    useCustomDimensions: Boolean(spec.useCustomDimensions),
    gridMode: gridMode || spec.gridMode || 'auto',
    frameConfig: spec.frameConfig,
    angleDeg: spec.angleDeg,
    includeKicker: Boolean(spec.includeKicker),
    kickerHeightMm: spec.kickerHeightMm || 0,
    widthFt: spec.widthFt,
    heightFt: spec.heightFt,
    widthMm: spec.widthMm,
    heightMm: spec.heightMm,
    rows: drillingGrid.actualRows,
    columns: drillingGrid.actualCols,
    pitchMm,
    wiringMode,
    ledsPerHold: channels,
    totalLeds: holds.length * channels,
    panelLayout: blueprint.panelLayout,
    holds
  };
}

/**
 * Create a WallLayout for S, M, L, or CUSTOM with exact LED wiring order & LEDs per hold.
 */
export function buildLayoutForGrid({
  presetKey = 'M',
  widthFt = 12,
  heightFt = 12,
  includeKicker = false,
  angleDeg = 20,
  wiringMode = 'series',
  gridMode = 'auto',
  customGridCols = 12,
  customGridRows = 19,
  ledsPerHold = 1
} = {}) {
  const isCustom = presetKey === 'CUSTOM';
  const tb = !isCustom ? TRAINING_BOARD_GRIDS[presetKey] || TRAINING_BOARD_GRIDS.M : null;
  const preset = WALL_SIZE_PRESETS[presetKey] || WALL_SIZE_PRESETS.M;
  const effectiveW = isCustom ? Number(widthFt) || 12 : tb.widthFt;
  const effectiveH = isCustom ? Number(heightFt) || 12 : tb.heightFt;
  const effectiveGridMode = isCustom ? gridMode : 'custom';
  const effectiveCols = isCustom ? Math.max(2, Math.min(48, Number(customGridCols) || 12)) : tb.cols;
  const effectiveRows = isCustom ? Math.max(2, Math.min(40, Number(customGridRows) || 19)) : tb.rows;

  const bp = calculateBlueprint({
    sizePreset: isCustom ? 'M' : presetKey,
    frameConfig: 'modular',
    angleDeg,
    includeKicker,
    ledWiringMode: wiringMode,
    useCustomDimensions: isCustom || presetKey === 'L',
    advanced: {
      widthFt: effectiveW,
      heightFt: effectiveH,
      gridMode: effectiveGridMode,
      customGridCols: effectiveCols,
      customGridRows: effectiveRows,
      ledsPerHole: Math.max(1, Math.min(6, Number(ledsPerHold) || 1))
    }
  });

  const label = isCustom
    ? `Custom (${bp.spec.widthFt}×${bp.spec.heightFt} ft)`
    : `${presetKey} · ${tb.nominalLabel}`;

  return buildLayoutFromPurplePrint(bp, {
    id: isCustom ? 'layout_custom' : `layout_${presetKey.toLowerCase()}`,
    name: label,
    sourceLabel: `Training Board ${label}`,
    presetKey,
    wiringMode,
    ledsPerHold,
    gridMode: effectiveGridMode
  });
}

/**
 * Create the 3 canonical S/M/L layouts from Purple-Print.
 */
export function createDefaultWallLayouts() {
  return [
    buildLayoutForGrid({ presetKey: 'S' }),
    buildLayoutForGrid({ presetKey: 'M' }),
    buildLayoutForGrid({ presetKey: 'L' })
  ];
}

export function createCustomLayout(opts = {}) {
  return buildLayoutForGrid({
    presetKey: 'CUSTOM',
    ...opts,
    ledsPerHold: opts.ledsPerHold ?? opts.ledsPerHole ?? 1
  });
}

/**
 * Import an active layout from Purple-Print's shared localStorage config (`wallspec_last_config_v5`).
 */
export function importFromPurplePrintStorage() {
  try {
    const raw = window.localStorage.getItem('wallspec_last_config_v5');
    if (!raw) return null;
    const cfg = JSON.parse(raw);
    const bp = calculateBlueprint(cfg);
    return buildLayoutFromPurplePrint(bp, {
      id: bp.spec.useCustomDimensions ? 'layout_custom' : `layout_${bp.spec.sizePreset.toLowerCase()}`,
      name: `${bp.spec.sizePreset} (${bp.spec.widthFt}×${bp.spec.heightFt} ft)`,
      sourceLabel: 'Purple-Print Active Config',
      wiringMode: cfg.ledWiringMode === 'parallel' ? 'parallel' : 'series',
      ledsPerHold: cfg.advanced?.ledsPerHole || 1,
      gridMode: cfg.advanced?.gridMode || 'auto'
    });
  } catch {
    return null;
  }
}

/**
 * Re-map LED addresses & LEDs-per-hold across a layout (Series Col Serpentine or Parallel Rows)
 * without moving holds or altering Hold IDs.
 */
export function remapLayoutLedAddresses(layout, wiringMode = 'series', ledsPerHold = null) {
  const channels = Math.max(1, Number(ledsPerHold ?? layout.ledsPerHold ?? 1) || 1);
  const sorted = [...layout.holds];
  const addrMap = new Map();

  if (wiringMode === 'series') {
    // Column-by-column serpentine: LED 0 at bottom-left, col 1 goes up, col 2 goes down, etc.
    const cols = new Map();
    for (const h of sorted) {
      if (!cols.has(h.col)) cols.set(h.col, []);
      cols.get(h.col).push(h);
    }
    const keys = Array.from(cols.keys()).sort((a, b) => a - b);
    let addrCursor = 0;
    keys.forEach((ck, ci) => {
      const up = ci % 2 === 0;
      const list = cols.get(ck).slice().sort((a, b) => (up ? a.y - b.y : b.y - a.y));
      for (const h of list) {
        addrMap.set(h.id, addrCursor);
        addrCursor += channels;
      }
    });
  } else {
    // Parallel rows: row bottom -> top, left -> right
    const ordered = sorted.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
    let addrCursor = 0;
    for (const h of ordered) {
      addrMap.set(h.id, addrCursor);
      addrCursor += channels;
    }
  }

  return {
    ...layout,
    wiringMode,
    ledsPerHold: channels,
    totalLeds: layout.holds.length * channels,
    holds: layout.holds.map((h) => ({
      ...h,
      ledChannels: channels,
      ledAddress: addrMap.get(h.id) ?? h.ledAddress
    }))
  };
}
