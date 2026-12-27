import { readFileSync } from "node:fs";
import { categoryArt, categoryColors, fightArt, fightLook, spotArt, type FightKind } from "../../mod/xaml/icons.ts";
import { categoryRules, type CategoryId } from "../categories.ts";
import { decodeBc7Dds, type Picture } from "./bc7.ts";
import { ensureUnpacked, type ThemeSource } from "./themes.ts";

export type Bitmap = { size: number; data: Uint8Array };
export type IconTexture = { name: string; size: number; dds: Buffer };

export const iconSize = 64;
export const ringSize = 256;
export const ringPart = 0.86;

type Rgb = [number, number, number];

const rgb = (color: string): Rgb => {
  const h = color.slice(-6);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
};
const blend = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v + (b[i] - v) * t) as Rgb;
const outline: Rgb = [26, 15, 8];

function over(data: Uint8Array, at: number, color: Rgb, alpha: number): void {
  for (let c = 0; c < 3; c++) data[at + c] = Math.round(color[c] * alpha + data[at + c] * (1 - alpha));
  data[at + 3] = Math.round(255 * alpha + data[at + 3] * (1 - alpha));
}

function discs(size: number, list: { r: number; color: (x: number, y: number) => Rgb }[]): Bitmap {
  const data = new Uint8Array(size * size * 4);
  const unit = 100 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) * unit;
      const py = (y + 0.5) * unit;
      const d = Math.hypot(px - 50, py - 50);
      for (const { r, color } of list) {
        const cover = Math.min(1, Math.max(0, 0.5 - (d - r) / unit));
        if (cover > 0) over(data, (y * size + x) * 4, color(px, py), cover);
      }
    }
  }
  return { size, data };
}

export function medallion(id: CategoryId, size: number): Bitmap {
  return medal(categoryColors[id].rim, categoryArt[id].back, size);
}

function medal(rimColor: string, backColor: string, size: number): Bitmap {
  const rim = rgb(rimColor);
  const back = rgb(backColor);
  const light = blend(rim, [255, 255, 255], 0.6);
  const dark = blend(rim, [20, 10, 4], 0.5);
  const lit = blend(back, rim, 0.45);
  return discs(size, [
    { r: 49.5, color: () => outline },
    { r: 47, color: (_, y) => (y < 35 ? blend(light, rim, y / 35) : blend(rim, dark, (y - 35) / 65)) },
    { r: 40, color: () => outline },
    { r: 38, color: (x, y) => blend(lit, back, Math.min(1, Math.hypot(x - 50, y - 50) / 34)) },
  ]);
}

export function lootImage(icon: Bitmap): Bitmap {
  const image = { size: icon.size, data: icon.data.slice() };
  const unit = 100 / image.size;
  for (let y = 0; y < image.size; y++) {
    for (let x = 0; x < image.size; x++) {
      const d = Math.hypot((x + 0.5) * unit - 83.3, (y + 0.5) * unit - 16.7);
      for (const { r, color } of [{ r: 14, color: outline }, { r: 10.2, color: [245, 205, 60] as Rgb }]) {
        const cover = Math.min(1, Math.max(0, 0.5 - (d - r) / unit));
        if (cover > 0) over(image.data, (y * image.size + x) * 4, color, cover);
      }
    }
  }
  return image;
}

export function placePicture(target: Bitmap, picture: Picture, percent: number, radius = Infinity): void {
  const scale = ((percent / 100) * target.size) / Math.max(picture.width, picture.height);
  const w = picture.width * scale;
  const h = picture.height * scale;
  const left = (target.size - w) / 2;
  const top = (target.size - h) / 2;
  for (let y = Math.floor(top); y < top + h; y++) {
    for (let x = Math.floor(left); x < left + w; x++) {
      const x0 = (x - left) / scale;
      const x1 = (x + 1 - left) / scale;
      const y0 = (y - top) / scale;
      const y1 = (y + 1 - top) / scale;
      const sum = [0, 0, 0, 0];
      for (let sy = Math.max(0, Math.floor(y0)); sy < Math.min(picture.height, y1); sy++) {
        for (let sx = Math.max(0, Math.floor(x0)); sx < Math.min(picture.width, x1); sx++) {
          const part = (Math.min(sx + 1, x1) - Math.max(sx, x0)) * (Math.min(sy + 1, y1) - Math.max(sy, y0));
          const at = (sy * picture.width + sx) * 4;
          const a = (picture.data[at + 3] / 255) * part;
          for (let c = 0; c < 3; c++) sum[c] += picture.data[at + c] * a;
          sum[3] += a;
        }
      }
      if (sum[3] <= 0) continue;
      const edge = Math.hypot(x + 0.5 - target.size / 2, y + 0.5 - target.size / 2) - (radius / 100) * target.size;
      const alpha = Math.min(1, sum[3] / ((x1 - x0) * (y1 - y0))) * Math.min(1, Math.max(0, 0.5 - edge));
      over(target.data, (y * target.size + x) * 4, [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]], alpha);
    }
  }
}

export function artFile(file: string): ThemeSource {
  return { pak: "Game", file: `Public/Game/GUI/Assets/${file}.DDS` };
}

export function artSource(id: CategoryId): ThemeSource {
  return artFile(categoryArt[id].file);
}

export function loadArt(id: CategoryId): Picture {
  return decodeBc7Dds(readFileSync(ensureUnpacked(artSource(id))));
}

export function iconImage(id: CategoryId, size: number, picture: Picture): Bitmap {
  const image = medallion(id, size);
  placePicture(image, picture, categoryArt[id].size, 41);
  return image;
}

export function mirrored(picture: Picture): Picture {
  const { width, height } = picture;
  const data = new Uint8Array(picture.data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + width - 1 - x) * 4;
      data.set(picture.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { ...picture, data };
}

export function fightIcon(kind: FightKind, size: number, sword: Picture): Bitmap {
  const image = medal(fightLook[kind].rim, fightLook[kind].back, size);
  placePicture(image, sword, fightArt.size, 41);
  placePicture(image, mirrored(sword), fightArt.size, 41);
  return image;
}

export function fightRing(kind: FightKind, size: number): Bitmap {
  const look = fightLook[kind];
  const line = rgb(look.line);
  const glow = rgb(look.glow);
  const data = new Uint8Array(size * size * 4);
  const half = size / 2;
  const soft = (distance: number) => Math.min(1, Math.max(0, 0.5 - distance * half));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5 - half) / half;
      const py = (y + 0.5 - half) / half;
      const d = Math.hypot(px, py);
      const along = Math.max(Math.abs(px), Math.abs(py));
      const across = Math.min(Math.abs(px), Math.abs(py));
      const spike = across / 0.045 + Math.abs(along - ringPart) / 0.12 - 1;
      const inside = soft(d - ringPart);
      const layers: [Rgb, number][] = [
        [glow, inside * (look.fill + (1 - look.fill) * look.glowPower * Math.max(0, 1 - (ringPart - d) / 0.16) ** 2)],
        [outline, 0.7 * soft(Math.abs(d - ringPart) - 0.026)],
        [line, soft(Math.abs(d - ringPart) - 0.011)],
        [outline, 0.7 * soft((spike - 0.45) * 0.045)],
        [line, soft(spike * 0.045)],
      ];
      let color: Rgb = [0, 0, 0];
      let alpha = 0;
      for (const [c, a] of layers) {
        const next = a + alpha * (1 - a);
        if (next > 0) color = color.map((v, i) => (c[i] * a + v * alpha * (1 - a)) / next) as Rgb;
        alpha = next;
      }
      data.set([...color.map(Math.round), Math.round(alpha * 255)], (y * size + x) * 4);
    }
  }
  return { size, data };
}

const to565 = (c: number[]) => (Math.round((c[0] * 31) / 255) << 11) | (Math.round((c[1] * 63) / 255) << 5) | Math.round((c[2] * 31) / 255);
const from565 = (v: number) => [((v >> 11) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

function colorPalette(c0: number, c1: number): number[][] {
  const a = from565(c0);
  const b = from565(c1);
  return [a, b, mix(a, b, 1 / 3), mix(a, b, 2 / 3)];
}

function alphaPalette(a0: number, a1: number): number[] {
  const inner = a0 > a1 ? 6 : 4;
  const out = [a0, a1];
  for (let i = 1; i <= inner; i++) out.push(((inner + 1 - i) * a0 + i * a1) / (inner + 1));
  if (inner === 4) out.push(0, 255);
  return out;
}

function nearest(count: number, cost: (i: number) => number): number {
  let best = 0;
  for (let i = 1; i < count; i++) if (cost(i) < cost(best)) best = i;
  return best;
}

export function encodeDxt5(image: Bitmap): Buffer {
  const { size, data } = image;
  const blocks = Math.max(1, size / 4);
  const out = Buffer.alloc(blocks * blocks * 16);
  for (let by = 0; by < blocks; by++) {
    for (let bx = 0; bx < blocks; bx++) {
      const px: number[][] = [];
      for (let i = 0; i < 16; i++) {
        const x = Math.min(size - 1, bx * 4 + (i % 4));
        const y = Math.min(size - 1, by * 4 + (i >> 2));
        px.push([...data.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)]);
      }
      const at = (by * blocks + bx) * 16;
      const alphas = px.map((p) => p[3]);
      const a0 = Math.max(...alphas);
      const a1 = Math.min(...alphas);
      const alpha = alphaPalette(a0, a1);
      let bits = 0n;
      alphas.forEach((a, i) => {
        bits |= BigInt(nearest(a0 > a1 ? 8 : 1, (k) => Math.abs(alpha[k] - a))) << BigInt(i * 3);
      });
      out[at] = a0;
      out[at + 1] = a1;
      out.writeUIntLE(Number(bits), at + 2, 6);
      const cost = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      let pair: [number, number] = [0, 0];
      let best = Infinity;
      const seen = [...new Set(px.map(to565))];
      for (const p of seen) {
        for (const q of seen) {
          if (q > p) continue;
          const palette = colorPalette(p, q);
          let sum = 0;
          for (const c of px) sum += Math.min(...palette.map((k) => cost(k, c)));
          if (sum < best) {
            best = sum;
            pair = [p, q];
          }
        }
      }
      const palette = colorPalette(pair[0], pair[1]);
      let index = 0;
      px.forEach((c, i) => {
        index += nearest(pair[0] === pair[1] ? 1 : 4, (k) => cost(palette[k], c)) * 4 ** i;
      });
      out.writeUInt16LE(pair[0], at + 8);
      out.writeUInt16LE(pair[1], at + 10);
      out.writeUInt32LE(index, at + 12);
    }
  }
  return out;
}

export function decodeDxt5(buf: Buffer, size: number): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  const blocks = Math.max(1, size / 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = ((y >> 2) * blocks + (x >> 2)) * 16;
      const i = (y % 4) * 4 + (x % 4);
      const alpha = alphaPalette(buf[at], buf[at + 1])[Number((BigInt(buf.readUIntLE(at + 2, 6)) >> BigInt(i * 3)) & 7n)];
      const color = colorPalette(buf.readUInt16LE(at + 8), buf.readUInt16LE(at + 10))[(buf.readUInt32LE(at + 12) >>> (i * 2)) & 3];
      [...color, alpha].forEach((v, c) => {
        data[(y * size + x) * 4 + c] = Math.round(v);
      });
    }
  }
  return data;
}

export function ddsFile(image: Bitmap): Buffer {
  const head = Buffer.alloc(128);
  const blocks = encodeDxt5(image);
  head.write("DDS ", 0, "latin1");
  head.writeUInt32LE(124, 4);
  head.writeUInt32LE(0xa1007, 8);
  head.writeUInt32LE(image.size, 12);
  head.writeUInt32LE(image.size, 16);
  head.writeUInt32LE(blocks.length, 20);
  head.writeUInt32LE(1, 28);
  head.writeUInt32LE(32, 76);
  head.writeUInt32LE(4, 80);
  head.write("DXT5", 84, "latin1");
  head.writeUInt32LE(0x1000, 108);
  return Buffer.concat([head, blocks]);
}

export function fightTextures(load: () => Picture = () => decodeBc7Dds(readFileSync(ensureUnpacked(artFile(fightArt.file))))): IconTexture[] {
  const sword = load();
  return (Object.keys(fightLook) as FightKind[]).flatMap((kind) => [
    { name: `fight_${kind}`, size: iconSize, dds: ddsFile(fightIcon(kind, iconSize, sword)) },
    { name: `ring_${kind}`, size: ringSize, dds: ddsFile(fightRing(kind, ringSize)) },
  ]);
}

export function iconTextures(load: (id: CategoryId) => Picture = loadArt, eye: () => Picture = () => decodeBc7Dds(readFileSync(ensureUnpacked(artFile(spotArt.file))))): IconTexture[] {
  const make = (name: string, image: Bitmap): IconTexture => ({ name, size: image.size, dds: ddsFile(image) });
  const both = (name: string, icon: Bitmap) => [make(name, icon), make(`${name}_loot`, lootImage(icon))];
  const spot = medallion("hidden_stash", iconSize);
  placePicture(spot, eye(), spotArt.size, 41);
  return [...categoryRules.flatMap((r) => both(r.id, iconImage(r.id, iconSize, load(r.id)))), ...both("hidden_spot", spot)];
}

export function checkRegistry(lsf: Buffer): void {
  if (lsf.toString("latin1", 0, 4) !== "LSOF" || lsf.readUInt32LE(60) !== 1) throw new Error("image registry has the wrong node layout, the game would not find the icons");
}

export function metadataLsx(textures: IconTexture[]): string {
  const objects = textures.map((t) => `            <node id="Object">
              <attribute id="MapKey" type="FixedString" value="Assets/BG3Atlas/${t.name}.png" />
              <children>
                <node id="entries">
                  <attribute id="h" type="int16" value="${t.size}" />
                  <attribute id="mipcount" type="int8" value="1" />
                  <attribute id="w" type="int16" value="${t.size}" />
                </node>
              </children>
            </node>`);
  return `<?xml version="1.0" encoding="utf-8"?>
<save>
  <version major="4" minor="8" revision="0" build="10" lslib_meta="v1,bswap_guids,lsf_keys_adjacency" />
  <region id="config">
    <node id="config">
      <children>
        <node id="entries">
          <children>
${objects.join("\n")}
          </children>
        </node>
      </children>
    </node>
  </region>
</save>
`;
}
