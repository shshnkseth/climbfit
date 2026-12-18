/**
 * Intractive Studio — Domain constants, hold shapes/types, color palettes,
 * animation presets, game presets, agent presets, and controller hardware profiles.
 */

export const PROTOCOL_VERSION = '1.0';

export const HOLD_SHAPES = [
  { id: 'circle', label: 'Circle' },
  { id: 'small_circle', label: 'Small Circle' },
  { id: 'large_circle', label: 'Large Circle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'square', label: 'Square' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'custom', label: 'Custom SVG' }
];

export const HOLD_TYPES = [
  { id: 'jug', label: 'Jug' },
  { id: 'crimp', label: 'Crimp' },
  { id: 'sloper', label: 'Sloper' },
  { id: 'pinch', label: 'Pinch' },
  { id: 'pocket', label: 'Pocket' },
  { id: 'foot', label: 'Foot Chip' },
  { id: 'custom', label: 'Custom' }
];

export const NAMED_PALETTES = [
  { id: 'purple', name: 'Purple', colors: ['#7c3aed', '#8b5cf6', '#a78bfa', '#c4b5fd'] },
  { id: 'red', name: 'Red', colors: ['#dc2626', '#ef4444', '#f87171', '#fca5a5'] },
  { id: 'blue', name: 'Blue', colors: ['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd'] },
  { id: 'green', name: 'Green', colors: ['#16a34a', '#22c55e', '#4ade80', '#86efac'] },
  { id: 'yellow', name: 'Yellow', colors: ['#ca8a04', '#eab308', '#facc15', '#fde047'] },
  { id: 'white', name: 'White', colors: ['#ffffff', '#e4e4e7', '#d4d4d8', '#a1a1aa'] },
  { id: 'rgb', name: 'RGB', colors: ['#ef4444', '#22c55e', '#3b82f6', '#eab308'] },
  { id: 'custom', name: 'Custom', colors: ['#7c3aed', '#22c55e', '#f59e0b', '#ec4899'] }
];

export const ANIMATION_TYPES = [
  { id: 'static', label: 'Static Color', espSupported: true },
  { id: 'breathing', label: 'Breathing', espSupported: true },
  { id: 'blink', label: 'Blink', espSupported: true },
  { id: 'pulse', label: 'Pulse', espSupported: true },
  { id: 'rainbow', label: 'Rainbow', espSupported: true },
  { id: 'wave', label: 'Wave', espSupported: true },
  { id: 'chase', label: 'Chase', espSupported: true },
  { id: 'sequential', label: 'Sequential', espSupported: true },
  { id: 'random', label: 'Random', espSupported: true },
  { id: 'transition', label: 'Color Transition', espSupported: true },
  { id: 'gradient', label: 'Gradient', espSupported: true },
  { id: 'custom_sequence', label: 'Custom Sequence', espSupported: true }
];

export const DEFAULT_ANIMATIONS = [
  {
    id: 'anim_static_purple',
    name: 'Route Static',
    type: 'static',
    colors: ['#8b5cf6'],
    speed: 50,
    durationMs: 4000,
    brightness: 85,
    direction: 'forward',
    delayMs: 0,
    loop: true,
    targetHolds: [],
    steps: []
  },
  {
    id: 'anim_breathe',
    name: 'Idle Breathe',
    type: 'breathing',
    colors: ['#7c3aed', '#a78bfa'],
    speed: 45,
    durationMs: 3600,
    brightness: 80,
    direction: 'forward',
    delayMs: 0,
    loop: true,
    targetHolds: [],
    steps: []
  },
  {
    id: 'anim_wave',
    name: 'Column Wave',
    type: 'wave',
    colors: ['#7c3aed', '#22c55e', '#3b82f6'],
    speed: 65,
    durationMs: 3000,
    brightness: 90,
    direction: 'forward',
    delayMs: 40,
    loop: true,
    targetHolds: [],
    steps: []
  },
  {
    id: 'anim_chase',
    name: 'Hold Chase',
    type: 'chase',
    colors: ['#eab308', '#8b5cf6'],
    speed: 70,
    durationMs: 2800,
    brightness: 95,
    direction: 'forward',
    delayMs: 0,
    loop: true,
    targetHolds: [],
    steps: []
  },
  {
    id: 'anim_rainbow',
    name: 'Full Rainbow',
    type: 'rainbow',
    colors: ['#ef4444', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6'],
    speed: 55,
    durationMs: 5000,
    brightness: 80,
    direction: 'forward',
    delayMs: 0,
    loop: true,
    targetHolds: [],
    steps: []
  },
  {
    id: 'anim_seq',
    name: 'Route Sequence',
    type: 'sequential',
    colors: ['#22c55e', '#3b82f6', '#ef4444'],
    speed: 60,
    durationMs: 4500,
    brightness: 90,
    direction: 'forward',
    delayMs: 120,
    loop: true,
    targetHolds: [],
    steps: [
      { id: 'st_1', label: 'Start Holds', holdIds: [], color: '#22c55e', durationMs: 900 },
      { id: 'st_2', label: 'Crux Sequence', holdIds: [], color: '#3b82f6', durationMs: 900 },
      { id: 'st_3', label: 'Finish Hold', holdIds: [], color: '#ef4444', durationMs: 900 }
    ]
  }
];

export const DEFAULT_AGENTS = [
  {
    id: 'agent_training',
    name: 'Training Agent',
    category: 'Training',
    description: 'Guides structured boulder intervals with clear start, hand, foot, and finish colors.',
    mode: 'interval',
    intervalMs: 1800,
    seed: 1042,
    associatedGames: ['game_follow', 'game_random_route']
  },
  {
    id: 'agent_reaction',
    name: 'Reaction Agent',
    category: 'Reflex',
    description: 'Fires randomized target holds with strict response windows and audio/LED cues.',
    mode: 'reactive',
    intervalMs: 1100,
    seed: 2048,
    associatedGames: ['game_reaction', 'game_target']
  },
  {
    id: 'agent_random',
    name: 'Random Challenge Agent',
    category: 'Challenge',
    description: 'Synthesizes deterministic seeded climbing routes across available T-nut holds.',
    mode: 'seeded_route',
    intervalMs: 1500,
    seed: 4242,
    associatedGames: ['game_color_hunt', 'game_random_route']
  },
  {
    id: 'agent_speed',
    name: 'Speed Agent',
    category: 'Competition',
    description: 'Executes ascending vertical gates from base row to top hold with split timing.',
    mode: 'ladder',
    intervalMs: 700,
    seed: 777,
    associatedGames: ['game_speed']
  },
  {
    id: 'agent_memory',
    name: 'Memory Agent',
    category: 'Cognitive',
    description: 'Reveals incremental hold chains and validates sequence recall under countdown.',
    mode: 'memory',
    intervalMs: 1000,
    seed: 9001,
    associatedGames: ['game_memory']
  }
];

export const DEFAULT_GAMES = [
  {
    id: 'game_lava',
    name: 'Lava',
    gameType: 'lava',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    category: 'Survival',
    agentId: 'agent_training',
    description: 'Move between safe holds from start to finish while avoiding lava holds.',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    safeColor: '#22c55e',
    lavaColor: '#ef4444',
    startColor: '#38bdf8',
    finishColor: '#facc15',
    startColorOld: '#22c55e',
    activeColor: '#22c55e',
    safePercent: 45,
    startArea: 'bottom',
    finishArea: 'top',
    dynamicLava: false,
    stepMs: 1100,
    timerSec: 45,
    startCondition: 'Reach any start zone hold',
    endCondition: 'Top finish hold reached or timer expires',
    scoring: 'Safe traversal + time remaining',
    rules: 'Step only on green safe holds; avoid red lava holds.'
  },
  {
    id: 'game_memory_trail',
    name: 'Memory Trail',
    gameType: 'memory_trail',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    category: 'Cognitive',
    agentId: 'agent_memory',
    description: 'A sequence of holds lights up in order. Remember and repeat the trail.',
    difficulty: 'Medium',
    selectedHolds: [],
    linkedRouteId: null,
    sequenceLength: 6,
    rounds: 3,
    previewDurationMs: 900,
    delayBetweenHoldsMs: 350,
    highlightColor: '#a78bfa',
    successColor: '#22c55e',
    errorColor: '#ef4444',
    startColor: '#22c55e',
    activeColor: '#a78bfa',
    finishColor: '#ef4444',
    stepMs: 650,
    timerSec: 60,
    startCondition: 'Watch sequence flash in order',
    endCondition: 'All rounds completed or miss',
    scoring: '100 pts per hold recalled',
    rules: 'Memorize the lit sequence order and repeat each hold accurately.'
  },
  {
    id: 'game_snake',
    name: 'Snake',
    gameType: 'snake',
    libraryGroup: 'preloaded',
    isPreloaded: true,
    category: 'Arcade',
    agentId: 'agent_speed',
    description: 'A moving chain of lit holds travels across the wall chasing target food holds.',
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
    startColor: '#22c55e',
    activeColor: '#22c55e',
    finishColor: '#eab308',
    stepMs: 320,
    timerSec: 60,
    startCondition: 'Snake spawns near center-bottom',
    endCondition: 'Collision or timer limit',
    scoring: '10 pts per target collected',
    rules: 'Guide the moving hold chain to target holds without hitting self or walls.'
  },
  {
    id: 'game_follow',
    name: 'Follow the Lights',
    gameType: 'classic',
    libraryGroup: 'classic',
    isPreloaded: true,
    category: 'Classic',
    agentId: 'agent_training',
    description: 'Illuminates holds sequentially bottom-to-top. Climber tracks the active lit hold.',
    difficulty: 'Medium',
    selectedHolds: [],
    startColor: '#22c55e',
    activeColor: '#8b5cf6',
    finishColor: '#ef4444',
    stepMs: 900,
    timerSec: 45,
    startCondition: 'Start hold held 1.0s',
    endCondition: 'Finish hold reached or timeout',
    scoring: '100 pts / hold + time bonus',
    rules: 'Traverse only active lit holds before timeout transitions.'
  },
  {
    id: 'game_reaction',
    name: 'Reaction Challenge',
    gameType: 'classic',
    libraryGroup: 'classic',
    isPreloaded: true,
    category: 'Classic',
    agentId: 'agent_reaction',
    description: 'Picks a random target hold per round; player taps/reaches before the decay window.',
    difficulty: 'Hard',
    selectedHolds: [],
    startColor: '#22c55e',
    activeColor: '#eab308',
    finishColor: '#ef4444',
    stepMs: 750,
    timerSec: 30,
    startCondition: 'Countdown 3-2-1 pulse',
    endCondition: '30s timer expires or 3 misses',
    scoring: 'Max streak & ms avg',
    rules: 'Hit the amber flash immediately; avoid red decoy holds.'
  },
  {
    id: 'game_color_hunt',
    name: 'Color Hunt',
    gameType: 'classic',
    libraryGroup: 'classic',
    isPreloaded: true,
    category: 'Classic',
    agentId: 'agent_random',
    description: 'Splits the wall into green, blue, and yellow targets; announce & clear one color group.',
    difficulty: 'Easy',
    selectedHolds: [],
    startColor: '#22c55e',
    activeColor: '#3b82f6',
    finishColor: '#eab308',
    stepMs: 1100,
    timerSec: 60,
    startCondition: 'Target color cue flashes',
    endCondition: 'All target holds cleared',
    scoring: '50 pts / match, -25 penalty',
    rules: 'Use only holds lit in the currently announced target color.'
  },
  {
    id: 'game_speed',
    name: 'Speed Climb',
    gameType: 'classic',
    libraryGroup: 'classic',
    isPreloaded: true,
    category: 'Classic',
    agentId: 'agent_speed',
    description: 'Bottom-to-top rapid vertical progression benchmark with split timing per rung.',
    difficulty: 'Pro',
    selectedHolds: [],
    startColor: '#22c55e',
    activeColor: '#f4f4f5',
    finishColor: '#ef4444',
    stepMs: 450,
    timerSec: 20,
    startCondition: 'Bottom start holds dual trigger',
    endCondition: 'Top hold triggered',
    scoring: 'Lowest elapsed time (ms)',
    rules: 'Standard ascending speed line with strict start/top gate.'
  }
];

export const CONTROLLER_PROFILES = [
  {
    id: 'esp32_s3',
    label: 'ESP32-S3-DevKitC-1 (Dual Core WiFi/BLE)',
    maxLeds: 1024,
    defaultPin: 18,
    maxRefreshHz: 120,
    protocolSupported: true,
    voltage: '5V Logic / 3.3V Shifted',
    family: 'esp32'
  },
  {
    id: 'esp32_wroom',
    label: 'ESP32-WROOM-32 DevKit v1',
    maxLeds: 600,
    defaultPin: 16,
    maxRefreshHz: 90,
    protocolSupported: true,
    voltage: '5V Logic / 3.3V Shifted',
    family: 'esp32'
  },
  {
    id: 'arduino_mega',
    label: 'Arduino Mega 2560 (8 KB SRAM)',
    maxLeds: 800,
    defaultPin: 6,
    maxRefreshHz: 60,
    protocolSupported: true,
    voltage: '5V Native',
    family: 'arduino_avr'
  },
  {
    id: 'arduino_uno_r4',
    label: 'Arduino UNO R4 WiFi (RA4M1 32 KB)',
    maxLeds: 512,
    defaultPin: 6,
    maxRefreshHz: 90,
    protocolSupported: true,
    voltage: '5V Native',
    family: 'arduino_r4'
  }
];

export const LED_CHIPSETS = [
  { id: 'WS2812B', label: 'WS2812B (RGB · 800 kHz)', channels: 3, wattsPerLedFull: 0.30, colorOrders: ['GRB', 'RGB'] },
  { id: 'SK6812', label: 'SK6812 (RGBW · 800 kHz)', channels: 4, wattsPerLedFull: 0.38, colorOrders: ['GRBW', 'RGBW'] },
  { id: 'WS2811', label: 'WS2811 12V Pixel Node (RGB)', channels: 3, wattsPerLedFull: 0.36, colorOrders: ['RGB', 'GRB'] },
  { id: 'APA102', label: 'APA102 / DotStar (SPI Clocked)', channels: 3, wattsPerLedFull: 0.32, colorOrders: ['BGR', 'RGB'] }
];

export const FLOATING_TIPS = [
  'Use Brush tool to paint holds in one drag, or long-press any hold for Start / Finish actions.',
  'Browse Route Library for A–Z letters, 0–9 digits, shapes, and climbing templates.',
  'Ask the left AI Assistant to create or tweak Lava, Memory Trail, or Snake games.',
  'Use Play, Pause, Restart, and Speed controls in Simulate mode without physical hardware.',
  'Press Escape to clear selection, or Ctrl+Z / Ctrl+Y to undo and redo.'
];
