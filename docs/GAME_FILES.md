# Game files: real paths

Verified 2026-11-15.

## Installation

- Steam: `C:\Program Files (x86)\Steam` (registry `HKCU\Software\Valve\Steam\SteamPath`).
- Steam libraries are listed in `<SteamPath>\steamapps\libraryfolders.vdf`.
- BG3 (appid 1086940, buildid 25605617, Patch 8 HotFix 10): `<SteamLibrary>\steamapps\common\Baldurs Gate 3`.
- A leftover folder from an old install may exist in another library: only logs and crash dumps, no paks.

## Paks (`Data\`)

| Pak | Size, MB | Contents (hypothesis before unpacking) |
|---|---|---|
| Game.pak | 1065 | GUI (XAML, map textures), scripts |
| Gustav.pak | 12576 | levels, templates, stats of the main campaign |
| GustavX.pak | 177 | patches to Gustav |
| Shared.pak | 155 | shared templates and levels |
| Engine.pak | 7 | engine |
| Icons.pak | 26 | icons |
| Patch8_HotFix9.pak, Patch8_HotFix10.pak | 130, 126 | hotfixes, override files above |
| Gustav_Textures.pak, Textures*.pak, VirtualTextures*.pak | many GB | textures, not unpacked in full |

Localization: `Data\Localization\English.pak` (14 MB), `Data\Localization\Russian\Russian.pak` (17 MB).

## User data

- `%LOCALAPPDATA%\Larian Studios\Baldur's Gate 3\Mods\`: mod paks (installed through the in-game mod manager).
- `%LOCALAPPDATA%\Larian Studios\Baldur's Gate 3\PlayerProfiles\Public\modsettings.lsx`: mod order.
- Mods that change the game's XAML (UI overhaul mods) can conflict with the map layer. Keep this in mind for compatibility.

## Script Extender

- `bin\` had no `DWrite.dll` at the time of the check: Script Extender was not installed.

## Inside the paks (verified by unpacking)

UI (`Game.pak`):
- `Mods/MainUI/GUI/Pages/JournalMap.xaml`, `Minimap.xaml`, `OverviewMap.xaml` and the `_c` versions for gamepad.
- `Mods/MainUI/GUI/StateMachines/Keyboard.xaml`, `Controller.xaml`: UI state machines.
- `Public/Game/GUI/Theme/DefaultShared.Styles.xaml`: the `MapMarkerIconStyle` style (line 2013), marker icon selection.
- `Public/Game/GUI/Theme/DefaultTheme.Styles.xaml`: the `Map.MarkerDataTemplate` and `Map.MiniMarkerDataTemplateInAndOutViewport` templates.
- `Public/Game/GUI/Library/DataTemplates.xaml`, `Tooltips.xaml` (the `ls:MapMarker` tooltip, around line 9121).
- `Public/Game/GUI/Assets/Map/`, `Assets/Minimap/`: map interface textures (frames, buttons, legend), plus colorblind variants.

Levels (`Gustav.pak`), using Act 1 as an example:
- `Mods/Gustav/Levels/WLD_Main_A/{Items,Characters,Triggers,Scenery,Splines,LevelTemplates}/_merged.lsf`: most of the objects.
- `Mods/GustavDev/Levels/WLD_Main_A/...`: additions, the same folders, plus `WorldMap/`, `meta.lsf` (level bounds `LevelBounds`).
- `Mods/GustavDev/Levels/WLD_Main_A/WorldMap/MiniMap.lsf` and `<TriggerId>.lsf`: `WorldMapMetaData`, the world-to-map binding and submaps.
- `Mods/Honour/Levels/WLD_Main_A/`: Honour mode changes.
- WorldMap also exists for other levels: `CTY_Main_A`, `SCL_Main_A`, `BGO_Main_A`, `END_Main`, `CRE_Main_A`, `INT_Main_A`, `TUT_Avernus_C`, `IRN_Main_A`, `EPI_Main_A`.

Templates: `Public/{Shared,SharedDev,Gustav,GustavDev,GustavX,Honour}/RootTemplates/_merged.lsf` (Shared and SharedDev in `Shared.pak`, GustavX in `GustavX.pak`, the rest in `Gustav.pak`).

Localization: `Localization/English/english.loca` in `English.pak`; extra texts `Mods/Gustav*/Localization/*.lsf` in `Gustav.pak` (books, subregions, waypoints).

Sublevels: `WLD_Main_A` attaches sublevels as objects with `Type="LevelTemplate"` in `<L>/LevelTemplates/_merged.lsf`; their root template contains `SubLevelName`. Sublevel objects use local coordinates, world = LT position + LT rotation. For Wilderness these are 39 folders `Mods/Gustav/Levels/WLD_*` (plus `GustavDev`), for example `WLD_GoblinCamp_D`, `WLD_Underdark_C`, `WLD_RangerCamp_I` (Druid Grove), `WLD_Plains_D`, `WLD_Forest_G`, `WLD_HagLair_D`.

Stats: `Public/{Shared,SharedDev,Gustav,GustavDev,GustavX,Honour,HonourX}/Stats/Generated/Data/*.txt`. Tags: `Public/{Shared,SharedDev,Gustav,GustavDev,GustavX}/Tags/<guid>.lsf`.

Localization: base files `Localization/English/english.loca` (`English.pak`) and `Localization/Russian/russian.loca` (`Localization/Russian/Russian.pak`). Gender variants (`*_to_F`, `Gender/...`) lie next to them and are not used.

`npm run unpack` lays out everything needed in `work/unpacked/lsx/` (lsx and txt by their paths inside the paks) and `work/unpacked/loca/{english,russian}.xml`.

`Public/*/Levelmaps/*.lsx` is unrelated to the map: it is level scaling, experience and gold.

## Crypt under the overgrown ruins (Act 1)

- Live level: `Mods/Gustav/Levels/WLD_Chapel_Push`, attached by the LevelTemplate `WLD_Chapel` (template `65633591-0aff-40af-a9e1-03095d19add7`, `SubLevelName = WLD_Chapel_Push`) in `WLD_Main_A/LevelTemplates`.
- `Mods/Gustav/Levels/WLD_Chapel_H`: an unused copy of Push with different item UUIDs, do not extract.
- `LTN_*` triggers are `TriggerLighting` (template `LightingTrigger`), they do not load levels.

## Waypoints

- Objects: items in `Mods/Gustav/Globals/WLD_Main_A/Items` and `Mods/GustavDev/Globals/{SCL,BGO,CTY,CRE}_Main_A/Items` (templates `BLD_GEN_WaypointShrine_A`, `Helper_Waypoint_A`, the template has `AnubisConfigName = WaypointShrine`). The `*_WaypointShrine_geo` decorations in Scenery are visuals only.
- Key to object link: facts `DB_WaypointInfo("<Act>","WAYP_*",(ITEM)<name>_<uuid>,(TRIGGER)...)` in `Mods/Gustav/Story/RawFiles/Goals/_Gustav_Waypoints_Act1.txt` and `Mods/GustavDev/Story/RawFiles/Goals/_Gustav_Waypoints.txt` (some facts have no `(ITEM)`). 40 facts.
- Names: `Mods/Gustav/Localization/Waypointshrines.lsx` and `Mods/GustavDev/Localization/Waypointshrines2.lsx`, `TranslatedStringKey` nodes (`UUID` = the `WAYP_*` key, `Content` = handle).
- Globals also hold other global level objects (story NPCs, merchants, unique items), the extractor reads them together with the level's items and characters.
- Death loot of characters: node `Treasures` with `TreasureItem` children in `Levels/*/Characters`, `Globals/*/Characters` and root templates. It is separate from `InventoryList`.
- Quest journal: `Mods/GustavDev/Story/Journal/` in `Gustav.pak` (`quest_prototypes.lsx`, `objective_prototypes.lsx`, `Markers/*.lsx`). Rewards are in `QuestStep` under `QuestRewardTables` and `QuestRewardOptionalTables`, markers name their target object.

## State of the running game (Script Extender, server side)

- `Osi.IsTrapArmed(item)`: 1 armed, 0 disarmed or fired, nil for things that are not there.
- `entity.CanTrade`: the game offers the Trade button. `entity.Trader`: the character has the TRADER tag, some of these cannot trade yet (Brem).
- `entity.ServerOwneeHistory.PreviousOwner`: the owner before the current one, survives saving. A member of the party there means the party had the item.
- `CharacterLootedCharacter(player, body)` fires when something is taken from a body, not when the body is opened.
- `WorldMapData.ShroudImageUri` as an `OpacityMask` is opaque where the map is explored and transparent in the fog. The mask follows the size of the element without its render transform, so it must sit on a frame of the size of `MapImage`. A `VisualBrush` is not supported as a mask. A mask can not be set to nil from Lua, a solid brush takes it off.

## Rooms, renamed objects and what the client knows (verified in the running game, 2026-12-28)

- The houses of the Lower City are levels of their own with the prefix `BGH_` (`Mods/GustavDev/Levels/BGH_*`, 24 levels), the githyanki creche is `Cre_GithCreche_D` (not `CRE_`, the pattern of the unpacker is case sensitive). The rest of the objects in the game that our files do not name belong to camps (`CMP_`), cutscenes (`_CIN_`), moving platforms (`PLT_`) and service levels.
- A room of the map is a trigger of the type `FloorTrigger` with `BuildingUUID`, `Floor` and `Extents` or `Points` with `Height`. When the game places a level inside another one it can give triggers and objects new ids (third group starts with 8), so the `TriggerId` in `WorldMap/*.lsf` is not in any `Triggers` file. The same room is found by building, floor and position. The id from the files stays in `OriginalTemplate.OriginalTemplate` of the object on the server.
- Bounds in the running game: server entity of the trigger, `TriggerArea.Bounds.field_40` (min) and `field_4C` (max). Our boxes match them within 0.6 for 56 of 59 rooms of `WLD_Main_A` and 170 of 173 of `CTY_Main_A`. The others are the two copies of the lair of the hag, the camp cellar, the chapel camp and the astral skull.
- The client gets most components of an object only near the party. Far away it still has the entity with `Uuid` and `Transform`, but not `HasOpened`, `Health`, `InventoryOwner` or `GameObjectVisual`. On an old Act 1 save the server had 486 opened objects, the client 118. An object with a new id looks missing on the client, so only the server can tell that something is gone.

## Recipes, made gear and location names (2026-12-28)

- Recipes are in `Public/{Shared,SharedDev,Gustav,GustavDev}/Stats/Generated/ItemCombos.txt` of `Shared.pak` and `Gustav.pak`: `new ItemCombination` with `Object N` and `Transform N`, then `new ItemCombinationResult` with `Result N`. 251 in total, most are alchemy, dyes and quest puzzles.
- Gear made by recipe: six Adamantine pieces, three Sussur weapons, Vision of the Absolute, Mourning Frost, the Hellfire Engine Crossbow, the Magic Ring and the Shadow Lantern. The forge itself hands out its pieces through `DB_UND_AdamantineForge_Result`.
- Gear made by Dammon in the second act: `HAV_TieflingSurvivors_Weaponsmith.lsj` takes one infernal iron per piece in a fixed order: armour, helmet, gloves.
- Limits: two mithral veins for six moulds, one Sussur bark for three weapons.
- `SCL_Main_A` keeps story items in a store room (map z below about -1380): the Flawed Helldusk set, both spears of Shadowheart, Khalid's Gift. Their placed position is not where the player gets them.
- Location names: `DB_Subregion(trigger, key, crime, priority)` in the story goals, the shape of the trigger in `Triggers/_merged.lsx`, the text of the key in `Mods/Gustav*/Localization/*Subregions.lsf`. The smallest shape around a point gives the same name the game shows.
- The game map does not scroll past the area the player is in or has seen.

## Slot pictures and pad buttons

- Pictures of the equipment slots: `Public/Game/GUI/Assets/CharacterPanel_c/c_slot_*` (164x164, no shield) and `CharacterPanel/EquipSlots/EQ_*` (100x100, framed). White glyphs of weapons, armour and the shield: `Shared/ProficiencyIcons/ico_proficiency_*` (60x60).
- `noesis:Element.BlendingMode="Additive"` works on an `Image` and brightens the dark slot pictures.
- A fixed pad button without an input event: an `Image` with the style `ButtonHint.ImageSwitcher.XBox` and `Tag` set to `LeftShoulder`, `ButtonA` and so on. Switch the style to `.PS5` or `.Switch` by `DataContext.Data.ControllerType` of the `ls:UIWidget` (`Library/ControllerHints.xaml`). PlayStation and Switch pictures are unverified in game.

## UI objects from Lua (verified in the running game, 2026-12-28)

- A reference to a Noesis UI object is valid only inside the callback that got it. Later reads and writes fail with `lifetime has expired`, so keep ids and values and look the object up again.
- `coll[i] = nil` takes one item out of an observable collection.
- Tooltips of map icons on the pad live in the icon holders. `IsHitTestVisible = false` does not close an open one, collapsing `PART_MarkerHolder` does.
