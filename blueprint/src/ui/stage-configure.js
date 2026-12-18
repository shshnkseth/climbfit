import {
  ANGLE_PRESETS,
  FRAME_CONFIGS,
  PIPE_PROFILES,
  WALL_SIZE_PRESETS
} from '../engine/constants.js';
import { formatArea, formatDims2D, formatLength } from '../engine/units.js';
import { ICONS } from './icons.js';

export function renderConfigureStage(container, state, blueprint, handlers) {
  const { config, unit } = state;
  const { spec, angleGeometry, panelLayout, frame, drillingGrid } = blueprint;
  const isCustomAngle = !ANGLE_PRESETS.includes(config.angleDeg);
  const uLen = (mm) => formatLength(mm, unit);

  const prevDetails = container.querySelector('#advanced-params-details');
  const advancedWasOpen = prevDetails ? prevDetails.open : Boolean(state.advancedExpanded);

  container.innerHTML = `
    <div class="configure-container">
      <!-- Highlighted Key Metrics -->
      <div class="kpi-strip">
        <div class="kpi-card kpi-card--accent">
          <div class="kpi-card__label">${ICONS.dimensions()} Wall Envelope</div>
          <div class="kpi-card__value">${formatDims2D(spec.widthMm, spec.heightMm, unit)}</div>
          <div class="kpi-card__sub">${formatArea(spec.widthMm * spec.heightMm, unit)} · ${panelLayout.totalStockSheets} sheets</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.drilling()} Rows × Columns</div>
          <div class="kpi-card__value">${drillingGrid.actualRows} × ${drillingGrid.actualCols}</div>
          <div class="kpi-card__sub">${drillingGrid.actualRows} rows · ${drillingGrid.actualCols} cols</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.front()} Holes &amp; LEDs</div>
          <div class="kpi-card__value">${drillingGrid.totalHoles} / ${drillingGrid.totalLeds}</div>
          <div class="kpi-card__sub">${drillingGrid.totalHoles} holes · ${drillingGrid.totalLeds} LEDs</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.angle()} Overhang (${spec.angleDeg}°)</div>
          <div class="kpi-card__value">${uLen(angleGeometry.overhangProjectionMm)}</div>
          <div class="kpi-card__sub">Rope ${uLen(angleGeometry.cableTotalMm)} · Strut ${uLen(angleGeometry.lockStrutMm)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-card__label">${ICONS.rear()} Frame Steel</div>
          <div class="kpi-card__value">${uLen(frame.totalPipeLengthMm)}</div>
          <div class="kpi-card__sub">${frame.totalPipeWeightKg} kg · ${frame.sectionsCount} sec</div>
        </div>
      </div>

      <!-- 1. Wall Size -->
      <div class="section-block">
        <div class="section-header">
          <div class="section-title-row">
            ${ICONS.dimensions()}
            <h2 class="section-title">1. Size</h2>
          </div>
          <span class="section-hint mono">8×4 ft sheet basis (${unit})</span>
        </div>
        <div class="grid-3">
          ${Object.values(WALL_SIZE_PRESETS)
            .map((p) => {
              const selected = config.sizePreset === p.id && !config.useCustomDimensions;
              const sheets = p.id === 'S' ? 3 : p.id === 'M' ? 5 : 6;
              const wMm = p.widthFt * 305;
              const hMm = p.heightFt * 305;
              return `
                <button type="button" class="option-tile ${selected ? 'is-selected' : ''}" data-size="${p.id}">
                  <div class="option-tile__top">
                    <span class="option-tile__title">${p.id} · ${p.label.split(' ')[0]}</span>
                    <span class="option-tile__badge">${formatDims2D(wMm, hMm, unit)}</span>
                  </div>
                  <div class="option-tile__meta">
                    <span class="meta-pill">${p.nominalLabel}</span>
                    <span class="meta-pill">${sheets} sheets</span>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>

      <!-- 2. Frame Configuration -->
      <div class="section-block">
        <div class="section-header">
          <div class="section-title-row">
            ${ICONS.modular()}
            <h2 class="section-title">2. Frame</h2>
          </div>
          <span class="section-hint mono">Shared wall &amp; drilling geometry</span>
        </div>
        <div class="grid-2">
          <button type="button" class="option-tile ${config.frameConfig === 'modular' ? 'is-selected' : ''}" data-frame="modular">
            <div class="option-tile__top">
              <span class="option-tile__title">${ICONS.modular()} Modular Frame</span>
              <span class="option-tile__badge">${blueprint.comparison.modular.sectionsCount} modules</span>
            </div>
            <div class="option-tile__meta">
              <span class="meta-pill">8-ft + 4-ft</span>
              <span class="meta-pill">${blueprint.comparison.modular.joiningHardwareCount} seam bolts</span>
              <span class="meta-pill">${uLen(blueprint.comparison.modular.pipeLengthM * 1000)} pipe</span>
            </div>
          </button>

          <button type="button" class="option-tile ${config.frameConfig === 'fixed' ? 'is-selected' : ''}" data-frame="fixed">
            <div class="option-tile__top">
              <span class="option-tile__title">${ICONS.fixedFrame()} Fixed Perimeter</span>
              <span class="option-tile__badge">1 welded frame</span>
            </div>
            <div class="option-tile__meta">
              <span class="meta-pill">Continuous</span>
              <span class="meta-pill">Cross-braced</span>
              <span class="meta-pill">${uLen(blueprint.comparison.fixed.pipeLengthM * 1000)} pipe</span>
            </div>
          </button>
        </div>
      </div>

      <!-- 3. Wall Angle -->
      <div class="section-block">
        <div class="section-header">
          <div class="section-title-row">
            ${ICONS.angle()}
            <h2 class="section-title">3. Angle</h2>
          </div>
          <span class="section-hint mono">0° vertical · +overhang</span>
        </div>
        <div class="angle-row">
          ${ANGLE_PRESETS.map(
            (deg) => `
              <button type="button" class="angle-btn ${config.angleDeg === deg ? 'is-selected' : ''}" data-angle="${deg}">
                ${deg}°
              </button>
            `
          ).join('')}
          <div class="custom-angle-wrap">
            <label for="custom-angle-input" class="section-hint">Custom (°):</label>
            <input
              id="custom-angle-input"
              type="number"
              class="input input--mono"
              style="width: 78px"
              min="0"
              max="55"
              step="1"
              value="${config.angleDeg}"
              aria-label="Custom overhang angle in degrees"
            />
            ${isCustomAngle ? '<span class="option-tile__badge">Custom</span>' : ''}
          </div>
        </div>
      </div>

      <!-- 4. Collapsed Advanced Parameters -->
      <details id="advanced-params-details" class="advanced-details" ${advancedWasOpen ? 'open' : ''}>
        <summary>
          <span class="section-title-row">${ICONS.sliders()} <span>Advanced Parameters</span></span>
          <span class="section-hint mono">${spec.pipeProfile.id} · ${uLen(spec.gridPitchXMm)} grid · ${spec.ledsPerHole} LED/hole</span>
        </summary>
        <div class="advanced-body">
          <label class="checkbox-field">
            <input id="adv-custom-dims" type="checkbox" ${config.useCustomDimensions ? 'checked' : ''} />
            <span>Custom Width / Height override</span>
          </label>

          <div class="field">
            <label for="adv-width-ft">Width (ft)</label>
            <input id="adv-width-ft" class="input input--mono" type="number" min="4" max="32" step="1"
              value="${spec.widthFt}" ${config.useCustomDimensions ? '' : 'disabled'} />
          </div>

          <div class="field">
            <label for="adv-height-ft">Face Height (ft)</label>
            <input id="adv-height-ft" class="input input--mono" type="number" min="6" max="20" step="1"
              value="${spec.heightFt}" ${config.useCustomDimensions ? '' : 'disabled'} />
          </div>

          <div class="field">
            <label for="adv-pipe-profile">Steel Pipe</label>
            <select id="adv-pipe-profile" class="select">
              ${Object.values(PIPE_PROFILES)
                .map(
                  (p) => `<option value="${p.id}" ${spec.pipeProfile.id === p.id ? 'selected' : ''}>${p.label}</option>`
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
            <label for="adv-grid-pitch">Hole Pitch (mm)</label>
            <input id="adv-grid-pitch" class="input input--mono" type="number" min="100" max="400" step="10"
              value="${spec.gridPitchXMm}" />
          </div>

          <div class="field">
            <label for="adv-grid-pattern">Grid Pattern</label>
            <select id="adv-grid-pattern" class="select">
              <option value="square" ${spec.gridPattern === 'square' ? 'selected' : ''}>Square</option>
              <option value="staggered" ${spec.gridPattern === 'staggered' ? 'selected' : ''}>Staggered</option>
            </select>
          </div>

          <div class="field">
            <label for="adv-leds-per-hole">LEDs per Hole</label>
            <input id="adv-leds-per-hole" class="input input--mono" type="number" min="0" max="4" step="1"
              value="${spec.ledsPerHole}" />
          </div>

          <div class="field">
            <label for="adv-edge-margin">Edge Margin (mm)</label>
            <input id="adv-edge-margin" class="input input--mono" type="number" min="50" max="300" step="10"
              value="${spec.gridEdgeMarginMm}" />
          </div>

          <div class="field">
            <label for="adv-hinge-height">Hinge Height (mm)</label>
            <input id="adv-hinge-height" class="input input--mono" type="number" min="100" max="1000" step="25"
              value="${spec.hingeHeightMm}" />
          </div>

          <div class="field">
            <label for="adv-winch-height">Winch Height (mm)</label>
            <input id="adv-winch-height" class="input input--mono" type="number" min="600" max="1800" step="50"
              value="${spec.winchHeightMm}" />
          </div>

          <div class="field">
            <label for="adv-wastage">Wastage / Labour / GST (%)</label>
            <div style="display:flex; gap:4px;">
              <input id="adv-wastage" title="Wastage %" class="input input--mono" style="width:33%" type="number" min="0" max="30" value="${spec.wastagePct}" />
              <input id="adv-labour" title="Labour %" class="input input--mono" style="width:33%" type="number" min="0" max="100" value="${spec.labourPct}" />
              <input id="adv-gst" title="GST %" class="input input--mono" style="width:34%" type="number" min="0" max="28" value="${spec.gstPct}" />
            </div>
          </div>
        </div>
      </details>

      <!-- Action -->
      <div class="action-bar">
        <span class="section-hint mono">
          ${spec.sizePreset} (${formatDims2D(spec.widthMm, spec.heightMm, unit)}) · ${drillingGrid.actualRows}R×${drillingGrid.actualCols}C · ${drillingGrid.totalHoles} Holes · ${drillingGrid.totalLeds} LEDs
        </span>
        <button id="btn-generate-blueprint" type="button" class="btn btn--primary">
          <span>Generate Blueprint</span>
          ${ICONS.arrowRight()}
        </button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateConfig({ sizePreset: btn.dataset.size, useCustomDimensions: false });
    });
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

  const customAngleInput = container.querySelector('#custom-angle-input');
  customAngleInput.addEventListener('change', () => {
    handlers.updateConfig({ angleDeg: Number(customAngleInput.value) });
  });

  const detailsEl = container.querySelector('#advanced-params-details');
  detailsEl.addEventListener('toggle', () => {
    state.advancedExpanded = detailsEl.open;
  });

  const customDimsCb = container.querySelector('#adv-custom-dims');
  customDimsCb.addEventListener('change', () => {
    handlers.updateConfig({ useCustomDimensions: customDimsCb.checked });
  });

  const bindAdvNum = (id, key) => {
    const el = container.querySelector(`#${id}`);
    el.addEventListener('change', () => {
      handlers.updateAdvanced({ [key]: Number(el.value) });
    });
  };

  bindAdvNum('adv-width-ft', 'widthFt');
  bindAdvNum('adv-height-ft', 'heightFt');
  bindAdvNum('adv-ply-thickness', 'plywoodThicknessMm');
  bindAdvNum('adv-stud-spacing', 'studSpacingMm');
  bindAdvNum('adv-leds-per-hole', 'ledsPerHole');
  bindAdvNum('adv-edge-margin', 'gridEdgeMarginMm');
  bindAdvNum('adv-hinge-height', 'hingeHeightMm');
  bindAdvNum('adv-winch-height', 'winchHeightMm');
  bindAdvNum('adv-wastage', 'wastagePct');
  bindAdvNum('adv-labour', 'labourPct');
  bindAdvNum('adv-gst', 'gstPct');

  const pitchEl = container.querySelector('#adv-grid-pitch');
  pitchEl.addEventListener('change', () => {
    const v = Number(pitchEl.value);
    handlers.updateAdvanced({ gridPitchXMm: v, gridPitchYMm: v });
  });

  container.querySelector('#adv-pipe-profile').addEventListener('change', (e) => {
    handlers.updateAdvanced({ pipeProfileId: e.target.value });
  });

  container.querySelector('#adv-grid-pattern').addEventListener('change', (e) => {
    handlers.updateAdvanced({ gridPattern: e.target.value });
  });

  container.querySelector('#btn-generate-blueprint').addEventListener('click', () => {
    handlers.goToStage('blueprint');
  });
}
