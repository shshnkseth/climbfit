import { DEFAULT_ADVANCED_PARAMS, DEFAULT_UNIT_PRICES_INR } from './engine/constants.js?v=29';
import { calculateBlueprint, convertBomUnitPrice } from './engine/calculator.js?v=29';
import { parseShareSearch, buildShareUrl } from './engine/share.js?v=29';
import { validateBlueprint } from './engine/validator.js?v=29';
import { PDF_SHEET_DEFS } from './drawings/pdf-exporter.js?v=29';
import { ICONS } from './ui/icons.js?v=29';
import { bindPdfPickerEvents, renderPdfPickerMarkup } from './ui/pdf-picker.js?v=29';
import { DEFAULT_BG_PRINT } from './ui/stage-background.js?v=29';
import { renderDesignStage } from './ui/stage-design.js?v=29';

const STORAGE_KEYS = {
  unitPrices: 'wallspec_unit_prices_inr_v1',
  bomUnits: 'wallspec_bom_units_v1',
  excludedBom: 'wallspec_excluded_bom_v1',
  pdfSheets: 'wallspec_pdf_sheets_v1',
  config: 'wallspec_last_config_v5',
  bgPrint: 'wallspec_bg_print_v1',
  theme: 'wallspec_theme_v1',
  unit: 'wallspec_unit_v1',
  docTitle: 'wallspec_doc_title_v1'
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
    return t === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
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

function loadDocTitle() {
  try {
    const t = window.localStorage.getItem(STORAGE_KEYS.docTitle);
    return t && t.trim() ? t.trim().slice(0, 48) : 'purple-print';
  } catch {
    return 'purple-print';
  }
}

const savedConfig = loadJson(STORAGE_KEYS.config, {});
const savedBgPrint = loadJson(STORAGE_KEYS.bgPrint, {});
const savedPrices = loadJson(STORAGE_KEYS.unitPrices, {});
const savedBomUnits = loadJson(STORAGE_KEYS.bomUnits, {});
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
  blueprintTab: sharedFromUrl.blueprintTab || 'front',
  docTitle: sharedFromUrl.docTitle || loadDocTitle(),
  advancedExpanded: false,
  theme: loadTheme(),
  unit: sharedFromUrl.unit || loadUnit(),
  panZoom: { zoom: 1, panX: 0, panY: 0 },
  config: baseConfig,
  unitPrices: {
    ...DEFAULT_UNIT_PRICES_INR,
    ...savedPrices
  },
  bomUnits: savedBomUnits,
  excludedBomItems: savedExcludedBom,
  pdfSheets: initialPdfSheets.length ? initialPdfSheets : defaultSheetIds,
  overlayLayers: sharedFromUrl.overlayLayers || {
    panels: true,
    rear: true,
    front: true,
    drilling: true,
    led: true
  },
  backgroundPrint: { ...DEFAULT_BG_PRINT, ...(savedBgPrint || {}) }
};

const stageDesignEl = document.getElementById('stage-design');
const headerExportBarEl = document.getElementById('header-export-bar');
const validationFooterEl = document.getElementById('validation-footer-status');
const docTitleInputEl = document.getElementById('doc-title-input');

function syncDocTitleUI(title) {
  const clean = title && title.trim() ? title.trim().slice(0, 48) : 'purple-print';
  document.title = clean === 'purple-print' ? 'internal/purple-print' : `internal/${clean}`;
  if (docTitleInputEl) {
    if (document.activeElement !== docTitleInputEl) {
      docTitleInputEl.value = clean;
    }
    docTitleInputEl.style.width = `${Math.max(9, Math.min(28, (docTitleInputEl.value || clean).length + 2))}ch`;
  }
}

if (docTitleInputEl) {
  docTitleInputEl.value = state.docTitle;
  syncDocTitleUI(state.docTitle);

  docTitleInputEl.addEventListener('input', () => {
    const raw = docTitleInputEl.value.slice(0, 48);
    state.docTitle = raw.trim() || 'purple-print';
    docTitleInputEl.style.width = `${Math.max(9, Math.min(28, raw.length + 2))}ch`;
    document.title = state.docTitle === 'purple-print' ? 'internal/purple-print' : `internal/${state.docTitle}`;
    try {
      window.localStorage.setItem(STORAGE_KEYS.docTitle, state.docTitle);
    } catch {
      // Ignore storage error
    }
  });

  docTitleInputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      docTitleInputEl.blur();
    }
  });

  docTitleInputEl.addEventListener('blur', () => {
    state.docTitle = docTitleInputEl.value.trim().slice(0, 48) || 'purple-print';
    docTitleInputEl.value = state.docTitle;
    try {
      window.localStorage.setItem(STORAGE_KEYS.docTitle, state.docTitle);
    } catch {
      // Ignore storage error
    }
    syncDocTitleUI(state.docTitle);
    render();
  });
}

function computeAll() {
  const blueprint = calculateBlueprint(
    state.config,
    state.unitPrices,
    state.excludedBomItems,
    state.bomUnits
  );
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
  setBlueprintTab(tabId) {
    state.blueprintTab = tabId;
    render();
  },
  toggleOverlayLayer(layerKey) {
    state.overlayLayers = {
      ...state.overlayLayers,
      [layerKey]: !state.overlayLayers[layerKey]
    };
    render();
  },
  setOverlayLayers(nextLayers) {
    state.overlayLayers = { ...state.overlayLayers, ...nextLayers };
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
  updateBackgroundPrint(patch) {
    state.backgroundPrint = { ...state.backgroundPrint, ...patch };
    saveJson(STORAGE_KEYS.bgPrint, state.backgroundPrint);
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
    state.bomUnits = {};
    saveJson(STORAGE_KEYS.unitPrices, state.unitPrices);
    saveJson(STORAGE_KEYS.bomUnits, state.bomUnits);
    render();
  },
  changeBomUnit(key, newUnitId) {
    const { blueprint } = computeAll();
    const item = blueprint.bom.items.find((i) => i.key === key);
    const oldUnitId = item ? item.unitId : state.bomUnits[key];
    if (!item || oldUnitId === newUnitId) return;
    const currentPrice = state.unitPrices[key] !== undefined ? state.unitPrices[key] : item.unitPriceInr;
    const convertedPrice = convertBomUnitPrice(key, oldUnitId, newUnitId, currentPrice, blueprint.spec);
    state.bomUnits = { ...state.bomUnits, [key]: newUnitId };
    state.unitPrices = { ...state.unitPrices, [key]: convertedPrice };
    saveJson(STORAGE_KEYS.bomUnits, state.bomUnits);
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
    syncDocTitleUI(state.docTitle);
    const { blueprint, validation } = computeAll();
    renderHeaderExports(blueprint, validation);

    if (stageDesignEl) {
      renderDesignStage(stageDesignEl, state, blueprint, validation, handlers);
    }
    window.__wallspecBooted = true;
  } catch (err) {
    if (stageDesignEl) {
      stageDesignEl.hidden = false;
      stageDesignEl.innerHTML = `<div style="max-width:640px;margin:32px auto;background:#fff;border:1px solid #da1e28;padding:18px;font-family:monospace;font-size:12px;color:#161616;">
        <strong style="color:#da1e28;">ClimbFit render error:</strong> ${String(err?.message || err)}
      </div>`;
    }
  }
}

render();
