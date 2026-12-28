# Owl Trackers (Neckbe) — 1.5.0
System-agnostic token trackers for Owlbear Rodeo, forked from [SeamusFinlayson/owl-trackers](https://github.com/SeamusFinlayson/owl-trackers).

**Обновление на русском:** [UPDATE_RU.md](UPDATE_RU.md).

## Installation / update
Use the existing installation URL: https://neckbe.github.io/owl-trackers/manifest.json

The root of this repository is the ready-to-serve static site. For GitHub Pages deployed from the main branch and root directory, commit the supplied files at the repository root and wait for Pages to finish deploying. Do not change the manifest URL or metadata namespace. Refresh the Owlbear room. No install or build step is needed.

## Features
- Compact Stats and Magic tabs, expanded editor, Russian / English UI and Owlbear light/dark theme.
- Number, current/max, counter and checkbox trackers. Inline arithmetic, quick +/- buttons, Shift for steps of 5, colors, map visibility, ordering, scene templates and JSON backup/merge.
- Dedicated legacy-compatible spell-slot and Pact Magic cards, manual limits, optional full-caster presets, separate spell-point pool, per-level costs, short/long rest and single-action conditional undo.
- Existing item and scene metadata is retained and edits merge only into the targeted records. New points use a separate metadata key. Unknown legacy records are preserved on writes, not normalized on load.

## Development
Node 18+ is optional for local checks. The production implementation is native ES modules and CSS; no external runtime dependencies are newly required.
- `npm run dev`: local static preview (open the printed demo URL; demo data is isolated).
- `npm test`: model and SDK-message integration tests.
- `npm run build`: copy the working site to `dist/`.
- Optional real browser test: install Playwright locally and its Chromium browser; then use `npm run test:browser` (`CHROMIUM_PATH` can specify an installed executable).

The current editable UI is in `src/ui/`. The prior TS/React sources, the original package manifest / lockfile under `docs/`, and historic built assets are kept for reference and cached-client compatibility. The existing Owlbear SDK and map overlay bundle are reused locally; the active background has its embed size/URLs updated. See [docs/legacy-readme.md](docs/legacy-readme.md) for the original documentation. The root `deploy.yml` is an optional GitHub Actions workflow template, not required for branch-root GitHub Pages.

## Credits and license
Original Owl Trackers copyright (C) 2024 Seamus Finlayson; fork by Neckbe. GNU GPLv3 as declared by the original project.
The logo uses “Owl Origami” by Lima Studios, from SVG Repo, licensed CC BY 4.0. Original attribution and project documentation are retained in `docs/legacy-readme.md`.
