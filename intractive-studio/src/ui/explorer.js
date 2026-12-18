/**
 * Left Sidebar — Global Grid Selector (S/M/L/Custom), LED Wiring Config,
 * Navigation (Routes, Patterns, Games), and Integrated AI Assistant.
 */

import { processAssistantPrompt } from '../engine/ai-assistant.js?v=5';
import { ICONS } from './icons.js?v=5';

export function renderExplorer(container, state, actions, playback) {
  const { expandedFolders, gridConfig, activeLayout, routes, games } = state;

  const preloadedGames = games.filter((g) => g.libraryGroup === 'preloaded');
  const myGames = games.filter((g) => !g.isPreloaded);
  const isCustom = gridConfig.presetKey === 'CUSTOM';

  container.innerHTML = `
    <div class="explorer-scroll">
      <!-- Global Grid Selector (S / M / L / Custom) & LED Wiring -->
      <div class="tree-group grid-config-box">
        <div class="tree-folder-row">
          <span class="tree-folder-title" style="padding:2px 2px;font-size:10.5px;color:var(--text-secondary);font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Global Grid</span>
          <span class="mono" style="font-size:10.5px;color:var(--accent-soft);">${activeLayout.rows}×${activeLayout.columns}</span>
        </div>

        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(4,1fr);">
          ${['S', 'M', 'L', 'CUSTOM']
            .map(
              (key) => `
                <button
                  type="button"
                  class="unit-btn ${gridConfig.presetKey === key ? 'is-active' : ''}"
                  data-grid-preset="${key}"
                  title="${key === 'CUSTOM' ? 'Custom wall & grid dimensions' : `Preset ${key}`}"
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
                  <button type="button" class="unit-btn ${gridConfig.gridMode === 'auto' ? 'is-active' : ''}" data-grid-mode="auto">Auto 6.8"</button>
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
                <div class="field-grid-2">
                  <button type="button" id="cg-apply-custom" class="btn btn--primary btn--xs" style="justify-content:center;">Apply Grid</button>
                  <button type="button" id="cg-sync-pp" class="btn btn--ghost btn--xs" style="justify-content:center;" title="Import active Purple-Print wall">Sync PP</button>
                </div>
              </div>
            `
            : ''
        }

        <div class="field-grid-2" style="margin-top:4px;">
          <div class="field">
            <label for="cg-wiring">LED Order</label>
            <select id="cg-wiring" class="select">
              <option value="series" ${gridConfig.wiringMode !== 'parallel' ? 'selected' : ''}>Series ↑↓</option>
              <option value="parallel" ${gridConfig.wiringMode === 'parallel' ? 'selected' : ''}>Parallel Rows</option>
            </select>
          </div>
          <div class="field">
            <label for="cg-lph">LEDs / Hold</label>
            <select id="cg-lph" class="select">
              ${[1, 2, 3].map((n) => `<option value="${n}" ${Number(gridConfig.ledsPerHold || 1) === n ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>

      <!-- Studio Navigation -->
      <div class="tree-group">
        <div class="tree-children">
          <button
            type="button"
            class="tree-item ${state.activeStudioSection === 'route_editor' ? 'is-active' : ''}"
            data-open-sec="route_editor"
          >
            ${ICONS.route()}
            <span class="tree-item__label">Route Editor</span>
          </button>
          <button
            type="button"
            class="tree-item ${state.activeStudioSection === 'route_library' ? 'is-active' : ''}"
            data-open-sec="route_library"
          >
            ${ICONS.library()}
            <span class="tree-item__label">Patterns &amp; Templates</span>
          </button>
        </div>
      </div>

      <!-- My Routes -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="routes">
            <span class="tree-chev">${expandedFolders.routes ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">My Routes</span>
            <span class="tree-count mono">${routes.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-route" title="New route">${ICONS.plus()}</button>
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
                        class="tree-item ${state.activeRouteId === rt.id && state.viewMode === 'edit' ? 'is-active' : ''}"
                        data-select-route="${rt.id}"
                      >
                        <span class="swatch-dot" style="background:${rt.color};width:9px;height:9px;border-radius:2px;"></span>
                        <span class="tree-item__label">${rt.name}</span>
                        <span class="tree-badge mono">${rt.selectedHoldIds.length}</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>

      <!-- Games -->
      <div class="tree-group">
        <div class="tree-folder-row">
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
                ${preloadedGames
                  .map(
                    (g) => `
                      <button
                        type="button"
                        class="tree-item ${state.activeGame?.id === g.id && state.viewMode === 'simulate' ? 'is-active' : ''}"
                        data-select-game="${g.id}"
                      >
                        ${ICONS.game()}
                        <span class="tree-item__label">${g.name}</span>
                      </button>
                    `
                  )
                  .join('')}
                ${
                  myGames.length
                    ? `
                      <div class="tree-subcat"><span>Saved (${myGames.length})</span></div>
                      ${myGames
                        .map(
                          (g) => `
                            <button
                              type="button"
                              class="tree-item tree-item--nested ${state.activeGame?.id === g.id && state.viewMode === 'simulate' ? 'is-active' : ''}"
                              data-select-game="${g.id}"
                            >
                              ${ICONS.game()}
                              <span class="tree-item__label">${g.name}</span>
                            </button>
                          `
                        )
                        .join('')}
                    `
                    : ''
                }
              </div>
            `
            : ''
        }
      </div>
    </div>

    <!-- Integrated AI Game Assistant -->
    <div class="ai-dock ${state.aiDockOpen ? 'is-open' : ''}">
      <div class="ai-dock__head">
        <button type="button" id="ai-dock-toggle" class="ai-dock__toggle">
          <span class="tree-chev">${state.aiDockOpen ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
          ${ICONS.agent()}
          <span>AI Assistant</span>
        </button>
        ${state.aiDockOpen ? `<button type="button" id="ai-dock-clear" class="tip-btn">Clear</button>` : ''}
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
                        <button type="button" id="ai-save-staged" class="btn btn--primary btn--xs">Save Game</button>
                        <button type="button" id="ai-run-staged" class="btn btn--ghost btn--xs">Play</button>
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
                placeholder="e.g. Lava 30% safe holds..."
                autocomplete="off"
              />
              <button type="submit" class="btn btn--primary btn--xs" title="Send">${ICONS.send()}</button>
            </form>
          `
          : ''
      }
    </div>
  `;

  // Global Grid Selector bindings
  container.querySelectorAll('[data-grid-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setGlobalGridConfig({ presetKey: btn.dataset.gridPreset });
    });
  });

  container.querySelectorAll('[data-grid-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.setGlobalGridConfig({ gridMode: btn.dataset.gridMode });
    });
  });

  container.querySelector('#cg-apply-custom')?.addEventListener('click', () => {
    const widthFt = Number(container.querySelector('#cg-w')?.value || gridConfig.widthFt);
    const heightFt = Number(container.querySelector('#cg-h')?.value || gridConfig.heightFt);
    const customGridRows = Number(container.querySelector('#cg-rows')?.value || gridConfig.customGridRows);
    const customGridCols = Number(container.querySelector('#cg-cols')?.value || gridConfig.customGridCols);
    actions.setGlobalGridConfig({ presetKey: 'CUSTOM', widthFt, heightFt, customGridRows, customGridCols });
  });

  container.querySelector('#cg-sync-pp')?.addEventListener('click', async () => {
    const ok = await actions.syncFromPurplePrint();
    if (!ok) window.alert('No saved Purple-Print config found yet.');
  });

  container.querySelector('#cg-wiring')?.addEventListener('change', (e) => {
    actions.updateLedConfig({ wiringMode: e.target.value });
  });

  container.querySelector('#cg-lph')?.addEventListener('change', (e) => {
    actions.updateLedConfig({ ledsPerHold: Number(e.target.value) });
  });

  // Navigation & Tree bindings
  container.querySelectorAll('[data-open-sec]').forEach((btn) => {
    btn.addEventListener('click', () => actions.openSection(btn.dataset.openSec));
  });

  container.querySelectorAll('[data-toggle-folder]').forEach((btn) => {
    btn.addEventListener('click', () => actions.toggleFolder(btn.dataset.toggleFolder));
  });

  container.querySelector('#btn-tree-add-route')?.addEventListener('click', () => actions.createRoute({}));

  container.querySelectorAll('[data-select-route]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.selectRoute;
      actions.selectRoute(id);
      const st = actions.getState();
      const rt = st.routes.find((r) => r.id === id);
      if (rt) playback.previewRoute(rt, st.activeLayout);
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

  // AI Assistant wiring
  const msgBox = container.querySelector('#ai-dock-messages');
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

  const runAssistant = async (promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean) return;
    actions.addAiMessage({ role: 'user', text: clean });
    const latest = actions.getState();
    const res = processAssistantPrompt(clean, latest);

    if (res.stagedGame) {
      actions.stageGamePreview(res.stagedGame);
      await playback.previewGame(res.stagedGame, latest.activeLayout);
    } else if (res.updatedGame) {
      actions.updateGame(res.updatedGame.id, res.updatedGame);
      await playback.previewGame(res.updatedGame, latest.activeLayout);
    } else if (res.saveCurrentDraft) {
      actions.saveStagedGame();
    } else if (res.duplicateGameId) {
      actions.duplicateGame(res.duplicateGameId);
    } else if (res.renameAction) {
      actions.renameGame(res.renameAction.id, res.renameAction.name);
    } else if (res.deleteGameId) {
      actions.deleteGame(res.deleteGameId);
    } else if (res.openGameId) {
      actions.selectGame(res.openGameId);
      const gm = actions.getState().games.find((g) => g.id === res.openGameId);
      if (gm && res.autoSimulate) await playback.startGame(gm, latest.activeLayout);
      else if (gm) await playback.previewGame(gm, latest.activeLayout);
    } else if (res.createdRoute) {
      const rt = actions.createRoute(res.createdRoute);
      await playback.previewRoute(rt, latest.activeLayout);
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
  container.querySelector('#ai-run-staged')?.addEventListener('click', () => {
    const st = actions.getState();
    if (st.activeGame) playback.startGame(st.activeGame, st.activeLayout);
  });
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
