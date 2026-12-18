/**
 * Left Navigation Sidebar — Create CTAs, 4 Buckets (Routes, Shapes/Alphabets, Animations, Games),
 * Global Wall Grid Selector, and Concept Chatbot Input generating LED Map Drafts.
 */

import { processConceptPrompt } from '../engine/ai-assistant.js?v=7';
import { PATTERN_CATALOG } from '../engine/patterns.js?v=7';
import { ICONS } from './icons.js?v=7';

export function renderExplorer(container, state, actions, playback) {
  const { expandedFolders, gridConfig, activeLayout, routes, games, animations } = state;
  const isCustom = gridConfig.presetKey === 'CUSTOM';

  const quickShapes = PATTERN_CATALOG.filter((p) => p.category === 'shapes' || p.category === 'alphabets').slice(0, 8);

  container.innerHTML = `
    <div class="explorer-scroll">
      <!-- Primary Create CTAs -->
      <div class="cta-stack">
        <div class="field-grid-2">
          <button type="button" id="cta-create-route" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">+ Route</button>
          <button type="button" id="cta-create-game" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">+ Game</button>
        </div>
        <div class="field-grid-2">
          <button type="button" id="cta-create-shape" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;">+ Shape</button>
          <button type="button" id="cta-ai-new" class="btn btn--ghost btn--sm touch-btn" style="justify-content:center;border-color:var(--accent);">+ AI Concept</button>
        </div>
      </div>

      <!-- Wall Size Selector -->
      <div class="tree-group grid-config-box">
        <div class="tree-folder-row">
          <span class="tree-folder-title" style="font-size:11px;color:var(--text-secondary);font-weight:600;">Wall Grid</span>
          <span class="mono" style="font-size:10.5px;color:var(--accent-soft);">${activeLayout.rows}×${activeLayout.columns}</span>
        </div>

        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr);">
          ${['S', 'M', 'L', 'CUSTOM']
            .map(
              (key) => `
                <button
                  type="button"
                  class="unit-btn touch-btn ${gridConfig.presetKey === key ? 'is-active' : ''}"
                  data-grid-preset="${key}"
                >${key === 'CUSTOM' ? 'Custom' : key}</button>
              `
            )
            .join('')}
        </div>

        ${
          isCustom
            ? `
              <div class="grid-subpanel">
                <div class="field-grid-2">
                  <div class="field"><label for="cg-w">W (ft)</label><input id="cg-w" type="number" class="input input--mono" min="4" max="32" value="${gridConfig.widthFt}" /></div>
                  <div class="field"><label for="cg-h">H (ft)</label><input id="cg-h" type="number" class="input input--mono" min="6" max="20" value="${gridConfig.heightFt}" /></div>
                </div>
                <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:1fr 1fr;">
                  <button type="button" class="unit-btn ${gridConfig.gridMode === 'auto' ? 'is-active' : ''}" data-grid-mode="auto">Auto</button>
                  <button type="button" class="unit-btn ${gridConfig.gridMode === 'custom' ? 'is-active' : ''}" data-grid-mode="custom">Custom R×C</button>
                </div>
                ${
                  gridConfig.gridMode === 'custom'
                    ? `
                      <div class="field-grid-2">
                        <div class="field"><label for="cg-rows">Rows</label><input id="cg-rows" type="number" class="input input--mono" min="2" max="40" value="${gridConfig.customGridRows}" /></div>
                        <div class="field"><label for="cg-cols">Cols</label><input id="cg-cols" type="number" class="input input--mono" min="2" max="48" value="${gridConfig.customGridCols}" /></div>
                      </div>
                    `
                    : ''
                }
                <button type="button" id="cg-apply-custom" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">Apply Grid</button>
              </div>
            `
            : ''
        }

        <button type="button" class="tree-folder-btn" data-toggle-folder="wallSetup" style="padding:3px 2px;">
          <span class="tree-chev">${expandedFolders.wallSetup ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
          <span class="tree-folder-title">LED Setup</span>
        </button>
        ${
          expandedFolders.wallSetup
            ? `
              <div class="field-grid-2">
                <div class="field">
                  <label for="cg-wiring">Order</label>
                  <select id="cg-wiring" class="select">
                    <option value="series" ${gridConfig.wiringMode !== 'parallel' ? 'selected' : ''}>Series ↑↓</option>
                    <option value="parallel" ${gridConfig.wiringMode === 'parallel' ? 'selected' : ''}>Parallel</option>
                  </select>
                </div>
                <div class="field">
                  <label for="cg-lph">LEDs/Hold</label>
                  <select id="cg-lph" class="select">
                    ${[1, 2, 3].map((n) => `<option value="${n}" ${Number(gridConfig.ledsPerHold || 1) === n ? 'selected' : ''}>${n}</option>`).join('')}
                  </select>
                </div>
              </div>
            `
            : ''
        }
      </div>

      <!-- Bucket 1: Routes -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="routes">
            <span class="tree-chev">${expandedFolders.routes ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Routes</span>
            <span class="tree-count mono">${routes.length}</span>
          </button>
          <button type="button" class="tree-add-btn" data-ai-bucket="route" title="New concept route with AI">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.routes
            ? `
              <div class="tree-children">
                ${routes
                  .map(
                    (rt) => `
                      <button
                        type="button"
                        class="tree-item touch-item ${state.activeRouteId === rt.id && state.activeStudioSection === 'route_editor' ? 'is-active' : ''}"
                        data-select-route="${rt.id}"
                      >
                        <span class="swatch-dot" style="background:${rt.color};width:10px;height:10px;border-radius:3px;"></span>
                        <span class="tree-item__label">${rt.name}</span>
                        ${rt.isDraft ? `<span class="draft-badge">Draft</span>` : `<span class="tree-badge mono">${rt.selectedHoldIds.length}</span>`}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>

      <!-- Bucket 2: Shapes & Alphabets -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="shapes">
            <span class="tree-chev">${expandedFolders.shapes ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Shapes &amp; Alphabets</span>
          </button>
          <button type="button" class="tree-add-btn" data-ai-bucket="shape" title="New shape concept with AI">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.shapes
            ? `
              <div class="tree-children">
                <button
                  type="button"
                  class="tree-item touch-item ${state.activeStudioSection === 'route_library' ? 'is-active' : ''}"
                  data-open-sec="route_library"
                >
                  ${ICONS.library()}
                  <span class="tree-item__label">Browse All (A–Z, 0–9, Shapes)</span>
                </button>
                <div class="mini-shape-row">
                  ${quickShapes
                    .map(
                      (p) => `
                        <button type="button" class="btn btn--ghost btn--xs ${state.activePatternId === p.id ? 'is-toggled' : ''}" data-quick-pat="${p.id}">${p.name}</button>
                      `
                    )
                    .join('')}
                </div>
              </div>
            `
            : ''
        }
      </div>

      <!-- Bucket 3: Animations -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="animations">
            <span class="tree-chev">${expandedFolders.animations ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Animations</span>
            <span class="tree-count mono">${animations.length}</span>
          </button>
          <button type="button" class="tree-add-btn" data-ai-bucket="animation" title="New animation concept with AI">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.animations
            ? `
              <div class="tree-children">
                ${animations
                  .map(
                    (an) => `
                      <button
                        type="button"
                        class="tree-item touch-item ${state.activeAnimation?.id === an.id && state.activeStudioSection === 'animations' ? 'is-active' : ''}"
                        data-select-anim="${an.id}"
                      >
                        <span class="swatch-dot" style="background:${an.color};width:10px;height:10px;border-radius:3px;"></span>
                        <span class="tree-item__label">${an.name}</span>
                        ${an.isDraft ? `<span class="draft-badge">Draft</span>` : ''}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>

      <!-- Bucket 4: Games -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="games">
            <span class="tree-chev">${expandedFolders.games ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Games</span>
            <span class="tree-count mono">${games.length}</span>
          </button>
          <button type="button" class="tree-add-btn" data-ai-bucket="game" title="New game concept with AI">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.games
            ? `
              <div class="tree-children">
                ${games
                  .map(
                    (g) => `
                      <button
                        type="button"
                        class="tree-item touch-item ${state.activeGame?.id === g.id && state.activeStudioSection === 'games' ? 'is-active' : ''}"
                        data-select-game="${g.id}"
                      >
                        ${ICONS.game()}
                        <span class="tree-item__label">${g.name}</span>
                        ${g.isDraft ? `<span class="draft-badge">Draft</span>` : ''}
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>
    </div>

    <!-- Simple Concept Chatbot Box (Opened by + AI Concept or bucket + buttons) -->
    <div class="ai-dock ${state.aiDockOpen ? 'is-open' : ''}">
      <div class="ai-dock__head">
        <button type="button" id="ai-dock-toggle" class="ai-dock__toggle">
          <span class="tree-chev">${state.aiDockOpen ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
          ${ICONS.agent()}
          <span>AI Concept Draft</span>
        </button>
      </div>
      ${
        state.aiDockOpen
          ? `
            <div id="ai-dock-messages" class="ai-dock__messages">
              ${state.aiMessages
                .slice(-4)
                .map(
                  (m) => `
                    <div class="ai-msg ai-msg--${m.role}">
                      <div class="ai-msg__text">${m.text}</div>
                    </div>
                  `
                )
                .join('')}
            </div>
            <form id="ai-dock-form" class="ai-dock__form">
              <input
                id="ai-dock-input"
                type="text"
                class="input ai-dock__input"
                placeholder="${state.conceptPlaceholder || 'Type any concept (e.g. Rainbow spiral)...'}"
                autocomplete="off"
              />
              <button type="submit" class="btn btn--primary btn--sm" title="Create LED map">${ICONS.send()}</button>
            </form>
          `
          : ''
      }
    </div>
  `;

  // Primary Create CTAs
  container.querySelector('#cta-create-route')?.addEventListener('click', () => actions.createRoute({}));
  container.querySelector('#cta-create-game')?.addEventListener('click', () => actions.createGame('lava'));
  container.querySelector('#cta-create-shape')?.addEventListener('click', () => actions.openSection('route_library'));
  container.querySelector('#cta-ai-new')?.addEventListener('click', () => {
    actions.openConceptInput('Type any concept (e.g. Blue spiral route, Fast Lava, Rainbow wave)...');
    setTimeout(() => container.querySelector('#ai-dock-input')?.focus(), 30);
  });

  // Bucket + AI Concept triggers
  container.querySelectorAll('[data-ai-bucket]').forEach((b) => {
    b.addEventListener('click', () => {
      const hints = {
        route: 'Type route concept (e.g. Diagonal red path, Zigzag climb)...',
        shape: 'Type shape or letter (e.g. Star, Heart, Letter M)...',
        animation: 'Type animation (e.g. Rainbow wave 20s, Fast blue pulse)...',
        game: 'Type game concept (e.g. Lava 30% safe, Memory 8 holds, Fast snake)...'
      };
      actions.openConceptInput(hints[b.dataset.aiBucket]);
      setTimeout(() => container.querySelector('#ai-dock-input')?.focus(), 30);
    });
  });

  // Wall Grid
  container.querySelectorAll('[data-grid-preset]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setGlobalGridConfig({ presetKey: btn.dataset.gridPreset }));
  });
  container.querySelectorAll('[data-grid-mode]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setGlobalGridConfig({ gridMode: btn.dataset.gridMode }));
  });
  container.querySelector('#cg-apply-custom')?.addEventListener('click', () => {
    const widthFt = Number(container.querySelector('#cg-w')?.value || gridConfig.widthFt);
    const heightFt = Number(container.querySelector('#cg-h')?.value || gridConfig.heightFt);
    const customGridRows = Number(container.querySelector('#cg-rows')?.value || gridConfig.customGridRows);
    const customGridCols = Number(container.querySelector('#cg-cols')?.value || gridConfig.customGridCols);
    actions.setGlobalGridConfig({ presetKey: 'CUSTOM', widthFt, heightFt, customGridRows, customGridCols });
  });
  container.querySelector('#cg-wiring')?.addEventListener('change', (e) => actions.updateLedConfig({ wiringMode: e.target.value }));
  container.querySelector('#cg-lph')?.addEventListener('change', (e) => actions.updateLedConfig({ ledsPerHold: Number(e.target.value) }));

  // Tree navigation
  container.querySelectorAll('[data-open-sec]').forEach((btn) => {
    btn.addEventListener('click', () => actions.openSection(btn.dataset.openSec));
  });
  container.querySelectorAll('[data-toggle-folder]').forEach((btn) => {
    btn.addEventListener('click', () => actions.toggleFolder(btn.dataset.toggleFolder));
  });

  container.querySelectorAll('[data-select-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.selectRoute;
      actions.selectRoute(id);
      const st = actions.getState();
      const rt = st.routes.find((r) => r.id === id);
      if (rt) playback.previewRoute(rt, st.activeLayout);
    });
  });

  container.querySelectorAll('[data-quick-pat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pat = PATTERN_CATALOG.find((p) => p.id === btn.dataset.quickPat);
      if (pat) {
        const ids = actions.applyPatternPreview(pat);
        actions.openSection('route_library');
        playback.previewRoute(
          { id: pat.id, selectedHoldIds: ids, startHoldIds: [], footHoldIds: [], finishHoldIds: [], color: pat.color },
          actions.getState().activeLayout
        );
      }
    });
  });

  container.querySelectorAll('[data-select-anim]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.selectAnim;
      actions.selectAnimation(id);
      const st = actions.getState();
      if (st.activeAnimation) playback.startAnimation(st.activeAnimation, st.activeLayout);
    });
  });

  container.querySelectorAll('[data-select-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.selectGame;
      actions.selectGame(id);
      const st = actions.getState();
      if (st.activeGame) playback.previewGame(st.activeGame, st.activeLayout);
    });
  });

  // Concept Chatbot submission
  container.querySelector('#ai-dock-toggle')?.addEventListener('click', () => actions.toggleAiDock());
  container.querySelector('#ai-dock-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = container.querySelector('#ai-dock-input');
    const clean = (inp?.value || '').trim();
    if (!clean) return;
    if (inp) inp.value = '';
    actions.addAiMessage({ role: 'user', text: clean });
    const latest = actions.getState();
    const res = processConceptPrompt(clean, latest);

    if (res.draft) {
      actions.addConceptDraft(res.kind, res.draft);
      if (res.kind === 'game') await playback.previewGame(res.draft, latest.activeLayout);
      else if (res.kind === 'animation') await playback.startAnimation(res.draft, latest.activeLayout);
      else await playback.previewRoute(res.draft, latest.activeLayout);
    }
    actions.addAiMessage({ role: 'assistant', text: res.reply });
  });
}
