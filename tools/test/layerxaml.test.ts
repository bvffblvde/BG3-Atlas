import { existsSync } from "node:fs";
import { XMLValidator } from "fast-xml-parser";
import { describe, expect, it } from "vitest";
import { categoryRules } from "../categories.ts";
import { categoryColors, categoryIcons } from "../../mod/xaml/icons.ts";
import { layerXaml } from "../lib/layerxaml.ts";
import { patchTheme, unpackedPath, worldMapThemes } from "../lib/themes.ts";

const ids = categoryRules.map((r) => r.id);
const xaml = layerXaml();
const wrapped = `<Grid xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" xmlns:ls="clr-namespace:ls" xmlns:noesis="clr-namespace:noesis">${xaml}</Grid>`;

describe("categoryIcons", () => {
  it("has an icon for every category", () => {
    expect(Object.keys(categoryIcons).sort()).toEqual([...ids].sort());
  });

  it.each(ids)("%s glyph uses only path commands and numbers", (id) => {
    expect(categoryIcons[id].glyph).toMatch(/^[MLQAZmlqaz0-9.,\s-]+$/);
  });
});

describe("categoryColors", () => {
  it("gives every category its own rim color", () => {
    const rims = ids.map((id) => categoryColors[id].rim);
    expect(new Set(rims).size).toBe(ids.length);
  });
});

describe("layerXaml", () => {
  it("is well formed", () => {
    expect(XMLValidator.validate(wrapped)).toBe(true);
  });

  it("has one named layer and two items controls per category", () => {
    expect(xaml.split('x:Name="BG3A_Layer"').length).toBe(2);
    for (const id of ids) {
      expect(xaml.split(`x:Name="BG3A_Cat_${id}"`).length).toBe(2);
      expect(xaml.split(`x:Name="BG3A_Found_${id}"`).length).toBe(2);
      expect(xaml).toContain(`ItemsSource="{Binding Cat_${id}}"`);
      expect(xaml).toContain(`ItemsSource="{Binding Found_${id}}"`);
    }
  });

  it("makes icons clickable with a tooltip, dims found ones, keeps the empty layer transparent to the mouse", () => {
    expect(xaml).not.toContain("Command=");
    expect(xaml.split('<ls:LSNineSliceImage ImageSource="pack://application:,,,/Core;component/Assets/ContextMenu/contextMenu_bg.png"').length - 1).toBe(ids.length * 2 + 2);
    expect(xaml.split('Text="{Binding Label}" FontSize="{Binding LabelSize}"').length - 1).toBe(ids.length * 2 + 2);
    expect(xaml.split("<ToolTip.Template>").length - 1).toBe(ids.length * 2 + 2);
    expect(xaml.split('<ToolTip Placement="Right" HorizontalOffset="6">').length - 1).toBe(ids.length * 2 + 2);
    expect(xaml).not.toContain("LSTooltip");
    expect(xaml).toMatch(/x:Name="BG3A_Found_trap"[^>]*Opacity="0.45"/);
    expect(xaml).not.toMatch(/x:Name="BG3A_Layer"[^>]*IsHitTestVisible/);
  });

  it("draws every point as a texture, vector icons overflow the vertex buffer when a whole act is on screen", () => {
    for (const id of ids) {
      const start = xaml.indexOf(`x:Name="BG3A_Cat_${id}"`);
      const control = xaml.slice(start, xaml.indexOf("</ItemsControl>", start));
      expect(control.split("<Image ").length).toBe(2);
      expect(control).toContain('Source="{Binding Icon}" noesis:Element.PPAAMode="Disabled"');
      expect(control).not.toMatch(/<(Ellipse|Path) /);
    }
  });

  it("draws people over things and barrels at the very bottom", () => {
    for (const kind of ["Cat", "Found"]) {
      const at = (id: string) => xaml.indexOf(`x:Name="BG3A_${kind}_${id}"`);
      for (const person of ["trader", "boss", "quest_npc", "animal", "waypoint"]) {
        for (const thing of ["container", "remains", "chest", "book", "ingredient", "trap", "locked_door"]) expect(at(person)).toBeGreaterThan(at(thing));
      }
      for (const id of ids.filter((i) => i !== "container")) expect(at(id)).toBeGreaterThan(at("container"));
    }
  });

  it("names no image of ours, the game reads the theme before it knows the images of the mod", () => {
    expect(xaml).not.toContain("Assets/BG3Atlas");
  });

  it("draws search highlights on top without catching the mouse", () => {
    expect(xaml).toMatch(/x:Name="BG3A_Search" ItemsSource="\{Binding Search\}" IsHitTestVisible="False"/);
    expect(xaml.lastIndexOf('x:Name="BG3A_Search"')).toBeGreaterThan(xaml.lastIndexOf('x:Name="BG3A_Cat_'));
  });

  it("draws fight areas under every icon, scaled with the map and transparent to the mouse, with a marker carrying the tooltip", () => {
    for (const kind of ["hostile", "other"]) {
      expect(xaml).toContain(`x:Name="BG3A_Areas_${kind}" ItemsSource="{Binding Areas_${kind}}"`);
      expect(xaml.indexOf(`BG3A_Areas_${kind}`)).toBeLessThan(xaml.indexOf("BG3A_Found_"));
    }
    expect(xaml.split('<Image Canvas.Left="{Binding Left}" Canvas.Top="{Binding Top}" Width="{Binding Size}" Height="{Binding Size}" Source="{Binding Ring}" Stretch="Fill" IsHitTestVisible="False"/>').length - 1).toBe(2);
    expect(xaml.split("<ToolTip.Template>").length - 1).toBe(ids.length * 2 + 2);
  });

  it("avoids constructs that crashed the game", () => {
    expect(xaml).not.toContain("DataTrigger");
    expect(xaml).not.toContain("{x:Null}");
    expect(xaml).not.toContain("AncestorType=ItemsControl");
  });

  it("keeps the projection on the whole layer", () => {
    expect(xaml).toContain("ProjectionMatrix");
    expect(xaml.split("ProjectionMatrix").length).toBe(2);
  });

  it("wraps the layer in a plain frame of the size of the map picture that can carry the fog as a mask", () => {
    const frame = xaml.indexOf('<Grid x:Name="BG3A_Fog" Panel.ZIndex="{Binding DataContext.LayerZ, ElementName=BG3A_Layer, FallbackValue=1}" Width="{Binding ElementName=MapImage,Path=ActualWidth}" Height="{Binding ElementName=MapImage,Path=ActualHeight}">');
    expect(frame).toBeGreaterThan(-1);
    expect(xaml.indexOf('x:Name="BG3A_Layer"')).toBeGreaterThan(frame);
    expect(xaml.slice(frame, xaml.indexOf('x:Name="BG3A_Layer"'))).not.toContain("RenderTransform");
    const mask = xaml.indexOf('x:Name="BG3A_FogMask" Visibility="Collapsed"');
    expect(mask).toBeGreaterThan(-1);
    expect(mask).toBeLessThan(frame);
    expect(xaml.slice(mask, frame)).toContain('<ImageBrush ImageSource="{Binding ShroudImageUri}">');
    expect(xaml.slice(mask, frame)).toContain('ScaleX="{Binding ShroudScale.X}"');
    expect(xaml.slice(mask, frame)).toContain('x:Name="BG3A_NoMask" Visibility="Collapsed"');
  });

  it.each(worldMapThemes.filter((t) => existsSync(unpackedPath(t))).map((t) => [t.file, t] as const))("patches %s", (_, theme) => {
    expect(patchTheme(theme).split('x:Name="BG3A_Layer"').length).toBe(2);
  });
});
