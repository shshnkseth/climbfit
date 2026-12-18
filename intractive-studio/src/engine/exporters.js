/**
 * Validation & Export Engine (Arduino C/C++, Project JSON, CSV Hold/LED Map).
 * Enforces hardware & protocol compatibility checks before emitting firmware code.
 */

import { ANIMATION_TYPES, CONTROLLER_PROFILES, LED_CHIPSETS, PROTOCOL_VERSION } from './constants.js?v=1';
import { hexToRgb } from './protocol.js?v=1';

/**
 * Compute comprehensive wall & LED statistics + hardware compatibility validation.
 */
export function validateAndComputeStats(layout, hardware, animations = [], games = []) {
  const holds = layout?.holds || [];
  const totalHolds = holds.length;
  const activeHolds = holds.filter((h) => h.enabled).length;
  const disabledHolds = totalHolds - activeHolds;
  const totalLeds = holds.reduce((s, h) => s + Math.max(1, h.ledChannels || 1), 0);

  const uniqueColorsSet = new Set(holds.filter((h) => h.enabled).map((h) => (h.color || '#27272e').toLowerCase()));
  const animationAssigned = holds.filter((h) => Boolean(h.animationId)).length;
  const gameAssigned = holds.filter((h) => Boolean(h.gameId)).length;
  const unassignedHolds = holds.filter((h) => h.ledAddress === null || h.ledAddress === undefined || h.ledAddress < 0).length;

  // Duplicate LED address check
  const seenAddr = new Map();
  const duplicateAddresses = [];
  let maxAddr = -1;
  for (const h of holds) {
    if (h.ledAddress !== null && h.ledAddress !== undefined) {
      if (h.ledAddress > maxAddr) maxAddr = h.ledAddress;
      if (seenAddr.has(h.ledAddress)) {
        duplicateAddresses.push(h.ledAddress);
      } else {
        seenAddr.set(h.ledAddress, h.id);
      }
    }
  }

  const controller = CONTROLLER_PROFILES.find((c) => c.id === hardware.controller) || CONTROLLER_PROFILES[0];
  const chipset = LED_CHIPSETS.find((c) => c.id === hardware.ledType) || LED_CHIPSETS[0];
  const pinValid = Number.isInteger(Number(hardware.dataPin)) && Number(hardware.dataPin) >= 0 && Number(hardware.dataPin) <= 48;
  const capacityOk = totalLeds <= controller.maxLeds && maxAddr < controller.maxLeds;
  const dupOk = duplicateAddresses.length === 0;
  const unassignedOk = unassignedHolds === 0;

  const supportedAnimIds = new Set(ANIMATION_TYPES.filter((a) => a.espSupported).map((a) => a.id));
  const unsupportedAnims = animations.filter((a) => !supportedAnimIds.has(a.type));
  const animCompatOk = unsupportedAnims.length === 0;
  const orderOk = chipset.colorOrders.includes(hardware.colorOrder);

  // Power estimation (Watts & 5V/12V Amps considering brightness cap)
  const brightnessFactor = Math.max(0.05, Math.min(1, (hardware.brightnessLimit || 85) / 100));
  const estimatedPeakWatts = Math.round(totalLeds * chipset.wattsPerLedFull * brightnessFactor * 10) / 10;
  const supplyVolts = chipset.id === 'WS2811' ? 12 : 5;
  const estimatedPeakAmps = Math.round((estimatedPeakWatts / supplyVolts) * 10) / 10;
  const psuSufficient = (hardware.powerSupplyAmps || 20) >= estimatedPeakAmps;

  const checks = [
    { id: 'pin', label: `Controller data pin configured (GPIO ${hardware.dataPin})`, passed: pinValid, severity: 'error' },
    { id: 'dup', label: `Zero duplicate LED addresses (${duplicateAddresses.length} duplicates)`, passed: dupOk, severity: 'error' },
    { id: 'unassigned', label: `All holds mapped to LED addresses (${unassignedHolds} unmapped)`, passed: unassignedOk, severity: 'error' },
    {
      id: 'capacity',
      label: `LED count (${totalLeds}) within ${controller.id} capacity (${controller.maxLeds})`,
      passed: capacityOk,
      severity: 'error'
    },
    { id: 'order', label: `Color format (${hardware.colorOrder}) matches ${chipset.id}`, passed: orderOk, severity: 'warning' },
    { id: 'anim', label: `All ${animations.length} animations supported by target firmware`, passed: animCompatOk, severity: 'warning' },
    {
      id: 'psu',
      label: `PSU (${hardware.powerSupplyAmps || 20}A) vs est. ${estimatedPeakAmps}A @ ${brightnessFactor * 100}% cap`,
      passed: psuSufficient,
      severity: 'warning'
    }
  ];

  const hasBlockingErrors = checks.some((c) => !c.passed && c.severity === 'error');

  return {
    stats: {
      totalHolds,
      activeHolds,
      disabledHolds,
      totalLeds,
      uniqueColors: uniqueColorsSet.size,
      animationAssigned,
      gameAssigned,
      unassignedHolds,
      duplicateAddressesCount: duplicateAddresses.length,
      duplicateAddresses,
      estimatedPeakWatts,
      estimatedPeakAmps,
      supplyVolts
    },
    checks,
    hasBlockingErrors,
    canGenerateArduino: !hasBlockingErrors
  };
}

/**
 * Generate compilable Arduino C/C++ sketch matching shared Protocol v1.0 & Hold-to-LED map.
 */
export function generateArduinoCode(state, validationReport) {
  if (!validationReport.canGenerateArduino) {
    const failed = validationReport.checks.filter((c) => !c.passed && c.severity === 'error').map((c) => `//  - ${c.label}`);
    return [
      '// CANNOT GENERATE VERIFIED ARDUINO CODE — FIX BLOCKING HARDWARE ERRORS FIRST:',
      ...failed,
      '// Update Hardware Settings or Hold LED Address Mapping in the Inspector.'
    ].join('\n');
  }

  const { activeLayout, hardware, animations, games, docTitle } = state;
  const totalLeds = validationReport.stats.totalLeds;
  const holds = activeLayout.holds;
  const chipsetMacro = hardware.ledType === 'SK6812' ? 'NEO_GRBW' : hardware.ledType === 'WS2811' ? 'WS2811' : 'WS2812B';
  const colorOrder = hardware.colorOrder || 'GRB';

  const holdMapLines = [];
  for (let i = 0; i < holds.length; i += 12) {
    const slice = holds.slice(i, i + 12).map((h) => String(h.ledAddress).padStart(3, ' '));
    holdMapLines.push('  ' + slice.join(', ') + (i + 12 < holds.length ? ',' : ''));
  }

  const initColorLines = [];
  for (const h of holds) {
    if (h.enabled && h.color && h.color.toLowerCase() !== '#27272e') {
      const { r, g, b } = hexToRgb(h.color);
      initColorLines.push(`  setHoldColor(${h.id}, ${r}, ${g}, ${b}, ${h.brightness ?? 80});`);
    }
  }

  return `/*
 * Intractive Studio — ClimbFit Programmable Wall Firmware
 * Project: ${docTitle || 'intractive-studio'}
 * Layout:  ${activeLayout.name} (${activeLayout.widthFt}x${activeLayout.heightFt} ft, ${holds.length} holds)
 * Shared Protocol Version: ${PROTOCOL_VERSION}
 * Generated: ${new Date().toISOString()}
 */

#include <Arduino.h>
#include <FastLED.h>
#include <ArduinoJson.h>

#define PROTOCOL_VERSION "${PROTOCOL_VERSION}"
#define CONTROLLER_ID    "${hardware.controller}"
#define DATA_PIN         ${hardware.dataPin}
#define NUM_HOLDS        ${holds.length}
#define NUM_LEDS         ${totalLeds}
#define MAX_BRIGHTNESS   ${Math.round(((hardware.brightnessLimit || 85) / 100) * 255)}

CRGB leds[NUM_LEDS];

// Hold ID (1..NUM_HOLDS) -> Physical LED address mapping (${activeLayout.wiringMode || 'series'})
const uint16_t HOLD_TO_LED[NUM_HOLDS] = {
${holdMapLines.join('\n')}
};

uint8_t currentAnimMode = 0; // 0=Static, 1=Breathe, 2=Wave, 3=Rainbow

void emitTelemetry(const char* type, const char* cmdId, int ledAddr, const char* status, const char* detail) {
  StaticJsonDocument<256> doc;
  doc["protocol_version"] = PROTOCOL_VERSION;
  doc["type"] = type;
  doc["controller_id"] = CONTROLLER_ID;
  if (cmdId) doc["command_id"] = cmdId;
  if (ledAddr >= 0) doc["led_address"] = ledAddr;
  doc["status"] = status;
  doc["detail"] = detail;
  serializeJson(doc, Serial);
  Serial.println();
}

void setLedAddressColor(int ledAddr, uint8_t r, uint8_t g, uint8_t b, uint8_t pctBright) {
  if (ledAddr < 0 || ledAddr >= NUM_LEDS) return;
  uint8_t scale = map(constrain(pctBright, 0, 100), 0, 100, 0, 255);
  leds[ledAddr] = CRGB((r * scale) / 255, (g * scale) / 255, (b * scale) / 255);
}

void setHoldColor(int holdId, uint8_t r, uint8_t g, uint8_t b, uint8_t pctBright) {
  if (holdId < 1 || holdId > NUM_HOLDS) return;
  setLedAddressColor(HOLD_TO_LED[holdId - 1], r, g, b, pctBright);
}

void applyInitialHoldMap() {
  fill_solid(leds, NUM_LEDS, CRGB::Black);
${initColorLines.length ? initColorLines.slice(0, 60).join('\n') : '  // No custom static hold colors pre-assigned'}
  FastLED.show();
}

void processProtocolCommand(const char* jsonLine) {
  StaticJsonDocument<1024> cmd;
  DeserializationError err = deserializeJson(cmd, jsonLine);
  if (err) {
    emitTelemetry("error", nullptr, -1, "error", "ERR_INVALID_JSON");
    return;
  }
  const char* ver = cmd["protocol_version"] | "";
  const char* type = cmd["type"] | "";
  const char* cmdId = cmd["command_id"] | "cmd_0000";
  if (strcmp(ver, PROTOCOL_VERSION) != 0) {
    emitTelemetry("error", cmdId, -1, "error", "ERR_PROTOCOL_MISMATCH");
    return;
  }

  if (strcmp(type, "led_update") == 0) {
    int addr = cmd["led_address"] | -1;
    uint8_t r = cmd["color"]["r"] | 0;
    uint8_t g = cmd["color"]["g"] | 0;
    uint8_t b = cmd["color"]["b"] | 0;
    uint8_t br = cmd["brightness"] | 85;
    setLedAddressColor(addr, r, g, b, br);
    FastLED.show();
    emitTelemetry("led_status", cmdId, addr, "success", "led_update applied");
  } else if (strcmp(type, "bulk_led_update") == 0) {
    JsonArray updates = cmd["updates"].as<JsonArray>();
    for (JsonObject u : updates) {
      int addr = u["led_address"] | -1;
      setLedAddressColor(addr, u["color"]["r"] | 0, u["color"]["g"] | 0, u["color"]["b"] | 0, u["brightness"] | 85);
    }
    FastLED.show();
    emitTelemetry("ack", cmdId, -1, "success", "bulk_led_update applied");
  } else if (strcmp(type, "clear_grid") == 0) {
    fill_solid(leds, NUM_LEDS, CRGB::Black);
    FastLED.show();
    emitTelemetry("ack", cmdId, -1, "success", "grid cleared");
  } else if (strcmp(type, "heartbeat") == 0) {
    emitTelemetry("heartbeat", cmdId, -1, "success", "online");
  } else {
    emitTelemetry("ack", cmdId, -1, "success", type);
  }
}

void setup() {
  Serial.begin(115200);
  FastLED.addLeds<${chipsetMacro}, DATA_PIN, ${colorOrder}>(leds, NUM_LEDS);
  FastLED.setBrightness(MAX_BRIGHTNESS);
  applyInitialHoldMap();
  emitTelemetry("controller_info", "boot", -1, "online", "Firmware initialized");
}

void loop() {
  if (Serial.available()) {
    String line = Serial.readStringUntil('\\n');
    line.trim();
    if (line.length() > 0) processProtocolCommand(line.c_str());
  }
}
`;
}

export function generateProjectJson(state, validationReport) {
  return JSON.stringify(
    {
      schema: `climbfit.intractive-studio/${PROTOCOL_VERSION}`,
      exportedAt: new Date().toISOString(),
      projectTitle: state.docTitle,
      layout: state.activeLayout,
      hardware: state.hardware,
      animations: state.animations,
      games: state.games,
      agents: state.agents,
      stats: validationReport.stats
    },
    null,
    2
  );
}

export function generateHoldCsv(layout) {
  const rows = [
    'hold_id,row,col,x_mm,y_mm,physical_shape,hold_type,color_hex,brightness,led_address,led_channels,enabled,animation_id,game_id'
  ];
  for (const h of layout.holds) {
    rows.push(
      [
        h.id,
        h.row,
        h.col,
        h.x,
        h.y,
        h.physicalShape,
        h.holdType,
        h.color,
        h.brightness,
        h.ledAddress,
        h.ledChannels || 1,
        h.enabled ? '1' : '0',
        h.animationId || '',
        h.gameId || ''
      ].join(',')
    );
  }
  return rows.join('\n');
}

export function downloadTextFile(content, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return filename;
}
