param([string]$Demarrage = [Environment]::GetFolderPath('Startup'), [string]$Bureau = [Environment]::GetFolderPath('Desktop'), [switch]$SansLancement)
$ErrorActionPreference = 'Stop'
$ici = $PSScriptRoot
Get-ChildItem $ici -Recurse -File | Unblock-File

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { Write-Host 'Node.js est introuvable. Installe-le depuis https://nodejs.org puis relance.' -ForegroundColor Red; exit 1 }
$claude = (Test-Path "$env:USERPROFILE\.local\bin\claude.exe") -or (Get-Command claude.exe -ErrorAction SilentlyContinue)
if (-not $claude) { Write-Host 'Claude Code (claude.exe) est introuvable. Installe-le : https://code.claude.com/docs puis lance « claude » une fois pour te connecter.' -ForegroundColor Red; exit 1 }

$sh = New-Object -ComObject WScript.Shell
function New-Raccourci($chemin, $cible, $arguments, $icone) {
  $l = $sh.CreateShortcut($chemin); $l.TargetPath = $cible; $l.Arguments = $arguments
  if ($icone) { $l.IconLocation = $icone }
  $l.Save(); Write-Host "Créé : $chemin"
}
New-Raccourci (Join-Path $Demarrage 'Claude Zone.lnk') "$env:WINDIR\System32\wscript.exe" "`"$ici\demarrer.vbs`"" $null

$navigateurs = [ordered]@{ Edge = 'Microsoft\Edge\Application\msedge.exe'; Chrome = 'Google\Chrome\Application\chrome.exe' }
foreach ($nom in $navigateurs.Keys) {
  $exe = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | ForEach-Object { Join-Path $_ $navigateurs[$nom] } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($exe) { New-Raccourci (Join-Path $Bureau "$nom Claude Zone.lnk") $exe '--silent-debugger-extension-api' "$exe,0" }
}
if (-not $SansLancement) { Start-Process "$env:WINDIR\System32\wscript.exe" "`"$ici\demarrer.vbs`"" }

Write-Host ''
Write-Host 'ATTENTION : les raccourcis « ... Claude Zone » du bureau masquent le bandeau « a commencé à déboguer ce navigateur »' -ForegroundColor Yellow
Write-Host 'pour TOUTES tes extensions. Pour garder cet avertissement, ouvre ton navigateur avec son icône habituelle.' -ForegroundColor Yellow
Write-Host ''
Write-Host 'Dernière étape, dans le navigateur (edge://extensions ou chrome://extensions) :'
Write-Host '  1. Active le mode développeur'
Write-Host "  2. Charge l'extension décompressée : $ici\extension"
Write-Host 'Ne déplace plus ce dossier ensuite (sinon relance installer.cmd).'
