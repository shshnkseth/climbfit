/**
 * Minimal Validation & Export Engine (Arduino .ino, JSON config, Hold CSV).
 */

import { CONTROLLER_PROFILES, PROTOCOL_VERSION } from './constants.js?v=4';
import { hexToRgb } from './protocol.js?v=4';

export function validateAndComputeStats(layout, hardware) {
  const holds = layout?.holds || [];
  const totalHolds = holds.length;
  const activeHolds = holds.filter((h) => h.enabled !== false).length;
  const totalLeds = holds.reduce((s, h) => s + Math.max(1, h.ledChannels || 1), 0);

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
      duplicateAddressesCount
    },
    canGenerateArduino: pinValid && capacityOk && dupOk
  };
}

export function generateArduinoCode(state, validationReport) {
  if (!validationReport.canGenerateArduino) {
    return '// Check controller pin, LED count capacity, and LED addresses before exporting.';
  }

  const { activeLayout, hardware, docTitle } = state;
  const totalLeds = validationReport.stats.totalLeds;
  const holds = activeLayout.holds;
  const chipsetMacro = hardware.ledType === 'SK6812' ? 'NEO_GRBW' : hardware.ledType === 'WS2811' ? 'WS2811' : 'WS2812B';
  const colorOrder = hardware.colorOrder || 'GRB';

  const holdMapLines = holds.map((h) => `  ${h.ledAddress}`).join(', ');
  const colorLines = holds
    .map((h) => {
      const rgb = hexToRgb(h.color || '#27272e');
      return `  CRGB(${rgb.r}, ${rgb.g}, ${rgb.b})`;
    })
    .join(', ');

  return `// ClimbFit Intractive Studio (${docTitle || 'intractive-studio'})
// Protocol v${PROTOCOL_VERSION} | Layout: ${activeLayout.name}

#include <FastLED.h>

#define LED_PIN ${hardware.dataPin}
#define NUM_LEDS ${totalLeds}
#define MAX_BRIGHTNESS ${Math.min(255, Math.round(((hardware.brightnessLimit || 85) / 100) * 255))}

CRGB leds[NUM_LEDS];
const uint16_t HOLD_TO_LED[${holds.length}] = {${holdMapLines}};
const CRGB DEFAULT_COLORS[${holds.length}] = {${colorLines}};

void setup() {
  Serial.begin(115200);
  FastLED.addLeds<${chipsetMacro}, LED_PIN, ${colorOrder}>(leds, NUM_LEDS);
  FastLED.setBrightness(MAX_BRIGHTNESS);
  for (int i = 0; i < ${holds.length}; i++) {
    leds[HOLD_TO_LED[i]] = DEFAULT_COLORS[i];
  }
  FastLED.show();
}

void loop() {
}
`;
}

export function generateProjectJson(state) {
  return JSON.stringify(
    {
      schema: 'climbfit_intractive_studio_v1',
      title: state.docTitle,
      exportedAt: new Date().toISOString(),
      layout: state.activeLayout,
      routes: state.routes,
      games: state.games,
      hardware: state.hardware
    },
    null,
    2
  );
}

export function generateHoldCsv(layout) {
  const header = 'hold_id,row,col,x_mm,y_mm,led_address,enabled';
  const rows = (layout?.holds || []).map((h) =>
    [h.id, h.row, h.col, h.x, h.y, h.ledAddress, h.enabled !== false ? 1 : 0].join(',')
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
