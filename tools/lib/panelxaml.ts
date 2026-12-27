import { categoryRules, type CategoryId } from "../categories.ts";
import { categoryIcons } from "../../mod/xaml/icons.ts";
import { iconSource } from "./layerxaml.ts";

const groupOrder = ["loot", "world", "npc", "danger"];

export function panelOrder(): CategoryId[] {
  const ids = categoryRules.map((r) => r.id);
  return groupOrder.flatMap((g) => ids.filter((id) => categoryIcons[id].group === g));
}

const pad = (n: number) => " ".repeat(n);
const ink = "#FFF2DDA0";
const dim = "#FFB8A57A";
const label = "#FFE9D3A4";

export const panelWidth = 740;

export const panelArt = {
  frame: "Shared/mods_introPane_panelBG",
  divider: "Map/map_sidePane_decor",
  row: "Journal/li_inactive",
  light: "Map/listItem_bg_h",
  button: "Buttons/Btn_small_brown_d",
  buttonLit: "Buttons/Btn_small_brown_h",
};

const art = (name: keyof typeof panelArt) => `pack://application:,,,/Core;component/Assets/${panelArt[name]}.png`;

function picture(indent: number, name: keyof typeof panelArt, rest: string): string {
  return `${pad(indent)}<Rectangle IsHitTestVisible="False" ${rest}><Rectangle.Fill><ImageBrush ImageSource="${art(name)}" Stretch="Fill"/></Rectangle.Fill></Rectangle>`;
}

function divider(indent: number, margin: string): string {
  return picture(indent, "divider", `Width="560" Height="20" HorizontalAlignment="Center" Margin="${margin}"`);
}

function selectedRow(indent: number, name: string): string {
  const stops = [["#00F2DDA0", 0], ["#70F2DDA0", 0.25], ["#70F2DDA0", 0.75], ["#00F2DDA0", 1]].map(([c, at]) => `<GradientStop Color="${c}" Offset="${at}"/>`).join("");
  return `${pad(indent)}<Rectangle IsHitTestVisible="False" Opacity="{Binding Sel_${name}}"><Rectangle.Fill><LinearGradientBrush StartPoint="0,0" EndPoint="1,0">${stops}</LinearGradientBrush></Rectangle.Fill></Rectangle>`;
}

function flatButton(indent: number, command: string, parameter: string | null, body: string[], cell = "", look: "row" | "button" = "button", selected?: string): string[] {
  const frame = 'Margin="-2,-1,-2,-1"';
  const p = parameter ? ` CommandParameter="${parameter}"` : "";
  return [
    `${pad(indent)}<Button Command="{Binding ${command}}"${p}${cell}>`,
    `${pad(indent + 4)}<Button.Template>`,
    `${pad(indent + 8)}<ControlTemplate TargetType="Button">`,
    `${pad(indent + 12)}<Grid Background="#01000000">`,
    ...(look === "button" ? [picture(indent + 16, "button", frame)] : [picture(indent + 16, "row", 'Opacity="0.3" Margin="0,6,0,0"')]),
    ...(selected && look === "row" ? [selectedRow(indent + 16, selected)] : []),
    ...(selected && look === "button" ? [picture(indent + 16, "buttonLit", `${frame} Opacity="{Binding Sel_${selected}}"`)] : []),
    look === "button" ? picture(indent + 16, "buttonLit", `x:Name="Light" ${frame} Opacity="0"`) : picture(indent + 16, "light", 'x:Name="Light" Opacity="0"'),
    `${pad(indent + 16)}<ContentPresenter Margin="${look === "button" ? "16,5,16,6" : "6,1,6,1"}" HorizontalAlignment="${look === "button" ? "Center" : "Stretch"}" VerticalAlignment="Center"/>`,
    `${pad(indent + 12)}</Grid>`,
    `${pad(indent + 12)}<ControlTemplate.Triggers>`,
    `${pad(indent + 16)}<Trigger Property="IsMouseOver" Value="True">`,
    `${pad(indent + 20)}<Setter TargetName="Light" Property="Opacity" Value="0.9"/>`,
    `${pad(indent + 16)}</Trigger>`,
    `${pad(indent + 12)}</ControlTemplate.Triggers>`,
    `${pad(indent + 8)}</ControlTemplate>`,
    `${pad(indent + 4)}</Button.Template>`,
    ...body,
    `${pad(indent)}</Button>`,
  ];
}

export type PanelMode = "mouse" | "pad";

function row(id: CategoryId, indent: number, index: number, mode: PanelMode): string[] {
  const cell = ` Grid.Row="${Math.floor(index / 2)}" Grid.Column="${index % 2}"`;
  return flatButton(indent, "Toggle", id, [
    `${pad(indent + 4)}<Grid Opacity="{Binding Alpha_${id}}">`,
    `${pad(indent + 8)}<Grid.ColumnDefinitions>`,
    `${pad(indent + 12)}<ColumnDefinition Width="44"/>`,
    `${pad(indent + 12)}<ColumnDefinition Width="*"/>`,
    `${pad(indent + 12)}<ColumnDefinition Width="Auto"/>`,
    `${pad(indent + 8)}</Grid.ColumnDefinitions>`,
    `${pad(indent + 8)}<Image Width="35" Height="35" HorizontalAlignment="Left" Source="${iconSource(id)}"/>`,
    `${pad(indent + 8)}<TextBlock Grid.Column="1" Text="{Binding Label_${id}}" Foreground="${ink}" FontSize="26" VerticalAlignment="Center" TextTrimming="CharacterEllipsis"/>`,
    `${pad(indent + 8)}<TextBlock Grid.Column="2" Text="{Binding Count_${id}}" Foreground="${dim}" FontSize="22" VerticalAlignment="Center" Margin="8,0,4,0"/>`,
    `${pad(indent + 4)}</Grid>`,
  ], cell, "row", mode === "pad" ? id : undefined);
}

function optionButton(indent: number, command: string, text: string, sel: string, column: number, mode: PanelMode, rowIndex = 0): string[] {
  return flatButton(indent, command, null, [
    `${pad(indent + 4)}<Grid>`,
    `${pad(indent + 8)}<TextBlock Text="{Binding ${text}}" Foreground="${label}" FontSize="24" TextTrimming="CharacterEllipsis"/>`,
    `${pad(indent + 4)}</Grid>`,
  ], ` Grid.Row="${rowIndex}" Grid.Column="${column}" Margin="4,2,4,2"`, "button", mode === "pad" ? sel : undefined);
}

function searchBox(i: number): string[] {
  return [
    `${pad(i)}<Grid Grid.Column="1" Margin="18,0,12,0" VerticalAlignment="Center">`,
    `${pad(i + 4)}<Border Background="#FF14161A" BorderBrush="#FF8A6238" BorderThickness="2" CornerRadius="4" Padding="8,2,8,2">`,
    `${pad(i + 8)}<ls:LSTextBox x:Name="BG3A_SearchBox" Text="{Binding Query, Mode=TwoWay}" TextImmediateSourceUpdate="True" Style="{StaticResource DefaultInputBox}" TextAlignment="Left" FontSize="24" Foreground="${ink}"/>`,
    `${pad(i + 4)}</Border>`,
    `${pad(i + 4)}<TextBlock x:Name="BG3A_SearchInfo" Text="{Binding SearchHint}" Foreground="${dim}" FontSize="20" Margin="0,0,10,0" HorizontalAlignment="Right" VerticalAlignment="Center" IsHitTestVisible="False"/>`,
    `${pad(i)}</Grid>`,
  ];
}

export function padHintBar(): string {
  const i = 24;
  const enabled = 'IsEnabled="{Binding IsChecked, ElementName=BG3A_PadBtn}" EatInput="True"';
  return [
    `${pad(i)}<ls:LSToggleButton x:Name="BG3A_PadBtn" ls:LSToggleButton.BoundEvent="UIFilter" Tag="Atlas" ContentTemplate="{StaticResource ControllerButtonHint}" Content="{Binding CurrentPlayer.UIData.InputEvents, ConverterParameter=UIFilter, Converter={StaticResource FindInputEventConverter}}" EatInput="False"/>`,
    `${pad(i)}<ls:LSInputBinding BoundEvent="UILeft" Command="{Binding DataContext.PadPrev, ElementName=BG3A_Panel}" ${enabled}/>`,
    `${pad(i)}<ls:LSInputBinding BoundEvent="UIRight" Command="{Binding DataContext.PadNext, ElementName=BG3A_Panel}" ${enabled}/>`,
    `${pad(i)}<ls:LSInputBinding BoundEvent="UIUp" Command="{Binding DataContext.PadUp, ElementName=BG3A_Panel}" ${enabled}/>`,
    `${pad(i)}<ls:LSInputBinding BoundEvent="UIDown" Command="{Binding DataContext.PadDown, ElementName=BG3A_Panel}" ${enabled}/>`,
    `${pad(i)}<ls:LSButton ls:LSButton.BoundEvent="UIAccept" ls:LSButton.EatInput="True" Tag="{Binding DataContext.ToggleMarkText, ElementName=BG3A_Panel}" ContentTemplate="{StaticResource ControllerButtonHint}" Content="{Binding CurrentPlayer.UIData.InputEvents, ConverterParameter=UIAccept, Converter={StaticResource FindInputEventConverter}}" Command="{Binding DataContext.PadToggle, ElementName=BG3A_Panel}" IsEnabled="{Binding IsChecked, ElementName=BG3A_PadBtn}" Visibility="{Binding IsChecked, ElementName=BG3A_PadBtn, Converter={StaticResource BoolToVisibleConverter}}"/>`,
    "",
  ].join("\n");
}

export function panelXaml(mode: PanelMode = "mouse"): string {
  const i = 16;
  const visibility = mode === "pad" ? ' Visibility="{Binding IsChecked, ElementName=BG3A_PadBtn, Converter={StaticResource BoolToVisibleConverter}}"' : "";
  const placement = mode === "pad" ? 'Margin="60,230,0,0"' : 'Margin="60,444,0,0"';
  const lines = [
    `${pad(i)}<Viewbox x:Name="BG3A_Panel" ${placement} HorizontalAlignment="Left" VerticalAlignment="Top" Width="{Binding PanelWidth, FallbackValue=0}" Stretch="Uniform"${visibility}>`,
    `${pad(i + 4)}<Grid x:Name="BG3A_PanelBox" Width="${panelWidth}">`,
    `${pad(i + 4)}<Rectangle Fill="#F0100B09" Margin="6"/>`,
    picture(i + 4, "frame", 'Margin="-20,-22,-20,-20"'),
    `${pad(i + 4)}<StackPanel Margin="38,28,38,46">`,
    `${pad(i + 8)}<Grid Margin="4,0,4,4">`,
    `${pad(i + 12)}<Grid.ColumnDefinitions>`,
    `${pad(i + 16)}<ColumnDefinition Width="Auto"/>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 16)}<ColumnDefinition Width="Auto"/>`,
    `${pad(i + 12)}</Grid.ColumnDefinitions>`,
    `${pad(i + 12)}<TextBlock Text="{Binding Title}" Foreground="${ink}" FontSize="32" VerticalAlignment="Center"/>`,
    ...(mode === "mouse" ? searchBox(i + 12) : []),
    `${pad(i + 12)}<StackPanel Grid.Column="2" Orientation="Horizontal" HorizontalAlignment="Right">`,
    ...flatButton(i + 16, "ShowAll", null, [`${pad(i + 20)}<TextBlock Text="{Binding AllText}" Foreground="${label}" FontSize="24"/>`]),
    ...flatButton(i + 16, "HideAll", null, [`${pad(i + 20)}<TextBlock Text="{Binding NoneText}" Foreground="${label}" FontSize="24"/>`], ' Margin="6,0,0,0"'),
    `${pad(i + 12)}</StackPanel>`,
    `${pad(i + 8)}</Grid>`,
    `${pad(i + 8)}<Grid Margin="-4,0,-4,2">`,
    `${pad(i + 12)}<Grid.ColumnDefinitions>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 12)}</Grid.ColumnDefinitions>`,
    ...flatButton(i + 12, "ToggleFog", null, [`${pad(i + 16)}<TextBlock Text="{Binding FogText}" Foreground="${label}" FontSize="24"/>`], ' Margin="4,2,4,2"'),
    ...flatButton(i + 12, "ToggleGrid", null, [`${pad(i + 16)}<TextBlock Text="{Binding GridText}" Foreground="${label}" FontSize="24"/>`], ' Grid.Column="1" Margin="4,2,4,2"'),
    `${pad(i + 8)}</Grid>`,
    divider(i + 8, "0,2,0,0"),
    `${pad(i + 8)}<Grid>`,
    `${pad(i + 12)}<Grid.ColumnDefinitions>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 12)}</Grid.ColumnDefinitions>`,
    `${pad(i + 12)}<Grid.RowDefinitions>`,
    ...panelOrder().filter((_, n) => n % 2 === 0).map(() => `${pad(i + 16)}<RowDefinition Height="Auto"/>`),
    `${pad(i + 12)}</Grid.RowDefinitions>`,
    ...panelOrder().flatMap((id, n) => row(id, i + 12, n, mode)),
    `${pad(i + 8)}</Grid>`,
    divider(i + 8, "0,2,0,0"),
    `${pad(i + 8)}<Grid Margin="-4,0,-4,0">`,
    `${pad(i + 12)}<Grid.ColumnDefinitions>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 16)}<ColumnDefinition Width="*"/>`,
    `${pad(i + 12)}</Grid.ColumnDefinitions>`,
    `${pad(i + 12)}<Grid.RowDefinitions>`,
    `${pad(i + 16)}<RowDefinition Height="Auto"/>`,
    `${pad(i + 16)}<RowDefinition Height="Auto"/>`,
    `${pad(i + 12)}</Grid.RowDefinitions>`,
    ...optionButton(i + 12, "CycleSize", "SizeText", "size", 0, mode),
    ...optionButton(i + 12, "ToggleLegend", "LegendText", "legend", 1, mode),
    ...optionButton(i + 12, "ToggleFound", "FoundText", "found", 0, mode, 1),
    ...optionButton(i + 12, "ToggleFights", "FightsText", "fights", 1, mode, 1),
    `${pad(i + 8)}</Grid>`,
    ...(mode === "pad"
      ? [
          `${pad(i + 8)}<TextBlock x:Name="BG3A_CursorInfo" Text="" Foreground="${ink}" FontSize="26" Margin="0,10,0,0" TextWrapping="Wrap"/>`,
          `${pad(i + 8)}<TextBlock Text="{Binding PadHint}" Foreground="${dim}" FontSize="22" Margin="0,6,0,0" TextWrapping="Wrap"/>`,
        ]
      : [`${pad(i + 8)}<TextBlock Text="{Binding MouseHint}" Foreground="${dim}" FontSize="22" Margin="0,6,0,0" TextWrapping="Wrap"/>`]),
    `${pad(i + 4)}</StackPanel>`,
    `${pad(i + 4)}</Grid>`,
    `${pad(i)}</Viewbox>`,
    "",
  ];
  return lines.join("\n");
}

export function panelWidget(mode: PanelMode): string {
  const name = mode === "pad" ? "BG3A_PanelWidget_c" : "BG3A_PanelWidget";
  const hints =
    mode === "pad"
      ? [`            <StackPanel Orientation="Horizontal" HorizontalAlignment="Left" VerticalAlignment="Top" Margin="60,160,0,0">`, padHintBar(), `            </StackPanel>`]
      : [];
  return [
    `<ls:UIWidget x:Name="${name}"`,
    `             xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"`,
    `             xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"`,
    `             xmlns:ls="clr-namespace:ls;assembly=Code">`,
    `    <ls:UIWidget.Template>`,
    `        <ControlTemplate>`,
    `            <Grid x:Name="BG3A_Root">`,
    panelXaml(mode),
    ...hints,
    `            </Grid>`,
    `        </ControlTemplate>`,
    `    </ls:UIWidget.Template>`,
    `</ls:UIWidget>`,
    "",
  ].join("\n");
}

export function panelStateMachine(mode: PanelMode): string {
  const file = mode === "pad" ? "BG3A_Panel_c.xaml" : "BG3A_Panel.xaml";
  return [
    `<ls:StateMachine xmlns:ls="clr-namespace:ls;assembly=Code"`,
    `                 xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"`,
    `                 xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml">`,
    `    <ls:StateMachine.States>`,
    `        <ls:State Name="JournalMap" ModType="Extend">`,
    `            <ls:State.Widgets>`,
    `                <ls:StateWidget Filename="${file}" Layer="PopupPanels"/>`,
    `            </ls:State.Widgets>`,
    `        </ls:State>`,
    `    </ls:StateMachine.States>`,
    `</ls:StateMachine>`,
    "",
  ].join("\n");
}
