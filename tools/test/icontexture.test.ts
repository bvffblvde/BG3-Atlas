import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { categoryArt } from "../../mod/xaml/icons.ts";
import { categoryRules } from "../categories.ts";
import type { Picture } from "../lib/bc7.ts";
import { artSource, checkRegistry, ddsFile, decodeDxt5, encodeDxt5, iconImage, iconSize, iconTextures, loadArt, lootImage, medallion, metadataLsx, placePicture, fightRing, fightTextures, mirrored, ringPart, ringSize } from "../lib/icontexture.ts";
import { unpackedPath } from "../lib/themes.ts";

const at = (img: { size: number; data: Uint8Array }, x: number, y: number) => {
  const i = (Math.floor((y / 100) * img.size) * img.size + Math.floor((x / 100) * img.size)) * 4;
  return [...img.data.slice(i, i + 4)];
};
const solid = (width: number, height: number, color: number[]): Picture => ({ width, height, data: Uint8Array.from({ length: width * height * 4 }, (_, i) => color[i % 4]) });
const red = solid(144, 144, [255, 0, 0, 255]);

describe("medallion", () => {
  it("has a transparent corner, a lit rim in the category color and a dark middle", () => {
    const img = medallion("trap", iconSize);
    expect(at(img, 1, 1)).toEqual([0, 0, 0, 0]);
    const rim = at(img, 6, 50);
    expect(rim[3]).toBe(255);
    expect(rim[0]).toBeGreaterThan(rim[1] * 2);
    expect(at(img, 50, 6)[1]).toBeGreaterThan(rim[1]);
    expect(at(img, 20, 50)[0]).toBeLessThan(140);
  });

  it("has art for every category", () => {
    expect(Object.keys(categoryArt).sort()).toEqual(categoryRules.map((r) => r.id).sort());
  });
});

describe("placePicture", () => {
  it("centers the picture, keeps its proportions and averages while shrinking", () => {
    const wide = { size: 100, data: new Uint8Array(100 * 100 * 4) };
    placePicture(wide, solid(200, 100, [10, 200, 30, 255]), 50);
    expect(at(wide, 50, 50)).toEqual([10, 200, 30, 255]);
    expect(at(wide, 27, 40)).toEqual([10, 200, 30, 255]);
    expect(at(wide, 50, 34)[3]).toBe(0);
    const checker = solid(100, 100, [0, 0, 0, 255]);
    for (let i = 0; i < 100 * 100; i++) if ((i + Math.floor(i / 100)) % 2) checker.data.fill(255, i * 4, i * 4 + 3);
    const small = { size: 10, data: new Uint8Array(400) };
    placePicture(small, checker, 100);
    expect(Math.abs(at(small, 55, 55)[0] - 128)).toBeLessThan(2);
  });
});

describe("iconImage", () => {
  it("cuts the picture off at the rim so square art does not stick out", () => {
    const img = iconImage("chest", iconSize, red);
    expect(at(img, 50, 50)).toEqual([255, 0, 0, 255]);
    expect(at(img, 16, 16)).toEqual(at(medallion("chest", iconSize), 16, 16));
  });
});

describe("lootImage", () => {
  it("adds a gold dot in the top right corner and leaves the rest alone", () => {
    const plain = iconImage("chest", iconSize, red);
    const marked = lootImage(plain);
    expect(at(marked, 83, 17)).toEqual([245, 205, 60, 255]);
    expect(at(marked, 50, 50)).toEqual(at(plain, 50, 50));
    expect(at(plain, 83, 17)).not.toEqual(at(marked, 83, 17));
  });
});

describe("dds", () => {
  it("compresses blocks close to the source", () => {
    const img = iconImage("boss", iconSize, red);
    const back = decodeDxt5(encodeDxt5(img), img.size);
    let sum = 0;
    for (let i = 0; i < back.length; i++) sum += Math.abs(back[i] - img.data[i]);
    expect(sum / back.length).toBeLessThan(5);
  });

  it("writes a DXT5 file with one level", () => {
    const file = ddsFile(medallion("chest", 64));
    expect(file.toString("latin1", 0, 4)).toBe("DDS ");
    expect(file.toString("latin1", 84, 88)).toBe("DXT5");
    expect(file.readUInt32LE(28)).toBe(1);
    expect(file.readUInt32LE(108)).toBe(0x1000);
    expect(file.length).toBe(128 + 4096);
  });

  it("registers every category with and without the loot dot", () => {
    const textures = iconTextures(() => red, () => red);
    expect(textures.length).toBe(categoryRules.length * 2 + 2);
    expect(textures[0].size).toBe(64);
    const lsx = metadataLsx(textures);
    for (const id of [...categoryRules.map((r) => r.id), "hidden_spot"]) for (const name of [id, `${id}_loot`]) expect(lsx).toContain(`value="Assets/BG3Atlas/${name}.png"`);
    expect(lsx).toContain(`id="mipcount" type="int8" value="1"`);
  }, 20000);
});

describe("fight pictures", () => {
  const alpha = (b: { size: number; data: Uint8Array }, x: number, y: number) => b.data[(Math.floor(y * b.size) * b.size + Math.floor(x * b.size)) * 4 + 3];

  it("draws a ring that leaves the map visible inside and nothing outside", () => {
    for (const kind of ["hostile", "other"] as const) {
      const ring = fightRing(kind, ringSize);
      const edge = 0.5 + ringPart / 2;
      expect(alpha(ring, edge, 0.56)).toBeLessThan(alpha(ring, edge, 0.5) + 1);
      expect(alpha(ring, 0.5 + (ringPart / 2) * Math.SQRT1_2, 0.5 + (ringPart / 2) * Math.SQRT1_2)).toBeGreaterThan(200);
      expect(alpha(ring, 0.5, 0.5)).toBeGreaterThan(0);
      expect(alpha(ring, 0.5, 0.5)).toBeLessThan(60);
      expect(alpha(ring, 0.02, 0.02)).toBe(0);
    }
  });

  it("crosses the sword with its mirror image", () => {
    const row = new Uint8Array(12);
    row.set([1, 2, 3, 4], 0);
    row.set([9, 9, 9, 9], 8);
    expect([...mirrored({ width: 3, height: 1, data: row }).data]).toEqual([9, 9, 9, 9, 0, 0, 0, 0, 1, 2, 3, 4]);
  });

  it("makes an icon and a ring for hostile and other groups", () => {
    expect(fightTextures(() => red).map((t) => `${t.name} ${t.size}`)).toEqual(["fight_hostile 64", "ring_hostile 256", "fight_other 64", "ring_other 256"]);
  }, 20000);
});

describe("image registry", () => {
  it("asks for the node layout every working mod uses, the game ignores the older one", () => {
    expect(metadataLsx([])).toContain('<version major="4" minor="8" revision="0" build="10" lslib_meta="v1,bswap_guids,lsf_keys_adjacency" />');
    const file = Buffer.alloc(64);
    file.write("LSOF", 0, "latin1");
    expect(() => checkRegistry(file)).toThrow("node layout");
    file.writeUInt32LE(1, 60);
    expect(() => checkRegistry(file)).not.toThrow();
  });
});

describe("game art", () => {
  const ids = categoryRules.map((r) => r.id);
  it.skipIf(!ids.every((id) => existsSync(unpackedPath(artSource(id))))).each(ids)("%s decodes to a picture with a visible middle", (id) => {
    const p = loadArt(id);
    expect(p.data.length).toBe(p.width * p.height * 4);
    let visible = 0;
    for (let i = 3; i < p.data.length; i += 4) if (p.data[i] > 128) visible++;
    expect(visible / (p.width * p.height)).toBeGreaterThan(0.1);
  });
});
