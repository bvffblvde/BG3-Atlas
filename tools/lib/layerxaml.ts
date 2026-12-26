import { categoryColors, categoryIcons, iconGlyph } from "../../mod/xaml/icons.ts";
import { categoryRules, type CategoryId } from "../categories.ts";

const pad = (n: number) => " ".repeat(n);

export function iconCanvas(id: CategoryId, indent: number): string {
  const icon = categoryIcons[id];
  const color = categoryColors[id];
  const i = pad(indent);
  return [
    `${i}<Ellipse Width="24" Height="24" Fill="${color.disc}" Stroke="${color.rim}" StrokeThickness="2.2"/>`,
    `${i}<Path Data="${icon.glyph}" Stroke="${iconGlyph}" StrokeThickness="1.7"/>`,
  ].join("\n");
}

export function iconSource(name: string): string {
  return `pack://application:,,,/Core;component/Assets/BG3Atlas/${name}.png`;
}

function pointsControl(id: CategoryId, kind: "Cat" | "Found"): string {
  const scale = "{Binding MinWidth, RelativeSource={RelativeSource AncestorType=ls:LSWorldMap}}";
  const dim = kind === "Found" ? ' Opacity="0.45"' : "";
  return [
    `${pad(32)}<ItemsControl x:Name="BG3A_${kind}_${id}" ItemsSource="{Binding ${kind}_${id}}"${dim}>`,
    `${pad(36)}<ItemsControl.ItemsPanel>`,
    `${pad(40)}<ItemsPanelTemplate>`,
    `${pad(44)}<Canvas />`,
    `${pad(40)}</ItemsPanelTemplate>`,
    `${pad(36)}</ItemsControl.ItemsPanel>`,
    `${pad(36)}<ItemsControl.ItemTemplate>`,
    `${pad(40)}<DataTemplate>`,
    `${pad(44)}<Canvas>`,
    `${pad(48)}<Canvas.RenderTransform>`,
    `${pad(52)}<TransformGroup>`,
    `${pad(56)}<TranslateTransform X="-12" Y="-12"/>`,
    `${pad(56)}<ScaleTransform ScaleX="${scale}" ScaleY="${scale}"/>`,
    `${pad(56)}<TranslateTransform X="{Binding PosX}" Y="{Binding PosY}"/>`,
    `${pad(52)}</TransformGroup>`,
    `${pad(48)}</Canvas.RenderTransform>`,
    `${pad(48)}<Image Width="24" Height="24" Source="${iconSource(id)}" noesis:Element.PPAAMode="Disabled">`,
    `${pad(52)}<Image.ToolTip>`,
    `${pad(56)}<ToolTip Placement="Right" HorizontalOffset="6">`,
    `${pad(60)}<ToolTip.Template>`,
    `${pad(64)}<ControlTemplate TargetType="ToolTip">`,
    `${pad(68)}<Border Background="#F01A1208" BorderBrush="#FF8C7346" BorderThickness="1" Padding="14,8,14,9">`,
    `${pad(72)}<TextBlock Text="{Binding Label}" FontSize="{Binding LabelSize}" Foreground="#FFF2DDA0"/>`,
    `${pad(68)}</Border>`,
    `${pad(64)}</ControlTemplate>`,
    `${pad(60)}</ToolTip.Template>`,
    `${pad(56)}</ToolTip>`,
    `${pad(52)}</Image.ToolTip>`,
    `${pad(48)}</Image>`,
    `${pad(48)}<Image Canvas.Left="16.5" Canvas.Top="0.5" Width="7" Height="7" Source="${iconSource("loot_dot")}" noesis:Element.PPAAMode="Disabled" Opacity="{Binding LootMark}" IsHitTestVisible="False"/>`,
    `${pad(44)}</Canvas>`,
    `${pad(40)}</DataTemplate>`,
    `${pad(36)}</ItemsControl.ItemTemplate>`,
    `${pad(32)}</ItemsControl>`,
  ].join("\n");
}

const fightGlyph = "M6.5,17.5 L15.5,8.5 M8.5,8.5 L17.5,17.5 M14,7 L17,7 L17,10 M7,7 L10,7 M7,7 L7,10";

function areasControl(kind: "hostile" | "other", fill: string, stroke: string, rim: string): string {
  const scale = "{Binding MinWidth, RelativeSource={RelativeSource AncestorType=ls:LSWorldMap}}";
  return [
    `${pad(32)}<ItemsControl x:Name="BG3A_Areas_${kind}" ItemsSource="{Binding Areas_${kind}}">`,
    `${pad(36)}<ItemsControl.ItemsPanel>`,
    `${pad(40)}<ItemsPanelTemplate>`,
    `${pad(44)}<Canvas />`,
    `${pad(40)}</ItemsPanelTemplate>`,
    `${pad(36)}</ItemsControl.ItemsPanel>`,
    `${pad(36)}<ItemsControl.ItemTemplate>`,
    `${pad(40)}<DataTemplate>`,
    `${pad(44)}<Canvas>`,
    `${pad(48)}<Ellipse Canvas.Left="{Binding Left}" Canvas.Top="{Binding Top}" Width="{Binding Size}" Height="{Binding Size}" Fill="${fill}" Stroke="${stroke}" StrokeThickness="0.8" IsHitTestVisible="False"/>`,
    `${pad(48)}<Canvas>`,
    `${pad(52)}<Canvas.RenderTransform>`,
    `${pad(56)}<TransformGroup>`,
    `${pad(60)}<TranslateTransform X="-12" Y="-12"/>`,
    `${pad(60)}<ScaleTransform ScaleX="${scale}" ScaleY="${scale}"/>`,
    `${pad(60)}<TranslateTransform X="{Binding PosX}" Y="{Binding PosY}"/>`,
    `${pad(56)}</TransformGroup>`,
    `${pad(52)}</Canvas.RenderTransform>`,
    `${pad(52)}<Canvas Width="24" Height="24" Background="#01000000">`,
    `${pad(56)}<Canvas.ToolTip>`,
    `${pad(60)}<ToolTip Placement="Right" HorizontalOffset="6">`,
    `${pad(64)}<ToolTip.Template>`,
    `${pad(68)}<ControlTemplate TargetType="ToolTip">`,
    `${pad(72)}<Border Background="#F01A1208" BorderBrush="#FF8C7346" BorderThickness="1" Padding="14,8,14,9">`,
    `${pad(76)}<TextBlock Text="{Binding Label}" FontSize="{Binding LabelSize}" Foreground="#FFF2DDA0"/>`,
    `${pad(72)}</Border>`,
    `${pad(68)}</ControlTemplate>`,
    `${pad(64)}</ToolTip.Template>`,
    `${pad(60)}</ToolTip>`,
    `${pad(56)}</Canvas.ToolTip>`,
    `${pad(56)}<Ellipse Width="24" Height="24" Fill="#EB1A1208" Stroke="${rim}" StrokeThickness="2.2"/>`,
    `${pad(56)}<Path Data="${fightGlyph}" Stroke="#FFF2DDA0" StrokeThickness="1.7"/>`,
    `${pad(52)}</Canvas>`,
    `${pad(48)}</Canvas>`,
    `${pad(44)}</Canvas>`,
    `${pad(40)}</DataTemplate>`,
    `${pad(36)}</ItemsControl.ItemTemplate>`,
    `${pad(32)}</ItemsControl>`,
  ].join("\n");
}

function searchControl(): string {
  const scale = "{Binding MinWidth, RelativeSource={RelativeSource AncestorType=ls:LSWorldMap}}";
  return [
    `${pad(32)}<ItemsControl x:Name="BG3A_Search" ItemsSource="{Binding Search}" IsHitTestVisible="False">`,
    `${pad(36)}<ItemsControl.ItemsPanel>`,
    `${pad(40)}<ItemsPanelTemplate>`,
    `${pad(44)}<Canvas />`,
    `${pad(40)}</ItemsPanelTemplate>`,
    `${pad(36)}</ItemsControl.ItemsPanel>`,
    `${pad(36)}<ItemsControl.ItemTemplate>`,
    `${pad(40)}<DataTemplate>`,
    `${pad(44)}<Canvas>`,
    `${pad(48)}<Canvas.RenderTransform>`,
    `${pad(52)}<TransformGroup>`,
    `${pad(56)}<TranslateTransform X="-12" Y="-12"/>`,
    `${pad(56)}<ScaleTransform ScaleX="${scale}" ScaleY="${scale}"/>`,
    `${pad(56)}<TranslateTransform X="{Binding PosX}" Y="{Binding PosY}"/>`,
    `${pad(52)}</TransformGroup>`,
    `${pad(48)}</Canvas.RenderTransform>`,
    `${pad(48)}<Ellipse Canvas.Left="-8" Canvas.Top="-8" Width="40" Height="40" Stroke="#FFFFF1C4" StrokeThickness="3"/>`,
    `${pad(48)}<Ellipse Canvas.Left="-13" Canvas.Top="-13" Width="50" Height="50" Stroke="#99FFF1C4" StrokeThickness="2"/>`,
    `${pad(44)}</Canvas>`,
    `${pad(40)}</DataTemplate>`,
    `${pad(36)}</ItemsControl.ItemTemplate>`,
    `${pad(32)}</ItemsControl>`,
  ].join("\n");
}

export function layerXaml(): string {
  return [
    `${pad(28)}<Grid x:Name="BG3A_Layer" Panel.ZIndex="{Binding LayerZ}" Width="{Binding ElementName=MapImage,Path=ActualWidth}" Height="{Binding ElementName=MapImage,Path=ActualHeight}">`,
    `${pad(32)}<Grid.RenderTransform>`,
    `${pad(36)}<TransformGroup>`,
    `${pad(40)}<MatrixTransform Matrix="{Binding ProjectionMatrix,RelativeSource={RelativeSource AncestorType=ls:LSWorldMap}}" />`,
    `${pad(36)}</TransformGroup>`,
    `${pad(32)}</Grid.RenderTransform>`,
    areasControl("other", "#24B8A57A", "#99B8A57A", "#FFB8A57A"),
    areasControl("hostile", "#30D0402F", "#C0E05040", "#FFE05040"),
    ...categoryRules.map((r) => pointsControl(r.id, "Found")),
    ...categoryRules.map((r) => pointsControl(r.id, "Cat")),
    searchControl(),
    `${pad(28)}</Grid>`,
    "",
  ].join("\n");
}
