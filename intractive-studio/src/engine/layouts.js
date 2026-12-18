/**
 * Wall Layout & Hold Mapping Engine for Intractive Studio.
 * Integrates directly with Purple-Print's shared geometry engine so layouts 01/02/03
 * preserve exact wall dimensions, coordinates, and LED serpentine/parallel addressing.
 */

import { calculateBlueprint } from '../../../purple-print/src/engine/calculator.js?v=21';
import { WALL_SIZE_PRESETS } from '../../../purple-print/src/engine/constants.js?v=21';

const DEFAULT_HOLD_COLOR = '#27272e';

function assignDefaultHoldShape(row, totalRows) {
  if (row <= 2) return 'large_circle';
  if (row >= totalRows - 1) return 'jug' === 'jug' ? 'circle' : 'square';
  return 'circle';
}

function assignDefaultHoldType(row, col, totalRows) {
  if (row === 1) return 'foot';
  if (row === totalRows) return 'jug';
  return (row + col) % 3 === 0 ? 'crimp' : (row + col) % 2 === 0 ? 'pinch' : 'sloper';
}

/**
 * Build an Intractive Studio WallLayout directly from a Purple-Print blueprint calculation.
 */
export function buildLayoutFromPurplePrint(blueprint, { id, name, sourceLabel, wiringMode = 'series', ledsPerHold = 1 }) {
  const { spec, drillingGrid, ledLayout } = blueprint;
  const pitchMm = spec.gridPitchXMm || 172.72;

  // Build ordered LED index lookup from Purple-Print ledLayout
  const ledIndexByCoord = new Map();
  const sourceNodes =
    wiringMode === 'parallel'
      ? (ledLayout.parallelBranches || []).flatMap((br) => br.nodes || [])
      : ledLayout.seriesChain || [];

  sourceNodes.forEach((n) => {
    ledIndexByCoord.set(`${n.x.toFixed(1)}_${n.y.toFixed(1)}`, n.ledIndex);
  });

  const allHoles = [
    ...(drillingGrid.kickerHoles || []).map((h) => ({ ...h, isKicker: true })),
    ...drillingGrid.holes.map((h) => ({ ...h, isKicker: false }))
  ];

  // Sort deterministically row bottom->top, col left->right for clean Hold IDs
  allHoles.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));

  const holds = allHoles.map((h, idx) => {
    const coordKey = `${h.x.toFixed(1)}_${h.y.toFixed(1)}`;
    const ledAddr = ledIndexByCoord.has(coordKey) ? ledIndexByCoord.get(coordKey) : idx;
    const channels = Math.max(1, Number(ledsPerHold) || 1);
    return {
      id: idx + 1,
      row: h.row,
      col: h.col,
      x: h.x,
      y: h.y,
      isKicker: Boolean(h.isKicker),
      physicalShape: assignDefaultHoldShape(h.row, drillingGrid.actualRows),
      lightShape: 'circle',
      holdType: assignDefaultHoldType(h.row, h.col, drillingGrid.actualRows),
      color: DEFAULT_HOLD_COLOR,
      brightness: 80,
      ledAddress: ledAddr * channels,
      ledChannels: channels,
      enabled: true,
      animationId: null,
      gameId: null
    };
  });

  return {
    id,
    name,
    sourceLabel,
    presetKey: spec.sizePreset,
    useCustomDimensions: Boolean(spec.useCustomDimensions),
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
    panelLayout: blueprint.panelLayout,
    holds
  };
}

/**
 * Create the 3 canonical layouts straight from Purple-Print S / M / L presets.
 */
export function createDefaultWallLayouts() {
  return [
    buildLayoutFromPurplePrint(
      calculateBlueprint({ sizePreset: 'S', frameConfig: 'modular', angleDeg: 20 }),
      {
        id: 'layout_01_s',
        name: 'Layout 01 · Small (8×12)',
        sourceLabel: `Purple-Print ${WALL_SIZE_PRESETS.S.nominalLabel}`
      }
    ),
    buildLayoutFromPurplePrint(
      calculateBlueprint({ sizePreset: 'M', frameConfig: 'modular', angleDeg: 20 }),
      {
        id: 'layout_02_m',
        name: 'Layout 02 · Medium (12×12)',
        sourceLabel: `Purple-Print ${WALL_SIZE_PRESETS.M.nominalLabel}`
      }
    ),
    buildLayoutFromPurplePrint(
      calculateBlueprint({ sizePreset: 'L', frameConfig: 'modular', angleDeg: 20 }),
      {
        id: 'layout_03_l',
        name: 'Layout 03 · Large (16×12)',
        sourceLabel: `Purple-Print ${WALL_SIZE_PRESETS.L.nominalLabel}`
      }
    )
  ];
}

/**
 * Generate a custom layout using Purple-Print's shared geometry engine.
 */
export function createCustomLayout({
  id,
  name,
  widthFt = 12,
  heightFt = 12,
  includeKicker = false,
  angleDeg = 20,
  wiringMode = 'series',
  gridMode = 'auto',
  customGridCols = 12,
  customGridRows = 19,
  ledsPerHole = 1
}) {
  const bp = calculateBlueprint({
    sizePreset: 'M',
    frameConfig: 'modular',
    angleDeg,
    includeKicker,
    ledWiringMode: wiringMode,
    useCustomDimensions: true,
    advanced: {
      widthFt,
      heightFt,
      gridMode,
      customGridCols,
      customGridRows,
      ledsPerHole
    }
  });
  return buildLayoutFromPurplePrint(bp, {
    id: id || `layout_${Date.now()}`,
    name: name || `Custom ${widthFt}×${heightFt} ft`,
    sourceLabel: `Custom ${widthFt}×${heightFt} ft`,
    wiringMode,
    ledsPerHold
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
      id: `layout_pp_${Date.now()}`,
      name: `Imported Purple-Print (${bp.spec.sizePreset} ${bp.spec.widthFt}×${bp.spec.heightFt})`,
      sourceLabel: 'Purple-Print Active Config',
      wiringMode: cfg.ledWiringMode === 'parallel' ? 'parallel' : 'series',
      ledsPerHold: cfg.advanced?.ledsPerHole || 1
    });
  } catch {
    return null;
  }
}

/**
 * Re-map LED addresses across a layout (Serpentine, Parallel Rows, or Row-Major) without moving holds.
 */
export function remapLayoutLedAddresses(layout, wiringMode = 'series') {
  const sorted = [...layout.holds];
  if (wiringMode === 'series') {
    // Group columns left->right, alternate bottom->top & top->bottom
    const cols = new Map();
    for (const h of sorted) {
      if (!cols.has(h.col)) cols.set(h.col, []);
      cols.get(h.col).push(h);
    }
    const keys = Array.from(cols.keys()).sort((a, b) => a - b);
    let addrCursor = 0;
    const addrMap = new Map();
    keys.forEach((ck, ci) => {
      const up = ci % 2 === 0;
      const list = cols.get(ck).slice().sort((a, b) => (up ? a.y - b.y : b.y - a.y));
      for (const h of list) {
        addrMap.set(h.id, addrCursor);
        addrCursor += Math.max(1, h.ledChannels || 1);
      }
    });
    return {
      ...layout,
      wiringMode,
      holds: layout.holds.map((h) => ({ ...h, ledAddress: addrMap.get(h.id) ?? h.ledAddress }))
    };
  }

  // Row-major / parallel rows bottom -> top, left -> right
  const ordered = sorted.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  let addrCursor = 0;
  const addrMap = new Map();
  for (const h of ordered) {
    addrMap.set(h.id, addrCursor);
    addrCursor += Math.max(1, h.ledChannels || 1);
  }
  return {
    ...layout,
    wiringMode,
    holds: layout.holds.map((h) => ({ ...h, ledAddress: addrMap.get(h.id) ?? h.ledAddress }))
  };
}
