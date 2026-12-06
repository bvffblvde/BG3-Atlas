export interface TreasureSubtable {
  spec: string;
  refs: string[];
}

export interface TreasureTable {
  name: string;
  subtables: TreasureSubtable[];
}

export interface TreasureItem {
  stat: string;
  sure: boolean;
}

export function parseTreasure(text: string): TreasureTable[] {
  const out: TreasureTable[] = [];
  let table: TreasureTable | undefined;
  let sub: TreasureSubtable | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    let m = line.match(/^new treasuretable "([^"]*)"/);
    if (m) {
      table = { name: m[1], subtables: [] };
      sub = undefined;
      out.push(table);
      continue;
    }
    if (!table) continue;
    if ((m = line.match(/^new subtable "([^"]*)"/))) {
      sub = { spec: m[1].replace(/\s+/g, ""), refs: [] };
      table.subtables.push(sub);
    } else if ((m = line.match(/^object category "([^"]*)"/)) && sub) {
      sub.refs.push(m[1]);
    }
  }
  return out;
}

function draws(spec: string): number[] {
  return spec
    .split(";")
    .map((part) => Number(part.split(",")[0]))
    .filter((n) => Number.isFinite(n));
}

function subtableSure(sub: TreasureSubtable): boolean {
  if (sub.spec === "-1") return true;
  const counts = draws(sub.spec);
  return sub.refs.length === 1 && counts.length > 0 && counts.every((n) => n >= 1);
}

export class TreasureIndex {
  private readonly byName = new Map<string, TreasureTable>();

  constructor(tables: TreasureTable[]) {
    for (const t of tables) if (!this.byName.has(t.name)) this.byName.set(t.name, t);
  }

  items(name: string): TreasureItem[] {
    const found = new Map<string, boolean>();
    const walk = (table: string, sure: boolean, seen: Set<string>) => {
      const t = this.byName.get(table);
      if (!t || seen.has(table)) return;
      const next = new Set(seen).add(table);
      for (const sub of t.subtables) {
        const subSure = sure && subtableSure(sub);
        for (const ref of sub.refs) {
          if (ref.startsWith("I_")) {
            const stat = ref.slice(2);
            found.set(stat, (found.get(stat) ?? false) || subSure);
          } else if (ref.startsWith("T_")) {
            walk(ref.slice(2), subSure, next);
          }
        }
      }
    };
    walk(name, true, new Set());
    return [...found].map(([stat, sure]) => ({ stat, sure }));
  }
}
