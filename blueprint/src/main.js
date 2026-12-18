import { DEFAULT_ADVANCED_PARAMS, DEFAULT_UNIT_PRICES_INR, FRAME_CONFIGS } from './engine/constants.js';
import { calculateBlueprint } from './engine/calculator.js';
import { validateBlueprint } from './engine/validator.js';
import { ICONS } from './ui/icons.js';
import { renderConfigureStage } from './ui/stage-configure.js';
import { renderBlueprintStage } from './ui/stage-blueprint.js';
import { renderMaterialsStage } from './ui/stage-materials.js';

const STORAGE_KEYS = {
  unitPrices: 'wallspec_unit_prices_inr_v1',
  config: 'wallspec_last_config_v1',
  theme: 'wallspec_theme_v1'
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

const savedConfig = loadJson(STORAGE_KEYS.config, {});
const savedPrices = loadJson(STORAGE_KEYS.unitPrices, {});

const state = {
  stage: 'configure',
  blueprintTab: 'front',
  advancedExpanded: false,
  theme: loadTheme(),
  panZoom: { zoom: 1, panX: 0, panY: 0 },
  config: {
    sizePreset: savedConfig.sizePreset || 'M',
    frameConfig: savedConfig.frameConfig || 'modular',
    angleDeg: savedConfig.angleDeg ?? 20,
    useCustomDimensions: Boolean(savedConfig.useCustomDimensions),
    advanced: {
      ...DEFAULT_ADVANCED_PARAMS,
      ...(savedConfig.advanced || {})
    }
  },
  unitPrices: {
    ...DEFAULT_UNIT_PRICES_INR,
    ...savedPrices
  }
};

const stageContainers = {
  configure: document.getElementById('stage-configure'),
  blueprint: document.getElementById('stage-blueprint'),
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

function computeAll() {
  const blueprint = calculateBlueprint(state.config, state.unitPrices);
  const validation = validateBlueprint(blueprint);
  return { blueprint, validation };
}

function updateContextBar(blueprint, validation) {
  const { spec } = blueprint;
  const frameLabel = FRAME_CONFIGS[spec.frameConfig]?.shortLabel || spec.frameConfig;
  contextBarEl.innerHTML = `
    <span class="context-chip"><strong>${spec.sizePreset}</strong> ${spec.widthFt}×${spec.heightFt} ft</span>
    <span class="context-chip"><strong>${frameLabel}</strong></span>
    <span class="context-chip"><strong>${spec.angleDeg}°</strong></span>
  `;

  validationFooterEl.textContent = `${validation.passedCount}/${validation.totalCount} ${
    validation.valid ? 'OK' : 'CHECK'
  }`;
  validationFooterEl.style.color = validation.valid ? 'var(--success)' : 'var(--danger)';
}

const handlers = {
  goToStage(stageName) {
    state.stage = stageName;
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
  const { blueprint, validation } = computeAll();
  updateContextBar(blueprint, validation);

  document.querySelectorAll('.stage-tab').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.stage === state.stage);
  });

  Object.entries(stageContainers).forEach(([key, el]) => {
    el.hidden = key !== state.stage;
  });

  if (state.stage === 'configure') {
    renderConfigureStage(stageContainers.configure, state, blueprint, handlers);
  } else if (state.stage === 'blueprint') {
    renderBlueprintStage(stageContainers.blueprint, state, blueprint, validation, handlers);
  } else if (state.stage === 'materials') {
    renderMaterialsStage(stageContainers.materials, state, blueprint, validation, handlers);
  }
}

document.querySelectorAll('.stage-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    handlers.goToStage(btn.dataset.stage);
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
