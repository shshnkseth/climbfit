# purple-print — ClimbFit Blueprint & BOM Utility

A minimal, engineering utility under `/purple-print` for generating climbing wall fabrication blueprints, side-elevation overhang/winch/locking geometry, plywood & T-nut drilling layouts, LED wiring topologies, and an editable INR bill of materials with vector PDF & PNG export.

## Architecture

- `src/engine/constants.js` — Wall presets (S/M/L), pipe section profiles, angle presets, 6.8" LED hole pitch, and default INR rates.
- `src/engine/calculator.js` — Unified calculation engine shared across Modular (`20×40×2 RHS`) and Fixed (`8×12 ft` full-height `20×40×2 RHS` bays with 20 mm inset, 45° mitered corners, and bolted vertical center seams) frames, kicker panels, plywood nesting, T-nut drilling & LED wiring grid, angle/winch/locking geometry, BOM, and frame comparison.
- `src/engine/validator.js` — Automated validation of dimensions, panel boundaries, drilling coordinates, and material totals.
- `src/drawings/primitives.js` & `src/drawings/views.js` — Shared vector drawing IR for Front, Rear, Side, Panel layout, Drilling grid, and LED config views.
- `src/drawings/svg-renderer.js` — Interactive SVG renderer with zoom, pan, fit-to-screen, and 2× PNG raster export.
- `src/drawings/pdf-exporter.js` — Zero-dependency pure-JS PDF 1.4 vector generator outputting multi-page packs or single-tab PDFs.
- `src/ui/` — Side-by-side configuration sidebar and live 7-tab workspace (`Front`, `Rear`, `Side`, `Panel layout`, `Drilling grid`, `LED config`, `Materials`).

## Running Locally

Start a static HTTP server in this directory (ES modules require HTTP rather than `file://`):

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080/` in your browser.
Run automated verification checks at `http://localhost:8080/tests.html`.

> **Disclaimer:** Calculations, drawings, and material quantities are based on preliminary geometry and user-entered unit rates. Always obtain qualified structural engineering sign-off before fabrication or installation.
