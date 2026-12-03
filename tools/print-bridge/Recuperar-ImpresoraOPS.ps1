[CmdletBinding()]
param([switch]$Install,[ValidateSet("Tickets","Barra")][string]$Instance="Tickets")
$ErrorActionPreference="Stop"
$folder=Join-Path $env:LOCALAPPDATA "CafeEpicoOps"
$installed=Join-Path $folder "Recuperar-ImpresoraOPS.ps1"
$taskName=if($Instance -eq "Barra"){"CafeEpicoOps-PrintBridge-Barra"}else{"CafeEpicoOps-PrintBridge"}
$configName=if($Instance -eq "Barra"){"print-bridge-barra.json"}else{"print-bridge.json"}
if($Install){
  New-Item -ItemType Directory -Path $folder -Force | Out-Null
  if($PSCommandPath -ne $installed){Copy-Item -LiteralPath $PSCommandPath -Destination $installed -Force}
  $shell=New-Object -ComObject WScript.Shell
  $desktop=[Environment]::GetFolderPath("DesktopDirectory")
  $link=$shell.CreateShortcut((Join-Path $desktop "Recuperar impresora OPS.lnk"))
  $link.TargetPath=Join-Path $PSHOME "powershell.exe"
  $link.Arguments='-NoProfile -ExecutionPolicy Bypass -File "'+$installed+'"'
  $link.WorkingDirectory=$folder
  $link.Description="Copia el token local existente después de verificar el puente."
  $link.Save()
  foreach($name in @("CafeEpicoOps-PrintBridge","CafeEpicoOps-PrintBridge-Barra")){
    $task=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
    if(!$task){continue}
    try{
      $task.Settings.ExecutionTimeLimit="PT0S"
      $task.Settings.RestartCount=3
      $task.Settings.RestartInterval="PT1M"
      Set-ScheduledTask -TaskName $name -TaskPath $task.TaskPath -Settings $task.Settings | Out-Null
      Write-Host "Tarea actualizada: $name (sin limite de ejecucion; reinicio por fallo)."
    }catch{Write-Warning "No se pudo actualizar la tarea $name. Ejecuta con el mismo usuario de caja y permisos de administrador."}
  }
  Write-Host "Acceso directo instalado. No se cambio el token ni se reinicio un puente activo." -ForegroundColor Green
  return
}
try{
  $cfg=Get-Content -LiteralPath (Join-Path $folder $configName) -Raw | ConvertFrom-Json
  $port=[int]$cfg.port
  if(!$cfg.token -or $port -lt 1024 -or $port -gt 65535){throw "Configuracion invalida"}
  $task=Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  if($task -and $task.State -eq "Ready"){
    Start-ScheduledTask -TaskName $taskName -TaskPath $task.TaskPath
    Start-Sleep -Seconds 2
  }
  $url="http://127.0.0.1:$port"
  $status=Invoke-RestMethod -Uri "$url/status" -Headers @{"X-Cafe-Epico-Token"=[string]$cfg.token} -TimeoutSec 5 -MaximumRedirection 0
  if($status.ok -ne $true){throw "El puente no confirmo la conexion"}
  Set-Clipboard -Value ([string]$cfg.token)
  Write-Host "Token verificado y copiado. URL: $url" -ForegroundColor Green
  Write-Host "Pega el token en POS > Impresora y pulsa Probar y guardar. No lo compartas."
}catch{
  Write-Warning "No se pudo verificar el puente con su configuracion local. No se copio el token."
}
if([Environment]::UserInteractive){Read-Host "Pulsa Enter para cerrar" | Out-Null}
