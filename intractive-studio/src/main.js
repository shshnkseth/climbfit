/**
 * Intractive Studio — Entrypoint wiring Transport, Shared Playback, State Store & 3-Panel UI.
 */

import { StudioTransport } from './engine/transport.js?v=3';
import { SharedPlaybackEngine } from './engine/playback.js?v=3';
import { validateAndComputeStats } from './engine/exporters.js?v=3';
import { createStudioStore } from './state/store.js?v=3';
import { renderExplorer } from './ui/explorer.js?v=3';
import { renderCanvasWorkspace, updateCanvasLedStatesInPlace } from './ui/canvas.js?v=3';
import { renderInspector } from './ui/inspector.js?v=3';
import { renderDeviceMonitor } from './ui/monitor.js?v=3';

const transport = new StudioTransport();
const playback = new SharedPlaybackEngine(transport);
const actions = createStudioStore(transport);

const titleInputEl = document.getElementById('studio-title-input');
const gridEl = document.getElementById('studio-grid');
const explorerEl = document.getElementById('explorer-sidebar');
const canvasWrapEl = document.getElementById('center-canvas-wrap');
const monitorEl = document.getElementById('device-monitor-panel');
const inspectorEl = document.getElementById('inspector-sidebar');
const statusPillEl = document.getElementById('controller-status-pill');
const statusTextEl = document.getElementById('controller-status-text');
const footerLeftEl = document.getElementById('footer-left-status');
const footerRightEl = document.getElementById('footer-right-status');
const themeBtnEl = document.getElementById('hdr-btn-theme');

function updateHeaderAndStatus(state) {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.title = state.docTitle === 'intractive-studio' ? 'internal/intractive-studio' : `internal/${state.docTitle}`;
  if (themeBtnEl) themeBtnEl.textContent = state.theme === 'dark' ? 'Light' : 'Dark';

  if (titleInputEl) {
    if (document.activeElement !== titleInputEl) titleInputEl.value = state.docTitle;
    titleInputEl.style.width = `${Math.max(10, Math.min(28, (titleInputEl.value || state.docTitle).length + 2))}ch`;
  }

  document.querySelectorAll('[data-view-mode]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.viewMode === state.viewMode);
  });

  document.querySelectorAll('[data-env-mode]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.envMode === transport.mode);
  });

  if (statusPillEl && statusTextEl) {
    const vSnap = transport.virtualEsp.getStatusSnapshot();
    if (transport.mode === 'simulation') {
      statusPillEl.className = `ctrl-pill ${vSnap.connected ? 'ctrl-pill--sim' : 'ctrl-pill--err'} mono`;
      statusTextEl.textContent = vSnap.connected ? `SIM: ${vSnap.controllerId}` : 'SIM: DISCONNECTED';
    } else {
      statusPillEl.className = `ctrl-pill ${transport.hardwareConnected ? 'ctrl-pill--hw' : 'ctrl-pill--err'} mono`;
      statusTextEl.textContent = transport.hardwareConnected ? `HW: ONLINE` : 'HW: OFFLINE';
    }
  }

  const report = validateAndComputeStats(state.activeLayout, state.hardware, state.animations, state.games);
  if (footerLeftEl) {
    footerLeftEl.textContent = `${state.activeLayout.name} · ${report.stats.totalHolds} holds · ${report.stats.totalLeds} LEDs · ${transport.mode.toUpperCase()}`;
  }
  if (footerRightEl) {
    footerRightEl.textContent = report.canGenerateArduino ? 'Arduino Compatible · 0 Errors' : 'Hardware Check Warnings/Errors';
    footerRightEl.style.color = report.canGenerateArduino ? 'var(--success)' : 'var(--danger)';
  }
}

function fullRender() {
  const state = actions.getState();
  updateHeaderAndStatus(state);

  if (gridEl) {
    gridEl.classList.toggle('is-left-collapsed', state.leftSidebarCollapsed);
  }

  const expScroll = explorerEl.querySelector('.explorer-scroll')?.scrollTop || 0;
  const inspScroll = inspectorEl.querySelector('.inspector-scroll')?.scrollTop || 0;

  renderExplorer(explorerEl, state, actions, playback);
  renderCanvasWorkspace(canvasWrapEl, state, actions, transport, playback);
  renderInspector(inspectorEl, state, actions, transport, playback);
  renderDeviceMonitor(monitorEl, state, actions, transport);

  const newExp = explorerEl.querySelector('.explorer-scroll');
  if (newExp && expScroll) newExp.scrollTop = expScroll;
  const newInsp = inspectorEl.querySelector('.inspector-scroll');
  if (newInsp && inspScroll) newInsp.scrollTop = inspScroll;
}

// Fast incremental UI sync when transport updates LED buffer or telemetry (avoids rebuilding inspector while typing/dragging)
let renderQueued = false;
transport.subscribe(() => {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    const state = actions.getState();
    updateHeaderAndStatus(state);
    const svgEl = canvasWrapEl.querySelector('#studio-wall-svg');
    updateCanvasLedStatesInPlace(svgEl, state, transport);
    if (state.monitorOpen) {
      renderDeviceMonitor(monitorEl, state, actions, transport);
    }
  });
});

playback.subscribe((pState) => {
  const badge = canvasWrapEl.querySelector('.playback-badge');
  if (badge) {
    badge.textContent = `${pState.targetName}${pState.gameStatusLabel ? ` · ${pState.gameStatusLabel}` : ''} · ${pState.stepIndex + 1}/${pState.totalSteps}`;
  } else {
    const state = actions.getState();
    renderCanvasWorkspace(canvasWrapEl, state, actions, transport, playback);
  }
});

actions.subscribe(() => fullRender());

// Header interactions
if (titleInputEl) {
  titleInputEl.addEventListener('input', () => {
    titleInputEl.style.width = `${Math.max(10, Math.min(28, titleInputEl.value.length + 2))}ch`;
  });
  titleInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      titleInputEl.blur();
    }
  });
  titleInputEl.addEventListener('blur', () => {
    actions.setDocTitle(titleInputEl.value);
  });
}

document.getElementById('btn-toggle-left')?.addEventListener('click', () => actions.toggleLeftSidebar());
document.getElementById('hdr-btn-theme')?.addEventListener('click', () => actions.toggleTheme());
document.getElementById('hdr-btn-export')?.addEventListener('click', () => {
  actions.clearSelection();
  actions.selectExplorerItem('studio', 'export');
});

document.querySelectorAll('[data-view-mode]').forEach((b) => {
  b.addEventListener('click', () => actions.setViewMode(b.dataset.viewMode));
});

document.querySelectorAll('[data-env-mode]').forEach((b) => {
  b.addEventListener('click', async () => {
    transport.setMode(b.dataset.envMode);
    await transport.syncLayoutToController(actions.getState().activeLayout, actions.getState().hardware);
    fullRender();
  });
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  const inField = tag === 'input' || tag === 'textarea' || tag === 'select';

  if (e.key === 'Escape') {
    actions.clearSelection();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inField) {
    e.preventDefault();
    actions.undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inField) {
    e.preventDefault();
    actions.redo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !inField) {
    e.preventDefault();
    actions.selectAllHolds();
    return;
  }
  if (e.key === ' ' && !inField) {
    e.preventDefault();
    const ps = playback.getState();
    const st = actions.getState();
    if (ps.status === 'playing') playback.pause();
    else if (ps.status === 'paused') playback.resume();
    else if (st.viewMode === 'simulate' || st.activeStudioSection === 'games') {
      const linkedRoute = st.routes?.find((r) => r.id === st.activeGame?.linkedRouteId) || null;
      playback.startGame(st.activeGame, st.activeLayout, { linkedRoute });
    } else {
      playback.startAnimation(st.activeAnimation, st.activeLayout, { loop: st.activeAnimation.loop });
    }
  }
});

// Initialize controller state and render
(async function boot() {
  const st = actions.getState();
  await transport.syncLayoutToController(st.activeLayout, st.hardware);
  fullRender();
})();
