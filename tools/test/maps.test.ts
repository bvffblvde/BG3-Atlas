import { describe, expect, it } from "vitest";
import { isSubLevelOf, mapGroups, sharedForeignLevels } from "../lib/maps.ts";

const scl = mapGroups.find((g) => g.main === "SCL_Main_A")!;
const cty = mapGroups.find((g) => g.main === "CTY_Main_A")!;

describe("isSubLevelOf", () => {
  it("keeps sublevels with the map prefix", () => {
    expect(isSubLevelOf(scl, "SCL_Mausoleum_E")).toBe(true);
  });

  it("keeps world levels placed into a map under another prefix", () => {
    expect(isSubLevelOf(scl, "WLD_SharTemple_E")).toBe(true);
    expect(isSubLevelOf(cty, "BGH_CountingHouseVault_C")).toBe(true);
    expect(isSubLevelOf(cty, "BGO_ElfsongBasement_A")).toBe(true);
  });

  it("skips platforms, camp scenes, system levels, cinematics and the main level itself", () => {
    for (const level of ["PLT_SCL_SHAR_Elevator_A", "CMP_Laezel", "CLT_MagicMirror_A", "LT_CMP_CentralCampfire_B", "SYS_CC_I", "GLO_Cambion_C", "GUS_WorkAtmosphere_A", "CAMP_Shadowheart_SDROM", "SCL_CIN_GaleLastNight_A", "SCL_Main_A"]) {
      expect(isSubLevelOf(scl, level)).toBe(false);
    }
  });

  it("skips the main level of another map", () => {
    expect(isSubLevelOf(scl, "WLD_Main_A")).toBe(false);
  });
});

describe("sharedForeignLevels", () => {
  it("finds levels with another prefix that several maps place, and keeps a map's own levels", () => {
    const shared = sharedForeignLevels({
      SCL_Main_A: ["SCL_Main_A", "WLD_SharTemple_E", "CRE_AstralPlane_E_Art"],
      CTY_Main_A: ["CTY_Main_A", "BGO_UC_Ruins_B", "CRE_AstralPlane_E_Art"],
      CRE_Main_A: ["CRE_Main_A", "CRE_AstralPlane_E_Art"],
    });
    expect([...shared].sort()).toEqual(["CRE_AstralPlane_E_Art"]);
  });
});
