import {
  ANGLE_PRESETS,
  DEFAULT_ADVANCED_PARAMS,
  DEFAULT_UNIT_PRICES_INR,
  FRAME_CONFIGS,
  KICKER_HEIGHT_FT,
  KICKER_HEIGHT_MM,
  MM_PER_NOMINAL_FT,
  PIPE_PROFILES,
  PLYWOOD_DENSITY_KG_M3,
  SHEET_HEIGHT_MM,
  SHEET_WIDTH_MM,
  STANDARD_PIPE_STOCK_MM,
  STEEL_DENSITY_KG_M3,
  WALL_SIZE_PRESETS
} from './constants.js?v=29';

export function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function mmToFt(mm) {
  return mm / MM_PER_NOMINAL_FT;
}

export function ftToMm(ft) {
  return Math.round(ft * MM_PER_NOMINAL_FT);
}

/**
 * Compute linear mass (kg/m) for a hollow square/rectangular steel section.
 */
export function computePipeLinearMassKgPerM(profile) {
  const outerAreaMm2 = profile.widthMm * profile.depthMm;
  const innerW = Math.max(0, profile.widthMm - 2 * profile.thicknessMm);
  const innerD = Math.max(0, profile.depthMm - 2 * profile.thicknessMm);
  const steelAreaMm2 = outerAreaMm2 - innerW * innerD;
  return roundTo(steelAreaMm2 * 1e-6 * STEEL_DENSITY_KG_M3, 3);
}

/**
 * Normalize configuration state into deterministic numeric parameters.
 */
export function resolveConfig(rawConfig = {}) {
  const sizeKey = WALL_SIZE_PRESETS[rawConfig.sizePreset] ? rawConfig.sizePreset : 'M';
  const preset = WALL_SIZE_PRESETS[sizeKey];
  const frameConfig = FRAME_CONFIGS[rawConfig.frameConfig] ? rawConfig.frameConfig : 'modular';

  const adv = { ...DEFAULT_ADVANCED_PARAMS, ...(rawConfig.advanced || {}) };
  const useCustomDimensions = Boolean(rawConfig.useCustomDimensions);
  const widthFt = useCustomDimensions ? clampNumber(adv.widthFt, 4, 32, preset.widthFt) : preset.widthFt;
  const heightFt = useCustomDimensions ? clampNumber(adv.heightFt, 6, 20, preset.heightFt) : preset.heightFt;

  const widthMm = ftToMm(widthFt);
  const heightMm = ftToMm(heightFt);

  const angleDeg = clampNumber(rawConfig.angleDeg ?? 20, 0, 55, 20);
  const autoProfile = PIPE_PROFILES['20x40x2.0'];
  const pipeProfile =
    adv.pipeProfileId && adv.pipeProfileId !== 'auto' && PIPE_PROFILES[adv.pipeProfileId]
      ? PIPE_PROFILES[adv.pipeProfileId]
      : autoProfile;
  const isAutoPipe = !adv.pipeProfileId || adv.pipeProfileId === 'auto' || !PIPE_PROFILES[adv.pipeProfileId];
  const includeKicker = Boolean(rawConfig.includeKicker);
  const kickerHeightFt = includeKicker ? KICKER_HEIGHT_FT : 0;
  const kickerHeightMm = includeKicker ? KICKER_HEIGHT_MM : 0;
  const hingeHeightMm = includeKicker
    ? KICKER_HEIGHT_MM
    : clampNumber(adv.hingeHeightMm, 100, 1000, 300);

  return {
    sizePreset: sizeKey,
    preset,
    frameConfig,
    useCustomDimensions,
    includeKicker,
    kickerHeightFt,
    kickerHeightMm,
    widthFt,
    heightFt,
    widthMm,
    heightMm,
    areaSqFt: roundTo(widthFt * (heightFt + kickerHeightFt), 2),
    areaSqM: roundTo((widthMm * (heightMm + kickerHeightMm)) / 1e6, 2),
    angleDeg,
    pipeProfileIdSetting: isAutoPipe ? 'auto' : pipeProfile.id,
    pipeProfile,
    pipeKgPerM: computePipeLinearMassKgPerM(pipeProfile),
    plywoodThicknessMm: clampNumber(adv.plywoodThicknessMm, 12, 25, 18),
    studSpacingMm: clampNumber(adv.studSpacingMm, 300, 1220, 610),
    gridPitchXMm: clampNumber(adv.gridPitchXMm, 100, 400, 172.72),
    gridPitchYMm: clampNumber(adv.gridPitchYMm, 100, 400, 172.72),
    gridMode: adv.gridMode === 'custom' ? 'custom' : 'auto',
    customGridCols: Math.round(clampNumber(adv.customGridCols, 2, 48, 12)),
    customGridRows: Math.round(clampNumber(adv.customGridRows, 2, 36, 19)),
    gridEdgeMarginMm: clampNumber(adv.gridEdgeMarginMm, 50, 400, 100),
    gridEdgeMarginYMm: clampNumber(adv.gridEdgeMarginYMm, 50, 500, 275.52),
    seamClearanceMm: clampNumber(adv.seamClearanceMm, 15, 80, 35),
    gridPattern: adv.gridPattern === 'staggered' ? 'staggered' : 'square',
    ledsPerHole: clampNumber(adv.ledsPerHole, 0, 4, 2),
    ledSideOffsetMm: clampNumber(adv.ledSideOffsetMm, 16, 55, 28),
    angleBracketMm: clampNumber(adv.angleBracketMm, 0, 80, 40),
    ledWiringMode: rawConfig.ledWiringMode === 'parallel' || adv.ledWiringMode === 'parallel' ? 'parallel' : 'series',
    hingeHeightMm,
    hingeOffsetXMm: clampNumber(adv.hingeOffsetXMm, 120, 800, 250),
    sheaveHeightAboveWallMm: clampNumber(adv.sheaveHeightAboveWallMm, 100, 1200, 250),
    winchHeightMm: clampNumber(adv.winchHeightMm, 600, 1800, 1200),
    cableAttachRatio: clampNumber(adv.cableAttachRatio, 0.65, 0.98, 0.90),
    lockWallRatio: clampNumber(adv.lockWallRatio, 0.35, 0.85, 0.55),
    lockBaseHeightMm: clampNumber(adv.lockBaseHeightMm, 600, 3000, 1800),
    wastagePct: clampNumber(adv.wastagePct, 0, 30, 5),
    labourPct: clampNumber(adv.labourPct, 0, 100, 15),
    gstPct: clampNumber(adv.gstPct, 0, 28, 18)
  };
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Shared plywood panel layout engine.
 * Splits W x H into 8x4 ft (2440 x 1220 mm) panels with zero gaps or overlaps,
 * and computes exact stock sheet count via 2D shelf packing of partial cuts.
 */
export function calculatePanelLayout(spec) {
  const { widthMm, heightMm, plywoodThicknessMm, includeKicker, kickerHeightMm } = spec;
  const panels = [];
  const kickerPanels = [];
  const xCuts = [];
  const yCuts = [];

  let cursorY = 0;
  let row = 0;
  while (cursorY < heightMm) {
    const h = Math.min(SHEET_HEIGHT_MM, heightMm - cursorY);
    let cursorX = 0;
    let col = 0;
    while (cursorX < widthMm) {
      const w = Math.min(SHEET_WIDTH_MM, widthMm - cursorX);
      const isFullSheet = w === SHEET_WIDTH_MM && h === SHEET_HEIGHT_MM;
      panels.push({
        id: `P${panels.length + 1}`,
        row,
        col,
        x: cursorX,
        y: cursorY,
        widthMm: w,
        heightMm: h,
        areaMm2: w * h,
        isFullSheet
      });
      if (cursorX > 0 && !xCuts.includes(cursorX)) xCuts.push(cursorX);
      cursorX += w;
      col += 1;
    }
    if (cursorY > 0 && !yCuts.includes(cursorY)) yCuts.push(cursorY);
    cursorY += h;
    row += 1;
  }

  if (includeKicker && kickerHeightMm > 0) {
    let kx = 0;
    let kCol = 0;
    while (kx < widthMm) {
      const kw = Math.min(SHEET_WIDTH_MM, widthMm - kx);
      kickerPanels.push({
        id: `K${kickerPanels.length + 1}`,
        row: 0,
        col: kCol,
        x: kx,
        y: -kickerHeightMm,
        widthMm: kw,
        heightMm: kickerHeightMm,
        areaMm2: kw * kickerHeightMm,
        isFullSheet: false,
        isKicker: true
      });
      kx += kw;
      kCol += 1;
    }
  }

  xCuts.sort((a, b) => a - b);
  yCuts.sort((a, b) => a - b);

  const fullPanels = panels.filter((p) => p.isFullSheet);
  const partialPanels = [...panels.filter((p) => !p.isFullSheet), ...kickerPanels];
  const packedPartialSheets = packPartialPanels(partialPanels, SHEET_WIDTH_MM, SHEET_HEIGHT_MM);

  const totalStockSheets = fullPanels.length + packedPartialSheets.length;
  const totalWallAreaM2 = (widthMm * (heightMm + kickerHeightMm)) / 1e6;
  const totalStockAreaM2 = totalStockSheets * ((SHEET_WIDTH_MM * SHEET_HEIGHT_MM) / 1e6);
  const utilizationPct = totalStockAreaM2 > 0 ? roundTo((totalWallAreaM2 / totalStockAreaM2) * 100, 1) : 100;

  const netPlywoodWeightKg = roundTo(
    totalWallAreaM2 * (plywoodThicknessMm / 1000) * PLYWOOD_DENSITY_KG_M3,
    1
  );
  const grossPlywoodWeightKg = roundTo(
    totalStockAreaM2 * (plywoodThicknessMm / 1000) * PLYWOOD_DENSITY_KG_M3,
    1
  );

  return {
    panels,
    kickerPanels,
    xSeamsMm: xCuts,
    ySeamsMm: yCuts,
    fullSheetsCount: fullPanels.length,
    partialPanelsCount: partialPanels.length,
    packedPartialSheets,
    totalStockSheets,
    utilizationPct,
    netPlywoodWeightKg,
    grossPlywoodWeightKg
  };
}

/**
 * Simple deterministic 2D shelf bin-packer for partial plywood panels onto 2440 x 1220 stock sheets.
 */
function packPartialPanels(partials, sheetW, sheetH) {
  if (partials.length === 0) return [];

  // Normalize pieces so we can check normal and 90-deg rotated fit
  const pieces = partials
    .map((p) => ({ id: p.id, w: p.widthMm, h: p.heightMm }))
    .sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);

  const sheets = [];

  for (const piece of pieces) {
    let placed = false;
    const orientations =
      piece.w === piece.h
        ? [{ w: piece.w, h: piece.h, rotated: false }]
        : [
          { w: piece.w, h: piece.h, rotated: false },
          { w: piece.h, h: piece.w, rotated: true }
        ];

    for (const sheet of sheets) {
      for (const orient of orientations) {
        if (orient.w > sheetW || orient.h > sheetH) continue;
        // Try existing shelves
        for (const shelf of sheet.shelves) {
          if (orient.h <= shelf.height && shelf.usedW + orient.w <= sheetW) {
            shelf.items.push({
              id: piece.id,
              x: shelf.usedW,
              y: shelf.y,
              w: orient.w,
              h: orient.h,
              rotated: orient.rotated
            });
            shelf.usedW += orient.w;
            placed = true;
            break;
          }
        }
        if (placed) break;
        // Try opening new shelf on same sheet
        const usedH = sheet.shelves.reduce((acc, s) => acc + s.height, 0);
        if (usedH + orient.h <= sheetH) {
          sheet.shelves.push({
            y: usedH,
            height: orient.h,
            usedW: orient.w,
            items: [
              {
                id: piece.id,
                x: 0,
                y: usedH,
                w: orient.w,
                h: orient.h,
                rotated: orient.rotated
              }
            ]
          });
          placed = true;
          break;
        }
      }
      if (placed) break;
    }

    if (!placed) {
      const orient = orientations.find((o) => o.w <= sheetW && o.h <= sheetH) || orientations[0];
      sheets.push({
        sheetIndex: sheets.length + 1,
        shelves: [
          {
            y: 0,
            height: orient.h,
            usedW: orient.w,
            items: [
              {
                id: piece.id,
                x: 0,
                y: 0,
                w: orient.w,
                h: orient.h,
                rotated: orient.rotated
              }
            ]
          }
        ]
      });
    }
  }

  return sheets;
}

/**
 * Shared T-nut drilling grid engine.
 * Centers the matrix inside [edgeMargin, W - edgeMargin] x [edgeMargin, H - edgeMargin]
 * and enforces seam clearance from panel boundaries.
 */
function pointToSegmentDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Derive physical L-angle mounting bracket placements + pipe/bracket keep-out zones for a built frame.
 */
export function buildFrameObstacleData(spec, frame) {
  const pw = spec.pipeProfile.widthMm;
  const bracketLeg = Math.max(0, spec.angleBracketMm ?? 40);
  const bracketWidth = 36;
  const xZones = [
    [0, pw + bracketLeg],
    [spec.widthMm - pw - bracketLeg, spec.widthMm]
  ];
  const yZones = [
    [0, pw + bracketLeg],
    [spec.heightMm - pw - bracketLeg, spec.heightMm]
  ];
  const diags = [];
  const angleBrackets = [];

  const pushBracket = (b) => {
    const id = `L${angleBrackets.length + 1}`;
    angleBrackets.push({
      ...b,
      id,
      cx: roundTo(b.x + b.w / 2, 1),
      cy: roundTo(b.y + b.h / 2, 1)
    });
  };

  if (frame?.modules?.length) {
    for (const mod of frame.modules) {
      xZones.push([mod.x, mod.x + pw + bracketLeg]);
      xZones.push([mod.x + mod.widthMm - pw - bracketLeg, mod.x + mod.widthMm]);
      yZones.push([mod.y, mod.y + pw + bracketLeg]);
      yZones.push([mod.y + mod.heightMm - pw - bracketLeg, mod.y + mod.heightMm]);

      if (bracketLeg > 0) {
        const horizSpan = Math.max(0, mod.widthMm - 2 * pw);
        const hCount = Math.max(2, Math.round(horizSpan / 550));
        const hStep = roundTo(horizSpan / (hCount + 1), 1);
        for (let i = 1; i <= hCount; i += 1) {
          const cxOffset = roundTo(pw + i * hStep, 1);
          const bx = roundTo(mod.x + cxOffset - bracketWidth / 2, 1);
          pushBracket({
            x: bx,
            y: mod.y + pw,
            w: bracketWidth,
            h: bracketLeg,
            orient: 'h',
            axisGroup: 'bottom',
            modId: mod.id,
            edgeDistMm: roundTo(pw + hStep, 1),
            spacingMm: hStep,
            indexInGroup: i
          });
          pushBracket({
            x: bx,
            y: mod.y + mod.heightMm - pw - bracketLeg,
            w: bracketWidth,
            h: bracketLeg,
            orient: 'h',
            axisGroup: 'top',
            modId: mod.id,
            edgeDistMm: roundTo(pw + hStep, 1),
            spacingMm: hStep,
            indexInGroup: i
          });
        }
        const vertSpan = Math.max(0, mod.heightMm - 2 * pw);
        const vCount = Math.max(2, Math.round(vertSpan / 550));
        const vStep = roundTo(vertSpan / (vCount + 1), 1);
        for (let i = 1; i <= vCount; i += 1) {
          const cyOffset = roundTo(pw + i * vStep, 1);
          const by = roundTo(mod.y + cyOffset - bracketWidth / 2, 1);
          pushBracket({
            x: mod.x + pw,
            y: by,
            w: bracketLeg,
            h: bracketWidth,
            orient: 'v',
            axisGroup: 'left',
            modId: mod.id,
            edgeDistMm: roundTo(pw + vStep, 1),
            spacingMm: vStep,
            indexInGroup: i
          });
          pushBracket({
            x: mod.x + mod.widthMm - pw - bracketLeg,
            y: by,
            w: bracketLeg,
            h: bracketWidth,
            orient: 'v',
            axisGroup: 'right',
            modId: mod.id,
            edgeDistMm: roundTo(pw + vStep, 1),
            spacingMm: vStep,
            indexInGroup: i
          });
        }
      }
    }
  }

  if (frame?.members?.length) {
    for (const m of frame.members) {
      const isHoriz = Math.abs(m.y1 - m.y2) < 0.5;
      const isVert = Math.abs(m.x1 - m.x2) < 0.5;
      const isOuterOrSeam =
        m.role.includes('Top Rail') ||
        m.role.includes('Bottom Rail') ||
        m.role.includes('Left Stile') ||
        m.role.includes('Right Stile');
      if (isOuterOrSeam) continue;

      if (isVert) {
        xZones.push([m.x1 - pw / 2 - bracketLeg, m.x1 + pw / 2 + bracketLeg]);
        if (bracketLeg > 0) {
          const yLo = Math.min(m.y1, m.y2);
          const span = Math.abs(m.y2 - m.y1);
          const cnt = Math.max(2, Math.round(span / 550));
          const step = roundTo(span / (cnt + 1), 1);
          for (let i = 1; i <= cnt; i += 1) {
            const by = roundTo(yLo + i * step - bracketWidth / 2, 1);
            const sideRight = i % 2 === 1;
            pushBracket({
              x: sideRight ? m.x1 + pw / 2 : m.x1 - pw / 2 - bracketLeg,
              y: by,
              w: bracketLeg,
              h: bracketWidth,
              orient: 'v',
              axisGroup: 'stud',
              modId: m.moduleId || null,
              edgeDistMm: roundTo(pw + step, 1),
              spacingMm: step,
              indexInGroup: i
            });
          }
        }
      } else if (isHoriz) {
        yZones.push([m.y1 - pw / 2 - bracketLeg, m.y1 + pw / 2 + bracketLeg]);
        if (bracketLeg > 0) {
          const xLo = Math.min(m.x1, m.x2);
          const span = Math.abs(m.x2 - m.x1);
          const bx = roundTo(xLo + span / 2 - bracketWidth / 2, 1);
          const sideUp = Math.round(xLo) % 2 === 0;
          pushBracket({
            x: bx,
            y: sideUp ? m.y1 + pw / 2 : m.y1 - pw / 2 - bracketLeg,
            w: bracketWidth,
            h: bracketLeg,
            orient: 'h',
            axisGroup: 'rail',
            modId: m.moduleId || null,
            edgeDistMm: roundTo((pw + span) / 2, 1),
            spacingMm: roundTo(span, 1),
            indexInGroup: 1
          });
        }
      } else {
        diags.push(m);
      }
    }
  }

  return { xZones, yZones, diags, angleBrackets };
}

/**
 * Compute flanking LED positions + full horizontal/vertical envelope for one hold cluster.
 * ledsPerHole >= 2 -> [LED 1] (left) - [T-nut] (center) - [LED 2] (right)
 * ledsPerHole === 1 -> [LED 1] (left) - [T-nut] (center)
 * ledsPerHole === 0 -> [T-nut] (center) only
 */
export function getHoldClusterSpec(x, y, spec) {
  const ledsPerHole = Number(spec.ledsPerHole ?? 2);
  const offset = spec.ledSideOffsetMm || 28;
  const ledR = 5.5;
  const tnutHalfX = 12;
  const tnutHalfY = 17;

  const leds = [];
  if (ledsPerHole >= 2) {
    leds.push({ x: roundTo(x - offset, 2), y, side: 'left' });
    leds.push({ x: roundTo(x + offset, 2), y, side: 'right' });
  } else if (ledsPerHole === 1) {
    leds.push({ x: roundTo(x - offset, 2), y, side: 'left' });
  }

  let minX = x - tnutHalfX;
  let maxX = x + tnutHalfX;
  for (const l of leds) {
    minX = Math.min(minX, l.x - ledR);
    maxX = Math.max(maxX, l.x + ledR);
  }
  return {
    x,
    y,
    leds,
    minX: roundTo(minX, 2),
    maxX: roundTo(maxX, 2),
    minY: roundTo(y - tnutHalfY, 2),
    maxY: roundTo(y + tnutHalfY, 2)
  };
}

function checkHoldClearance(x, y, spec, panelLayout, obstacles, { isKicker = false } = {}) {
  const cluster = getHoldClusterSpec(x, y, spec);
  const pw = spec.pipeProfile.widthMm;
  const ledR = 5.5;

  const hitSeamX = panelLayout.xSeamsMm.some(
    (sx) => cluster.maxX > sx - spec.seamClearanceMm + 0.1 && cluster.minX < sx + spec.seamClearanceMm - 0.1
  );
  const hitSeamY = isKicker
    ? false
    : panelLayout.ySeamsMm.some(
        (sy) => cluster.maxY > sy - spec.seamClearanceMm + 0.1 && cluster.minY < sy + spec.seamClearanceMm - 0.1
      );
  const hitSeam = hitSeamX || hitSeamY;

  let hitBracket = false;
  if (!isKicker && obstacles) {
    const hitVert = obstacles.xZones.some(([a, b]) => cluster.maxX > a + 0.1 && cluster.minX < b - 0.1);
    const hitHoriz = obstacles.yZones.some(([a, b]) => cluster.maxY > a + 0.1 && cluster.minY < b - 0.1);
    const hitDiag = obstacles.diags.some(
      (d) =>
        pointToSegmentDist(x, y, d.x1, d.y1, d.x2, d.y2) < pw / 2 + 12 ||
        cluster.leds.some((l) => pointToSegmentDist(l.x, l.y, d.x1, d.y1, d.x2, d.y2) < pw / 2 + ledR)
    );
    hitBracket = hitVert || hitHoriz || hitDiag;
  }

  return { ok: !hitSeam && !hitBracket, hitSeam, hitBracket, cluster };
}

/**
 * Compute T-nut & side-by-side LED drilling matrix at fixed pitch (e.g. 6.8" = 172.72 mm),
 * enforcing plywood seam clearance AND steel frame / L-angle bracket avoidance.
 */
export function calculateDrillingGrid(spec, panelLayout, frame = null) {
  const {
    widthMm,
    heightMm,
    gridPitchXMm,
    gridPitchYMm,
    gridMode,
    customGridCols,
    customGridRows,
    gridEdgeMarginMm,
    gridEdgeMarginYMm,
    gridPattern
  } = spec;

  const isCustomGrid = gridMode === 'custom';
  const obstacles = frame ? buildFrameObstacleData(spec, frame) : null;
  const maxFitCols = Math.max(1, Math.floor((Math.max(0, widthMm - 50) + 0.01) / gridPitchXMm) + 1);
  const maxFitRows = Math.max(1, Math.floor((Math.max(0, heightMm - 50) + 0.01) / gridPitchYMm) + 1);

  let cols;
  let rows;
  let startX;
  let startY;

  if (isCustomGrid) {
    cols = Math.min(maxFitCols, Math.max(1, customGridCols));
    rows = Math.min(maxFitRows, Math.max(1, customGridRows));
    startX = (widthMm - (cols - 1) * gridPitchXMm) / 2;
    startY = (heightMm - (rows - 1) * gridPitchYMm) / 2;
  } else {
    const usableW = Math.max(0, widthMm - 2 * gridEdgeMarginMm);
    const usableH = Math.max(0, heightMm - 2 * gridEdgeMarginYMm);
    const baseCols = usableW >= 0 ? Math.floor((usableW + 0.01) / gridPitchXMm) + 1 : 0;
    const baseRows = usableH >= 0 ? Math.floor((usableH + 0.01) / gridPitchYMm) + 1 : 0;
    const baseStartX = (widthMm - (baseCols - 1) * gridPitchXMm) / 2;
    const baseStartY = (heightMm - (baseRows - 1) * gridPitchYMm) / 2;

    // Evaluate Y phase: keep baseStartY unless shifting yields strictly more valid rows
    const scoreRows = (sy) => {
      const ys = [];
      for (let y = sy; y <= heightMm - gridEdgeMarginYMm + 0.1; y += gridPitchYMm) {
        const yr = roundTo(y, 2);
        const fakeClusterHalfY = 17;
        const hitSeam = panelLayout.ySeamsMm.some(
          (s) => yr + fakeClusterHalfY > s - spec.seamClearanceMm + 0.1 && yr - fakeClusterHalfY < s + spec.seamClearanceMm - 0.1
        );
        const hitY = obstacles?.yZones.some(([a, b]) => yr + fakeClusterHalfY > a + 0.1 && yr - fakeClusterHalfY < b - 0.1);
        if (!hitSeam && !hitY) ys.push(yr);
      }
      const sym = ys.length ? Math.abs(ys[0] - (heightMm - ys[ys.length - 1])) : Infinity;
      return { count: ys.length, sym, sy };
    };
    let bestY = scoreRows(baseStartY);
    for (let sy = gridEdgeMarginYMm; sy < gridEdgeMarginYMm + gridPitchYMm; sy += 2) {
      const cand = scoreRows(sy);
      if (cand.count > bestY.count) bestY = cand;
    }

    // Optimize X phase at fixed pitch to maximize holds clearing angle brackets & seams symmetrically
    const xMarginFloor = gridPattern === 'staggered' ? gridEdgeMarginMm : gridEdgeMarginMm;
    const scoreCols = (sx) => {
      const xs = [];
      for (let x = sx; x <= widthMm - xMarginFloor + 0.1; x += gridPitchXMm) {
        const xr = roundTo(x, 2);
        const cluster = getHoldClusterSpec(xr, heightMm / 2, spec);
        const hitSeam = panelLayout.xSeamsMm.some(
          (s) => cluster.maxX > s - spec.seamClearanceMm + 0.1 && cluster.minX < s + spec.seamClearanceMm - 0.1
        );
        const hitX = obstacles?.xZones.some(([a, b]) => cluster.maxX > a + 0.1 && cluster.minX < b - 0.1);
        if (!hitSeam && !hitX) xs.push(xr);
      }
      const sym = xs.length ? Math.abs(xs[0] - (widthMm - xs[xs.length - 1])) : Infinity;
      return { count: xs.length, sym, sx };
    };

    let bestX = scoreCols(baseStartX);
    for (let sx = xMarginFloor; sx < xMarginFloor + gridPitchXMm; sx += 1) {
      const cand = scoreCols(sx);
      if (cand.count > bestX.count || (cand.count === bestX.count && cand.sym < bestX.sym - 0.2)) {
        bestX = cand;
      }
    }

    startX = bestX.sx;
    startY = bestY.sy;
    cols = Math.floor((widthMm - gridEdgeMarginMm - startX + 0.1) / gridPitchXMm) + 1;
    rows = Math.floor((heightMm - gridEdgeMarginYMm - startY + 0.1) / gridPitchYMm) + 1;
  }

  const holes = [];
  const skippedNearSeam = [];
  const skippedNearBracket = [];
  const seamWarningPoints = [];
  const bracketWarningPoints = [];
  const minCustomBoundX = spec.ledsPerHole > 0 ? Math.max(25, (spec.ledSideOffsetMm || 28) + 8) : 25;

  for (let r = 0; r < rows; r += 1) {
    const y = roundTo(startY + r * gridPitchYMm, 2);
    const isStaggeredRow = gridPattern === 'staggered' && r % 2 === 1;
    const xOffset = isStaggeredRow ? gridPitchXMm / 2 : 0;

    for (let c = 0; c < cols; c += 1) {
      const x = roundTo(startX + c * gridPitchXMm + xOffset, 2);
      if (!isCustomGrid && (x < gridEdgeMarginMm - 0.1 || x > widthMm - gridEdgeMarginMm + 0.1)) {
        continue;
      }
      if (!isCustomGrid && (y < gridEdgeMarginYMm - 0.1 || y > heightMm - gridEdgeMarginYMm + 0.1)) {
        continue;
      }
      if (isCustomGrid && (x < minCustomBoundX || x > widthMm - minCustomBoundX)) {
        continue;
      }

      const clr = checkHoldClearance(x, y, spec, panelLayout, obstacles);
      if (!clr.ok) {
        if (isCustomGrid) {
          if (clr.hitSeam) seamWarningPoints.push({ row: r + 1, col: c + 1, x, y });
          if (clr.hitBracket) bracketWarningPoints.push({ row: r + 1, col: c + 1, x, y });
        } else {
          if (clr.hitSeam) skippedNearSeam.push({ row: r + 1, col: c + 1, x, y });
          if (clr.hitBracket) skippedNearBracket.push({ row: r + 1, col: c + 1, x, y });
          continue;
        }
      }

      holes.push({
        index: holes.length + 1,
        row: r + 1,
        col: c + 1,
        x,
        y,
        leds: clr.cluster.leds
      });
    }
  }

  const uniqueRows = new Set(holes.map((h) => h.row)).size;
  const uniqueCols = new Set(holes.map((h) => h.col)).size;

  // Kicker grid (1 ft / 305 mm high vertical panel from y = -kickerHeightMm to 0)
  const kickerHoles = [];
  let kickerRows = 0;
  let kickerCols = 0;
  if (spec.includeKicker && spec.kickerHeightMm > 0) {
    const kMarginY = Math.min(gridEdgeMarginMm, 90);
    const kUsableH = Math.max(0, spec.kickerHeightMm - 2 * kMarginY);
    kickerRows = kUsableH >= 0 ? Math.floor(kUsableH / gridPitchYMm) + 1 : 0;
    const kSpanY = (kickerRows - 1) * gridPitchYMm;
    const kStartY = -spec.kickerHeightMm + (spec.kickerHeightMm - kSpanY) / 2;

    for (let kr = 0; kr < kickerRows; kr += 1) {
      const ky = roundTo(kStartY + kr * gridPitchYMm, 2);
      const isStaggeredRow = gridPattern === 'staggered' && kr % 2 === 1;
      const xOffset = isStaggeredRow ? gridPitchXMm / 2 : 0;

      for (let c = 0; c < cols; c += 1) {
        const kx = roundTo(startX + c * gridPitchXMm + xOffset, 2);
        if (!isCustomGrid && (kx < gridEdgeMarginMm - 0.1 || kx > widthMm - gridEdgeMarginMm + 0.1)) continue;
        if (isCustomGrid && (kx < minCustomBoundX || kx > widthMm - minCustomBoundX)) continue;
        const clr = checkHoldClearance(kx, ky, spec, panelLayout, obstacles, { isKicker: true });
        if (!isCustomGrid && !clr.ok) continue;
        kickerHoles.push({
          index: kickerHoles.length + 1,
          row: kr + 1,
          col: c + 1,
          x: kx,
          y: ky,
          leds: clr.cluster.leds,
          isKicker: true
        });
      }
    }
    kickerRows = new Set(kickerHoles.map((h) => h.row)).size;
    kickerCols = new Set(kickerHoles.map((h) => h.col)).size;
  }

  const totalHoles = holes.length + kickerHoles.length;
  const totalLeds = totalHoles * spec.ledsPerHole;
  const holesPerPosition = 1 + (spec.ledsPerHole >= 2 ? 2 : spec.ledsPerHole >= 1 ? 1 : 0);

  return {
    holes,
    kickerHoles,
    skippedNearSeam,
    skippedNearBracket,
    seamWarningPoints,
    bracketWarningPoints,
    obstacles,
    gridMode: spec.gridMode,
    maxFitCols,
    maxFitRows,
    wallHolesCount: holes.length,
    kickerHolesCount: kickerHoles.length,
    kickerLedsCount: kickerHoles.length * spec.ledsPerHole,
    wallRows: uniqueRows,
    wallCols: uniqueCols,
    kickerRows,
    kickerCols,
    totalHoles,
    totalLeds,
    ledsPerHole: spec.ledsPerHole,
    ledSideOffsetMm: spec.ledSideOffsetMm,
    holesPerPosition,
    actualRows: uniqueRows + kickerRows,
    actualCols: Math.max(uniqueCols, kickerCols),
    nominalRows: rows,
    nominalCols: cols,
    actualStartXMm: roundTo(startX, 2),
    actualStartYMm: roundTo(startY, 2),
    holeDiameterMm: 12 // M10 T-nut bore
  };
}

/**
 * Compute LED indexing, serpentine column order, parallel row branches, and preliminary circuit metrics.
 * Default series order: LED 0 at bottom-left, moving up col 1 to top row, then down col 2, up col 3, etc.
 */
export function calculateLedLayout(spec, drillingGrid) {
  const combined = [
    ...(drillingGrid.kickerHoles || []).map((h) => ({ ...h, isKicker: true })),
    ...drillingGrid.holes.map((h) => ({ ...h, isKicker: false }))
  ];

  // Group by column index (sorted left -> right by X)
  const colMap = new Map();
  for (const h of combined) {
    const colKey = h.col;
    if (!colMap.has(colKey)) colMap.set(colKey, []);
    colMap.get(colKey).push(h);
  }
  const sortedColKeys = Array.from(colMap.keys()).sort((a, b) => a - b);

  const seriesChain = [];
  sortedColKeys.forEach((colKey, seqColIdx) => {
    const goingUp = seqColIdx % 2 === 0; // Col 0 (leftmost): bottom -> top; Col 1: top -> bottom; ...
    const colNodes = colMap
      .get(colKey)
      .slice()
      .sort((a, b) => (goingUp ? a.y - b.y : b.y - a.y));

    for (const node of colNodes) {
      const idx = seriesChain.length;
      seriesChain.push({
        ledIndex: idx,
        x: node.x,
        y: node.y,
        col: seqColIdx + 1,
        row: node.row,
        isKicker: Boolean(node.isKicker),
        direction: goingUp ? 'up' : 'down'
      });
    }
  });

  // Group by Y coordinate (bottom -> top) for Parallel Rows wiring
  const rowMap = new Map();
  for (const h of combined) {
    const yKey = h.y.toFixed(2);
    if (!rowMap.has(yKey)) rowMap.set(yKey, { y: h.y, isKicker: Boolean(h.isKicker), nodes: [] });
    rowMap.get(yKey).nodes.push(h);
  }
  const sortedRows = Array.from(rowMap.values()).sort((a, b) => a.y - b.y);

  const parallelBranches = [];
  let pIndex = 0;
  sortedRows.forEach((rGroup, rIdx) => {
    const rowNodes = rGroup.nodes.slice().sort((a, b) => a.x - b.x);
    const startLedIndex = pIndex;
    const mapped = rowNodes.map((n) => {
      const idx = pIndex;
      pIndex += 1;
      return {
        ledIndex: idx,
        x: n.x,
        y: n.y,
        col: n.col,
        row: rIdx + 1,
        isKicker: rGroup.isKicker
      };
    });
    parallelBranches.push({
      branchIndex: rIdx + 1,
      label: rGroup.isKicker ? `K${rIdx + 1}` : `R${rIdx + 1}`,
      y: rGroup.y,
      isKicker: rGroup.isKicker,
      startLedIndex,
      endLedIndex: pIndex - 1,
      count: mapped.length,
      nodes: mapped
    });
  });

  const totalNodes = combined.length;
  const totalLeds = totalNodes * spec.ledsPerHole;
  const powerInjectionCount = Math.max(1, Math.ceil(totalLeds / 150));

  return {
    wiringMode: spec.ledWiringMode,
    ledsPerHole: spec.ledsPerHole,
    totalNodes,
    totalLeds,
    columnsCount: sortedColKeys.length,
    rowsCount: sortedRows.length,
    seriesChain,
    parallelBranches,
    powerInjectionCount,
    estimatedPeakAmps5V: roundTo(totalLeds * 0.05, 1)
  };
}

/**
 * Split dimension into standard 8-ft (2440 mm) spans + 4-ft (1220 mm) finishing spans + remainder.
 */
function splitModularSpans(totalMm) {
  const spans = [];
  let rem = totalMm;
  while (rem >= SHEET_WIDTH_MM) {
    spans.push({ lengthMm: SHEET_WIDTH_MM, tag: '8ft' });
    rem -= SHEET_WIDTH_MM;
  }
  while (rem >= SHEET_HEIGHT_MM) {
    spans.push({ lengthMm: SHEET_HEIGHT_MM, tag: '4ft' });
    rem -= SHEET_HEIGHT_MM;
  }
  if (rem > 0) {
    spans.push({ lengthMm: rem, tag: 'custom' });
  }
  return spans;
}

/**
 * A. Modular frame engine: independent 8-ft / 4-ft bolted modules with separate fabrication schedules.
 */
export function calculateModularFrame(spec) {
  const { widthMm, heightMm, studSpacingMm, pipeProfile, pipeKgPerM } = spec;
  const pw = pipeProfile.widthMm;
  const colSpans = splitModularSpans(widthMm);
  const rowSpans = splitModularSpans(heightMm);

  const modules = [];
  const allMembers = [];
  const seams = [];

  let cursorY = 0;
  rowSpans.forEach((rSpan, rIdx) => {
    let cursorX = 0;
    colSpans.forEach((cSpan, cIdx) => {
      const mw = cSpan.lengthMm;
      const mh = rSpan.lengthMm;
      const modId = `M${rIdx + 1}.${cIdx + 1}`;
      const isStandard8ft = mw === SHEET_WIDTH_MM && mh === SHEET_WIDTH_MM;
      const typeLabel = `${roundTo(mw / MM_PER_NOMINAL_FT, 1)}×${roundTo(mh / MM_PER_NOMINAL_FT, 1)} ft`;
      const category = isStandard8ft ? 'Standard 8-ft Module' : 'Finishing Module';

      const members = [];
      // Outer horizontal rails (top & bottom)
      members.push({ role: 'Top Rail', qty: 1, cutLengthMm: mw, x1: cursorX, y1: cursorY + mh - pw / 2, x2: cursorX + mw, y2: cursorY + mh - pw / 2 });
      members.push({ role: 'Bottom Rail', qty: 1, cutLengthMm: mw, x1: cursorX, y1: cursorY + pw / 2, x2: cursorX + mw, y2: cursorY + pw / 2 });

      // Outer vertical stiles (left & right, net cut between rails)
      const netStileLen = Math.max(0, mh - 2 * pw);
      members.push({ role: 'Left Stile', qty: 1, cutLengthMm: netStileLen, x1: cursorX + pw / 2, y1: cursorY + pw, x2: cursorX + pw / 2, y2: cursorY + mh - pw });
      members.push({ role: 'Right Stile', qty: 1, cutLengthMm: netStileLen, x1: cursorX + mw - pw / 2, y1: cursorY + pw, x2: cursorX + mw - pw / 2, y2: cursorY + mh - pw });

      // Internal vertical studs
      const nStuds = Math.max(0, Math.ceil(mw / studSpacingMm) - 1);
      const studPositionsX = [cursorX + pw / 2];
      for (let s = 1; s <= nStuds; s += 1) {
        const sx = roundTo(cursorX + (s * mw) / (nStuds + 1), 1);
        studPositionsX.push(sx);
        members.push({
          role: 'Internal Vertical Stud',
          qty: 1,
          cutLengthMm: netStileLen,
          x1: sx,
          y1: cursorY + pw,
          x2: sx,
          y2: cursorY + mh - pw
        });
      }
      studPositionsX.push(cursorX + mw - pw / 2);

      // Internal horizontal rails at 1220 mm increments (segmented between vertical studs)
      const nHoriz = Math.max(0, Math.ceil(mh / SHEET_HEIGHT_MM) - 1);
      for (let h = 1; h <= nHoriz; h += 1) {
        const hy = roundTo(cursorY + (h * mh) / (nHoriz + 1), 1);
        for (let b = 0; b < studPositionsX.length - 1; b += 1) {
          const segLen = Math.max(0, roundTo(studPositionsX[b + 1] - studPositionsX[b] - pw, 1));
          if (segLen > 0) {
            members.push({
              role: 'Internal Horizontal Nogging',
              qty: 1,
              cutLengthMm: segLen,
              x1: studPositionsX[b] + pw / 2,
              y1: hy,
              x2: studPositionsX[b + 1] - pw / 2,
              y2: hy
            });
          }
        }
      }

      // Corner diagonal gusset braces (4 per module)
      const bayW = studPositionsX[1] - studPositionsX[0] - pw;
      const braceLeg = Math.min(350, Math.max(180, Math.floor(Math.min(bayW, mh - 2 * pw) * 0.45)));
      const braceLen = roundTo(Math.SQRT2 * braceLeg, 0);
      const braceCoords = [
        [cursorX + pw, cursorY + pw + braceLeg, cursorX + pw + braceLeg, cursorY + pw],
        [cursorX + mw - pw - braceLeg, cursorY + pw, cursorX + mw - pw, cursorY + pw + braceLeg],
        [cursorX + pw, cursorY + mh - pw - braceLeg, cursorX + pw + braceLeg, cursorY + mh - pw],
        [cursorX + mw - pw - braceLeg, cursorY + mh - pw, cursorX + mw - pw, cursorY + mh - pw - braceLeg]
      ];
      braceCoords.forEach(([x1, y1, x2, y2]) => {
        members.push({
          role: 'Corner Brace',
          qty: 1,
          cutLengthMm: braceLen,
          x1,
          y1,
          x2,
          y2
        });
      });

      const modulePipeMm = members.reduce((sum, m) => sum + m.cutLengthMm * m.qty, 0);
      modules.push({
        id: modId,
        row: rIdx,
        col: cIdx,
        x: cursorX,
        y: cursorY,
        widthMm: mw,
        heightMm: mh,
        typeKey: `${mw}x${mh}`,
        typeLabel,
        category,
        members,
        pipeLengthMm: roundTo(modulePipeMm, 0),
        pipeWeightKg: roundTo((modulePipeMm / 1000) * pipeKgPerM, 2)
      });

      members.forEach((m) => allMembers.push({ ...m, moduleId: modId }));

      // Record module-to-module seams (right & top neighbors)
      if (cIdx < colSpans.length - 1) {
        const boltCount = Math.max(3, Math.floor(mh / 400) + 1);
        seams.push({
          orientation: 'vertical',
          x: cursorX + mw,
          y1: cursorY,
          y2: cursorY + mh,
          lengthMm: mh,
          boltCount
        });
      }
      if (rIdx < rowSpans.length - 1) {
        const boltCount = Math.max(3, Math.floor(mw / 400) + 1);
        seams.push({
          orientation: 'horizontal',
          y: cursorY + mh,
          x1: cursorX,
          x2: cursorX + mw,
          lengthMm: mw,
          boltCount
        });
      }

      cursorX += mw;
    });
    cursorY += rSpan.lengthMm;
  });

  // Optional 1-ft kicker modular sub-frames (y = -kickerHeightMm to 0)
  const kickerModules = [];
  const kickerMembers = [];
  const kickerSeams = [];
  if (spec.includeKicker && spec.kickerHeightMm > 0) {
    const kh = spec.kickerHeightMm;
    const netKickerStile = Math.max(0, kh - 2 * pw);
    let kx = 0;
    colSpans.forEach((cSpan, cIdx) => {
      const mw = cSpan.lengthMm;
      const kId = `K${cIdx + 1}`;
      const kMembers = [
        { role: 'Kicker Top Rail', qty: 1, cutLengthMm: mw, x1: kx, y1: -pw / 2, x2: kx + mw, y2: -pw / 2 },
        { role: 'Kicker Bottom Rail', qty: 1, cutLengthMm: mw, x1: kx, y1: -kh + pw / 2, x2: kx + mw, y2: -kh + pw / 2 },
        { role: 'Kicker Left Stile', qty: 1, cutLengthMm: netKickerStile, x1: kx + pw / 2, y1: -kh + pw, x2: kx + pw / 2, y2: -pw },
        { role: 'Kicker Right Stile', qty: 1, cutLengthMm: netKickerStile, x1: kx + mw - pw / 2, y1: -kh + pw, x2: kx + mw - pw / 2, y2: -pw }
      ];
      const nStuds = Math.max(0, Math.ceil(mw / studSpacingMm) - 1);
      for (let s = 1; s <= nStuds; s += 1) {
        const sx = roundTo(kx + (s * mw) / (nStuds + 1), 1);
        kMembers.push({
          role: 'Kicker Stud',
          qty: 1,
          cutLengthMm: netKickerStile,
          x1: sx,
          y1: -kh + pw,
          x2: sx,
          y2: -pw
        });
      }
      const kPipeMm = kMembers.reduce((sum, m) => sum + m.cutLengthMm * m.qty, 0);
      kickerModules.push({
        id: kId,
        col: cIdx,
        x: kx,
        y: -kh,
        widthMm: mw,
        heightMm: kh,
        typeKey: `K_${mw}x${kh}`,
        typeLabel: `${roundTo(mw / MM_PER_NOMINAL_FT, 1)}×1 ft (Kicker)`,
        category: 'Kicker Module',
        members: kMembers,
        pipeLengthMm: roundTo(kPipeMm, 0),
        pipeWeightKg: roundTo((kPipeMm / 1000) * pipeKgPerM, 2)
      });
      kMembers.forEach((m) => kickerMembers.push({ ...m, moduleId: kId }));
      if (cIdx < colSpans.length - 1) {
        kickerSeams.push({
          orientation: 'vertical',
          x: kx + mw,
          y1: -kh,
          y2: 0,
          lengthMm: kh,
          boltCount: 2
        });
      }
      kx += mw;
    });
  }

  // Group fabrication schedule by module type (including kicker modules)
  const scheduleMap = new Map();
  for (const mod of [...modules, ...kickerModules]) {
    if (!scheduleMap.has(mod.typeKey)) {
      const cutMap = new Map();
      for (const m of mod.members) {
        const k = `${m.role}|${m.cutLengthMm}`;
        const prev = cutMap.get(k) || { role: m.role, cutLengthMm: m.cutLengthMm, qtyPerModule: 0 };
        prev.qtyPerModule += m.qty;
        cutMap.set(k, prev);
      }
      scheduleMap.set(mod.typeKey, {
        typeKey: mod.typeKey,
        typeLabel: mod.typeLabel,
        category: mod.category,
        widthMm: mod.widthMm,
        heightMm: mod.heightMm,
        moduleCount: 0,
        moduleIds: [],
        pipeLengthPerModuleM: roundTo(mod.pipeLengthMm / 1000, 2),
        weightPerModuleKg: mod.pipeWeightKg,
        cutList: Array.from(cutMap.values())
      });
    }
    const entry = scheduleMap.get(mod.typeKey);
    entry.moduleCount += 1;
    entry.moduleIds.push(mod.id);
  }

  const wallPipeMm = modules.reduce((s, m) => s + m.pipeLengthMm, 0);
  const kickerPipeMm = kickerModules.reduce((s, m) => s + m.pipeLengthMm, 0);
  const totalPipeMm = wallPipeMm + kickerPipeMm;
  const joiningBoltsCount =
    seams.reduce((s, seam) => s + seam.boltCount, 0) +
    kickerSeams.reduce((s, seam) => s + seam.boltCount, 0);

  const modularFrameObj = {
    type: 'modular',
    modules,
    kickerModules,
    moduleSchedules: Array.from(scheduleMap.values()),
    seams,
    kickerSeams,
    members: allMembers,
    kickerMembers,
    sectionsCount: modules.length + kickerModules.length,
    joiningBoltsCount,
    kickerPipeLengthM: roundTo(kickerPipeMm / 1000, 2),
    totalPipeLengthMm: roundTo(totalPipeMm, 0),
    totalPipeLengthM: roundTo(totalPipeMm / 1000, 2),
    stockPipes6m: Math.ceil((totalPipeMm * 1.03) / STANDARD_PIPE_STOCK_MM),
    totalPipeWeightKg: roundTo((totalPipeMm / 1000) * pipeKgPerM, 1)
  };
  modularFrameObj.angleBrackets = buildFrameObstacleData(spec, modularFrameObj).angleBrackets;
  return modularFrameObj;
}

/**
 * B. Fixed frame engine: full-height 8-ft (2440 mm) / finishing bays with 45° mitered outer corners
 *    on 20 mm RHS face inset, joined at vertical center seam(s) with M12 bolts.
 */
function buildMiteredBayMembers(bx, by, mw, mh, pw, rolePrefix = '') {
  const pre = rolePrefix ? `${rolePrefix} ` : '';
  return [
    {
      role: `${pre}Top Rail (45° Miter)`,
      qty: 1,
      cutLengthMm: mw,
      miterCut: true,
      edge: 'top',
      bayX: bx,
      bayY: by,
      bayW: mw,
      bayH: mh,
      x1: bx,
      y1: by + mh - pw / 2,
      x2: bx + mw,
      y2: by + mh - pw / 2
    },
    {
      role: `${pre}Bottom Rail (45° Miter)`,
      qty: 1,
      cutLengthMm: mw,
      miterCut: true,
      edge: 'bottom',
      bayX: bx,
      bayY: by,
      bayW: mw,
      bayH: mh,
      x1: bx,
      y1: by + pw / 2,
      x2: bx + mw,
      y2: by + pw / 2
    },
    {
      role: `${pre}Left Stile (45° Miter)`,
      qty: 1,
      cutLengthMm: mh,
      miterCut: true,
      edge: 'left',
      bayX: bx,
      bayY: by,
      bayW: mw,
      bayH: mh,
      x1: bx + pw / 2,
      y1: by,
      x2: bx + pw / 2,
      y2: by + mh
    },
    {
      role: `${pre}Right Stile (45° Miter)`,
      qty: 1,
      cutLengthMm: mh,
      miterCut: true,
      edge: 'right',
      bayX: bx,
      bayY: by,
      bayW: mw,
      bayH: mh,
      x1: bx + mw - pw / 2,
      y1: by,
      x2: bx + mw - pw / 2,
      y2: by + mh
    }
  ];
}

function summarizeCutList(members) {
  const cutMap = new Map();
  for (const m of members) {
    const key = `${m.role}|${m.cutLengthMm}`;
    const prev = cutMap.get(key) || { role: m.role, cutLengthMm: m.cutLengthMm, qtyPerModule: 0 };
    prev.qtyPerModule += m.qty;
    cutMap.set(key, prev);
  }
  return Array.from(cutMap.values());
}

export function calculateFixedFrame(spec, panelLayout) {
  const { widthMm, heightMm, studSpacingMm, pipeProfile, pipeKgPerM } = spec;
  const pw = pipeProfile.widthMm;
  const colSpans = splitModularSpans(widthMm);

  const modules = [];
  const members = [];
  const seams = [];
  const netHeight = Math.max(0, heightMm - 2 * pw);

  let cursorX = 0;
  colSpans.forEach((cSpan, cIdx) => {
    const mw = cSpan.lengthMm;
    const bayId = `F${cIdx + 1}`;
    const isStandard8ft = mw === SHEET_WIDTH_MM;
    const typeLabel = `${roundTo(mw / MM_PER_NOMINAL_FT, 1)}×${roundTo(heightMm / MM_PER_NOMINAL_FT, 1)} ft`;
    const category = isStandard8ft ? 'Fixed 8×12 Bay (45° Miter)' : 'Fixed Finishing Bay (45° Miter)';

    const bayMembers = buildMiteredBayMembers(cursorX, 0, mw, heightMm, pw);

    // Internal vertical studs (aligned to bay divisions & plywood sub-seams within this fixed bay)
    const baySeamsInside = panelLayout.xSeamsMm.filter((sx) => sx > cursorX + 1 && sx < cursorX + mw - 1);
    const boundaryXs = [cursorX, ...baySeamsInside, cursorX + mw];
    const bayStudXs = [];
    for (let i = 0; i < boundaryXs.length - 1; i += 1) {
      const xStart = boundaryXs[i];
      const xEnd = boundaryXs[i + 1];
      const span = xEnd - xStart;
      const subDivs = Math.max(1, Math.ceil(span / studSpacingMm));
      for (let s = 1; s < subDivs; s += 1) {
        bayStudXs.push(roundTo(xStart + (s * span) / subDivs, 1));
      }
      if (i < boundaryXs.length - 2) {
        bayStudXs.push(xEnd);
      }
    }
    bayStudXs.sort((a, b) => a - b);

    for (const sx of bayStudXs) {
      bayMembers.push({
        role: 'Vertical Support Stud',
        qty: 1,
        cutLengthMm: netHeight,
        x1: sx,
        y1: pw,
        x2: sx,
        y2: heightMm - pw
      });
    }

    // Internal horizontal supports aligned at horizontal plywood seams (segmented between studs)
    const allStudCenterXs = [cursorX + pw / 2, ...bayStudXs, cursorX + mw - pw / 2];
    for (const sy of panelLayout.ySeamsMm) {
      for (let b = 0; b < allStudCenterXs.length - 1; b += 1) {
        const segLen = Math.max(0, roundTo(allStudCenterXs[b + 1] - allStudCenterXs[b] - pw, 1));
        if (segLen > 0) {
          bayMembers.push({
            role: 'Horizontal Support Rail',
            qty: 1,
            cutLengthMm: segLen,
            x1: allStudCenterXs[b] + pw / 2,
            y1: sy,
            x2: allStudCenterXs[b + 1] - pw / 2,
            y2: sy
          });
        }
      }
    }

    // Compact corner diagonal gusset braces (4 per fixed bay, matching clear center holds)
    const firstBayW = allStudCenterXs.length > 1 ? Math.max(40, allStudCenterXs[1] - allStudCenterXs[0] - pw) : Math.max(40, mw - 2 * pw);
    const braceLeg = Math.min(350, Math.max(180, Math.floor(Math.min(firstBayW, heightMm - 2 * pw) * 0.45)));
    const braceLen = roundTo(Math.SQRT2 * braceLeg, 0);
    const corners = [
      { x1: cursorX + pw, y1: pw + braceLeg, x2: cursorX + pw + braceLeg, y2: pw },
      { x1: cursorX + mw - pw - braceLeg, y1: pw, x2: cursorX + mw - pw, y2: pw + braceLeg },
      { x1: cursorX + pw, y1: heightMm - pw - braceLeg, x2: cursorX + pw + braceLeg, y2: heightMm - pw },
      { x1: cursorX + mw - pw - braceLeg, y1: heightMm - pw, x2: cursorX + mw - pw, y2: heightMm - pw - braceLeg }
    ];

    for (const c of corners) {
      bayMembers.push({
        role: 'Diagonal Cross-Member',
        qty: 1,
        cutLengthMm: braceLen,
        x1: c.x1,
        y1: c.y1,
        x2: c.x2,
        y2: c.y2
      });
    }

    const bayPipeMm = bayMembers.reduce((sum, m) => sum + m.cutLengthMm * m.qty, 0);
    modules.push({
      id: bayId,
      row: 0,
      col: cIdx,
      x: cursorX,
      y: 0,
      widthMm: mw,
      heightMm,
      typeKey: `${mw}x${heightMm}`,
      typeLabel,
      category,
      members: bayMembers,
      pipeLengthMm: roundTo(bayPipeMm, 0),
      pipeWeightKg: roundTo((bayPipeMm / 1000) * pipeKgPerM, 2)
    });
    bayMembers.forEach((m) => members.push({ ...m, moduleId: bayId }));

    if (cIdx < colSpans.length - 1) {
      seams.push({
        orientation: 'vertical',
        x: cursorX + mw,
        y1: 0,
        y2: heightMm,
        lengthMm: heightMm,
        boltCount: Math.max(3, Math.floor(heightMm / 400) + 1)
      });
    }

    cursorX += mw;
  });

  // Optional 1-ft kicker sub-frames (split horizontally to align with fixed bays, 45° mitered outer corners)
  const kickerModules = [];
  const kickerMembers = [];
  const kickerSeams = [];
  if (spec.includeKicker && spec.kickerHeightMm > 0) {
    const kh = spec.kickerHeightMm;
    const netKickerH = Math.max(0, kh - 2 * pw);
    let kx = 0;
    colSpans.forEach((cSpan, cIdx) => {
      const mw = cSpan.lengthMm;
      const kId = `FK${cIdx + 1}`;
      const kMembers = buildMiteredBayMembers(kx, -kh, mw, kh, pw, 'Kicker');
      const nStuds = Math.max(0, Math.ceil(mw / studSpacingMm) - 1);
      for (let s = 1; s <= nStuds; s += 1) {
        const sx = roundTo(kx + (s * mw) / (nStuds + 1), 1);
        kMembers.push({
          role: 'Kicker Vertical Stud',
          qty: 1,
          cutLengthMm: netKickerH,
          x1: sx,
          y1: -kh + pw,
          x2: sx,
          y2: -pw
        });
      }
      const kPipeMm = kMembers.reduce((sum, m) => sum + m.cutLengthMm * m.qty, 0);
      kickerModules.push({
        id: kId,
        col: cIdx,
        x: kx,
        y: -kh,
        widthMm: mw,
        heightMm: kh,
        typeKey: `FK_${mw}x${kh}`,
        typeLabel: `${roundTo(mw / MM_PER_NOMINAL_FT, 1)}×1 ft (Kicker)`,
        category: 'Fixed Kicker Bay (45° Miter)',
        members: kMembers,
        pipeLengthMm: roundTo(kPipeMm, 0),
        pipeWeightKg: roundTo((kPipeMm / 1000) * pipeKgPerM, 2)
      });
      kMembers.forEach((m) => kickerMembers.push({ ...m, moduleId: kId }));
      if (cIdx < colSpans.length - 1) {
        kickerSeams.push({
          orientation: 'vertical',
          x: kx + mw,
          y1: -kh,
          y2: 0,
          lengthMm: kh,
          boltCount: 2
        });
      }
      kx += mw;
    });
  }

  // Group fabrication schedules by unique bay type (e.g. 2x 8x12 ft bays share schedule entry)
  const scheduleMap = new Map();
  for (const mod of [...modules, ...kickerModules]) {
    if (!scheduleMap.has(mod.typeKey)) {
      scheduleMap.set(mod.typeKey, {
        typeKey: mod.typeKey,
        typeLabel: mod.typeLabel,
        category: mod.category,
        widthMm: mod.widthMm,
        heightMm: mod.heightMm,
        moduleCount: 0,
        moduleIds: [],
        pipeLengthPerModuleM: roundTo(mod.pipeLengthMm / 1000, 2),
        weightPerModuleKg: mod.pipeWeightKg,
        cutList: summarizeCutList(mod.members)
      });
    }
    const entry = scheduleMap.get(mod.typeKey);
    entry.moduleCount += 1;
    entry.moduleIds.push(mod.id);
  }

  const wallPipeMm = modules.reduce((s, m) => s + m.pipeLengthMm, 0);
  const kickerPipeMm = kickerModules.reduce((s, m) => s + m.pipeLengthMm, 0);
  const totalPipeMm = wallPipeMm + kickerPipeMm;
  const joiningBoltsCount =
    seams.reduce((s, seam) => s + seam.boltCount, 0) +
    kickerSeams.reduce((s, seam) => s + seam.boltCount, 0);

  const fixedFrameObj = {
    type: 'fixed',
    modules,
    kickerModules,
    moduleSchedules: Array.from(scheduleMap.values()),
    seams,
    kickerSeams,
    members,
    kickerMembers,
    sectionsCount: modules.length + kickerModules.length,
    joiningBoltsCount,
    kickerPipeLengthM: roundTo(kickerPipeMm / 1000, 2),
    totalPipeLengthMm: roundTo(totalPipeMm, 0),
    totalPipeLengthM: roundTo(totalPipeMm / 1000, 2),
    stockPipes6m: Math.ceil((totalPipeMm * 1.03) / STANDARD_PIPE_STOCK_MM),
    totalPipeWeightKg: roundTo((totalPipeMm / 1000) * pipeKgPerM, 1)
  };
  fixedFrameObj.angleBrackets = buildFrameObstacleData(spec, fixedFrameObj).angleBrackets;
  return fixedFrameObj;
}

/**
 * Wall angle, hinge, cable, manual hand winch, and mechanical locking geometry.
 * Side elevation coordinates (mm): x = forward from independent support face (x=0), y = up from floor (y=0).
 */
export function calculateAngleGeometry(spec) {
  const {
    heightMm,
    angleDeg,
    pipeProfile,
    plywoodThicknessMm,
    hingeHeightMm,
    hingeOffsetXMm,
    sheaveHeightAboveWallMm,
    winchHeightMm,
    cableAttachRatio,
    lockWallRatio,
    lockBaseHeightMm
  } = spec;

  const thetaRad = (angleDeg * Math.PI) / 180;
  const wallDepthMm = pipeProfile.depthMm + plywoodThicknessMm;

  // Unit vectors: u along wall (bottom->top), nFront perpendicular toward climbing face
  const ux = Math.sin(thetaRad);
  const uy = Math.cos(thetaRad);
  const nx = Math.cos(thetaRad);
  const ny = -Math.sin(thetaRad);

  const hinge = { x: hingeOffsetXMm, y: hingeHeightMm };
  const rearTop = {
    x: roundTo(hinge.x + heightMm * ux, 1),
    y: roundTo(hinge.y + heightMm * uy, 1)
  };
  const frontBot = {
    x: roundTo(hinge.x + wallDepthMm * nx, 1),
    y: roundTo(hinge.y + wallDepthMm * ny, 1)
  };
  const frontTop = {
    x: roundTo(rearTop.x + wallDepthMm * nx, 1),
    y: roundTo(rearTop.y + wallDepthMm * ny, 1)
  };

  // Independent support structure coordinates (column at x = -80..0 mm)
  const sheave = {
    x: 0,
    y: roundTo(hingeHeightMm + heightMm + sheaveHeightAboveWallMm, 1)
  };
  const winch = {
    x: -40,
    y: winchHeightMm
  };

  // Cable attachment lug on rear frame
  const attachS = heightMm * cableAttachRatio;
  const attach = {
    x: roundTo(hinge.x + attachS * ux, 1),
    y: roundTo(hinge.y + attachS * uy, 1)
  };

  const cableSpanMm = roundTo(Math.hypot(attach.x - sheave.x, attach.y - sheave.y), 1);
  const cableDropMm = roundTo(Math.hypot(sheave.x - winch.x, sheave.y - winch.y), 1);
  const drumReserveMm = 1500;
  const cableTotalMm = roundTo(cableSpanMm + cableDropMm + drumReserveMm, 0);

  // Mechanical locking telescopic pin-strut between independent support and rear frame
  const lockBase = { x: 0, y: Math.min(lockBaseHeightMm, sheave.y - 300) };
  const lockS = heightMm * lockWallRatio;
  const lockWall = {
    x: roundTo(hinge.x + lockS * ux, 1),
    y: roundTo(hinge.y + lockS * uy, 1)
  };
  const lockStrutMm = roundTo(Math.hypot(lockWall.x - lockBase.x, lockWall.y - lockBase.y), 1);

  // Presets comparison lengths for pin-index reference
  const lockPinTable = ANGLE_PRESETS.map((deg) => {
    const r = (deg * Math.PI) / 180;
    const lx = hinge.x + lockS * Math.sin(r);
    const ly = hinge.y + lockS * Math.cos(r);
    const ax = hinge.x + attachS * Math.sin(r);
    const ay = hinge.y + attachS * Math.cos(r);
    return {
      angleDeg: deg,
      cableSpanMm: roundTo(Math.hypot(ax - sheave.x, ay - sheave.y), 0),
      lockStrutMm: roundTo(Math.hypot(lx - lockBase.x, ly - lockBase.y), 0)
    };
  });

  // Preliminary geometric cable tension ratio (T / W_wall) via moment balance about hinge
  // Moment of wall COM (at 0.5 * L) = W * (0.5 * L * sin(theta))
  // Cable line of action vector from attach to sheave:
  const cvx = (sheave.x - attach.x) / (cableSpanMm || 1);
  const cvy = (sheave.y - attach.y) / (cableSpanMm || 1);
  const rx = attach.x - hinge.x;
  const ry = attach.y - hinge.y;
  const momentArmMm = Math.abs(rx * cvy - ry * cvx);
  const gravityMomentArmMm = 0.5 * heightMm * Math.sin(thetaRad);
  const tensionRatio = momentArmMm > 1 ? roundTo(gravityMomentArmMm / momentArmMm, 3) : 0;

  const overhangProjectionMm = roundTo(Math.max(0, frontTop.x - frontBot.x), 1);
  const wallTopHeightMm = roundTo(Math.max(rearTop.y, frontTop.y), 1);
  const requiredCeilingHeightMm = roundTo(Math.max(wallTopHeightMm, sheave.y + 150), 0);

  return {
    angleDeg,
    thetaRad,
    wallDepthMm,
    hinge,
    rearTop,
    frontBot,
    frontTop,
    sheave,
    winch,
    attach,
    lockBase,
    lockWall,
    cableSpanMm,
    cableDropMm,
    drumReserveMm,
    cableTotalMm,
    cableTotalM: roundTo(cableTotalMm / 1000, 2),
    lockStrutMm,
    lockPinTable,
    tensionRatio,
    cableAngleFromHorizontalDeg: roundTo(
      (Math.atan2(sheave.y - attach.y, attach.x - sheave.x) * 180) / Math.PI,
      1
    ),
    overhangProjectionMm,
    wallTopHeightMm,
    requiredCeilingHeightMm
  };
}

/**
 * Supported selectable units per BOM line item (factor = units per canonical base unit).
 */
export function getBomUnitOptions(key, spec) {
  const pipeKgPerM = spec?.pipeKgPerM || 1.77;
  switch (key) {
    case 'steel_pipe_m':
      return [
        { id: 'm', label: 'm', factor: 1, decimals: 2 },
        { id: 'ft', label: 'ft', factor: 3.28084, decimals: 2 },
        { id: 'kg', label: 'kg', factor: pipeKgPerM, decimals: 1 },
        { id: 'bar6m', label: '6m bar', factor: 1 / 6, decimals: 2 }
      ];
    case 'plywood_sheet':
      return [
        { id: 'sheets', label: 'sheets', factor: 1, decimals: 0 },
        { id: 'sqft', label: 'sq ft', factor: 32, decimals: 1 },
        { id: 'sqm', label: 'm²', factor: 2.9768, decimals: 2 }
      ];
    case 'wire_rope_m':
      return [
        { id: 'm', label: 'm', factor: 1, decimals: 2 },
        { id: 'ft', label: 'ft', factor: 3.28084, decimals: 2 }
      ];
    case 'tnut_set':
    case 'ply_screw_nos':
      return [
        { id: 'nos', label: 'nos', factor: 1, decimals: 0 },
        { id: 'pack100', label: '100-pk', factor: 0.01, decimals: 2 }
      ];
    case 'led_node':
      return [
        { id: 'nos', label: 'nos', factor: 1, decimals: 0 },
        { id: 'pack50', label: '50-pk', factor: 0.02, decimals: 2 },
        { id: 'pack100', label: '100-pk', factor: 0.01, decimals: 2 }
      ];
    case 'module_bolt_set':
      return [
        { id: 'sets', label: 'sets', factor: 1, decimals: 0 },
        { id: 'pack25', label: '25-pk', factor: 0.04, decimals: 2 }
      ];
    default:
      return null;
  }
}

export function convertBomUnitPrice(key, oldUnitId, newUnitId, currentPrice, spec) {
  const options = getBomUnitOptions(key, spec);
  if (!options) return Math.max(0, Number(currentPrice) || 0);
  const oldOpt = options.find((o) => o.id === oldUnitId) || options[0];
  const newOpt = options.find((o) => o.id === newUnitId) || options[0];
  if (!oldOpt || !newOpt || newOpt.factor <= 0) return Math.max(0, Number(currentPrice) || 0);
  return roundTo(Math.max(0, Number(currentPrice) || 0) * (oldOpt.factor / newOpt.factor), 2);
}

/**
 * Build Bill of Materials and pricing summary for a given frame & shared geometry.
 */
export function buildBOM(
  spec,
  frame,
  panelLayout,
  drillingGrid,
  angleGeo,
  unitPrices = {},
  excludedKeys = {},
  bomUnits = {}
) {
  const prices = { ...DEFAULT_UNIT_PRICES_INR, ...unitPrices };
  const screwCount = computePlywoodScrewCount(spec, frame);
  const hingeCount = Math.max(2, Math.ceil(spec.widthMm / 1220));
  const winchCount = spec.widthMm > 3660 ? 2 : 1; // dual winch recommended > 12 ft wide

  const rawItems = [
    {
      key: 'steel_pipe_m',
      material: `Structural Steel Pipe (${spec.pipeProfile.label})`,
      note: `${frame.stockPipes6m} × 6 m stock lengths (incl. 3% kerf)`,
      qty: frame.totalPipeLengthM,
      unit: 'm',
      weightKg: frame.totalPipeWeightKg
    },
    {
      key: 'plywood_sheet',
      material: `${spec.plywoodThicknessMm} mm BWP Structural Plywood (8×4 ft / 2440×1220 mm)`,
      note: `${panelLayout.utilizationPct}% area utilization`,
      qty: panelLayout.totalStockSheets,
      unit: 'sheets',
      weightKg: panelLayout.grossPlywoodWeightKg
    },
    {
      key: 'tnut_set',
      material: 'M10 4-Prong Zinc T-Nuts (1 per hole)',
      note: `${drillingGrid.actualCols} cols × ${drillingGrid.actualRows} rows @ ${spec.gridPitchXMm} mm (${roundTo(spec.gridPitchXMm / 25.4, 2)}" c/c)`,
      qty: drillingGrid.totalHoles,
      unit: 'nos',
      weightKg: roundTo(drillingGrid.totalHoles * 0.012, 2)
    },
    {
      key: 'led_node',
      material: 'Addressable RGB LED Nodes & Harness',
      note: `${spec.ledsPerHole} LED/hole × ${drillingGrid.totalHoles} holes`,
      qty: drillingGrid.totalLeds,
      unit: 'nos',
      weightKg: roundTo(drillingGrid.totalLeds * 0.006, 2)
    },
    {
      key: 'ply_screw_nos',
      material: 'Self-Drilling CSK Frame Screws (M5 × 40 mm)',
      note: 'Plywood-to-steel frame fastening',
      qty: screwCount,
      unit: 'nos',
      weightKg: roundTo(screwCount * 0.008, 2)
    },
    {
      key: 'module_bolt_set',
      material: 'M12 × 110 mm Hex Bolt, Lock Nut & Washer Set',
      note:
        frame.joiningBoltsCount > 0
          ? `${frame.seams.length} bolted vertical seam(s)`
          : 'Not required (single fixed bay)',
      qty: frame.joiningBoltsCount,
      unit: 'sets',
      weightKg: roundTo(frame.joiningBoltsCount * 0.14, 2)
    },
    {
      key: 'hinge_assembly',
      material: 'Heavy-Duty Weld-On Pivot Hinge Assembly',
      note: `Mounted along ${roundTo(spec.widthMm / 1000, 2)} m base line`,
      qty: hingeCount,
      unit: 'nos',
      weightKg: roundTo(hingeCount * 2.4, 2)
    },
    {
      key: 'hand_winch',
      material: 'Self-Braking Manual Hand Winch (Worm Gear)',
      note: 'Mounted on independent support structure',
      qty: winchCount,
      unit: 'nos',
      weightKg: roundTo(winchCount * 8.5, 2)
    },
    {
      key: 'wire_rope_m',
      material: '6 mm 7×19 Galvanized Steel Wire Rope',
      note: `Span ${roundTo(angleGeo.cableSpanMm / 1000, 2)} m + drop + drum wrap`,
      qty: roundTo(angleGeo.cableTotalM * winchCount, 2),
      unit: 'm',
      weightKg: roundTo(angleGeo.cableTotalM * winchCount * 0.16, 2)
    },
    {
      key: 'sheave_pulley',
      material: 'Upper Sheave Pulley Block & Bow Shackle',
      note: 'Fixed to independent support header',
      qty: winchCount,
      unit: 'sets',
      weightKg: roundTo(winchCount * 1.6, 2)
    },
    {
      key: 'locking_strut',
      material: 'Telescopic Pin-Lock Mechanical Safety Strut',
      note: `Preset holes for 5°–30° (curr. ${roundTo(angleGeo.lockStrutMm / 1000, 2)} m)`,
      qty: hingeCount >= 3 ? 2 : 1,
      unit: 'sets',
      weightKg: roundTo((hingeCount >= 3 ? 2 : 1) * 6.5, 2)
    },
    {
      key: 'support_anchor_set',
      material: 'Independent Support Post & Anchor Hardware Kit',
      note: 'Floor/wall baseplates + chemical anchors',
      qty: winchCount,
      unit: 'sets',
      weightKg: roundTo(winchCount * 14.0, 2)
    }
  ];

  const items = rawItems.map((item) => {
    const included = !excludedKeys[item.key];
    const unitOptions = getBomUnitOptions(item.key, spec) || [{ id: item.unit, label: item.unit, factor: 1, decimals: 2 }];
    const baseUnitOpt = unitOptions[0];
    const selectedId = bomUnits[item.key];
    const activeUnitOpt = unitOptions.find((o) => o.id === selectedId) || baseUnitOpt;
    const qty =
      activeUnitOpt.factor === 1
        ? item.qty
        : roundTo(item.qty * activeUnitOpt.factor, activeUnitOpt.decimals ?? 2);
    const unitPriceInr = Math.max(0, Number(prices[item.key]) || 0);
    const lineTotalInr = included ? roundTo(qty * unitPriceInr, 2) : 0;
    return {
      ...item,
      baseQty: item.qty,
      qty,
      unit: activeUnitOpt.label,
      unitId: activeUnitOpt.id,
      baseUnitId: baseUnitOpt.id,
      unitOptions,
      included,
      unitPriceInr,
      lineTotalInr
    };
  });

  const includedItems = items.filter((i) => i.included);
  const subtotalInr = roundTo(includedItems.reduce((s, i) => s + i.lineTotalInr, 0), 2);
  const wastageInr = roundTo(subtotalInr * (spec.wastagePct / 100), 2);
  const labourInr = roundTo(subtotalInr * (spec.labourPct / 100), 2);
  const taxableBaseInr = roundTo(subtotalInr + wastageInr + labourInr, 2);
  const gstInr = roundTo(taxableBaseInr * (spec.gstPct / 100), 2);
  const grandTotalInr = roundTo(taxableBaseInr + gstInr, 2);
  const totalWeightKg = roundTo(includedItems.reduce((s, i) => s + i.weightKg, 0), 1);

  return {
    currency: 'INR',
    items,
    includedCount: includedItems.length,
    totalItemCount: items.length,
    totalWeightKg,
    subtotalInr,
    wastagePct: spec.wastagePct,
    wastageInr,
    labourPct: spec.labourPct,
    labourInr,
    gstPct: spec.gstPct,
    gstInr,
    grandTotalInr
  };
}

function computePlywoodScrewCount(spec, frame) {
  // Fasten every 250 mm along frame rails/studs behind panels
  const basePerimeterAndStudsM = frame.totalPipeLengthM;
  return Math.max(24, Math.ceil((basePerimeterAndStudsM * 1000) / 260));
}

/**
 * Complete unified calculation entry point.
 * Evaluates both frame options on the shared wall/panel/drilling/angle engine for live comparison.
 */
export function calculateBlueprint(rawConfig = {}, unitPrices = {}, excludedKeys = {}, bomUnits = {}) {
  const spec = resolveConfig(rawConfig);
  const panelLayout = calculatePanelLayout(spec);

  const modularSpec =
    spec.pipeProfileIdSetting === 'auto'
      ? resolveConfig({ ...rawConfig, frameConfig: 'modular' })
      : { ...spec, frameConfig: 'modular' };
  const fixedSpec =
    spec.pipeProfileIdSetting === 'auto'
      ? resolveConfig({ ...rawConfig, frameConfig: 'fixed' })
      : { ...spec, frameConfig: 'fixed' };

  const modularFrame = calculateModularFrame(modularSpec);
  const fixedFrame = calculateFixedFrame(fixedSpec, panelLayout);

  const activeFrame = spec.frameConfig === 'modular' ? modularFrame : fixedFrame;
  const drillingGrid = calculateDrillingGrid(spec, panelLayout, activeFrame);
  const ledLayout = calculateLedLayout(spec, drillingGrid);
  const angleGeometry = calculateAngleGeometry(spec);

  const modularBom = buildBOM(
    modularSpec,
    modularFrame,
    panelLayout,
    drillingGrid,
    angleGeometry,
    unitPrices,
    excludedKeys,
    bomUnits
  );
  const fixedBom = buildBOM(
    fixedSpec,
    fixedFrame,
    panelLayout,
    drillingGrid,
    angleGeometry,
    unitPrices,
    excludedKeys,
    bomUnits
  );
  const activeBom = spec.frameConfig === 'modular' ? modularBom : fixedBom;

  const comparison = {
    disclaimer:
      'Comparison is based on preliminary geometry and material estimates only — not structural engineering approval.',
    modular: {
      label: `Modular (${modularSpec.pipeProfile.widthMm}×${modularSpec.pipeProfile.depthMm}×${modularSpec.pipeProfile.thicknessMm} RHS)`,
      pipeLabel: `${modularSpec.pipeProfile.widthMm}×${modularSpec.pipeProfile.depthMm}×${modularSpec.pipeProfile.thicknessMm} mm RHS`,
      pipeLengthM: modularFrame.totalPipeLengthM,
      stockPipes6m: modularFrame.stockPipes6m,
      pipeWeightKg: modularFrame.totalPipeWeightKg,
      joiningHardwareCount: modularFrame.joiningBoltsCount,
      connectionHardwareSummary: `${modularFrame.joiningBoltsCount} M12 seam bolts`,
      materialSubtotalInr: modularBom.subtotalInr,
      grandTotalInr: modularBom.grandTotalInr,
      sectionsCount: modularFrame.sectionsCount,
      sectionsLabel: `${modularFrame.sectionsCount} bolted module(s)`
    },
    fixed: {
      label: `Fixed (${fixedSpec.pipeProfile.widthMm}×${fixedSpec.pipeProfile.depthMm}×${fixedSpec.pipeProfile.thicknessMm} ${fixedSpec.pipeProfile.shape === 'rect' ? 'RHS' : 'SHS'})`,
      pipeLabel: `${fixedSpec.pipeProfile.widthMm}×${fixedSpec.pipeProfile.depthMm}×${fixedSpec.pipeProfile.thicknessMm} mm ${fixedSpec.pipeProfile.shape === 'rect' ? 'RHS' : 'SHS'}`,
      pipeLengthM: fixedFrame.totalPipeLengthM,
      stockPipes6m: fixedFrame.stockPipes6m,
      pipeWeightKg: fixedFrame.totalPipeWeightKg,
      joiningHardwareCount: fixedFrame.joiningBoltsCount,
      connectionHardwareSummary:
        fixedFrame.joiningBoltsCount > 0 ? `${fixedFrame.joiningBoltsCount} M12 seam bolts` : '0 seam bolts (single bay)',
      materialSubtotalInr: fixedBom.subtotalInr,
      grandTotalInr: fixedBom.grandTotalInr,
      sectionsCount: fixedFrame.sectionsCount,
      sectionsLabel: `${fixedFrame.sectionsCount} fixed bay${fixedFrame.sectionsCount > 1 ? 's' : ''}`
    }
  };

  return {
    spec,
    panelLayout,
    drillingGrid,
    ledLayout,
    angleGeometry,
    frame: activeFrame,
    bom: activeBom,
    comparison
  };
}
