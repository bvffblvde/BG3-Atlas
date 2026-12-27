import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { categoryIcons } from "../mod/xaml/icons.ts";
import { repoRoot } from "./lib/game.ts";

const outDir = path.join(repoRoot, ".github", "assets");

export function logoSvg(): string {
  const glyph = categoryIcons.waypoint.glyph;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-1.2 -1.2 26.4 26.4"><circle cx="12" cy="12" r="11" fill="#1A1208" stroke="#C9A45C" stroke-width="2.2"/><circle cx="12" cy="12" r="8.4" fill="none" stroke="#C9A45C" stroke-opacity="0.45" stroke-width="0.6"/><path d="${glyph}" fill="none" stroke="#F2DDA0" stroke-width="1.5" stroke-linejoin="round"/></svg>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "logo.svg"), logoSvg());
  console.log("wrote logo.svg");
}
