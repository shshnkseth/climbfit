/**
 * Intractive Studio — Unified Conversational AI Assistant Engine.
 * Supports:
 *  - Creating validated Lava, Memory Trail, Snake, Route, Pattern, and Animation configs
 *  - Conversational follow-ups modifying the active/staged game without silently overwriting saved games
 *  - Concise clarification when game type is omitted
 */

import { DEFAULT_ANIMATIONS, DEFAULT_GAMES } from './constants.js?v=11';
import { PATTERN_CATALOG, mapPatternToLayoutHoldIds } from './patterns.js?v=11';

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

function findNamedColor(text, contextRegex = null) {
  const lower = text.toLowerCase();
  if (contextRegex) {
    const m = lower.match(contextRegex);
    if (m) {
      for (const word of Object.keys(COLOR_WORDS)) {
        if (m[0].includes(word)) return COLOR_WORDS[word];
      }
    }
  }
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

  if (/\bborder|\bframe|\bedge/.test(lower)) {
    return holds
      .filter((h) => h.row === rows[0] || h.row === rows[rows.length - 1] || h.col === cols[0] || h.col === cols[cols.length - 1])
      .map((h) => h.id);
  }
  if (/\bzigzag|\bserpentine/.test(lower)) {
    return holds.filter((h, i) => (h.row % 3 === 1 && Math.abs(h.col - midC) <= 2) || i % 15 === 0).map((h) => h.id);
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

  const out = [];
  for (let i = 0; i < rows.length; i += Math.max(1, Math.floor(rows.length / 8))) {
    const cIdx = (Math.floor(cols.length / 2) + ((i % 2 === 0 ? 1 : -1) * ((i % 3) + 1)) + cols.length) % cols.length;
    const match = holds.find((h) => h.row === rows[i] && h.col === cols[cIdx]) || holds.find((h) => h.row === rows[i]);
    if (match) out.push(match.id);
  }
  return out;
}

function detectGameType(lower) {
  if (/\blava\b|\bsafe hold/.test(lower)) return 'lava';
  if (/\bmemory\b|\btrail\b|\bsequence\b/.test(lower)) return 'memory_trail';
  if (/\bsnake\b|\bfood\b|\bgrow/.test(lower)) return 'snake';
  return null;
}

/**
 * Unified AI Assistant processor.
 * Returns structured action:
 *  { reply, needsClarification, quickReplies, kind, draft, updateGameDraft, saveActiveDraft }
 */
export function processAssistantPrompt(prompt, state) {
  const raw = String(prompt || '').trim();
  const lower = raw.toLowerCase();
  if (!raw) {
    return { reply: 'Describe a game, route, or adjustment (e.g. "Create a Lava game with 30% safe holds").' };
  }

  // Save current preview draft
  if (/^(save|keep)\b/.test(lower)) {
    return { saveActiveDraft: true, reply: 'Saved configuration to your library.' };
  }

  const explicitGameType = detectGameType(lower);
  const isModifyFollowUp =
    /\b(make it|harder|more difficult|reduce|increase|easier|faster|slower|change|update|enable|disable|set )\b/.test(lower) &&
    !/\bcreate\b|\bnew\b/.test(lower);

  // Ambiguous "Create a game" without a type -> ask 1 short clarification
  if (/\b(create|new|make|build)\b/.test(lower) && /\bgame\b/.test(lower) && !explicitGameType) {
    return {
      needsClarification: true,
      reply: 'Which game type would you like: Lava, Memory Trail, or Snake?',
      quickReplies: [
        { label: 'Lava', prompt: 'Create a Lava game with 40% safe holds' },
        { label: 'Memory Trail', prompt: 'Create a Memory Trail game with 6 holds and 3 rounds' },
        { label: 'Snake', prompt: 'Create a Snake game that grows on targets' }
      ]
    };
  }

  const pickedColor = findNamedColor(raw);
  const durMatch = lower.match(/(\d+)\s*(?:s|sec|seconds)\b/);
  const durationSec = durMatch ? Math.max(5, Math.min(300, Number(durMatch[1]))) : null;
  const speedChoice = /\bfast|\bquick/.test(lower) ? 'fast' : /\bslow/.test(lower) ? 'slow' : null;

  // Game creation or conversational follow-up modification
  if (explicitGameType || (isModifyFollowUp && (state.activeGame || state.stagedGame))) {
    const activeBase = state.stagedGame || state.activeGame || DEFAULT_GAMES[0];
    const targetType = explicitGameType || activeBase.gameType || 'lava';

    // Never silently overwrite saved/preloaded games when following up — stage a preview draft if target is preloaded
    const shouldCreateFresh = /\b(create|new|make|build)\b/.test(lower) || activeBase.gameType !== targetType || activeBase.isPreloaded;
    const target = shouldCreateFresh
      ? {
          ...JSON.parse(JSON.stringify(DEFAULT_GAMES.find((g) => g.gameType === targetType) || DEFAULT_GAMES[0])),
          id: `draft_game_${Date.now()}`,
          name:
            targetType === 'lava'
              ? 'Custom Lava'
              : targetType === 'memory_trail'
                ? 'Custom Memory Trail'
                : 'Custom Snake',
          isPreloaded: false,
          isDraft: true,
          libraryGroup: 'my_games'
        }
      : JSON.parse(JSON.stringify(activeBase));

    const changes = [];

    if (/\bharder|\bmore difficult|\btougher|\breduce.*safe/.test(lower)) {
      target.difficulty = 'Hard';
      if (targetType === 'lava') {
        target.safePercent = Math.max(15, (target.safePercent ?? 45) - 15);
        target.dynamicLava = true;
        target.stepMs = Math.max(550, (target.stepMs || 1000) - 250);
        changes.push(`safe holds reduced to ${target.safePercent}%`, 'moving lava enabled');
      } else if (targetType === 'memory_trail') {
        target.sequenceLength = Math.min(18, (target.sequenceLength || 6) + 2);
        target.stepMs = Math.max(300, (target.stepMs || 650) - 150);
        changes.push(`sequence increased to ${target.sequenceLength} holds`, 'faster flash speed');
      } else {
        target.stepMs = Math.max(160, Math.round((target.stepMs || 320) * 0.72));
        target.growthRate = Math.max(1, (target.growthRate || 1) + 1);
        changes.push(`speed ${target.stepMs}ms`, `growth +${target.growthRate}`);
      }
    } else if (/\beasier|\bincrease.*safe/.test(lower)) {
      target.difficulty = 'Easy';
      if (targetType === 'lava') {
        target.safePercent = Math.min(75, (target.safePercent ?? 45) + 15);
        target.dynamicLava = false;
        changes.push(`safe holds increased to ${target.safePercent}%`);
      } else if (targetType === 'memory_trail') {
        target.sequenceLength = Math.max(3, (target.sequenceLength || 6) - 2);
        changes.push(`sequence reduced to ${target.sequenceLength} holds`);
      } else {
        target.stepMs = Math.min(550, Math.round((target.stepMs || 320) * 1.35));
        changes.push('slower snake speed');
      }
    }

    if (durationSec !== null) {
      target.durationSec = durationSec;
      changes.push(`${durationSec}s duration`);
    }
    if (speedChoice) {
      target.stepMs =
        targetType === 'snake'
          ? speedChoice === 'fast' ? 180 : 520
          : speedChoice === 'fast' ? 400 : 1200;
      changes.push(`${speedChoice} speed`);
    }

    if (targetType === 'lava') {
      const pct = lower.match(/(\d+)\s*%/);
      if (pct) {
        target.safePercent = Math.max(15, Math.min(80, Number(pct[1])));
        changes.push(`${target.safePercent}% safe holds`);
      }
      if (/\bmoving|\bdynamic/.test(lower)) {
        target.dynamicLava = true;
        changes.push('moving lava on');
      }
      const lavaC = findNamedColor(raw, /(?:red|orange|pink|purple|yellow|blue|green)\s+lava|lava\s+[a-z#0-9]+/);
      if (lavaC) {
        target.lavaColor = lavaC;
        changes.push(`lava color ${lavaC}`);
      }
      const safeC = findNamedColor(raw, /(?:green|blue|cyan|purple|yellow)\s+safe|safe\s+[a-z#0-9]+/);
      if (safeC) {
        target.safeColor = safeC;
        changes.push(`safe color ${safeC}`);
      }
    } else if (targetType === 'memory_trail') {
      const hm = lower.match(/(\d+)\s*holds?/);
      const rm = lower.match(/(\d+)\s*rounds?/);
      if (hm) {
        target.sequenceLength = Math.max(2, Math.min(18, Number(hm[1])));
        changes.push(`${target.sequenceLength} holds`);
      }
      if (rm) {
        target.rounds = Math.max(1, Math.min(10, Number(rm[1])));
        changes.push(`${target.rounds} rounds`);
      }
      if (pickedColor) {
        target.highlightColor = pickedColor;
        changes.push(`highlight ${pickedColor}`);
      }
    } else if (targetType === 'snake') {
      const lm = lower.match(/(\d+)\s*(?:length|holds?)/);
      if (lm) {
        target.snakeLength = Math.max(2, Math.min(12, Number(lm[1])));
        changes.push(`length ${target.snakeLength}`);
      }
      if (/\bgrow/.test(lower)) {
        target.growOnEat = true;
        changes.push('grows on target');
      }
      if (pickedColor) {
        target.snakeColor = pickedColor;
        changes.push(`color ${pickedColor}`);
      }
    }

    const summary = changes.length ? changes.join(', ') : `${target.difficulty} configuration`;
    return {
      kind: 'game',
      draft: shouldCreateFresh ? target : null,
      updateGameDraft: shouldCreateFresh ? null : target,
      reply: `${shouldCreateFresh ? 'Prepared' : 'Updated'} "${target.name}" (${summary}). Review on the wall and click Save Changes when ready.`
    };
  }

  // Animation concept
  if (/\brainbow|\bwave|\bpulse|\bchase|\bflash|\bblink|\banim|\bglow/.test(lower)) {
    const animType = /\brainbow/.test(lower)
      ? 'rainbow'
      : /\bwave/.test(lower)
        ? 'wave'
        : /\bchase/.test(lower)
          ? 'chase'
          : /\bflash|\bblink/.test(lower)
            ? 'blink'
            : 'pulse';
    const anim = JSON.parse(JSON.stringify(DEFAULT_ANIMATIONS.find((a) => a.type === animType) || DEFAULT_ANIMATIONS[0]));
    anim.id = `draft_anim_${Date.now()}`;
    anim.name = `${raw.slice(0, 20)}${raw.length > 20 ? '..' : ''}`;
    anim.color = pickedColor || anim.color;
    anim.speed = speedChoice || 'normal';
    anim.durationSec = durationSec || 25;
    anim.isPreloaded = false;
    anim.isDraft = true;
    return {
      kind: 'animation',
      draft: anim,
      reply: `Created Animation Draft "${anim.name}" (${animType}, ${anim.speed}).`
    };
  }

  // Route or Pattern LED Map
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

  const routeDraft = {
    id: `draft_route_${Date.now()}`,
    name: matchedPattern ? `${matchedPattern.label} Route` : `${raw.slice(0, 20)}${raw.length > 20 ? '..' : ''}`,
    selectedHoldIds: sorted.map((h) => h.id),
    startHoldIds: sorted.slice(0, 1).map((h) => h.id),
    footHoldIds: [],
    finishHoldIds: sorted.length > 1 ? sorted.slice(-1).map((h) => h.id) : [],
    color: pickedColor || matchedPattern?.color || '#3b82f6',
    startColor: '#22c55e',
    footColor: '#eab308',
    finishColor: '#ef4444',
    difficulty: /\bhard|\bpro/.test(lower) ? 'Hard' : /\beasy/.test(lower) ? 'Easy' : 'Medium',
    speed: speedChoice || 'normal',
    durationSec: durationSec || 30,
    isDraft: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  return {
    kind: 'route',
    draft: routeDraft,
    reply: `Mapped Route Draft "${routeDraft.name}" onto ${routeDraft.selectedHoldIds.length} holds.`
  };
}

export const processConceptPrompt = processAssistantPrompt;
