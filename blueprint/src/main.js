import { DEFAULT_ADVANCED_PARAMS, DEFAULT_UNIT_PRICES_INR, FRAME_CONFIGS } from './engine/constants.js';
import { calculateBlueprint } from './engine/calculator.js';
import { parseShareSearch } from './engine/share.js';
import { formatDims2D } from './engine/units.js';
import { validateBlueprint } from './engine/validator.js';
import { ICONS } from './ui/icons.js';
import { renderDesignStage } from './ui/stage-design.js';
import { renderMaterialsStage } from './ui/stage-materials.js';

const STORAGE_KEYS = {
  unitPrices: 'wallspec_unit_prices_inr_v1',
  config: 'wallspec_last_config_v1',
  theme: 'wallspec_theme_v1',
  unit: 'wallspec_unit_v1'
};

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function loadTheme() {
  try {
    const t = window.localStorage.getItem(STORAGE_KEYS.theme);
    return t === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function loadUnit() {
  try {
    const u = window.localStorage.getItem(STORAGE_KEYS.unit);
    return u === 'ft' || u === 'm' || u === 'mm' ? u : 'mm';
  } catch {
    return 'mm';
  }
}

const savedConfig = loadJson(STORAGE_KEYS.config, {});
const savedPrices = loadJson(STORAGE_KEYS.unitPrices, {});
const sharedFromUrl = parseShareSearch(window.location.search);

const baseConfig = {
  sizePreset: savedConfig.sizePreset || 'M',
  frameConfig: savedConfig.frameConfig || 'modular',
  angleDeg: savedConfig.angleDeg ?? 20,
  includeKicker: Boolean(savedConfig.includeKicker),
  useCustomDimensions: Boolean(savedConfig.useCustomDimensions),
  advanced: {
    ...DEFAULT_ADVANCED_PARAMS,
    ...(savedConfig.advanced || {})
  }
};

if (sharedFromUrl.hasParams) {
  Object.assign(baseConfig, sharedFromUrl.configPatch);
  baseConfig.advanced = { ...baseConfig.advanced, ...sharedFromUrl.advPatch };
}

const state = {
  stage: 'design',
  blueprintTab: sharedFromUrl.blueprintTab || 'front',
  advancedExpanded: false,
  theme: loadTheme(),
  unit: sharedFromUrl.unit || loadUnit(),
  panZoom: { zoom: 1, panX: 0, panY: 0 },
  config: baseConfig,
  unitPrices: {
    ...DEFAULT_UNIT_PRICES_INR,
    ...savedPrices
  }
};

const stageContainers = {
  design: document.getElementById('stage-design'),
  materials: document.getElementById('stage-materials')
};

const contextBarEl = document.getElementById('context-pill-bar');
const validationFooterEl = document.getElementById('validation-footer-status');
const themeToggleBtn = document.getElementById('btn-theme-toggle');

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  if (themeToggleBtn) {
    themeToggleBtn.innerHTML =
      theme === 'dark'
        ? `${ICONS.sun()}<span>Light</span>`
        : `${ICONS.moon()}<span>Dark</span>`;
  }
}

function applyUnitButtons(unit) {
  document.querySelectorAll('#unit-switcher [data-unit]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.unit === unit);
  });
}

function computeAll() {
  const blueprint = calculateBlueprint(state.config, state.unitPrices);
  const validation = validateBlueprint(blueprint);
  return { blueprint, validation };
}

function updateContextBar(blueprint, validation) {
  const { spec, drillingGrid } = blueprint;
  const frameLabel = FRAME_CONFIGS[spec.frameConfig]?.shortLabel || spec.frameConfig;
  contextBarEl.innerHTML = `
    <span class="context-chip"><strong>${spec.sizePreset}</strong> ${formatDims2D(spec.widthMm, spec.heightMm, state.unit)}${spec.includeKicker ? ' + Kicker' : ''}</span>
    <span class="context-chip"><strong>${drillingGrid.actualRows}R×${drillingGrid.actualCols}C</strong> ${drillingGrid.totalHoles}H / ${drillingGrid.totalLeds} LED</span>
    <span class="context-chip"><strong>${frameLabel}</strong> · ${spec.angleDeg}°</span>
  `;

  validationFooterEl.textContent = `${validation.passedCount}/${validation.totalCount} ${
    validation.valid ? 'OK' : 'CHECK'
  }`;
  validationFooterEl.style.color = validation.valid ? 'var(--success)' : 'var(--danger)';
}

const handlers = {
  goToStage(stageName) {
    state.stage = stageName === 'materials' ? 'materials' : 'design';
    render();
  },
  setBlueprintTab(tabId) {
    state.blueprintTab = tabId;
    render();
  },
  updateConfig(patch) {
    state.config = { ...state.config, ...patch };
    saveJson(STORAGE_KEYS.config, state.config);
    render();
  },
  updateAdvanced(advPatch) {
    state.config = {
      ...state.config,
      advanced: { ...state.config.advanced, ...advPatch }
    };
    saveJson(STORAGE_KEYS.config, state.config);
    render();
  },
  updateUnitPriceInPlace(key, priceValue) {
    state.unitPrices = { ...state.unitPrices, [key]: priceValue };
    saveJson(STORAGE_KEYS.unitPrices, state.unitPrices);
    const { blueprint, validation } = computeAll();
    updateContextBar(blueprint, validation);
    return blueprint;
  },
  resetUnitPrices() {
    state.unitPrices = { ...DEFAULT_UNIT_PRICES_INR };
    saveJson(STORAGE_KEYS.unitPrices, state.unitPrices);
    render();
  },
  getLatest() {
    return computeAll();
  }
};

function render() {
  applyTheme(state.theme);
  applyUnitButtons(state.unit);
  const { blueprint, validation } = computeAll();
  updateContextBar(blueprint, validation);

  document.querySelectorAll('.stage-tab').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.stage === state.stage);
  });

  Object.entries(stageContainers).forEach(([key, el]) => {
    el.hidden = key !== state.stage;
  });

  if (state.stage === 'design') {
    renderDesignStage(stageContainers.design, state, blueprint, validation, handlers);
  } else {
    renderMaterialsStage(stageContainers.materials, state, blueprint, validation, handlers);
  }
}

document.querySelectorAll('.stage-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    handlers.goToStage(btn.dataset.stage);
  });
});

document.querySelectorAll('#unit-switcher [data-unit]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.unit = btn.dataset.unit;
    try {
      window.localStorage.setItem(STORAGE_KEYS.unit, state.unit);
    } catch {
      // Ignore storage error
    }
    render();
  });
});

if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    } catch {
      // Ignore storage error
    }
    render();
  });
}

render();
