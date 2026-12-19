/**
 * Interactive SVG Renderer for shared DrawingScene IR.
 * Uses a 1260 x 720 (1.75:1 widescreen) base coordinate space with pan/zoom via viewBox.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
export const BASE_SVG_W = 1260;
export const BASE_SVG_H = 720;

function el(tag, attrs = {}, textContent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) {
      node.setAttribute(k, String(v));
    }
  }
  if (textContent !== null) {
    node.textContent = textContent;
  }
  return node;
}

/**
 * Compute world-to-canvas transform preserving 1:1 true scale.
 */
export function computeSceneTransform(scene, boxW, boxH, padding = { top: 44, right: 44, bottom: 76, left: 56 }) {
  const minX = Number.isFinite(scene.bounds.minX) ? scene.bounds.minX : 0;
  const maxX = Number.isFinite(scene.bounds.maxX) ? scene.bounds.maxX : 1000;
  const minY = Number.isFinite(scene.bounds.minY) ? scene.bounds.minY : 0;
  const maxY = Number.isFinite(scene.bounds.maxY) ? scene.bounds.maxY : 1000;

  const worldW = Math.max(100, maxX - minX);
  const worldH = Math.max(100, maxY - minY);

  const availW = Math.max(100, boxW - padding.left - padding.right);
  const availH = Math.max(100, boxH - padding.top - padding.bottom);

  const scale = Math.min(availW / worldW, availH / worldH);
  const drawnW = worldW * scale;
  const drawnH = worldH * scale;

  const offsetX = padding.left + (availW - drawnW) / 2;
  const offsetY = padding.top + (availH - drawnH) / 2;

  return {
    scale,
    toX: (wx) => offsetX + (wx - minX) * scale,
    toY: (wy) => offsetY + (maxY - wy) * scale,
    toLen: (wl) => wl * scale
  };
}

function mapThemeColor(color, isDark) {
  if (!color || color === 'none') return color;
  const lower = color.toLowerCase();
  if (!isDark) {
    const lightMap = {
      '#0f62fe': '#6d28d9',
      '#0043ce': '#5b21b6',
      '#002d9c': '#4c1d95',
      '#edf5ff': '#f5f3ff',
      '#d0e2ff': '#e9d5ff',
      '#a6c8ff': '#d8b4fe'
    };
    return lightMap[lower] || color;
  }
  const darkMap = {
    '#ffffff': '#141416',
    '#f9f9fb': '#18181b',
    '#f4f4f4': '#1c1c1f',
    '#ededf0': '#222226',
    '#e0e0e0': '#2a2a2f',
    '#d6d6d6': '#323238',
    '#c6c6c6': '#44444c',
    '#8d8d8d': '#71717a',
    '#525252': '#a1a1aa',
    '#161616': '#f4f4f5',
    '#0f62fe': '#9353f5',
    '#0043ce': '#9353f5',
    '#002d9c': '#c4b5fd',
    '#edf5ff': '#1f172b',
    '#d0e2ff': '#2c2040',
    '#a6c8ff': '#3b2b57',
    '#fff8e1': '#362f1d',
    '#fff1f1': '#3b1c20',
    '#defbe6': '#183824',
    '#da1e28': '#fa4d56',
    '#198038': '#42be65',
    '#007d79': '#08bdba',
    '#8a3ffc': '#be95ff',
    '#e5d0ff': '#3b245e'
  };
  return darkMap[lower] || color;
}

export function renderSceneToSvg(svgElement, scene, blueprintMeta = {}) {
  while (svgElement.firstChild) {
    svgElement.removeChild(svgElement.firstChild);
  }

  const isDark = blueprintMeta.theme === 'dark';
  const tc = (c) => mapThemeColor(c, isDark);

  svgElement.setAttribute('viewBox', `0 0 ${BASE_SVG_W} ${BASE_SVG_H}`);
  svgElement.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  // Crisp drafting grid pattern
  const defs = el('defs');
  const pattern = el('pattern', {
    id: 'draft-grid',
    width: 28,
    height: 28,
    patternUnits: 'userSpaceOnUse'
  });
  pattern.appendChild(
    el('path', {
      d: 'M 28 0 L 0 0 0 28',
      fill: 'none',
      stroke: isDark ? '#222226' : '#ececef',
      'stroke-width': '0.8'
    })
  );
  defs.appendChild(pattern);
  svgElement.appendChild(defs);

  // Sheet background + border
  svgElement.appendChild(
    el('rect', {
      x: 0,
      y: 0,
      width: BASE_SVG_W,
      height: BASE_SVG_H,
      fill: isDark ? '#141416' : '#ffffff'
    })
  );
  svgElement.appendChild(
    el('rect', {
      x: 12,
      y: 12,
      width: BASE_SVG_W - 24,
      height: BASE_SVG_H - 24,
      fill: 'url(#draft-grid)',
      stroke: isDark ? '#4d4d4d' : '#c6c6c6',
      'stroke-width': '1'
    })
  );

  const tx = computeSceneTransform(scene, BASE_SVG_W, BASE_SVG_H);
  const geomGroup = el('g', { class: 'drawing-geometry' });

  for (const item of scene.items) {
    const st = item.style || {};
    if (item.kind === 'line') {
      geomGroup.appendChild(
        el('line', {
          x1: tx.toX(item.x1).toFixed(2),
          y1: tx.toY(item.y1).toFixed(2),
          x2: tx.toX(item.x2).toFixed(2),
          y2: tx.toY(item.y2).toFixed(2),
          stroke: tc(st.stroke || '#161616'),
          'stroke-width': st.width || 1.2,
          'stroke-dasharray': st.dash || null,
          opacity: st.opacity ?? 1,
          'stroke-linecap': 'butt'
        })
      );
    } else if (item.kind === 'rect') {
      const rx = tx.toX(item.x);
      const ry = tx.toY(item.y + item.h);
      const rw = tx.toLen(item.w);
      const rh = tx.toLen(item.h);
      geomGroup.appendChild(
        el('rect', {
          x: rx.toFixed(2),
          y: ry.toFixed(2),
          width: Math.max(0, rw).toFixed(2),
          height: Math.max(0, rh).toFixed(2),
          fill: tc(st.fill || 'none'),
          stroke: tc(st.stroke || 'none'),
          'stroke-width': st.width || 1,
          'stroke-dasharray': st.dash || null,
          opacity: st.opacity ?? 1
        })
      );
    } else if (item.kind === 'polygon') {
      const pts = item.points
        .map(([px, py]) => `${tx.toX(px).toFixed(2)},${tx.toY(py).toFixed(2)}`)
        .join(' ');
      geomGroup.appendChild(
        el('polygon', {
          points: pts,
          fill: tc(st.fill || 'none'),
          stroke: tc(st.stroke || '#161616'),
          'stroke-width': st.width || 1,
          'stroke-dasharray': st.dash || null,
          opacity: st.opacity ?? 1
        })
      );
    } else if (item.kind === 'circle') {
      geomGroup.appendChild(
        el('circle', {
          cx: tx.toX(item.cx).toFixed(2),
          cy: tx.toY(item.cy).toFixed(2),
          r: Math.max(1.8, tx.toLen(item.r)).toFixed(2),
          fill: tc(st.fill || 'none'),
          stroke: tc(st.stroke || '#161616'),
          'stroke-width': st.width || 1
        })
      );
    } else if (item.kind === 'arc') {
      const rPx = tx.toLen(item.r);
      const cx = tx.toX(item.cx);
      const cy = tx.toY(item.cy);
      const a1 = (item.startDeg * Math.PI) / 180;
      const a2 = (item.endDeg * Math.PI) / 180;
      // Note SVG Y is down, so sin is negated
      const x1 = cx + rPx * Math.cos(a1);
      const y1 = cy - rPx * Math.sin(a1);
      const x2 = cx + rPx * Math.cos(a2);
      const y2 = cy - rPx * Math.sin(a2);
      const largeArc = Math.abs(item.endDeg - item.startDeg) > 180 ? 1 : 0;
      // Counter-clockwise in world (Y-up) is sweep=0 in SVG (Y-down)
      const sweep = item.endDeg >= item.startDeg ? 0 : 1;
      geomGroup.appendChild(
        el('path', {
          d: `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rPx.toFixed(2)} ${rPx.toFixed(2)} 0 ${largeArc} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`,
          fill: 'none',
          stroke: tc(st.stroke || '#0f62fe'),
          'stroke-width': st.width || 1.4
        })
      );
    } else if (item.kind === 'text') {
      const sx = tx.toX(item.x);
      const sy = tx.toY(item.y);
      const anchor = st.align === 'center' ? 'middle' : st.align === 'right' ? 'end' : 'start';
      const dominantBaseline =
        st.baseline === 'middle' ? 'central' : st.baseline === 'top' ? 'hanging' : 'auto';
      const fontSize = st.size || 10;
      const lines = item.content.split('\n');

      const textAttrs = {
        x: sx.toFixed(2),
        y: sy.toFixed(2),
        fill: tc(st.color || '#161616'),
        'font-size': fontSize,
        'font-family': st.mono
          ? 'Consolas, "IBM Plex Mono", "Courier New", monospace'
          : '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif',
        'font-weight': st.bold ? '600' : '400',
        'text-anchor': anchor,
        'dominant-baseline': dominantBaseline
      };
      if (st.rotateDeg) {
        textAttrs.transform = `rotate(${(-st.rotateDeg).toFixed(2)} ${sx.toFixed(2)} ${sy.toFixed(2)})`;
      }

      if (lines.length === 1) {
        geomGroup.appendChild(el('text', textAttrs, lines[0]));
      } else {
        const textNode = el('text', textAttrs);
        lines.forEach((ln, i) => {
          textNode.appendChild(
            el(
              'tspan',
              {
                x: sx.toFixed(2),
                dy: i === 0 ? '0' : `${(fontSize * 1.25).toFixed(1)}`
              },
              ln
            )
          );
        });
        geomGroup.appendChild(textNode);
      }
    }
  }

  svgElement.appendChild(geomGroup);

  // Engineering Title Block (bottom bar inside sheet border)
  renderTitleBlock(svgElement, scene, blueprintMeta, tx.scale, isDark);
}

function renderTitleBlock(svg, scene, meta, scale, isDark) {
  const barY = BASE_SVG_H - 52;
  const barX = 12;
  const barW = BASE_SVG_W - 24;
  const barH = 40;

  svg.appendChild(
    el('rect', {
      x: barX,
      y: barY,
      width: barW,
      height: barH,
      fill: isDark ? '#242424' : '#f4f4f4',
      stroke: isDark ? '#525252' : '#8d8d8d',
      'stroke-width': '1'
    })
  );

  const dividers = [
    barX + Math.round(barW * 0.37),
    barX + Math.round(barW * 0.65),
    barX + Math.round(barW * 0.85)
  ];
  for (const dx of dividers) {
    svg.appendChild(
      el('line', {
        x1: dx,
        y1: barY,
        x2: dx,
        y2: barY + barH,
        stroke: isDark ? '#3f3f3f' : '#c6c6c6',
        'stroke-width': '1'
      })
    );
  }

  const monoFont = 'Consolas, "IBM Plex Mono", monospace';
  const sansFont = '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
  const cPrimary = isDark ? '#f4f4f5' : '#09090b';
  const cSecondary = isDark ? '#a1a1aa' : '#52525b';
  const cAccent = isDark ? '#a78bfa' : '#6d28d9';

  svg.appendChild(
    el(
      'text',
      { x: barX + 12, y: barY + 16, fill: cPrimary, 'font-size': 11, 'font-weight': 600, 'font-family': sansFont },
      scene.meta.title || 'Drawing'
    )
  );
  svg.appendChild(
    el(
      'text',
      { x: barX + 12, y: barY + 31, fill: cSecondary, 'font-size': 9.5, 'font-family': monoFont },
      scene.meta.subtitle || ''
    )
  );

  svg.appendChild(
    el(
      'text',
      { x: dividers[0] + 12, y: barY + 16, fill: cSecondary, 'font-size': 9, 'font-family': sansFont },
      'Wall & Frame'
    )
  );
  svg.appendChild(
    el(
      'text',
      { x: dividers[0] + 12, y: barY + 31, fill: cPrimary, 'font-size': 10, 'font-weight': 600, 'font-family': monoFont },
      meta.configSummary || ''
    )
  );

  svg.appendChild(
    el(
      'text',
      { x: dividers[1] + 12, y: barY + 16, fill: cSecondary, 'font-size': 9, 'font-family': sansFont },
      'Scale'
    )
  );
  const invScale = scale > 0 ? Math.round(1 / scale) : 1;
  svg.appendChild(
    el(
      'text',
      { x: dividers[1] + 12, y: barY + 31, fill: cAccent, 'font-size': 10, 'font-weight': 600, 'font-family': monoFont },
      `~1:${invScale} (${meta.unit || 'mm'})`
    )
  );

  svg.appendChild(
    el(
      'text',
      { x: dividers[2] + 12, y: barY + 16, fill: cAccent, 'font-size': 9, 'font-weight': 600, 'font-family': sansFont },
      `ClimbFit - ${(meta.docTitle || 'purple-print').slice(0, 22)}`
    )
  );
  svg.appendChild(
    el(
      'text',
      { x: dividers[2] + 12, y: barY + 31, fill: cSecondary, 'font-size': 8.5, 'font-family': sansFont },
      'Guide only'
    )
  );
}

function exportSvgRaster(svgElement, filename, mime = 'image/png', quality = 0.94, bgFill = null) {
  return new Promise((resolve, reject) => {
    const clone = svgElement.cloneNode(true);
    const outW = BASE_SVG_W * 2;
    const outH = BASE_SVG_H * 2;
    clone.setAttribute('xmlns', SVG_NS);
    clone.setAttribute('viewBox', `0 0 ${BASE_SVG_W} ${BASE_SVG_H}`);
    clone.setAttribute('width', String(outW));
    clone.setAttribute('height', String(outH));

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(clone);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (bgFill) {
        ctx.fillStyle = bgFill;
        ctx.fillRect(0, 0, outW, outH);
      }
      ctx.drawImage(img, 0, 0, outW, outH);
      URL.revokeObjectURL(url);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Image export failed'));
            return;
          }
          const dlUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(dlUrl), 10000);
          resolve(filename);
        },
        mime,
        quality
      );
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * Rasterize the SVG drawing at 2x resolution (2520 x 1440) and download as PNG.
 */
export function exportSvgToPng(svgElement, filename = 'climbing-wall-blueprint.png') {
  return exportSvgRaster(svgElement, filename, 'image/png');
}

/**
 * Rasterize the SVG mockup at 2x resolution (2520 x 1440) and download as high-quality JPG.
 */
export function exportSvgToJpg(svgElement, filename = 'purple-print-mockup.jpg', quality = 0.94, bgFill = '#0b0b0d') {
  return exportSvgRaster(svgElement, filename, 'image/jpeg', quality, bgFill);
}
