/**
 * Right Contextual Inspector — Tablet & 10-Year-Old Friendly:
 *  - Select-First Hold Editing: Select hold(s) on wall -> choose Role Color, Custom Color, or Clear Color
 *  - Clear Save / Undo / Redo / Edit / Duplicate / Delete toolbar on Routes & Animations
 *  - Custom Wall CRUD Editor (Name, Width, Height, Rows × Cols, Apply, Delete)
 *  - 5 Preset Games ONLY (Snake Race, Memory Trail, Catch Butterfly, Lava Islands, Meteor Storm)
 *  - LIGHTSYNC-style Adaptive RGB Effect Controls
 */

import {
  ANIMATION_DIRECTIONS,
  ANIMATION_TYPES,
  CONTROLLER_PROFILES,
  HOLD_ROLE_PRESETS,
  LED_CHIPSETS,
  PALETTE_16
} from '../engine/constants.js?v=14';
import {
  downloadTextFile,
  generateArduinoCode,
  generateCHeaderCode,
  generateHoldCsv,
  generateProjectJson,
  validateAndComputeStats
} from '../engine/exporters.js?v=14';
import { PATTERN_CATALOG, ROUTE_TEMPLATES, KILTER_CLASSIC_ROUTES } from '../engine/patterns.js?v=14';
import { ICONS } from './icons.js?v=14';

function render16SwatchPicker(attrName, activeHex) {
  return `
    <div class="palette-16-grid palette-16-grid--panel">
      ${PALETTE_16.map(
        (hex) => `
          <button
            type="button"
            class="swatch-16 ${(activeHex || '').toLowerCase() === hex.toLowerCase() ? 'is-selected' : ''}"
            style="background:${hex};"
            data-${attrName}="${hex}"
            title="Select color ${hex}"
            aria-label="Color ${hex}"
          ></button>
        `
      ).join('')}
    </div>
  `;
}

function buildPlaybackButtonsHtml(playback) {
  const pSt = playback.getState();
  const s = pSt.status;
  if (s === 'playing') {
    return `
      <div class="field-grid-2">
        <button type="button" id="insp-pb-pause" class="btn btn--primary touch-btn" style="justify-content:center;">${ICONS.pause()} <span>Pause</span></button>
        <button type="button" id="insp-pb-stop" class="btn btn--ghost touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Stop</span></button>
      </div>
    `;
  }
  if (s === 'paused') {
    return `
      <div class="field-grid-3">
        <button type="button" id="insp-pb-resume" class="btn btn--primary touch-btn" style="justify-content:center;">${ICONS.play()} <span>Resume</span></button>
        <button type="button" id="insp-pb-restart" class="btn btn--ghost touch-btn" style="justify-content:center;">${ICONS.restart()} <span>Restart</span></button>
        <button type="button" id="insp-pb-stop" class="btn btn--ghost touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Stop</span></button>
      </div>
    `;
  }
  if (s === 'completed') {
    return `
      <div class="field-grid-2">
        <button type="button" id="insp-pb-restart" class="btn btn--primary touch-btn" style="justify-content:center;">${ICONS.restart()} <span>Play Again</span></button>
        <button type="button" id="insp-pb-stop" class="btn btn--ghost touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Reset</span></button>
      </div>
    `;
  }
  if (s === 'error') {
    return `
      <button type="button" id="insp-pb-restart" class="btn btn--primary touch-btn" style="width:100%;justify-content:center;" title="${pSt.errorMessage || 'Retry'}">Retry</button>
    `;
  }
  return `
    <div class="field-grid-2">
      <button type="button" id="insp-pb-play" class="btn btn--primary touch-btn" style="justify-content:center;">${ICONS.play()} <span>Play</span></button>
      <button type="button" id="insp-pb-stop" class="btn btn--ghost touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Stop</span></button>
    </div>
  `;
}

function wirePlaybackBarEvents(root, actions, playback, startContextualFn) {
  const bar = root.querySelector('#insp-playback-bar');
  if (!bar) return;
  const triggerPlay = () => {
    if (startContextualFn) startContextualFn(actions.getState());
  };
  bar.querySelector('#insp-pb-play')?.addEventListener('click', triggerPlay);
  bar.querySelector('#insp-pb-pause')?.addEventListener('click', () => playback.pause());
  bar.querySelector('#insp-pb-resume')?.addEventListener('click', () => playback.resume());
  bar.querySelector('#insp-pb-restart')?.addEventListener('click', () => {
    if (playback.getState().activeTarget) playback.restart();
    else triggerPlay();
  });
  bar.querySelector('#insp-pb-stop')?.addEventListener('click', () => playback.stop(false));
}

export function updateInspectorPlaybackBar(container, state, actions, playback, startContextualFn) {
  const bar = container?.querySelector('#insp-playback-bar');
  if (!bar) return;
  const status = playback.getState().status;
  if (bar.dataset.renderedStatus === status) return;
  bar.dataset.renderedStatus = status;
  bar.innerHTML = buildPlaybackButtonsHtml(playback);
  wirePlaybackBarEvents(container, actions, playback, startContextualFn);
}

export function renderInspector(container, state, actions, transport, playback, startContextualFn = null) {
  const { activeLayout, selectedHoldIds, hardware } = state;
  const validationReport = validateAndComputeStats(activeLayout, hardware);
  const selectedHolds = activeLayout.holds.filter((h) => selectedHoldIds.includes(h.id));
  const sec = state.activeStudioSection;

  let bodyHtml = '';
  if (selectedHolds.length > 0 && sec !== 'export' && sec !== 'hardware' && sec !== 'route_library' && sec !== 'custom_wall') {
    bodyHtml = renderSelectionInspector(selectedHolds, state);
  } else {
    bodyHtml = renderSectionInspector(state, validationReport, transport, playback);
  }

  container.innerHTML = `<div class="inspector-scroll">${bodyHtml}</div>`;
  wireInspectorEvents(container, state, actions, transport, playback, validationReport, selectedHolds, startContextualFn);
}

// 1. SELECT-FIRST MENTAL MODEL: User selected hold(s) on wall -> Now show colors & actions
function renderSelectionInspector(holds, state) {
  const single = holds.length === 1;
  const h = holds[0];
  const sec = state.activeStudioSection;

  if (sec === 'games' && state.activeGame) {
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${single ? `Hold #${h.id}` : `${holds.length} Holds Selected`}</div>
          <div class="insp-sub">For "${state.activeGame.name}"</div>
        </div>
        <button type="button" class="btn btn--ghost touch-btn" id="insp-clear-sel">Done</button>
      </div>
      <div class="insp-section">
        <button type="button" class="btn btn--primary touch-btn" id="insp-gm-assign" style="width:100%;justify-content:center;">Use Selected Holds in Game</button>
        ${
          state.activeGame.selectedHolds?.length
            ? `<button type="button" class="btn btn--ghost touch-btn" id="insp-gm-clear" style="width:100%;justify-content:center;">Reset to Whole Wall</button>`
            : ''
        }
      </div>
    `;
  }

  if (sec === 'animations' && state.activeAnimation) {
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${single ? `Hold #${h.id}` : `${holds.length} Holds Selected`}</div>
          <div class="insp-sub">Zone for "${state.activeAnimation.name}"</div>
        </div>
        <button type="button" class="btn btn--ghost touch-btn" id="insp-clear-sel">Done</button>
      </div>
      <div class="insp-section">
        <button type="button" class="btn btn--primary touch-btn" id="insp-anim-zone" style="width:100%;justify-content:center;">Animate Only Selected</button>
        ${
          state.activeAnimation.targetHolds?.length
            ? `<button type="button" class="btn btn--ghost touch-btn" id="insp-anim-clear-zone" style="width:100%;justify-content:center;">Animate Whole Wall</button>`
            : ''
        }
      </div>
    `;
  }

  // Default Route Hold Selection: Show Colors & Remove right away!
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${single ? `Hold #${h.id} Picked` : `${holds.length} Holds Picked`}</div>
        <div class="insp-sub mono">${single ? `Row ${h.row} · Col ${h.col}` : 'Choose a color below'}</div>
      </div>
      <button type="button" class="btn btn--ghost touch-btn" id="insp-clear-sel">Done</button>
    </div>

    <div class="insp-section">
      <div class="field-grid-2">
        <button id="qa-undo" type="button" class="btn btn--ghost touch-btn" ${state.canUndo ? '' : 'disabled'} style="justify-content:center;">${ICONS.undo()} Undo</button>
        <button id="qa-redo" type="button" class="btn btn--ghost touch-btn" ${state.canRedo ? '' : 'disabled'} style="justify-content:center;">${ICONS.redo()} Redo</button>
      </div>
    </div>

    ${
      state.activeRoute
        ? `
          <div class="insp-section">
            <div class="cfg-head"><span class="cfg-title">Set Hold Type in "${state.activeRoute.name}"</span></div>
            <div class="field-grid-2">
              ${HOLD_ROLE_PRESETS.map(
                (rp) => `
                  <button type="button" class="role-pill touch-btn" data-sel-role="${rp.id}">
                    <span class="role-dot" style="background:${rp.color};"></span>
                    <span>${rp.label}</span>
                  </button>
                `
              ).join('')}
            </div>
            <button type="button" class="btn btn--danger-ghost touch-btn" id="insp-rt-rem" style="width:100%;justify-content:center;">Remove Hold Color</button>
          </div>
        `
        : ''
    }

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">Or Pick Any Color</span></div>
      ${render16SwatchPicker(
        'sel-color-16',
        state.activeRoute?.holdColors?.[h.id] ||
          (state.activeRoute?.startHoldIds?.includes(h.id)
            ? state.activeRoute.startColor
            : state.activeRoute?.finishHoldIds?.includes(h.id)
              ? state.activeRoute.finishColor
              : state.activeRoute?.footHoldIds?.includes(h.id)
                ? state.activeRoute.footColor
                : state.activeRoute?.selectedHoldIds?.includes(h.id)
                  ? state.activeRoute.color
                  : h.color)
      )}
    </div>
  `;
}

function renderSectionInspector(state, validationReport, transport, playback) {
  const sec = state.activeStudioSection;
  const { activeLayout, activeRoute, activeGame, activeAnimation, hardware, gridConfig } = state;

  // Custom Wall CRUD Editor
  if (sec === 'custom_wall') {
    const cw = state.customWalls.find((w) => w.id === state.activeCustomWallId) || state.customWalls[0];
    if (!cw) {
      return `
        <div class="insp-header">
          <div>
            <div class="insp-title">Custom Walls</div>
            <div class="insp-sub">Create your own custom wall size</div>
          </div>
        </div>
        <div class="insp-section">
          <button type="button" id="cw-create-btn" class="btn btn--primary touch-btn" style="width:100%;justify-content:center;">New Custom Wall</button>
        </div>
      `;
    }
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${cw.name}</div>
          <div class="insp-sub">${cw.customGridRows}×${cw.customGridCols} · ${activeLayout.holds.length} holds</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Wall Size &amp; Grid</span></div>
        <div class="field">
          <label for="cw-name">Wall Name</label>
          <input id="cw-name" type="text" class="input" value="${cw.name}" />
        </div>
        <div class="field-grid-2">
          <div class="field"><label for="cw-w">Width (ft)</label><input id="cw-w" type="number" class="input input--mono" min="4" max="32" value="${cw.widthFt}" /></div>
          <div class="field"><label for="cw-h">Height (ft)</label><input id="cw-h" type="number" class="input input--mono" min="6" max="20" value="${cw.heightFt}" /></div>
        </div>
        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
          <button type="button" class="unit-btn touch-btn ${cw.gridMode !== 'custom' ? 'is-active' : ''}" data-cw-mode="auto">Auto Grid</button>
          <button type="button" class="unit-btn touch-btn ${cw.gridMode === 'custom' ? 'is-active' : ''}" data-cw-mode="custom">Custom R×C</button>
        </div>
        ${
          cw.gridMode === 'custom'
            ? `
              <div class="field-grid-2">
                <div class="field"><label for="cw-rows">Rows</label><input id="cw-rows" type="number" class="input input--mono" min="2" max="40" value="${cw.customGridRows}" /></div>
                <div class="field"><label for="cw-cols">Columns</label><input id="cw-cols" type="number" class="input input--mono" min="2" max="48" value="${cw.customGridCols}" /></div>
              </div>
            `
            : ''
        }
        <button type="button" id="cw-save-btn" class="btn btn--primary touch-btn" style="width:100%;justify-content:center;">Save &amp; Apply Wall</button>
        <button type="button" id="cw-del-btn" class="btn btn--danger-ghost touch-btn" style="width:100%;justify-content:center;">Delete Custom Wall</button>
      </div>
    `;
  }

  if (sec === 'route_library') {
    const cat = state.patternCategory || 'alphabets';
    const pats = PATTERN_CATALOG.filter((p) => p.category === cat);
    const activePat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId) || null;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Shapes &amp; Alphabets</div>
          <div class="insp-sub">Tap any symbol to light up the wall</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(5,1fr);">
          ${[
            ['alphabets', 'A–Z'],
            ['numbers', '0–9'],
            ['shapes', 'Shapes'],
            ['symbols', 'Icons'],
            ['kilter', 'Kilter']
          ]
            .map(([id, lbl]) => `<button type="button" class="unit-btn touch-btn ${cat === id ? 'is-active' : ''}" data-pat-cat="${id}">${lbl}</button>`)
            .join('')}
        </div>
        ${
          cat === 'kilter'
            ? `
              <div class="insp-sub" style="margin-top:8px;">30 Popular Kilter Board Classics (V0–V10)</div>
              <div class="lib-list" style="max-height:360px;overflow-y:auto;margin-top:6px;">
                ${KILTER_CLASSIC_ROUTES.map(
                  (k) => `
                    <div class="lib-row">
                      <span class="swatch-dot" style="background:${k.color};width:10px;height:10px;"></span>
                      <div class="lib-row__meta">
                        <div class="lib-row__title">${k.name}</div>
                        <div class="lib-row__sub">${k.grade} · ${k.difficulty}</div>
                      </div>
                      <button type="button" class="btn btn--ghost btn--xs" data-kilter-load="${k.id}">Load</button>
                    </div>
                  `
                ).join('')}
              </div>
            `
            : `
              <div class="pattern-grid ${cat === 'alphabets' || cat === 'numbers' ? 'pattern-grid--dense' : ''}">
                ${pats
                  .map(
                    (p) => `
                      <button type="button" class="btn btn--ghost btn--sm pattern-chip touch-btn ${state.activePatternId === p.id ? 'is-toggled' : ''}" data-pat-id="${p.id}">
                        ${p.name}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
        }
      </div>

      ${
        cat !== 'kilter'
          ? `
            <div class="insp-section">
              <div class="cfg-head"><span class="cfg-title">Symbol Color</span></div>
              ${render16SwatchPicker('pat-color-16', state.patternColor || activePat?.color || '#3b82f6')}
            </div>

            ${
              activePat
                ? `
                  <div class="insp-section">
                    <button type="button" id="pat-save-route" class="btn btn--primary touch-btn" style="width:100%;justify-content:center;">Save "${activePat.name}" as Route</button>
                  </div>
                `
                : `<div class="insp-sub" style="padding:4px 0;">Pick any letter, number, or shape above.</div>`
            }
          `
          : ''
      }
    `;
  }

  if (sec === 'animations') {
    const a = activeAnimation;
    const typeMeta = ANIMATION_TYPES.find((t) => t.id === a.type) || ANIMATION_TYPES[0];
    const rate = a.rate ?? (a.speed === 'fast' ? 80 : a.speed === 'slow' ? 35 : 60);
    const bright = a.brightness ?? 90;

    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${a.name}</div>
          <div class="insp-sub">Light Effect</div>
        </div>
      </div>

      <div id="insp-playback-bar" class="insp-section" data-rendered-status="${playback.getState().status}">
        ${buildPlaybackButtonsHtml(playback)}
      </div>

      <div class="insp-section">
        <div class="field-grid-4">
          <button id="qa-undo" type="button" class="btn btn--ghost btn--sm touch-btn" ${state.canUndo ? '' : 'disabled'} title="Undo">${ICONS.undo()}</button>
          <button id="qa-redo" type="button" class="btn btn--ghost btn--sm touch-btn" ${state.canRedo ? '' : 'disabled'} title="Redo">${ICONS.redo()}</button>
          <button type="button" id="anim-dup-btn" class="btn btn--ghost btn--sm touch-btn" title="Copy">${ICONS.copy()}</button>
          <button type="button" id="anim-del-btn" class="btn btn--danger-ghost btn--sm touch-btn" ${a.isPreloaded ? 'disabled' : ''} title="Delete">${ICONS.trash()}</button>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Effect Settings</span></div>
        <div class="field">
          <label for="anim-type">Effect</label>
          <select id="anim-type" class="select">
            ${ANIMATION_TYPES.map((t) => `<option value="${t.id}" ${a.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
          </select>
        </div>
        ${
          a.type === 'text_marquee'
            ? `
              <div class="field">
                <label for="anim-text">Scrolling Text (Right → Left)</label>
                <input id="anim-text" type="text" class="input input--mono" maxlength="40" placeholder="Type text to scroll..." value="${a.text || 'CLIMBFIT'}" />
              </div>
            `
            : ''
        }
        <div class="field">
          <label for="anim-name">Name</label>
          <input id="anim-name" type="text" class="input" value="${a.name}" />
        </div>
        <div class="field">
          <label for="anim-rate">Speed: ${rate}%</label>
          <input id="anim-rate" type="range" class="range-slider" min="15" max="100" step="5" value="${rate}" />
        </div>
        <div class="field">
          <label for="anim-bright">Brightness: ${bright}%</label>
          <input id="anim-bright" type="range" class="range-slider" min="10" max="100" step="5" value="${bright}" />
        </div>
        ${
          typeMeta.hasDirection
            ? `
              <div class="field">
                <label for="anim-dir">Direction</label>
                <select id="anim-dir" class="select">
                  ${ANIMATION_DIRECTIONS.map((d) => `<option value="${d.id}" ${(a.direction || 'left_right') === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
                </select>
              </div>
            `
            : ''
        }
      </div>

      ${
        !typeMeta.rainbowOnly
          ? `
            <div class="insp-section">
              <div class="cfg-head"><span class="cfg-title">Main Color</span></div>
              ${render16SwatchPicker('anim-color-16', a.color)}
              ${
                typeMeta.usesSecondary
                  ? `
                    <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Second Color</span></div>
                    ${render16SwatchPicker('anim-sec-16', a.secondaryColor || '#38bdf8')}
                  `
                  : ''
              }
            </div>
          `
          : `<div class="insp-section"><div class="insp-sub">Cycles automatically through all rainbow colors.</div></div>`
      }
    `;
  }

  // 5 PRESET GAMES ONLY (No Add/Delete/Custom Games bloat)
  if (sec === 'games') {
    const g = activeGame;
    const gType = g.gameType || 'snake';

    let settingsHtml = '';
    if (gType === 'snake') {
      settingsHtml = `
        <div class="field">
          <label for="gm-sn-speed">Snake Speed (${Math.round(1000 / Math.max(120, g.stepMs || 360))}x)</label>
          <input id="gm-sn-speed" type="range" class="range-slider" min="150" max="800" step="50" style="direction:rtl;" value="${g.stepMs || 360}" />
        </div>
        <div class="field">
          <label for="gm-sn-len">Snake Length: ${g.snakeLength || 4} holds</label>
          <input id="gm-sn-len" type="range" class="range-slider" min="2" max="10" step="1" value="${g.snakeLength || 4}" />
        </div>
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Snake Color</span></div>
        ${render16SwatchPicker('gm-snake-16', g.snakeColor || '#22c55e')}
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Target Food Color</span></div>
        ${render16SwatchPicker('gm-snake-tgt-16', g.targetColor || '#eab308')}
      `;
    } else if (gType === 'memory_trail') {
      settingsHtml = `
        <div class="field">
          <label for="gm-speed">Flash Speed</label>
          <select id="gm-speed" class="select">
            <option value="1100" ${(g.stepMs || 650) >= 950 ? 'selected' : ''}>Slow</option>
            <option value="650" ${(g.stepMs || 650) > 400 && (g.stepMs || 650) < 950 ? 'selected' : ''}>Normal</option>
            <option value="350" ${(g.stepMs || 650) <= 400 ? 'selected' : ''}>Fast</option>
          </select>
        </div>
        <div class="field-grid-2">
          <div class="field"><label for="gm-mem-len">Holds</label><input id="gm-mem-len" type="number" class="input input--mono" min="2" max="15" value="${g.sequenceLength || 6}" /></div>
          <div class="field"><label for="gm-mem-rounds">Rounds</label><input id="gm-mem-rounds" type="number" class="input input--mono" min="1" max="8" value="${g.rounds || 3}" /></div>
        </div>
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Trail Flash Color</span></div>
        ${render16SwatchPicker('gm-hi-16', g.highlightColor || '#a78bfa')}
      `;
    } else if (gType === 'butterfly') {
      settingsHtml = `
        <div class="field">
          <label for="gm-bf-pause">Wait Time on Hold: ${g.pauseSec || 4} sec</label>
          <input id="gm-bf-pause" type="range" class="range-slider" min="2" max="10" step="1" value="${g.pauseSec || 4}" />
        </div>
        <div class="field">
          <label for="gm-speed">Flight Speed</label>
          <select id="gm-speed" class="select">
            <option value="500" ${(g.stepMs || 280) >= 420 ? 'selected' : ''}>Slow</option>
            <option value="280" ${(g.stepMs || 280) > 180 && (g.stepMs || 280) < 420 ? 'selected' : ''}>Normal</option>
            <option value="150" ${(g.stepMs || 280) <= 180 ? 'selected' : ''}>Fast</option>
          </select>
        </div>
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Flying Color (Moving)</span></div>
        ${render16SwatchPicker('gm-bf-wing-16', g.wingColor || '#ec4899')}
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Stopped Color (Catch!)</span></div>
        ${render16SwatchPicker('gm-bf-perch-16', g.perchColor || '#22c55e')}
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Butterfly Center Color</span></div>
        ${render16SwatchPicker('gm-bf-body-16', g.bodyColor || '#facc15')}
      `;
    } else if (gType === 'lava') {
      settingsHtml = `
        <div class="field-grid-2">
          <div class="field"><label for="gm-lv-count">Islands</label><input id="gm-lv-count" type="number" class="input input--mono" min="2" max="5" value="${g.islandCount || 3}" /></div>
          <div class="field"><label for="gm-lv-size">Holds / Island</label><input id="gm-lv-size" type="number" class="input input--mono" min="2" max="8" value="${g.islandSize || 5}" /></div>
        </div>
        <div class="field">
          <label for="gm-speed">Island Shift Speed</label>
          <select id="gm-speed" class="select">
            <option value="1400" ${(g.stepMs || 900) >= 1200 ? 'selected' : ''}>Calm</option>
            <option value="900" ${(g.stepMs || 900) > 550 && (g.stepMs || 900) < 1200 ? 'selected' : ''}>Normal</option>
            <option value="500" ${(g.stepMs || 900) <= 550 ? 'selected' : ''}>Fast</option>
          </select>
        </div>
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Safe Island Color</span></div>
        ${render16SwatchPicker('gm-safe-16', g.safeColor || '#22c55e')}
        <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Lava Color</span></div>
        ${render16SwatchPicker('gm-lava-16', g.lavaColor || '#ef4444')}
      `;
    } else if (gType === 'meteors') {
      settingsHtml = `
        <div class="field">
          <label for="gm-mt-speed">Meteor Speed</label>
          <input id="gm-mt-speed" type="range" class="range-slider" min="120" max="600" step="40" style="direction:rtl;" value="${g.stepMs || 260}" />
        </div>
        <div class="field">
          <label for="gm-mt-density">Meteors at Once: ${g.meteorDensity || 3}</label>
          <input id="gm-mt-density" type="range" class="range-slider" min="1" max="6" step="1" value="${g.meteorDensity || 3}" />
        </div>
        <label class="switch-row ${g.randomizeColors !== false ? 'is-active' : ''}">
          <span class="switch-row__label">Random Meteor Colors</span>
          <span class="toggle-wrap"><input id="gm-mt-rand" class="toggle-input" type="checkbox" ${g.randomizeColors !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
        </label>
        ${
          g.randomizeColors === false
            ? `
              <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Meteor Color</span></div>
              ${render16SwatchPicker('gm-mt-col-16', g.meteorColor || '#f97316')}
            `
            : ''
        }
      `;
    }

    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${g.name}</div>
          <div class="insp-sub">${g.description}</div>
        </div>
      </div>

      <div id="insp-playback-bar" class="insp-section" data-rendered-status="${playback.getState().status}">
        ${buildPlaybackButtonsHtml(playback)}
      </div>

      <div class="insp-section">
        ${settingsHtml}
      </div>
    `;
  }

  if (sec === 'hardware' || sec === 'export') {
    const inoCode = generateArduinoCode(state, validationReport);
    const { stats, controller } = validationReport;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Hardware &amp; Export</div>
          <div class="insp-sub mono">${activeLayout.presetKey} · ${stats.rows}×${stats.columns} · ${stats.totalLeds} LEDs</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">LED Wiring &amp; Board</span></div>
        <div class="field-grid-2">
          <div class="field">
            <label for="hw-wiring">Wiring Order</label>
            <select id="hw-wiring" class="select">
              <option value="series" ${gridConfig.wiringMode !== 'parallel' ? 'selected' : ''}>Series ↑↓ (0 bottom-left)</option>
              <option value="parallel" ${gridConfig.wiringMode === 'parallel' ? 'selected' : ''}>Parallel Rows</option>
            </select>
          </div>
          <div class="field">
            <label for="hw-lph" title="Physical LED bulbs under each climbing hold">LEDs per Hold</label>
            <select id="hw-lph" class="select">
              ${[1, 2, 3].map((n) => `<option value="${n}" ${Number(gridConfig.ledsPerHold || 1) === n ? 'selected' : ''}>${n} LED${n > 1 ? 's' : ''}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="hw-controller">Board</label>
          <select id="hw-controller" class="select">
            ${CONTROLLER_PROFILES.map((c) => `<option value="${c.id}" ${hardware.controller === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-grid-2">
          <div class="field">
            <label for="hw-chipset">LED Type</label>
            <select id="hw-chipset" class="select">
              ${LED_CHIPSETS.map((l) => `<option value="${l.id}" ${hardware.ledType === l.id ? 'selected' : ''}>${l.label}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="hw-pin">Data Pin</label>
            <input id="hw-pin" type="number" class="input input--mono" min="0" max="48" value="${hardware.dataPin}" />
          </div>
        </div>
        ${
          !validationReport.canGenerateArduino
            ? `<div class="insp-err">LEDs (${stats.totalLeds}) exceed ${controller.label} max (${controller.maxLeds}).</div>`
            : ''
        }
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Download Files</span></div>
        <div class="field-grid-2">
          <button type="button" id="exp-dl-ino" class="btn btn--primary touch-btn">ESP (.ino)</button>
          <button type="button" id="exp-dl-h" class="btn btn--ghost touch-btn">C Header (.h)</button>
          <button type="button" id="exp-dl-json" class="btn btn--ghost touch-btn">JSON</button>
          <button type="button" id="exp-dl-csv" class="btn btn--ghost touch-btn">CSV Map</button>
        </div>
        <button type="button" id="exp-copy-ino" class="btn btn--ghost touch-btn" style="width:100%;justify-content:center;">${ICONS.copy()} Copy Code</button>
      </div>

      <details class="adv-details">
        <summary class="adv-summary">Live ESP WebSocket &amp; Code Preview</summary>
        <div class="adv-body">
          <div class="field">
            <label for="hw-endpoint">WebSocket URL</label>
            <input id="hw-endpoint" type="text" class="input input--mono" value="${hardware.endpoint || 'ws://192.168.4.1:81'}" />
          </div>
          <div class="field-grid-2">
            <button type="button" id="hw-connect" class="btn btn--ghost touch-btn">Connect</button>
            <button type="button" id="hw-disconnect" class="btn btn--ghost touch-btn">Disconnect</button>
          </div>
          ${transport.hardwareError ? `<div class="insp-err">${transport.hardwareError}</div>` : ''}
          <pre class="code-preview mono">${inoCode.replace(/</g, '&lt;')}</pre>
        </div>
      </details>
    `;
  }

  // Default: Route Editor (Select-First Mental Model + Better Save/Undo/Edit/Delete Toolbar)
  const r = activeRoute;
  const isDirty = r && (r.isDraft || state.dirtyEntityKey === `route:${r.id}`);
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${r ? r.name : 'Route'}</div>
        <div class="insp-sub">Start ${r?.startHoldIds?.length || 0} · Hand ${r?.selectedHoldIds?.length || 0} · Foot ${r?.footHoldIds?.length || 0} · Finish ${r?.finishHoldIds?.length || 0}</div>
      </div>
    </div>

    ${
      r
        ? `
          <!-- Save / Undo / Redo / Duplicate / Delete Toolbar -->
          <div class="insp-section">
            <div class="field-grid-2">
              <button type="button" id="rt-save-btn" class="btn ${isDirty ? 'btn--primary' : 'btn--ghost'} touch-btn" style="justify-content:center;">
                ${isDirty ? 'Save Route*' : 'Saved ✓'}
              </button>
              <button type="button" id="rt-dup" class="btn btn--ghost touch-btn" style="justify-content:center;">${ICONS.copy()} Duplicate</button>
            </div>
            <div class="field-grid-3">
              <button id="qa-undo" type="button" class="btn btn--ghost btn--sm touch-btn" ${state.canUndo ? '' : 'disabled'} style="justify-content:center;">${ICONS.undo()} Undo</button>
              <button id="qa-redo" type="button" class="btn btn--ghost btn--sm touch-btn" ${state.canRedo ? '' : 'disabled'} style="justify-content:center;">${ICONS.redo()} Redo</button>
              <button type="button" id="rt-del" class="btn btn--danger-ghost btn--sm touch-btn" ${state.routes.length > 1 ? '' : 'disabled'} style="justify-content:center;">${ICONS.trash()} Delete</button>
            </div>
          </div>

          <div class="insp-section">
            <div class="cfg-head"><span class="cfg-title">Edit Route</span></div>
            <div class="field">
              <label for="rt-name">Route Name</label>
              <input id="rt-name" type="text" class="input" value="${r.name}" />
            </div>
            <div class="field">
              <label>Grade</label>
              <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr);">
                ${['Easy', 'Medium', 'Hard', 'Pro']
                  .map((d) => `<button type="button" class="unit-btn touch-btn ${r.difficulty === d ? 'is-active' : ''}" data-rt-grade="${d}">${d}</button>`)
                  .join('')}
              </div>
            </div>
          </div>

          <div class="insp-section">
            <div class="cfg-head"><span class="cfg-title">Light on Wall</span></div>
            <div id="insp-playback-bar" data-rendered-status="${playback.getState().status}">
              ${buildPlaybackButtonsHtml(playback)}
            </div>
            <div class="insp-sub" style="padding:2px 0;">Tip: Tap any hold on the wall first to set Start, Hand, Foot, or Finish color.</div>
            <button type="button" id="rt-clear" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">Clear All Holds in Route</button>
          </div>

          <details class="adv-details">
            <summary class="adv-summary">Sample Starter Routes</summary>
            <div class="adv-body">
              <div class="lib-list">
                ${ROUTE_TEMPLATES.map(
                  (tpl) => `
                    <div class="lib-row">
                      <span class="swatch-dot" style="background:${tpl.color};width:10px;height:10px;"></span>
                      <div class="lib-row__meta">
                        <div class="lib-row__title">${tpl.name}</div>
                        <div class="lib-row__sub">${tpl.difficulty}</div>
                      </div>
                      <button type="button" class="btn btn--ghost btn--xs" data-tpl-open="${tpl.id}">Load</button>
                    </div>
                  `
                ).join('')}
              </div>
            </div>
          </details>
        `
        : ''
    }
  `;
}

function wireInspectorEvents(container, state, actions, transport, playback, validationReport, selectedHolds, startContextualFn) {
  wirePlaybackBarEvents(container, actions, playback, startContextualFn);

  container.querySelector('#qa-undo')?.addEventListener('click', () => actions.undo());
  container.querySelector('#qa-redo')?.addEventListener('click', () => actions.redo());

  // Selected Holds Actions
  if (selectedHolds.length > 0 && state.activeStudioSection !== 'export' && state.activeStudioSection !== 'hardware' && state.activeStudioSection !== 'route_library' && state.activeStudioSection !== 'custom_wall') {
    const ids = selectedHolds.map((h) => h.id);
    container.querySelector('#insp-clear-sel')?.addEventListener('click', () => actions.clearSelection());
    container.querySelectorAll('[data-sel-role]').forEach((b) => {
      b.addEventListener('click', () => actions.addHoldsToRoute(ids, b.dataset.selRole));
    });
    container.querySelector('#insp-rt-rem')?.addEventListener('click', () => {
      actions.removeHoldsFromRoute(ids);
      actions.updateSelectedHolds({ color: '#27272e' });
    });
    container.querySelector('#insp-gm-assign')?.addEventListener('click', () => actions.assignHoldsToActiveGame(ids));
    container.querySelector('#insp-gm-clear')?.addEventListener('click', () => actions.clearActiveGameHolds());
    container.querySelector('#insp-anim-zone')?.addEventListener('click', () => {
      actions.updateAnimation(state.activeAnimation.id, { targetHolds: ids });
      actions.clearSelection();
    });
    container.querySelector('#insp-anim-clear-zone')?.addEventListener('click', () => {
      actions.updateAnimation(state.activeAnimation.id, { targetHolds: [] });
    });
    container.querySelectorAll('[data-sel-color-16]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (state.activeStudioSection === 'route_editor' && state.activeRoute) {
          await actions.setRouteHoldsColor(ids, b.dataset.selColor16);
        } else {
          await actions.updateSelectedHolds({ color: b.dataset.selColor16 });
        }
      });
    });
    return;
  }

  // Custom Wall CRUD
  container.querySelector('#cw-create-btn')?.addEventListener('click', () => actions.createCustomWall({}));
  const cw = state.customWalls.find((w) => w.id === state.activeCustomWallId) || state.customWalls[0];
  if (state.activeStudioSection === 'custom_wall' && cw) {
    container.querySelectorAll('[data-cw-mode]').forEach((b) => {
      b.addEventListener('click', () => actions.updateCustomWall(cw.id, { gridMode: b.dataset.cwMode }));
    });
    container.querySelector('#cw-save-btn')?.addEventListener('click', () => {
      const name = container.querySelector('#cw-name')?.value?.trim() || cw.name;
      const widthFt = Number(container.querySelector('#cw-w')?.value || cw.widthFt);
      const heightFt = Number(container.querySelector('#cw-h')?.value || cw.heightFt);
      const customGridRows = Number(container.querySelector('#cw-rows')?.value || cw.customGridRows);
      const customGridCols = Number(container.querySelector('#cw-cols')?.value || cw.customGridCols);
      actions.updateCustomWall(cw.id, { name, widthFt, heightFt, customGridRows, customGridCols });
    });
    container.querySelector('#cw-del-btn')?.addEventListener('click', () => {
      if (window.confirm(`Delete custom wall "${cw.name}"?`)) actions.deleteCustomWall(cw.id);
    });
  }

  // Route Editor
  container.querySelector('#rt-save-btn')?.addEventListener('click', () => actions.saveActiveRouteChanges());
  container.querySelector('#rt-name')?.addEventListener('change', (e) => actions.updateActiveRoute({ name: e.target.value }));
  container.querySelectorAll('[data-rt-grade]').forEach((b) => {
    b.addEventListener('click', () => actions.updateActiveRoute({ difficulty: b.dataset.rtGrade }));
  });
  container.querySelector('#rt-dup')?.addEventListener('click', () => actions.duplicateRoute(state.activeRouteId));
  container.querySelector('#rt-clear')?.addEventListener('click', () => {
    if (window.confirm('Clear all holds from this route?')) actions.clearActiveRoute();
  });
  container.querySelector('#rt-del')?.addEventListener('click', () => {
    if (window.confirm(`Delete route "${state.activeRoute?.name}"?`)) actions.deleteRoute(state.activeRouteId);
  });
  container.querySelectorAll('[data-tpl-open]').forEach((b) => {
    b.addEventListener('click', () => {
      const tpl = ROUTE_TEMPLATES.find((t) => t.id === b.dataset.tplOpen);
      if (tpl) {
        const rt = actions.openRouteTemplate(tpl);
        if (rt) playback.previewRoute(rt, state.activeLayout);
      }
    });
  });

  // Shapes & Alphabets
  container.querySelectorAll('[data-pat-cat]').forEach((b) => {
    b.addEventListener('click', () => actions.setPatternCategory(b.dataset.patCat));
  });
  container.querySelectorAll('[data-pat-id]').forEach((b) => {
    b.addEventListener('click', () => {
      const pat = PATTERN_CATALOG.find((p) => p.id === b.dataset.patId);
      if (pat) {
        const ids = actions.applyPatternPreview(pat);
        playback.previewRoute(
          { id: pat.id, selectedHoldIds: ids, startHoldIds: [], footHoldIds: [], finishHoldIds: [], color: state.patternColor || pat.color },
          state.activeLayout
        );
      }
    });
  });
  container.querySelectorAll('[data-kilter-load]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = KILTER_CLASSIC_ROUTES.find((r) => r.id === b.dataset.kilterLoad);
      if (k) {
        const rt = actions.openKilterClassic(k);
        if (rt) playback.previewRoute(rt, state.activeLayout);
      }
    });
  });
  container.querySelectorAll('[data-pat-color-16]').forEach((b) => {
    b.addEventListener('click', () => actions.setPatternColor(b.dataset.patColor16));
  });
  container.querySelector('#pat-save-route')?.addEventListener('click', () => {
    const pat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId);
    if (pat) actions.savePatternAsRoute(pat);
  });

  // Animations
  const updateAndRestartAnim = async (patch) => {
    actions.updateAnimation(state.activeAnimation.id, patch);
    const updated = { ...state.activeAnimation, ...patch };
    const status = playback.getState().status;
    if (status === 'playing') {
      await playback.startAnimation(updated, state.activeLayout);
    } else {
      await playback.startAnimation(updated, state.activeLayout);
      await playback.pause();
    }
  };
  container.querySelector('#anim-name')?.addEventListener('change', (e) => actions.renameAnimation(state.activeAnimation.id, e.target.value));
  container.querySelector('#anim-text')?.addEventListener('change', (e) => updateAndRestartAnim({ text: e.target.value }));
  container.querySelector('#anim-type')?.addEventListener('change', (e) => updateAndRestartAnim({ type: e.target.value }));
  container.querySelector('#anim-rate')?.addEventListener('change', (e) => updateAndRestartAnim({ rate: Number(e.target.value) }));
  container.querySelector('#anim-bright')?.addEventListener('change', (e) => updateAndRestartAnim({ brightness: Number(e.target.value) }));
  container.querySelector('#anim-dir')?.addEventListener('change', (e) => updateAndRestartAnim({ direction: e.target.value }));
  container.querySelectorAll('[data-anim-color-16]').forEach((b) => {
    b.addEventListener('click', () => updateAndRestartAnim({ color: b.dataset.animColor16 }));
  });
  container.querySelectorAll('[data-anim-sec-16]').forEach((b) => {
    b.addEventListener('click', () => updateAndRestartAnim({ secondaryColor: b.dataset.animSec16 }));
  });
  container.querySelector('#anim-dup-btn')?.addEventListener('click', () => actions.duplicateAnimation(state.activeAnimation.id));
  container.querySelector('#anim-del-btn')?.addEventListener('click', () => {
    if (window.confirm(`Delete animation "${state.activeAnimation.name}"?`)) actions.deleteAnimation(state.activeAnimation.id);
  });

  // Preset Games Settings
  const updateGameLive = async (patch, restartIfPlaying = false) => {
    actions.updateGame(state.activeGame.id, patch);
    const updated = { ...state.activeGame, ...patch };
    const status = playback.getState().status;
    if (status === 'playing') {
      if (restartIfPlaying) {
        await playback.startGame(updated, state.activeLayout);
      } else {
        playback.activeTarget = updated;
        await playback.executeCurrentStep();
      }
    } else {
      await playback.previewGame(updated, state.activeLayout);
    }
  };
  container.querySelector('#gm-speed')?.addEventListener('change', (e) => updateGameLive({ stepMs: Number(e.target.value) }));
  container.querySelector('#gm-sn-speed')?.addEventListener('change', (e) => updateGameLive({ stepMs: Number(e.target.value) }));
  container.querySelector('#gm-sn-len')?.addEventListener('change', (e) => updateGameLive({ snakeLength: Number(e.target.value) }, true));
  container.querySelectorAll('[data-gm-snake-16]').forEach((b) =>
    b.addEventListener('click', () => updateGameLive({ snakeColor: b.dataset.gmSnake16, headColor: b.dataset.gmSnake16 }))
  );
  container.querySelectorAll('[data-gm-snake-tgt-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ targetColor: b.dataset.gmSnakeTgt16 })));

  container.querySelector('#gm-mem-len')?.addEventListener('change', (e) => updateGameLive({ sequenceLength: Number(e.target.value) }, true));
  container.querySelector('#gm-mem-rounds')?.addEventListener('change', (e) => updateGameLive({ rounds: Number(e.target.value) }, true));
  container.querySelectorAll('[data-gm-hi-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ highlightColor: b.dataset.gmHi16 })));

  container.querySelector('#gm-bf-pause')?.addEventListener('change', (e) => updateGameLive({ pauseSec: Number(e.target.value) }));
  container.querySelectorAll('[data-gm-bf-wing-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ wingColor: b.dataset.gmBfWing16 })));
  container.querySelectorAll('[data-gm-bf-perch-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ perchColor: b.dataset.gmBfPerch16 })));
  container.querySelectorAll('[data-gm-bf-body-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ bodyColor: b.dataset.gmBfBody16 })));

  container.querySelector('#gm-lv-count')?.addEventListener('change', (e) => updateGameLive({ islandCount: Number(e.target.value) }, true));
  container.querySelector('#gm-lv-size')?.addEventListener('change', (e) => updateGameLive({ islandSize: Number(e.target.value) }, true));
  container.querySelectorAll('[data-gm-safe-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ safeColor: b.dataset.gmSafe16 })));
  container.querySelectorAll('[data-gm-lava-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ lavaColor: b.dataset.gmLava16 })));

  container.querySelector('#gm-mt-speed')?.addEventListener('change', (e) => updateGameLive({ stepMs: Number(e.target.value) }));
  container.querySelector('#gm-mt-density')?.addEventListener('change', (e) => updateGameLive({ meteorDensity: Number(e.target.value) }, true));
  container.querySelector('#gm-mt-rand')?.addEventListener('change', (e) => updateGameLive({ randomizeColors: e.target.checked }));
  container.querySelectorAll('[data-gm-mt-col-16]').forEach((b) => b.addEventListener('click', () => updateGameLive({ meteorColor: b.dataset.gmMtCol16 })));

  // Hardware & Export
  container.querySelector('#hw-wiring')?.addEventListener('change', (e) => actions.updateLedConfig({ wiringMode: e.target.value }));
  container.querySelector('#hw-lph')?.addEventListener('change', (e) => actions.updateLedConfig({ ledsPerHold: Number(e.target.value) }));
  container.querySelector('#hw-controller')?.addEventListener('change', (e) => actions.updateHardware({ controller: e.target.value }));
  container.querySelector('#hw-chipset')?.addEventListener('change', (e) => actions.updateHardware({ ledType: e.target.value }));
  container.querySelector('#hw-pin')?.addEventListener('change', (e) => actions.updateHardware({ dataPin: Number(e.target.value) }));
  container.querySelector('#hw-endpoint')?.addEventListener('change', (e) => actions.updateHardware({ endpoint: e.target.value }));
  container.querySelector('#hw-connect')?.addEventListener('click', () => {
    transport.setMode('hardware');
    transport.connectHardware(state.hardware.endpoint);
  });
  container.querySelector('#hw-disconnect')?.addEventListener('click', () => transport.disconnectHardware(false));

  const slug = state.docTitle || 'intractive-studio';
  container.querySelector('#exp-dl-ino')?.addEventListener('click', () => {
    downloadTextFile(generateArduinoCode(state, validationReport), `${slug}.ino`, 'text/plain;charset=utf-8');
    actions.notifyToast(`Downloaded ${slug}.ino`, 'success');
  });
  container.querySelector('#exp-dl-h')?.addEventListener('click', () => {
    downloadTextFile(generateCHeaderCode(state, validationReport), 'led_map.h', 'text/plain;charset=utf-8');
    actions.notifyToast('Downloaded led_map.h', 'success');
  });
  container.querySelector('#exp-dl-json')?.addEventListener('click', () => {
    downloadTextFile(generateProjectJson(state, validationReport), `${slug}.json`, 'application/json');
    actions.notifyToast(`Downloaded ${slug}.json`, 'success');
  });
  container.querySelector('#exp-dl-csv')?.addEventListener('click', () => {
    downloadTextFile(generateHoldCsv(state.activeLayout), `${slug}-led-map.csv`, 'text/csv;charset=utf-8');
    actions.notifyToast('Downloaded LED Map CSV', 'success');
  });
  container.querySelector('#exp-copy-ino')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(generateArduinoCode(state, validationReport));
      actions.notifyToast('Copied code to clipboard', 'success');
    } catch {
      actions.notifyToast('Clipboard unavailable', 'error');
    }
  });
}
