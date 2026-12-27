# Unique items: the "Items" tab and the collection

Version 1.4 (the tab), 1.4 or 1.5 (the collection). Status: waiting for the maintainer's approval.

## Why

Players asked where unique gear and quest rewards are. The map shows where things lie, but not "what can I still get in this act and where". Today 268 of 734 names of uncommon or better gear can be found on the map, and only by hovering the right chest.

## Goals

- From the map, in a few clicks, see every special weapon, armour and piece of jewellery of the current map, nearest first, and jump to its place.
- One screen with the whole collection: what the party has, what is left, where it is.
- The same on mouse, gamepad and split screen.
- Names and pictures come from the running game, in its language.

## Not goals

- Plain +1 and +2 gear, consumables, scrolls, dyes, camp clothes.
- Items nobody can get (75 names used nowhere in the game).
- More icons on the map. The map is already dense.
- Build advice or item stats: the game's own tooltip is better at that.

## What would make it a failure

- Spoilers for acts the player has not reached.
- A place that is wrong. An item without a certain place says so.
- A list that opens slowly or makes the map stutter.

## Approaches

Four were drawn (`1` richer cards, `2` a new icon category, `3` a separate collection screen, `4` a tab in the Atlas panel).

1. Richer cards only. Cheapest, but the player still has to know where to look.
2. New category with item icons. Visible at once, but adds up to hundreds of icons to a full map.
3. Collection screen. Best overview, but far from the map.
4. Tab in the panel. Best while exploring, but no overview over the acts.

Chosen by the maintainer: 3 and 4 together. The tab for "what is near me", the collection for "what is left".

A throwaway build proved the technical side in the game, see "Probe for 1.4" in `docs/PROGRESS.md`.

## The tab "Items"

```
+-------------------------------+
|  [ Points ]      [ Items ]    |
|  search: name or place        |
|  On this map          3 / 41  |
|  [pic] Boots of ...           |
|        Grat, trader     25 m  |
|  [pic] Gloves of Archery      |
|        Grat, trader     25 m  |
|  [pic] Shield ...       found |
|  ...                          |
|  [ Hide found ]  [ Collection]|
+-------------------------------+
```

- Lists the items of the open map only, nearest to the player first. Found ones go to the bottom, dimmed.
- A row: picture with the rarity frame, name in the rarity colour, the source (chest, trader, enemy, quest), the distance.
- Selecting a row moves the map to the place and puts one marker there with the item picture. Nothing else is added to the map. The marker goes away with the tab.
- The existing search field filters the list by item name and by source name.
- Gamepad: LB and RB keep their meaning, the tab is one more focusable row at the top of the panel. A selects, the map moves under the cursor, B goes back to the list.
- The chosen tab is remembered per player.

## The collection

- A window over the map in the frame of the game, about 2880x1690 on the 4K canvas, 6 columns, 2 in split screen.
- Filters: act, kind (weapon, armour, jewellery), hide found. Counter "found 23 of 187" for what is shown.
- On the right: large picture, name, rarity, kind, "Where to get it" with source, area and act, the button "Show on the map". The button works for the open map. For another map it says which one to open.
- Mouse: click and wheel. Gamepad: D-pad, LB and RB for pages, A shows the place, B closes only this window.

## Spoilers

- Acts the party has not reached are hidden in both views. The collection says "Acts 2 and 3 are hidden" and has a button to show them. The choice is stored per campaign, off by default.
- An item is never announced by a pop-up.

## What counts as found

- The party or the camp chest holds it, or held it once. The server looks through the inventories of `PartyMember` and `CampChest` when the map opens and after items change hands, and remembers what it saw. A sold item stays found.
- It can be marked by hand like a point.

## Where the data comes from

One record per item name: stat, root template (picture and name), rarity, kind, act, and a list of places. A place has a source, the point it belongs to or its own coordinates, the map, and whether the drop is certain.

| Source | Names | Work |
|---|---|---|
| Already on a point | 268 | Collect from the point data |
| On a point but not shown | 41 | Raise the limit, read `Treasures` |
| Trader stock | 115 | Trade tables and `PROC_SetCustomTradeTreasure` |
| Characters without a point | 104 | New hidden places with coordinates |
| Story tables | 53 | Match the goal that hands them out |
| Death loot | 16 | Read `Treasures` of characters |
| Quest rewards | 26 | 23 tables, giver matched by hand in `data/quest-rewards.yaml` |
| Forged or made | 11 | By hand: forge, crafting table |
| Only in random tables | 33 | Shown in the collection as "random loot" |

The numbers overlap a little. The extractor prints how many names ended up with a place, and the build stops when a place points to an unknown map.

Cards of traders, characters and chests get the same data, so hovering a trader shows what is special in the stock ("sells", "drops", "reward for ...").

## Limits

- Stock of a trader can depend on the act and on the story. The card says "may appear later" when the table is set by the story.
- Items of other mods are not listed.
- If an item was destroyed or its owner is gone, the list still shows it. Hiding by hand works.

## Order of work

1. Data: read `Treasures`, traders, story tables, rewards. Report and tests.
2. Server: owned items and the reached act.
3. The tab, the marker, moving the map. Mouse, then gamepad, then split screen.
4. Texts in all 15 languages.
5. Check in game on saves of all three acts. After this step 1.4 can be released.
6. The collection.

## Decided by me, say so if you disagree

- "Found" means "had it once", so selling does not bring the item back.
- Random loot appears only in the collection, not in the tab.
- Companion starting gear is not listed, it cannot be missed.
- The tab does not list items of neighbouring maps, the collection does.
