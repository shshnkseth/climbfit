/**
 * Shared Vector Drawing Intermediate Representation (IR).
 * World coordinates are in millimeters (mm), Y-up (standard engineering coordinates).
 * Both the SVG Renderer and the Vector PDF Exporter consume these exact primitives.
 */

export class DrawingScene {
  constructor(meta = {}) {
    this.meta = meta;
    this.items = [];
    this.bounds = {
      minX: Infinity,
      minY: Infinity,
      maxX: -Infinity,
      maxY: -Infinity
    };
  }

  expandBounds(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (x < this.bounds.minX) this.bounds.minX = x;
    if (y < this.bounds.minY) this.bounds.minY = y;
    if (x > this.bounds.maxX) this.bounds.maxX = x;
    if (y > this.bounds.maxY) this.bounds.maxY = y;
  }

  line(x1, y1, x2, y2, style = {}) {
    this.expandBounds(x1, y1);
    this.expandBounds(x2, y2);
    this.items.push({ kind: 'line', x1, y1, x2, y2, style });
  }

  rect(x, y, w, h, style = {}) {
    this.expandBounds(x, y);
    this.expandBounds(x + w, y + h);
    this.items.push({ kind: 'rect', x, y, w, h, style });
  }

  polygon(points, style = {}) {
    for (const [x, y] of points) {
      this.expandBounds(x, y);
    }
    this.items.push({ kind: 'polygon', points, style });
  }

  circle(cx, cy, r, style = {}) {
    this.expandBounds(cx - r, cy - r);
    this.expandBounds(cx + r, cy + r);
    this.items.push({ kind: 'circle', cx, cy, r, style });
  }

  /**
   * Arc in degrees measured counter-clockwise from +X axis (0 deg = right, 90 deg = up).
   */
  arc(cx, cy, r, startDeg, endDeg, style = {}) {
    this.expandBounds(cx - r, cy - r);
    this.expandBounds(cx + r, cy + r);
    this.items.push({ kind: 'arc', cx, cy, r, startDeg, endDeg, style });
  }

  text(x, y, content, style = {}) {
    this.expandBounds(x, y);
    this.items.push({ kind: 'text', x, y, content: String(content), style });
  }

  /**
   * Linear engineering dimension with extension lines, arrows, and label.
   * offsetMm shifts the dimension line along the left-hand normal of (p1 -> p2).
   */
  dimension(x1, y1, x2, y2, offsetMm, label, style = {}) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return;

    const ux = dx / len;
    const uy = dy / len;
    // Left-hand normal
    const nx = -uy;
    const ny = ux;

    const p1x = x1 + nx * offsetMm;
    const p1y = y1 + ny * offsetMm;
    const p2x = x2 + nx * offsetMm;
    const p2y = y2 + ny * offsetMm;

    const color = style.color || '#0f62fe';
    const extSign = offsetMm >= 0 ? 1 : -1;
    const gap = 40 * extSign;
    const overshoot = 70 * extSign;

    // Extension lines
    this.line(x1 + nx * gap, y1 + ny * gap, p1x + nx * overshoot, p1y + ny * overshoot, {
      stroke: color,
      width: 0.7,
      opacity: 0.65
    });
    this.line(x2 + nx * gap, y2 + ny * gap, p2x + nx * overshoot, p2y + ny * overshoot, {
      stroke: color,
      width: 0.7,
      opacity: 0.65
    });

    // Dimension line
    this.line(p1x, p1y, p2x, p2y, {
      stroke: color,
      width: 1.0
    });

    // Arrowheads (open CAD ticks / triangles)
    const arrowLen = Math.min(85, len * 0.16);
    const arrowHalfW = arrowLen * 0.34;
    this.polygon(
      [
        [p1x, p1y],
        [p1x + ux * arrowLen + nx * arrowHalfW, p1y + uy * arrowLen + ny * arrowHalfW],
        [p1x + ux * arrowLen - nx * arrowHalfW, p1y + uy * arrowLen - ny * arrowHalfW]
      ],
      { fill: color, stroke: color, width: 0.4 }
    );
    this.polygon(
      [
        [p2x, p2y],
        [p2x - ux * arrowLen + nx * arrowHalfW, p2y - uy * arrowLen + ny * arrowHalfW],
        [p2x - ux * arrowLen - nx * arrowHalfW, p2y - uy * arrowLen - ny * arrowHalfW]
      ],
      { fill: color, stroke: color, width: 0.4 }
    );

    // Label midpoint slightly offset away from geometry
    const midX = (p1x + p2x) / 2 + nx * (95 * extSign);
    const midY = (p1y + p2y) / 2 + ny * (95 * extSign);
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    // Keep text upright
    let textAngle = angleDeg;
    if (textAngle > 90) textAngle -= 180;
    if (textAngle < -90) textAngle += 180;

    this.text(midX, midY, label, {
      color,
      size: style.fontSize || 11,
      align: 'center',
      baseline: 'middle',
      mono: true,
      bold: true,
      rotateDeg: textAngle
    });
  }
}
