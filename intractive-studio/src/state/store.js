/**
 * Intractive Studio — Unified State Store.
 * Supports Edit/Lighting/Simulate/Hardware + contextual canvas modes (Select/Route/Shape/Animation/Game/Simulate),
 * Route/Game/Animation CRUD, unsaved-change tracking, Global Grid & LED Order, AI Assistant & Toast feedback.
 */

import { CONTROLLER_PROFILES, DEFAULT_ANIMATIONS, DEFAULT_GAMES } from '../engine/constants.js?v=14';
import {
  buildLayoutForGrid,
  remapLayoutLedAddresses
} from '../engine/layouts.js?v=14';
import {
  ROUTE_TEMPLATES,
  instantiateKilterRoute,
  instantiateRouteTemplate,
  mapPatternToLayoutHoldIds
} from '../engine/patterns.js?v=14';
import { createProtocolCommand, hexToRgb } from '../engine/protocol.js?v=14';

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function createStudioStore(transport, cloudSync = null) {
  const saved = null; // Strict Cloud-Only Persistence (no localStorage)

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
  defaultRoute.speed = 'normal';
  defaultRoute.durationSec = 30;
  const initialRoutes = Array.isArray(saved?.routes) && saved.routes.length ? saved.routes : [defaultRoute];

  const mergeByPreload = (defaults, savedList) => {
    const base = deepClone(defaults);
    if (!Array.isArray(savedList) || !savedList.length) return base;
    const custom = savedList.filter((x) => !x.isPreloaded);
    return [...base, ...custom];
  };

  const initialGames = DEFAULT_GAMES.map((def) => {
    const match = Array.isArray(saved?.games) ? saved.games.find((g) => g.id === def.id) : null;
    return match ? { ...deepClone(def), ...deepClone(match), isPreloaded: true, libraryGroup: 'preloaded' } : deepClone(def);
  });
  const initialAnimations = mergeByPreload(DEFAULT_ANIMATIONS, saved?.animations);
  const initialCustomWalls = Array.isArray(saved?.customWalls) ? saved.customWalls : [];
  const activeCustomWallId = initialCustomWalls.some((w) => w.id === saved?.activeCustomWallId)
    ? saved.activeCustomWallId
    : initialCustomWalls[0]?.id || null;

  const state = {
    docTitle: saved?.docTitle || 'intractive-studio',
    theme: saved?.theme === 'light' ? 'light' : 'dark',
    viewMode: saved?.viewMode === 'lighting' ? 'edit' : saved?.viewMode || 'edit',
    canvasMode: saved?.canvasMode || 'select',
    activeStudioSection: saved?.activeStudioSection === 'lighting' ? 'route_editor' : saved?.activeStudioSection || 'route_editor',
    expandedFolders: {
      routes: true,
      shapes: false,
      games: true,
      animations: false,
      customWalls: initialCustomWalls.length > 0,
      ...(saved?.expandedFolders || {})
    },
    librarySearch: '',

    gridConfig: initialGridConfig,
    layouts: initialLayouts,
    activeLayoutId,
    customWalls: initialCustomWalls,
    activeCustomWallId,
    routes: initialRoutes,
    activeRouteId: initialRoutes.some((r) => r.id === saved?.activeRouteId) ? saved.activeRouteId : initialRoutes[0].id,
    activePatternId: null,
    patternHoldIds: [],
    patternColor: '#3b82f6',
    patternCategory: saved?.patternCategory || 'alphabets',
    exportDropdownOpen: false,
    games: initialGames,
    activeGameId: initialGames.some((g) => g.id === saved?.activeGameId) ? saved.activeGameId : initialGames[0].id,
    stagedGame: null,
    animations: initialAnimations,
    activeAnimationId: initialAnimations.some((a) => a.id === saved?.activeAnimationId) ? saved.activeAnimationId : initialAnimations[0].id,

    // Select-first mental model: pick hold(s) on wall first, then assign color/role
    paintRole: 'select',
    multiSelect: Boolean(saved?.multiSelect),
    interactionGesture: saved?.interactionGesture || 'tap',
    activeColor: saved?.activeColor || '#3b82f6',
    show16Palette: Boolean(saved?.show16Palette),

    hardware: {
      controller: 'esp32_s3',
      maxControllerLeds: 1024,
      ledType: 'WS2812B',
      dataPin: 18,
      colorOrder: 'GRB',
      brightnessLimit: 85,
      endpoint: 'ws://192.168.4.1:81',
      ...(saved?.hardware || {})
    },

    selectedHoldIds: [],
    dirtyEntityKey: null, // e.g. 'route:id' or 'game:id' when edits are unsaved

    aiDockOpen: Boolean(saved?.aiDockOpen),
    aiMessages: [
      {
        id: 'ai_welcome',
        role: 'assistant',
        text: 'Describe a game, route, or adjustment (e.g. "Create a Lava game with 30% safe holds").'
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

    toast: null,
    leftSidebarCollapsed: Boolean(saved?.leftSidebarCollapsed),
    history: [],
    future: []
  };

  const listeners = new Set();
  let toastTimer = null;

  function showToast(text, type = 'info') {
    state.toast = { text, type };
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.toast = null;
      notify(false);
    }, 2600);
  }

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

  function serializeCloudPayload() {
    return {
      docTitle: state.docTitle,
      theme: state.theme,
      gridConfig: state.gridConfig,
      customWalls: state.customWalls,
      activeCustomWallId: state.activeCustomWallId,
      routes: state.routes,
      activeRouteId: state.activeRouteId,
      patternCategory: state.patternCategory,
      games: state.games,
      activeGameId: state.activeGameId,
      animations: state.animations,
      activeAnimationId: state.activeAnimationId,
      activeColor: state.activeColor,
      hardware: state.hardware,
      canvas: {
        showGrid: state.canvas.showGrid,
        showHoldIds: state.canvas.showHoldIds,
        showRowColIds: state.canvas.showRowColIds,
        showLedOrder: state.canvas.showLedOrder
      }
    };
  }

  function persist(immediate = false) {
    if (cloudSync) {
      cloudSync.queueSave(serializeCloudPayload(), immediate);
    }
  }

  function notify(shouldPersist = true, immediate = false) {
    if (shouldPersist) persist(immediate);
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

    notifyToast(text, type = 'success') {
      showToast(text, type);
      notify(false);
    },

    setDocTitle(title) {
      state.docTitle = String(title || '').trim().slice(0, 48) || 'intractive-studio';
      notify();
    },

    toggleTheme() {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      notify();
    },

    setLibrarySearch(q) {
      state.librarySearch = String(q || '');
      notify(false);
    },

    setViewMode(mode) {
      state.viewMode = mode;
      if (mode === 'edit') {
        if (state.activeStudioSection !== 'route_library') {
          state.activeStudioSection = 'route_editor';
          state.canvasMode = state.paintRole === 'select' ? 'select' : 'route';
        }
      } else if (mode === 'lighting') {
        state.activeStudioSection = 'lighting';
        state.canvasMode = 'select';
      } else if (mode === 'simulate') {
        state.activeStudioSection = 'games';
        state.canvasMode = 'simulate';
      } else if (mode === 'hardware') {
        state.activeStudioSection = 'hardware';
        state.canvasMode = 'select';
      }
      notify();
    },

    openSection(sectionId) {
      state.activeStudioSection = sectionId;
      if (sectionId === 'games') {
        state.viewMode = 'simulate';
        state.canvasMode = 'game';
      } else if (sectionId === 'animations') {
        state.viewMode = 'lighting';
        state.canvasMode = 'animation';
      } else if (sectionId === 'lighting') {
        state.viewMode = 'lighting';
        state.canvasMode = 'select';
      } else if (sectionId === 'hardware' || sectionId === 'export') {
        state.viewMode = 'hardware';
        state.canvasMode = 'select';
        state.selectedHoldIds = [];
      } else if (sectionId === 'route_library') {
        state.viewMode = 'edit';
        state.canvasMode = 'shape';
      } else {
        state.viewMode = 'edit';
        state.canvasMode = state.paintRole === 'select' ? 'select' : 'route';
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

    setExportDropdownOpen(open) {
      state.exportDropdownOpen = open !== null ? Boolean(open) : !state.exportDropdownOpen;
      notify(false);
    },

    setMultiSelect(enabled) {
      state.multiSelect = Boolean(enabled);
      notify();
    },

    setPaintRole(role, color = null) {
      state.paintRole = role;
      if (color) state.activeColor = color;
      if (role !== 'custom') state.show16Palette = false;
      if (state.viewMode === 'edit' && state.activeStudioSection === 'route_editor') {
        state.canvasMode = role === 'select' ? 'select' : 'route';
      }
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

    async applyGlobalColor(color, brightness = null) {
      pushUndo();
      const layout = getActiveLayout();
      layout.holds = layout.holds.map((h) => ({
        ...h,
        color,
        ...(brightness !== null ? { brightness } : {})
      }));
      state.activeColor = color;
      showToast(color === '#27272e' ? 'Turned off all wall LEDs' : `Applied ${color} to all holds`, 'success');
      notify();
      await syncSelectedHoldsToTransport(layout.holds);
    },

    async assignHoldsToActiveGame(holdIds) {
      const target = state.stagedGame || state.games.find((g) => g.id === state.activeGameId);
      if (!target || !holdIds?.length) return;
      this.updateGame(target.id, { selectedHolds: [...holdIds] });
      state.selectedHoldIds = [];
      showToast(`Assigned ${holdIds.length} holds to ${target.name}`, 'success');
    },

    clearActiveGameHolds() {
      const target = state.stagedGame || state.games.find((g) => g.id === state.activeGameId);
      if (!target) return;
      this.updateGame(target.id, { selectedHolds: [] });
      showToast(`Reset ${target.name} to whole wall`, 'info');
    },

    async applyPaintToHolds(holdIds, roleOverride = null, colorOverride = null) {
      if (!holdIds?.length) return;
      const role = roleOverride || state.paintRole || 'mid';
      const customColor = colorOverride || state.activeColor || '#3b82f6';

      if (role === 'select' || !roleOverride) {
        const useToggle = state.multiSelect || (holdIds.length === 1 && state.selectedHoldIds.length === 1 && state.selectedHoldIds[0] === holdIds[0]);
        this.selectHolds(holdIds, { additive: state.multiSelect && holdIds.length > 1, toggle: useToggle });
        return;
      }

      if (state.activeStudioSection === 'route_editor' && ['start', 'mid', 'foot', 'finish', 'erase'].includes(role)) {
        if (role === 'erase') this.removeHoldsFromRoute(holdIds);
        else this.addHoldsToRoute(holdIds, role);
        return;
      }

      pushUndo();
      const idSet = new Set(holdIds);
      const layout = getActiveLayout();
      const changed = [];
      layout.holds = layout.holds.map((h) => {
        if (!idSet.has(h.id)) return h;
        const updated = {
          ...h,
          color: role === 'erase' ? '#27272e' : customColor,
          brightness: role === 'erase' ? 0 : state.lightingBrightness || 90
        };
        changed.push(updated);
        return updated;
      });
      if (role === 'custom') state.activeColor = customColor;
      if (state.viewMode === 'edit' && role === 'custom') this.addHoldsToRoute(holdIds, 'mid');
      notify();
      await syncSelectedHoldsToTransport(changed);
    },

    // ---- Custom Walls CRUD (Create, Read, Edit, Delete) ----
    async createCustomWall(custom = {}) {
      pushUndo();
      const cw = {
        id: `cwall_${Date.now()}`,
        name: custom.name || `Custom Wall ${state.customWalls.length + 1}`,
        widthFt: Number(custom.widthFt) || 12,
        heightFt: Number(custom.heightFt) || 12,
        gridMode: custom.gridMode || 'custom',
        customGridCols: Math.max(2, Math.min(48, Number(custom.customGridCols) || 15)),
        customGridRows: Math.max(2, Math.min(40, Number(custom.customGridRows) || 19))
      };
      state.customWalls.push(cw);
      state.activeCustomWallId = cw.id;
      state.expandedFolders.customWalls = true;
      state.activeStudioSection = 'custom_wall';
      await this.setGlobalGridConfig({
        presetKey: 'CUSTOM',
        widthFt: cw.widthFt,
        heightFt: cw.heightFt,
        gridMode: cw.gridMode,
        customGridCols: cw.customGridCols,
        customGridRows: cw.customGridRows
      });
      showToast(`Created "${cw.name}"`, 'success');
      return cw;
    },

    async selectCustomWall(wallId) {
      const cw = state.customWalls.find((w) => w.id === wallId);
      if (!cw) return;
      state.activeCustomWallId = cw.id;
      state.activeStudioSection = 'custom_wall';
      await this.setGlobalGridConfig({
        presetKey: 'CUSTOM',
        widthFt: cw.widthFt,
        heightFt: cw.heightFt,
        gridMode: cw.gridMode,
        customGridCols: cw.customGridCols,
        customGridRows: cw.customGridRows
      });
    },

    async updateCustomWall(wallId, patch) {
      const idx = state.customWalls.findIndex((w) => w.id === wallId);
      if (idx < 0) return;
      pushUndo();
      const updated = { ...state.customWalls[idx], ...patch };
      state.customWalls[idx] = updated;
      if (state.activeCustomWallId === wallId) {
        await this.setGlobalGridConfig({
          presetKey: 'CUSTOM',
          widthFt: updated.widthFt,
          heightFt: updated.heightFt,
          gridMode: updated.gridMode,
          customGridCols: updated.customGridCols,
          customGridRows: updated.customGridRows
        });
      } else {
        notify();
      }
      showToast(`Saved "${updated.name}"`, 'success');
    },

    async deleteCustomWall(wallId) {
      const target = state.customWalls.find((w) => w.id === wallId);
      if (!target) return;
      pushUndo();
      state.customWalls = state.customWalls.filter((w) => w.id !== wallId);
      if (state.activeCustomWallId === wallId) {
        state.activeCustomWallId = state.customWalls[0]?.id || null;
        state.activeStudioSection = 'route_editor';
        await this.setGlobalGridConfig({ presetKey: 'M' });
      } else {
        notify();
      }
      showToast(`Deleted "${target.name}"`, 'info');
    },

    // ---- Global Grid & LED Config ----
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
      showToast(`Wall grid set to ${rebuilt.name}`, 'info');
      notify();
      await transport.syncLayoutToController(rebuilt, state.hardware);
    },

    async updateLedConfig({ wiringMode, ledsPerHold }) {
      pushUndo();
      const nextWiring = wiringMode || state.gridConfig.wiringMode || 'series';
      const nextChannels = Math.max(1, Math.min(6, Number(ledsPerHold ?? state.gridConfig.ledsPerHold ?? 1) || 1));
      state.gridConfig = { ...state.gridConfig, wiringMode: nextWiring, ledsPerHold: nextChannels };
      state.layouts = state.layouts.map((l) => remapLayoutLedAddresses(l, nextWiring, nextChannels));
      showToast(`LED order: ${nextWiring} · ${nextChannels}/hold`, 'info');
      notify();
      await transport.syncLayoutToController(getActiveLayout(), state.hardware);
    },

    async syncFromPurplePrint() {
      const imported = importFromPurplePrintStorage();
      if (!imported) {
        showToast('No saved Purple-Print wall found yet', 'error');
        notify(false);
        return false;
      }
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
      showToast(`Imported ${imported.name} from Purple-Print`, 'success');
      notify();
      await transport.syncLayoutToController(imported, state.hardware);
      return true;
    },

    // ---- Routes CRUD ----
    selectRoute(routeId) {
      state.activeRouteId = routeId;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      state.canvasMode = state.paintRole === 'select' ? 'select' : 'route';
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
        holdColors: custom.holdColors || {},
        color: custom.color || '#3b82f6',
        startColor: custom.startColor || '#22c55e',
        footColor: custom.footColor || '#eab308',
        finishColor: custom.finishColor || '#ef4444',
        difficulty: custom.difficulty || 'Medium',
        speed: custom.speed || 'normal',
        durationSec: custom.durationSec || 30,
        isDraft: Boolean(custom.isDraft),
        createdAt: now,
        updatedAt: now
      };
      state.routes.push(created);
      state.activeRouteId = created.id;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      state.canvasMode = 'route';
      state.dirtyEntityKey = `route:${created.id}`;
      showToast(`Created "${created.name}"`, 'success');
      notify();
      return created;
    },

    updateActiveRoute(patch) {
      const idx = state.routes.findIndex((r) => r.id === state.activeRouteId);
      if (idx < 0) return;
      pushUndo();
      state.routes[idx] = { ...state.routes[idx], ...patch, updatedAt: new Date().toISOString() };
      state.dirtyEntityKey = `route:${state.routes[idx].id}`;
      notify();
    },

    saveActiveRouteChanges() {
      const idx = state.routes.findIndex((r) => r.id === state.activeRouteId);
      if (idx < 0) return;
      state.routes[idx] = { ...state.routes[idx], isDraft: false, updatedAt: new Date().toISOString() };
      state.dirtyEntityKey = null;
      showToast(`Saved "${state.routes[idx].name}" to cloud`, 'success');
      notify(true, true);
    },

    renameRoute(routeId, name) {
      const clean = String(name || '').trim();
      if (!clean) return;
      pushUndo();
      state.routes = state.routes.map((r) => (r.id === routeId ? { ...r, name: clean, updatedAt: new Date().toISOString() } : r));
      showToast(`Renamed to "${clean}"`, 'success');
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
      const holdColors = { ...(route.holdColors || {}) };
      for (const id of holdIds) {
        sel.add(id);
        starts.delete(id);
        feet.delete(id);
        finishes.delete(id);
        delete holdColors[id];
        if (role === 'start') starts.add(id);
        else if (role === 'foot') feet.add(id);
        else if (role === 'finish') finishes.add(id);
      }
      route.selectedHoldIds = Array.from(sel);
      route.startHoldIds = Array.from(starts);
      route.footHoldIds = Array.from(feet);
      route.finishHoldIds = Array.from(finishes);
      route.holdColors = holdColors;
      route.updatedAt = new Date().toISOString();
      state.dirtyEntityKey = `route:${route.id}`;
      notify();
    },

    async setRouteHoldsColor(holdIds, hexColor) {
      const route = state.routes.find((r) => r.id === state.activeRouteId);
      if (!holdIds?.length || !hexColor) return;
      pushUndo();
      if (route) {
        const sel = new Set(route.selectedHoldIds || []);
        const starts = new Set(route.startHoldIds || []);
        const feet = new Set(route.footHoldIds || []);
        const finishes = new Set(route.finishHoldIds || []);
        const holdColors = { ...(route.holdColors || {}) };
        for (const id of holdIds) {
          sel.add(id);
          starts.delete(id);
          feet.delete(id);
          finishes.delete(id);
          holdColors[id] = hexColor;
        }
        route.selectedHoldIds = Array.from(sel);
        route.startHoldIds = Array.from(starts);
        route.footHoldIds = Array.from(feet);
        route.finishHoldIds = Array.from(finishes);
        route.holdColors = holdColors;
        route.updatedAt = new Date().toISOString();
        state.dirtyEntityKey = `route:${route.id}`;
      }
      const selSet = new Set(holdIds);
      const layout = getActiveLayout();
      const changed = [];
      layout.holds = layout.holds.map((h) => {
        if (!selSet.has(h.id)) return h;
        const updated = { ...h, color: hexColor };
        changed.push(updated);
        return updated;
      });
      state.activeColor = hexColor;
      notify();
      await syncSelectedHoldsToTransport(changed);
    },

    removeHoldsFromRoute(holdIds) {
      const route = state.routes.find((r) => r.id === state.activeRouteId);
      if (!route || !holdIds?.length) return;
      pushUndo();
      const rem = new Set(holdIds);
      const holdColors = { ...(route.holdColors || {}) };
      for (const id of holdIds) delete holdColors[id];
      route.selectedHoldIds = (route.selectedHoldIds || []).filter((id) => !rem.has(id));
      route.startHoldIds = (route.startHoldIds || []).filter((id) => !rem.has(id));
      route.footHoldIds = (route.footHoldIds || []).filter((id) => !rem.has(id));
      route.finishHoldIds = (route.finishHoldIds || []).filter((id) => !rem.has(id));
      route.holdColors = holdColors;
      route.updatedAt = new Date().toISOString();
      state.dirtyEntityKey = `route:${route.id}`;
      notify();
    },

    clearActiveRoute() {
      this.updateActiveRoute({ selectedHoldIds: [], startHoldIds: [], footHoldIds: [], finishHoldIds: [], holdColors: {} });
      showToast('Cleared route holds', 'info');
      notify();
    },

    duplicateRoute(routeId) {
      const src = state.routes.find((r) => r.id === routeId);
      if (!src) return null;
      pushUndo();
      const copy = deepClone(src);
      copy.id = `route_${Date.now()}`;
      copy.name = `${src.name} (Copy)`;
      copy.isDraft = false;
      copy.createdAt = new Date().toISOString();
      copy.updatedAt = copy.createdAt;
      state.routes.push(copy);
      state.activeRouteId = copy.id;
      state.activeStudioSection = 'route_editor';
      state.dirtyEntityKey = null;
      showToast(`Duplicated "${src.name}"`, 'success');
      notify();
      return copy;
    },

    deleteRoute(routeId) {
      if (state.routes.length <= 1) {
        showToast('Keep at least one route', 'error');
        notify(false);
        return;
      }
      const target = state.routes.find((r) => r.id === routeId);
      pushUndo();
      state.routes = state.routes.filter((r) => r.id !== routeId);
      if (state.activeRouteId === routeId) state.activeRouteId = state.routes[0].id;
      state.dirtyEntityKey = null;
      showToast(`Deleted "${target?.name || 'route'}"`, 'info');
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
      state.patternHoldIds = holdIds;
      state.patternColor = pattern.color || state.patternColor || '#3b82f6';
      state.selectedHoldIds = [];
      state.activeColor = state.patternColor;
      state.canvasMode = 'shape';
      notify();
      return holdIds;
    },

    setPatternColor(color) {
      state.patternColor = color;
      state.activeColor = color;
      notify();
    },

    savePatternAsRoute(pattern) {
      const layout = getActiveLayout();
      const holdIds = mapPatternToLayoutHoldIds(pattern, layout);
      const created = this.createRoute({
        name: `${pattern.label} Route`,
        selectedHoldIds: holdIds,
        startHoldIds: holdIds.slice(0, 1),
        finishHoldIds: holdIds.slice(-1),
        color: state.patternColor || pattern.color || '#3b82f6',
        isDraft: false
      });
      state.dirtyEntityKey = null;
      notify();
      return created;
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
      state.canvasMode = 'route';
      showToast(`Opened "${created.name}"`, 'success');
      notify(true, true);
      return created;
    },

    openKilterClassic(kilterDef) {
      const layout = getActiveLayout();
      const created = instantiateKilterRoute(kilterDef, layout);
      pushUndo();
      state.routes.push(created);
      state.activeRouteId = created.id;
      state.activeStudioSection = 'route_editor';
      state.viewMode = 'edit';
      state.canvasMode = 'route';
      state.dirtyEntityKey = null;
      showToast(`Loaded ${created.name}`, 'success');
      notify(true, true);
      return created;
    },

    applyCloudSnapshot(cloud) {
      if (!cloud || typeof cloud !== 'object') return false;
      if (cloud.docTitle) state.docTitle = cloud.docTitle;
      if (cloud.theme === 'light' || cloud.theme === 'dark') state.theme = cloud.theme;
      if (cloud.gridConfig) state.gridConfig = { ...state.gridConfig, ...cloud.gridConfig };
      if (Array.isArray(cloud.customWalls)) {
        state.customWalls = cloud.customWalls;
        state.expandedFolders.customWalls = cloud.customWalls.length > 0;
      }
      if (cloud.activeCustomWallId) state.activeCustomWallId = cloud.activeCustomWallId;
      if (Array.isArray(cloud.routes) && cloud.routes.length) {
        state.routes = cloud.routes;
        state.activeRouteId = cloud.routes.some((r) => r.id === cloud.activeRouteId) ? cloud.activeRouteId : cloud.routes[0].id;
      }
      if (Array.isArray(cloud.animations) && cloud.animations.length) {
        state.animations = mergeByPreload(DEFAULT_ANIMATIONS, cloud.animations);
        state.activeAnimationId = state.animations.some((a) => a.id === cloud.activeAnimationId) ? cloud.activeAnimationId : state.animations[0].id;
      }
      if (Array.isArray(cloud.games) && cloud.games.length) {
        state.games = DEFAULT_GAMES.map((def) => {
          const m = cloud.games.find((g) => g.id === def.id);
          return m ? { ...deepClone(def), ...deepClone(m), isPreloaded: true, libraryGroup: 'preloaded' } : deepClone(def);
        });
      }
      if (cloud.hardware) state.hardware = { ...state.hardware, ...cloud.hardware };
      if (cloud.canvas) state.canvas = { ...state.canvas, ...cloud.canvas };

      const gc = state.gridConfig;
      const cw = gc.presetKey === 'CUSTOM' ? state.customWalls.find((w) => w.id === state.activeCustomWallId) : null;
      const rebuilt = buildLayoutForGrid({
        presetKey: gc.presetKey || 'M',
        widthFt: cw?.widthFt ?? gc.widthFt,
        heightFt: cw?.heightFt ?? gc.heightFt,
        gridMode: cw?.gridMode ?? (gc.presetKey === 'CUSTOM' ? gc.gridMode : 'auto'),
        customGridCols: cw?.customGridCols ?? gc.customGridCols,
        customGridRows: cw?.customGridRows ?? gc.customGridRows,
        wiringMode: gc.wiringMode,
        ledsPerHold: gc.ledsPerHold
      });
      const idx = state.layouts.findIndex((l) => l.id === rebuilt.id);
      if (idx >= 0) state.layouts[idx] = rebuilt;
      else state.layouts.push(rebuilt);
      state.activeLayoutId = rebuilt.id;
      notify(false);
      return true;
    },

    async initCloud() {
      if (!cloudSync) return false;
      const data = await cloudSync.loadCloudState();
      if (data && this.applyCloudSnapshot(data)) {
        await transport.syncLayoutToController(getActiveLayout(), state.hardware);
        showToast('Synced workspace from cloud', 'success');
        notify(false);
        return true;
      }
      return false;
    },

    // ---- Animations CRUD ----
    selectAnimation(animId) {
      state.activeAnimationId = animId;
      state.activeStudioSection = 'animations';
      state.viewMode = 'lighting';
      state.canvasMode = 'animation';
      state.selectedHoldIds = [];
      notify();
    },

    createAnimation(custom = {}) {
      pushUndo();
      const created = {
        id: `anim_${Date.now()}`,
        name: custom.name || `Light Show ${state.animations.length + 1}`,
        type: custom.type || 'wave',
        color: custom.color || state.activeColor || '#8b5cf6',
        secondaryColor: custom.secondaryColor || '#38bdf8',
        text: custom.text || 'CLIMBFIT',
        direction: custom.direction || 'left_right',
        speed: custom.speed || 'normal',
        rate: custom.rate || 60,
        brightness: custom.brightness || 90,
        durationSec: custom.durationSec || 25,
        isPreloaded: false,
        isDraft: Boolean(custom.isDraft)
      };
      state.animations.push(created);
      state.activeAnimationId = created.id;
      state.activeStudioSection = 'animations';
      state.viewMode = 'lighting';
      state.canvasMode = 'animation';
      showToast(`Created "${created.name}"`, 'success');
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
      copy.isDraft = false;
      state.animations.push(copy);
      state.activeAnimationId = copy.id;
      showToast(`Duplicated "${src.name}"`, 'success');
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
      showToast(`Deleted "${target.name}"`, 'info');
      notify();
    },

    // ---- Games CRUD ----
    selectGame(gameId) {
      state.stagedGame = null;
      state.activeGameId = gameId;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.canvasMode = 'game';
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
      base.isDraft = false;
      state.stagedGame = null;
      state.games.push(base);
      state.activeGameId = base.id;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.canvasMode = 'game';
      showToast(`Created "${base.name}"`, 'success');
      notify();
      return base;
    },

    updateGame(gameId, patch) {
      pushUndo();
      if (state.stagedGame && state.stagedGame.id === gameId) {
        state.stagedGame = { ...state.stagedGame, ...patch };
      } else {
        state.games = state.games.map((g) => (g.id === gameId ? { ...g, ...patch } : g));
        state.dirtyEntityKey = `game:${gameId}`;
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
      copy.isDraft = false;
      state.stagedGame = null;
      state.games.push(copy);
      state.activeGameId = copy.id;
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.canvasMode = 'game';
      showToast(`Duplicated "${src.name}"`, 'success');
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
      showToast(`Deleted "${target.name}"`, 'info');
      notify();
    },

    // ---- Draft & AI Assistant ----
    addConceptDraft(kind, draftObj) {
      pushUndo();
      if (kind === 'game') {
        state.stagedGame = deepClone(draftObj);
        state.activeStudioSection = 'games';
        state.viewMode = 'simulate';
        state.canvasMode = 'game';
      } else if (kind === 'animation') {
        state.animations.push(draftObj);
        state.activeAnimationId = draftObj.id;
        state.activeStudioSection = 'animations';
        state.viewMode = 'lighting';
        state.canvasMode = 'animation';
      } else {
        state.routes.push(draftObj);
        state.activeRouteId = draftObj.id;
        state.activeStudioSection = 'route_editor';
        state.viewMode = 'edit';
        state.canvasMode = 'route';
        state.dirtyEntityKey = `route:${draftObj.id}`;
      }
      state.selectedHoldIds = [];
      notify();
    },

    stageGamePreview(gameObj) {
      state.stagedGame = deepClone(gameObj);
      state.activeStudioSection = 'games';
      state.viewMode = 'simulate';
      state.canvasMode = 'game';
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
      savedCopy.isDraft = false;
      const existingIdx = state.games.findIndex((g) => g.id === savedCopy.id);
      if (existingIdx >= 0) state.games[existingIdx] = savedCopy;
      else state.games.push(savedCopy);
      state.stagedGame = null;
      state.activeGameId = savedCopy.id;
      state.dirtyEntityKey = null;
      showToast(`Saved "${savedCopy.name}" to My Games`, 'success');
      notify();
      return savedCopy;
    },

    discardStagedGame() {
      state.stagedGame = null;
      showToast('Discarded preview', 'info');
      notify();
    },

    saveDraftItem(kind, id) {
      pushUndo();
      if (kind === 'game') {
        if (state.stagedGame && state.stagedGame.id === id) {
          return this.saveStagedGame();
        }
        state.games = state.games.map((g) => (g.id === id ? { ...g, isDraft: false } : g));
      } else if (kind === 'animation') {
        state.animations = state.animations.map((a) => (a.id === id ? { ...a, isDraft: false } : a));
      } else if (kind === 'route') {
        state.routes = state.routes.map((r) => (r.id === id ? { ...r, isDraft: false } : r));
      }
      state.dirtyEntityKey = null;
      showToast('Saved to library', 'success');
      notify();
    },

    discardDraftItem(kind, id) {
      pushUndo();
      if (kind === 'game') {
        if (state.stagedGame && state.stagedGame.id === id) {
          state.stagedGame = null;
        } else {
          state.games = state.games.filter((g) => g.id !== id);
          if (state.activeGameId === id) state.activeGameId = state.games[0]?.id;
        }
      } else if (kind === 'animation') {
        state.animations = state.animations.filter((a) => a.id !== id);
        if (state.activeAnimationId === id) state.activeAnimationId = state.animations[0]?.id;
      } else if (kind === 'route' && state.routes.length > 1) {
        state.routes = state.routes.filter((r) => r.id !== id);
        if (state.activeRouteId === id) state.activeRouteId = state.routes[0]?.id;
      }
      state.dirtyEntityKey = null;
      showToast('Discarded draft', 'info');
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
          text: 'Describe a game, route, or adjustment (e.g. "Create a Lava game with 30% safe holds").'
        }
      ];
      notify();
    },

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
