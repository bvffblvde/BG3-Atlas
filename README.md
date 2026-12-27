<div align="center">

<img src="./.github/assets/logo.svg" alt="BG3 Atlas" width="96" height="96" />

# BG3 Atlas

### Every chest, stash, trap and trader. On your in-game map.

An interactive map mod for Baldur's Gate 3. Open the journal map or glance at the minimap and see<br/>
**chests · unique gear · books · keys · traps · hidden stashes · levers · waypoints · traders · bosses · fights** with their own icons.

**No second monitor. No browser. All data comes from the game's own files.**

[**Download on Nexus Mods**](https://www.nexusmods.com/baldursgate3/mods/26685) &nbsp;·&nbsp;
[Install](#-install) &nbsp;·&nbsp;
[Controls](#-controls) &nbsp;·&nbsp;
[Build from source](#-build-from-source) &nbsp;·&nbsp;
[Spec](./docs/SPEC.md) &nbsp;·&nbsp;
[Roadmap](#-roadmap) &nbsp;·&nbsp;
[Contribute](#-contributing)

[![Nexus Mods](https://img.shields.io/badge/download-Nexus_Mods-d98f40?style=flat-square)](https://www.nexusmods.com/baldursgate3/mods/26685)
[![License: MIT](https://img.shields.io/badge/license-MIT-black?style=flat-square)](./LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/bvffblvde/BG3-Atlas/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/bvffblvde/BG3-Atlas/actions)
[![Stars](https://img.shields.io/github/stars/bvffblvde/BG3-Atlas?style=flat-square&color=yellow)](https://github.com/bvffblvde/BG3-Atlas/stargazers)
[![BG3 Patch 8](https://img.shields.io/badge/BG3-Patch_8-c9a45c?style=flat-square)](https://baldursgate3.game)
[![Script Extender](https://img.shields.io/badge/requires-Script_Extender-8a6d3b?style=flat-square)](https://github.com/Norbyte/bg3se)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square)](./CONTRIBUTING.md)
[![Made in Ukraine](https://img.shields.io/badge/made_in-Ukraine-ffd700?style=flat-square&labelColor=0057b7)](https://u24.gov.ua)

English · [Українська](./README.uk.md)

<br/>

<img src="./.github/assets/cover.jpg" alt="BG3 Atlas on the in-game map with its category icons" width="900" />

</div>

---

## ✨ Why BG3 Atlas?

Map sites are great until you alt-tab for the hundredth time. BG3 Atlas puts the points **on the game's own map**, so you plan a route, check what you missed and keep playing.

- 🗺️ **On the real map.** Icons on the journal map and the minimap, sized like the game's markers and pinned while you zoom and pan.
- 🎨 **Looks like the game.** Painted icons, panel and hover cards in the style of the game's own windows.
- 🌫️ **Respects the fog of war.** Icons stay hidden until you explore the area, one click or `LB` shows everything.
- 🧭 **22 categories.** Turn each on or off, or show and hide all at once. Found / total counter per category.
- ✅ **Found tracking.** Opened containers, picked up items, traps, doors, levers, people you talked to and defeated bosses are marked automatically. Mark or unmark any point yourself.
- ⚔️ **Fight areas.** See every group of enemies, who is in it and their level. A ring goes away once the fight is over. Off by default.
- 📜 **Follows your story.** Characters are shown where they really are, and things the story brings later do not clutter the map.
- 🔎 **Search.** Find a point by name in English or Russian.
- 🏰 **Sub maps.** Inside buildings, caves, the Underdark, Grymforge and the crypt you see only that place and floor.
- 🎮 **Gamepad and split screen.** Full controller support, each player has their own map view.
- 📦 **Game data only.** Points are extracted from the game files. Nothing is copied from map sites or other mods.

## 🎬 See it in action

<img src="./.github/assets/categories.jpg" alt="Atlas categories with their icons" width="900" />

<table>
<tr>
<td width="50%"><img src="./.github/assets/map-styles.jpg" alt="Three map styles" /></td>
<td width="50%"><img src="./.github/assets/minimap.jpg" alt="Atlas icons on the minimap" /></td>
</tr>
<tr>
<td width="50%"><img src="./.github/assets/gamepad-panel.jpg" alt="The Atlas panel on the gamepad map page" /></td>
<td width="50%"><img src="./.github/assets/fights.jpg" alt="Fight areas on the map" /></td>
</tr>
<tr>
<td width="50%"><img src="./.github/assets/split-screen.jpg" alt="Split screen, each player with their own map" /></td>
<td width="50%"><img src="./.github/assets/search.jpg" alt="Search highlights matching points" /></td>
</tr>
</table>

## 🧩 Features

**Categories**
- Loot: `Chests` `Barrels and crates` `Remains` `Fallen` `Weapons` `Armour` `Accessories` `Scrolls` `Books and notes` `Keys` `Ingredients` `Valuables` `Notable items`
- World: `Traps` `Hidden stashes` `Levers and buttons` `Locked doors` `Waypoints`
- Characters: `Traders` `Characters` `Bosses` `Animals`

Barrels, crates and remains are off by default: there are thousands of them. Weapons and armour are uncommon or better. Fallen are the bodies of characters who died in your game. Notable items are pickable story and unique objects that fit no other category, like Sussur bark, Noblestalk or the Grymforge moulds.

**Map**
- Icons on the journal map (mouse and gamepad pages) and the minimap
- Hover card with the point's name, rarity, notable loot inside and who holds the item, on a gamepad the name also shows in the panel
- The "Found" button shows found points dimmed, hides them or shows only them
- Panel size: normal, large or larger, icon labels grow with it
- Hide the game's map legend; the larger panel sizes hide it by themselves
- Fight areas: red rings are hostile groups, grey ones fight only when provoked, faint ones wait for the story to bring the enemies
- Points far above or below you say so in the card
- Waypoints use their real names ("Roadside Cliffs", "Last Light Inn", "Grey Harbour Docks")

**Coverage**
- Wilderness, Underdark and Grymforge, Shadow-Cursed Lands, Moonrise Towers, Rivington and Wyrm's Crossing, Lower City, plus the smaller areas

**Storage**
- Filters are global and apply to every save
- Found state is stored in the save itself

## 📥 Install

1. Install [BG3 Script Extender](https://github.com/Norbyte/bg3se).
2. Download the latest version from [Nexus Mods](https://www.nexusmods.com/baldursgate3/mods/26685) and put `BG3Atlas.pak` into `%LOCALAPPDATA%\Larian Studios\Baldur's Gate 3\Mods`.
3. Enable **BG3 Atlas** in your mod manager or the in-game mod manager and start the game.

Enable, update or disable the mod from the main menu, not while a save is loaded. Found marks and settings stay when you update.

## 🎮 Controls

| Action | Mouse and keyboard | Gamepad |
|---|---|---|
| Open the Atlas panel | Open the journal map, the panel sits on it | Open the map, press the button shown next to "Legend" |
| Show or hide a category | Click it | D-pad to select, the "On/off" button in the hint bar |
| See a point's name | Hover the icon | Move the map cursor onto it, the name shows in the panel |
| Mark or unmark as found | Hover the icon and press `F` | Move the map cursor onto it and press `RB` |
| Explored only or everywhere | The button in the panel | `LB` |
| Map style: default, no grid, clear (no grid, and the fog is see-through while icons show everywhere) | The button in the panel | `LT` |
| Panel size, legend, found, fights | The buttons under the categories | D-pad down past the categories, then the "On/off" button |
| Search | Type in the search box | Not available |

`F` does nothing while you type in the search box.

<details>
<summary><b>Settings and console commands</b></summary>

Category filters and the panel buttons are saved to
`%LOCALAPPDATA%\Larian Studios\Baldur's Gate 3\Script Extender\BG3Atlas\settings.json`.

In the Script Extender console:

```
!atlas_layerdump                     write a diagnostic dump of the map
!atlas_iconpx <journal> <minimap>    change icon size in pixels
!atlas_toggle <category>             toggle a category
!atlas_all on|off                    show or hide all categories
```

</details>

## ⚠️ Known limitations

- Automatic marking needs the object to be loaded near you. Items taken out of a container are not points of their own, the container is.
- Found marks in online multiplayer are kept per client and may overwrite each other. Single player and split screen are fine.
- Better Maps All-In-One by Caites: Better Map Icons works. With Better Map (scale versions) put BG3 Atlas **below** it in the load order, otherwise the Atlas panel does not show. Clear Map replaces the whole map template and hides the Atlas icons: remove it and switch the map style in the Atlas panel (or `LT`): "no grid" or "clear" (no grid and see-through fog).
- A few points of Lower City vaults and basements are drawn on the surface map, and some points around Auntie Ethel's teahouse can be off.
- Mazzle's Maps Unleashed works alongside BG3 Atlas.

## 🛠️ Build from source

Requires Windows, Node 22+, Baldur's Gate 3 installed through Steam and [LSLib](https://github.com/Norbyte/lslib/releases) unpacked into `tools/bin/lslib`.

```bash
git clone https://github.com/bvffblvde/BG3-Atlas.git
cd BG3-Atlas
npm install
npm run unpack     # unpack the needed game paks into work/unpacked (once)
npm run extract    # build data/points.json from the game files
npm run build      # build dist/BG3Atlas.pak
```

<details>
<summary><b>Scripts</b></summary>

```bash
npm test               # Vitest unit tests (tooling and Lua logic)
npm run install-mod    # copy the pak into the game's Mods folder, keeps your mod order
npx tsx tools/media.ts # regenerate the logo
```

Unpacked game files, built paks and generated data never go into git.

</details>

## 🏗️ How it works

```
 game .pak files
   └─▶ tools/unpack ──▶ tools/extract ──▶ data/points.json ──▶ tools/build ──▶ BG3Atlas.pak
                        levels, templates,                     Lua tables
                        localization, waypoints                + patched map XAML

 in game
   Lua (Script Extender) ──▶ filters · found state · search · sub map detection
   Noesis XAML layer     ──▶ icons on the map and minimap · Atlas panel · tooltips
```

The extractor reads level objects, root templates, tags and localization, sorts them into categories with tested rules (`tools/categories.ts`) and converts world coordinates to map coordinates per level and sub map. The mod adds one layer to the vanilla map styles and a panel to the journal map pages, so the game's own markers keep working.

<details>
<summary><b>Tech stack</b></summary>

TypeScript · Node · tsx · Vitest · fast-xml-parser · LSLib (Divine) · Lua · BG3 Script Extender · Noesis XAML · fengari (Lua tests)

</details>

## 🗺️ Roadmap

**Released**

- [x] **1.0**: points of all three acts on the journal map and minimap, filters, search, found tracking, sub maps, gamepad and split screen
- [x] **1.1**: fog of war support, map styles, Brazilian Portuguese, Better Maps and Maps Unleashed compatibility, a separate view for each split screen player
- [x] **1.2**: notable items, panel sizes, hidden map legend, found marks stored in the save
- [x] **1.3**: new look in the style of the game, fight areas, bodies of the fallen, live positions, far more automatic marks, checks in all three acts

**Planned**

- [ ] Lower City vaults and basements off the surface map
- [ ] Correct points around Auntie Ethel's teahouse after the story changes it
- [ ] No icons for traps that are only broken scenery
- [ ] Traders no longer covered by barrel icons
- [ ] Brazilian Portuguese point names

**Ideas**

- [ ] Story rewards that have no place on the map
- [ ] Icons that also work with Clear Map and similar map replacements
- [ ] Points added by other mods

Have an idea or found a misplaced icon? [Open an issue](https://github.com/bvffblvde/BG3-Atlas/issues).

## 🌍 Translations

| Language | Translator |
|---|---|
| English | bvffblvde |
| Russian | bvffblvde |
| Brazilian Portuguese | [ShadowAhjin](https://www.nexusmods.com/profile/ShadowAhjin) |

Point names come from the game's own localization. Want to add your language? Copy `Client/Locale/en.lua`, translate the right side and open an issue or a pull request.

## 🤝 Contributing

Contributions are welcome. Category rules, map transforms and parsers are covered by tests, so most fixes start with a failing test in `tools/test`.

- 🐞 Misplaced or missing point: open an issue with the place, what you expected and a screenshot
- 🧭 Wrong category: the rules live in [`tools/categories.ts`](./tools/categories.ts)
- 🌍 Translation: interface strings live in `Client/Locale/<language>.lua`, one file per language

Please read [CONTRIBUTING.md](./CONTRIBUTING.md) first.

## ⭐ Support

If BG3 Atlas saves you an alt-tab or two, **give it a star**. It really helps the project get discovered.

<a href="https://star-history.com/#bvffblvde/BG3-Atlas&Date">
  <img src="https://api.star-history.com/svg?repos=bvffblvde/BG3-Atlas&type=Date" alt="Star history" width="600" />
</a>

## 📄 License

[MIT](./LICENSE) © bvffblvde

<sub>BG3 Atlas is a fan made mod and is not affiliated with or endorsed by Larian Studios. Baldur's Gate 3 and all game content belong to their owners. This repository contains no game files; the pictures above show the game and its art, which belong to Larian Studios. Not affiliated with Map Genie.</sub>

<div align="center">
<sub>Built with ☕ in Kharkiv, Ukraine 🇺🇦</sub>
</div>
