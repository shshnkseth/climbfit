/**
 * Intractive Studio — Entrypoint.
 */

import { StudioTransport } from './engine/transport.js?v=6';
import { SharedPlaybackEngine } from './engine/playback.js?v=6';
import { createStudioStore } from './state/store.js?v=6';
import { renderExplorer } from './ui/explorer.js?v=6';
import { renderCanvasWorkspace, updateCanvasLedStatesInPlace } from './ui/canvas.js?v=6';
import { renderInspector } from './ui/inspector.js?v=6';

const transport = new StudioTransport();
const playback = new SharedPlaybackEngine(transport);
const actions = createStudioStore(transport);

const titleInputEl = document.getElementById('studio-title-input');
const gridEl = document.getElementById('studio-grid');
const explorerEl = document.getElementById('explorer-sidebar');
const canvasWrapEl = document.getElementById('center-canvas-wrap');
const inspectorEl = document.getElementById('inspector-sidebar');
const hdrGridBadgeEl = document.getElementById('hdr-grid-badge');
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

  const l = state.activeLayout;
  const totalLeds = l.totalLeds || l.holds.length * (l.ledsPerHold || 1);
  if (hdrGridBadgeEl) {
    hdrGridBadgeEl.textContent = `${l.presetKey} · ${totalLeds} LEDs`;
  }

  if (footerLeftEl) {
    footerLeftEl.textContent = `Wall: ${l.presetKey} (${l.rows}×${l.columns}) · ${l.holds.length} holds · ${totalLeds} LEDs`;
  }
  if (footerRightEl) {
    footerRightEl.textContent =
      state.viewMode === 'simulate'
        ? `Game: ${state.activeGame?.name || ''}`
        : state.viewMode === 'animations'
          ? `Animation: ${state.activeAnimation?.name || ''}`
          : `Route: ${state.activeRoute?.name || ''}`;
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
    updateCanvasLedStatesInPlace(svgEl, state, transport);
    const statusChip = canvasWrapEl.querySelector('#tel-sim-status');
    if (statusChip) {
      const pSt = playback.getState();
      statusChip.textContent =
        pSt.status === 'playing'
          ? `Playing ${pSt.targetName}`
          : pSt.status === 'paused'
            ? `Paused`
            : 'Ready';
    }
  });
});

playback.subscribe((pState) => {
  const badge = canvasWrapEl.querySelector('.playback-badge');
  if (badge) {
    badge.textContent = `${pState.targetName}${pState.gameStatusLabel ? ` · ${pState.gameStatusLabel}` : ''}`;
  } else {
    renderCanvasWorkspace(canvasWrapEl, actions.getState(), actions, transport, playback);
  }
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
document.getElementById('hdr-btn-export')?.addEventListener('click', () => actions.setViewMode('export'));

document.querySelectorAll('[data-view-mode]').forEach((b) => {
  b.addEventListener('click', () => actions.setViewMode(b.dataset.viewMode));
});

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
  if (e.key === ' ' && !inField) {
    e.preventDefault();
    const ps = playback.getState();
    const st = actions.getState();
    if (ps.status === 'playing') playback.pause();
    else if (ps.status === 'paused') playback.resume();
    else if (st.viewMode === 'animations' && st.activeAnimation) playback.startAnimation(st.activeAnimation, st.activeLayout);
    else if (st.viewMode === 'simulate' && st.activeGame) playback.startGame(st.activeGame, st.activeLayout);
    else if (st.activeRoute) playback.previewRoute(st.activeRoute, st.activeLayout);
  }
});

(async function boot() {
  const st = actions.getState();
  await transport.syncLayoutToController(st.activeLayout, st.hardware);
  fullRender();
})();
