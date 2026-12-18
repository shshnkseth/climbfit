import { DrawingScene } from './primitives.js?v=8';
import { SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from '../engine/constants.js?v=8';
import { roundTo } from '../engine/calculator.js?v=8';
import { formatCoordPair, formatDims2D, formatLength } from '../engine/units.js?v=8';

/**
 * 1. FRONT VIEW: Climbing surface elevation (looking from climber side).
 */
export function buildFrontView(blueprint, unit = 'mm') {
  const { spec, panelLayout, drillingGrid, angleGeometry } = blueprint;
  const { widthMm, heightMm, hingeHeightMm } = spec;
  const uLen = (mm) => formatLength(mm, unit);
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });

  const scene = new DrawingScene({
    id: 'front',
    title: 'FRONT ELEVATION — CLIMBING SURFACE',
    subtitle: `${formatDims2D(widthMm, heightMm, unit)}${spec.includeKicker ? ` + ${uLen(spec.kickerHeightMm)} kicker` : ''} | ${drillingGrid.actualRows}R × ${drillingGrid.actualCols}C | ${drillingGrid.totalHoles} holes / ${drillingGrid.totalLeds} LEDs`,
    scaleNote: 'TRUE FACE DIMENSIONS (INCLINED PLANE)'
  });

  // Floor datum below hinge
  scene.line(-350, -hingeHeightMm, widthMm + 350, -hingeHeightMm, {
    stroke: '#525252',
    width: 1.6
  });
  scene.text(-330, -hingeHeightMm + 35, `FLOOR DATUM (0 ${unit})`, {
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
      scene.circle(kh.x, kh.y, 12, {
        fill: '#d0e2ff',
        stroke: '#0f62fe',
        width: 0.7
      });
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

  // T-nut hold + LED preview dots
  for (const hole of drillingGrid.holes) {
    scene.circle(hole.x, hole.y, 12, {
      fill: '#d0e2ff',
      stroke: '#0f62fe',
      width: 0.7
    });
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

  // Dimensions
  scene.dimension(0, heightMm, widthMm, heightMm, 260, `W = ${uLen(widthMm)}`);
  scene.dimension(0, 0, 0, heightMm, 280, `FACE L = ${uLen(heightMm)}`);
  scene.dimension(
    0,
    -hingeHeightMm,
    0,
    0,
    280,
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

  return scene;
}

/**
 * 2. REAR VIEW: Structural steel frame (Modular vs Fixed Perimeter).
 */
export function buildRearView(blueprint, unit = 'mm') {
  const { spec, frame } = blueprint;
  const { widthMm, heightMm } = spec;
  const isModular = frame.type === 'modular';
  const uLen = (mm) => formatLength(mm, unit);
  const pw = spec.pipeProfile.widthMm;
  const profileDesc = `${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} mm ${
    isModular ? 'Hollow Rect (RHS)' : 'Hollow Square (SHS)'
  }`;

  const scene = new DrawingScene({
    id: 'rear',
    title: isModular
      ? `REAR FRAME — MODULAR (${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} mm RHS)`
      : `REAR FRAME — FIXED (${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} mm SHS)`,
    subtitle: `${profileDesc} | Pipe ${uLen(pw)} inside board edges | ${uLen(frame.totalPipeLengthMm)} total`,
    scaleNote: 'TRUE-SCALE PIPE THICKNESS FLUSH INSIDE BOARD EDGES'
  });

  // Plywood board backing envelope (outer edges)
  scene.rect(0, 0, widthMm, heightMm, {
    fill: '#f9f9fb',
    stroke: '#161616',
    width: 1.4
  });

  const drawPipeMember = (m, fillHex = '#d0d7de', strokeHex = '#161616') => {
    const isHoriz = Math.abs(m.y1 - m.y2) < 0.5;
    const isVert = Math.abs(m.x1 - m.x2) < 0.5;
    if (isHoriz) {
      const x = Math.min(m.x1, m.x2);
      const w = Math.abs(m.x2 - m.x1);
      scene.rect(x, m.y1 - pw / 2, w, pw, { fill: fillHex, stroke: strokeHex, width: 0.9 });
    } else if (isVert) {
      const y = Math.min(m.y1, m.y2);
      const h = Math.abs(m.y2 - m.y1);
      scene.rect(m.x1 - pw / 2, y, pw, h, { fill: fillHex, stroke: strokeHex, width: 0.9 });
    } else {
      scene.line(m.x1, m.y1, m.x2, m.y2, {
        stroke: '#0043ce',
        width: 1.5,
        dash: '5 3'
      });
    }
  };

  // Draw true-scale structural steel members inside board edges
  for (const m of frame.members) {
    const isOuter = m.role.includes('Top Rail') || m.role.includes('Bottom Rail') || m.role.includes('Stile');
    drawPipeMember(m, isOuter ? '#c6ced8' : '#e0e4ea', '#161616');
  }

  // Draw optional 1-ft kicker steel frame below y = 0 (flush inside kicker edges)
  if (spec.includeKicker && frame.kickerMembers?.length) {
    scene.rect(0, -spec.kickerHeightMm, widthMm, spec.kickerHeightMm, {
      fill: '#edf5ff',
      stroke: '#161616',
      width: 1.3
    });
    for (const km of frame.kickerMembers) {
      drawPipeMember(km, '#c6ced8', '#161616');
    }
    for (const ks of frame.kickerSeams || []) {
      for (let i = 1; i <= ks.boltCount; i += 1) {
        const by = ks.y1 + (i / (ks.boltCount + 1)) * ks.lengthMm;
        scene.circle(ks.x, by, 24, { fill: '#da1e28', stroke: '#161616', width: 0.8 });
      }
    }
    scene.dimension(0, -spec.kickerHeightMm, 0, 0, 270, `KICKER ${uLen(spec.kickerHeightMm)}`);
  }

  // Callout noting pipe face width sits inside the board perimeter edge
  scene.line(pw, heightMm - pw - 60, pw + 180, heightMm + 110, { stroke: '#0f62fe', width: 1.0 });
  scene.text(pw + 195, heightMm + 115, `PIPE FACE ${uLen(pw)} INSIDE BOARD EDGE`, {
    color: '#0f62fe',
    size: 8.5,
    align: 'left',
    baseline: 'middle',
    bold: true,
    mono: true
  });

  if (isModular) {
    for (const mod of frame.modules) {
      scene.rect(mod.x + 12, mod.y + 12, mod.widthMm - 24, mod.heightMm - 24, {
        fill: 'none',
        stroke: '#0f62fe',
        width: 0.9,
        dash: '4 3'
      });
      const cx = mod.x + mod.widthMm / 2;
      const cy = mod.y + mod.heightMm / 2;
      scene.rect(cx - 280, cy - 110, 560, 220, {
        fill: '#ffffff',
        stroke: '#0f62fe',
        width: 1.0
      });
      scene.text(cx, cy + 32, `${mod.id} (${formatDims2D(mod.widthMm, mod.heightMm, unit)})`, {
        color: '#0f62fe',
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
  } else {
    const cx = widthMm / 2;
    const cy = heightMm / 2;
    scene.rect(cx - 420, cy - 95, 840, 190, {
      fill: '#ffffff',
      stroke: '#161616',
      width: 1.0
    });
    scene.text(cx, cy + 28, 'CONTINUOUS WELDED PERIMETER FRAME', {
      color: '#161616',
      size: 10,
      align: 'center',
      baseline: 'middle',
      bold: true,
      mono: true
    });
    scene.text(cx, cy - 38, `${uLen(frame.totalPipeLengthMm)} pipe | ${frame.totalPipeWeightKg} kg`, {
      color: '#525252',
      size: 8.5,
      align: 'center',
      baseline: 'middle',
      mono: true
    });
  }

  // Cable attachment lugs & mechanical locking strut clevises on rear face
  const attachY = roundTo(heightMm * spec.cableAttachRatio, 0);
  const lockY = roundTo(heightMm * spec.lockWallRatio, 0);
  const winchCount = widthMm > 3660 ? 2 : 1;
  const lugXs = winchCount === 2 ? [widthMm * 0.25, widthMm * 0.75] : [widthMm * 0.5];

  for (const lx of lugXs) {
    scene.rect(lx - 65, attachY - 45, 130, 90, { fill: '#fff1f1', stroke: '#da1e28', width: 1.4 });
    scene.circle(lx, attachY, 20, { fill: '#da1e28', stroke: '#161616', width: 0.8 });
    scene.text(lx, attachY + 95, 'WINCH CABLE LUG', {
      color: '#da1e28',
      size: 8,
      align: 'center',
      bold: true,
      mono: true
    });

    scene.rect(lx - 55, lockY - 40, 110, 80, { fill: '#edf5ff', stroke: '#0f62fe', width: 1.4 });
    scene.circle(lx, lockY, 18, { fill: '#0f62fe', stroke: '#161616', width: 0.8 });
    scene.text(lx, lockY - 95, 'LOCK STRUT CLEVIS', {
      color: '#0f62fe',
      size: 8,
      align: 'center',
      bold: true,
      mono: true
    });
  }

  scene.dimension(0, heightMm, widthMm, heightMm, 250, `W = ${uLen(widthMm)}`);
  scene.dimension(0, 0, 0, heightMm, 270, `H = ${uLen(heightMm)}`);

  const baseYDim = spec.includeKicker ? -spec.kickerHeightMm : 0;
  if (isModular) {
    const bottomModules = frame.modules.filter((m) => m.row === 0);
    for (const m of bottomModules) {
      scene.dimension(m.x, baseYDim, m.x + m.widthMm, baseYDim, -230, `${uLen(m.widthMm)}`);
    }
  } else {
    scene.dimension(0, baseYDim, Math.min(spec.studSpacingMm, widthMm), baseYDim, -230, `STUD ~${uLen(spec.studSpacingMm)}`);
  }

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
    title: `SIDE ELEVATION — ${g.angleDeg}° OVERHANG & WINCH GEOMETRY`,
    subtitle: `Cable span: ${uLen(g.cableSpanMm)} | Total rope: ${uLen(g.cableTotalMm)} | Lock strut: ${uLen(g.lockStrutMm)}`,
    scaleNote: 'SIDE SECTION SHOWING INDEPENDENT WINCH SUPPORT & MECHANICAL LOCK'
  });

  const maxX = Math.max(g.frontTop.x, g.hinge.x + 800) + 550;
  const minX = -650;

  // Floor line
  scene.line(minX, 0, maxX, 0, { stroke: '#161616', width: 2.0 });
  scene.text(minX + 40, -110, `FLOOR (Y = 0 ${unit})`, {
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
  scene.text(-colW - 50, colTopY + 90, 'INDEPENDENT SUPPORT STRUCTURE', {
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
  scene.text(g.hinge.x - 40, g.hinge.y + refLen + 60, '0° VERTICAL', {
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
      `${g.angleDeg}° OVERHANG`,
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
  scene.text(g.hinge.x + 80, g.hinge.y - 70, `HINGE ${formatCoordPair(g.hinge.x, g.hinge.y, unit)}`, {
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
  scene.text(lockMidX, lockMidY - 120, `LOCK STRUT (${uLen(g.lockStrutMm)})`, {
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
  scene.text(g.sheave.x + 110, g.sheave.y + 40, `SHEAVE ${formatCoordPair(g.sheave.x, g.sheave.y, unit)}`, {
    color: '#da1e28',
    size: 8.5,
    align: 'left',
    mono: true,
    bold: true
  });

  scene.circle(g.attach.x, g.attach.y, 30, { fill: '#da1e28', stroke: '#161616', width: 1.2 });
  const cableMidX = (g.attach.x + g.sheave.x) / 2;
  const cableMidY = (g.attach.y + g.sheave.y) / 2;
  scene.text(cableMidX, cableMidY + 130, `CABLE SPAN = ${uLen(g.cableSpanMm)}`, {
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
  scene.text(g.winch.x - 180, g.winch.y - 160, `MANUAL WINCH\n(Y = ${uLen(g.winch.y)})`, {
    color: '#161616',
    size: 8.5,
    align: 'right',
    bold: true,
    mono: true
  });

  // Dimensions
  scene.dimension(0, 0, g.frontTop.x, 0, -250, `OVERHANG = ${uLen(g.frontTop.x)}`);
  scene.dimension(g.frontTop.x, 0, g.frontTop.x, g.wallTopHeightMm, -340, `TOP H = ${uLen(g.wallTopHeightMm)}`);
  scene.dimension(g.hinge.x, g.hinge.y, g.rearTop.x, g.rearTop.y, 260, `FACE L = ${uLen(spec.heightMm)}`);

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
    title: 'PLYWOOD PANEL LAYOUT & STOCK SHEET NESTING',
    subtitle: `${panelLayout.totalStockSheets} × (${formatDims2D(SHEET_WIDTH_MM, SHEET_HEIGHT_MM, unit)}) | ${panelLayout.utilizationPct}% used | ${panelLayout.netPlywoodWeightKg} kg`,
    scaleNote: `STANDARD SHEET = ${formatDims2D(SHEET_WIDTH_MM, SHEET_HEIGHT_MM, unit)}`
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
  const { widthMm, heightMm, gridEdgeMarginMm, seamClearanceMm } = spec;
  const uLen = (mm) => formatLength(mm, unit);
  const uNum = (mm) => formatLength(mm, unit, { withUnit: false });

  const pitchIn = roundTo(spec.gridPitchXMm / 25.4, 2);
  const scene = new DrawingScene({
    id: 'drilling',
    title: `DRILLING & LED MATRIX (${drillingGrid.actualRows} ROWS × ${drillingGrid.actualCols} COLS)`,
    subtitle: `${drillingGrid.totalHoles} M10 T-Nut Holes · ${drillingGrid.totalLeds} LEDs${spec.includeKicker ? ` (incl. ${drillingGrid.kickerHolesCount} kicker)` : ''} | ${spec.gridPitchXMm} mm (${pitchIn}") c/c`,
    scaleNote: `ORIGIN (0,0) AT BOTTOM-LEFT | Ø${drillingGrid.holeDiameterMm} mm BORE FOR M10 T-NUT + LED`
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
    for (const kh of drillingGrid.kickerHoles || []) {
      scene.circle(kh.x, kh.y, 18, {
        fill: '#0f62fe',
        stroke: '#002d9c',
        width: 0.9
      });
    }
    scene.text(widthMm + 80, -spec.kickerHeightMm / 2, `KICKER (${drillingGrid.kickerRows}R, ${drillingGrid.kickerHolesCount}H)`, {
      color: '#0f62fe',
      size: 8,
      align: 'left',
      baseline: 'middle',
      bold: true,
      mono: true
    });
  }

  scene.rect(
    gridEdgeMarginMm,
    gridEdgeMarginMm,
    Math.max(0, widthMm - 2 * gridEdgeMarginMm),
    Math.max(0, heightMm - 2 * gridEdgeMarginMm),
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

  const xCoords = new Set();
  const yCoords = new Set();
  for (const h of drillingGrid.holes) {
    xCoords.add(h.x);
    yCoords.add(h.y);
    scene.circle(h.x, h.y, 18, {
      fill: '#0f62fe',
      stroke: '#002d9c',
      width: 0.9
    });
  }

  const sortedX = Array.from(xCoords).sort((a, b) => a - b);
  const sortedY = Array.from(yCoords).sort((a, b) => a - b);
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

  scene.dimension(0, heightMm, widthMm, heightMm, 230, `W = ${uLen(widthMm)} (${drillingGrid.actualCols} cols)`);
  scene.dimension(0, 0, 0, heightMm, 340, `H = ${uLen(heightMm)} (${drillingGrid.actualRows} rows)`);

  return scene;
}

export function buildAllViews(blueprint, unit = 'mm') {
  return {
    front: buildFrontView(blueprint, unit),
    rear: buildRearView(blueprint, unit),
    side: buildSideView(blueprint, unit),
    panels: buildPanelLayoutView(blueprint, unit),
    drilling: buildDrillingGridView(blueprint, unit)
  };
}
