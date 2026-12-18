/**
 * Intractive Studio — Simple Core Constants.
 * Hold role presets (Start, Mid, Foot, End), 16 preset colors, simple animations,
 * 3 preloaded games (Lava, Memory Trail, Snake), and controller profiles.
 */

export const PROTOCOL_VERSION = '1.0';

export const HOLD_ROLE_PRESETS = [
  { id: 'start', label: 'Start', color: '#22c55e', badge: 'S' },
  { id: 'mid', label: 'Hand', color: '#3b82f6', badge: 'H' },
  { id: 'foot', label: 'Foot', color: '#eab308', badge: 'Ft' },
  { id: 'finish', label: 'Finish', color: '#ef4444', badge: 'F' }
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
    id: 'anim_wave',
    name: 'Color Wave',
    type: 'wave',
    color: '#8b5cf6',
    secondaryColor: '#38bdf8',
    direction: 'left_right',
    speed: 'normal',
    rate: 60,
    brightness: 90,
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_cycle',
    name: 'Color Cycle',
    type: 'cycle',
    color: '#8b5cf6',
    secondaryColor: '#22c55e',
    direction: 'left_right',
    speed: 'normal',
    rate: 55,
    brightness: 90,
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_ripple',
    name: 'Center Ripple',
    type: 'ripple',
    color: '#38bdf8',
    secondaryColor: '#ec4899',
    direction: 'center_out',
    speed: 'normal',
    rate: 65,
    brightness: 95,
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_rain',
    name: 'Falling Rain',
    type: 'rain',
    color: '#06b6d4',
    secondaryColor: '#10b981',
    direction: 'top_bottom',
    speed: 'normal',
    rate: 65,
    brightness: 90,
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_sparkle',
    name: 'Starlight',
    type: 'sparkle',
    color: '#f59e0b',
    secondaryColor: '#8b5cf6',
    direction: 'left_right',
    speed: 'normal',
    rate: 55,
    brightness: 90,
    durationSec: 30,
    isPreloaded: true
  },
  {
    id: 'anim_breathing',
    name: 'Breathing',
    type: 'breathing',
    color: '#22c55e',
    secondaryColor: '#3b82f6',
    direction: 'left_right',
    speed: 'normal',
    rate: 45,
    brightness: 90,
    durationSec: 25,
    isPreloaded: true
  },
  {
    id: 'anim_chase',
    name: 'Snake Chase',
    type: 'chase',
    color: '#eab308',
    secondaryColor: '#ef4444',
    direction: 'left_right',
    speed: 'fast',
    rate: 78,
    brightness: 95,
    durationSec: 20,
    isPreloaded: true
  },
  {
    id: 'anim_crossfire',
    name: 'Crossfire',
    type: 'crossfire',
    color: '#ec4899',
    secondaryColor: '#06b6d4',
    direction: 'left_right',
    speed: 'normal',
    rate: 68,
    brightness: 92,
    durationSec: 25,
    isPreloaded: true
  },
  {
    id: 'anim_text_marquee',
    name: 'Text Carousel',
    type: 'text_marquee',
    text: 'CLIMBFIT',
    color: '#38bdf8',
    secondaryColor: '#8b5cf6',
    direction: 'right_left',
    speed: 'normal',
    rate: 62,
    brightness: 95,
    durationSec: 45,
    isPreloaded: true
  }
];

export const ANIMATION_TYPES = [
  { id: 'static', label: 'Fixed Color', hasDirection: false, usesSecondary: false, rainbowOnly: false },
  { id: 'text_marquee', label: 'Text Carousel (LED Board)', hasDirection: false, usesSecondary: true, rainbowOnly: false, hasText: true },
  { id: 'cycle', label: 'Color Cycle', hasDirection: false, usesSecondary: false, rainbowOnly: true },
  { id: 'breathing', label: 'Breathing', hasDirection: false, usesSecondary: true, rainbowOnly: false },
  { id: 'wave', label: 'Color Wave', hasDirection: true, usesSecondary: true, rainbowOnly: false },
  { id: 'ripple', label: 'Ripple', hasDirection: true, usesSecondary: true, rainbowOnly: false },
  { id: 'rain', label: 'Falling Rain', hasDirection: true, usesSecondary: true, rainbowOnly: false },
  { id: 'sparkle', label: 'Starlight', hasDirection: false, usesSecondary: true, rainbowOnly: false },
  { id: 'chase', label: 'Snake Chase', hasDirection: true, usesSecondary: true, rainbowOnly: false },
  { id: 'crossfire', label: 'Crossfire', hasDirection: false, usesSecondary: true, rainbowOnly: false },
  { id: 'gradient', label: 'Dual Gradient', hasDirection: true, usesSecondary: true, rainbowOnly: false },
  { id: 'rainbow', label: 'Rainbow Spectrum', hasDirection: true, usesSecondary: false, rainbowOnly: true },
  { id: 'blink', label: 'Flash / Strobe', hasDirection: false, usesSecondary: false, rainbowOnly: false }
];

export const ANIMATION_DIRECTIONS = [
  { id: 'left_right', label: 'Left → Right' },
  { id: 'right_left', label: 'Right → Left' },
  { id: 'bottom_top', label: 'Bottom ↑ Top' },
  { id: 'top_bottom', label: 'Top ↓ Bottom' },
  { id: 'center_out', label: 'Center Out' }
];

export const DEFAULT_GAMES = [
  {
    id: 'game_snake',
    name: 'Snake Race',
    gameType: 'snake',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'You vs the Snake! Beat the glowing snake to the target hold before it grows.',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    snakeLength: 4,
    direction: 'right',
    growthRate: 1,
    growOnEat: true,
    targetCount: 2,
    boundaryRule: 'wrap',
    selfCollision: true,
    snakeColor: '#22c55e',
    headColor: '#38bdf8',
    targetColor: '#eab308',
    collisionColor: '#ef4444',
    stepMs: 360,
    durationSec: 60
  },
  {
    id: 'game_memory_trail',
    name: 'Memory Trail',
    gameType: 'memory_trail',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'Watch the flashing holds in order, then climb back along the exact same trail.',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    sequenceLength: 6,
    rounds: 3,
    highlightColor: '#a78bfa',
    successColor: '#22c55e',
    errorColor: '#ef4444',
    stepMs: 650,
    durationSec: 60
  },
  {
    id: 'game_butterfly',
    name: 'Catch Butterfly',
    gameType: 'butterfly',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'A glowing butterfly flies across the wall and pauses — reach it before it flies away!',
    difficulty: 'Easy',
    selectedHolds: [],
    wingColor: '#ec4899',
    perchColor: '#22c55e',
    bodyColor: '#facc15',
    pauseSec: 4,
    stepMs: 280,
    durationSec: 60
  },
  {
    id: 'game_lava',
    name: 'Lava Islands',
    gameType: 'lava',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'The whole wall is lava! Hop between safe glowing islands before they vanish.',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    safeColor: '#22c55e',
    lavaColor: '#ef4444',
    warnColor: '#f97316',
    islandCount: 3,
    islandSize: 5,
    safePercent: 40,
    dynamicLava: true,
    stepMs: 900,
    durationSec: 60
  },
  {
    id: 'game_meteors',
    name: 'Meteor Storm',
    gameType: 'meteors',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    description: 'Space Wars right-to-left! Dodge the streaking meteors and their fading tails.',
    difficulty: 'Medium',
    selectedHolds: [],
    meteorColor: '#f97316',
    randomizeColors: true,
    meteorDensity: 3,
    tailLength: 3,
    stepMs: 260,
    durationSec: 60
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
