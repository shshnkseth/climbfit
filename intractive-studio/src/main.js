/**
 * Intractive Studio — Entrypoint with Export Dropdown, Theme Toggle, Toast & 3-Panel Sync.
 * Playback controls live inside the right inspector controls; global wall selector lives at top of left sidebar.
 */

import { StudioTransport } from './engine/transport.js?v=13';
import { SharedPlaybackEngine } from './engine/playback.js?v=13';
import {
  downloadTextFile,
  generateArduinoCode,
  generateCHeaderCode,
  generateHoldCsv,
  generateProjectJson,
  validateAndComputeStats
} from './engine/exporters.js?v=13';
import { createStudioStore } from './state/store.js?v=13';
import { renderExplorer } from './ui/explorer.js?v=13';
import { renderCanvasWorkspace, updateCanvasLedStatesInPlace } from './ui/canvas.js?v=13';
import { renderInspector, updateInspectorPlaybackBar } from './ui/inspector.js?v=13';

const transport = new StudioTransport();
const playback = new SharedPlaybackEngine(transport);
const actions = createStudioStore(transport);

const titleInputEl = document.getElementById('studio-title-input');
const gridEl = document.getElementById('studio-grid');
const explorerEl = document.getElementById('explorer-sidebar');
const canvasWrapEl = document.getElementById('center-canvas-wrap');
const inspectorEl = document.getElementById('inspector-sidebar');
const toastEl = document.getElementById('studio-toast');
const footerLeftEl = document.getElementById('footer-left-status');
const footerRightEl = document.getElementById('footer-right-status');
const themeBtnEl = document.getElementById('hdr-btn-theme');
const exportWrapEl = document.getElementById('hdr-export-wrap');
const exportBtnEl = document.getElementById('hdr-btn-export');
const exportMenuEl = document.getElementById('hdr-export-menu');

export async function startContextualPlayback(state) {
  const sec = state.activeStudioSection;
  if (sec === 'animations' && state.activeAnimation) {
    await playback.startAnimation(state.activeAnimation, state.activeLayout);
  } else if (sec === 'games' || state.viewMode === 'simulate') {
    await playback.startGame(state.activeGame, state.activeLayout);
  } else if (sec === 'route_library' && state.activePatternId && state.patternHoldIds?.length) {
    await playback.previewRoute(
      {
        id: state.activePatternId,
        selectedHoldIds: state.patternHoldIds,
        startHoldIds: [],
        footHoldIds: [],
        finishHoldIds: [],
        color: state.patternColor || '#3b82f6'
      },
      state.activeLayout
    );
  } else if (state.activeRoute) {
    await playback.previewRoute(state.activeRoute, state.activeLayout);
  }
}

function updateHeaderAndStatus(state) {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.title = state.docTitle === 'intractive-studio' ? 'internal/intractive-studio' : `internal/${state.docTitle}`;
  if (themeBtnEl) themeBtnEl.textContent = state.theme === 'dark' ? 'Light' : 'Dark';

  if (titleInputEl) {
    if (document.activeElement !== titleInputEl) titleInputEl.value = state.docTitle;
    titleInputEl.style.width = `${Math.max(10, Math.min(28, (titleInputEl.value || state.docTitle).length + 2))}ch`;
  }

  if (exportMenuEl && exportBtnEl) {
    exportMenuEl.hidden = !state.exportDropdownOpen;
    exportBtnEl.setAttribute('aria-expanded', state.exportDropdownOpen ? 'true' : 'false');
  }

  if (toastEl) {
    if (state.toast?.text) {
      toastEl.hidden = false;
      toastEl.className = `studio-toast studio-toast--${state.toast.type || 'info'}`;
      toastEl.textContent = state.toast.text;
    } else {
      toastEl.hidden = true;
    }
  }

  const l = state.activeLayout;
  const totalLeds = l.totalLeds || l.holds.length * (l.ledsPerHold || 1);
  const pSt = playback.getState();

  if (footerLeftEl) {
    footerLeftEl.textContent = `Wall: ${l.presetKey} (${l.rows}×${l.columns}) · ${l.holds.length} holds · ${totalLeds} LEDs · ${transport.mode.toUpperCase()}`;
  }
  if (footerRightEl) {
    footerRightEl.textContent = `Playback: ${pSt.status.toUpperCase()}${pSt.targetName ? ` (${pSt.targetName})` : ''}`;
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
  renderInspector(inspectorEl, state, actions, transport, playback, startContextualPlayback);

  const newExp = explorerEl.querySelector('.explorer-scroll');
  if (newExp && expScroll) newExp.scrollTop = expScroll;
  const newInsp = inspectorEl.querySelector('.inspector-scroll');
  if (newInsp && inspScroll) newInsp.scrollTop = inspScroll;
}

let renderQueued = false;
transport.subscribe(() => {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    const state = actions.getState();
    updateHeaderAndStatus(state);
    const svgEl = canvasWrapEl.querySelector('#studio-wall-svg');
    updateCanvasLedStatesInPlace(svgEl, state, transport, playback);
    const statusChip = canvasWrapEl.querySelector('#tel-sim-status');
    if (statusChip) {
      const pSt = playback.getState();
      statusChip.textContent = pSt.status.charAt(0).toUpperCase() + pSt.status.slice(1);
    }
  });
});

playback.subscribe(() => {
  const st = actions.getState();
  updateHeaderAndStatus(st);
  updateInspectorPlaybackBar(inspectorEl, st, actions, playback, startContextualPlayback);
});

actions.subscribe(() => fullRender());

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

// Header Export Dropdown
exportBtnEl?.addEventListener('click', (e) => {
  e.stopPropagation();
  actions.setExportDropdownOpen(null);
});

document.addEventListener('click', (e) => {
  if (actions.getState().exportDropdownOpen && exportWrapEl && !exportWrapEl.contains(e.target)) {
    actions.setExportDropdownOpen(false);
  }
});

exportMenuEl?.querySelectorAll('[data-hdr-exp]').forEach((item) => {
  item.addEventListener('click', async () => {
    const mode = item.dataset.hdrExp;
    actions.setExportDropdownOpen(false);
    const state = actions.getState();
    const report = validateAndComputeStats(state.activeLayout, state.hardware);
    const slug = state.docTitle || 'intractive-studio';

    if (mode === 'ino') {
      downloadTextFile(generateArduinoCode(state, report), `${slug}.ino`, 'text/plain;charset=utf-8');
      actions.notifyToast(`Downloaded ${slug}.ino`, 'success');
    } else if (mode === 'h') {
      downloadTextFile(generateCHeaderCode(state, report), 'led_map.h', 'text/plain;charset=utf-8');
      actions.notifyToast('Downloaded led_map.h', 'success');
    } else if (mode === 'json') {
      downloadTextFile(generateProjectJson(state, report), `${slug}.json`, 'application/json');
      actions.notifyToast(`Downloaded ${slug}.json`, 'success');
    } else if (mode === 'csv') {
      downloadTextFile(generateHoldCsv(state.activeLayout), `${slug}-led-map.csv`, 'text/csv;charset=utf-8');
      actions.notifyToast('Downloaded LED Map CSV', 'success');
    } else if (mode === 'copy') {
      try {
        await navigator.clipboard.writeText(generateArduinoCode(state, report));
        actions.notifyToast('Copied Arduino code', 'success');
      } catch {
        actions.notifyToast('Clipboard unavailable', 'error');
      }
    } else if (mode === 'hardware') {
      actions.openSection('hardware');
    }
  });
});

document.addEventListener('keydown', (e) => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  const inField = tag === 'input' || tag === 'textarea' || tag === 'select';

  if (e.key === 'Escape') {
    if (actions.getState().exportDropdownOpen) actions.setExportDropdownOpen(false);
    else actions.clearSelection();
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
  if (e.key === ' ' && !inField) {
    e.preventDefault();
    const ps = playback.getState();
    if (ps.status === 'playing') playback.pause();
    else if (ps.status === 'paused') playback.resume();
    else startContextualPlayback(actions.getState());
  }
});

(async function boot() {
  const st = actions.getState();
  await transport.syncLayoutToController(st.activeLayout, st.hardware);
  fullRender();
})();
