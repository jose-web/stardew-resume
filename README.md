# Stardew resume

Explore your Stardew Valley farm from the web. Load a save file and browse it:

- **Home:** active quests, friendships and a link to your farm map.
- **Farmer:** your stats, equipment, pet, skills and professions, backpack, power books, cooking and crafting progress, and what you're still missing: dishes (checking whether you already have the ingredients stored), fish, secret notes and museum pieces.
- **Social:** every villager's hearts and the gifts each one loves or hates.
- **Items:** search for any item across your inventory, chests and fridge, and see where it is.
- **Ginger Island:** golden walnuts found and missing, how to get each one, and how much the Golden Joja Parrot would cost.
- **Skull Cavern:** deepest floor, loot counters and the monster bestiary.
- **Perfection:** a breakdown of the perfection score and the quickest ways to raise it.
- **Map:** a tile-based view of any location with buildings, chests and terrain. You can walk into buildings and open chests.

Everything runs in your browser. The save file is never uploaded anywhere: it is parsed locally and kept in `sessionStorage` for the current tab.

Live site: https://jose-web.github.io/stardew-resume/

## Install it as an app

Stardew Resume is a PWA. In Chrome or Edge, click **Save site** («Guardar web» in Spanish) in the top bar or the install icon in the address bar. On Android, choose "Add to Home screen". On iPhone/iPad, use Safari's Share → "Add to Home Screen".

Once installed, it works offline. All sections are cached, and maps and sprites you have already opened stay available. Your save file still has to be loaded from your device.

## Where are my save files?

| OS | Folder |
| --- | --- |
| Windows | `%appdata%\StardewValley\Saves` |
| macOS | `~/.config/StardewValley/Saves` |
| Linux | `~/.config/StardewValley/Saves` |

Each farm has its own folder. Load the file that has the same name as the folder, for example `MyFarm_123456789`. Don't load `SaveGameInfo`.

## Development

The site is built with [Astro](https://astro.build) and uses [Svelte](https://svelte.dev) islands for the parts that read the save file. Styling uses Tailwind CSS 3. It uses [bun](https://bun.sh) as the package manager.

```sh
bun install
bun run dev      # http://localhost:4321/stardew-resume/
bun run build    # static site in dist/
bun run preview  # serve dist/ locally
bun run check    # type-check .astro, .svelte and .ts files
```

The service worker only runs in production builds, so use `bun run build && bun run preview` to try the offline mode. To regenerate the app icons, run `node scripts/make-icons.mjs` to write the SVGs to `public/icons/`, then export them to PNG at 192, 512 and 180 px (apple-touch).

Pages are generated in Spanish (`/es/...`) and English (`/en/...`). Translations live in `src/i18n/{es,en}.json`.

On the first visit the site loads a sample save. The deploy workflow copies that sample into the build, so a local build won't contain it. The site then fetches it from the live site instead.

## Deployment

Every push to `main` builds the site and publishes `dist/` to GitHub Pages (see `.github/workflows/gh-pages.yml`).

## Contributing

Bug reports, ideas, translations and pull requests are welcome. Open an [issue](https://github.com/jose-web/stardew-resume/issues) or send a [pull request](https://github.com/jose-web/stardew-resume/pulls).

Stardew Valley is a game by ConcernedApe. This is a fan project and is not affiliated with it. Gift taste data comes from [`stardew-valley-data`](https://www.npmjs.com/package/stardew-valley-data) (MIT).
