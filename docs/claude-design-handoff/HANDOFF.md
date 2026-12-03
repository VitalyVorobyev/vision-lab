# Vision Lab — UI Architecture Handoff

Design concept for the Vision Lab operator UI. Chosen direction: **1a "Command Console"**, completed across all four tabs. Open `Vision Lab IA.html` (standalone, works offline) to browse every screen; pan/zoom the canvas.

## What's in this package
- `Vision Lab IA.html` — self-contained design doc (all screens, offline).
- `Vision Lab IA.dc.html` — editable source (Design Component).
- `HANDOFF.md` — this spec.

## Screens (all direction 1a)
- **Canvas (1a)** — left tool rail + central live canvas + contextual inspector. Inspector shows **essentials only**; a prominent "Open full configuration →" routes deep params to the Algorithm config tab. Interactive: overlay layer toggles + Basic/Advanced + presets are live in the source.
- **Algorithm config (2a)** — comprehensive home for large configs: extensible tool tree, tiered param form (Basic/Advanced) with search + collapsible sections, presets with save/diff, validation/self-test.
- **Camera config (2b)** — device list + connection, format/resolution/fps/pixel-format, exposure/gain/gamma, ROI, live preview.
- **Logs & health (2c)** — health metric strip w/ sparklines, per-component status, filterable + followable log stream.

## Design tokens (map to `ui/src/styles/globals.css` `@theme`)
```
--color-app      #101317   app background
--color-canvas   #0d1116   viewport / inputs
--color-surface  #171b20   panels
--surf-s/h       #20262c / #28303a   controls, hover
--color-border   #2a3037
--text           #edf1f4   --muted #8e9aa5
--accent         #d7a936   (hover #e2b94c, text #f2cf67, on-accent #18130a)
--ok             #4fb286 / text #8ee0bb      --danger #c95d5d / text #ffcbcb
Fonts: Inter (UI), JetBrains Mono (numeric/mono values)
Panels: sharp 1px borders, 6px control radius, 9px panel radius
```

## Overlay-feature language (uniform, extensible)
One categorical hue per feature type, matched lightness/chroma. Shared treatment: thin stroke + dark halo + label chip. Every type has a visibility toggle in the canvas Overlays panel.
```
Keypoints / corners   #8ee0bb   Bounding box   #e2b94c
Polygon / contour     #58cdd6   Ellipse        #c19be6
Grid / calib target   #62d1bf   Mask / heatmap #e58fb8
Labels                #edf1f4
```
**Adding a feature type:** extend the palette above + add a row to the layer list + a render branch. Each detection carries `{ type, geometry, confidence, label }` so the overlay renderer is uniform across classical and deep-learning tools.

## Information architecture
- **Left rail = tool families** (hard-coded for tight integration, per your call): Corners · Circles · Calibration targets · Pattern matching · **+Add** registration slot for future tools.
- **Config split:** main-view inspector = run-time essentials + presets; Algorithm config tab = full parameter schema (Basic/Advanced tiers, per-algorithm sections). Large configs live in the tab, never crowd the canvas.
- **Tabs:** Canvas · Algorithm config · Camera config · Logs & health. Persistent top-right health strip (Camera/Vision/Recorder/Resyncs).

## Domain mapping (from `ui/src/domain`)
- Camera tab ↔ `CameraState`, `FrameMeta`, `PixelFormat` (Gray8/Rgb8).
- Detections ↔ `Detection` / `RectF32` / `PointF32` (extend geometry union for polygon/ellipse/grid/mask).
- Logs & health ↔ `SystemState` component statuses + metrics stream.
- Backends: Tauri (desktop) / Rust (web) — UI is transport-agnostic.
