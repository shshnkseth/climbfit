/**
 * Intractive Studio Central Store with Undo/Redo, Persistence & Protocol Synchronization.
 */

import {
  CONTROLLER_PROFILES,
  DEFAULT_AGENTS,
  DEFAULT_ANIMATIONS,
  DEFAULT_GAMES,
  FLOATING_TIPS,
  NAMED_PALETTES
} from '../engine/constants.js?v=2';
import {
  createCustomLayout,
  createDefaultWallLayouts,
  importFromPurplePrintStorage,
  remapLayoutLedAddresses
} from '../engine/layouts.js?v=2';
import {
  ROUTE_TEMPLATES,
  instantiateRouteTemplate,
  mapPatternToLayoutHoldIds
} from '../engine/patterns.js?v=2';
import { createProtocolCommand, hexToRgb } from '../engine/protocol.js?v=2';

const STORAGE_KEY = 'climbfit_intractive_studio_v1';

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
  const initialLayouts = Array.isArray(saved?.layouts) && saved.layouts.length ? saved.layouts : defaultLayouts;
  const activeLayoutId = initialLayouts.some((l) => l.id === saved?.activeLayoutId)
    ? saved.activeLayoutId
    : initialLayouts[1]?.id || initialLayouts[0].id;

  const initialLayoutObj = initialLayouts.find((l) => l.id === activeLayoutId) || initialLayouts[0];
  const defaultRoute = instantiateRouteTemplate(ROUTE_TEMPLATES[0], initialLayoutObj);
  defaultRoute.id = 'route_starter_01';
  defaultRoute.name = 'Starter Route 01';
  const initialRoutes = Array.isArray(saved?.routes) && saved.routes.length ? saved.routes : [defaultRoute];

  const mergeGames = () => {
    if (!Array.isArray(saved?.games) || !saved.games.length) return deepClone(DEFAULT_GAMES);
    // Ensure preloaded Lava / Memory Trail / Snake exist even when upgrading older localStorage
    const byId = new Map(saved.games.map((g) => [g.id, g]));
    const out = [...saved.games];
    for (const def of DEFAULT_GAMES) {
      if (!byId.has(def.id)) out.unshift(deepClone(def));
    }
    return out;
  };
  const initialGames = mergeGames();

  const state = {
    docTitle: saved?.docTitle || 'intractive-studio',
    theme: saved?.theme === 'light' ? 'light' : 'dark',
    viewMode: saved?.viewMode || 'edit', // 'edit' | 'lighting' | 'simulate' | 'hardware'
    activeStudioSection: saved?.activeStudioSection || 'route_editor', // route_editor | route_library | games | hold_mapping | lighting | animations | wall_layouts | hardware | export | overview
    explorerSelected: saved?.explorerSelected || { kind: 'studio', id: 'route_editor' },
    expandedFolders: {
      studio: true,
      routes: true,
      walls: false,
      agents: false,
      games: true,
      ...(saved?.expandedFolders || {})
    },

    layouts: initialLayouts,
    activeLayoutId,
    routes: initialRoutes,
    activeRouteId: initialRoutes.some((r) => r.id === saved?.activeRouteId) ? saved.activeRouteId : initialRoutes[0].id,
    activePatternId: null,
    patternCategory: saved?.patternCategory || 'alphabets',
    animations: Array.isArray(saved?.animations) && saved.animations.length ? saved.animations : deepClone(DEFAULT_ANIMATIONS),
    activeAnimationId: saved?.activeAnimationId || DEFAULT_ANIMATIONS[0].id,
    agents: Array.isArray(saved?.agents) && saved.agents.length ? saved.agents : deepClone(DEFAULT_AGENTS),
    activeAgentId: saved?.activeAgentId || DEFAULT_AGENTS[0].id,
    games: initialGames,
    activeGameId: initialGames.some((g) => g.id === saved?.activeGameId) ? saved.activeGameId : initialGames[0].id,
    stagedGame: null,

    customPalette: Array.isArray(saved?.customPalette) ? saved.customPalette : [...NAMED_PALETTES[7].colors],
    activeColor: saved?.activeColor || '#8b5cf6',
    activeShape: saved?.activeShape || 'circle',

    hardware: {
      controller: 'esp32_s3',
      maxControllerLeds: 1024,
      ledType: 'WS2812B',
      dataPin: 18,
      colorOrder: 'GRB',
      brightnessLimit: 85,
      refreshRateHz: 60,
      powerSupplyAmps: 20,
      endpoint: 'ws://192.168.4.1:81',
      ...(saved?.hardware || {})
    },

    selectedHoldIds: [],
    selectionTool: saved?.selectionTool || 'click', // 'click' | 'marquee' | 'brush'
    clipboardHold: null,

    // AI Assistant sidebar dock state
    aiDockOpen: saved?.aiDockOpen !== false,
    aiMessages: [
      {
        id: 'ai_welcome',
        role: 'assistant',
        text: 'Ask me to create or update Lava, Memory Trail, Snake, or a Pattern route.'
      }
    ],

    // Canvas settings & preferences
    canvas: {
      showGrid: saved?.canvas?.showGrid !== false,
      showHoldIds: saved?.canvas?.showHoldIds !== false,
      showLedAddresses: Boolean(saved?.canvas?.showLedAddresses),
      zoom: 1,
      panX: 0,
      panY: 0
    },

    // Collapsible UI panels & tips
    leftSidebarCollapsed: Boolean(saved?.leftSidebarCollapsed),
    monitorOpen: Boolean(saved?.monitorOpen),
    monitorTab: saved?.monitorTab || 'commands', // commands | telemetry | leds | controller | errors | faults | replay
    selectedPacketSeq: null,
    tipIndex: 0,
    tipDismissed: Boolean(saved?.tipDismissed),

    // Undo/Redo snapshots of editable project entities
    history: [],
    future: []
  };

  const listeners = new Set();

  function getActiveLayout() {
    return state.layouts.find((l) => l.id === state.activeLayoutId) || state.layouts[0];
  }

  function snapshot() {
    return deepClone({
      layouts: state.layouts,
      activeLayoutId: state.activeLayoutId,
      routes: state.routes,
      activeRouteId: state.activeRouteId,
      animations: state.animations,
      games: state.games,
      agents: state.agents,
      hardware: state.hardware,
      selectedHoldIds: state.selectedHoldIds
    });
  }

  function pushUndo() {
    state.history.push(snapshot());
    if (state.history.length > 50) state.history.shift();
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
          explorerSelected: state.explorerSelected,
          expandedFolders: state.expandedFolders,
          layouts: state.layouts,
          activeLayoutId: state.activeLayoutId,
          routes: state.routes,
          activeRouteId: state.activeRouteId,
          patternCategory: state.patternCategory,
          animations: state.animations,
          activeAnimationId: state.activeAnimationId,
          agents: state.agents,
          activeAgentId: state.activeAgentId,
          games: state.games,
          activeGameId: state.activeGameId,
          customPalette: state.customPalette,
          activeColor: state.activeColor,
          activeShape: state.activeShape,
          hardware: state.hardware,
          selectionTool: state.selectionTool,
          aiDockOpen: state.aiDockOpen,
          canvas: state.canvas,
          leftSidebarCollapsed: state.leftSidebarCollapsed,
          monitorOpen: state.monitorOpen,
          monitorTab: state.monitorTab,
          tipDismissed: state.tipDismissed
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
      activeAnimation: state.animations.find((a) => a.id === state.activeAnimationId) || state.animations[0],
      activeAgent: state.agents.find((a) => a.id === state.activeAgentId) || state.agents[0],
      activeGame: state.stagedGame || savedActiveGame,
      savedActiveGame,
      canUndo: state.history.length > 0,
      canRedo: state.future.length > 0,
      currentTip: state.tipDismissed ? null : FLOATING_TIPS[state.tipIndex % FLOATING_TIPS.length]
    };
  }

  async function syncSelectedHoldsToTransport(updatedHolds) {
    if (!updatedHolds || !updatedHolds.length) return;
    if (updatedHolds.length === 1) {
      const h = updatedHolds[0];
      const rgb = hexToRgb(h.color);
      await transport.sendCommand(
        createProtocolCommand('led_update', {
          led_address: h.ledAddress,
          hold_id: h.id,
          color: rgb,
          brightness: h.brightness,
          enabled: h.enabled
        })
      );
    } else {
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
      if (mode === 'lighting') {
        state.activeStudioSection = 'lighting';
        state.explorerSelected = { kind: 'studio', id: 'lighting' };
      } else if (mode === 'hardware') {
        state.activeStudioSection = 'hardware';
        state.explorerSelected = { kind: 'studio', id: 'hardware' };
      } else if (mode === 'simulate') {
        if (state.activeStudioSection !== 'animations' && state.activeStudioSection !== 'games') {
          state.activeStudioSection = 'games';
          state.explorerSelected = { kind: 'game', id: state.activeGameId };
        }
      } else if (mode === 'edit') {
        if (state.activeStudioSection === 'lighting' || state.activeStudioSection === 'hardware' || state.activeStudioSection === 'games') {
          state.activeStudioSection = 'route_editor';
          state.explorerSelected = { kind: 'studio', id: 'route_editor' };
        }
      }
      notify();
    },

    selectExplorerItem(kind, id) {
      state.explorerSelected = { kind, id };
      if (kind === 'studio') {
        state.activeStudioSection = id;
        if (id === 'lighting') state.viewMode = 'lighting';
        else if (id === 'hardware') state.viewMode = 'hardware';
        else if (id === 'animations' || id === 'games') state.viewMode = 'simulate';
        else state.viewMode = 'edit';
      } else if (kind === 'route') {
        state.activeRouteId = id;
        state.activeStudioSection = 'route_editor';
        state.viewMode = 'edit';
        state.selectedHoldIds = [];
      } else if (kind === 'layout') {
        this.switchLayout(id);
        return;
      } else if (kind === 'animation') {
        state.activeAnimationId = id;
        state.activeStudioSection = 'animations';
      } else if (kind === 'agent') {
        state.activeAgentId = id;
        state.activeStudioSection = 'agents';
      } else if (kind === 'game') {
        state.stagedGame = null;
        state.activeGameId = id;
        state.activeStudioSection = 'games';
        state.viewMode = 'simulate';
      }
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

    toggleMonitor(open = null, tab = null) {
      state.monitorOpen = open !== null ? open : !state.monitorOpen;
      if (tab) state.monitorTab = tab;
      notify();
    },

    setMonitorTab(tab) {
      state.monitorTab = tab;
      state.monitorOpen = true;
      notify();
    },

    selectPacket(seq) {
      state.selectedPacketSeq = seq;
      notify();
    },

    nextTip() {
      state.tipIndex = (state.tipIndex + 1) % FLOATING_TIPS.length;
      notify();
    },

    dismissTip() {
      state.tipDismissed = true;
      notify();
    },

    setSelectionTool(tool) {
      state.selectionTool = tool;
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

    selectAllHolds() {
      const layout = getActiveLayout();
      state.selectedHoldIds = layout.holds.map((h) => h.id);
      notify();
    },

    invertSelection() {
      const layout = getActiveLayout();
      const cur = new Set(state.selectedHoldIds);
      state.selectedHoldIds = layout.holds.filter((h) => !cur.has(h.id)).map((h) => h.id);
      notify();
    },

    selectByFilter(kind, value) {
      const layout = getActiveLayout();
      const matches = layout.holds.filter((h) => {
        if (kind === 'row') return h.row === Number(value);
        if (kind === 'col') return h.col === Number(value);
        if (kind === 'color') return (h.color || '').toLowerCase() === String(value).toLowerCase();
        if (kind === 'type') return h.holdType === value;
        if (kind === 'game') return h.gameId === value;
        return false;
      });
      state.selectedHoldIds = matches.map((h) => h.id);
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
      if (patch.physicalShape) state.activeShape = patch.physicalShape;
      notify();
      await syncSelectedHoldsToTransport(changed);
    },

    async applyGlobalColor(color, brightness = null) {
      pushUndo();
      const layout = getActiveLayout();
      layout.holds = layout.holds.map((h) => ({
        ...h,
        color,
        ...(brightness !== null ? { brightness } : {})
      }));
      state.activeColor = color;
      notify();
      await syncSelectedHoldsToTransport(layout.holds);
    },

    copySelectedHold() {
      const layout = getActiveLayout();
      const first = layout.holds.find((h) => h.id === state.selectedHoldIds[0]);
      if (!first) return;
      state.clipboardHold = {
        physicalShape: first.physicalShape,
        lightShape: first.lightShape,
        holdType: first.holdType,
        color: first.color,
        brightness: first.brightness,
        animationId: first.animationId,
        gameId: first.gameId,
        enabled: first.enabled
      };
      notify();
    },

    async pasteToSelectedHolds() {
      if (!state.clipboardHold || !state.selectedHoldIds.length) return;
      await this.updateSelectedHolds(state.clipboardHold);
    },

    addCustomPaletteColor(hex) {
      const clean = hex.toLowerCase();
      if (!state.customPalette.includes(clean)) {
        state.customPalette = [clean, ...state.customPalette].slice(0, 12);
        notify();
      }
    },

    async switchLayout(layoutId) {
      const target = state.layouts.find((l) => l.id === layoutId);
      if (!target) return;
      state.activeLayoutId = target.id;
      state.selectedHoldIds = [];
      state.explorerSelected = { kind: 'layout', id: target.id };
      state.canvas.zoom = 1;
      state.canvas.panX = 0;
      state.canvas.panY = 0;
      notify();
      await transport.syncLayoutToController(target, state.hardware);
    },

    async addCustomLayout(opts) {
      pushUndo();
      const next = createCustomLayout(opts);
      state.layouts.push(next);
      state.activeLayoutId = next.id;
      state.selectedHoldIds = [];
      state.explorerSelected = { kind: 'layout', id: next.id };
      notify();
      await transport.syncLayoutToController(next, state.hardware);
    },

    async duplicateLayout(layoutId) {
      const src = state.layouts.find((l) => l.id === layoutId);
      if (!src) return;
      pushUndo();
      const copy = deepClone(src);
      copy.id = `layout_${Date.now()}`;
      copy.name = `${src.name} (Copy)`;
      state.layouts.push(copy);
      state.activeLayoutId = copy.id;
      state.explorerSelected = { kind: 'layout', id: copy.id };
      notify();
      await transport.syncLayoutToController(copy, state.hardware);
    },

    async importPurplePrintConfig() {
      const imported = importFromPurplePrintStorage();
      if (!imported) return false;
      pushUndo();
      state.layouts.push(imported);
      state.activeLayoutId = imported.id;
      state.selectedHoldIds = [];
      state.explorerSelected = { kind: 'layout', id: imported.id };
      notify();
      await transport.syncLayoutToController(imported, state.hardware);
      return true;
    },

    async importLayoutJson(rawJson) {
      const parsed = JSON.parse(rawJson);
      const layoutObj = parsed.layout || parsed;
      if (!layoutObj || !Array.isArray(layoutObj.holds)) {
        throw new Error('JSON must contain layout.holds array');
      }
      pushUndo();
      const imported = {
        ...layoutObj,
        id: `layout_imp_${Date.now()}`,
        name: layoutObj.name ? `${layoutObj.name} (Imported)` : 'Imported Layout'
      };
      state.layouts.push(imported);
      state.activeLayoutId = imported.id;
      state.selectedHoldIds = [];
      state.explorerSelected = { kind: 'layout', id: imported.id };
      notify();
      await transport.syncLayoutToController(imported, state.hardware);
    },

    renameExplorerItem(kind, id, newName) {
      const clean = String(newName || '').trim();
      if (!clean) return;
      pushUndo();
      if (kind === 'layout') {
        const l = state.layouts.find((x) => x.id === id);
        if (l) l.name = clean;
      } else if (kind === 'route') {
        const r = state.routes.find((x) => x.id === id);
        if (r) {
          r.name = clean;
          r.updatedAt = new Date().toISOString();
        }
      } else if (kind === 'animation') {
        const a = state.animations.find((x) => x.id === id);
        if (a) a.name = clean;
      } else if (kind === 'agent') {
        const ag = state.agents.find((x) => x.id === id);
        if (ag) ag.name = clean;
      } else if (kind === 'game') {
        if (state.stagedGame && state.stagedGame.id === id) state.stagedGame.name = clean;
        const g = state.games.find((x) => x.id === id);
        if (g) g.name = clean;
      }
      notify();
    },

    deleteExplorerItem(kind, id) {
      pushUndo();
      if (kind === 'layout' && state.layouts.length > 1) {
        state.layouts = state.layouts.filter((x) => x.id !== id);
        if (state.activeLayoutId === id) state.activeLayoutId = state.layouts[0].id;
      } else if (kind === 'route' && state.routes.length > 1) {
        state.routes = state.routes.filter((x) => x.id !== id);
        if (state.activeRouteId === id) state.activeRouteId = state.routes[0].id;
      } else if (kind === 'animation' && state.animations.length > 1) {
        state.animations = state.animations.filter((x) => x.id !== id);
        if (state.activeAnimationId === id) state.activeAnimationId = state.animations[0].id;
      } else if (kind === 'agent' && state.agents.length > 1) {
        state.agents = state.agents.filter((x) => x.id !== id);
        if (state.activeAgentId === id) state.activeAgentId = state.agents[0].id;
      } else if (kind === 'game' && state.games.length > 1) {
        const target = state.games.find((x) => x.id === id);
        if (!target?.isPreloaded) {
          state.games = state.games.filter((x) => x.id !== id);
          if (state.activeGameId === id) state.activeGameId = state.games[0].id;
        }
      }
      notify();
    },

    reorderExplorerItem(kind, fromId, toId) {
      if (!fromId || !toId || fromId === toId) return;
      const listKey =
        kind === 'layout'
          ? 'layouts'
          : kind === 'route'
            ? 'routes'
            : kind === 'animation'
              ? 'animations'
              : kind === 'agent'
                ? 'agents'
                : kind === 'game'
                  ? 'games'
                  : null;
      if (!listKey) return;
      const list = [...state[listKey]];
      const fromIdx = list.findIndex((i) => i.id === fromId);
      const toIdx = list.findIndex((i) => i.id === toId);
      if (fromIdx < 0 || toIdx < 0) return;
      pushUndo();
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      state[listKey] = list;
      notify();
    },

    async remapWiring(wiringMode) {
      pushUndo();
      const idx = state.layouts.findIndex((l) => l.id === state.activeLayoutId);
      if (idx < 0) return;
      state.layouts[idx] = remapLayoutLedAddresses(state.layouts[idx], wiringMode);
      notify();
      await transport.syncLayoutToController(state.layouts[idx], state.hardware);
    },

    updateAnimation(animId, patch) {
      pushUndo();
      state.animations = state.animations.map((a) => (a.id === animId ? { ...a, ...patch } : a));
      notify();
    },

    addAnimation(custom = {}) {
      pushUndo();
      const created = {
        id: `anim_${Date.now()}`,
        name: custom.name || `Custom Animation ${state.animations.length + 1}`,
        type: custom.type || 'pulse',
        colors: custom.colors || [state.activeColor, '#22c55e'],
        speed: 60,
        durationMs: 3200,
        brightness: 85,
        direction: 'forward',
        delayMs: 0,
        loop: true,
        targetHolds: [...state.selectedHoldIds],
        steps: custom.steps || [{ id: `st_${Date.now()}`, label: 'Step 1', holdIds: [...state.selectedHoldIds], color: state.activeColor, durationMs: 700 }]
      };
      state.animations.push(created);
      state.activeAnimationId = created.id;
      state.explorerSelected = { kind: 'animation', id: created.id };
      state.activeStudioSection = 'animations';
      notify();
      return created;
    },

    updateAgent(agentId, patch) {
      pushUndo();
      state.agents = state.agents.map((ag) => (ag.id === agentId ? { ...ag, ...patch } : ag));
      notify();
    },

    addAgent(custom = {}) {
      pushUndo();
      const created = {
        id: `agent_${Date.now()}`,
        name: custom.name || `Custom Agent ${state.agents.length + 1}`,
        category: 'Custom',
        description: 'User-configured wall interaction behavior agent.',
        mode: 'interval',
        intervalMs: 1200,
        seed: 555,
        associatedGames: [state.activeGameId]
      };
      state.agents.push(created);
      state.activeAgentId = created.id;
      state.explorerSelected = { kind: 'agent', id: created.id };
      state.activeStudioSection = 'agents';
      notify();
      return created;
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

    addGame(custom = {}) {
      pushUndo();
      const base = DEFAULT_GAMES.find((g) => g.gameType === (custom.gameType || 'lava')) || DEFAULT_GAMES[0];
      const created = {
        ...deepClone(base),
        id: custom.id || `game_${Date.now()}`,
        name: custom.name || `${base.name} ${state.games.length + 1}`,
        libraryGroup: 'my_games',
        isPreloaded: false,
        category: 'My Games',
        agentId: state.activeAgentId,
        selectedHolds: custom.selectedHolds || [...state.selectedHoldIds],
        ...custom
      };
      state.stagedGame = null;
      state.games.push(created);
      state.activeGameId = created.id;
      state.explorerSelected = { kind: 'game', id: created.id };
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      notify();
      return created;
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
      copy.category = 'My Games';
      state.stagedGame = null;
      state.games.push(copy);
      state.activeGameId = copy.id;
      state.explorerSelected = { kind: 'game', id: copy.id };
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      notify();
      return copy;
    },

    stageGamePreview(gameObj) {
      state.stagedGame = deepClone(gameObj);
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.explorerSelected = { kind: 'game', id: gameObj.id };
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
      savedCopy.category = 'My Games';
      const existingIdx = state.games.findIndex((g) => g.id === savedCopy.id);
      if (existingIdx >= 0) state.games[existingIdx] = savedCopy;
      else state.games.push(savedCopy);
      state.stagedGame = null;
      state.activeGameId = savedCopy.id;
      state.explorerSelected = { kind: 'game', id: savedCopy.id };
      notify();
      return savedCopy;
    },

    discardStagedGame() {
      state.stagedGame = null;
      notify();
    },

    // ---- Route Editor & Route Library Actions ----
    createRoute(custom = {}) {
      pushUndo();
      const now = new Date().toISOString();
      const created = {
        id: custom.id || `route_${Date.now()}`,
        name: custom.name || `Route ${state.routes.length + 1}`,
        category: 'my_routes',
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
      state.explorerSelected = { kind: 'route', id: created.id };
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
      state.explorerSelected = { kind: 'route', id: copy.id };
      state.activeStudioSection = 'route_editor';
      notify();
      return copy;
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
      state.explorerSelected = { kind: 'route', id: created.id };
      state.viewMode = 'edit';
      notify();
      return created;
    },

    // ---- AI Assistant Dock ----
    toggleAiDock(open = null) {
      state.aiDockOpen = open !== null ? open : !state.aiDockOpen;
      notify();
    },

    addAiMessage(msg) {
      state.aiMessages = [...state.aiMessages, { id: `msg_${Date.now()}_${Math.random()}`, ...msg }].slice(-24);
      notify();
    },

    clearAiMessages() {
      state.aiMessages = [
        {
          id: 'ai_welcome',
          role: 'assistant',
          text: 'Ask me to create or update Lava, Memory Trail, Snake, or a Pattern route.'
        }
      ];
      notify();
    },

    async updateHardware(patch) {
      pushUndo();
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
      await transport.syncLayoutToController(getActiveLayout(), state.hardware);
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
