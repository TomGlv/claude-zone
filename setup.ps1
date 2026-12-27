# Telecharge Claude Zone depuis GitHub puis lance installer.ps1. (ASCII uniquement : lu via irm | iex)
param([string]$Dossier = "$env:LOCALAPPDATA\ClaudeZone", [string[]]$Options = @())
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$tmp = Join-Path $env:TEMP ('claude-zone-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $tmp | Out-Null
try {
  Write-Host 'Telechargement de Claude Zone...'
  Invoke-WebRequest 'https://github.com/TomGlv/claude-zone/archive/refs/heads/main.zip' -OutFile "$tmp\z.zip" -UseBasicParsing
  Expand-Archive "$tmp\z.zip" $tmp
  $serveur = Join-Path $Dossier 'server.mjs'
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($serveur) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  New-Item -ItemType Directory -Force $Dossier | Out-Null
  Copy-Item "$tmp\claude-zone-main\*" $Dossier -Recurse -Force
} finally { Remove-Item $tmp -Recurse -Force }
powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Dossier 'installer.ps1') @Options
