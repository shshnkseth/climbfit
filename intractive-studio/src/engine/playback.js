/**
 * Shared Animation, Route & Game Execution Engine.
 * Evaluates animation keyframes, routes, and games (Lava, Memory Trail, Snake, Classic)
 * deterministically, generates protocol commands, and dispatches them exclusively through
 * StudioTransport -> Virtual ESP or Physical Hardware.
 */

import { createProtocolCommand, hexToRgb } from './protocol.js?v=14';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hsvToRgb(h, s, v) {
  const f = (n, k = (n + h / 60) % 6) => v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  return {
    r: Math.round(f(5) * 255),
    g: Math.round(f(3) * 255),
    b: Math.round(f(1) * 255)
  };
}

function lerpRgb(c1, c2, t) {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(c1.r + (c2.r - c1.r) * clamped),
    g: Math.round(c1.g + (c2.g - c1.g) * clamped),
    b: Math.round(c1.b + (c2.b - c1.b) * clamped)
  };
}

// Crisp 5x7 dot-matrix glyphs (row 0 = top, bit 4 = leftmost pixel)
const LED_FONT_5X7 = {
  A: [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
  B: [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
  C: [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E],
  D: [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
  E: [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F],
  F: [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
  G: [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F],
  H: [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
  I: [0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E],
  J: [0x07, 0x02, 0x02, 0x02, 0x12, 0x12, 0x0C],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
  M: [0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
  P: [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
  Q: [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D],
  R: [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
  S: [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E],
  T: [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11],
  X: [0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
  0: [0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E],
  1: [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
  2: [0x0E, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1F],
  3: [0x1F, 0x02, 0x04, 0x06, 0x01, 0x11, 0x0E],
  4: [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02],
  5: [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
  6: [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E],
  7: [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  8: [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E],
  9: [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  '?': [0x0E, 0x11, 0x01, 0x02, 0x04, 0x00, 0x04],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x06, 0x06],
  ':': [0x00, 0x06, 0x06, 0x00, 0x06, 0x06, 0x00],
  '-': [0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00],
  '+': [0x00, 0x04, 0x04, 0x1F, 0x04, 0x04, 0x00],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]
};

function buildMarqueeColumns(text, leadPadCols = 11) {
  const clean = String(text || 'CLIMBFIT').toUpperCase() || 'CLIMBFIT';
  const cols = [];
  for (let p = 0; p < leadPadCols; p += 1) cols.push(0);
  for (const ch of clean) {
    const glyph = LED_FONT_5X7[ch] || LED_FONT_5X7[' '];
    for (let bit = 4; bit >= 0; bit -= 1) {
      let colMask = 0;
      for (let r = 0; r < 7; r += 1) {
        if ((glyph[r] >> bit) & 1) colMask |= 1 << r;
      }
      cols.push(colMask);
    }
    cols.push(0); // 1-column letter spacing
  }
  for (let p = 0; p < 4; p += 1) cols.push(0);
  return cols;
}

function orderHoldsByDirection(holds, layout, direction = 'left_right') {
  const list = [...holds];
  if (direction === 'center_out') {
    const mr = (layout.rows + 1) / 2;
    const mc = (layout.columns + 1) / 2;
    return list.sort((a, b) => Math.hypot(a.row - mr, a.col - mc) - Math.hypot(b.row - mr, b.col - mc));
  }
  if (direction === 'bottom_top' || direction === 'top_bottom') {
    const rows = [...new Set(list.map((h) => h.row))].sort((a, b) => (direction === 'bottom_top' ? a - b : b - a));
    const ordered = [];
    rows.forEach((r, idx) => {
      const rowHolds = list.filter((h) => h.row === r).sort((a, b) => (idx % 2 === 0 ? a.col - b.col : b.col - a.col));
      ordered.push(...rowHolds);
    });
    return ordered;
  }
  // Column serpentine: left_right (Col 1 bottom->top, Col 2 top->bottom...) or right_left (maxCol down/up leftwards)
  const cols = [...new Set(list.map((h) => h.col))].sort((a, b) => (direction === 'right_left' ? b - a : a - b));
  const ordered = [];
  cols.forEach((c, idx) => {
    const goingUp = idx % 2 === 0;
    const colHolds = list.filter((h) => h.col === c).sort((a, b) => (goingUp ? a.row - b.row : b.row - a.row));
    ordered.push(...colHolds);
  });
  return ordered;
}

export class SharedPlaybackEngine {
  constructor(transport) {
    this.transport = transport;
    this.timerId = null;
    this.status = 'idle'; // 'idle' | 'playing' | 'paused' | 'stopped' | 'completed' | 'error'
    this.kind = 'route'; // 'route' | 'animation' | 'game'
    this.errorMessage = '';
    this.stepIndex = 0;
    this.totalSteps = 24;
    this.elapsedMs = 0;
    this.maxDurationMs = 0;
    this.stepIntervalMs = 150;
    this.loop = true;
    this.speedMultiplier = 1;
    this.seed = 1042;
    this.activeTarget = null;
    this.currentLayout = null;
    this.onTick = null;

    // Game runtime state
    this.gameRoute = [];
    this.gameScore = 0;
    this.gameStatusLabel = '';
    this._snakeRuntime = null;
    this._memoryRounds = [];
  }

  subscribe(fn) {
    this.onTick = fn;
  }

  _emit() {
    if (this.onTick) this.onTick(this.getState());
  }

  getState() {
    return {
      status: this.status,
      kind: this.kind,
      errorMessage: this.errorMessage,
      stepIndex: this.stepIndex,
      totalSteps: this.totalSteps,
      elapsedMs: this.elapsedMs,
      maxDurationMs: this.maxDurationMs,
      remainingMs: Math.max(0, (this.totalSteps - this.stepIndex) * this.stepIntervalMs),
      speedMultiplier: this.speedMultiplier,
      loop: this.loop,
      seed: this.seed,
      targetName: this.activeTarget?.name || '',
      targetId: this.activeTarget?.id || null,
      gameRoute: this.gameRoute,
      gameScore: this.gameScore,
      gameStatusLabel: this.gameStatusLabel
    };
  }

  async setSpeedMultiplier(mult) {
    const next = Math.max(0.25, Math.min(4, Number(mult) || 1));
    this.speedMultiplier = next;
    if (this.activeTarget) {
      const baseStep =
        this.kind === 'game'
          ? this.activeTarget.stepMs || 700
          : Math.max(60, Math.round(320 - (this.activeTarget.speed || 50) * 2.4));
      this.stepIntervalMs = Math.max(80, Math.round(baseStep / this.speedMultiplier));
      if (this.status === 'playing') {
        this._scheduleLoop();
      }
      this._emit();
    }
  }

  async startAnimation(animation, layout, { speedMultiplier = this.speedMultiplier || 1, loop = true } = {}) {
    await this.stop(true);
    this.errorMessage = '';
    this.kind = 'animation';
    this.activeTarget = animation;
    this.currentLayout = layout;
    const spMap = { slow: 0.65, normal: 1, fast: 1.75 };
    const rateFactor = Number(animation.rate) ? 0.5 + (Number(animation.rate) / 100) * 1.4 : null;
    const animMult = rateFactor || (typeof animation.speed === 'string' ? (spMap[animation.speed] || 1) : 1);
    this.speedMultiplier = speedMultiplier * animMult;
    this.loop = loop ?? true;
    this.stepIndex = 0;
    this.elapsedMs = 0;
    this.maxDurationMs = animation.durationSec ? Number(animation.durationSec) * 1000 : 0;
    this.gameStatusLabel = animation.name || 'Animation';
    const numSpeed = typeof animation.rate === 'number' ? animation.rate : typeof animation.speed === 'number' ? animation.speed : 55;
    const activeCount =
      animation.targetHolds && animation.targetHolds.length
        ? animation.targetHolds.length
        : layout?.holds?.filter((h) => h.enabled !== false).length || 24;

    if (animation.type === 'chase' || animation.type === 'sequential') {
      this.stepIntervalMs = Math.max(18, Math.round((105 - numSpeed * 0.78) / this.speedMultiplier));
      this.totalSteps = Math.max(2, activeCount);
    } else if (animation.type === 'text_marquee') {
      this.stepIntervalMs = Math.max(65, Math.round((300 - numSpeed * 2.0) / this.speedMultiplier));
      this.totalSteps = Math.max(8, buildMarqueeColumns(animation.text || 'CLIMBFIT', layout?.columns || 11).length);
    } else {
      this.stepIntervalMs = Math.max(60, Math.round((310 - numSpeed * 2.1) / this.speedMultiplier));
      this.totalSteps = 24;
    }
    this.status = 'playing';

    await this.transport.sendCommand(
      createProtocolCommand('play_animation', {
        animation_id: animation.id,
        animation_type: animation.type,
        speed: animation.speed,
        loop: this.loop
      })
    );

    await this.executeCurrentStep();
    this._scheduleLoop();
    this._emit();
  }

  /**
   * Push a Route (or Pattern highlight) onto the Virtual/Physical ESP through shared protocol.
   */
  async previewRoute(route, layout) {
    if (!route || !layout) return;
    await this.stop(true);
    const selSet = new Set(route.selectedHoldIds || []);
    const startSet = new Set(route.startHoldIds || []);
    const footSet = new Set(route.footHoldIds || []);
    const finishSet = new Set(route.finishHoldIds || []);
    const cRoute = hexToRgb(route.color || '#3b82f6');
    const cStart = hexToRgb(route.startColor || '#22c55e');
    const cFoot = hexToRgb(route.footColor || '#eab308');
    const cFinish = hexToRgb(route.finishColor || '#ef4444');
    const cOff = { r: 24, g: 24, b: 28 };

    const updates = [];
    for (const h of layout.holds) {
      if (!h.enabled) continue;
      if (startSet.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cStart, brightness: 100 });
      } else if (finishSet.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cFinish, brightness: 100 });
      } else if (footSet.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cFoot, brightness: 92 });
      } else if (route.holdColors && route.holdColors[h.id]) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: hexToRgb(route.holdColors[h.id]), brightness: 92 });
      } else if (selSet.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cRoute, brightness: 92 });
      } else {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 8 });
      }
    }

    await this.transport.sendCommand(
      createProtocolCommand('bulk_led_update', {
        route_id: route.id,
        updates
      })
    );
  }

  async startGame(game, layout, { seed = 1042, speedMultiplier = this.speedMultiplier || 1, loop = true, linkedRoute = null } = {}) {
    await this.stop(true);
    this.errorMessage = '';
    if (!layout || !layout.holds?.length) {
      this.status = 'error';
      this.errorMessage = 'No holds available in active wall layout.';
      this._emit();
      return;
    }
    this.kind = 'game';
    this.activeTarget = game;
    this.currentLayout = layout;
    this.seed = seed;
    this.speedMultiplier = speedMultiplier;
    this.loop = loop;
    this.stepIndex = 0;
    this.elapsedMs = 0;
    this.maxDurationMs = game.durationSec ? Number(game.durationSec) * 1000 : 0;
    this.gameScore = 0;
    this.gameStatusLabel = 'Starting';
    const gType = game.gameType || (game.id === 'game_lava' ? 'lava' : game.id === 'game_memory_trail' ? 'memory_trail' : game.id === 'game_snake' ? 'snake' : 'classic');

    const baseStepMs =
      game.stepMs ||
      (gType === 'snake'
        ? 320
        : gType === 'butterfly'
          ? 280
          : gType === 'meteors'
            ? 260
            : gType === 'memory_trail'
              ? 650
              : 900);
    this.stepIntervalMs = Math.max(90, Math.round(baseStepMs / this.speedMultiplier));

    if (gType === 'lava') {
      const steps = game.dynamicLava !== false ? 36 : 8;
      this.gameRoute = this._buildLavaData(game, layout, seed, 0, linkedRoute).safeList;
      this.totalSteps = steps;
    } else if (gType === 'memory_trail') {
      this._memoryRounds = this._buildMemoryRounds(game, layout, seed, linkedRoute);
      this.gameRoute = this._memoryRounds[0]?.sequence || [];
      this.totalSteps = Math.max(4, this._memoryRounds.reduce((acc, r) => acc + r.frames.length, 0));
    } else if (gType === 'snake') {
      this._initSnakeRuntime(game, layout, seed);
      this.gameRoute = [...this._snakeRuntime.body];
      this.totalSteps = 40;
    } else if (gType === 'butterfly') {
      this._initButterflyRuntime(game, layout, seed);
      this.gameRoute = [this._butterflyRuntime.curHold];
      this.totalSteps = 60;
    } else if (gType === 'meteors') {
      this._initMeteorRuntime(game, layout, seed);
      this.gameRoute = [];
      this.totalSteps = 60;
    } else {
      this.gameRoute = this._buildGameRoute(game, layout, seed, linkedRoute);
      this.totalSteps = Math.max(2, this.gameRoute.length);
    }

    this.status = 'playing';

    await this.transport.sendCommand(
      createProtocolCommand('game_event', {
        game_id: game.id,
        game_type: gType,
        action: 'start',
        seed,
        difficulty: game.difficulty,
        holds_count: this.gameRoute.length
      })
    );

    await this.executeCurrentStep();
    this._scheduleLoop();
    this._emit();
  }

  /**
   * Render frame 0 statically (used when previewing a game from AI Assistant or Game Studio before pressing Play).
   */
  async previewGame(game, layout, { seed = 1042, linkedRoute = null } = {}) {
    await this.startGame(game, layout, { seed, loop: true, linkedRoute });
    await this.pause();
  }

  async restart() {
    if (!this.activeTarget || !this.currentLayout) return;
    if (this.kind === 'game') {
      await this.startGame(this.activeTarget, this.currentLayout, {
        seed: this.seed,
        speedMultiplier: this.speedMultiplier,
        loop: this.loop
      });
    } else if (this.kind === 'animation') {
      await this.startAnimation(this.activeTarget, this.currentLayout, {
        speedMultiplier: this.speedMultiplier,
        loop: this.loop
      });
    } else {
      await this.previewRoute(this.activeTarget, this.currentLayout);
    }
  }

  async pause() {
    if (this.status !== 'playing') return;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.status = 'paused';
    await this.transport.sendCommand(createProtocolCommand('pause', { target_kind: this.kind }));
    this._emit();
  }

  async resume() {
    if (this.status !== 'paused' || !this.activeTarget || !this.currentLayout) return;
    this.status = 'playing';
    await this.transport.sendCommand(createProtocolCommand('resume', { target_kind: this.kind }));
    this._scheduleLoop();
    this._emit();
  }

  async stop(silent = false) {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.status = silent ? 'idle' : 'stopped';
    this.stepIndex = 0;
    this.elapsedMs = 0;
    this.gameStatusLabel = '';
    this._snakeRuntime = null;
    this._butterflyRuntime = null;
    this._meteorRuntime = null;
    if (!silent) {
      await this.transport.sendCommand(createProtocolCommand('stop', { target_kind: this.kind }));
      if (this.currentLayout?.holds?.length) {
        const offUpdates = this.currentLayout.holds.map((h) => ({
          led_address: h.ledAddress,
          hold_id: h.id,
          color: { r: 22, g: 22, b: 26 },
          brightness: 0
        }));
        await this.transport.sendCommand(
          createProtocolCommand('bulk_led_update', {
            action: 'all_off',
            updates: offUpdates
          })
        );
      }
      this._emit();
    }
  }

  async complete() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.status = 'completed';
    this.gameStatusLabel = 'Completed';
    await this.transport.sendCommand(createProtocolCommand('stop', { target_kind: this.kind, reason: 'completed' }));
    this._emit();
  }

  async stepForward() {
    if (!this.activeTarget || !this.currentLayout) return;
    this.stepIndex = (this.stepIndex + 1) % Math.max(1, this.totalSteps);
    this.elapsedMs += this.stepIntervalMs;
    await this.executeCurrentStep();
    this._emit();
  }

  async stepBackward() {
    if (!this.activeTarget || !this.currentLayout) return;
    this.stepIndex = (this.stepIndex - 1 + Math.max(1, this.totalSteps)) % Math.max(1, this.totalSteps);
    this.elapsedMs = Math.max(0, this.elapsedMs - this.stepIntervalMs);
    await this.executeCurrentStep();
    this._emit();
  }

  _scheduleLoop() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = setInterval(async () => {
      if (this.status !== 'playing') return;
      this.stepIndex += 1;
      this.elapsedMs += this.stepIntervalMs;
      if (this.maxDurationMs > 0 && this.elapsedMs >= this.maxDurationMs && !this.loop) {
        await this.complete();
        return;
      }
      if (this.stepIndex >= this.totalSteps) {
        if (this.loop) {
          this.stepIndex = 0;
          if (this.activeTarget?.gameType === 'snake') {
            this._initSnakeRuntime(this.activeTarget, this.currentLayout, this.seed + 1);
          }
        } else {
          await this.complete();
          return;
        }
      }
      await this.executeCurrentStep();
      this._emit();
    }, this.stepIntervalMs);
  }

  async executeCurrentStep() {
    if (!this.activeTarget || !this.currentLayout) return;
    if (this.kind === 'animation') {
      const updates = this._computeAnimationFrame(this.activeTarget, this.currentLayout, this.stepIndex, this.totalSteps);
      await this.transport.sendCommand(
        createProtocolCommand('bulk_led_update', {
          animation_id: this.activeTarget.id,
          step: this.stepIndex,
          updates
        })
      );
      return;
    }

    const gType =
      this.activeTarget.gameType ||
      (this.activeTarget.id === 'game_lava'
        ? 'lava'
        : this.activeTarget.id === 'game_memory_trail'
          ? 'memory_trail'
          : this.activeTarget.id === 'game_snake'
            ? 'snake'
            : 'classic');

    let updates = [];
    if (gType === 'lava') {
      updates = this._computeLavaFrame(this.activeTarget, this.currentLayout, this.stepIndex);
    } else if (gType === 'memory_trail') {
      updates = this._computeMemoryTrailFrame(this.activeTarget, this.currentLayout, this.stepIndex);
    } else if (gType === 'snake') {
      updates = this._computeSnakeFrame(this.activeTarget, this.currentLayout, this.stepIndex);
    } else if (gType === 'butterfly') {
      updates = this._computeButterflyFrame(this.activeTarget, this.currentLayout, this.stepIndex);
    } else if (gType === 'meteors') {
      updates = this._computeMeteorsFrame(this.activeTarget, this.currentLayout, this.stepIndex);
    } else {
      updates = this._computeGameFrame(this.activeTarget, this.currentLayout, this.gameRoute, this.stepIndex);
      this.gameScore = (this.stepIndex + 1) * 100;
      this.gameStatusLabel = `Hold ${Math.min(this.stepIndex + 1, this.gameRoute.length)}/${this.gameRoute.length}`;
    }

    await this.transport.sendCommand(
      createProtocolCommand('bulk_led_update', {
        game_id: this.activeTarget.id,
        step: this.stepIndex,
        updates
      })
    );
  }

  // ---- LAVA ISLANDS ENGINE (Gradually fading sinking island + gradually emerging next island) ----
  _pickIslandHoldIds(enabled, centerHold, sizeTarget) {
    const sortedByDist = [...enabled].sort(
      (a, b) => Math.hypot(a.row - centerHold.row, a.col - centerHold.col) - Math.hypot(b.row - centerHold.row, b.col - centerHold.col)
    );
    return sortedByDist.slice(0, sizeTarget).map((h) => h.id);
  }

  _buildIslandsForPhase(game, layout, seed, phaseIdx) {
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    if (!enabled.length) return [];
    const rand = mulberry32(seed + phaseIdx * 131);
    const islandCount = Math.max(2, Math.min(5, Number(game.islandCount || 3)));
    const islandSize = Math.max(2, Math.min(9, Number(game.islandSize || 5)));
    const islands = [];
    for (let k = 0; k < islandCount; k += 1) {
      const seedHold = enabled[Math.floor(rand() * enabled.length)];
      islands.push(this._pickIslandHoldIds(enabled, seedHold, islandSize));
    }
    return islands;
  }

  _buildLavaData(game, layout, seed, phaseIdx = 0) {
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    const curIslands = this._buildIslandsForPhase(game, layout, seed, phaseIdx);
    const nextIslands = this._buildIslandsForPhase(game, layout, seed, phaseIdx + 1);
    const slotToSwap = curIslands.length ? phaseIdx % curIslands.length : 0;

    const stableSet = new Set([...(game.selectedHolds || [])]);
    const sinkingSet = new Set();
    const emergingSet = new Set();

    curIslands.forEach((ids, idx) => {
      for (const hid of ids) {
        if (game.dynamicLava !== false && idx === slotToSwap) sinkingSet.add(hid);
        else stableSet.add(hid);
      }
    });

    if (game.dynamicLava !== false && nextIslands[slotToSwap]) {
      for (const hid of nextIslands[slotToSwap]) {
        if (!stableSet.has(hid)) emergingSet.add(hid);
      }
    }

    const safeSet = new Set([...stableSet, ...sinkingSet]);
    const safeList = enabled.filter((h) => safeSet.has(h.id));
    return { stableSet, sinkingSet, emergingSet, safeSet, safeList };
  }

  _computeLavaFrame(game, layout, step) {
    const cycleLen = 8;
    const phaseIdx = game.dynamicLava !== false ? Math.floor(step / cycleLen) : 0;
    const phaseStep = step % cycleLen;
    // Fade transition happens smoothly across steps 3..7 (0.2 -> 0.45 -> 0.7 -> 0.9)
    const isTransitioning = game.dynamicLava !== false && phaseStep >= 3;
    const fadeFrac = isTransitioning ? (phaseStep - 2) / (cycleLen - 2) : 0;

    const { stableSet, sinkingSet, emergingSet } = this._buildLavaData(game, layout, this.seed, phaseIdx);
    const cSafe = hexToRgb(game.safeColor || '#22c55e');
    const cWarn = hexToRgb(game.warnColor || '#f97316');
    const cLava = hexToRgb(game.lavaColor || '#ef4444');
    const cEmerge = { r: 56, g: 189, b: 248 }; // Sky cyan emerging shimmer before turning full safe
    const updates = [];

    for (const h of layout.holds) {
      if (!h.enabled) continue;
      if (stableSet.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cSafe, brightness: 96 });
      } else if (isTransitioning && sinkingSet.has(h.id)) {
        // Slowly fade: Safe -> Warning Amber -> Lava Red while dimming
        const col = fadeFrac < 0.55 ? lerpRgb(cSafe, cWarn, fadeFrac * 1.8) : lerpRgb(cWarn, cLava, (fadeFrac - 0.55) * 2.2);
        const br = Math.round(92 - fadeFrac * 42);
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: col, brightness: br });
      } else if (sinkingSet.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cSafe, brightness: 96 });
      } else if (isTransitioning && emergingSet.has(h.id)) {
        // Slowly emerge: Lava -> Shimmering Cyan/Safe while brightening
        const col = fadeFrac < 0.65 ? lerpRgb(cLava, cEmerge, fadeFrac * 1.4) : lerpRgb(cEmerge, cSafe, (fadeFrac - 0.65) * 2.8);
        const br = Math.round(45 + fadeFrac * 50);
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: col, brightness: br });
      } else {
        const pulse = step % 2 === 0 ? 78 : 60;
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cLava, brightness: pulse });
      }
    }
    this.gameRoute = layout.holds.filter((h) => stableSet.has(h.id) || emergingSet.has(h.id));
    this.gameScore = stableSet.size;
    this.gameStatusLabel = isTransitioning ? 'Island fading & next island rising!' : `${stableSet.size + sinkingSet.size} Safe Holds · Rest is Lava`;
    return updates;
  }

  // ---- BUTTERFLY CHASE ENGINE (Distinct Perch Color when stopped vs Flying Color when moving) ----
  _initButterflyRuntime(game, layout, seed) {
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    const rand = mulberry32(seed + 41);
    const startHold = enabled[Math.floor(rand() * enabled.length)] || enabled[0];
    const targetHold = enabled[Math.floor(rand() * enabled.length)] || enabled[enabled.length - 1];
    this._butterflyRuntime = {
      rand,
      curRow: startHold.row,
      curCol: startHold.col,
      curHold: startHold,
      targetRow: targetHold.row,
      targetCol: targetHold.col,
      mode: 'fly', // 'fly' | 'perch'
      perchLeft: 0
    };
  }

  _computeButterflyFrame(game, layout, step) {
    if (!this._butterflyRuntime) this._initButterflyRuntime(game, layout, this.seed);
    const rt = this._butterflyRuntime;
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    const byRC = new Map(enabled.map((h) => [`${h.row}_${h.col}`, h]));
    const perchTotalSteps = Math.max(4, Math.round((Number(game.pauseSec || 4) * 1000) / Math.max(120, this.stepIntervalMs)));

    if (step > 0) {
      if (rt.mode === 'fly') {
        if (rt.curRow === rt.targetRow && rt.curCol === rt.targetCol) {
          rt.mode = 'perch';
          rt.perchLeft = perchTotalSteps;
        } else {
          if (rt.curRow < rt.targetRow) rt.curRow += 1;
          else if (rt.curRow > rt.targetRow) rt.curRow -= 1;
          if (rt.curCol < rt.targetCol) rt.curCol += 1;
          else if (rt.curCol > rt.targetCol) rt.curCol -= 1;
          rt.curHold = byRC.get(`${rt.curRow}_${rt.curCol}`) || enabled.find((h) => h.row === rt.curRow) || rt.curHold;
          if (rt.curRow === rt.targetRow && rt.curCol === rt.targetCol) {
            rt.mode = 'perch';
            rt.perchLeft = perchTotalSteps;
          }
        }
      } else {
        rt.perchLeft -= 1;
        if (rt.perchLeft <= 0) {
          const nextTarget = enabled[Math.floor(rt.rand() * enabled.length)] || enabled[0];
          rt.targetRow = nextTarget.row;
          rt.targetCol = nextTarget.col;
          rt.mode = 'fly';
        }
      }
    }

    const isPerched = rt.mode === 'perch';
    const isAboutToFly = isPerched && rt.perchLeft <= 2;
    const cFlyWing = hexToRgb(game.wingColor || '#ec4899');
    const cFlyBody = hexToRgb(game.bodyColor || '#facc15');
    const cPerchWing = hexToRgb(game.perchColor || '#22c55e');
    const cPerchWarn = { r: 249, g: 115, b: 22 }; // Amber takeoff flash
    const cWing = isPerched ? (isAboutToFly && step % 2 === 0 ? cPerchWarn : cPerchWing) : cFlyWing;
    const cBody = isPerched ? { r: 255, g: 255, b: 255 } : cFlyBody;
    const cOff = { r: 22, g: 22, b: 26 };

    const center = byRC.get(`${rt.curRow}_${rt.curCol}`) || rt.curHold;
    const flapOut = isPerched ? true : step % 2 === 0;
    const wingOffsets = flapOut
      ? [
          [1, -1], [1, 1], [-1, -1], [-1, 1], [0, -1], [0, 1]
        ]
      : [[0, -1], [0, 1]];
    const wingIds = new Set();
    for (const [dr, dc] of wingOffsets) {
      const wh = byRC.get(`${rt.curRow + dr}_${rt.curCol + dc}`);
      if (wh && wh.id !== center?.id) wingIds.add(wh.id);
    }

    const updates = [];
    for (const h of layout.holds) {
      if (!h.enabled) continue;
      if (center && h.id === center.id) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cBody, brightness: 100 });
      } else if (wingIds.has(h.id)) {
        const bright = isPerched ? (isAboutToFly ? 95 : 88) : flapOut ? 92 : 55;
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cWing, brightness: bright });
      } else {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 0 });
      }
    }
    this.gameStatusLabel = isPerched ? `STOPPED at R${rt.curRow} C${rt.curCol} — Catch Now!` : `FLYING to R${rt.targetRow} C${rt.targetCol}`;
    return updates;
  }

  // ---- METEOR STORM ENGINE (Space Wars right -> left with fading tails) ----
  _initMeteorRuntime(game, layout, seed) {
    const rand = mulberry32(seed + 77);
    this._meteorRuntime = {
      rand,
      meteors: [] // { row, col, color }
    };
  }

  _computeMeteorsFrame(game, layout, step) {
    if (!this._meteorRuntime) this._initMeteorRuntime(game, layout, this.seed);
    const rt = this._meteorRuntime;
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    const rows = [...new Set(enabled.map((h) => h.row))].sort((a, b) => a - b);
    const maxCol = Math.max(...enabled.map((h) => h.col));
    const minCol = Math.min(...enabled.map((h) => h.col));
    const tailLen = Math.max(2, Math.min(5, Number(game.tailLength || 3)));
    const density = Math.max(1, Math.min(6, Number(game.meteorDensity || 3)));

    const meteorPalette = ['#f97316', '#ef4444', '#38bdf8', '#a855f7', '#ec4899', '#eab308', '#22c55e'];

    if (step > 0) {
      rt.meteors.forEach((m) => {
        m.col -= 1; // Travel strictly right -> left
      });
      rt.meteors = rt.meteors.filter((m) => m.col + tailLen >= minCol);
    }

    while (rt.meteors.length < density || (step % 2 === 0 && rt.meteors.length < density + 2)) {
      const rPick = rows[Math.floor(rt.rand() * rows.length)];
      const colChoice = game.randomizeColors !== false
        ? meteorPalette[Math.floor(rt.rand() * meteorPalette.length)]
        : game.meteorColor || '#f97316';
      rt.meteors.push({ row: rPick, col: maxCol, color: colChoice });
      if (rt.meteors.length >= density + 1) break;
    }

    const activeCells = new Map();
    for (const m of rt.meteors) {
      for (let t = 0; t <= tailLen; t += 1) {
        const mc = m.col + t;
        if (mc < minCol || mc > maxCol) continue;
        const bright = Math.round(100 * Math.pow(0.58, t));
        const key = `${m.row}_${mc}`;
        const prev = activeCells.get(key);
        if (!prev || bright > prev.brightness) {
          activeCells.set(key, { color: hexToRgb(m.color), brightness: bright });
        }
      }
    }

    const cOff = { r: 22, g: 22, b: 26 };
    const updates = [];
    for (const h of layout.holds) {
      if (!h.enabled) continue;
      const hit = activeCells.get(`${h.row}_${h.col}`);
      if (hit) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: hit.color, brightness: hit.brightness });
      } else {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 0 });
      }
    }
    this.gameStatusLabel = `${rt.meteors.length} Meteors Incoming (Right → Left)`;
    return updates;
  }

  // ---- MEMORY TRAIL ENGINE ----
  _buildMemoryRounds(game, layout, seed, linkedRoute = null) {
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    const roundsCount = Math.max(1, Math.min(10, Number(game.rounds || 3)));
    const seqLen = Math.max(2, Math.min(20, Number(game.sequenceLength || 6)));
    const pool =
      game.selectedHolds?.length >= 2
        ? enabled.filter((h) => game.selectedHolds.includes(h.id))
        : linkedRoute?.selectedHoldIds?.length >= 2
          ? enabled.filter((h) => linkedRoute.selectedHoldIds.includes(h.id))
          : enabled;

    const rand = mulberry32(seed);
    const baseSeq = [];
    const available = [...pool];
    while (baseSeq.length < seqLen && available.length) {
      const idx = Math.floor(rand() * available.length);
      baseSeq.push(available.splice(idx, 1)[0]);
    }
    // Sort nicely bottom-to-top for natural climbing feel
    baseSeq.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

    const rounds = [];
    for (let r = 1; r <= roundsCount; r += 1) {
      const subLen = Math.max(2, Math.min(baseSeq.length, Math.ceil((baseSeq.length * r) / roundsCount)));
      const seq = baseSeq.slice(0, subLen);
      const frames = [];
      for (let i = 0; i < seq.length; i += 1) {
        frames.push({ round: r, totalRounds: roundsCount, phase: 'show', index: i, seq });
      }
      frames.push({ round: r, totalRounds: roundsCount, phase: 'recall', index: seq.length - 1, seq });
      frames.push({ round: r, totalRounds: roundsCount, phase: 'success', index: seq.length - 1, seq });
      rounds.push({ round: r, sequence: seq, frames });
    }
    return rounds;
  }

  _computeMemoryTrailFrame(game, layout, step) {
    const allFrames = this._memoryRounds.flatMap((r) => r.frames);
    const f = allFrames[step % Math.max(1, allFrames.length)];
    const cHighlight = hexToRgb(game.highlightColor || '#a78bfa');
    const cSuccess = hexToRgb(game.successColor || '#22c55e');
    const cOff = { r: 22, g: 22, b: 26 };

    const activeSeqIds = new Set(f.seq.slice(0, f.index + 1).map((h) => h.id));
    const currentId = f.seq[f.index]?.id;
    const updates = [];

    for (const h of layout.holds) {
      if (!h.enabled) continue;
      if (f.phase === 'recall') {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 5 });
      } else if (f.phase === 'success') {
        const inSeq = f.seq.some((s) => s.id === h.id);
        updates.push({
          led_address: h.ledAddress,
          hold_id: h.id,
          color: inSeq ? cSuccess : cOff,
          brightness: inSeq ? 95 : 0
        });
      } else if (h.id === currentId) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cHighlight, brightness: 100 });
      } else if (activeSeqIds.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cHighlight, brightness: 36 });
      } else {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 0 });
      }
    }

    this.gameRoute = f.seq;
    this.gameScore = f.round * 100 + (f.index + 1) * 20;
    this.gameStatusLabel = `Round ${f.round}/${f.totalRounds} · ${f.phase.toUpperCase()} (${f.index + 1}/${f.seq.length})`;
    return updates;
  }

  // ---- SNAKE GAME ENGINE ----
  _initSnakeRuntime(game, layout, seed) {
    const enabled = layout.holds.filter((h) => h.enabled !== false);
    const rows = [...new Set(enabled.map((h) => h.row))].sort((a, b) => a - b);
    const cols = [...new Set(enabled.map((h) => h.col))].sort((a, b) => a - b);
    const grid = new Map();
    for (const h of enabled) grid.set(`${h.row}_${h.col}`, h);

    const startRIdx = Math.floor(rows.length / 2);
    const startCIdx = Math.floor(cols.length / 3);
    const initLen = Math.max(2, Math.min(12, Number(game.snakeLength || 4)));

    const body = [];
    for (let i = 0; i < initLen; i += 1) {
      const ci = (startCIdx - i + cols.length) % cols.length;
      const h = grid.get(`${rows[startRIdx]}_${cols[ci]}`) || enabled[i % enabled.length];
      if (h) body.push({ rIdx: startRIdx, cIdx: ci, hold: h });
    }

    const rand = mulberry32(seed);
    const spawnFood = (occupiedIds) => {
      const free = enabled.filter((h) => !occupiedIds.has(h.id));
      const pick = free[Math.floor(rand() * free.length)] || enabled[0];
      return {
        rIdx: Math.max(0, rows.indexOf(pick.row)),
        cIdx: Math.max(0, cols.indexOf(pick.col)),
        hold: pick
      };
    };

    const occupied = new Set(body.map((b) => b.hold.id));
    const targetCnt = Math.max(1, Math.min(3, Number(game.targetCount || 1)));
    const foods = [];
    for (let i = 0; i < targetCnt; i += 1) {
      const f = spawnFood(occupied);
      foods.push(f);
      occupied.add(f.hold.id);
    }

    const dir = game.direction === 'up' ? [1, 0] : game.direction === 'down' ? [-1, 0] : game.direction === 'left' ? [0, -1] : [0, 1];
    this._snakeRuntime = {
      rows,
      cols,
      grid,
      body,
      foods,
      dir,
      rand,
      eaten: 0,
      collided: false,
      spawnFood
    };
  }

  _stepSnake(game) {
    const rt = this._snakeRuntime;
    if (!rt || rt.collided || !rt.body.length) return;
    const head = rt.body[0];
    const target = rt.foods[0];

    // Steer gently toward nearest food while keeping snake movement fluid
    const candidates = [
      rt.dir,
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    const wrap = game.boundaryRule !== 'wall_stop' && game.boundaryRule !== 'bounce';
    let chosen = null;
    let bestScore = Infinity;

    for (const [dr, dc] of candidates) {
      // Avoid 180 instant reversal
      if (dr === -rt.dir[0] && dc === -rt.dir[1]) continue;
      let nr = head.rIdx + dr;
      let nc = head.cIdx + dc;
      if (wrap) {
        nr = (nr + rt.rows.length) % rt.rows.length;
        nc = (nc + rt.cols.length) % rt.cols.length;
      } else if (nr < 0 || nr >= rt.rows.length || nc < 0 || nc >= rt.cols.length) {
        if (game.boundaryRule === 'bounce') {
          nr = Math.max(0, Math.min(rt.rows.length - 1, nr));
          nc = Math.max(0, Math.min(rt.cols.length - 1, nc));
        } else {
          continue;
        }
      }
      const nextHold = rt.grid.get(`${rt.rows[nr]}_${rt.cols[nc]}`);
      if (!nextHold) continue;
      const hitsSelf = game.selfCollision !== false && rt.body.slice(0, -1).some((b) => b.hold.id === nextHold.id);
      if (hitsSelf) continue;

      const dist = target ? Math.abs(nr - target.rIdx) + Math.abs(nc - target.cIdx) : 0;
      if (dist < bestScore) {
        bestScore = dist;
        chosen = { rIdx: nr, cIdx: nc, hold: nextHold, dir: [dr, dc] };
      }
    }

    if (!chosen) {
      rt.collided = true;
      return;
    }

    rt.dir = chosen.dir;
    rt.body.unshift({ rIdx: chosen.rIdx, cIdx: chosen.cIdx, hold: chosen.hold });

    const foodIdx = rt.foods.findIndex((f) => f.hold.id === chosen.hold.id);
    if (foodIdx >= 0) {
      rt.eaten += 1;
      const growth = game.growOnEat === false ? 0 : Math.max(0, Number(game.growthRate ?? 1));
      if (growth === 0) rt.body.pop();
      for (let g = 1; g < growth; g += 1) {
        rt.body.push({ ...rt.body[rt.body.length - 1] });
      }
      const occ = new Set(rt.body.map((b) => b.hold.id));
      rt.foods[foodIdx] = rt.spawnFood(occ);
    } else {
      rt.body.pop();
    }
  }

  _computeSnakeFrame(game, layout, step) {
    if (!this._snakeRuntime || step === 0) {
      if (step > 0) this._initSnakeRuntime(game, layout, this.seed);
    } else {
      this._stepSnake(game);
    }
    const rt = this._snakeRuntime;
    const cSnake = hexToRgb(game.snakeColor || '#22c55e');
    const cHead = lerpRgb(cSnake, { r: 255, g: 255, b: 255 }, 0.25);
    const cTarget = hexToRgb(game.targetColor || '#eab308');
    const cErr = hexToRgb(game.collisionColor || '#ef4444');
    const cOff = { r: 22, g: 22, b: 26 };

    const bodyIndex = new Map();
    rt.body.forEach((b, i) => {
      if (!bodyIndex.has(b.hold.id)) bodyIndex.set(b.hold.id, i);
    });
    const foodIds = new Set(rt.foods.map((f) => f.hold.id));

    const updates = [];
    for (const h of layout.holds) {
      if (!h.enabled) continue;
      if (bodyIndex.has(h.id)) {
        const idx = bodyIndex.get(h.id);
        const isHead = idx === 0;
        const bright = Math.max(35, Math.round(100 - (idx / Math.max(1, rt.body.length)) * 60));
        updates.push({
          led_address: h.ledAddress,
          hold_id: h.id,
          color: rt.collided ? cErr : isHead ? cHead : cSnake,
          brightness: isHead ? 100 : bright
        });
      } else if (foodIds.has(h.id)) {
        updates.push({
          led_address: h.ledAddress,
          hold_id: h.id,
          color: cTarget,
          brightness: step % 2 === 0 ? 100 : 70
        });
      } else {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 0 });
      }
    }

    this.gameRoute = rt.body.map((b) => b.hold);
    this.gameScore = rt.eaten * 10;
    this.gameStatusLabel = rt.collided ? 'Collision!' : `Len ${rt.body.length} · Targets ${rt.eaten}`;
    return updates;
  }

  // ---- ANIMATIONS & CLASSIC GAMES ----
  _computeAnimationFrame(anim, layout, step, totalSteps) {
    const holds = layout.holds.filter((h) => h.enabled);
    const targetSet = anim.targetHolds && anim.targetHolds.length ? new Set(anim.targetHolds) : null;
    const activeHolds = targetSet ? holds.filter((h) => targetSet.has(h.id)) : holds;
    const c1 = hexToRgb(anim.color || '#8b5cf6');
    const c2 = hexToRgb(anim.secondaryColor || '#38bdf8');
    const palette = anim.colors && anim.colors.length ? anim.colors.map(hexToRgb) : [c1, c2];
    const baseBright = Math.max(10, Math.min(100, Number(anim.brightness ?? 85)));
    const t = totalSteps > 1 ? step / totalSteps : 0;
    const dir = anim.direction || 'left_right';
    const rev = dir === 'reverse' || dir === 'right_left' || dir === 'top_bottom';
    const rand = mulberry32(this.seed + step * 31);

    const updates = [];
    if (targetSet) {
      for (const h of holds) {
        if (!targetSet.has(h.id)) {
          updates.push({ led_address: h.ledAddress, hold_id: h.id, color: { r: 22, g: 22, b: 26 }, brightness: 10 });
        }
      }
    }

    const totalActive = Math.max(1, activeHolds.length);
    const maxCols = Math.max(1, layout.columns - 1);
    const maxRows = Math.max(1, layout.rows - 1);
    const spatialAxis = (h) => {
      const cf = (h.col - 1) / maxCols;
      const rf = (h.row - 1) / maxRows;
      if (dir === 'right_left') return 1 - cf;
      if (dir === 'bottom_top') return rf;
      if (dir === 'top_bottom') return 1 - rf;
      if (dir === 'center_out') return Math.hypot(cf - 0.5, rf - 0.5) * 1.42;
      return cf;
    };

    if (anim.type === 'custom_sequence' && anim.steps && anim.steps.length) {
      const curStep = anim.steps[step % anim.steps.length];
      const stepColor = hexToRgb(curStep.color || '#8b5cf6');
      const stepHoldSet = curStep.holdIds && curStep.holdIds.length ? new Set(curStep.holdIds) : null;
      for (const h of activeHolds) {
        const lit = !stepHoldSet || stepHoldSet.has(h.id);
        updates.push({
          led_address: h.ledAddress,
          hold_id: h.id,
          color: lit ? stepColor : { r: 24, g: 24, b: 28 },
          brightness: lit ? baseBright : 0
        });
      }
      return updates;
    }

    const orderedHolds = orderHoldsByDirection(activeHolds, layout, dir);
    const orderedIdxMap = new Map(orderedHolds.map((h, i) => [h.id, i]));
    const marqueeCols = anim.type === 'text_marquee' ? buildMarqueeColumns(anim.text || 'CLIMBFIT', layout.columns) : null;
    const glyphTopRow = Math.min(layout.rows, Math.floor((layout.rows + 7) / 2));

    activeHolds.forEach((h) => {
      const idx = orderedIdxMap.get(h.id) ?? 0;
      let color = palette[0];
      let brightness = baseBright;

      switch (anim.type) {
        case 'text_marquee': {
          const glyphRow = glyphTopRow - h.row; // 0 = top row of glyph, 6 = bottom row
          if (glyphRow >= 0 && glyphRow < 7 && marqueeCols) {
            const scrollIdx = (step + (h.col - 1)) % marqueeCols.length;
            const colMask = marqueeCols[scrollIdx] || 0;
            const lit = Boolean((colMask >> glyphRow) & 1);
            if (lit) {
              color = lerpRgb(c1, c2, (h.col - 1) / Math.max(1, layout.columns - 1));
              brightness = baseBright;
            } else {
              color = { r: 22, g: 22, b: 26 };
              brightness = 0;
            }
          } else {
            color = { r: 22, g: 22, b: 26 };
            brightness = 0;
          }
          break;
        }
        case 'static':
          color = palette[0];
          break;
        case 'cycle': {
          color = hsvToRgb((t * 360) % 360, 0.92, 1);
          break;
        }
        case 'breathing': {
          const factor = 0.12 + 0.88 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
          brightness = Math.round(baseBright * factor);
          color = lerpRgb(c1, c2, 0.5 - 0.5 * Math.cos(t * Math.PI));
          break;
        }
        case 'blink': {
          const on = step % 2 === 0;
          color = on ? c1 : { r: 18, g: 18, b: 22 };
          brightness = on ? baseBright : 0;
          break;
        }
        case 'pulse': {
          const pWave = Math.max(0, Math.sin(t * Math.PI));
          brightness = Math.round(20 + (baseBright - 20) * pWave);
          color = c1;
          break;
        }
        case 'rainbow': {
          const axis = spatialAxis(h);
          const hue = (axis * 300 + t * 360) % 360;
          color = hsvToRgb(hue, 0.92, 1);
          break;
        }
        case 'wave': {
          const phase = (spatialAxis(h) - t) % 1;
          const absP = phase < 0 ? phase + 1 : phase;
          const mix = 0.5 - 0.5 * Math.cos(absP * Math.PI * 2);
          color = lerpRgb(c1, c2, mix);
          break;
        }
        case 'ripple': {
          const dist = Math.hypot((h.col - 1) / maxCols - 0.5, (h.row - 1) / maxRows - 0.5) * 1.42;
          const ring = Math.abs(((dist - t) % 1 + 1) % 1);
          const band = ring < 0.22 ? 1 - ring / 0.22 : 0;
          color = lerpRgb(c2, c1, band);
          brightness = band > 0 ? baseBright : Math.round(baseBright * 0.22);
          break;
        }
        case 'rain': {
          const dropY = ((h.col * 7 + step * 2) % Math.max(4, layout.rows + 3));
          const curRow = rev ? h.row : layout.rows + 1 - h.row;
          const d = Math.abs(curRow - dropY);
          if (d <= 2) {
            color = d === 0 ? c1 : c2;
            brightness = d === 0 ? baseBright : Math.round(baseBright * (d === 1 ? 0.65 : 0.3));
          } else {
            color = { r: 22, g: 22, b: 26 };
            brightness = 0;
          }
          break;
        }
        case 'sparkle': {
          const n = ((h.id * 2654435761 + step * 11) >>> 0) % 11;
          if (n === 0) {
            color = c1;
            brightness = baseBright;
          } else if (n === 1) {
            color = c2;
            brightness = Math.round(baseBright * 0.8);
          } else {
            color = c2;
            brightness = Math.round(baseBright * 0.14);
          }
          break;
        }
        case 'crossfire': {
          const waveA = (h.col + step) % Math.max(3, Math.floor(layout.columns / 2)) === 0;
          const waveB = (h.row + step) % Math.max(3, Math.floor(layout.rows / 2)) === 0;
          if (waveA && waveB) {
            color = { r: 255, g: 255, b: 255 };
            brightness = baseBright;
          } else if (waveA) {
            color = c1;
            brightness = baseBright;
          } else if (waveB) {
            color = c2;
            brightness = Math.round(baseBright * 0.85);
          } else {
            color = { r: 22, g: 22, b: 26 };
            brightness = 8;
          }
          break;
        }
        case 'chase': {
          const head = step % totalActive;
          const dist = (head - idx + totalActive) % totalActive;
          const tailLen = Math.max(6, Math.min(24, Math.round(totalActive * 0.08)));
          if (dist < tailLen) {
            color = lerpRgb(c1, c2, dist / tailLen);
            brightness = Math.round(baseBright * (1 - dist / tailLen));
          } else {
            color = { r: 22, g: 22, b: 26 };
            brightness = 0;
          }
          break;
        }
        case 'sequential': {
          const litCount = (step % totalActive) + 1;
          const lit = idx < litCount;
          color = lit ? lerpRgb(c1, c2, idx / totalActive) : { r: 22, g: 22, b: 26 };
          brightness = lit ? baseBright : 0;
          break;
        }
        case 'random': {
          const hit = rand() > 0.65;
          color = hit ? palette[Math.floor(rand() * palette.length)] : { r: 22, g: 22, b: 26 };
          brightness = hit ? baseBright : 0;
          break;
        }
        case 'transition': {
          color = lerpRgb(c1, c2, 0.5 - 0.5 * Math.cos(t * Math.PI * 2));
          break;
        }
        case 'gradient': {
          color = lerpRgb(c1, c2, spatialAxis(h));
          break;
        }
        default:
          color = c1;
      }

      updates.push({ led_address: h.ledAddress, hold_id: h.id, color, brightness });
    });

    return updates;
  }

  _buildGameRoute(game, layout, seed, linkedRoute = null) {
    const enabledHolds = layout.holds.filter((h) => h.enabled);
    if (!enabledHolds.length) return [];

    const sourceIds = game.selectedHolds?.length >= 2 ? game.selectedHolds : linkedRoute?.selectedHoldIds;
    if (sourceIds && sourceIds.length >= 2) {
      const selSet = new Set(sourceIds);
      return enabledHolds
        .filter((h) => selSet.has(h.id))
        .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
    }

    const rand = mulberry32(seed);
    const byRow = new Map();
    for (const h of enabledHolds) {
      if (!byRow.has(h.row)) byRow.set(h.row, []);
      byRow.get(h.row).push(h);
    }
    const sortedRows = Array.from(byRow.keys()).sort((a, b) => a - b);
    const stride = Math.max(1, Math.floor(sortedRows.length / 8));
    const route = [];
    for (let i = 0; i < sortedRows.length; i += stride) {
      const rowHolds = byRow.get(sortedRows[i]);
      const pick = rowHolds[Math.floor(rand() * rowHolds.length)];
      if (pick) route.push(pick);
    }
    if (route.length < 3 && enabledHolds.length >= 3) {
      return enabledHolds.slice(0, Math.min(8, enabledHolds.length));
    }
    return route;
  }

  _computeGameFrame(game, layout, route, step) {
    const cStart = hexToRgb(game.startColor || '#22c55e');
    const cActive = hexToRgb(game.activeColor || '#8b5cf6');
    const cFinish = hexToRgb(game.finishColor || '#ef4444');
    const cOff = { r: 22, g: 22, b: 26 };

    const routeIds = new Set(route.map((h) => h.id));
    const updates = [];
    const activeHold = route[step % Math.max(1, route.length)];

    for (const h of layout.holds) {
      if (!h.enabled) continue;
      if (!routeIds.has(h.id)) {
        updates.push({ led_address: h.ledAddress, hold_id: h.id, color: cOff, brightness: 0 });
        continue;
      }
      const routeIdx = route.findIndex((r) => r.id === h.id);
      const isStart = routeIdx === 0;
      const isFinish = routeIdx === route.length - 1;
      const isCurrent = activeHold && activeHold.id === h.id;

      let color = cActive;
      let brightness = 70;
      if (game.id === 'game_reaction' || game.id === 'game_follow') {
        if (isCurrent) {
          color = isStart ? cStart : isFinish ? cFinish : cActive;
          brightness = 100;
        } else if (routeIdx < step) {
          color = cStart;
          brightness = 35;
        } else {
          color = cActive;
          brightness = 18;
        }
      } else {
        color = isStart ? cStart : isFinish ? cFinish : cActive;
        brightness = isCurrent ? 100 : 65;
      }

      updates.push({ led_address: h.ledAddress, hold_id: h.id, color, brightness });
    }
    return updates;
  }
}
