# Progress

## Stage 2. Data extractor (code ready, awaiting final review)

Plan: `docs/superpowers/plans/2026-11-15-stage2-extractor.md`. Run: `npm run unpack` (once), then `npm run extract`.

Result for Wilderness (WLD_Main_A and 26 `WLD_*` sublevels): 10,838 objects, 3148 points, 3.0% unclassified among interesting ones (the criterion < 10% is met).

| Category | Points | Category | Points |
|---|---|---|---|
| chest | 1906 | quest_npc | 33 |
| trap | 313 | accessory | 26 |
| ingredient | 275 | valuable | 22 |
| hidden_stash | 153 | weapon_unique | 21 |
| scroll | 120 | trader | 12 |
| book | 79 | waypoint | 12 |
| lever | 56 | armor_unique | 11 |
| key | 51 | boss | 6 |
| locked_door | 48 | animal | 4 |

Submaps: 1097 points inside buildings (KethericCity 277, GoblinCamp 121, Underdark 105, ...), the rest on the surface.

Good to know:
- Sublevels are attached through `LevelTemplate` and use local coordinates, the extractor converts them to world coordinates (with rotation).
- Chest = a container with loot (an `InventoryList` table or `ItemList` contents), empty barrels and crates are excluded.
- Trader = the `TRADER` tag or a `TradeTreasures` table with `Trade`/`Vendor` in its name. A plain `TradeTreasures` exists on almost every NPC, it is pocket loot.
- Waypoint = scenery `*_WaypointShrine_geo`. Transition doors (`IsPortal`) no longer count as waypoints.
- Unique weapons and armor count only as items lying in the world. Chest contents and NPC equipment are not turned into separate points.

Unverified:
- The `hidden` flag and the `hidden_stash` category are determined by names (`Hidden`, `Secret`, `Buried`, `Stash`), there is no direct field in the data.
- `animal` = a beast (`BASE_Quadruped_Beast`) with dialogue. Only 4 were found, perhaps some talking animals are described differently.
- Dangerous Underdark mushrooms (`Bibberbang`, `Exploding`, `ToxicWall`) are classified as traps.
- Waypoints get a generic name from the map legend ("Waypoints"). The specific names (`WAYP_*` in `Mods/Gustav/Localization/Waypointshrines.lsf`) are not linked to the stones in the level data, the link is probably in Osiris.
- The sublevels `WLD_Chapel_H`, `WLD_SharTemple_E`, `WLD_Vista`, `WLD_CAMP_CineTriggers` are not attached through `LevelTemplate` and do not need to be extracted (checked 2026-11-16). `WLD_Chapel_H` is an unused copy of `WLD_Chapel_Push`: the same bounds in meta.lsx, atmosphere and lighting, all 277 of its items exist in Push with the same names (271 in the same position), but with different UUIDs. The live crypt under the ruins is `WLD_Chapel_Push` (LevelTemplate `WLD_Chapel` in `WLD_Main_A`), its 36 points lie inside the circle of the crypt subregion. The other three have no items, characters or waypoints (only triggers, layers, decorations).
- Notes sometimes land in `scroll` (for example, "Letter of Refusal") instead of `book`.

## Fixes after user testing (2026-11-15)

- Confirmed in game: icons, panel, found/total counters, auto-marking (scrolls 5/120, ingredients 3/275, chests 2/1906), minimap, panel on gamepad (the Atlas button on L).
- Icons disappearing: the player entered a small Bridge building trigger with no points, and the view switched to an empty one. Now an empty building view falls back to the surface.
- The crypt under the overgrown ruins (WLD_Chapel_H, not extracted) showed surface points. The current building and floor must be taken from the game's WorldMapData: `!atlas_layerdump` now dumps WorldMapData and CurrentBuilding, waiting for a dump from the crypt and from the surface.
- Icons: each category has its own rim color, and weapons, armor, valuables, chests, accessories and bosses have a colored disc.
- The hover tooltip is now ls:LSTooltip (like vanilla markers) instead of a string ToolTip: it was too large; it may also work under the gamepad cursor (unverified).
- Gamepad: added UIUp/UIDown to move between panel rows (unverified, vanilla consumes them on this page).
- Second test: LSTooltip with a string renders empty, replaced with a ToolTip with an explicit TextBlock (font 22). The gamepad cursor does not show the tooltip: at the bottom of the gamepad panel there is a line with the name of the point nearest to the cursor (by LSWorldMap.MouseWorldCoordinates, format unverified, the first value is written to the log).
- The building and floor are now taken from the game's map data: WorldMapData.CurrentBuilding.UuidStr and WorldMapData.Floor (verified by a dump on the surface: UuidStr empty, Floor 0). A building unknown to the mod (for example the crypt WLD_Chapel_H) shows an empty view, a known building without points shows the surface. Fallback path: triggers, if there is no map on screen.
- `!atlas_layerdump` dumps are numbered (layer_dump_N.txt).
- Dump from the crypt (WLD_Chapel_H): CurrentBuilding.UuidStr is empty, but SubregionCenter = (-173.6, -317.5) in world (x, z) near the player and SubregionRadius = 63.3; on the surface the radius is 421. The game paints everything outside the subregion circle black. The mod now shows only points inside the SubregionCenter/SubregionRadius circle (everywhere).
- Gamepad cursor: ActualCameraLookatPos equals the player's position and does not change when panning. The point under the cursor is computed from MapPos: local = (holder/2 - MapPos - (holder - image)/2) * WorldWidth/imageWidth; verified on a dump (209.9, 427.1 with the player at 209.45, 427.08).
- Removed from the mod the probe commands that change the world (!atlas_mark, !atlas_unmark, !atlas_cmark), before playing on the main save.
- Confirmed by the user 2026-11-16: the tooltip under the gamepad cursor works, split screen works.
- Confirmed by the user 2026-11-16: the "On/off" button on gamepad toggles a category on all maps.
- SE crash in `GetAllEntitiesWithComponent` during the camp sleep cutscene. Cause per the SE sources: the `Ext.UI.Defer` callback runs on the Noesis thread (`OnUiPredicatesManagerUpdate`, `ContextGuardAnyThread`), and the layer queried ECS from it, which is a race with the main thread. Now the player's position and level are read in the timer callback (main thread) and passed to the UI thread as a copy of the numbers; the UI thread no longer touches entities. Additionally `Client/World.lua`: entities are read only in the `Running` state and 2 s after entering it, state changes are written to the log. Confirmed by the user 2026-11-16: sleeping in camp with the cutscene no longer crashes the game.
- Confirmed by the user 2026-11-16: the map in the ruined sanctum (under the goblin camp) is correct.
- The "Chests" category was split into three (2026-11-16, at the user's request: barrels, sacks and bones got in the way). `chest`: the template name (without `BASE_*`, instance names are not considered, they are unreliable) contains Chest, Safe, Strongbox, Lockbox or Vault, or the container is locked; 620 points. `remains`: Skeleton, BonePile, Bones, Ribcage, Skull, Corpse, Body, Viscera, Cocoon, Coffin, Casket, Sarcophagus, Tomb, Urn, Grave, Remains; 910 points. `container`: the other containers with loot (barrels, sacks, crates, baskets, furniture, beehives, nests); 5051 points. `container` and `remains` are off by default (`Settings.DefaultOff`, the enabled ones are stored in the `enabled` field of the settings file), auto-marking works for all three as for chests (unverified in game).
- Manual "found" mark (2026-11-16, plan `docs/superpowers/plans/2026-11-16-manual-found.md`). The mod variable `Found` stores `true` (found) and `false` (cleared manually), auto-marking does not touch points cleared manually. Gamepad: with the panel open, the "Found" button on the `UIMessageBoxY` event toggles the point in the row under the cursor (the toggle is queued and runs on the main thread). Mouse: the F key toggles the point nearest to `LSWorldMap.MouseWorldCoordinates` within a 30 pixel radius, only when JournalMap is visible and the search field is not focused. Log: `manual found <id> on|off`, the first mouse coordinate is written as a `mouse coords` line. Unverified: whether the `UIMessageBoxY` button is free on the map, whether `MouseWorldCoordinates` points to the point under the mouse, the scancode name `F` in `e.Key`, the `IsKeyboardFocused` property of the search field.
- Waypoints in all acts (2026-11-16): the extractor reads `Globals/<level>/{Items,Characters}`, a waypoint is determined by the `DB_WaypointInfo` facts, the name is taken by the `WAYP_*` key. 40 waypoints: WLD 16, SCL 8, CTY 10, BGO 3, CRE 3, all with their own names in English and Russian. Decorations from Scenery are no longer read. Global objects from Globals were added along the way: traders (+10 in act 1), bosses, unique gear. Unverified in game: some waypoints landed in building submaps by triggers (Blighted Village in Apothercary, Basilisk Gate in BarracksSideShed, Lower City Central Wall in BellTower, Reithwin Town in Tax, Wyrm's Rock in Fort, South Span in Bridge), so they are not visible on the surface then.
- Bug 2026-11-16: the found icon sometimes does not fade. Found: the auto-marking queue went over all acts (8947 points, 150 per 250 ms), one point was checked about every 15 s. Now the queue covers only the current map, plus every step checks all points within 40 m of the player. Diagnostics: a line `auto found <category> <name> (<reason>)` for every auto-mark and once a minute `detect <map>: ... containers full/empty/unreadable ...`. Hypothesis for containers (unverified): if the client cannot see the contents of an unopened container (unreadable or empty before opening), the "emptied" mark never triggers.
- Code review 2026-11-16 (reviewer agent). Fixed: (1) `Layer.ForceRebuild` was overwritten in `loadState`, so the "Explored only" toggle did not rebuild the layer; now there is a generation counter `rebuildGen`. (2) Detect took the map from the UI thread and after a level change could mass-mark items as "vanished"; now the map comes from the player snapshot (main thread), observations are reset on a map change, and "vanished from the world" counts only within 40 m of the player. (3) The first read of the mod variable `Found` happened on the UI thread; now the cache is warmed on the main thread (`Found.Prime`). (4) An error no longer stops Detect forever and does not block the second player. (5) A repeated layer start no longer starts a second loop. (6) The search for the point under the cursor and the found sync go over the points of the current view, not over all maps. Deferred: in split screen the position for the building fallback and the cursor is taken from the first player; the panel is recreated on every auto-mark; a full UI tree walk every tick; in network play, found records written by different clients overwrite each other.
- Split screen: Ext.UI.GetRoot returns one MainCanvas for both players, widgets differ by UIWidget.PlayerId. The layer looks for map widgets deeper (up to 4 levels under ContentRoot) and keeps state separately per player: its own ViewModel, view (building, floor, subregion), scale cache. The panel is redrawn by version separately for each player. Filters, found and search remain shared.
- Not working: "accept" on gamepad on the shared map (intercepted by the game), the "Explored only" filter (the user allowed deferring it).
- Gamepad: "accept" on the shared map did not toggle the category (it worked in the crypt): probably the press is intercepted by the map cursor over regions and markers. Added a second toggle button UITakeAll (an LSButton with the "On/off" hint and a button glyph, visible when the panel is open). Unverified.
- The "Explored only" setting (suggested by the user): on the surface only points inside the opened map regions are shown (WorldMapData.RegionsContainer.Regions, a region has Hidden and WorldPos/WorldSize in map coordinates). Regions are polled every 2 seconds, and the layer is rebuilt on change. Accuracy: per region, not per-pixel fog. In buildings the filter does not apply. A button in the mouse panel, saved to settings.json.

## Stage 5. Submaps (Wilderness built, not verified in game)

- The mod gets all 3148 Wilderness points with submap and floor and 95 submap boxes (Client/Data/Submaps.lua). Every tick Lua determines the player's submap and floor with the same algorithm as the extractor (the port was checked in fengari against TypeScript on a grid of points), and shows only the points of the current view: surface, Underdark by floors, interiors.
- Unverified: that the Underdark and interiors are drawn in the same map coordinate system (per the LSWorldMap template, building floors go under the same ProjectionMatrix, so it should match); that the player between Underdark floor triggers does not fall back to "surface".
- All acts (unverified in game): the extractor works by level groups (tools/lib/maps.ts): WLD_Main_A 3148, SCL_Main_A 2128 (act 2), CTY_Main_A 3145 and BGO_Main_A 1955 (act 3), CRE_Main_A 266, END_Main 182, EPI_Main_A 116, IRN_Main_A 83, TUT_Avernus_C 23, INT_Main_A 5. 11,051 points in total, 4.3% unclassified among interesting ones. The point has a new field map. The mod picks data by the character's Level.LevelName (unverified that the level name matches the name of the main level).
- Waypoint names exist only for WLD (waypoints, a generic label); waypoints of other acts are not marked (12 in total), we need to find how they are arranged in SCL/CTY/BGO.

## Stage 4. Found and card (part 1 built, not verified in game)

- Plan: docs/superpowers/plans/2026-11-15-stage4-found-card.md.
- Storage of found: the mod variable Found (in the save, client-server sync).
- Auto-detection (unverified): items by InventoryMember or by vanishing from the world after having been visible; chests if the container was non-empty and became empty (chests looted before the mod was installed will not mark themselves); bosses by Health.Hp <= 0. Traps, levers, doors, stashes are manual only.
- Found points are moved to a separate layer with opacity 0.45; a "Hide found" button on the panel; found/total counters.
- Manual marking by click was removed: in the installed SE build (v33 of 24.10.2026) a Command-type property in the point ViewModel breaks writing of neighboring properties (Cannot set property Id). The hover tooltip remained. All property writes from Lua go through P.Set/P.Handle, which log the failing property once and do not break the update.
- Search (not verified in game): a field in the panel (style DefaultInputBox, a TwoWay binding with UpdateSourceTrigger=PropertyChanged, vanilla has none), matches by Russian and English name are highlighted with a ring on top of the icons, up to 80, the counter is written directly into a TextBlock. It is unknown whether the game intercepts keys while typing in the field (journal hotkeys).
- Lua logic is tested through fengari (Lua 5.3 on JS): Search.Lower, Settings.Parse.

## Stage 3. All points and filters (in verification)

- Done per the plan docs/superpowers/plans/2026-11-15-stage3-points-filters.md: 2051 Wilderness surface points, 18 vector icons by category, constant on-screen size (scale through LSWorldMap.MinWidth, because the installed SE build has no Ext.UI.Box), a filter panel in JournalMap.xaml, settings in Script Extender/BG3Atlas/settings.json.
- The user confirmed: icons and panel work (2026-11-15). Waiting for verification of filters on the map and minimap and of persistence between sessions.
- Gamepad (unverified in game): the layer on the minimap and journal map (the JournalMap_c widget). The panel in JournalMap_c.xaml: shown by a toggle button on the UIFilter event (in the hints row next to "Legend", the game draws the button glyph), UILeft/UIRight move the selection, UIAccept toggles a category. There is no search in gamepad mode (no keyboard). Risk: UIAccept with the panel open may conflict with vanilla actions.

## Stage 1. Prototype on the map (points visible, 2026-11-15)

- The user confirmed with a screenshot: the player circle sits on the character icon and moves with it, 10 points at the Emerald Grove gates are visible north of the character. The conversion formula to map coordinates is in RECON.md.
- Left for a full prototype: icon size independent of zoom (now the circles are 6 m, huge when zoomed in), layer autostart, checking the minimap, an economical map lookup instead of walking the whole UI tree.

- 2026-11-15: the game with a pak that patches the `DefaultShared.Styles.xaml` theme crashed twice on startup, before the SE log was created (a minidump with no error text). Hypothesis: overriding the theme breaks UI loading. A pak without the theme was installed (`npm run build -- --no-theme`) to confirm. If the game starts without the theme, investigate the XAML layer; if it crashes even without the theme, the cause is elsewhere (SE or Lua).
- 2026-11-15, 18:16: enabling the mod in the in-game manager mid-session led to a crash on module reload; the mod's Lua had not run by then (no BG3 Atlas lines in the SE log). The layer autostart on SessionLoaded was removed, the layer is started manually with the `!atlas_layer_start` command in the client console. Waiting for a clean game start with the mod already enabled.
- 2026-11-15, 20:00: a clean start with the mod enabled without the theme: the save loads, the layer starts, no crashes. So the startup crashes are tied to the theme override. Next step: a pak with a vanilla copy of the theme (`npm run build -- --theme-vanilla`). If it crashes even with it, the problem is in the theme file substitution itself; if not, in our XAML fragment.
- 2026-11-15: with a vanilla copy of the theme the game starts, so our fragment breaks it. The WPF XamlReader accepts the fragment, all constructs occur in vanilla XAML, the patch inserts exactly our block. Bisection: a minimal layer was installed (projection, Canvas, circles of 4x4 units, no DataContext x:Null, no scale through RelativeSource on the transform, no color triggers).
- Minimal layer in the theme: the game does NOT crash, the layer is found. So the crash was caused by one of the removed constructs: DataContext x:Null, ScaleTransform with RelativeSource AncestorType=ItemsControl, or DataTrigger. Bring them back one at a time.
- SE v33: properties with Notify = true cannot be written from Lua (Cannot set property X - property does not exist), those without Notify work. Properties were renamed to PosX/PosY without Notify, the player's points are updated by replacing a collection item (unverified in game).
- In game: the layer's DataContext is set on the map and minimap, but the points are not visible. Lua proxies of Noesis objects live only inside one Defer call: the ViewModel cannot be cached between ticks (lifetime has expired). Fixed: the ViewModel is taken from the layer's DataContext every tick. Added the `!atlas_layerdump` command for render diagnostics.

- Stage 0 accepted: the hybrid approach was agreed, the in-game probe was done (RECON.md, section 7a).
- Done: the `BG3A_Layer` layer in the `LSWorldMap` template, the theme patch at build time, Lua `Client/Layer.lua` with 10 points at the Emerald Grove gates and two player debug points: green (x, z), red (x, -z).
- Waiting for in-game verification: whether the points are visible, which debug point matched the character, icon size.

## Stage 0. Reconnaissance (done)

Done:
- Found the game install, listed the paks, listings in `work/lists/`.
- Downloaded LSLib v1.20.4 (`tools/bin/lslib`, outside git) and SE v33 (`work/refs/bg3se-dl/DWrite.dll`, sources in `work/refs/bg3se`).
- Unpacked `Game.pak`, `Shared.pak`, `GustavX.pak`, the Patch 8 hotfixes, `English.pak` and selectively from `Gustav.pak`: the `WLD_Main_A` level, `RootTemplates`, `Localization`.
- Found the map XAML, the marker scheme, the world-to-map binding data (`WorldMap/*.lsf`). Findings in `docs/RECON.md`.

- The user agreed to the hybrid approach (RECON.md, section 6C). We do not install Better Maps, we work with the vanilla map.
- SE installed, a probe mod built and installed (`mod/BG3Atlas`, console commands `!atlas_*`).

Remaining:
- The in-game probe (section 7 in `RECON.md`), analysis of `probe_ui.txt` and logs.

## What is installed in the game and how to roll back

- `<game>\bin\DWrite.dll`: Script Extender v33 (updater). Delete the file to disable SE.
- `...\bin\ScriptExtenderSettings.json`: console, logs in `work/selogs`, DeveloperMode. Delete together with DWrite.dll.
- `%LOCALAPPDATA%\Larian Studios\Baldur's Gate 3\Mods\BG3Atlas.pak`: our mod.
- `modsettings.lsx`: one `BG3Atlas` node was added, backup before the change in `work/backup/`.

## Build and install

- `npm run build`: build `dist/BG3Atlas.pak`.
- `npm run install-mod`: copy the pak to `Mods` and register it in `modsettings.lsx` (with a backup, does not add twice).
- `npm test`: unit tests and Lua syntax check.

## Unverified

- `WorldX/WorldZ` in `WorldMapMetaData`: center of the area or a corner, direction of the Z axis.
- Whether the game creates a map marker if `MapMarkerStyle` is added to an item at runtime.
- Whether the scale and offset of `LSWorldMap` are accessible from Lua.
- How Better Maps All-In-One changes the map (no paks).
- Keyboard text reaches only `ls:LSTextBox`, not a plain `TextBox` (the search box got no letters in game with `TextBox`; every vanilla input uses `LSTextBox`).
- A custom `ToolTip.Template` removes the yellow frame around the hover tooltip text on the mouse map.

## Gamepad bindings on the map page (JournalMap_c)

- `X`: `UIMapAddCustomMarker` (place marker). `Y`: `UIDelete` (waypoint list) and also `UITakeAll` and `UIMessageBoxY`, so those two must not be used. `A`: `UIAccept` (fast travel to the hovered waypoint, Atlas toggle while the panel is open). `B`: `UICancel`. Left stick click: `UIFilter` (Atlas). `UISort`: legend. Right stick click: `UIShowInfo` (center).
- Script Extender exposes raw pad buttons through `Ext.Events.ControllerButtonInput` (`Button`, `Pressed`, `DeviceId`) and triggers through `Ext.Events.ControllerAxisInput`.
- Found marking on the pad is RB through `ControllerButtonInput` with `PreventAction`, only while a pad map cursor hovers a point (unverified in game). In split screen with several pad players hovering, the lowest player number wins because `DeviceId` is not mapped to players yet.

## Environment notes

- Divine from LSLib v1.20.4 requires .NET 8, the machine has .NET 9: run with `DOTNET_ROLL_FORWARD=Major`.
- Divine accepts only absolute paths in `-d`.
- The `-x` mask during unpacking works as a glob over the path inside the pak, for example `-x "Mods/Gustav/Levels/WLD_Main_A/*"`.

## Open bug: detached sublevels drawn on the surface (2026-11-16)

- Lower City basements and other detached sublevels (`CTY_*_Basement_A`, `CTY_Catacombs_A`, `CTY_DockWarehouseBasement_A` and more) sit far outside the city in world space and have no WorldMap submap region, so the extractor leaves `submap = null` and the mod draws their points on the surface map, in the sea and fog around the city.
- Tried rule: a sublevel is detached when no surface point of the main level lies within 30 m of its bounding box. It does not work: the main level `CTY_Main_A` itself places objects inside the basement areas, so only 6 sublevels across all maps qualify.
- Next idea: give each detached sublevel a synthetic submap box from its LevelTemplate bounds (or the point bounding box), shown only when the player is inside. How the vanilla map behaves while the player is in such a basement is unverified.

## Scrolls and notes (2026-11-16)

- Every letter, note, poster and newspaper inherits `BASE_BOOK_Scroll_Letter`, so the old `Scroll` name rule put them all into `scroll`, and books without a `BookId` attribute were not categorized at all.
- Now `scroll` is spell scrolls only (`MagicScroll` object category or the `BASE_BOOK_Scroll_Magic` template). `book` is everything readable under `BASE_BOOK` or `REF_BOOK` (letters, notes, posters, maps, books), except containers and blank generic paper (`BOOK_GEN_Scroll_Parchment*`, `BOOK_GEN_Paper*` placed without their own `DisplayName`).
- Counts: scroll 845 -> 77, book 102 -> 1411 (Lower City 14 -> 621 notes and books).
- Update: the points in the sea next to the Lower City are not basements. Around x -305..-99, z -244..-171 there are 82 surface points at y 0..6 (streets are at y 15..45): Gilded Chests of the Counting House vault south of the `CH` footprint, plus chests and barrels around `WQH` and `SeaTower`. Submap boxes in the data have an unbounded height, so assignment is by XZ footprint only, and these points fall outside every footprint. Unverified in game which of them are the vault, ship holds or real dock objects.

## Location risk analysis, all acts (2026-11-16, from data only, unverified in game)

1. Outdoor waypoints assigned to building submaps, hidden on the surface view: Blighted Village (Apothercary), Reithwin Town (Tax), Basilisk Gate (BarracksSideShed), Lower City Central Wall (BellTower), South Span of Wyrm's Crossing (Bridge, floor -3), Wyrm's Rock (Fort). Underground ones are probably right: Grymforge and Ancient Forge (KethericCity), Gauntlet of Shar and Verge of the Shadows (Shar), Cazador's Dungeon.
2. Points outside every submap footprint but inside an interior (Counting House vault and the harbour, see above). Footprints are XZ only, so any vault or cellar wider than its building leaks onto the surface map. Not detectable from data alone.
3. Detached sublevels with no submap at all, drawn on the surface map at their world position: CTY_Guildhall_Basement_A 44, CTY_PhilgraveBasement_A 27, END_KarlachDock_A 24, SCL_Nightsong_A 15 (2 unique armour), END_Beach_A 5.
4. State variants loaded together: WLD_Hag_C_Evil and WLD_Hag_C_Happy (Auntie Ethel's teahouse) both contribute points, so one set is always stale.
5. 52 exact duplicate spots (same name, same position, same level), they inflate counters.
6. Vertical outliers (points 6+ m below their neighbours without a submap) are few: Jungle of Chult bones, Reithwin and battlefield bones, a few WLD caves (Underdark, around 0,500 and 250,500).

## Localization (2026-11-16)

- Interface strings moved to `Client/Locale/<code>.lua` (en, ru, pt-BR placeholder). `Locale.Text(code)` falls back to English for missing keys, a test checks that every language has exactly the English keys.
- Game language is detected by matching the translated text of the waypoint legend handle `h2020fdf6g224eg40cfg80ecg91fed5d32d11` against a probe string registered by each locale. `settings.json` can force it with `"language": "pt-BR"`. The pt-BR probe "Ponto de Rota" was a guess and does not match the real game text (ShadowAhjin reported English UI on a pt-BR game in 1.1.2). The log now prints the probe text. His screenshot shows the waypoint legend header as "Pontos de rota", now used as the pt-BR probe (unverified that it is the same handle).
- Search folds Latin diacritics and Russian yo, so "cha" finds "Chá".
- Point names exist only in English and Russian. Brazilian Portuguese names need `Localization/BrazilianPortuguese` from the game (switch the game language in Steam to download it) and a third name column in the data. Not done yet.

## Compatibility with Better Maps All-In-One by Caites (2026-11-16, from pak contents, unverified in game)

- Better Map (all scale variants) does not override vanilla files. It adds its own pages (`BetterJournalMap.xaml`, `BetterJournalMap_c.xaml`, `BetterMinimap*.xaml`) and switches the `JournalMap` and `IUI_Minimap` states to them through `StateMachines/*.xaml` with `ModType="Override"`. Its `LSWorldMap` elements use the implicit style, so our layer in `DefaultShared.Styles.xaml` should still draw icons. Our panel and gamepad hint buttons live in the vanilla journal pages, so they will not appear. Lua widget lookups by name may also miss the new pages.
- Better Map Icons only replaces character marker textures under `Public/Game/GUI/Assets/Map`: no conflict.
- Clear Map (No Grid, Transparent Shroud, No Shroud) defines an implicit `Style TargetType="ls:LSWorldMap"` with a full `ControlTemplate` in `GUI/Library/Lib_Keyboard.xaml` and `Lib_Controller.xaml`. If it wins over the vanilla theme style, our layer disappears from the map and minimap while the panel stays.
- Field report (ShadowAhjin, after 1.1.2): with "some files" of Better Maps All-In-One enabled, Atlas icons do not show even when Atlas loads after it; panel works, icons come back once All-In-One is removed. Which variant he uses is not known yet (likely a Clear Map style template replacement).
- Robust fix idea: move the panel into our own overlay state instead of patching the journal pages, and find a way to inject the layer that survives a replaced `LSWorldMap` template.

## Compatibility with Mazzle's Maps Unleashed (2026-11-16, from pak contents, unverified in game)

- No XAML overrides at all. Everything is Script Extender Lua, with dependencies MCM, Mazzle_Lib and Mazzle_Docs.
- Its map icons and windows are IMGUI overlays (`Ext.IMGUI.NewWindow`, `AddImage`) positioned through its own world to screen transform, not Noesis elements, so they should coexist with our XAML layer. Risks: IMGUI windows taking mouse input over our tooltips and the F hotkey, and its map scale and subregion lock settings changing `LSWorldMap` properties we read.
- Its fog of war toggle only changes `Opacity` of the template elements `ShroudedRooms`, `SemiShroudedRooms` and `Shroud`. It does not read which areas are explored, so it does not help our "Explored only" filter.
- Idea for our own Better Maps and Clear Map compatibility: an overlay that does not live inside the `LSWorldMap` template survives template replacement. IMGUI would not look native and needs checking with a gamepad.

## Panel as its own widget (2026-11-16)

- The Atlas panel no longer patches `JournalMap.xaml` and `JournalMap_c.xaml`. The build generates `GUI/Pages/BG3A_Panel.xaml` (mouse) and `BG3A_Panel_c.xaml` (pad) plus `GUI/StateMachines/Keyboard.xaml` and `Controller.xaml` that add them to the `JournalMap` state with `ModType="Extend"` on the `PopupPanels` layer.
- Verified in game: the widget shows on both map pages, the panel, search, category clicks, gamepad L3, D-pad, A, RB and LB work. With Better Map All-In-One the widget shows only when BG3 Atlas is loaded after Better Map (its `ModType="Override"` replaces the state, our `Extend` must come later).
- Lua finds panel widgets by name (`BG3A_PanelWidget`, `BG3A_PanelWidget_c`) and player id and updates the existing view model in place instead of replacing it on every change.
- F hotkey: one press sometimes arrived twice (on and off in consecutive ticks), now only `KeyDown` counts and repeats within 300 ms are ignored. Split screen with two panels: unverified.

## Data fixes (2026-11-16)

- Waypoints assigned to a building submap move back to the surface view when at least 5 surface points within 40 m lie within 4 m height (`surfaceWaypoints`). Moved: Blighted Village, Reithwin Town, Basilisk Gate, Lower City Central Wall, South Span of Wyrm's Crossing. Kept underground: Grymforge, Ancient Forge, Gauntlet of Shar, Verge of the Shadows, Cazador's Dungeon. Wyrm's Rock stays in `Fort` (only 1 surface neighbour). Unverified in game.
- Exact duplicates (same map, name and position to 0.1 m) are dropped: 11710 -> 11648 points.
- Auntie Ethel's teahouse: both `WLD_Hag_C_Happy` and `WLD_Hag_C_Evil` stay, which state is live is unverified.

## Release 1.1.0 (2026-11-16)

- Verified in game: fog of war layer, LB and LT toggles, hide grid, panel widget on mouse and gamepad, split screen panels, tooltips next to the icon, compact panel rows, F with a working counter.
- Package: `dist/release/v1.1/BG3Atlas-1.1.0.zip` (meta Version64 36169534507319296). Nexus description, banner and changelog are in `dist/release/v1.1/`.
- Found points kept the bright icon: SE v33 refuses a view model property named `Id` ("Cannot set property Noesis::BaseComponent::Id"), so the bright copy was never removed from `Cat_` and covered the dimmed copy in `Found_`. Renamed to `PointId` (unverified in game; a failed removal now logs "found sync could not remove point").
- Still open: Lower City vault and harbour points on the surface map, Auntie Ethel teahouse state variants, Blighted Village waypoint unverified in game, Brazilian Portuguese point names (needs the game's pt-BR localization pak).

## Map styles (next version, unverified in game)

- `LT` and the panel button cycle three map styles: default (vanilla grid and fog), no grid, clear (no grid, `Shroud` at 0.8 opacity like Clear Map No Grid Transparent Shroud). Settings store `mapStyle` 0..2, old `hideGrid: true` reads as 1.
- With the clear style the Atlas icons under the fog are faintly visible too, so "Explored only" no longer hides them fully.

## Split screen input fixes (unverified in game)

- With both players on the map, one gamepad press reached both Atlas panels, so A toggled a category twice (back to where it was) and the D-pad moved the selection two steps. Panel commands are now deduplicated within 120 ms (`Hotkey.Fresh`).
- RB, LB and LT come from raw SDL controller events, which do not say which player pressed them. The owner is now looked up in `Ext.Input.GetInputManager().PlayerDeviceIDs`, assuming the game's controller id is `3 + SDL device index` (unverified). The first press of each controller is logged as `pad device N -> player P (player devices ...)`. When the owner is unknown the old behaviour applies.
- Map open state for the gamepad is tracked per player, so the other player's buttons are no longer swallowed while only one of them has the map open.
- Per player view (requested): map style, "Explored only" and the panel selection are stored per player in `settings.json` under `view` (player 1 also mirrors to the top level for older versions). Categories, "Hide found" and found marks stay shared.
- Panel commands are accepted only from the player whose gamepad pressed last (`Hotkey.NotePress` / `AllowFor`, 300 ms window). Gamepad owner comes from `InputManager.PerDeviceData` (`DeviceId` 3 and 4 are controllers, `InputPlayerIndex` is 0 based; `DeviceLists` only lists player 1). Verified in game: SDL controller 0 -> device 3 -> player 2, controller 1 -> device 4 -> player 1, so the `3 + index` mapping holds. When the owner cannot be read, every panel accepts the press as before.

## Next release 1.2.0 (planned, skipping 1.1.3)

Done on main, needs in-game check:
- Found points dim right away (view model property `Id` renamed to `PointId`). Clicks checked by the maintainer, look still to confirm.
- Lost found marks (maintainer, 2026-11-18): the log of 2026-11-17 showed 13 points marked before a load came back as not found, although the game saved several times in between. Client writes to the mod variable did not reach the server or the save. Fix: the client sends each change to the server (`Ext.ClientNet.PostMessageToServer`, channel `BG3Atlas_Found`, payload `on|off|clear:<id>`), the server writes the variable and logs "found saved on server". The client also merges marks made before the variable arrives. Unverified in game (API name taken from SE docs, not yet seen working).
- pt-BR language detection: real probe text "Pontos de rota", matched ignoring case (confirmed by ShadowAhjin with a forced language).

To build:
- Bigger icon labels: tooltip text from 15 to the panel row size (Nexus report: unreadable with a bigger font mod).
- Panel size (normal, large x1.3, larger x1.6), per player: the panel is wrapped in a `Viewbox` named `BG3A_Panel` whose width binds `PanelWidth`; icon labels bind `LabelSize` (26 x scale, set per point, the layer rebuilds on change). Button under the categories, D-pad reaches it (`Panel.Nav`). Unverified in game, including whether the larger size fits in split screen.
- Hide the vanilla legend, per player: Lua finds the element named `Legend` in `JournalMap` and `JournalMap_c` and sets its Opacity to 0 (Opacity, not Visibility, so the pad L3 binding keeps working). Button next to the size button. Going from normal to a larger panel size hides the legend by itself (the large pad panel covered its top); back at normal size it returns, unless the player toggled the legend by hand meanwhile (`legendAuto`, not saved). Unverified in game.
- Notable items category (`notable`, 138 points, unverified in game): pickable items (stats without the `Grounded` flag) whose template starts with `UNI_` or `QUEST_`, or with `StoryItem`, that no other category takes. Skips throwable combat props (`_CMB_`), decor, roasting dwarf parts, puzzle paintings and similar by template name, and containers with loot. Covers Sussur bark and blooms, Noblestalk, Owlbear egg, tadpole jars, Shar trial orbs. Auto found on pickup like other items. pt-BR name "Itens notáveis" is my own, ask ShadowAhjin.

## Next: approved by the maintainer (2026-12-06, from a Nexus comment)

- Mark a container as found when the player opens it, not only when Atlas saw it full and then empty. Today `Detect.lua` needs "seen full" then "empty" within one map visit, so containers looted earlier, partly emptied, or filled only on first open (lazy loot) are never marked. First check what the game exposes for "opened" (component or flag on the item entity, unverified).
- Done on main (unverified in game): three way found filter (`foundMode` 0 shown, 1 hidden, 2 only found; old `hideFound` read as 1). The button moved from the top row into the option block under the categories, next to size and legend, so the D-pad reaches it (`Panel.Nav` takes the option count).
- Done on main (unverified in game): bodies of the fallen. `Client/Corpses.lua` scans loaded entities with `Health` every 3 s and adds dead characters (`ClientCharacter`, Hp 0, not `PartyMember`, not `IsSummon`, not already a point) as runtime points in Remains (`Points.AddDynamic`), named from `DisplayName` or "Body". They join the auto found queue (`Detect.Add`) and the layer rebuilds once per batch. Remains is off by default, so bodies show only with Remains on; a separate category is an option if that feels wrong. Not saved: rediscovered after each load while the bodies are loaded. Component names `ClientCharacter`, `PartyMember`, `IsSummon` and the DisplayName path are unverified.
- Done on main (unverified in game): live NPC positions. `Client/Movers.lua` checks trader, quest, boss and animal points of the current map every 2 s; when the entity is loaded and more than 3 m from its point, the point moves and `Layer.MovePoint` updates its icons in place (per player registry, reset on rebuild). Positions are not saved yet: after a reload the icon starts at the spawn spot until the character is loaded again. Log line: "moved N character icons".
- Answer to the commenter, for reference: traders and quest characters cannot be marked automatically (no "talked to" signal known yet); worth checking whether the game keeps a dialog or flag record that could be read.
 `Server/OpenProbe.lua` now also listens to DialogStarted, DialogEnded, DialogActorJoined and DialogActorLeft to find the signal (unverified names).

- Story placed items show for everyone (Nexus, Patty55): the Deathstalker Mantle in the Act 1 camp is level object `S_ORI_DarkUrge_CloakReward`, placed like any item and only put on stage for a Dark Urge. Level data has no flag that tells it apart (21 `S_ORI_*` items, some are real world items). Plan: hide points whose game entity is off stage. `Client/StageProbe.lua` logs the components of the mantle, the nearby Ring of Evasion and a normal Storage Box to find that marker (unverified).
- Done on main (unverified in game): rarity and notable loot. Treasure tables are unpacked from Shared, Gustav and GustavX (`Stats/Generated/TreasureTable.txt`, `tools/lib/treasure.ts`: `-1` subtables and single item draws count as sure, the rest as maybe). `tools/lib/loot.ts` lists uncommon or better weapons and armour placed in a container (ItemList) or dropped by its inventory tables, rarest first, at most 5, unnamed (cut) items skipped. 142 points get loot, 179 entries. Points carry `rarity` (0..4) and `loot`; the tooltip shows the rarity of gear and a second line "Inside: ..." (`Client/Label.lua`), and icons with loot get a small gold dot (`LootMark`). Character equipment is read too (`Stats/Generated/Equipment.txt`, `tools/lib/equipment.ts`: a group with one entry is sure, several entries are a random pick), so 17 bosses list their gear (Zhalk: Everburn Blade, Dror Ragzlin: Faithbreaker, Ketheric: Reaper's Embrace). For characters the second tooltip line reads "Carries: ...". 165 points with loot in total.
- Probe results (log 2026-12-07): Osiris `UseStarted(character, item)` and `Opened(item)` fire when a player opens a crate (`Osi.IsContainer` 1); `DialogActorJoined(dialog, instance, actor, index)`, `DialogActorLeft` and the rest register fine, ambient dialogs between NPCs fire them too; the Deathstalker Mantle resolves on the client from Act 2 with only `ecl::Item` and `IsReplicationOwnedComponent`, while the Ring of Evasion and Storage Box from the same camp do not resolve at all.
- Done on main (unverified in game): `Server/Events.lua` sends `open:<uuid>` when a player starts using a container and `talk:<uuid>` for every other actor of a dialog instance a player joined (either join order, once; forgotten on DialogEnded). `Client/Events.lua` marks opened chests, containers and remains, and traders, quest characters and animals talked to (bosses are left to the death check).
- Done on main (unverified in game): off stage items. `Detect` hides an item point when the client resolves the entity but it has no `Transform` and is not in an inventory (`Points.SetOffstage`, layer skips `pt.offstage`, log "off stage, hidden"). The probes were removed.
- Lags in play (maintainer, log 2026-12-08): 249 layer rebuilds, slow layer ticks up to 200 ms, and the corpse scan over every entity with `Health` (2270 slow calls, up to 58 ms). Fix: runtime additions (bodies, off stage items) call `Layer.RequestRebuild`, throttled to one rebuild per 15 s (`Guard.Request` / `Guard.Due`), and the corpse scan walks `ClientCharacter` entities every 5 s. Unverified in game.
- Letter from Elminster in the Act 2 camp is not caught by the off stage check (the client does not resolve it at all). Data side fallback: level objects named `S_ORI_*` get the `story` flag and the tooltip note "only in some stories" (16 points: Elminster letter, Mizora and Ravengard letters, Dark Justiciar set, Shar's spear, Deathstalker Mantle, Ring of Evasion, Gale's Pouch and a few notes).
- Done on main (unverified in game): bodies of the fallen moved to their own category `fallen` (on by default, tombstone icon), extracted rule never matches, runtime points only.
- Done on main (unverified in game): live NPC positions are saved. `Shared/Moved.lua` keeps `id -> "x|y"` (map local, rounded to 0.1) in the mod variable `Moved` through the server like found marks; `Movers.Restore` puts a point on its saved spot on the first pass of a map, `Movers.ResetAll` puts every moved point back on its spawn spot on SessionLoaded so positions never leak between saves.

## Backlog ideas (2026-11-17)
- Unique items: show rarity tiers, and items inside containers, on bosses and at traders (today only rare gear lying in the world is shown, about 300 points).
- Camps, fights and important story places on the map (source in game files not found yet).
- Icon layer that survives map template replacement (Better Maps All-In-One look variants, Clear Map).
- Modded content (Nexus question, 2026-11-17): today only vanilla points are shown, from the prebuilt list. Showing modded items, vendors and NPCs needs a runtime scan through Script Extender. Mods to test against, found by web search (unverified, check each page):
  - Mudcrab Merchant (nexusmods 148): camp merchant with no own stock, other mods fill it.
  - Curios Vendor (2688): new vendor in the Act 1 camp and at Last Light Inn.
  - Pocket Traders (23912): traders summoned on demand, stocked from modded items found during play (no fixed spot).
  - Evil playthrough items (12119): adds items to Roah Moonglow, Quartermaster Talli and the Devil's Fee trader.
  - Bags Bags Bags: containers sold by vendors in all three acts.
  - Many gear mods only add stock to vanilla traders or the tutorial chest, so a "this trader sells modded items" mark may be more useful than new points.

## Ideas for the next iteration (2026-12-28)

Wanted by the maintainer:

- Quest rewards: a whole section of its own, built like the collection. What is known about the data is in "Research for 1.4: unique items and story rewards" (23 reward tables, 26 names, the giver has to be matched by hand).
- Lower City vaults and basements off the surface map (already on the README roadmap).
- Items from other mods: a separate tab in the collection. Needs a runtime scan through Script Extender, see "Modded content" in the backlog above.

Proposed, no answer yet:

- Before leaving an act: valuable items that are not found yet. Together with StoryBook (quests and choices that close) and Heartbook (romance steps that will be lost).

## Crash when switching from pad to mouse (2026-11-18, unverified fix)

- One crash in play at 18:13 local, about a second after a pad screenshot with the map open (large panel, legend shown again after three size changes). No Lua error in the log, the game itself crashed (access violation, Script Extender on the stack). MCM and Heartbook were also loaded.
- The other three dumps of 2026-11-17 and 2026-11-18 are exit crashes: their logs end with `ScriptExtender::Shutdown: Exiting`. Dump times in `%LOCALAPPDATA%\CrashDumps` are UTC, two hours behind local time.
- Hypothesis (unverified): switching input destroys `JournalMap_c` and the pad panel while the layer loop still touches them. Defence: `Client/Guard.lua`. When any map or panel widget disappears, the layer skips all UI work for 500 ms (`Layer.SettleMs`) and logs "ui widget closed, waiting". Widgets that only appear (opening the map) do not wait.

## Grymforge moulds on the wrong floor (2026-11-19, unverified in game)

- Report: in Grymforge only part of the Adamantine Forge moulds showed on the map. Game files spell them `UNI_LOOT_AdamantineForge_*Mold`. Six templates exist; five are placed in `WLD_Main_A` (scimitar, longsword, mace, splint in the notable category, scale mail as a key). The shield mould is never placed in level files, treasure tables or unpacked story data, probably given by a script.
- Cause: the Grymforge submap (`KethericCity`) floors 1 and 2 have no trigger box, so they fall back to the flat WorldMap rectangle (infinite height) and overlap. The extractor gave each point the smaller rectangle's floor, so moulds were split between floors at random and only the current floor showed.
- Fix: `floorsAt` lists every flat overlapping floor of the building; `pointsLua` writes them as a Lua list (`{1,2}`) and the layer shows such points on each of those floors (`Submaps.Keys`). Affected now: KethericCity 241 points, CaravanSeraiA 87, Tollhouse 24, Mill 11, RuinedBuilding 10. Trade-off: on those buildings an upper floor also shows the ground floor points, because the game files give no height to tell them apart.

## Research: fights, camps and story places as areas (2026-12-08)

- Source found: level characters carry `CombatGroupID`; characters with the same id join combat together, so each id is one encounter. 276 groups across all levels (CTY 81, WLD 68, SCL 52, BGO 26, END 24, CRE 14, a few in INT, IRN, TUT). Act 1 examples: goblin festivities (14 members, radius about 20 m), goblin checkpoint (7), wolf pens (8), forest goblin ambush (5), mephit ambush (7), gnolls at the dying hyena, Thayan skeletons, Kuo-toa (10, spread 164 m, needs clustering), animated armour, duergar squads. Group sizes: mostly 2 to 8.
- Extra attributes per member: `CombatName` (sometimes a readable encounter tag), `Faction` (names in `Shared/Factions/Factions.lsx`, e.g. Animal_*, Evil_*), `LevelOverride` (-1 means the template level), `DisplayName`, `IsBoss` on the template.
- Triggers hold scattered helper points (`*_CombatPosition`, `*_CombatArena`, `*_Ambush_*Pos`, `Camera_Capture_*Camp`), useful as names, not as areas.
- Story places: the game already shows region names, waypoints and quest markers on the map, so no separate source is needed for them.
- Drawing: an area is an ellipse in map units inside the layer, sized by the group spread, without the counter scale icons use, so it grows with zoom. Label from the members (most common display name and count, boss name first), level from members, ambush when member names say Ambush.
- Decided: show all groups (hostile red, others muted), hide an area once every member is dead, split wide groups.
- Done on main (unverified in game, off by default, the maintainer wants to try it first): fight areas. Factions and relations are unpacked (`*/Factions/*`, `tools/lib/factions.ts`: hostile when the relation to `Hero Player1` is 0 through parent chains). `tools/lib/fights.ts` clusters each `CombatGroupID` (single link 30 m), radius = spread + 6 m (min 10), label from member names (boss first, at most three), level, ambush. 292 areas, 115 hostile, `data/fights.json` and `Fights_<map>.lua`. The layer draws them under the icons as map scaled ellipses (red or muted) with a small crossed swords marker carrying the tooltip; `Client/Fights.lua` marks an area cleared (`fight:<id>` in the found variable) when every member resolves with Hp 0. Panel option "Fights: hidden / shown" next to the found switch (option 4). Goblin camp groups come out neutral, as the game data says at the start.

## Missing levels and flat floors in Act 2 and Act 3 (2026-12-18)

- Report: in the Gauntlet of Shar the map looked wrong, chests near Yurgir were missing, story items showed in odd places.
- Cause 1: sublevels were accepted only with the map prefix, so levels placed into a map under another prefix were dropped. The Gauntlet of Shar is `WLD_SharTemple_E` placed into `SCL_Main_A` (204 points were missing), and the Lower City places dozens of `BGO_*`/`BGH_*` buildings, sewers and vaults into `CTY_Main_A` (about 650 points). Fix: `isSubLevelOf` accepts any placed level except service prefixes (PLT, CMP, CLT, LT, SYS, GLO, GUS, CAMP), cinematics and other main levels; levels with a foreign prefix placed into several maps (the astral plane art level) are skipped (`sharedForeignLevels`). Likely also the old Lower City vault bug.
- Cause 2: the Gauntlet floor triggers are polygon prisms (Points + Height, PhysicsType 3), not Extents boxes, so every floor fell back to a flat rectangle and points landed on a random overlapping floor. Fix: polygon triggers become an axis aligned box around their points with the real height above the base (`triggerBoxes`). Shar floors now have heights and points sort by height.
- Open: story reward stores. Some reward items sit in hold areas the client never resolves (Selûne's Spear of Night and Shar's Spear of Evening on the Act 2 surface, a cluster of rewards in Act 3 at about 588,-729: Sentient Amulet, Netherstone-Studded Gauntlet, Letter from Mizora). Height 0 alone is not a sign (the windmill cellar is at 0 too). Needs a better marker.

## Nexus feedback on 1.2.0 (2026-12-26, fixes unverified in game)

- "Early access data": not confirmed. Only 3 objects exist in both `Gustav` and `GustavDev`, none shown from the older one. The real cause is story scripts moving items: the Sickle of BOOOAL lies at its Underdark spot in the current level files and is handed out by `DB_GiveItemToEvent`. Story goals (`Mods/*/Story/RawFiles/Goals`) are unpacked now and read by `tools/lib/story.ts`: items off stage at the start that only go to an inventory are dropped, items given by an event or off stage at the start keep their point with the `story` note ("story item, may be elsewhere"). Given items cannot be dropped as a whole: Noblestalk, Iron Flask and the Spear of Night really lie in the world.
- Dig spots: `DB_ShovelArea` pairs a mound with its buried chest, the mound icon is dropped when the chest is shown (94 mounds).
- Hidden stashes by name: containers no longer count as hidden because of "Secret", books, keys and loose items are out (421 to 244 points).
- Marking: traps (`AttemptedDisarm` with success 1, `DestroyedBy`), doors and stashes (`Opened`), levers (`UseStarted`), and containers, stashes and doors the game remembers as opened (`HasOpened` tag component, checked by `Detect`, should also cover saves made before the mod). A trap that fires without being destroyed is still not marked.
- Panel flash on opening the map: the Viewbox had no width until the first update. `PanelWidth` now falls back to 0.
- Clear style with "Explored only" let icons show through the 80% fog. Fog stays solid there and a copy of the map at 20% (`BG3A_ClearMap`) lies over it, on surface views only; inside sub maps the fog is solid in that mode.
- Mouse panel has a hint line about F.
- Map breaks at maximum zoom out with every category on. The reporter's screenshot (2560x1440, Act 1, barrels and remains on) shows large stretched triangles over the map, which is what overflowing UI vertex buffers look like, and it stops without barrels and remains. Each icon was an ellipse with a stroke, a stroked path and a dot. Points are now drawn as textures (`tools/lib/icontexture.ts`: 128 px DXT5 with 8 mips, registered in `Mods/BG3Atlas/GUI/metadata.lsf`), one quad per icon. The cause is a guess from the picture, the fix is unverified in game.
- Commander Zhalk reported as early access data: he is current. `TUT_Helm` brings him on stage when the player enters the helm, and `GLO_Achievements_Gustav` unlocks an achievement for killing him. The icon stays.
- Companions (maintainer): Jaheira and Minthara are boss points, and live positions moved their icon after the party once recruited. `Movers.CheckAlly` remembers any tracked character seen with `PartyMember` (`ally:<id>` in the found variable, so it stays in the save); the layer hides it for good, a downed companion is not a defeated boss, and fight areas ignore it. Unverified in game.
- `tools/test/build-data.test.ts` did not load from 2c73825 to 606a773 (broken string), CI was red for those commits. Check the "Test Files" line, not only the test count.

## First test of the 1.3.0 build (2026-12-26, split screen, Lower City)

- The fog button showed the action while every other button shows the state, so both the maintainer and the test list read it backwards. It now reads "Icons: explored only" or "Icons: everywhere". README is fine, the Nexus texts still say "Show everywhere" and change with the 1.3.0 release.
- Open: clear style with "Explored only" hides the icons, but the terrain copy (`BG3A_ClearMap`, 20%) is not drawn, the fog is plain black. The view key and the opacity value were right in that session. Guess (unverified): `VirtualTextureBrushShader` does not draw when the element is translucent.
- Rebuild hitches: when the player crosses from one district (map subregion) to another, the game reports no district for a moment. The layer built the whole level (2516 icons, 56 ms) and tore it down on the next tick (25 icons, 287 ms). A lost district now counts only after 1.5 s (`Guard.Hold`).
- The layer builds icons only for enabled categories, others are added when switched on (`Guard.Missing`, `fillCategories`). New bodies do not cause a rebuild while their category is off.
- All of this is unverified in game.

## Medallion icons (2026-12-27, unverified in game)

- The maintainer picked painted medallions and agreed to bake reworked Larian art into the pak. Each icon is a metal rim in the category color with an item picture from the game (`categoryArt` in `mod/xaml/icons.ts`). `tools/lib/bc7.ts` decodes the game textures (193 files compared with Pillow, no differences; block mode 2 did not occur), `tools/lib/icontexture.ts` draws and shrinks them during the build. Only names and code are in git, the art is read from `work/unpacked`.
- Why baked: item pictures in the game are 144 px with no mips, so at map size they would alias.
- Icon size: journal map 40 to 60, minimap 32 to 44 (4K units, 60 is about 39 px at 1440p). The panel uses the same pictures.
- Terms read on 2026-12-27 (baldursgate3.game/modding-terms): graphical assets may be used to make mods for the game, no compensation beyond the Wizards fan content policy. Reworked icons and third party sites such as Nexus are not addressed. Check the Nexus rules before the release.
- README images and Nexus banners still show the old vector icons, redo them for 1.3.0.
- First run (2026-12-27): no category icons at all, the log says "Image not found" for every texture. Our `metadata.lsf` had the old LSF node layout (4.0.9, metadata format 0). All installed mods that register images use format 1 (keys and adjacency), none with entries uses format 0. The build now asks LSLib for format 1 (`lslib_meta` with `lsf_keys_adjacency`) and checks it (`checkRegistry`). That this is the cause is unverified until the next run.
- Second run (2026-12-27): with format 1 the icons were still missing, but two probe textures without mips were found (one in `Assets/BG3Atlas`, one in `Assets/Shared`). Our files with 8 mips were not, although their header matches mods that ship mips, so the reason is unknown. Whether format 0 was a problem too is unknown. Icons are now 64 px without mips, close to their size on screen.
- Third run (2026-12-27): 64 px without mips, still missing, while a probe with 8 mips was found. So mips are not the reason. What the missing images share: all of them are named in the map theme (`DefaultShared.Styles.xaml`), the found probes only in the panel page. Guess (unverified): the game reads the theme at startup before it knows the images of the mod, and a failed lookup is remembered for that name. The theme no longer names our images, each point gets its address from Lua (`Points.IconUri`, bound to `Icon`). The loot dot is baked into a second set of icons (`<category>_loot`), so a point is a single image.
- Fourth run (2026-12-27): the icons show, no image is reported missing. Verified in game: addresses from Lua as strings work for the map and the static ones in the panel work too. The test build showed only half of the categories on purpose (the other half tried an object reference, which never got a picture). That the theme was read too early fits all four runs, but the game code was not checked.
- Characters, traps, doors and containers that scripts bring on stage later were labelled "story item". They now say "appears during the story" (`flagAppears`), new string for the translator.
- "Image not found" shows up in the Script Extender log already at the main menu, because the panel page is loaded there.

## Live run through the test list (2026-12-27, Act 1 surface, mouse, driven from scripts)

- Works in game: medallions on the journal map, minimap and panel, hover cards, loot dot, F marks and unmarks a point and the counter follows, 75 fps at full zoom out. The build had only half of the categories on the map, so full zoom out with barrels is still to be repeated.
- Clear style with "Explored only": all four variants fail. The opaque control painted even explored land black, so the copy of the map is drawn but empty, the virtual texture only reaches the original element. Next and last try: a `VisualBrush` of the original.
- Objects of nested levels have another id in the running game, ours is kept as their template (`GameObjectVisual.RootTemplateId`, `OriginalTemplate`). In Act 1 that is 603 of 3273 points, none of them was ever marked automatically or followed. `Client/Live.lua` learns the pairs on the client, the server sends both ids. Unverified in game.
- Things the story brings later (the crates and chests of the leaving tieflings) were shown from the start, because scripts hide them through lists (`DB_DEN_AttackOnDen_LeaveObjects`). Items carry the `OffStage` component on the client (287 of 287 hidden items had it, none of 357 visible ones). `Detect` hides chests, containers, remains, traps, levers and doors while they have it and brings them back later. Buried stashes and objects with a note stay. Characters do not have the component. Unverified in game.
- Open: points of `WLD_Hag_C_Evil` (35) lie about 1500 m away in the running game while the illusion of the teahouse stands. Our place may be right after it falls, not checked.

Second session the same day, build with the nested level and off stage work:

- Verified in game: the open crate in the cart near the grove (nested level object) is marked when opened, and the mark survives save and load. 46 points of Act 1 were hidden because their objects are not in the world yet, the chests around the cart are gone from the map. Full zoom out with all 22 categories, barrels included: 75 fps, no broken picture. Glomp reads "appears during the story".
- Clear style with "Explored only": the `VisualBrush` stays black too. The copy of the map (`BG3A_ClearMap`) is removed. In that mode the fog is plain, the see-through fog works with "Icons: everywhere".
- Found and fixed: a point the player unmarked came back after loading when the item was in an inventory. `World.Ready` took "PrepareRunning" for "Running", so detection ran before the saved list reached the client and its mark replaced the manual one. Automatic marks now travel as `auto:<id>` and never replace a manual clear, on the client or on the server. Verified in game: a scroll in the bag was unmarked with F, saved and loaded, it stayed unmarked and nothing was marked again during the load.
- The map texture needs several seconds on a hard disk after a load. A black map with icons right after loading is that, not a fault.
- Starting `bg3_dx11.exe` directly makes Steam restart it with doubled parameters, and the game then loads almost no mods. Start through Steam and the launcher.
- Breaking a trap marks it (a torchstalk broken through the console, the barrels caught in its blast were marked too). Snare traps cannot be destroyed. Two far doors were told to open through the console, the game never finished opening them, so doors, levers, dug up stashes and disarming are still to be checked by playing.
- `cannot set PosX ... lifetime has expired` in the log is an old harmless line: the mod moves an icon of a map that was already closed.

Third session, batch check in Act 3 (Lower City save) and Act 2, whole levels compared with our data through the server:

- Act 3: 4035 points, 14 have no object in the running game. Act 2: 2401 points, 1 has none. 75 fps with all categories at full zoom out in the Lower City.
- Verified in game: doors, levers, stashes and chests mark themselves when used, also a door and two chests of nested levels.
- Bug, older than 1.2.0: keys and other items were marked as found as soon as the player came near the person who carries them (34 keys marked after a walk, 19 before). The client sees every inventory nearby. `Shared/Owner.lua` follows the owner chain, only party members and the camp chest count. Barrels and chests in the bags of the party count now too, they never did.
- Bug: about 190 items of Act 3 and 25 of Act 2 are put into containers and pockets by story scripts after the level loads, their icons stayed on the spot from the level files, up to 5.6 km away. The client asks the server (`Holders`, 100 ids a second), the icon stands beside the holder and the card says where the item is. Items of people who are not in the world yet are hidden.
- Bug: characters were moved to their live place only once the client had seen them (Kar'niss stood 1373 m off). The server answers for the rest. This replaces the saved positions (`Moved`), floors follow too (`Client/Place.lua`).
- Bug: traders and characters who move on to the next act were missing there (Act 2: Dammon, Mattis, Roah, Lakrissa, Rolan, Cal, Lia; Act 3: Dammon, both Bonecloaks, Blurg, Lakrissa, Volo and others). They get a runtime point `<id>@<map>` with its own found mark. Bosses, the dead and people off stage are left out.
- Points added at runtime (bodies, travellers) are dropped when another save loads, before they stayed from the previous one.
- Trapped chests and trap buttons mark themselves when used. Pressure plates mark when a party member stands on them (`step` flag).
- Data: disarm kits, keys, notes and scrolls are no longer traps because of the word in their name, a treasure map is a book, keys are not called locked, technical names became Trap, Mechanism, Hidden spot, Note. 12571 to 12554 points.
- New string for the translator: `heldBy` ("Where").
- Marks made by the bug above are repaired once per map and save: a found item that lies in a container nobody ever opened is unmarked (`Holders.NeverTaken`, `Found.Repair`). Items in the pockets of people keep their marks, most of those were sold to traders, `F` unmarks them.
- Verified in game with the final build, icons more than 5 m away from their object: Act 1 none of 828, Act 2 none, Act 3 one (Map of Murder, 9 m). The repair removed 4 marks in the Act 1 save and 43 in the Act 3 save. A pressure plate, a trap button and three trapped chests marked themselves (one opened, two were destroyed by their own trap). A fourth, locked chest did not react to the console at all, so nothing was marked there. Two keys carried by people stayed unmarked while the player stood next to them. No new errors in the log.
- Open: 35 points of `WLD_Hag_C_Evil` stand 1500 m away while the illusion of the tea house is up; dense barrels can cover the icon of a trader.

## Panel in the style of the game, fights that go away, full live run (2026-12-27)

- The panel is dressed in pictures the game ships (`panelArt` in `tools/lib/panelxaml.ts`): the frame of the mod check dialog, the small brown button with its lit version, the divider of the waypoint pane, journal list rows. They are referenced by pack URI, nothing of Larian is copied for it. The panel is 740 wide (was 680) and 750 high, at normal size it covers three rows of the vanilla legend, the same as before. The mouse hint is one line now.
- The hover card uses the frame of the context menu (`LSNineSliceImage`, slices 42).
- Fights: crossed swords on a medallion and a ring with a glow, red for hostile groups, grey for groups that only fight when provoked (`fightTextures` in `tools/lib/icontexture.ts`).
- Fights hide by themselves (`Server/Fights.lua`): the server looks at every member. A fight is over when nobody is there any more (dead, gone from the spot by more than 40 m, on another level, in the party, or taken off stage after having been there). A fight whose members are not on stage yet is shown at 45 percent with "appears during the story". The check takes 1 to 9 ms every 6 s for Act 1.
- `Ext.Require` works only while the mod loads. Called from a net listener it fails with "called without a mod", so server data is read at load.
- Search looked through all maps and cut the list at 80, so matches on the open map could be missing while the counter said 80/329. It now counts and rings only what the open map shows, up to 300.
- Data: `CRA_` is the prefix of the crash site, not of crafting, so chests and pods of the beach are no longer ingredients. Leftovers named "Object" or "%%%" are dropped. Two captives of the Nautiloid are no longer a fight. 12554 to 12545 points, 292 to 291 fights.
- Points of indoor maps carry their height. When the point is 4 m or more above or below the player the card says so (Nautiloid: Commander Zhalk stands on the helm above the third room, the game draws both on one floor).
- New strings for the translator: `above`, `below`, and a shorter `mouseHint` (pt-BR written by us, unverified).
- Verified in game with the mouse: all panel buttons, three sizes, legend, three map styles, explored only and everywhere, three found modes, fights on and off, search, hover cards, marking with `F` and the refresh of the card, minimap, Nautiloid, beach, Emerald Grove. 75 fps.
- Pictures for the mod page: `Ext.Loca.UpdateTranslatedString` puts English texts into a running Russian game, only in memory.
- Once in about 20 map openings the map came up without the panel, right after a dialogue was stopped from the console and the party teleported. Reopening the map brought it back and it could not be repeated (17 more tries). Cause unknown. The log now says `map open without the panel` with the reason (`no widget` or `empty`) when it lasts 2 s.
- README pictures show the new medallions: finished covers and screenshots in `.github/assets/` are the one place where game art may go into git (decided by the maintainer 2026-12-27). They are 1600 px copies of the 1.3.0 mod page pictures. `tools/media.ts` now only writes the logo.

## Gamepad and split screen run (2026-12-27)

- Checked with two virtual pads: D-pad, A, LB, LT, RB, L3, R3, sizes, legend, fights and found modes, the fight card under the pad cursor, both panels in split screen one by one and at the same time.
- Bug: in split screen the D-pad and A could be dead for both players while LB and LT changed the other half. `PerDeviceData.InputPlayerIndex` can keep the old player after the second one joins (also seen in a log of 2026-12-01). `InputScheme.DeviceLists` is right, so it goes first and the slots only fill in pads it does not list (`Hotkey.Owners`).
- Bug: a pad that disconnects and comes back gets a new SDL number, so `3 + number` pointed to nobody. After each press the mod looks which game device holds that button (`InputManager.InputStates`) and remembers it (`Hotkey.PressedDevice`). Verified by unplugging both pads in a running game.
- Bug: the left stick moved the map cursor and the selected row of the panel together. Moves are ignored while the stick is pushed and no D-pad button is down (`Hotkey.NavAllowed`).
- Disarming a trap: a failed roll leaves the icon, a success marks it at once. A spike trap that fires stays armed and keeps its icon.
- Bug: the cage of Lae'zel (`Makeshift Trap`) stayed on the map after she was freed, because the story removes the object without any event. A trap whose object is missing for 10 seconds within 40 m of the party is marked as gone. In Act 1 this was the only one of 309 traps without an object.
- Killing every member of a fight removes its ring from the open map in about 7 seconds.
- Possible cleanup: `Damaged Snare Trap`, `Torn Net Trap`, `Crushed Spike Trap` and `Smashed Cage` are broken scenery, not working traps.

## Release 1.3.0 (released 2026-12-27)

- Version64 36451009484029952. Texts, pictures and the zip are in `dist/release/v1.3.0/` (not in git). On Nexus since 2026-12-27, tag `v1.3.0`.
- Nexus rules read on 2026-12-27: game files and images need permission of the owner. The BG3 fan content terms (baldursgate3.game/bg3-fan-content-terms) cover mods with textures and forbid payment for them. Page pictures with game art are not mentioned anywhere (unverified).
- Nexus AI rules change on 2027-01-02, the tags and the disclosure of the mod page have to match them.

## After 1.3.0: four fixes for 1.3.1 (2026-12-27, verified in game)

- Points of a neighbouring place on the map. The game names the current area by centre and radius, the mod took the whole circle, but the map shows only a rectangle: the region box plus 10 m on each side, everything else is black. Found in an old dump of the crypt: `ShroudSubregionMin` / `ShroudSubregionMax` are the corners as shares of `AiWorldSize`, shifted by `AiWorldOffset`, with the vertical axis turned over. `Submaps.AreaBox` turns them into map coordinates and gives up when `SubregionCenter` lies outside the box, then the circle is used as before. Examples of what the circle let in: 57 points of the ruined chapel on the Underdark map, 34 of the goblin dungeon, 24 rooms of the undercity. The log line `subregion` now ends with the box size or `no box`.
- The region boxes in the level files are not a full source for this: of 75 areas logged in earlier sessions 60 match them, the Underdark itself does not.
- The "Lower City vault in the sea" points are real: the fish barrels, dockers and gilded chests at height 0 to 6 stand on the piers and the loading dock of the Counting House. Nothing to fix there.
- Auntie Ethel's teahouse: `WLD_Hag_C_Happy` and `WLD_Hag_C_Evil` are each placed twice, the second time as `LT_WLD_CIN_*` about 1500 m away for cutscenes. The real evil version has `StartingLoaded` False, the story calls `UnloadLevelTemplate` and `LoadLevelTemplate` when the illusion falls. The objects seen 1500 m away were the cutscene copies. Points of levels placed more than once in a map carry the flag `copy` (44 points, only these two levels). The real objects carry the id of the point, the cutscene copies have ids of their own and the point id as template. `Live.Entity` takes the object with the id of the point, else an instance within 100 m, `Detect` hides the point while there is neither.
- Traps: `Damaged Snare Trap`, `Torn Net Trap`, `Crushed Spike Trap`, `Smashed Cage` and six engraved plaques in Act 3 are gone. 12540 to 12530 points.
- Icons are drawn in reverse category order, barrels at the bottom, waypoints and people on top.
- Checked in the game on saves of all three acts. The box fits in the goblin dungeon, the Zhentarim hideout, the Underdark, the surface, the Act 3 camp, the Lower City, the sewers, the shadow lands and the Gauntlet of Shar: no icons in the black and, where the box was compared with the data, no point of the area lost. In the Underdark it drops 235 foreign points.
- The check found two mistakes. The first version wanted the middle of the box within 3 m of the named centre, in the Underdark the two are 27 m and 20 m apart, so it fell back to the circle there. And `Live.Entity` looked only for instances with a foreign id, which would have hidden all 44 teahouse points for good.
- Teahouse on an early save: 9 happy points shown and 35 evil ones hidden, after `UnloadLevelTemplate` and `LoadLevelTemplate` from the console the 35 appeared within seconds. The happy objects stay in the world after the swap (the barrel in the boat is still there), so their points stay too. The swap was started by hand, not by the story.

## All languages of the game (2026-12-27, verified in a Russian game)

- The game knows 15 languages (list in `bg3_dx11.exe`): English, Russian, Ukrainian, German, French, Italian, Spanish, LatinSpanish, BrazilianPortuguese, Polish, Turkish, Japanese, Korean, Chinese, ChineseTraditional. `Client/Locale/<code>.lua` exists for each, `Locale.Codes` lists them. The 12 new files are first drafts, corrections by native speakers are welcome. The texts are not taken from the game, so terms like "Waypoints" may differ from the official ones.
- Language detection: `Data/Localization/language.lsx` holds the language the game is set to, read with `Ext.IO.LoadFile(..., "data")` (verified, returns the file). The old probe text stays as a fallback, `settings.json` still wins. The log line `language` now shows both.
- Point names, loot and enemies in fights: `tools/extract` writes `data/names.json` (English name to localization handle), the build puts the used ones into `Client/Data/Names.lua`, `Client/Names.lua` asks the running game for the text. So names are the official ones in every language, no language packs needed. Russian still uses the names in the data. Checked against `russian.xml`: 7 of 12535 points get another variant of the name, 4 have no handle.
- Names the mod makes up (Trap, Mechanism, Hidden spot, Note) are locale keys `plain*`.
- Search also looks through the names of the current language and folds Polish, Turkish, German, Ukrainian and similar letters.
- Button and category texts were measured against the widest languages already seen in the game, all fit. Checked on screen with a mouse at 1920x1080, large panel, all 14 other languages switched from the console: every letter is drawn, Japanese, Korean and Chinese included. The French barrels label was cut and five labels are shorter now (fr, uk, pl, zh-CN, zh-TW).
- Point names come from the running game (12535 points asked, 3 stayed English: Bulette has no handle, Orin and Nightwarden Minthara have one but the game gave no text, cause unknown). The gamepad panel was checked in 12 languages, all texts fit (the barrels, books and doors labels are shorter in German, books in Ukrainian). Not checked: the game itself set to another language (only English and Russian are installed here).
- The new cover and header with 15 flags are drawn by `work/covers-1.3.1/covers.py` (not in git). They go to Nexus and to `.github/assets/cover.jpg` together with 1.3.1, because 1.3.0 has three languages.
- For the 1.3.1 release: README languages table and the search line, roadmap item about Brazilian Portuguese point names, the map style row (see-through fog now works with explored only).

## Research for 1.4: unique items and story rewards (2026-12-27)

Counted over the game files: 734 different names of weapons, armour and jewellery that are uncommon or better.

- 268 are on the map today (lying in the world or listed as loot of a point).
- Missing source 1: characters have a `Treasures` list next to `InventoryList` (662 level objects, 52 templates), the extractor never read it. It holds the loot of Sarevok, Raphael (Helldusk Armour), the Steel Watcher Titan (Gontr Mael), Ansur (Balduran's Giantslayer), Orin and others. 16 names belong to characters that already have a point.
- Missing source 2: trader stock. The tables are known (`TradeTreasures`), 115 names are sold only by traders that already have a point. Stock changes with the story through `PROC_SetCustomTradeTreasure(character, table)` in the goals (Dammon, Mattis, Helsik, Derryth and others) and `DB_WYR_Ironhand_TradeTreasure`, together with other story tables 53 more names.
- Missing source 3: 104 names are held by 158 characters or bodies without a point (Omeluum, Nere, Viconia, Isobel, Lorroakan). Omeluum, Vicar Humbletoes and Ferg Drogher look like merchants whose table name does not say Trade or Vendor (unverified).
- Quest rewards: `Mods/GustavDev/Story/Journal/quest_prototypes.lsx`, node `QuestStep`, children `QuestRewardTables` (87) and `QuestRewardOptionalTables` (4). 23 of the tables hold rare gear, 26 names, with the title of the quest. The file does not say who hands the reward over, so 23 places have to be matched by hand from the quest markers.
- Made by scripts from templates: 11 names (Adamantine Forge, Sussur weapons, the silver sword of Voss).
- 75 names are used nowhere, mostly cut items (Mourning Frost is an exception, it is assembled from three parts). 18 are plain +1 or +2 gear.
- Area box checked in Rivington: 11 barrels of the crossing lie outside of the map picture, nothing else is lost. The mountain pass level itself (`CRE_Main_A`) is still not checked.

## Probe for 1.4: item window and moving the map (2026-12-27, verified in game)

A throwaway build answered the open technical questions of the planned item list and collection. The code is not in git.

- Item pictures work in our widgets by path: `ControllerUIIcons/items_png/<Icon>` with the icon name of the root template, frames `Shared/rarityFrame_<uncommon|rare|veryrare|legendary>_back` and `_front`. Names come from the template in the language of the game.
- 549 cells fill in 10 to 14 ms, the game stays at 75 fps. Wheel scroll, selection by click, D-pad and pages work. Esc and B close only our window, the map stays open. B has to be caught in the raw `ControllerButtonInput` event with `PreventAction`.
- Owned items can be read on the server from the inventories of `PartyMember` and `CampChest`: 3120 items in 9 ms, 185 of the 549 were owned on an old Act 3 save.
- Moving the map to a point works without writing to game objects: `ls:TickBehavior` runs `ls:LSWorldMap.PanCommand` while a flag of our view model is set. `X`/`Y` of 400 moves about 12 units per second, 4000 about 110, 40000 about 900. A loop that picks the speed by the distance left (over 25: 40000, over 2.5: 4000, over 0.25: 400) arrives in 230 to 350 ms with an error under 0.25. On a gamepad the cursor lands on the icon and the name card opens.
- Target for a point: `x = holder.w / 2 - (holder.w - image.w) / 2 - point.x / unit`, `unit = world.w / image.w`, the same for `y`. A positive distance in `x` needs the left command, in `y` the up command.
- Setting `X` of a XAML resource from Lua is refused ("Cannot set property"), hence the fixed speeds.
- The interface canvas is 3840x2160, so the window has to be twice as large as in the probe. Split screen needs its own number of columns. Moving the map in split screen is unverified.

## Second round of Nexus feedback on 1.3.0 (2026-12-27, verified in game unless noted)

Seen on an old Act 1 save with a mouse, a gamepad and in split screen.

- Clear map with explored only: the fog is see-through and carries no Atlas icons, on any zoom, on the minimap, on the gamepad map and for both players. The fog picture of the game itself is the mask (`Client/Fog.lua`, frame `BG3A_Fog` around the layer).
- Inside an open house the icons of the surface around it stay (seen in the ruined house of the Blighted Village).
- Fallen: a body with nothing to take counts as found after 10 seconds, that was the whole case of bodies that never cleared. Taking anything from a body marks it too, only looking inside does not.
- Traps: the server asks the game whether a trap is still armed, traps that are not armed any more count as found, also when it happened before the mod. Two of 131 on this save, on the third act save none of 118.
- Things the party had before and sold, gave away or dropped count as found (the ruby of Arron was sold to that trader by the party). On this save that also gave 25 books.
- Traders: Liam and Volo cannot trade on this save and are off the map until they can. Lakrissa stays, the conversation has the Trade button. Okta has the same component and the name `FoodTrader` in the story, but at this stage of the story says one line and closes, so the button was not seen.
- Two scrolls near the grave of Kanon are hidden until the story brings them. The second half of the broken dagger and the apples are gone. Hidden things that need no shovel have an eye.

## Third round of Nexus feedback and missing houses (2026-12-28, verified in game unless noted)

Seen on an old Act 1 save and an Act 3 save with a mouse. Nothing here is released yet.

- Missing levels: the unpacker skipped the 24 `BGH_*` levels (Elfsong Tavern, Counting House and its vault, Sorcerous Sundries, Devil's Fee, Steel Watch Foundry and other houses of the Lower City) and the githyanki creche `Cre_GithCreche_D`. That adds 856 points, 731 in the city and 125 in the mountain pass. Compared with all objects of the running game, only camps, cutscenes and moving platforms are left out now. The points of the creche are unverified in game, none of the saves tried is inside it.
- Floors: rooms whose trigger gets a new id in the game had no height, so things above or below them landed on the wrong floor. They now take the height from the trigger in the level files (`GAME_FILES.md`). The two buried chests of the reports (owlbear cave, east of the Zhentarim hideout) show on the map, chests of the hideout stand in their rooms.
- What happened before the mod: the client does not know the state of objects far away. The server now sends what was opened and who lies dead with loot once per map (`Known.lua`), and checks objects the client cannot find. On the Act 1 save 216 places were marked, 134 bodies came to the map, among them the owlbear. Marks found in one go are sent as one message.
- Categories: stashes in plain sight are chests, caches in walls and floors are stashes with an eye, keys and traps no longer include egg clutches, helpers, chains, gates and platforms, levers named after traps are levers, graves with loot are remains, hostile talkers only belong to their fight.
- The grid no longer flashes when the map opens: the fallback of the patched style is 0 (the picture has no grid, the flash itself cannot be caught on a screenshot).
- Lute of Lihala and the 'Magic' Ring follow their holder and count as found once the party has them.

## Prototype of the collection: made gear (2026-12-28, verified in game with a mouse)

The prototype is not part of the mod in git.

- A "Craft" filter lists the 17 pieces of gear that are made, with the steps and the places of all parts. The button on the card goes to the next part each time.
- A place outside the current area of the map is not shown on it. The card and the list name the location instead ("Other location: Grymforge"), the button comes once the party is there. This holds for the whole collection.
- Checked: third act save (4 of 17 owned, the Adamantine Scale Mail among them), first act save from the surface and from Grymforge. Unverified: the parts of Dammon and of the second act on the map.

## Prototype of the collection: item types and order (2026-12-28, verified in game with a mouse, one pad and two pads)

- A row of slot pictures filters by type: all, one-handed, two-handed, ranged, shields, helmets, armour, cloaks, gloves, boots, amulets, rings, instruments. It sits in the "Items" tab and in the collection. Types without items in the current act are dimmed and skipped.
- Order: rarest first or nearest first. With nearest first the cells show the distance, places outside the current area come last with their location.
- Pad: LB and RB switch the type from anywhere in the window, the D-pad and the left stick move and repeat while held, X changes the order, Y hides found items. The pad panel has a "Collection" button in place of "Fights" for now.
- `ControllerAxisInput` cannot be prevented (`CanPreventAction` is false for sticks and triggers), so RT always opens the radial menu of the game. The collection closes when RT is pressed. LT and RT cannot be used inside a window.
- Buttons in a list have to be updated in place. When Lua clears and refills the collection of a list, the button under the cursor is a new element and the next click is lost until the mouse moves.
- The split screen window shows three rows of five, the full window four rows of six, nothing is cut.
- Open: one crash of the game right after both pads were unplugged in split screen and the mouse was clicked (access violation inside `bg3_dx11.exe`, a call into freed memory, no Lua error). Two repeats of the same steps did not crash. It looks like the crash of 2026-11-18 when switching from pad to mouse. Cause unknown.
- "Sword of Chaos" is listed twice on purpose: two swords drop.
- The tooltip of a map marker under the pad cursor stayed above the window. `IsHitTestVisible = false` on the map does not close an open tooltip, collapsing `PART_MarkerHolder` and `BG3A_Layer` while the window is open does.
- The shield button uses its own picture (`work/shield2.py`, `work/shield3.py`): the background is rebuilt from the other `c_slot_*` pictures, the shield is `Item_WPN_HUM_Shield_D_0` in their colours.
- The second act places were compared with the live world on a second act save: Dammon, the ritual circle, two pieces of infernal iron and the spear at the Nightsong are within a metre. The third piece (Gauntlet of Shar) was already taken there.
- 41 owners had no text handle and showed in English, now they use the names of the game. Kar'niss points to the ambush of the caravan instead of the storage room he waits in.

## Map layer performance (2026-12-28)

- Measured with the Script Extender messages "Dispatching user function call ... took" (only calls above about 2 ms are written). Before: the map tick took up to 451 ms, a full rebuild of about 1158 icons took 90 to 180 ms and ran every time somebody "came from another act", a body was added or an object went away.
- References to UI objects expire after the callback that made them. The layer kept icons between ticks, so moving an icon and refreshing a tooltip failed silently (`cannot set PosX: ... lifetime has expired` once in every log) and only a full rebuild put them right. Now the layer keeps positions and labels, not objects, and looks the icons up in the model again.
- A request to rebuild now takes away and adds only the icons that changed. A new district, a new companion and another panel size do not rebuild the layer either. A first build stops after 25 ms and goes on in the next tick.
- Category filters and the legend are applied when a setting changes and once in 8 ticks, the panel tree is walked once and only up to the parts that are needed.
- The server check for objects that are gone took 50 to 127 ms in one frame. It now asks for each object first and walks the rest of the world in parts of 300 every 50 ms.
- `tools/test/layer-lua.test.ts` runs the layer against a fake UI where references expire between callbacks.
- Panel counters are kept until something is found or the points change, and the panel walk skips the collection tree of the prototype.
- After, in three sessions with the same saves: act 2 max 25.6 ms, p95 8.3 ms; act 3 with split screen one tick of 283 ms (cause unknown, near the first model builds), otherwise 2 to 5 ms with two maps open; act 3 with the final build max 35.6 ms, median 3.8 ms, p95 13.3 ms. No `cannot set` or `lifetime` lines in the logs.
- Verified in game: F on the mouse now refreshes the tooltip of the hovered icon at once, icons of walking characters move, the panel counters are right.
- Prototype: when the game closed the map under an open collection, the window kept the pad. It now gives the pad back as soon as the map is not on screen (verified in game).
- The city map can stay black on its first opening until the game loads its picture from a slow disk. Opening the map again shows it. It was so before this work.
