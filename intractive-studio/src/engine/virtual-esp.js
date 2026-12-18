/**
 * Virtual ESP32 Controller Simulator (Digital Twin)
 * Simulates controller lifecycle, LED buffer state, fault injection, and telemetry responses
 * using the exact same versioned JSON protocol intended for physical ESP firmware.
 */

import { createTelemetryPacket, hexToRgb, validateCommandSchema } from './protocol.js?v=13';

export class VirtualEspController {
  constructor() {
    this.controllerId = 'virtual_esp_01';
    this.firmwareVersion = 'v1.4.0-sim';
    this.startedAt = Date.now();
    this.connected = true;
    this.ledCount = 228;
    this.dataPin = 18;
    this.chipset = 'WS2812B';
    this.targetRefreshHz = 60;
    this.maxCapacity = 1024;

    // LED physical buffer keyed by led_address -> { r, g, b, brightness, enabled, holdId }
    this.ledBuffer = new Map();
    // Expected buffer (tracks what commands intended) to compare expected vs actual when faults occur
    this.expectedBuffer = new Map();
    // Reverse lookup holdId -> led_address
    this.holdToLed = new Map();

    this.state = 'IDLE'; // IDLE | RUNNING | PAUSED | DISCONNECTED
    this.lastCommand = null;
    this.lastTelemetry = null;
    this.commandCount = 0;
    this.errorCount = 0;
    this.droppedCount = 0;
    this.missedUpdates = 0;
    this.queueSize = 0;
    this.seenCommandIds = new Set();

    // Fault injection configuration (Simulation mode only)
    this.faults = {
      latencyMs: 0,
      packetLossPct: 0,
      disconnected: false,
      dropNextCommand: false,
      corruptNextPayload: false,
      timeoutTelemetry: false
    };

    this._rngState = 1337;
  }

  _nextRand() {
    let t = (this._rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  setFaults(patch) {
    this.faults = { ...this.faults, ...patch };
    this.connected = !this.faults.disconnected;
    if (!this.connected) {
      this.state = 'DISCONNECTED';
    } else if (this.state === 'DISCONNECTED') {
      this.state = 'IDLE';
    }
  }

  reset(layout = null, hardware = null) {
    this.startedAt = Date.now();
    this.ledBuffer.clear();
    this.expectedBuffer.clear();
    this.holdToLed.clear();
    this.seenCommandIds.clear();
    this.lastCommand = null;
    this.lastTelemetry = null;
    this.commandCount = 0;
    this.errorCount = 0;
    this.droppedCount = 0;
    this.missedUpdates = 0;
    this.queueSize = 0;
    this._rngState = 1337;
    this.connected = !this.faults.disconnected;
    this.state = this.connected ? 'IDLE' : 'DISCONNECTED';

    if (hardware) {
      this.dataPin = hardware.dataPin ?? 18;
      this.chipset = hardware.ledType || 'WS2812B';
      this.targetRefreshHz = hardware.refreshRateHz || 60;
      this.maxCapacity = hardware.maxControllerLeds || 1024;
    }

    if (layout && Array.isArray(layout.holds)) {
      this.ledCount = layout.holds.reduce((sum, h) => sum + Math.max(1, h.ledChannels || 1), 0);
      for (const h of layout.holds) {
        const rgb = hexToRgb(h.color);
        const entry = {
          led_address: h.ledAddress,
          hold_id: h.id,
          r: rgb.r,
          g: rgb.g,
          b: rgb.b,
          brightness: h.brightness ?? 80,
          enabled: h.enabled !== false
        };
        this.ledBuffer.set(h.ledAddress, { ...entry });
        this.expectedBuffer.set(h.ledAddress, { ...entry });
        this.holdToLed.set(h.id, h.ledAddress);
      }
    }

    return createTelemetryPacket({
      type: 'controller_info',
      controller_id: this.controllerId,
      status: this.connected ? 'online' : 'disconnected',
      detail: `Virtual ESP ${this.firmwareVersion} ready (${this.ledCount} LEDs on GPIO ${this.dataPin})`,
      extra: {
        firmware: this.firmwareVersion,
        led_count: this.ledCount,
        data_pin: this.dataPin
      }
    });
  }

  /**
   * Process one versioned protocol command and return telemetry result asynchronously
   * after applying simulated latency / fault injection.
   */
  async receiveCommand(rawCmd) {
    const startPerf = performance.now();
    this.queueSize += 1;

    // Update expected state BEFORE simulated drop/failure so user can diff expected vs actual
    this._recordExpected(rawCmd);

    if (this.faults.latencyMs > 0) {
      await new Promise((r) => setTimeout(r, this.faults.latencyMs));
    }

    this.queueSize = Math.max(0, this.queueSize - 1);
    const procMs = Math.max(1, Math.round(performance.now() - startPerf));

    // Disconnected check
    if (this.faults.disconnected || !this.connected) {
      this.errorCount += 1;
      this.missedUpdates += 1;
      const errPkt = createTelemetryPacket({
        type: 'error',
        controller_id: this.controllerId,
        command_id: rawCmd?.command_id || null,
        status: 'error',
        processing_ms: procMs,
        detail: 'ERR_DISCONNECTED: Virtual ESP controller is offline'
      });
      this.lastTelemetry = errPkt;
      return errPkt;
    }

    // Simulated packet loss
    const forcedDrop = this.faults.dropNextCommand;
    this.faults.dropNextCommand = false;
    if (forcedDrop || (this.faults.packetLossPct > 0 && this._nextRand() * 100 < this.faults.packetLossPct)) {
      this.droppedCount += 1;
      this.missedUpdates += 1;
      this.errorCount += 1;
      const dropPkt = createTelemetryPacket({
        type: 'error',
        controller_id: this.controllerId,
        command_id: rawCmd?.command_id || null,
        status: 'dropped',
        processing_ms: procMs,
        detail: 'ERR_PACKET_DROPPED: Simulated RF/Serial frame loss'
      });
      this.lastTelemetry = dropPkt;
      return dropPkt;
    }

    // Simulated timeout
    if (this.faults.timeoutTelemetry) {
      this.faults.timeoutTelemetry = false;
      this.errorCount += 1;
      const toPkt = createTelemetryPacket({
        type: 'error',
        controller_id: this.controllerId,
        command_id: rawCmd?.command_id || null,
        status: 'timeout',
        processing_ms: Math.max(procMs, 1500),
        detail: 'ERR_TELEMETRY_TIMEOUT: Controller did not ACK within 1500 ms'
      });
      this.lastTelemetry = toPkt;
      return toPkt;
    }

    let cmd = rawCmd;
    if (this.faults.corruptNextPayload) {
      this.faults.corruptNextPayload = false;
      cmd = { ...rawCmd, color: null, protocol_version: '0.0-bad' };
    }

    const schemaCheck = validateCommandSchema(cmd, this.maxCapacity);
    if (!schemaCheck.valid) {
      this.errorCount += 1;
      const badPkt = createTelemetryPacket({
        type: 'error',
        controller_id: this.controllerId,
        command_id: cmd?.command_id || null,
        led_address: cmd?.led_address ?? null,
        status: 'error',
        processing_ms: procMs,
        detail: `${schemaCheck.code}: ${schemaCheck.message}`
      });
      this.lastTelemetry = badPkt;
      return badPkt;
    }

    if (this.seenCommandIds.has(cmd.command_id)) {
      this.errorCount += 1;
      const dupPkt = createTelemetryPacket({
        type: 'error',
        controller_id: this.controllerId,
        command_id: cmd.command_id,
        status: 'duplicate_rejected',
        processing_ms: procMs,
        detail: `ERR_DUPLICATE_CMD_ID: ${cmd.command_id} already processed`
      });
      this.lastTelemetry = dupPkt;
      return dupPkt;
    }
    this.seenCommandIds.add(cmd.command_id);
    if (this.seenCommandIds.size > 2000) {
      const oldest = this.seenCommandIds.values().next().value;
      this.seenCommandIds.delete(oldest);
    }

    this.commandCount += 1;
    this.lastCommand = cmd;

    // Apply validated protocol command to virtual ESP LED buffer
    let updatedCount = 0;
    if (cmd.type === 'init_grid') {
      this.dataPin = cmd.data_pin ?? this.dataPin;
      this.chipset = cmd.led_type || this.chipset;
      this.ledCount = cmd.led_count ?? this.ledCount;
      if (Array.isArray(cmd.holds)) {
        this.ledBuffer.clear();
        this.holdToLed.clear();
        for (const h of cmd.holds) {
          this.ledBuffer.set(h.led_address, {
            led_address: h.led_address,
            hold_id: h.hold_id,
            r: h.r ?? 39,
            g: h.g ?? 39,
            b: h.b ?? 46,
            brightness: h.brightness ?? 80,
            enabled: h.enabled !== false
          });
          this.holdToLed.set(h.hold_id, h.led_address);
        }
        updatedCount = cmd.holds.length;
      }
    } else if (cmd.type === 'led_update') {
      const prev = this.ledBuffer.get(cmd.led_address) || { led_address: cmd.led_address, hold_id: cmd.hold_id ?? null };
      this.ledBuffer.set(cmd.led_address, {
        ...prev,
        hold_id: cmd.hold_id ?? prev.hold_id,
        r: cmd.color.r,
        g: cmd.color.g,
        b: cmd.color.b,
        brightness: cmd.brightness ?? prev.brightness ?? 80,
        enabled: cmd.enabled !== undefined ? Boolean(cmd.enabled) : true
      });
      updatedCount = 1;
    } else if (cmd.type === 'bulk_led_update') {
      for (const u of cmd.updates) {
        const prev = this.ledBuffer.get(u.led_address) || { led_address: u.led_address, hold_id: u.hold_id ?? null };
        this.ledBuffer.set(u.led_address, {
          ...prev,
          hold_id: u.hold_id ?? prev.hold_id,
          r: u.color.r,
          g: u.color.g,
          b: u.color.b,
          brightness: u.brightness ?? prev.brightness ?? 80,
          enabled: u.enabled !== undefined ? Boolean(u.enabled) : prev.enabled !== false
        });
        updatedCount += 1;
      }
    } else if (cmd.type === 'clear_grid') {
      for (const [addr, cell] of this.ledBuffer.entries()) {
        this.ledBuffer.set(addr, { ...cell, r: 24, g: 24, b: 28, brightness: 0 });
      }
      updatedCount = this.ledBuffer.size;
    } else if (cmd.type === 'play_animation' || cmd.type === 'game_event') {
      this.state = 'RUNNING';
    } else if (cmd.type === 'pause') {
      this.state = 'PAUSED';
    } else if (cmd.type === 'resume') {
      this.state = 'RUNNING';
    } else if (cmd.type === 'stop') {
      this.state = 'IDLE';
    }

    const activeLeds = Array.from(this.ledBuffer.values()).filter(
      (c) => c.enabled && c.brightness > 0 && (c.r > 28 || c.g > 28 || c.b > 32)
    ).length;

    const tel = createTelemetryPacket({
      type: cmd.type === 'led_update' ? 'led_status' : cmd.type === 'heartbeat' ? 'heartbeat' : 'ack',
      controller_id: this.controllerId,
      command_id: cmd.command_id,
      led_address: cmd.led_address ?? null,
      hold_id: cmd.hold_id ?? null,
      status: 'success',
      processing_ms: procMs,
      detail: `${cmd.type} ok (${updatedCount || activeLeds} LEDs)`,
      extra: {
        active_leds: activeLeds,
        uptime_ms: Date.now() - this.startedAt,
        controller_state: this.state
      }
    });
    this.lastTelemetry = tel;
    return tel;
  }

  _recordExpected(cmd) {
    if (!cmd || !cmd.type) return;
    if (cmd.type === 'led_update' && Number.isInteger(cmd.led_address) && cmd.color) {
      const prev = this.expectedBuffer.get(cmd.led_address) || { led_address: cmd.led_address, hold_id: cmd.hold_id ?? null };
      this.expectedBuffer.set(cmd.led_address, {
        ...prev,
        r: cmd.color.r,
        g: cmd.color.g,
        b: cmd.color.b,
        brightness: cmd.brightness ?? prev.brightness ?? 80,
        enabled: cmd.enabled !== false
      });
    } else if (cmd.type === 'bulk_led_update' && Array.isArray(cmd.updates)) {
      for (const u of cmd.updates) {
        if (!Number.isInteger(u.led_address) || !u.color) continue;
        const prev = this.expectedBuffer.get(u.led_address) || { led_address: u.led_address, hold_id: u.hold_id ?? null };
        this.expectedBuffer.set(u.led_address, {
          ...prev,
          r: u.color.r,
          g: u.color.g,
          b: u.color.b,
          brightness: u.brightness ?? prev.brightness ?? 80,
          enabled: u.enabled !== false
        });
      }
    } else if (cmd.type === 'clear_grid') {
      for (const [addr, cell] of this.expectedBuffer.entries()) {
        this.expectedBuffer.set(addr, { ...cell, r: 24, g: 24, b: 28, brightness: 0 });
      }
    }
  }

  /**
   * Compare expected command target buffer vs actual virtual ESP buffer.
   */
  diffExpectedVsActual() {
    const mismatches = [];
    for (const [addr, exp] of this.expectedBuffer.entries()) {
      const act = this.ledBuffer.get(addr);
      if (!act || exp.r !== act.r || exp.g !== act.g || exp.b !== act.b || exp.brightness !== act.brightness) {
        mismatches.push({
          led_address: addr,
          hold_id: exp.hold_id,
          expected: { r: exp.r, g: exp.g, b: exp.b, brightness: exp.brightness },
          actual: act ? { r: act.r, g: act.g, b: act.b, brightness: act.brightness } : null
        });
      }
    }
    return mismatches;
  }

  getStatusSnapshot() {
    const entries = Array.from(this.ledBuffer.values());
    const activeLedCount = entries.filter((e) => e.enabled && e.brightness > 0 && (e.r > 28 || e.g > 28 || e.b > 32)).length;
    return {
      controllerId: this.controllerId,
      firmwareVersion: this.firmwareVersion,
      connected: this.connected,
      state: this.state,
      ledCount: this.ledCount,
      activeLedCount,
      dataPin: this.dataPin,
      chipset: this.chipset,
      targetRefreshHz: this.targetRefreshHz,
      uptimeSec: Math.floor((Date.now() - this.startedAt) / 1000),
      commandCount: this.commandCount,
      errorCount: this.errorCount,
      droppedCount: this.droppedCount,
      missedUpdates: this.missedUpdates,
      queueSize: this.queueSize,
      lastCommand: this.lastCommand,
      lastTelemetry: this.lastTelemetry
    };
  }
}
