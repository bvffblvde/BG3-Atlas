import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { divine, repoRoot } from "./lib/game.ts";
import { existsSync } from "node:fs";
import { buildData } from "./lib/builddata.ts";
import { groupLevels } from "./lib/level.ts";
import { mapGroups } from "./lib/maps.ts";
import type { Submap } from "./lib/submaps.ts";
import { readLsxFile } from "./lib/lsx.ts";
import { loadSubmaps } from "./lib/submaps.ts";
import { TemplateIndex } from "./lib/templates.ts";
import { panelStateMachine, panelWidget } from "./lib/panelxaml.ts";
import { checkRegistry, fightTextures, iconTextures, metadataLsx } from "./lib/icontexture.ts";
import { ensureUnpacked, patchTheme, worldMapThemes } from "./lib/themes.ts";

const source = path.join(repoRoot, "mod", "BG3Atlas");
const stage = path.join(repoRoot, "work", "build", "BG3Atlas");
const outDir = path.join(repoRoot, "dist");
const pak = path.join(outDir, "BG3Atlas.pak");

rmSync(stage, { recursive: true, force: true });
cpSync(source, stage, { recursive: true });
const lsxRoot = path.join(repoRoot, "work", "unpacked", "lsx");
const templates = new TemplateIndex(
  ["Shared", "SharedDev", "Gustav", "GustavDev", "GustavX"]
    .map((m) => path.join(lsxRoot, "Public", m, "RootTemplates", "_merged.lsx"))
    .filter((f) => existsSync(f))
    .map(readLsxFile),
);
const submaps: Record<string, Submap[]> = {};
for (const group of mapGroups) {
  if (["Gustav", "GustavDev"].some((m) => existsSync(path.join(lsxRoot, "Mods", m, "Levels", group.main)))) {
    submaps[group.main] = loadSubmaps(lsxRoot, groupLevels(lsxRoot, templates, group));
  }
}
for (const w of buildData({ pointsFile: path.join(repoRoot, "data", "points.json"), lsxRoot, stageDir: stage, submaps })) console.log(w);
console.log("generated point data");

const gui = path.join(stage, "Mods", "BG3Atlas", "GUI");
const withTheme = !process.argv.includes("--no-theme");
for (const theme of withTheme ? worldMapThemes : []) {
  const target = path.join(stage, ...theme.file.split("/"));
  mkdirSync(path.dirname(target), { recursive: true });
  const vanilla = process.argv.includes("--theme-vanilla");
  writeFileSync(target, vanilla ? readFileSync(ensureUnpacked(theme)) : patchTheme(theme));
  console.log(`${vanilla ? "copied vanilla" : "patched"} ${theme.file}`);
}

if (!process.argv.includes("--no-panel")) {
  mkdirSync(path.join(gui, "Pages"), { recursive: true });
  mkdirSync(path.join(gui, "StateMachines"), { recursive: true });
  writeFileSync(path.join(gui, "Pages", "BG3A_Panel.xaml"), panelWidget("mouse"));
  writeFileSync(path.join(gui, "Pages", "BG3A_Panel_c.xaml"), panelWidget("pad"));
  writeFileSync(path.join(gui, "StateMachines", "Keyboard.xaml"), panelStateMachine("mouse"));
  writeFileSync(path.join(gui, "StateMachines", "Controller.xaml"), panelStateMachine("pad"));
  console.log("generated panel widgets");
}

const textures = [...iconTextures(), ...fightTextures()];
mkdirSync(path.join(gui, "Assets", "BG3Atlas"), { recursive: true });
for (const t of textures) writeFileSync(path.join(gui, "Assets", "BG3Atlas", `${t.name}.DDS`), t.dds);
const metadata = path.join(repoRoot, "work", "build", "metadata.lsx");
writeFileSync(metadata, metadataLsx(textures));
divine(["-a", "convert-resource", "-s", metadata, "-d", path.join(gui, "metadata.lsf"), "-i", "lsx", "-o", "lsf"]);
checkRegistry(readFileSync(path.join(gui, "metadata.lsf")));
console.log(`generated ${textures.length} icon textures`);

mkdirSync(outDir, { recursive: true });
rmSync(pak, { force: true });
console.log(divine(["-a", "create-package", "-s", stage, "-d", pak]).trim());
console.log(divine(["-a", "list-package", "-s", pak]).trim());
