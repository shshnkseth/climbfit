/**
 * Left Navigation Sidebar (Minimal & Tablet-Friendly):
 *  - Wall Size (S | M | L) + Custom Walls CRUD (+)
 *  - Routes (+)
 *  - Shapes & Alphabets (+)
 *  - Preset Games Only (Snake Race, Memory Trail, Catch Butterfly, Lava Islands, Meteor Storm)
 *  - Animations (+)
 */

import { PATTERN_CATALOG } from '../engine/patterns.js?v=14';
import { ICONS } from './icons.js?v=14';

export function renderExplorer(container, state, actions, playback) {
  const { expandedFolders, gridConfig, activeLayout, customWalls, activeCustomWallId, routes, games, animations, librarySearch } = state;
  const q = (librarySearch || '').trim().toLowerCase();
  const matchesSearch = (item) => !q || (item.name || '').toLowerCase().includes(q);

  const filteredRoutes = routes.filter(matchesSearch);
  const presetGames = games.filter(matchesSearch);
  const filteredAnims = animations.filter(matchesSearch);
  const showSearch = routes.length + customWalls.length > 6 || q.length > 0;

  container.innerHTML = `
    <div class="explorer-scroll">
      <!-- 1. WALL SIZE & CUSTOM WALLS -->
      <div class="tree-group">
        <div class="cfg-head" style="padding:0 2px;">
          <span class="sidebar-group-label" style="padding:0;">Wall Size</span>
          <span class="mono" style="font-size:10.5px;color:var(--text-muted);">${activeLayout.rows}×${activeLayout.columns} · ${activeLayout.holds.length}</span>
        </div>
        <div class="unit-switch" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);">
          ${['S', 'M', 'L']
            .map(
              (key) => `
                <button
                  type="button"
                  class="unit-btn touch-btn ${gridConfig.presetKey === key ? 'is-active' : ''}"
                  data-grid-preset="${key}"
                  title="Switch to Size ${key}"
                >${key}</button>
              `
            )
            .join('')}
        </div>

        <!-- Custom Walls CRUD Header (+) -->
        <div class="tree-folder-row" style="margin-top:6px;">
          <button type="button" class="tree-folder-btn" data-toggle-folder="customWalls">
            <span class="tree-chev">${expandedFolders.customWalls ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Custom Walls</span>
            <span class="tree-count mono">${customWalls.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-cwall" title="Create custom wall" aria-label="Create custom wall">${ICONS.plus()}</button>
        </div>
        ${
          expandedFolders.customWalls
            ? `
              <div class="tree-children">
                ${
                  customWalls.length
                    ? customWalls
                        .map(
                          (cw) => `
                            <button
                              type="button"
                              class="tree-item touch-item ${gridConfig.presetKey === 'CUSTOM' && activeCustomWallId === cw.id ? 'is-active' : ''}"
                              data-select-cwall="${cw.id}"
                            >
                              ${ICONS.wall()}
                              <span class="tree-item__label">${cw.name}</span>
                              <span class="tree-badge mono">${cw.customGridRows}×${cw.customGridCols}</span>
                            </button>
                          `
                        )
                        .join('')
                    : `<div class="tree-empty">Tap + to create a custom wall</div>`
                }
              </div>
            `
            : ''
        }
      </div>

      <!-- 2. ROUTES, SHAPES, PRESET GAMES & ANIMATIONS -->
      <div class="tree-group">
        ${
          showSearch
            ? `<input id="lib-search-input" type="search" class="input" style="margin-bottom:6px;" placeholder="Search..." value="${librarySearch || ''}" aria-label="Search library" />`
            : ''
        }

        <!-- Routes (+) -->
        <div class="tree-folder-row">
          <button type="button" class="tree-folder-btn" data-toggle-folder="routes">
            <span class="tree-chev">${expandedFolders.routes ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Routes</span>
            <span class="tree-count mono">${routes.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-route" title="New route" aria-label="New route">${ICONS.plus()}</button>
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
                              <span class="tree-badge mono">${rt.selectedHoldIds.length}</span>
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

        <!-- Shapes & Alphabets (+) -->
        <div class="tree-folder-row" style="margin-top:4px;">
          <button
            type="button"
            class="tree-folder-btn ${state.activeStudioSection === 'route_library' ? 'is-active' : ''}"
            data-open-sec="route_library"
          >
            ${ICONS.library()}
            <span class="tree-folder-title">Shapes &amp; Alphabets</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-shape" title="Save shape as route" aria-label="Save shape as route">${ICONS.plus()}</button>
        </div>

        <!-- Preset Games Only (No Add Game) -->
        <div class="tree-folder-row" style="margin-top:4px;">
          <button type="button" class="tree-folder-btn" data-toggle-folder="games">
            <span class="tree-chev">${expandedFolders.games ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Games</span>
            <span class="tree-count mono">${presetGames.length}</span>
          </button>
        </div>
        ${
          expandedFolders.games
            ? `
              <div class="tree-children">
                ${presetGames
                  .map(
                    (g) => `
                      <button
                        type="button"
                        class="tree-item touch-item ${state.activeGame?.id === g.id && state.activeStudioSection === 'games' ? 'is-active' : ''}"
                        data-select-game="${g.id}"
                      >
                        ${ICONS.game()}
                        <span class="tree-item__label">${g.name}</span>
                      </button>
                    `
                  )
                  .join('')}
              </div>
            `
            : ''
        }

        <!-- Animations (+) -->
        <div class="tree-folder-row" style="margin-top:4px;">
          <button type="button" class="tree-folder-btn" data-toggle-folder="animations">
            <span class="tree-chev">${expandedFolders.animations ? ICONS.chevronDown() : ICONS.chevronRight()}</span>
            <span class="tree-folder-title">Animations</span>
            <span class="tree-count mono">${animations.length}</span>
          </button>
          <button type="button" class="tree-add-btn" id="btn-tree-add-anim" title="New animation" aria-label="New animation">${ICONS.plus()}</button>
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
  `;

  // Wall Size S / M / L + Custom Walls CRUD
  container.querySelectorAll('[data-grid-preset]').forEach((btn) => {
    btn.addEventListener('click', () => actions.setGlobalGridConfig({ presetKey: btn.dataset.gridPreset }));
  });
  container.querySelector('#btn-tree-add-cwall')?.addEventListener('click', () => actions.createCustomWall({}));
  container.querySelectorAll('[data-select-cwall]').forEach((btn) => {
    btn.addEventListener('click', () => actions.selectCustomWall(btn.dataset.selectCwall));
  });

  // Inline + Actions alongside section headers
  container.querySelector('#btn-tree-add-route')?.addEventListener('click', () => actions.createRoute({}));
  container.querySelector('#btn-tree-add-anim')?.addEventListener('click', () => actions.createAnimation({}));
  container.querySelector('#btn-tree-add-shape')?.addEventListener('click', () => {
    const st = actions.getState();
    const activePat = PATTERN_CATALOG.find((p) => p.id === st.activePatternId);
    if (st.activeStudioSection === 'route_library' && activePat) actions.savePatternAsRoute(activePat);
    else actions.openSection('route_library');
  });

  // Search filter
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
}
