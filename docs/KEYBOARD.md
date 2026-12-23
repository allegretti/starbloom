# Keyboard Shortcuts — StarBloom

Global shortcuts work whenever focus is **not** inside an input, textarea or
select. `Esc` closes the active overlay or deselects the current node.

## Camera & view

| Key       | Action                                |
| --------- | ------------------------------------- |
| `F`       | Fit screen (re-frame the whole starbloom) |
| `+` / `=` | Zoom in (one step)                    |
| `-` / `_` | Zoom out (one step)                   |
| `2`       | Switch to 2D view (D3 SVG on Home; 3D-only on Timeline and Video Studio) |
| `3`       | Switch to 3D perspective view        |
| `M`       | Toggle the radar minimap (timeline) or the 2D navigator |
| `A`       | Toggle the architecture mesh overlay  |
| `Esc`     | Deselect the current node             |

## Panels & overlays

| Key             | Action                                                          |
| --------------- | --------------------------------------------------------------- |
| `⌘K` / `Ctrl+K` | Open the Spotlight search (command palette)                     |
| `⌘,` / `Ctrl+,` | Toggle Settings (open or return to previous page)               |
| `P`             | Toggle the presentation tour (orbital fly-through, 3D mode only) |
| `Space`         | Pause / resume presentation tour (or play / pause on `/timeline`) |
| `I`             | Toggle diff isolation (only when a diff with changes is loaded) |
| `H`             | Toggle the commit history list (Timeline route only)            |
| `?`             | Open / close the keyboard shortcuts modal                       |
| `Esc`           | Close the active modal / overlay / inspector / dropdown, or return from `/settings` and `/diagnostics` |

## Capture

Video export lives on the `/video` page; it has no shortcut in the status bar.

## Mouse / trackpad

| Gesture           | Action                                      |
| ----------------- | ------------------------------------------- |
| Drag              | Rotate the camera (3D) / pan (2D)           |
| Scroll            | Smooth zoom in/out                          |
| Shift + drag      | Pan                                         |
| Click a node      | Select it; open the inspector or file panel |
| Click empty space | Deselect                                    |

## Inside the Spotlight (`⌘K`)

| Key                 | Action                          |
| ------------------- | ------------------------------- |
| `↑` / `↓`           | Move through results            |
| `Enter`             | Focus the selected result in 3D |
| `Tab` / `Shift+Tab` | Cycle result categories         |
| `Esc`               | Close the palette               |

> Shortcuts are defined in `src/components/dom/StatusBar/useStatusBarShortcuts.ts`,
> `src/components/dom/AppHeader.tsx`, `src/components/dom/SpotlightSearch.tsx`,
> `src/components/dom/DiffSelector.tsx`, `src/components/dom/PresentationHud/PresentationHud.tsx`,
> `src/components/dom/Timeline/TimelineSlider.tsx`, `src/components/dom/VideoStudio/StageOverlayEditor.tsx`,
> `src/components/dom/KeyboardShortcutsModal.tsx`, `src/pages/video.tsx`,
> `src/components/canvas/useTreeSelection.ts`, and page handlers (`settings.tsx`, `diagnostics.tsx`, `timeline.tsx`).
> If you add one, update this file.

## During Presentation Tour (`P`)

| Key     | Action                    |
| ------- | ------------------------- |
| `Space` | Pause / resume tour       |
| `←` / `→` | Previous / next waypoint |
| `Esc`   | Stop presentation tour    |

## Timeline (`/timeline`)

These shortcuts work anywhere on `/timeline` when focus is outside inputs/controls:

| Key           | Action                                                              |
| ------------- | ------------------------------------------------------------------- |
| `Space`       | Play / pause timeline replay                                        |
| `H`           | Toggle commit history drawer                                        |
| `←` / `→`     | Step one commit                                                     |
| `Home` / `End`| Jump to the first / last commit (or `0:00` / end in Time mode)      |
| `Enter` / `Esc` | Commit / cancel elapsed or remaining timecode inputs (Time mode)  |

## Video Studio (`/video`)

| Key                  | Action                                                                   |
| -------------------- | ------------------------------------------------------------------------ |
| `⌘Z` / `Ctrl+Z`               | Undo last stage edit                                                     |
| `⌘⇧Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Redo last undone stage edit                                          |
| `Backspace` / `Delete` | Delete selected overlay or hide selected Stage HUD (when stage unlocked) |
| `Esc`                | Exit inline text editing on an overlay, or close open toolbar popovers   |
| `Enter`              | Commit font size / opacity numeric inputs                                |
