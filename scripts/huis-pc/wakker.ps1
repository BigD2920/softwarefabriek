# Huis-pc: houdt de pc wakker zolang Por of Lokaal aan staat. Het beeldscherm mag dan uit. Verandert geen energie-instelling.
Add-Type -Namespace W -Name K -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
while (-not (Test-Path "$PSScriptRoot\stop")) {
  $aan = $true; try { $k = [IO.File]::ReadAllText("$PSScriptRoot\knoppen.json") | ConvertFrom-Json; $aan = $k.por -gt 0 -or $k.lokaal -ne 'uit' } catch { }
  [void][W.K]::SetThreadExecutionState($(if ($aan) { [uint32]2147483649 } else { [uint32]2147483648 }))
  Start-Sleep 30
}
