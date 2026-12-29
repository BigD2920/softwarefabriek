# Rustmodus: toont eerst welke vensters dicht zouden gaan, sluit ze pas na "Sluit deze", en altijd netjes (WM_CLOSE).
# Nooit geforceerd: vraagt een programma om op te slaan, dan blijft het gewoon open tot jij kiest.
#   rust.ps1            lijst tonen        rust.ps1 -Heropen   gesloten programma's weer starten
#   rust.ps1 -Alleen 12,34   test: alleen deze processen, zonder lijst
param([switch]$Heropen, [int[]]$Alleen)
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
Add-Type -TypeDefinition @'
using System;using System.Text;using System.Collections.Generic;using System.Runtime.InteropServices;
public class RW{ delegate bool P(IntPtr h,IntPtr l);
[DllImport("user32.dll")]static extern bool EnumWindows(P p,IntPtr l);[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);[DllImport("user32.dll")]public static extern bool IsWindow(IntPtr h);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[DllImport("user32.dll")]static extern int GetWindowLong(IntPtr h,int i);[DllImport("user32.dll")]static extern IntPtr GetWindow(IntPtr h,uint c);[DllImport("dwmapi.dll")]static extern int DwmGetWindowAttribute(IntPtr h,int a,out int v,int s);
[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
public static bool Open(IntPtr h){return IsWindow(h)&&IsWindowVisible(h);}
public static List<object[]> Lijst(){var r=new List<object[]>();EnumWindows((h,l)=>{int c=0;DwmGetWindowAttribute(h,14,out c,4);var s=new StringBuilder(300);GetWindowText(h,s,300);
if(IsWindowVisible(h)&&c==0&&s.Length>0&&GetWindow(h,4)==IntPtr.Zero&&(GetWindowLong(h,-20)&0x80)==0){uint p;GetWindowThreadProcessId(h,out p);r.Add(new object[]{h,(int)p,s.ToString()});}return true;},IntPtr.Zero);return r;}}
'@
$bewaard = "$PSScriptRoot\rust.json"
# Blijft altijd af: Windows zelf, beveiliging, stuurprogramma's, het schermpje, Ollama en Orchestrator (de ploeg).
$af = '^(explorer|dwm|csrss|winlogon|sihost|ShellExperienceHost|StartMenuExperienceHost|SearchHost|SearchApp|TextInputHost|LockApp|ShellHost|Taskmgr|SecurityHealth.*|MsMpEng|.*Defender.*|Radeon.*|AMD.*|atie.*|cncmd|ollama.*|agent-orchestrator|ao|wscript|SystemSettings)$'
$browser = '^(chrome|msedge|firefox|brave|opera|vivaldi|zen)$'; $schil = '^(WindowsTerminal|OpenConsole|conhost|cmd|powershell|pwsh)$'
if ($Heropen) {
  $l = @(); try { $l = @([IO.File]::ReadAllText($bewaard) | ConvertFrom-Json | % { $_ }) } catch { }
  foreach ($p in $l) { if (Get-Process -Name $p.naam -ErrorAction SilentlyContinue | ? { $_.MainWindowHandle -ne 0 }) { continue }; try { Start-Process -FilePath $p.pad -ErrorAction Stop } catch { try { Start-Process "$($p.naam).exe" -ErrorAction Stop } catch { } } }
  Remove-Item $bewaard -ErrorAction SilentlyContinue; exit
}
$groepen = [RW]::Lijst() | % { $p = Get-Process -Id $_[1] -ErrorAction SilentlyContinue; if ($p -and $p.Id -ne $PID -and $p.ProcessName -notmatch $af -and (-not $Alleen -or $Alleen -contains $p.Id)) { [pscustomobject]@{ h = $_[0]; id = $p.Id; naam = $p.ProcessName; titel = $_[2]; pad = $(try { $p.Path } catch { '' }) } } } | Group-Object naam
function Sluit($vensters) {
  $weg = @($vensters | Sort-Object naam -Unique | ? { $_.pad -and $_.naam -ne 'ApplicationFrameHost' } | % { @{ naam = $_.naam; pad = $_.pad } })
  $oud = @(); try { $oud = @([IO.File]::ReadAllText($bewaard) | ConvertFrom-Json | % { $_ }) } catch { }
  if (-not $Alleen) { [IO.File]::WriteAllText($bewaard, (ConvertTo-Json -Compress -InputObject @(@($oud | ? { $n = $_.naam; -not ($weg | ? { $_.naam -eq $n }) }) + $weg))) } # eerst bewaren wat we sluiten
  foreach ($v in $vensters) { [void][RW]::PostMessage($v.h, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) }
}
if ($Alleen) { $v = @($groepen | % { $_.Group }); Sluit $v; Start-Sleep 5; foreach ($x in $v) { "$($x.titel): $(if ([RW]::Open($x.h)) { 'nog open' } else { 'dicht' })" }; exit }

[xml]$x = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Title="Rustmodus" Width="460" SizeToContent="Height" MaxHeight="640" WindowStartupLocation="CenterScreen" ResizeMode="NoResize" Background="#1B1E27" Foreground="White" FontFamily="Segoe UI" FontSize="13">
 <StackPanel Margin="16">
  <TextBlock Name="Kop" Text="Deze programma's gaan dicht" FontSize="17" FontWeight="SemiBold"/>
  <TextBlock Name="Uitleg" Foreground="#B9C1D0" TextWrapping="Wrap" Margin="0,4,0,10" Text="Haal het vinkje weg bij wat open moet blijven. Heb je iets niet bewaard, dan vraagt het programma dat eerst."/>
  <ScrollViewer MaxHeight="400" VerticalScrollBarVisibility="Auto"><StackPanel Name="Rijen"/></ScrollViewer>
  <StackPanel Orientation="Horizontal" HorizontalAlignment="Right" Margin="0,14,0,0"><Button Name="Nee" Content="Annuleren" Padding="14,5" Margin="0,0,8,0" IsCancel="True"/><Button Name="Ja" Content="Sluit deze" Padding="14,5"/></StackPanel>
 </StackPanel>
</Window>
'@
$w = [Windows.Markup.XamlReader]::Load((New-Object Xml.XmlNodeReader $x)); $rijen = $w.FindName('Rijen'); $ja = $w.FindName('Ja'); $nee = $w.FindName('Nee'); $kop = $w.FindName('Kop'); $uitleg = $w.FindName('Uitleg'); $wit = [Windows.Media.Brushes]::White
foreach ($g in $groepen) {
  $c = New-Object Windows.Controls.CheckBox; $c.Foreground = $wit; $c.Margin = '0,0,0,7'; $c.Tag = $g.Group; $c.IsChecked = $g.Name -notmatch $browser -and $g.Name -notmatch $schil
  $t = New-Object Windows.Controls.TextBlock; $t.TextTrimming = 'CharacterEllipsis'; $t.MaxWidth = 390
  $t.Text = "$($g.Name)$(if ($g.Name -match $schil) { ' (hier kan nog iets in lopen)' }): $(($g.Group | Select-Object -First 2 -ExpandProperty titel) -join ', ')"; $c.Content = $t; [void]$rijen.Children.Add($c)
}
if (-not $groepen) { $kop.Text = 'Er staat niets meer open om te sluiten'; $ja.Visibility = 'Collapsed'; $nee.Content = 'Sluiten' }
$script:bezig = @(); $klok = New-Object Windows.Threading.DispatcherTimer; $klok.Interval = [TimeSpan]::FromSeconds(1)
$klok.Add_Tick({ $open = @($script:bezig | ? { [RW]::Open($_.h) }); if (-not $open) { $klok.Stop(); $w.Close(); return }
  $kop.Text = 'Nog open'; $uitleg.Text = 'Deze vragen je iets of willen niet dicht. Kies zelf in het programma. Er wordt niets geforceerd.'; $rijen.Children.Clear()
  foreach ($o in $open) { $t = New-Object Windows.Controls.TextBlock; $t.Foreground = $wit; $t.TextTrimming = 'CharacterEllipsis'; $t.Margin = '0,0,0,5'; $t.Text = "$($o.naam): $($o.titel)"; [void]$rijen.Children.Add($t) } })
$ja.Add_Click({ $script:bezig = @($rijen.Children | ? { $_.IsChecked } | % { $_.Tag }); if (-not $script:bezig) { $w.Close(); return }; $ja.Visibility = 'Collapsed'; $nee.Content = 'Klaar'; Sluit $script:bezig; $klok.Start() })
$nee.Add_Click({ $w.Close() })
[void]$w.ShowDialog()
