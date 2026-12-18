/**
 * Accurate Hardware Validation & Multi-Format Code Exporter
 * Generates ESP32/Arduino (.ino), C Header (.h), Project Config (.json), and Hold/LED Map (.csv)
 * mapped strictly to the active S/M/L/Custom grid and Series/Parallel LED order.
 */

import { CONTROLLER_PROFILES, LED_CHIPSETS, PROTOCOL_VERSION } from './constants.js?v=12';
import { hexToRgb } from './protocol.js?v=12';

export function validateAndComputeStats(layout, hardware) {
  const holds = layout?.holds || [];
  const totalHolds = holds.length;
  const activeHolds = holds.filter((h) => h.enabled !== false).length;
  const ledsPerHold = Math.max(1, Number(layout?.ledsPerHold || holds[0]?.ledChannels || 1));
  const totalLeds = holds.reduce((s, h) => s + Math.max(1, h.ledChannels || ledsPerHold), 0);

  const seenAddr = new Map();
  let duplicateAddressesCount = 0;
  let maxAddr = -1;
  for (const h of holds) {
    if (h.ledAddress !== null && h.ledAddress !== undefined) {
      if (h.ledAddress > maxAddr) maxAddr = h.ledAddress;
      if (seenAddr.has(h.ledAddress)) duplicateAddressesCount += 1;
      else seenAddr.set(h.ledAddress, h.id);
    }
  }

  const controller = CONTROLLER_PROFILES.find((c) => c.id === hardware.controller) || CONTROLLER_PROFILES[0];
  const pinValid = Number.isInteger(Number(hardware.dataPin)) && Number(hardware.dataPin) >= 0 && Number(hardware.dataPin) <= 48;
  const capacityOk = totalLeds <= controller.maxLeds && maxAddr < controller.maxLeds;
  const dupOk = duplicateAddressesCount === 0;

  return {
    stats: {
      totalHolds,
      activeHolds,
      totalLeds,
      ledsPerHold,
      rows: layout?.rows || 0,
      columns: layout?.columns || 0,
      wiringMode: layout?.wiringMode || 'series',
      duplicateAddressesCount
    },
    controller,
    canGenerateArduino: pinValid && capacityOk && dupOk
  };
}

/**
 * Generate accurate ESP32 / Arduino FastLED sketch with Series/Parallel LED mapping,
 * multi-LED-per-hold addressing, active route holds, and basic serial/game helper.
 */
export function generateArduinoCode(state, validationReport) {
  const { activeLayout, activeRoute, hardware, docTitle } = state;
  const { stats, controller } = validationReport;
  const holds = activeLayout.holds;
  const chipsetMacro = hardware.ledType === 'SK6812' ? 'NEO_GRBW' : hardware.ledType === 'WS2811' ? 'WS2811' : 'WS2812B';
  const colorOrder = hardware.colorOrder || (LED_CHIPSETS[0].colorOrders[0]);
  const brightByte = Math.min(255, Math.max(10, Math.round(((hardware.brightnessLimit || 85) / 100) * 255)));

  const warnBanner = !validationReport.canGenerateArduino
    ? `// WARNING: ${stats.totalLeds} LEDs vs ${controller.label} limit (${controller.maxLeds}) or pin/address issue.\n\n`
    : '';

  // Map hold ID -> base LED address (in exact Hold ID order 1..N)
  const holdToLed = holds.map((h) => h.ledAddress).join(', ');
  // Ordered Hold IDs sorted by actual physical LED daisy-chain index (0..N)
  const chainOrderHolds = [...holds].sort((a, b) => a.ledAddress - b.ledAddress).map((h) => h.id).join(', ');

  const routeIds = activeRoute?.selectedHoldIds || [];
  const startIds = activeRoute?.startHoldIds || [];
  const footIds = activeRoute?.footHoldIds || [];
  const finishIds = activeRoute?.finishHoldIds || [];
  const cRoute = hexToRgb(activeRoute?.color || '#3b82f6');
  const cStart = hexToRgb(activeRoute?.startColor || '#22c55e');
  const cFoot = hexToRgb(activeRoute?.footColor || '#eab308');
  const cFinish = hexToRgb(activeRoute?.finishColor || '#ef4444');

  return `${warnBanner}// ClimbFit Intractive Studio — ${docTitle || 'intractive-studio'}
// Board: ${controller.label} | Protocol: v${PROTOCOL_VERSION}
// Grid: ${activeLayout.presetKey} (${activeLayout.rows} rows x ${activeLayout.columns} cols)
// Wiring: ${stats.wiringMode === 'parallel' ? 'Parallel Rows' : 'Series Column Serpentine (LED 0 = bottom-left -> up col 1, down col 2)'}
// Holds: ${holds.length} | LEDs/Hold: ${stats.ledsPerHold} | Total LEDs: ${stats.totalLeds}

#include <FastLED.h>

#define LED_PIN        ${hardware.dataPin}
#define GRID_ROWS      ${activeLayout.rows}
#define GRID_COLS      ${activeLayout.columns}
#define HOLD_COUNT     ${holds.length}
#define LEDS_PER_HOLD  ${stats.ledsPerHold}
#define NUM_LEDS       ${stats.totalLeds}
#define MAX_BRIGHTNESS ${brightByte}

CRGB leds[NUM_LEDS];

// Base LED index for each Hold ID (0 = bottom-left, moving up col 1, then down col 2...)
const uint16_t HOLD_TO_LED[HOLD_COUNT] = {
  ${holdToLed}
};

// Hold IDs in physical LED wire order (LED 0 -> LED ${Math.max(0, stats.totalLeds - 1)})
const uint16_t CHAIN_HOLD_ORDER[HOLD_COUNT] = {
  ${chainOrderHolds}
};

// Active Route: ${activeRoute?.name || 'None'}
const uint16_t ROUTE_HOLDS[${Math.max(1, routeIds.length)}] = {${routeIds.length ? routeIds.join(', ') : '0'}};
const uint16_t START_HOLDS[${Math.max(1, startIds.length)}] = {${startIds.length ? startIds.join(', ') : '0'}};
const uint16_t FOOT_HOLDS[${Math.max(1, footIds.length)}] = {${footIds.length ? footIds.join(', ') : '0'}};
const uint16_t FINISH_HOLDS[${Math.max(1, finishIds.length)}] = {${finishIds.length ? finishIds.join(', ') : '0'}};

void setHoldColor(uint16_t holdId, CRGB color) {
  if (holdId >= HOLD_COUNT) return;
  uint16_t baseLed = HOLD_TO_LED[holdId];
  for (uint8_t k = 0; k < LEDS_PER_HOLD; k++) {
    if (baseLed + k < NUM_LEDS) leds[baseLed + k] = color;
  }
}

void showActiveRoute() {
  FastLED.clear();
  for (int i = 0; i < ${routeIds.length}; i++) setHoldColor(ROUTE_HOLDS[i], CRGB(${cRoute.r}, ${cRoute.g}, ${cRoute.b}));
  for (int i = 0; i < ${footIds.length}; i++) setHoldColor(FOOT_HOLDS[i], CRGB(${cFoot.r}, ${cFoot.g}, ${cFoot.b}));
  for (int i = 0; i < ${startIds.length}; i++) setHoldColor(START_HOLDS[i], CRGB(${cStart.r}, ${cStart.g}, ${cStart.b}));
  for (int i = 0; i < ${finishIds.length}; i++) setHoldColor(FINISH_HOLDS[i], CRGB(${cFinish.r}, ${cFinish.g}, ${cFinish.b}));
  FastLED.show();
}

void setup() {
  Serial.begin(115200);
  FastLED.addLeds<${chipsetMacro}, LED_PIN, ${colorOrder}>(leds, NUM_LEDS);
  FastLED.setBrightness(MAX_BRIGHTNESS);
  showActiveRoute();
}

void loop() {
}
`;
}

/**
 * Generate lightweight C/C++ LED mapping header (`led_map.h`) for ESP-IDF / PlatformIO / custom firmware.
 */
export function generateCHeaderCode(state, validationReport) {
  const { activeLayout } = state;
  const { stats } = validationReport;
  const holds = activeLayout.holds;

  const coordRows = holds
    .map((h) => `  {${h.id}, ${h.row}, ${h.col}, ${h.ledAddress}}`)
    .join(',\n');

  return `// led_map.h — Generated by ClimbFit Intractive Studio
#pragma once
#include <stdint.h>

#define WALL_PRESET     "${activeLayout.presetKey}"
#define WALL_ROWS       ${activeLayout.rows}
#define WALL_COLS       ${activeLayout.columns}
#define WALL_HOLDS      ${holds.length}
#define LEDS_PER_HOLD   ${stats.ledsPerHold}
#define TOTAL_LEDS      ${stats.totalLeds}
#define WIRING_SERIES   ${stats.wiringMode === 'series' ? 1 : 0}

typedef struct {
  uint16_t hold_id;
  uint8_t row;
  uint8_t col;
  uint16_t led_index;
} HoldLedMap;

static const HoldLedMap WALL_LED_MAP[WALL_HOLDS] = {
${coordRows}
};
`;
}

export function generateProjectJson(state, validationReport = null) {
  const stats = validationReport?.stats || {
    totalHolds: state.activeLayout.holds.length,
    totalLeds: state.activeLayout.totalLeds || state.activeLayout.holds.length,
    ledsPerHold: state.activeLayout.ledsPerHold || 1,
    wiringMode: state.activeLayout.wiringMode || 'series'
  };
  return JSON.stringify(
    {
      schema: 'climbfit_intractive_studio_v2',
      title: state.docTitle,
      exportedAt: new Date().toISOString(),
      grid: {
        preset: state.activeLayout.presetKey,
        widthFt: state.activeLayout.widthFt,
        heightFt: state.activeLayout.heightFt,
        rows: state.activeLayout.rows,
        columns: state.activeLayout.columns,
        gridMode: state.activeLayout.gridMode || 'auto',
        wiringMode: stats.wiringMode,
        ledsPerHold: stats.ledsPerHold,
        totalHolds: stats.totalHolds,
        totalLeds: stats.totalLeds
      },
      hardware: state.hardware,
      holds: state.activeLayout.holds.map((h) => ({
        id: h.id,
        row: h.row,
        col: h.col,
        xMm: h.x,
        yMm: h.y,
        ledIndex: h.ledAddress,
        ledCount: h.ledChannels || 1,
        enabled: h.enabled !== false
      })),
      routes: state.routes,
      games: state.games
    },
    null,
    2
  );
}

export function generateHoldCsv(layout) {
  const header = 'hold_id,row,col,x_mm,y_mm,led_index,led_count,enabled';
  const rows = (layout?.holds || []).map((h) =>
    [h.id, h.row, h.col, h.x, h.y, h.ledAddress, h.ledChannels || 1, h.enabled !== false ? 1 : 0].join(',')
  );
  return [header, ...rows].join('\n');
}

export function downloadTextFile(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
