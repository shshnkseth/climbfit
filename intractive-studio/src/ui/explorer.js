/**
 * Left Navigation Sidebar — P0.3 Organized Hierarchy:
 *  - Create (Route, Game)
 *  - My Library (Search, Routes, Shapes & Alphabets, Games: Preloaded / My Games)
 *  - Tools (Animations, Lighting, Unified AI Assistant, Wall & LED Setup collapsed by default)
 */

import { processAssistantPrompt } from '../engine/ai-assistant.js?v=8';
import { ICONS } from './icons.js?v=8';

export function renderExplorer(container, state, actions, playback) {
  const { expandedFolders, gridConfig, activeLayout, routes, games, animations, librarySearch } = state;
  const q = (librarySearch || '').trim().toLowerCase();
  const matchesSearch = (item) => !q || (item.name || '').toLowerCase().includes(q);

  const filteredRoutes = routes.filter(matchesSearch);
  const preloadedGames = games.filter((g) => g.libraryGroup === 'preloaded' && matchesSearch(g));
  const myGames = games.filter((g) => !g.isPreloaded && matchesSearch(g));
  const filteredAnims = animations.filter(matchesSearch);
  const isCustom = gridConfig.presetKey === 'CUSTOM';
  const showSearch = routes.length + games.length > 5 || q.length > 0;

  container.innerHTML = `
    <div class="explorer-scroll">
      <!-- 1. CREATE (Primary Actions) -->
      <div class="tree-group">
        <div class="sidebar-group-label">Create</div>
        <div class="field-grid-2">
          <button type="button" id="cta-create-route" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">Create Route</button>
          <button type="button" id="cta-create-game" class="btn btn--primary btn--sm touch-btn" style="justify-content:center;">Create Game</button>
        </div>
      </div>

      <!-- 2. MY LIBRARY -->
      <div class="tree-group">
        <div class="sidebar-group-label">My Library</div>
        ${
          showSearch
            ? `<input id="lib-search-input" type="search" class="input" style="margin-bottom:6px;" placeholder="Search routes or games..." value="${librarySearch || ''}" aria-label="Search library" />`
            : ''
        }

        <!-- Routes Bucket -->
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="routes">
            <span class="tree-chev">${expandedFolders.routes ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Routes</span>
            <span class="tree-count mono">${routes.length}</span>
          </button>
        </div>
        ${
          expandedFolders.routes
            ? `
              <div class="tree-children">
                ${
                  filteredRoutes.length
                    ? filteredRoutes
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
                        .join('')
                    : `<div class="tree-empty">No matching routes</div>`
                }
              </div>
            `
            : ''
        }

        <!-- Shapes & Alphabets Bucket -->
        <button
          type="button"
          class="tree-item touch-item ${state.activeStudioSection === 'route_library' ? 'is-active' : ''}"
          data-open-sec="route_library"
        >
          ${ICONS.library()}
          <span class="tree-item__label">Shapes &amp; Alphabets</span>
        </button>

        <!-- Games Bucket (Preloaded + My Games) -->
        <div class="tree-folder-row" style="margin-top:4px;">
          <button type="button" class="tree-folder-btn" data-toggle-folder="games">
            <span class="tree-chev">${expandedFolders.games ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Games</span>
            <span class="tree-count mono">${games.length}</span>
          </button>
        </div>
        ${
          expandedFolders.games
            ? `
              <div class="tree-children">
                <div class="tree-subcat"><span>Preloaded</span></div>
                ${preloadedGames
                  .map(
                    (g) => `
                      <button
                        type="button"
                        class="tree-item tree-item--nested touch-item ${state.activeGame?.id === g.id && state.activeStudioSection === 'games' ? 'is-active' : ''}"
                        data-select-game="${g.id}"
                      >
                        ${ICONS.game()}
                        <span class="tree-item__label">${g.name}</span>
                      </button>
                    `
                  )
                  .join('')}
                <div class="tree-subcat"><span>My Games (${myGames.length})</span></div>
                ${
                  myGames.length
                    ? myGames
                        .map(
                          (g) => `
                            <button
                              type="button"
                              class="tree-item tree-item--nested touch-item ${state.activeGame?.id === g.id && state.activeStudioSection === 'games' ? 'is-active' : ''}"
                              data-select-game="${g.id}"
                            >
                              ${ICONS.game()}
                              <span class="tree-item__label">${g.name}</span>
                              ${g.isDraft ? `<span class="draft-badge">Draft</span>` : ''}
                            </button>
                          `
                        )
                        .join('')
                    : `<div class="tree-empty">Create or ask AI to save games</div>`
                }
              </div>
            `
            : ''
        }
      </div>

      <!-- 3. TOOLS -->
      <div class="tree-group">
        <div class="sidebar-group-label">Tools</div>

        <!-- Animations (Collapsible) -->
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="animations">
            <span class="tree-chev">${expandedFolders.animations ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Animations</span>
            <span class="tree-count mono">${animations.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-anim" title="New animation">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.animations
            ? `
              <div class="tree-children">
                ${filteredAnims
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

        <!-- Lighting Quick Access -->
        <button
          type="button"
          class="tree-item touch-item ${state.activeStudioSection === 'lighting' ? 'is-active' : ''}"
          data-open-sec="lighting"
        >
          ${ICONS.bulb()}
          <span class="tree-item__label">Lighting</span>
        </button>

        <!-- Wall & LED Setup (Collapsed by default) -->
        <div class="tree-folder-row" style="margin-top:4px;">
          <button type="button" class="tree-folder-btn" data-toggle-folder="wallSetup">
            <span class="tree-chev">${expandedFolders.wallSetup ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Wall &amp; LED Setup</span>
            <span class="tree-count mono">${activeLayout.presetKey}</span>
          </button>
        </div>
        ${
          expandedFolders.wallSetup
            ? `
              <div class="grid-config-box">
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
                <div class="field-grid-2">
                  <div class="field">
                    <label for="cg-wiring">LED Order</label>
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
                <button type="button" id="cg-sync-pp" class="btn btn--ghost btn--sm touch-btn" style="width:100%;justify-content:center;">Sync Purple-Print Wall</button>
              </div>
            `
            : ''
        }
      </div>
    </div>

    <!-- Single Unified AI Assistant -->
    <div class="ai-dock ${state.aiDockOpen ? 'is-open' : ''}">
      <div class="ai-dock__head">
        <button type="button" id="ai-dock-toggle" class="ai-dock__toggle">
          <span class="tree-chev">${state.aiDockOpen ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
          ${ICONS.agent()}
          <span>AI Assistant</span>
        </button>
        ${state.aiDockOpen ? `<button type="button" id="ai-dock-clear" class="tip-btn" title="Clear chat">Clear</button>` : ''}
      </div>
      ${
        state.aiDockOpen
          ? `
            <div id="ai-dock-messages" class="ai-dock__messages">
              ${state.aiMessages
                .map(
                  (m) => `
                    <div class="ai-msg ai-msg--${m.role}">
                      <div class="ai-msg__text">${m.text}</div>
                      ${
                        m.quickReplies?.length
                          ? `<div class="ai-quick-row">${m.quickReplies
                              .map((q) => `<button type="button" class="btn btn--ghost btn--xs" data-ai-quick="${q.prompt}">${q.label}</button>`)
                              .join('')}</div>`
                          : ''
                      }
                    </div>
                  `
                )
                .join('')}
              ${
                state.stagedGame
                  ? `
                    <div class="ai-staged-bar">
                      <span class="mono" style="font-size:10.5px;">Preview: ${state.stagedGame.name}</span>
                      <div class="ai-quick-row">
                        <button type="button" id="ai-save-staged" class="btn btn--primary btn--xs">Save to My Games</button>
                        <button type="button" id="ai-discard-staged" class="btn btn--ghost btn--xs">Discard</button>
                      </div>
                    </div>
                  `
                  : ''
              }
            </div>
            <form id="ai-dock-form" class="ai-dock__form">
              <input
                id="ai-dock-input"
                type="text"
                class="input ai-dock__input"
                placeholder="Ask AI to create or edit a game..."
                autocomplete="off"
              />
              <button type="submit" class="btn btn--primary icon-btn" title="Send" aria-label="Send prompt">${ICONS.send()}</button>
            </form>
          `
          : ''
      }
    </div>
  `;

  // Create CTAs
  container.querySelector('#cta-create-route')?.addEventListener('click', () => actions.createRoute({}));
  container.querySelector('#cta-create-game')?.addEventListener('click', () => actions.createGame('lava'));
  container.querySelector('#btn-tree-add-anim')?.addEventListener('click', () => actions.createAnimation({}));

  // Search filter (preserve focus cleanly)
  const searchEl = container.querySelector('#lib-search-input');
  searchEl?.addEventListener('input', (e) => {
    const pos = e.target.selectionStart;
    actions.setLibrarySearch(e.target.value);
    const nextInp = container.querySelector('#lib-search-input');
    if (nextInp) {
      nextInp.focus();
      nextInp.setSelectionRange(pos, pos);
    }
  });

  // Wall & LED Setup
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
  container.querySelector('#cg-sync-pp')?.addEventListener('click', () => actions.syncFromPurplePrint());

  // Library selection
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

  // Unified AI Assistant wiring
  const msgBox = container.querySelector('#ai-dock-messages');
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

  const runAssistant = async (promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean) return;
    actions.addAiMessage({ role: 'user', text: clean });
    const latest = actions.getState();
    const res = processAssistantPrompt(clean, latest);

    if (res.saveActiveDraft) {
      if (latest.stagedGame) actions.saveStagedGame();
      else if (latest.activeRoute?.isDraft) actions.saveDraftItem('route', latest.activeRoute.id);
    } else if (res.updateGameDraft) {
      actions.updateGame(res.updateGameDraft.id, res.updateGameDraft);
      await playback.previewGame(res.updateGameDraft, latest.activeLayout);
    } else if (res.draft) {
      actions.addConceptDraft(res.kind, res.draft);
      if (res.kind === 'game') await playback.previewGame(res.draft, latest.activeLayout);
      else if (res.kind === 'animation') await playback.startAnimation(res.draft, latest.activeLayout);
      else await playback.previewRoute(res.draft, latest.activeLayout);
    }

    actions.addAiMessage({
      role: 'assistant',
      text: res.reply,
      quickReplies: res.quickReplies || null
    });
  };

  container.querySelector('#ai-dock-toggle')?.addEventListener('click', () => actions.toggleAiDock());
  container.querySelector('#ai-dock-clear')?.addEventListener('click', () => actions.clearAiMessages());
  container.querySelector('#ai-save-staged')?.addEventListener('click', () => actions.saveStagedGame());
  container.querySelector('#ai-discard-staged')?.addEventListener('click', () => actions.discardStagedGame());
  container.querySelectorAll('[data-ai-quick]').forEach((btn) => {
    btn.addEventListener('click', () => runAssistant(btn.dataset.aiQuick));
  });
  container.querySelector('#ai-dock-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = container.querySelector('#ai-dock-input');
    const val = inp?.value || '';
    if (inp) inp.value = '';
    runAssistant(val);
  });
}
