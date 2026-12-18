/**
 * Intractive Studio — Preloaded Patterns (Alphabets A-Z, Numbers 0-9, Shapes, Symbols)
 * & Curated Route Templates mapped deterministically onto actual active wall hold IDs.
 */

// 5-col x 7-row crisp pixel matrices (row 0 = top, row 6 = bottom)
const GLYPH_5X7 = {
  // Alphabets A-Z
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],

  // Numbers 0-9
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110']
};

// 7-col x 7-row geometric shape & symbol matrices
const SHAPE_7X7 = {
  circle: [
    '0011100',
    '0100010',
    '1000001',
    '1000001',
    '1000001',
    '0100010',
    '0011100'
  ],
  square: [
    '1111111',
    '1000001',
    '1000001',
    '1000001',
    '1000001',
    '1000001',
    '1111111'
  ],
  rectangle: [
    '0000000',
    '1111111',
    '1000001',
    '1000001',
    '1000001',
    '1111111',
    '0000000'
  ],
  triangle: [
    '0001000',
    '0010100',
    '0010100',
    '0100010',
    '0100010',
    '1000001',
    '1111111'
  ],
  diamond: [
    '0001000',
    '0010100',
    '0100010',
    '1000001',
    '0100010',
    '0010100',
    '0001000'
  ],
  star: [
    '0001000',
    '0011100',
    '1111111',
    '0111110',
    '0011100',
    '0100010',
    '1000001'
  ],
  cross: [
    '1000001',
    '0100010',
    '0010100',
    '0001000',
    '0010100',
    '0100010',
    '1000001'
  ],
  heart: [
    '0110110',
    '1001001',
    '1000001',
    '1000001',
    '0100010',
    '0010100',
    '0001000'
  ],
  arrow_up: [
    '0001000',
    '0011100',
    '0101010',
    '1001001',
    '0001000',
    '0001000',
    '0001000'
  ],
  arrow_down: [
    '0001000',
    '0001000',
    '0001000',
    '1001001',
    '0101010',
    '0011100',
    '0001000'
  ],
  arrow_left: [
    '0001000',
    '0010000',
    '0100000',
    '1111111',
    '0100000',
    '0010000',
    '0001000'
  ],
  arrow_right: [
    '0001000',
    '0000100',
    '0000010',
    '1111111',
    '0000010',
    '0000100',
    '0001000'
  ],
  plus: [
    '0001000',
    '0001000',
    '0001000',
    '1111111',
    '0001000',
    '0001000',
    '0001000'
  ],
  minus: [
    '0000000',
    '0000000',
    '0000000',
    '1111111',
    '0000000',
    '0000000',
    '0000000'
  ],
  chevron: [
    '0001000',
    '0010100',
    '0100010',
    '1000001',
    '0000000',
    '0000000',
    '0000000'
  ]
};

export const PATTERN_CATALOG = [
  ...Object.keys(GLYPH_5X7)
    .slice(0, 26)
    .map((ch) => ({
      id: `pat_alpha_${ch}`,
      name: ch,
      label: `Letter ${ch}`,
      category: 'alphabets',
      matrix: GLYPH_5X7[ch],
      color: '#8b5cf6'
    })),
  ...Object.keys(GLYPH_5X7)
    .slice(26)
    .map((num) => ({
      id: `pat_num_${num}`,
      name: num,
      label: `Number ${num}`,
      category: 'numbers',
      matrix: GLYPH_5X7[num],
      color: '#3b82f6'
    })),
  ...[
    ['circle', 'Circle', 'shapes', '#22c55e'],
    ['square', 'Square', 'shapes', '#8b5cf6'],
    ['rectangle', 'Rectangle', 'shapes', '#3b82f6'],
    ['triangle', 'Triangle', 'shapes', '#eab308'],
    ['diamond', 'Diamond', 'shapes', '#06b6d4'],
    ['star', 'Star', 'shapes', '#f59e0b'],
    ['cross', 'Cross', 'shapes', '#ef4444'],
    ['heart', 'Heart', 'shapes', '#ec4899'],
    ['arrow_up', 'Arrow Up', 'symbols', '#22c55e'],
    ['arrow_down', 'Arrow Down', 'symbols', '#3b82f6'],
    ['arrow_left', 'Arrow Left', 'symbols', '#eab308'],
    ['arrow_right', 'Arrow Right', 'symbols', '#8b5cf6'],
    ['plus', 'Plus (+)', 'symbols', '#22c55e'],
    ['minus', 'Minus (-)', 'symbols', '#ef4444'],
    ['chevron', 'Chevron (^)', 'symbols', '#a78bfa']
  ].map(([key, name, category, color]) => ({
    id: `pat_${category}_${key}`,
    name,
    label: name,
    category,
    matrix: SHAPE_7X7[key],
    color
  }))
];

export const ROUTE_TEMPLATES = [
  {
    id: 'tpl_warmup_ladder',
    name: 'Warmup Jug Ladder',
    difficulty: 'Easy',
    color: '#22c55e',
    description: 'Stepped left-to-right ladder with balanced hand and foot holds.',
    startNorms: [
      { colFrac: 0.25, rowFrac: 0.14 },
      { colFrac: 0.42, rowFrac: 0.14 }
    ],
    midNorms: [
      { colFrac: 0.34, rowFrac: 0.28 },
      { colFrac: 0.5, rowFrac: 0.38 },
      { colFrac: 0.42, rowFrac: 0.52 },
      { colFrac: 0.58, rowFrac: 0.64 },
      { colFrac: 0.5, rowFrac: 0.78 }
    ],
    finishNorms: [{ colFrac: 0.54, rowFrac: 0.92 }]
  },
  {
    id: 'tpl_diagonal_traverse',
    name: 'Diagonal Traverse',
    difficulty: 'Medium',
    color: '#3b82f6',
    description: 'Sustained cross-wall diagonal traverse from lower left to upper right.',
    startNorms: [{ colFrac: 0.14, rowFrac: 0.16 }],
    midNorms: [
      { colFrac: 0.24, rowFrac: 0.28 },
      { colFrac: 0.36, rowFrac: 0.36 },
      { colFrac: 0.48, rowFrac: 0.48 },
      { colFrac: 0.6, rowFrac: 0.58 },
      { colFrac: 0.72, rowFrac: 0.72 },
      { colFrac: 0.8, rowFrac: 0.82 }
    ],
    finishNorms: [{ colFrac: 0.86, rowFrac: 0.92 }]
  },
  {
    id: 'tpl_crux_power',
    name: 'Center Crux Power',
    difficulty: 'Hard',
    color: '#8b5cf6',
    description: 'Direct overhang line with wide lock-offs through the middle section.',
    startNorms: [
      { colFrac: 0.38, rowFrac: 0.12 },
      { colFrac: 0.62, rowFrac: 0.12 }
    ],
    midNorms: [
      { colFrac: 0.48, rowFrac: 0.26 },
      { colFrac: 0.3, rowFrac: 0.44 },
      { colFrac: 0.64, rowFrac: 0.54 },
      { colFrac: 0.42, rowFrac: 0.7 },
      { colFrac: 0.58, rowFrac: 0.82 }
    ],
    finishNorms: [{ colFrac: 0.5, rowFrac: 0.94 }]
  },
  {
    id: 'tpl_dyno_box',
    name: 'Dynamic Dyno Box',
    difficulty: 'Pro',
    color: '#eab308',
    description: 'Explosive coordination sequence with wide deadpoint jumps.',
    startNorms: [
      { colFrac: 0.2, rowFrac: 0.16 },
      { colFrac: 0.34, rowFrac: 0.22 }
    ],
    midNorms: [
      { colFrac: 0.68, rowFrac: 0.42 },
      { colFrac: 0.3, rowFrac: 0.64 },
      { colFrac: 0.72, rowFrac: 0.8 }
    ],
    finishNorms: [
      { colFrac: 0.46, rowFrac: 0.94 },
      { colFrac: 0.58, rowFrac: 0.94 }
    ]
  }
];

/**
 * Map a 2D pattern matrix onto actual enabled holds of a WallLayout.
 * Row 0 of matrix corresponds to the upper portion of the climbing wall so letters/shapes appear upright.
 */
export function mapPatternToLayoutHoldIds(pattern, layout) {
  if (!pattern || !layout || !layout.holds?.length) return [];
  const enabledHolds = layout.holds.filter((h) => h.enabled !== false);
  if (!enabledHolds.length) return [];

  const rows = [...new Set(enabledHolds.map((h) => h.row))].sort((a, b) => a - b); // bottom -> top
  const cols = [...new Set(enabledHolds.map((h) => h.col))].sort((a, b) => a - b); // left -> right

  const matRows = pattern.matrix.length;
  const matCols = pattern.matrix[0].length;

  // Center pattern gracefully inside wall grid with clean aspect ratio
  const scale = Math.max(
    1,
    Math.min(Math.floor((cols.length - 1) / matCols) || 1, Math.floor((rows.length - 2) / matRows) || 1, 2)
  );
  const spanCols = matCols * scale;
  const spanRows = matRows * scale;

  const startColIdx = Math.max(0, Math.floor((cols.length - spanCols) / 2));
  const topRowIdx = Math.min(rows.length - 1, Math.floor((rows.length + spanRows) / 2));

  const holdLookup = new Map();
  for (const h of enabledHolds) {
    holdLookup.set(`${h.row}_${h.col}`, h.id);
  }

  const matchedIds = new Set();
  for (let mr = 0; mr < matRows; mr += 1) {
    for (let mc = 0; mc < matCols; mc += 1) {
      if (pattern.matrix[mr][mc] !== '1') continue;
      for (let sr = 0; sr < scale; sr += 1) {
        for (let sc = 0; sc < scale; sc += 1) {
          const rIdx = topRowIdx - (mr * scale + sr);
          const cIdx = startColIdx + (mc * scale + sc);
          if (rIdx >= 0 && rIdx < rows.length && cIdx >= 0 && cIdx < cols.length) {
            const id = holdLookup.get(`${rows[rIdx]}_${cols[cIdx]}`);
            if (id !== undefined) matchedIds.add(id);
          }
        }
      }
    }
  }

  return Array.from(matchedIds);
}

function findNearestHoldId(holds, targetCol, targetRow, used) {
  let best = null;
  let bestDist = Infinity;
  for (const h of holds) {
    if (used.has(h.id)) continue;
    const dist = Math.hypot(h.col - targetCol, h.row - targetRow);
    if (dist < bestDist) {
      bestDist = dist;
      best = h.id;
    }
  }
  return best;
}

/**
 * Resolve a normalized Route Template into actual start/middle/finish hold IDs on the active WallLayout.
 */
export function instantiateRouteTemplate(template, layout) {
  const enabled = (layout?.holds || []).filter((h) => h.enabled !== false);
  if (!enabled.length) {
    return {
      selectedHoldIds: [],
      startHoldIds: [],
      finishHoldIds: []
    };
  }
  const maxCol = Math.max(...enabled.map((h) => h.col));
  const minCol = Math.min(...enabled.map((h) => h.col));
  const maxRow = Math.max(...enabled.map((h) => h.row));
  const minRow = Math.min(...enabled.map((h) => h.row));

  const used = new Set();
  const pickList = (norms) => {
    const out = [];
    for (const pt of norms) {
      const tc = minCol + pt.colFrac * (maxCol - minCol);
      const tr = minRow + pt.rowFrac * (maxRow - minRow);
      const hid = findNearestHoldId(enabled, tc, tr, used);
      if (hid !== null) {
        used.add(hid);
        out.push(hid);
      }
    }
    return out;
  };

  const startHoldIds = pickList(template.startNorms || []);
  const midIds = pickList(template.midNorms || []);
  const finishHoldIds = pickList(template.finishNorms || []);
  const selectedHoldIds = [...startHoldIds, ...midIds, ...finishHoldIds];

  return {
    id: `route_${Date.now()}`,
    name: template.name,
    category: 'my_routes',
    selectedHoldIds,
    startHoldIds,
    finishHoldIds,
    color: template.color || '#8b5cf6',
    startColor: '#22c55e',
    finishColor: '#ef4444',
    difficulty: template.difficulty || 'Medium',
    description: template.description || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}
