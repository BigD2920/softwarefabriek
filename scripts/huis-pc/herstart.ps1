# Stopt alleen de eigen onderdelen van de huis-pc en zet ze weer aan. Gebruik na bijwerken.cmd, of als iets raar doet.
# -Stil: niet zelf opnieuw starten (test van de bewaker: die doet het binnen 5 minuten).
param([switch]$Stil)
$m = [regex]::Escape($PSScriptRoot)
$o = $null; try { $o = ([IO.File]::ReadAllText("$PSScriptRoot\ollama-pid.json") | ConvertFrom-Json).pid } catch { }
Get-CimInstance Win32_Process -Filter "Name='node.exe' or Name='powershell.exe'" | ? { $_.ProcessId -ne $PID -and ($_.CommandLine -match "-File .*$m\\(schermpje|wakker|warmte)\.ps1" -or $_.CommandLine -match 'node\.exe.*\b(huis|lokaal)\.mjs"?\s*$') } | % { taskkill /PID $_.ProcessId /T /F | Out-Null }
if ($o -and (Get-Process -Id $o -ErrorAction SilentlyContinue).ProcessName -eq 'ollama') { taskkill /PID $o /T /F | Out-Null }
if (-not $Stil) { node --no-warnings "$PSScriptRoot\aanzetten.mjs" --alles }
