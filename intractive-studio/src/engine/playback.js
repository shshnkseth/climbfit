/**
 * Shared Animation & Game Execution Engine.
 * Evaluates animation keyframes or game steps deterministically, generates protocol commands,
 * and dispatches them exclusively through StudioTransport -> Virtual ESP or Physical Hardware.
 */

import { createProtocolCommand, hexToRgb } from './protocol.js?v=1';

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

export class SharedPlaybackEngine {
  constructor(transport) {
    this.transport = transport;
    this.timerId = null;
    this.status = 'stopped'; // 'stopped' | 'playing' | 'paused'
    this.kind = 'animation'; // 'animation' | 'game'
    this.stepIndex = 0;
    this.totalSteps = 24;
    this.elapsedMs = 0;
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
      stepIndex: this.stepIndex,
      totalSteps: this.totalSteps,
      elapsedMs: this.elapsedMs,
      remainingMs: Math.max(0, (this.totalSteps - this.stepIndex) * this.stepIntervalMs),
      speedMultiplier: this.speedMultiplier,
      loop: this.loop,
      seed: this.seed,
      targetName: this.activeTarget?.name || '',
      gameRoute: this.gameRoute,
      gameScore: this.gameScore
    };
  }

  async startAnimation(animation, layout, { speedMultiplier = 1, loop = true } = {}) {
    this.stop(true);
    this.kind = 'animation';
    this.activeTarget = animation;
    this.currentLayout = layout;
    this.speedMultiplier = speedMultiplier;
    this.loop = loop ?? animation.loop ?? true;
    this.stepIndex = 0;
    this.elapsedMs = 0;
    this.stepIntervalMs = Math.max(60, Math.round((320 - (animation.speed || 50) * 2.4) / this.speedMultiplier));
    const stepsLen = animation.type === 'custom_sequence' && animation.steps?.length ? animation.steps.length : Math.max(12, Math.round((animation.durationMs || 3000) / this.stepIntervalMs));
    this.totalSteps = Math.max(1, stepsLen);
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

  async startGame(game, layout, { seed = 1042, speedMultiplier = 1, loop = true } = {}) {
    this.stop(true);
    this.kind = 'game';
    this.activeTarget = game;
    this.currentLayout = layout;
    this.seed = seed;
    this.speedMultiplier = speedMultiplier;
    this.loop = loop;
    this.stepIndex = 0;
    this.elapsedMs = 0;
    this.gameScore = 0;
    this.stepIntervalMs = Math.max(160, Math.round((game.stepMs || 850) / this.speedMultiplier));
    this.gameRoute = this._buildGameRoute(game, layout, seed);
    this.totalSteps = Math.max(2, this.gameRoute.length);
    this.status = 'playing';

    await this.transport.sendCommand(
      createProtocolCommand('game_event', {
        game_id: game.id,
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
    const wasActive = this.status !== 'stopped';
    this.status = 'stopped';
    this.stepIndex = 0;
    this.elapsedMs = 0;
    if (!silent && wasActive) {
      await this.transport.sendCommand(createProtocolCommand('stop', { target_kind: this.kind }));
      if (this.currentLayout) {
        await this.transport.syncLayoutToController(this.currentLayout, {
          controller: this.transport.virtualEsp.controllerId,
          ledType: this.transport.virtualEsp.chipset,
          dataPin: this.transport.virtualEsp.dataPin
        });
      }
      this._emit();
    }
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
      if (this.stepIndex >= this.totalSteps) {
        if (this.loop) {
          this.stepIndex = 0;
        } else {
          await this.stop(false);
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
    } else {
      const updates = this._computeGameFrame(this.activeTarget, this.currentLayout, this.gameRoute, this.stepIndex);
      this.gameScore = (this.stepIndex + 1) * 100;
      await this.transport.sendCommand(
        createProtocolCommand('bulk_led_update', {
          game_id: this.activeTarget.id,
          step: this.stepIndex,
          updates
        })
      );
    }
  }

  _computeAnimationFrame(anim, layout, step, totalSteps) {
    const holds = layout.holds.filter((h) => h.enabled);
    const targetSet = anim.targetHolds && anim.targetHolds.length ? new Set(anim.targetHolds) : null;
    const activeHolds = targetSet ? holds.filter((h) => targetSet.has(h.id)) : holds;
    const palette = (anim.colors && anim.colors.length ? anim.colors : ['#8b5cf6']).map(hexToRgb);
    const baseBright = anim.brightness ?? 85;
    const t = totalSteps > 1 ? step / totalSteps : 0;
    const rev = anim.direction === 'reverse';
    const rand = mulberry32(this.seed + step * 31);

    const updates = [];
    // Dim non-targeted holds softly so target stands out
    if (targetSet) {
      for (const h of holds) {
        if (!targetSet.has(h.id)) {
          updates.push({ led_address: h.ledAddress, hold_id: h.id, color: { r: 22, g: 22, b: 26 }, brightness: 10 });
        }
      }
    }

    const totalActive = Math.max(1, activeHolds.length);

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

    activeHolds.forEach((h, idx) => {
      const pos = rev ? totalActive - 1 - idx : idx;
      let color = palette[0];
      let brightness = baseBright;

      switch (anim.type) {
        case 'static':
          color = palette[0];
          break;
        case 'breathing': {
          const factor = 0.15 + 0.85 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
          brightness = Math.round(baseBright * factor);
          color = palette[idx % palette.length];
          break;
        }
        case 'blink': {
          const on = step % 2 === 0;
          color = on ? palette[0] : { r: 18, g: 18, b: 22 };
          brightness = on ? baseBright : 0;
          break;
        }
        case 'pulse': {
          const pWave = Math.max(0, Math.sin(t * Math.PI));
          brightness = Math.round(20 + (baseBright - 20) * pWave);
          color = palette[0];
          break;
        }
        case 'rainbow': {
          const hue = ((pos * 360) / totalActive + t * 360) % 360;
          color = hsvToRgb(hue, 0.9, 1);
          break;
        }
        case 'wave': {
          const colPhase = (h.col / Math.max(1, layout.columns) + (rev ? -t : t)) % 1;
          const absP = colPhase < 0 ? colPhase + 1 : colPhase;
          const cIdx = Math.floor(absP * palette.length) % palette.length;
          const nIdx = (cIdx + 1) % palette.length;
          color = lerpRgb(palette[cIdx], palette[nIdx], (absP * palette.length) % 1);
          break;
        }
        case 'chase': {
          const head = step % totalActive;
          const dist = (pos - head + totalActive) % totalActive;
          const tailLen = Math.max(3, Math.round(totalActive * 0.12));
          if (dist < tailLen) {
            color = palette[dist % palette.length];
            brightness = Math.round(baseBright * (1 - dist / tailLen));
          } else {
            color = { r: 22, g: 22, b: 26 };
            brightness = 0;
          }
          break;
        }
        case 'sequential': {
          const litCount = ((step % totalActive) + 1);
          const lit = pos < litCount;
          color = lit ? palette[pos % palette.length] : { r: 22, g: 22, b: 26 };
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
          const c1 = palette[0];
          const c2 = palette[1] || { r: 34, g: 197, b: 94 };
          color = lerpRgb(c1, c2, 0.5 - 0.5 * Math.cos(t * Math.PI * 2));
          break;
        }
        case 'gradient': {
          const rowFrac = (h.row - 1) / Math.max(1, layout.rows - 1);
          const c1 = palette[0];
          const c2 = palette[1] || { r: 59, g: 130, b: 246 };
          color = lerpRgb(c1, c2, rowFrac);
          break;
        }
        default:
          color = palette[0];
      }

      updates.push({ led_address: h.ledAddress, hold_id: h.id, color, brightness });
    });

    return updates;
  }

  _buildGameRoute(game, layout, seed) {
    const enabledHolds = layout.holds.filter((h) => h.enabled);
    if (!enabledHolds.length) return [];

    // Use selectedHolds if configured on the game, else pick deterministic seeded route bottom->top
    if (game.selectedHolds && game.selectedHolds.length >= 2) {
      const selSet = new Set(game.selectedHolds);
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
