/**
 * Intractive Studio — Entrypoint with Unified Top Playback State Machine, Toast & 3-Panel Sync.
 */

import { StudioTransport } from './engine/transport.js?v=9';
import { SharedPlaybackEngine } from './engine/playback.js?v=9';
import { createStudioStore } from './state/store.js?v=9';
import { renderExplorer } from './ui/explorer.js?v=9';
import { renderCanvasWorkspace, updateCanvasLedStatesInPlace } from './ui/canvas.js?v=9';
import { renderInspector } from './ui/inspector.js?v=9';
import { ICONS } from './ui/icons.js?v=9';

const transport = new StudioTransport();
const playback = new SharedPlaybackEngine(transport);
const actions = createStudioStore(transport);

const titleInputEl = document.getElementById('studio-title-input');
const gridEl = document.getElementById('studio-grid');
const explorerEl = document.getElementById('explorer-sidebar');
const canvasWrapEl = document.getElementById('center-canvas-wrap');
const inspectorEl = document.getElementById('inspector-sidebar');
const hdrWallSizeEl = document.getElementById('hdr-wall-size');
const topPlaybackEl = document.getElementById('top-playback-bar');
const toastEl = document.getElementById('studio-toast');
const footerLeftEl = document.getElementById('footer-left-status');
const footerRightEl = document.getElementById('footer-right-status');
const themeBtnEl = document.getElementById('hdr-btn-theme');

async function startContextualPlayback(state) {
  const sec = state.activeStudioSection;
  if (sec === 'animations' && state.activeAnimation) {
    await playback.startAnimation(state.activeAnimation, state.activeLayout);
  } else if (sec === 'games' || state.viewMode === 'simulate') {
    await playback.startGame(state.activeGame, state.activeLayout);
  } else if (state.activeRoute) {
    await playback.previewRoute(state.activeRoute, state.activeLayout);
  }
}

function renderTopPlaybackBar(state) {
  if (!topPlaybackEl) return;
  const pSt = playback.getState();
  const s = pSt.status;

  let html = '';
  if (s === 'playing') {
    html = `
      <button type="button" id="top-pb-pause" class="btn btn--primary btn--sm" title="Pause">${ICONS.pause()} <span>Pause</span></button>
      <button type="button" id="top-pb-stop" class="btn btn--header btn--sm" title="Stop">${ICONS.stop()} <span>Stop</span></button>
    `;
  } else if (s === 'paused') {
    html = `
      <button type="button" id="top-pb-resume" class="btn btn--primary btn--sm" title="Resume">${ICONS.play()} <span>Resume</span></button>
      <button type="button" id="top-pb-restart" class="btn btn--header btn--sm" title="Restart">${ICONS.restart()} <span>Restart</span></button>
      <button type="button" id="top-pb-stop" class="btn btn--header btn--sm" title="Stop">${ICONS.stop()}</button>
    `;
  } else if (s === 'completed') {
    html = `
      <button type="button" id="top-pb-restart" class="btn btn--primary btn--sm" title="Play again">${ICONS.restart()} <span>Play Again</span></button>
      <button type="button" id="top-pb-stop" class="btn btn--header btn--sm" title="Reset">${ICONS.stop()}</button>
    `;
  } else if (s === 'error') {
    html = `
      <button type="button" id="top-pb-restart" class="btn btn--primary btn--sm" title="${pSt.errorMessage || 'Retry'}">Retry</button>
    `;
  } else {
    html = `
      <button type="button" id="top-pb-play" class="btn btn--primary btn--sm" title="Play active route, animation, or game">${ICONS.play()} <span>Play</span></button>
    `;
  }

  topPlaybackEl.innerHTML = html;

  topPlaybackEl.querySelector('#top-pb-play')?.addEventListener('click', () => startContextualPlayback(actions.getState()));
  topPlaybackEl.querySelector('#top-pb-pause')?.addEventListener('click', () => playback.pause());
  topPlaybackEl.querySelector('#top-pb-resume')?.addEventListener('click', () => playback.resume());
  topPlaybackEl.querySelector('#top-pb-restart')?.addEventListener('click', () => {
    if (playback.getState().activeTarget) playback.restart();
    else startContextualPlayback(actions.getState());
  });
  topPlaybackEl.querySelector('#top-pb-stop')?.addEventListener('click', () => playback.stop(false));
}

function renderGlobalWallSelector(state) {
  if (!hdrWallSizeEl) return;
  const gc = state.gridConfig || {};
  const activeKey = gc.presetKey || 'M';
  const layout = state.activeLayout;
  const showCustomPop = Boolean(state.customWallPopoverOpen);

  hdrWallSizeEl.innerHTML = `
    <span class="hdr-wall-label">Wall</span>
    <div class="env-switch" role="group" aria-label="Wall size preset">
      ${['S', 'M', 'L', 'CUSTOM']
        .map(
          (key) => `
            <button
              type="button"
              class="env-btn ${activeKey === key ? 'is-active' : ''}"
              data-global-wall="${key}"
              title="${key === 'CUSTOM' ? 'Custom wall dimensions & grid' : `Switch to ${key} wall`}"
            >${key === 'CUSTOM' ? 'Custom' : key}</button>
          `
        )
        .join('')}
    </div>
    <span class="hdr-wall-dims mono" title="Active wall grid">${layout.rows}×${layout.columns}</span>
    ${
      showCustomPop
        ? `
          <div class="wall-custom-popover" role="dialog" aria-label="Custom wall dimensions">
            <div class="field-grid-2">
              <div class="field"><label for="hdr-cg-w">W (ft)</label><input id="hdr-cg-w" type="number" class="input input--mono" min="4" max="32" value="${gc.widthFt || 12}" /></div>
              <div class="field"><label for="hdr-cg-h">H (ft)</label><input id="hdr-cg-h" type="number" class="input input--mono" min="6" max="20" value="${gc.heightFt || 12}" /></div>
            </div>
            <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
              <button type="button" class="unit-btn ${gc.gridMode !== 'custom' ? 'is-active' : ''}" data-hdr-grid-mode="auto">Auto Grid</button>
              <button type="button" class="unit-btn ${gc.gridMode === 'custom' ? 'is-active' : ''}" data-hdr-grid-mode="custom">Custom R×C</button>
            </div>
            ${
              gc.gridMode === 'custom'
                ? `
                  <div class="field-grid-2">
                    <div class="field"><label for="hdr-cg-rows">Rows</label><input id="hdr-cg-rows" type="number" class="input input--mono" min="2" max="40" value="${gc.customGridRows || 19}" /></div>
                    <div class="field"><label for="hdr-cg-cols">Cols</label><input id="hdr-cg-cols" type="number" class="input input--mono" min="2" max="48" value="${gc.customGridCols || 20}" /></div>
                  </div>
                `
                : ''
            }
            <div class="field-grid-2">
              <button type="button" id="hdr-cg-apply" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">Apply</button>
              <button type="button" id="hdr-cg-close" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">Close</button>
            </div>
          </div>
        `
        : ''
    }
  `;

  hdrWallSizeEl.querySelectorAll('[data-global-wall]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const presetKey = btn.dataset.globalWall;
      if (presetKey === 'CUSTOM') {
        actions.setGlobalGridConfig({ presetKey: 'CUSTOM' });
        actions.setCustomWallPopover(true);
      } else {
        actions.setCustomWallPopover(false);
        actions.setGlobalGridConfig({ presetKey });
      }
    });
  });

  hdrWallSizeEl.querySelectorAll('[data-hdr-grid-mode]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setGlobalGridConfig({ gridMode: btn.dataset.hdrGridMode }));
  });

  hdrWallSizeEl.querySelector('#hdr-cg-apply')?.addEventListener('click', () => {
    const widthFt = Number(hdrWallSizeEl.querySelector('#hdr-cg-w')?.value || gc.widthFt);
    const heightFt = Number(hdrWallSizeEl.querySelector('#hdr-cg-h')?.value || gc.heightFt);
    const customGridRows = Number(hdrWallSizeEl.querySelector('#hdr-cg-rows')?.value || gc.customGridRows);
    const customGridCols = Number(hdrWallSizeEl.querySelector('#hdr-cg-cols')?.value || gc.customGridCols);
    actions.setGlobalGridConfig({ presetKey: 'CUSTOM', widthFt, heightFt, customGridRows, customGridCols });
    actions.setCustomWallPopover(false);
  });

  hdrWallSizeEl.querySelector('#hdr-cg-close')?.addEventListener('click', () => {
    actions.setCustomWallPopover(false);
  });
}

function updateHeaderAndStatus(state) {
  document.documentElement.setAttribute('data-theme', state.theme);
  document.title = state.docTitle === 'intractive-studio' ? 'internal/intractive-studio' : `internal/${state.docTitle}`;
  if (themeBtnEl) themeBtnEl.textContent = state.theme === 'dark' ? 'Light' : 'Dark';

  if (titleInputEl) {
    if (document.activeElement !== titleInputEl) titleInputEl.value = state.docTitle;
    titleInputEl.style.width = `${Math.max(10, Math.min(28, (titleInputEl.value || state.docTitle).length + 2))}ch`;
  }

  renderGlobalWallSelector(state);
  renderTopPlaybackBar(state);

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
    updateCanvasLedStatesInPlace(svgEl, state, transport, playback);
    const statusChip = canvasWrapEl.querySelector('#tel-sim-status');
    if (statusChip) {
      const pSt = playback.getState();
      statusChip.textContent = pSt.status.charAt(0).toUpperCase() + pSt.status.slice(1);
    }
  });
});

playback.subscribe(() => {
  updateHeaderAndStatus(actions.getState());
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
document.getElementById('hdr-btn-export')?.addEventListener('click', () => actions.openSection('export'));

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
