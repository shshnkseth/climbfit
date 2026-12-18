/**
 * Middle View Area — Telemetry, Clear Canvas Mode Pill, Contextual Guidance, Grid & Holds.
 */

import { rgbToHex } from '../engine/protocol.js?v=11';
import { getHoldShapeSpec } from '../engine/board-shapes.js?v=11';
import { ICONS } from './icons.js?v=11';

const SVG_W = 1080;
const SVG_H = 740;

function getContextLabel(state) {
  const sec = state.activeStudioSection;
  if (state.selectedHoldIds.length > 0) return `${state.selectedHoldIds.length} SELECTED`;
  if (sec === 'games') return `GAME · ${(state.activeGame?.name || 'GAME').toUpperCase()}`;
  if (sec === 'animations') return `LIGHT SHOW · ${(state.activeAnimation?.name || 'ANIM').toUpperCase()}`;
  if (sec === 'route_library') return state.activePatternId ? 'SHAPE PREVIEW' : 'SHAPES';
  if (sec === 'lighting') return 'WALL LIGHTING';
  if (sec === 'hardware' || sec === 'export') return 'HARDWARE & EXPORT';
  const roleNames = { start: 'START', mid: 'MID', foot: 'FOOT', finish: 'END', erase: 'ERASE', select: 'SELECT', custom: 'COLOR' };
  return `ROUTE · ${roleNames[state.paintRole] || 'MID'}`;
}

function getModeGuideText(state) {
  const sec = state.activeStudioSection;
  if (state.selectedHoldIds.length > 0) {
    return `${state.selectedHoldIds.length} hold(s) selected — use the right panel to update, or press Esc to clear.`;
  }
  if (sec === 'route_editor') {
    if (state.paintRole === 'select') return 'Select Tool — tap or drag over holds to inspect or bulk-assign them on the right.';
    if (state.paintRole === 'erase') return 'Erase Tool — tap or drag across route holds to remove them.';
    if (!state.activeRoute?.selectedHoldIds?.length) {
      return 'Pick Start, Mid, Foot, or End on the right, then tap holds on the wall to build your route.';
    }
    return `Tap or drag across holds to mark as ${state.paintRole || 'mid'} (hold Alt + drag to pan).`;
  }
  if (sec === 'route_library') return 'Tap any letter, number, or shape on the right to preview it on the wall, then save as a route.';
  if (sec === 'animations') return 'Press Play in the top bar to preview this light effect across the wall.';
  if (sec === 'games') return 'Adjust rules on the right and press Play in the top bar to run, or tap holds to pick a play area.';
  if (sec === 'lighting') return 'Pick any preset color on the right to test LED colors across the wall.';
  return 'Tap holds to inspect LED addresses or use Export buttons on the right.';
}

export function renderCanvasWorkspace(container, state, actions, transport, playback) {
  const layout = state.activeLayout;
  const totalLeds = layout.totalLeds || layout.holds.length * (layout.ledsPerHold || 1);
  const pSt = playback.getState();
  const modeLabel = getContextLabel(state);

  container.innerHTML = `
    <!-- Telemetry, Mode Pill & Tertiary View Checkboxes -->
    <div class="center-telemetry-bar mono">
      <span class="canvas-mode-pill" title="Current active tool or item">${modeLabel}</span>
      <span><b>Holds:</b> ${layout.holds.length}</span>
      <span><b>LEDs:</b> ${totalLeds}</span>

      <div class="tel-checks">
        <label class="check-chip" title="Show hold numbers">
          <input id="cv-chk-hold-ids" type="checkbox" ${state.canvas.showHoldIds ? 'checked' : ''} />
          <span>Hold ID</span>
        </label>
        <label class="check-chip" title="Show row and column numbers">
          <input id="cv-chk-rowcol-ids" type="checkbox" ${state.canvas.showRowColIds ? 'checked' : ''} />
          <span>Row/Col ID</span>
        </label>
      </div>

      <button id="cv-zoom-fit" type="button" class="btn btn--ghost icon-btn" style="margin-left:auto;" title="Reset zoom and center wall" aria-label="Fit wall">${ICONS.fit()}</button>
      <span class="tel-sim"><span class="ctrl-dot"></span> <span id="tel-sim-status">${pSt.status.charAt(0).toUpperCase() + pSt.status.slice(1)}</span></span>
    </div>

    <!-- Subtle Contextual Guidance -->
    <div class="canvas-guide-strip" role="note">
      <span>${getModeGuideText(state)}</span>
    </div>

    <!-- Wall Grid & Holds -->
    <div id="studio-svg-stage" class="studio-svg-stage">
      <svg id="studio-wall-svg" class="studio-wall-svg" role="img" aria-label="${layout.name} interactive climbing wall"></svg>
    </div>
  `;

  const svgEl = container.querySelector('#studio-wall-svg');
  const stageEl = container.querySelector('#studio-svg-stage');
  renderWallSvg(svgEl, state, transport, playback);

  container.querySelector('#cv-chk-hold-ids')?.addEventListener('change', (e) => {
    actions.setCanvasOption({ showHoldIds: e.target.checked });
  });
  container.querySelector('#cv-chk-rowcol-ids')?.addEventListener('change', (e) => {
    actions.setCanvasOption({ showRowColIds: e.target.checked });
  });

  const applyViewBox = () => {
    const z = state.canvas.zoom || 1;
    const vbW = SVG_W / z;
    const vbH = SVG_H / z;
    const vbX = (SVG_W - vbW) / 2 + (state.canvas.panX || 0);
    const vbY = (SVG_H - vbH) / 2 + (state.canvas.panY || 0);
    svgEl.setAttribute('viewBox', `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`);
  };
  applyViewBox();

  container.querySelector('#cv-zoom-fit')?.addEventListener('click', () => {
    actions.setCanvasOption({ zoom: 1, panX: 0, panY: 0 });
  });

  stageEl?.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      state.canvas.zoom = Math.min(4, Math.max(0.7, (state.canvas.zoom || 1) * factor));
      applyViewBox();
    },
    { passive: false }
  );

  wireCanvasInteractions(svgEl, state, actions, applyViewBox);
}

function computeWallTransform(layout) {
  const padX = 72;
  const padY = 48;
  const worldW = Math.max(500, layout.widthMm);
  const worldH = Math.max(500, layout.heightMm);
  const scale = Math.min((SVG_W - padX * 2) / worldW, (SVG_H - padY * 2) / worldH);
  const drawnW = worldW * scale;
  const drawnH = worldH * scale;
  const ox = (SVG_W - drawnW) / 2;
  const oy = (SVG_H - drawnH) / 2;
  return {
    scale,
    toX: (wx) => ox + wx * scale,
    toY: (wy) => oy + (layout.heightMm - wy) * scale,
    toLen: (l) => l * scale
  };
}

function resolveHoldVisualState(hold, ledBuffer, state, routeSets, isPlaying = false) {
  const buf = ledBuffer ? ledBuffer.get(hold.ledAddress) : null;
  const sec = state.activeStudioSection;

  if (sec === 'route_library' && state.patternHoldIds?.length && !isPlaying) {
    if (state.patternHoldIds.includes(hold.id)) {
      return { isLit: true, color: state.patternColor || '#3b82f6', glowOpacity: 0.85, routeRole: null };
    }
    return { isLit: false, color: '#7a7f8a', glowOpacity: 0, routeRole: null };
  }

  const showLiveLed = isPlaying || sec === 'lighting' || sec === 'games' || sec === 'animations' || sec === 'hardware' || sec === 'export';
  if (showLiveLed && buf) {
    const hex = rgbToHex(buf.r, buf.g, buf.b);
    const bright = buf.brightness ?? 0;
    const isLit = buf.enabled !== false && bright > 0 && (buf.r > 28 || buf.g > 28 || buf.b > 32);
    return {
      isLit,
      color: isLit ? hex : '#7a7f8a',
      glowOpacity: isLit ? Math.max(0.28, bright / 100) : 0,
      routeRole: null
    };
  }
  if (sec === 'route_editor' && routeSets) {
    const r = state.activeRoute;
    if (routeSets.startSet.has(hold.id)) {
      return { isLit: true, color: r?.startColor || '#22c55e', glowOpacity: 0.88, routeRole: 'S' };
    }
    if (routeSets.finishSet.has(hold.id)) {
      return { isLit: true, color: r?.finishColor || '#ef4444', glowOpacity: 0.88, routeRole: 'E' };
    }
    if (routeSets.footSet.has(hold.id)) {
      return { isLit: true, color: r?.footColor || '#eab308', glowOpacity: 0.78, routeRole: 'F' };
    }
    if (routeSets.selSet.has(hold.id)) {
      return { isLit: true, color: r?.color || '#3b82f6', glowOpacity: 0.78, routeRole: 'M' };
    }
  }
  const baseHex = hold.color || '#27272e';
  const isDefault = baseHex.toLowerCase() === '#27272e' || baseHex.toLowerCase() === '#16161a';
  const lit = !isDefault && hold.enabled !== false;
  return {
    isLit: lit,
    color: lit ? baseHex : '#7a7f8a',
    glowOpacity: lit ? 0.65 : 0,
    routeRole: null
  };
}

export function renderWallSvg(svgEl, state, transport, playback = null) {
  const layout = state.activeLayout;
  const tx = computeWallTransform(layout);
  const selectedSet = new Set(state.selectedHoldIds);
  const ledBuffer = transport.getLedBuffer();
  const isPlaying = playback ? ['playing', 'paused'].includes(playback.getState().status) : false;
  const isDark = state.theme === 'dark';
  const routeSets =
    state.activeRoute && state.activeStudioSection !== 'route_library'
      ? {
          selSet: new Set(state.activeRoute.selectedHoldIds || []),
          startSet: new Set(state.activeRoute.startHoldIds || []),
          footSet: new Set(state.activeRoute.footHoldIds || []),
          finishSet: new Set(state.activeRoute.finishHoldIds || [])
        }
      : null;

  const wallFill = isDark ? '#141418' : '#ffffff';
  const wallStroke = isDark ? '#35353f' : '#a1a1aa';
  const gridStroke = isDark ? '#1e1e24' : '#ececf0';
  const labelText = isDark ? '#8e8e9c' : '#52525b';

  const parts = [];
  parts.push(`<rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" fill="${isDark ? '#0b0b0d' : '#f4f4f6'}" />`);

  const wx0 = tx.toX(0);
  const wyTop = tx.toY(layout.heightMm);
  const ww = tx.toLen(layout.widthMm);
  const wh = tx.toLen(layout.heightMm);
  parts.push(`<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${ww.toFixed(1)}" height="${wh.toFixed(1)}" fill="${wallFill}" stroke="${wallStroke}" stroke-width="1.4" />`);

  const rowMap = new Map();
  const colMap = new Map();
  for (const h of layout.holds) {
    if (!rowMap.has(h.row)) rowMap.set(h.row, h.y);
    if (!colMap.has(h.col)) colMap.set(h.col, h.x);
  }
  const rowEntries = Array.from(rowMap.entries()).sort((a, b) => a[0] - b[0]);
  const colEntries = Array.from(colMap.entries()).sort((a, b) => a[0] - b[0]);

  for (const [rNum, ry] of rowEntries) {
    const py = tx.toY(ry).toFixed(1);
    parts.push(`<line x1="${wx0.toFixed(1)}" y1="${py}" x2="${(wx0 + ww).toFixed(1)}" y2="${py}" stroke="${gridStroke}" stroke-width="0.7" />`);
    if (state.canvas.showRowColIds) {
      parts.push(`<text x="${(wx0 - 10).toFixed(1)}" y="${(Number(py) + 3).toFixed(1)}" text-anchor="end" fill="${labelText}" font-size="9" font-family="IBM Plex Mono, monospace">R${rNum}</text>`);
    }
  }
  for (const [cNum, cx] of colEntries) {
    const px = tx.toX(cx).toFixed(1);
    parts.push(`<line x1="${px}" y1="${wyTop.toFixed(1)}" x2="${px}" y2="${(wyTop + wh).toFixed(1)}" stroke="${gridStroke}" stroke-width="0.7" />`);
    if (state.canvas.showRowColIds) {
      parts.push(`<text x="${px}" y="${(wyTop - 9).toFixed(1)}" text-anchor="middle" fill="${labelText}" font-size="9" font-family="IBM Plex Mono, monospace">C${cNum}</text>`);
    }
  }

  // Authentic Climbing Hold Silhouettes (reduced unlit opacity + glowing LED core/halo when active)
  const cellPx = Math.max(18, tx.toLen(layout.pitchMm || 172.72));
  const holdScale = cellPx / 100;
  const hitUnits = Math.max(48, 16 / holdScale);
  const unlitFill = isDark ? '#8b909a' : '#7b808a';
  const unlitFillOp = isDark ? '0.24' : '0.28';
  const unlitStroke = isDark ? '#a1a6b0' : '#52525b';

  for (const h of layout.holds) {
    const cx = tx.toX(h.x);
    const cy = tx.toY(h.y);
    const vis = resolveHoldVisualState(h, ledBuffer, state, routeSets, isPlaying);
    const isSel = selectedSet.has(h.id);
    const opacity = h.enabled !== false ? 1 : 0.25;
    const [shapeD, hx, hy] = getHoldShapeSpec(layout.presetKey, h.row, h.col, h.id);

    const bodyFill = vis.isLit ? vis.color : unlitFill;
    const bodyFillOp = vis.isLit ? '0.94' : unlitFillOp;
    const bodyStroke = isSel ? '#ffffff' : vis.isLit ? '#ffffff' : unlitStroke;
    const bodyStrokeOp = isSel ? '1' : vis.isLit ? '0.65' : '0.32';
    const bodyStrokeW = isSel ? '7.5' : vis.isLit ? '4.0' : '2.2';
    const glowOp = vis.isLit ? (vis.glowOpacity * 0.44).toFixed(2) : '0';

    parts.push(`<g class="hold-node" data-hold-id="${h.id}" tabindex="0" role="button" aria-label="Hold ${h.id} row ${h.row} col ${h.col}" opacity="${opacity}" style="cursor:pointer;">`);
    parts.push(`<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${holdScale.toFixed(4)})">`);
    parts.push(`<circle cx="0" cy="0" r="${hitUnits.toFixed(1)}" fill="transparent" />`);

    parts.push(`<circle class="hold-glow" cx="${hx}" cy="${hy}" r="58" fill="${vis.color}" opacity="${glowOp}" pointer-events="none" />`);

    if (vis.routeRole === 'S' || vis.routeRole === 'E') {
      const ringCol = vis.routeRole === 'S' ? '#22c55e' : '#ef4444';
      parts.push(`<path d="${shapeD}" fill="none" stroke="${ringCol}" stroke-width="11" stroke-linejoin="round" opacity="0.92" pointer-events="none" />`);
    }

    if (isSel) {
      parts.push(`<path d="${shapeD}" fill="none" stroke="#8b5cf6" stroke-width="12" stroke-linejoin="round" stroke-dasharray="14 8" pointer-events="none" />`);
    }

    parts.push(
      `<path class="hold-body" d="${shapeD}" fill="${bodyFill}" fill-opacity="${bodyFillOp}" stroke="${bodyStroke}" stroke-opacity="${bodyStrokeOp}" stroke-width="${bodyStrokeW}" stroke-linejoin="round" />`
    );

    parts.push(
      `<circle class="hold-led-core" cx="${hx}" cy="${hy}" r="${vis.isLit ? '6.2' : '5.0'}" fill="${vis.isLit ? '#ffffff' : wallFill}" fill-opacity="${vis.isLit ? '0.92' : '0.85'}" pointer-events="none" />`
    );
    parts.push('</g>');

    if (state.canvas.showHoldIds) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + cellPx * 0.44).toFixed(1)}" text-anchor="middle" fill="${labelText}" font-size="7.5" font-family="IBM Plex Mono, monospace" pointer-events="none">${h.id}</text>`
      );
    }

    parts.push('</g>');
  }

  parts.push('<rect id="marquee-box" x="0" y="0" width="0" height="0" fill="rgba(124,58,237,0.16)" stroke="#8b5cf6" stroke-width="1.2" stroke-dasharray="4 3" visibility="hidden" />');
  svgEl.innerHTML = parts.join('');
}

export function updateCanvasLedStatesInPlace(svgEl, state, transport, playback = null) {
  if (!svgEl) return;
  const ledBuffer = transport.getLedBuffer();
  const isPlaying = playback ? ['playing', 'paused'].includes(playback.getState().status) : true;
  const isDark = state.theme === 'dark';
  const unlitFill = isDark ? '#8b909a' : '#7b808a';
  const unlitFillOp = isDark ? '0.24' : '0.28';
  const unlitStroke = isDark ? '#a1a6b0' : '#52525b';
  const wallFill = isDark ? '#141418' : '#ffffff';
  const nodes = svgEl.querySelectorAll('.hold-node');
  const holdsMap = new Map(state.activeLayout.holds.map((h) => [h.id, h]));

  nodes.forEach((g) => {
    const holdId = Number(g.getAttribute('data-hold-id'));
    const hold = holdsMap.get(holdId);
    if (!hold) return;
    const vis = resolveHoldVisualState(hold, ledBuffer, state, null, isPlaying);
    const body = g.querySelector('.hold-body');
    const glow = g.querySelector('.hold-glow');
    const core = g.querySelector('.hold-led-core');
    if (body) {
      body.setAttribute('fill', vis.isLit ? vis.color : unlitFill);
      body.setAttribute('fill-opacity', vis.isLit ? '0.94' : unlitFillOp);
      body.setAttribute('stroke', vis.isLit ? '#ffffff' : unlitStroke);
      body.setAttribute('stroke-opacity', vis.isLit ? '0.65' : '0.32');
      body.setAttribute('stroke-width', vis.isLit ? '4.0' : '2.2');
    }
    if (glow) {
      glow.setAttribute('fill', vis.color);
      glow.setAttribute('opacity', vis.isLit ? (vis.glowOpacity * 0.44).toFixed(2) : '0');
    }
    if (core) {
      core.setAttribute('fill', vis.isLit ? '#ffffff' : wallFill);
      core.setAttribute('fill-opacity', vis.isLit ? '0.92' : '0.85');
      core.setAttribute('r', vis.isLit ? '6.2' : '5.0');
    }
  });
}

function wireCanvasInteractions(svgEl, state, actions, applyViewBox) {
  const clientToSvg = (clientX, clientY) => {
    const pt = svgEl.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  };

  let mode = null;
  let startSvg = { x: 0, y: 0 };
  let panStart = { x: 0, y: 0, panX: 0, panY: 0 };
  let marqueeMoved = false;
  let brushIds = new Set();

  // Keyboard activation for holds (Enter/Space on focused hold)
  svgEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const hg = e.target.closest?.('.hold-node');
      if (hg) {
        e.preventDefault();
        actions.applyPaintToHolds([Number(hg.dataset.holdId)]);
      }
    }
  });

  svgEl.addEventListener('pointerdown', (e) => {
    const holdGroup = e.target.closest('.hold-node');
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      mode = 'pan';
      panStart = { x: e.clientX, y: e.clientY, panX: state.canvas.panX || 0, panY: state.canvas.panY || 0 };
      svgEl.setPointerCapture(e.pointerId);
      return;
    }

    if (state.interactionGesture === 'drag' && state.paintRole !== 'select' && e.button === 0) {
      mode = 'brush';
      brushIds = new Set();
      if (holdGroup) {
        const hid = Number(holdGroup.dataset.holdId);
        brushIds.add(hid);
        holdGroup.querySelector('.hold-body')?.setAttribute('stroke', '#ffffff');
      }
      svgEl.setPointerCapture(e.pointerId);
      return;
    }

    if (holdGroup) {
      mode = 'hold_tap';
      return;
    }

    mode = 'marquee';
    marqueeMoved = false;
    startSvg = clientToSvg(e.clientX, e.clientY);
    svgEl.setPointerCapture(e.pointerId);
  });

  svgEl.addEventListener('pointermove', (e) => {
    if (mode === 'pan') {
      const rect = svgEl.getBoundingClientRect();
      const z = state.canvas.zoom || 1;
      state.canvas.panX = panStart.panX - (e.clientX - panStart.x) * (SVG_W / z / Math.max(1, rect.width));
      state.canvas.panY = panStart.panY - (e.clientY - panStart.y) * (SVG_H / z / Math.max(1, rect.height));
      applyViewBox();
    } else if (mode === 'brush') {
      const elAt = document.elementFromPoint(e.clientX, e.clientY);
      const hg = elAt?.closest?.('.hold-node');
      if (hg) {
        const hid = Number(hg.dataset.holdId);
        if (!brushIds.has(hid)) {
          brushIds.add(hid);
          hg.querySelector('.hold-body')?.setAttribute('stroke', '#ffffff');
          hg.querySelector('.hold-body')?.setAttribute('stroke-width', '2.2');
        }
      }
    } else if (mode === 'marquee') {
      const cur = clientToSvg(e.clientX, e.clientY);
      const x = Math.min(startSvg.x, cur.x);
      const y = Math.min(startSvg.y, cur.y);
      const w = Math.abs(cur.x - startSvg.x);
      const h = Math.abs(cur.y - startSvg.y);
      if (w > 4 || h > 4) marqueeMoved = true;
      const box = svgEl.querySelector('#marquee-box');
      if (box && marqueeMoved) {
        box.setAttribute('x', x.toFixed(1));
        box.setAttribute('y', y.toFixed(1));
        box.setAttribute('width', w.toFixed(1));
        box.setAttribute('height', h.toFixed(1));
        box.setAttribute('visibility', 'visible');
      }
    }
  });

  svgEl.addEventListener('pointerup', (e) => {
    if (mode === 'hold_tap') {
      const holdGroup = e.target.closest('.hold-node');
      if (holdGroup) {
        const id = Number(holdGroup.dataset.holdId);
        actions.applyPaintToHolds([id]);
      }
    } else if (mode === 'brush') {
      const list = Array.from(brushIds);
      if (list.length) actions.applyPaintToHolds(list);
    } else if (mode === 'marquee') {
      const box = svgEl.querySelector('#marquee-box');
      if (box) box.setAttribute('visibility', 'hidden');
      const cur = clientToSvg(e.clientX, e.clientY);
      if (marqueeMoved) {
        const minX = Math.min(startSvg.x, cur.x);
        const maxX = Math.max(startSvg.x, cur.x);
        const minY = Math.min(startSvg.y, cur.y);
        const maxY = Math.max(startSvg.y, cur.y);

        const tx = computeWallTransform(state.activeLayout);
        const hits = state.activeLayout.holds
          .filter((h) => {
            const hx = tx.toX(h.x);
            const hy = tx.toY(h.y);
            return hx >= minX && hx <= maxX && hy >= minY && hy <= maxY;
          })
          .map((h) => h.id);

        if (state.paintRole === 'select' || state.canvasMode === 'select') actions.selectHolds(hits, { additive: e.shiftKey });
        else if (hits.length) actions.applyPaintToHolds(hits);
      } else {
        actions.clearSelection();
      }
    }
    mode = null;
  });
}
