import type { TreasureItem } from "./treasure.ts";

export interface EquipmentSet {
  name: string;
  groups: string[][];
}

export function parseEquipment(text: string): EquipmentSet[] {
  const out: EquipmentSet[] = [];
  let set: EquipmentSet | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    let m = line.match(/^new equipment "([^"]*)"/);
    if (m) {
      set = { name: m[1], groups: [] };
      out.push(set);
      continue;
    }
    if (!set) continue;
    if (line === "add equipmentgroup") set.groups.push([]);
    else if ((m = line.match(/^add equipment entry "([^"]*)"/)) && set.groups.length > 0) set.groups[set.groups.length - 1].push(m[1]);
  }
  return out;
}

export class EquipmentIndex {
  private readonly byName = new Map<string, EquipmentSet>();

  constructor(sets: EquipmentSet[]) {
    for (const s of sets) if (!this.byName.has(s.name)) this.byName.set(s.name, s);
  }

  items(name: string): TreasureItem[] {
    const set = this.byName.get(name);
    if (!set) return [];
    return set.groups.flatMap((g) => g.map((stat) => ({ stat, sure: g.length === 1 })));
  }
}
