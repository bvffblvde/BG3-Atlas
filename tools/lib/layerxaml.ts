import { categoryRules, type CategoryId } from "../categories.ts";

const pad = (n: number) => " ".repeat(n);

export function iconSource(name: string): string {
  return `pack://application:,,,/Core;component/Assets/BG3Atlas/${name}.png`;
}

export const cardArt = "Assets/ContextMenu/contextMenu_bg";

function card(indent: number): string[] {
  return [
    `${pad(indent)}<ls:LSNineSliceImage ImageSource="pack://application:,,,/Core;component/${cardArt}.png" Slices="42" MinHeight="86">`,
    `${pad(indent + 4)}<TextBlock Margin="28,18,34,18" VerticalAlignment="Center" Text="{Binding Label}" FontSize="{Binding LabelSize}" Foreground="#FFF2DDA0"/>`,
    `${pad(indent)}</ls:LSNineSliceImage>`,
  ];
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
    `${pad(48)}<Image Width="24" Height="24" Source="{Binding Icon}" noesis:Element.PPAAMode="Disabled">`,
    `${pad(52)}<Image.ToolTip>`,
    `${pad(56)}<ToolTip Placement="Right" HorizontalOffset="6">`,
    `${pad(60)}<ToolTip.Template>`,
    `${pad(64)}<ControlTemplate TargetType="ToolTip">`,
    ...card(68),
    `${pad(64)}</ControlTemplate>`,
    `${pad(60)}</ToolTip.Template>`,
    `${pad(56)}</ToolTip>`,
    `${pad(52)}</Image.ToolTip>`,
    `${pad(48)}</Image>`,
    `${pad(44)}</Canvas>`,
    `${pad(40)}</DataTemplate>`,
    `${pad(36)}</ItemsControl.ItemTemplate>`,
    `${pad(32)}</ItemsControl>`,
  ].join("\n");
}

function areasControl(kind: "hostile" | "other"): string {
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
    `${pad(44)}<Canvas Opacity="{Binding Shade}">`,
    `${pad(48)}<Image Canvas.Left="{Binding Left}" Canvas.Top="{Binding Top}" Width="{Binding Size}" Height="{Binding Size}" Source="{Binding Ring}" Stretch="Fill" IsHitTestVisible="False"/>`,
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
    ...card(72),
    `${pad(68)}</ControlTemplate>`,
    `${pad(64)}</ToolTip.Template>`,
    `${pad(60)}</ToolTip>`,
    `${pad(56)}</Canvas.ToolTip>`,
    `${pad(56)}<Image Width="24" Height="24" Source="{Binding Icon}" IsHitTestVisible="False"/>`,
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

const mapSize = 'Width="{Binding ElementName=MapImage,Path=ActualWidth}" Height="{Binding ElementName=MapImage,Path=ActualHeight}"';

function fogMask(): string[] {
  return [
    `${pad(28)}<Rectangle x:Name="BG3A_FogMask" Visibility="Collapsed" IsHitTestVisible="False" ${mapSize}>`,
    `${pad(32)}<Rectangle.Fill>`,
    `${pad(36)}<ImageBrush ImageSource="{Binding ShroudImageUri}">`,
    `${pad(40)}<ImageBrush.RelativeTransform>`,
    `${pad(44)}<TransformGroup>`,
    `${pad(48)}<ScaleTransform CenterX="0.5" CenterY="0.5" ScaleX="{Binding ShroudScale.X}" ScaleY="{Binding ShroudScale.Y}"/>`,
    `${pad(48)}<TranslateTransform X="{Binding ShroudPos.X}" Y="{Binding ShroudPos.Y}"/>`,
    `${pad(44)}</TransformGroup>`,
    `${pad(40)}</ImageBrush.RelativeTransform>`,
    `${pad(36)}</ImageBrush>`,
    `${pad(32)}</Rectangle.Fill>`,
    `${pad(28)}</Rectangle>`,
    `${pad(28)}<Rectangle x:Name="BG3A_NoMask" Visibility="Collapsed" IsHitTestVisible="False" Fill="#FFFFFFFF"/>`,
  ];
}

export function layerXaml(): string {
  const bottomUp = categoryRules.map((r) => r.id).reverse();
  return [
    ...fogMask(),
    `${pad(28)}<Grid x:Name="BG3A_Fog" Panel.ZIndex="{Binding DataContext.LayerZ, ElementName=BG3A_Layer, FallbackValue=1}" ${mapSize}>`,
    `${pad(28)}<Rectangle x:Name="BG3A_FogCover" IsHitTestVisible="False" Fill="#01000000"/>`,
    `${pad(28)}<Grid x:Name="BG3A_Layer" ${mapSize}>`,
    `${pad(32)}<Grid.RenderTransform>`,
    `${pad(36)}<TransformGroup>`,
    `${pad(40)}<MatrixTransform Matrix="{Binding ProjectionMatrix,RelativeSource={RelativeSource AncestorType=ls:LSWorldMap}}" />`,
    `${pad(36)}</TransformGroup>`,
    `${pad(32)}</Grid.RenderTransform>`,
    areasControl("other"),
    areasControl("hostile"),
    ...bottomUp.map((id) => pointsControl(id, "Found")),
    ...bottomUp.map((id) => pointsControl(id, "Cat")),
    searchControl(),
    `${pad(28)}</Grid>`,
    `${pad(28)}</Grid>`,
    "",
  ].join("\n");
}
