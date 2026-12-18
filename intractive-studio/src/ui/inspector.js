/**
 * Right Sidebar — Clean Contextual Properties Panel.
 * Handles only 4 clear contexts:
 *  1) Selected Hold(s)
 *  2) Route Editor
 *  3) Patterns & Templates
 *  4) Games & Simulation (Lava, Memory Trail, Snake)
 *  5) Export (JSON, CSV, Arduino .ino)
 */

import { BASIC_SWATCHES, CONTROLLER_PROFILES, LED_CHIPSETS } from '../engine/constants.js?v=4';
import {
  downloadTextFile,
  generateArduinoCode,
  generateHoldCsv,
  generateProjectJson,
  validateAndComputeStats
} from '../engine/exporters.js?v=4';
import { PATTERN_CATALOG, ROUTE_TEMPLATES } from '../engine/patterns.js?v=4';
import { ICONS } from './icons.js?v=4';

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
        <div class="insp-title">${single ? `Hold #${h.id}` : `${holds.length} Holds Selected`}</div>
        <div class="insp-sub mono">${single ? `Row ${h.row} · Col ${h.col}` : 'Bulk Edit'}</div>
      </div>
      <button type="button" class="btn btn--ghost btn--xs" id="insp-clear-sel">Clear</button>
    </div>

    <div class="insp-section">
      <div class="cfg-head"><span class="cfg-title">Color</span></div>
      <div class="color-row">
        <input id="insp-sel-color" type="color" class="qa-color-input" value="${h.color || '#8b5cf6'}" />
        <button type="button" id="insp-apply-color" class="btn btn--primary btn--xs" style="flex:1;justify-content:center;">Apply</button>
      </div>
      <div class="swatch-strip">
        ${BASIC_SWATCHES.map((c) => `<button type="button" class="swatch-dot" style="background:${c};" data-quick-color="${c}"></button>`).join('')}
      </div>
      <label class="switch-row ${h.enabled !== false ? 'is-active' : ''}">
        <span class="switch-row__label">Hold Active</span>
        <span class="toggle-wrap"><input id="insp-hold-enabled" class="toggle-input" type="checkbox" ${h.enabled !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
      </label>
    </div>

    ${
      state.activeRoute
        ? `
          <div class="insp-section">
            <div class="cfg-head"><span class="cfg-title">Route: ${state.activeRoute.name}</span></div>
            <div class="field-grid-2">
              <button type="button" class="btn btn--primary btn--xs" id="insp-rt-add">+ Add to Route</button>
              <button type="button" class="btn btn--ghost btn--xs" id="insp-rt-rem">Remove</button>
              <button type="button" class="btn btn--ghost btn--xs" id="insp-rt-start">Set Start</button>
              <button type="button" class="btn btn--ghost btn--xs" id="insp-rt-finish">Set Finish</button>
            </div>
          </div>
        `
        : ''
    }
  `;
}

function renderSectionInspector(state, validationReport, playback) {
  const sec = state.activeStudioSection;
  const { activeLayout, activeRoute, activeGame, hardware } = state;

  if (sec === 'route_library') {
    const cat = state.patternCategory || 'alphabets';
    const pats = PATTERN_CATALOG.filter((p) => p.category === cat);
    const activePat = PATTERN_CATALOG.find((p) => p.id === state.activePatternId) || null;
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Patterns &amp; Templates</div>
          <div class="insp-sub">Highlight directly on wall holds</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Patterns</span></div>
        <div class="unit-switch" style="width:100%;justify-content:space-between;">
          ${[
            ['alphabets', 'A–Z'],
            ['numbers', '0–9'],
            ['shapes', 'Shapes'],
            ['symbols', 'Symbols']
          ]
            .map(([id, lbl]) => `<button type="button" class="unit-btn ${cat === id ? 'is-active' : ''}" data-pat-cat="${id}">${lbl}</button>`)
            .join('')}
        </div>
        <div class="pattern-grid ${cat === 'alphabets' || cat === 'numbers' ? 'pattern-grid--dense' : ''}">
          ${pats
            .map(
              (p) => `
                <button type="button" class="btn btn--ghost btn--xs pattern-chip ${state.activePatternId === p.id ? 'is-toggled' : ''}" data-pat-id="${p.id}">
                  ${p.name}
                </button>
              `
            )
            .join('')}
        </div>
        ${
          activePat
            ? `<button type="button" id="pat-save-route" class="btn btn--primary btn--xs" style="width:100%;justify-content:center;">Save "${activePat.name}" as Route</button>`
            : ''
        }
      </div>

      <div class="insp-section">
        <div class="cfg-head"><span class="cfg-title">Route Templates</span></div>
        <div class="lib-list">
          ${ROUTE_TEMPLATES.map(
            (tpl) => `
              <div class="lib-row">
                <span class="swatch-dot" style="background:${tpl.color};width:12px;height:12px;"></span>
                <div class="lib-row__meta">
                  <div class="lib-row__title">${tpl.name}</div>
                  <div class="lib-row__sub">${tpl.difficulty}</div>
                </div>
                <button type="button" class="btn btn--ghost btn--xs" data-tpl-open="${tpl.id}">Open</button>
              </div>
            `
          ).join('')}
        </div>
      </div>
    `;
  }

  if (sec === 'games' || state.viewMode === 'simulate') {
    const g = activeGame;
    const gType = g.gameType || 'lava';
    const playSt = playback.getState();
    const isPlaying = playSt.status === 'playing' && playSt.targetId === g.id;
    const isPaused = playSt.status === 'paused' && playSt.targetId === g.id;
    const isStaged = Boolean(state.stagedGame && state.stagedGame.id === g.id);

    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">${g.name}</div>
          <div class="insp-sub">${isStaged ? 'AI Preview' : g.isPreloaded ? 'Preset Game' : 'Saved Game'} · ${g.difficulty}</div>
        </div>
      </div>

      ${
        isStaged
          ? `
            <div class="insp-section" style="background:var(--accent-tint);padding:8px;border-radius:6px;border:1px solid var(--accent);">
              <div class="field-grid-2">
                <button type="button" id="gm-save-staged" class="btn btn--primary btn--xs">Save to My Games</button>
                <button type="button" id="gm-discard-staged" class="btn btn--ghost btn--xs">Discard</button>
              </div>
            </div>
          `
          : ''
      }

      <div class="insp-section">
        <div class="field">
          <label for="gm-select">Game</label>
          <select id="gm-select" class="select">
            ${state.games.map((gm) => `<option value="${gm.id}" ${gm.id === g.id ? 'selected' : ''}>${gm.name}</option>`).join('')}
          </select>
        </div>
        <div class="insp-sub">${g.description}</div>
      </div>

      ${
        gType === 'lava'
          ? `
            <div class="insp-section">
              <div class="field">
                <label for="gm-lava-pct">Safe Holds (${g.safePercent ?? 45}%)</label>
                <input id="gm-lava-pct" type="range" class="range-slider" min="15" max="80" step="5" value="${g.safePercent ?? 45}" />
              </div>
              <div class="field-grid-2">
                <div class="field"><label>Safe Color</label><input id="gm-c-safe" type="color" class="qa-color-input" style="width:100%;" value="${g.safeColor || '#22c55e'}" /></div>
                <div class="field"><label>Lava Color</label><input id="gm-c-lava" type="color" class="qa-color-input" style="width:100%;" value="${g.lavaColor || '#ef4444'}" /></div>
              </div>
              <label class="switch-row ${g.dynamicLava ? 'is-active' : ''}">
                <span class="switch-row__label">Moving Lava</span>
                <span class="toggle-wrap"><input id="gm-lava-dyn" class="toggle-input" type="checkbox" ${g.dynamicLava ? 'checked' : ''} /><span class="toggle-track"></span></span>
              </label>
            </div>
          `
          : gType === 'memory_trail'
            ? `
              <div class="insp-section">
                <div class="field-grid-2">
                  <div class="field"><label for="gm-mem-len">Holds</label><input id="gm-mem-len" type="number" class="input input--mono" min="2" max="20" value="${g.sequenceLength || 6}" /></div>
                  <div class="field"><label for="gm-mem-rounds">Rounds</label><input id="gm-mem-rounds" type="number" class="input input--mono" min="1" max="10" value="${g.rounds || 3}" /></div>
                </div>
                <div class="field-grid-2">
                  <div class="field"><label for="gm-step">Flash Speed (ms)</label><input id="gm-step" type="number" class="input input--mono" min="200" max="3000" step="50" value="${g.stepMs || 650}" /></div>
                  <div class="field"><label>Highlight</label><input id="gm-c-hi" type="color" class="qa-color-input" style="width:100%;" value="${g.highlightColor || '#a78bfa'}" /></div>
                </div>
              </div>
            `
            : `
              <div class="insp-section">
                <div class="field-grid-2">
                  <div class="field"><label for="gm-sn-len">Length</label><input id="gm-sn-len" type="number" class="input input--mono" min="2" max="12" value="${g.snakeLength || 4}" /></div>
                  <div class="field"><label for="gm-step">Speed (ms)</label><input id="gm-step" type="number" class="input input--mono" min="100" max="1500" step="20" value="${g.stepMs || 320}" /></div>
                </div>
                <div class="field-grid-2">
                  <div class="field"><label>Snake</label><input id="gm-c-snake" type="color" class="qa-color-input" style="width:100%;" value="${g.snakeColor || '#22c55e'}" /></div>
                  <div class="field"><label>Target</label><input id="gm-c-target" type="color" class="qa-color-input" style="width:100%;" value="${g.targetColor || '#eab308'}" /></div>
                </div>
                <label class="switch-row ${g.growOnEat !== false ? 'is-active' : ''}">
                  <span class="switch-row__label">Grow on Target</span>
                  <span class="toggle-wrap"><input id="gm-sn-grow" class="toggle-input" type="checkbox" ${g.growOnEat !== false ? 'checked' : ''} /><span class="toggle-track"></span></span>
                </label>
              </div>
            `
      }

      <div class="insp-section">
        <div class="field-grid-2">
          <button type="button" id="game-run-btn" class="btn btn--primary btn--sm" style="justify-content:center;">
            ${isPlaying ? ICONS.pause() : ICONS.play()} ${isPlaying ? 'Pause' : isPaused ? 'Resume' : 'Play'}
          </button>
          <button type="button" id="game-restart-btn" class="btn btn--ghost btn--sm" style="justify-content:center;">
            ${ICONS.restart()} Restart
          </button>
        </div>
        <div class="field-grid-2">
          <button type="button" id="gm-dup" class="btn btn--ghost btn--xs">Save Copy</button>
          <button type="button" id="gm-delete" class="btn btn--ghost btn--xs" ${g.isPreloaded && !isStaged ? 'disabled' : ''}>Delete</button>
        </div>
      </div>
    `;
  }

  if (sec === 'export' || state.viewMode === 'export') {
    const inoCode = generateArduinoCode(state, validationReport);
    return `
      <div class="insp-header">
        <div>
          <div class="insp-title">Export</div>
          <div class="insp-sub mono">${activeLayout.presetKey} · ${validationReport.stats.totalHolds} holds · ${validationReport.stats.totalLeds} LEDs</div>
        </div>
      </div>

      <div class="insp-section">
        <div class="field">
          <label for="hw-controller">Controller</label>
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
      </div>

      <div class="insp-section">
        <div class="field-grid-3">
          <button type="button" id="exp-dl-ino" class="btn btn--primary btn--xs" ${validationReport.canGenerateArduino ? '' : 'disabled'}>Arduino</button>
          <button type="button" id="exp-dl-json" class="btn btn--ghost btn--xs">JSON</button>
          <button type="button" id="exp-dl-csv" class="btn btn--ghost btn--xs">CSV</button>
        </div>
        <pre class="code-preview mono">${inoCode.replace(/</g, '&lt;')}</pre>
      </div>
    `;
  }

  // Default: Route Editor
  const r = activeRoute;
  return `
    <div class="insp-header">
      <div>
        <div class="insp-title">Route Editor</div>
        <div class="insp-sub">${r ? `${r.selectedHoldIds.length} holds · S:${r.startHoldIds.length} · F:${r.finishHoldIds.length}` : 'Create a route'}</div>
      </div>
      <button type="button" class="btn btn--ghost btn--xs" id="rt-new-btn">+ New</button>
    </div>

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
            <div class="field-grid-3">
              <div class="field"><label>Route</label><input id="rt-c-main" type="color" class="qa-color-input" style="width:100%;" value="${r.color}" /></div>
              <div class="field"><label>Start</label><input id="rt-c-start" type="color" class="qa-color-input" style="width:100%;" value="${r.startColor || '#22c55e'}" /></div>
              <div class="field"><label>Finish</label><input id="rt-c-finish" type="color" class="qa-color-input" style="width:100%;" value="${r.finishColor || '#ef4444'}" /></div>
            </div>
          </div>

          <div class="insp-section">
            <div class="insp-sub">Click holds or use <b>Brush</b> in top bar to add holds.</div>
            <button type="button" id="rt-open-lib" class="btn btn--ghost btn--xs">Patterns &amp; Templates</button>
            <div class="field-grid-3">
              <button type="button" id="rt-clear" class="btn btn--ghost btn--xs">Clear</button>
              <button type="button" id="rt-dup" class="btn btn--ghost btn--xs">Copy</button>
              <button type="button" id="rt-del" class="btn btn--ghost btn--xs" ${state.routes.length > 1 ? '' : 'disabled'}>Delete</button>
            </div>
          </div>
        `
        : ''
    }
  `;
}

function wireInspectorEvents(container, state, actions, playback, validationReport, selectedHolds) {
  if (selectedHolds.length > 0 && state.viewMode !== 'export') {
    const ids = selectedHolds.map((h) => h.id);
    const colInp = container.querySelector('#insp-sel-color');
    container.querySelector('#insp-clear-sel')?.addEventListener('click', () => actions.clearSelection());
    container.querySelector('#insp-apply-color')?.addEventListener('click', () => actions.updateSelectedHolds({ color: colInp.value }));
    colInp?.addEventListener('change', (e) => actions.updateSelectedHolds({ color: e.target.value }));
    container.querySelectorAll('[data-quick-color]').forEach((b) => {
      b.addEventListener('click', () => actions.updateSelectedHolds({ color: b.dataset.quickColor }));
    });
    container.querySelector('#insp-hold-enabled')?.addEventListener('change', (e) => actions.updateSelectedHolds({ enabled: e.target.checked }));
    container.querySelector('#insp-rt-add')?.addEventListener('click', () => actions.addHoldsToRoute(ids, 'route'));
    container.querySelector('#insp-rt-start')?.addEventListener('click', () => actions.addHoldsToRoute(ids, 'start'));
    container.querySelector('#insp-rt-finish')?.addEventListener('click', () => actions.addHoldsToRoute(ids, 'finish'));
    container.querySelector('#insp-rt-rem')?.addEventListener('click', () => actions.removeHoldsFromRoute(ids));
    return;
  }

  // Route Editor
  container.querySelector('#rt-new-btn')?.addEventListener('click', () => actions.createRoute({}));
  container.querySelector('#rt-name')?.addEventListener('change', (e) => actions.updateActiveRoute({ name: e.target.value }));
  container.querySelector('#rt-diff')?.addEventListener('change', (e) => actions.updateActiveRoute({ difficulty: e.target.value }));
  container.querySelector('#rt-c-main')?.addEventListener('change', (e) => actions.updateActiveRoute({ color: e.target.value }));
  container.querySelector('#rt-c-start')?.addEventListener('change', (e) => actions.updateActiveRoute({ startColor: e.target.value }));
  container.querySelector('#rt-c-finish')?.addEventListener('change', (e) => actions.updateActiveRoute({ finishColor: e.target.value }));
  container.querySelector('#rt-open-lib')?.addEventListener('click', () => actions.openSection('route_library'));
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
          { id: pat.id, selectedHoldIds: ids, startHoldIds: [], finishHoldIds: [], color: pat.color },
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

  // Games
  container.querySelector('#gm-select')?.addEventListener('change', (e) => {
    actions.selectGame(e.target.value);
    const st = actions.getState();
    if (st.activeGame) playback.previewGame(st.activeGame, st.activeLayout);
  });
  container.querySelector('#gm-save-staged')?.addEventListener('click', () => actions.saveStagedGame());
  container.querySelector('#gm-discard-staged')?.addEventListener('click', () => actions.discardStagedGame());
  container.querySelector('#gm-lava-pct')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { safePercent: Number(e.target.value) })
  );
  container.querySelector('#gm-c-safe')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { safeColor: e.target.value })
  );
  container.querySelector('#gm-c-lava')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { lavaColor: e.target.value })
  );
  container.querySelector('#gm-lava-dyn')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { dynamicLava: e.target.checked })
  );
  container.querySelector('#gm-mem-len')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { sequenceLength: Number(e.target.value) })
  );
  container.querySelector('#gm-mem-rounds')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { rounds: Number(e.target.value) })
  );
  container.querySelector('#gm-step')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { stepMs: Number(e.target.value) })
  );
  container.querySelector('#gm-c-hi')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { highlightColor: e.target.value })
  );
  container.querySelector('#gm-sn-len')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { snakeLength: Number(e.target.value) })
  );
  container.querySelector('#gm-c-snake')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { snakeColor: e.target.value })
  );
  container.querySelector('#gm-c-target')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { targetColor: e.target.value })
  );
  container.querySelector('#gm-sn-grow')?.addEventListener('change', (e) =>
    actions.updateGame(state.activeGame.id, { growOnEat: e.target.checked, growthRate: e.target.checked ? 1 : 0 })
  );
  container.querySelector('#game-run-btn')?.addEventListener('click', () => {
    const playSt = playback.getState();
    if (playSt.status === 'playing' && playSt.targetId === state.activeGame.id) playback.pause();
    else if (playSt.status === 'paused' && playSt.targetId === state.activeGame.id) playback.resume();
    else playback.startGame(state.activeGame, state.activeLayout);
  });
  container.querySelector('#game-restart-btn')?.addEventListener('click', () => playback.startGame(state.activeGame, state.activeLayout));
  container.querySelector('#gm-dup')?.addEventListener('click', () => actions.duplicateGame(state.activeGame.id));
  container.querySelector('#gm-delete')?.addEventListener('click', () => {
    if (state.stagedGame && state.stagedGame.id === state.activeGame.id) actions.discardStagedGame();
    else actions.deleteGame(state.activeGame.id);
  });

  // Export
  container.querySelector('#hw-controller')?.addEventListener('change', (e) => actions.updateHardware({ controller: e.target.value }));
  container.querySelector('#hw-chipset')?.addEventListener('change', (e) => actions.updateHardware({ ledType: e.target.value }));
  container.querySelector('#hw-pin')?.addEventListener('change', (e) => actions.updateHardware({ dataPin: Number(e.target.value) }));
  container.querySelector('#exp-dl-ino')?.addEventListener('click', () => {
    downloadTextFile(generateArduinoCode(state, validationReport), `${state.docTitle || 'intractive-studio'}.ino`, 'text/plain;charset=utf-8');
  });
  container.querySelector('#exp-dl-json')?.addEventListener('click', () => {
    downloadTextFile(generateProjectJson(state), `${state.docTitle || 'intractive-studio'}.json`, 'application/json');
  });
  container.querySelector('#exp-dl-csv')?.addEventListener('click', () => {
    downloadTextFile(generateHoldCsv(state.activeLayout), `${state.docTitle || 'intractive-studio'}-holds.csv`, 'text/csv;charset=utf-8');
  });
}
