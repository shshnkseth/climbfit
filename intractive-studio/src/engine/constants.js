/**
 * Intractive Studio — Minimal Core Constants.
 * Basic palettes, controller options, and the 3 core preloaded games (Lava, Memory Trail, Snake).
 */

export const PROTOCOL_VERSION = '1.0';

export const BASIC_SWATCHES = ['#8b5cf6', '#22c55e', '#3b82f6', '#ef4444', '#eab308', '#ffffff'];

export const DEFAULT_GAMES = [
  {
    id: 'game_lava',
    name: 'Lava',
    gameType: 'lava',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'Move between safe holds from start to finish while avoiding lava holds.',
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
    rules: 'Step on safe holds; avoid lava holds.'
  },
  {
    id: 'game_memory_trail',
    name: 'Memory Trail',
    gameType: 'memory_trail',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'A sequence of holds lights up in order. Remember and repeat the trail.',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    sequenceLength: 6,
    rounds: 3,
    highlightColor: '#a78bfa',
    successColor: '#22c55e',
    errorColor: '#ef4444',
    stepMs: 650,
    rules: 'Watch the lit sequence order and repeat it.'
  },
  {
    id: 'game_snake',
    name: 'Snake',
    gameType: 'snake',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'A moving chain of lit holds travels across the wall chasing target holds.',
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
    headColor: '#a78bfa',
    targetColor: '#eab308',
    collisionColor: '#ef4444',
    stepMs: 320,
    rules: 'Guide the moving chain to target holds.'
  }
];

export const CONTROLLER_PROFILES = [
  { id: 'esp32_s3', label: 'ESP32-S3', maxLeds: 1024, defaultPin: 18 },
  { id: 'esp32_wroom', label: 'ESP32-WROOM', maxLeds: 600, defaultPin: 16 },
  { id: 'arduino_mega', label: 'Arduino Mega 2560', maxLeds: 800, defaultPin: 6 }
];

export const LED_CHIPSETS = [
  { id: 'WS2812B', label: 'WS2812B', colorOrders: ['GRB', 'RGB'] },
  { id: 'WS2811', label: 'WS2811 (12V)', colorOrders: ['RGB', 'GRB'] },
  { id: 'SK6812', label: 'SK6812 (RGBW)', colorOrders: ['GRBW', 'RGBW'] }
];
