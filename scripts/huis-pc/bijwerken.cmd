@echo off
rem Haalt de laatste versie van de scripts op en zet ze klaar. Tak: %1 (standaard main). Daarna: herstart.ps1
rem Dit bestand past zichzelf niet aan. Eerste keer: met de hand in de doelmap zetten.
set "t=%~1"
if not defined t set "t=main"
set "p=%USERPROFILE%\ao\projects"
cd /d "%p%\softwarefabriek" || exit /b 1
git fetch -q origin %t% || exit /b 1
if exist "%~dp0bron" rd /s /q "%~dp0bron"
md "%~dp0bron"
git archive -o "%~dp0bron\b.zip" FETCH_HEAD scripts/huis-pc || exit /b 1
tar -xf "%~dp0bron\b.zip" -C "%~dp0bron" || exit /b 1
git -C "%p%\HeyLola" fetch -q origin
node "%~dp0bron\scripts\huis-pc\zet-op.mjs" "%p%\HeyLola" "%~dp0."
