/**
 * Right Sidebar — Intuitive Touch-Friendly Controls (Role Brush, Color, Speed, Duration, Draft Save, Export).
 */

import {
  ANIMATION_TYPES,
  CONTROLLER_PROFILES,
  HOLD_ROLE_PRESETS,
  LED_CHIPSETS,
  PALETTE_16
} from '../engine/constants.js?v=7';
import {
  downloadTextFile,
  generateArduinoCode,
  generateCHeaderCode,
  generateHoldCsv,
  generateProjectJson,
  validateAndComputeStats
} from '../engine/exporters.js?v=7';
import { PATTERN_CATALOG, ROUTE_TEMPLATES } from '../engine/patterns.js?v=7';
import { ICONS } from './icons.js?v=7';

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
            aria-label="${hex}"
          ></button>
        `
      ).join('')}
    </div>
  `;
}

function renderPaintControls(state) {
  const role = state.paintRole || 'mid';
  return `
    <div class="insp-section">
      <div class="cfg-head">
        <span class="cfg-title">Paint Holds</span>
        <div class="insp-actions-row">
          <button id="qa-undo" type="button" class="btn btn--ghost btn--xs" ${state.canUndo ? '' : 'disabled'} title="Undo">${ICONS.undo()}</button>
          <button id="qa-redo" type="button" class="btn btn--ghost btn--xs" ${state.canRedo ? '' : 'disabled'} title="Redo">${ICONS.redo()}</button>
        </div>
      </div>

      <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
        <button type="button" class="unit-btn touch-btn ${state.interactionGesture === 'tap' ? 'is-active' : ''}" data-gesture="tap">Tap Hold</button>
        <button type="button" class="unit-btn touch-btn ${state.interactionGesture === 'drag' ? 'is-active' : ''}" data-gesture="drag">Drag Paint</button>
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
        <button type="button" class="role-pill ${role === 'select' ? 'is-active' : ''}" data-paint-role="select">Pick Hold</button>
      </div>

      <button type="button" class="role-pill ${state.show16Palette || role === 'custom' ? 'is-active' : ''}" id="qa-toggle-16" style="width:100%;justify-content:center;">
        <span class="role-dot" style="background:${state.activeColor};"></span>
        <span>More Colors (16)</span>
      </button>

      ${state.show16Palette || role === 'custom' ? render16SwatchPicker('pick-16', state.activeColor) : ''}
    </div>
  `;
}

export function renderInspector(container, state, actions, transport, playback) {
  const { activeLayout, selectedHoldIds, hardware } = state;
  const validationReport = validateAndComputeStats(activeLayout, hardware);
  const selectedHolds = activeLayout.holds.filter((h) => selectedHoldIds.includes(h.id));

  let bodyHtml = '';
  if (selectedHolds.length > 0 && state.viewMode !== 'export') {
    bodyHtml = renderSelectionInspector(selectedHolds, state);
  } else {
    bodyHtml = renderSectionInspector(state, validationReport, playback);
  }

  container.innerHTML = `<div class="inspector-scroll">${bodyHtml}</div>`;
  wireInspectorEvents(container, state, actions, playback, validationReport, selectedHolds);
}

function renderSelectionInspector(holds, state) {
  const single = holds.length === 1;
  const h = holds[0];
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${single ? `Hold #${h.id}` : `${holds.length} Holds`}</div>
        <div class="insp-sub mono">${single ? `R${h.row} · C${h.col} · LED #${h.ledAddress}` : 'Selected Holds'}</div>
      </div>
      <button type="button" class="btn btn--ghost btn--sm touch-btn" id="insp-clear-sel">Done</button>
    </div>

    ${
      state.activeRoute
        ? `
          <div class="insp-section">
            <div class="cfg-head"><span class="cfg-title">Set Role</span></div>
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
        `
        : ''
    }

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">16 Colors</span></div>
      ${render16SwatchPicker('sel-color-16', h.color)}
      <label class="switch-row ${h.enabled !== false ? 'is-active' : ''}">
        <span class="switch-row__label">Hold Active</span>
        <span class="toggle-wrap"><input id="insp-hold-enabled" class="toggle-input" type="checkbox" ${h.enabled !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
      </label>
    </div>
  `;
}

function renderSectionInspector(state, validationReport, playback) {
  const sec = state.activeStudioSection;
  const { activeLayout, activeRoute, activeGame, activeAnimation, hardware } = state;
  const playSt = playback.getState();

  if (sec === 'route_library') {
    const cat = state.patternCategory || 'alphabets';
    const pats = PATTERN_CATALOG.filter((p) => p.category === cat);
    const activePat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId) || null;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Shapes &amp; Alphabets</div>
          <div class="insp-sub">Tap to light up wall holds</div>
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
        ${
          activePat
            ? `<button type="button" id="pat-save-route" class="btn btn--primary btn--sm touch-btn" style="width:100%;justify-content:center;">Save "${activePat.name}" as Route</button>`
            : ''
        }
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Starter Templates</span></div>
        <div class="lib-list">
          ${ROUTE_TEMPLATES.map(
            (tpl) => `
              <div class="lib-row">
                <span class="swatch-dot" style="background:${tpl.color};width:12px;height:12px;"></span>
                <div class="lib-row__meta">
                  <div class="lib-row__title">${tpl.name}</div>
                  <div class="lib-row__sub">${tpl.difficulty}</div>
                </div>
                <button type="button" class="btn btn--ghost btn--sm touch-btn" data-tpl-open="${tpl.id}">Open</button>
              </div>
            `
          ).join('')}
        </div>
      </div>
    `;
  }

  if (sec === 'animations' || state.viewMode === 'animations') {
    const a = activeAnimation;
    const isPlaying = playSt.status === 'playing' && playSt.targetId === a.id;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${a.name}</div>
          <div class="insp-sub">${a.isDraft ? 'Draft Animation' : 'Animation'}</div>
        </div>
        <button type="button" class="btn btn--primary btn--sm touch-btn" id="anim-new-btn">+ New</button>
      </div>

      ${
        a.isDraft
          ? `
            <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
              <div class="field-grid-2">
                <button type="button" id="draft-save-btn" data-draft-kind="animation" data-draft-id="${a.id}" class="btn btn--primary btn--sm touch-btn">Save Draft</button>
                <button type="button" id="draft-discard-btn" data-draft-kind="animation" data-draft-id="${a.id}" class="btn btn--ghost btn--sm touch-btn">Discard</button>
              </div>
            </div>
          `
          : ''
      }

      <div class="insp-section">
        <button type="button" id="anim-play-btn" class="btn btn--primary btn--sm touch-btn" style="width:100%;justify-content:center;">
          ${isPlaying ? ICONS.stop() : ICONS.play()} ${isPlaying ? 'Stop' : 'Play on Wall'}
        </button>
        <div class="field">
          <label for="anim-name">Name</label>
          <input id="anim-name" type="text" class="input" value="${a.name}" />
        </div>
        <div class="field">
          <label for="anim-type">Style</label>
          <select id="anim-type" class="select">
            ${ANIMATION_TYPES.map((t) => `<option value="${t.id}" ${a.type === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
          </select>
        </div>
        <div class="field-grid-2">
          <div class="field">
            <label for="anim-speed">Speed</label>
            <select id="anim-speed" class="select">
              ${[
                ['slow', 'Slow'],
                ['normal', 'Normal'],
                ['fast', 'Fast']
              ]
                .map(([id, lbl]) => `<option value="${id}" ${(a.speed || 'normal') === id ? 'selected' : ''}>${lbl}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="anim-dur">Duration (s)</label>
            <input id="anim-dur" type="number" class="input input--mono" min="5" max="300" value="${a.durationSec || 30}" />
          </div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Color</span></div>
        ${render16SwatchPicker('anim-color-16', a.color)}
      </div>

      <div class="insp-section">
        <div class="field-grid-2">
          <button type="button" id="anim-dup-btn" class="btn btn--ghost btn--sm touch-btn">Copy</button>
          <button type="button" id="anim-del-btn" class="btn btn--ghost btn--sm touch-btn" ${a.isPreloaded ? 'disabled' : ''}>Delete</button>
        </div>
      </div>
    `;
  }

  if (sec === 'games' || state.viewMode === 'simulate') {
    const g = activeGame;
    const gType = g.gameType || 'lava';
    const isPlaying = playSt.status === 'playing' && playSt.targetId === g.id;
    const isPaused = playSt.status === 'paused' && playSt.targetId === g.id;

    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${g.name}</div>
          <div class="insp-sub">${g.isDraft ? 'Draft Game' : g.isPreloaded ? 'Preset Game' : 'Saved Game'}</div>
        </div>
        <button type="button" class="btn btn--primary btn--sm touch-btn" id="gm-new-btn">+ New</button>
      </div>

      ${
        g.isDraft
          ? `
            <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
              <div class="field-grid-2">
                <button type="button" id="draft-save-btn" data-draft-kind="game" data-draft-id="${g.id}" class="btn btn--primary btn--sm touch-btn">Save Draft</button>
                <button type="button" id="draft-discard-btn" data-draft-kind="game" data-draft-id="${g.id}" class="btn btn--ghost btn--sm touch-btn">Discard</button>
              </div>
            </div>
          `
          : ''
      }

      <div class="insp-section">
        <div class="field-grid-2">
          <button type="button" id="game-run-btn" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">
            ${isPlaying ? ICONS.pause() : ICONS.play()} ${isPlaying ? 'Pause' : isPaused ? 'Resume' : 'Play on Wall'}
          </button>
          <button type="button" id="game-stop-btn" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;" ${playSt.status === 'stopped' ? 'disabled' : ''}>
            ${ICONS.stop()} Stop
          </button>
        </div>

        <div class="field">
          <label for="gm-name">Name</label>
          <input id="gm-name" type="text" class="input" value="${g.name}" />
        </div>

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
      </div>

      ${
        gType === 'lava'
          ? `
            <div class="insp-section">
              <div class="field">
                <label for="gm-lava-pct">Safe Holds (${g.safePercent ?? 45}%)</label>
                <input id="gm-lava-pct" type="range" class="range-slider" min="15" max="80" step="5" value="${g.safePercent ?? 45}" />
              </div>
              <label class="switch-row ${g.dynamicLava ? 'is-active' : ''}">
                <span class="switch-row__label">Moving Lava</span>
                <span class="toggle-wrap"><input id="gm-lava-dyn" class="toggle-input" type="checkbox" ${g.dynamicLava ? 'checked' : ''} /><span class="toggle-track"></span></span>
              </label>
              <div class="cfg-head"><span class="cfg-title">Safe Color</span></div>
              ${render16SwatchPicker('gm-safe-16', g.safeColor)}
            </div>
          `
          : gType === 'memory_trail'
            ? `
              <div class="insp-section">
                <div class="field-grid-2">
                  <div class="field"><label for="gm-mem-len">Holds</label><input id="gm-mem-len" type="number" class="input input--mono" min="2" max="20" value="${g.sequenceLength || 6}" /></div>
                  <div class="field"><label for="gm-mem-rounds">Rounds</label><input id="gm-mem-rounds" type="number" class="input input--mono" min="1" max="10" value="${g.rounds || 3}" /></div>
                </div>
                <div class="cfg-head"><span class="cfg-title">Color</span></div>
                ${render16SwatchPicker('gm-hi-16', g.highlightColor)}
              </div>
            `
            : `
              <div class="insp-section">
                <div class="field-grid-2">
                  <div class="field"><label for="gm-sn-len">Length</label><input id="gm-sn-len" type="number" class="input input--mono" min="2" max="12" value="${g.snakeLength || 4}" /></div>
                  <div class="field"><label for="gm-sn-targets">Targets</label><input id="gm-sn-targets" type="number" class="input input--mono" min="1" max="3" value="${g.targetCount || 1}" /></div>
                </div>
                <label class="switch-row ${g.growOnEat !== false ? 'is-active' : ''}">
                  <span class="switch-row__label">Grow When Eating</span>
                  <span class="toggle-wrap"><input id="gm-sn-grow" class="toggle-input" type="checkbox" ${g.growOnEat !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
                </label>
                <div class="cfg-head"><span class="cfg-title">Snake Color</span></div>
                ${render16SwatchPicker('gm-snake-16', g.snakeColor)}
              </div>
            `
      }

      <div class="insp-section">
        <div class="field-grid-2">
          <button type="button" id="gm-dup" class="btn btn--ghost btn--sm touch-btn">Copy</button>
          <button type="button" id="gm-delete" class="btn btn--ghost btn--sm touch-btn" ${g.isPreloaded ? 'disabled' : ''}>Delete</button>
        </div>
      </div>
    `;
  }

  if (sec === 'export' || state.viewMode === 'export') {
    const inoCode = generateArduinoCode(state, validationReport);
    const { stats, controller } = validationReport;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Export Code</div>
          <div class="insp-sub mono">${activeLayout.presetKey} · ${stats.rows}×${stats.columns} · ${stats.totalLeds} LEDs</div>
        </div>
      </div>

      <div class="insp-section">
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
            <label for="hw-pin">Pin</label>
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
        <div class="field-grid-2">
          <button type="button" id="exp-dl-ino" class="btn btn--primary btn--sm touch-btn">ESP (.ino)</button>
          <button type="button" id="exp-dl-h" class="btn btn--ghost btn--sm touch-btn">C Header (.h)</button>
          <button type="button" id="exp-dl-json" class="btn btn--ghost btn--sm touch-btn">JSON</button>
          <button type="button" id="exp-dl-csv" class="btn btn--ghost btn--sm touch-btn">CSV Map</button>
        </div>
        <button type="button" id="exp-copy-ino" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">${ICONS.copy()} Copy Code</button>
        <pre class="code-preview mono">${inoCode.replace(/</g, '&lt;')}</pre>
      </div>
    `;
  }

  // Default: Route Editor
  const r = activeRoute;
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">${r ? r.name : 'Route Editor'}</div>
        <div class="insp-sub">${r?.isDraft ? 'Draft LED Map · ' : ''}Start ${r?.startHoldIds?.length || 0} · Mid ${r?.selectedHoldIds?.length || 0} · Foot ${r?.footHoldIds?.length || 0} · End ${r?.finishHoldIds?.length || 0}</div>
      </div>
    </div>

    ${
      r?.isDraft
        ? `
          <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
            <div class="field-grid-2">
              <button type="button" id="draft-save-btn" data-draft-kind="route" data-draft-id="${r.id}" class="btn btn--primary btn--sm touch-btn">Save Draft</button>
              <button type="button" id="draft-discard-btn" data-draft-kind="route" data-draft-id="${r.id}" class="btn btn--ghost btn--sm touch-btn">Discard</button>
            </div>
          </div>
        `
        : ''
    }

    ${renderPaintControls(state)}

    ${
      r
        ? `
          <div class="insp-section">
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
            <div class="field-grid-2">
              <div class="field">
                <label for="rt-speed">Speed</label>
                <select id="rt-speed" class="select">
                  ${[
                    ['slow', 'Slow'],
                    ['normal', 'Normal'],
                    ['fast', 'Fast']
                  ]
                    .map(([id, lbl]) => `<option value="${id}" ${(r.speed || 'normal') === id ? 'selected' : ''}>${lbl}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field">
                <label for="rt-dur">Duration (s)</label>
                <input id="rt-dur" type="number" class="input input--mono" min="5" max="300" value="${r.durationSec || 30}" />
              </div>
            </div>
          </div>

          <div class="insp-section">
            <div class="field-grid-3">
              <button type="button" id="rt-clear" class="btn btn--ghost btn--sm touch-btn">Clear</button>
              <button type="button" id="rt-dup" class="btn btn--ghost btn--sm touch-btn">Copy</button>
              <button type="button" id="rt-del" class="btn btn--ghost btn--sm touch-btn" ${state.routes.length > 1 ? '' : 'disabled'}>Delete</button>
            </div>
          </div>
        `
        : ''
    }
  `;
}

function wireInspectorEvents(container, state, actions, playback, validationReport, selectedHolds) {
  // Draft Save / Discard
  container.querySelector('#draft-save-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    actions.saveDraftItem(btn.dataset.draftKind, btn.dataset.draftId);
  });
  container.querySelector('#draft-discard-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    actions.discardDraftItem(btn.dataset.draftKind, btn.dataset.draftId);
  });

  // Paint & Role Controls (now neatly on Right!)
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

  if (selectedHolds.length > 0 && state.viewMode !== 'export') {
    const ids = selectedHolds.map((h) => h.id);
    container.querySelector('#insp-clear-sel')?.addEventListener('click', () => actions.clearSelection());
    container.querySelectorAll('[data-sel-role]').forEach((b) => {
      b.addEventListener('click', () => actions.addHoldsToRoute(ids, b.dataset.selRole));
    });
    container.querySelector('#insp-rt-rem')?.addEventListener('click', () => actions.removeHoldsFromRoute(ids));
    container.querySelectorAll('[data-sel-color-16]').forEach((b) => {
      b.addEventListener('click', () => actions.updateSelectedHolds({ color: b.dataset.selColor16 }));
    });
    container.querySelector('#insp-hold-enabled')?.addEventListener('change', (e) => actions.updateSelectedHolds({ enabled: e.target.checked }));
    return;
  }

  // Route Editor
  container.querySelector('#rt-name')?.addEventListener('change', (e) => actions.updateActiveRoute({ name: e.target.value }));
  container.querySelector('#rt-diff')?.addEventListener('change', (e) => actions.updateActiveRoute({ difficulty: e.target.value }));
  container.querySelector('#rt-speed')?.addEventListener('change', (e) => actions.updateActiveRoute({ speed: e.target.value }));
  container.querySelector('#rt-dur')?.addEventListener('change', (e) => actions.updateActiveRoute({ durationSec: Number(e.target.value) }));
  container.querySelector('#rt-clear')?.addEventListener('click', () => actions.clearActiveRoute());
  container.querySelector('#rt-dup')?.addEventListener('click', () => actions.duplicateRoute(state.activeRouteId));
  container.querySelector('#rt-del')?.addEventListener('click', () => actions.deleteRoute(state.activeRouteId));

  // Route Library
  container.querySelectorAll('[data-pat-cat]').forEach((b) => {
    b.addEventListener('click', () => actions.setPatternCategory(b.dataset.patCat));
  });
  container.querySelectorAll('[data-pat-id]').forEach((b) => {
    b.addEventListener('click', () => {
      const pat = PATTERN_CATALOG.find((p) => p.id === b.dataset.patId);
      if (pat) {
        const ids = actions.applyPatternPreview(pat);
        playback.previewRoute(
          { id: pat.id, selectedHoldIds: ids, startHoldIds: [], footHoldIds: [], finishHoldIds: [], color: pat.color },
          state.activeLayout
        );
      }
    });
  });
  container.querySelector('#pat-save-route')?.addEventListener('click', () => {
    const pat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId);
    if (pat) actions.savePatternAsRoute(pat);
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

  // Animations CRUD
  container.querySelector('#anim-new-btn')?.addEventListener('click', () => actions.createAnimation({}));
  container.querySelector('#anim-play-btn')?.addEventListener('click', () => {
    const pSt = playback.getState();
    if (pSt.status === 'playing' && pSt.targetId === state.activeAnimation.id) playback.stop(false);
    else playback.startAnimation(state.activeAnimation, state.activeLayout);
  });
  container.querySelector('#anim-name')?.addEventListener('change', (e) => actions.renameAnimation(state.activeAnimation.id, e.target.value));
  container.querySelector('#anim-type')?.addEventListener('change', (e) => actions.updateAnimation(state.activeAnimation.id, { type: e.target.value }));
  container.querySelector('#anim-speed')?.addEventListener('change', (e) => actions.updateAnimation(state.activeAnimation.id, { speed: e.target.value }));
  container.querySelector('#anim-dur')?.addEventListener('change', (e) =>
    actions.updateAnimation(state.activeAnimation.id, { durationSec: Number(e.target.value) })
  );
  container.querySelectorAll('[data-anim-color-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateAnimation(state.activeAnimation.id, { color: b.dataset.animColor16 }));
  });
  container.querySelector('#anim-dup-btn')?.addEventListener('click', () => actions.duplicateAnimation(state.activeAnimation.id));
  container.querySelector('#anim-del-btn')?.addEventListener('click', () => actions.deleteAnimation(state.activeAnimation.id));

  // Games CRUD
  container.querySelector('#gm-new-btn')?.addEventListener('click', () => actions.createGame(state.activeGame?.gameType || 'lava'));
  container.querySelector('#gm-name')?.addEventListener('change', (e) => actions.renameGame(state.activeGame.id, e.target.value));
  container.querySelector('#gm-speed')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { stepMs: Number(e.target.value) })
  );
  container.querySelector('#gm-dur')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { durationSec: Number(e.target.value) })
  );
  container.querySelector('#gm-lava-pct')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { safePercent: Number(e.target.value) })
  );
  container.querySelector('#gm-lava-dyn')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { dynamicLava: e.target.checked })
  );
  container.querySelectorAll('[data-gm-safe-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { safeColor: b.dataset.gmSafe16 }));
  });
  container.querySelector('#gm-mem-len')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { sequenceLength: Number(e.target.value) })
  );
  container.querySelector('#gm-mem-rounds')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { rounds: Number(e.target.value) })
  );
  container.querySelectorAll('[data-gm-hi-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { highlightColor: b.dataset.gmHi16 }));
  });
  container.querySelector('#gm-sn-len')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { snakeLength: Number(e.target.value) })
  );
  container.querySelector('#gm-sn-targets')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { targetCount: Number(e.target.value) })
  );
  container.querySelector('#gm-sn-grow')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { growOnEat: e.target.checked, growthRate: e.target.checked ? 1 : 0 })
  );
  container.querySelectorAll('[data-gm-snake-16]').forEach((b) => {
    b.addEventListener('click', () => actions.updateGame(state.activeGame.id, { snakeColor: b.dataset.gmSnake16 }));
  });
  container.querySelector('#game-run-btn')?.addEventListener('click', () => {
    const playSt = playback.getState();
    if (playSt.status === 'playing' && playSt.targetId === state.activeGame.id) playback.pause();
    else if (playSt.status === 'paused' && playSt.targetId === state.activeGame.id) playback.resume();
    else playback.startGame(state.activeGame, state.activeLayout);
  });
  container.querySelector('#game-stop-btn')?.addEventListener('click', () => playback.stop(false));
  container.querySelector('#gm-dup')?.addEventListener('click', () => actions.duplicateGame(state.activeGame.id));
  container.querySelector('#gm-delete')?.addEventListener('click', () => actions.deleteGame(state.activeGame.id));

  // Export
  container.querySelector('#hw-controller')?.addEventListener('change', (e) => actions.updateHardware({ controller: e.target.value }));
  container.querySelector('#hw-chipset')?.addEventListener('change', (e) => actions.updateHardware({ ledType: e.target.value }));
  container.querySelector('#hw-pin')?.addEventListener('change', (e) => actions.updateHardware({ dataPin: Number(e.target.value) }));

  const slug = state.docTitle || 'intractive-studio';
  container.querySelector('#exp-dl-ino')?.addEventListener('click', () => {
    downloadTextFile(generateArduinoCode(state, validationReport), `${slug}.ino`, 'text/plain;charset=utf-8');
  });
  container.querySelector('#exp-dl-h')?.addEventListener('click', () => {
    downloadTextFile(generateCHeaderCode(state, validationReport), 'led_map.h', 'text/plain;charset=utf-8');
  });
  container.querySelector('#exp-dl-json')?.addEventListener('click', () => {
    downloadTextFile(generateProjectJson(state, validationReport), `${slug}.json`, 'application/json');
  });
  container.querySelector('#exp-dl-csv')?.addEventListener('click', () => {
    downloadTextFile(generateHoldCsv(state.activeLayout), `${slug}-led-map.csv`, 'text/csv;charset=utf-8');
  });
  container.querySelector('#exp-copy-ino')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(generateArduinoCode(state, validationReport));
    } catch {
      // ignore clipboard errors
    }
  });
}
