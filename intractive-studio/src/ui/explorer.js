/**
 * Left Sidebar — Collapsible Project Explorer Tree + Integrated AI Game Assistant Dock.
 */

import { processAssistantPrompt } from '../engine/ai-assistant.js?v=2';
import { ICONS } from './icons.js?v=2';

const STUDIO_ITEMS = [
  { id: 'route_editor', label: 'Route Editor', icon: 'route' },
  { id: 'route_library', label: 'Route Library', icon: 'library' },
  { id: 'games', label: 'Game Studio', icon: 'game' },
  { id: 'hold_mapping', label: 'Hold Mapping', icon: 'grid' },
  { id: 'lighting', label: 'Lighting Studio', icon: 'bulb' },
  { id: 'animations', label: 'Animation Library', icon: 'spark' },
  { id: 'wall_layouts', label: 'Wall Layouts', icon: 'wall' },
  { id: 'hardware', label: 'Hardware Config', icon: 'cpu' },
  { id: 'export', label: 'Export & Deploy', icon: 'export' },
  { id: 'overview', label: 'Overview', icon: 'grid' }
];

export function renderExplorer(container, state, actions, playback) {
  const { expandedFolders, explorerSelected, layouts, routes, agents, games } = state;

  const isSelected = (kind, id) => explorerSelected?.kind === kind && explorerSelected?.id === id;

  const preloadedGames = games.filter((g) => g.libraryGroup === 'preloaded');
  const myGames = games.filter((g) => g.libraryGroup === 'my_games' || (!g.isPreloaded && g.libraryGroup !== 'classic'));
  const classicGames = games.filter((g) => g.libraryGroup === 'classic');

  const renderGameItem = (g) => `
    <button
      type="button"
      draggable="true"
      class="tree-item tree-item--nested ${isSelected('game', g.id) ? 'is-active' : ''}"
      data-explorer-kind="game"
      data-explorer-id="${g.id}"
      data-drag-kind="game"
      data-drag-id="${g.id}"
      title="${g.description || g.name}"
    >
      ${ICONS.game()}
      <span class="tree-item__label">${g.name}</span>
    </button>
  `;

  container.innerHTML = `
    <div class="explorer-scroll">
      <!-- Studio Section Tree -->
      <div class="tree-group">
        <button type="button" class="tree-folder-btn" data-toggle-folder="studio">
          <span class="tree-chev">${expandedFolders.studio ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
          <span class="tree-folder-title">Studio</span>
        </button>
        ${
          expandedFolders.studio
            ? `
              <div class="tree-children">
                ${STUDIO_ITEMS.map(
                  (it) => `
                    <button
                      type="button"
                      class="tree-item ${isSelected('studio', it.id) ? 'is-active' : ''}"
                      data-explorer-kind="studio"
                      data-explorer-id="${it.id}"
                    >
                      ${ICONS[it.icon]()}
                      <span class="tree-item__label">${it.label}</span>
                    </button>
                  `
                ).join('')}
              </div>
            `
            : ''
        }
      </div>

      <!-- My Routes Tree -->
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
                        draggable="true"
                        class="tree-item ${state.activeRouteId === rt.id && (state.activeStudioSection === 'route_editor' || isSelected('route', rt.id)) ? 'is-active' : ''}"
                        data-explorer-kind="route"
                        data-explorer-id="${rt.id}"
                        data-drag-kind="route"
                        data-drag-id="${rt.id}"
                        title="${rt.name} (${rt.selectedHoldIds.length} holds)"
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

      <!-- Games Library Tree -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="games">
            <span class="tree-chev">${expandedFolders.games ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Games</span>
            <span class="tree-count mono">${games.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-game" title="New custom game">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.games
            ? `
              <div class="tree-children">
                <div class="tree-subfolder">
                  <div class="tree-subcat">${ICONS.folder()} <span>Preloaded Games</span></div>
                  ${preloadedGames.map(renderGameItem).join('')}
                </div>
                <div class="tree-subfolder">
                  <div class="tree-subcat">${ICONS.folder()} <span>My Games (${myGames.length})</span></div>
                  ${
                    myGames.length
                      ? myGames.map(renderGameItem).join('')
                      : `<div class="tree-empty">Use AI or + to save games</div>`
                  }
                </div>
                ${
                  classicGames.length
                    ? `
                      <div class="tree-subfolder">
                        <div class="tree-subcat">${ICONS.folder()} <span>Classic Modes</span></div>
                        ${classicGames.map(renderGameItem).join('')}
                      </div>
                    `
                    : ''
                }
              </div>
            `
            : ''
        }
      </div>

      <!-- Wall Projects Tree -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="walls">
            <span class="tree-chev">${expandedFolders.walls ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Wall Projects</span>
            <span class="tree-count mono">${layouts.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-layout" title="New custom wall layout">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.walls
            ? `
              <div class="tree-children">
                ${layouts
                  .map(
                    (l) => `
                      <button
                        type="button"
                        draggable="true"
                        class="tree-item ${state.activeLayoutId === l.id ? 'is-active' : ''}"
                        data-explorer-kind="layout"
                        data-explorer-id="${l.id}"
                        data-drag-kind="layout"
                        data-drag-id="${l.id}"
                        title="${l.sourceLabel || l.name} (${l.holds.length} holds)"
                      >
                        ${ICONS.wall()}
                        <span class="tree-item__label">${l.name}</span>
                        <span class="tree-badge mono">${l.holds.length}</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>

      <!-- Agents Tree -->
      <div class="tree-group">
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="agents">
            <span class="tree-chev">${expandedFolders.agents ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Agents</span>
            <span class="tree-count mono">${agents.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-agent" title="New custom agent">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.agents
            ? `
              <div class="tree-children">
                ${agents
                  .map(
                    (ag) => `
                      <button
                        type="button"
                        draggable="true"
                        class="tree-item ${isSelected('agent', ag.id) ? 'is-active' : ''}"
                        data-explorer-kind="agent"
                        data-explorer-id="${ag.id}"
                        data-drag-kind="agent"
                        data-drag-id="${ag.id}"
                      >
                        ${ICONS.agent()}
                        <span class="tree-item__label">${ag.name}</span>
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

    <!-- Integrated AI Game Creation Assistant Dock -->
    <div class="ai-dock ${state.aiDockOpen ? 'is-open' : ''}">
      <div class="ai-dock__head">
        <button type="button" id="ai-dock-toggle" class="ai-dock__toggle">
          <span class="tree-chev">${state.aiDockOpen ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
          ${ICONS.agent()}
          <span>AI Game Assistant</span>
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
                        <button type="button" id="ai-run-staged" class="btn btn--ghost btn--xs">Simulate</button>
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

    <div id="explorer-context-menu" class="context-menu" hidden></div>
  `;

  // Folder toggles
  container.querySelectorAll('[data-toggle-folder]').forEach((btn) => {
    btn.addEventListener('click', () => actions.toggleFolder(btn.dataset.toggleFolder));
  });

  // Quick Add buttons
  container.querySelector('#btn-tree-add-route')?.addEventListener('click', () => {
    actions.createRoute({});
  });
  container.querySelector('#btn-tree-add-layout')?.addEventListener('click', () => {
    actions.addCustomLayout({ name: `Custom Wall ${layouts.length + 1}`, widthFt: 12, heightFt: 12 });
  });
  container.querySelector('#btn-tree-add-agent')?.addEventListener('click', () => {
    actions.addAgent({});
  });
  container.querySelector('#btn-tree-add-game')?.addEventListener('click', () => {
    actions.addGame({ gameType: 'lava' });
  });

  // AI Assistant Dock Wiring
  const msgBox = container.querySelector('#ai-dock-messages');
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

  const runAssistant = async (promptText) => {
    const clean = String(promptText || '').trim();
    if (!clean) return;
    actions.addAiMessage({ role: 'user', text: clean });
    const latestState = actions.getState();
    const res = processAssistantPrompt(clean, latestState);

    if (res.stagedGame) {
      actions.stageGamePreview(res.stagedGame);
      await playback.previewGame(res.stagedGame, latestState.activeLayout);
    } else if (res.updatedGame) {
      actions.updateGame(res.updatedGame.id, res.updatedGame);
      await playback.previewGame(res.updatedGame, latestState.activeLayout);
    } else if (res.saveCurrentDraft) {
      actions.saveStagedGame();
    } else if (res.duplicateGameId) {
      actions.duplicateGame(res.duplicateGameId);
    } else if (res.renameAction) {
      actions.renameExplorerItem('game', res.renameAction.id, res.renameAction.name);
    } else if (res.deleteGameId) {
      actions.deleteExplorerItem('game', res.deleteGameId);
    } else if (res.openGameId) {
      actions.selectExplorerItem('game', res.openGameId);
      const gm = actions.getState().games.find((g) => g.id === res.openGameId);
      if (gm && res.autoSimulate) {
        await playback.startGame(gm, latestState.activeLayout);
      } else if (gm) {
        await playback.previewGame(gm, latestState.activeLayout);
      }
    } else if (res.createdRoute) {
      const rt = actions.createRoute(res.createdRoute);
      await playback.previewRoute(rt, latestState.activeLayout);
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

  // Item selection + drag-and-drop reorder + context menu
  let dragItem = null;
  const ctxMenu = container.querySelector('#explorer-context-menu');

  const closeCtxMenu = () => {
    if (ctxMenu) ctxMenu.hidden = true;
  };
  document.addEventListener('click', closeCtxMenu, { once: true });

  container.querySelectorAll('[data-explorer-kind]').forEach((btn) => {
    const kind = btn.dataset.explorerKind;
    const id = btn.dataset.explorerId;

    btn.addEventListener('click', () => {
      actions.selectExplorerItem(kind, id);
      if (kind === 'route') {
        const st = actions.getState();
        const rt = st.routes.find((r) => r.id === id);
        if (rt) playback.previewRoute(rt, st.activeLayout);
      }
    });

    if (kind !== 'studio') {
      btn.addEventListener('dragstart', (e) => {
        dragItem = { kind, id };
        e.dataTransfer.effectAllowed = 'move';
      });
      btn.addEventListener('dragover', (e) => {
        if (dragItem && dragItem.kind === kind && dragItem.id !== id) {
          e.preventDefault();
        }
      });
      btn.addEventListener('drop', (e) => {
        e.preventDefault();
        if (dragItem && dragItem.kind === kind && dragItem.id !== id) {
          actions.reorderExplorerItem(kind, dragItem.id, id);
        }
        dragItem = null;
      });

      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!ctxMenu) return;
        const canRun = kind === 'game' || kind === 'route';
        const isPresetGame = kind === 'game' && state.games.find((g) => g.id === id)?.isPreloaded;
        ctxMenu.innerHTML = `
          ${canRun ? `<button type="button" class="ctx-item" data-ctx="run">${kind === 'route' ? 'Preview LEDs' : 'Simulate / Run'}</button>` : ''}
          ${kind === 'layout' || kind === 'route' || kind === 'game' ? `<button type="button" class="ctx-item" data-ctx="duplicate">Duplicate</button>` : ''}
          <button type="button" class="ctx-item" data-ctx="rename">Rename</button>
          ${!isPresetGame ? `<button type="button" class="ctx-item ctx-item--danger" data-ctx="delete">Delete</button>` : ''}
        `;
        ctxMenu.style.left = `${Math.min(e.clientX, 170)}px`;
        ctxMenu.style.top = `${Math.min(e.clientY, window.innerHeight - 160)}px`;
        ctxMenu.hidden = false;

        ctxMenu.querySelectorAll('[data-ctx]').forEach((cBtn) => {
          cBtn.addEventListener('click', () => {
            const act = cBtn.dataset.ctx;
            closeCtxMenu();
            if (act === 'rename') {
              const curLabel = btn.querySelector('.tree-item__label')?.textContent || '';
              const nextName = window.prompt(`Rename ${kind}:`, curLabel);
              if (nextName) actions.renameExplorerItem(kind, id, nextName);
            } else if (act === 'duplicate') {
              if (kind === 'layout') actions.duplicateLayout(id);
              else if (kind === 'route') actions.duplicateRoute(id);
              else if (kind === 'game') actions.duplicateGame(id);
            } else if (act === 'delete') {
              actions.deleteExplorerItem(kind, id);
            } else if (act === 'run' && kind === 'game') {
              const st = actions.getState();
              const game = st.games.find((g) => g.id === id);
              if (game) {
                actions.selectExplorerItem('game', id);
                playback.startGame(game, st.activeLayout);
              }
            } else if (act === 'run' && kind === 'route') {
              const st = actions.getState();
              const rt = st.routes.find((r) => r.id === id);
              if (rt) {
                actions.selectExplorerItem('route', id);
                playback.previewRoute(rt, st.activeLayout);
              }
            }
          });
        });
      });
    }
  });
}
