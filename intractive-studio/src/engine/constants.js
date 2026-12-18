/**
 * Intractive Studio — Simple Core Constants.
 * Hold role presets (Start, Mid, Foot, End), 16 preset colors, simple animations,
 * 3 preloaded games (Lava, Memory Trail, Snake), and controller profiles.
 */

export const PROTOCOL_VERSION = '1.0';

export const HOLD_ROLE_PRESETS = [
  { id: 'start', label: 'Start', color: '#22c55e', badge: 'S' },
  { id: 'mid', label: 'Mid', color: '#3b82f6', badge: 'M' },
  { id: 'foot', label: 'Foot', color: '#eab308', badge: 'Ft' },
  { id: 'finish', label: 'End', color: '#ef4444', badge: 'E' }
];

// 16 distinct high-contrast LED colors (replaces advanced OS color picker)
export const PALETTE_16 = [
  '#22c55e', // Green (Start)
  '#3b82f6', // Blue (Mid)
  '#eab308', // Yellow (Foot)
  '#ef4444', // Red (End)
  '#8b5cf6', // Purple
  '#ec4899', // Pink
  '#f97316', // Orange
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#38bdf8', // Sky
  '#a855f7', // Violet
  '#f43f5e', // Rose
  '#84cc16', // Lime
  '#f59e0b', // Amber
  '#ffffff', // White
  '#71717a'  // Dim Grey
];

export const DEFAULT_ANIMATIONS = [
  {
    id: 'anim_rainbow',
    name: 'Rainbow',
    type: 'rainbow',
    color: '#8b5cf6',
    speed: 'normal',
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_wave',
    name: 'Color Wave',
    type: 'wave',
    color: '#3b82f6',
    speed: 'normal',
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_pulse',
    name: 'Pulse Glow',
    type: 'pulse',
    color: '#22c55e',
    speed: 'normal',
    durationSec: 20,
    isPreloaded: true
  },
  {
    id: 'anim_chase',
    name: 'Chase',
    type: 'chase',
    color: '#eab308',
    speed: 'fast',
    durationSec: 20,
    isPreloaded: true
  },
  {
    id: 'anim_blink',
    name: 'Flash',
    type: 'blink',
    color: '#ef4444',
    speed: 'normal',
    durationSec: 15,
    isPreloaded: true
  }
];

export const ANIMATION_TYPES = [
  { id: 'rainbow', label: 'Rainbow' },
  { id: 'wave', label: 'Color Wave' },
  { id: 'pulse', label: 'Pulse Glow' },
  { id: 'chase', label: 'Chase' },
  { id: 'blink', label: 'Flash' }
];

export const DEFAULT_GAMES = [
  {
    id: 'game_lava',
    name: 'Lava',
    gameType: 'lava',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'Climb on safe green holds and stay off the red lava!',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    safeColor: '#22c55e',
    lavaColor: '#ef4444',
    startColor: '#38bdf8',
    finishColor: '#facc15',
    safePercent: 45,
    startArea: 'bottom',
    finishArea: 'top',
    dynamicLava: false,
    stepMs: 1100,
    durationSec: 45,
    rules: 'Step on safe holds; avoid lava holds.'
  },
  {
    id: 'game_memory_trail',
    name: 'Memory Trail',
    gameType: 'memory_trail',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'Watch the flashing holds in order, then remember the trail!',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    sequenceLength: 6,
    rounds: 3,
    highlightColor: '#a78bfa',
    successColor: '#22c55e',
    errorColor: '#ef4444',
    stepMs: 650,
    durationSec: 60,
    rules: 'Watch the lit sequence order and repeat it.'
  },
  {
    id: 'game_snake',
    name: 'Snake',
    gameType: 'snake',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'Watch the glowing snake chase yellow targets across the wall!',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    snakeLength: 4,
    direction: 'right',
    growthRate: 1,
    growOnEat: true,
    targetCount: 1,
    boundaryRule: 'wrap',
    selfCollision: true,
    snakeColor: '#22c55e',
    headColor: '#38bdf8',
    targetColor: '#eab308',
    collisionColor: '#ef4444',
    stepMs: 320,
    durationSec: 60,
    rules: 'Guide the moving chain to target holds.'
  }
];

export const CONTROLLER_PROFILES = [
  { id: 'esp32_s3', label: 'ESP32-S3', maxLeds: 1024, defaultPin: 18 },
  { id: 'esp32_wroom', label: 'ESP32-WROOM-32', maxLeds: 600, defaultPin: 16 },
  { id: 'esp8266', label: 'ESP8266 NodeMCU', maxLeds: 400, defaultPin: 2 },
  { id: 'arduino_mega', label: 'Arduino Mega 2560', maxLeds: 800, defaultPin: 6 }
];

export const LED_CHIPSETS = [
  { id: 'WS2812B', label: 'WS2812B', colorOrders: ['GRB', 'RGB'] },
  { id: 'WS2811', label: 'WS2811 (12V)', colorOrders: ['RGB', 'GRB'] },
  { id: 'SK6812', label: 'SK6812 (RGBW)', colorOrders: ['GRBW', 'RGBW'] }
];
