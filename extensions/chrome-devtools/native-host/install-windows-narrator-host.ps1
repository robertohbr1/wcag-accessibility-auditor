param(
  [Parameter(Mandatory = $true)]
  [string]$ExtensionId
)

$ErrorActionPreference = "Stop"
$HostName = "com.wcag_auditor.narrator_host"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$CmdPath = Join-Path $ScriptDir "narrator-host.cmd"
$ManifestPath = Join-Path $ScriptDir "$HostName.json"

$Manifest = @{
  name = $HostName
  description = "Host nativo local para ligar/desligar o Narrador do Windows a partir da extensão WCAG Accessibility Auditor."
  path = $CmdPath
  type = "stdio"
  allowed_origins = @("chrome-extension://$ExtensionId/")
} | ConvertTo-Json -Depth 4

Set-Content -Path $ManifestPath -Value $Manifest -Encoding UTF8

$RegistryPaths = @(
  "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName",
  "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$HostName"
)

foreach ($RegPath in $RegistryPaths) {
  New-Item -Path $RegPath -Force | Out-Null
  Set-ItemProperty -Path $RegPath -Name "(default)" -Value $ManifestPath
  Write-Host "Registrado: $RegPath -> $ManifestPath"
}

Write-Host "Instalação concluída. Reinicie o Chrome/Edge se necessário."
