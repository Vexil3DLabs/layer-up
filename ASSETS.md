# ASSETS.md — art, sound and font sources and licences

Every asset in the game, where it came from and its licence. Update this whenever an asset is added or replaced.

## Art
| Asset | Where | Source | Licence |
|---|---|---|---|
| Bedroom (wall, floor, window, sky, moon, stars, curtains, clock, poster, bed, rug, desks) | `src/render/bedroom.ts` | Drawn in code (PixiJS Graphics) for this project | Original, owned by Vexil 3D Labs |
| Printers (Nib, Nib Plus), spools, parts (keychain, organiser), spaghetti, unboxing box | `src/render/assets.ts`, `src/render/PrinterView.ts` | Drawn in code for this project | Original |
| 3D bedroom, desks, bed, lamp, plant, printers, parts, spaghetti, box, coins (trial) | `src/render3d/` | Built in code from simple 3D shapes (Three.js); floor, rug and poster textures painted in code | Original |
| Coins, smoke, confetti, "+$" text | `src/render/effects.ts` | Drawn in code for this project | Original |
| Tab bar icons, printer icon in the Shop | `src/ui/components/TabBar.tsx`, `PrinterIcon.tsx` | Hand-written SVG paths for this project | Original |
| Emoji in the UI (🌙 ✅ ❌ ⏳ ▶) | UI text | The phone's own system emoji font | Rendered by the device; nothing bundled |

All art is a placeholder until final art replaces entries in the asset manifest (Milestone 5).

## Fonts
| Font | Licence |
|---|---|
| System UI font (`system-ui`, San Francisco on iPhone, Roboto on Android, Segoe UI on Windows) | Provided by the device; no font file is bundled |

## Sound and music
None yet.

## Third-party code (not assets, listed for completeness)
React, React DOM, Zustand, PixiJS and Three.js are all MIT-licensed npm packages.
