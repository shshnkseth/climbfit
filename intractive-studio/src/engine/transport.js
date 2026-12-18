/**
 * Shared Transport Adapter & Device Monitor Logger.
 * Routes all LED/animation/game protocol packets through either:
 *   1) Simulation Mode (VirtualEspController digital twin)
 *   2) Hardware Mode (WebSocket bridge to physical ESP controller)
 * Never mixes simulated telemetry with physical telemetry.
 */

import { VirtualEspController } from './virtual-esp.js?v=14';
import { createProtocolCommand, createTelemetryPacket, hexToRgb } from './protocol.js?v=14';

export class StudioTransport {
  constructor() {
    this.mode = 'simulation'; // 'simulation' | 'hardware'
    this.virtualEsp = new VirtualEspController();
    this.ws = null;
    this.hardwareEndpoint = 'ws://192.168.4.1:81';
    this.hardwareConnected = false;
    this.hardwareError = '';

    // Web Bluetooth (BLE GATT UART for ESP32 / ClimbFit Wall)
    this.bleDevice = null;
    this.bleServer = null;
    this.bleTxChar = null;
    this.bleConnected = false;
    this.bleDeviceName = '';
    this.bleError = '';

    // Device Monitor logs (capped ring buffer)
    this.logs = [];
    this.maxLogs = 240;

    // Session recording
    this.recording = false;
    this.recordedSession = [];

    // Metrics tracking
    this.bytesSentWindow = [];
    this.cmdTimestamps = [];
    this.onChange = null;
    this.lastRenderMs = 0;

    // Hardware LED shadow buffer updated strictly from hardware telemetry/ACK
    this.hardwareLedBuffer = new Map();
  }

  subscribe(fn) {
    this.onChange = fn;
  }

  _notify() {
    if (this.onChange) this.onChange();
  }

  setMode(mode) {
    if (mode !== 'simulation' && mode !== 'hardware') return;
    this.mode = mode;
    if (mode === 'simulation') {
      this.disconnectHardware(true);
    }
    this._logEvent('INFO', {
      type: 'mode_switch',
      mode: this.mode,
      detail: `Switched transport mode to ${this.mode.toUpperCase()}`
    });
    this._notify();
  }

  /**
   * Synchronize a full wall layout into the active controller via init_grid protocol command.
   */
  async syncLayoutToController(layout, hardware) {
    if (this.mode === 'simulation') {
      this.virtualEsp.reset(layout, hardware);
    }
    const initCmd = createProtocolCommand('init_grid', {
      layout_id: layout.id,
      controller: hardware.controller,
      led_type: hardware.ledType,
      data_pin: hardware.dataPin,
      led_count: layout.holds.reduce((s, h) => s + Math.max(1, h.ledChannels || 1), 0),
      holds: layout.holds.map((h) => {
        const rgb = hexToRgb(h.color);
        return {
          hold_id: h.id,
          led_address: h.ledAddress,
          r: rgb.r,
          g: rgb.g,
          b: rgb.b,
          brightness: h.brightness,
          enabled: h.enabled
        };
      })
    });
    return this.sendCommand(initCmd);
  }

  /**
   * Send any protocol command through the shared TX -> Adapter -> RX telemetry path.
   */
  async sendCommand(cmd) {
    const serialized = JSON.stringify(cmd);
    const now = Date.now();
    this.cmdTimestamps.push(now);
    this.bytesSentWindow.push({ t: now, bytes: serialized.length });
    this._trimWindows(now);

    this._logEvent('TX', cmd);
    if (this.recording) {
      this.recordedSession.push({ dir: 'TX', atOffsetMs: now - this.recordStartMs, packet: cmd });
    }

    let telemetry;
    if (this.mode === 'simulation') {
      telemetry = await this.virtualEsp.receiveCommand(cmd);
      if (this.bleConnected && this.bleTxChar) {
        await this._sendBlePacket(serialized);
      }
    } else {
      telemetry = await this._sendHardwareCommand(cmd, serialized);
    }

    this._logEvent('RX', telemetry);
    if (this.recording) {
      this.recordedSession.push({ dir: 'RX', atOffsetMs: Date.now() - this.recordStartMs, packet: telemetry });
    }
    this._notify();
    return telemetry;
  }

  async sendHeartbeat() {
    return this.sendCommand(createProtocolCommand('heartbeat', { client_time: Date.now() }));
  }

  async connectBluetooth(serviceUuid = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', txUuid = '6e400002-b5a3-f393-e0a9-e50e24dcca9e') {
    this.bleError = '';
    if (typeof navigator === 'undefined' || !navigator.bluetooth) {
      this.bleError = 'Web Bluetooth requires Chrome, Edge, or Bluefy (HTTPS).';
      this._notify();
      return { ok: false, error: this.bleError };
    }
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { namePrefix: 'ClimbFit' },
          { namePrefix: 'ESP' },
          { services: [serviceUuid] }
        ],
        optionalServices: [serviceUuid, '0000ffe0-0000-1000-8000-00805f9b34fb']
      });
      this.bleDevice = device;
      device.addEventListener('gattserverdisconnected', () => {
        this.bleConnected = false;
        this.bleTxChar = null;
        this._notify();
      });
      const server = await device.gatt.connect();
      this.bleServer = server;
      const service = await server.getPrimaryService(serviceUuid);
      const txChar = await service.getCharacteristic(txUuid);
      this.bleTxChar = txChar;
      this.bleConnected = true;
      this.bleDeviceName = device.name || 'ClimbFit Wall';
      this._logEvent('INFO', { type: 'ble_connected', detail: `Paired with ${this.bleDeviceName}` });
      this._notify();
      return { ok: true, name: this.bleDeviceName };
    } catch (err) {
      this.bleConnected = false;
      this.bleError = err?.name === 'NotFoundError' ? 'Bluetooth pairing cancelled.' : String(err?.message || err);
      this._notify();
      return { ok: false, error: this.bleError };
    }
  }

  disconnectBluetooth() {
    try {
      if (this.bleDevice?.gatt?.connected) this.bleDevice.gatt.disconnect();
    } catch {
      // ignore
    }
    this.bleConnected = false;
    this.bleTxChar = null;
    this.bleDeviceName = '';
    this._logEvent('INFO', { type: 'ble_disconnected', detail: 'Bluetooth disconnected' });
    this._notify();
  }

  async _sendBlePacket(serialized) {
    if (!this.bleConnected || !this.bleTxChar) return;
    try {
      const enc = new TextEncoder().encode(serialized + '\n');
      const chunkSize = 180;
      for (let i = 0; i < enc.length; i += chunkSize) {
        const slice = enc.slice(i, i + chunkSize);
        if (this.bleTxChar.writeValueWithoutResponse) {
          await this.bleTxChar.writeValueWithoutResponse(slice);
        } else {
          await this.bleTxChar.writeValue(slice);
        }
      }
    } catch (err) {
      this.bleError = String(err?.message || 'BLE write error');
      this._notify();
    }
  }

  async connectHardware(endpoint) {
    this.hardwareEndpoint = (endpoint || this.hardwareEndpoint || 'ws://192.168.4.1:81').trim();
    this.hardwareError = '';
    this.disconnectHardware(true);

    return new Promise((resolve) => {
      try {
        const socket = new WebSocket(this.hardwareEndpoint);
        this.ws = socket;
        const timer = setTimeout(() => {
          if (!this.hardwareConnected) {
            this.hardwareError = `Connection timeout to ${this.hardwareEndpoint}`;
            try {
              socket.close();
            } catch {
              // ignore
            }
            const errTel = createTelemetryPacket({
              type: 'error',
              controller_id: 'physical_esp',
              mode: 'hardware',
              status: 'timeout',
              detail: this.hardwareError
            });
            this._logEvent('RX', errTel);
            this._notify();
            resolve(errTel);
          }
        }, 2500);

        socket.onopen = () => {
          clearTimeout(timer);
          this.hardwareConnected = true;
          this.hardwareError = '';
          const okTel = createTelemetryPacket({
            type: 'controller_info',
            controller_id: 'physical_esp',
            mode: 'hardware',
            status: 'online',
            detail: `Connected to hardware at ${this.hardwareEndpoint}`
          });
          this._logEvent('RX', okTel);
          this._notify();
          resolve(okTel);
        };

        socket.onmessage = (ev) => {
          try {
            const parsed = JSON.parse(ev.data);
            this._logEvent('RX', { ...parsed, mode: 'hardware' });
            this._notify();
          } catch {
            // Raw text packet fallback
            this._logEvent('RX', { type: 'raw', mode: 'hardware', status: 'info', detail: String(ev.data) });
            this._notify();
          }
        };

        socket.onerror = () => {
          clearTimeout(timer);
          this.hardwareConnected = false;
          this.hardwareError = `WebSocket error reaching ${this.hardwareEndpoint}`;
          const errTel = createTelemetryPacket({
            type: 'error',
            controller_id: 'physical_esp',
            mode: 'hardware',
            status: 'error',
            detail: this.hardwareError
          });
          this._logEvent('RX', errTel);
          this._notify();
          resolve(errTel);
        };

        socket.onclose = () => {
          this.hardwareConnected = false;
          this._notify();
        };
      } catch (err) {
        this.hardwareConnected = false;
        this.hardwareError = String(err?.message || 'Unable to open WebSocket');
        const errTel = createTelemetryPacket({
          type: 'error',
          controller_id: 'physical_esp',
          mode: 'hardware',
          status: 'error',
          detail: this.hardwareError
        });
        this._logEvent('RX', errTel);
        this._notify();
        resolve(errTel);
      }
    });
  }

  disconnectHardware(silent = false) {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.hardwareConnected = false;
    if (!silent) {
      this._logEvent(
        'RX',
        createTelemetryPacket({
          type: 'controller_info',
          controller_id: 'physical_esp',
          mode: 'hardware',
          status: 'disconnected',
          detail: 'Hardware controller disconnected'
        })
      );
      this._notify();
    }
  }

  async _sendHardwareCommand(cmd, serialized) {
    if (!this.ws || !this.hardwareConnected || this.ws.readyState !== 1) {
      this.hardwareError = 'No active physical ESP connection. Connect WebSocket or switch to Simulation Mode.';
      return createTelemetryPacket({
        type: 'error',
        controller_id: 'physical_esp',
        mode: 'hardware',
        command_id: cmd.command_id,
        led_address: cmd.led_address ?? null,
        status: 'offline',
        detail: this.hardwareError
      });
    }
    try {
      this.ws.send(serialized);
      // Mirror confirmed outgoing command in hardware shadow buffer
      if (cmd.type === 'led_update' && cmd.color) {
        this.hardwareLedBuffer.set(cmd.led_address, {
          led_address: cmd.led_address,
          hold_id: cmd.hold_id,
          ...cmd.color,
          brightness: cmd.brightness ?? 80,
          enabled: cmd.enabled !== false
        });
      } else if (cmd.type === 'bulk_led_update' && Array.isArray(cmd.updates)) {
        for (const u of cmd.updates) {
          this.hardwareLedBuffer.set(u.led_address, {
            led_address: u.led_address,
            hold_id: u.hold_id,
            ...u.color,
            brightness: u.brightness ?? 80,
            enabled: u.enabled !== false
          });
        }
      }
      return createTelemetryPacket({
        type: 'ack',
        controller_id: 'physical_esp',
        mode: 'hardware',
        command_id: cmd.command_id,
        led_address: cmd.led_address ?? null,
        status: 'sent',
        detail: `Dispatched ${cmd.type} to ${this.hardwareEndpoint}`
      });
    } catch (err) {
      this.hardwareError = String(err?.message || 'Hardware TX failure');
      return createTelemetryPacket({
        type: 'error',
        controller_id: 'physical_esp',
        mode: 'hardware',
        command_id: cmd.command_id,
        status: 'error',
        detail: this.hardwareError
      });
    }
  }

  /**
   * Authoritative LED state read by the wall canvas from the active transport!
   */
  getLedBuffer() {
    return this.mode === 'simulation' ? this.virtualEsp.ledBuffer : this.hardwareLedBuffer;
  }

  startRecording() {
    this.recording = true;
    this.recordStartMs = Date.now();
    this.recordedSession = [];
    this._notify();
  }

  stopRecording() {
    this.recording = false;
    this._notify();
    return this.recordedSession;
  }

  async replaySession(onProgress = null) {
    const txPackets = this.recordedSession.filter((r) => r.dir === 'TX');
    if (!txPackets.length) return 0;
    let replayed = 0;
    for (let i = 0; i < txPackets.length; i += 1) {
      const orig = txPackets[i].packet;
      const cloned = createProtocolCommand(orig.type, { ...orig }, {});
      await this.sendCommand(cloned);
      replayed += 1;
      if (onProgress) onProgress(i + 1, txPackets.length);
      await new Promise((r) => setTimeout(r, 40));
    }
    return replayed;
  }

  clearLogs() {
    this.logs = [];
    this._notify();
  }

  exportLogsJson() {
    return JSON.stringify(
      {
        mode: this.mode,
        exportedAt: new Date().toISOString(),
        controller: this.virtualEsp.getStatusSnapshot(),
        logs: this.logs
      },
      null,
      2
    );
  }

  exportLogsCsv() {
    const rows = ['seq,timestamp,direction,mode,type,command_id,led_address,status,processing_ms,detail'];
    for (const l of this.logs) {
      const detailClean = String(l.detail || '').replace(/"/g, '""');
      rows.push(
        `${l.seq},"${l.timestamp}",${l.dir},${l.mode},${l.type},${l.command_id || ''},${l.led_address ?? ''},${l.status || ''},${
          l.processing_ms ?? ''
        },"${detailClean}"`
      );
    }
    return rows.join('\n');
  }

  _logEvent(dir, pkt) {
    const entry = {
      seq: (this.logs[0]?.seq || 0) + 1,
      timestamp: pkt.timestamp || new Date().toISOString(),
      dir,
      mode: pkt.mode || this.mode,
      type: pkt.type || 'unknown',
      command_id: pkt.command_id || null,
      led_address: pkt.led_address ?? null,
      hold_id: pkt.hold_id ?? null,
      status: pkt.status || (dir === 'TX' ? 'sent' : 'ok'),
      processing_ms: pkt.processing_ms ?? null,
      detail: pkt.detail || (dir === 'TX' ? `${pkt.type} dispatched` : ''),
      payload: pkt
    };
    this.logs.unshift(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.length = this.maxLogs;
    }
  }

  _trimWindows(now) {
    const cutoff = now - 1000;
    while (this.cmdTimestamps.length && this.cmdTimestamps[0] < cutoff) this.cmdTimestamps.shift();
    while (this.bytesSentWindow.length && this.bytesSentWindow[0].t < cutoff) this.bytesSentWindow.shift();
  }

  getPerformanceMetrics() {
    const now = Date.now();
    this._trimWindows(now);
    const cmdsPerSec = this.cmdTimestamps.length;
    const bytesPerSec = this.bytesSentWindow.reduce((s, b) => s + b.bytes, 0);
    const vSnap = this.virtualEsp.getStatusSnapshot();
    const hwTargetHz = vSnap.targetRefreshHz || 60;
    return {
      mode: this.mode,
      browserRenderMs: this.lastRenderMs,
      cmdsPerSec,
      throughputKbps: Math.round(((bytesPerSec * 8) / 1000) * 10) / 10,
      simLatencyMs: this.virtualEsp.faults.latencyMs,
      expectedHwRefreshHz: hwTargetHz,
      expectedHwFrameBudgetMs: Math.round((1000 / hwTargetHz) * 10) / 10,
      ledsUpdatedTotal: vSnap.activeLedCount,
      queueSize: vSnap.queueSize,
      missedUpdates: vSnap.missedUpdates
    };
  }
}
