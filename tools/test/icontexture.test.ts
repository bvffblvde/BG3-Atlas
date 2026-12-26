import { describe, expect, it } from "vitest";
import { categoryIcons } from "../../mod/xaml/icons.ts";
import { categoryRules } from "../categories.ts";
import { ddsFile, decodeDxt5, encodeDxt5, flattenPath, iconImage, iconSize, iconTextures, metadataLsx, mipChain } from "../lib/icontexture.ts";

const at = (img: { size: number; data: Uint8Array }, x: number, y: number) => {
  const px = Math.floor((x / 24) * img.size);
  const py = Math.floor((y / 24) * img.size);
  return [...img.data.slice((py * img.size + px) * 4, (py * img.size + px) * 4 + 4)];
};

describe("flattenPath", () => {
  it("turns lines and closing into polylines", () => {
    expect(flattenPath("M6,10 L18,10 L18,17 Z M1,2 L3,4")).toEqual([[[6, 10], [18, 10], [18, 17], [6, 10]], [[1, 2], [3, 4]]]);
  });

  it("ends curves and arcs on their end point and keeps arcs on the circle", () => {
    const [curve] = flattenPath("M6,10 Q12,5 18,10");
    expect(curve.at(-1)).toEqual([18, 10]);
    expect(Math.min(...curve.map((p) => p[1]))).toBeCloseTo(7.5, 1);
    const [arc] = flattenPath("M6.5,12 A2.75,2.75 0 1 1 12,12");
    expect(arc.at(-1)).toEqual([12, 12]);
    for (const [x, y] of arc) expect(Math.hypot(x - 9.25, y - 12)).toBeCloseTo(2.75, 2);
  });

  it("reads every category glyph", () => {
    for (const icon of Object.values(categoryIcons)) for (const line of flattenPath(icon.glyph)) for (const [x, y] of line) {
      expect(x >= 0 && x <= 24 && y >= 0 && y <= 24).toBe(true);
    }
  });
});

describe("iconImage", () => {
  it("draws a rim, a disc and a glyph on a transparent corner", () => {
    const img = iconImage("lever", iconSize);
    expect(at(img, 0.2, 0.2)).toEqual([0, 0, 0, 0]);
    const rim = at(img, 12, 1.1);
    expect(rim[3]).toBe(255);
    expect(Math.abs(rim[0] - 0xa3)).toBeLessThan(4);
    const disc = at(img, 4, 12);
    expect(disc[0]).toBeLessThan(40);
    expect(at(img, 12, 17)[0]).toBeGreaterThan(200);
  });
});

describe("dds", () => {
  it("compresses blocks close to the source", () => {
    const img = iconImage("boss", iconSize);
    const back = decodeDxt5(encodeDxt5(img), img.size);
    let sum = 0;
    for (let i = 0; i < back.length; i++) sum += Math.abs(back[i] - img.data[i]);
    expect(sum / back.length).toBeLessThan(5);
  });

  it("writes a DXT5 header with a full mip chain", () => {
    const mips = mipChain(iconImage("chest", 64));
    expect(mips.map((m) => m.size)).toEqual([64, 32, 16, 8, 4, 2, 1]);
    const file = ddsFile(mips);
    expect(file.toString("latin1", 0, 4)).toBe("DDS ");
    expect(file.toString("latin1", 84, 88)).toBe("DXT5");
    expect(file.readUInt32LE(28)).toBe(7);
    expect(file.length).toBe(128 + 4096 + 1024 + 256 + 64 + 16 + 16 + 16);
  });

  it("registers every category and the loot dot", () => {
    const textures = iconTextures();
    expect(textures.length).toBe(categoryRules.length + 1);
    const lsx = metadataLsx(textures);
    for (const r of categoryRules) expect(lsx).toContain(`value="Assets/BG3Atlas/${r.id}.png"`);
    expect(lsx).toContain('value="Assets/BG3Atlas/loot_dot.png"');
    expect(lsx).toContain(`id="mipcount" type="int8" value="${textures[0].mips}"`);
  });
});
