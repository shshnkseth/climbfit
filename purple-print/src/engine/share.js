import { DEFAULT_ADVANCED_PARAMS, FRAME_CONFIGS, PIPE_PROFILES, WALL_SIZE_PRESETS } from './constants.js?v=29';
import { normalizeUnit } from './units.js?v=29';

const ADV_PARAM_MAP = [
  ['pp', 'pipeProfileId', 'str'],
  ['pt', 'plywoodThicknessMm', 'num'],
  ['ss', 'studSpacingMm', 'num'],
  ['px', 'gridPitchXMm', 'num'],
  ['py', 'gridPitchYMm', 'num'],
  ['gm', 'gridMode', 'str'],
  ['gc', 'customGridCols', 'num'],
  ['gr', 'customGridRows', 'num'],
  ['gp', 'gridPattern', 'str'],
  ['lh', 'ledsPerHole', 'num'],
  ['lo', 'ledSideOffsetMm', 'num'],
  ['ab', 'angleBracketMm', 'num'],
  ['em', 'gridEdgeMarginMm', 'num'],
  ['emy', 'gridEdgeMarginYMm', 'num'],
  ['hh', 'hingeHeightMm', 'num'],
  ['wh', 'winchHeightMm', 'num'],
  ['wp', 'wastagePct', 'num'],
  ['lp', 'labourPct', 'num'],
  ['gpct', 'gstPct', 'num']
];

export function buildShareUrl(state, baseHref = window.location.href) {
  const url = new URL(baseHref);
  const params = new URLSearchParams();
  const cfg = state.config;

  params.set('s', cfg.sizePreset);
  params.set('f', cfg.frameConfig);
  params.set('a', String(cfg.angleDeg));
  params.set('u', normalizeUnit(state.unit));
  if (state.docTitle && state.docTitle !== 'purple-print') {
    params.set('t', state.docTitle);
  }
  if (state.blueprintTab && state.blueprintTab !== 'front') {
    params.set('v', state.blueprintTab);
  }
  if (state.overlayLayers) {
    const enabled = Object.entries(state.overlayLayers)
      .filter(([, on]) => Boolean(on))
      .map(([k]) => k);
    if (enabled.length < 5) {
      params.set('ov', enabled.join(','));
    }
  }
  if (cfg.includeKicker) {
    params.set('k', '1');
  }
  if (cfg.ledWiringMode === 'parallel') {
    params.set('lw', 'parallel');
  }
  if (cfg.useCustomDimensions) {
    params.set('cd', '1');
    params.set('w', String(cfg.advanced.widthFt));
    params.set('h', String(cfg.advanced.heightFt));
  }

  for (const [shortKey, advKey] of ADV_PARAM_MAP) {
    const val = cfg.advanced[advKey];
    if (val !== undefined && val !== DEFAULT_ADVANCED_PARAMS[advKey]) {
      params.set(shortKey, String(val));
    }
  }

  url.search = params.toString();
  url.hash = '';
  return url.toString();
}

export function parseShareSearch(searchStr) {
  const params = new URLSearchParams(searchStr || '');
  if (![...params.keys()].length) {
    return { hasParams: false };
  }

  const configPatch = {};
  const advPatch = {};

  const s = params.get('s');
  if (s && WALL_SIZE_PRESETS[s]) configPatch.sizePreset = s;

  const f = params.get('f');
  if (f && FRAME_CONFIGS[f]) configPatch.frameConfig = f;

  const a = Number(params.get('a'));
  if (params.has('a') && Number.isFinite(a)) {
    configPatch.angleDeg = Math.min(55, Math.max(0, a));
  }

  if (params.get('k') === '1') {
    configPatch.includeKicker = true;
  }
  if (params.get('lw') === 'parallel' || params.get('lw') === 'series') {
    configPatch.ledWiringMode = params.get('lw');
  }

  if (params.get('cd') === '1') {
    configPatch.useCustomDimensions = true;
    const w = Number(params.get('w'));
    const h = Number(params.get('h'));
    if (Number.isFinite(w)) advPatch.widthFt = w;
    if (Number.isFinite(h)) advPatch.heightFt = h;
  }

  for (const [shortKey, advKey, kind] of ADV_PARAM_MAP) {
    if (!params.has(shortKey)) continue;
    const raw = params.get(shortKey);
    if (kind === 'num') {
      const n = Number(raw);
      if (Number.isFinite(n)) advPatch[advKey] = n;
    } else if (advKey === 'pipeProfileId' && (raw === 'auto' || PIPE_PROFILES[raw])) {
      advPatch[advKey] = raw;
    } else if (advKey === 'gridPattern' && (raw === 'square' || raw === 'staggered')) {
      advPatch[advKey] = raw;
    } else if (advKey === 'gridMode' && (raw === 'auto' || raw === 'custom')) {
      advPatch[advKey] = raw;
    }
  }

  const v = params.get('v');
  const validTabs = ['front', 'rear', 'side', 'panels', 'drilling', 'led', 'overlay', 'background', 'materials'];
  const blueprintTab = validTabs.includes(v) ? v : null;
  let overlayLayers = null;
  if (params.has('ov')) {
    const active = new Set((params.get('ov') || '').split(',').filter(Boolean));
    overlayLayers = {
      panels: active.has('panels'),
      rear: active.has('rear'),
      front: active.has('front'),
      drilling: active.has('drilling'),
      led: active.has('led')
    };
  }
  const unit = params.has('u') ? normalizeUnit(params.get('u')) : null;
  const rawTitle = params.get('t');
  const docTitle = rawTitle ? rawTitle.trim().slice(0, 48) : null;

  return {
    hasParams: true,
    configPatch,
    advPatch,
    unit,
    blueprintTab,
    overlayLayers,
    docTitle
  };
}
