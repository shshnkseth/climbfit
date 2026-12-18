/**
 * Intractive Studio — Simple Store with Full CRUD for Routes, Animations & Games,
 * Role Presets (Start, Mid, Foot, End), 16-Color Palette, Global Grid & LED Order.
 */

import { CONTROLLER_PROFILES, DEFAULT_ANIMATIONS, DEFAULT_GAMES } from '../engine/constants.js?v=7';
import {
  buildLayoutForGrid,
  importFromPurplePrintStorage,
  remapLayoutLedAddresses
} from '../engine/layouts.js?v=7';
import { ROUTE_TEMPLATES, instantiateRouteTemplate, mapPatternToLayoutHoldIds } from '../engine/patterns.js?v=7';
import { createProtocolCommand, hexToRgb } from '../engine/protocol.js?v=7';

const STORAGE_KEY = 'climbfit_intractive_studio_v4';

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function createStudioStore(transport) {
  let saved = null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = null;
  }

  const initialGridConfig = {
    presetKey: 'M',
    widthFt: 12,
    heightFt: 12,
    gridMode: 'auto',
    customGridCols: 12,
    customGridRows: 19,
    wiringMode: 'series',
    ledsPerHold: 1,
    ...(saved?.gridConfig || {})
  };

  const buildInitialLayouts = () => [
    buildLayoutForGrid({ presetKey: 'S', wiringMode: initialGridConfig.wiringMode, ledsPerHold: initialGridConfig.ledsPerHold }),
    buildLayoutForGrid({ presetKey: 'M', wiringMode: initialGridConfig.wiringMode, ledsPerHold: initialGridConfig.ledsPerHold }),
    buildLayoutForGrid({ presetKey: 'L', wiringMode: initialGridConfig.wiringMode, ledsPerHold: initialGridConfig.ledsPerHold }),
    buildLayoutForGrid({
      presetKey: 'CUSTOM',
      widthFt: initialGridConfig.widthFt,
      heightFt: initialGridConfig.heightFt,
      gridMode: initialGridConfig.gridMode,
      customGridCols: initialGridConfig.customGridCols,
      customGridRows: initialGridConfig.customGridRows,
      wiringMode: initialGridConfig.wiringMode,
      ledsPerHold: initialGridConfig.ledsPerHold
    })
  ];

  const initialLayouts = buildInitialLayouts();
  const activeLayoutId =
    initialLayouts.find((l) => l.presetKey === initialGridConfig.presetKey)?.id || initialLayouts[1].id;
  const initialLayoutObj = initialLayouts.find((l) => l.id === activeLayoutId) || initialLayouts[1];

  const defaultRoute = instantiateRouteTemplate(ROUTE_TEMPLATES[0], initialLayoutObj);
  defaultRoute.id = 'route_starter_01';
  defaultRoute.name = 'Starter Route';
  defaultRoute.color = '#3b82f6';
  defaultRoute.footHoldIds = [];
  defaultRoute.footColor = '#eab308';
  const initialRoutes = Array.isArray(saved?.routes) && saved.routes.length ? saved.routes : [defaultRoute];

  const mergeByPreload = (defaults, savedList) => {
    const base = deepClone(defaults);
    if (!Array.isArray(savedList) || !savedList.length) return base;
    const custom = savedList.filter((x) => !x.isPreloaded);
    return [...base, ...custom];
  };

  const initialGames = mergeByPreload(DEFAULT_GAMES, saved?.games);
  const initialAnimations = mergeByPreload(DEFAULT_ANIMATIONS, saved?.animations);

  const state = {
    docTitle: saved?.docTitle || 'intractive-studio',
    theme: saved?.theme === 'light' ? 'light' : 'dark',
    viewMode: saved?.viewMode || 'edit', // 'edit' | 'simulate' | 'animations' | 'export'
    activeStudioSection: saved?.activeStudioSection || 'route_editor', // 'route_editor' | 'route_library' | 'games' | 'animations' | 'export'
    expandedFolders: {
      wallSetup: false,
      routes: true,
      shapes: true,
      animations: true,
      games: true,
      ...(saved?.expandedFolders || {})
    },

    gridConfig: initialGridConfig,
    layouts: initialLayouts,
    activeLayoutId,
    routes: initialRoutes,
    activeRouteId: initialRoutes.some((r) => r.id === saved?.activeRouteId) ? saved.activeRouteId : initialRoutes[0].id,
    activePatternId: null,
    patternCategory: saved?.patternCategory || 'alphabets',
    games: initialGames,
    activeGameId: initialGames.some((g) => g.id === saved?.activeGameId) ? saved.activeGameId : initialGames[0].id,
    stagedGame: null,
    animations: initialAnimations,
    activeAnimationId: initialAnimations.some((a) => a.id === saved?.activeAnimationId) ? saved.activeAnimationId : initialAnimations[0].id,

    // Hold paint & role interaction ('start' | 'mid' | 'foot' | 'finish' | 'erase' | 'custom' | 'select')
    paintRole: saved?.paintRole || 'mid',
    interactionGesture: saved?.interactionGesture || 'tap', // 'tap' | 'drag'
    activeColor: saved?.activeColor || '#3b82f6',
    show16Palette: Boolean(saved?.show16Palette),

    hardware: {
      controller: 'esp32_s3',
      maxControllerLeds: 1024,
      ledType: 'WS2812B',
      dataPin: 18,
      colorOrder: 'GRB',
      brightnessLimit: 85,
      ...(saved?.hardware || {})
    },

    selectedHoldIds: [],

    aiDockOpen: Boolean(saved?.aiDockOpen),
    conceptPlaceholder: 'Type any concept (e.g. Rainbow spiral, Easy Lava 35%, Diagonal path)...',
    aiMessages: [
      {
        id: 'ai_welcome',
        role: 'assistant',
        text: 'Type any LED concept to create a Draft map.'
      }
    ],

    canvas: {
      showGrid: saved?.canvas?.showGrid !== false,
      showHoldIds: Boolean(saved?.canvas?.showHoldIds),
      showRowColIds: Boolean(saved?.canvas?.showRowColIds),
      showLedOrder: Boolean(saved?.canvas?.showLedOrder),
      zoom: 1,
      panX: 0,
      panY: 0
    },

    leftSidebarCollapsed: Boolean(saved?.leftSidebarCollapsed),
    history: [],
    future: []
  };

  const listeners = new Set();

  function getActiveLayout() {
    return state.layouts.find((l) => l.id === state.activeLayoutId) || state.layouts[0];
  }

  function snapshot() {
    return deepClone({
      gridConfig: state.gridConfig,
      layouts: state.layouts,
      activeLayoutId: state.activeLayoutId,
      routes: state.routes,
      activeRouteId: state.activeRouteId,
      games: state.games,
      activeGameId: state.activeGameId,
      animations: state.animations,
      activeAnimationId: state.activeAnimationId,
      selectedHoldIds: state.selectedHoldIds
    });
  }

  function pushUndo() {
    state.history.push(snapshot());
    if (state.history.length > 40) state.history.shift();
    state.future = [];
  }

  function persist() {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          docTitle: state.docTitle,
          theme: state.theme,
          viewMode: state.viewMode,
          activeStudioSection: state.activeStudioSection,
          expandedFolders: state.expandedFolders,
          gridConfig: state.gridConfig,
          routes: state.routes,
          activeRouteId: state.activeRouteId,
          patternCategory: state.patternCategory,
          games: state.games,
          activeGameId: state.activeGameId,
          animations: state.animations,
          activeAnimationId: state.activeAnimationId,
          paintRole: state.paintRole,
          interactionGesture: state.interactionGesture,
          activeColor: state.activeColor,
          show16Palette: state.show16Palette,
          hardware: state.hardware,
          aiDockOpen: state.aiDockOpen,
          canvas: {
            showGrid: state.canvas.showGrid,
            showHoldIds: state.canvas.showHoldIds,
            showRowColIds: state.canvas.showRowColIds,
            showLedOrder: state.canvas.showLedOrder
          },
          leftSidebarCollapsed: state.leftSidebarCollapsed
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  function notify() {
    persist();
    for (const fn of listeners) fn(getPublicState());
  }

  function getPublicState() {
    const activeRoute = state.routes.find((r) => r.id === state.activeRouteId) || state.routes[0] || null;
    const savedActiveGame = state.games.find((g) => g.id === state.activeGameId) || state.games[0];
    const activeAnimation = state.animations.find((a) => a.id === state.activeAnimationId) || state.animations[0];
    return {
      ...state,
      activeLayout: getActiveLayout(),
      activeRoute,
      activeGame: state.stagedGame || savedActiveGame,
      savedActiveGame,
      activeAnimation,
      canUndo: state.history.length > 0,
      canRedo: state.future.length > 0
    };
  }

  async function syncSelectedHoldsToTransport(updatedHolds) {
    if (!updatedHolds?.length) return;
    await transport.sendCommand(
      createProtocolCommand('bulk_led_update', {
        updates: updatedHolds.map((h) => ({
          led_address: h.ledAddress,
          hold_id: h.id,
          color: hexToRgb(h.color),
          brightness: h.brightness,
          enabled: h.enabled
        }))
      })
    );
  }

  const actions = {
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getState: getPublicState,

    setDocTitle(title) {
      state.docTitle = String(title || '').trim().slice(0, 48) || 'intractive-studio';
      notify();
    },

    toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      notify();
    },

    setViewMode(mode) {
      state.viewMode = mode;
      if (mode === 'edit') {
        if (state.activeStudioSection !== 'route_library') state.activeStudioSection = 'route_editor';
      } else if (mode === 'simulate') {
        state.activeStudioSection = 'games';
      } else if (mode === 'animations') {
        state.activeStudioSection = 'animations';
      } else if (mode === 'export') {
        state.activeStudioSection = 'export';
        state.selectedHoldIds = [];
      }
      notify();
    },

    openSection(sectionId) {
      state.activeStudioSection = sectionId;
      if (sectionId === 'games') state.viewMode = 'simulate';
      else if (sectionId === 'animations') state.viewMode = 'animations';
      else if (sectionId === 'export') state.viewMode = 'export';
      else state.viewMode = 'edit';
      notify();
    },

    toggleFolder(key) {
      state.expandedFolders[key] = !state.expandedFolders[key];
      notify();
    },

    toggleLeftSidebar() {
      state.leftSidebarCollapsed = !state.leftSidebarCollapsed;
      notify();
    },

    setPaintRole(role, color = null) {
      state.paintRole = role;
      if (color) state.activeColor = color;
      if (role !== 'custom') state.show16Palette = false;
      notify();
    },

    toggle16Palette(open = null) {
      state.show16Palette = open !== null ? open : !state.show16Palette;
      if (state.show16Palette) state.paintRole = 'custom';
      notify();
    },

    setInteractionGesture(gesture) {
      state.interactionGesture = gesture === 'drag' ? 'drag' : 'tap';
      notify();
    },

    setCanvasOption(patch) {
      state.canvas = { ...state.canvas, ...patch };
      notify();
    },

    selectHolds(ids, { additive = false, toggle = false } = {}) {
      const next = new Set(additive || toggle ? state.selectedHoldIds : []);
      for (const id of ids) {
        if (toggle && next.has(id)) next.delete(id);
        else next.add(id);
      }
      state.selectedHoldIds = Array.from(next);
      notify();
    },

    clearSelection() {
      state.selectedHoldIds = [];
      notify();
    },

    async updateSelectedHolds(patch) {
      if (!state.selectedHoldIds.length) return;
      pushUndo();
      const selSet = new Set(state.selectedHoldIds);
      const layout = getActiveLayout();
      const changed = [];
      layout.holds = layout.holds.map((h) => {
        if (!selSet.has(h.id)) return h;
        const updated = { ...h, ...patch };
        changed.push(updated);
        return updated;
      });
      if (patch.color) state.activeColor = patch.color;
      notify();
      await syncSelectedHoldsToTransport(changed);
    },

    /**
     * Apply the active role/color directly when tapping or drag-painting holds.
     */
    async applyPaintToHolds(holdIds, roleOverride = null, colorOverride = null) {
      if (!holdIds?.length) return;
      const role = roleOverride || state.paintRole || 'mid';
      const customColor = colorOverride || state.activeColor || '#8b5cf6';

      if (role === 'select') {
        this.selectHolds(holdIds, { toggle: holdIds.length === 1 });
        return;
      }

      if (state.viewMode === 'edit' && ['start', 'mid', 'foot', 'finish', 'erase'].includes(role)) {
        if (role === 'erase') {
          this.removeHoldsFromRoute(holdIds);
        } else {
          this.addHoldsToRoute(holdIds, role);
        }
        return;
      }

      // Custom 16-color paint on selected holds
      pushUndo();
      const idSet = new Set(holdIds);
      const layout = getActiveLayout();
      const changed = [];
      layout.holds = layout.holds.map((h) => {
        if (!idSet.has(h.id)) return h;
        const updated = {
          ...h,
          color: role === 'erase' ? '#27272e' : customColor,
          enabled: role === 'erase' ? true : h.enabled
        };
        changed.push(updated);
        return updated;
      });
      if (role === 'custom') state.activeColor = customColor;
      if (state.viewMode === 'edit' && role === 'custom') {
        this.addHoldsToRoute(holdIds, 'mid');
      }
      notify();
      await syncSelectedHoldsToTransport(changed);
    },

    // ---- Global Grid Selector (S, M, L, CUSTOM) & LED Config ----
    async setGlobalGridConfig(patch) {
      pushUndo();
      const next = { ...state.gridConfig, ...patch };
      state.gridConfig = next;
      const rebuilt = buildLayoutForGrid({
        presetKey: next.presetKey,
        widthFt: next.widthFt,
        heightFt: next.heightFt,
        gridMode: next.presetKey === 'CUSTOM' ? next.gridMode : 'auto',
        customGridCols: next.customGridCols,
        customGridRows: next.customGridRows,
        wiringMode: next.wiringMode,
        ledsPerHold: next.ledsPerHold
      });
      const idx = state.layouts.findIndex((l) => l.id === rebuilt.id);
      if (idx >= 0) state.layouts[idx] = rebuilt;
      else state.layouts.push(rebuilt);

      state.activeLayoutId = rebuilt.id;
      state.selectedHoldIds = [];
      state.canvas.zoom = 1;
      state.canvas.panX = 0;
      state.canvas.panY = 0;
      notify();
      await transport.syncLayoutToController(rebuilt, state.hardware);
    },

    async updateLedConfig({ wiringMode, ledsPerHold }) {
      pushUndo();
      const nextWiring = wiringMode || state.gridConfig.wiringMode || 'series';
      const nextChannels = Math.max(1, Math.min(6, Number(ledsPerHold ?? state.gridConfig.ledsPerHold ?? 1) || 1));
      state.gridConfig = { ...state.gridConfig, wiringMode: nextWiring, ledsPerHold: nextChannels };
      state.layouts = state.layouts.map((l) => remapLayoutLedAddresses(l, nextWiring, nextChannels));
      notify();
      await transport.syncLayoutToController(getActiveLayout(), state.hardware);
    },

    async syncFromPurplePrint() {
      const imported = importFromPurplePrintStorage();
      if (!imported) return false;
      pushUndo();
      state.gridConfig = {
        ...state.gridConfig,
        presetKey: imported.presetKey,
        widthFt: imported.widthFt,
        heightFt: imported.heightFt,
        gridMode: imported.gridMode || 'auto',
        customGridCols: imported.columns,
        customGridRows: imported.rows,
        wiringMode: imported.wiringMode,
        ledsPerHold: imported.ledsPerHold
      };
      const idx = state.layouts.findIndex((l) => l.id === imported.id);
      if (idx >= 0) state.layouts[idx] = imported;
      else state.layouts.push(imported);
      state.activeLayoutId = imported.id;
      state.selectedHoldIds = [];
      notify();
      await transport.syncLayoutToController(imported, state.hardware);
      return true;
    },

    // ---- Routes CRUD ----
    selectRoute(routeId) {
      state.activeRouteId = routeId;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      state.selectedHoldIds = [];
      notify();
    },

    createRoute(custom = {}) {
      pushUndo();
      const now = new Date().toISOString();
      const created = {
        id: custom.id || `route_${Date.now()}`,
        name: custom.name || `Route ${state.routes.length + 1}`,
        selectedHoldIds: custom.selectedHoldIds || [],
        startHoldIds: custom.startHoldIds || [],
        footHoldIds: custom.footHoldIds || [],
        finishHoldIds: custom.finishHoldIds || [],
        color: custom.color || '#3b82f6',
        startColor: custom.startColor || '#22c55e',
        footColor: custom.footColor || '#eab308',
        finishColor: custom.finishColor || '#ef4444',
        difficulty: custom.difficulty || 'Medium',
        createdAt: now,
        updatedAt: now
      };
      state.routes.push(created);
      state.activeRouteId = created.id;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      notify();
      return created;
    },

    updateActiveRoute(patch) {
      const idx = state.routes.findIndex((r) => r.id === state.activeRouteId);
      if (idx < 0) return;
      pushUndo();
      state.routes[idx] = { ...state.routes[idx], ...patch, updatedAt: new Date().toISOString() };
      notify();
    },

    renameRoute(routeId, name) {
      const clean = String(name || '').trim();
      if (!clean) return;
      pushUndo();
      state.routes = state.routes.map((r) => (r.id === routeId ? { ...r, name: clean, updatedAt: new Date().toISOString() } : r));
      notify();
    },

    addHoldsToRoute(holdIds, role = 'mid') {
      const route = state.routes.find((r) => r.id === state.activeRouteId);
      if (!route || !holdIds?.length) return;
      pushUndo();
      const sel = new Set(route.selectedHoldIds || []);
      const starts = new Set(route.startHoldIds || []);
      const feet = new Set(route.footHoldIds || []);
      const finishes = new Set(route.finishHoldIds || []);
      for (const id of holdIds) {
        sel.add(id);
        starts.delete(id);
        feet.delete(id);
        finishes.delete(id);
        if (role === 'start') starts.add(id);
        else if (role === 'foot') feet.add(id);
        else if (role === 'finish') finishes.add(id);
      }
      route.selectedHoldIds = Array.from(sel);
      route.startHoldIds = Array.from(starts);
      route.footHoldIds = Array.from(feet);
      route.finishHoldIds = Array.from(finishes);
      route.updatedAt = new Date().toISOString();
      notify();
    },

    removeHoldsFromRoute(holdIds) {
      const route = state.routes.find((r) => r.id === state.activeRouteId);
      if (!route || !holdIds?.length) return;
      pushUndo();
      const rem = new Set(holdIds);
      route.selectedHoldIds = (route.selectedHoldIds || []).filter((id) => !rem.has(id));
      route.startHoldIds = (route.startHoldIds || []).filter((id) => !rem.has(id));
      route.footHoldIds = (route.footHoldIds || []).filter((id) => !rem.has(id));
      route.finishHoldIds = (route.finishHoldIds || []).filter((id) => !rem.has(id));
      route.updatedAt = new Date().toISOString();
      notify();
    },

    clearActiveRoute() {
      this.updateActiveRoute({ selectedHoldIds: [], startHoldIds: [], footHoldIds: [], finishHoldIds: [] });
    },

    duplicateRoute(routeId) {
      const src = state.routes.find((r) => r.id === routeId);
      if (!src) return null;
      pushUndo();
      const copy = deepClone(src);
      copy.id = `route_${Date.now()}`;
      copy.name = `${src.name} (Copy)`;
      copy.createdAt = new Date().toISOString();
      copy.updatedAt = copy.createdAt;
      state.routes.push(copy);
      state.activeRouteId = copy.id;
      state.activeStudioSection = 'route_editor';
      notify();
      return copy;
    },

    deleteRoute(routeId) {
      if (state.routes.length <= 1) return;
      pushUndo();
      state.routes = state.routes.filter((r) => r.id !== routeId);
      if (state.activeRouteId === routeId) state.activeRouteId = state.routes[0].id;
      notify();
    },

    setPatternCategory(cat) {
      state.patternCategory = cat;
      notify();
    },

    applyPatternPreview(pattern) {
      const layout = getActiveLayout();
      const holdIds = mapPatternToLayoutHoldIds(pattern, layout);
      state.activePatternId = pattern.id;
      state.selectedHoldIds = holdIds;
      state.activeColor = pattern.color || '#3b82f6';
      notify();
      return holdIds;
    },

    savePatternAsRoute(pattern) {
      const layout = getActiveLayout();
      const holdIds = mapPatternToLayoutHoldIds(pattern, layout);
      return this.createRoute({
        name: `${pattern.label} Route`,
        selectedHoldIds: holdIds,
        startHoldIds: holdIds.slice(0, 1),
        finishHoldIds: holdIds.slice(-1),
        color: pattern.color || '#3b82f6'
      });
    },

    openRouteTemplate(template) {
      const layout = getActiveLayout();
      const created = instantiateRouteTemplate(template, layout);
      created.footHoldIds = [];
      created.footColor = '#eab308';
      pushUndo();
      state.routes.push(created);
      state.activeRouteId = created.id;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      notify();
      return created;
    },

    // ---- Animations CRUD ----
    selectAnimation(animId) {
      state.activeAnimationId = animId;
      state.activeStudioSection = 'animations';
      state.viewMode = 'animations';
      state.selectedHoldIds = [];
      notify();
    },

    createAnimation(custom = {}) {
      pushUndo();
      const created = {
        id: `anim_${Date.now()}`,
        name: custom.name || `Light Show ${state.animations.length + 1}`,
        type: custom.type || 'pulse',
        color: custom.color || state.activeColor || '#8b5cf6',
        speed: custom.speed || 'normal',
        isPreloaded: false
      };
      state.animations.push(created);
      state.activeAnimationId = created.id;
      state.activeStudioSection = 'animations';
      state.viewMode = 'animations';
      notify();
      return created;
    },

    updateAnimation(animId, patch) {
      pushUndo();
      state.animations = state.animations.map((a) => (a.id === animId ? { ...a, ...patch } : a));
      notify();
    },

    duplicateAnimation(animId) {
      const src = state.animations.find((a) => a.id === animId);
      if (!src) return null;
      pushUndo();
      const copy = deepClone(src);
      copy.id = `anim_${Date.now()}`;
      copy.name = `${src.name} (Copy)`;
      copy.isPreloaded = false;
      state.animations.push(copy);
      state.activeAnimationId = copy.id;
      notify();
      return copy;
    },

    renameAnimation(animId, newName) {
      const clean = String(newName || '').trim();
      if (!clean) return;
      pushUndo();
      state.animations = state.animations.map((a) => (a.id === animId ? { ...a, name: clean } : a));
      notify();
    },

    deleteAnimation(animId) {
      const target = state.animations.find((a) => a.id === animId);
      if (!target || target.isPreloaded || state.animations.length <= 1) return;
      pushUndo();
      state.animations = state.animations.filter((a) => a.id !== animId);
      if (state.activeAnimationId === animId) state.activeAnimationId = state.animations[0].id;
      notify();
    },

    // ---- Games CRUD ----
    selectGame(gameId) {
      state.stagedGame = null;
      state.activeGameId = gameId;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.selectedHoldIds = [];
      notify();
    },

    createGame(gameType = 'lava') {
      pushUndo();
      const base = deepClone(DEFAULT_GAMES.find((g) => g.gameType === gameType) || DEFAULT_GAMES[0]);
      base.id = `game_${Date.now()}`;
      base.name = `My ${base.name} ${state.games.length + 1}`;
      base.libraryGroup = 'my_games';
      base.isPreloaded = false;
      state.stagedGame = null;
      state.games.push(base);
      state.activeGameId = base.id;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      notify();
      return base;
    },

    updateGame(gameId, patch) {
      pushUndo();
      if (state.stagedGame && state.stagedGame.id === gameId) {
        state.stagedGame = { ...state.stagedGame, ...patch };
      } else {
        state.games = state.games.map((g) => (g.id === gameId ? { ...g, ...patch } : g));
      }
      notify();
    },

    duplicateGame(gameId) {
      const src =
        (state.stagedGame && state.stagedGame.id === gameId ? state.stagedGame : null) ||
        state.games.find((g) => g.id === gameId);
      if (!src) return null;
      pushUndo();
      const copy = deepClone(src);
      copy.id = `game_${Date.now()}`;
      copy.name = `${src.name} (Copy)`;
      copy.libraryGroup = 'my_games';
      copy.isPreloaded = false;
      state.stagedGame = null;
      state.games.push(copy);
      state.activeGameId = copy.id;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      notify();
      return copy;
    },

    renameGame(gameId, newName) {
      const clean = String(newName || '').trim();
      if (!clean) return;
      pushUndo();
      if (state.stagedGame && state.stagedGame.id === gameId) state.stagedGame.name = clean;
      state.games = state.games.map((g) => (g.id === gameId ? { ...g, name: clean } : g));
      notify();
    },

    deleteGame(gameId) {
      const target = state.games.find((g) => g.id === gameId);
      if (!target || target.isPreloaded) return;
      pushUndo();
      state.games = state.games.filter((g) => g.id !== gameId);
      if (state.activeGameId === gameId) state.activeGameId = state.games[0].id;
      notify();
    },

    stageGamePreview(gameObj) {
      state.stagedGame = deepClone(gameObj);
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      notify();
    },

    saveStagedGame(customName = null) {
      const target = state.stagedGame || state.games.find((g) => g.id === state.activeGameId);
      if (!target) return null;
      pushUndo();
      const savedCopy = deepClone(target);
      savedCopy.id = target.isPreloaded ? `game_${Date.now()}` : target.id || `game_${Date.now()}`;
      savedCopy.name = (customName || target.name || 'Custom Game').replace(/\s+\(AI\)$/, '');
      savedCopy.libraryGroup = 'my_games';
      savedCopy.isPreloaded = false;
      const existingIdx = state.games.findIndex((g) => g.id === savedCopy.id);
      if (existingIdx >= 0) state.games[existingIdx] = savedCopy;
      else state.games.push(savedCopy);
      state.stagedGame = null;
      state.activeGameId = savedCopy.id;
      notify();
      return savedCopy;
    },

    discardStagedGame() {
      state.stagedGame = null;
      notify();
    },

    // ---- Draft & AI Concept Management ----
    openConceptInput(hint = 'Type any LED concept (route, shape, animation, or game)...') {
      state.aiDockOpen = true;
      state.conceptPlaceholder = hint;
      notify();
    },

    addConceptDraft(kind, draftObj) {
      pushUndo();
      if (kind === 'game') {
        state.stagedGame = null;
        state.games.push(draftObj);
        state.activeGameId = draftObj.id;
        state.activeStudioSection = 'games';
        state.viewMode = 'simulate';
      } else if (kind === 'animation') {
        state.animations.push(draftObj);
        state.activeAnimationId = draftObj.id;
        state.activeStudioSection = 'animations';
        state.viewMode = 'animations';
      } else {
        state.routes.push(draftObj);
        state.activeRouteId = draftObj.id;
        state.activeStudioSection = 'route_editor';
        state.viewMode = 'edit';
      }
      state.selectedHoldIds = [];
      notify();
    },

    saveDraftItem(kind, id) {
      pushUndo();
      if (kind === 'game') {
        state.games = state.games.map((g) => (g.id === id ? { ...g, isDraft: false } : g));
      } else if (kind === 'animation') {
        state.animations = state.animations.map((a) => (a.id === id ? { ...a, isDraft: false } : a));
      } else if (kind === 'route') {
        state.routes = state.routes.map((r) => (r.id === id ? { ...r, isDraft: false } : r));
      }
      notify();
    },

    discardDraftItem(kind, id) {
      pushUndo();
      if (kind === 'game') {
        state.games = state.games.filter((g) => g.id !== id);
        if (state.activeGameId === id) state.activeGameId = state.games[0]?.id;
      } else if (kind === 'animation') {
        state.animations = state.animations.filter((a) => a.id !== id);
        if (state.activeAnimationId === id) state.activeAnimationId = state.animations[0]?.id;
      } else if (kind === 'route' && state.routes.length > 1) {
        state.routes = state.routes.filter((r) => r.id !== id);
        if (state.activeRouteId === id) state.activeRouteId = state.routes[0]?.id;
      }
      notify();
    },

    toggleAiDock(open = null) {
      state.aiDockOpen = open !== null ? open : !state.aiDockOpen;
      notify();
    },

    addAiMessage(msg) {
      state.aiMessages = [...state.aiMessages, { id: `msg_${Date.now()}_${Math.random()}`, ...msg }].slice(-20);
      notify();
    },

    clearAiMessages() {
      state.aiMessages = [
        {
          id: 'ai_welcome',
          role: 'assistant',
          text: 'Type any LED concept to create a Draft map.'
        }
      ];
      notify();
    },

    // ---- Hardware Export Config ----
    updateHardware(patch) {
      const next = { ...state.hardware, ...patch };
      if (patch.controller) {
        const prof = CONTROLLER_PROFILES.find((c) => c.id === patch.controller);
        if (prof) {
          next.maxControllerLeds = prof.maxLeds;
          if (patch.dataPin === undefined) next.dataPin = prof.defaultPin;
        }
      }
      state.hardware = next;
      notify();
    },

    async undo() {
      if (!state.history.length) return false;
      state.future.push(snapshot());
      const prev = state.history.pop();
      Object.assign(state, prev);
      notify();
      await transport.syncLayoutToController(getActiveLayout(), state.hardware);
      return true;
    },

    async redo() {
      if (!state.future.length) return false;
      state.history.push(snapshot());
      const next = state.future.pop();
      Object.assign(state, next);
      notify();
      await transport.syncLayoutToController(getActiveLayout(), state.hardware);
      return true;
    }
  };

  return actions;
}
