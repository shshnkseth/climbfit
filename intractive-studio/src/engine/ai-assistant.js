/**
 * Intractive Studio — Concept-to-LED-Map Assistant Engine.
 * Turns any typed concept (game, route, shape, or animation) into a real LED map on
 * the active wall holds and stages it cleanly as a Draft item in its bucket.
 */

import { DEFAULT_ANIMATIONS, DEFAULT_GAMES } from './constants.js?v=7';
import { PATTERN_CATALOG, mapPatternToLayoutHoldIds } from './patterns.js?v=7';

const COLOR_WORDS = {
  red: '#ef4444',
  crimson: '#dc2626',
  green: '#22c55e',
  emerald: '#10b981',
  blue: '#3b82f6',
  sky: '#38bdf8',
  cyan: '#06b6d4',
  purple: '#8b5cf6',
  violet: '#7c3aed',
  lavender: '#a78bfa',
  yellow: '#eab308',
  gold: '#facc15',
  amber: '#f59e0b',
  orange: '#f97316',
  pink: '#ec4899',
  white: '#ffffff'
};

function findNamedColor(text) {
  const lower = text.toLowerCase();
  const hex = lower.match(/#[0-9a-f]{6}/);
  if (hex) return hex[0];
  for (const [name, val] of Object.entries(COLOR_WORDS)) {
    if (new RegExp(`\\b${name}\\b`).test(lower)) return val;
  }
  return null;
}

function generateConceptHoldIds(lower, layout) {
  const holds = (layout?.holds || []).filter((h) => h.enabled !== false);
  if (!holds.length) return [];
  const rows = [...new Set(holds.map((h) => h.row))].sort((a, b) => a - b);
  const cols = [...new Set(holds.map((h) => h.col))].sort((a, b) => a - b);
  const midR = rows[Math.floor(rows.length / 2)];
  const midC = cols[Math.floor(cols.length / 2)];

  if (/\bborder|\bframe|\bedge|\bperimeter/.test(lower)) {
    return holds
      .filter((h) => h.row === rows[0] || h.row === rows[rows.length - 1] || h.col === cols[0] || h.col === cols[cols.length - 1])
      .map((h) => h.id);
  }
  if (/\bzigzag|\bsnake|\bserpentine/.test(lower)) {
    return holds.filter((h, i) => (h.row % 3 === 1 && (h.col === midC || Math.abs(h.col - midC) === (h.row % 4))) || i % 17 === 0).map((h) => h.id);
  }
  if (/\bdiagonal|\bslash/.test(lower)) {
    return holds
      .filter((h) => {
        const rf = (h.row - rows[0]) / Math.max(1, rows[rows.length - 1] - rows[0]);
        const cf = (h.col - cols[0]) / Math.max(1, cols[cols.length - 1] - cols[0]);
        return Math.abs(rf - cf) < 0.14;
      })
      .map((h) => h.id);
  }
  if (/\bspiral|\bcenter|\bcore/.test(lower)) {
    return holds.filter((h) => Math.abs(h.row - midR) <= 3 && Math.abs(h.col - midC) <= 3).map((h) => h.id);
  }
  if (/\btop|\bsummit|\bfinish/.test(lower)) {
    return holds.filter((h) => h.row >= rows[Math.max(0, rows.length - 4)]).map((h) => h.id);
  }
  if (/\bbottom|\bbase|\bkicker/.test(lower)) {
    return holds.filter((h) => h.row <= rows[Math.min(rows.length - 1, 3)]).map((h) => h.id);
  }

  // Balanced climbing path bottom -> top
  const out = [];
  for (let i = 0; i < rows.length; i += Math.max(1, Math.floor(rows.length / 8))) {
    const cIdx = (Math.floor(cols.length / 2) + ((i % 2 === 0 ? 1 : -1) * ((i % 3) + 1)) + cols.length) % cols.length;
    const match = holds.find((h) => h.row === rows[i] && h.col === cols[cIdx]) || holds.find((h) => h.row === rows[i]);
    if (match) out.push(match.id);
  }
  return out;
}

/**
 * Convert any user concept prompt into a real Draft object (game, animation, or route)
 * with an actual wall LED map (`selectedHoldIds` / `targetHolds` / `ledMap`).
 */
export function processConceptPrompt(prompt, state) {
  const raw = String(prompt || '').trim();
  const lower = raw.toLowerCase();
  if (!raw) {
    return { reply: 'Type any concept — e.g. "Lava 30% safe holds", "Rainbow wave 20s", or "Spiral blue route".' };
  }

  const pickedColor = findNamedColor(raw) || state.activeColor || '#8b5cf6';
  const durMatch = lower.match(/(\d+)\s*(?:s|sec|seconds)\b/);
  const durationSec = durMatch ? Math.max(5, Math.min(300, Number(durMatch[1]))) : 30;
  const speedChoice = /\bfast|\bquick/.test(lower) ? 'fast' : /\bslow/.test(lower) ? 'slow' : 'normal';

  // 1. Game Concept (Lava, Memory Trail, Snake)
  if (/\blava|\bmemory|\btrail|\bsnake|\bgame|\bchallenge/.test(lower)) {
    const gameType = /\bmemory|\btrail/.test(lower)
      ? 'memory_trail'
      : /\bsnake|\bfood/.test(lower)
        ? 'snake'
        : 'lava';
    const base = JSON.parse(JSON.stringify(DEFAULT_GAMES.find((g) => g.gameType === gameType) || DEFAULT_GAMES[0]));
    base.id = `draft_game_${Date.now()}`;
    base.name = `${raw.slice(0, 22)}${raw.length > 22 ? '..' : ''}`;
    base.isPreloaded = false;
    base.isDraft = true;
    base.libraryGroup = 'my_games';
    base.durationSec = durationSec;

    if (gameType === 'lava') {
      const pct = lower.match(/(\d+)\s*%/);
      if (pct) base.safePercent = Math.max(15, Math.min(80, Number(pct[1])));
      if (/\bmoving|\bdynamic/.test(lower)) base.dynamicLava = true;
      if (pickedColor && findNamedColor(raw)) {
        if (/\blava/.test(lower) && !/\bsafe/.test(lower)) base.lavaColor = pickedColor;
        else base.safeColor = pickedColor;
      }
      base.stepMs = speedChoice === 'fast' ? 650 : speedChoice === 'slow' ? 1500 : 1000;
    } else if (gameType === 'memory_trail') {
      const hm = lower.match(/(\d+)\s*holds?/);
      const rm = lower.match(/(\d+)\s*rounds?/);
      if (hm) base.sequenceLength = Math.max(2, Math.min(18, Number(hm[1])));
      if (rm) base.rounds = Math.max(1, Math.min(10, Number(rm[1])));
      if (findNamedColor(raw)) base.highlightColor = pickedColor;
      base.stepMs = speedChoice === 'fast' ? 400 : speedChoice === 'slow' ? 950 : 650;
    } else if (gameType === 'snake') {
      const lm = lower.match(/(\d+)\s*(?:length|holds?)/);
      if (lm) base.snakeLength = Math.max(2, Math.min(12, Number(lm[1])));
      if (/\bgrow/.test(lower)) base.growOnEat = true;
      if (findNamedColor(raw)) base.snakeColor = pickedColor;
      base.stepMs = speedChoice === 'fast' ? 190 : speedChoice === 'slow' ? 500 : 320;
    }

    return {
      kind: 'game',
      draft: base,
      reply: `Created Draft Game "${base.name}" (${gameType.replace('_', ' ')}).`
    };
  }

  // 2. Animation Concept
  if (/\brainbow|\bwave|\bpulse|\bchase|\bflash|\bblink|\banim|\bglow|\blight show|\bbreathe/.test(lower)) {
    const animType = /\brainbow/.test(lower)
      ? 'rainbow'
      : /\bwave/.test(lower)
        ? 'wave'
        : /\bchase/.test(lower)
          ? 'chase'
          : /\bflash|\bblink/.test(lower)
            ? 'blink'
            : 'pulse';
    const targetHolds = generateConceptHoldIds(lower, state.activeLayout);
    const anim = JSON.parse(JSON.stringify(DEFAULT_ANIMATIONS.find((a) => a.type === animType) || DEFAULT_ANIMATIONS[0]));
    anim.id = `draft_anim_${Date.now()}`;
    anim.name = `${raw.slice(0, 22)}${raw.length > 22 ? '..' : ''}`;
    anim.color = pickedColor;
    anim.speed = speedChoice;
    anim.durationSec = durationSec;
    anim.targetHolds = /\ball\b/.test(lower) ? [] : targetHolds.length >= 6 ? targetHolds : [];
    anim.isPreloaded = false;
    anim.isDraft = true;

    return {
      kind: 'animation',
      draft: anim,
      reply: `Created Draft Animation "${anim.name}" (${animType}, ${speedChoice}, ${durationSec}s).`
    };
  }

  // 3. Pattern / Shape / Route LED Map Concept (fallback for any creative prompt!)
  const matchedPattern = PATTERN_CATALOG.find(
    (p) =>
      lower.includes(p.name.toLowerCase()) ||
      (p.category === 'alphabets' && new RegExp(`\\bletter\\s+${p.name.toLowerCase()}\\b`).test(lower)) ||
      (p.category === 'numbers' && new RegExp(`\\bnumber\\s+${p.name.toLowerCase()}\\b`).test(lower))
  );

  const holdIds = matchedPattern
    ? mapPatternToLayoutHoldIds(matchedPattern, state.activeLayout)
    : generateConceptHoldIds(lower, state.activeLayout);

  const sorted = (state.activeLayout?.holds || [])
    .filter((h) => holdIds.includes(h.id))
    .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

  const startIds = sorted.slice(0, 1).map((h) => h.id);
  const finishIds = sorted.length > 1 ? sorted.slice(-1).map((h) => h.id) : [];
  const midIds = sorted.slice(1, Math.max(1, sorted.length - 1)).map((h) => h.id);

  const routeDraft = {
    id: `draft_route_${Date.now()}`,
    name: `${raw.slice(0, 22)}${raw.length > 22 ? '..' : ''}`,
    selectedHoldIds: sorted.map((h) => h.id),
    startHoldIds: startIds,
    footHoldIds: [],
    finishHoldIds: finishIds,
    color: pickedColor,
    startColor: '#22c55e',
    footColor: '#eab308',
    finishColor: '#ef4444',
    difficulty: /\bhard|\bpro/.test(lower) ? 'Hard' : /\beasy/.test(lower) ? 'Easy' : 'Medium',
    speed: speedChoice,
    durationSec,
    isDraft: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  // Ensure mid holds list isn't empty when route holds = 1
  if (!midIds.length && routeDraft.selectedHoldIds.length === 0 && state.activeLayout?.holds?.length) {
    routeDraft.selectedHoldIds = [state.activeLayout.holds[0].id];
  }

  return {
    kind: 'route',
    draft: routeDraft,
    reply: `Mapped LED draft "${routeDraft.name}" onto ${routeDraft.selectedHoldIds.length} holds.`
  };
}

export const processAssistantPrompt = processConceptPrompt;
