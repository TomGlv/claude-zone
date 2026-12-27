param([string]$Demarrage = [Environment]::GetFolderPath('Startup'), [string]$Bureau = [Environment]::GetFolderPath('Desktop'))
foreach ($f in (Join-Path $Demarrage 'Claude Zone.lnk'), (Join-Path $Bureau 'Edge Claude Zone.lnk'), (Join-Path $Bureau 'Chrome Claude Zone.lnk')) {
  if (Test-Path $f) { Remove-Item $f; Write-Host "Supprimé : $f" }
}
$serveur = Join-Path $PSScriptRoot 'server.mjs'
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($serveur) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host 'Serveur arrêté' }
Write-Host 'Il reste à supprimer Claude Zone dans la page des extensions du navigateur, puis ce dossier.'
