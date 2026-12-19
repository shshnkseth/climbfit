/**
 * Minimal Carbon-inspired technical stroke SVG icons (16x16 / 18x18 viewBox).
 */

function svgIcon(paths, size = 16, extraClass = '') {
  return `<svg class="icon ${extraClass}" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${paths}</svg>`;
}

export const ICONS = {
  logo: () =>
    svgIcon(
      '<rect x="2.5" y="2.5" width="15" height="15"/><line x1="2.5" y1="7.5" x2="17.5" y2="7.5"/><line x1="9.5" y1="2.5" x2="9.5" y2="17.5"/>',
      18
    ),
  sun: () =>
    svgIcon(
      '<circle cx="10" cy="10" r="3.5"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="10" y1="16" x2="10" y2="18"/><line x1="2" y1="10" x2="4" y2="10"/><line x1="16" y1="10" x2="18" y2="10"/><line x1="4.3" y1="4.3" x2="5.7" y2="5.7"/><line x1="14.3" y1="14.3" x2="15.7" y2="15.7"/><line x1="15.7" y1="4.3" x2="14.3" y2="5.7"/><line x1="5.7" y1="14.3" x2="4.3" y2="15.7"/>',
      16
    ),
  moon: () =>
    svgIcon('<path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.5 6.5 0 1 0 8.4 8.4Z"/>', 16),
  dimensions: () =>
    svgIcon(
      '<rect x="3" y="5" width="14" height="10"/><line x1="7" y1="5" x2="7" y2="8"/><line x1="10" y1="5" x2="10" y2="7"/><line x1="13" y1="5" x2="13" y2="8"/>',
      16
    ),
  modular: () =>
    svgIcon(
      '<rect x="2.5" y="2.5" width="6.5" height="6.5"/><rect x="11" y="2.5" width="6.5" height="6.5"/><rect x="2.5" y="11" width="6.5" height="6.5"/><rect x="11" y="11" width="6.5" height="6.5"/>',
      16
    ),
  fixedFrame: () =>
    svgIcon(
      '<rect x="2.5" y="2.5" width="15" height="15"/><line x1="7.5" y1="2.5" x2="7.5" y2="17.5"/><line x1="12.5" y1="2.5" x2="12.5" y2="17.5"/><line x1="2.5" y1="10" x2="17.5" y2="10"/><line x1="2.5" y1="2.5" x2="7.5" y2="10"/>',
      16
    ),
  angle: () =>
    svgIcon(
      '<line x1="4" y1="17" x2="4" y2="3"/><line x1="4" y1="17" x2="14" y2="4"/><path d="M4 9.5a7.5 7.5 0 0 1 4.8 1.7"/>',
      16
    ),
  sliders: () =>
    svgIcon(
      '<line x1="3" y1="6" x2="17" y2="6"/><line x1="3" y1="14" x2="17" y2="14"/><rect x="6" y="4" width="3" height="4" fill="currentColor"/><rect x="11" y="12" width="3" height="4" fill="currentColor"/>',
      16
    ),
  front: () =>
    svgIcon(
      '<rect x="4" y="2.5" width="12" height="15"/><circle cx="8" cy="7" r="0.8" fill="currentColor"/><circle cx="12" cy="10" r="0.8" fill="currentColor"/><circle cx="8" cy="13" r="0.8" fill="currentColor"/>',
      15
    ),
  rear: () =>
    svgIcon(
      '<rect x="4" y="2.5" width="12" height="15"/><line x1="10" y1="2.5" x2="10" y2="17.5"/><line x1="4" y1="10" x2="16" y2="10"/>',
      15
    ),
  side: () =>
    svgIcon(
      '<line x1="3" y1="17.5" x2="17" y2="17.5"/><line x1="5" y1="17.5" x2="5" y2="3"/><line x1="8" y1="16" x2="14" y2="4"/><line x1="5" y1="4" x2="13.5" y2="5.5"/>',
      15
    ),
  panels: () =>
    svgIcon(
      '<rect x="2.5" y="3.5" width="15" height="13"/><line x1="2.5" y1="10" x2="17.5" y2="10"/><line x1="12" y1="3.5" x2="12" y2="17"/>',
      15
    ),
  drilling: () =>
    svgIcon(
      '<rect x="3" y="3" width="14" height="14"/><circle cx="7" cy="7" r="0.9" fill="currentColor"/><circle cx="13" cy="7" r="0.9" fill="currentColor"/><circle cx="7" cy="13" r="0.9" fill="currentColor"/><circle cx="13" cy="13" r="0.9" fill="currentColor"/><circle cx="10" cy="10" r="0.9" fill="currentColor"/>',
      15
    ),
  led: () =>
    svgIcon(
      '<polyline points="4 16 4 4 10 4 10 16 16 16 16 4"/><circle cx="4" cy="16" r="1.2" fill="currentColor"/><circle cx="16" cy="4" r="1.2" fill="currentColor"/>',
      15
    ),
  zoomIn: () =>
    svgIcon('<circle cx="9" cy="9" r="5.5"/><line x1="13" y1="13" x2="17" y2="17"/><line x1="9" y1="6.5" x2="9" y2="11.5"/><line x1="6.5" y1="9" x2="11.5" y2="9"/>', 15),
  zoomOut: () =>
    svgIcon('<circle cx="9" cy="9" r="5.5"/><line x1="13" y1="13" x2="17" y2="17"/><line x1="6.5" y1="9" x2="11.5" y2="9"/>', 15),
  fit: () =>
    svgIcon('<polyline points="3 7 3 3 7 3"/><polyline points="13 3 17 3 17 7"/><polyline points="17 13 17 17 13 17"/><polyline points="7 17 3 17 3 13"/>', 15),
  check: () =>
    svgIcon('<circle cx="10" cy="10" r="7.5"/><polyline points="6.5 10.2 9 12.7 13.8 7.5"/>', 15),
  bom: () =>
    svgIcon('<line x1="6" y1="5" x2="17" y2="5"/><line x1="6" y1="10" x2="17" y2="10"/><line x1="6" y1="15" x2="17" y2="15"/><rect x="2.5" y="4" width="2" height="2" fill="currentColor"/><rect x="2.5" y="9" width="2" height="2" fill="currentColor"/><rect x="2.5" y="14" width="2" height="2" fill="currentColor"/>', 16),
  pdf: () =>
    svgIcon('<path d="M5 2.5h7l4 4v11H5z"/><polyline points="12 2.5 12 6.5 16 6.5"/><line x1="8" y1="11" x2="13" y2="11"/><line x1="8" y1="14" x2="13" y2="14"/>', 15),
  image: () =>
    svgIcon('<rect x="2.5" y="3.5" width="15" height="13"/><circle cx="7" cy="8" r="1.3"/><polyline points="3.5 15 8.5 10.5 12 13.5 14.5 11.5 16.5 14"/>', 15),
  share: () =>
    svgIcon('<circle cx="14.5" cy="5" r="2"/><circle cx="5.5" cy="10" r="2"/><circle cx="14.5" cy="15" r="2"/><line x1="7.3" y1="9" x2="12.7" y2="6"/><line x1="7.3" y1="11" x2="12.7" y2="14"/>', 15),
  download: () =>
    svgIcon('<path d="M10 3v9.5"/><polyline points="6.5 9 10 12.5 13.5 9"/><path d="M3.5 14v3h13v-3"/>', 15),
  mockup: () =>
    svgIcon('<rect x="3" y="3" width="14" height="14"/><path d="M3 13c3-4 6 2 9-3s4 1 5-1"/><circle cx="7.5" cy="7.5" r="1.1" fill="currentColor"/>', 15),
  layers: () =>
    svgIcon('<polygon points="10 3 17.5 7 10 11 2.5 7"/><polyline points="2.5 10.5 10 14.5 17.5 10.5"/><polyline points="2.5 14 10 18 17.5 14"/>', 15),
  compare: () =>
    svgIcon('<rect x="2.5" y="4" width="6" height="12"/><rect x="11.5" y="4" width="6" height="12"/>', 16),
  arrowRight: () =>
    svgIcon('<line x1="3.5" y1="10" x2="15.5" y2="10"/><polyline points="11 5.5 15.5 10 11 14.5"/>', 15),
  arrowLeft: () =>
    svgIcon('<line x1="16.5" y1="10" x2="4.5" y2="10"/><polyline points="9 5.5 4.5 10 9 14.5"/>', 15),
  reset: () =>
    svgIcon('<path d="M4 10a6 6 0 1 0 1.8-4.2L4 7.5"/><polyline points="4 3.5 4 7.5 8 7.5"/>', 14)
};
