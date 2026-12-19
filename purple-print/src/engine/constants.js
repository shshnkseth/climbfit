/**
 * Engineering constants, presets, steel section tables, and default INR pricing.
 * Basis: Nominal 8x4 ft plywood sheet = 2440 x 1220 mm (1 nominal ft = 305 mm).
 */

export const MM_PER_NOMINAL_FT = 305;
export const SHEET_WIDTH_MM = 2440;  // 8 ft nominal
export const SHEET_HEIGHT_MM = 1220; // 4 ft nominal
export const KICKER_HEIGHT_FT = 1;
export const KICKER_HEIGHT_MM = MM_PER_NOMINAL_FT; // 1 ft = 305 mm
export const STANDARD_PIPE_STOCK_MM = 6000; // 6 m standard MS pipe length
export const STEEL_DENSITY_KG_M3 = 7850;
export const PLYWOOD_DENSITY_KG_M3 = 680;   // Structural / BWP hardwood plywood ~680 kg/m3

export const WALL_SIZE_PRESETS = {
  S: {
    id: 'S',
    label: 'Small (S)',
    nominalLabel: '8 ft × 12 ft',
    widthFt: 8,
    heightFt: 12,
    description: 'Compact single-bay training wall (3 plywood sheets)'
  },
  M: {
    id: 'M',
    label: 'Medium (M)',
    nominalLabel: '12 ft × 12 ft',
    widthFt: 12,
    heightFt: 12,
    description: 'Balanced 1.5-bay wall with 4-ft finishing section (5 plywood sheets)'
  },
  L: {
    id: 'L',
    label: 'Large (L)',
    nominalLabel: '16 ft × 12 ft',
    widthFt: 16,
    heightFt: 12,
    description: 'Full double-bay climbing wall (6 plywood sheets)'
  }
};

export const FRAME_CONFIGS = {
  modular: {
    id: 'modular',
    label: 'Modular Frame',
    shortLabel: 'Modular',
    summary: 'Independent 8-ft standard modules + 4-ft finishing modules with bolted seam flanges and separate fabrication schedules.'
  },
  fixed: {
    id: 'fixed',
    label: 'Fixed Frame (8×12 Bays)',
    shortLabel: 'Fixed Frame',
    summary: 'Full-height 8×12 ft welded bays on 20 mm RHS inset with 45° mitered outer corners, bolted at vertical seams.'
  }
};

export const ANGLE_PRESETS = [5, 10, 15, 20, 25, 30];

export const PIPE_PROFILES = {
  '20x40x2.0': {
    id: '20x40x2.0',
    label: '20 × 40 × 2.0 mm MS RHS (20 mm Inset)',
    widthMm: 20,
    depthMm: 40,
    thicknessMm: 2.0,
    shape: 'rect'
  },
  '40x40x2.0': {
    id: '40x40x2.0',
    label: '40 × 40 × 2.0 mm MS SHS',
    widthMm: 40,
    depthMm: 40,
    thicknessMm: 2.0,
    shape: 'square'
  },
  '40x40x2.5': {
    id: '40x40x2.5',
    label: '40 × 40 × 2.5 mm MS SHS',
    widthMm: 40,
    depthMm: 40,
    thicknessMm: 2.5,
    shape: 'square'
  },
  '50x50x2.5': {
    id: '50x50x2.5',
    label: '50 × 50 × 2.5 mm MS SHS',
    widthMm: 50,
    depthMm: 50,
    thicknessMm: 2.5,
    shape: 'square'
  },
  '60x40x2.5': {
    id: '60x40x2.5',
    label: '60 × 40 × 2.5 mm MS RHS',
    widthMm: 40,
    depthMm: 60,
    thicknessMm: 2.5,
    shape: 'rect'
  }
};

export const DEFAULT_ADVANCED_PARAMS = {
  widthFt: 12,
  heightFt: 12,
  pipeProfileId: 'auto',
  plywoodThicknessMm: 18,
  studSpacingMm: 610,         // 2 ft centers
  gridPitchXMm: 172.72,       // 6.8" center-to-center pitch (M10 T-nut + LED)
  gridPitchYMm: 172.72,       // 6.8" center-to-center pitch (M10 T-nut + LED)
  gridMode: 'auto',           // 'auto' (by padding) | 'custom' (exact Cols x Rows)
  customGridCols: 12,
  customGridRows: 19,
  gridEdgeMarginMm: 100,      // Left/right edge padding (mm)
  gridEdgeMarginYMm: 275.52,  // Top/bottom edge padding (mm) -> 19 rows on 12 ft (3660 mm) wall
  seamClearanceMm: 35,
  gridPattern: 'square',      // 'square' | 'staggered'
  ledsPerHole: 2,             // 2 LEDs flanking 1 center M10 T-nut (3 side-by-side holes)
  ledSideOffsetMm: 28,        // Horizontal offset (mm) from center T-nut to left & right LED bores
  angleBracketMm: 40,         // Inward L-angle mounting bracket leg (mm) beyond pipe face
  ledWiringMode: 'series',    // 'series' | 'parallel'
  includeKicker: false,
  hingeHeightMm: 300,         // 300 mm kickboard/base clearance
  hingeOffsetXMm: 250,        // distance from rear support post face
  sheaveHeightAboveWallMm: 250,
  winchHeightMm: 1200,
  cableAttachRatio: 0.90,
  lockWallRatio: 0.55,
  lockBaseHeightMm: 1800,
  wastagePct: 5,
  labourPct: 15,
  gstPct: 18
};

/**
 * Default unit prices in INR (editable by user and persisted in localStorage).
 */
export const DEFAULT_UNIT_PRICES_INR = {
  steel_pipe_m: 175,        // INR per running meter of MS hollow pipe
  plywood_sheet: 3200,      // INR per 8x4 ft 18mm BWP plywood sheet
  tnut_set: 18,             // INR per M10 4-prong T-nut
  led_node: 45,             // INR per addressable RGB LED node
  ply_screw_nos: 4,         // INR per self-drilling CSK frame screw
  module_bolt_set: 45,      // INR per M12 hex bolt + nut + washers
  hinge_assembly: 1450,     // INR per heavy-duty weld-on pivot hinge pair/unit
  hand_winch: 4800,         // INR per self-braking manual hand winch (500-800 kg rated)
  wire_rope_m: 140,         // INR per meter of 6mm 7x19 galvanized steel wire rope
  sheave_pulley: 950,       // INR per heavy-duty steel pulley block & shackle
  locking_strut: 2200,      // INR per telescopic pin-lock safety strut + pin set
  support_anchor_set: 1650  // INR per independent support post anchor & gusset kit
};
