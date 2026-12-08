import { describe, expect, it } from "vitest";
import { FactionIndex } from "../lib/factions.ts";

const factions = [
  { id: "hero", name: "Hero Player1", parent: "heroes" },
  { id: "heroes", name: "Hero", parent: undefined },
  { id: "goblin", name: "Goblin_Raider", parent: "evil" },
  { id: "evil", name: "Evil", parent: undefined },
  { id: "tiefling", name: "Tiefling_Refugee", parent: undefined },
  { id: "animal", name: "Animal_Boar", parent: undefined },
];
const relations = [
  { source: "evil", target: "heroes", value: 0 },
  { source: "tiefling", target: "hero", value: 100 },
  { source: "heroes", target: "animal", value: 50 },
];
const index = new FactionIndex(factions, relations, "hero");

describe("FactionIndex", () => {
  it("finds hostility through parent factions on either side", () => {
    expect(index.hostileToPlayer("goblin")).toBe(true);
    expect(index.hostileToPlayer("evil")).toBe(true);
  });

  it("treats friends, neutrals and unknown factions as not hostile", () => {
    expect(index.hostileToPlayer("tiefling")).toBe(false);
    expect(index.hostileToPlayer("animal")).toBe(false);
    expect(index.hostileToPlayer("nope")).toBe(false);
    expect(index.hostileToPlayer(undefined)).toBe(false);
  });

  it("reads a relation stated from the player side too", () => {
    const back = new FactionIndex(factions, [{ source: "heroes", target: "goblin", value: 0 }], "hero");
    expect(back.hostileToPlayer("goblin")).toBe(true);
  });

  it("names a faction", () => {
    expect(index.name("goblin")).toBe("Goblin_Raider");
  });
});
