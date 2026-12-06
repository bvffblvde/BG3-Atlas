import type { TreasureItem } from "./treasure.ts";

export interface LootItem {
  name: string;
  nameRu: string;
  rarity: number;
  sure: boolean;
}

export interface LootSources {
  templateStat: (templateId: string) => string | undefined;
  tableItems: (table: string) => TreasureItem[];
  rarity: (stat: string) => string | undefined;
  type: (stat: string) => string | undefined;
  name: (stat: string, lang: "en" | "ru") => string | undefined;
}

const gearTypes = new Set(["Weapon", "Armor"]);

const codes: Record<string, number> = { Uncommon: 1, Rare: 2, VeryRare: 3, Legendary: 4 };

export const lootLimit = 5;

export function rarityCode(rarity: string | undefined): number {
  return rarity ? (codes[rarity] ?? 0) : 0;
}

export function lootFor(contents: string[], tables: string[], src: LootSources, extra: TreasureItem[] = []): LootItem[] {
  const found = new Map<string, boolean>();
  for (const id of contents) {
    const stat = src.templateStat(id);
    if (stat) found.set(stat, true);
  }
  for (const table of tables) {
    for (const item of src.tableItems(table)) found.set(item.stat, (found.get(item.stat) ?? false) || item.sure);
  }
  for (const item of extra) found.set(item.stat, (found.get(item.stat) ?? false) || item.sure);
  return [...found]
    .filter(([stat]) => gearTypes.has(src.type(stat) ?? ""))
    .map(([stat, sure]) => ({ stat, sure, rarity: rarityCode(src.rarity(stat)) }))
    .filter((l) => l.rarity > 0 && src.name(l.stat, "en") !== undefined)
    .sort((a, b) => b.rarity - a.rarity || Number(b.sure) - Number(a.sure) || a.stat.localeCompare(b.stat))
    .slice(0, lootLimit)
    .map((l) => ({ name: src.name(l.stat, "en") ?? l.stat, nameRu: src.name(l.stat, "ru") ?? src.name(l.stat, "en") ?? l.stat, rarity: l.rarity, sure: l.sure }));
}
