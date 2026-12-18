import { DrawingScene } from './primitives.js';
import { SHEET_HEIGHT_MM, SHEET_WIDTH_MM } from '../engine/constants.js';
import { roundTo } from '../engine/calculator.js';

/**
 * 1. FRONT VIEW: Climbing surface elevation (looking from climber side).
 */
export function buildFrontView(blueprint) {
  const { spec, panelLayout, drillingGrid, angleGeometry } = blueprint;
  const { widthMm, heightMm, hingeHeightMm } = spec;
  const scene = new DrawingScene({
    id: 'front',
    title: 'FRONT ELEVATION — CLIMBING SURFACE',
    subtitle: `${spec.widthFt}×${spec.heightFt} ft (${widthMm} × ${heightMm} mm) @ ${spec.angleDeg}° overhang`,
    scaleNote: 'TRUE FACE DIMENSIONS (INCLINED PLANE)'
  });

  // Floor datum below hinge
  scene.line(-350, -hingeHeightMm, widthMm + 350, -hingeHeightMm, {
    stroke: '#525252',
    width: 1.6
  });
  scene.text(-330, -hingeHeightMm + 35, 'FLOOR DATUM (0 mm)', {
    color: '#525252',
    size: 9,
    align: 'left',
    mono: true
  });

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

  // Plywood face panels
  for (const panel of panelLayout.panels) {
    scene.rect(panel.x, panel.y, panel.widthMm, panel.heightMm, {
      fill: '#f9f9fb',
      stroke: '#8d8d8d',
      width: 1.0
    });
  }

  // Outer perimeter outline
  scene.rect(0, 0, widthMm, heightMm, {
    fill: 'none',
    stroke: '#161616',
    width: 2.0
  });

  // Panel seam dashed emphasis & subtle T-nut grid marks
  for (const sx of panelLayout.xSeamsMm) {
    scene.line(sx, 0, sx, heightMm, { stroke: '#525252', width: 1.0, dash: '6 4' });
  }
  for (const sy of panelLayout.ySeamsMm) {
    scene.line(0, sy, widthMm, sy, { stroke: '#525252', width: 1.0, dash: '6 4' });
  }

  // T-nut hold grid preview dots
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
  scene.dimension(0, heightMm, widthMm, heightMm, 260, `W = ${widthMm} mm (${spec.widthFt} ft)`);
  scene.dimension(0, 0, 0, heightMm, 280, `FACE L = ${heightMm} mm (${spec.heightFt} ft)`);
  scene.dimension(0, -hingeHeightMm, 0, 0, 280, `BASE ${hingeHeightMm}`);
  scene.dimension(
    widthMm,
    0,
    widthMm,
    heightMm,
    -260,
    `PROJ. H = ${roundTo(angleGeometry.wallTopHeightMm - hingeHeightMm, 0)} mm @ ${spec.angleDeg}°`
  );

  return scene;
}

/**
 * 2. REAR VIEW: Structural steel frame (Modular vs Fixed Perimeter).
 */
export function buildRearView(blueprint) {
  const { spec, frame, angleGeometry } = blueprint;
  const { widthMm, heightMm } = spec;
  const isModular = frame.type === 'modular';

  const scene = new DrawingScene({
    id: 'rear',
    title: isModular
      ? 'REAR STRUCTURAL FRAME — MODULAR (8-FT / 4-FT)'
      : 'REAR STRUCTURAL FRAME — FIXED PERIMETER',
    subtitle: `${spec.pipeProfile.label} | ${frame.sectionsCount} section(s) | ${frame.totalPipeLengthM} m total pipe`,
    scaleNote: 'REAR ELEVATION LOOKING AT STEEL STRUCTURE'
  });

  // Light wall face backing envelope
  scene.rect(0, 0, widthMm, heightMm, {
    fill: '#f4f4f4',
    stroke: '#c6c6c6',
    width: 0.8
  });

  const pw = spec.pipeProfile.widthMm;

  // Draw structural steel members
  for (const m of frame.members) {
    const isDiagonal = m.role.includes('Brace') || m.role.includes('Diagonal');
    const isOuter = m.role.includes('Top Rail') || m.role.includes('Bottom Rail') || m.role.includes('Stile');
    scene.line(m.x1, m.y1, m.x2, m.y2, {
      stroke: isDiagonal ? '#0043ce' : isOuter ? '#161616' : '#525252',
      width: isOuter ? Math.max(2.2, pw * 0.05) : isDiagonal ? 1.4 : 1.7,
      dash: isDiagonal ? '5 3' : undefined
    });
  }

  if (isModular) {
    // Module boundaries, module IDs, and bolted seam callouts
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
      scene.text(cx, cy + 32, `${mod.id} (${mod.typeLabel})`, {
        color: '#0f62fe',
        size: 10.5,
        align: 'center',
        baseline: 'middle',
        bold: true,
        mono: true
      });
      scene.text(cx, cy - 42, `${roundTo(mod.pipeLengthMm / 1000, 1)} m | ${mod.pipeWeightKg} kg`, {
        color: '#525252',
        size: 8.5,
        align: 'center',
        baseline: 'middle',
        mono: true
      });
    }

    // Bolted module-to-module seam bolts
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
    // Fixed perimeter annotation badge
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
    scene.text(cx, cy - 38, `${frame.totalPipeLengthM} m total pipe | ${frame.totalPipeWeightKg} kg`, {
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

  // Overall and module/bay dimensions
  scene.dimension(0, heightMm, widthMm, heightMm, 250, `OVERALL WIDTH = ${widthMm} mm`);
  scene.dimension(0, 0, 0, heightMm, 270, `OVERALL HEIGHT = ${heightMm} mm`);

  if (isModular) {
    // Show first row module widths along bottom
    const bottomModules = frame.modules.filter((m) => m.row === 0);
    for (const m of bottomModules) {
      scene.dimension(m.x, 0, m.x + m.widthMm, 0, -230, `${m.widthMm} (${roundTo(m.widthMm / 305, 1)} ft)`);
    }
  } else {
    scene.dimension(0, 0, Math.min(spec.studSpacingMm, widthMm), 0, -230, `STUD PITCH ~${spec.studSpacingMm} mm`);
  }

  return scene;
}

/**
 * 3. SIDE ELEVATION: Wall angle geometry, independent support, winch, cable & locking strut.
 */
export function buildSideView(blueprint) {
  const { spec, angleGeometry } = blueprint;
  const g = angleGeometry;
  const scene = new DrawingScene({
    id: 'side',
    title: `SIDE ELEVATION — ${g.angleDeg}° OVERHANG & WINCH GEOMETRY`,
    subtitle: `Cable span: ${g.cableSpanMm} mm | Total rope: ${g.cableTotalM} m | Lock strut: ${g.lockStrutMm} mm`,
    scaleNote: 'SIDE SECTION SHOWING INDEPENDENT WINCH SUPPORT & MECHANICAL LOCK'
  });

  const maxX = Math.max(g.frontTop.x, g.hinge.x + 800) + 550;
  const minX = -650;

  // Floor line
  scene.line(minX, 0, maxX, 0, { stroke: '#161616', width: 2.0 });
  scene.text(minX + 40, -110, 'FLOOR LEVEL (Y = 0 mm)', {
    color: '#525252',
    size: 9,
    align: 'left',
    mono: true
  });

  // Independent supporting structure (vertical steel column + baseplate + header)
  const colW = 100;
  const colTopY = g.sheave.y + 180;
  scene.rect(-colW, 0, colW, colTopY, {
    fill: '#e0e0e0',
    stroke: '#161616',
    width: 1.6
  });
  // Floor baseplate
  scene.rect(-colW - 120, 0, colW + 220, 28, {
    fill: '#8d8d8d',
    stroke: '#161616',
    width: 1.2
  });
  // Header bracket at top of support column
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

  // Hinge pedestal & pivot
  scene.rect(g.hinge.x - 60, 0, 120, g.hinge.y, {
    fill: '#d6d6d6',
    stroke: '#525252',
    width: 1.2
  });

  // Tilted climbing wall frame (rear steel section + front plywood)
  const thetaRad = g.thetaRad;
  const ux = Math.sin(thetaRad);
  const uy = Math.cos(thetaRad);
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

  // Steel frame polygon
  scene.polygon(
    [
      [steelRearBot.x, steelRearBot.y],
      [steelRearTop.x, steelRearTop.y],
      [steelFrontTop.x, steelFrontTop.y],
      [steelFrontBot.x, steelFrontBot.y]
    ],
    { fill: '#c6c6c6', stroke: '#161616', width: 1.6 }
  );

  // Plywood face polygon
  scene.polygon(
    [
      [steelFrontBot.x, steelFrontBot.y],
      [steelFrontTop.x, steelFrontTop.y],
      [g.frontTop.x, g.frontTop.y],
      [g.frontBot.x, g.frontBot.y]
    ],
    { fill: '#fff8e1', stroke: '#161616', width: 1.5 }
  );

  // Vertical reference line from hinge (0 deg) + overhang angle arc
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
    // Standard trig angles: 90 deg is vertical up; tilted forward by theta -> 90 - theta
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

  // Hinge circle
  scene.circle(g.hinge.x, g.hinge.y, 40, { fill: '#ffffff', stroke: '#da1e28', width: 2.0 });
  scene.text(g.hinge.x + 80, g.hinge.y - 70, `HINGE (${g.hinge.x}, ${g.hinge.y})`, {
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
  scene.text(lockMidX, lockMidY - 120, `MECHANICAL LOCK STRUT (${g.lockStrutMm} mm)`, {
    color: '#198038',
    size: 8.5,
    align: 'center',
    bold: true,
    mono: true
  });

  // Wire rope cable: attach -> sheave -> winch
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

  // Upper sheave pulley
  scene.circle(g.sheave.x, g.sheave.y, 65, { fill: '#fff1f1', stroke: '#da1e28', width: 1.8 });
  scene.circle(g.sheave.x, g.sheave.y, 16, { fill: '#161616', stroke: '#161616', width: 1.0 });
  scene.text(g.sheave.x + 110, g.sheave.y + 40, `SHEAVE (${g.sheave.x}, ${g.sheave.y})`, {
    color: '#da1e28',
    size: 8.5,
    align: 'left',
    mono: true,
    bold: true
  });

  // Cable attachment lug
  scene.circle(g.attach.x, g.attach.y, 30, { fill: '#da1e28', stroke: '#161616', width: 1.2 });
  const cableMidX = (g.attach.x + g.sheave.x) / 2;
  const cableMidY = (g.attach.y + g.sheave.y) / 2;
  scene.text(cableMidX, cableMidY + 130, `CABLE SPAN = ${g.cableSpanMm} mm`, {
    color: '#da1e28',
    size: 8.5,
    align: 'center',
    bold: true,
    mono: true
  });

  // Manual hand winch on independent support structure
  scene.rect(g.winch.x - 160, g.winch.y - 110, 160, 220, {
    fill: '#ffffff',
    stroke: '#161616',
    width: 1.8
  });
  scene.circle(g.winch.x - 50, g.winch.y, 55, { fill: '#f4f4f4', stroke: '#161616', width: 1.4 });
  scene.line(g.winch.x - 50, g.winch.y, g.winch.x - 190, g.winch.y + 110, { stroke: '#161616', width: 2.2 });
  scene.text(g.winch.x - 180, g.winch.y - 160, `MANUAL HAND WINCH\n(Y = ${g.winch.y} mm)`, {
    color: '#161616',
    size: 8.5,
    align: 'right',
    bold: true,
    mono: true
  });

  // Key envelope dimensions
  scene.dimension(0, 0, g.frontTop.x, 0, -250, `OVERHANG PROJ. = ${roundTo(g.frontTop.x, 0)} mm`);
  scene.dimension(g.frontTop.x, 0, g.frontTop.x, g.wallTopHeightMm, -340, `WALL TOP = ${roundTo(g.wallTopHeightMm, 0)} mm`);
  scene.dimension(g.hinge.x, g.hinge.y, g.rearTop.x, g.rearTop.y, 260, `FACE L = ${spec.heightMm} mm`);

  return scene;
}

/**
 * 4. PANEL LAYOUT: Plywood sheet placement + 2D stock sheet cutting diagram.
 */
export function buildPanelLayoutView(blueprint) {
  const { spec, panelLayout } = blueprint;
  const { widthMm, heightMm } = spec;

  const scene = new DrawingScene({
    id: 'panels',
    title: 'PLYWOOD PANEL LAYOUT & STOCK SHEET NESTING',
    subtitle: `${panelLayout.totalStockSheets} × (2440×1220 mm) sheets | ${panelLayout.utilizationPct}% utilization | Net ${panelLayout.netPlywoodWeightKg} kg`,
    scaleNote: 'STANDARD SHEET = 8×4 FT (2440 × 1220 mm)'
  });

  // Wall panels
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
    scene.text(cx, cy - 65, `${p.widthMm} × ${p.heightMm} mm`, {
      color: '#525252',
      size: 9,
      align: 'center',
      baseline: 'middle',
      mono: true
    });
  }

  scene.dimension(0, heightMm, widthMm, heightMm, 230, `WALL WIDTH = ${widthMm} mm`);
  scene.dimension(0, 0, 0, heightMm, 230, `WALL HEIGHT = ${heightMm} mm`);

  // Stock sheet nesting diagram to the right if there are partial sheets
  if (panelLayout.packedPartialSheets.length > 0) {
    const nestOriginX = widthMm + 650;
    let cursorY = heightMm - SHEET_HEIGHT_MM;

    scene.text(nestOriginX, heightMm + 160, 'CUT PIECE STOCK SHEET NESTING (2440 × 1220 mm)', {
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
            `${item.id}${item.rotated ? ' (90°)' : ''}\n${item.w}×${item.h}`,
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
 * 5. DRILLING GRID: T-nut hole matrix with coordinate rulers and seam clearance.
 */
export function buildDrillingGridView(blueprint) {
  const { spec, panelLayout, drillingGrid } = blueprint;
  const { widthMm, heightMm, gridEdgeMarginMm, seamClearanceMm } = spec;

  const scene = new DrawingScene({
    id: 'drilling',
    title: `T-NUT DRILLING GRID (${spec.gridPattern.toUpperCase()})`,
    subtitle: `${drillingGrid.totalHoles} × Ø${drillingGrid.holeDiameterMm} mm holes | Pitch ${spec.gridPitchXMm}×${spec.gridPitchYMm} mm | Edge margin ${gridEdgeMarginMm} mm`,
    scaleNote: 'ORIGIN (0,0) AT BOTTOM-LEFT CLIMBING FACE CORNER'
  });

  // Outer wall boundary
  scene.rect(0, 0, widthMm, heightMm, {
    fill: '#ffffff',
    stroke: '#161616',
    width: 1.8
  });

  // Edge margin boundary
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

  // Panel seams + clearance zone indicators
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

  // Holes + subtle grid lines for first row/col coordinates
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

  // Coordinate ticks along bottom (X) and left (Y), thinned if very dense
  const sortedX = Array.from(xCoords).sort((a, b) => a - b);
  const sortedY = Array.from(yCoords).sort((a, b) => a - b);
  const xStep = sortedX.length > 16 ? 2 : 1;
  const yStep = sortedY.length > 16 ? 2 : 1;

  sortedX.forEach((x, idx) => {
    if (idx % xStep === 0 || idx === sortedX.length - 1) {
      scene.line(x, 0, x, -90, { stroke: '#525252', width: 0.7 });
      scene.text(x, -145, `${Math.round(x)}`, {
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
      scene.text(-115, y, `${Math.round(y)}`, {
        color: '#525252',
        size: 7.5,
        align: 'right',
        baseline: 'middle',
        mono: true
      });
    }
  });

  scene.dimension(0, heightMm, widthMm, heightMm, 230, `W = ${widthMm} mm (${sortedX.length} cols)`);
  scene.dimension(0, 0, 0, heightMm, 340, `H = ${heightMm} mm (${sortedY.length} rows)`);

  return scene;
}

export function buildAllViews(blueprint) {
  return {
    front: buildFrontView(blueprint),
    rear: buildRearView(blueprint),
    side: buildSideView(blueprint),
    panels: buildPanelLayoutView(blueprint),
    drilling: buildDrillingGridView(blueprint)
  };
}
