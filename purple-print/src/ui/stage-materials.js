import { BASE_SVG_H, BASE_SVG_W, exportSvgToPng } from '../drawings/svg-renderer.js?v=27';
import { formatDims2D, formatLength } from '../engine/units.js?v=27';
import { ICONS } from './icons.js?v=27';

function formatInr(val) {
  return `₹${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function renderMaterialsPanel(container, state, blueprint, handlers) {
  const { spec, bom, comparison, frame, drillingGrid } = blueprint;
  const unit = state.unit || 'mm';
  const activeIsModular = spec.frameConfig === 'modular';

  container.innerHTML = `
    <div class="materials-container">
      <!-- Primary Highlight KPI Strip -->
      <div class="kpi-strip">
        <div class="kpi-card kpi-card--accent">
          <div class="kpi-card__label">${ICONS.bom()} Approx. Grand Total</div>
          <div id="kpi-grand" class="kpi-card__value">${formatInr(bom.grandTotalInr)}</div>
          <div class="kpi-card__sub">Incl. ${bom.wastagePct}% waste · ${bom.labourPct}% labour · ${bom.gstPct}% GST</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.dimensions()} Material Subtotal</div>
          <div id="kpi-subtotal" class="kpi-card__value">${formatInr(bom.subtotalInr)}</div>
          <div class="kpi-card__sub">${bom.includedCount}/${bom.totalItemCount} items · ${activeIsModular ? 'Modular' : 'Fixed'}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.drilling()} Weight &amp; Matrix</div>
          <div id="kpi-weight" class="kpi-card__value">${bom.totalWeightKg.toFixed(1)} kg</div>
          <div class="kpi-card__sub">${drillingGrid.actualRows}×${drillingGrid.actualCols} · ${drillingGrid.totalLeds} LEDs · ${formatLength(frame.totalPipeLengthMm, unit)} pipe</div>
        </div>
      </div>

      <!-- Compact BOM Header (Secondary Reset Action Only) -->
      <div class="section-block" style="padding:10px 14px;">
        <div class="bom-header">
          <div class="section-title-row">
            ${ICONS.bom()}
            <h2 class="section-title">Bill of Materials</h2>
            <span class="section-hint mono">· ${spec.sizePreset} (${formatDims2D(spec.widthMm, spec.heightMm, unit)}${spec.includeKicker ? ' +K' : ''}) · ${spec.angleDeg}°</span>
          </div>
          <button id="btn-reset-prices" type="button" class="btn btn--ghost btn--sm">${ICONS.reset()}<span>Reset Rates</span></button>
        </div>
      </div>

      <!-- Compact BOM Table -->
      <div class="table-wrap bom-table-wrap">
        <table class="data-table bom-table">
          <thead>
            <tr>
              <th class="bom-cell-check" style="width:34px; text-align:center;">
                <input
                  id="bom-toggle-all"
                  type="checkbox"
                  ${bom.includedCount === bom.totalItemCount ? 'checked' : ''}
                  title="Include / exclude all items"
                  aria-label="Include or exclude all material items"
                />
              </th>
              <th class="bom-cell-material">Material</th>
              <th class="num-col bom-cell-qty">Qty</th>
              <th class="bom-cell-unit">Unit</th>
              <th class="num-col bom-cell-weight">Wt (kg)</th>
              <th class="num-col bom-cell-price">Rate ₹</th>
              <th class="num-col bom-cell-total">Total ₹</th>
            </tr>
          </thead>
          <tbody>
            ${bom.items
              .map(
                (item) => `
                  <tr class="${item.included ? '' : 'bom-row--excluded'}">
                    <td class="bom-cell-check" style="text-align:center;">
                      <input
                        type="checkbox"
                        class="bom-include-cb"
                        data-bom-include="${item.key}"
                        ${item.included ? 'checked' : ''}
                        aria-label="Include ${item.material} in estimate"
                      />
                    </td>
                    <td class="bom-cell-material">
                      <strong>${item.material}</strong>
                      <span class="item-sub">${item.included ? item.note : `Excluded · ${item.note}`}<span class="bom-mobile-wt"> · ${item.included ? item.weightKg.toFixed(1) : '0.0'} kg</span></span>
                    </td>
                    <td class="num-col bom-cell-qty">${item.qty}</td>
                    <td class="bom-cell-unit">
                      ${
                        item.unitOptions && item.unitOptions.length > 1
                          ? `
                            <select class="select bom-unit-select" data-bom-unit="${item.key}" aria-label="Unit for ${item.material}">
                              ${item.unitOptions
                                .map(
                                  (uOpt) =>
                                    `<option value="${uOpt.id}" ${uOpt.id === item.unitId ? 'selected' : ''}>${uOpt.label}</option>`
                                )
                                .join('')}
                            </select>
                          `
                          : `<span class="bom-unit-static">${item.unit}</span>`
                      }
                    </td>
                    <td class="num-col bom-cell-weight">${item.included ? item.weightKg.toFixed(1) : '0.0'}</td>
                    <td class="num-col bom-cell-price">
                      <div class="price-input-wrap">
                        <span class="price-prefix">₹</span>
                        <input
                          type="number"
                          class="price-input"
                          data-price-key="${item.key}"
                          min="0"
                          step="0.01"
                          value="${item.unitPriceInr}"
                          aria-label="Unit price in INR for ${item.material}"
                        />
                      </div>
                    </td>
                    <td class="num-col bom-cell-total" data-line-total="${item.key}">${formatInr(item.lineTotalInr)}</td>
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
            <table class="data-table cmp-table">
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
                  <td class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">${comparison.fixed.joiningHardwareCount > 0 ? `${comparison.fixed.joiningHardwareCount} M12 bolts` : '0 (single bay)'}</td>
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
                  <td class="num-col ${!activeIsModular ? 'highlight-cell' : ''}">${comparison.fixed.sectionsCount} bay${comparison.fixed.sectionsCount > 1 ? 's' : ''}</td>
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

  container.querySelectorAll('[data-bom-unit]').forEach((sel) => {
    sel.addEventListener('change', () => {
      handlers.changeBomUnit(sel.dataset.bomUnit, sel.value);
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
}

function svgEl(tag, attrs = {}, text = null) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (text !== null) node.textContent = text;
  return node;
}

/**
 * Rasterize a clean high-resolution PNG sheet for the Materials & Cost BOM tab.
 */
export async function exportMaterialsSummaryPng(blueprint, unit = 'mm', theme = 'light', docTitle = 'purple-print') {
  const { spec, bom, drillingGrid, frame } = blueprint;
  const isDark = theme === 'dark';
  const bg = isDark ? '#141416' : '#ffffff';
  const cardBg = isDark ? '#1c1c1f' : '#f4f4f5';
  const border = isDark ? '#2a2a2f' : '#e4e4e7';
  const textPrimary = isDark ? '#f4f4f5' : '#09090b';
  const textSecondary = isDark ? '#a1a1aa' : '#52525b';
  const accent = isDark ? '#a78bfa' : '#6d28d9';
  const monoFont = 'Consolas, "IBM Plex Mono", monospace';
  const sansFont = '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif';

  const svg = svgEl('svg', {
    xmlns: 'http://www.w3.org/2000/svg',
    viewBox: `0 0 ${BASE_SVG_W} ${BASE_SVG_H}`
  });

  svg.appendChild(svgEl('rect', { x: 0, y: 0, width: BASE_SVG_W, height: BASE_SVG_H, fill: bg }));
  svg.appendChild(
    svgEl('rect', {
      x: 16,
      y: 16,
      width: BASE_SVG_W - 32,
      height: BASE_SVG_H - 32,
      fill: 'none',
      stroke: border,
      'stroke-width': 1.2
    })
  );

  // Header strip
  svg.appendChild(svgEl('rect', { x: 16, y: 16, width: BASE_SVG_W - 32, height: 52, fill: cardBg, stroke: border }));
  svg.appendChild(
    svgEl(
      'text',
      { x: 34, y: 40, fill: accent, 'font-size': 12, 'font-weight': 700, 'font-family': sansFont },
      `${docTitle || 'purple-print'} — Materials & Cost | ClimbFit`
    )
  );
  svg.appendChild(
    svgEl(
      'text',
      { x: 34, y: 58, fill: textSecondary, 'font-size': 11, 'font-family': monoFont },
      `${spec.sizePreset}: ${formatDims2D(spec.widthMm, spec.heightMm, unit)}${spec.includeKicker ? ' + Kicker' : ''} · ${
        spec.frameConfig === 'modular' ? 'Modular Frame' : 'Fixed Frame'
      } · ${spec.angleDeg} deg · ${drillingGrid.actualRows}x${drillingGrid.actualCols} Grid (${drillingGrid.totalLeds} LEDs)`
    )
  );

  // Summary cards
  const cards = [
    ['Total Cost', `INR ${bom.grandTotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, accent],
    ['Subtotal', `INR ${bom.subtotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, textPrimary],
    ['Total Weight', `${bom.totalWeightKg.toFixed(1)} kg`, textPrimary],
    ['Pipe / Items', `${formatLength(frame.totalPipeLengthMm, unit)} · ${bom.includedCount}/${bom.totalItemCount}`, textPrimary]
  ];
  const cardW = (BASE_SVG_W - 92) / 4;
  cards.forEach(([lbl, val, col], idx) => {
    const cx = 32 + idx * (cardW + 10);
    svg.appendChild(svgEl('rect', { x: cx, y: 84, width: cardW, height: 58, fill: cardBg, stroke: border }));
    svg.appendChild(svgEl('text', { x: cx + 12, y: 104, fill: textSecondary, 'font-size': 10, 'font-weight': 600, 'font-family': sansFont }, lbl));
    svg.appendChild(svgEl('text', { x: cx + 12, y: 129, fill: col, 'font-size': 16, 'font-weight': 700, 'font-family': monoFont }, val));
  });

  // Table header
  const tableX = 32;
  const tableW = BASE_SVG_W - 64;
  const cols = [440, 90, 90, 110, 195, 271];
  let ty = 160;
  svg.appendChild(svgEl('rect', { x: tableX, y: ty, width: tableW, height: 30, fill: cardBg, stroke: border }));
  const hdrs = ['Item', 'Qty', 'Unit', 'Weight (kg)', 'Rate (INR)', 'Total (INR)'];
  let hx = tableX;
  hdrs.forEach((h, i) => {
    const right = i === 1 || i >= 3;
    svg.appendChild(
      svgEl(
        'text',
        {
          x: right ? hx + cols[i] - 12 : hx + 12,
          y: ty + 19,
          'text-anchor': right ? 'end' : 'start',
          fill: textPrimary,
          'font-size': 11,
          'font-weight': 700,
          'font-family': sansFont
        },
        h
      )
    );
    hx += cols[i];
  });

  ty += 30;
  const items = bom.items.filter((i) => i.included !== false).slice(0, 12);
  const rowH = 30;
  items.forEach((item, idx) => {
    svg.appendChild(
      svgEl('rect', {
        x: tableX,
        y: ty,
        width: tableW,
        height: rowH,
        fill: idx % 2 === 1 ? cardBg : bg,
        stroke: border,
        'stroke-width': 0.7
      })
    );
    const cells = [
      item.material,
      String(item.qty),
      item.unit,
      item.weightKg.toFixed(1),
      item.unitPriceInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      item.lineTotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    ];
    let rx = tableX;
    cells.forEach((c, i) => {
      const right = i === 1 || i >= 3;
      svg.appendChild(
        svgEl(
          'text',
          {
            x: right ? rx + cols[i] - 12 : rx + 12,
            y: ty + 19,
            'text-anchor': right ? 'end' : 'start',
            fill: textPrimary,
            'font-size': 11,
            'font-family': i === 0 ? sansFont : monoFont
          },
          c
        )
      );
      rx += cols[i];
    });
    ty += rowH;
  });

  // Footer cost bar
  svg.appendChild(svgEl('rect', { x: 32, y: BASE_SVG_H - 76, width: tableW, height: 42, fill: cardBg, stroke: border }));
  svg.appendChild(
    svgEl(
      'text',
      { x: 46, y: BASE_SVG_H - 50, fill: textSecondary, 'font-size': 11, 'font-family': monoFont },
      `Subtotal: INR ${bom.subtotalInr.toLocaleString('en-IN')}  |  Wastage (${bom.wastagePct}%): INR ${bom.wastageInr.toLocaleString(
        'en-IN'
      )}  |  Labour (${bom.labourPct}%): INR ${bom.labourInr.toLocaleString('en-IN')}  |  GST (${bom.gstPct}%): INR ${bom.gstInr.toLocaleString(
        'en-IN'
      )}`
    )
  );
  svg.appendChild(
    svgEl(
      'text',
      { x: BASE_SVG_W - 46, y: BASE_SVG_H - 50, 'text-anchor': 'end', fill: accent, 'font-size': 13, 'font-weight': 700, 'font-family': monoFont },
      `Grand Total: INR ${bom.grandTotalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
    )
  );

  const slug = String(docTitle || 'purple-print').toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'purple-print';
  const filename = `${slug}-materials.png`;
  await exportSvgToPng(svg, filename);
  return filename;
}
