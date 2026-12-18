/**
 * Center Workspace — Touch-Friendly Role & 16-Color Toolbar, Telemetry Strip & Interactive Wall Grid.
 */

import { HOLD_ROLE_PRESETS, PALETTE_16 } from '../engine/constants.js?v=6';
import { rgbToHex } from '../engine/protocol.js?v=6';
import { buildHoldShapeSvgTag, ICONS } from './icons.js?v=6';

const SVG_W = 1080;
const SVG_H = 720;

export function renderCanvasWorkspace(container, state, actions, transport, playback) {
  const layout = state.activeLayout;
  const playState = playback.getState();
  const isPlaying = playState.status === 'playing';
  const isPaused = playState.status === 'paused';
  const totalLeds = layout.totalLeds || layout.holds.length * (layout.ledsPerHold || 1);
  const role = state.paintRole || 'mid';

  container.innerHTML = `
    <!-- Touch-Friendly Action Toolbar -->
    <div class="canvas-toolbar">
      <div class="toolbar-group">
        <div class="unit-switch" role="group" aria-label="Touch mode">
          <button type="button" class="unit-btn touch-btn ${state.interactionGesture === 'tap' ? 'is-active' : ''}" data-gesture="tap" title="Tap individual holds">Tap</button>
          <button type="button" class="unit-btn touch-btn ${state.interactionGesture === 'drag' ? 'is-active' : ''}" data-gesture="drag" title="Drag finger across holds">Drag</button>
        </div>

        <div class="role-pills" role="group" aria-label="Hold role">
          ${HOLD_ROLE_PRESETS.map(
            (rp) => `
              <button
                type="button"
                class="role-pill ${role === rp.id ? 'is-active' : ''}"
                data-paint-role="${rp.id}"
                title="Paint ${rp.label} hold"
              >
                <span class="role-dot" style="background:${rp.color};"></span>
                <span>${rp.label}</span>
              </button>
            `
          ).join('')}
          <button type="button" class="role-pill ${role === 'erase' ? 'is-active' : ''}" data-paint-role="erase" title="Remove hold">Erase</button>
          <button type="button" class="role-pill ${state.show16Palette || role === 'custom' ? 'is-active' : ''}" id="qa-toggle-16" title="Pick from 16 preset colors">
            <span class="role-dot" style="background:${state.activeColor};"></span>
            <span>16 Colors</span>
          </button>
          <button type="button" class="role-pill ${role === 'select' ? 'is-active' : ''}" data-paint-role="select" title="Select hold to inspect">Pick</button>
        </div>

        <button id="qa-undo" type="button" class="btn btn--ghost btn--sm touch-btn" ${state.canUndo ? '' : 'disabled'} title="Undo">${ICONS.undo()}</button>
        <button id="qa-redo" type="button" class="btn btn--ghost btn--sm" ${state.canRedo ? '' : 'disabled'} title="Redo">${ICONS.redo()}</button>
      </div>

      <div class="toolbar-group">
        <div class="transport-bar">
          <button id="tb-play" type="button" class="btn btn--sm touch-btn ${isPlaying ? 'btn--primary' : 'btn--ghost'}">
            ${isPlaying ? ICONS.pause() : ICONS.play()}
            <span>${isPlaying ? 'Pause' : isPaused ? 'Resume' : 'Play'}</span>
          </button>
          <button id="tb-stop" type="button" class="btn btn--ghost btn--sm touch-btn" ${playState.status === 'stopped' ? 'disabled' : ''}>${ICONS.stop()} <span>Stop</span></button>
          <select id="tb-speed" class="select qa-shape-select touch-btn" aria-label="Speed">
            <option value="0.6" ${playState.speedMultiplier < 0.8 ? 'selected' : ''}>Slow</option>
            <option value="1" ${playState.speedMultiplier >= 0.8 && playState.speedMultiplier <= 1.3 ? 'selected' : ''}>Normal</option>
            <option value="1.8" ${playState.speedMultiplier > 1.3 ? 'selected' : ''}>Fast</option>
          </select>
        </div>
      </div>

      <div class="toolbar-group" style="margin-left:auto;">
        <button type="button" class="btn btn--ghost btn--xs touch-btn ${state.canvas.showGrid ? 'is-toggled' : ''}" id="cv-toggle-grid" title="Grid">${ICONS.grid()}</button>
        <button type="button" class="btn btn--ghost btn--xs touch-btn ${state.canvas.showHoldIds ? 'is-toggled' : ''}" id="cv-toggle-ids" title="Show hold numbers">Hold #</button>
        <button type="button" class="btn btn--ghost btn--xs touch-btn ${state.canvas.showLedOrder ? 'is-toggled' : ''}" id="cv-toggle-led-order" title="Show LED wire map">LED Map</button>
        <button id="cv-zoom-fit" type="button" class="btn btn--ghost btn--xs touch-btn" title="Fit wall">${ICONS.fit()}</button>
      </div>
    </div>

    ${
      state.show16Palette
        ? `
          <div class="palette-16-bar">
            <span class="mono" style="font-size:11px;color:var(--text-secondary);">Pick Color:</span>
            <div class="palette-16-grid">
              ${PALETTE_16.map(
                (hex) => `
                  <button
                    type="button"
                    class="swatch-16 ${state.activeColor.toLowerCase() === hex.toLowerCase() ? 'is-selected' : ''}"
                    style="background:${hex};"
                    data-pick-16="${hex}"
                    aria-label="Color ${hex}"
                  ></button>
                `
              ).join('')}
            </div>
          </div>
        `
        : ''
    }

    <!-- Simple Telemetry Strip -->
    <div class="center-telemetry-bar mono">
      <span><b>Wall:</b> ${layout.presetKey} (${layout.rows}×${layout.columns})</span>
      <span><b>Holds:</b> ${layout.holds.length}</span>
      <span><b>LEDs:</b> ${totalLeds} (${layout.ledsPerHold || 1}/hold)</span>
      <span><b>Order:</b> ${layout.wiringMode === 'parallel' ? 'Parallel' : 'Series ↑↓'}</span>
      <span class="tel-sim"><span class="ctrl-dot"></span> <span id="tel-sim-status">${
        isPlaying ? `Playing ${playState.targetName}` : isPaused ? 'Paused' : 'Ready'
      }</span></span>
    </div>

    <!-- Interactive Wall SVG -->
    <div id="studio-svg-stage" class="studio-svg-stage">
      <svg id="studio-wall-svg" class="studio-wall-svg" role="img" aria-label="${layout.name} interactive climbing wall"></svg>
    </div>
  `;

  const svgEl = container.querySelector('#studio-wall-svg');
  const stageEl = container.querySelector('#studio-svg-stage');
  renderWallSvg(svgEl, state, transport);

  container.querySelectorAll('[data-gesture]').forEach((b) => {
    b.addEventListener('click', () => actions.setInteractionGesture(b.dataset.gesture));
  });

  container.querySelectorAll('[data-paint-role]').forEach((b) => {
    b.addEventListener('click', () => actions.setPaintRole(b.dataset.paintRole));
  });

  container.querySelector('#qa-toggle-16')?.addEventListener('click', () => actions.toggle16Palette());

  container.querySelectorAll('[data-pick-16]').forEach((b) => {
    b.addEventListener('click', () => {
      const hex = b.dataset.pick16;
      actions.setPaintRole('custom', hex);
      if (state.selectedHoldIds.length) actions.updateSelectedHolds({ color: hex });
    });
  });

  container.querySelector('#qa-undo')?.addEventListener('click', () => actions.undo());
  container.querySelector('#qa-redo')?.addEventListener('click', () => actions.redo());

  container.querySelector('#tb-play')?.addEventListener('click', () => {
    const curPlay = playback.getState();
    if (curPlay.status === 'playing') playback.pause();
    else if (curPlay.status === 'paused') playback.resume();
    else if (state.viewMode === 'animations' && state.activeAnimation) {
      playback.startAnimation(state.activeAnimation, state.activeLayout);
    } else if (state.viewMode === 'simulate' && state.activeGame) {
      playback.startGame(state.activeGame, state.activeLayout);
    } else if (state.activeRoute) {
      playback.previewRoute(state.activeRoute, state.activeLayout);
    }
  });
  container.querySelector('#tb-stop')?.addEventListener('click', () => playback.stop(false));
  container.querySelector('#tb-speed')?.addEventListener('change', (e) => playback.setSpeedMultiplier(Number(e.target.value)));

  container.querySelector('#cv-toggle-grid')?.addEventListener('click', () => actions.setCanvasOption({ showGrid: !state.canvas.showGrid }));
  container.querySelector('#cv-toggle-ids')?.addEventListener('click', () => actions.setCanvasOption({ showHoldIds: !state.canvas.showHoldIds }));
  container.querySelector('#cv-toggle-led-order')?.addEventListener('click', () =>
    actions.setCanvasOption({ showLedOrder: !state.canvas.showLedOrder })
  );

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
      state.canvas.zoom = Math.min(4, Math.max(0.6, (state.canvas.zoom || 1) * factor));
      applyViewBox();
    },
    { passive: false }
  );

  wireCanvasInteractions(svgEl, state, actions, applyViewBox);
}

function computeWallTransform(layout) {
  const padX = 76;
  const padY = 44;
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

function resolveHoldVisualState(hold, ledBuffer, state, routeSets) {
  const buf = ledBuffer ? ledBuffer.get(hold.ledAddress) : null;
  if ((state.viewMode === 'simulate' || state.viewMode === 'animations') && buf) {
    const hex = rgbToHex(buf.r, buf.g, buf.b);
    const bright = buf.brightness ?? 0;
    const isLit = buf.enabled !== false && bright > 0 && (buf.r > 28 || buf.g > 28 || buf.b > 32);
    return {
      color: hex,
      glowOpacity: isLit ? Math.max(0.25, bright / 100) : 0,
      routeRole: null
    };
  }
  if (state.viewMode === 'edit' && routeSets) {
    const r = state.activeRoute;
    if (routeSets.startSet.has(hold.id)) {
      return { color: r?.startColor || '#22c55e', glowOpacity: 0.75, routeRole: 'S' };
    }
    if (routeSets.finishSet.has(hold.id)) {
      return { color: r?.finishColor || '#ef4444', glowOpacity: 0.75, routeRole: 'E' };
    }
    if (routeSets.footSet.has(hold.id)) {
      return { color: r?.footColor || '#eab308', glowOpacity: 0.65, routeRole: 'F' };
    }
    if (routeSets.selSet.has(hold.id)) {
      return { color: r?.color || '#3b82f6', glowOpacity: 0.65, routeRole: 'M' };
    }
  }
  const baseHex = hold.color || '#27272e';
  const isDefault = baseHex.toLowerCase() === '#27272e';
  return {
    color: baseHex,
    glowOpacity: !isDefault && hold.enabled !== false ? 0.5 : 0,
    routeRole: null
  };
}

export function renderWallSvg(svgEl, state, transport) {
  const layout = state.activeLayout;
  const tx = computeWallTransform(layout);
  const selectedSet = new Set(state.selectedHoldIds);
  const ledBuffer = transport.getLedBuffer();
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
  const dimText = '#71717a';

  const parts = [];
  parts.push(`<rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" fill="${isDark ? '#0b0b0d' : '#f4f4f6'}" />`);

  const wx0 = tx.toX(0);
  const wyTop = tx.toY(layout.heightMm);
  const ww = tx.toLen(layout.widthMm);
  const wh = tx.toLen(layout.heightMm);
  parts.push(`<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${ww.toFixed(1)}" height="${wh.toFixed(1)}" fill="${wallFill}" stroke="${wallStroke}" stroke-width="1.4" />`);

  if (state.canvas.showGrid) {
    const rowYs = [...new Set(layout.holds.map((h) => h.y))];
    const colXs = [...new Set(layout.holds.map((h) => h.x))];
    for (const ry of rowYs) {
      const py = tx.toY(ry).toFixed(1);
      parts.push(`<line x1="${wx0.toFixed(1)}" y1="${py}" x2="${(wx0 + ww).toFixed(1)}" y2="${py}" stroke="${gridStroke}" stroke-width="0.7" />`);
    }
    for (const cx of colXs) {
      const px = tx.toX(cx).toFixed(1);
      parts.push(`<line x1="${px}" y1="${wyTop.toFixed(1)}" x2="${px}" y2="${(wyTop + wh).toFixed(1)}" stroke="${gridStroke}" stroke-width="0.7" />`);
    }
  }

  if (state.canvas.showLedOrder && layout.holds.length > 1) {
    const ordered = [...layout.holds].sort((a, b) => a.ledAddress - b.ledAddress);
    if (layout.wiringMode === 'parallel') {
      const byRow = new Map();
      for (const h of ordered) {
        if (!byRow.has(h.row)) byRow.set(h.row, []);
        byRow.get(h.row).push(h);
      }
      for (const rowList of byRow.values()) {
        const pts = rowList.map((h) => `${tx.toX(h.x).toFixed(1)},${tx.toY(h.y).toFixed(1)}`).join(' ');
        parts.push(`<polyline points="${pts}" fill="none" stroke="#8b5cf6" stroke-opacity="0.45" stroke-width="1.4" stroke-dasharray="3 2" />`);
      }
    } else {
      const pts = ordered.map((h) => `${tx.toX(h.x).toFixed(1)},${tx.toY(h.y).toFixed(1)}`).join(' ');
      parts.push(`<polyline points="${pts}" fill="none" stroke="#8b5cf6" stroke-opacity="0.48" stroke-width="1.5" stroke-dasharray="3 2" />`);
    }
  }

  const holdR = Math.max(7.5, Math.min(14.5, tx.toLen((layout.pitchMm || 172.72) * 0.27)));

  for (const h of layout.holds) {
    const cx = tx.toX(h.x);
    const cy = tx.toY(h.y);
    const vis = resolveHoldVisualState(h, ledBuffer, state, routeSets);
    const isSel = selectedSet.has(h.id);
    const opacity = h.enabled !== false ? 1 : 0.3;
    const strokeCol = isSel ? '#ffffff' : isDark ? '#3f3f48' : '#71717a';
    const strokeW = isSel ? 2.2 : 1.0;

    parts.push(`<g class="hold-node" data-hold-id="${h.id}" opacity="${opacity}" style="cursor:pointer;">`);

    if (vis.glowOpacity > 0) {
      parts.push(
        buildHoldShapeSvgTag('circle', cx.toFixed(1), cy.toFixed(1), holdR * 1.42, {
          fill: vis.color,
          opacity: (vis.glowOpacity * 0.36).toFixed(2),
          class: 'hold-glow'
        })
      );
    }

    if (vis.routeRole === 'S' || vis.routeRole === 'E') {
      const ringCol = vis.routeRole === 'S' ? '#22c55e' : '#ef4444';
      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(holdR * 1.52).toFixed(1)}" fill="none" stroke="${ringCol}" stroke-width="1.8" />`
      );
    }

    if (isSel) {
      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(holdR * 1.55).toFixed(1)}" fill="none" stroke="#8b5cf6" stroke-width="1.6" stroke-dasharray="3 2" />`
      );
    }

    parts.push(
      buildHoldShapeSvgTag('circle', cx.toFixed(1), cy.toFixed(1), holdR, {
        fill: vis.color,
        stroke: strokeCol,
        'stroke-width': strokeW,
        class: 'hold-body'
      })
    );

    if (state.canvas.showLedOrder) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" fill="${isDark ? '#f4f4f6' : '#09090b'}" font-size="${Math.max(6.5, Math.round(holdR * 0.65))}" font-family="IBM Plex Mono, monospace" font-weight="600" pointer-events="none">${h.ledAddress}</text>`
      );
    } else if (vis.routeRole === 'S' || vis.routeRole === 'E' || vis.routeRole === 'F') {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" fill="#09090b" font-size="${Math.max(7.5, Math.round(holdR * 0.7))}" font-family="IBM Plex Mono, monospace" font-weight="700" pointer-events="none">${vis.routeRole}</text>`
      );
    } else if (state.canvas.showHoldIds) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + holdR + 9).toFixed(1)}" text-anchor="middle" fill="${dimText}" font-size="7.5" font-family="IBM Plex Mono, monospace" pointer-events="none">${h.id}</text>`
      );
    }

    parts.push('</g>');
  }

  parts.push('<rect id="marquee-box" x="0" y="0" width="0" height="0" fill="rgba(124,58,237,0.16)" stroke="#8b5cf6" stroke-width="1.2" stroke-dasharray="4 3" visibility="hidden" />');
  svgEl.innerHTML = parts.join('');
}

export function updateCanvasLedStatesInPlace(svgEl, state, transport) {
  if (!svgEl) return;
  const ledBuffer = transport.getLedBuffer();
  const nodes = svgEl.querySelectorAll('.hold-node');
  const holdsMap = new Map(state.activeLayout.holds.map((h) => [h.id, h]));

  nodes.forEach((g) => {
    const holdId = Number(g.getAttribute('data-hold-id'));
    const hold = holdsMap.get(holdId);
    if (!hold) return;
    const vis = resolveHoldVisualState(hold, ledBuffer, state, null);
    const body = g.querySelector('.hold-body');
    const glow = g.querySelector('.hold-glow');
    if (body) body.setAttribute('fill', vis.color);
    if (glow) {
      glow.setAttribute('fill', vis.color);
      glow.setAttribute('opacity', vis.glowOpacity > 0 ? (vis.glowOpacity * 0.36).toFixed(2) : '0');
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
          hg.querySelector('.hold-body')?.setAttribute('stroke-width', '2.4');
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

        if (state.paintRole === 'select') actions.selectHolds(hits, { additive: e.shiftKey });
        else if (hits.length) actions.applyPaintToHolds(hits);
      } else {
        actions.clearSelection();
      }
    }
    mode = null;
  });
}
