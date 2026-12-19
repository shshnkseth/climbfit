/**
 * Background Image Mockup Visualiser Tab
 * Minimal upload + opacity + exact wall frame size guide that adapts automatically
 * across S (8x12), M (12x12), L (16x12), Custom dimensions, and optional 1 ft kicker.
 */

import { BASE_SVG_H, BASE_SVG_W, exportSvgToJpg } from '../drawings/svg-renderer.js?v=28';
import { formatDims2D, formatLength } from '../engine/units.js?v=28';

export const DEFAULT_BG_PRINT = {
  opacity: 85,
  showHoles: true,
  showSeams: true,
  imageFit: 'cover', // 'cover' (fill wall frame) | 'contain' (fit whole image inside frame)
  uploadedImageDataUrl: null,
  uploadedFileName: '',
  uploadedWidthPx: 0,
  uploadedHeightPx: 0
};

function gcd(a, b) {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function computeWallFrameGuide(spec) {
  const totalHeightFt = spec.heightFt + (spec.includeKicker ? spec.kickerHeightFt : 0);
  const totalHeightMm = spec.heightMm + (spec.includeKicker ? spec.kickerHeightMm : 0);
  const g = gcd(spec.widthFt, totalHeightFt);
  const ratioW = Math.round(spec.widthFt / g);
  const ratioH = Math.round(totalHeightFt / g);
  const aspectDecimal = Number((spec.widthMm / Math.max(1, totalHeightMm)).toFixed(2));
  // Print-ready guide target at 300 px per nominal foot (25.4 DPI full-scale / 12x12 = 3600x3600 px)
  const recPxW = Math.round(spec.widthFt * 300);
  const recPxH = Math.round(totalHeightFt * 300);
  return {
    totalHeightFt,
    totalHeightMm,
    ratioText: `${ratioW}:${ratioH}`,
    aspectDecimal,
    recPxW,
    recPxH
  };
}

export function renderBackgroundBarMarkup(bgState, blueprint, unit = 'mm') {
  const bg = { ...DEFAULT_BG_PRINT, ...(bgState || {}) };
  const guide = computeWallFrameGuide(blueprint.spec);
  const hasImage = Boolean(bg.uploadedImageDataUrl);

  return `
    <div class="bg-print-bar">
      <div class="bg-bar-row">
        <div class="bg-upload-group">
          <label class="btn btn--ghost btn--sm" style="cursor:pointer;">
            <span>${hasImage ? 'Replace Image' : 'Upload Wall Image'}</span>
            <input id="bg-file-input" type="file" accept="image/*" hidden />
          </label>
          ${
            hasImage
              ? `
                <button type="button" id="bg-toggle-fit" class="btn btn--ghost btn--sm" title="Switch between Fill Frame (cover) and Fit Inside (contain)">
                  ${bg.imageFit === 'contain' ? 'Fit Inside' : 'Fill Frame'}
                </button>
                <button type="button" id="bg-clear-img" class="btn btn--ghost btn--sm" title="Remove uploaded image">Clear</button>
              `
              : ''
          }
        </div>

        <div class="bg-controls-row">
          <label class="bg-ctrl">
            <span>Opacity <b class="mono">${bg.opacity}%</b></span>
            <input id="bg-opacity" type="range" class="range-slider bg-slider" min="10" max="100" step="5" value="${bg.opacity}" />
          </label>

          <label class="bg-check">
            <input id="bg-show-holes" type="checkbox" ${bg.showHoles ? 'checked' : ''} />
            <span>Holes</span>
          </label>
          <label class="bg-check">
            <input id="bg-show-seams" type="checkbox" ${bg.showSeams ? 'checked' : ''} />
            <span>Seams</span>
          </label>
        </div>

        <button id="btn-bg-export-jpg" type="button" class="btn btn--primary btn--sm" title="Export wall mockup as high-res JPG">
          Export JPG
        </button>
      </div>

      <div class="bg-guide-strip mono">
        <span>Frame (${blueprint.spec.sizePreset}): ${blueprint.spec.widthFt}×${guide.totalHeightFt} ft (${formatDims2D(blueprint.spec.widthMm, guide.totalHeightMm, unit)})</span>
        <span>·</span>
        <span>Ratio ${guide.ratioText}</span>
        <span>·</span>
        <span>Recommended print file: ${guide.recPxW}×${guide.recPxH} px</span>
        ${
          hasImage && bg.uploadedWidthPx
            ? `<span>·</span><span>Image: ${bg.uploadedWidthPx}×${bg.uploadedHeightPx} px (${bg.imageFit === 'contain' ? 'Fitted' : 'Cropped to frame'})</span>`
            : ''
        }
      </div>
    </div>
  `;
}

export function bindBackgroundBarEvents(container, state, handlers, svgEl, showStatus) {
  container.querySelector('#bg-opacity')?.addEventListener('change', (e) => {
    handlers.updateBackgroundPrint({ opacity: Number(e.target.value) });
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
    handlers.updateBackgroundPrint({
      uploadedImageDataUrl: null,
      uploadedFileName: '',
      uploadedWidthPx: 0,
      uploadedHeightPx: 0
    });
  });

  container.querySelector('#bg-file-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImageFileToDataUrl(file, 2000)
      .then(({ dataUrl, width, height }) => {
        handlers.updateBackgroundPrint({
          uploadedImageDataUrl: dataUrl,
          uploadedFileName: file.name,
          uploadedWidthPx: width,
          uploadedHeightPx: height
        });
      })
      .catch(() => {
        if (showStatus) showStatus('Image load failed');
      });
  });

  container.querySelector('#btn-bg-export-jpg')?.addEventListener('click', async () => {
    if (!svgEl) return;
    try {
      const slug =
        String(state.docTitle || 'purple-print')
          .toLowerCase()
          .replace(/[^a-z0-9-_]+/g, '-')
          .replace(/^-|-$/g, '') || 'purple-print';
      const fn = `${slug}-${state.blueprintTab || 'background'}.jpg`;
      await exportSvgToJpg(svgEl, fn, 0.94, state.theme === 'dark' ? '#0b0b0d' : '#f4f4f6');
      if (showStatus) showStatus(`Saved ${fn}`);
    } catch {
      if (showStatus) showStatus('JPG export failed');
    }
  });
}

function compressImageFileToDataUrl(file, maxDim = 2000) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const origW = img.width || 1;
        const origH = img.height || 1;
        const scale = Math.min(1, maxDim / Math.max(origW, origH));
        const w = Math.max(1, Math.round(origW * scale));
        const h = Math.max(1, Math.round(origH * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve({
          dataUrl: c.toDataURL('image/jpeg', 0.9),
          width: origW,
          height: origH
        });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Render the 1:1 true-scale Wall Frame & Uploaded Artwork Mockup Visualiser SVG.
 */
export function renderBackgroundPrintSvg(svgEl, blueprint, state) {
  const bg = { ...DEFAULT_BG_PRINT, ...(state.backgroundPrint || {}) };
  const isDark = state.theme === 'dark';
  const unit = state.unit || 'mm';
  const { spec, panelLayout, drillingGrid } = blueprint;
  const guide = computeWallFrameGuide(spec);

  const studioBg = isDark ? '#0e0e12' : '#eef0f4';
  const floorBg = isDark ? '#09090b' : '#dfe2e8';
  const wallEmptyFill = isDark ? '#141418' : '#ffffff';
  const borderCol = isDark ? '#464652' : '#8d92a0';
  const guideCol = isDark ? '#353540' : '#c6c9d2';
  const textCol = isDark ? '#a1a1aa' : '#52525b';
  const headingCol = isDark ? '#f4f4f6' : '#09090b';
  const accentCol = isDark ? '#a78bfa' : '#6d28d9';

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

  const op = Math.max(0.1, Math.min(1, (bg.opacity || 85) / 100)).toFixed(2);
  const par = bg.imageFit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice';

  const parts = [];
  parts.push(`
    <defs>
      <clipPath id="bg-wall-clip">
        <rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" />
      </clipPath>
    </defs>
  `);

  // Clean studio backdrop & floor line
  parts.push(`<rect x="0" y="0" width="${BASE_SVG_W}" height="${BASE_SVG_H}" fill="${studioBg}" />`);
  parts.push(`<rect x="0" y="${floorY.toFixed(1)}" width="${BASE_SVG_W}" height="${(BASE_SVG_H - floorY).toFixed(1)}" fill="${floorBg}" />`);
  parts.push(`<line x1="0" y1="${floorY.toFixed(1)}" x2="${BASE_SVG_W}" y2="${floorY.toFixed(1)}" stroke="${borderCol}" stroke-width="1" />`);

  // Subtle shadow behind wall frame
  parts.push(
    `<rect x="${(wx0 + 10).toFixed(1)}" y="${(wyTop + 10).toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="rgba(0,0,0,0.25)" />`
  );

  // Wall base frame surface
  parts.push(
    `<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="${wallEmptyFill}" />`
  );

  // Uploaded artwork fitted accurately to the active S / M / L / Custom wall frame
  if (bg.uploadedImageDataUrl) {
    parts.push(`<g clip-path="url(#bg-wall-clip)" opacity="${op}">`);
    parts.push(
      `<image href="${bg.uploadedImageDataUrl}" x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" preserveAspectRatio="${par}" />`
    );
    parts.push('</g>');
  } else {
    // Frame Size Print Guide when no image is uploaded yet
    const midX = (wx0 + drawnW / 2).toFixed(1);
    const midY = (wyTop + drawnH / 2).toFixed(1);
    const safeInset = 18;
    parts.push(
      `<line x1="${wx0.toFixed(1)}" y1="${wyTop.toFixed(1)}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${floorY.toFixed(1)}" stroke="${guideCol}" stroke-width="0.9" stroke-dasharray="6 5" />`
    );
    parts.push(
      `<line x1="${(wx0 + drawnW).toFixed(1)}" y1="${wyTop.toFixed(1)}" x2="${wx0.toFixed(1)}" y2="${floorY.toFixed(1)}" stroke="${guideCol}" stroke-width="0.9" stroke-dasharray="6 5" />`
    );
    parts.push(
      `<rect x="${(wx0 + safeInset).toFixed(1)}" y="${(wyTop + safeInset).toFixed(1)}" width="${Math.max(10, drawnW - safeInset * 2).toFixed(1)}" height="${Math.max(10, drawnH - safeInset * 2).toFixed(1)}" fill="none" stroke="${accentCol}" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="4 4" />`
    );
    parts.push(
      `<rect x="${(Number(midX) - 145).toFixed(1)}" y="${(Number(midY) - 42).toFixed(1)}" width="290" height="84" rx="4" fill="${wallEmptyFill}" fill-opacity="0.92" stroke="${borderCol}" stroke-width="1" />`
    );
    parts.push(
      `<text x="${midX}" y="${(Number(midY) - 14).toFixed(1)}" text-anchor="middle" fill="${headingCol}" font-size="13" font-weight="600" font-family="IBM Plex Sans, sans-serif">${spec.sizePreset} Wall (${spec.widthFt}×${guide.totalHeightFt} ft)</text>`
    );
    parts.push(
      `<text x="${midX}" y="${(Number(midY) + 7).toFixed(1)}" text-anchor="middle" fill="${accentCol}" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace">Ratio ${guide.ratioText} · ${guide.recPxW}×${guide.recPxH} px</text>`
    );
    parts.push(
      `<text x="${midX}" y="${(Number(midY) + 27).toFixed(1)}" text-anchor="middle" fill="${textCol}" font-size="10.5" font-family="IBM Plex Sans, sans-serif">Upload an image above to preview</text>`
    );
  }

  // Plywood panel seams overlay
  if (bg.showSeams && panelLayout) {
    const seamStroke = bg.uploadedImageDataUrl ? 'rgba(255,255,255,0.35)' : guideCol;
    for (const sx of panelLayout.xSeamsMm || []) {
      const px = toX(sx).toFixed(1);
      parts.push(`<line x1="${px}" y1="${wyTop.toFixed(1)}" x2="${px}" y2="${floorY.toFixed(1)}" stroke="${seamStroke}" stroke-width="1" stroke-dasharray="4 3" />`);
    }
    for (const sy of panelLayout.ySeamsMm || []) {
      const py = toY(sy).toFixed(1);
      parts.push(`<line x1="${wx0.toFixed(1)}" y1="${py}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${py}" stroke="${seamStroke}" stroke-width="1" stroke-dasharray="4 3" />`);
    }
  }

  // Kicker boundary line
  if (kickerH > 0) {
    const foldY = (wyTop + wallH).toFixed(1);
    parts.push(`<line x1="${wx0.toFixed(1)}" y1="${foldY}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${foldY}" stroke="${accentCol}" stroke-width="1.3" />`);
  }

  // T-Nut + side-by-side LED Matrix overlay
  if (bg.showHoles && drillingGrid) {
    const allHoles = [...(drillingGrid.holes || []), ...(drillingGrid.kickerHoles || [])];
    const r = Math.max(1.8, Math.min(3.5, spec.gridPitchXMm * scale * 0.1));
    const rLed = Math.max(1.0, r * 0.55);
    const ledOff = spec.ledSideOffsetMm || 28;
    const strokeCol = bg.uploadedImageDataUrl ? 'rgba(255,255,255,0.65)' : borderCol;
    const fillCol = bg.uploadedImageDataUrl ? 'rgba(12,12,16,0.85)' : 'none';
    for (const h of allHoles) {
      parts.push(
        `<circle cx="${toX(h.x).toFixed(1)}" cy="${toY(h.y).toFixed(1)}" r="${r.toFixed(1)}" fill="${fillCol}" stroke="${strokeCol}" stroke-width="0.7" />`
      );
      if (spec.ledsPerHole >= 2) {
        parts.push(
          `<circle cx="${toX(h.x - ledOff).toFixed(1)}" cy="${toY(h.y).toFixed(1)}" r="${rLed.toFixed(1)}" fill="none" stroke="${accentCol}" stroke-width="0.6" />`,
          `<circle cx="${toX(h.x + ledOff).toFixed(1)}" cy="${toY(h.y).toFixed(1)}" r="${rLed.toFixed(1)}" fill="none" stroke="${accentCol}" stroke-width="0.6" />`
        );
      } else if (spec.ledsPerHole === 1) {
        parts.push(
          `<circle cx="${toX(h.x - ledOff).toFixed(1)}" cy="${toY(h.y).toFixed(1)}" r="${rLed.toFixed(1)}" fill="none" stroke="${accentCol}" stroke-width="0.6" />`
        );
      }
    }
  }

  // Outer Frame Border + Top/Side Dimension Guides
  parts.push(
    `<rect x="${wx0.toFixed(1)}" y="${wyTop.toFixed(1)}" width="${drawnW.toFixed(1)}" height="${drawnH.toFixed(1)}" fill="none" stroke="${borderCol}" stroke-width="1.6" />`
  );

  // Dimension guide lines outside frame (Width across top, Height along left)
  const dimY = (wyTop - 16).toFixed(1);
  parts.push(`<line x1="${wx0.toFixed(1)}" y1="${dimY}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${dimY}" stroke="${accentCol}" stroke-width="1" />`);
  parts.push(`<line x1="${wx0.toFixed(1)}" y1="${(wyTop - 21).toFixed(1)}" x2="${wx0.toFixed(1)}" y2="${(wyTop - 11).toFixed(1)}" stroke="${accentCol}" stroke-width="1" />`);
  parts.push(`<line x1="${(wx0 + drawnW).toFixed(1)}" y1="${(wyTop - 21).toFixed(1)}" x2="${(wx0 + drawnW).toFixed(1)}" y2="${(wyTop - 11).toFixed(1)}" stroke="${accentCol}" stroke-width="1" />`);
  parts.push(
    `<text x="${(wx0 + drawnW / 2).toFixed(1)}" y="${(wyTop - 22).toFixed(1)}" text-anchor="middle" fill="${headingCol}" font-size="11" font-weight="600" font-family="IBM Plex Mono, monospace">Width: ${formatLength(spec.widthMm, unit)} (${guide.ratioText})</text>`
  );

  const dimX = (wx0 - 18).toFixed(1);
  parts.push(`<line x1="${dimX}" y1="${wyTop.toFixed(1)}" x2="${dimX}" y2="${floorY.toFixed(1)}" stroke="${accentCol}" stroke-width="1" />`);
  parts.push(`<line x1="${(wx0 - 23).toFixed(1)}" y1="${wyTop.toFixed(1)}" x2="${(wx0 - 13).toFixed(1)}" y2="${wyTop.toFixed(1)}" stroke="${accentCol}" stroke-width="1" />`);
  parts.push(`<line x1="${(wx0 - 23).toFixed(1)}" y1="${floorY.toFixed(1)}" x2="${(wx0 - 13).toFixed(1)}" y2="${floorY.toFixed(1)}" stroke="${accentCol}" stroke-width="1" />`);
  const midLabelY = ((wyTop + floorY) / 2).toFixed(1);
  parts.push(
    `<text x="${(wx0 - 28).toFixed(1)}" y="${midLabelY}" text-anchor="middle" transform="rotate(-90 ${(wx0 - 28).toFixed(1)} ${midLabelY})" fill="${headingCol}" font-size="11" font-weight="600" font-family="IBM Plex Mono, monospace">Height: ${formatLength(guide.totalHeightMm, unit)}</text>`
  );

  parts.push(
    `<text x="${(BASE_SVG_W / 2).toFixed(1)}" y="${(BASE_SVG_H - 26).toFixed(1)}" text-anchor="middle" fill="${textCol}" font-size="10.5" font-family="IBM Plex Mono, monospace">${
      state.docTitle || 'purple-print'
    } · ${spec.sizePreset} Wall · ${drillingGrid.actualRows}×${drillingGrid.actualCols} grid · ${drillingGrid.totalHoles} holes</text>`
  );

  svgEl.innerHTML = parts.join('');
}
