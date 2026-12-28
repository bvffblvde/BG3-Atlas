import { onlyFights } from "../lib/fights.ts";
import { describe, expect, it } from "vitest";
import { buildFights, isBystander, type FightMember } from "../lib/fights.ts";

function m(over: Partial<FightMember>): FightMember {
  return { id: "x", group: "g1", pos: [0, 0, 0], name: "Goblin", nameRu: "Гоблин", boss: false, level: 0, ambush: false, hostile: true, ...over };
}

describe("isBystander", () => {
  it("leaves out captives that never fight", () => {
    expect(isBystander("ACT0_TUT_CapturedCivilians")).toBe(true);
    expect(isBystander("Goblin_Raider")).toBe(false);
    expect(isBystander(undefined)).toBe(false);
  });
});

describe("buildFights", () => {
  it("makes one area per group with a centre, a padded radius and a counted label", () => {
    const [f] = buildFights("WLD", [m({ id: "a", pos: [0, 0, 0] }), m({ id: "b", pos: [10, 0, 0] }), m({ id: "c", pos: [5, 0, 10], name: "Bugbear", nameRu: "Багбир", level: 3 })]);
    expect(f.x).toBe(5);
    expect(f.z).toBeCloseTo(3.33, 1);
    expect(f.radius).toBeGreaterThanOrEqual(12);
    expect(f.label).toBe("Goblin ×2\nBugbear");
    expect(f.labelRu).toBe("Гоблин ×2\nБагбир");
    expect(f.more).toBe(0);
    expect(f.level).toBe(3);
    expect(f.members.sort()).toEqual(["a", "b", "c"]);
  });

  it("puts the boss first, one kind per line, at most five, counting the rest", () => {
    const names = ["Wolf", "Rat", "Bat", "Imp", "Owl", "Bear"];
    const [f] = buildFights("WLD", [m({ id: "0", name: "Dror", boss: true }), ...names.map((n, i) => m({ id: String(i + 1), name: n }))]);
    expect(f.label.split("\n")[0]).toBe("Dror");
    expect(f.label.split("\n")).toHaveLength(5);
    expect(f.more).toBe(2);
  });

  it("splits a group whose members stand far apart into several areas", () => {
    const fights = buildFights("WLD", [m({ id: "a", pos: [0, 0, 0] }), m({ id: "b", pos: [20, 0, 0] }), m({ id: "c", pos: [200, 0, 0] })]);
    expect(fights.map((f) => f.members.length).sort()).toEqual([1, 2]);
    expect(new Set(fights.map((f) => f.id)).size).toBe(2);
  });

  it("is hostile when any member is, marks ambushes and gives a small group a minimum size", () => {
    const [f] = buildFights("WLD", [m({ id: "a", hostile: false }), m({ id: "b", hostile: true, ambush: true })]);
    expect(f.hostile).toBe(true);
    expect(f.ambush).toBe(true);
    const [solo] = buildFights("WLD", [m({ id: "s", group: "g2" })]);
    expect(solo.radius).toBe(10);
  });
});

describe("onlyFights", () => {
  it("leaves hostile talkers and beasts to the fight they belong to", () => {
    expect(onlyFights("quest_npc", true)).toBe(true);
    expect(onlyFights("animal", true)).toBe(true);
  });

  it("keeps friendly talkers, bosses and traders", () => {
    expect(onlyFights("quest_npc", false)).toBe(false);
    expect(onlyFights("boss", true)).toBe(false);
    expect(onlyFights("trader", true)).toBe(false);
    expect(onlyFights(undefined, true)).toBe(false);
  });
});
