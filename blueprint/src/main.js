import { DEFAULT_ADVANCED_PARAMS, DEFAULT_UNIT_PRICES_INR } from './engine/constants.js?v=15';
import { calculateBlueprint } from './engine/calculator.js?v=15';
import { parseShareSearch, buildShareUrl } from './engine/share.js?v=15';
import { formatDims2D } from './engine/units.js?v=15';
import { validateBlueprint } from './engine/validator.js?v=15';
import { buildAllViews } from './drawings/views.js?v=15';
import { exportSvgToPng, renderSceneToSvg } from './drawings/svg-renderer.js?v=15';
import { PDF_SHEET_DEFS } from './drawings/pdf-exporter.js?v=15';
import { ICONS } from './ui/icons.js?v=15';
import { bindPdfPickerEvents, renderPdfPickerMarkup } from './ui/pdf-picker.js?v=15';
import { renderDesignStage } from './ui/stage-design.js?v=15';
import { renderMaterialsStage } from './ui/stage-materials.js?v=15';

const STORAGE_KEYS = {
  unitPrices: 'wallspec_unit_prices_inr_v1',
  excludedBom: 'wallspec_excluded_bom_v1',
  pdfSheets: 'wallspec_pdf_sheets_v1',
  config: 'wallspec_last_config_v5',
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
const savedExcludedBom = loadJson(STORAGE_KEYS.excludedBom, {});
const defaultSheetIds = PDF_SHEET_DEFS.map((s) => s.id);
const savedPdfSheetsRaw = loadJson(STORAGE_KEYS.pdfSheets, null);
const initialPdfSheets = Array.isArray(savedPdfSheetsRaw)
  ? savedPdfSheetsRaw.filter((id) => defaultSheetIds.includes(id))
  : defaultSheetIds;
const sharedFromUrl = parseShareSearch(window.location.search);

const baseConfig = {
  sizePreset: savedConfig.sizePreset || 'M',
  frameConfig: savedConfig.frameConfig || 'modular',
  angleDeg: savedConfig.angleDeg ?? 20,
  ledWiringMode: savedConfig.ledWiringMode === 'parallel' ? 'parallel' : 'series',
  includeKicker: Boolean(savedConfig.includeKicker),
  useCustomDimensions: Boolean(savedConfig.useCustomDimensions),
  advanced: {
    ...DEFAULT_ADVANCED_PARAMS,
    ...(savedConfig.advanced && typeof savedConfig.advanced === 'object' ? savedConfig.advanced : {})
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
  },
  excludedBomItems: savedExcludedBom,
  pdfSheets: initialPdfSheets.length ? initialPdfSheets : defaultSheetIds
};

const stageContainers = {
  design: document.getElementById('stage-design'),
  materials: document.getElementById('stage-materials')
};

const headerExportBarEl = document.getElementById('header-export-bar');
const validationFooterEl = document.getElementById('validation-footer-status');

function computeAll() {
  const blueprint = calculateBlueprint(state.config, state.unitPrices, state.excludedBomItems);
  const validation = validateBlueprint(blueprint);
  return { blueprint, validation };
}

function showHeaderStatus(msg) {
  const statusEl = headerExportBarEl?.querySelector('#header-export-status');
  if (!statusEl) return;
  statusEl.textContent = msg;
  setTimeout(() => {
    if (statusEl.textContent === msg) statusEl.textContent = '';
  }, 3200);
}

function renderHeaderExports(blueprint, validation) {
  if (!headerExportBarEl) return;
  const wasPickerOpen = Boolean(headerExportBarEl.querySelector('.pdf-sheet-details')?.open);

  headerExportBarEl.innerHTML = `
    <span id="header-export-status" class="mono header-status-msg" aria-live="polite"></span>
    <div class="header-export-controls">
      <button id="btn-header-png" type="button" class="btn btn--header btn--sm" title="Download high-res PNG of active view">
        ${ICONS.image()}<span>PNG</span>
      </button>
      ${renderPdfPickerMarkup(state.pdfSheets, 'btn-header-pdf', { headerStyle: true })}
      <button id="btn-header-share" type="button" class="btn btn--header btn--sm" title="Copy shareable link">
        ${ICONS.share()}<span>Share</span>
      </button>
    </div>
  `;

  if (wasPickerOpen) {
    const detailsEl = headerExportBarEl.querySelector('.pdf-sheet-details');
    if (detailsEl) detailsEl.open = true;
  }

  bindPdfPickerEvents(headerExportBarEl, state, handlers, {
    btnId: 'btn-header-pdf',
    onExported: (filename) => showHeaderStatus(`Saved ${filename}`)
  });

  headerExportBarEl.querySelector('#btn-header-png').addEventListener('click', async () => {
    const { spec, frame } = blueprint;
    const activeTab = state.blueprintTab || 'front';
    const filename = `climbfit-${spec.sizePreset}-${spec.frameConfig}-${activeTab}.png`;
    try {
      let svgEl = document.getElementById('blueprint-svg');
      let tempSvg = null;
      if (!svgEl || state.stage !== 'design') {
        tempSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const scenes = buildAllViews(blueprint, state.unit);
        renderSceneToSvg(tempSvg, scenes[activeTab] || scenes.front, {
          theme: state.theme,
          unit: state.unit,
          configSummary: `${spec.sizePreset} ${formatDims2D(spec.widthMm, spec.heightMm, state.unit)} | ${
            frame.type === 'modular' ? '20×40×2 RHS' : '40×40×2 SHS'
          } | ${spec.angleDeg}°`
        });
        svgEl = tempSvg;
      }
      await exportSvgToPng(svgEl, filename);
      showHeaderStatus(`Saved ${filename}`);
    } catch {
      showHeaderStatus('PNG failed');
    }
  });

  headerExportBarEl.querySelector('#btn-header-share').addEventListener('click', async () => {
    const shareUrl = buildShareUrl(state);
    try {
      window.history.replaceState(null, '', shareUrl);
    } catch {
      // Ignore history error
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showHeaderStatus('Link copied');
    } catch {
      window.prompt('Copy shareable blueprint link:', shareUrl);
      showHeaderStatus('Link ready');
    }
  });

  if (validationFooterEl) {
    validationFooterEl.textContent = `${validation.passedCount}/${validation.totalCount} ${
      validation.valid ? 'OK' : 'CHECK'
    }`;
    validationFooterEl.style.color = validation.valid ? 'var(--success)' : 'var(--danger)';
  }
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
  setUnit(unit) {
    state.unit = unit;
    try {
      window.localStorage.setItem(STORAGE_KEYS.unit, state.unit);
    } catch {
      // Ignore storage error
    }
    render();
  },
  toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    } catch {
      // Ignore storage error
    }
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
    if (validationFooterEl) {
      validationFooterEl.textContent = `${validation.passedCount}/${validation.totalCount} ${
        validation.valid ? 'OK' : 'CHECK'
      }`;
    }
    return blueprint;
  },
  resetUnitPrices() {
    state.unitPrices = { ...DEFAULT_UNIT_PRICES_INR };
    saveJson(STORAGE_KEYS.unitPrices, state.unitPrices);
    render();
  },
  toggleBomItem(key, included) {
    const next = { ...state.excludedBomItems };
    if (included) {
      delete next[key];
    } else {
      next[key] = true;
    }
    state.excludedBomItems = next;
    saveJson(STORAGE_KEYS.excludedBom, state.excludedBomItems);
    render();
  },
  toggleAllBomItems(included, allKeys = []) {
    if (included) {
      state.excludedBomItems = {};
    } else {
      const next = {};
      for (const k of allKeys) next[k] = true;
      state.excludedBomItems = next;
    }
    saveJson(STORAGE_KEYS.excludedBom, state.excludedBomItems);
    render();
  },
  setPdfSheets(sheetIds) {
    state.pdfSheets = sheetIds;
    saveJson(STORAGE_KEYS.pdfSheets, state.pdfSheets);
    render();
  },
  getLatest() {
    return computeAll();
  }
};

function render() {
  try {
    document.documentElement.setAttribute('data-theme', state.theme);
    const { blueprint, validation } = computeAll();
    renderHeaderExports(blueprint, validation);

    document.querySelectorAll('.stage-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.stage === state.stage);
    });

    Object.entries(stageContainers).forEach(([key, el]) => {
      if (el) el.hidden = key !== state.stage;
    });

    if (state.stage === 'design' && stageContainers.design) {
      renderDesignStage(stageContainers.design, state, blueprint, validation, handlers);
    } else if (stageContainers.materials) {
      renderMaterialsStage(stageContainers.materials, state, blueprint, validation, handlers);
    }
    window.__wallspecBooted = true;
  } catch (err) {
    const target = stageContainers.design || stageContainers.materials;
    if (target) {
      target.hidden = false;
      target.innerHTML = `<div style="max-width:640px;margin:32px auto;background:#fff;border:1px solid #da1e28;padding:18px;font-family:monospace;font-size:12px;color:#161616;">
        <strong style="color:#da1e28;">ClimbFit Walls render error:</strong> ${String(err?.message || err)}
      </div>`;
    }
  }
}

document.querySelectorAll('.stage-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    handlers.goToStage(btn.dataset.stage);
  });
});

render();
