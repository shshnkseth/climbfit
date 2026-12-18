/**
 * Intractive Studio — Focused Core Store (Routes, Patterns, Games, AI Assistant, Undo/Redo & Persistence).
 */

import { CONTROLLER_PROFILES, DEFAULT_GAMES } from '../engine/constants.js?v=4';
import { createDefaultWallLayouts } from '../engine/layouts.js?v=4';
import { ROUTE_TEMPLATES, instantiateRouteTemplate, mapPatternToLayoutHoldIds } from '../engine/patterns.js?v=4';
import { createProtocolCommand, hexToRgb } from '../engine/protocol.js?v=4';

const STORAGE_KEY = 'climbfit_intractive_studio_v2';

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

  const defaultLayouts = createDefaultWallLayouts();
  const initialLayouts = defaultLayouts;
  const activeLayoutId = initialLayouts.some((l) => l.id === saved?.activeLayoutId)
    ? saved.activeLayoutId
    : initialLayouts[1]?.id || initialLayouts[0].id;

  const initialLayoutObj = initialLayouts.find((l) => l.id === activeLayoutId) || initialLayouts[0];
  const defaultRoute = instantiateRouteTemplate(ROUTE_TEMPLATES[0], initialLayoutObj);
  defaultRoute.id = 'route_starter_01';
  defaultRoute.name = 'Starter Route 01';
  const initialRoutes = Array.isArray(saved?.routes) && saved.routes.length ? saved.routes : [defaultRoute];

  const mergeGames = () => {
    const defaults = deepClone(DEFAULT_GAMES);
    if (!Array.isArray(saved?.games) || !saved.games.length) return defaults;
    const savedCustom = saved.games.filter((g) => !g.isPreloaded);
    return [...defaults, ...savedCustom];
  };
  const initialGames = mergeGames();

  const state = {
    docTitle: saved?.docTitle || 'intractive-studio',
    theme: saved?.theme === 'light' ? 'light' : 'dark',
    viewMode: saved?.viewMode || 'edit', // 'edit' | 'simulate' | 'export'
    activeStudioSection: saved?.activeStudioSection || 'route_editor', // 'route_editor' | 'route_library' | 'games' | 'export'
    expandedFolders: {
      routes: true,
      games: true,
      ...(saved?.expandedFolders || {})
    },

    layouts: initialLayouts,
    activeLayoutId,
    routes: initialRoutes,
    activeRouteId: initialRoutes.some((r) => r.id === saved?.activeRouteId) ? saved.activeRouteId : initialRoutes[0].id,
    activePatternId: null,
    patternCategory: saved?.patternCategory || 'alphabets',
    games: initialGames,
    activeGameId: initialGames.some((g) => g.id === saved?.activeGameId) ? saved.activeGameId : initialGames[0].id,
    stagedGame: null,

    activeColor: saved?.activeColor || '#8b5cf6',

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
    selectionTool: saved?.selectionTool === 'brush' ? 'brush' : 'click',

    aiDockOpen: saved?.aiDockOpen !== false,
    aiMessages: [
      {
        id: 'ai_welcome',
        role: 'assistant',
        text: 'Ask me to set up Lava, Memory Trail, Snake, or a Pattern route.'
      }
    ],

    canvas: {
      showGrid: saved?.canvas?.showGrid !== false,
      showHoldIds: Boolean(saved?.canvas?.showHoldIds),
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
      routes: state.routes,
      activeRouteId: state.activeRouteId,
      games: state.games,
      activeGameId: state.activeGameId,
      selectedHoldIds: state.selectedHoldIds,
      layouts: state.layouts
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
          activeLayoutId: state.activeLayoutId,
          routes: state.routes,
          activeRouteId: state.activeRouteId,
          patternCategory: state.patternCategory,
          games: state.games,
          activeGameId: state.activeGameId,
          activeColor: state.activeColor,
          hardware: state.hardware,
          selectionTool: state.selectionTool,
          aiDockOpen: state.aiDockOpen,
          canvas: {
            showGrid: state.canvas.showGrid,
            showHoldIds: state.canvas.showHoldIds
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
    return {
      ...state,
      activeLayout: getActiveLayout(),
      activeRoute,
      activeGame: state.stagedGame || savedActiveGame,
      savedActiveGame,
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
      } else if (mode === 'export') {
        state.activeStudioSection = 'export';
        state.selectedHoldIds = [];
      }
      notify();
    },

    openSection(sectionId) {
      state.activeStudioSection = sectionId;
      if (sectionId === 'games') state.viewMode = 'simulate';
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

    setSelectionTool(tool) {
      state.selectionTool = tool === 'brush' ? 'brush' : 'click';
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

    async switchLayout(layoutId) {
      const target = state.layouts.find((l) => l.id === layoutId);
      if (!target) return;
      state.activeLayoutId = target.id;
      state.selectedHoldIds = [];
      state.canvas.zoom = 1;
      state.canvas.panX = 0;
      state.canvas.panY = 0;
      notify();
      await transport.syncLayoutToController(target, state.hardware);
    },

    // ---- Routes ----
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
        selectedHoldIds: custom.selectedHoldIds || [...state.selectedHoldIds],
        startHoldIds: custom.startHoldIds || [],
        finishHoldIds: custom.finishHoldIds || [],
        color: custom.color || state.activeColor || '#8b5cf6',
        startColor: custom.startColor || '#22c55e',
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
      state.routes[idx] = {
        ...state.routes[idx],
        ...patch,
        updatedAt: new Date().toISOString()
      };
      notify();
    },

    toggleHoldInRoute(holdId) {
      const route = state.routes.find((r) => r.id === state.activeRouteId);
      if (!route) return;
      pushUndo();
      const sel = new Set(route.selectedHoldIds || []);
      const starts = new Set(route.startHoldIds || []);
      const finishes = new Set(route.finishHoldIds || []);
      if (sel.has(holdId)) {
        sel.delete(holdId);
        starts.delete(holdId);
        finishes.delete(holdId);
      } else {
        sel.add(holdId);
      }
      route.selectedHoldIds = Array.from(sel);
      route.startHoldIds = Array.from(starts);
      route.finishHoldIds = Array.from(finishes);
      route.updatedAt = new Date().toISOString();
      notify();
    },

    addHoldsToRoute(holdIds, role = 'route') {
      const route = state.routes.find((r) => r.id === state.activeRouteId);
      if (!route || !holdIds?.length) return;
      pushUndo();
      const sel = new Set(route.selectedHoldIds || []);
      const starts = new Set(route.startHoldIds || []);
      const finishes = new Set(route.finishHoldIds || []);
      for (const id of holdIds) {
        sel.add(id);
        if (role === 'start') {
          finishes.delete(id);
          starts.add(id);
        } else if (role === 'finish') {
          starts.delete(id);
          finishes.add(id);
        }
      }
      route.selectedHoldIds = Array.from(sel);
      route.startHoldIds = Array.from(starts);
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
      route.finishHoldIds = (route.finishHoldIds || []).filter((id) => !rem.has(id));
      route.updatedAt = new Date().toISOString();
      notify();
    },

    clearActiveRoute() {
      this.updateActiveRoute({ selectedHoldIds: [], startHoldIds: [], finishHoldIds: [] });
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
      state.activeColor = pattern.color || '#8b5cf6';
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
        color: pattern.color || state.activeColor || '#8b5cf6'
      });
    },

    openRouteTemplate(template) {
      const layout = getActiveLayout();
      const created = instantiateRouteTemplate(template, layout);
      pushUndo();
      state.routes.push(created);
      state.activeRouteId = created.id;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      notify();
      return created;
    },

    // ---- Games ----
    selectGame(gameId) {
      state.stagedGame = null;
      state.activeGameId = gameId;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.selectedHoldIds = [];
      notify();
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

    // ---- AI Assistant ----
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
          text: 'Ask me to set up Lava, Memory Trail, Snake, or a Pattern route.'
        }
      ];
      notify();
    },

    // ---- Basic Hardware Export Settings ----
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
