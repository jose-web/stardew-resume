# Stardew Resume

A static Astro site that parses a Stardew Valley save file. The user uploads the save XML, or a default sample is loaded. The site lets you browse the save:

- Quests and social/friendship data.
- Item search.
- Ginger Island golden walnuts, Skull Cavern and Perfection progress.
- A tile-based visual map of any location, with chests, buildings and terrain.

## Stack & conventions

**Astro 7, static output, as a multi-page site.**
- Every page is pre-rendered HTML.
- Anything that depends on the save file is a **Svelte 5 island** mounted with `client:only="svelte"`. The save lives only in the browser's `sessionStorage`, so there is nothing to render on the server.
- Svelte components use runes (`$state`, `$derived`, `$props`) and snippets.

**Static by default.**
- Page frames, titles, nav, footer and any text that doesn't depend on the save stay in `.astro` files and ship no JavaScript.
- Only the data-driven part goes in an island.
- New UI follows the same split: static frame in Astro, data in an island.

**Styling.**
- Tailwind **3**, wired through PostCSS (`postcss.config.cjs`, `tailwind.config.cjs`). Don't add `@astrojs/tailwind`: it doesn't support Astro 7.
- Theme colors (`ink`, `paper`, `cork`, `sign`, `qi-*`, `cave-*`, ...) live in `tailwind.config.cjs`.
- House components (`corkboard`, `note`, `pin`, `panel`, `wood-btn`, `dark-btn`, `chip`, `bar`) live in `src/styles/global.css`. Reuse them instead of inventing new chrome.

**Package manager.** Use **bun** (`bun.lock` is the committed lockfile): `bun install`, `bun run dev`, `bun run build`, `bun run check` (runs `astro check`).

**Tests.** There are none yet. `bun run check` (types plus Svelte diagnostics) and `bun run build` are the gate.

## Folder layout

- `src/pages/[lang]/*.astro`: one page per section, generated for `es` and `en` through `getStaticPaths = langStaticPaths`.
  - `src/pages/index.astro` redirects to the stored language, or to `es`.
  - `404.astro` sends unknown URLs home.
- `src/layouts/Layout.astro`: `<head>`, the top bar, the hanging sign, nav and footer. It mounts the header islands.
- `src/islands/*.svelte`: root components hydrated by Astro. Each one receives `lang` and `messages` and calls `provideI18n()`.
- `src/components/*.svelte`: shared Svelte components used inside islands: `FarmMap`, `PopupStack`, `Hearts`.
- `src/lib/*`: plain TypeScript.
  - `save-game.ts`: loads and parses the save and queries it.
  - `progress.ts`: Perfection and Skull Cavern reports.
  - Data tables: `golden-walnut-data.ts`, `perfection-data.ts`, `item-names-es.ts`.
  - `paths.ts`: `asset()` and `pageUrl()`.
  - `popups.svelte.ts`: the popup stack state.
  - `pan-zoom.ts`: a Svelte action.
- `src/types/SaveGame.ts`: generated typings of the save JSON.
- `public/assets/*`: static files served as-is.
  - `locations/`: location background PNGs, 16 px per tile.
  - `{building,item,terrain,tree,floor,farm}/`: sprite sheets, named after the in-game type with spaces turned into underscores (see `spriteName()` in `save-game.ts`).
  - `data/gift-tastes.json`: fetched on demand.

## URLs and the base path

The site is deployed to GitHub Pages under `/stardew-resume/`: `base` in `astro.config.mjs`, with `trailingSlash: 'always'`.

- **Never hardcode `/assets/...` or page paths.** Use `asset('assets/item/Chest.png')` and `pageUrl(lang, 'social')` from `src/lib/paths.ts`.
- The map's location is data from the save, so it goes in the query string, not the path: `pageUrl(lang, 'map', { location, tileX, tileY })` produces `/es/map/?location=Greenhouse`.

## Save-game domain model (`src/lib/save-game.ts`)

**Loading.**
- `LoadSave.svelte` converts the uploaded XML to JSON with `xml2json`, stores it in `sessionStorage['saveGames']` and reloads the page.
- `getSave()` parses it once per page. Every island imports the same module instance, so it is parsed once, not once per island.
- **xml2json quirk:** a single child becomes an object, not an array, and an empty one becomes `""`. Always read repeated nodes through `toArray()`.

**Locations.**
- A save has many `GameLocation`s (Farm, FarmHouse, Greenhouse, Town, ...).
- `getLocationVisual(name)` turns one location into a `LocationVisual`: `buildings` / `items` / `terrains` / `chests`. Each is a `VisualEntity` with `tileX`, `tileY`, `width` (in tiles) and a `spriteType` (folder/file under `public/assets/`).

**Map placement.** `FarmMap.svelte` converts tile coordinates to `%`-based `top`/`left`/`width`/`height` against the canvas size in tiles, so the map scales with its container.

**Z-index rule.**
- Stacking must be `z-index = tileY`: lower on the map means a higher tileY, which renders in front.
- Set it with **`style:z-index={tileY}`, never a built class name** like `'z-' + tileY`.
- Why: Tailwind's JIT scanner only generates utilities for literal class tokens it finds in source files. A runtime-concatenated string is invisible to it, so no CSS is generated and stacking silently falls back to DOM order. This bit us once; don't reintroduce it.
- The same applies to any conditional class: write each full class string literally, e.g. `class={on ? 'bg-ink text-orange' : 'bg-paper text-ink'}`.

**Building entries.**
- Buildings whose type matches a real indoor location get an `entryLocation`, which makes them clickable in the map.
  - Greenhouse and FarmHouse go through `BUILDING_ENTRY_ALIASES`.
  - Animal houses use `building.indoors.uniqueName`.

## Popup map system

**State.** `src/lib/popups.svelte.ts` holds a `$state` stack of `{ type: 'location' }` or `{ type: 'chest' }` entries.

**Rendering.**
- `PopupStack.svelte` renders the stack as overlays, most recent on top.
- It is mounted by the islands that can open popups: `MapPage` and `OpenFarmMap`.
- Being a multi-page site, navigating away clears the stack naturally.

**Nesting.**
- `FarmMap.svelte` is used both for the full-page `/[lang]/map/` route and inside popups (`popupMode`).
- Clicking an enterable building or a chest calls `openLocation()` / `openChest()`, which pushes another popup. That's how "farm → Greenhouse → its chest" nests.

**Zoom.** Zoom and pan (the `use:panZoom` action) are **only active in popup mode**. The full-page map intentionally has no zoom controls.

## i18n

**Dictionaries.** `src/i18n/{es,en}.json`, namespaced by section (`HEADER.*`, `FARM_MAP.*`, ...). Keys use ngx-translate style `{{param}}` placeholders.

**Spanish.** Spanish is Spain Spanish (tú, not vos).

**Languages are routes.**
- Every page is built as `/es/...` and `/en/...`, with static text translated at build time via `translator(lang)` from `src/i18n/messages.ts`.
- The ES/EN links in the header switch to the same page in the other language.
- The choice is stored in `localStorage['lang']`, which the root redirect reads.

**Islands get only the strings they use.**
- Pass `messages={pickMessages(lang, 'SOCIAL', 'CHEST.CLOSE')}`: whole namespaces or single dotted keys.
- Inside Svelte, use `provideI18n(lang, messages)` in the island and `useI18n()` in child components.
- **Never import the JSON dictionaries from Svelte or `src/lib`.** It would ship both full dictionaries to the browser. Only `.astro` files import `messages.ts`.
- `translate.ts` is the dependency-free part shared by both sides.

## Deployment

`.github/workflows/gh-pages.yml` builds with bun on every push to `main`, then:
1. Copies the sample save `VILLADORITA_300816129` from the private `jose-web/primera-partida-stardew` repo into `dist/assets/`.
2. Publishes `dist/` to the `gh-pages` branch.

`DEFAULT_SAVE_URL` in `save-game.ts` points at that deployed copy.
