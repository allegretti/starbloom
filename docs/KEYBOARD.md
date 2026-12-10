# Keyboard Shortcuts — StarBloom

Global shortcuts work whenever focus is **not** inside an input, textarea or
select. `Esc` closes the active overlay or deselects the current node.

## Camera & view

| Key       | Action                                |
| --------- | ------------------------------------- |
| `F`       | Fit screen (re-frame the whole starbloom) |
| `+` / `=` | Zoom in (one step)                    |
| `-` / `_` | Zoom out (one step)                   |
| `2`       | Switch to 2D orthographic view        |
| `3`       | Switch to 3D perspective view        |
| `M`       | Toggle the radar minimap (timeline) or the 2D navigator |
| `A`       | Toggle the architecture mesh overlay  |
| `Esc`     | Deselect the current node             |

## Panels & overlays

| Key             | Action                                                          |
| --------------- | --------------------------------------------------------------- |
| `⌘K` / `Ctrl+K` | Open the Spotlight search (command palette)                     |
| `⌘,` / `Ctrl+,` | Open Settings                                                   |
| `P`             | Toggle the presentation tour (orbital fly-through)              |
| `Space`         | Pause / resume presentation tour (or play / pause on `/timeline`) |
| `I`             | Toggle diff isolation (only when a diff with changes is loaded) |
| `H`             | Toggle the commit history list (Timeline route only)            |
| `Esc`           | Close the active modal / overlay / dropdown                     |

## Capture

| Key | Action                                                  |
| --- | ------------------------------------------------------- |
| `S` | Take a screenshot, using the resolution and output picked in Settings → General (or the gear next to the Screenshot button) |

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

> Shortcuts are defined in `src/components/dom/StatusBar.tsx`,
> `src/components/dom/SpotlightSearch.tsx` and `src/components/dom/DiffSelector.tsx`.
> If you add one, update this file.

## Inside the timeline slider

| Key           | Action                    |
| ------------- | ------------------------- |
| `←` / `→`     | Step one commit           |
| `Home` / `End`| Jump to the first / last  |
