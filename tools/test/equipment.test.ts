import { describe, expect, it } from "vitest";
import { EquipmentIndex, parseEquipment } from "../lib/equipment.ts";

const text = [
  'new equipment "EQP_Boss"',
  'add initialweaponset "Melee"',
  "add equipmentgroup",
  'add equipment entry "WPN_Unique_Axe"',
  "add equipmentgroup",
  'add equipment entry "ARM_Plate"',
  'add equipment entry "ARM_Chain"',
  "",
  'new equipment "EQP_Empty"',
  'add initialweaponset "Melee"',
].join("\n");

describe("EquipmentIndex", () => {
  const index = new EquipmentIndex(parseEquipment(text));

  it("treats a group with one entry as sure and a group with several as a random pick", () => {
    expect(index.items("EQP_Boss")).toEqual([
      { stat: "WPN_Unique_Axe", sure: true },
      { stat: "ARM_Plate", sure: false },
      { stat: "ARM_Chain", sure: false },
    ]);
  });

  it("returns nothing for empty or unknown sets", () => {
    expect(index.items("EQP_Empty")).toEqual([]);
    expect(index.items("Nope")).toEqual([]);
  });

  it("keeps the first definition when files repeat a set", () => {
    const merged = new EquipmentIndex([...parseEquipment(text), ...parseEquipment('new equipment "EQP_Boss"\nadd equipmentgroup\nadd equipment entry "X"')]);
    expect(merged.items("EQP_Boss")[0].stat).toBe("WPN_Unique_Axe");
  });
});
