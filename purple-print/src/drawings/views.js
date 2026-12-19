import { DrawingScene } from './primitives.js?v=29';
import { SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from '../engine/constants.js?v=29';
import { roundTo } from '../engine/calculator.js?v=29';
import { formatCoordPair, formatDims2D, formatLength } from '../engine/units.js?v=29';

/**
 * 1. FRONT VIEW: Climbing surface elevation (looking from climber side).
 */
export function buildFrontView(blueprint, unit = 'mm') {
  const { spec, panelLayout, drillingGrid, angleGeometry } = blueprint;
  const { widthMm, heightMm, hingeHeightMm } = spec;
  const uLen = (mm) => formatLength(mm, unit);
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });

  const xs = [...new Set(drillingGrid.holes.map((h) => h.x))].sort((a, b) => a - b);
  const ys = [...new Set(drillingGrid.holes.map((h) => h.y))].sort((a, b) => a - b);
  const padLeft = xs.length ? roundTo(xs[0], 1) : spec.gridEdgeMarginMm;
  const padRight = xs.length ? roundTo(widthMm - xs[xs.length - 1], 1) : spec.gridEdgeMarginMm;
  const padBot = ys.length ? roundTo(ys[0], 1) : spec.gridEdgeMarginYMm;
  const padTop = ys.length ? roundTo(heightMm - ys[ys.length - 1], 1) : spec.gridEdgeMarginYMm;
  const pitchIn = roundTo(spec.gridPitchXMm / 25.4, 2);
  const ledOff = spec.ledSideOffsetMm || 28;

  const pitchStrX = unit === 'mm' ? `${roundTo(spec.gridPitchXMm, 2)} mm` : uLen(spec.gridPitchXMm);
  const pitchStrY = unit === 'mm' ? `${roundTo(spec.gridPitchYMm, 2)} mm` : uLen(spec.gridPitchYMm);

  const scene = new DrawingScene({
    id: 'front',
    title: 'Front View',
    subtitle: `${formatDims2D(widthMm, heightMm, unit)}${spec.includeKicker ? ` + ${uLen(spec.kickerHeightMm)} kicker` : ''} | ${drillingGrid.wallRows}×${drillingGrid.wallCols} (${drillingGrid.totalHoles} holds · ${drillingGrid.totalLeds} LEDs) | Pitch ${pitchStrX} (${pitchIn}")`,
    scaleNote: `Pad L/R ${uLen(padLeft)}/${uLen(padRight)} · B/T ${uLen(padBot)}/${uLen(padTop)} | LED ±${uLen(ledOff)} (${drillingGrid.holesPerPosition} holes/hold)`
  });

  const drawFrontCluster = (hole) => {
    scene.circle(hole.x, hole.y, 12, {
      fill: '#d0e2ff',
      stroke: '#0f62fe',
      width: 0.7
    });
    if (spec.ledsPerHole >= 2) {
      scene.circle(hole.x - ledOff, hole.y, 6, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.6 });
      scene.circle(hole.x + ledOff, hole.y, 6, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.6 });
    } else if (spec.ledsPerHole === 1) {
      scene.circle(hole.x - ledOff, hole.y, 6, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.6 });
    }
  };

  // Floor datum below hinge
  scene.line(-350, -hingeHeightMm, widthMm + 350, -hingeHeightMm, {
    stroke: '#525252',
    width: 1.6
  });
  scene.text(-330, -hingeHeightMm + 35, `Floor (0 ${unit})`, {
    color: '#525252',
    size: 9,
    align: 'left',
    mono: true
  });

  if (spec.includeKicker && panelLayout.kickerPanels?.length) {
    for (const kp of panelLayout.kickerPanels) {
      scene.rect(kp.x, kp.y, kp.widthMm, kp.heightMm, {
        fill: '#edf5ff',
        stroke: '#161616',
        width: 1.6
      });
    }
    for (const kh of drillingGrid.kickerHoles || []) {
      drawFrontCluster(kh);
    }
  } else {
    // Hinge pivot supports (kickboard zone)
    const hingeCount = Math.max(2, Math.ceil(widthMm / 1220));
    for (let i = 0; i < hingeCount; i += 1) {
      const hx = i === 0 ? 120 : i === hingeCount - 1 ? widthMm - 120 : (i * widthMm) / (hingeCount - 1);
      scene.rect(hx - 45, -hingeHeightMm, 90, hingeHeightMm, {
        fill: '#e0e0e0',
        stroke: '#525252',
        width: 1.0
      });
      scene.circle(hx, 0, 26, { fill: '#ffffff', stroke: '#161616', width: 1.4 });
    }
  }

  // Plywood face panels
  for (const panel of panelLayout.panels) {
    scene.rect(panel.x, panel.y, panel.widthMm, panel.heightMm, {
      fill: '#f9f9fb',
      stroke: '#8d8d8d',
      width: 1.0
    });
  }

  // Outer perimeter outline + dashed inner edge of hidden perimeter steel pipe (inside board edges)
  const pw = spec.pipeProfile.widthMm;
  scene.rect(0, 0, widthMm, heightMm, {
    fill: 'none',
    stroke: '#161616',
    width: 2.0
  });
  scene.rect(pw, pw, Math.max(0, widthMm - 2 * pw), Math.max(0, heightMm - 2 * pw), {
    fill: 'none',
    stroke: '#0f62fe',
    width: 0.8,
    dash: '4 3',
    opacity: 0.7
  });
  if (spec.includeKicker && spec.kickerHeightMm > 2 * pw) {
    scene.rect(pw, -spec.kickerHeightMm + pw, Math.max(0, widthMm - 2 * pw), spec.kickerHeightMm - 2 * pw, {
      fill: 'none',
      stroke: '#0f62fe',
      width: 0.8,
      dash: '4 3',
      opacity: 0.7
    });
  }

  // Panel seam dashed emphasis & subtle T-nut grid marks
  for (const sx of panelLayout.xSeamsMm) {
    scene.line(sx, 0, sx, heightMm, { stroke: '#525252', width: 1.0, dash: '6 4' });
  }
  for (const sy of panelLayout.ySeamsMm) {
    scene.line(0, sy, widthMm, sy, { stroke: '#525252', width: 1.0, dash: '6 4' });
  }

  // T-nut hold + side-by-side LED preview dots
  for (const hole of drillingGrid.holes) {
    drawFrontCluster(hole);
  }

  // Hinge axis line
  scene.line(-150, 0, widthMm + 150, 0, { stroke: '#da1e28', width: 1.0, dash: '8 4 2 4' });
  scene.text(widthMm + 170, 0, 'HINGE AXIS', {
    color: '#da1e28',
    size: 8.5,
    align: 'left',
    baseline: 'middle',
    mono: true,
    bold: true
  });

  // Top Dimensions: Tier 1 Left/Right Pad, Tier 2 Pitch X, Tier 3 Overall Width
  if (padLeft > 0) scene.dimension(0, heightMm, padLeft, heightMm, 105, `PadL ${uNum(padLeft)}`);
  if (padRight > 0) scene.dimension(widthMm - padRight, heightMm, widthMm, heightMm, 105, `PadR ${uNum(padRight)}`);
  if (xs.length >= 2) {
    const pStart = xs[0];
    const pEnd = roundTo(xs[0] + spec.gridPitchXMm, 2);
    scene.dimension(pStart, heightMm, pEnd, heightMm, 200, `c/c ${pitchStrX} (${pitchIn}")`, { color: '#8a3ffc' });
  }
  scene.dimension(0, heightMm, widthMm, heightMm, 315, `W = ${uLen(widthMm)}`);

  // Left Dimensions: Tier 1 Bottom/Top Pad, Tier 2 Pitch Y, Tier 3 Overall Height & Base/Kicker
  if (padBot > 0) scene.dimension(0, 0, 0, padBot, 115, `PadB ${uNum(padBot)}`);
  if (padTop > 0) scene.dimension(0, heightMm - padTop, 0, heightMm, 115, `PadT ${uNum(padTop)}`);
  if (ys.length >= 2) {
    const pyEnd = roundTo(ys[0] + spec.gridPitchYMm, 2);
    scene.dimension(0, ys[0], 0, pyEnd, 225, `c/cY ${pitchStrY}`, { color: '#8a3ffc' });
  }
  scene.dimension(0, 0, 0, heightMm, 360, `FACE L = ${uLen(heightMm)}`);
  scene.dimension(
    0,
    -hingeHeightMm,
    0,
    0,
    360,
    spec.includeKicker ? `KICKER ${uLen(hingeHeightMm)}` : `BASE ${uNum(hingeHeightMm)}`
  );
  scene.dimension(
    widthMm,
    0,
    widthMm,
    heightMm,
    -260,
    `PROJ. H = ${uLen(angleGeometry.wallTopHeightMm - hingeHeightMm)} @ ${spec.angleDeg}°`
  );

  // Dynamic Front View engineering summary readout below floor line
  scene.text(
    widthMm / 2,
    -hingeHeightMm - 115,
    `GRID: ${drillingGrid.wallRows}×${drillingGrid.wallCols} (${drillingGrid.totalHoles} holds · ${drillingGrid.totalLeds} LEDs) | PITCH: ${pitchStrX}×${pitchStrY} (${pitchIn}") | PAD L/R: ${uNum(padLeft)}/${uNum(padRight)} · B/T: ${uNum(padBot)}/${uNum(padTop)} | LED ±${uNum(ledOff)}`,
    {
      color: '#525252',
      size: 7.5,
      align: 'center',
      baseline: 'middle',
      mono: true
    }
  );

  return scene;
}

/**
 * Draw one structural steel member (supports 45° miter trapezoids on outer Fixed bay perimeters).
 */
function drawPipeMemberOnScene(scene, m, pw, fillHex = '#d0d7de', strokeHex = '#161616', opacity = 1) {
  if (m.miterCut && m.edge && m.bayW > 2 * pw && m.bayH > 2 * pw) {
    const bx = m.bayX;
    const by = m.bayY;
    const bw = m.bayW;
    const bh = m.bayH;
    let pts = null;
    if (m.edge === 'bottom') {
      pts = [
        [bx, by],
        [bx + bw, by],
        [bx + bw - pw, by + pw],
        [bx + pw, by + pw]
      ];
    } else if (m.edge === 'top') {
      pts = [
        [bx + pw, by + bh - pw],
        [bx + bw - pw, by + bh - pw],
        [bx + bw, by + bh],
        [bx, by + bh]
      ];
    } else if (m.edge === 'left') {
      pts = [
        [bx, by],
        [bx + pw, by + pw],
        [bx + pw, by + bh - pw],
        [bx, by + bh]
      ];
    } else if (m.edge === 'right') {
      pts = [
        [bx + bw - pw, by + pw],
        [bx + bw, by],
        [bx + bw, by + bh],
        [bx + bw - pw, by + bh - pw]
      ];
    }
    if (pts) {
      scene.polygon(pts, { fill: fillHex, stroke: strokeHex, width: 0.9, opacity });
      return;
    }
  }
  const isHoriz = Math.abs(m.y1 - m.y2) < 0.5;
  const isVert = Math.abs(m.x1 - m.x2) < 0.5;
  if (isHoriz) {
    const x = Math.min(m.x1, m.x2);
    const w = Math.abs(m.x2 - m.x1);
    scene.rect(x, m.y1 - pw / 2, w, pw, { fill: fillHex, stroke: strokeHex, width: 0.9, opacity });
  } else if (isVert) {
    const y = Math.min(m.y1, m.y2);
    const h = Math.abs(m.y2 - m.y1);
    scene.rect(m.x1 - pw / 2, y, pw, h, { fill: fillHex, stroke: strokeHex, width: 0.9, opacity });
  } else {
    scene.line(m.x1, m.y1, m.x2, m.y2, {
      stroke: '#0043ce',
      width: 1.5,
      dash: '5 3',
      opacity
    });
  }
}

/**
 * Draw welded L-angle brackets with individual L1..LN labels and Bay 1 edge/inter-bracket dimension chains.
 */
function drawRearAngleBrackets(scene, frame, spec, unit, { showChains = true, opacity = 1 } = {}) {
  const pw = spec.pipeProfile.widthMm;
  const brLeg = spec.angleBracketMm ?? 40;
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });
  const brackets = frame.angleBrackets || [];

  for (const ab of brackets) {
    const cx = ab.cx ?? ab.x + ab.w / 2;
    const cy = ab.cy ?? ab.y + ab.h / 2;
    scene.rect(ab.x, ab.y, ab.w, ab.h, {
      fill: '#a8b0bc',
      stroke: '#161616',
      width: 0.6,
      opacity
    });
    scene.circle(cx, cy, 4.5, {
      fill: '#ffffff',
      stroke: '#161616',
      width: 0.5,
      opacity
    });
    if (ab.id) {
      let lx = cx;
      let ly = cy;
      let align = 'center';
      if (ab.axisGroup === 'bottom') ly = ab.y + ab.h + 22;
      else if (ab.axisGroup === 'top') ly = ab.y - 22;
      else if (ab.axisGroup === 'left') {
        lx = ab.x + ab.w + 14;
        align = 'left';
      } else if (ab.axisGroup === 'right') {
        lx = ab.x - 14;
        align = 'right';
      } else if (ab.orient === 'v') {
        lx = cx > ab.x + ab.w / 2 ? ab.x + ab.w + 14 : ab.x - 14;
        align = ab.x + ab.w / 2 > 0 ? 'center' : 'left';
      } else {
        ly = cy + ab.h / 2 + 18;
      }
      scene.text(lx, ly, ab.id, {
        color: '#007d79',
        size: 4.6,
        align,
        baseline: 'middle',
        bold: true,
        mono: true
      });
    }
  }

  if (!showChains || !brackets.length) return;
  const firstBay = frame.modules[0];
  if (!firstBay) return;

  // Horizontal chain on Bay 1 Bottom Rail: Left Edge -> L1 -> L2 -> ... -> Right Edge
  const botBrackets = brackets
    .filter((b) => b.modId === firstBay.id && b.axisGroup === 'bottom')
    .sort((a, b) => a.cx - b.cx);
  if (botBrackets.length > 0) {
    const chainY = firstBay.y + pw + brLeg + 72;
    const pts = [firstBay.x, ...botBrackets.map((b) => b.cx), firstBay.x + firstBay.widthMm];
    scene.line(firstBay.x, chainY, firstBay.x + firstBay.widthMm, chainY, { stroke: '#007d79', width: 0.75 });
    for (const px of pts) {
      scene.line(px, firstBay.y + pw + brLeg + 4, px, chainY + 18, { stroke: '#007d79', width: 0.55, dash: '2 2' });
      scene.circle(px, chainY, 4, { fill: '#007d79', stroke: '#007d79', width: 0.4 });
    }
    for (let i = 0; i < pts.length - 1; i += 1) {
      const midX = (pts[i] + pts[i + 1]) / 2;
      const d = roundTo(pts[i + 1] - pts[i], 1);
      const tag = i === 0 ? `Edge→${botBrackets[0].id}: ${uNum(d)}` : i === pts.length - 2 ? `→Edge: ${uNum(d)}` : `${uNum(d)}`;
      scene.text(midX, chainY + 26, tag, {
        color: '#007d79',
        size: 5.4,
        align: 'center',
        baseline: 'bottom',
        bold: true,
        mono: true
      });
    }
  }

  // Vertical chain on Bay 1 Left Stile: Bottom Edge -> Lv1 -> Lv2 -> ... -> Top Edge
  const leftBrackets = brackets
    .filter((b) => b.modId === firstBay.id && b.axisGroup === 'left')
    .sort((a, b) => a.cy - b.cy);
  if (leftBrackets.length > 0) {
    const chainX = firstBay.x + pw + brLeg + 95;
    const yPts = [firstBay.y, ...leftBrackets.map((b) => b.cy), firstBay.y + firstBay.heightMm];
    scene.line(chainX, firstBay.y, chainX, firstBay.y + firstBay.heightMm, { stroke: '#007d79', width: 0.75 });
    for (const py of yPts) {
      scene.line(firstBay.x + pw + brLeg + 4, py, chainX + 18, py, { stroke: '#007d79', width: 0.55, dash: '2 2' });
      scene.circle(chainX, py, 4, { fill: '#007d79', stroke: '#007d79', width: 0.4 });
    }
    for (let i = 0; i < yPts.length - 1; i += 1) {
      const midY = (yPts[i] + yPts[i + 1]) / 2;
      const d = roundTo(yPts[i + 1] - yPts[i], 1);
      const tag = i === 0 ? `Edge→${leftBrackets[0].id}: ${uNum(d)}` : i === yPts.length - 2 ? `→Top: ${uNum(d)}` : `${uNum(d)}`;
      scene.text(chainX + 20, midY, tag, {
        color: '#007d79',
        size: 5.4,
        align: 'left',
        baseline: 'middle',
        bold: true,
        mono: true
      });
    }
  }
}

/**
 * 2. REAR VIEW: Structural steel frame (Modular vs Fixed Perimeter).
 */
export function buildRearView(blueprint, unit = 'mm') {
  const { spec, frame, panelLayout } = blueprint;
  const { widthMm, heightMm } = spec;
  const isModular = frame.type === 'modular';
  const uLen = (mm) => formatLength(mm, unit);
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });
  const pw = spec.pipeProfile.widthMm;
  const brLeg = spec.angleBracketMm ?? 40;
  const brCount = (frame.angleBrackets || []).length;
  const clearEdgeMm = pw + brLeg;
  const profileDesc = `${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} mm ${
    spec.pipeProfile.shape === 'rect' ? 'Rect Pipe' : 'Square Pipe'
  }`;

  // Accurate calculated stud spacing & vertical rail tier heights from active wall geometry
  const firstBay = frame.modules[0] || { id: null, x: 0, widthMm };
  const rawStudXs = frame.members
    .filter(
      (m) =>
        (!firstBay.id || m.moduleId === firstBay.id) &&
        Math.abs(m.x1 - m.x2) < 0.5 &&
        !m.role.includes('Stile') &&
        m.x1 > firstBay.x + pw &&
        m.x1 < firstBay.x + firstBay.widthMm - pw
    )
    .map((m) => m.x1);
  const firstBayVertXs = Array.from(
    new Set([firstBay.x + pw / 2, ...rawStudXs, firstBay.x + firstBay.widthMm - pw / 2].map((x) => roundTo(x, 1)))
  ).sort((a, b) => a - b);
  const studSpanA = firstBayVertXs.length >= 3 ? firstBayVertXs[1] : firstBayVertXs[0];
  const studSpanB = firstBayVertXs.length >= 3 ? firstBayVertXs[2] : firstBayVertXs[1];
  const actualStudSpanMm =
    firstBayVertXs.length >= 2 ? roundTo(studSpanB - studSpanA, 1) : spec.studSpacingMm;

  const railYs = [
    0,
    ...Array.from(
      new Set([
        ...(panelLayout?.ySeamsMm || []).filter((y) => y > 0 && y < heightMm),
        ...(isModular ? frame.seams.filter((s) => s.orientation === 'horizontal').map((s) => s.y) : [])
      ])
    ).sort((a, b) => a - b),
    heightMm
  ];

  const scene = new DrawingScene({
    id: 'rear',
    title: isModular
      ? `Rear Frame - Modular (${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} mm)`
      : `Rear Frame - Fixed 45° Miter (${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} mm)`,
    subtitle: `${profileDesc} | ${uLen(pw)} inset + ${uLen(brLeg)} brk (${brCount}) | Stud ${uLen(actualStudSpanMm)} | ${uLen(frame.totalPipeLengthMm)} (${frame.stockPipes6m}×6m)`,
    scaleNote: isModular
      ? `Inset ${uLen(pw)} + ${uLen(brLeg)} L-bracket (${uLen(clearEdgeMm)} clear) · ${frame.sectionsCount} modules · ${frame.joiningBoltsCount} bolts`
      : `Inset ${uLen(pw)} + ${uLen(brLeg)} L-bracket (${uLen(clearEdgeMm)} clear) · 45° miter · ${frame.sectionsCount} bay(s) · ${frame.joiningBoltsCount} bolts`
  });

  // Plywood board backing envelope (outer edges)
  scene.rect(0, 0, widthMm, heightMm, {
    fill: '#f9f9fb',
    stroke: '#161616',
    width: 1.4
  });

  // Draw true-scale structural steel members inside board edges
  for (const m of frame.members) {
    const isOuter = m.role.includes('Top Rail') || m.role.includes('Bottom Rail') || m.role.includes('Stile');
    drawPipeMemberOnScene(scene, m, pw, isOuter ? '#c6ced8' : '#e0e4ea', '#161616');
  }

  // Draw labeled welded L-angle brackets (L1..LN) + edge & inter-bracket spacing chains
  drawRearAngleBrackets(scene, frame, spec, unit, { showChains: true });

  // Draw optional 1-ft kicker steel frame below y = 0 (flush inside kicker edges)
  if (spec.includeKicker && frame.kickerMembers?.length) {
    scene.rect(0, -spec.kickerHeightMm, widthMm, spec.kickerHeightMm, {
      fill: '#edf5ff',
      stroke: '#161616',
      width: 1.3
    });
    for (const km of frame.kickerMembers) {
      drawPipeMemberOnScene(scene, km, pw, '#c6ced8', '#161616');
    }
    for (const ks of frame.kickerSeams || []) {
      for (let i = 1; i <= ks.boltCount; i += 1) {
        const by = ks.y1 + (i / (ks.boltCount + 1)) * ks.lengthMm;
        scene.circle(ks.x, by, 24, { fill: '#da1e28', stroke: '#161616', width: 0.8 });
      }
    }
    scene.dimension(0, -spec.kickerHeightMm, 0, 0, 315, `KICKER ${uLen(spec.kickerHeightMm)}`);
  }

  // Callout noting pipe inset & L-angle bracket clear zone inside board edges
  scene.line(pw, heightMm - pw - 60, pw + 180, heightMm + 115, { stroke: '#0f62fe', width: 1.0 });
  scene.text(
    pw + 195,
    heightMm + 120,
    isModular
      ? `Inset ${uLen(pw)} + L-Brk ${uLen(brLeg)} (${uNum(clearEdgeMm)} clear)`
      : `Inset ${uLen(pw)} + L-Brk ${uLen(brLeg)} · 45° miter`,
    {
      color: '#0f62fe',
      size: 8.2,
      align: 'left',
      baseline: 'middle',
      bold: true,
      mono: true
    }
  );

  for (const mod of frame.modules) {
    const accent = isModular ? '#0f62fe' : '#161616';
    scene.rect(mod.x + 12, mod.y + 12, mod.widthMm - 24, mod.heightMm - 24, {
      fill: 'none',
      stroke: isModular ? '#0f62fe' : '#8d8d8d',
      width: 0.9,
      dash: '4 3'
    });
    const cx = mod.x + mod.widthMm / 2;
    const cy = mod.y + mod.heightMm / 2;
    scene.rect(cx - 320, cy - 110, 640, 220, {
      fill: '#ffffff',
      stroke: accent,
      width: 1.0
    });
    scene.text(cx, cy + 32, `${mod.id} (${formatDims2D(mod.widthMm, mod.heightMm, unit)})`, {
      color: accent,
      size: 10,
      align: 'center',
      baseline: 'middle',
      bold: true,
      mono: true
    });
    scene.text(cx, cy - 42, `${uLen(mod.pipeLengthMm)} | ${mod.pipeWeightKg} kg`, {
      color: '#525252',
      size: 8.5,
      align: 'center',
      baseline: 'middle',
      mono: true
    });
  }

  for (const seam of frame.seams) {
    if (seam.orientation === 'vertical') {
      for (let i = 1; i <= seam.boltCount; i += 1) {
        const by = seam.y1 + (i / (seam.boltCount + 1)) * seam.lengthMm;
        scene.circle(seam.x, by, 28, { fill: '#da1e28', stroke: '#161616', width: 0.8 });
      }
    } else {
      for (let i = 1; i <= seam.boltCount; i += 1) {
        const bx = seam.x1 + (i / (seam.boltCount + 1)) * seam.lengthMm;
        scene.circle(bx, seam.y, 28, { fill: '#da1e28', stroke: '#161616', width: 0.8 });
      }
    }
  }

  // Cable attachment lugs & mechanical locking strut clevises on rear face
  const attachY = roundTo(heightMm * spec.cableAttachRatio, 0);
  const lockY = roundTo(heightMm * spec.lockWallRatio, 0);
  const winchCount = widthMm > 3660 ? 2 : 1;
  const lugXs = winchCount === 2 ? [widthMm * 0.25, widthMm * 0.75] : [widthMm * 0.5];

  for (const lx of lugXs) {
    scene.rect(lx - 65, attachY - 45, 130, 90, { fill: '#fff1f1', stroke: '#da1e28', width: 1.4 });
    scene.circle(lx, attachY, 20, { fill: '#da1e28', stroke: '#161616', width: 0.8 });
    scene.text(lx, attachY + 95, 'Winch Hook', {
      color: '#da1e28',
      size: 8,
      align: 'center',
      bold: true,
      mono: true
    });

    scene.rect(lx - 55, lockY - 40, 110, 80, { fill: '#edf5ff', stroke: '#0f62fe', width: 1.4 });
    scene.circle(lx, lockY, 18, { fill: '#0f62fe', stroke: '#161616', width: 0.8 });
    scene.text(lx, lockY - 95, 'Lock Bracket', {
      color: '#0f62fe',
      size: 8,
      align: 'center',
      bold: true,
      mono: true
    });
  }

  // Top width + right-side clear-zone callout
  if (clearEdgeMm > 0) {
    scene.dimension(widthMm - clearEdgeMm, heightMm, widthMm, heightMm, 115, `Clear ${uNum(clearEdgeMm)} (${uNum(pw)}+${uNum(brLeg)})`);
  }
  scene.dimension(0, heightMm, widthMm, heightMm, 275, `W = ${uLen(widthMm)}`);

  // Left side: Tier 1 exact rail tier heights, Tier 2 overall height
  for (let i = 0; i < railYs.length - 1; i += 1) {
    const segH = roundTo(railYs[i + 1] - railYs[i], 1);
    if (segH > 0) {
      scene.dimension(0, railYs[i], 0, railYs[i + 1], 130, `${uNum(segH)}`);
    }
  }
  scene.dimension(0, 0, 0, heightMm, 315, `H = ${uLen(heightMm)}`);

  const baseYDim = spec.includeKicker ? -spec.kickerHeightMm : 0;
  if (firstBayVertXs.length >= 2) {
    scene.dimension(studSpanA, baseYDim, studSpanB, baseYDim, -120, `Stud c/c ${uLen(actualStudSpanMm)}`, {
      color: '#525252'
    });
  }
  const bottomModules = frame.modules.filter((m) => m.row === 0);
  if (bottomModules.length > 0) {
    for (const m of bottomModules) {
      scene.dimension(m.x, baseYDim, m.x + m.widthMm, baseYDim, -260, `${m.id}: ${uLen(m.widthMm)}`);
    }
  } else {
    scene.dimension(0, baseYDim, Math.min(actualStudSpanMm, widthMm), baseYDim, -260, `STUD ~${uLen(actualStudSpanMm)}`);
  }

  scene.text(
    widthMm / 2,
    baseYDim - 400,
    `PIPE: ${profileDesc} | INSET: ${uLen(pw)} | L-BRACKETS: ${brCount}×${uLen(brLeg)} (${uNum(clearEdgeMm)} clear) | STUD c/c: ${uNum(actualStudSpanMm)} | BOLTS: ${frame.joiningBoltsCount} | TOTAL: ${uLen(frame.totalPipeLengthMm)} (${frame.stockPipes6m}×6m)`,
    {
      color: '#525252',
      size: 7.5,
      align: 'center',
      baseline: 'middle',
      mono: true
    }
  );

  return scene;
}

/**
 * 3. SIDE ELEVATION: Wall angle geometry, independent support, winch, cable & locking strut.
 */
export function buildSideView(blueprint, unit = 'mm') {
  const { spec, angleGeometry } = blueprint;
  const g = angleGeometry;
  const uLen = (mm) => formatLength(mm, unit);

  const scene = new DrawingScene({
    id: 'side',
    title: `Side View (${g.angleDeg}° overhang)`,
    subtitle: `Cable: ${uLen(g.cableSpanMm)} | Total rope: ${uLen(g.cableTotalMm)} | Lock bar: ${uLen(g.lockStrutMm)}`,
    scaleNote: 'Side view showing support post, winch, and lock bar'
  });

  const maxX = Math.max(g.frontTop.x, g.hinge.x + 800) + 550;
  const minX = -650;

  // Floor line
  scene.line(minX, 0, maxX, 0, { stroke: '#161616', width: 2.0 });
  scene.text(minX + 40, -110, `Floor (0 ${unit})`, {
    color: '#525252',
    size: 9,
    align: 'left',
    mono: true
  });

  // Independent supporting structure
  const colW = 100;
  const colTopY = g.sheave.y + 180;
  scene.rect(-colW, 0, colW, colTopY, {
    fill: '#e0e0e0',
    stroke: '#161616',
    width: 1.6
  });
  scene.rect(-colW - 120, 0, colW + 220, 28, {
    fill: '#8d8d8d',
    stroke: '#161616',
    width: 1.2
  });
  scene.rect(-colW - 20, g.sheave.y - 40, colW + 60, 80, {
    fill: '#c6c6c6',
    stroke: '#161616',
    width: 1.2
  });
  scene.text(-colW - 50, colTopY + 90, 'Support Post', {
    color: '#161616',
    size: 9,
    align: 'left',
    bold: true,
    mono: true
  });

  // Hinge pedestal OR vertical 1-ft kicker base (steel frame + plywood front)
  if (spec.includeKicker) {
    const frameD = spec.pipeProfile.depthMm;
    const plyD = spec.plywoodThicknessMm;
    scene.rect(g.hinge.x, 0, frameD, g.hinge.y, {
      fill: '#c6c6c6',
      stroke: '#161616',
      width: 1.5
    });
    scene.rect(g.hinge.x + frameD, 0, plyD, g.hinge.y, {
      fill: '#fff8e1',
      stroke: '#161616',
      width: 1.4
    });
    scene.text(g.hinge.x + frameD + plyD + 75, g.hinge.y * 0.45, `1 FT KICKER (${uLen(g.hinge.y)})`, {
      color: '#0f62fe',
      size: 8.5,
      align: 'left',
      bold: true,
      mono: true
    });
  } else {
    scene.rect(g.hinge.x - 60, 0, 120, g.hinge.y, {
      fill: '#d6d6d6',
      stroke: '#525252',
      width: 1.2
    });
  }

  // Tilted climbing wall frame
  const thetaRad = g.thetaRad;
  const nx = Math.cos(thetaRad);
  const ny = -Math.sin(thetaRad);
  const frameD = spec.pipeProfile.depthMm;

  const steelRearBot = g.hinge;
  const steelRearTop = g.rearTop;
  const steelFrontTop = {
    x: g.rearTop.x + frameD * nx,
    y: g.rearTop.y + frameD * ny
  };
  const steelFrontBot = {
    x: g.hinge.x + frameD * nx,
    y: g.hinge.y + frameD * ny
  };

  scene.polygon(
    [
      [steelRearBot.x, steelRearBot.y],
      [steelRearTop.x, steelRearTop.y],
      [steelFrontTop.x, steelFrontTop.y],
      [steelFrontBot.x, steelFrontBot.y]
    ],
    { fill: '#c6c6c6', stroke: '#161616', width: 1.6 }
  );

  scene.polygon(
    [
      [steelFrontBot.x, steelFrontBot.y],
      [steelFrontTop.x, steelFrontTop.y],
      [g.frontTop.x, g.frontTop.y],
      [g.frontBot.x, g.frontBot.y]
    ],
    { fill: '#fff8e1', stroke: '#161616', width: 1.5 }
  );

  // Vertical reference line + angle arc
  const refLen = Math.min(spec.heightMm * 0.65, 2200);
  scene.line(g.hinge.x, g.hinge.y, g.hinge.x, g.hinge.y + refLen, {
    stroke: '#0f62fe',
    width: 1.0,
    dash: '6 4'
  });
  scene.text(g.hinge.x - 40, g.hinge.y + refLen + 60, '0° Vertical', {
    color: '#0f62fe',
    size: 8.5,
    align: 'right',
    mono: true
  });

  if (g.angleDeg > 0) {
    const arcR = 900;
    scene.arc(g.hinge.x, g.hinge.y, arcR, 90 - g.angleDeg, 90, {
      stroke: '#0f62fe',
      width: 1.5
    });
    const midRad = ((90 - g.angleDeg / 2) * Math.PI) / 180;
    scene.text(
      g.hinge.x + (arcR + 140) * Math.cos(midRad),
      g.hinge.y + (arcR + 140) * Math.sin(midRad),
      `${g.angleDeg}° Overhang`,
      {
        color: '#0f62fe',
        size: 10,
        align: 'left',
        bold: true,
        mono: true
      }
    );
  }

  scene.circle(g.hinge.x, g.hinge.y, 40, { fill: '#ffffff', stroke: '#da1e28', width: 2.0 });
  scene.text(g.hinge.x + 80, g.hinge.y - 70, `Hinge ${formatCoordPair(g.hinge.x, g.hinge.y, unit)}`, {
    color: '#da1e28',
    size: 8.5,
    align: 'left',
    mono: true,
    bold: true
  });

  // Mechanical locking telescopic pin-strut
  scene.line(g.lockBase.x, g.lockBase.y, g.lockWall.x, g.lockWall.y, {
    stroke: '#198038',
    width: 3.2
  });
  scene.circle(g.lockBase.x, g.lockBase.y, 32, { fill: '#defbe6', stroke: '#198038', width: 1.5 });
  scene.circle(g.lockWall.x, g.lockWall.y, 32, { fill: '#defbe6', stroke: '#198038', width: 1.5 });
  const lockMidX = (g.lockBase.x + g.lockWall.x) / 2;
  const lockMidY = (g.lockBase.y + g.lockWall.y) / 2;
  scene.text(lockMidX, lockMidY - 120, `Lock Bar (${uLen(g.lockStrutMm)})`, {
    color: '#198038',
    size: 8.5,
    align: 'center',
    bold: true,
    mono: true
  });

  // Wire rope cable
  scene.line(g.attach.x, g.attach.y, g.sheave.x, g.sheave.y, {
    stroke: '#da1e28',
    width: 2.0,
    dash: '8 3'
  });
  scene.line(g.sheave.x, g.sheave.y, g.winch.x, g.winch.y, {
    stroke: '#da1e28',
    width: 2.0,
    dash: '8 3'
  });

  scene.circle(g.sheave.x, g.sheave.y, 65, { fill: '#fff1f1', stroke: '#da1e28', width: 1.8 });
  scene.circle(g.sheave.x, g.sheave.y, 16, { fill: '#161616', stroke: '#161616', width: 1.0 });
  scene.text(g.sheave.x + 110, g.sheave.y + 40, `Pulley ${formatCoordPair(g.sheave.x, g.sheave.y, unit)}`, {
    color: '#da1e28',
    size: 8.5,
    align: 'left',
    mono: true,
    bold: true
  });

  scene.circle(g.attach.x, g.attach.y, 30, { fill: '#da1e28', stroke: '#161616', width: 1.2 });
  const cableMidX = (g.attach.x + g.sheave.x) / 2;
  const cableMidY = (g.attach.y + g.sheave.y) / 2;
  scene.text(cableMidX, cableMidY + 130, `Cable Span = ${uLen(g.cableSpanMm)}`, {
    color: '#da1e28',
    size: 8.5,
    align: 'center',
    bold: true,
    mono: true
  });

  // Manual hand winch
  scene.rect(g.winch.x - 160, g.winch.y - 110, 160, 220, {
    fill: '#ffffff',
    stroke: '#161616',
    width: 1.8
  });
  scene.circle(g.winch.x - 50, g.winch.y, 55, { fill: '#f4f4f4', stroke: '#161616', width: 1.4 });
  scene.line(g.winch.x - 50, g.winch.y, g.winch.x - 190, g.winch.y + 110, { stroke: '#161616', width: 2.2 });
  scene.text(g.winch.x - 180, g.winch.y - 160, `Hand Winch\n(Y = ${uLen(g.winch.y)})`, {
    color: '#161616',
    size: 8.5,
    align: 'right',
    bold: true,
    mono: true
  });

  // Dimensions
  scene.dimension(0, 0, g.frontTop.x, 0, -250, `Reach = ${uLen(g.frontTop.x)}`);
  scene.dimension(g.frontTop.x, 0, g.frontTop.x, g.wallTopHeightMm, -340, `Height = ${uLen(g.wallTopHeightMm)}`);
  scene.dimension(g.hinge.x, g.hinge.y, g.rearTop.x, g.rearTop.y, 260, `Wall = ${uLen(spec.heightMm)}`);

  return scene;
}

/**
 * 4. PANEL LAYOUT: Plywood sheet placement + 2D stock sheet cutting diagram.
 */
export function buildPanelLayoutView(blueprint, unit = 'mm') {
  const { spec, panelLayout } = blueprint;
  const { widthMm, heightMm } = spec;
  const uLen = (mm) => formatLength(mm, unit);

  const scene = new DrawingScene({
    id: 'panels',
    title: 'Plywood Panels',
    subtitle: `${panelLayout.totalStockSheets} sheets (${formatDims2D(SHEET_WIDTH_MM, SHEET_HEIGHT_MM, unit)}) | ${panelLayout.utilizationPct}% used | ${panelLayout.netPlywoodWeightKg} kg`,
    scaleNote: `Standard sheet: ${formatDims2D(SHEET_WIDTH_MM, SHEET_HEIGHT_MM, unit)}`
  });

  for (const p of panelLayout.panels) {
    scene.rect(p.x, p.y, p.widthMm, p.heightMm, {
      fill: p.isFullSheet ? '#edf5ff' : '#fff8e1',
      stroke: '#161616',
      width: 1.5
    });
    const cx = p.x + p.widthMm / 2;
    const cy = p.y + p.heightMm / 2;
    scene.text(cx, cy + 75, `${p.id} (${p.isFullSheet ? 'FULL' : 'CUT'})`, {
      color: '#161616',
      size: 10.5,
      align: 'center',
      baseline: 'middle',
      bold: true,
      mono: true
    });
    scene.text(cx, cy - 65, formatDims2D(p.widthMm, p.heightMm, unit), {
      color: '#525252',
      size: 9,
      align: 'center',
      baseline: 'middle',
      mono: true
    });
  }

  if (spec.includeKicker && panelLayout.kickerPanels?.length) {
    for (const kp of panelLayout.kickerPanels) {
      scene.rect(kp.x, kp.y, kp.widthMm, kp.heightMm, {
        fill: '#fff8e1',
        stroke: '#161616',
        width: 1.5
      });
      scene.text(
        kp.x + kp.widthMm / 2,
        kp.y + kp.heightMm / 2,
        `${kp.id} KICKER (${formatDims2D(kp.widthMm, kp.heightMm, unit)})`,
        {
          color: '#161616',
          size: 8.5,
          align: 'center',
          baseline: 'middle',
          bold: true,
          mono: true
        }
      );
    }
    scene.dimension(0, -spec.kickerHeightMm, 0, 0, 230, `KICKER ${uLen(spec.kickerHeightMm)}`);
  }

  scene.dimension(0, heightMm, widthMm, heightMm, 230, `W = ${uLen(widthMm)}`);
  scene.dimension(0, 0, 0, heightMm, 230, `H = ${uLen(heightMm)}`);

  if (panelLayout.packedPartialSheets.length > 0) {
    const nestOriginX = widthMm + 650;
    const cursorY = heightMm - SHEET_HEIGHT_MM;

    scene.text(nestOriginX, heightMm + 160, `CUT NESTING (${formatDims2D(SHEET_WIDTH_MM, SHEET_HEIGHT_MM, unit)})`, {
      color: '#0f62fe',
      size: 9.5,
      align: 'left',
      bold: true,
      mono: true
    });

    panelLayout.packedPartialSheets.forEach((sheet, idx) => {
      const sy = cursorY - idx * (SHEET_HEIGHT_MM + 350);
      scene.rect(nestOriginX, sy, SHEET_WIDTH_MM, SHEET_HEIGHT_MM, {
        fill: '#f4f4f4',
        stroke: '#525252',
        width: 1.3,
        dash: '6 4'
      });
      scene.text(nestOriginX, sy + SHEET_HEIGHT_MM + 65, `STOCK SHEET #${panelLayout.fullSheetsCount + idx + 1}`, {
        color: '#161616',
        size: 8.5,
        align: 'left',
        mono: true,
        bold: true
      });
      for (const shelf of sheet.shelves) {
        for (const item of shelf.items) {
          scene.rect(nestOriginX + item.x, sy + item.y, item.w, item.h, {
            fill: '#fff8e1',
            stroke: '#161616',
            width: 1.2
          });
          scene.text(
            nestOriginX + item.x + item.w / 2,
            sy + item.y + item.h / 2,
            `${item.id}${item.rotated ? ' (90°)' : ''}\n${formatDims2D(item.w, item.h, unit)}`,
            {
              color: '#161616',
              size: 8.5,
              align: 'center',
              baseline: 'middle',
              mono: true
            }
          );
        }
      }
    });
  }

  return scene;
}

/**
 * 5. DRILLING GRID: T-nut & LED hole matrix with coordinate rulers, rows/cols, and counts.
 */
export function buildDrillingGridView(blueprint, unit = 'mm') {
  const { spec, panelLayout, drillingGrid } = blueprint;
  const { widthMm, heightMm, gridEdgeMarginMm, gridEdgeMarginYMm, seamClearanceMm } = spec;
  const uLen = (mm) => formatLength(mm, unit);
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });

  const pitchIn = roundTo(spec.gridPitchXMm / 25.4, 2);
  const holeDesc =
    spec.ledsPerHole >= 2
      ? `3 holes/hold ([LED1]·[T-nut]·[LED2] ±${spec.ledSideOffsetMm || 28} mm)`
      : spec.ledsPerHole === 1
        ? `2 holes/hold ([LED]·[T-nut] -${spec.ledSideOffsetMm || 28} mm)`
        : 'T-nut bore only';
  const scene = new DrawingScene({
    id: 'drilling',
    title: `Drilling Grid (${drillingGrid.actualRows}×${drillingGrid.actualCols})`,
    subtitle: `${drillingGrid.totalHoles} holds (${drillingGrid.totalLeds} LEDs) · ${spec.gridPitchXMm} mm (${pitchIn}") c/c`,
    scaleNote: `${holeDesc} | Clears ${spec.angleBracketMm ?? 40} mm L-angle brackets & seams`
  });

  scene.rect(0, 0, widthMm, heightMm, {
    fill: '#ffffff',
    stroke: '#161616',
    width: 1.8
  });

  if (spec.includeKicker && spec.kickerHeightMm > 0) {
    scene.rect(0, -spec.kickerHeightMm, widthMm, spec.kickerHeightMm, {
      fill: '#edf5ff',
      stroke: '#161616',
      width: 1.6
    });
  }

  scene.rect(
    gridEdgeMarginMm,
    gridEdgeMarginYMm,
    Math.max(0, widthMm - 2 * gridEdgeMarginMm),
    Math.max(0, heightMm - 2 * gridEdgeMarginYMm),
    {
      fill: 'none',
      stroke: '#8d8d8d',
      width: 0.9,
      dash: '5 4'
    }
  );

  for (const sx of panelLayout.xSeamsMm) {
    scene.rect(sx - seamClearanceMm, 0, seamClearanceMm * 2, heightMm, {
      fill: '#fff1f1',
      stroke: 'none',
      opacity: 0.7
    });
    scene.line(sx, 0, sx, heightMm, { stroke: '#da1e28', width: 1.0, dash: '6 4' });
  }
  for (const sy of panelLayout.ySeamsMm) {
    scene.rect(0, sy - seamClearanceMm, widthMm, seamClearanceMm * 2, {
      fill: '#fff1f1',
      stroke: 'none',
      opacity: 0.7
    });
    scene.line(0, sy, widthMm, sy, { stroke: '#da1e28', width: 1.0, dash: '6 4' });
  }

  // Draw steel frame + L-angle bracket keep-out corridors & bracket footprints
  const obs = drillingGrid.obstacles;
  if (obs) {
    for (const [xMin, xMax] of obs.xZones) {
      scene.rect(xMin, 0, Math.max(0, xMax - xMin), heightMm, {
        fill: '#fff8e1',
        stroke: 'none',
        opacity: 0.45
      });
    }
    for (const [yMin, yMax] of obs.yZones) {
      scene.rect(0, yMin, widthMm, Math.max(0, yMax - yMin), {
        fill: '#fff8e1',
        stroke: 'none',
        opacity: 0.45
      });
    }
    for (const ab of obs.angleBrackets || []) {
      scene.rect(ab.x, ab.y, ab.w, ab.h, {
        fill: '#e0e0e0',
        stroke: '#8d8d8d',
        width: 0.5,
        opacity: 0.8
      });
    }
  }

  const xCoords = new Set();
  const yCoords = new Set();
  for (const h of drillingGrid.holes) {
    xCoords.add(h.x);
    yCoords.add(h.y);
  }
  const kickerYCoords = new Set();
  for (const kh of drillingGrid.kickerHoles || []) {
    xCoords.add(kh.x);
    kickerYCoords.add(kh.y);
  }

  const sortedX = Array.from(xCoords).sort((a, b) => a - b);
  const sortedY = Array.from(yCoords).sort((a, b) => a - b);
  const sortedKickerY = Array.from(kickerYCoords).sort((a, b) => a - b);
  const gridBottomY = spec.includeKicker && spec.kickerHeightMm > 0 ? -spec.kickerHeightMm : 0;

  // Draw full column and row grid lines across the board
  for (const x of sortedX) {
    scene.line(x, gridBottomY, x, heightMm, {
      stroke: '#a6c8ff',
      width: 0.75
    });
  }
  for (const y of sortedY) {
    scene.line(0, y, widthMm, y, {
      stroke: '#a6c8ff',
      width: 0.75
    });
  }
  for (const ky of sortedKickerY) {
    scene.line(0, ky, widthMm, ky, {
      stroke: '#a6c8ff',
      width: 0.75
    });
  }

  // Draw 3 side-by-side holes on grid intersections: [LED 1] - [T-nut] - [LED 2]
  const sideOff = spec.ledSideOffsetMm || 28;
  const drawHoldCluster = (h) => {
    if (spec.ledsPerHole >= 2) {
      scene.line(h.x - sideOff, h.y, h.x + sideOff, h.y, { stroke: '#8a3ffc', width: 0.6, opacity: 0.55 });
      scene.circle(h.x - sideOff, h.y, 8, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.8 });
      scene.circle(h.x + sideOff, h.y, 8, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.8 });
    } else if (spec.ledsPerHole === 1) {
      scene.line(h.x - sideOff, h.y, h.x, h.y, { stroke: '#8a3ffc', width: 0.6, opacity: 0.55 });
      scene.circle(h.x - sideOff, h.y, 8, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.8 });
    }
    scene.circle(h.x, h.y, 15, {
      fill: '#0f62fe',
      stroke: '#002d9c',
      width: 0.9
    });
  };
  for (const h of drillingGrid.holes) drawHoldCluster(h);
  for (const kh of drillingGrid.kickerHoles || []) drawHoldCluster(kh);

  // Subtle × marks where fixed 6.8" grid skipped an L-angle bracket or seam zone
  for (const sk of [...(drillingGrid.skippedNearBracket || []), ...(drillingGrid.skippedNearSeam || [])]) {
    scene.line(sk.x - 14, sk.y - 14, sk.x + 14, sk.y + 14, { stroke: '#da1e28', width: 0.7, opacity: 0.45 });
    scene.line(sk.x - 14, sk.y + 14, sk.x + 14, sk.y - 14, { stroke: '#da1e28', width: 0.7, opacity: 0.45 });
  }
  for (const wk of drillingGrid.bracketWarningPoints || []) {
    scene.circle(wk.x, wk.y, 22, { fill: 'none', stroke: '#da1e28', width: 1.1, dash: '3 2' });
  }

  // Column labels along top edge (C1..Cn) and Row labels along right edge (R1..Rm)
  const colLabelStep = sortedX.length > 32 ? 2 : 1;
  sortedX.forEach((x, idx) => {
    if (idx % colLabelStep === 0 || idx === sortedX.length - 1) {
      scene.text(x, heightMm + 58, `C${idx + 1}`, {
        color: '#0f62fe',
        size: 6.5,
        align: 'center',
        baseline: 'middle',
        bold: true,
        mono: true
      });
    }
  });

  sortedY.forEach((y, idx) => {
    scene.text(widthMm + 48, y, `R${idx + 1}`, {
      color: '#0f62fe',
      size: 6.5,
      align: 'left',
      baseline: 'middle',
      bold: true,
      mono: true
    });
  });

  sortedKickerY.forEach((ky, idx) => {
    scene.text(widthMm + 48, ky, `K${idx + 1}`, {
      color: '#0f62fe',
      size: 6.5,
      align: 'left',
      baseline: 'middle',
      bold: true,
      mono: true
    });
  });

  const xStep = sortedX.length > 16 ? 2 : 1;
  const yStep = sortedY.length > 16 ? 2 : 1;

  const xTickY = spec.includeKicker ? -spec.kickerHeightMm : 0;
  sortedX.forEach((x, idx) => {
    if (idx % xStep === 0 || idx === sortedX.length - 1) {
      scene.line(x, xTickY, x, xTickY - 90, { stroke: '#525252', width: 0.7 });
      scene.text(x, xTickY - 145, uNum(x), {
        color: '#525252',
        size: 7.5,
        align: 'center',
        mono: true
      });
    }
  });

  sortedY.forEach((y, idx) => {
    if (idx % yStep === 0 || idx === sortedY.length - 1) {
      scene.line(0, y, -90, y, { stroke: '#525252', width: 0.7 });
      scene.text(-115, y, uNum(y), {
        color: '#525252',
        size: 7.5,
        align: 'right',
        baseline: 'middle',
        mono: true
      });
    }
  });

  scene.dimension(0, heightMm, widthMm, heightMm, 260, `W = ${uLen(widthMm)} (${drillingGrid.actualCols} cols)`);
  scene.dimension(0, 0, 0, heightMm, 340, `H = ${uLen(heightMm)} (${drillingGrid.actualRows} rows)`);

  return scene;
}

/**
 * Helper to draw a small arrowhead at (mx, my) pointing along unit direction (ux, uy).
 */
function drawFlowArrow(scene, mx, my, ux, uy, size = 55, color = '#0f62fe') {
  const nx = -uy;
  const ny = ux;
  scene.polygon(
    [
      [mx + ux * size * 0.65, my + uy * size * 0.65],
      [mx - ux * size * 0.45 + nx * size * 0.42, my - uy * size * 0.45 + ny * size * 0.42],
      [mx - ux * size * 0.45 - nx * size * 0.42, my - uy * size * 0.45 - ny * size * 0.42]
    ],
    { fill: color, stroke: color, width: 0.4 }
  );
}

/**
 * 6. LED CONFIG & CIRCUIT DIAGRAM: Series (col serpentine) and Parallel Rows wiring + schematic.
 */
export function buildLedConfigView(blueprint, unit = 'mm') {
  const { spec, panelLayout, ledLayout } = blueprint;
  const { widthMm, heightMm } = spec;
  const isParallel = ledLayout.wiringMode === 'parallel';
  const uLen = (mm) => formatLength(mm, unit);

  const scene = new DrawingScene({
    id: 'led',
    title: isParallel
      ? `LED Wiring - Parallel Rows (${ledLayout.rowsCount} rows)`
      : `LED Wiring - Series Column (${ledLayout.totalLeds} LEDs)`,
    subtitle: `${ledLayout.totalLeds} LEDs (${ledLayout.totalNodes} holes · ${ledLayout.ledsPerHole}/hole) | LED 0 bottom-left -> LED ${Math.max(0, ledLayout.totalNodes - 1)} | ${ledLayout.powerInjectionCount} power feed(s)`,
    scaleNote: isParallel
      ? 'Parallel row data + shared power wires'
      : 'Series wire (up col 1, down col 2) + shared power'
  });

  // Main wall + kicker backing
  scene.rect(0, 0, widthMm, heightMm, {
    fill: '#ffffff',
    stroke: '#161616',
    width: 1.8
  });
  if (spec.includeKicker && spec.kickerHeightMm > 0) {
    scene.rect(0, -spec.kickerHeightMm, widthMm, spec.kickerHeightMm, {
      fill: '#edf5ff',
      stroke: '#161616',
      width: 1.6
    });
  }

  for (const sx of panelLayout.xSeamsMm) {
    scene.line(sx, 0, sx, heightMm, { stroke: '#c6c6c6', width: 0.8, dash: '5 4' });
  }
  for (const sy of panelLayout.ySeamsMm) {
    scene.line(0, sy, widthMm, sy, { stroke: '#c6c6c6', width: 0.8, dash: '5 4' });
  }

  const minY = spec.includeKicker ? -spec.kickerHeightMm : 0;

  if (!isParallel) {
    // SERIES (Column Serpentine)
    const chain = ledLayout.seriesChain;
    for (let i = 0; i < chain.length - 1; i += 1) {
      const a = chain[i];
      const b = chain[i + 1];
      const sameCol = a.col === b.col;
      scene.line(a.x, a.y, b.x, b.y, {
        stroke: sameCol ? '#0f62fe' : '#da1e28',
        width: sameCol ? 1.5 : 1.2,
        dash: sameCol ? null : '5 3'
      });

      // Draw directional flow arrow roughly every 4th segment + on column transitions
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && (!sameCol || i % 4 === 1)) {
        drawFlowArrow(scene, (a.x + b.x) / 2, (a.y + b.y) / 2, dx / dist, dy / dist, 48, sameCol ? '#0f62fe' : '#da1e28');
      }
    }

    // Power injection bus along bottom edge
    const pwrBusY = minY - 190;
    scene.line(0, pwrBusY, widthMm, pwrBusY, { stroke: '#da1e28', width: 2.0 });
    scene.line(0, pwrBusY - 55, widthMm, pwrBusY - 55, { stroke: '#161616', width: 2.0 });
    scene.text(-40, pwrBusY, '+V', { color: '#da1e28', size: 8, align: 'right', baseline: 'middle', bold: true, mono: true });
    scene.text(-40, pwrBusY - 55, 'GND', { color: '#161616', size: 8, align: 'right', baseline: 'middle', bold: true, mono: true });

    // Injection tap points every ~150 LEDs
    const tapStep = Math.max(1, Math.floor(chain.length / ledLayout.powerInjectionCount));
    for (let t = 0; t < chain.length; t += tapStep) {
      const node = chain[t];
      scene.line(node.x, pwrBusY, node.x, minY, { stroke: '#da1e28', width: 0.9, dash: '3 3' });
      scene.circle(node.x, pwrBusY, 16, { fill: '#da1e28', stroke: '#161616', width: 0.7 });
    }

    // Draw numbered LED nodes (+ side-by-side LED pair indicators when ledsPerHole >= 2)
    const ledPairOff = spec.ledSideOffsetMm || 28;
    for (let i = 0; i < chain.length; i += 1) {
      const n = chain[i];
      const isStart = i === 0;
      const isEnd = i === chain.length - 1;
      if (spec.ledsPerHole >= 2) {
        scene.circle(n.x - ledPairOff, n.y, 10, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.7 });
        scene.circle(n.x + ledPairOff, n.y, 10, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.7 });
      }
      scene.circle(n.x, n.y, isStart || isEnd ? 44 : 35, {
        fill: isStart ? '#defbe6' : isEnd ? '#fff1f1' : '#ffffff',
        stroke: isStart ? '#198038' : isEnd ? '#da1e28' : '#0f62fe',
        width: isStart || isEnd ? 1.8 : 1.0
      });
      scene.text(n.x, n.y, String(n.ledIndex), {
        color: isStart ? '#198038' : isEnd ? '#da1e28' : '#161616',
        size: 6.5,
        align: 'center',
        baseline: 'middle',
        bold: true,
        mono: true
      });
    }

    if (chain.length > 0) {
      const first = chain[0];
      const last = chain[chain.length - 1];
      scene.text(first.x, first.y - 72, 'IN (LED 0)', {
        color: '#198038',
        size: 7.5,
        align: 'center',
        bold: true,
        mono: true
      });
      scene.text(last.x, last.y + (last.direction === 'up' ? 75 : -75), `END (${last.ledIndex})`, {
        color: '#da1e28',
        size: 7.5,
        align: 'center',
        bold: true,
        mono: true
      });
    }
  } else {
    // PARALLEL ROWS
    const busX = -320;
    const pwrX = -460;
    const branches = ledLayout.parallelBranches;
    const topBusY = branches.length ? branches[branches.length - 1].y : heightMm;
    const botBusY = branches.length ? branches[0].y : minY;

    // Vertical Data Manifold + Power Bus on left
    scene.line(busX, botBusY - 120, busX, topBusY + 80, { stroke: '#0f62fe', width: 2.2 });
    scene.line(pwrX, botBusY - 120, pwrX, topBusY + 80, { stroke: '#da1e28', width: 2.0 });
    scene.line(pwrX - 65, botBusY - 120, pwrX - 65, topBusY + 80, { stroke: '#161616', width: 2.0 });

    scene.text(busX, topBusY + 145, 'DATA\nMANIFOLD', {
      color: '#0f62fe',
      size: 7.5,
      align: 'center',
      bold: true,
      mono: true
    });
    scene.text(pwrX - 30, topBusY + 145, '+V / GND\nBUS', {
      color: '#da1e28',
      size: 7.5,
      align: 'center',
      bold: true,
      mono: true
    });

    for (const br of branches) {
      if (!br.nodes.length) continue;
      const first = br.nodes[0];
      const last = br.nodes[br.nodes.length - 1];

      // Feed line from manifold to first LED in row + row data line across
      scene.line(busX, br.y, first.x, first.y, { stroke: '#0f62fe', width: 1.3 });
      scene.line(pwrX, br.y - 25, 0, br.y - 25, { stroke: '#da1e28', width: 0.8, dash: '3 3' });
      scene.line(first.x, first.y, last.x, last.y, { stroke: '#0f62fe', width: 1.4 });
      drawFlowArrow(scene, (busX + first.x) / 2, br.y, 1, 0, 42, '#0f62fe');
      if (br.nodes.length > 2) {
        const mid = br.nodes[Math.floor(br.nodes.length / 2)];
        drawFlowArrow(scene, mid.x - 86, mid.y, 1, 0, 42, '#0f62fe');
      }

      // Row branch label
      scene.text(busX - 28, br.y, `${br.label} [${br.startLedIndex}-${br.endLedIndex}]`, {
        color: '#525252',
        size: 6.8,
        align: 'right',
        baseline: 'middle',
        mono: true
      });

      // LED nodes in row
      for (let i = 0; i < br.nodes.length; i += 1) {
        const n = br.nodes[i];
        const isFirstInRow = i === 0;
        const isLastInRow = i === br.nodes.length - 1;
        scene.circle(n.x, n.y, isFirstInRow ? 40 : 34, {
          fill: isFirstInRow ? '#defbe6' : isLastInRow ? '#edf5ff' : '#ffffff',
          stroke: isFirstInRow ? '#198038' : '#0f62fe',
          width: isFirstInRow ? 1.6 : 1.0
        });
        scene.text(n.x, n.y, String(n.ledIndex), {
          color: isFirstInRow ? '#198038' : '#161616',
          size: 6.5,
          align: 'center',
          baseline: 'middle',
          bold: true,
          mono: true
        });
      }
    }
  }

  // Right-side Circuit Schematic Block (Controller, 330R Resistor, 1000uF Cap, PSU, Fuse)
  const sx = widthMm + 480;
  const syTop = heightMm;
  const boxW = 1480;
  const boxH = Math.max(1800, heightMm * 0.72);
  const syBot = syTop - boxH;

  scene.rect(sx, syBot, boxW, boxH, { fill: '#f9f9fb', stroke: '#8d8d8d', width: 1.2 });
  scene.rect(sx, syTop - 190, boxW, 190, { fill: '#ededf0', stroke: '#8d8d8d', width: 1.0 });
  scene.text(sx + 70, syTop - 95, `Wiring Diagram (${isParallel ? 'Parallel Rows' : 'Series Column'})`, {
    color: '#161616',
    size: 9,
    align: 'left',
    baseline: 'middle',
    bold: true,
    mono: true
  });

  // Controller block
  const ctrlX = sx + 90;
  const ctrlY = syTop - 620;
  scene.rect(ctrlX, ctrlY, 440, 320, { fill: '#edf5ff', stroke: '#0f62fe', width: 1.5 });
  scene.text(ctrlX + 220, ctrlY + 195, 'Controller', {
    color: '#0f62fe',
    size: 8.5,
    align: 'center',
    bold: true,
    mono: true
  });
  scene.text(ctrlX + 220, ctrlY + 105, isParallel ? `Ch 1..Ch ${ledLayout.rowsCount}` : 'Data Pin', {
    color: '#525252',
    size: 7.5,
    align: 'center',
    mono: true
  });

  // 330 ohm resistor symbol
  const resX1 = ctrlX + 440;
  const resY = ctrlY + 160;
  scene.line(resX1, resY, resX1 + 110, resY, { stroke: '#0f62fe', width: 1.5 });
  scene.rect(resX1 + 110, resY - 36, 170, 72, { fill: '#ffffff', stroke: '#161616', width: 1.3 });
  scene.text(resX1 + 195, resY, '330 Ω', { color: '#161616', size: 7.5, align: 'center', baseline: 'middle', bold: true, mono: true });
  scene.line(resX1 + 280, resY, sx + boxW - 100, resY, { stroke: '#0f62fe', width: 1.5 });
  scene.text(resX1 + 490, resY + 55, isParallel ? 'To Row Wires' : 'To LED 0', {
    color: '#0f62fe',
    size: 7.5,
    align: 'center',
    bold: true,
    mono: true
  });

  // DC PSU + Fuse + 1000uF Capacitor block
  const psuX = sx + 90;
  const psuY = ctrlY - 560;
  scene.rect(psuX, psuY, 440, 320, { fill: '#fff1f1', stroke: '#da1e28', width: 1.5 });
  scene.text(psuX + 220, psuY + 195, 'Power Supply', {
    color: '#da1e28',
    size: 8.5,
    align: 'center',
    bold: true,
    mono: true
  });
  scene.text(psuX + 220, psuY + 105, `5V/12V · ~${ledLayout.estimatedPeakAmps5V} A`, {
    color: '#525252',
    size: 7.5,
    align: 'center',
    mono: true
  });

  // +V Fuse -> Bus
  const vY = psuY + 230;
  const gY = psuY + 90;
  scene.line(psuX + 440, vY, psuX + 550, vY, { stroke: '#da1e28', width: 1.8 });
  scene.rect(psuX + 550, vY - 32, 160, 64, { fill: '#ffffff', stroke: '#da1e28', width: 1.3 });
  scene.text(psuX + 630, vY, 'Fuse', { color: '#da1e28', size: 7.5, align: 'center', baseline: 'middle', bold: true, mono: true });
  scene.line(psuX + 710, vY, sx + boxW - 100, vY, { stroke: '#da1e28', width: 1.8 });

  // GND bus + 1000uF decoupling cap between +V and GND
  scene.line(psuX + 440, gY, sx + boxW - 100, gY, { stroke: '#161616', width: 1.8 });
  const capX = psuX + 860;
  scene.line(capX, vY, capX, vY - 45, { stroke: '#161616', width: 1.2 });
  scene.line(capX, gY, capX, gY + 45, { stroke: '#161616', width: 1.2 });
  scene.line(capX - 42, vY - 45, capX + 42, vY - 45, { stroke: '#161616', width: 2.0 });
  scene.line(capX - 42, gY + 45, capX + 42, gY + 45, { stroke: '#161616', width: 2.0 });
  scene.text(capX + 65, (vY + gY) / 2, '1000 µF', {
    color: '#161616',
    size: 7.5,
    align: 'left',
    baseline: 'middle',
    bold: true,
    mono: true
  });

  // Circuit notes inside schematic box
  const noteY = psuY - 130;
  scene.text(sx + 80, noteY, `• Total: ${ledLayout.totalLeds} LEDs (${ledLayout.rowsCount} rows × ${ledLayout.columnsCount} cols)`, {
    color: '#161616',
    size: 7.8,
    align: 'left',
    mono: true
  });
  scene.text(sx + 80, noteY - 130, `• Order: ${isParallel ? 'One data wire per row' : 'Starts bottom-left (LED 0), goes up/down each column'}`, {
    color: '#161616',
    size: 7.8,
    align: 'left',
    mono: true
  });
  scene.text(sx + 80, noteY - 260, `• Power: ${ledLayout.powerInjectionCount} power feed(s) across rows`, {
    color: '#161616',
    size: 7.8,
    align: 'left',
    mono: true
  });
  scene.text(sx + 80, noteY - 390, '• Connect controller and power ground together', {
    color: '#525252',
    size: 7.8,
    align: 'left',
    mono: true
  });

  scene.dimension(0, heightMm, widthMm, heightMm, 230, `W = ${uLen(widthMm)} (${ledLayout.columnsCount} cols)`);

  return scene;
}

export const DEFAULT_OVERLAY_LAYERS = {
  panels: true,
  rear: true,
  front: true,
  drilling: true,
  led: true
};

/**
 * 7. COMPOSITE OVERLAY VIEW: Superimposes toggleable 1:1 orthographic layers
 *    (Panel Layout, Rear Frame & Bolts/L-Brackets, Front Face, Drilling Grid, LED Cables)
 *    for direct collision & routing inspection.
 */
export function buildOverlayView(blueprint, unit = 'mm', layers = DEFAULT_OVERLAY_LAYERS) {
  const { spec, panelLayout, frame, drillingGrid, ledLayout, angleGeometry } = blueprint;
  const { widthMm, heightMm, hingeHeightMm } = spec;
  const L = { ...DEFAULT_OVERLAY_LAYERS, ...(layers || {}) };
  const uLen = (mm) => formatLength(mm, unit);
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });
  const pw = spec.pipeProfile.widthMm;
  const brLeg = spec.angleBracketMm ?? 40;
  const ledOff = spec.ledSideOffsetMm || 28;
  const isModular = frame.type === 'modular';
  const isParallel = ledLayout.wiringMode === 'parallel';

  const activeLabels = [
    L.panels && 'Panels',
    L.rear && 'Rear Frame',
    L.front && 'Front',
    L.drilling && 'Drilling',
    L.led && 'LED Cables'
  ].filter(Boolean);

  // Inspect whether any vertical/horizontal cable paths intersect seam bolts or vertical/horizontal steel members
  const chain = ledLayout.seriesChain || [];
  let cableSeamCrossings = 0;
  if (!isParallel) {
    for (let i = 0; i < chain.length - 1; i += 1) {
      const a = chain[i];
      const b = chain[i + 1];
      if (panelLayout.xSeamsMm.some((sx) => (a.x < sx && b.x > sx) || (b.x < sx && a.x > sx))) cableSeamCrossings += 1;
      if (panelLayout.ySeamsMm.some((sy) => (a.y < sy && b.y > sy) || (b.y < sy && a.y > sy))) cableSeamCrossings += 1;
    }
  } else {
    cableSeamCrossings = (ledLayout.parallelBranches || []).length * panelLayout.xSeamsMm.length;
  }

  const scene = new DrawingScene({
    id: 'overlay',
    title: `Overlay Inspector (${activeLabels.join(' + ') || 'No Layers'})`,
    subtitle: `${formatDims2D(widthMm, heightMm, unit)} | ${drillingGrid.totalHoles} holds (${drillingGrid.totalLeds} LEDs) | ${frame.joiningBoltsCount} seam bolts | ${(frame.angleBrackets || []).length} L-brackets`,
    scaleNote: `Seam cable crossings: ${cableSeamCrossings} | 3-hole cluster ±${uLen(ledOff)} · Pipe+Brk clear ${uLen(pw + brLeg)}`
  });

  // Base envelope outline
  scene.rect(0, 0, widthMm, heightMm, { fill: '#ffffff', stroke: '#161616', width: 1.5 });
  if (spec.includeKicker && spec.kickerHeightMm > 0) {
    scene.rect(0, -spec.kickerHeightMm, widthMm, spec.kickerHeightMm, {
      fill: '#ffffff',
      stroke: '#161616',
      width: 1.2
    });
  }

  // LAYER 1: Panel Layout (translucent sheet fills + seams + IDs)
  if (L.panels) {
    for (const p of panelLayout.panels) {
      scene.rect(p.x, p.y, p.widthMm, p.heightMm, {
        fill: p.isFullSheet ? '#edf5ff' : '#fff8e1',
        stroke: '#525252',
        width: 1.1,
        dash: '6 4',
        opacity: 0.38
      });
      scene.text(p.x + 85, p.y + p.heightMm - 95, `${p.id} (${formatDims2D(p.widthMm, p.heightMm, unit)})`, {
        color: '#525252',
        size: 7.2,
        align: 'left',
        bold: true,
        mono: true
      });
    }
    for (const kp of panelLayout.kickerPanels || []) {
      scene.rect(kp.x, kp.y, kp.widthMm, kp.heightMm, {
        fill: '#fff8e1',
        stroke: '#525252',
        width: 1.0,
        dash: '6 4',
        opacity: 0.38
      });
    }
    for (const sx of panelLayout.xSeamsMm) {
      scene.line(sx, 0, sx, heightMm, { stroke: '#da1e28', width: 1.1, dash: '6 4', opacity: 0.65 });
    }
    for (const sy of panelLayout.ySeamsMm) {
      scene.line(0, sy, widthMm, sy, { stroke: '#da1e28', width: 1.1, dash: '6 4', opacity: 0.65 });
    }
  }

  // LAYER 2: Rear Frame (steel pipes, 45° miters, L-angle brackets + labels, M12 seam bolts)
  if (L.rear) {
    for (const m of frame.members) {
      const isOuter = m.role.includes('Top Rail') || m.role.includes('Bottom Rail') || m.role.includes('Stile');
      drawPipeMemberOnScene(scene, m, pw, isOuter ? '#c6ced8' : '#e0e4ea', '#161616', 0.72);
    }
    for (const km of frame.kickerMembers || []) {
      drawPipeMemberOnScene(scene, km, pw, '#c6ced8', '#161616', 0.72);
    }
    drawRearAngleBrackets(scene, frame, spec, unit, { showChains: !L.drilling, opacity: 0.85 });

    for (const seam of [...(frame.seams || []), ...(frame.kickerSeams || [])]) {
      if (seam.orientation === 'vertical') {
        for (let i = 1; i <= seam.boltCount; i += 1) {
          const by = seam.y1 + (i / (seam.boltCount + 1)) * seam.lengthMm;
          scene.circle(seam.x, by, 26, { fill: '#da1e28', stroke: '#161616', width: 0.8, opacity: 0.9 });
        }
      } else {
        for (let i = 1; i <= seam.boltCount; i += 1) {
          const bx = seam.x1 + (i / (seam.boltCount + 1)) * seam.lengthMm;
          scene.circle(bx, seam.y, 26, { fill: '#da1e28', stroke: '#161616', width: 0.8, opacity: 0.9 });
        }
      }
    }

    const attachY = roundTo(heightMm * spec.cableAttachRatio, 0);
    const lockY = roundTo(heightMm * spec.lockWallRatio, 0);
    const lugXs = widthMm > 3660 ? [widthMm * 0.25, widthMm * 0.75] : [widthMm * 0.5];
    for (const lx of lugXs) {
      scene.rect(lx - 55, attachY - 36, 110, 72, { fill: '#fff1f1', stroke: '#da1e28', width: 1.1, opacity: 0.8 });
      scene.rect(lx - 48, lockY - 32, 96, 64, { fill: '#edf5ff', stroke: '#0f62fe', width: 1.1, opacity: 0.8 });
    }
  }

  // LAYER 3: Front Face (hinge axis, kickboard hinge supports, face envelope dims)
  if (L.front) {
    scene.line(-150, 0, widthMm + 150, 0, { stroke: '#da1e28', width: 1.0, dash: '8 4 2 4', opacity: 0.75 });
    if (!spec.includeKicker) {
      scene.line(-220, -hingeHeightMm, widthMm + 220, -hingeHeightMm, { stroke: '#525252', width: 1.2, opacity: 0.7 });
      const hingeCount = Math.max(2, Math.ceil(widthMm / 1220));
      for (let i = 0; i < hingeCount; i += 1) {
        const hx = i === 0 ? 120 : i === hingeCount - 1 ? widthMm - 120 : (i * widthMm) / (hingeCount - 1);
        scene.rect(hx - 40, -hingeHeightMm, 80, hingeHeightMm, { fill: '#e0e0e0', stroke: '#525252', width: 0.9, opacity: 0.55 });
        scene.circle(hx, 0, 22, { fill: '#ffffff', stroke: '#161616', width: 1.1, opacity: 0.8 });
      }
    }
    scene.dimension(0, heightMm, widthMm, heightMm, 295, `W = ${uLen(widthMm)}`);
    scene.dimension(0, 0, 0, heightMm, 330, `FACE L = ${uLen(heightMm)}`);
    scene.dimension(
      widthMm,
      0,
      widthMm,
      heightMm,
      -250,
      `PROJ. H = ${uLen(angleGeometry.wallTopHeightMm - hingeHeightMm)} @ ${spec.angleDeg}°`
    );
  }

  // LAYER 4: Drilling Grid (6.8" grid lines, L-bracket keep-out zones, 3-hole clusters, omitted × marks)
  if (L.drilling) {
    const obs = drillingGrid.obstacles;
    if (obs) {
      for (const [xMin, xMax] of obs.xZones) {
        scene.rect(xMin, 0, Math.max(0, xMax - xMin), heightMm, { fill: '#fff8e1', stroke: 'none', opacity: 0.28 });
      }
      for (const [yMin, yMax] of obs.yZones) {
        scene.rect(0, yMin, widthMm, Math.max(0, yMax - yMin), { fill: '#fff8e1', stroke: 'none', opacity: 0.28 });
      }
    }
    const xs = [...new Set(drillingGrid.holes.map((h) => h.x))].sort((a, b) => a - b);
    const ys = [...new Set(drillingGrid.holes.map((h) => h.y))].sort((a, b) => a - b);
    const gridBotY = spec.includeKicker ? -spec.kickerHeightMm : 0;
    for (const x of xs) scene.line(x, gridBotY, x, heightMm, { stroke: '#a6c8ff', width: 0.6, opacity: 0.55 });
    for (const y of ys) scene.line(0, y, widthMm, y, { stroke: '#a6c8ff', width: 0.6, opacity: 0.55 });

    for (const h of [...drillingGrid.holes, ...(drillingGrid.kickerHoles || [])]) {
      if (spec.ledsPerHole >= 2) {
        scene.line(h.x - ledOff, h.y, h.x + ledOff, h.y, { stroke: '#8a3ffc', width: 0.6, opacity: 0.7 });
        scene.circle(h.x - ledOff, h.y, 7.5, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.8 });
        scene.circle(h.x + ledOff, h.y, 7.5, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.8 });
      } else if (spec.ledsPerHole === 1) {
        scene.circle(h.x - ledOff, h.y, 7.5, { fill: '#e5d0ff', stroke: '#8a3ffc', width: 0.8 });
      }
      scene.circle(h.x, h.y, 13.5, { fill: '#0f62fe', stroke: '#002d9c', width: 0.85, opacity: 0.9 });
    }
    for (const sk of [...(drillingGrid.skippedNearBracket || []), ...(drillingGrid.skippedNearSeam || [])]) {
      scene.line(sk.x - 12, sk.y - 12, sk.x + 12, sk.y + 12, { stroke: '#da1e28', width: 0.7, opacity: 0.45 });
      scene.line(sk.x - 12, sk.y + 12, sk.x + 12, sk.y - 12, { stroke: '#da1e28', width: 0.7, opacity: 0.45 });
    }
    if (xs.length >= 2) {
      scene.dimension(xs[0], heightMm, roundTo(xs[0] + spec.gridPitchXMm, 2), heightMm, 175, `c/c ${uLen(spec.gridPitchXMm)}`, {
        color: '#8a3ffc'
      });
    }
    if (xs.length) {
      scene.dimension(0, heightMm, xs[0], heightMm, 95, `PadL ${uNum(xs[0])}`);
      scene.dimension(xs[xs.length - 1], heightMm, widthMm, heightMm, 95, `PadR ${uNum(widthMm - xs[xs.length - 1])}`);
    }
    if (ys.length) {
      scene.dimension(0, 0, 0, ys[0], 110, `PadB ${uNum(ys[0])}`);
      scene.dimension(0, ys[ys.length - 1], 0, heightMm, 110, `PadT ${uNum(heightMm - ys[ys.length - 1])}`);
    }
  }

  // LAYER 5: LED Cables & Power Tap Overlay (drawn over LED bores so overlaps with seam bolts / pipes are clear)
  if (L.led) {
    const cableOffsetX = spec.ledsPerHole >= 1 ? -ledOff : 0;
    const minY = spec.includeKicker ? -spec.kickerHeightMm : 0;

    if (!isParallel) {
      for (let i = 0; i < chain.length - 1; i += 1) {
        const a = chain[i];
        const b = chain[i + 1];
        const sameCol = a.col === b.col;
        const ax = a.x + cableOffsetX;
        const bx = b.x + cableOffsetX;
        scene.line(ax, a.y, bx, b.y, {
          stroke: sameCol ? '#0f62fe' : '#da1e28',
          width: sameCol ? 1.5 : 1.25,
          dash: sameCol ? null : '5 3',
          opacity: 0.9
        });
        const dx = bx - ax;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && (!sameCol || i % 4 === 1)) {
          drawFlowArrow(scene, (ax + bx) / 2, (a.y + b.y) / 2, dx / dist, dy / dist, 38, sameCol ? '#0f62fe' : '#da1e28');
        }
      }
      // Power bus + drops
      const pwrBusY = minY - 175;
      scene.line(0, pwrBusY, widthMm, pwrBusY, { stroke: '#da1e28', width: 1.8 });
      scene.line(0, pwrBusY - 45, widthMm, pwrBusY - 45, { stroke: '#161616', width: 1.8 });
      const tapStep = Math.max(1, Math.floor(chain.length / ledLayout.powerInjectionCount));
      for (let t = 0; t < chain.length; t += tapStep) {
        const nx = chain[t].x + cableOffsetX;
        scene.line(nx, pwrBusY, nx, minY, { stroke: '#da1e28', width: 0.9, dash: '3 3' });
        scene.circle(nx, pwrBusY, 14, { fill: '#da1e28', stroke: '#161616', width: 0.6 });
      }
      for (let i = 0; i < chain.length; i += 1) {
        const n = chain[i];
        const isStart = i === 0;
        const isEnd = i === chain.length - 1;
        const nx = n.x + cableOffsetX;
        if (isStart || isEnd) {
          scene.circle(nx, n.y, 26, {
            fill: isStart ? '#defbe6' : '#fff1f1',
            stroke: isStart ? '#198038' : '#da1e28',
            width: 1.5
          });
        }
        if (spec.ledsPerHole >= 2) {
          // Inter-LED jumper between LED1 and LED2 under the hold
          scene.line(n.x - ledOff, n.y, n.x + ledOff, n.y, { stroke: '#8a3ffc', width: 0.9, opacity: 0.8 });
        }
      }
    } else {
      const busX = -260;
      const branches = ledLayout.parallelBranches || [];
      const topBusY = branches.length ? branches[branches.length - 1].y : heightMm;
      const botBusY = branches.length ? branches[0].y : minY;
      scene.line(busX, botBusY - 80, busX, topBusY + 60, { stroke: '#0f62fe', width: 2.0 });
      for (const br of branches) {
        if (!br.nodes.length) continue;
        const first = br.nodes[0];
        const last = br.nodes[br.nodes.length - 1];
        scene.line(busX, br.y, last.x, last.y, { stroke: '#0f62fe', width: 1.3, opacity: 0.88 });
        drawFlowArrow(scene, (busX + first.x) / 2, br.y, 1, 0, 34, '#0f62fe');
      }
    }
  }

  const baseBotY = spec.includeKicker ? -spec.kickerHeightMm : -hingeHeightMm;
  scene.text(
    widthMm / 2,
    baseBotY - 295,
    `OVERLAY (${activeLabels.join(' · ') || 'None'}) | ${isModular ? 'Modular' : 'Fixed'} ${uLen(pw)} pipe + ${uLen(brLeg)} L-brk | Seam Crossings: ${cableSeamCrossings} | Holds: ${drillingGrid.totalHoles} | Bolts: ${frame.joiningBoltsCount}`,
    {
      color: '#525252',
      size: 7.4,
      align: 'center',
      baseline: 'middle',
      mono: true
    }
  );

  return scene;
}

export function buildAllViews(blueprint, unit = 'mm', overlayLayers = null) {
  return {
    front: buildFrontView(blueprint, unit),
    rear: buildRearView(blueprint, unit),
    side: buildSideView(blueprint, unit),
    panels: buildPanelLayoutView(blueprint, unit),
    drilling: buildDrillingGridView(blueprint, unit),
    led: buildLedConfigView(blueprint, unit),
    overlay: buildOverlayView(blueprint, unit, overlayLayers || DEFAULT_OVERLAY_LAYERS)
  };
}
