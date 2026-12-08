import { attr, findAll, type LsxNode } from "./lsx.ts";

export interface Faction {
  id: string;
  name: string;
  parent: string | undefined;
}

export interface Relation {
  source: string;
  target: string;
  value: number;
}

const emptyGuid = "00000000-0000-0000-0000-000000000000";

export function readFactions(roots: LsxNode[]): Faction[] {
  return findAll(roots, "Faction")
    .map((n) => ({ id: attr(n, "UUID") ?? "", name: attr(n, "Faction") ?? "", parent: attr(n, "ParentGuid") }))
    .filter((f) => f.id !== "")
    .map((f) => ({ ...f, parent: f.parent && f.parent !== emptyGuid ? f.parent : undefined }));
}

export function readRelations(roots: LsxNode[]): Relation[] {
  return findAll(roots, "Relation")
    .map((n) => ({ source: attr(n, "Source") ?? "", target: attr(n, "Target") ?? "", value: Number(attr(n, "Value") ?? "50") }))
    .filter((r) => r.source !== "" && r.target !== "");
}

export class FactionIndex {
  private readonly byId = new Map<string, Faction>();
  private readonly relations = new Map<string, number>();

  constructor(factions: Faction[], relations: Relation[], private readonly player: string) {
    for (const f of factions) if (!this.byId.has(f.id)) this.byId.set(f.id, f);
    for (const r of relations) {
      const key = `${r.source}|${r.target}`;
      if (!this.relations.has(key)) this.relations.set(key, r.value);
    }
  }

  name(id: string): string | undefined {
    return this.byId.get(id)?.name;
  }

  private chain(id: string): string[] {
    const out: string[] = [];
    let cur: string | undefined = id;
    while (cur && !out.includes(cur)) {
      out.push(cur);
      cur = this.byId.get(cur)?.parent;
    }
    return out;
  }

  private relation(a: string, b: string): number | undefined {
    for (const x of this.chain(a)) {
      for (const y of this.chain(b)) {
        const v = this.relations.get(`${x}|${y}`);
        if (v !== undefined) return v;
      }
    }
    return undefined;
  }

  hostileToPlayer(faction: string | undefined): boolean {
    if (!faction) return false;
    const v = this.relation(faction, this.player) ?? this.relation(this.player, faction);
    return v === 0;
  }
}
