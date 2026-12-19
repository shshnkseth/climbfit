import {
  ANGLE_PRESETS,
  PIPE_PROFILES,
  WALL_SIZE_PRESETS
} from '../engine/constants.js?v=29';
import { formatCoordPair, formatDims2D, formatLength } from '../engine/units.js?v=29';
import { buildAllViews } from '../drawings/views.js?v=29';
import { BASE_SVG_H, BASE_SVG_W, exportSvgToJpg, exportSvgToPng, renderSceneToSvg } from '../drawings/svg-renderer.js?v=29';
import { downloadSingleTabPdf } from '../drawings/pdf-exporter.js?v=29';
import { bindBackgroundBarEvents, renderBackgroundBarMarkup, renderBackgroundPrintSvg } from './stage-background.js?v=29';
import { exportMaterialsSummaryPng, renderMaterialsPanel } from './stage-materials.js?v=29';
import { ICONS } from './icons.js?v=29';

const VIEW_TABS = [
  { id: 'front', label: 'Front', icon: 'front' },
  { id: 'rear', label: 'Rear', icon: 'rear' },
  { id: 'side', label: 'Side', icon: 'side' },
  { id: 'panels', label: 'Panel layout', icon: 'panels' },
  { id: 'drilling', label: 'Drilling grid', icon: 'drilling' },
  { id: 'led', label: 'LED config', icon: 'led' },
  { id: 'overlay', label: 'Overlay', icon: 'layers' },
  { id: 'background', label: 'Background print', icon: 'mockup' },
  { id: 'materials', label: 'Materials', icon: 'bom' }
];

const OVERLAY_LAYER_DEFS = [
  { key: 'panels', label: 'Panel Layout', color: '#525252' },
  { key: 'rear', label: 'Rear Frame & L-Brackets', color: '#da1e28' },
  { key: 'front', label: 'Front Face & Hinges', color: '#161616' },
  { key: 'drilling', label: 'Drilling Grid (3-Hole)', color: '#8a3ffc' },
  { key: 'led', label: 'LED Cables & Bus', color: '#0f62fe' }
];

export function renderDesignStage(container, state, blueprint, validation, handlers) {
  const { config, unit } = state;
  const { spec, frame, angleGeometry, panelLayout, drillingGrid, ledLayout } = blueprint;
  const uLen = (mm) => formatLength(mm, unit);

  const activeTab = VIEW_TABS.some((t) => t.id === state.blueprintTab) ? state.blueprintTab : 'front';
  const overlayLayers = state.overlayLayers || {
    panels: true,
    rear: true,
    front: true,
    drilling: true,
    led: true
  };
  const isMaterials = activeTab === 'materials';
  const isBackground = activeTab === 'background';
  const scenes = !isMaterials && !isBackground ? buildAllViews(blueprint, unit, overlayLayers) : null;
  const activeScene = scenes ? scenes[activeTab] : null;

  const prevDetails = container.querySelector('#advanced-params-details');
  const advancedWasOpen = prevDetails ? prevDetails.open : Boolean(state.advancedExpanded);
  const prevSidebarScroll = container.querySelector('.config-sidebar')?.scrollTop || 0;
  const prevMatScroll = container.querySelector('#materials-viewport')?.scrollTop || 0;

  container.innerHTML = `
    <div class="design-workspace">
      <!-- LEFT: Sleek Minimal Configure Sidebar -->
      <aside class="config-sidebar" aria-label="Wall Configuration">
        <!-- Utility Row: Units & Theme -->
        <div class="sidebar-display-bar">
          <div id="unit-switcher" class="unit-switch sidebar-unit-switch" role="group" aria-label="Display units">
            ${['mm', 'ft', 'm']
              .map(
                (u) => `
                  <button type="button" class="unit-btn ${unit === u ? 'is-active' : ''}" data-unit="${u}">${u}</button>
                `
              )
              .join('')}
          </div>
          <button
            id="btn-theme-toggle"
            type="button"
            class="btn btn--ghost btn--sm sidebar-theme-btn"
            aria-label="Toggle dark/light theme"
            title="Switch light / dark theme"
          >
            ${state.theme === 'dark' ? ICONS.sun() : ICONS.moon()}
            <span>${state.theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        <!-- 1. Wall Size & Kicker -->
        <div class="cfg-block">
          <div class="cfg-head">
            <span class="cfg-title">Wall Size</span>
            <span class="cfg-value mono">${formatDims2D(spec.widthMm, spec.heightMm, unit)}</span>
          </div>

          <div class="segmented-bar" role="group" aria-label="Wall size">
            ${Object.values(WALL_SIZE_PRESETS)
              .map((p) => {
                const selected = config.sizePreset === p.id && !config.useCustomDimensions;
                return `
                  <button type="button" class="seg-btn ${selected ? 'is-selected' : ''}" data-size="${p.id}" title="${p.nominalLabel}">
                    ${p.id}
                  </button>
                `;
              })
              .join('')}
            <button type="button" id="btn-size-custom" class="seg-btn ${config.useCustomDimensions ? 'is-selected' : ''}">
              Custom
            </button>
          </div>

          ${
            config.useCustomDimensions
              ? `
                <div class="custom-dims-inline">
                  <div class="field">
                    <label for="adv-width-ft">Width (ft)</label>
                    <input id="adv-width-ft" class="input input--mono" type="number" min="4" max="32" step="1" value="${spec.widthFt}" />
                  </div>
                  <div class="field">
                    <label for="adv-height-ft">Height (ft)</label>
                    <input id="adv-height-ft" class="input input--mono" type="number" min="6" max="20" step="1" value="${spec.heightFt}" />
                  </div>
                </div>
              `
              : ''
          }

          <label class="switch-row ${config.includeKicker ? 'is-active' : ''}">
            <span class="switch-row__label">1 ft Kicker</span>
            <span class="switch-row__meta mono">${
              config.includeKicker ? `+${drillingGrid.kickerLedsCount} LED` : formatDims2D(spec.widthMm, 305, unit)
            }</span>
            <span class="toggle-wrap">
              <input id="cfg-include-kicker" class="toggle-input" type="checkbox" ${config.includeKicker ? 'checked' : ''} />
              <span class="toggle-track"></span>
            </span>
          </label>
        </div>

        <!-- 2. Frame Pipe -->
        <div class="cfg-block">
          <div class="cfg-head">
            <span class="cfg-title">Frame Pipe</span>
            <span class="cfg-value mono">${uLen(spec.pipeProfile.widthMm)} inset</span>
          </div>

          <div class="frame-pair">
            <button type="button" class="frame-pill ${config.frameConfig === 'modular' ? 'is-selected' : ''}" data-frame="modular">
              <span class="frame-pill__top">
                <span class="radio-dot"></span>
                <span class="frame-pill__title">Modular</span>
              </span>
              <span class="frame-pill__spec mono">20×40×2 · ${blueprint.comparison.modular.sectionsCount} sec</span>
            </button>

            <button type="button" class="frame-pill ${config.frameConfig === 'fixed' ? 'is-selected' : ''}" data-frame="fixed">
              <span class="frame-pill__top">
                <span class="radio-dot"></span>
                <span class="frame-pill__title">Fixed</span>
              </span>
              <span class="frame-pill__spec mono">20×40×2 · ${blueprint.comparison.fixed.sectionsCount} bay${blueprint.comparison.fixed.sectionsCount > 1 ? 's' : ''}</span>
            </button>
          </div>
        </div>

        <!-- 3. Overhang Angle -->
        <div class="cfg-block">
          <div class="cfg-head">
            <span class="cfg-title">Overhang</span>
            <div class="angle-input-wrap">
              <input
                id="custom-angle-input"
                type="number"
                class="input input--mono angle-num-input"
                min="0"
                max="55"
                step="1"
                value="${config.angleDeg}"
                aria-label="Overhang angle in degrees"
              />
              <span class="mono" style="font-size:12px; color:var(--text-muted);">°</span>
            </div>
          </div>

          <input
            id="angle-range-slider"
            type="range"
            class="range-slider"
            min="0"
            max="45"
            step="1"
            value="${Math.min(45, config.angleDeg)}"
            aria-label="Adjust overhang angle"
          />

          <div class="angle-grid">
            ${ANGLE_PRESETS.map(
              (deg) => `
                <button type="button" class="angle-btn angle-btn--sm ${config.angleDeg === deg ? 'is-selected' : ''}" data-angle="${deg}">
                  ${deg}°
                </button>
              `
            ).join('')}
          </div>
        </div>

        <!-- 4. LED & Hole Grid -->
        <div class="cfg-block">
          <div class="cfg-head">
            <span class="cfg-title">LED Grid</span>
            <span class="cfg-value mono">${drillingGrid.actualCols}×${drillingGrid.actualRows} · ${drillingGrid.totalLeds} LEDs</span>
          </div>

          <div class="led-mode-switch sidebar-grid-switch" role="group" aria-label="Grid layout mode">
            <button type="button" class="seg-btn seg-btn--sm ${spec.gridMode === 'auto' ? 'is-selected' : ''}" data-grid-mode="auto">
              Auto Pad
            </button>
            <button type="button" class="seg-btn seg-btn--sm ${spec.gridMode === 'custom' ? 'is-selected' : ''}" data-grid-mode="custom">
              Custom C×R
            </button>
          </div>

          ${
            spec.gridMode === 'custom'
              ? `
                <div class="custom-dims-inline">
                  <div class="field">
                    <label for="bar-custom-cols">Cols (max ${drillingGrid.maxFitCols})</label>
                    <input id="bar-custom-cols" type="number" class="input input--mono" min="2" max="${drillingGrid.maxFitCols}" step="1" value="${spec.customGridCols}" />
                  </div>
                  <div class="field">
                    <label for="bar-custom-rows">Rows (max ${drillingGrid.maxFitRows})</label>
                    <input id="bar-custom-rows" type="number" class="input input--mono" min="2" max="${drillingGrid.maxFitRows}" step="1" value="${spec.customGridRows}" />
                  </div>
                  <button type="button" id="btn-balanced-preset" class="btn btn--ghost btn--sm" style="grid-column: span 2; justify-content:center;" title="Apply balanced seam-safe Cols × Rows for current wall size">
                    Balanced Preset
                  </button>
                </div>
              `
              : `<div class="cfg-subline mono">Pad ${uLen(drillingGrid.actualStartXMm)} × ${uLen(drillingGrid.actualStartYMm)} · ${drillingGrid.holesPerPosition || 3} holes/hold · ${uLen(spec.angleBracketMm ?? 40)} L-bracket clear</div>`
          }
        </div>

        <!-- 5. Collapsed Advanced Engineering -->
        <details id="advanced-params-details" class="advanced-details advanced-details--sidebar" ${advancedWasOpen ? 'open' : ''}>
          <summary>
            <span class="section-title-row">${ICONS.sliders()} <span>Advanced Engineering</span></span>
            <span class="section-hint mono">${spec.pipeProfileIdSetting === 'auto' ? 'Auto pipe' : spec.pipeProfile.id}</span>
          </summary>
          <div class="advanced-body advanced-body--sidebar">
            <div class="field" style="grid-column: span 2;">
              <label for="adv-pipe-profile">Steel Pipe Profile</label>
              <select id="adv-pipe-profile" class="select">
                <option value="auto" ${spec.pipeProfileIdSetting === 'auto' ? 'selected' : ''}>Auto (20×40×2 RHS · 20 mm Inset)</option>
                ${Object.values(PIPE_PROFILES)
                  .map(
                    (p) => `<option value="${p.id}" ${spec.pipeProfileIdSetting === p.id ? 'selected' : ''}>${p.label}</option>`
                  )
                  .join('')}
              </select>
            </div>

            <div class="field">
              <label for="adv-ply-thickness">Plywood (mm)</label>
              <input id="adv-ply-thickness" class="input input--mono" type="number" min="12" max="25" step="1"
                value="${spec.plywoodThicknessMm}" />
            </div>

            <div class="field">
              <label for="adv-stud-spacing">Stud Pitch (mm)</label>
              <input id="adv-stud-spacing" class="input input--mono" type="number" min="300" max="1220" step="10"
                value="${spec.studSpacingMm}" />
            </div>

            <div class="field">
              <label for="adv-grid-pitch">Pitch c/c (mm · 6.8")</label>
              <input id="adv-grid-pitch" class="input input--mono" type="number" min="100" max="400" step="0.01"
                value="${spec.gridPitchXMm}" />
            </div>

            <div class="field">
              <label for="adv-leds-per-hole">LEDs / Hold</label>
              <input id="adv-leds-per-hole" class="input input--mono" type="number" min="0" max="4" step="1"
                value="${spec.ledsPerHole}" />
            </div>

            <div class="field">
              <label for="adv-led-offset">LED Offset ± (mm)</label>
              <input id="adv-led-offset" class="input input--mono" type="number" min="16" max="55" step="1"
                value="${spec.ledSideOffsetMm}" />
            </div>

            <div class="field">
              <label for="adv-angle-bracket">L-Bracket Reach (mm)</label>
              <input id="adv-angle-bracket" class="input input--mono" type="number" min="0" max="80" step="2"
                value="${spec.angleBracketMm}" />
            </div>

            <div class="field">
              <label for="adv-grid-mode">Grid Layout</label>
              <select id="adv-grid-mode" class="select">
                <option value="auto" ${spec.gridMode === 'auto' ? 'selected' : ''}>Auto (by padding)</option>
                <option value="custom" ${spec.gridMode === 'custom' ? 'selected' : ''}>Custom Cols × Rows</option>
              </select>
            </div>

            <div class="field">
              <label for="adv-grid-pattern">Grid Pattern</label>
              <select id="adv-grid-pattern" class="select">
                <option value="square" ${spec.gridPattern === 'square' ? 'selected' : ''}>Square</option>
                <option value="staggered" ${spec.gridPattern === 'staggered' ? 'selected' : ''}>Staggered</option>
              </select>
            </div>

            <div class="field">
              <label for="adv-custom-cols">Cols (max ${drillingGrid.maxFitCols})</label>
              <input id="adv-custom-cols" class="input input--mono" type="number" min="2" max="${drillingGrid.maxFitCols}" step="1"
                value="${spec.gridMode === 'custom' ? spec.customGridCols : drillingGrid.wallCols}" ${spec.gridMode === 'custom' ? '' : 'disabled'} />
            </div>

            <div class="field">
              <label for="adv-custom-rows">Rows (max ${drillingGrid.maxFitRows})</label>
              <input id="adv-custom-rows" class="input input--mono" type="number" min="2" max="${drillingGrid.maxFitRows}" step="1"
                value="${spec.gridMode === 'custom' ? spec.customGridRows : drillingGrid.wallRows}" ${spec.gridMode === 'custom' ? '' : 'disabled'} />
            </div>

            <div class="field">
              <label for="adv-edge-margin">Pad X (mm)</label>
              <input id="adv-edge-margin" class="input input--mono" type="number" min="50" max="400" step="1"
                value="${spec.gridEdgeMarginMm}" />
            </div>

            <div class="field">
              <label for="adv-edge-margin-y">Pad Y (mm · 19 rows)</label>
              <input id="adv-edge-margin-y" class="input input--mono" type="number" min="50" max="500" step="0.01"
                value="${spec.gridEdgeMarginYMm}" />
            </div>

            <div class="field">
              <label for="adv-hinge-height">Hinge (mm)</label>
              <input id="adv-hinge-height" class="input input--mono" type="number" min="100" max="1000" step="25"
                value="${spec.hingeHeightMm}" ${config.includeKicker ? 'disabled' : ''} />
            </div>

            <div class="field">
              <label for="adv-winch-height">Winch (mm)</label>
              <input id="adv-winch-height" class="input input--mono" type="number" min="600" max="1800" step="50"
                value="${spec.winchHeightMm}" />
            </div>

            <div class="field" style="grid-column: span 2;">
              <label for="adv-wastage">Wastage / Labour / GST (%)</label>
              <div style="display:flex; gap:4px;">
                <input id="adv-wastage" title="Wastage %" class="input input--mono" style="width:33%" type="number" min="0" max="30" value="${spec.wastagePct}" />
                <input id="adv-labour" title="Labour %" class="input input--mono" style="width:33%" type="number" min="0" max="100" value="${spec.labourPct}" />
                <input id="adv-gst" title="GST %" class="input input--mono" style="width:34%" type="number" min="0" max="28" value="${spec.gstPct}" />
              </div>
            </div>
          </div>
        </details>
      </aside>

      <!-- RIGHT: Dynamic Live Workspace (Drawings + Materials) -->
      <div class="blueprint-main">
        <div class="drawing-toolbar">
          <div class="view-tabs" role="tablist" aria-label="Blueprint and materials views">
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

          <div class="toolbar-right-group">
            <span id="tab-dl-status" class="mono bp-status-msg" aria-live="polite"></span>
            ${!isMaterials ? renderDetailPopover(activeTab, blueprint, unit) : ''}
            ${
              !isMaterials
                ? `
                  <div class="zoom-controls">
                    <button id="btn-zoom-out" type="button" class="btn btn--ghost btn--sm" title="Zoom out" aria-label="Zoom out">${ICONS.zoomOut()}</button>
                    <span id="zoom-readout" class="zoom-readout">100%</span>
                    <button id="btn-zoom-in" type="button" class="btn btn--ghost btn--sm" title="Zoom in" aria-label="Zoom in">${ICONS.zoomIn()}</button>
                    <button id="btn-zoom-fit" type="button" class="btn btn--ghost btn--sm" title="Fit to screen">${ICONS.fit()}<span>Fit</span></button>
                  </div>
                `
                : ''
            }
            <details id="tab-download-menu" class="tab-download-details">
              <summary class="btn btn--ghost btn--sm tab-download-btn" title="Download this page as PNG or PDF" aria-label="Download this page">
                ${ICONS.download()}<span>Download ▾</span>
              </summary>
              <div class="tab-download-popover">
                ${
                  isBackground
                    ? `
                      <button id="btn-tab-dl-jpg" type="button" class="tab-dl-item">
                        ${ICONS.image()}<span>Download JPG</span>
                      </button>
                    `
                    : ''
                }
                <button id="btn-tab-dl-png" type="button" class="tab-dl-item">
                  ${ICONS.image()}<span>Download PNG</span>
                </button>
                <button id="btn-tab-dl-pdf" type="button" class="tab-dl-item">
                  ${ICONS.pdf()}<span>Download PDF</span>
                </button>
              </div>
            </details>
          </div>
        </div>

        ${
          activeTab === 'led'
            ? `
              <div class="led-mode-bar" role="group" aria-label="LED wiring layout controls">
                <div class="grid-bar-group">
                  <span class="export-bar__label">${ICONS.led()} Circuit Topology</span>
                  <div class="led-mode-switch">
                    <button type="button" class="seg-btn seg-btn--sm ${ledLayout.wiringMode === 'series' ? 'is-selected' : ''}" data-led-mode="series">
                      Series ↑↓
                    </button>
                    <button type="button" class="seg-btn seg-btn--sm ${ledLayout.wiringMode === 'parallel' ? 'is-selected' : ''}" data-led-mode="parallel">
                      Parallel Rows
                    </button>
                  </div>
                </div>
                <span class="mono section-hint">${ledLayout.totalNodes} nodes · ${ledLayout.powerInjectionCount} power tap(s)</span>
              </div>
            `
            : ''
        }

        ${
          activeTab === 'overlay'
            ? `
              <div class="overlay-layer-bar" role="group" aria-label="Superimposed drawing layers">
                <div class="overlay-layer-chips">
                  ${OVERLAY_LAYER_DEFS.map(
                    (l) => `
                      <button
                        type="button"
                        class="layer-chip ${overlayLayers[l.key] ? 'is-on' : ''}"
                        data-overlay-layer="${l.key}"
                        aria-pressed="${overlayLayers[l.key] ? 'true' : 'false'}"
                        title="Toggle ${l.label} overlay"
                      >
                        <span class="layer-dot" style="background:${l.color};"></span>
                        <span>${l.label}</span>
                      </button>
                    `
                  ).join('')}
                </div>
                <div class="overlay-layer-chips">
                  <button type="button" class="btn btn--ghost btn--sm" data-overlay-preset="all">All</button>
                  <button type="button" class="btn btn--ghost btn--sm" data-overlay-preset="cables">Cables vs Frame</button>
                  <button type="button" class="btn btn--ghost btn--sm" data-overlay-preset="drilling">Holes vs Frame</button>
                </div>
              </div>
            `
            : ''
        }

        ${isBackground ? renderBackgroundBarMarkup(state.backgroundPrint, blueprint, unit) : ''}

        ${
          isMaterials
            ? `<div id="materials-viewport" class="materials-viewport"></div>`
            : `
              <div id="svg-viewport" class="svg-viewport">
                <svg id="blueprint-svg" class="svg-canvas" role="img" aria-label="${
                  activeScene ? activeScene.meta.title : 'Wall background print mockup'
                }"></svg>
              </div>
            `
        }
      </div>
    </div>
  `;

  // Restore scroll positions cleanly on live updates
  const sidebarEl = container.querySelector('.config-sidebar');
  if (sidebarEl && prevSidebarScroll > 0) sidebarEl.scrollTop = prevSidebarScroll;

  const svgEl = container.querySelector('#blueprint-svg');
  if (isMaterials) {
    const matViewport = container.querySelector('#materials-viewport');
    if (matViewport) {
      renderMaterialsPanel(matViewport, state, blueprint, handlers);
      if (prevMatScroll > 0) matViewport.scrollTop = prevMatScroll;
    }
  } else if (isBackground && svgEl) {
    renderBackgroundPrintSvg(svgEl, blueprint, state);
  } else if (svgEl && activeScene) {
    renderSceneToSvg(svgEl, activeScene, {
      theme: state.theme,
      unit,
      docTitle: state.docTitle,
      configSummary: `${spec.sizePreset} ${formatDims2D(spec.widthMm, spec.heightMm, unit)} | ${
        `${spec.pipeProfile.widthMm}×${spec.pipeProfile.depthMm}×${spec.pipeProfile.thicknessMm} ${spec.pipeProfile.shape === 'rect' ? 'RHS' : 'SHS'}`
      } | ${spec.angleDeg}°`
    });
  }

  // Wire Configure controls
  container.querySelectorAll('[data-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateConfig({ sizePreset: btn.dataset.size, useCustomDimensions: false });
    });
  });

  container.querySelector('#btn-size-custom').addEventListener('click', () => {
    handlers.updateConfig({ useCustomDimensions: true });
  });

  container.querySelector('#cfg-include-kicker').addEventListener('change', (e) => {
    handlers.updateConfig({ includeKicker: e.target.checked });
  });

  container.querySelectorAll('[data-frame]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateConfig({ frameConfig: btn.dataset.frame });
    });
  });

  container.querySelectorAll('[data-angle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateConfig({ angleDeg: Number(btn.dataset.angle) });
    });
  });

  container.querySelector('#custom-angle-input').addEventListener('change', (e) => {
    handlers.updateConfig({ angleDeg: Number(e.target.value) });
  });

  container.querySelector('#angle-range-slider').addEventListener('change', (e) => {
    handlers.updateConfig({ angleDeg: Number(e.target.value) });
  });
  container.querySelector('#angle-range-slider').addEventListener('input', (e) => {
    const numEl = container.querySelector('#custom-angle-input');
    if (numEl) numEl.value = e.target.value;
  });

  const detailsEl = container.querySelector('#advanced-params-details');
  detailsEl.addEventListener('toggle', () => {
    state.advancedExpanded = detailsEl.open;
  });

  const bindAdvNum = (id, key) => {
    const el = container.querySelector(`#${id}`);
    if (!el) return;
    el.addEventListener('change', () => {
      handlers.updateAdvanced({ [key]: Number(el.value) });
    });
  };

  bindAdvNum('adv-width-ft', 'widthFt');
  bindAdvNum('adv-height-ft', 'heightFt');
  bindAdvNum('adv-ply-thickness', 'plywoodThicknessMm');
  bindAdvNum('adv-stud-spacing', 'studSpacingMm');
  bindAdvNum('adv-leds-per-hole', 'ledsPerHole');
  bindAdvNum('adv-led-offset', 'ledSideOffsetMm');
  bindAdvNum('adv-angle-bracket', 'angleBracketMm');
  bindAdvNum('adv-custom-cols', 'customGridCols');
  bindAdvNum('adv-custom-rows', 'customGridRows');
  bindAdvNum('adv-edge-margin', 'gridEdgeMarginMm');
  bindAdvNum('adv-edge-margin-y', 'gridEdgeMarginYMm');
  bindAdvNum('adv-hinge-height', 'hingeHeightMm');
  bindAdvNum('adv-winch-height', 'winchHeightMm');
  bindAdvNum('adv-wastage', 'wastagePct');
  bindAdvNum('adv-labour', 'labourPct');
  bindAdvNum('adv-gst', 'gstPct');

  container.querySelector('#adv-grid-pitch').addEventListener('change', (e) => {
    const v = Number(e.target.value);
    handlers.updateAdvanced({ gridPitchXMm: v, gridPitchYMm: v });
  });

  container.querySelector('#adv-pipe-profile').addEventListener('change', (e) => {
    handlers.updateAdvanced({ pipeProfileId: e.target.value });
  });

  container.querySelector('#adv-grid-pattern').addEventListener('change', (e) => {
    handlers.updateAdvanced({ gridPattern: e.target.value });
  });

  const advGridModeEl = container.querySelector('#adv-grid-mode');
  if (advGridModeEl) {
    advGridModeEl.addEventListener('change', (e) => {
      handlers.updateAdvanced({ gridMode: e.target.value });
    });
  }

  // Pan & Zoom (drawing tabs only)
  const viewportEl = container.querySelector('#svg-viewport');
  const zoomReadout = container.querySelector('#zoom-readout');
  const panZoom = state.panZoom || { zoom: 1, panX: 0, panY: 0 };
  state.panZoom = panZoom;

  if (!isMaterials && viewportEl && svgEl && zoomReadout) {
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

    container.querySelector('#btn-zoom-in')?.addEventListener('click', () => zoomBy(1.25));
    container.querySelector('#btn-zoom-out')?.addEventListener('click', () => zoomBy(0.8));
    container.querySelector('#btn-zoom-fit')?.addEventListener('click', resetFit);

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
  }

  // View tabs
  container.querySelectorAll('[data-view-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      panZoom.zoom = 1;
      panZoom.panX = 0;
      panZoom.panY = 0;
      handlers.setBlueprintTab(btn.dataset.viewTab);
    });
  });

  container.querySelectorAll('[data-led-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateConfig({ ledWiringMode: btn.dataset.ledMode });
    });
  });

  container.querySelectorAll('[data-overlay-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.toggleOverlayLayer(btn.dataset.overlayLayer);
    });
  });

  container.querySelectorAll('[data-overlay-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.overlayPreset;
      if (p === 'cables') {
        handlers.setOverlayLayers({ panels: true, rear: true, front: false, drilling: true, led: true });
      } else if (p === 'drilling') {
        handlers.setOverlayLayers({ panels: true, rear: true, front: false, drilling: true, led: false });
      } else {
        handlers.setOverlayLayers({ panels: true, rear: true, front: true, drilling: true, led: true });
      }
    });
  });

  container.querySelectorAll('[data-grid-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.gridMode;
      if (mode === 'custom' && spec.gridMode !== 'custom') {
        handlers.updateAdvanced({
          gridMode: 'custom',
          customGridCols: drillingGrid.wallCols,
          customGridRows: drillingGrid.wallRows
        });
      } else {
        handlers.updateAdvanced({ gridMode: mode });
      }
    });
  });

  const barColsEl = container.querySelector('#bar-custom-cols');
  if (barColsEl) {
    barColsEl.addEventListener('change', (e) => {
      handlers.updateAdvanced({ gridMode: 'custom', customGridCols: Number(e.target.value) });
    });
  }

  const barRowsEl = container.querySelector('#bar-custom-rows');
  if (barRowsEl) {
    barRowsEl.addEventListener('change', (e) => {
      handlers.updateAdvanced({ gridMode: 'custom', customGridRows: Number(e.target.value) });
    });
  }

  const balancedBtn = container.querySelector('#btn-balanced-preset');
  if (balancedBtn) {
    balancedBtn.addEventListener('click', () => {
      // Ideal balanced seam-safe Cols x 19 Rows at 6.8" c/c (~270-281 mm L/R & 275.5 mm T/B)
      const idealCols = spec.widthMm <= 2440 ? 12 : spec.widthMm <= 3660 ? 19 : 26;
      const idealRows = Math.min(drillingGrid.maxFitRows, 19);
      handlers.updateAdvanced({
        gridMode: 'custom',
        customGridCols: Math.min(drillingGrid.maxFitCols, idealCols),
        customGridRows: idealRows
      });
    });
  }

  // Sidebar display controls: Units & Theme
  container.querySelectorAll('#unit-switcher [data-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.setUnit(btn.dataset.unit);
    });
  });

  const themeToggleBtn = container.querySelector('#btn-theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      handlers.toggleTheme();
    });
  }

  // Per-tab Download (PNG / PDF for active tab)
  const dlMenu = container.querySelector('#tab-download-menu');
  const dlStatusEl = container.querySelector('#tab-dl-status');
  const showTabDlStatus = (msg) => {
    if (!dlStatusEl) return;
    dlStatusEl.textContent = msg;
    setTimeout(() => {
      if (dlStatusEl.textContent === msg) dlStatusEl.textContent = '';
    }, 3000);
  };

  if (isBackground && svgEl) {
    bindBackgroundBarEvents(container, state, handlers, svgEl, showTabDlStatus);
  }

  container.querySelector('#btn-tab-dl-jpg')?.addEventListener('click', async () => {
    if (dlMenu) dlMenu.open = false;
    if (!svgEl) return;
    try {
      const slug =
        String(state.docTitle || 'purple-print')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-')
          .replace(/^-|-$/g, '') || 'purple-print';
      const fn = `${slug}-mockup.jpg`;
      await exportSvgToJpg(svgEl, fn, 0.94, state.theme === 'dark' ? '#0b0b0d' : '#f4f4f6');
      showTabDlStatus(`Saved ${fn}`);
    } catch {
      showTabDlStatus('JPG failed');
    }
  });

  container.querySelector('#btn-tab-dl-png')?.addEventListener('click', async () => {
    if (dlMenu) dlMenu.open = false;
    try {
      const latest = handlers.getLatest();
      const { blueprint: latestBp } = latest;
      const slug =
        String(state.docTitle || 'purple-print')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-')
          .replace(/^-|-$/g, '') || 'purple-print';
      if (activeTab === 'materials') {
        const fn = await exportMaterialsSummaryPng(latestBp, state.unit, state.theme, state.docTitle);
        showTabDlStatus(`Saved ${fn}`);
      } else if (svgEl) {
        const fn = `${slug}-${activeTab}.png`;
        await exportSvgToPng(svgEl, fn);
        showTabDlStatus(`Saved ${fn}`);
      }
    } catch {
      showTabDlStatus('PNG failed');
    }
  });

  container.querySelector('#btn-tab-dl-pdf')?.addEventListener('click', () => {
    if (dlMenu) dlMenu.open = false;
    try {
      const latest = handlers.getLatest();
      const pdfTab = activeTab === 'background' ? 'front' : activeTab;
      const fn = downloadSingleTabPdf(latest.blueprint, latest.validation, state.unit, pdfTab, state.docTitle, state.overlayLayers);
      showTabDlStatus(`Saved ${fn}`);
    } catch {
      showTabDlStatus('PDF failed');
    }
  });
}

function renderDetailPopover(tabId, blueprint, unit) {
  const { frame, angleGeometry, ledLayout } = blueprint;
  const uLen = (mm) => formatLength(mm, unit);

  if (tabId === 'led') {
    let rowsHtml = '';
    if (ledLayout.wiringMode === 'parallel') {
      rowsHtml = ledLayout.parallelBranches
        .map(
          (br) => `
            <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:11px; padding:2px 0; border-bottom:1px solid var(--border-subtle);">
              <span>${br.label} (${br.count} LEDs)</span>
              <span>#${br.startLedIndex} → #${br.endLedIndex}</span>
            </div>
          `
        )
        .join('');
    } else {
      const colGroups = new Map();
      for (const n of ledLayout.seriesChain) {
        if (!colGroups.has(n.col)) colGroups.set(n.col, { col: n.col, dir: n.direction, start: n.ledIndex, end: n.ledIndex, count: 0 });
        const g = colGroups.get(n.col);
        g.end = n.ledIndex;
        g.count += 1;
      }
      rowsHtml = Array.from(colGroups.values())
        .map(
          (g) => `
            <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:11px; padding:2px 0; border-bottom:1px solid var(--border-subtle);">
              <span>Col ${g.col} (${g.dir === 'up' ? '↑ Bot→Top' : '↓ Top→Bot'})</span>
              <span>#${g.start} → #${g.end}</span>
            </div>
          `
        )
        .join('');
    }

    return `
      <details class="toolbar-details">
        <summary class="btn btn--ghost btn--sm">LED Order ▾</summary>
        <div class="toolbar-popover" style="width:290px;">
          <div style="font-weight:600; font-size:11px; margin-bottom:6px;">
            ${ledLayout.wiringMode === 'parallel' ? 'Parallel Row Branches' : 'Series Column Serpentine Order'}
          </div>
          ${rowsHtml}
        </div>
      </details>
    `;
  }

  if (tabId === 'rear') {
    const brackets = frame.angleBrackets || [];
    const firstBot = brackets.find((b) => b.axisGroup === 'bottom');
    const firstLeft = brackets.find((b) => b.axisGroup === 'left');
    return `
      <details class="toolbar-details">
        <summary class="btn btn--ghost btn--sm">Cut &amp; L-Brackets ▾</summary>
        <div class="toolbar-popover" style="width:320px;">
          <div style="margin-bottom:8px; padding-bottom:6px; border-bottom:1px solid var(--border-subtle); font-size:11px;">
            <div style="font-weight:600; margin-bottom:3px; color:#007d79;">L-Angle Brackets (${brackets.length} pcs · ${brackets[0]?.id || 'L1'}..${brackets[brackets.length - 1]?.id || 'L1'})</div>
            ${
              firstBot
                ? `<div class="spec-row" style="font-family:var(--font-mono);"><span>Horiz Edge → 1st / Pitch</span><span>${uLen(firstBot.edgeDistMm)} / ${uLen(firstBot.spacingMm)}</span></div>`
                : ''
            }
            ${
              firstLeft
                ? `<div class="spec-row" style="font-family:var(--font-mono);"><span>Vert Edge → 1st / Pitch</span><span>${uLen(firstLeft.edgeDistMm)} / ${uLen(firstLeft.spacingMm)}</span></div>`
                : ''
            }
          </div>
          ${frame.moduleSchedules
            .map(
              (s) => `
                <div style="margin-bottom:8px; font-size:11px;">
                  <div style="font-weight:600; display:flex; justify-content:space-between; margin-bottom:2px;">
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
      </details>
    `;
  }

  if (tabId === 'side') {
    return `
      <details class="toolbar-details">
        <summary class="btn btn--ghost btn--sm">Coords ▾</summary>
        <div class="toolbar-popover" style="width:260px;">
          <div class="spec-list">
            <div class="spec-row"><span>Hinge</span><span>${formatCoordPair(angleGeometry.hinge.x, angleGeometry.hinge.y, unit)}</span></div>
            <div class="spec-row"><span>Sheave</span><span>${formatCoordPair(angleGeometry.sheave.x, angleGeometry.sheave.y, unit)}</span></div>
            <div class="spec-row"><span>Winch</span><span>${formatCoordPair(angleGeometry.winch.x, angleGeometry.winch.y, unit)}</span></div>
            <div class="spec-row"><span>Geom. T/W</span><span>${angleGeometry.tensionRatio}</span></div>
          </div>
        </div>
      </details>
    `;
  }

  return '';
}
