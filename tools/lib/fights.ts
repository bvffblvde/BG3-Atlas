import type { Vec3 } from "./transform.ts";

export interface FightMember {
  id: string;
  group: string;
  pos: Vec3;
  name: string;
  nameRu: string;
  boss: boolean;
  level: number;
  ambush: boolean;
  hostile: boolean;
}

export interface Fight {
  id: string;
  map: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  label: string;
  labelRu: string;
  hostile: boolean;
  level: number;
  ambush: boolean;
  members: string[];
  more: number;
}

export const linkDistance = 30;
export const minRadius = 10;
export const radiusPadding = 6;
export const labelNames = 5;

export function isBystander(faction: string | undefined): boolean {
  return /Captured/i.test(faction ?? "");
}

export function onlyFights(category: string | undefined, hostile: boolean): boolean {
  return hostile && (category === "quest_npc" || category === "animal");
}

function cluster(members: FightMember[]): FightMember[][] {
  const left = [...members];
  const out: FightMember[][] = [];
  while (left.length > 0) {
    const group = [left.shift()!];
    for (let i = 0; i < group.length; i++) {
      for (let j = left.length - 1; j >= 0; j--) {
        const a = group[i].pos;
        const b = left[j].pos;
        if (Math.hypot(a[0] - b[0], a[2] - b[2]) <= linkDistance) group.push(...left.splice(j, 1));
      }
    }
    out.push(group);
  }
  return out;
}

function kinds(members: FightMember[], key: "name" | "nameRu"): string[] {
  const counts = new Map<string, { n: number; boss: boolean }>();
  for (const mem of members) {
    const c = counts.get(mem[key]) ?? { n: 0, boss: false };
    c.n++;
    c.boss ||= mem.boss;
    counts.set(mem[key], c);
  }
  return [...counts]
    .sort((a, b) => Number(b[1].boss) - Number(a[1].boss) || b[1].n - a[1].n || a[0].localeCompare(b[0]))
    .map(([name, c]) => (c.n > 1 ? `${name} ×${c.n}` : name));
}

const round = (v: number) => Math.round(v * 100) / 100;

export function buildFights(map: string, members: FightMember[]): Fight[] {
  const byGroup = new Map<string, FightMember[]>();
  for (const mem of members) {
    const list = byGroup.get(mem.group) ?? [];
    list.push(mem);
    byGroup.set(mem.group, list);
  }
  const out: Fight[] = [];
  for (const [group, list] of byGroup) {
    cluster(list).forEach((part, k) => {
      const n = part.length;
      const x = part.reduce((s, p) => s + p.pos[0], 0) / n;
      const y = part.reduce((s, p) => s + p.pos[1], 0) / n;
      const z = part.reduce((s, p) => s + p.pos[2], 0) / n;
      const spread = Math.max(...part.map((p) => Math.hypot(p.pos[0] - x, p.pos[2] - z)));
      out.push({
        id: `${group}#${k}`,
        map,
        x: round(x),
        y: round(y),
        z: round(z),
        radius: n === 1 ? minRadius : round(Math.max(minRadius, spread + radiusPadding)),
        label: kinds(part, "name").slice(0, labelNames).join("\n"),
        labelRu: kinds(part, "nameRu").slice(0, labelNames).join("\n"),
        hostile: part.some((p) => p.hostile),
        level: Math.max(0, ...part.map((p) => p.level)),
        ambush: part.some((p) => p.ambush),
        members: part.map((p) => p.id),
        more: Math.max(0, kinds(part, "name").length - labelNames),
      });
    });
  }
  return out;
}
