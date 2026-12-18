/**
 * Left Sidebar — Collapsible Project Explorer Tree
 * Supports Studio sections, nested Wall Projects / Agents / Games, drag reorder, add, rename, duplicate, delete & context menu.
 */

import { ICONS } from './icons.js?v=1';

const STUDIO_ITEMS = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'wall_layouts', label: 'Wall Layouts', icon: 'wall' },
  { id: 'hold_mapping', label: 'Hold Mapping', icon: 'grid' },
  { id: 'lighting', label: 'Lighting Studio', icon: 'bulb' },
  { id: 'animations', label: 'Animation Library', icon: 'spark' },
  { id: 'games', label: 'Games & Activities', icon: 'game' },
  { id: 'hardware', label: 'Hardware Config', icon: 'cpu' },
  { id: 'export', label: 'Export & Deploy', icon: 'export' }
];

export function renderExplorer(container, state, actions, playback) {
  const { expandedFolders, explorerSelected, layouts, agents, games } = state;

  const isSelected = (kind, id) => explorerSelected?.kind === kind && explorerSelected?.id === id;

  // Group games by category for clean nested tree folders
  const gameCategories = new Map();
  for (const g of games) {
    const cat = g.category || 'Custom';
    if (!gameCategories.has(cat)) gameCategories.set(cat, []);
    gameCategories.get(cat).push(g);
  }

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

      <!-- Games Nested Tree -->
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
                ${Array.from(gameCategories.entries())
                  .map(
                    ([cat, catGames]) => `
                      <div class="tree-subfolder">
                        <div class="tree-subcat">${ICONS.folder()} <span>${cat}</span></div>
                        ${catGames
                          .map(
                            (g) => `
                              <button
                                type="button"
                                draggable="true"
                                class="tree-item tree-item--nested ${isSelected('game', g.id) ? 'is-active' : ''}"
                                data-explorer-kind="game"
                                data-explorer-id="${g.id}"
                                data-drag-kind="game"
                                data-drag-id="${g.id}"
                              >
                                ${ICONS.game()}
                                <span class="tree-item__label">${g.name}</span>
                              </button>
                            `
                          )
                          .join('')}
                      </div>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }
      </div>
    </div>

    <div id="explorer-context-menu" class="context-menu" hidden></div>
  `;

  // Folder toggles
  container.querySelectorAll('[data-toggle-folder]').forEach((btn) => {
    btn.addEventListener('click', () => actions.toggleFolder(btn.dataset.toggleFolder));
  });

  // Quick Add buttons
  container.querySelector('#btn-tree-add-layout')?.addEventListener('click', () => {
    actions.addCustomLayout({ name: `Custom Wall ${layouts.length + 1}`, widthFt: 12, heightFt: 12 });
  });
  container.querySelector('#btn-tree-add-agent')?.addEventListener('click', () => {
    actions.addAgent({});
  });
  container.querySelector('#btn-tree-add-game')?.addEventListener('click', () => {
    actions.addGame({});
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
        const canRun = kind === 'game' || kind === 'animation';
        ctxMenu.innerHTML = `
          ${canRun ? `<button type="button" class="ctx-item" data-ctx="run">Simulate / Run</button>` : ''}
          ${kind === 'layout' ? `<button type="button" class="ctx-item" data-ctx="duplicate">Duplicate</button>` : ''}
          <button type="button" class="ctx-item" data-ctx="rename">Rename</button>
          <button type="button" class="ctx-item ctx-item--danger" data-ctx="delete">Delete</button>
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
            } else if (act === 'duplicate' && kind === 'layout') {
              actions.duplicateLayout(id);
            } else if (act === 'delete') {
              actions.deleteExplorerItem(kind, id);
            } else if (act === 'run' && kind === 'game') {
              const st = actions.getState();
              const game = st.games.find((g) => g.id === id);
              if (game) {
                actions.selectExplorerItem('game', id);
                playback.startGame(game, st.activeLayout);
              }
            }
          });
        });
      });
    }
  });
}
