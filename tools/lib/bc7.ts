const partitions2 = [
  0xcccc, 0x8888, 0xeeee, 0xecc8, 0xc880, 0xfeec, 0xfec8, 0xec80, 0xc800, 0xffec, 0xfe80, 0xe800, 0xffe8, 0xff00, 0xfff0, 0xf000,
  0xf710, 0x008e, 0x7100, 0x08ce, 0x008c, 0x7310, 0x3100, 0x8cce, 0x088c, 0x3110, 0x6666, 0x366c, 0x17e8, 0x0ff0, 0x718e, 0x399c,
  0xaaaa, 0xf0f0, 0x5a5a, 0x33cc, 0x3c3c, 0x55aa, 0x9696, 0xa55a, 0x73ce, 0x13c8, 0x324c, 0x3bdc, 0x6996, 0xc33c, 0x9966, 0x0660,
  0x0272, 0x04e4, 0x4e40, 0x2720, 0xc936, 0x936c, 0x39c6, 0x639c, 0x9336, 0x9cc6, 0x817e, 0xe718, 0xccf0, 0x0fcc, 0x7744, 0xee22,
];
const partitions3 = [
  0xaa685050, 0x6a5a5040, 0x5a5a4200, 0x5450a0a8, 0xa5a50000, 0xa0a05050, 0x5555a0a0, 0x5a5a5050, 0xaa550000, 0xaa555500, 0xaaaa5500, 0x90909090, 0x94949494, 0xa4a4a4a4, 0xa9a59450, 0x2a0a4250,
  0xa5945040, 0x0a425054, 0xa5a5a500, 0x55a0a0a0, 0xa8a85454, 0x6a6a4040, 0xa4a45000, 0x1a1a0500, 0x0050a4a4, 0xaaa59090, 0x14696914, 0x69691400, 0xa08585a0, 0xaa821414, 0x50a4a450, 0x6a5a0200,
  0xa9a58000, 0x5090a0a8, 0xa8a09050, 0x24242424, 0x00aa5500, 0x24924924, 0x24499224, 0x50a50a50, 0x500aa550, 0xaaaa4444, 0x66660000, 0xa5a0a5a0, 0x50a050a0, 0x69286928, 0x44aaaa44, 0x66666600,
  0xaa444444, 0x54a854a8, 0x95809580, 0x96969600, 0xa85454a8, 0x80959580, 0xaa141414, 0x96960000, 0xaaaa1414, 0xa05050a0, 0xa0a5a5a0, 0x96000000, 0x40804080, 0xa9a8a9a8, 0xaaaaaa44, 0x2a4a5254,
];
const anchors2 = [
  15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 2, 8, 2, 2, 8, 8, 15, 2, 8, 2, 2, 8, 8, 2, 2,
  15, 15, 6, 8, 2, 8, 15, 15, 2, 8, 2, 2, 2, 15, 15, 6, 6, 2, 6, 8, 15, 15, 2, 2, 15, 15, 15, 15, 15, 2, 2, 15,
];
const anchors3a = [
  3, 3, 15, 15, 8, 3, 15, 15, 8, 8, 6, 6, 6, 5, 3, 3, 3, 3, 8, 15, 3, 3, 6, 10, 5, 8, 8, 6, 8, 5, 15, 15,
  8, 15, 3, 5, 6, 10, 8, 15, 15, 3, 15, 5, 15, 15, 15, 15, 3, 15, 5, 5, 5, 8, 5, 10, 5, 10, 8, 13, 15, 12, 3, 3,
];
const anchors3b = [
  15, 8, 8, 3, 15, 15, 3, 8, 15, 15, 15, 15, 15, 15, 15, 8, 15, 8, 15, 3, 15, 8, 15, 8, 3, 15, 6, 10, 15, 15, 10, 8,
  15, 3, 15, 10, 10, 8, 9, 10, 6, 15, 8, 15, 3, 6, 6, 8, 15, 3, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 3, 15, 15, 8,
];
const weights: Record<number, number[]> = {
  2: [0, 21, 43, 64],
  3: [0, 9, 18, 27, 37, 46, 55, 64],
  4: [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64],
};
type Mode = { subsets: number; partition: number; rotation: number; selector: number; color: number; alpha: number; endpointP: number; sharedP: number; index: number; index2: number };
const mode = (subsets: number, partition: number, rotation: number, selector: number, color: number, alpha: number, endpointP: number, sharedP: number, index: number, index2: number): Mode => ({ subsets, partition, rotation, selector, color, alpha, endpointP, sharedP, index, index2 });
const modes = [
  mode(3, 4, 0, 0, 4, 0, 1, 0, 3, 0),
  mode(2, 6, 0, 0, 6, 0, 0, 1, 3, 0),
  mode(3, 6, 0, 0, 5, 0, 0, 0, 2, 0),
  mode(2, 6, 0, 0, 7, 0, 1, 0, 2, 0),
  mode(1, 0, 2, 1, 5, 6, 0, 0, 2, 3),
  mode(1, 0, 2, 0, 7, 8, 0, 0, 2, 2),
  mode(1, 0, 0, 0, 7, 7, 1, 0, 4, 0),
  mode(2, 6, 0, 0, 5, 5, 1, 0, 2, 0),
];

function decodeBlock(buf: Buffer, at: number): number[][] {
  let bit = 0;
  const read = (n: number) => {
    let v = 0;
    for (let i = 0; i < n; i++, bit++) v |= ((buf[at + (bit >> 3)] >> (bit & 7)) & 1) << i;
    return v;
  };
  let id = 0;
  while (id < 8 && read(1) === 0) id++;
  if (id === 8) return Array.from({ length: 16 }, () => [0, 0, 0, 0]);
  const m = modes[id];
  const part = read(m.partition);
  const rotation = read(m.rotation);
  const selector = read(m.selector);
  const ends: number[][] = Array.from({ length: m.subsets * 2 }, () => [0, 0, 0, 255]);
  for (let c = 0; c < 3; c++) for (const e of ends) e[c] = read(m.color);
  if (m.alpha) for (const e of ends) e[3] = read(m.alpha);
  const extra = m.endpointP || m.sharedP;
  if (extra) {
    const bits = Array.from({ length: m.endpointP ? ends.length : m.subsets }, () => read(1));
    ends.forEach((e, i) => {
      const p = bits[m.endpointP ? i : i >> 1];
      for (let c = 0; c < (m.alpha ? 4 : 3); c++) e[c] = (e[c] << 1) | p;
    });
  }
  const widen = (v: number, n: number) => {
    const s = v << (8 - n);
    return s | (s >> n);
  };
  for (const e of ends) {
    for (let c = 0; c < 3; c++) e[c] = widen(e[c], m.color + extra);
    if (m.alpha) e[3] = widen(e[3], m.alpha + extra);
  }
  const subset = (i: number) => (m.subsets === 1 ? 0 : m.subsets === 2 ? (partitions2[part] >> i) & 1 : (partitions3[part] >>> (i * 2)) & 3);
  const anchor = (i: number) => i === 0 || (m.subsets === 2 && i === anchors2[part]) || (m.subsets === 3 && (i === anchors3a[part] || i === anchors3b[part]));
  const first = Array.from({ length: 16 }, (_, i) => read(m.index - (anchor(i) ? 1 : 0)));
  const second = m.index2 ? Array.from({ length: 16 }, (_, i) => read(m.index2 - (i === 0 ? 1 : 0))) : first;
  const colorIndex = selector ? second : first;
  const alphaIndex = selector ? first : second;
  const colorWeights = weights[selector ? m.index2 : m.index];
  const alphaWeights = weights[selector ? m.index : m.index2 || m.index];
  return Array.from({ length: 16 }, (_, i) => {
    const a = ends[subset(i) * 2];
    const b = ends[subset(i) * 2 + 1];
    const mix = (c: number, w: number) => ((64 - w) * a[c] + w * b[c] + 32) >> 6;
    const out = [mix(0, colorWeights[colorIndex[i]]), mix(1, colorWeights[colorIndex[i]]), mix(2, colorWeights[colorIndex[i]]), mix(3, alphaWeights[alphaIndex[i]])];
    if (rotation) [out[rotation - 1], out[3]] = [out[3], out[rotation - 1]];
    return out;
  });
}

export type Picture = { width: number; height: number; data: Uint8Array };

export function decodeBc7Dds(file: Buffer): Picture {
  const format = file.readUInt32LE(128);
  if (file.toString("latin1", 84, 88) !== "DX10" || (format !== 98 && format !== 99)) throw new Error("not a BC7 texture");
  const height = file.readUInt32LE(12);
  const width = file.readUInt32LE(16);
  const data = new Uint8Array(width * height * 4);
  const cols = Math.ceil(width / 4);
  for (let by = 0; by < Math.ceil(height / 4); by++) {
    for (let bx = 0; bx < cols; bx++) {
      decodeBlock(file, 148 + (by * cols + bx) * 16).forEach((p, i) => {
        const x = bx * 4 + (i % 4);
        const y = by * 4 + (i >> 2);
        if (x < width && y < height) data.set(p, (y * width + x) * 4);
      });
    }
  }
  return { width, height, data };
}
