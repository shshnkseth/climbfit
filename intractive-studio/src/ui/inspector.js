/**
 * Right Contextual Inspector:
 *  - Embedded Play / Pause / Resume / Restart / Stop controls (moved out of global header)
 *  - Logitech LIGHTSYNC-inspired RGB Controls (Dynamic Presets, Rate/Brightness sliders, Flow Direction, Dual Color Nodes, Freestyle Hold Painting)
 *  - Hardware & Wiring Setup + Multi-format Export
 */

import {
  ANIMATION_DIRECTIONS,
  ANIMATION_TYPES,
  CONTROLLER_PROFILES,
  HOLD_ROLE_PRESETS,
  LED_CHIPSETS,
  PALETTE_16
} from '../engine/constants.js?v=10';
import {
  downloadTextFile,
  generateArduinoCode,
  generateCHeaderCode,
  generateHoldCsv,
  generateProjectJson,
  validateAndComputeStats
} from '../engine/exporters.js?v=10';
import { PATTERN_CATALOG, ROUTE_TEMPLATES } from '../engine/patterns.js?v=10';
import { ICONS } from './icons.js?v=10';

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
        <button type="button" id="insp-pb-pause" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">${ICONS.pause()} <span>Pause</span></button>
        <button type="button" id="insp-pb-stop" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Stop</span></button>
      </div>
    `;
  }
  if (s === 'paused') {
    return `
      <div class="field-grid-3">
        <button type="button" id="insp-pb-resume" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">${ICONS.play()} <span>Resume</span></button>
        <button type="button" id="insp-pb-restart" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">${ICONS.restart()} <span>Restart</span></button>
        <button type="button" id="insp-pb-stop" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Stop</span></button>
      </div>
    `;
  }
  if (s === 'completed') {
    return `
      <div class="field-grid-2">
        <button type="button" id="insp-pb-restart" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">${ICONS.restart()} <span>Play Again</span></button>
        <button type="button" id="insp-pb-stop" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Reset</span></button>
      </div>
    `;
  }
  if (s === 'error') {
    return `
      <button type="button" id="insp-pb-restart" class="btn btn--primary btn--sm touch-btn" style="width:100%;justify-content:center;" title="${pSt.errorMessage || 'Retry'}">Retry Playback</button>
    `;
  }
  return `
    <div class="field-grid-2">
      <button type="button" id="insp-pb-play" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">${ICONS.play()} <span>Play</span></button>
      <button type="button" id="insp-pb-stop" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">${ICONS.stop()} <span>Reset Wall</span></button>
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
  bar.innerHTML = buildPlaybackButtonsHtml(playback);
  wirePlaybackBarEvents(container, actions, playback, startContextualFn);
}

function renderPaintControls(state) {
  const role = state.paintRole || 'mid';
  return `
    <div class="insp-section">
      <div class="cfg-head">
        <span class="cfg-title">Paint Holds on Wall</span>
        <div class="insp-actions-row">
          <button id="qa-undo" type="button" class="btn btn--ghost icon-btn" ${state.canUndo ? '' : 'disabled'} title="Undo (Ctrl+Z)" aria-label="Undo">${ICONS.undo()}</button>
          <button id="qa-redo" type="button" class="btn btn--ghost icon-btn" ${state.canRedo ? '' : 'disabled'} title="Redo (Ctrl+Y)" aria-label="Redo">${ICONS.redo()}</button>
        </div>
      </div>

      <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
        <button type="button" class="unit-btn touch-btn ${state.interactionGesture === 'tap' ? 'is-active' : ''}" data-gesture="tap">Tap Hold</button>
        <button type="button" class="unit-btn touch-btn ${state.interactionGesture === 'drag' ? 'is-active' : ''}" data-gesture="drag">Drag Brush</button>
      </div>

      <div class="field-grid-2">
        ${HOLD_ROLE_PRESETS.map(
          (rp) => `
            <button type="button" class="role-pill ${role === rp.id ? 'is-active' : ''}" data-paint-role="${rp.id}">
              <span class="role-dot" style="background:${rp.color};"></span>
              <span>${rp.label}</span>
            </button>
          `
        ).join('')}
        <button type="button" class="role-pill ${role === 'erase' ? 'is-active' : ''}" data-paint-role="erase">Erase</button>
        <button type="button" class="role-pill ${role === 'select' ? 'is-active' : ''}" data-paint-role="select">Select Hold</button>
      </div>

      <button type="button" class="role-pill ${state.show16Palette || role === 'custom' ? 'is-active' : ''}" id="qa-toggle-16" style="width:100%;justify-content:center;">
        <span class="role-dot" style="background:${state.activeColor};"></span>
        <span>Custom Color</span>
      </button>

      ${state.show16Palette || role === 'custom' ? render16SwatchPicker('pick-16', state.activeColor) : ''}
    </div>
  `;
}

export function renderInspector(container, state, actions, transport, playback, startContextualFn = null) {
  const { activeLayout, selectedHoldIds, hardware } = state;
  const validationReport = validateAndComputeStats(activeLayout, hardware);
  const selectedHolds = activeLayout.holds.filter((h) => selectedHoldIds.includes(h.id));
  const sec = state.activeStudioSection;

  let bodyHtml = '';
  if (selectedHolds.length > 0 && sec !== 'export' && sec !== 'hardware' && sec !== 'route_library') {
    bodyHtml = renderSelectionInspector(selectedHolds, state);
  } else {
    bodyHtml = renderSectionInspector(state, validationReport, transport, playback);
  }

  container.innerHTML = `<div class="inspector-scroll">${bodyHtml}</div>`;
  wireInspectorEvents(container, state, actions, transport, playback, validationReport, selectedHolds, startContextualFn);
}

function renderSelectionInspector(holds, state) {
  const single = holds.length === 1;
  const h = holds[0];
  const sec = state.activeStudioSection;

  let contextBlock = '';
  if (sec === 'route_editor' && state.activeRoute) {
    contextBlock = `
      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Role in "${state.activeRoute.name}"</span></div>
        <div class="field-grid-2">
          ${HOLD_ROLE_PRESETS.map(
            (rp) => `
              <button type="button" class="role-pill" data-sel-role="${rp.id}">
                <span class="role-dot" style="background:${rp.color};"></span>
                <span>${rp.label}</span>
              </button>
            `
          ).join('')}
        </div>
        <button type="button" class="btn btn--ghost btn--sm touch-btn" id="insp-rt-rem" style="width:100%;justify-content:center;">Remove from Route</button>
      </div>
    `;
  } else if (sec === 'games' && state.activeGame) {
    contextBlock = `
      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Use in "${state.activeGame.name}"</span></div>
        <button type="button" class="btn btn--primary btn--sm touch-btn" id="insp-gm-assign" style="width:100%;justify-content:center;">Use Selected ${holds.length} Hold(s)</button>
        ${
          state.activeGame.selectedHolds?.length
            ? `<button type="button" class="btn btn--ghost btn--sm touch-btn" id="insp-gm-clear" style="width:100%;justify-content:center;">Reset to Whole Wall</button>`
            : ''
        }
      </div>
    `;
  } else if (sec === 'animations' && state.activeAnimation) {
    contextBlock = `
      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Zone in "${state.activeAnimation.name}"</span></div>
        <button type="button" class="btn btn--primary btn--sm touch-btn" id="insp-anim-zone" style="width:100%;justify-content:center;">Animate Only Selected ${holds.length} Hold(s)</button>
        ${
          state.activeAnimation.targetHolds?.length
            ? `<button type="button" class="btn btn--ghost btn--sm touch-btn" id="insp-anim-clear-zone" style="width:100%;justify-content:center;">Reset to Whole Wall</button>`
            : ''
        }
      </div>
    `;
  }

  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${single ? `Hold #${h.id}` : `${holds.length} Holds Selected`}</div>
        <div class="insp-sub mono">${single ? `Row ${h.row} · Col ${h.col} · LED #${h.ledAddress}` : 'Bulk Hold Edit'}</div>
      </div>
      <button type="button" class="btn btn--ghost btn--sm touch-btn" id="insp-clear-sel">Done</button>
    </div>

    ${contextBlock}

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">Freestyle Hold Color</span></div>
      ${render16SwatchPicker('sel-color-16', h.color)}
      <button type="button" class="btn btn--ghost btn--sm touch-btn" id="insp-hold-off" style="width:100%;justify-content:center;">Turn Off Selected</button>
    </div>

    <details class="adv-details">
      <summary class="adv-summary">Advanced</summary>
      <div class="adv-body">
        ${single ? `<div class="spec-row"><span>LED Address</span><span>#${h.ledAddress}</span></div>` : ''}
        <label class="switch-row ${h.enabled !== false ? 'is-active' : ''}">
          <span class="switch-row__label">Hold Enabled on Wall</span>
          <span class="toggle-wrap"><input id="insp-hold-enabled" class="toggle-input" type="checkbox" ${h.enabled !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
        </label>
      </div>
    </details>
  `;
}

function renderSectionInspector(state, validationReport, transport, playback) {
  const sec = state.activeStudioSection;
  const { activeLayout, activeRoute, activeGame, activeAnimation, hardware, gridConfig } = state;

  if (sec === 'route_library') {
    const cat = state.patternCategory || 'alphabets';
    const pats = PATTERN_CATALOG.filter((p) => p.category === cat);
    const activePat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId) || null;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Shapes &amp; Alphabets</div>
          <div class="insp-sub">Mapped onto ${activeLayout.rows}×${activeLayout.columns} wall holds</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr);">
          ${[
            ['alphabets', 'A–Z'],
            ['numbers', '0–9'],
            ['shapes', 'Shapes'],
            ['symbols', 'Icons']
          ]
            .map(([id, lbl]) => `<button type="button" class="unit-btn touch-btn ${cat === id ? 'is-active' : ''}" data-pat-cat="${id}">${lbl}</button>`)
            .join('')}
        </div>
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
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Symbol Color</span></div>
        ${render16SwatchPicker('pat-color-16', state.patternColor || activePat?.color || '#3b82f6')}
      </div>

      ${
        activePat
          ? `
            <div class="insp-section">
              <button type="button" id="pat-save-route" class="btn btn--primary btn--sm touch-btn" style="width:100%;justify-content:center;">Save "${activePat.name}" as Route</button>
            </div>
          `
          : `<div class="insp-sub" style="padding:4px 0;">Select any letter, number, or shape above to light it on the wall.</div>`
      }
    `;
  }

  if (sec === 'lighting') {
    const tool = state.lightingTool || 'fill';
    const bright = state.lightingBrightness ?? 90;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Wall Lighting (Freestyle)</div>
          <div class="insp-sub">Paint holds directly or fill entire wall</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Freestyle Tool</span></div>
        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);">
          <button type="button" class="unit-btn touch-btn ${tool === 'fill' ? 'is-active' : ''}" data-ls-tool="fill">Bucket Fill</button>
          <button type="button" class="unit-btn touch-btn ${tool === 'paint' ? 'is-active' : ''}" data-ls-tool="paint">Brush Hold</button>
          <button type="button" class="unit-btn touch-btn ${tool === 'erase' ? 'is-active' : ''}" data-ls-tool="erase">Turn Off</button>
        </div>
        <div class="field">
          <label for="ls-bright">Brightness: ${bright}%</label>
          <input id="ls-bright" type="range" class="range-slider" min="10" max="100" step="5" value="${bright}" />
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Swatches (16 Colors)</span></div>
        ${render16SwatchPicker('ls-color-16', state.activeColor)}
        <div class="field-grid-2">
          <button type="button" id="ls-apply-all" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">Fill Whole Wall</button>
          <button type="button" id="ls-off-all" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">All Off</button>
        </div>
      </div>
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
          <div class="insp-sub">${a.isDraft ? 'Draft Effect' : 'RGB Lighting Effect'}</div>
        </div>
      </div>

      <!-- Playback inside Controls -->
      <div id="insp-playback-bar" class="insp-section">
        ${buildPlaybackButtonsHtml(playback)}
      </div>

      ${
        a.isDraft
          ? `
            <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
              <div class="field-grid-2">
                <button type="button" id="draft-save-btn" data-draft-kind="animation" data-draft-id="${a.id}" class="btn btn--primary btn--sm touch-btn">Save Effect</button>
                <button type="button" id="draft-discard-btn" data-draft-kind="animation" data-draft-id="${a.id}" class="btn btn--ghost btn--sm touch-btn">Discard</button>
              </div>
            </div>
          `
          : ''
      }

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Effect Preset</span></div>
        <div class="field">
          <label for="anim-type">Effect</label>
          <select id="anim-type" class="select">
            ${ANIMATION_TYPES.map((t) => `<option value="${t.id}" ${a.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="anim-name">Preset Name</label>
          <input id="anim-name" type="text" class="input" value="${a.name}" />
        </div>

        <div class="field">
          <label for="anim-rate">Rate / Speed: ${rate}%</label>
          <input id="anim-rate" type="range" class="range-slider" min="15" max="100" step="5" value="${rate}" />
        </div>

        <div class="field">
          <label for="anim-bright">Brightness: ${bright}%</label>
          <input id="anim-bright" type="range" class="range-slider" min="10" max="100" step="5" value="${bright}" />
        </div>

        <div class="field-grid-2">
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
          <div class="field">
            <label for="anim-dur">Duration (s)</label>
            <input id="anim-dur" type="number" class="input input--mono" min="5" max="300" value="${a.durationSec || 30}" />
          </div>
        </div>
      </div>

      ${
        !typeMeta.rainbowOnly
          ? `
            <div class="insp-section">
              <div class="cfg-head"><span class="cfg-title">Primary Color</span></div>
              ${render16SwatchPicker('anim-color-16', a.color)}
              ${
                typeMeta.usesSecondary
                  ? `
                    <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Secondary Color</span></div>
                    ${render16SwatchPicker('anim-sec-16', a.secondaryColor || '#38bdf8')}
                  `
                  : ''
              }
            </div>
          `
          : `<div class="insp-section"><div class="insp-sub">Full-spectrum RGB cycle across all colors automatically.</div></div>`
      }

      ${
        a.targetHolds?.length
          ? `
            <div class="insp-section">
              <div class="spec-row"><span>Zone</span><span>${a.targetHolds.length} Selected Holds</span></div>
              <button type="button" id="anim-clear-zone" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">Reset to Whole Wall</button>
            </div>
          `
          : ''
      }

      <details class="adv-details">
        <summary class="adv-summary">Advanced</summary>
        <div class="adv-body">
          <div class="field-grid-2">
            <button type="button" id="anim-dup-btn" class="btn btn--ghost btn--sm touch-btn">Duplicate</button>
            <button type="button" id="anim-del-btn" class="btn btn--danger-ghost btn--sm touch-btn" ${a.isPreloaded ? 'disabled' : ''}>Delete</button>
          </div>
        </div>
      </details>
    `;
  }

  if (sec === 'games') {
    const g = activeGame;
    const gType = g.gameType || 'lava';
    const isStaged = Boolean(state.stagedGame && state.stagedGame.id === g.id);
    const hasUnsaved = isStaged || g.isDraft || state.dirtyEntityKey === `game:${g.id}`;
    const colorHeading = gType === 'lava' ? 'Safe Hold Color' : gType === 'memory_trail' ? 'Flash Hold Color' : 'Snake Body Color';
    const activeColorHex = gType === 'lava' ? g.safeColor : gType === 'memory_trail' ? g.highlightColor : g.snakeColor;
    const colorAttr = gType === 'lava' ? 'gm-safe-16' : gType === 'memory_trail' ? 'gm-hi-16' : 'gm-snake-16';

    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${g.name}</div>
          <div class="insp-sub">${isStaged ? 'AI Preview — Save or edit below' : g.isPreloaded ? 'Preloaded Game' : 'My Game'}</div>
        </div>
      </div>

      <!-- Playback inside Controls -->
      <div id="insp-playback-bar" class="insp-section">
        ${buildPlaybackButtonsHtml(playback)}
      </div>

      ${
        hasUnsaved
          ? `
            <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
              <div class="field-grid-2">
                <button type="button" id="gm-save-btn" class="btn btn--primary btn--sm touch-btn">${isStaged ? 'Save to My Games' : 'Save Changes'}</button>
                ${isStaged ? `<button type="button" id="gm-discard-staged" class="btn btn--ghost btn--sm touch-btn">Discard</button>` : ''}
              </div>
            </div>
          `
          : ''
      }

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Game Rules</span></div>
        <div class="field">
          <label for="gm-name">Game Name</label>
          <input id="gm-name" type="text" class="input" value="${g.name}" />
        </div>
        <div class="insp-sub">${g.description}</div>
        <div class="field-grid-2">
          <div class="field">
            <label for="gm-speed">Speed</label>
            <select id="gm-speed" class="select">
              <option value="1400" ${(g.stepMs || 700) >= 1100 ? 'selected' : ''}>Slow</option>
              <option value="700" ${(g.stepMs || 700) > 350 && (g.stepMs || 700) < 1100 ? 'selected' : ''}>Normal</option>
              <option value="250" ${(g.stepMs || 700) <= 350 ? 'selected' : ''}>Fast</option>
            </select>
          </div>
          <div class="field">
            <label for="gm-dur">Duration (s)</label>
            <input id="gm-dur" type="number" class="input input--mono" min="10" max="300" value="${g.durationSec || 45}" />
          </div>
        </div>
        ${
          gType === 'lava'
            ? `
              <div class="field">
                <label for="gm-lava-pct">Safe Holds: ${g.safePercent ?? 45}%</label>
                <input id="gm-lava-pct" type="range" class="range-slider" min="15" max="80" step="5" value="${g.safePercent ?? 45}" />
              </div>
            `
            : gType === 'memory_trail'
              ? `
                <div class="field-grid-2">
                  <div class="field"><label for="gm-mem-len">Sequence Holds</label><input id="gm-mem-len" type="number" class="input input--mono" min="2" max="20" value="${g.sequenceLength || 6}" /></div>
                  <div class="field"><label for="gm-mem-rounds">Rounds</label><input id="gm-mem-rounds" type="number" class="input input--mono" min="1" max="10" value="${g.rounds || 3}" /></div>
                </div>
              `
              : `
                <div class="field-grid-2">
                  <div class="field"><label for="gm-sn-len">Snake Length</label><input id="gm-sn-len" type="number" class="input input--mono" min="2" max="12" value="${g.snakeLength || 4}" /></div>
                  <div class="field"><label for="gm-sn-targets">Food Targets</label><input id="gm-sn-targets" type="number" class="input input--mono" min="1" max="3" value="${g.targetCount || 1}" /></div>
                </div>
              `
        }
        ${
          g.selectedHolds?.length
            ? `
              <div class="spec-row"><span>Play Area</span><span>${g.selectedHolds.length} Custom Holds</span></div>
              <button type="button" id="gm-reset-area" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">Use Whole Wall</button>
            `
            : ''
        }
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">${colorHeading}</span></div>
        ${render16SwatchPicker(colorAttr, activeColorHex)}
        ${
          gType === 'lava'
            ? `
              <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Lava (Danger) Color</span></div>
              ${render16SwatchPicker('gm-lava-16', g.lavaColor)}
            `
            : ''
        }
      </div>

      <details class="adv-details">
        <summary class="adv-summary">Advanced</summary>
        <div class="adv-body">
          ${
            gType === 'lava'
              ? `
                <label class="switch-row ${g.dynamicLava ? 'is-active' : ''}">
                  <span class="switch-row__label">Moving Lava</span>
                  <span class="toggle-wrap"><input id="gm-lava-dyn" class="toggle-input" type="checkbox" ${g.dynamicLava ? 'checked' : ''} /><span class="toggle-track"></span></span>
                </label>
              `
              : gType === 'snake'
                ? `
                  <label class="switch-row ${g.growOnEat !== false ? 'is-active' : ''}">
                    <span class="switch-row__label">Grow After Eating Target</span>
                    <span class="toggle-wrap"><input id="gm-sn-grow" class="toggle-input" type="checkbox" ${g.growOnEat !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
                  </label>
                `
                : ''
          }
          <div class="field-grid-2">
            <button type="button" id="gm-dup" class="btn btn--ghost btn--sm touch-btn">Duplicate</button>
            <button type="button" id="gm-delete" class="btn btn--danger-ghost btn--sm touch-btn" ${g.isPreloaded && !isStaged ? 'disabled' : ''}>Delete</button>
          </div>
        </div>
      </details>
    `;
  }

  if (sec === 'hardware' || sec === 'export') {
    const inoCode = generateArduinoCode(state, validationReport);
    const { stats, controller } = validationReport;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Hardware &amp; Wiring</div>
          <div class="insp-sub mono">${activeLayout.presetKey} · ${stats.rows}×${stats.columns} · ${stats.totalLeds} LEDs</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">LED Wiring &amp; Controller</span></div>
        <div class="field-grid-2">
          <div class="field">
            <label for="hw-wiring">Wiring Order</label>
            <select id="hw-wiring" class="select">
              <option value="series" ${gridConfig.wiringMode !== 'parallel' ? 'selected' : ''}>Series ↑↓ (0 bottom-left)</option>
              <option value="parallel" ${gridConfig.wiringMode === 'parallel' ? 'selected' : ''}>Parallel Rows</option>
            </select>
          </div>
          <div class="field">
            <label for="hw-lph" title="Physical LED pixels wired under each climbing hold">LEDs per Hold</label>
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
        <button type="button" id="hw-sync-pp" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">Sync Purple-Print Wall</button>
        ${
          !validationReport.canGenerateArduino
            ? `<div class="insp-err">LEDs (${stats.totalLeds}) exceed ${controller.label} max (${controller.maxLeds}).</div>`
            : ''
        }
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Download Files</span></div>
        <div class="field-grid-2">
          <button type="button" id="exp-dl-ino" class="btn btn--primary btn--sm touch-btn">ESP (.ino)</button>
          <button type="button" id="exp-dl-h" class="btn btn--ghost btn--sm touch-btn">C Header (.h)</button>
          <button type="button" id="exp-dl-json" class="btn btn--ghost btn--sm touch-btn">JSON</button>
          <button type="button" id="exp-dl-csv" class="btn btn--ghost btn--sm touch-btn">CSV Map</button>
        </div>
        <button type="button" id="exp-copy-ino" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">${ICONS.copy()} Copy Sketch</button>
      </div>

      <details class="adv-details">
        <summary class="adv-summary">Advanced (Live ESP WebSocket &amp; Code)</summary>
        <div class="adv-body">
          <div class="field">
            <label for="hw-endpoint">WebSocket URL</label>
            <input id="hw-endpoint" type="text" class="input input--mono" value="${hardware.endpoint || 'ws://192.168.4.1:81'}" />
          </div>
          <div class="field-grid-2">
            <button type="button" id="hw-connect" class="btn btn--ghost btn--sm touch-btn">Connect</button>
            <button type="button" id="hw-disconnect" class="btn btn--ghost btn--sm touch-btn">Disconnect</button>
          </div>
          ${transport.hardwareError ? `<div class="insp-err">${transport.hardwareError}</div>` : ''}
          <pre class="code-preview mono">${inoCode.replace(/</g, '&lt;')}</pre>
        </div>
      </details>
    `;
  }

  // Default: Route Editor
  const r = activeRoute;
  const isDirty = r && (r.isDraft || state.dirtyEntityKey === `route:${r.id}`);
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${r ? r.name : 'Route Editor'}</div>
        <div class="insp-sub">Start ${r?.startHoldIds?.length || 0} · Mid ${r?.selectedHoldIds?.length || 0} · Foot ${r?.footHoldIds?.length || 0} · End ${r?.finishHoldIds?.length || 0}</div>
      </div>
    </div>

    <!-- Route Wall Preview Playback inside Controls -->
    <div id="insp-playback-bar" class="insp-section">
      ${buildPlaybackButtonsHtml(playback)}
    </div>

    ${
      isDirty
        ? `
          <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
            <div class="field-grid-2">
              <button type="button" id="rt-save-btn" class="btn btn--primary btn--sm touch-btn">Save Changes</button>
              ${r.isDraft ? `<button type="button" id="draft-discard-btn" data-draft-kind="route" data-draft-id="${r.id}" class="btn btn--ghost btn--sm touch-btn">Discard</button>` : ''}
            </div>
          </div>
        `
        : ''
    }

    ${
      r
        ? `
          ${renderPaintControls(state)}

          <div class="insp-section">
            <div class="cfg-head"><span class="cfg-title">Route Details</span></div>
            <div class="field-grid-2">
              <div class="field">
                <label for="rt-name">Name</label>
                <input id="rt-name" type="text" class="input" value="${r.name}" />
              </div>
              <div class="field">
                <label for="rt-diff">Grade</label>
                <select id="rt-diff" class="select">
                  ${['Easy', 'Medium', 'Hard', 'Pro'].map((d) => `<option value="${d}" ${r.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>

          <details class="adv-details">
            <summary class="adv-summary">Advanced (Starters &amp; Route Actions)</summary>
            <div class="adv-body">
              <div class="field-grid-3">
                <button type="button" id="rt-dup" class="btn btn--ghost btn--sm touch-btn">Duplicate</button>
                <button type="button" id="rt-clear" class="btn btn--danger-ghost btn--sm touch-btn">Clear</button>
                <button type="button" id="rt-del" class="btn btn--danger-ghost btn--sm touch-btn" ${state.routes.length > 1 ? '' : 'disabled'}>Delete</button>
              </div>
              <div class="cfg-head" style="margin-top:4px;"><span class="cfg-title">Sample Starter Routes</span></div>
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

  container.querySelector('#draft-save-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    actions.saveDraftItem(btn.dataset.draftKind, btn.dataset.draftId);
  });
  container.querySelector('#draft-discard-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    actions.discardDraftItem(btn.dataset.draftKind, btn.dataset.draftId);
  });

  container.querySelector('#qa-undo')?.addEventListener('click', () => actions.undo());
  container.querySelector('#qa-redo')?.addEventListener('click', () => actions.redo());
  container.querySelectorAll('[data-gesture]').forEach((b) => {
    b.addEventListener('click', () => actions.setInteractionGesture(b.dataset.gesture));
  });
  container.querySelectorAll('[data-paint-role]').forEach((b) => {
    b.addEventListener('click', () => actions.setPaintRole(b.dataset.paintRole));
  });
  container.querySelector('#qa-toggle-16')?.addEventListener('click', () => actions.toggle16Palette());
  container.querySelectorAll('[data-pick-16]').forEach((b) => {
    b.addEventListener('click', () => actions.setPaintRole('custom', b.dataset.pick16));
  });

  if (selectedHolds.length > 0 && state.activeStudioSection !== 'export' && state.activeStudioSection !== 'hardware' && state.activeStudioSection !== 'route_library') {
    const ids = selectedHolds.map((h) => h.id);
    container.querySelector('#insp-clear-sel')?.addEventListener('click', () => actions.clearSelection());
    container.querySelectorAll('[data-sel-role]').forEach((b) => {
      b.addEventListener('click', () => actions.addHoldsToRoute(ids, b.dataset.selRole));
    });
    container.querySelector('#insp-rt-rem')?.addEventListener('click', () => actions.removeHoldsFromRoute(ids));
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
      b.addEventListener('click', () => actions.updateSelectedHolds({ color: b.dataset.selColor16 }));
    });
    container.querySelector('#insp-hold-off')?.addEventListener('click', () => actions.updateSelectedHolds({ color: '#27272e' }));
    container.querySelector('#insp-hold-enabled')?.addEventListener('change', (e) => actions.updateSelectedHolds({ enabled: e.target.checked }));
    return;
  }

  // Wall Lighting (Freestyle)
  container.querySelectorAll('[data-ls-tool]').forEach((b) => {
    b.addEventListener('click', () => actions.setLightingTool(b.dataset.lsTool));
  });
  container.querySelector('#ls-bright')?.addEventListener('change', (e) => actions.setLightingBrightness(Number(e.target.value)));
  container.querySelectorAll('[data-ls-color-16]').forEach((b) => {
    b.addEventListener('click', () => {
      if ((state.lightingTool || 'fill') === 'paint') actions.setPaintRole('custom', b.dataset.lsColor16);
      else actions.applyGlobalColor(b.dataset.lsColor16, state.lightingBrightness);
    });
  });
  container.querySelector('#ls-apply-all')?.addEventListener('click', () => actions.applyGlobalColor(state.activeColor, state.lightingBrightness));
  container.querySelector('#ls-off-all')?.addEventListener('click', () => actions.applyGlobalColor('#27272e', 0));

  // Route Editor
  container.querySelector('#rt-save-btn')?.addEventListener('click', () => actions.saveActiveRouteChanges());
  container.querySelector('#rt-name')?.addEventListener('change', (e) => actions.updateActiveRoute({ name: e.target.value }));
  container.querySelector('#rt-diff')?.addEventListener('change', (e) => actions.updateActiveRoute({ difficulty: e.target.value }));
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
  container.querySelectorAll('[data-pat-color-16]').forEach((b) => {
    b.addEventListener('click', () => actions.setPatternColor(b.dataset.patColor16));
  });
  container.querySelector('#pat-save-route')?.addEventListener('click', () => {
    const pat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId);
    if (pat) actions.savePatternAsRoute(pat);
  });

  // Animations (LIGHTSYNC controls — update live playback if running)
  const updateAndRestartAnim = (patch) => {
    actions.updateAnimation(state.activeAnimation.id, patch);
    if (['playing', 'paused'].includes(playback.getState().status)) {
      const updated = { ...state.activeAnimation, ...patch };
      playback.startAnimation(updated, state.activeLayout);
    }
  };
  container.querySelector('#anim-name')?.addEventListener('change', (e) => actions.renameAnimation(state.activeAnimation.id, e.target.value));
  container.querySelector('#anim-type')?.addEventListener('change', (e) => updateAndRestartAnim({ type: e.target.value }));
  container.querySelector('#anim-rate')?.addEventListener('change', (e) => updateAndRestartAnim({ rate: Number(e.target.value) }));
  container.querySelector('#anim-bright')?.addEventListener('change', (e) => updateAndRestartAnim({ brightness: Number(e.target.value) }));
  container.querySelector('#anim-dir')?.addEventListener('change', (e) => updateAndRestartAnim({ direction: e.target.value }));
  container.querySelector('#anim-dur')?.addEventListener('change', (e) => updateAndRestartAnim({ durationSec: Number(e.target.value) }));
  container.querySelectorAll('[data-anim-color-16]').forEach((b) => {
    b.addEventListener('click', () => updateAndRestartAnim({ color: b.dataset.animColor16 }));
  });
  container.querySelectorAll('[data-anim-sec-16]').forEach((b) => {
    b.addEventListener('click', () => updateAndRestartAnim({ secondaryColor: b.dataset.animSec16 }));
  });
  container.querySelector('#anim-clear-zone')?.addEventListener('click', () => updateAndRestartAnim({ targetHolds: [] }));
  container.querySelector('#anim-dup-btn')?.addEventListener('click', () => actions.duplicateAnimation(state.activeAnimation.id));
  container.querySelector('#anim-del-btn')?.addEventListener('click', () => {
    if (window.confirm(`Delete animation "${state.activeAnimation.name}"?`)) actions.deleteAnimation(state.activeAnimation.id);
  });

  // Games
  container.querySelector('#gm-save-btn')?.addEventListener('click', () => actions.saveDraftItem('game', state.activeGame.id));
  container.querySelector('#gm-discard-staged')?.addEventListener('click', () => actions.discardStagedGame());
  container.querySelector('#gm-name')?.addEventListener('change', (e) => actions.renameGame(state.activeGame.id, e.target.value));
  container.querySelector('#gm-speed')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { stepMs: Number(e.target.value) }));
  container.querySelector('#gm-dur')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { durationSec: Number(e.target.value) }));
  container.querySelector('#gm-lava-pct')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { safePercent: Number(e.target.value) }));
  container.querySelector('#gm-lava-dyn')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { dynamicLava: e.target.checked }));
  container.querySelectorAll('[data-gm-safe-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { safeColor: b.dataset.gmSafe16 }));
  });
  container.querySelectorAll('[data-gm-lava-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { lavaColor: b.dataset.gmLava16 }));
  });
  container.querySelector('#gm-mem-len')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { sequenceLength: Number(e.target.value) }));
  container.querySelector('#gm-mem-rounds')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { rounds: Number(e.target.value) }));
  container.querySelectorAll('[data-gm-hi-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { highlightColor: b.dataset.gmHi16 }));
  });
  container.querySelector('#gm-sn-len')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { snakeLength: Number(e.target.value) }));
  container.querySelector('#gm-sn-targets')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { targetCount: Number(e.target.value) }));
  container.querySelector('#gm-sn-grow')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { growOnEat: e.target.checked, growthRate: e.target.checked ? 1 : 0 }));
  container.querySelectorAll('[data-gm-snake-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { snakeColor: b.dataset.gmSnake16 }));
  });
  container.querySelector('#gm-reset-area')?.addEventListener('click', () => actions.clearActiveGameHolds());
  container.querySelector('#gm-dup')?.addEventListener('click', () => actions.duplicateGame(state.activeGame.id));
  container.querySelector('#gm-delete')?.addEventListener('click', () => {
    if (window.confirm(`Delete game "${state.activeGame.name}"?`)) actions.deleteGame(state.activeGame.id);
  });

  // Hardware & Export
  container.querySelector('#hw-wiring')?.addEventListener('change', (e) => actions.updateLedConfig({ wiringMode: e.target.value }));
  container.querySelector('#hw-lph')?.addEventListener('change', (e) => actions.updateLedConfig({ ledsPerHold: Number(e.target.value) }));
  container.querySelector('#hw-sync-pp')?.addEventListener('click', () => actions.syncFromPurplePrint());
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
      actions.notifyToast('Copied sketch to clipboard', 'success');
    } catch {
      actions.notifyToast('Clipboard unavailable', 'error');
    }
  });
}
