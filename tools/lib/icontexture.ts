import { categoryColors, categoryIcons, iconGlyph } from "../../mod/xaml/icons.ts";
import { categoryRules, type CategoryId } from "../categories.ts";

export type Point = [number, number];
export type Bitmap = { size: number; data: Uint8Array };
export type IconTexture = { name: string; size: number; mips: number; dds: Buffer };

export const iconSize = 128;
const box = 24;

function arcPoints(from: Point, rx: number, large: boolean, sweep: boolean, to: Point): Point[] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.hypot(dx, dy);
  const r = Math.max(rx, d / 2);
  const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4)) * (large === sweep ? -1 : 1);
  const cx = (from[0] + to[0]) / 2 - (h * dy) / d;
  const cy = (from[1] + to[1]) / 2 + (h * dx) / d;
  const a = Math.atan2(from[1] - cy, from[0] - cx);
  let turn = Math.atan2(to[1] - cy, to[0] - cx) - a;
  if (sweep && turn < 0) turn += Math.PI * 2;
  if (!sweep && turn > 0) turn -= Math.PI * 2;
  const n = 24;
  const out: Point[] = [];
  for (let i = 1; i < n; i++) out.push([cx + r * Math.cos(a + (turn * i) / n), cy + r * Math.sin(a + (turn * i) / n)]);
  out.push(to);
  return out;
}

export function flattenPath(data: string): Point[][] {
  const tokens = data.match(/[MLQAZ]|-?\d*\.?\d+/g) ?? [];
  const lines: Point[][] = [];
  let line: Point[] = [];
  let i = 0;
  const num = () => Number(tokens[i++]);
  const point = (): Point => [num(), num()];
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === "M") {
      line = [point()];
      lines.push(line);
    } else if (cmd === "L") {
      line.push(point());
    } else if (cmd === "Q") {
      const a = line[line.length - 1];
      const c = point();
      const b = point();
      for (let k = 1; k < 16; k++) {
        const t = k / 16;
        const u = 1 - t;
        line.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
      }
      line.push(b);
    } else if (cmd === "A") {
      const rx = num();
      num();
      num();
      const large = num() === 1;
      const sweep = num() === 1;
      line.push(...arcPoints(line[line.length - 1], rx, large, sweep, point()));
    } else if (cmd === "Z") {
      line.push([line[0][0], line[0][1]]);
    } else {
      throw new Error(`unsupported path command ${cmd} in ${data}`);
    }
  }
  return lines;
}

function distance(x: number, y: number, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / len));
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

function argb(color: string): [number, number, number, number] {
  const n = (i: number) => parseInt(color.slice(i, i + 2), 16);
  return [n(3), n(5), n(7), n(1) / 255];
}

type Layer = { color: string; cover: (x: number, y: number, unit: number) => number };

const edge = (d: number, unit: number) => Math.min(1, Math.max(0, 0.5 - d / unit));

function paint(size: number, layers: Layer[]): Bitmap {
  const data = new Uint8Array(size * size * 4);
  const unit = box / size;
  const colors = layers.map((l) => argb(l.color));
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) * unit;
      const y = (py + 0.5) * unit;
      const out = [0, 0, 0, 0];
      layers.forEach((layer, n) => {
        const a = layer.cover(x, y, unit) * colors[n][3];
        for (let c = 0; c < 3; c++) out[c] = colors[n][c] * a + out[c] * (1 - a);
        out[3] = 255 * a + out[3] * (1 - a);
      });
      for (let c = 0; c < 4; c++) data[(py * size + px) * 4 + c] = Math.round(out[c]);
    }
  }
  return { size, data };
}

const disc = (r: number, color: string): Layer => ({ color, cover: (x, y, u) => edge(Math.hypot(x - 12, y - 12) - r, u) });
const ring = (r: number, width: number, color: string): Layer => ({ color, cover: (x, y, u) => edge(Math.abs(Math.hypot(x - 12, y - 12) - r) - width / 2, u) });

export function iconImage(id: CategoryId, size: number): Bitmap {
  const color = categoryColors[id];
  const segments = flattenPath(categoryIcons[id].glyph).flatMap((line) => line.slice(1).map((p, i): [Point, Point] => [line[i], p]));
  return paint(size, [
    disc(10.8, color.disc),
    ring(10.8, 2.2, color.rim),
    { color: iconGlyph, cover: (x, y, u) => edge(Math.min(...segments.map(([a, b]) => distance(x, y, a, b))) - 0.85, u) },
  ]);
}

export function dotImage(size: number): Bitmap {
  return paint(size, [disc(11, "#FF1A1208"), disc(8.2, "#FFF5CD3C")]);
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

export function iconTextures(): IconTexture[] {
  const make = (name: string, image: Bitmap): IconTexture => {
    const mips = mipChain(image);
    return { name, size: image.size, mips: mips.length, dds: ddsFile(mips) };
  };
  return [...categoryRules.map((r) => make(r.id, iconImage(r.id, iconSize))), make("loot_dot", dotImage(32))];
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
  <version major="4" minor="0" revision="9" build="319" />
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
