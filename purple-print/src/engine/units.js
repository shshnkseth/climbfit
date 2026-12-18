import { MM_PER_NOMINAL_FT } from './constants.js?v=22';
import { roundTo } from './calculator.js?v=22';

export const UNIT_OPTIONS = ['mm', 'ft', 'm'];

export function normalizeUnit(unit) {
  return UNIT_OPTIONS.includes(unit) ? unit : 'mm';
}

export function formatLength(mm, unit = 'mm', { withUnit = true, decimals = null } = {}) {
  const u = normalizeUnit(unit);
  const val = Number(mm) || 0;
  let numStr;
  if (u === 'mm') {
    numStr = String(Math.round(val));
  } else if (u === 'ft') {
    const d = decimals ?? 2;
    numStr = String(roundTo(val / MM_PER_NOMINAL_FT, d));
  } else {
    const d = decimals ?? 2;
    numStr = String(roundTo(val / 1000, d));
  }
  return withUnit ? `${numStr} ${u}` : numStr;
}

export function formatDims2D(wMm, hMm, unit = 'mm') {
  const u = normalizeUnit(unit);
  return `${formatLength(wMm, u, { withUnit: false })} × ${formatLength(hMm, u, { withUnit: false })} ${u}`;
}

export function formatArea(mm2, unit = 'mm') {
  const u = normalizeUnit(unit);
  if (u === 'ft') {
    const sqFt = mm2 / (MM_PER_NOMINAL_FT * MM_PER_NOMINAL_FT);
    return `${roundTo(sqFt, 1)} sq ft`;
  }
  return `${roundTo(mm2 / 1e6, 2)} m²`;
}

export function formatCoordPair(xMm, yMm, unit = 'mm') {
  const u = normalizeUnit(unit);
  return `(${formatLength(xMm, u, { withUnit: false })}, ${formatLength(yMm, u, { withUnit: false })}) ${u}`;
}
