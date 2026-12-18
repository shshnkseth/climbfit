/**
 * Shared Versioned Command & Telemetry Protocol (v1.0)
 * Identical contract consumed by both the Virtual ESP Simulator and Physical ESP Controllers.
 */

import { PROTOCOL_VERSION } from './constants.js?v=10';

let cmdSeq = 0;

export function resetCommandSeq() {
  cmdSeq = 0;
}

export function nextCommandId() {
  cmdSeq += 1;
  return `cmd_${String(cmdSeq).padStart(4, '0')}`;
}

export function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r, g, b };
  }
  if (clean.length !== 6 || !/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 0, g: 0, b: 0 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

export function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Create a versioned command packet ready for Virtual ESP or Physical Hardware transport.
 */
export function createProtocolCommand(type, payload = {}, overrides = {}) {
  const packet = {
    protocol_version: PROTOCOL_VERSION,
    type,
    command_id: overrides.command_id || nextCommandId(),
    timestamp: overrides.timestamp || new Date().toISOString(),
    ...payload
  };
  return packet;
}

/**
 * Validate incoming command schema cleanly before transport execution.
 */
export function validateCommandSchema(cmd, maxLedAddress = 1024) {
  if (!cmd || typeof cmd !== 'object') {
    return { valid: false, code: 'ERR_INVALID_FRAME', message: 'Command payload is not an object' };
  }
  if (cmd.protocol_version !== PROTOCOL_VERSION) {
    return {
      valid: false,
      code: 'ERR_PROTOCOL_MISMATCH',
      message: `Unsupported protocol_version "${cmd.protocol_version}" (expected ${PROTOCOL_VERSION})`
    };
  }
  if (!cmd.type || typeof cmd.type !== 'string') {
    return { valid: false, code: 'ERR_MISSING_TYPE', message: 'Missing command type' };
  }
  if (!cmd.command_id || typeof cmd.command_id !== 'string') {
    return { valid: false, code: 'ERR_MISSING_CMD_ID', message: 'Missing command_id' };
  }

  if (cmd.type === 'led_update') {
    if (!Number.isInteger(cmd.led_address) || cmd.led_address < 0 || cmd.led_address >= maxLedAddress) {
      return {
        valid: false,
        code: 'ERR_LED_RANGE',
        message: `LED address ${cmd.led_address} out of range [0..${maxLedAddress - 1}]`
      };
    }
    if (!cmd.color || typeof cmd.color.r !== 'number' || typeof cmd.color.g !== 'number' || typeof cmd.color.b !== 'number') {
      return { valid: false, code: 'ERR_INVALID_COLOR', message: 'Missing RGB color channels {r,g,b}' };
    }
  }

  if (cmd.type === 'bulk_led_update') {
    if (!Array.isArray(cmd.updates)) {
      return { valid: false, code: 'ERR_INVALID_UPDATES', message: 'bulk_led_update requires updates[] array' };
    }
    for (const u of cmd.updates) {
      if (!Number.isInteger(u.led_address) || u.led_address < 0 || u.led_address >= maxLedAddress) {
        return {
          valid: false,
          code: 'ERR_LED_RANGE',
          message: `Bulk LED address ${u.led_address} out of range [0..${maxLedAddress - 1}]`
        };
      }
    }
  }

  return { valid: true };
}

/**
 * Create a standardized RX telemetry packet matching the shared schema.
 */
export function createTelemetryPacket({
  type = 'led_status',
  controller_id = 'virtual_esp_01',
  command_id = null,
  led_address = null,
  hold_id = null,
  status = 'success',
  processing_ms = 1,
  detail = '',
  mode = 'simulation',
  extra = {}
}) {
  return {
    protocol_version: PROTOCOL_VERSION,
    type,
    controller_id,
    mode,
    command_id,
    led_address,
    hold_id,
    status,
    processing_ms,
    detail,
    timestamp: new Date().toISOString(),
    ...extra
  };
}
