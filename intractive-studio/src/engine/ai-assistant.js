/**
 * Intractive Studio — Built-in Natural Language Game & Route Assistant Engine.
 * Parses user prompts deterministically into validated Game / Route config patches
 * and applies live previews directly to the studio state.
 */

import { DEFAULT_GAMES } from './constants.js?v=2';
import { PATTERN_CATALOG, mapPatternToLayoutHoldIds } from './patterns.js?v=2';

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
  magenta: '#d946ef',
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
      const hex = m[0].match(/#[0-9a-f]{6}/i);
      if (hex) return hex[0];
    }
  }
  const directHex = lower.match(/#[0-9a-f]{6}/);
  if (directHex) return directHex[0];
  for (const [name, hex] of Object.entries(COLOR_WORDS)) {
    if (new RegExp(`\\b${name}\\b`).test(lower)) return hex;
  }
  return null;
}

function detectGameType(text) {
  const lower = text.toLowerCase();
  if (/\blava\b|\bsafe hold|\bfloor is lava/.test(lower)) return 'lava';
  if (/\bmemory\b|\btrail\b|\bsequence\b|\bremember\b/.test(lower)) return 'memory_trail';
  if (/\bsnake\b|\bfood\b|\bgrow/.test(lower)) return 'snake';
  return null;
}

function buildBaseGameFromTemplate(gameType, customName = null) {
  const base =
    DEFAULT_GAMES.find((g) => g.gameType === gameType) ||
    DEFAULT_GAMES[0];
  const copy = JSON.parse(JSON.stringify(base));
  copy.id = `game_${gameType}_${Date.now()}`;
  copy.libraryGroup = 'my_games';
  copy.isPreloaded = false;
  copy.name = customName || `${base.name} (AI)`;
  return copy;
}

/**
 * Process a natural-language prompt and return a structured AssistantAction result:
 * { reply, needsClarification, quickReplies, stagedGame, saveGameId, openGameId, renameAction, deleteGameId, duplicateGameId, createdRoute }
 */
export function processAssistantPrompt(prompt, state) {
  const raw = String(prompt || '').trim();
  const lower = raw.toLowerCase();
  if (!raw) {
    return { reply: 'Describe a game, route, or adjustment (e.g. "Create a lava game with 30% safe holds").' };
  }

  // 1. Delete / Remove a saved game
  if (/^(delete|remove)\s+(the\s+)?(game\s+)?/.test(lower) && /\bgame\b|\blava\b|\bmemory\b|\bsnake\b/.test(lower)) {
    const target = state.games.find(
      (g) => !g.isPreloaded && (lower.includes(g.name.toLowerCase()) || g.id === state.activeGameId)
    );
    if (target) {
      return {
        reply: `Deleted "${target.name}" from My Games.`,
        deleteGameId: target.id
      };
    }
    return {
      reply: 'Preloaded games cannot be deleted. Select or name a game in My Games to delete.'
    };
  }

  // 2. Rename game
  const renameMatch = raw.match(/rename\s+(?:game\s+)?["']?([^"']+?)["']?\s+to\s+["']?([^"']+)["']?$/i) || raw.match(/rename\s+(?:to|as)\s+["']?([^"']+)["']?$/i);
  if (renameMatch) {
    const nextName = (renameMatch[2] || renameMatch[1] || '').trim();
    if (nextName) {
      return {
        reply: `Renamed active game to "${nextName}".`,
        renameAction: { id: state.activeGameId, name: nextName }
      };
    }
  }

  // 3. Duplicate active or named game
  if (/\b(duplicate|clone|copy)\b/.test(lower) && /\bgame\b/.test(lower)) {
    const named = state.games.find((g) => lower.includes(g.name.toLowerCase()));
    const src = named || state.activeGame;
    return {
      reply: `Duplicated "${src.name}" into My Games.`,
      duplicateGameId: src.id
    };
  }

  // 4. Save staged preview or active game to My Games
  if (/^(save|keep|store)\b/.test(lower) && !/\broute\b/.test(lower)) {
    return {
      reply: 'Saved current game configuration to My Games.',
      saveCurrentDraft: true
    };
  }

  // 5. Open saved game by name
  if (/^(open|load|switch to|play|simulate|run)\b/.test(lower)) {
    const matched = state.games.find((g) => lower.includes(g.name.toLowerCase()));
    if (matched) {
      return {
        reply: `Opened "${matched.name}" in Simulation.`,
        openGameId: matched.id,
        autoSimulate: /\b(play|simulate|run)\b/.test(lower)
      };
    }
  }

  // 6. Create Route or Pattern from natural language
  if (/\broute\b|\bpattern\b/.test(lower) && !detectGameType(lower)) {
    const routeColor = findNamedColor(raw) || state.activeColor || '#8b5cf6';
    const matchedPattern = PATTERN_CATALOG.find(
      (p) =>
        lower.includes(p.name.toLowerCase()) ||
        (p.category === 'alphabets' && new RegExp(`\\bletter\\s+${p.name.toLowerCase()}\\b`).test(lower)) ||
        (p.category === 'numbers' && new RegExp(`\\bnumber\\s+${p.name.toLowerCase()}\\b`).test(lower))
    );

    if (matchedPattern) {
      const holdIds = mapPatternToLayoutHoldIds(matchedPattern, state.activeLayout);
      const createdRoute = {
        id: `route_${Date.now()}`,
        name: `${matchedPattern.label} Route`,
        category: 'my_routes',
        selectedHoldIds: holdIds,
        startHoldIds: holdIds.slice(0, 1),
        finishHoldIds: holdIds.slice(-1),
        color: routeColor,
        startColor: '#22c55e',
        finishColor: '#ef4444',
        difficulty: 'Medium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      return {
        reply: `Mapped "${matchedPattern.label}" onto ${holdIds.length} holds (${routeColor}) and previewed it on the wall.`,
        createdRoute
      };
    }

    if (state.selectedHoldIds?.length >= 2) {
      const sorted = state.activeLayout.holds
        .filter((h) => state.selectedHoldIds.includes(h.id))
        .sort((a, b) => a.row - b.row);
      const createdRoute = {
        id: `route_${Date.now()}`,
        name: `AI Route ${state.routes.length + 1}`,
        category: 'my_routes',
        selectedHoldIds: sorted.map((h) => h.id),
        startHoldIds: [sorted[0].id],
        finishHoldIds: [sorted[sorted.length - 1].id],
        color: routeColor,
        startColor: '#22c55e',
        finishColor: '#ef4444',
        difficulty: 'Medium',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      return {
        reply: `Created "${createdRoute.name}" from your ${sorted.length} selected holds.`,
        createdRoute
      };
    }

    return {
      reply: 'Select holds on the wall first or name a pattern (like "star", "heart", or "letter A") to build a route.'
    };
  }

  // 7. Create or Modify Game (Lava, Memory Trail, Snake)
  const isCreateIntent = /\b(create|new|make|build|generate)\b/.test(lower) && !/\bmore difficult|\bharder|\beasier|\bfaster|\bslower\b/.test(lower);
  const detectedType = detectGameType(lower);

  if (isCreateIntent && !detectedType) {
    return {
      reply: 'Which game would you like to create: Lava, Memory Trail, or Snake?',
      needsClarification: true,
      quickReplies: [
        { label: 'Lava', prompt: 'Create a lava game with 40% safe holds' },
        { label: 'Memory Trail', prompt: 'Create a memory trail game with 6 holds and 3 rounds' },
        { label: 'Snake', prompt: 'Create a snake game that grows on targets' }
      ]
    };
  }

  const targetType = detectedType || state.activeGame?.gameType || 'lava';
  const baseGame = isCreateIntent
    ? buildBaseGameFromTemplate(targetType)
    : JSON.parse(JSON.stringify(state.activeGame?.gameType === targetType ? state.activeGame : buildBaseGameFromTemplate(targetType)));

  const changes = [];

  // Difficulty tweaks
  if (/\bmore difficult\b|\bharder\b|\btougher\b|\bpro\b/.test(lower)) {
    baseGame.difficulty = 'Hard';
    if (targetType === 'lava') {
      baseGame.safePercent = Math.max(20, (baseGame.safePercent ?? 45) - 15);
      baseGame.dynamicLava = true;
      baseGame.stepMs = Math.max(550, (baseGame.stepMs || 1000) - 250);
      changes.push(`safe holds ${baseGame.safePercent}%, moving lava enabled, step ${baseGame.stepMs}ms`);
    } else if (targetType === 'memory_trail') {
      baseGame.sequenceLength = Math.min(16, (baseGame.sequenceLength || 6) + 2);
      baseGame.previewDurationMs = Math.max(400, (baseGame.previewDurationMs || 900) - 200);
      baseGame.stepMs = Math.max(300, (baseGame.stepMs || 650) - 150);
      changes.push(`sequence ${baseGame.sequenceLength} holds, faster ${baseGame.stepMs}ms flash`);
    } else if (targetType === 'snake') {
      baseGame.stepMs = Math.max(150, Math.round((baseGame.stepMs || 320) * 0.72));
      baseGame.growthRate = Math.max(1, (baseGame.growthRate || 1) + 1);
      baseGame.boundaryRule = 'wall_stop';
      changes.push(`speed ${baseGame.stepMs}ms, growth +${baseGame.growthRate}, wall-stop boundaries`);
    }
  } else if (/\beasier\b|\bsimple\b|\beasy\b/.test(lower)) {
    baseGame.difficulty = 'Easy';
    if (targetType === 'lava') {
      baseGame.safePercent = Math.min(70, (baseGame.safePercent ?? 45) + 15);
      baseGame.dynamicLava = false;
      changes.push(`safe holds ${baseGame.safePercent}%, static lava`);
    } else if (targetType === 'memory_trail') {
      baseGame.sequenceLength = Math.max(3, (baseGame.sequenceLength || 6) - 2);
      baseGame.stepMs = Math.min(1200, (baseGame.stepMs || 650) + 200);
      changes.push(`sequence ${baseGame.sequenceLength} holds, step ${baseGame.stepMs}ms`);
    } else if (targetType === 'snake') {
      baseGame.stepMs = Math.min(600, Math.round((baseGame.stepMs || 320) * 1.35));
      baseGame.boundaryRule = 'wrap';
      changes.push(`slower ${baseGame.stepMs}ms speed, wrap walls`);
    }
  }

  // Specific explicit numeric settings
  const pctMatch = lower.match(/(\d+)\s*%\s*(safe|lava)?/);
  if (pctMatch && targetType === 'lava') {
    const val = Math.max(10, Math.min(85, Number(pctMatch[1])));
    baseGame.safePercent = pctMatch[2] === 'lava' ? 100 - val : val;
    changes.push(`${baseGame.safePercent}% safe holds`);
  }

  const holdsMatch = lower.match(/(\d+)\s*holds?/);
  if (holdsMatch) {
    const cnt = Math.max(2, Math.min(18, Number(holdsMatch[1])));
    if (targetType === 'memory_trail') {
      baseGame.sequenceLength = cnt;
      changes.push(`${cnt} sequence holds`);
    } else if (targetType === 'snake') {
      baseGame.snakeLength = cnt;
      changes.push(`snake length ${cnt}`);
    }
  }

  const roundsMatch = lower.match(/(\d+)\s*rounds?/);
  if (roundsMatch && targetType === 'memory_trail') {
    baseGame.rounds = Math.max(1, Math.min(10, Number(roundsMatch[1])));
    changes.push(`${baseGame.rounds} rounds`);
  }

  const durMatch = lower.match(/(\d+)\s*(?:s|sec|seconds)\b/);
  if (durMatch) {
    baseGame.timerSec = Math.max(10, Math.min(300, Number(durMatch[1])));
    changes.push(`${baseGame.timerSec}s duration`);
  }

  const msMatch = lower.match(/(\d+)\s*ms\b/);
  if (msMatch) {
    baseGame.stepMs = Math.max(120, Math.min(3000, Number(msMatch[1])));
    changes.push(`${baseGame.stepMs}ms interval`);
  }

  if (/\bfaster\b|\bquick\b|\bspeed up\b/.test(lower)) {
    baseGame.stepMs = Math.max(140, Math.round((baseGame.stepMs || 500) * 0.7));
    changes.push(`faster (${baseGame.stepMs}ms/step)`);
  } else if (/\bslower\b|\bslow down\b/.test(lower)) {
    baseGame.stepMs = Math.min(2000, Math.round((baseGame.stepMs || 500) * 1.35));
    changes.push(`slower (${baseGame.stepMs}ms/step)`);
  }

  // Flags & Colors per game type
  if (targetType === 'lava') {
    if (/\bmoving\b|\bdynamic\b|\bchanging\b/.test(lower)) {
      baseGame.dynamicLava = true;
      changes.push('moving lava on');
    } else if (/\bstatic\b/.test(lower)) {
      baseGame.dynamicLava = false;
      changes.push('static lava');
    }
    const lavaC = findNamedColor(raw, /(?:red|orange|pink|purple|yellow|blue|green|white|crimson|amber)\s+lava|lava\s+(?:color\s+)?(?:is\s+|to\s+)?[a-z#0-9]+/);
    if (lavaC) {
      baseGame.lavaColor = lavaC;
      changes.push(`lava color ${lavaC}`);
    }
    const safeC = findNamedColor(raw, /(?:green|blue|cyan|purple|yellow|white|emerald|sky)\s+safe|safe\s+(?:holds?\s+)?(?:color\s+)?[a-z#0-9]+/);
    if (safeC) {
      baseGame.safeColor = safeC;
      changes.push(`safe color ${safeC}`);
    }
  } else if (targetType === 'memory_trail') {
    const hiC = findNamedColor(raw);
    if (hiC && !/success|error/.test(lower)) {
      baseGame.highlightColor = hiC;
      changes.push(`highlight color ${hiC}`);
    }
  } else if (targetType === 'snake') {
    if (/\bgrow|\bgrows|\bgrowth\b/.test(lower)) {
      baseGame.growOnEat = true;
      baseGame.growthRate = Math.max(1, baseGame.growthRate || 1);
      changes.push(`grows +${baseGame.growthRate} on target`);
    }
    if (/\bwrap\b/.test(lower)) {
      baseGame.boundaryRule = 'wrap';
      changes.push('wrap walls');
    } else if (/\bbounce\b/.test(lower)) {
      baseGame.boundaryRule = 'bounce';
      changes.push('bounce walls');
    }
    const snC = findNamedColor(raw, /snake\s+(?:color\s+)?[a-z#0-9]+/);
    if (snC) {
      baseGame.snakeColor = snC;
      changes.push(`snake color ${snC}`);
    }
    const tgC = findNamedColor(raw, /(?:target|food)\s+(?:color\s+)?[a-z#0-9]+/);
    if (tgC) {
      baseGame.targetColor = tgC;
      changes.push(`target color ${tgC}`);
    }
  }

  // Bind current selected holds or active route if requested
  if (/\bselected holds\b|\bthese holds\b/.test(lower) && state.selectedHoldIds?.length >= 2) {
    baseGame.selectedHolds = [...state.selectedHoldIds];
    changes.push(`${state.selectedHoldIds.length} selected holds bound`);
  }

  const summaryDetail = changes.length ? changes.join(', ') : `${baseGame.difficulty} defaults`;

  if (isCreateIntent || state.activeGame?.gameType !== targetType) {
    return {
      reply: `Prepared "${baseGame.name}" preview (${summaryDetail}). Previewing live on wall — click Save to add it to My Games.`,
      stagedGame: baseGame
    };
  }

  return {
    reply: `Updated "${baseGame.name}": ${summaryDetail}.`,
    updatedGame: baseGame
  };
}
