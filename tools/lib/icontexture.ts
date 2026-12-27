import { readFileSync } from "node:fs";
import { categoryArt, categoryColors } from "../../mod/xaml/icons.ts";
import { categoryRules, type CategoryId } from "../categories.ts";
import { decodeBc7Dds, type Picture } from "./bc7.ts";
import { ensureUnpacked, type ThemeSource } from "./themes.ts";

export type Bitmap = { size: number; data: Uint8Array };
export type IconTexture = { name: string; size: number; mips: number; dds: Buffer };

export const iconSize = 128;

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
  const rim = rgb(categoryColors[id].rim);
  const back = rgb(categoryArt[id].back);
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

export function dotImage(size: number): Bitmap {
  return discs(size, [
    { r: 48, color: () => outline },
    { r: 35, color: () => [245, 205, 60] },
  ]);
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

export function artSource(id: CategoryId): ThemeSource {
  return { pak: "Game", file: `Public/Game/GUI/Assets/${categoryArt[id].file}.DDS` };
}

export function loadArt(id: CategoryId): Picture {
  return decodeBc7Dds(readFileSync(ensureUnpacked(artSource(id))));
}

export function iconImage(id: CategoryId, size: number, picture: Picture): Bitmap {
  const image = medallion(id, size);
  placePicture(image, picture, categoryArt[id].size, 41);
  return image;
}

export function mipChain(image: Bitmap): Bitmap[] {
  const out = [image];
  while (out[out.length - 1].size > 1) {
    const src = out[out.length - 1];
    const size = src.size / 2;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 4; c++) {
      const v = (dx: number, dy: number) => src.data[((y * 2 + dy) * src.size + x * 2 + dx) * 4 + c];
      data[(y * size + x) * 4 + c] = Math.round((v(0, 0) + v(1, 0) + v(0, 1) + v(1, 1)) / 4);
    }
    out.push({ size, data });
  }
  return out;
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

export function ddsFile(mips: Bitmap[]): Buffer {
  const head = Buffer.alloc(128);
  const levels = mips.map(encodeDxt5);
  head.write("DDS ", 0, "latin1");
  head.writeUInt32LE(124, 4);
  head.writeUInt32LE(0xa1007, 8);
  head.writeUInt32LE(mips[0].size, 12);
  head.writeUInt32LE(mips[0].size, 16);
  head.writeUInt32LE(levels[0].length, 20);
  head.writeUInt32LE(mips.length, 28);
  head.writeUInt32LE(32, 76);
  head.writeUInt32LE(4, 80);
  head.write("DXT5", 84, "latin1");
  head.writeUInt32LE(0x401008, 108);
  return Buffer.concat([head, ...levels]);
}

export function iconTextures(load: (id: CategoryId) => Picture = loadArt): IconTexture[] {
  const make = (name: string, image: Bitmap): IconTexture => {
    const mips = mipChain(image);
    return { name, size: image.size, mips: mips.length, dds: ddsFile(mips) };
  };
  return [...categoryRules.map((r) => make(r.id, iconImage(r.id, iconSize, load(r.id)))), make("loot_dot", dotImage(32))];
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
                  <attribute id="mipcount" type="int8" value="${t.mips}" />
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
