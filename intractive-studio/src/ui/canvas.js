/**
 * Center Interactive SVG Climbing Wall Canvas + Quick Action Toolbar + Live LED State Engine.
 */

import { HOLD_SHAPES } from '../engine/constants.js?v=2';
import { rgbToHex } from '../engine/protocol.js?v=2';
import { buildHoldShapeSvgTag, ICONS } from './icons.js?v=2';

const SVG_W = 1080;
const SVG_H = 720;

export function renderCanvasWorkspace(container, state, actions, transport, playback) {
  const layout = state.activeLayout;
  const playState = playback.getState();
  const isPlaying = playState.status === 'playing';
  const isPaused = playState.status === 'paused';

  container.innerHTML = `
    <!-- Quick Action & Transport Bar -->
    <div class="canvas-toolbar">
      <div class="toolbar-group">
        <div class="unit-switch" role="group" aria-label="Selection tool">
          <button type="button" class="unit-btn ${state.selectionTool === 'click' ? 'is-active' : ''}" data-sel-tool="click" title="Click or drag marquee">Select</button>
          <button type="button" class="unit-btn ${state.selectionTool === 'marquee' ? 'is-active' : ''}" data-sel-tool="marquee" title="Box drag selection">Box</button>
          <button type="button" class="unit-btn ${state.selectionTool === 'brush' ? 'is-active' : ''}" data-sel-tool="brush" title="Brush across holds to paint/select">Brush</button>
        </div>

        <input
          id="qa-color-picker"
          type="color"
          class="qa-color-input"
          value="${state.activeColor}"
          title="Quick color for selected holds"
          aria-label="Quick hold color"
        />
        <button id="qa-apply-color" type="button" class="btn btn--ghost btn--xs" ${state.selectedHoldIds.length ? '' : 'disabled'} title="Apply color to selected holds">
          Paint (${state.selectedHoldIds.length})
        </button>

        <select id="qa-shape-select" class="select qa-shape-select" title="Quick shape for selected holds" aria-label="Quick hold shape">
          ${HOLD_SHAPES.map(
            (s) => `<option value="${s.id}" ${state.activeShape === s.id ? 'selected' : ''}>${s.label}</option>`
          ).join('')}
        </select>

        <button id="qa-undo" type="button" class="btn btn--ghost btn--xs" ${state.canUndo ? '' : 'disabled'} title="Undo (Ctrl+Z)">${ICONS.undo()}</button>
        <button id="qa-redo" type="button" class="btn btn--ghost btn--xs" ${state.canRedo ? '' : 'disabled'} title="Redo (Ctrl+Y)">${ICONS.redo()}</button>
      </div>

      <!-- Shared Simulation / Hardware Playback Transport -->
      <div class="toolbar-group">
        <div class="transport-bar">
          <button id="tb-play" type="button" class="btn btn--xs ${isPlaying ? 'btn--primary' : 'btn--ghost'}" title="${isPlaying ? 'Pause' : 'Play active animation or game'}">
            ${isPlaying ? ICONS.pause() : ICONS.play()}
            <span>${isPlaying ? 'Pause' : isPaused ? 'Resume' : 'Run'}</span>
          </button>
          <button id="tb-restart" type="button" class="btn btn--ghost btn--xs" title="Restart simulation">${ICONS.restart()}</button>
          <button id="tb-step-back" type="button" class="btn btn--ghost btn--xs" title="Step backward">${ICONS.stepBack()}</button>
          <button id="tb-step-fwd" type="button" class="btn btn--ghost btn--xs" title="Step forward">${ICONS.stepFwd()}</button>
          <button id="tb-stop" type="button" class="btn btn--ghost btn--xs" ${playState.status === 'stopped' ? 'disabled' : ''} title="Stop and restore layout">${ICONS.stop()}</button>
          <select id="tb-speed" class="select qa-shape-select" title="Simulation speed" aria-label="Simulation speed">
            ${[0.5, 1, 1.5, 2]
              .map((sp) => `<option value="${sp}" ${Math.abs((playState.speedMultiplier || 1) - sp) < 0.05 ? 'selected' : ''}>${sp}x</option>`)
              .join('')}
          </select>
          ${
            playState.status !== 'stopped'
              ? `<span class="mono playback-badge">${playState.targetName}${playState.gameStatusLabel ? ` · ${playState.gameStatusLabel}` : ''} · ${playState.stepIndex + 1}/${playState.totalSteps}</span>`
              : ''
          }
        </div>
      </div>

      <!-- Canvas Display & Zoom -->
      <div class="toolbar-group" style="margin-left:auto;">
        <button type="button" class="btn btn--ghost btn--xs ${state.canvas.showGrid ? 'is-toggled' : ''}" id="cv-toggle-grid" title="Toggle grid">${ICONS.grid()}</button>
        <button type="button" class="btn btn--ghost btn--xs ${state.canvas.showHoldIds ? 'is-toggled' : ''}" id="cv-toggle-ids" title="Toggle Hold IDs">ID</button>
        <button type="button" class="btn btn--ghost btn--xs ${state.canvas.showLedAddresses ? 'is-toggled' : ''}" id="cv-toggle-addr" title="Toggle LED addresses">LED#</button>
        <div class="zoom-controls" style="padding:0;">
          <button id="cv-zoom-out" type="button" class="btn btn--ghost btn--xs" title="Zoom out">${ICONS.zoomOut()}</button>
          <span id="cv-zoom-label" class="zoom-readout" style="font-size:11px; min-width:38px;">${Math.round((state.canvas.zoom || 1) * 100)}%</span>
          <button id="cv-zoom-in" type="button" class="btn btn--ghost btn--xs" title="Zoom in">${ICONS.zoomIn()}</button>
          <button id="cv-zoom-fit" type="button" class="btn btn--ghost btn--xs" title="Reset view / Fit">${ICONS.fit()}</button>
        </div>
        <button id="btn-toggle-monitor" type="button" class="btn btn--xs ${state.monitorOpen ? 'btn--primary' : 'btn--ghost'}" title="Toggle Device Monitor">
          ${ICONS.terminal()}<span>Monitor</span>
        </button>
      </div>
    </div>

    <!-- Interactive Wall SVG Surface -->
    <div id="studio-svg-stage" class="studio-svg-stage">
      <svg id="studio-wall-svg" class="studio-wall-svg" role="img" aria-label="${layout.name} interactive climbing wall"></svg>
      <div id="hold-longpress-menu" class="context-menu" hidden></div>

      ${
        state.currentTip
          ? `
            <div class="floating-tip" role="status">
              <span class="floating-tip__badge">TIP</span>
              <span class="floating-tip__text">${state.currentTip}</span>
              <button type="button" id="tip-next" class="tip-btn" title="Next tip">Next</button>
              <button type="button" id="tip-dismiss" class="tip-btn" title="Dismiss">×</button>
            </div>
          `
          : ''
      }
    </div>
  `;

  const svgEl = container.querySelector('#studio-wall-svg');
  const stageEl = container.querySelector('#studio-svg-stage');
  renderWallSvg(svgEl, state, transport);

  // Quick Action bindings
  container.querySelectorAll('[data-sel-tool]').forEach((b) => {
    b.addEventListener('click', () => actions.setSelectionTool(b.dataset.selTool));
  });

  const qaColor = container.querySelector('#qa-color-picker');
  container.querySelector('#qa-apply-color')?.addEventListener('click', () => {
    actions.updateSelectedHolds({ color: qaColor.value });
  });
  qaColor?.addEventListener('change', () => {
    if (state.selectedHoldIds.length) {
      actions.updateSelectedHolds({ color: qaColor.value });
    }
  });

  container.querySelector('#qa-shape-select')?.addEventListener('change', (e) => {
    if (state.selectedHoldIds.length) {
      actions.updateSelectedHolds({ physicalShape: e.target.value });
    }
  });

  container.querySelector('#qa-undo')?.addEventListener('click', () => actions.undo());
  container.querySelector('#qa-redo')?.addEventListener('click', () => actions.redo());

  // Playback transport bindings (plays active Game if in Games/Simulate, else active Animation)
  container.querySelector('#tb-play')?.addEventListener('click', () => {
    const curPlay = playback.getState();
    if (curPlay.status === 'playing') {
      playback.pause();
    } else if (curPlay.status === 'paused') {
      playback.resume();
    } else if (state.activeStudioSection === 'games' || state.explorerSelected?.kind === 'game' || state.viewMode === 'simulate') {
      const linkedRoute = state.routes?.find((r) => r.id === state.activeGame?.linkedRouteId) || null;
      playback.startGame(state.activeGame, state.activeLayout, { seed: state.activeAgent?.seed || 1042, linkedRoute });
    } else {
      playback.startAnimation(state.activeAnimation, state.activeLayout, { loop: state.activeAnimation.loop });
    }
  });
  container.querySelector('#tb-restart')?.addEventListener('click', () => {
    const curPlay = playback.getState();
    if (curPlay.status !== 'stopped') {
      playback.restart();
    } else if (state.viewMode === 'simulate' || state.activeStudioSection === 'games') {
      const linkedRoute = state.routes?.find((r) => r.id === state.activeGame?.linkedRouteId) || null;
      playback.startGame(state.activeGame, state.activeLayout, { seed: state.activeAgent?.seed || 1042, linkedRoute });
    } else {
      playback.startAnimation(state.activeAnimation, state.activeLayout, { loop: state.activeAnimation.loop });
    }
  });
  container.querySelector('#tb-speed')?.addEventListener('change', (e) => {
    playback.setSpeedMultiplier(Number(e.target.value));
  });
  container.querySelector('#tb-pause')?.addEventListener('click', () => playback.pause());
  container.querySelector('#tb-step-back')?.addEventListener('click', () => playback.stepBackward());
  container.querySelector('#tb-step-fwd')?.addEventListener('click', () => playback.stepForward());
  container.querySelector('#tb-stop')?.addEventListener('click', () => playback.stop(false));

  // View toggles & zoom
  container.querySelector('#cv-toggle-grid')?.addEventListener('click', () => actions.setCanvasOption({ showGrid: !state.canvas.showGrid }));
  container.querySelector('#cv-toggle-ids')?.addEventListener('click', () => actions.setCanvasOption({ showHoldIds: !state.canvas.showHoldIds }));
  container.querySelector('#cv-toggle-addr')?.addEventListener('click', () =>
    actions.setCanvasOption({ showLedAddresses: !state.canvas.showLedAddresses })
  );
  container.querySelector('#btn-toggle-monitor')?.addEventListener('click', () => actions.toggleMonitor());

  const applyViewBox = () => {
    const z = state.canvas.zoom || 1;
    const vbW = SVG_W / z;
    const vbH = SVG_H / z;
    const vbX = (SVG_W - vbW) / 2 + (state.canvas.panX || 0);
    const vbY = (SVG_H - vbH) / 2 + (state.canvas.panY || 0);
    svgEl.setAttribute('viewBox', `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`);
    const zLbl = container.querySelector('#cv-zoom-label');
    if (zLbl) zLbl.textContent = `${Math.round(z * 100)}%`;
  };
  applyViewBox();

  container.querySelector('#cv-zoom-in')?.addEventListener('click', () => {
    actions.setCanvasOption({ zoom: Math.min(4, (state.canvas.zoom || 1) * 1.2) });
  });
  container.querySelector('#cv-zoom-out')?.addEventListener('click', () => {
    actions.setCanvasOption({ zoom: Math.max(0.5, (state.canvas.zoom || 1) * 0.82) });
  });
  container.querySelector('#cv-zoom-fit')?.addEventListener('click', () => {
    actions.setCanvasOption({ zoom: 1, panX: 0, panY: 0 });
  });

  // Mouse wheel zoom
  stageEl?.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.min(4, Math.max(0.5, (state.canvas.zoom || 1) * factor));
      state.canvas.zoom = nextZoom;
      applyViewBox();
    },
    { passive: false }
  );

  // Interactive Hold Click, Brush Paint, Marquee Drag Selection, Long-Press Actions & Alt/Middle Pan
  wireCanvasInteractions(svgEl, stageEl, state, actions, applyViewBox);

  // Floating tips
  container.querySelector('#tip-next')?.addEventListener('click', () => actions.nextTip());
  container.querySelector('#tip-dismiss')?.addEventListener('click', () => actions.dismissTip());
}

function computeWallTransform(layout) {
  const padX = 76;
  const padY = 48;
  const minY = layout.includeKicker ? -(layout.kickerHeightMm || 305) : 0;
  const worldW = Math.max(500, layout.widthMm);
  const worldH = Math.max(500, layout.heightMm - minY);
  const scale = Math.min((SVG_W - padX * 2) / worldW, (SVG_H - padY * 2) / worldH);
  const drawnW = worldW * scale;
  const drawnH = worldH * scale;
  const ox = (SVG_W - drawnW) / 2;
  const oy = (SVG_H - drawnH) / 2;
  return {
    scale,
    toX: (wx) => ox + wx * scale,
    toY: (wy) => oy + (layout.heightMm - wy) * scale,
    toLen: (l) => l * scale,
    minY
  };
}

/**
 * Resolve displayed hold color strictly from active Transport LED Buffer in simulation/lighting/hardware modes,
 * or edited hold color in Edit mode.
 */
function resolveHoldVisualState(hold, ledBuffer, state, routeSets) {
  const viewMode = state.viewMode;
  const buf = ledBuffer ? ledBuffer.get(hold.ledAddress) : null;
  if (viewMode === 'lighting' || viewMode === 'simulate' || viewMode === 'hardware') {
    if (buf) {
      const hex = rgbToHex(buf.r, buf.g, buf.b);
      const bright = buf.brightness ?? 0;
      const isLit = buf.enabled !== false && bright > 0 && (buf.r > 28 || buf.g > 28 || buf.b > 32);
      return {
        color: hex,
        brightness: bright,
        glowOpacity: isLit ? Math.max(0.2, bright / 100) : 0,
        routeRole: null
      };
    }
  }
  if (viewMode === 'edit' && (state.activeStudioSection === 'route_editor' || state.activeStudioSection === 'route_library') && routeSets) {
    const r = state.activeRoute;
    if (routeSets.startSet.has(hold.id)) {
      return { color: r?.startColor || '#22c55e', brightness: 100, glowOpacity: 0.75, routeRole: 'S' };
    }
    if (routeSets.finishSet.has(hold.id)) {
      return { color: r?.finishColor || '#ef4444', brightness: 100, glowOpacity: 0.75, routeRole: 'F' };
    }
    if (routeSets.selSet.has(hold.id)) {
      return { color: r?.color || '#8b5cf6', brightness: 92, glowOpacity: 0.6, routeRole: 'R' };
    }
  }
  const baseHex = hold.color || '#27272e';
  const isDefault = baseHex.toLowerCase() === '#27272e';
  return {
    color: baseHex,
    brightness: hold.brightness ?? 80,
    glowOpacity: !isDefault && hold.enabled ? 0.5 : 0,
    routeRole: null
  };
}

export function renderWallSvg(svgEl, state, transport) {
  const t0 = performance.now();
  const layout = state.activeLayout;
  const tx = computeWallTransform(layout);
  const selectedSet = new Set(state.selectedHoldIds);
  const ledBuffer = transport.getLedBuffer();
  const isDark = state.theme === 'dark';
  const routeSets = state.activeRoute
    ? {
        selSet: new Set(state.activeRoute.selectedHoldIds || []),
        startSet: new Set(state.activeRoute.startHoldIds || []),
        finishSet: new Set(state.activeRoute.finishHoldIds || [])
      }
    : null;

  const wallFill = isDark ? '#141418' : '#ffffff';
  const wallStroke = isDark ? '#35353f' : '#a1a1aa';
  const gridStroke = isDark ? '#1e1e24' : '#ececf0';
  const seamStroke = isDark ? '#27272f' : '#d4d4dc';
  const labelColor = isDark ? '#a1a1aa' : '#52525b';
  const dimText = isDark ? '#71717a' : '#71717a';

  // Detect duplicate LED addresses for Hardware Mode highlight
  const addrCount = new Map();
  for (const h of layout.holds) {
    addrCount.set(h.ledAddress, (addrCount.get(h.ledAddress) || 0) + 1);
  }

  const parts = [];
  parts.push(`<rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" fill="${isDark ? '#0b0b0d' : '#f4f4f6'}" />`);

  // Main climbing surface
  const wx0 = tx.toX(0);
  const wyTop = tx.toY(layout.heightMm);
  const ww = tx.toLen(layout.widthMm);
  const wh = tx.toLen(layout.heightMm);
  parts.push(`<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${ww.toFixed(1)}" height="${wh.toFixed(1)}" fill="${wallFill}" stroke="${wallStroke}" stroke-width="1.4" />`);

  // Optional Kicker
  if (layout.includeKicker && layout.kickerHeightMm > 0) {
    const kyTop = tx.toY(0);
    const kh = tx.toLen(layout.kickerHeightMm);
    parts.push(`<rect x="${wx0.toFixed(1)}" y="${kyTop.toFixed(1)}" width="${ww.toFixed(1)}" height="${kh.toFixed(1)}" fill="${wallFill}" stroke="${wallStroke}" stroke-width="1.2" stroke-dasharray="5 3" />`);
  }

  // Plywood seams if present
  if (layout.panelLayout) {
    for (const sx of layout.panelLayout.xSeamsMm || []) {
      const px = tx.toX(sx).toFixed(1);
      parts.push(`<line x1="${px}" y1="${wyTop.toFixed(1)}" x2="${px}" y2="${tx.toY(tx.minY).toFixed(1)}" stroke="${seamStroke}" stroke-width="1" stroke-dasharray="4 4" />`);
    }
    for (const sy of layout.panelLayout.ySeamsMm || []) {
      const py = tx.toY(sy).toFixed(1);
      parts.push(`<line x1="${wx0.toFixed(1)}" y1="${py}" x2="${(wx0 + ww).toFixed(1)}" y2="${py}" stroke="${seamStroke}" stroke-width="1" stroke-dasharray="4 4" />`);
    }
  }

  // Hold grid guidelines
  if (state.canvas.showGrid) {
    const rowYs = [...new Set(layout.holds.map((h) => h.y))];
    const colXs = [...new Set(layout.holds.map((h) => h.x))];
    for (const ry of rowYs) {
      const py = tx.toY(ry).toFixed(1);
      parts.push(`<line x1="${wx0.toFixed(1)}" y1="${py}" x2="${(wx0 + ww).toFixed(1)}" y2="${py}" stroke="${gridStroke}" stroke-width="0.7" />`);
    }
    for (const cx of colXs) {
      const px = tx.toX(cx).toFixed(1);
      parts.push(`<line x1="${px}" y1="${wyTop.toFixed(1)}" x2="${px}" y2="${tx.toY(tx.minY).toFixed(1)}" stroke="${gridStroke}" stroke-width="0.7" />`);
    }
  }

  // Wall Header Annotation
  parts.push(
    `<text x="${wx0.toFixed(1)}" y="${(wyTop - 12).toFixed(1)}" fill="${labelColor}" font-size="11" font-family="IBM Plex Mono, monospace">${layout.name.toUpperCase()} · ${layout.widthFt}×${layout.heightFt} FT · ${layout.holds.length} HOLDS · ${state.viewMode.toUpperCase()} MODE</text>`
  );

  // Hold pixel radius scaled proportionally to pitch
  const holdR = Math.max(6.5, Math.min(13.5, tx.toLen((layout.pitchMm || 172.72) * 0.25)));

  // Render every interactive Hold (glow halo + geometric shape + selection + ID/address badge)
  for (const h of layout.holds) {
    const cx = tx.toX(h.x);
    const cy = tx.toY(h.y);
    const vis = resolveHoldVisualState(h, ledBuffer, state, routeSets);
    const isSel = selectedSet.has(h.id);
    const hasConflict = addrCount.get(h.ledAddress) > 1 || h.ledAddress === null || h.ledAddress < 0;
    const hwStroke = state.viewMode === 'hardware' && hasConflict ? '#ef4444' : null;
    const opacity = h.enabled ? 1 : 0.3;

    const strokeCol = hwStroke || (isSel ? '#ffffff' : isDark ? '#3f3f48' : '#71717a');
    const strokeW = isSel ? 2.2 : hwStroke ? 2.0 : 1.0;

    parts.push(`<g class="hold-node ${isSel ? 'is-selected' : ''}" data-hold-id="${h.id}" data-led-addr="${h.ledAddress}" opacity="${opacity}" style="cursor:pointer;">`);

    // LED illumination halo ring (controlled by transport telemetry buffer in Lighting/Simulate/Hardware)
    if (vis.glowOpacity > 0) {
      parts.push(
        buildHoldShapeSvgTag(h.lightShape || 'circle', cx.toFixed(1), cy.toFixed(1), holdR * 1.42, {
          fill: vis.color,
          opacity: (vis.glowOpacity * 0.38).toFixed(2),
          class: 'hold-glow'
        })
      );
    }

    if (vis.routeRole === 'S' || vis.routeRole === 'F') {
      const ringCol = vis.routeRole === 'S' ? '#22c55e' : '#ef4444';
      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(holdR * 1.52).toFixed(1)}" fill="none" stroke="${ringCol}" stroke-width="1.8" />`
      );
      if (vis.routeRole === 'F') {
        parts.push(
          `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(holdR * 1.82).toFixed(1)}" fill="none" stroke="${ringCol}" stroke-width="1.1" stroke-dasharray="3 2" />`
        );
      }
    }

    if (isSel) {
      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(holdR * 1.55).toFixed(1)}" fill="none" stroke="#8b5cf6" stroke-width="1.6" stroke-dasharray="3 2" />`
      );
    }

    // Physical hold body
    parts.push(
      buildHoldShapeSvgTag(h.physicalShape || 'circle', cx.toFixed(1), cy.toFixed(1), holdR, {
        fill: vis.color,
        stroke: strokeCol,
        'stroke-width': strokeW,
        class: 'hold-body'
      })
    );

    if (vis.routeRole === 'S' || vis.routeRole === 'F') {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" fill="#09090b" font-size="${Math.max(7.5, Math.round(holdR * 0.72))}" font-family="IBM Plex Mono, monospace" font-weight="700" pointer-events="none">${vis.routeRole}</text>`
      );
    } else if (state.viewMode === 'hardware' || state.canvas.showLedAddresses) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + 3).toFixed(1)}" text-anchor="middle" fill="${isDark ? '#f4f4f6' : '#09090b'}" font-size="${Math.max(7, Math.round(holdR * 0.68))}" font-family="IBM Plex Mono, monospace" font-weight="600" pointer-events="none">${h.ledAddress}</text>`
      );
    } else if (state.canvas.showHoldIds) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(cy + holdR + 9).toFixed(1)}" text-anchor="middle" fill="${dimText}" font-size="7.5" font-family="IBM Plex Mono, monospace" pointer-events="none">${h.id}</text>`
      );
    }

    parts.push('</g>');
  }

  // Marquee drag box overlay (hidden until dragging)
  parts.push('<rect id="marquee-box" x="0" y="0" width="0" height="0" fill="rgba(124,58,237,0.16)" stroke="#8b5cf6" stroke-width="1.2" stroke-dasharray="4 3" visibility="hidden" />');

  svgEl.innerHTML = parts.join('');
  transport.lastRenderMs = Math.round((performance.now() - t0) * 10) / 10;
}

/**
 * Lightweight in-place LED state updater (avoids full DOM rebuild during 60Hz/20Hz animation frames).
 */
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
      glow.setAttribute('opacity', vis.glowOpacity > 0 ? (vis.glowOpacity * 0.38).toFixed(2) : '0');
    }
  });
}

function wireCanvasInteractions(svgEl, stageEl, state, actions, applyViewBox) {
  const clientToSvg = (clientX, clientY) => {
    const pt = svgEl.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  };

  const lpMenu = stageEl?.querySelector('#hold-longpress-menu');
  const closeLpMenu = () => {
    if (lpMenu) lpMenu.hidden = true;
  };

  let mode = null; // 'marquee' | 'pan' | 'brush'
  let startSvg = { x: 0, y: 0 };
  let downClient = { x: 0, y: 0 };
  let panStart = { x: 0, y: 0, panX: 0, panY: 0 };
  let marqueeMoved = false;
  let brushIds = new Set();
  let longPressTimer = null;
  let longPressTriggered = false;

  const cancelLongPress = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  };

  const showHoldContextActions = (holdId, clientX, clientY) => {
    if (!lpMenu) return;
    const inRoute = state.activeRoute?.selectedHoldIds?.includes(holdId);
    const hold = state.activeLayout.holds.find((h) => h.id === holdId);
    lpMenu.innerHTML = `
      <div style="padding:3px 9px;font-size:10.5px;color:var(--text-muted);" class="mono">Hold #${holdId}</div>
      <button type="button" class="ctx-item" data-lp="toggle-route">${inRoute ? 'Remove from Route' : 'Add to Route'}</button>
      <button type="button" class="ctx-item" data-lp="mark-start">Mark Start Hold</button>
      <button type="button" class="ctx-item" data-lp="mark-finish">Mark Finish Hold</button>
      <button type="button" class="ctx-item" data-lp="select-only">Select Hold</button>
      <button type="button" class="ctx-item" data-lp="toggle-enable">${hold?.enabled ? 'Disable Hold' : 'Enable Hold'}</button>
    `;
    lpMenu.style.left = `${Math.min(clientX, window.innerWidth - 170)}px`;
    lpMenu.style.top = `${Math.min(clientY, window.innerHeight - 180)}px`;
    lpMenu.hidden = false;

    lpMenu.querySelectorAll('[data-lp]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.lp;
        closeLpMenu();
        if (act === 'toggle-route') actions.toggleHoldInRoute(holdId);
        else if (act === 'mark-start') actions.addHoldsToRoute([holdId], 'start');
        else if (act === 'mark-finish') actions.addHoldsToRoute([holdId], 'finish');
        else if (act === 'select-only') actions.selectHolds([holdId]);
        else if (act === 'toggle-enable') {
          actions.selectHolds([holdId]);
          actions.updateSelectedHolds({ enabled: !(hold?.enabled ?? true) });
        }
      });
    });
  };

  svgEl.addEventListener('pointerdown', (e) => {
    closeLpMenu();
    longPressTriggered = false;
    downClient = { x: e.clientX, y: e.clientY };

    const holdGroup = e.target.closest('.hold-node');
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      mode = 'pan';
      panStart = { x: e.clientX, y: e.clientY, panX: state.canvas.panX || 0, panY: state.canvas.panY || 0 };
      svgEl.setPointerCapture(e.pointerId);
      return;
    }

    if (holdGroup && e.button === 0 && state.selectionTool !== 'brush' && state.selectionTool !== 'marquee') {
      const holdId = Number(holdGroup.dataset.holdId);
      longPressTimer = setTimeout(() => {
        longPressTriggered = true;
        showHoldContextActions(holdId, e.clientX, e.clientY);
      }, 420);
    }

    if (state.selectionTool === 'brush' && e.button === 0) {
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

    if (holdGroup && state.selectionTool === 'click') {
      mode = 'hold_click';
      return;
    }

    if (!holdGroup || state.selectionTool === 'marquee') {
      mode = 'marquee';
      marqueeMoved = false;
      startSvg = clientToSvg(e.clientX, e.clientY);
      svgEl.setPointerCapture(e.pointerId);
    }
  });

  svgEl.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - downClient.x, e.clientY - downClient.y) > 5) {
      cancelLongPress();
    }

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
    cancelLongPress();
    if (longPressTriggered) {
      mode = null;
      return;
    }

    if (mode === 'hold_click') {
      const holdGroup = e.target.closest('.hold-node');
      if (holdGroup) {
        const id = Number(holdGroup.dataset.holdId);
        actions.selectHolds([id], { toggle: e.shiftKey || e.ctrlKey || e.metaKey });
      }
    } else if (mode === 'brush') {
      const list = Array.from(brushIds);
      if (list.length) {
        actions.selectHolds(list, { additive: e.shiftKey });
        if (state.activeStudioSection === 'route_editor') {
          actions.addHoldsToRoute(list, 'route');
        }
      }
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

        actions.selectHolds(hits, { additive: e.shiftKey });
      } else {
        actions.clearSelection();
      }
    }
    mode = null;
  });

  svgEl.addEventListener('pointercancel', () => {
    cancelLongPress();
    mode = null;
  });
}
