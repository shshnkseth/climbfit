import { PDF_SHEET_DEFS, downloadBlueprintPdf } from '../drawings/pdf-exporter.js?v=29';
import { ICONS } from './icons.js?v=29';

/**
 * Shared PDF sheet selector popover + Export PDF trigger.
 */
export function renderPdfPickerMarkup(selectedSheets, btnId = 'btn-export-pdf', { headerStyle = false } = {}) {
  const active = new Set(selectedSheets && selectedSheets.length ? selectedSheets : PDF_SHEET_DEFS.map((s) => s.id));
  const count = active.size;
  const sheetsBtnClass = headerStyle ? 'btn btn--header btn--sm' : 'btn btn--ghost btn--sm';

  return `
    <div class="pdf-picker-group">
      <details class="pdf-sheet-details">
        <summary class="${sheetsBtnClass}" title="Choose which PDF sheets to print">
          <span>Sheets (${count}) ▾</span>
        </summary>
        <div class="pdf-sheet-popover">
          <div class="pdf-sheet-presets">
            <button type="button" class="btn btn--ghost btn--xs" data-sheet-preset="all">All</button>
            <button type="button" class="btn btn--ghost btn--xs" data-sheet-preset="drawings">Drawings</button>
            <button type="button" class="btn btn--ghost btn--xs" data-sheet-preset="bom">BOM Only</button>
          </div>
          <div class="pdf-sheet-list">
            ${PDF_SHEET_DEFS.map(
              (s, idx) => `
                <label class="pdf-sheet-item">
                  <input type="checkbox" data-pdf-sheet="${s.id}" ${active.has(s.id) ? 'checked' : ''} />
                  <span>${idx + 1}. ${s.label}</span>
                </label>
              `
            ).join('')}
          </div>
        </div>
      </details>
      <button id="${btnId}" type="button" class="btn btn--primary btn--sm" ${count === 0 ? 'disabled' : ''} title="Download selected PDF sheets">
        ${ICONS.pdf()}<span>PDF (${count})</span>
      </button>
    </div>
  `;
}

export function bindPdfPickerEvents(container, state, handlers, { btnId = 'btn-export-pdf', onExported = null } = {}) {
  container.querySelectorAll('[data-pdf-sheet]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const checked = Array.from(container.querySelectorAll('[data-pdf-sheet]:checked')).map(
        (el) => el.dataset.pdfSheet
      );
      if (checked.length === 0) {
        cb.checked = true;
        return;
      }
      handlers.setPdfSheets(checked);
    });
  });

  container.querySelectorAll('[data-sheet-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.sheetPreset;
      if (p === 'all') {
        handlers.setPdfSheets(PDF_SHEET_DEFS.map((s) => s.id));
      } else if (p === 'drawings') {
        handlers.setPdfSheets(['front_side', 'rear_panels', 'drilling', 'led']);
      } else if (p === 'bom') {
        handlers.setPdfSheets(['summary', 'bom']);
      }
    });
  });

  const exportBtn = container.querySelector(`#${btnId}`);
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const latest = handlers.getLatest();
      const filename = downloadBlueprintPdf(latest.blueprint, latest.validation, state.unit, state.pdfSheets, state.docTitle);
      if (onExported) onExported(filename);
    });
  }
}
