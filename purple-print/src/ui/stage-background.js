/**
 * Background Print Mockup Visualiser Tab
 * Preset vector wall patterns (Topography, Lines, Grid, Geometric, Dots, Woodgrain, Solid)
 * plus custom image upload overlaid with exact Purple-Print T-nut holes, seams, and dimensions.
 */

import { BASE_SVG_H, BASE_SVG_W } from '../drawings/svg-renderer.js?v=22';
import { formatDims2D } from '../engine/units.js?v=22';

export const BG_PATTERNS = [
  { id: 'topography', label: 'Topography' },
  { id: 'lines', label: 'Lines' },
  { id: 'grid', label: 'Grid' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'dots', label: 'Dots' },
  { id: 'wood', label: 'Woodgrain' },
  { id: 'solid', label: 'Solid' },
  { id: 'custom', label: 'Upload Image' }
];

export const DEFAULT_BG_PRINT = {
  pattern: 'topography',
  baseColor: '#141418',
  inkColor: '#8b5cf6',
  opacity: 60,
  scale: 1,
  showHoles: true,
  showSeams: true,
  imageFit: 'cover',
  uploadedImageDataUrl: null,
  uploadedFileName: ''
};

export function renderBackgroundBarMarkup(bgState) {
  const bg = { ...DEFAULT_BG_PRINT, ...(bgState || {}) };
  return `
    <div class="bg-print-bar">
      <div class="bg-bar-row">
        <div class="bg-pattern-pills" role="group" aria-label="Background print presets">
          ${BG_PATTERNS.map(
            (p) => `
              <button
                type="button"
                class="seg-btn seg-btn--sm ${bg.pattern === p.id ? 'is-selected' : ''}"
                data-bg-pattern="${p.id}"
              >${p.label}</button>
            `
          ).join('')}
        </div>

        <button id="btn-bg-export-jpg" type="button" class="btn btn--primary btn--sm" title="Export wall mockup as high-res JPG">
          Export JPG
        </button>
      </div>

      <div class="bg-bar-row bg-controls-row">
        <label class="bg-ctrl">
          <span>Base</span>
          <input id="bg-base-color" type="color" class="bg-color-inp" value="${bg.baseColor}" />
        </label>
        <label class="bg-ctrl">
          <span>Ink</span>
          <input id="bg-ink-color" type="color" class="bg-color-inp" value="${bg.inkColor}" />
        </label>
        <label class="bg-ctrl">
          <span>Opacity <b class="mono">${bg.opacity}%</b></span>
          <input id="bg-opacity" type="range" class="range-slider bg-slider" min="15" max="100" step="5" value="${bg.opacity}" />
        </label>
        <label class="bg-ctrl">
          <span>Scale <b class="mono">${Number(bg.scale).toFixed(1)}×</b></span>
          <input id="bg-scale" type="range" class="range-slider bg-slider" min="0.5" max="2.5" step="0.1" value="${bg.scale}" />
        </label>

        <label class="bg-check">
          <input id="bg-show-holes" type="checkbox" ${bg.showHoles ? 'checked' : ''} />
          <span>Holes / T-Nuts</span>
        </label>
        <label class="bg-check">
          <input id="bg-show-seams" type="checkbox" ${bg.showSeams ? 'checked' : ''} />
          <span>Panel Seams</span>
        </label>

        ${
          bg.pattern === 'custom'
            ? `
              <div class="bg-upload-group">
                <label class="btn btn--ghost btn--xs" style="cursor:pointer;">
                  ${bg.uploadedFileName ? 'Replace Image' : 'Choose Image'}
                  <input id="bg-file-input" type="file" accept="image/*" hidden />
                </label>
                ${
                  bg.uploadedImageDataUrl
                    ? `
                      <button type="button" id="bg-toggle-fit" class="btn btn--ghost btn--xs" title="Toggle Cover / Contain">
                        ${bg.imageFit === 'contain' ? 'Contain' : 'Cover'}
                      </button>
                      <button type="button" id="bg-clear-img" class="btn btn--ghost btn--xs" title="Remove uploaded image">×</button>
                    `
                    : `<span class="mono" style="font-size:11px;color:var(--text-muted);">PNG/JPG mockup</span>`
                }
              </div>
            `
            : ''
        }
      </div>
    </div>
  `;
}

export function bindBackgroundBarEvents(container, state, handlers, svgEl, showStatus) {
  container.querySelectorAll('[data-bg-pattern]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.updateBackgroundPrint({ pattern: btn.dataset.bgPattern });
    });
  });

  container.querySelector('#bg-base-color')?.addEventListener('input', (e) => {
    handlers.updateBackgroundPrint({ baseColor: e.target.value });
  });
  container.querySelector('#bg-ink-color')?.addEventListener('input', (e) => {
    handlers.updateBackgroundPrint({ inkColor: e.target.value });
  });
  container.querySelector('#bg-opacity')?.addEventListener('change', (e) => {
    handlers.updateBackgroundPrint({ opacity: Number(e.target.value) });
  });
  container.querySelector('#bg-scale')?.addEventListener('change', (e) => {
    handlers.updateBackgroundPrint({ scale: Number(e.target.value) });
  });
  container.querySelector('#bg-show-holes')?.addEventListener('change', (e) => {
    handlers.updateBackgroundPrint({ showHoles: e.target.checked });
  });
  container.querySelector('#bg-show-seams')?.addEventListener('change', (e) => {
    handlers.updateBackgroundPrint({ showSeams: e.target.checked });
  });

  container.querySelector('#bg-toggle-fit')?.addEventListener('click', () => {
    const next = state.backgroundPrint?.imageFit === 'contain' ? 'cover' : 'contain';
    handlers.updateBackgroundPrint({ imageFit: next });
  });

  container.querySelector('#bg-clear-img')?.addEventListener('click', () => {
    handlers.updateBackgroundPrint({ uploadedImageDataUrl: null, uploadedFileName: '' });
  });

  container.querySelector('#bg-file-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImageFileToDataUrl(file, 1800)
      .then((dataUrl) => {
        handlers.updateBackgroundPrint({
          pattern: 'custom',
          uploadedImageDataUrl: dataUrl,
          uploadedFileName: file.name
        });
      })
      .catch(() => {
        if (showStatus) showStatus('Image load failed');
      });
  });

  container.querySelector('#btn-bg-export-jpg')?.addEventListener('click', async () => {
    if (!svgEl) return;
    try {
      const { exportSvgToJpg } = await import('../drawings/svg-renderer.js?v=22');
      const slug =
        String(state.docTitle || 'purple-print')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-')
          .replace(/^-|-$/g, '') || 'purple-print';
      const fn = `${slug}-mockup.jpg`;
      await exportSvgToJpg(svgEl, fn, 0.94, state.theme === 'dark' ? '#0b0b0d' : '#f4f4f6');
      if (showStatus) showStatus(`Saved ${fn}`);
    } catch {
      if (showStatus) showStatus('JPG export failed');
    }
  });
}

function compressImageFileToDataUrl(file, maxDim = 1800) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', 0.9));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Render the 1:1 true-scale Mockup Visualiser SVG (preset patterns + uploaded image + T-nut holes + seams).
 */
export function renderBackgroundPrintSvg(svgEl, blueprint, state) {
  const bg = { ...DEFAULT_BG_PRINT, ...(state.backgroundPrint || {}) };
  const isDark = state.theme === 'dark';
  const unit = state.unit || 'mm';
  const { spec, panelLayout, drillingGrid } = blueprint;

  const studioBg = isDark ? '#0e0e12' : '#eef0f4';
  const floorBg = isDark ? '#09090b' : '#dfe2e8';
  const borderCol = isDark ? '#32323c' : '#9498a6';
  const textCol = isDark ? '#a1a1aa' : '#52525b';
  const headingCol = isDark ? '#f4f4f6' : '#09090b';

  const padX = 110;
  const padTop = 58;
  const padBot = 92;
  const minY = spec.includeKicker ? -spec.kickerHeightMm : 0;
  const worldW = Math.max(500, spec.widthMm);
  const worldH = Math.max(500, spec.heightMm - minY);

  const scale = Math.min((BASE_SVG_W - padX * 2) / worldW, (BASE_SVG_H - padTop - padBot) / worldH);
  const drawnW = worldW * scale;
  const drawnH = worldH * scale;
  const wx0 = (BASE_SVG_W - drawnW) / 2;
  const wyTop = padTop + (BASE_SVG_H - padTop - padBot - drawnH) / 2;
  const wallH = spec.heightMm * scale;
  const kickerH = spec.includeKicker ? spec.kickerHeightMm * scale : 0;
  const floorY = wyTop + drawnH;

  const toX = (mx) => wx0 + mx * scale;
  const toY = (my) => wyTop + (spec.heightMm - my) * scale;

  svgEl.setAttribute('viewBox', `0 0 ${BASE_SVG_W} ${BASE_SVG_H}`);
  svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const patMarkup = buildPatternSvgMarkup(bg, wx0, wyTop, drawnW, drawnH);
  const op = Math.max(0.1, Math.min(1, (bg.opacity || 60) / 100)).toFixed(2);

  const parts = [];
  parts.push(`
    <defs>
      <clipPath id="bg-wall-clip">
        <rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" />
      </clipPath>
      <linearGradient id="studio-sheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.06" />
        <stop offset="50%" stop-color="#ffffff" stop-opacity="0.0" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0.16" />
      </linearGradient>
    </defs>
  `);

  // Clean architectural studio backdrop + ground plane
  parts.push(`<rect x="0" y="0" width="${BASE_SVG_W}" height="${BASE_SVG_H}" fill="${studioBg}" />`);
  parts.push(`<rect x="0" y="${floorY.toFixed(1)}" width="${BASE_SVG_W}" height="${(BASE_SVG_H - floorY).toFixed(1)}" fill="${floorBg}" />`);
  parts.push(`<line x1="0" y1="${floorY.toFixed(1)}" x2="${BASE_SVG_W}" y2="${floorY.toFixed(1)}" stroke="${borderCol}" stroke-width="1" />`);

  // Drop shadow & matte plinth under wall
  parts.push(
    `<rect x="${(wx0 + 10).toFixed(1)}" y="${(wyTop + 10).toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="rgba(0,0,0,0.28)" />`
  );

  // Wall base coat
  parts.push(
    `<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="${bg.baseColor}" />`
  );

  // Artwork / Pattern Layer clipped strictly inside wall + kicker envelope
  parts.push(`<g clip-path="url(#bg-wall-clip)" opacity="${op}">`);
  if (bg.pattern === 'custom' && bg.uploadedImageDataUrl) {
    const par = bg.imageFit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';
    parts.push(
      `<image href="${bg.uploadedImageDataUrl}" x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" preserveAspectRatio="${par}" />`
    );
  } else {
    parts.push(patMarkup);
  }
  parts.push('</g>');

  // Subtle ambient lighting sheen on board face
  parts.push(
    `<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="url(#studio-sheen)" pointer-events="none" />`
  );

  // Plywood panel seams overlay
  if (bg.showSeams && panelLayout) {
    for (const sx of panelLayout.xSeamsMm || []) {
      const px = toX(sx).toFixed(1);
      parts.push(`<line x1="${px}" y1="${wyTop.toFixed(1)}" x2="${px}" y2="${floorY.toFixed(1)}" stroke="rgba(255,255,255,0.26)" stroke-width="1" stroke-dasharray="4 3" />`);
    }
    for (const sy of panelLayout.ySeamsMm || []) {
      const py = toY(sy).toFixed(1);
      parts.push(`<line x1="${wx0.toFixed(1)}" y1="${py}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${py}" stroke="rgba(255,255,255,0.26)" stroke-width="1" stroke-dasharray="4 3" />`);
    }
  }

  // Kicker fold horizon line (at y = 0)
  if (kickerH > 0) {
    const foldY = (wyTop + wallH).toFixed(1);
    parts.push(`<line x1="${wx0.toFixed(1)}" y1="${foldY}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${foldY}" stroke="rgba(255,255,255,0.45)" stroke-width="1.4" />`);
  }

  // T-Nut / Hold Matrix overlay
  if (bg.showHoles && drillingGrid) {
    const allHoles = [...(drillingGrid.holes || []), ...(drillingGrid.kickerHoles || [])];
    const r = Math.max(2.0, Math.min(3.8, spec.gridPitchXMm * scale * 0.11));
    for (const h of allHoles) {
      parts.push(
        `<circle cx="${toX(h.x).toFixed(1)}" cy="${toY(h.y).toFixed(1)}" r="${r.toFixed(1)}" fill="rgba(18,18,22,0.85)" stroke="rgba(255,255,255,0.55)" stroke-width="0.7" />`
      );
    }
  }

  // Outer Wall Framing Edge
  parts.push(
    `<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="none" stroke="${borderCol}" stroke-width="1.6" />`
  );

  // Architectural Dimension Labels & Footer Caption
  const patLabel = BG_PATTERNS.find((p) => p.id === bg.pattern)?.label || bg.pattern;
  parts.push(
    `<text x="${wx0.toFixed(1)}" y="${(wyTop - 16).toFixed(1)}" fill="${headingCol}" font-size="12" font-weight="600" font-family="IBM Plex Sans, sans-serif">${(
      state.docTitle || 'purple-print'
    ).toUpperCase()} — WALL PRINT MOCKUP</text>`
  );
  parts.push(
    `<text x="${(wx0 + drawnW).toFixed(1)}" y="${(wyTop - 16).toFixed(1)}" text-anchor="end" fill="${textCol}" font-size="11" font-family="IBM Plex Mono, monospace">${
      spec.sizePreset
    } (${formatDims2D(spec.widthMm, spec.heightMm, unit)}${spec.includeKicker ? ' + Kicker' : ''}) · ${patLabel}</text>`
  );
  parts.push(
    `<text x="${(BASE_SVG_W / 2).toFixed(1)}" y="${(BASE_SVG_H - 28).toFixed(1)}" text-anchor="middle" fill="${textCol}" font-size="10.5" font-family="IBM Plex Mono, monospace">CLIMBFIT MOCKUP VISUALISER · ${drillingGrid.actualRows}×${drillingGrid.actualCols} HOLD MATRIX · ${drillingGrid.totalHoles} HOLES</text>`
  );

  svgEl.innerHTML = parts.join('');
}

function buildPatternSvgMarkup(bg, x, y, w, h) {
  const col = bg.inkColor || '#8b5cf6';
  const sc = Math.max(0.4, Math.min(3, Number(bg.scale) || 1));

  if (bg.pattern === 'topography') {
    const paths = [];
    const rings = Math.round(14 * Math.max(0.7, sc));
    for (let i = 0; i < rings; i += 1) {
      const f = i / rings;
      const yBase = y + h * (0.08 + f * 0.88);
      const amp1 = (18 + (i % 4) * 14) / sc;
      const amp2 = (22 + ((i + 2) % 3) * 15) / sc;
      const phase = (i * 0.55) % 3.14;
      const d = [
        `M ${(x - 20).toFixed(1)} ${(yBase + Math.sin(phase) * amp1).toFixed(1)}`,
        `C ${(x + w * 0.25).toFixed(1)} ${(yBase - amp1 * 1.6).toFixed(1)}, ${(x + w * 0.38).toFixed(1)} ${(yBase + amp2 * 1.5).toFixed(1)}, ${(x + w * 0.56).toFixed(1)} ${(yBase - amp1 * 0.7).toFixed(1)}`,
        `S ${(x + w * 0.82).toFixed(1)} ${(yBase + amp2 * 1.4).toFixed(1)}, ${(x + w + 20).toFixed(1)} ${(yBase - amp1 * 0.9).toFixed(1)}`
      ].join(' ');
      paths.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${i % 3 === 0 ? 1.8 : 1.0}" />`);
    }
    // Closed peak contour rings around center-right
    const peakCx = x + w * 0.62;
    const peakCy = y + h * 0.38;
    for (let r = 1; r <= 5; r += 1) {
      const rx = (r * 28) / sc;
      const ry = (r * 19) / sc;
      paths.push(
        `<ellipse cx="${peakCx.toFixed(1)}" cy="${peakCy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(-18 ${peakCx.toFixed(1)} ${peakCy.toFixed(1)})" fill="none" stroke="${col}" stroke-width="1.1" />`
      );
    }
    return paths.join('');
  }

  if (bg.pattern === 'lines') {
    const step = 22 / sc;
    const lines = [];
    for (let lx = x - h; lx < x + w + h; lx += step) {
      lines.push(`<line x1="${lx.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(lx + h * 0.72).toFixed(1)}" y2="${(y + h).toFixed(1)}" stroke="${col}" stroke-width="1.3" />`);
    }
    return lines.join('');
  }

  if (bg.pattern === 'grid') {
    const step = 36 / sc;
    const items = [];
    for (let gx = x; gx <= x + w; gx += step) {
      items.push(`<line x1="${gx.toFixed(1)}" y1="${y.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${(y + h).toFixed(1)}" stroke="${col}" stroke-width="0.9" />`);
    }
    for (let gy = y; gy <= y + h; gy += step) {
      items.push(`<line x1="${x.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${(x + w).toFixed(1)}" y2="${gy.toFixed(1)}" stroke="${col}" stroke-width="0.9" />`);
    }
    return items.join('');
  }

  if (bg.pattern === 'geometric') {
    const polys = [
      `${x},${y + h} ${x + w * 0.34},${y + h * 0.32} ${x + w * 0.58},${y + h}`,
      `${x + w * 0.25},${y + h} ${x + w * 0.64},${y + h * 0.18} ${x + w * 0.94},${y + h}`,
      `${x + w * 0.52},${y + h} ${x + w * 0.85},${y + h * 0.44} ${x + w},${y + h}`
    ];
    return polys
      .map(
        (pts, idx) =>
          `<polygon points="${pts}" fill="${idx === 1 ? col : 'none'}" fill-opacity="0.2" stroke="${col}" stroke-width="1.6" />`
      )
      .join('');
  }

  if (bg.pattern === 'dots') {
    const step = 24 / sc;
    const r = Math.max(1.4, 3.0 / Math.sqrt(sc));
    const dots = [];
    for (let dy = y + step / 2; dy < y + h; dy += step) {
      for (let dx = x + step / 2; dx < x + w; dx += step) {
        dots.push(`<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" />`);
      }
    }
    return dots.join('');
  }

  if (bg.pattern === 'wood') {
    const paths = [];
    const lines = Math.round(28 * sc);
    for (let i = 0; i < lines; i += 1) {
      const lx = x + (i / lines) * w;
      const sway = Math.sin(i * 0.9) * 14;
      paths.push(
        `<path d="M ${lx.toFixed(1)} ${y.toFixed(1)} Q ${(lx + sway).toFixed(1)} ${(y + h * 0.5).toFixed(1)} ${(lx - sway * 0.5).toFixed(1)} ${(y + h).toFixed(1)}" fill="none" stroke="${col}" stroke-width="${i % 4 === 0 ? 1.5 : 0.7}" />`
      );
    }
    return paths.join('');
  }

  return '';
}
