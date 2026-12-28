# Owl Trackers (Neckbe) — 1.5.5
System-agnostic token trackers for Owlbear Rodeo, forked from [SeamusFinlayson/owl-trackers](https://github.com/SeamusFinlayson/owl-trackers).

**Инструкция на русском:** [UPDATE_RU.md](UPDATE_RU.md).

## Installation / update
Use the existing installation URL: https://neckbe.github.io/owl-trackers/manifest.json

The repository root is ready to serve on GitHub Pages. Upload the contents of the update archive over the existing main branch and wait for Pages to deploy. Keep the existing manifest URL and metadata namespace. Refresh the Owlbear room. No install or build step is required.

## 1.5.5
- All new generic numeric trackers enable map display and inline math; new checkboxes enable map display. Existing explicit opt-outs are preserved.
- Resource cards receive compact ± step buttons, including Shift-click ±5, alongside the existing counters. Percent math: signed values apply a delta, bare percentages set a value; resource current uses max as the baseline, and other numbers use the magnitude of the current field. Fractional results are allowed; input supports comma decimals and typographic minus.
- Drag the title/grip to reorder, or focus it and use Up/Down. Generic trackers can move between main and secondary zones; spell cards can reorder within their column. The map uses the same primary/secondary sequence from the selected token edge, packing sequential badges between resource bars.
- Secondary trackers are opt-in per existing tracker. Configure in the editor or drag into the visible drop zone; collapse the lower section independently for each token, without modifying its tracker data.
- Map redraws are serialized and clear only cached, extension-owned local overlays after the initial compatibility cleanup. Deleted/changed tokens do not leave old badges behind.
- Restored the **native hover embed**, with the original GM and player menu IDs. The documented host API supplies a fixed embed height (430px) and does not expose live resize for this kind of menu. The normal gameplay layout is condensed and uses the full width for Hit Dice; the magic column exists only with actual slots. A measured-overflow ↗ button opens the optional, dynamically fitted larger popover when needed. A genuine host limitation is not worked around with unsupported iframe access.
- Spell level pips never wrap at normal compact widths. Full labels can wrap to two lines, and solid/hollow spells and tile values remain readable in both themes even with very dark or light custom colours. All quick controls preserve their existing actions.
- A separate **Состояния / Conditions** entry next to Owl Trackers opens 62 original Condition Markers. Select a marker to attach it to the token, select again or use its active chip to remove it. Search Russian and English, page through 16 icons, apply to multiple selected tokens. No remote marker host or additional plugin required.
- Existing recognized Condition Markers use their original metadata tag and exact names, so they are not duplicated by this integration; the tracker metadata and unrelated attachments are left untouched. If the original extension is also installed, disable its duplicate UI after verifying the markers in the new menu.
- Unified gameplay view: stats / Hit Dice on the left and spell slots on the right, but **only when at least one actual spell slot is configured**. Noncasters use the full width. No magic tab, no duplicated spell-point system.
- Each generic tracker has independent opt-in short/long rest rules: fill a resource to its max, set a specific number, add/subtract an amount, or set/clear a checkbox. Unconfigured trackers are not changed by rests.
- Dedicated Hit Dice: configurable d6/d8/d10/d12 pools, Constitution modifier, one-click roll and spend, manual spend/restore, optional explicitly linked HP tracker. Long rest recovers half the total maximum (minimum one when dice are spent, D&D 2014); allocation is user-selectable when multiple die types compete for the recovery budget.
- Ordinary spell slots restore on long rest, Pact Magic on short or long rest. Rest changes are one targeted metadata operation and can be undone.
- Preserved responsive keyed controls and immediate optimistic updates with batched, verified SDK writes from 1.5.1. Unknown metadata, legacy spell points, and existing tracker IDs are preserved and never cleared during update. Spell points are not displayed, configured or spent in the new UI.

## Development
The one-upload UPDATE archive omits unchanged original files and test fixtures to stay within GitHub’s 100-file browser limit. The development archive includes the fixtures; they are not needed for the extension. Node 18+ is optional for local checks. Production uses native ES modules and CSS, and the same bundled Owlbear SDK and map overlay renderer.
- `npm run dev`: local static preview, open the printed demo URL.
- `npm test`: model, actual SDK bridge with a simulated DOM, delayed repeat-click tests, room/scene/editor and standalone demo checks.
- `npm run build`: copy static files to `dist/`.
- `node scripts/preview-offline.mjs`: single-file offline interactive demo with fake data only.
- Optional browser test: install Playwright separately and its Chromium browser; `npm run test:browser` (`CHROMIUM_PATH` may specify an installed executable).

Current editable modules: `src/ui-1.5.5/`. Earlier UI releases, TS/React sources, previous dependencies and historic assets remain in the original repository as reference / cached-client compatibility. The root `deploy.yml` is an optional GitHub Actions workflow template, not required for branch-root GitHub Pages.

Rules reference (2014): [D&D Basic Rules – Adventuring / Resting](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/adventuring).

## Credits and license
Condition Markers: [Keegan Bergman](https://github.com/kgbergman/conditionmarkers), Apache-2.0; artwork credit /u/JinxShadow. See [NOTICE](src/conditions/NOTICE.md) and [license](src/conditions/LICENSE-APACHE-2.0).

Original Owl Trackers copyright (C) 2024 Seamus Finlayson; fork by Neckbe. GNU GPLv3 as declared by the original project.
The logo uses “Owl Origami” by Lima Studios, from SVG Repo, licensed CC BY 4.0. Original attribution and documentation in `docs/legacy-readme.md`.
