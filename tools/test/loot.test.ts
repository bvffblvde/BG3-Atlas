import { describe, expect, it } from "vitest";
import { lootFor, rarityCode, type LootSources } from "../lib/loot.ts";

const sources: LootSources = {
  templateStat: (id) => ({ t_ring: "ARM_Ring", t_junk: "OBJ_Junk" })[id],
  tableItems: (name) =>
    name === "Chest"
      ? [
          { stat: "WPN_Sword", sure: false },
          { stat: "WPN_Legend", sure: true },
          { stat: "OBJ_Junk", sure: true },
        ]
      : [],
  rarity: (stat) => ({ ARM_Ring: "Rare", WPN_Sword: "Uncommon", WPN_Legend: "Legendary", OBJ_Junk: "Common", OBJ_Potion: "Rare" })[stat],
  type: (stat) => (stat.startsWith("WPN") ? "Weapon" : stat.startsWith("ARM") ? "Armor" : "Object"),
  name: (stat, lang) => `${stat}-${lang}`,
};

describe("rarityCode", () => {
  it("maps the game rarities to 1..4 and everything else to 0", () => {
    expect(["Uncommon", "Rare", "VeryRare", "Legendary", "Common", "", undefined].map((r) => rarityCode(r))).toEqual([1, 2, 3, 4, 0, 0, 0]);
  });
});

describe("lootFor", () => {
  it("lists placed and table items of uncommon or better, rarest first", () => {
    expect(lootFor(["t_ring", "t_junk"], ["Chest"], sources)).toEqual([
      { name: "WPN_Legend-en", nameRu: "WPN_Legend-ru", rarity: 4, sure: true },
      { name: "ARM_Ring-en", nameRu: "ARM_Ring-ru", rarity: 2, sure: true },
      { name: "WPN_Sword-en", nameRu: "WPN_Sword-ru", rarity: 1, sure: false },
    ]);
  });

  it("leaves out potions, arrows and other objects even when they are rare", () => {
    const potions: LootSources = { ...sources, tableItems: () => [{ stat: "OBJ_Potion", sure: true }] };
    expect(lootFor([], ["X"], potions)).toEqual([]);
  });

  it("skips items the game gives no name", () => {
    const nameless: LootSources = { ...sources, name: (stat, lang) => (stat === "WPN_Legend" ? undefined : `${stat}-${lang}`) };
    expect(lootFor([], ["Chest"], nameless).map((l) => l.name)).toEqual(["WPN_Sword-en"]);
  });

  it("caps the list and returns nothing for ordinary loot", () => {
    const many: LootSources = { ...sources, tableItems: () => Array.from({ length: 9 }, (_, i) => ({ stat: `WPN_${i}`, sure: true })), rarity: () => "Rare" };
    expect(lootFor([], ["X"], many)).toHaveLength(5);
    expect(lootFor(["t_junk"], [], sources)).toEqual([]);
  });

  it("counts an item as sure when any source drops it for sure", () => {
    const both: LootSources = { ...sources, templateStat: () => "WPN_Sword" };
    expect(lootFor(["t_any"], ["Chest"], both).find((l) => l.name === "WPN_Sword-en")?.sure).toBe(true);
  });
});

describe("lootFor with worn equipment", () => {
  it("adds extra items such as a character's equipment", () => {
    expect(lootFor([], [], sources, [{ stat: "WPN_Legend", sure: true }]).map((l) => l.name)).toEqual(["WPN_Legend-en"]);
  });
});
