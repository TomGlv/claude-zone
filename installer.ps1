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
$trouves = @()
foreach ($nom in $navigateurs.Keys) {
  $exe = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | ForEach-Object { Join-Path $_ $navigateurs[$nom] } | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $exe) { continue }
  $options = '--silent-debugger-extension-api'
  if ($nom -eq 'Edge') { $options += " --load-extension=`"$ici\extension`"" } # Chrome ignore cette option
  New-Raccourci (Join-Path $Bureau "$nom Claude Zone.lnk") $exe $options "$exe,0"
  $trouves += $nom
}
if (-not $SansLancement) { Start-Process "$env:WINDIR\System32\wscript.exe" "`"$ici\demarrer.vbs`"" }

Write-Host ''
Write-Host 'ATTENTION : les raccourcis « ... Claude Zone » du bureau masquent le bandeau « a commencé à déboguer ce navigateur »' -ForegroundColor Yellow
Write-Host 'pour TOUTES tes extensions. Pour garder cet avertissement, ouvre ton navigateur avec son icône habituelle.' -ForegroundColor Yellow
Write-Host ''
if ($trouves -contains 'Edge') {
  Write-Host 'EDGE : ferme toutes ses fenêtres, puis ouvre « Edge Claude Zone » sur le bureau. L''extension est déjà dedans' -ForegroundColor Green
  Write-Host '       (icône puzzle, puis épingle Claude Zone). Elle n''est présente que si tu ouvres Edge avec ce raccourci.'
}
if ($trouves -contains 'Chrome') {
  Write-Host 'CHROME : ouvre chrome://extensions, active le mode développeur, clique « Charger l''extension non empaquetée » et choisis :' -ForegroundColor Green
  Write-Host "       $ici\extension"
}
Write-Host 'Ne déplace plus ce dossier (sinon relance installer.cmd).'
