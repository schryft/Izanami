param([Parameter(Mandatory)][string]$Dir)

$ErrorActionPreference = 'Stop'
$executaveis = @((Join-Path $Dir 'izanami.exe'), (Join-Path $Dir 'app\izanami.exe'))
function Get-IzanamiLocal {
    Get-Process -Name izanami -ErrorAction SilentlyContinue | Where-Object { $_.Path -in $executaveis }
}

$abertos = @(Get-IzanamiLocal)
foreach ($processo in $abertos) {
    if (!$processo.HasExited -and $processo.MainWindowHandle -ne 0) {
        [void]$processo.CloseMainWindow()
    }
}
for ($i = 0; $i -lt 40; $i++) {
    if (!(Get-IzanamiLocal)) { exit 0 }
    Start-Sleep -Milliseconds 250
}
exit 5
