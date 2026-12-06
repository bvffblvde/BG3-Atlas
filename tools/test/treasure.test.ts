import { describe, expect, it } from "vitest";
import { parseTreasure, TreasureIndex } from "../lib/treasure.ts";

const text = [
  'treasure itemtypes "Common","Uncommon"',
  'new treasuretable "Chest_Unique"',
  'new subtable "-1"',
  'object category "I_ARM_Ring_A",1,0,0,0,0,0,0,0',
  'object category "T_Gold_Pocket",1,0,0,0,0,0,0,0',
  'new treasuretable "Gold_Pocket"',
  'new subtable "1,1"',
  'object category "Gold",1,0,0,0,0,0,0,0',
  'new treasuretable "Single"',
  'new subtable "1,1"',
  'object category "I_WPN_Sword_B",1,0,0,0,0,0,0,0',
  'new treasuretable "Pick"',
  'new subtable "1,1"',
  'object category "I_WPN_Axe_C",1,0,0,0,0,0,0,0',
  'object category "I_WPN_Mace_D",1,0,0,0,0,0,0,0',
  'new treasuretable "Maybe"',
  'new subtable "0,1; 1,3"',
  'object category "I_OBJ_Gem",1,0,0,0,0,0,0,0',
  'new treasuretable "Nested"',
  'new subtable "-1"',
  'object category "T_Single",1,0,0,0,0,0,0,0',
  'object category "T_Pick",1,0,0,0,0,0,0,0',
  'new treasuretable "Loop"',
  'new subtable "-1"',
  'object category "T_Loop",1,0,0,0,0,0,0,0',
].join("\n");

const index = new TreasureIndex(parseTreasure(text));
const items = (name: string) => index.items(name).map((i) => `${i.stat}:${i.sure ? "sure" : "chance"}`).sort();

describe("TreasureIndex", () => {
  it("drops every entry of a -1 subtable for sure and follows nested tables", () => {
    expect(items("Chest_Unique")).toEqual(["ARM_Ring_A:sure"]);
  });

  it("treats a single draw with a single item as sure", () => {
    expect(items("Single")).toEqual(["WPN_Sword_B:sure"]);
  });

  it("marks items picked from several options or with a zero draw as chance", () => {
    expect(items("Pick")).toEqual(["WPN_Axe_C:chance", "WPN_Mace_D:chance"]);
    expect(items("Maybe")).toEqual(["OBJ_Gem:chance"]);
  });

  it("keeps the weaker certainty through nested tables", () => {
    expect(items("Nested")).toEqual(["WPN_Axe_C:chance", "WPN_Mace_D:chance", "WPN_Sword_B:sure"]);
  });

  it("survives loops and unknown tables", () => {
    expect(items("Loop")).toEqual([]);
    expect(items("Nope")).toEqual([]);
  });

  it("merges tables from several files, later files adding new tables", () => {
    const merged = new TreasureIndex([...parseTreasure(text), ...parseTreasure('new treasuretable "Extra"\nnew subtable "-1"\nobject category "I_X",1,0,0,0,0,0,0,0')]);
    expect(merged.items("Extra").map((i) => i.stat)).toEqual(["X"]);
  });
});
