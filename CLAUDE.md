# Stardew Resume

A static Astro site that parses a Stardew Valley save file. The user uploads the save XML, or a default sample is loaded. The site lets you browse the save:

- Quests and social/friendship data.
- The farmer profile: skills, backpack, pet, power books and what is still missing.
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
- `[hidden] { display: none !important }` in `global.css`: without it, a display utility (`inline-flex`, `flex`...) beats Tailwind's base rule and a `hidden` element still shows. That happened to the install button, the GitHub star count and the load error box.
- Everything is pixel art: `html { image-rendering: pixelated }` in `global.css` (inherited by every image and background-image sprite). Don't override it with smooth scaling.
- Tailwind **3**, wired through PostCSS (`postcss.config.cjs`, `tailwind.config.cjs`). Don't add `@astrojs/tailwind`: it doesn't support Astro 7.
- Theme colors (`ink`, `paper`, `cork`, `sign`, `qi-*`, `cave-*`, ...) live in `tailwind.config.cjs`.
- House components (`corkboard`, `note`, `pin`, `panel`, `menu-board` + `menu-link` (the nav sign), `dark-btn`, `chip`, `bar`) live in `src/styles/global.css`. Reuse them instead of inventing new chrome.

**Package manager.** Use **bun** (`bun.lock` is the committed lockfile): `bun install`, `bun run dev`, `bun run build`, `bun run check` (runs `astro check`).

**Tests.** There are none yet. `bun run check` (types plus Svelte diagnostics) and `bun run build` are the gate.

## Folder layout

- `src/pages/[lang]/*.astro`: one page per section, generated for `es` and `en` through `getStaticPaths = langStaticPaths`.
  - `src/pages/index.astro` redirects to the stored language, or to `es`.
  - `404.astro` sends unknown URLs home.
- `src/layouts/Layout.astro`: `<head>`, the top bar, the hanging sign, nav, the upload dropzone and the footer. All of it is static (see "Header without islands" below), except the Junimo chat island in the bottom-right corner (see "Ask the Junimo"). The footer ends with the notice that this is an unofficial fan project and that Stardew Valley belongs to ConcernedApe (`FOOTER.DISCLAIMER`).
- `src/islands/*.svelte`: root components hydrated by Astro (`JunimoChat.svelte` is mounted by the layout on every page, see "Ask the Junimo"). Each one receives `lang` and `messages` and calls `provideI18n()`.
- `src/components/*.svelte`: shared Svelte components used inside islands: `FarmMap`, `PopupStack`, `Hearts`.
- `src/lib/*`: plain TypeScript.
  - `save-game.ts`: loads and parses the save and queries it.
  - `progress.ts`: Perfection and Skull Cavern reports. It also exports the readers (`readStat`, `readCountMap`, ...) shared with `farmer.ts`.
  - `farmer.ts`: the farmer page report and `getAlmanac()`.
  - `farmer-sprite.ts`: the farmer preview (see "Farmer page extras").
  - `map-export.ts`: «Guardar como imagen» on the map page.
  - Data tables: `golden-walnut-data.ts`, `perfection-data.ts`, `item-names-es.ts`, `farmer-data.ts`.
  - `item-names-es.ts` is **generated** with the official Spanish names (~1,900) by `node scripts/make-item-names.mjs <Stardew Valley folder>`. It reads each item's `[LocalizedText ...]` token from the game data and resolves it in `Strings/*.es-ES`. Don't edit it by hand.
  - `gift-taste-names.ts`: `giftTasteLabel()` translates the gift-taste entries. Items get their official name. Categories such as `All Fish (except Carp & Snail)` become «Todos los peces (excepto carpa y caracol)», with the right gender. A new category goes in `CATEGORIES_ES`.
  - `farmer-data.ts` is **generated**: don't edit it by hand. Run `node scripts/make-farmer-data.mjs <unpacked stardew-valley-data package>`. It writes the recipes, fish, power books and museum lists, and packs the pet portraits into `atlas/pets.png` (+ `src/lib/pet-sheet.ts`; key `<Dog|Cat>_<breed 0-4>`). Power book icons come from the item atlas, by name.
  - `paths.ts`: `asset()` and `pageUrl()`.
  - `popups.svelte.ts`: the popup stack state.
  - `pan-zoom.ts`: the map viewer action (see "Popup map system").
- `src/types/SaveGame.ts`: generated typings of the save JSON.
- `public/assets/*`: static files served as-is.
  - `locations/`: every map's background as lossless WebP, 16 px per tile. Outdoor maps (the 8 farm types, Town, Beach...) come once per season: `Town_fall.webp`. They are drawn from the game's own maps by `node scripts/make-map-images.mjs <Stardew Valley folder>`, which reads the `.tbin` maps and tilesheets in `Content/` with `@xnb-js` and encodes with `sharp`. That script needs a local install of the game, so the images are committed, not built in CI.
    - `locationBackgroundUrl(name)` in `save-game.ts` picks the file. It resolves the farm type from `whichFarm`, the house from its upgrade level, the Community Center from the Joja/completion mail, animal buildings from their `buildingType`, `Cellar2..8` → `Cellar`, and the island names through `LOCATION_MAPS`.
    - With a background, `FarmMap` sizes the canvas from the image and leaves the outside black. Without one, it falls back to the schematic floor.
    - **What you've unlocked** (the beach bridge, the quarry bridge, the refurbished Community Center, the theater, Pam's house, the raccoon's stump, the island farmhouse, the resort...). These changes are not in the `.tbin` files: each location's `MakeMapModifications` applies them in code, with map patches (`ApplyMapOverride`) or tile by tile (`setMapTile`, `removeTile`). `node scripts/make-map-patches.mjs <Stardew Valley folder>` repeats those operations (the `PATCHES` table, taken from the game's code) on the base map and finds the tiles that change. It draws only those pieces, one sheet per map and season, into `locations/patches/`, and generates `src/lib/map-patches.ts` (don't edit it by hand).
      - `MAP_PATCH_RULES` in `save-game.ts` says when the save has each change: mail, `worldStateIDs`, events seen, days played, or the location's own fields (`bridgeFixed`, `farmhouseRestored`...). They are listed in the order the game applies them. `LocationVisual.patches` carries the active ones; `FarmMap` and `map-export.ts` paint them over the background.
      - **`FarmMap` doesn't lay the pieces as separate elements.** `composeBackground()` (`src/lib/map-compose.ts`) paints them onto a canvas copy of the background, plus a transparent image of the same size with their front layers (z 8000), and the map shows those object URLs. Chromium snaps each image to whole pixels before the viewer's zoom transform, so a loose piece drifted a few pixels from the background when zoomed in (the beach bridge sat higher than its ends). The loose pieces are only shown while the composition loads.
      - `ApplyMapOverride` works like this, tile by tile: the patch layers before the first one with a tile there are left alone; from that one on, each layer becomes what the patch has, or empty if it has nothing.
      - A piece with `Front`/`AlwaysFront` tiles also gets those layers alone (the 7th and 8th numbers of its entry, `MapPatch.front`). The game paints them over everything, so `FarmMap` (z 8000) and `map-export.ts` (after the entities) draw them on top: the island farmhouse roof covers the bushes behind it.
      - A `PATCHES` entry can also just lift part of the base map above the loose sprites: `rects` fixes its pieces and `frontLayers` the layers of their front part. `BoatTunnel`'s `ticket-machine` puts the ticket machine (Buildings + Front, 4 × 8-9) over Willy's boat.
      - Exits: the doors a patch adds or removes (its `Action`/`TouchAction` tiles, compared with the map before) go to `MAP_PATCHES[map].exits`, plus the ones the game handles in code (`exits` in `PATCHES`: the Joja door closes after the event and leads to `AbandonedJojaMart` once cracked open). `locationExits()` applies them for the active patches. `actionTarget()` lives in `scripts/lib/tbin.mjs`, shared with `make-map-warps.mjs`.
      - The same script writes `building/Greenhouse_Broken.png`. The greenhouse stays in ruins until the farm has `greenhouseUnlocked`.
      - Both scripts draw through `scripts/lib/map-render.mjs`.
  - **Sprite sheets first.** Whatever is shown many at a time is packed into one image and cut with CSS background percentages, so a page makes one request instead of dozens: item icons (`atlas/items.png`, `furniture.png`, `extra.png`), NPC faces (`atlas/npc.png`), grass tufts (`terrain/grass.png`), trees (`atlas/trees.png`), pets (`atlas/pets.png`), the crop sheet and the furniture sheets. Only buildings, the tilled soil, the chest UI pieces and the location backgrounds stay loose. Sheets of loose sprites (trees, pets) are packed by `scripts/lib/pack-sheet.mjs`, which writes the PNG and a `SpriteSheet` table (`src/lib/sprite-sheet.ts`, cut with `sheetSprite()`); the item and NPC sheets have their own scripts. Each generated sheet leaves a gap of transparent pixels around each sprite so the neighbour never bleeds in when scaled. After running a sprite script, run `node scripts/optimize-pngs.mjs --write`: it recompresses every PNG in `public/` losslessly with `sharp` and keeps only smaller, pixel-identical files (pngjs writes unoptimised PNGs).
  - `{building,terrain}/`: loose sprites, named after the in-game type with spaces turned into underscores (see `spriteName()` in `save-game.ts`).
  - **NPC faces** (`atlas/npc.png` + `src/lib/npc-icons.ts`, both generated by `node scripts/make-npc-icons.mjs <Stardew Valley folder>`): 16×16 head icons in the upload.farm style, the top of each character's first front-facing pose (Leo's sheet is `ParrotBoy`), in 18×18 cells. `child-{baby,boy,girl}[-dark]` are the farmer's children. Draw them with **`<NpcIcon name={...} class="w-10 h-10" />`** (`src/components/NpcIcon.svelte`); the class may add a border and a background colour, because `npcIconStyle()` in `src/lib/npc.ts` sets only the `background-image/size/position/repeat` longhands. It recognises children by their `whichKidIsThis`/`daysOld` fields, because xml2json loses `xsi:type="Child"`.
  - `ui/`: pieces of the game's menus for the chest window (menu frame as a 9-slice, its fill, the inventory slot, quality stars, the tiny stack digits, the grey chest that gets tinted, and `junimo.png`: row 0 of `Characters/Junimo`, the 8 frames walking down, multiplied by green as the game tints it). Made by `node scripts/make-ui-sprites.mjs <Stardew Valley folder>`. The same script overwrites `building/Shipping_Bin.png` (`Buildings/Shipping Bin` is the open box; rows 5-19 are its mouth seen from above, and the closed lid with its handle (Cursors 134, 236, 30×15) is painted over them at (1, 5)). `ui/schematic-floor.png` is a fixed asset: the wood tile repeated under maps that have no drawn background.
  - **Trees** (`atlas/trees.png` + `src/lib/tree-sheet.ts`): every tree by growth stage, and mature ones by season (`oak-fall`, `cherry-fruit`...). Generated by `node scripts/make-tree-sprites.mjs <unpacked stardew-valley-data package>`, which slices the package's 4-season strips with `pngjs`. `treeVisual()` in `save-game.ts` picks the sprite from `treeType`/`treeId`, `growthStage`, the save's season and the fruit on the tree. The greenhouse, the island and the desert always look like summer. Fruit is read from the 1.6 `<fruit>` items (older saves: `fruitsOnTree`), and `flipped` trees are mirrored.
  - `terrain/`: `crops.png` is the game's crop sheet as-is, and `grass.png` holds the grass tufts: column n-1 = n tufts (1-4) in 26×30 cells, one row per entry of `GRASS_ROWS` (`src/lib/map-sprites.ts`, same order as the script). Both are made by `node scripts/make-terrain-sprites.mjs <Stardew Valley folder>`. `cropFrame()` in `save-game.ts` picks the 16×32 frame like `Crop.getSourceRect`: phase, regrowth, dead crops, and the flower petals tinted with `tintColor` through `TintFilter`. `FarmMap` cuts the frame with CSS background percentages (`VisualEntity.frame`). `grassSprite()` picks the row from `grassType` and the season.
  - **Bushes, big stumps and rocks, giant crops.** The map backgrounds don't include them, so `getLocationVisual` reads them from the save. `make-terrain-sprites.mjs` also copies `TileSheets/bushes` as `terrain/bushes.png`. It packs `atlas/map-extras.png` (+ `src/lib/map-extras-sheet.ts`, generated) with the 2×2 `ResourceClump`s from `springobjects` (`clump-<index>`: 600 stump, 602 log, 622 meteorite, 672 boulder, 752-758 mine rocks), every giant crop in `Data/GiantCrops` (`giant-<Id>`, read with `GiantCropDataReader`; powdermelon and Qi fruit live in `Cursors_1_6`), the Field Office pieces from `Cursors2`, and what some locations' `draw()` paints over the map (`LOOSE`). `locationSprites()` in `save-game.ts` places these with the game's own positions:
      - the bus and its door: always at the bus stop;
      - the mountain landslide (until day 5), the railroad boulder (until day 31) and the lake boulder (until the fish tank bundles);
      - the North island cave boulder and its suspension bridge;
      - Willy's boat at the island dock, and in `BoatTunnel` once it is fixed;
      - the bus in the desert, and the Desert Trader's stall with its camel (`temporary_sprites_1`, from `Desert.resetLocalState`) and the merchant, who is away on winter 15-17;
      - the Parrot Express platforms;
    - Grandpa's candles on the farm shrine (`grandpaCandles()`, from `Farm.addGrandpaCandles`) are not loose sprites but `MapPatch`es painted into the composed background: as many as the farm's `grandpaScore` (0-4), each a candle and the straight frame of its blue flame (its 5-px body widened to 6 by repeating the middle column, so the 2-px candle sits centred under it), around the map's `GrandpaShrineLocation` ((14, 9) on Meadowlands, (8, 7) on the others). As separate elements, Chromium snapped each tiny piece to whole pixels on its own, so at a non-integer zoom some candles came out bigger or a pixel off.
    - `bushVisual()` follows `Bush.setUpSourceRect`. It picks the rect by `size`: 0 small, 1 medium, 2 large, 3 tea, 4 walnut bush. `tileSheetOffset` 1 means in bloom or with fruit. It also takes the cosmetic season into account: sheltered bushes look like spring, and the medium one follows the location's season. Every size sits on the bottom of its own tile. A tea bush in a garden pot (`IndoorPot.bush`) is raised 3/8 of a tile, like a pot crop.
    - `clumpVisual()` draws the clumps from their tile. Giant crops (`Id`; old saves only have `which` and the object id in `parentSheetIndex`) stick out one tile above.
    - **Field Office** (`fieldOfficeVisuals()`): `IslandFieldOffice.draw` only paints a collection once it is complete (`centerSkeletonRestored`, `snakeRestored`, `batRestored`, `frogRestored`), plus the two survey plants. The positions and rects are the game's own. The game shows nothing for a half-donated collection; here each donated piece of an unfinished set is drawn as its item icon (`FIELD_OFFICE_LOOSE`): the large animal on the centre table, the snake on the left counter. The `piecesDonated` indices follow `FieldOfficeMenu`: 0/2 legs, 1 ribs, 3 tail, 4 spine, 5 skull, 6/7 snake vertebrae, 8 snake skull, 9 bat, 10 frog.
  - `furniture/`: the game's furniture sheets (`furniture`, `furniture_2`, `joja_furniture`...) and their `Front` parts, copied by `node scripts/make-furniture-sprites.mjs <Stardew Valley folder>`. It also generates `src/lib/furniture-sheets.ts` (which sheet each `itemId` uses, from field 9 of `Data/Furniture`, and the sheet sizes); don't edit it by hand. `furnitureVisuals()` in `save-game.ts` reads `location.furniture`. The save already holds the visible `sourceRect` (rotation applied) and the `boundingBox` on the floor, so the sprite stands on the bottom of that box. Beds add their blanket (the next rect), seats add their `Front` layer, rugs get `z: 0`, and a table's `heldObject` is drawn on top. `FarmMap` cuts the layers with `sheetStyle()`. The random cactus (`RandomizedPlantFurniture`, `FreeCactus`) has no usable `sourceRect`. `cactusVisual()` stacks three 16×16 pieces from `FreeCactuses.png`: `topIndex` counted from row 0, `middleIndex` from row 3 (+24) and `bottomIndex` from row 6 (+48). The body sinks 6 px into the pot. Each layer is placed with `band`.
  - **Item icons** live only in the atlas (there is no `item/` folder any more): `atlas/items.png` (objects, big craftables, boots, hats, shirts, pants), `atlas/furniture.png` and `atlas/extra.png`, every inventory icon at its game size, packed in shelves with 1 px transparent padding. `node scripts/make-item-atlas.mjs <Stardew Valley folder> [<extras folder>]` makes them and generates `src/lib/item-atlas.ts` (key → `[sheet, x, y, w, h]`; don't edit it by hand).
    - `items.png` and `furniture.png` are cut from the game textures by `scripts/lib/game-icons.mjs`, which reads `Data/Objects`, `BigCraftables`, `Shirts`, `Pants`, `Furniture`, `hats` and `Boots` to know each sprite. Shirts and pants are tinted with their default colour. Ground litter (`Type: "Litter"`: mine rocks, weeds, twigs) goes last, because many of those objects are also called «Stone»/«Weeds» and must not win over the real item (stone 390). `make-item-names.mjs` uses the same order, so «Stone» is «Piedra» and not «Piedra de diamantes».
    - `extra.png` holds what the game has no inventory icon for (tools, weapons, recipes, mine nodes...), from the `stardew-valley-data` package: `node scripts/make-item-sprites.mjs <unpacked package> <folder>` writes them named by key, and the atlas script takes that folder, skips what the game already has and shrinks the 3× sprites back to 1× when every 3×3 block is one colour. Without the folder it rebuilds `extra.png` from itself (the crops in `item-atlas.ts`), so the game sheets can be regenerated without the package.
    - `scripts/lib/game-data-readers.mjs` teaches `@xnb-js` the 1.6 data classes (`ObjectData`, `ShirtData`...). Each reader lists the fields in the game's declaration order; if the game changes a class, the reader throws an error naming the field where it got misaligned.
    - In the UI, draw icons with **`<ItemIcon name={...} class="w-6 h-6" fallback="?" />`** (`src/components/ItemIcon.svelte`). It crops the sheet (`atlasIcon()` in `src/lib/item-icons.ts`), fits non-square icons (16×32 machines, 20×20 hats) without stretching, and shows `fallback` for items with no icon. The key is `itemIconKey(name)` from `src/lib/item-names.ts`: `spriteKey()` (spaces to underscores, no characters Windows forbids in file names) after mapping flavored artisan goods («Melon Jelly», «Pickled Tomato») to their generic icon.
    - `item-icons.ts` is kept apart from `item-names.ts` so only the islands that draw icons download the table. Static `.astro` pages can call `atlasSprite()`/`sheetBackground()` in the frontmatter (the Stone Junimo on the info page): it runs at build time and ships no JavaScript.
    - The 8 rarecrows are all named «Rarecrow» in the game, so `game-icons.mjs` also adds each as `Rarecrow_<n>` (the number in its `RareCrow_<n>_Name` display name), and `objectSprite()` in `save-game.ts` picks it from the object's id (`RARECROWS`).
    - Signs (`Sign`) show their `displayItem` on the board, like `Sign.draw`: `signItemVisual()` fits its icon in a 3/4-tile box centred on the tile and 1/8 above it (16×32 big craftables at half width).
    - Fish ponds draw their sign like `FishPond.draw` (`fishPondSign()`): the sign object in `sign` at the bottom-left corner, the `fishType` fish (name from `OBJECT_NAMES`) at scale 3 on the board, and, when more than one fits, `currentOccupants` in the tiny digits of `ui/digits.png`.
    - **On the map**, `src/lib/map-sprites.ts` turns a `spriteType` into sheet crops: `item/<key>` → its atlas icon, `floor/<whichFloor>` → the icon of that floor item (`FLOORS`: the placed tile is its icon), `terrain/grass-<row>-<n>` → its cell in `grass.png`, `tree/<key>` → its crop in `trees.png`. `Weeds`, `Twig` and `Artifact_Spot` are not drawn (the map background already shows the ground). `entityLayers()` is used by `FarmMap`, `map-export.ts` and `ChestSprite`; anything else (`building/`, `terrain/tilled-land`) is still a loose PNG. The farmer preview cuts the hat from the atlas too.
  - `data/gift-tastes.json`: fetched on demand.

## URLs and the base path

The site is deployed to GitHub Pages under `/stardew-resume/`: `base` in `astro.config.mjs`, with `trailingSlash: 'always'`.

- **Never hardcode `/assets/...` or page paths.** Use `asset('assets/atlas/items.png')` and `pageUrl(lang, 'social')` from `src/lib/paths.ts`.
- The map's location is data from the save, so it goes in the query string, not the path: `pageUrl(lang, 'map', { location, tileX, tileY })` produces `/es/map/?location=Greenhouse`.

## Save-game domain model (`src/lib/save-game.ts`)

**Loading.**
- The layout's module script handles every `input[data-save-input]`.
- `storeSaveFromXml()` converts the XML to JSON with `xml2json` and stores it in `sessionStorage['saveGames']`. It also stores a small `saveSummary` (farm, date, money, walnuts). Then it reloads the page.
- With no save, the same script loads the sample save.
- **"Load another save" dialog.** The top-bar button (and a link under the first-visit dropzone) opens `#load-save-dialog`. It is a native `<dialog>` in the layout with no island, opened by any `[data-open-load-dialog]`. It offers:
  - **A file from the computer.** It shows the save folder paths per OS and an example folder tree marking which file to pick.
  - **A URL.** `normalizeSaveUrl()` turns Google Drive, Dropbox and GitHub share links into direct downloads. The server must allow CORS; Dropbox and GitHub raw do.
  - **An example** of how the save XML starts.
- **Validation.** `storeSaveFromXml()` checks the root before storing anything:
  - It must be `<SaveGame>`. A `<Farmer>` root means the user picked `SaveGameInfo`.
  - An HTML page (a wrong link) is rejected.
  - A full `sessionStorage` is reported too.
  - On failure it throws `SaveLoadError`, whose `code` has a text in `FILE_READER.ERRORS`. The dialog shows that text; the current save stays untouched.
- `getSave()` parses it once per page. Every island imports the same module instance, so it is parsed once, not once per island.
- **xml2json quirk:** a single child becomes an object, not an array, and an empty one becomes `""`. Always read repeated nodes through `toArray()`.

**Locations.**
- A save has many `GameLocation`s (Farm, FarmHouse, Greenhouse, Town, ...).
- `getLocationVisual(name)` turns one location into a `LocationVisual`: `buildings` / `items` / `terrains` / `chests`. Each is a `VisualEntity` with `tileX`, `tileY`, `width` (in tiles) and a `spriteType` (folder/file under `public/assets/`).

**Map placement.** `FarmMap.svelte` converts tile coordinates to `%`-based `top`/`left`/`width`/`height` against the canvas size in tiles, so the map scales with its container.

**Z-index rule.**
- Stacking must be `z-index = tileY`: lower on the map means a higher tileY, which renders in front.
- Floor it (`Math.floor(tileY)`): big trees sit at `tileY + 0.5`, and CSS ignores a fractional z-index.
- Set it with **`style:z-index={tileY}`, never a built class name** like `'z-' + tileY`.
- Why: Tailwind's JIT scanner only generates utilities for literal class tokens it finds in source files. A runtime-concatenated string is invisible to it, so no CSS is generated and stacking silently falls back to DOM order. This bit us once; don't reintroduce it.
- The same applies to any conditional class: write each full class string literally, e.g. `class={on ? 'bg-ink text-orange' : 'bg-paper text-ink'}`.

**Building entries.**
- Buildings whose type matches a real indoor location get an `entryLocation`, which makes them clickable in the map.
  - Greenhouse and FarmHouse go through `BUILDING_ENTRY_ALIASES`.
  - Animal houses use `building.indoors.uniqueName`.

## Header without islands

The header must be filled in **before the first paint**, so it never flashes empty and page transitions capture it complete. Islands mount too late for that, so the header uses inline scripts instead:

- **Head script:** sets `html[data-save="yes|no"]`. CSS in `global.css` uses it to show `.if-save` or `.if-no-save` (the "load another save" button versus the big dropzone).
- **Script at the end of `<header>`:** reads `sessionStorage['saveSummary']` and writes `[data-summary=...]`: money, walnuts, farm name and date.
- **Keep the summary small and in sync:** if the header needs a new field, add it to `summarize()` in `save-game.ts` and to the inline fallback in `Layout.astro`.

## Page transitions (`src/styles/transitions.css`)

Transitions use native **cross-document View Transitions**. There is no client router. Unsupported browsers just navigate normally, and `prefers-reduced-motion` turns everything off.

**Keep the opt-in inline.** `@view-transition { navigation: auto }` lives in an **inline `<style>` in the layout `<head>`**, never in an external stylesheet. When it sat in `transitions.css`, the new page was sometimes revealed before that CSS applied, and Chromium aborted the transition at random ("ViewTransition opt-in disabled").

**Named parts:** `topbar`, `sign`, `nav`, `nav-active` (the active tab), `page` (the `<main>`) and `junimo` (the chat corner, so it stays put). The header groups sit above `page` (z-index), so moving content passes under them, and `junimo` sits above everything. The Junimo island mounts after the new page's snapshot is taken, so it would paint inside `root`, under the page: the old page's chat snapshot stays still and fully opaque until the end, and the new chat waits hidden while `html[data-vt-arriving]` is set (by the `pagereveal` listener, until `transition.finished`).

**Transition types:** the inline `pagereveal` listener in the layout's `<head>` adds one per navigation, from the URLs and `pageOrder`.

| Type | When | Animation |
| --- | --- | --- |
| `forward` / `backward` | Moving to a tab further right / left | The old page is torn off sideways and the new one swings in. The sign swings in the matching direction. |
| `lang` | Same page, other language | The sign, nav and page flip over in a cascade. |
| `to-skull-cavern` | Arriving at Skull Cavern | The old page sinks down and darkens, never passing under the header. The cavern rises from the bottom of the screen in front of it, then rumbles. Its panels also rise from below (`rise-in`) instead of being pinned. |
| `to-perfection` | Arriving at Perfection | The wood fades out to reveal Qi's void, the old page recedes into it tilting back, and Perfection rises out of the beam of light, standing upright with a small bounce (no spinning). |

**Keep page snapshots cheap.** Animate only `transform` and `opacity` on page snapshots. `filter` (blur, hue-rotate, …) on full-page snapshots made the Perfection animation stutter.

**Qi's void.** `--qi-void` in `global.css` (light rays and stars on dark violet) is shared:
- It is the Perfection page's own background: `body.bg-void`, on a fixed `::before` layer.
- It is also the `::view-transition` background during `to-perfection`.
- Every other page uses `bg-wood`.

**New pages and specific animations.** Add a new page to `pageOrder`. Target a type with `html:active-view-transition-type(x)::view-transition-...`.

**Inside a page.**
- Direct children of `<main>` and of any `[data-stagger]` container play `pin-in` with a staggered delay. Notes get pinned one by one, both on first load and when an island renders them.
- Keyframes use the individual `translate`/`scale` properties, not `transform`, so they don't override the inline `rotate()` on notes.
- Islands add Svelte motion: `animate:flip` on sortable grids (Social, Perfection) and `transition:slide` on accordions.

**Modals** use the Svelte transitions in `src/lib/motion.ts`:

| Modal | Opening | Closing |
| --- | --- | --- |
| Map popup | `dropSign`: falls in and swings | `fallAway` |
| Chest | `chestPop`: bounces in; items enter with `staggerIn` | `fallAway` |
| Villager gift tastes | `unfoldNote`: unfolds from the pin | `foldNote` |

- Backdrops fade in.
- Every duration goes through `motionDuration()`, which returns 0 under `prefers-reduced-motion`.
- Svelte 5 transitions are local: one nested inside a block that is created together with its parent (e.g. the dialog inside `{#each popups.stack}` → `{#if}`) needs `|global`, or it won't play.

## Farmer page extras

- **Farmer preview** (`FarmerPreview.svelte` + `src/lib/farmer-sprite.ts`). The player is drawn facing down, like `FarmerRenderer`, from the textures in `public/assets/farmer/` (`node scripts/make-farmer-preview.mjs <Stardew Valley folder>`). The layers, in order:
  1. The base body, frame 0, with its palette swapped: skin from `skinColors` row `skin`, the iris to `newEyeColor`, boots from `shoeColors` row `shoes`.
  2. Pants (192×688 blocks, tinted).
  3. The 8×8 shirt, with the `+128` dye mask tinted when `dyeable`.
  4. Arms (+96 px), with the sleeves recoloured from the shirt's three most used colours.
  5. The accessory (beards tinted with the hair colour).
  6. The tinted hairstyle, skipped when the hat's `hairDrawType` is 2.
  7. The hat, from its 20×20 item icon (some icons are 3× and get scaled down).
- **«Hoy y esta semana»** (`FarmerAlmanac.svelte`, `getAlmanac()` in `farmer.ts`):
  - the date and weekday (day 1 of each season is a Monday);
  - the daily luck as the fortune teller words it, with a tip;
  - tomorrow's weather with a tip;
  - money now and the average earned per day;
  - birthdays in the next 7 days (`birthday_Season`/`birthday_Day` on each NPC) with hearts and their top loved gifts, fetched on demand from `data/gift-tastes.json`.
- **Icons.** `ui/coin.png` (Cursors 193, 373) and `ui/walnut.png` (springobjects 73, 16×16) replace the hand-drawn SVGs in the header and on the island page. Use them at whole-number scales.

## Ask the Junimo (chat with Chrome's built-in AI)

Every page has a Junimo in the bottom-right corner, «Pregúntale al Junimo». It opens a chat that answers questions about the save and the game with **Chrome's built-in AI**: the Prompt API, `LanguageModel`, Gemini Nano running on the user's machine, Chrome 148+ on desktop. Nothing leaves the browser and there is no server or API key.

- **The island.** `src/islands/JunimoChat.svelte`, mounted by `Layout.astro` with only the `JUNIMO` messages, at z 30 (under the modals, which start at 40).
  - The button is all that loads with the page. `chrome-ai.ts`, `save-knowledge.ts` and `/<lang>/junimo.json` are fetched when the chat opens. That JSON is a static endpoint (`src/pages/[lang]/junimo.json.ts`) holding the namespaces the data texts are translated with.
  - Whether it is open and the conversation live in `sessionStorage['junimoChat']`, so the chat follows you across pages.
  - A new page builds a new model session; the last 3 exchanges go into its `initialPrompts`.
  - The model is only created when the chat opens. A click is needed when the model still has to download (several GB), and the download reports `downloadprogress`. When a download ends, the Junimo wakes up (`awakened`: it hops among stars for 2 s, skipped under reduced motion) and then the chat flies in.
- **The API wrapper.** `src/lib/chrome-ai.ts` (its types are declared there; there is no `@types` package). `aiStatus()` gives `unsupported` / `unavailable` / `downloadable` / `downloading` / `available`. The chat's system prompt makes it speak as a Junimo.
- **Each question.** The model's context window is small, so the save is never sent whole. Each question takes two steps:
  1. A router session picks the topics it needs, with `responseConstraint` (a JSON Schema: topic enum, item names, villager names). It works on a clone of the router session, so it carries no history.
  2. The chat session gets the text of those topics as `DATA FROM THE SAVE` plus the question, streamed. It is trimmed to fit `contextWindow`, and retried with half the data on `QuotaExceededError`.
- **The topics.** `src/lib/save-knowledge.ts` turns the save into them (`TOPICS`: profile, skills, inventory, friends, quests, calendar, perfection, walnuts, caverns, cooking, fish, museum, books, stats, farm, items, gifts).
  - It reuses the existing reports: `getFarmerReport`, `getAlmanac`, `getPerfection`, `getSkullCavern`, `getGoldenWalnutReport`, `searchItem` and the gift tastes.
  - For a stored item it prefers the exact name: «madera» is Wood, not Hardwood.
  - **A new kind of save data:** add a topic (id, description for the router, builder), its label under `JUNIMO.TOPIC`, and any namespace it translates with to `junimo.json.ts`.
- **Rendering the answer.** The island renders the answer's Markdown itself (bold and lists only), after escaping, so no HTML from the model gets through.

## Perfection lists

`progress.ts` lists what is missing, not just how many:
- Shipped, cooking and fish come from `src/lib/object-ids.ts` (**generated**: object id → internal name, `node scripts/make-object-ids.mjs <Stardew Valley folder>`). It names the generic flavored goods by id (`DriedFruit` → «Dried Fruit»…).
- Crafting uses its recipe names.
- `PerfectionDetail` can carry `item` (shown with its sprite and translated name), `npc` (shown with the head icon) or `left` (walnuts missing per island area, from `getGoldenWalnutReport()`).

## Location names and zones (`src/lib/locations.ts`)

- The map menu groups locations by zone: farm, Pelican Town, mountain, Cindersap Forest, beach, Calico Desert, Ginger Island, other. `ZONE_OF` maps each location; cellars and `Island*` are matched by pattern.
- `locationLabel(name, t)` gives the translated name from `FARM_MAP.PLACE.*`. It strips the GUID from building interiors (`Barnc4d38ece-…` → Barn) and numbers the cellars (`Cellar3` → «Bodega 3»). Unknown locations show their internal name.
- Use it wherever a location name reaches the screen (map title and menu, item search, farmer page). Pages that need it pick `'FARM_MAP.PLACE'` in `pickMessages`.
- A new location: add it to `ZONE_OF` and to `FARM_MAP.PLACE` in both dictionaries.

## Chests

- `chestVisual()` in `save-game.ts` reads every container: its kind from `itemId` (`CHEST_KINDS`: Chest, Stone Chest, Big Chest, Mini-Fridge, Mini-Shipping Bin, Junimo Chest, Hopper, Auto-Grabber), its capacity (36, 70 for big chests, 9 for Junimo chests and mini-shipping bins) and its painted `playerChoiceColor` (black means unpainted).
- `slots` keeps the save's order, so the window shows items exactly where they sit in the chest. Empty slots (`<Item xsi:nil="true"/>`, which xml2json turns into `""`) are `null`, and the list is padded to the capacity. `items` is the same list without the gaps.
- The house fridge is `location.fridge` at `fridgePosition` (0,0 means not computed yet, so it is skipped). It is drawn by the map background, so its `ChestVisual` has `drawn: false` and only the clickable box is rendered. Dressers (`StorageFurniture`, `furniture_type` 4) open the same window via `storageVisual()`: each garment is its own `<heldItems xsi:type="Clothing">`, with no `<Item>` wrapper. They get 12 columns and as many rows as needed (at least 3).
- Item pedestals (`ItemPedestal` objects, the four on the gem shrine `IslandShrine`): `pedestalVisual()` draws the pedestal and the gem in its `heldObject` on the top bowl. Older saves name it «House Plant», so the sprite is always `Item_Pedestal`. Each `requiredItem` goes to `LocationVisual.solution`. Right-clicking the map (or pressing the menu key) where there is a solution opens a small menu, «Mostrar la solución», that swaps the placed gems (`onPedestal`) for the required ones, on screen and in the exported image. Elsewhere the browser's own menu stays.
- Museum pieces: `ArchaeologyHouse.museumPieces` maps a tile to an item id. Each piece is drawn on its pedestal, raised 12/64 of a tile like `LibraryMuseum.draw`, with its name looked up in `MUSEUM_ARTIFACTS`/`MUSEUM_MINERALS` from `farmer-data.ts`.
- Garden pots (`IndoorPot`) draw their `hoeDirt.crop` with `cropFrame()`, raised 3/8 of a tile, with `z` set to the pot's row.
- Junimo chests read the shared `globalInventories` (`JunimoChests`). The Auto-Grabber keeps its items in `heldObject`.
- `ChestMenu.svelte` draws the game's chest interface: the menu frame tinted with the chest colour (an SVG `feColorMatrix` multiply from `TintFilter.svelte`, like the game's sprite tint), one slot per space at the game's columns (12, 14 for big chests, 9 for the small ones), and the quality star and stack digits drawn over each item. Sizes are in `--u`, one game screen pixel (a slot is 64 u). `ChestSprite.svelte` is the chest on the map and in the title, tinted when painted.

## Popup map system

**State.** `src/lib/popups.svelte.ts` holds a `$state` stack of `{ type: 'location' }` or `{ type: 'chest' }` entries.

**Rendering.**
- `PopupStack.svelte` renders the stack as overlays, most recent on top.
- It is mounted by the islands that can open popups: `MapPage` and `OpenFarmMap`.
- Being a multi-page site, navigating away clears the stack naturally.

**Nesting.**
- `FarmMap.svelte` is used both for the full-page `/[lang]/map/` route and inside popups (`popupMode`).
- Clicking an enterable building or a chest calls `openLocation()` / `openChest()`, which pushes another popup. That's how "farm → Greenhouse → its chest" nests.

**Map viewer (`use:panZoom`, `src/lib/pan-zoom.ts`).** The full page and the popups share it.
- Drag with mouse, finger or pen, with inertia (skipped under `prefers-reduced-motion`). Pinch with two fingers. Double-click zooms in; Shift + double-click zooms out. With the viewport focused, the arrows pan, `+`/`−` zoom and `0` refits.
- The wheel zooms toward the cursor. On the full page it needs Ctrl/⌘ (`wheelNeedsModifier`), so plain scrolling still scrolls the page; a hint (`FARM_MAP.WHEEL_HINT`) explains it.
- **No `will-change: transform` on the canvas.** With it, Chromium rasterizes the map once and stretches that texture with smoothing when zooming, so the pixel art blurs. Without it, the map is repainted crisply at each scale.
- The map can never leave the viewport. When it fits on an axis it is centred; when it doesn't, its edges never pass the viewport's.
- A drag past 5 px swallows the click that follows, so dragging never opens a chest or a building by accident.
- `onChange` reports the view. `FarmMap` uses it for the zoom %, and for a minimap (the background with the visible rectangle; click or drag to jump) that shows only when zoomed in.
- A plaque shows the tile under the cursor and the translated name of what is there: the `data-label` attribute, built from `VisualEntity.label`, which is the English name.
- The full-screen button calls `requestFullscreen` on the map frame.
- Coming from the item search (`tileX`/`tileY`), the view centres on the chest at 4× once the background is measured (`controls.focus`).
- The map popup takes almost the whole screen (96vw × 94vh) and the viewer stretches to fill it. It has no location menu: you move with the exits, and its button «Abrir en otra página» goes to `/map/`.
- The map page has the location menu as a `<details>`, closed at first. It also has «Guardar como imagen»: `src/lib/map-export.ts` (loaded on demand) redraws the location on a `<canvas>` at 16 px per tile with the same stacking as the HTML (z, then DOM order) and downloads it as a PNG. That covers sheet crops, furniture bands, tinted chests and crop petals. **When you add a new kind of map sprite, draw it there too.**
- **Exits.** `src/lib/map-warps.ts` is **generated** by `node scripts/make-map-warps.mjs <Stardew Valley folder>`. It reads each rendered map's `Warp` property (the edges, clamped onto the map) and the door tiles: `Action` on `Buildings`, `TouchAction` on `Back`. It handles `Warp`, `LockedDoorWarp`, `MagicWarp`, and the fixed doors such as `WarpCommunityCenter` and `EnterSewer`. Adjacent tiles with the same target are merged into one rectangle. Exits the game handles in code rather than in the map go in `EXTRA_WARPS` in the script: the Forest sewer pipe (93-95 × 97-99) and the Sewer ladder up to Town (16 × 8-10). `MOVED_WARPS` replaces a generated exit with a more intuitive spot. The Bus Stop → Backwoods exit, which the map places among the trees at column 11, sits at the start of the road on the left edge (0-1 × 6-9). `locationExits(name)` in `save-game.ts` keeps the exits whose target exists in the save.
  - **Travel the game handles in code** goes in `travelExits()` in `save-game.ts`, with the game's positions and unlock conditions:
    - `TRAVELS`: the bus to the desert (ticket machine and bus, with `ccVault`/`jojaVault`) and back; Willy's boat from `BoatTunnel` to the island (with `willyBoatFixed`) and back; Qi's walnut room door on the island farm (101 walnuts found).
    - `MINECARTS`: the `Default` network (`ccBoilerRoom`/`jojaBoilerRoom`; the quarry also needs `ccCraftsRoom`). Their tiles are Buildings indices 958/1080/1081.
    - `PARROTS`: the Parrot Express platforms (`Island_UpgradeParrotPlatform`; the dig site also needs `Island_UpgradeBridge`).
    - `OBELISKS`: the farm obelisk buildings.
    - An exit with a `via` (`minecart`, `parrot`) has several destinations on the same rectangle. `FarmMap` groups them into one button that opens a menu of destinations (the right-click menu, with `travel`).
    - Door actions with no destination in their arguments (`WarpBoatTunnel`, `MasteryRoom`, `Warp_Sunroom_Door`, `FarmObelisk`, the bathhouse lockers...) are in `FIXED` in `scripts/lib/tbin.mjs`. `FarmMap` draws them as invisible buttons (`.map-exit`, z 9000) that glow on hover or focus; clicking one switches the map, and on the page `history.replaceState` keeps `?location=` in sync. Stair warps (`TouchAction`) sit on the last, almost black step, so they are extended two tiles up to cover the drawn stairs. The tBIN reader shared by the map scripts is `scripts/lib/tbin.mjs`. It also holds `COMPOSITE_MAPS`, the maps the game builds with `ApplyMapOverride`: `FarmHouse3` (the house at upgrade level 3) is `FarmHouse2` plus the `FarmHouse_Cellar` patch, which adds the cellar stairs at 19-20 × 33-35. Both the background and the warps use the composite, and `mapForLocation` returns `FarmHouse3` for level 3.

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

## PWA

The site is an installable PWA that works offline.

**Pieces.**
- **Manifest:** `public/manifest.webmanifest`. It uses relative URLs, so it works under the `/stardew-resume/` base. It also defines shortcuts to the main sections.
- **Icons:** in `public/icons/`, generated as SVG by `scripts/make-icons.mjs` (a pixel-art hanging sign with a heart). The PNGs (192, 512, maskable 512, apple-touch 180) are rasterized from those SVGs (see the README).
- **Favicon:** `public/favicon.svg` is a separate 16×16 pixel-grid design, because the 32-grid icon breaks at 16 px. `public/favicon.ico` holds PNGs at 16 px (from `favicon.svg`) and at 32 and 48 px (from `icons/icon.svg`).
- **Service worker:**
  - The source is the template `src/pwa/sw.js`.
  - The `integrations/pwa.mjs` Astro integration writes `dist/sw.js` on `astro:build:done`.
  - It fills in `PRECACHE`, the site shell: every HTML page, `_astro/`, icons, the manifest, `assets/data/` and `assets/logo.png` (~1 MB). It is installed with `cache.addAll` into `shell-<VERSION>`, all or nothing.
  - It also fills in `ASSETS`: **every other file under `assets/`** (sprite sheets, buildings, location backgrounds: ~15 MB), each with a short hash of its content. They go into `assets-v1`, a cache that survives deploys: `syncAssets()` (run during install, 6 downloads at a time) fetches only the files whose hash changed, deletes the ones that no longer exist and stores the hashes in a `__asset-revisions__` entry, saved every 25 files so an interrupted install doesn't start over. A failed download doesn't block the install: that file is retried on the next version, or cached the first time it's shown.
  - `VERSION` is a hash of the shell files plus the asset hashes, so any change ships a new service worker.

**Caching strategy.**

| Request | Strategy |
| --- | --- |
| Pages | Network first. Offline: the cached copy with the query string ignored, falling back to Home. |
| Same-origin files | Cache first (looking in `assets-v1` before the other caches), **except `.js`** |
| Same-origin `.js` | Network first, cache only offline. Served from the service worker's cache, Chromium was aborting page transitions. |
| Google Fonts | Stale-while-revalidate, in `runtime-v1`, capped at 400 entries |
| GitHub API and the sample save | Never cached |

**Install button.**
- The layout's module script registers the service worker **only in production** (`import.meta.env.PROD`). Use `bun run build && bun run preview` to test it.
- It also shows the "Save site" («Guardar web») button (`#install-app`) when the browser fires `beforeinstallprompt`.

**Save storage.** The save still lives in `sessionStorage`, so closing the installed app forgets it.

## Deployment

`.github/workflows/gh-pages.yml` builds with bun on every push to `main`, then:
1. Copies the sample save `VILLADORITA_300816129` from the private `jose-web/primera-partida-stardew` repo into `dist/assets/`.
2. Publishes `dist/` to the `gh-pages` branch.

`DEFAULT_SAVE_URL` in `save-game.ts` points at that deployed copy.

**Keep `public/.nojekyll`.** Without it GitHub Pages runs Jekyll, which drops every folder starting with `_`, so all of `_astro/` (CSS and JS) returns 404.
