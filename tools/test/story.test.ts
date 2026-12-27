import { describe, expect, it } from "vitest";
import { applyStory, parseStory } from "../lib/story.ts";
import type { Point } from "../lib/points.ts";

const id = (n: number) => `0000000${n}-0000-0000-0000-000000000000`;
const goal = [
  "INITSECTION",
  `SetOnStage(S_Letter_${id(1)}, 0);`,
  `PROC_SetOnStage((ITEM)S_Sword_${id(2)}, 0);`,
  `DB_GiveItemToEvent((ITEM)S_Sickle_${id(3)}, (FLAG)UND_Event_${id(9)});`,
  `DB_ShovelArea((ITEM)S_Mound_${id(4)},(ITEM)S_Chest_${id(5)});`,
  `//SetOnStage(S_Commented_${id(6)}, 0);`,
  "KBSECTION",
  "THEN",
  `PROC_ToInventoryAndOnStage(S_Letter_${id(1)}, S_Player);`,
  `SetOnStage(S_Sword_${id(2)}, 1);`,
  `SetOnStage(S_Later_${id(7)}, 0);`,
  `NOT DB_ShovelArea(S_Other_${id(6)}, _);`,
  "EXITSECTION",
].join("\r\n");

const point = (n: number, over: Partial<Point> = {}) => ({ id: id(n), category: "notable", flags: [], ...over }) as unknown as Point;

describe("story scripts", () => {
  const roles = parseStory([goal]);

  it("drops items that start off stage and only ever go to an inventory", () => {
    expect(applyStory([point(1)], roles)).toEqual([]);
  });

  it("keeps but notes items given by an event or put on stage later", () => {
    expect(applyStory([point(2), point(3)], roles).map((p) => p.flags)).toEqual([["story"], ["story"]]);
  });

  it("merges a dig spot with its buried chest and keeps a mound without one", () => {
    expect(applyStory([point(4), point(5)], roles).map((p) => p.id)).toEqual([id(5)]);
    expect(applyStory([point(4)], roles).map((p) => p.id)).toEqual([id(4)]);
  });

  it("shows one point for the halves of an item the story puts on stage side by side", () => {
    const halves = parseStory([["INITSECTION", `SetOnStage(S_Tip_${id(1)}, 0);`, `SetOnStage(S_Handle_${id(2)}, 0);`, "KBSECTION", `SetOnStage(S_Tip_${id(1)}, 1);`, `SetOnStage(S_Handle_${id(2)}, 1);`].join("\n")]);
    const half = (n: number, x: number, name = "Broken Dagger") => point(n, { name, map: "M", pos: { x, y: 0, z: 0 } } as Partial<Point>);
    expect(applyStory([half(1, 0), half(2, 2)], halves).map((p) => p.id)).toEqual([id(1)]);
    expect(applyStory([half(1, 0), half(2, 20)], halves)).toHaveLength(2);
    expect(applyStory([half(1, 0), half(2, 2, "Dagger")], halves)).toHaveLength(2);
    expect(applyStory([half(3, 0), half(4, 2)], halves)).toHaveLength(2);
  });

  it("ignores comments, negations and items hidden only later in the story", () => {
    expect(applyStory([point(6), point(7)], roles).map((p) => p.flags)).toEqual([[], []]);
  });

  it("does not repeat a story flag", () => {
    expect(applyStory([point(3, { flags: ["story"] })], roles)[0].flags).toEqual(["story"]);
  });
});
