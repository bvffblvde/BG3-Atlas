export interface MapGroup {
  main: string;
  prefix: string;
}

export const mapGroups: MapGroup[] = [
  { main: "WLD_Main_A", prefix: "WLD" },
  { main: "SCL_Main_A", prefix: "SCL" },
  { main: "CTY_Main_A", prefix: "CTY" },
  { main: "BGO_Main_A", prefix: "BGO" },
  { main: "CRE_Main_A", prefix: "CRE" },
  { main: "INT_Main_A", prefix: "INT" },
  { main: "END_Main", prefix: "END" },
  { main: "IRN_Main_A", prefix: "IRN" },
  { main: "TUT_Avernus_C", prefix: "TUT" },
  { main: "EPI_Main_A", prefix: "EPI" },
];

const serviceLevel = /^(PLT|CMP|CLT|LT|SYS|GLO|GUS|CAMP)_/i;
const mainLevels = new Set(mapGroups.map((g) => g.main));

export function isSubLevelOf(group: MapGroup, level: string): boolean {
  if (/_CIN_/i.test(level) || mainLevels.has(level)) return false;
  return level.startsWith(`${group.prefix}_`) || !serviceLevel.test(level);
}

export function sharedForeignLevels(levelsByMap: Record<string, string[]>): Set<string> {
  const counts = new Map<string, number>();
  for (const [main, levels] of Object.entries(levelsByMap)) {
    const prefix = mapGroups.find((g) => g.main === main)?.prefix ?? main.split("_")[0];
    for (const level of new Set(levels)) {
      if (level.startsWith(`${prefix}_`)) continue;
      counts.set(level, (counts.get(level) ?? 0) + 1);
    }
  }
  return new Set([...counts].filter(([, n]) => n > 1).map(([level]) => level));
}
