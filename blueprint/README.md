# WallSpec — Climbing Wall Blueprint & BOM Utility

A minimal, Carbon-inspired engineering utility for generating climbing wall fabrication blueprints, side-elevation overhang/winch/locking geometry, plywood & T-nut drilling layouts, and an editable INR bill of materials with vector PDF export.

## Architecture

- `src/engine/constants.js` — Wall presets (S/M/L), pipe section profiles, angle presets, and default INR rates.
- `src/engine/calculator.js` — Unified calculation engine shared across Modular and Fixed Perimeter frames, plywood nesting, T-nut drilling grid, angle/winch/locking geometry, BOM, and frame comparison.
- `src/engine/validator.js` — Automated validation of dimensions, panel boundaries, drilling coordinates, and material totals.
- `src/drawings/primitives.js` & `src/drawings/views.js` — Shared vector drawing IR for Front, Rear, Side, Panel Layout, and Drilling Grid views.
- `src/drawings/svg-renderer.js` — Interactive SVG renderer with zoom, pan, and fit-to-screen.
- `src/drawings/pdf-exporter.js` — Zero-dependency pure-JS PDF 1.4 vector generator outputting multi-page drawings, schedules, and BOM.
- `src/ui/` — Three-stage UI (`Configure` → `Blueprint` → `Materials`).

## Running Locally

Start a static HTTP server in this directory (ES modules require HTTP rather than `file://`):

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080/` in your browser.
Run automated verification checks at `http://localhost:8080/tests.html`.

> **Disclaimer:** Calculations, drawings, and material quantities are based on preliminary geometry and user-entered unit rates. Always obtain qualified structural engineering sign-off before fabrication or installation.
