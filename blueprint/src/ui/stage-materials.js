import { downloadBlueprintPdf } from '../drawings/pdf-exporter.js?v=10';
import { buildShareUrl } from '../engine/share.js?v=10';
import { formatDims2D, formatLength } from '../engine/units.js?v=10';
import { ICONS } from './icons.js?v=10';

function formatInr(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function renderMaterialsStage(container, state, blueprint, validation, handlers) {
  const { spec, bom, comparison, frame, drillingGrid } = blueprint;
  const unit = state.unit || 'mm';
  const activeIsModular = spec.frameConfig === 'modular';

  container.innerHTML = `
    <div class="materials-container">
      <!-- Top Highlighted Summary Strip -->
      <div class="kpi-strip">
        <div class="kpi-card kpi-card--accent">
          <div class="kpi-card__label">${ICONS.bom()} Approx. Grand Total</div>
          <div id="kpi-grand" class="kpi-card__value">${formatInr(bom.grandTotalInr)}</div>
          <div class="kpi-card__sub">Incl. ${bom.wastagePct}% waste · ${bom.labourPct}% labour · ${bom.gstPct}% GST</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.dimensions()} Material Subtotal</div>
          <div id="kpi-subtotal" class="kpi-card__value">${formatInr(bom.subtotalInr)}</div>
          <div class="kpi-card__sub">Editable INR rates · saved locally</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.drilling()} Holes &amp; LEDs</div>
          <div class="kpi-card__value">${drillingGrid.totalHoles} / ${drillingGrid.totalLeds}</div>
          <div class="kpi-card__sub">${drillingGrid.actualRows}R × ${drillingGrid.actualCols}C${spec.includeKicker ? ` (+${drillingGrid.kickerHolesCount} kicker)` : ''}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.panels()} Total Est. Weight</div>
          <div id="kpi-weight" class="kpi-card__value">${bom.totalWeightKg.toFixed(1)} kg</div>
          <div class="kpi-card__sub">${bom.includedCount}/${bom.totalItemCount} items selected</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${activeIsModular ? ICONS.modular() : ICONS.fixedFrame()} Active Frame</div>
          <div class="kpi-card__value">${activeIsModular ? 'Modular' : 'Fixed'}</div>
          <div class="kpi-card__sub">${frame.sectionsCount} sec · ${formatLength(frame.totalPipeLengthMm, unit)} pipe</div>
        </div>
      </div>

      <!-- Compact Action Header -->
      <div class="section-block" style="padding:12px 16px;">
        <div class="bom-header">
          <div class="section-title-row">
            ${ICONS.bom()}
            <h2 class="section-title">Bill of Materials</h2>
            <span class="section-hint mono">· ${spec.sizePreset} (${formatDims2D(spec.widthMm, spec.heightMm, unit)}${spec.includeKicker ? ' + 1ft Kicker' : ''}) · ${bom.includedCount}/${bom.totalItemCount} included</span>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button id="btn-reset-prices" type="button" class="btn btn--ghost btn--sm">${ICONS.reset()}<span>Reset Rates</span></button>
            <button id="btn-back-blueprint" type="button" class="btn btn--ghost btn--sm">${ICONS.arrowLeft()}<span>Blueprint</span></button>
            <button id="btn-share-bom" type="button" class="btn btn--ghost btn--sm">${ICONS.share()}<span>Share Link</span></button>
            <button id="btn-export-pdf" type="button" class="btn btn--primary btn--sm">${ICONS.pdf()}<span>Export PDF</span></button>
          </div>
        </div>
      </div>

      <!-- Compact BOM Table -->
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:38px; text-align:center;">
                <input
                  id="bom-toggle-all"
                  type="checkbox"
                  ${bom.includedCount === bom.totalItemCount ? 'checked' : ''}
                  title="Include / exclude all items"
                  aria-label="Include or exclude all material items"
                />
              </th>
              <th>Material</th>
              <th class="num-col">Qty</th>
              <th>Unit</th>
              <th class="num-col">Weight (kg)</th>
              <th class="num-col">Unit Price (INR)</th>
              <th class="num-col">Total (INR)</th>
            </tr>
          </thead>
          <tbody>
            ${bom.items
              .map(
                (item) => `
                  <tr class="${item.included ? '' : 'bom-row--excluded'}">
                    <td style="text-align:center;">
                      <input
                        type="checkbox"
                        class="bom-include-cb"
                        data-bom-include="${item.key}"
                        ${item.included ? 'checked' : ''}
                        aria-label="Include ${item.material} in estimate"
                      />
                    </td>
                    <td>
                      <strong>${item.material}</strong>
                      <span class="item-sub">${item.included ? item.note : `Excluded from total · ${item.note}`}</span>
                    </td>
                    <td class="num-col">${item.qty}</td>
                    <td>${item.unit}</td>
                    <td class="num-col">${item.included ? item.weightKg.toFixed(1) : '0.0'}</td>
                    <td class="num-col">
                      <input
                        type="number"
                        class="price-input"
                        data-price-key="${item.key}"
                        min="0"
                        step="1"
                        value="${item.unitPriceInr}"
                        aria-label="Unit price in INR for ${item.material}"
                      />
                    </td>
                    <td class="num-col" data-line-total="${item.key}">${formatInr(item.lineTotalInr)}</td>
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <!-- Comparison & Cost Summary -->
      <div class="bom-footer-grid">
        <div class="section-block" style="display:flex; flex-direction:column; gap:10px;">
          <div class="section-header" style="margin-bottom:0;">
            <div class="section-title-row">
              ${ICONS.compare()}
              <h3 class="section-title">Frame Comparison</h3>
            </div>
            <div style="display:flex; gap:6px;">
              <button
                type="button"
                class="btn btn--sm ${activeIsModular ? 'btn--primary' : 'btn--ghost'}"
                data-switch-frame="modular"
              >Modular</button>
              <button
                type="button"
                class="btn btn--sm ${!activeIsModular ? 'btn--primary' : 'btn--ghost'}"
                data-switch-frame="fixed"
              >Fixed</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th class="num-col ${activeIsModular ? 'highlight-cell' : ''}">Modular (${comparison.modular.pipeLabel})</th>
                  <th class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">Fixed (${comparison.fixed.pipeLabel})</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Pipe Length</td>
                  <td class="num-col ${activeIsModular ? 'highlight-cell' : ''}">${formatLength(comparison.modular.pipeLengthM * 1000, unit)} (${comparison.modular.stockPipes6m}×6m)</td>
                  <td class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">${formatLength(comparison.fixed.pipeLengthM * 1000, unit)} (${comparison.fixed.stockPipes6m}×6m)</td>
                </tr>
                <tr>
                  <td>Pipe Weight</td>
                  <td class="num-col ${activeIsModular ? 'highlight-cell' : ''}">${comparison.modular.pipeWeightKg} kg</td>
                  <td class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">${comparison.fixed.pipeWeightKg} kg</td>
                </tr>
                <tr>
                  <td>Joining Hardware</td>
                  <td class="num-col ${activeIsModular ? 'highlight-cell' : ''}">${comparison.modular.joiningHardwareCount} M12 bolts</td>
                  <td class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">0 (welded)</td>
                </tr>
                <tr>
                  <td>Est. Cost (Sub / Total)</td>
                  <td id="cmp-modular-cost" class="num-col ${activeIsModular ? 'highlight-cell' : ''}">
                    ${formatInr(comparison.modular.materialSubtotalInr)} / ${formatInr(comparison.modular.grandTotalInr)}
                  </td>
                  <td id="cmp-fixed-cost" class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">
                    ${formatInr(comparison.fixed.materialSubtotalInr)} / ${formatInr(comparison.fixed.grandTotalInr)}
                  </td>
                </tr>
                <tr>
                  <td>Sections</td>
                  <td class="num-col ${activeIsModular ? 'highlight-cell' : ''}">${comparison.modular.sectionsCount} modules</td>
                  <td class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">1 continuous</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="notice-bar">Preliminary geometry &amp; material estimates — not structural approval.</div>
        </div>

        <div class="summary-box">
          <h3 class="rail-title" style="margin-bottom:4px;">${ICONS.bom()} Cost Breakdown</h3>
          <div class="summary-row">
            <span>Material Subtotal</span>
            <span id="sum-subtotal" class="mono">${formatInr(bom.subtotalInr)}</span>
          </div>
          <div class="summary-row">
            <span>Wastage (${bom.wastagePct}%)</span>
            <span id="sum-wastage" class="mono">${formatInr(bom.wastageInr)}</span>
          </div>
          <div class="summary-row">
            <span>Labour (${bom.labourPct}%)</span>
            <span id="sum-labour" class="mono">${formatInr(bom.labourInr)}</span>
          </div>
          <div class="summary-row">
            <span>GST (${bom.gstPct}%)</span>
            <span id="sum-gst" class="mono">${formatInr(bom.gstInr)}</span>
          </div>
          <div class="summary-row summary-row--total">
            <span>Approx. Grand Total</span>
            <span id="sum-grand" class="mono">${formatInr(bom.grandTotalInr)}</span>
          </div>
          <div id="pdf-export-feedback" class="mono" style="font-size:11px; color:var(--success); min-height:14px;"></div>
        </div>
      </div>
    </div>
  `;

  const toggleAllEl = container.querySelector('#bom-toggle-all');
  if (toggleAllEl) {
    toggleAllEl.indeterminate = bom.includedCount > 0 && bom.includedCount < bom.totalItemCount;
    toggleAllEl.addEventListener('change', (e) => {
      handlers.toggleAllBomItems(
        e.target.checked,
        bom.items.map((i) => i.key)
      );
    });
  }

  container.querySelectorAll('[data-bom-include]').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      handlers.toggleBomItem(cb.dataset.bomInclude, e.target.checked);
    });
  });

  container.querySelectorAll('[data-price-key]').forEach((input) => {
    input.addEventListener('input', () => {
      const val = Math.max(0, Number(input.value) || 0);
      const updated = handlers.updateUnitPriceInPlace(input.dataset.priceKey, val);

      for (const item of updated.bom.items) {
        const cell = container.querySelector(`[data-line-total="${item.key}"]`);
        if (cell) cell.textContent = formatInr(item.lineTotalInr);
      }

      container.querySelector('#kpi-subtotal').textContent = formatInr(updated.bom.subtotalInr);
      container.querySelector('#kpi-grand').textContent = formatInr(updated.bom.grandTotalInr);
      container.querySelector('#sum-subtotal').textContent = formatInr(updated.bom.subtotalInr);
      container.querySelector('#sum-wastage').textContent = formatInr(updated.bom.wastageInr);
      container.querySelector('#sum-labour').textContent = formatInr(updated.bom.labourInr);
      container.querySelector('#sum-gst').textContent = formatInr(updated.bom.gstInr);
      container.querySelector('#sum-grand').textContent = formatInr(updated.bom.grandTotalInr);

      container.querySelector('#cmp-modular-cost').textContent = `${formatInr(
        updated.comparison.modular.materialSubtotalInr
      )} / ${formatInr(updated.comparison.modular.grandTotalInr)}`;
      container.querySelector('#cmp-fixed-cost').textContent = `${formatInr(
        updated.comparison.fixed.materialSubtotalInr
      )} / ${formatInr(updated.comparison.fixed.grandTotalInr)}`;
    });
  });

  container.querySelectorAll('[data-switch-frame]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateConfig({ frameConfig: btn.dataset.switchFrame });
    });
  });

  container.querySelector('#btn-reset-prices').addEventListener('click', () => {
    handlers.resetUnitPrices();
  });

  container.querySelector('#btn-back-blueprint').addEventListener('click', () => {
    handlers.goToStage('design');
  });

  container.querySelector('#btn-share-bom').addEventListener('click', async () => {
    const shareUrl = buildShareUrl(state);
    const fb = container.querySelector('#pdf-export-feedback');
    try {
      await navigator.clipboard.writeText(shareUrl);
      if (fb) fb.textContent = 'Share link copied';
    } catch {
      window.prompt('Copy shareable blueprint link:', shareUrl);
    }
  });

  container.querySelector('#btn-export-pdf').addEventListener('click', () => {
    const latest = handlers.getLatest();
    const filename = downloadBlueprintPdf(latest.blueprint, latest.validation, state.unit);
    const fb = container.querySelector('#pdf-export-feedback');
    if (fb) fb.textContent = `Downloaded ${filename}`;
  });
}
