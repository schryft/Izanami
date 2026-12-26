param([Parameter(Mandatory)][string]$Dir)

$ErrorActionPreference = 'Stop'
$programa = Join-Path $Dir 'app\izanami.exe'
$executaveis = @((Join-Path $Dir 'izanami.exe'), $programa)
function Get-IzanamiLocal {
    Get-Process -Name izanami -ErrorAction SilentlyContinue | Where-Object { $_.Path -in $executaveis }
}

$abertos = @(Get-IzanamiLocal)
if ($abertos -and (Test-Path -LiteralPath $programa)) {
    $versao = (Get-Item -LiteralPath $programa).VersionInfo
    if ([version]::new($versao.FileMajorPart, $versao.FileMinorPart) -ge [version]'1.2') {
        Start-Process -FilePath $programa -ArgumentList '--sair'
    } else {
        foreach ($processo in $abertos) {
            if (!$processo.HasExited -and $processo.MainWindowHandle -ne 0) {
                [void]$processo.CloseMainWindow()
            }
        }
    }
}
for ($i = 0; $i -lt 40; $i++) {
    if (!(Get-IzanamiLocal)) { exit 0 }
    Start-Sleep -Milliseconds 250
}
exit 5
