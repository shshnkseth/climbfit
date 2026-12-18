import { buildAllViews } from '../drawings/views.js';
import { BASE_SVG_H, BASE_SVG_W, renderSceneToSvg } from '../drawings/svg-renderer.js';
import { formatArea, formatCoordPair, formatDims2D, formatLength } from '../engine/units.js';
import { ICONS } from './icons.js';

const VIEW_TABS = [
  { id: 'front', label: 'Front', icon: 'front' },
  { id: 'rear', label: 'Rear', icon: 'rear' },
  { id: 'side', label: 'Side', icon: 'side' },
  { id: 'panels', label: 'Panel layout', icon: 'panels' },
  { id: 'drilling', label: 'Drilling grid', icon: 'drilling' }
];

export function renderBlueprintStage(container, state, blueprint, validation, handlers) {
  const { spec, frame, drillingGrid } = blueprint;
  const unit = state.unit || 'mm';
  const activeTab = VIEW_TABS.some((t) => t.id === state.blueprintTab) ? state.blueprintTab : 'front';
  const scenes = buildAllViews(blueprint, unit);
  const activeScene = scenes[activeTab];

  container.innerHTML = `
    <div class="blueprint-layout">
      <div class="blueprint-main">
        <div class="drawing-toolbar">
          <div class="view-tabs" role="tablist" aria-label="Blueprint views">
            ${VIEW_TABS.map(
              (t) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${t.id === activeTab}"
                  class="view-tab ${t.id === activeTab ? 'is-active' : ''}"
                  data-view-tab="${t.id}"
                >${ICONS[t.icon]()}<span>${t.label}</span></button>
              `
            ).join('')}
          </div>

          <div class="zoom-controls">
            <button id="btn-zoom-out" type="button" class="btn btn--ghost btn--sm" title="Zoom out" aria-label="Zoom out">${ICONS.zoomOut()}</button>
            <span id="zoom-readout" class="zoom-readout">100%</span>
            <button id="btn-zoom-in" type="button" class="btn btn--ghost btn--sm" title="Zoom in" aria-label="Zoom in">${ICONS.zoomIn()}</button>
            <button id="btn-zoom-fit" type="button" class="btn btn--ghost btn--sm">${ICONS.fit()}<span>Fit</span></button>
          </div>
        </div>

        <div id="svg-viewport" class="svg-viewport">
          <svg id="blueprint-svg" class="svg-canvas" role="img" aria-label="${activeScene.meta.title}"></svg>
        </div>
      </div>

      <aside class="blueprint-rail">
        ${renderTabHighlightKpis(activeTab, blueprint, unit)}

        <div class="rail-block">
          <h3 class="rail-title">${ICONS.dimensions()} Wall &amp; Matrix</h3>
          <div class="spec-list">
            <div class="spec-row"><span>Size (${spec.sizePreset})</span><span>${formatDims2D(spec.widthMm, spec.heightMm, unit)}</span></div>
            <div class="spec-row"><span>Grid (R × C)</span><span>${drillingGrid.actualRows} rows × ${drillingGrid.actualCols} cols</span></div>
            <div class="spec-row"><span>Holes / LEDs</span><span>${drillingGrid.totalHoles} / ${drillingGrid.totalLeds}</span></div>
            <div class="spec-row"><span>Frame</span><span>${frame.type === 'modular' ? 'Modular' : 'Fixed'} · ${spec.angleDeg}°</span></div>
          </div>
        </div>

        ${renderTabSpecificDetail(activeTab, blueprint, unit)}

        <div class="rail-block">
          <details class="validation-details">
            <summary class="status-pill ${validation.valid ? 'status-pill--ok' : 'status-pill--err'}">
              <span style="display:inline-flex;align-items:center;gap:6px;">${ICONS.check()} ${validation.passedCount}/${validation.totalCount} CHECKS PASS</span>
              <span>▾</span>
            </summary>
            <div class="check-list">
              ${validation.checks
                .map(
                  (c) => `
                    <div class="check-item" title="${c.detail}">
                      <span>${c.label}</span>
                      <span class="mono" style="color:${c.passed ? 'var(--success)' : 'var(--danger)'}">${
                        c.passed ? 'PASS' : 'FAIL'
                      }</span>
                    </div>
                  `
                )
                .join('')}
            </div>
          </details>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px; margin-top:auto;">
          <button id="btn-to-materials" type="button" class="btn btn--primary" style="justify-content:center;">
            <span>Review Materials</span>
            ${ICONS.arrowRight()}
          </button>
          <button id="btn-back-configure" type="button" class="btn btn--ghost" style="justify-content:center;">
            ${ICONS.arrowLeft()}
            <span>Configure</span>
          </button>
        </div>
      </aside>
    </div>
  `;

  const svgEl = container.querySelector('#blueprint-svg');
  renderSceneToSvg(svgEl, activeScene, {
    theme: state.theme,
    unit,
    configSummary: `${spec.sizePreset} ${formatDims2D(spec.widthMm, spec.heightMm, unit)} | ${
      frame.type === 'modular' ? 'Modular' : 'Fixed'
    } | ${spec.angleDeg}°`
  });

  const viewportEl = container.querySelector('#svg-viewport');
  const zoomReadout = container.querySelector('#zoom-readout');

  const panZoom = state.panZoom || { zoom: 1, panX: 0, panY: 0 };
  state.panZoom = panZoom;

  const applyViewBox = () => {
    const vbW = BASE_SVG_W / panZoom.zoom;
    const vbH = BASE_SVG_H / panZoom.zoom;
    const vbX = (BASE_SVG_W - vbW) / 2 + panZoom.panX;
    const vbY = (BASE_SVG_H - vbH) / 2 + panZoom.panY;
    svgEl.setAttribute('viewBox', `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`);
    zoomReadout.textContent = `${Math.round(panZoom.zoom * 100)}%`;
  };

  const resetFit = () => {
    panZoom.zoom = 1;
    panZoom.panX = 0;
    panZoom.panY = 0;
    applyViewBox();
  };

  const zoomBy = (factor) => {
    panZoom.zoom = Math.min(4.5, Math.max(0.45, panZoom.zoom * factor));
    applyViewBox();
  };

  applyViewBox();

  container.querySelector('#btn-zoom-in').addEventListener('click', () => zoomBy(1.25));
  container.querySelector('#btn-zoom-out').addEventListener('click', () => zoomBy(0.8));
  container.querySelector('#btn-zoom-fit').addEventListener('click', resetFit);

  viewportEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.12 : 0.89);
    },
    { passive: false }
  );

  let isDragging = false;
  let dragStart = { x: 0, y: 0, panX: 0, panY: 0 };
  viewportEl.addEventListener('pointerdown', (e) => {
    isDragging = true;
    dragStart = { x: e.clientX, y: e.clientY, panX: panZoom.panX, panY: panZoom.panY };
    viewportEl.setPointerCapture(e.pointerId);
  });
  viewportEl.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const rect = svgEl.getBoundingClientRect();
    const scaleX = BASE_SVG_W / panZoom.zoom / Math.max(1, rect.width);
    const scaleY = BASE_SVG_H / panZoom.zoom / Math.max(1, rect.height);
    panZoom.panX = dragStart.panX - (e.clientX - dragStart.x) * scaleX;
    panZoom.panY = dragStart.panY - (e.clientY - dragStart.y) * scaleY;
    applyViewBox();
  });
  viewportEl.addEventListener('pointerup', () => {
    isDragging = false;
  });

  container.querySelectorAll('[data-view-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      panZoom.zoom = 1;
      panZoom.panX = 0;
      panZoom.panY = 0;
      handlers.setBlueprintTab(btn.dataset.viewTab);
    });
  });

  container.querySelector('#btn-to-materials').addEventListener('click', () => handlers.goToStage('materials'));
  container.querySelector('#btn-back-configure').addEventListener('click', () => handlers.goToStage('configure'));
}

function renderTabHighlightKpis(tabId, blueprint, unit) {
  const { spec, frame, angleGeometry, panelLayout, drillingGrid } = blueprint;
  const uLen = (mm) => formatLength(mm, unit);
  let cards = [];

  if (tabId === 'rear') {
    cards = [
      { label: 'Pipe Length', value: uLen(frame.totalPipeLengthMm), accent: true },
      { label: 'Pipe Weight', value: `${frame.totalPipeWeightKg} kg` },
      { label: '6m Stock', value: `${frame.stockPipes6m} nos` },
      { label: 'Seam Bolts', value: `${frame.joiningBoltsCount}` }
    ];
  } else if (tabId === 'side') {
    cards = [
      { label: 'Overhang', value: uLen(angleGeometry.overhangProjectionMm), accent: true },
      { label: 'Cable Span', value: uLen(angleGeometry.cableSpanMm) },
      { label: 'Total Rope', value: uLen(angleGeometry.cableTotalMm) },
      { label: 'Lock Strut', value: uLen(angleGeometry.lockStrutMm) }
    ];
  } else if (tabId === 'panels') {
    cards = [
      { label: 'Stock Sheets', value: `${panelLayout.totalStockSheets}`, accent: true },
      { label: 'Utilization', value: `${panelLayout.utilizationPct}%` },
      { label: 'Full / Cut', value: `${panelLayout.fullSheetsCount} / ${panelLayout.partialPanelsCount}` },
      { label: 'Ply Weight', value: `${panelLayout.grossPlywoodWeightKg} kg` }
    ];
  } else if (tabId === 'drilling') {
    cards = [
      { label: 'Rows × Cols', value: `${drillingGrid.actualRows} × ${drillingGrid.actualCols}`, accent: true },
      { label: 'Total Holes', value: `${drillingGrid.totalHoles}` },
      { label: 'Total LEDs', value: `${drillingGrid.totalLeds}` },
      { label: 'Pitch', value: formatDims2D(spec.gridPitchXMm, spec.gridPitchYMm, unit) }
    ];
  } else {
    cards = [
      { label: 'Rows × Cols', value: `${drillingGrid.actualRows} × ${drillingGrid.actualCols}`, accent: true },
      { label: 'Holes / LEDs', value: `${drillingGrid.totalHoles} / ${drillingGrid.totalLeds}` },
      { label: 'Area', value: formatArea(spec.widthMm * spec.heightMm, unit) },
      { label: 'Proj. Top H', value: uLen(angleGeometry.wallTopHeightMm) }
    ];
  }

  return `
    <div class="rail-block">
      <div class="rail-kpi-grid">
        ${cards
          .map(
            (c) => `
              <div class="rail-kpi ${c.accent ? 'rail-kpi--accent' : ''}">
                <div class="rail-kpi__label">${c.label}</div>
                <div class="rail-kpi__value">${c.value}</div>
              </div>
            `
          )
          .join('')}
      </div>
    </div>
  `;
}

function renderTabSpecificDetail(tabId, blueprint, unit) {
  const { spec, frame, angleGeometry, drillingGrid } = blueprint;
  const uLen = (mm) => formatLength(mm, unit);

  if (tabId === 'rear') {
    return `
      <div class="rail-block">
        <h3 class="rail-title">${ICONS.rear()} Cut Schedule (${unit})</h3>
        ${frame.moduleSchedules
          .map(
            (s) => `
              <div style="background:var(--bg-shell); border:1px solid var(--border-subtle); padding:7px 8px; margin-bottom:6px; font-size:11px;">
                <div style="font-weight:600; display:flex; justify-content:space-between; margin-bottom:3px;">
                  <span>${formatDims2D(s.widthMm, s.heightMm, unit)} × ${s.moduleCount}</span>
                  <span class="mono">${uLen(s.pipeLengthPerModuleM * 1000)} ea</span>
                </div>
                ${s.cutList
                  .map(
                    (c) => `
                      <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); color:var(--text-secondary);">
                        <span>${c.role}</span>
                        <span>${c.qtyPerModule}×${formatLength(c.cutLengthMm, unit, { withUnit: false })}</span>
                      </div>
                    `
                  )
                  .join('')}
              </div>
            `
          )
          .join('')}
      </div>
    `;
  }

  if (tabId === 'side') {
    return `
      <div class="rail-block">
        <h3 class="rail-title">${ICONS.side()} Winch &amp; Lock Coords</h3>
        <div class="spec-list">
          <div class="spec-row"><span>Hinge</span><span>${formatCoordPair(angleGeometry.hinge.x, angleGeometry.hinge.y, unit)}</span></div>
          <div class="spec-row"><span>Sheave</span><span>${formatCoordPair(angleGeometry.sheave.x, angleGeometry.sheave.y, unit)}</span></div>
          <div class="spec-row"><span>Winch</span><span>${formatCoordPair(angleGeometry.winch.x, angleGeometry.winch.y, unit)}</span></div>
          <div class="spec-row"><span>Geom. T/W</span><span>${angleGeometry.tensionRatio}</span></div>
        </div>
      </div>
    `;
  }

  if (tabId === 'drilling') {
    return `
      <div class="rail-block">
        <h3 class="rail-title">${ICONS.drilling()} Matrix Spec</h3>
        <div class="spec-list">
          <div class="spec-row"><span>Pattern</span><span>${spec.gridPattern}</span></div>
          <div class="spec-row"><span>First Hole</span><span>${formatCoordPair(drillingGrid.actualStartXMm, drillingGrid.actualStartYMm, unit)}</span></div>
          <div class="spec-row"><span>Edge Margin</span><span>${uLen(spec.gridEdgeMarginMm)}</span></div>
          <div class="spec-row"><span>Filtered</span><span>${drillingGrid.skippedNearSeam.length} pts</span></div>
        </div>
      </div>
    `;
  }

  return '';
}
