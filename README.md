# Owl Trackers (Neckbe) — 1.6.4
System-agnostic token trackers for Owlbear Rodeo, forked from [SeamusFinlayson/owl-trackers](https://github.com/SeamusFinlayson/owl-trackers).

**Инструкция на русском:** [UPDATE_RU.md](UPDATE_RU.md).

## Installation / update
Use the existing installation URL: https://neckbe.github.io/owl-trackers/manifest.json

The repository root is ready to serve on GitHub Pages. Upload the contents of the update archive over the existing main branch and wait for Pages to deploy. Keep the existing manifest URL and metadata namespace. Refresh the Owlbear room. No install or build step is required.

## 1.6.4
- Optional per-resource “Hide maximum” setting: only the current value is shown in gameplay and on the token. The true maximum remains editable inside that tracker’s settings; all progress, percentage math, overflow and rest rules use the original maximum. Existing resources show both numbers unless explicitly opted in.
- Selected Relic styling: 26 individually drawn resource plate silhouettes, gold engraved rims and small end ornaments. The same selected appearance is displayed behind the editable values in the gameplay/editor menus; the overall UI theme is unchanged.
- Separate per-tracker outline color defaults to muted antique gold (#a18b64). The color picker and reset appear in the tracker settings. Existing tracker values, old icon IDs, and other metadata are untouched.
- Separate per-token map scaling for badges and resource bars (50–200%, 100% default, individually resettable). The plate, texture, outline, number and row spacing scale together; tracker data and the gameplay menu are not resized.
- Personal menu width: 240–600 px, numeric entry, slider, +/- and auto. Auto preserves the native hover submenu. A custom width now opens a named SDK popover when the hover iframe becomes visibly exposed (browser visibility observer; pointer entry fallback), without having to click Open. Width is synchronized through the current player’s metadata with local storage fallback. Owlbear's SDK cannot resize the host embed itself; the wider panel is a separate popover near the selected token, capped to the viewport.
- Name-free compact appearance gallery, with accessible names and selection state.
- Original retro-RPG pixel-art textures for all 26 silhouettes: engraved metal, stitched leather, cut gems, glass glints, enamel, bone and magic details. The 52 neutral-alpha sprites are small local PNGs (<50 KB total), so the current color shows through. They stay underneath the original-size text and only appear in the filled part of a resource; zero maximum stays black.
- The 26 selected silhouettes now have subtle material textures (metal, glass, gemstone, leather, enamel, bone and organic/arcane details). The small clipped vector facets are tinted from the chosen color, stay beneath the unchanged value, and follow resource fill/overflow. Default plates remain plain; an empty/zero-max bar stays black. No network resources or bitmap downloads.
- Correct map order: top-to-bottom, left-to-right within consecutive badge rows. The block stays anchored at the selected token edge.
- Optional appearance: 26 solid thematic plate silhouettes for every map-visible tracker type. Numeric labels retain their original size and position; resource plates have full themed outlines. No third-party texture assets.
- Resources fill a second time in a contrasting accent for values above max (e.g. 65/52: 25% of the plate). A zero or negative maximum produces a black empty plate even when current is positive. Both gameplay meter and map use the same fill calculation.
- Per-token vertical offset (±5% grid cell steps, direct numeric entry, reset), added to the existing room offset. Stored separately; no existing stats are rewritten.
- All new generic numeric trackers enable map display and inline math; new checkboxes enable map display. Existing explicit opt-outs are preserved.
- Resource cards receive compact ± step buttons, including Shift-click ±5, alongside the existing counters. Percent math: signed values apply a delta, bare percentages set a value; resource current uses max as the baseline, and other numbers use the magnitude of the current field. Fractional results are allowed; input supports comma decimals and typographic minus.
- Drag the title/grip to reorder, or focus it and use Up/Down. Generic trackers can move between main and secondary zones; spell cards can reorder within their column. The map uses the same primary/secondary sequence top-to-bottom, packing sequential badges between resource bars.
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
HOTFIX fits in one GitHub web upload over 1.5.3 or later. A fresh universal UPDATE contains 153 files; use the two numbered update archives (textures first, core second) for the GitHub 100-file browser limit. The development archive includes the fixtures; they are not needed for the extension. Node 18+ is optional for local checks. Production uses native ES modules and CSS, and the same bundled Owlbear SDK and map overlay renderer.
- `npm run dev`: local static preview, open the printed demo URL.
- `npm test`: model, actual SDK bridge with a simulated DOM, delayed repeat-click tests, room/scene/editor and standalone demo checks.
- `npm run build`: copy static files to `dist/`.
- `node scripts/preview-offline.mjs`: single-file offline interactive demo with fake data only.
- Optional browser test: install Playwright separately and its Chromium browser; `npm run test:browser` (`CHROMIUM_PATH` may specify an installed executable).

Current editable modules: `src/ui-1.6.4/`. Earlier UI releases, TS/React sources, previous dependencies and historic assets remain in the original repository as reference / cached-client compatibility. The root `deploy.yml` is an optional GitHub Actions workflow template, not required for branch-root GitHub Pages.

Rules reference (2014): [D&D Basic Rules – Adventuring / Resting](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/adventuring).

## Credits and license
Condition Markers: [Keegan Bergman](https://github.com/kgbergman/conditionmarkers), Apache-2.0; artwork credit /u/JinxShadow. See [NOTICE](src/conditions/NOTICE.md) and [license](src/conditions/LICENSE-APACHE-2.0).

Original Owl Trackers copyright (C) 2024 Seamus Finlayson; fork by Neckbe. GNU GPLv3 as declared by the original project.
The logo uses “Owl Origami” by Lima Studios, from SVG Repo, licensed CC BY 4.0. Original attribution and documentation in `docs/legacy-readme.md`.
