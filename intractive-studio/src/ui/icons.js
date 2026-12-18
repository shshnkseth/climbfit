/**
 * Carbon / Purple-Print crisp 1.5px stroke SVG icons + 8 distinguishable climbing hold shapes.
 */

function ico(paths, size = 15) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${paths}</svg>`;
}

export const ICONS = {
  folder: () => ico('<path d="M2.5 5h6l1.8 2H17.5v8.5h-15z"/>', 14),
  chevronDown: () => ico('<polyline points="5 8 10 13 15 8"/>', 13),
  chevronRight: () => ico('<polyline points="8 5 13 10 8 15"/>', 13),
  grid: () => ico('<rect x="3" y="3" width="14" height="14"/><line x1="8" y1="3" x2="8" y2="17"/><line x1="13" y1="3" x2="13" y2="17"/><line x1="3" y1="8" x2="17" y2="8"/><line x1="3" y1="13" x2="17" y2="13"/>', 14),
  wall: () => ico('<rect x="3.5" y="2.5" width="13" height="15"/><circle cx="8" cy="7" r="1" fill="currentColor"/><circle cx="12" cy="10.5" r="1" fill="currentColor"/><circle cx="7.5" cy="14" r="1" fill="currentColor"/>', 14),
  bulb: () => ico('<circle cx="10" cy="8.5" r="4.5"/><line x1="8" y1="15.5" x2="12" y2="15.5"/><line x1="8.5" y1="13.2" x2="11.5" y2="13.2"/>', 14),
  spark: () => ico('<polyline points="3 12 7 6 11 14 15 8 17 10"/>', 14),
  game: () => ico('<rect x="2.5" y="6" width="15" height="9" rx="2"/><line x1="6.5" y1="8.5" x2="6.5" y2="12.5"/><line x1="4.5" y1="10.5" x2="8.5" y2="10.5"/><circle cx="13" cy="9.5" r="0.9" fill="currentColor"/><circle cx="15" cy="11.5" r="0.9" fill="currentColor"/>', 14),
  agent: () => ico('<rect x="4" y="5" width="12" height="10" rx="1.5"/><circle cx="8" cy="9.5" r="1" fill="currentColor"/><circle cx="12" cy="9.5" r="1" fill="currentColor"/><line x1="10" y1="2.5" x2="10" y2="5"/>', 14),
  cpu: () => ico('<rect x="5" y="5" width="10" height="10"/><line x1="8" y1="2" x2="8" y2="5"/><line x1="12" y1="2" x2="12" y2="5"/><line x1="8" y1="15" x2="8" y2="18"/><line x1="12" y1="15" x2="12" y2="18"/><line x1="2" y1="8" x2="5" y2="8"/><line x1="2" y1="12" x2="5" y2="12"/><line x1="15" y1="8" x2="18" y2="8"/><line x1="15" y1="12" x2="18" y2="12"/>', 14),
  export: () => ico('<path d="M10 12.5V3"/><polyline points="6.5 6.5 10 3 13.5 6.5"/><path d="M3.5 13v4h13v-4"/>', 14),
  play: () => ico('<polygon points="6 4 16 10 6 16" fill="currentColor"/>', 13),
  pause: () => ico('<rect x="5.5" y="4" width="3" height="12" fill="currentColor"/><rect x="11.5" y="4" width="3" height="12" fill="currentColor"/>', 13),
  stop: () => ico('<rect x="5" y="5" width="10" height="10" fill="currentColor"/>', 13),
  stepBack: () => ico('<line x1="5" y1="4" x2="5" y2="16"/><polygon points="15 4 7 10 15 16" fill="currentColor"/>', 13),
  stepFwd: () => ico('<polygon points="5 4 13 10 5 16" fill="currentColor"/><line x1="15" y1="4" x2="15" y2="16"/>', 13),
  undo: () => ico('<path d="M4.5 9H13a4 4 0 1 1 0 8H9"/><polyline points="8 5.5 4.5 9 8 12.5"/>', 14),
  redo: () => ico('<path d="M15.5 9H7a4 4 0 1 0 0 8h4"/><polyline points="12 5.5 15.5 9 12 12.5"/>', 14),
  plus: () => ico('<line x1="10" y1="4" x2="10" y2="16"/><line x1="4" y1="10" x2="16" y2="10"/>', 13),
  trash: () => ico('<polyline points="4 6 16 6"/><path d="M6 6v11h8V6"/><path d="M8 6V3.5h4V6"/>', 13),
  copy: () => ico('<rect x="7" y="7" width="9.5" height="9.5"/><path d="M4 13V4h9"/>', 13),
  sun: () => ico('<circle cx="10" cy="10" r="3.5"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="10" y1="16" x2="10" y2="18"/><line x1="2" y1="10" x2="4" y2="10"/><line x1="16" y1="10" x2="18" y2="10"/>', 14),
  moon: () => ico('<path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.5 6.5 0 1 0 8.4 8.4Z"/>', 14),
  zoomIn: () => ico('<circle cx="9" cy="9" r="5.5"/><line x1="13" y1="13" x2="17" y2="17"/><line x1="9" y1="6.5" x2="9" y2="11.5"/><line x1="6.5" y1="9" x2="11.5" y2="9"/>', 14),
  zoomOut: () => ico('<circle cx="9" cy="9" r="5.5"/><line x1="13" y1="13" x2="17" y2="17"/><line x1="6.5" y1="9" x2="11.5" y2="9"/>', 14),
  fit: () => ico('<polyline points="3 7 3 3 7 3"/><polyline points="13 3 17 3 17 7"/><polyline points="17 13 17 17 13 17"/><polyline points="7 17 3 17 3 13"/>', 14),
  terminal: () => ico('<rect x="2.5" y="3.5" width="15" height="13"/><polyline points="6 8 9 10.5 6 13"/><line x1="10.5" y1="13" x2="14" y2="13"/>', 14),
  sidebar: () => ico('<rect x="2.5" y="3" width="15" height="14"/><line x1="7.5" y1="3" x2="7.5" y2="17"/>', 14),
  route: () => ico('<circle cx="5.5" cy="15" r="2"/><circle cx="10" cy="10" r="2"/><circle cx="14.5" cy="5" r="2"/><line x1="7" y1="13.5" x2="8.5" y2="11.5"/><line x1="11.5" y1="8.5" x2="13" y2="6.5"/>', 14),
  library: () => ico('<rect x="3" y="3" width="6" height="6"/><rect x="11" y="3" width="6" height="6"/><rect x="3" y="11" width="6" height="6"/><rect x="11" y="11" width="6" height="6"/>', 14),
  brush: () => ico('<path d="M14.5 3.5l2 2-7.5 7.5-2.5.5.5-2.5 7.5-7.5z"/><path d="M4 16.5c1.5 0 2.5-.8 2.5-2"/>', 14),
  restart: () => ico('<path d="M4 10a6 6 0 1 1 1.8 4.3"/><polyline points="4 6 4 10 8 10"/>', 13),
  send: () => ico('<line x1="3" y1="10" x2="16" y2="10"/><polyline points="11 5 16 10 11 15"/>', 13)
};

/**
 * Compute SVG geometry attributes/path for any climbing hold shape centered at (cx, cy).
 */
export function buildHoldShapeSvgTag(shape, cx, cy, baseR, attrs = {}) {
  const attrStr = Object.entries(attrs)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');

  let r = baseR;
  if (shape === 'small_circle') r = baseR * 0.72;
  else if (shape === 'large_circle') r = baseR * 1.32;

  if (shape === 'circle' || shape === 'small_circle' || shape === 'large_circle') {
    return `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(2)}" ${attrStr} />`;
  }
  if (shape === 'square') {
    const s = r * 1.75;
    return `<rect x="${(cx - s / 2).toFixed(2)}" y="${(cy - s / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" rx="${(r * 0.25).toFixed(2)}" ${attrStr} />`;
  }
  if (shape === 'diamond') {
    const d = r * 1.25;
    const pts = `${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`;
    return `<polygon points="${pts}" ${attrStr} />`;
  }
  if (shape === 'triangle') {
    const h = r * 1.25;
    const w = r * 1.2;
    const pts = `${cx},${(cy - h).toFixed(2)} ${(cx + w).toFixed(2)},${(cy + h * 0.85).toFixed(2)} ${(cx - w).toFixed(2)},${(cy + h * 0.85).toFixed(2)}`;
    return `<polygon points="${pts}" ${attrStr} />`;
  }
  if (shape === 'hexagon') {
    const pts = [];
    const hr = r * 1.15;
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      pts.push(`${(cx + hr * Math.cos(a)).toFixed(2)},${(cy + hr * Math.sin(a)).toFixed(2)}`);
    }
    return `<polygon points="${pts.join(' ')}" ${attrStr} />`;
  }
  // Custom sculpted climbing hold blob SVG path
  const d = [
    `M ${(cx - r * 0.9).toFixed(1)} ${(cy - r * 0.2).toFixed(1)}`,
    `C ${(cx - r * 0.6).toFixed(1)} ${(cy - r * 1.25).toFixed(1)}, ${(cx + r * 0.75).toFixed(1)} ${(cy - r * 1.1).toFixed(1)}, ${(cx + r * 1.05).toFixed(1)} ${(cy - r * 0.1).toFixed(1)}`,
    `C ${(cx + r * 1.25).toFixed(1)} ${(cy + r * 0.85).toFixed(1)}, ${(cx + r * 0.2).toFixed(1)} ${(cy + r * 1.15).toFixed(1)}, ${(cx - r * 0.75).toFixed(1)} ${(cy + r * 0.8).toFixed(1)}`,
    `Z`
  ].join(' ');
  return `<path d="${d}" ${attrStr} />`;
}
