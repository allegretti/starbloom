# Keyboard Shortcuts — Node Grove

Global shortcuts work whenever focus is **not** inside an input, textarea or
select. `Esc` closes the active overlay or deselects the current node.

## Camera & view

| Key       | Action                                |
| --------- | ------------------------------------- |
| `F`       | Fit screen (re-frame the whole grove) |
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
| `P`             | Toggle the presentation tour (orbital fly-through)              |
| `T`             | Toggle the Time Machine dock (historical commits)               |
| `U`             | Open Diagnostics (Security tab) or return to grove              |
| `Q`             | Open Diagnostics (Code Quality tab) or return to grove          |
| `I`             | Toggle diff isolation (only when a diff with changes is loaded) |
| `H`             | Toggle the commit history list (Timeline route only)            |
| `Esc`           | Close the active modal / overlay / dropdown                     |

## Capture & export

| Key | Action                                                   |
| --- | -------------------------------------------------------- |
| `S` | Take a 4K screenshot (copy to clipboard when supported)  |
| `V` | Open the video export modal, or stop an active recording |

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
