$ErrorActionPreference = "Stop"
$HostName = "com.wcag_auditor.narrator_host"

$RegistryPaths = @(
  "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName",
  "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$HostName"
)

foreach ($RegPath in $RegistryPaths) {
  if (Test-Path $RegPath) {
    Remove-Item -Path $RegPath -Recurse -Force
    Write-Host "Removido: $RegPath"
  } else {
    Write-Host "Não encontrado: $RegPath"
  }
}

Write-Host "Desinstalação concluída."
