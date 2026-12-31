# Leest elke 5 seconden de warmte van de AMD-videokaart (via de driver van AMD, zonder beheerdersrechten) en het vrije geheugen, en schrijft warmte.json.
# -Eenmaal: toon een meting en stop. Kan de kaart niet gelezen worden, dan staat er ok=false en mag de lokale AI niet werken.
# De processor is zonder beheerdersrechten niet betrouwbaar te meten (Windows geeft altijd dezelfde waarde), dus die staat er niet bij.
param([switch]$Eenmaal)
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public class GEH{[StructLayout(LayoutKind.Sequential)]struct S{public uint l,b;public ulong a,c,d,e,f,g,h;}[DllImport("kernel32.dll")]static extern bool GlobalMemoryStatusEx(ref S s);
public static int Vrij(){var s=new S();s.l=64;return GlobalMemoryStatusEx(ref s)?(int)(s.e>>20):-1;}} // wat Windows nog kan uitdelen, RAM en wisselbestand samen
public class ADL{ public delegate IntPtr M(int n);static M m=n=>Marshal.AllocCoTaskMem(n);static IntPtr c;static int kaart=-1;
[DllImport("atiadlxx.dll")]static extern int ADL2_Main_Control_Create(M cb,int e,out IntPtr c);[DllImport("atiadlxx.dll")]static extern int ADL2_Adapter_NumberOfAdapters_Get(IntPtr c,out int n);
[DllImport("atiadlxx.dll")]static extern int ADL2_New_QueryPMLogData_Get(IntPtr c,int i,IntPtr d);
static int[] Vraag(int i){int n=4+256*8;IntPtr b=Marshal.AllocHGlobal(n);try{for(int k=0;k<n;k+=4)Marshal.WriteInt32(b,k,0);Marshal.WriteInt32(b,0,n);if(ADL2_New_QueryPMLogData_Get(c,i,b)!=0)return null;var r=new int[256];for(int k=0;k<256;k++)r[k]=Marshal.ReadInt32(b,4+k*8)!=0?Marshal.ReadInt32(b,8+k*8):-1;return r;}finally{Marshal.FreeHGlobal(b);}}
// 8 = kaart, 27 = heetste punt, 14 = ventilator, 19 = belasting, 23 = vermogen
public static int[] Meet(){if(c==IntPtr.Zero&&ADL2_Main_Control_Create(m,1,out c)!=0)return null;if(kaart<0){int n;ADL2_Adapter_NumberOfAdapters_Get(c,out n);for(int i=0;i<n;i++){var r=Vraag(i);if(r!=null&&r[8]>0){kaart=i;break;}}if(kaart<0)return null;}var u=Vraag(kaart);return u==null?null:new[]{u[8],u[27],u[14],u[19],u[23]};}}
'@
do {
  $r = $null; try { $r = [ADL]::Meet() } catch { $_ | Out-File "$PSScriptRoot\warmte.fout" }
  $ok = [bool]($r -and $r[0] -gt 5 -and $r[0] -lt 130 -and $r[1] -gt 5 -and $r[1] -lt 150); if (-not $ok) { $r = 0, 0, 0, 0, 0 }
  $u = @{ tijd = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); ok = $ok; kaart = $r[0]; heetst = $r[1]; ventilator = $r[2]; belasting = $r[3]; watt = $r[4]; vrijMB = [GEH]::Vrij() } | ConvertTo-Json -Compress
  if ($Eenmaal) { $u; break }
  # Tweede slot, los van de lokale AI zelf: is het toch te heet, dan stopt dit script onze eigen Ollama. Blijft uit tot een mens Lokaal weer aanzet.
  if ($ok -and ($r[0] -ge 74 -or $r[1] -ge 92) -and -not (Test-Path "$PSScriptRoot\lokaal.pauze")) {
    [IO.File]::WriteAllText("$PSScriptRoot\lokaal.pauze", "noodstop: te heet ($($r[0]) graden, heetste punt $($r[1]))")
    try { $o = ([IO.File]::ReadAllText("$PSScriptRoot\ollama-pid.json") | ConvertFrom-Json).pid; if ((Get-Process -Id $o -ErrorAction Stop).ProcessName -eq 'ollama') { taskkill /PID $o /T /F | Out-Null } } catch { }
  }
  try { [IO.File]::WriteAllText("$PSScriptRoot\warmte.json", $u) } catch { }
  Start-Sleep 5
} while (-not (Test-Path "$PSScriptRoot\stop"))
