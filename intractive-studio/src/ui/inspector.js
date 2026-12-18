/**
 * Right Sidebar — Contextual Inspector & Studio Panels.
 * Adapts dynamically to Single Hold, Multi-Hold, Whole Wall/Stats, Lighting Studio,
 * Animation Studio, Agent/Game Config, Wall Layouts, Hardware Settings, or Export & Deploy.
 */

import {
  ANIMATION_TYPES,
  CONTROLLER_PROFILES,
  HOLD_SHAPES,
  HOLD_TYPES,
  LED_CHIPSETS,
  NAMED_PALETTES
} from '../engine/constants.js?v=1';
import {
  downloadTextFile,
  generateArduinoCode,
  generateHoldCsv,
  generateProjectJson,
  validateAndComputeStats
} from '../engine/exporters.js?v=1';
import { hexToRgb, rgbToHex } from '../engine/protocol.js?v=1';
import { ICONS } from './icons.js?v=1';

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : Math.round((d / max) * 100);
  const v = Math.round(max * 100);
  return { h, s, v };
}

function hsvToHex(h, s, v) {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;
  const f = (n, k = (n + h / 60) % 6) => vn - vn * sn * Math.max(Math.min(k, 4 - k, 1), 0);
  return rgbToHex(Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255));
}

export function renderInspector(container, state, actions, transport, playback) {
  const { activeLayout, selectedHoldIds, animations, games, agents, hardware } = state;
  const validationReport = validateAndComputeStats(activeLayout, hardware, animations, games);
  const selectedHolds = activeLayout.holds.filter((h) => selectedHoldIds.includes(h.id));

  let bodyHtml = '';
  if (selectedHolds.length === 1) {
    bodyHtml = renderSingleHoldInspector(selectedHolds[0], state);
  } else if (selectedHolds.length > 1) {
    bodyHtml = renderMultiHoldInspector(selectedHolds, state);
  } else {
    bodyHtml = renderSectionInspector(state, validationReport, transport, playback);
  }

  container.innerHTML = `<div class="inspector-scroll">${bodyHtml}</div>`;
  wireInspectorEvents(container, state, actions, transport, playback, validationReport, selectedHolds);
}

function renderSingleHoldInspector(hold, state) {
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">Hold #${hold.id}</div>
        <div class="insp-sub mono">R${hold.row} · C${hold.col} · (${hold.x}, ${hold.y}) mm</div>
      </div>
      <button type="button" class="btn btn--ghost btn--xs" id="insp-clear-sel">Clear</button>
    </div>

    <div class="insp-section">
      <div class="insp-actions-row">
        <button type="button" class="btn btn--ghost btn--xs" id="insp-copy-hold">${ICONS.copy()} Copy</button>
        <button type="button" class="btn btn--ghost btn--xs" id="insp-paste-hold" ${state.clipboardHold ? '' : 'disabled'}>Paste</button>
        <button type="button" class="btn btn--ghost btn--xs" id="insp-sel-row">Row ${hold.row}</button>
        <button type="button" class="btn btn--ghost btn--xs" id="insp-sel-col">Col ${hold.col}</button>
      </div>
    </div>

    <div class="insp-section">
      <label class="switch-row ${hold.enabled ? 'is-active' : ''}">
        <span class="switch-row__label">Hold Enabled</span>
        <span class="toggle-wrap">
          <input id="insp-hold-enabled" class="toggle-input" type="checkbox" ${hold.enabled ? 'checked' : ''} />
          <span class="toggle-track"></span>
        </span>
      </label>

      <div class="field-grid-2">
        <div class="field">
          <label for="insp-hold-shape">Physical Shape</label>
          <select id="insp-hold-shape" class="select">
            ${HOLD_SHAPES.map((s) => `<option value="${s.id}" ${hold.physicalShape === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="insp-light-shape">Lighting Shape</label>
          <select id="insp-light-shape" class="select">
            ${HOLD_SHAPES.map((s) => `<option value="${s.id}" ${(hold.lightShape || 'circle') === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="field-grid-2">
        <div class="field">
          <label for="insp-hold-type">Hold Type</label>
          <select id="insp-hold-type" class="select">
            ${HOLD_TYPES.map((t) => `<option value="${t.id}" ${hold.holdType === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="insp-led-addr">LED Address</label>
          <input id="insp-led-addr" class="input input--mono" type="number" min="0" max="2048" step="1" value="${hold.ledAddress}" />
        </div>
      </div>
    </div>

    <div class="insp-section">
      <div class="cfg-head">
        <span class="cfg-title">LED Color &amp; Intensity</span>
        <span class="cfg-value mono">${hold.color.toUpperCase()}</span>
      </div>
      <div class="color-row">
        <input id="insp-color-picker" type="color" class="qa-color-input" value="${hold.color}" />
        <input id="insp-color-hex" type="text" class="input input--mono" value="${hold.color}" maxlength="7" />
      </div>
      <div class="swatch-strip">
        ${['#7c3aed', '#22c55e', '#3b82f6', '#ef4444', '#eab308', '#ffffff', '#27272e']
          .map(
            (c) =>
              `<button type="button" class="swatch-dot" style="background:${c};" data-quick-color="${c}" title="${c}"></button>`
          )
          .join('')}
      </div>
      <div class="field">
        <label for="insp-brightness">Brightness (${hold.brightness}%)</label>
        <input id="insp-brightness" type="range" class="range-slider" min="0" max="100" value="${hold.brightness}" />
      </div>
    </div>

    <div class="insp-section">
      <div class="field">
        <label for="insp-hold-anim">Assigned Animation</label>
        <select id="insp-hold-anim" class="select">
          <option value="">None (Static)</option>
          ${state.animations.map((a) => `<option value="${a.id}" ${hold.animationId === a.id ? 'selected' : ''}>${a.name}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="insp-hold-game">Assigned Game</label>
        <select id="insp-hold-game" class="select">
          <option value="">Unassigned</option>
          ${state.games.map((g) => `<option value="${g.id}" ${hold.gameId === g.id ? 'selected' : ''}>${g.name}</option>`).join('')}
        </select>
      </div>
      <div class="insp-actions-row">
        <button type="button" class="btn btn--ghost btn--xs" id="insp-sel-same-color">Same Color</button>
        <button type="button" class="btn btn--ghost btn--xs" id="insp-sel-same-type">Same Type</button>
      </div>
    </div>
  `;
}

function renderMultiHoldInspector(holds, state) {
  const sample = holds[0];
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${holds.length} Holds Selected</div>
        <div class="insp-sub mono">Bulk Property Editor</div>
      </div>
      <button type="button" class="btn btn--ghost btn--xs" id="insp-clear-sel">Clear</button>
    </div>

    <div class="insp-section">
      <div class="insp-actions-row">
        <button type="button" class="btn btn--ghost btn--xs" id="insp-copy-hold">${ICONS.copy()} Copy 1st</button>
        <button type="button" class="btn btn--ghost btn--xs" id="insp-paste-hold" ${state.clipboardHold ? '' : 'disabled'}>Paste All</button>
        <button type="button" class="btn btn--ghost btn--xs" id="insp-invert-sel">Invert</button>
      </div>
    </div>

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">Bulk Color</span></div>
      <div class="color-row">
        <input id="insp-bulk-color" type="color" class="qa-color-input" value="${sample.color}" />
        <button type="button" id="insp-apply-bulk-color" class="btn btn--primary btn--sm" style="flex:1;justify-content:center;">Apply to ${holds.length}</button>
      </div>
      <div class="swatch-strip">
        ${['#7c3aed', '#22c55e', '#3b82f6', '#ef4444', '#eab308', '#ffffff', '#27272e']
          .map((c) => `<button type="button" class="swatch-dot" style="background:${c};" data-quick-color="${c}"></button>`)
          .join('')}
      </div>
      <div class="field">
        <label for="insp-bulk-brightness">Bulk Brightness (${sample.brightness}%)</label>
        <input id="insp-bulk-brightness" type="range" class="range-slider" min="0" max="100" value="${sample.brightness}" />
      </div>
    </div>

    <div class="insp-section">
      <div class="field-grid-2">
        <div class="field">
          <label for="insp-bulk-shape">Physical Shape</label>
          <select id="insp-bulk-shape" class="select">
            <option value="">-- Keep --</option>
            ${HOLD_SHAPES.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="insp-bulk-type">Hold Type</label>
          <select id="insp-bulk-type" class="select">
            <option value="">-- Keep --</option>
            ${HOLD_TYPES.map((t) => `<option value="${t.id}">${t.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="field">
        <label for="insp-bulk-anim">Assign Animation</label>
        <select id="insp-bulk-anim" class="select">
          <option value="">-- Choose --</option>
          ${state.animations.map((a) => `<option value="${a.id}">${a.name}</option>`).join('')}
        </select>
      </div>

      <div class="field-grid-2">
        <button type="button" class="btn btn--ghost btn--sm" id="insp-bulk-enable">Enable All</button>
        <button type="button" class="btn btn--ghost btn--sm" id="insp-bulk-disable">Disable All</button>
      </div>
    </div>
  `;
}

function renderSectionInspector(state, validationReport, transport, playback) {
  const sec = state.activeStudioSection;
  const { activeLayout, activeAnimation, activeGame, activeAgent, hardware } = state;
  const stats = validationReport.stats;

  if (sec === 'lighting') {
    const rgb = hexToRgb(state.activeColor);
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Lighting Studio</div>
          <div class="insp-sub">RGB / HSV Hold Configurator</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="color-row">
          <input id="ls-color-picker" type="color" class="qa-color-input" value="${state.activeColor}" />
          <input id="ls-hex" type="text" class="input input--mono" value="${state.activeColor}" maxlength="7" />
          <button type="button" class="btn btn--ghost btn--xs" id="ls-save-swatch">+ Dock</button>
        </div>

        <div class="field-grid-3">
          <div class="field"><label>R</label><input id="ls-r" type="number" class="input input--mono" min="0" max="255" value="${rgb.r}" /></div>
          <div class="field"><label>G</label><input id="ls-g" type="number" class="input input--mono" min="0" max="255" value="${rgb.g}" /></div>
          <div class="field"><label>B</label><input id="ls-b" type="number" class="input input--mono" min="0" max="255" value="${rgb.b}" /></div>
        </div>

        <div class="field-grid-3">
          <div class="field"><label>H°</label><input id="ls-h" type="number" class="input input--mono" min="0" max="360" value="${hsv.h}" /></div>
          <div class="field"><label>S%</label><input id="ls-s" type="number" class="input input--mono" min="0" max="100" value="${hsv.s}" /></div>
          <div class="field"><label>V%</label><input id="ls-v" type="number" class="input input--mono" min="0" max="100" value="${hsv.v}" /></div>
        </div>

        <div class="field-grid-2">
          <button type="button" id="ls-apply-sel" class="btn btn--primary btn--sm" ${state.selectedHoldIds.length ? '' : 'disabled'}>Selection (${state.selectedHoldIds.length})</button>
          <button type="button" id="ls-apply-all" class="btn btn--ghost btn--sm">Apply All</button>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Custom Palette Dock</span></div>
        <div class="swatch-strip">
          ${state.customPalette
            .map((c) => `<button type="button" class="swatch-dot" style="background:${c};" data-ls-swatch="${c}" title="${c}"></button>`)
            .join('')}
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Named Palettes</span></div>
        <div class="palette-list">
          ${NAMED_PALETTES.map(
            (p) => `
              <div class="palette-row">
                <span class="palette-row__name">${p.name}</span>
                <div class="swatch-strip" style="margin:0;">
                  ${p.colors.map((c) => `<button type="button" class="swatch-dot" style="background:${c};" data-ls-swatch="${c}"></button>`).join('')}
                </div>
              </div>
            `
          ).join('')}
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Quick Selection</span></div>
        <div class="insp-actions-row">
          <button type="button" class="btn btn--ghost btn--xs" id="ls-sel-all">Select All</button>
          <button type="button" class="btn btn--ghost btn--xs" id="ls-sel-invert">Invert</button>
          <button type="button" class="btn btn--ghost btn--xs" id="ls-sel-clear">Clear</button>
        </div>
      </div>
    `;
  }

  if (sec === 'animations') {
    const a = activeAnimation;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Animation Studio</div>
          <div class="insp-sub">${a.name}</div>
        </div>
        <button type="button" class="btn btn--ghost btn--xs" id="anim-new-btn">+ New</button>
      </div>

      <div class="insp-section">
        <div class="field">
          <label for="anim-preset-select">Active Animation</label>
          <select id="anim-preset-select" class="select">
            ${state.animations.map((an) => `<option value="${an.id}" ${an.id === a.id ? 'selected' : ''}>${an.name}</option>`).join('')}
          </select>
        </div>

        <div class="field">
          <label for="anim-type">Effect Type</label>
          <select id="anim-type" class="select">
            ${ANIMATION_TYPES.map((t) => `<option value="${t.id}" ${a.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
          </select>
        </div>

        <div class="field">
          <label for="anim-speed">Speed (${a.speed})</label>
          <input id="anim-speed" type="range" class="range-slider" min="1" max="100" value="${a.speed}" />
        </div>

        <div class="field-grid-2">
          <div class="field">
            <label for="anim-duration">Duration (ms)</label>
            <input id="anim-duration" type="number" class="input input--mono" min="400" max="30000" step="200" value="${a.durationMs}" />
          </div>
          <div class="field">
            <label for="anim-direction">Direction</label>
            <select id="anim-direction" class="select">
              <option value="forward" ${a.direction === 'forward' ? 'selected' : ''}>Forward</option>
              <option value="reverse" ${a.direction === 'reverse' ? 'selected' : ''}>Reverse</option>
            </select>
          </div>
        </div>

        <div class="field">
          <label for="anim-bright">Brightness (${a.brightness}%)</label>
          <input id="anim-bright" type="range" class="range-slider" min="5" max="100" value="${a.brightness}" />
        </div>

        <label class="switch-row ${a.loop ? 'is-active' : ''}">
          <span class="switch-row__label">Loop Playback</span>
          <span class="toggle-wrap">
            <input id="anim-loop" class="toggle-input" type="checkbox" ${a.loop ? 'checked' : ''} />
            <span class="toggle-track"></span>
          </span>
        </label>
      </div>

      <div class="insp-section">
        <div class="cfg-head">
          <span class="cfg-title">Colors &amp; Targets</span>
          <span class="cfg-value mono">${a.targetHolds?.length ? `${a.targetHolds.length} holds` : 'All holds'}</span>
        </div>
        <div class="color-row">
          <input id="anim-c1" type="color" class="qa-color-input" value="${a.colors?.[0] || '#8b5cf6'}" title="Primary animation color" />
          <input id="anim-c2" type="color" class="qa-color-input" value="${a.colors?.[1] || '#22c55e'}" title="Secondary animation color" />
          <button type="button" class="btn btn--ghost btn--xs" id="anim-bind-sel" ${state.selectedHoldIds.length ? '' : 'disabled'}>Bind Sel (${state.selectedHoldIds.length})</button>
          <button type="button" class="btn btn--ghost btn--xs" id="anim-bind-all">All</button>
        </div>

        ${
          a.type === 'custom_sequence'
            ? `
              <div class="seq-editor">
                <div class="cfg-head" style="margin-top:6px;">
                  <span class="cfg-title">Sequence Steps</span>
                  <button type="button" class="btn btn--ghost btn--xs" id="anim-add-step">+ Step</button>
                </div>
                ${(a.steps || [])
                  .map(
                    (st, i) => `
                      <div class="seq-step-row">
                        <span class="mono">#${i + 1}</span>
                        <span class="swatch-dot" style="background:${st.color};"></span>
                        <span style="flex:1;font-size:11px;">${st.label} (${st.holdIds?.length || 'All'})</span>
                        <span class="mono" style="font-size:10.5px;">${st.durationMs}ms</span>
                      </div>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }

        <button type="button" id="anim-run-btn" class="btn btn--primary btn--sm" style="width:100%;justify-content:center;margin-top:4px;">
          ${ICONS.play()} Preview in Simulator
        </button>
      </div>
    `;
  }

  if (sec === 'games' || sec === 'agents') {
    const isAgent = sec === 'agents';
    const g = activeGame;
    const ag = activeAgent;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${isAgent ? ag.name : g.name}</div>
          <div class="insp-sub">${isAgent ? `${ag.category} Agent` : `${g.category} · ${g.difficulty}`}</div>
        </div>
        <button type="button" class="btn btn--ghost btn--xs" id="game-new-btn">+ New</button>
      </div>

      ${
        isAgent
          ? `
            <div class="insp-section">
              <div class="field"><label>Description</label><div class="insp-sub">${ag.description}</div></div>
              <div class="field-grid-2">
                <div class="field"><label for="ag-interval">Interval (ms)</label><input id="ag-interval" type="number" class="input input--mono" value="${ag.intervalMs}" min="200" step="100" /></div>
                <div class="field"><label for="ag-seed">Deterministic Seed</label><input id="ag-seed" type="number" class="input input--mono" value="${ag.seed}" /></div>
              </div>
              <div class="field">
                <label for="ag-game">Test Associated Game</label>
                <select id="ag-game" class="select">
                  ${state.games.map((gm) => `<option value="${gm.id}" ${gm.id === activeGame.id ? 'selected' : ''}>${gm.name}</option>`).join('')}
                </select>
              </div>
              <button type="button" id="game-run-btn" class="btn btn--primary btn--sm" style="width:100%;justify-content:center;">${ICONS.play()} Run Agent Simulation</button>
            </div>
          `
          : `
            <div class="insp-section">
              <div class="insp-sub">${g.description}</div>
              <div class="field-grid-2">
                <div class="field">
                  <label for="gm-diff">Difficulty</label>
                  <select id="gm-diff" class="select">
                    ${['Easy', 'Medium', 'Hard', 'Pro'].map((d) => `<option value="${d}" ${g.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="gm-step">Step Timing (ms)</label>
                  <input id="gm-step" type="number" class="input input--mono" min="200" max="5000" step="50" value="${g.stepMs}" />
                </div>
              </div>
              <div class="field-grid-3">
                <div class="field"><label>Start</label><input id="gm-c-start" type="color" class="qa-color-input" style="width:100%;" value="${g.startColor}" /></div>
                <div class="field"><label>Active</label><input id="gm-c-active" type="color" class="qa-color-input" style="width:100%;" value="${g.activeColor}" /></div>
                <div class="field"><label>Finish</label><input id="gm-c-finish" type="color" class="qa-color-input" style="width:100%;" value="${g.finishColor}" /></div>
              </div>
              <div class="field"><label for="gm-rules">Rules</label><input id="gm-rules" type="text" class="input" value="${g.rules}" /></div>
              <div class="field-grid-2">
                <button type="button" class="btn btn--ghost btn--xs" id="gm-bind-holds" ${state.selectedHoldIds.length ? '' : 'disabled'}>Bind Sel (${state.selectedHoldIds.length})</button>
                <button type="button" class="btn btn--ghost btn--xs" id="gm-clear-holds">Auto Seeded</button>
              </div>
              <div class="insp-sub mono">Assigned holds: ${g.selectedHolds?.length ? `${g.selectedHolds.length} custom` : 'Auto bottom→top route'}</div>
              <button type="button" id="game-run-btn" class="btn btn--primary btn--sm" style="width:100%;justify-content:center;">${ICONS.play()} Simulate Game</button>
            </div>
          `
      }
    `;
  }

  if (sec === 'wall_layouts') {
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Wall Layouts</div>
          <div class="insp-sub">${activeLayout.sourceLabel}</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Purple-Print Integration</span></div>
        <button type="button" id="wl-import-pp" class="btn btn--primary btn--sm" style="width:100%;justify-content:center;">
          Sync Active Purple-Print Wall
        </button>
        <div class="field-grid-2">
          <button type="button" id="wl-dup" class="btn btn--ghost btn--xs">Duplicate Current</button>
          <label class="btn btn--ghost btn--xs" style="justify-content:center;cursor:pointer;">
            Import JSON<input id="wl-import-json" type="file" accept=".json" hidden />
          </label>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Create Custom Layout</span></div>
        <div class="field-grid-2">
          <div class="field"><label for="wl-w">Width (ft)</label><input id="wl-w" type="number" class="input input--mono" min="4" max="32" value="${activeLayout.widthFt}" /></div>
          <div class="field"><label for="wl-h">Height (ft)</label><input id="wl-h" type="number" class="input input--mono" min="6" max="20" value="${activeLayout.heightFt}" /></div>
        </div>
        <label class="switch-row">
          <span class="switch-row__label">Include 1 ft Kicker</span>
          <span class="toggle-wrap"><input id="wl-kicker" class="toggle-input" type="checkbox" ${activeLayout.includeKicker ? 'checked' : ''} /><span class="toggle-track"></span></span>
        </label>
        <button type="button" id="wl-create-custom" class="btn btn--ghost btn--sm" style="width:100%;justify-content:center;">Create Custom Wall</button>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">LED Address Remap</span></div>
        <div class="field-grid-2">
          <button type="button" id="wl-remap-series" class="btn btn--ghost btn--xs">Serpentine ↑↓</button>
          <button type="button" id="wl-remap-parallel" class="btn btn--ghost btn--xs">Parallel Rows</button>
        </div>
      </div>
    `;
  }

  if (sec === 'hardware') {
    const chipset = LED_CHIPSETS.find((c) => c.id === hardware.ledType) || LED_CHIPSETS[0];
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Hardware Settings</div>
          <div class="insp-sub">${transport.mode.toUpperCase()} Transport</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="field">
          <label for="hw-controller">Controller Board</label>
          <select id="hw-controller" class="select">
            ${CONTROLLER_PROFILES.map((c) => `<option value="${c.id}" ${hardware.controller === c.id ? 'selected' : ''}>${c.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-grid-2">
          <div class="field">
            <label for="hw-chipset">LED Chipset</label>
            <select id="hw-chipset" class="select">
              ${LED_CHIPSETS.map((l) => `<option value="${l.id}" ${hardware.ledType === l.id ? 'selected' : ''}>${l.id}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="hw-order">Color Order</label>
            <select id="hw-order" class="select">
              ${chipset.colorOrders.map((o) => `<option value="${o}" ${hardware.colorOrder === o ? 'selected' : ''}>${o}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field-grid-3">
          <div class="field"><label for="hw-pin">Data Pin</label><input id="hw-pin" type="number" class="input input--mono" min="0" max="48" value="${hardware.dataPin}" /></div>
          <div class="field"><label for="hw-bright">Max Bri%</label><input id="hw-bright" type="number" class="input input--mono" min="10" max="100" value="${hardware.brightnessLimit}" /></div>
          <div class="field"><label for="hw-psu">PSU (A)</label><input id="hw-psu" type="number" class="input input--mono" min="2" max="120" value="${hardware.powerSupplyAmps}" /></div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Physical ESP WebSocket</span></div>
        <div class="field">
          <input id="hw-endpoint" type="text" class="input input--mono" value="${hardware.endpoint}" placeholder="ws://192.168.4.1:81" />
        </div>
        <div class="field-grid-2">
          <button type="button" id="hw-connect" class="btn btn--primary btn--sm">Connect WS</button>
          <button type="button" id="hw-disconnect" class="btn btn--ghost btn--sm">Disconnect</button>
        </div>
        ${transport.hardwareError ? `<div class="insp-err">${transport.hardwareError}</div>` : ''}
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Compatibility Checks</span></div>
        <div class="check-list" style="margin-top:0;">
          ${validationReport.checks
            .map(
              (c) => `
                <div class="check-item">
                  <span>${c.label}</span>
                  <span class="mono" style="color:${c.passed ? 'var(--success)' : c.severity === 'error' ? 'var(--danger)' : 'var(--accent-soft)'}">${
                    c.passed ? 'OK' : c.severity === 'error' ? 'ERR' : 'WARN'
                  }</span>
                </div>
              `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  if (sec === 'export') {
    const inoCode = generateArduinoCode(state, validationReport);
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Export &amp; Deploy</div>
          <div class="insp-sub mono">${validationReport.canGenerateArduino ? 'Arduino Ready' : 'Fix Errors First'}</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="check-list" style="margin-top:0;">
          ${validationReport.checks
            .map(
              (c) => `
                <div class="check-item">
                  <span>${c.label}</span>
                  <span class="mono" style="color:${c.passed ? 'var(--success)' : c.severity === 'error' ? 'var(--danger)' : 'var(--accent-soft)'}">${
                    c.passed ? 'PASS' : c.severity === 'error' ? 'BLOCK' : 'WARN'
                  }</span>
                </div>
              `
            )
            .join('')}
        </div>
      </div>

      <div class="insp-section">
        <div class="field-grid-3">
          <button type="button" id="exp-dl-ino" class="btn btn--primary btn--xs" ${validationReport.canGenerateArduino ? '' : 'disabled'}>Arduino .ino</button>
          <button type="button" id="exp-dl-json" class="btn btn--ghost btn--xs">Project JSON</button>
          <button type="button" id="exp-dl-csv" class="btn btn--ghost btn--xs">Hold CSV</button>
        </div>
        <pre class="code-preview mono">${inoCode.replace(/</g, '&lt;')}</pre>
      </div>
    `;
  }

  // Default: Overview / Whole Wall Statistics & Configuration Summary
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${activeLayout.name}</div>
        <div class="insp-sub mono">${activeLayout.widthFt}×${activeLayout.heightFt} ft (${activeLayout.widthMm}×${activeLayout.heightMm} mm)</div>
      </div>
    </div>

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">Wall &amp; LED Statistics</span></div>
      <div class="spec-list">
        <div class="spec-row"><span>Physical Holds</span><span>${stats.totalHolds}</span></div>
        <div class="spec-row"><span>Active / Disabled</span><span>${stats.activeHolds} / ${stats.disabledHolds}</span></div>
        <div class="spec-row"><span>Programmable LEDs</span><span>${stats.totalLeds}</span></div>
        <div class="spec-row"><span>Unique Colors</span><span>${stats.uniqueColors}</span></div>
        <div class="spec-row"><span>Anim / Game Assigned</span><span>${stats.animationAssigned} / ${stats.gameAssigned}</span></div>
        <div class="spec-row"><span>Unassigned / Duplicate</span><span>${stats.unassignedHolds} / ${stats.duplicateAddressesCount}</span></div>
        <div class="spec-row"><span>Est. Peak Power</span><span>${stats.estimatedPeakWatts} W (${stats.estimatedPeakAmps} A @ ${stats.supplyVolts}V)</span></div>
      </div>
    </div>

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">Select Holds</span></div>
      <div class="field-grid-2">
        <button type="button" id="ov-sel-all" class="btn btn--ghost btn--xs">Select All</button>
        <button type="button" id="ov-open-lighting" class="btn btn--ghost btn--xs">Lighting Studio</button>
        <button type="button" id="ov-open-anims" class="btn btn--ghost btn--xs">Animations</button>
        <button type="button" id="ov-open-export" class="btn btn--primary btn--xs">Export &amp; Deploy</button>
      </div>
    </div>
  `;
}

function wireInspectorEvents(container, state, actions, transport, playback, validationReport, selectedHolds) {
  container.querySelector('#insp-clear-sel')?.addEventListener('click', () => actions.clearSelection());
  container.querySelector('#insp-invert-sel')?.addEventListener('click', () => actions.invertSelection());
  container.querySelector('#insp-copy-hold')?.addEventListener('click', () => actions.copySelectedHold());
  container.querySelector('#insp-paste-hold')?.addEventListener('click', () => actions.pasteToSelectedHolds());

  if (selectedHolds.length === 1) {
    const h = selectedHolds[0];
    container.querySelector('#insp-sel-row')?.addEventListener('click', () => actions.selectByFilter('row', h.row));
    container.querySelector('#insp-sel-col')?.addEventListener('click', () => actions.selectByFilter('col', h.col));
    container.querySelector('#insp-sel-same-color')?.addEventListener('click', () => actions.selectByFilter('color', h.color));
    container.querySelector('#insp-sel-same-type')?.addEventListener('click', () => actions.selectByFilter('type', h.holdType));
    container.querySelector('#insp-hold-enabled')?.addEventListener('change', (e) => actions.updateSelectedHolds({ enabled: e.target.checked }));
    container.querySelector('#insp-hold-shape')?.addEventListener('change', (e) => actions.updateSelectedHolds({ physicalShape: e.target.value }));
    container.querySelector('#insp-light-shape')?.addEventListener('change', (e) => actions.updateSelectedHolds({ lightShape: e.target.value }));
    container.querySelector('#insp-hold-type')?.addEventListener('change', (e) => actions.updateSelectedHolds({ holdType: e.target.value }));
    container.querySelector('#insp-led-addr')?.addEventListener('change', (e) =>
      actions.updateSelectedHolds({ ledAddress: Math.max(0, Math.round(Number(e.target.value) || 0)) })
    );
    container.querySelector('#insp-color-picker')?.addEventListener('change', (e) => actions.updateSelectedHolds({ color: e.target.value }));
    container.querySelector('#insp-color-hex')?.addEventListener('change', (e) => actions.updateSelectedHolds({ color: e.target.value }));
    container.querySelector('#insp-brightness')?.addEventListener('change', (e) =>
      actions.updateSelectedHolds({ brightness: Number(e.target.value) })
    );
    container.querySelector('#insp-hold-anim')?.addEventListener('change', (e) =>
      actions.updateSelectedHolds({ animationId: e.target.value || null })
    );
    container.querySelector('#insp-hold-game')?.addEventListener('change', (e) =>
      actions.updateSelectedHolds({ gameId: e.target.value || null })
    );
    container.querySelectorAll('[data-quick-color]').forEach((b) => {
      b.addEventListener('click', () => actions.updateSelectedHolds({ color: b.dataset.quickColor }));
    });
  } else if (selectedHolds.length > 1) {
    const bulkColor = container.querySelector('#insp-bulk-color');
    container.querySelector('#insp-apply-bulk-color')?.addEventListener('click', () => actions.updateSelectedHolds({ color: bulkColor.value }));
    container.querySelectorAll('[data-quick-color]').forEach((b) => {
      b.addEventListener('click', () => actions.updateSelectedHolds({ color: b.dataset.quickColor }));
    });
    container.querySelector('#insp-bulk-brightness')?.addEventListener('change', (e) =>
      actions.updateSelectedHolds({ brightness: Number(e.target.value) })
    );
    container.querySelector('#insp-bulk-shape')?.addEventListener('change', (e) => {
      if (e.target.value) actions.updateSelectedHolds({ physicalShape: e.target.value });
    });
    container.querySelector('#insp-bulk-type')?.addEventListener('change', (e) => {
      if (e.target.value) actions.updateSelectedHolds({ holdType: e.target.value });
    });
    container.querySelector('#insp-bulk-anim')?.addEventListener('change', (e) => {
      if (e.target.value) actions.updateSelectedHolds({ animationId: e.target.value });
    });
    container.querySelector('#insp-bulk-enable')?.addEventListener('click', () => actions.updateSelectedHolds({ enabled: true }));
    container.querySelector('#insp-bulk-disable')?.addEventListener('click', () => actions.updateSelectedHolds({ enabled: false }));
  }

  // Lighting Studio bindings
  const lsApply = (hex) => {
    if (state.selectedHoldIds.length) actions.updateSelectedHolds({ color: hex });
    else actions.applyGlobalColor(hex);
  };
  container.querySelector('#ls-color-picker')?.addEventListener('change', (e) => lsApply(e.target.value));
  container.querySelector('#ls-hex')?.addEventListener('change', (e) => lsApply(e.target.value));
  const readRgb = () => {
    const r = Number(container.querySelector('#ls-r')?.value || 0);
    const g = Number(container.querySelector('#ls-g')?.value || 0);
    const b = Number(container.querySelector('#ls-b')?.value || 0);
    lsApply(rgbToHex(r, g, b));
  };
  ['#ls-r', '#ls-g', '#ls-b'].forEach((s) => container.querySelector(s)?.addEventListener('change', readRgb));
  const readHsv = () => {
    const h = Number(container.querySelector('#ls-h')?.value || 0);
    const s = Number(container.querySelector('#ls-s')?.value || 0);
    const v = Number(container.querySelector('#ls-v')?.value || 0);
    lsApply(hsvToHex(h, s, v));
  };
  ['#ls-h', '#ls-s', '#ls-v'].forEach((s) => container.querySelector(s)?.addEventListener('change', readHsv));
  container.querySelector('#ls-save-swatch')?.addEventListener('click', () => actions.addCustomPaletteColor(state.activeColor));
  container.querySelector('#ls-apply-sel')?.addEventListener('click', () => actions.updateSelectedHolds({ color: state.activeColor }));
  container.querySelector('#ls-apply-all')?.addEventListener('click', () => actions.applyGlobalColor(state.activeColor));
  container.querySelectorAll('[data-ls-swatch]').forEach((b) => {
    b.addEventListener('click', () => lsApply(b.dataset.lsSwatch));
  });
  container.querySelector('#ls-sel-all')?.addEventListener('click', () => actions.selectAllHolds());
  container.querySelector('#ls-sel-invert')?.addEventListener('click', () => actions.invertSelection());
  container.querySelector('#ls-sel-clear')?.addEventListener('click', () => actions.clearSelection());

  // Animation Studio bindings
  const aid = state.activeAnimation.id;
  container.querySelector('#anim-preset-select')?.addEventListener('change', (e) => actions.selectExplorerItem('animation', e.target.value));
  container.querySelector('#anim-new-btn')?.addEventListener('click', () => actions.addAnimation({}));
  container.querySelector('#anim-type')?.addEventListener('change', (e) => actions.updateAnimation(aid, { type: e.target.value }));
  container.querySelector('#anim-speed')?.addEventListener('change', (e) => actions.updateAnimation(aid, { speed: Number(e.target.value) }));
  container.querySelector('#anim-duration')?.addEventListener('change', (e) =>
    actions.updateAnimation(aid, { durationMs: Number(e.target.value) })
  );
  container.querySelector('#anim-direction')?.addEventListener('change', (e) => actions.updateAnimation(aid, { direction: e.target.value }));
  container.querySelector('#anim-bright')?.addEventListener('change', (e) => actions.updateAnimation(aid, { brightness: Number(e.target.value) }));
  container.querySelector('#anim-loop')?.addEventListener('change', (e) => actions.updateAnimation(aid, { loop: e.target.checked }));
  container.querySelector('#anim-c1')?.addEventListener('change', (e) => {
    const c2 = state.activeAnimation.colors?.[1] || '#22c55e';
    actions.updateAnimation(aid, { colors: [e.target.value, c2] });
  });
  container.querySelector('#anim-c2')?.addEventListener('change', (e) => {
    const c1 = state.activeAnimation.colors?.[0] || '#8b5cf6';
    actions.updateAnimation(aid, { colors: [c1, e.target.value] });
  });
  container.querySelector('#anim-bind-sel')?.addEventListener('click', () =>
    actions.updateAnimation(aid, { targetHolds: [...state.selectedHoldIds] })
  );
  container.querySelector('#anim-bind-all')?.addEventListener('click', () => actions.updateAnimation(aid, { targetHolds: [] }));
  container.querySelector('#anim-add-step')?.addEventListener('click', () => {
    const steps = [...(state.activeAnimation.steps || [])];
    steps.push({
      id: `st_${Date.now()}`,
      label: `Step ${steps.length + 1}`,
      holdIds: [...state.selectedHoldIds],
      color: state.activeColor,
      durationMs: 700
    });
    actions.updateAnimation(aid, { steps });
  });
  container.querySelector('#anim-run-btn')?.addEventListener('click', () => {
    playback.startAnimation(state.activeAnimation, state.activeLayout, { loop: state.activeAnimation.loop });
  });

  // Agent & Game bindings
  container.querySelector('#game-new-btn')?.addEventListener('click', () => actions.addGame({}));
  container.querySelector('#ag-interval')?.addEventListener('change', (e) =>
    actions.updateAgent(state.activeAgent.id, { intervalMs: Number(e.target.value) })
  );
  container.querySelector('#ag-seed')?.addEventListener('change', (e) =>
    actions.updateAgent(state.activeAgent.id, { seed: Number(e.target.value) })
  );
  container.querySelector('#ag-game')?.addEventListener('change', (e) => actions.selectExplorerItem('game', e.target.value));
  container.querySelector('#gm-diff')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { difficulty: e.target.value }));
  container.querySelector('#gm-step')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { stepMs: Number(e.target.value) })
  );
  container.querySelector('#gm-c-start')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { startColor: e.target.value })
  );
  container.querySelector('#gm-c-active')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { activeColor: e.target.value })
  );
  container.querySelector('#gm-c-finish')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { finishColor: e.target.value })
  );
  container.querySelector('#gm-rules')?.addEventListener('change', (e) => actions.updateGame(state.activeGame.id, { rules: e.target.value }));
  container.querySelector('#gm-bind-holds')?.addEventListener('click', () =>
    actions.updateGame(state.activeGame.id, { selectedHolds: [...state.selectedHoldIds] })
  );
  container.querySelector('#gm-clear-holds')?.addEventListener('click', () => actions.updateGame(state.activeGame.id, { selectedHolds: [] }));
  container.querySelector('#game-run-btn')?.addEventListener('click', () => {
    playback.startGame(state.activeGame, state.activeLayout, { seed: state.activeAgent?.seed || 1042 });
  });

  // Wall layouts
  container.querySelector('#wl-import-pp')?.addEventListener('click', async () => {
    const ok = await actions.importPurplePrintConfig();
    if (!ok) window.alert('No saved Purple-Print configuration found in localStorage yet. Open Purple-Print first or import JSON.');
  });
  container.querySelector('#wl-dup')?.addEventListener('click', () => actions.duplicateLayout(state.activeLayoutId));
  container.querySelector('#wl-create-custom')?.addEventListener('click', () => {
    const w = Number(container.querySelector('#wl-w')?.value || 12);
    const h = Number(container.querySelector('#wl-h')?.value || 12);
    const kicker = Boolean(container.querySelector('#wl-kicker')?.checked);
    actions.addCustomLayout({ name: `Custom ${w}×${h} ft`, widthFt: w, heightFt: h, includeKicker: kicker });
  });
  container.querySelector('#wl-import-json')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await actions.importLayoutJson(await file.text());
    } catch (err) {
      window.alert(String(err?.message || 'Invalid JSON layout file'));
    }
  });
  container.querySelector('#wl-remap-series')?.addEventListener('click', () => actions.remapWiring('series'));
  container.querySelector('#wl-remap-parallel')?.addEventListener('click', () => actions.remapWiring('parallel'));

  // Hardware settings
  container.querySelector('#hw-controller')?.addEventListener('change', (e) => actions.updateHardware({ controller: e.target.value }));
  container.querySelector('#hw-chipset')?.addEventListener('change', (e) => actions.updateHardware({ ledType: e.target.value }));
  container.querySelector('#hw-order')?.addEventListener('change', (e) => actions.updateHardware({ colorOrder: e.target.value }));
  container.querySelector('#hw-pin')?.addEventListener('change', (e) => actions.updateHardware({ dataPin: Number(e.target.value) }));
  container.querySelector('#hw-bright')?.addEventListener('change', (e) => actions.updateHardware({ brightnessLimit: Number(e.target.value) }));
  container.querySelector('#hw-psu')?.addEventListener('change', (e) => actions.updateHardware({ powerSupplyAmps: Number(e.target.value) }));
  container.querySelector('#hw-endpoint')?.addEventListener('change', (e) => actions.updateHardware({ endpoint: e.target.value }));
  container.querySelector('#hw-connect')?.addEventListener('click', () => {
    const ep = container.querySelector('#hw-endpoint')?.value || state.hardware.endpoint;
    transport.setMode('hardware');
    transport.connectHardware(ep);
  });
  container.querySelector('#hw-disconnect')?.addEventListener('click', () => transport.disconnectHardware(false));

  // Export actions
  container.querySelector('#exp-dl-ino')?.addEventListener('click', () => {
    downloadTextFile(generateArduinoCode(state, validationReport), `${state.docTitle || 'intractive-studio'}.ino`, 'text/plain;charset=utf-8');
  });
  container.querySelector('#exp-dl-json')?.addEventListener('click', () => {
    downloadTextFile(generateProjectJson(state, validationReport), `${state.docTitle || 'intractive-studio'}.json`, 'application/json');
  });
  container.querySelector('#exp-dl-csv')?.addEventListener('click', () => {
    downloadTextFile(generateHoldCsv(state.activeLayout), `${state.docTitle || 'intractive-studio'}-holds.csv`, 'text/csv;charset=utf-8');
  });

  // Overview quick navigation
  container.querySelector('#ov-sel-all')?.addEventListener('click', () => actions.selectAllHolds());
  container.querySelector('#ov-open-lighting')?.addEventListener('click', () => actions.selectExplorerItem('studio', 'lighting'));
  container.querySelector('#ov-open-anims')?.addEventListener('click', () => actions.selectExplorerItem('studio', 'animations'));
  container.querySelector('#ov-open-export')?.addEventListener('click', () => actions.selectExplorerItem('studio', 'export'));
}
