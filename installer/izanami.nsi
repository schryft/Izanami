
Unicode true
SetCompressor /SOLID zlib
ManifestDPIAware true
RequestExecutionLevel user

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"

!define APP "izanami"
!define EXE "izanami.exe"
!define UNINST "Desinstalar.exe"
!define MARCA "dados\izanami.id"
!define CHAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP}"
!define INICIO "Software\Microsoft\Windows\CurrentVersion\Run"
!define INICIO_ESTADO "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"

Name "${APP}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
BrandingText "${APP} ${VERSION}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "Instalador do ${APP}"
VIAddVersionKey "LegalCopyright" "${APP}"

!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${LATERAL}"
!define MUI_ABORTWARNING

!define MUI_WELCOMEPAGE_TITLE "Instalar o ${APP} ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "O ${APP} muda a aparência do Discord: cores, imagem de fundo, fontes, ícones e perfil.$\r$\n$\r$\nSe ele já estiver instalado, será atualizado e suas configurações e imagens serão mantidas.$\r$\n$\r$\nClique em Próximo para continuar."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE ConferirPasta
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Abrir o ${APP} agora"
!define MUI_FINISHPAGE_RUN_FUNCTION AbrirApp
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "PortugueseBR"

!macro FecharApp
    InitPluginsDir
    File "/oname=$PLUGINSDIR\encerrar.ps1" "encerrar.ps1"
    nsExec::ExecToLog '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$PLUGINSDIR\encerrar.ps1" -Dir "$INSTDIR"'
    Pop $0
    ${If} $0 != "0"
        MessageBox MB_ICONSTOP|MB_OK "Feche o izanami e tente novamente. Os arquivos do programa foram mantidos." /SD IDOK
        SetErrorLevel 5
        Quit
    ${EndIf}
!macroend

Function PastaServe
    StrCpy $R9 "ok"
    ${If} ${FileExists} "$INSTDIR\${MARCA}"
        Return
    ${EndIf}
    ${If} ${FileExists} "$INSTDIR\*.*"
        ${DirState} "$INSTDIR" $0
        ${If} $0 == 1
            StrCpy $R9 "ocupada"
        ${EndIf}
    ${EndIf}
FunctionEnd

Function ConferirPasta
    Call PastaServe
    ${If} $R9 == "ocupada"
        MessageBox MB_ICONEXCLAMATION|MB_OK "Esta pasta já tem outros arquivos:$\r$\n$INSTDIR$\r$\n$\r$\nEscolha uma pasta vazia ou nova, por exemplo:$\r$\n$INSTDIR\${APP}"
        Abort
    ${EndIf}
FunctionEnd

Function AbrirApp
    SetOutPath "$INSTDIR"
    Exec '"$INSTDIR\${EXE}"'
FunctionEnd

Function .onInit
    ${If} $INSTDIR == "$LOCALAPPDATA\Programs\${APP}"
        ReadRegStr $0 HKCU "${CHAVE}" "InstallLocation"
        ${If} $0 != ""
        ${AndIf} ${FileExists} "$0\${MARCA}"
            StrCpy $INSTDIR $0
        ${EndIf}
    ${EndIf}

    ${If} ${Silent}
        Call PastaServe
        ${If} $R9 == "ocupada"
            SetErrorLevel 4
            Quit
        ${EndIf}
    ${EndIf}
FunctionEnd

Section "${APP} (obrigatório)" SecApp
    SectionIn RO
    !insertmacro FecharApp

    ${If} ${FileExists} "$INSTDIR\${UNINST}"
        ClearErrors
        ExecWait '"$INSTDIR\${UNINST}" /S /ATUALIZAR _?=$INSTDIR' $1
        ${If} ${Errors}
        ${OrIf} $1 != 0
            SetErrorLevel 5
            Quit
        ${EndIf}
    ${EndIf}

    !include "${LISTA_INSTALAR}"

    SetOutPath "$INSTDIR"
    CreateDirectory "$INSTDIR\dados"
    FileOpen $0 "$INSTDIR\${MARCA}" w
    FileWrite $0 "${APP}"
    FileClose $0
    WriteUninstaller "$INSTDIR\${UNINST}"

    CreateDirectory "$SMPROGRAMS\${APP}"
    CreateShortCut "$SMPROGRAMS\${APP}\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "Personaliza a aparência do Discord"
    CreateShortCut "$SMPROGRAMS\${APP}\Desinstalar ${APP}.lnk" "$INSTDIR\${UNINST}"

    WriteRegStr HKCU "${CHAVE}" "DisplayName" "${APP}"
    WriteRegStr HKCU "${CHAVE}" "DisplayVersion" "${VERSION}"
    WriteRegStr HKCU "${CHAVE}" "Publisher" "${APP}"
    WriteRegStr HKCU "${CHAVE}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${CHAVE}" "DisplayIcon" "$INSTDIR\${EXE}"
    WriteRegStr HKCU "${CHAVE}" "UninstallString" '"$INSTDIR\${UNINST}"'
    WriteRegStr HKCU "${CHAVE}" "QuietUninstallString" '"$INSTDIR\${UNINST}" /S'
    WriteRegDWORD HKCU "${CHAVE}" "NoModify" 1
    WriteRegDWORD HKCU "${CHAVE}" "NoRepair" 1
    ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
    WriteRegDWORD HKCU "${CHAVE}" "EstimatedSize" $0
SectionEnd

Section "Atalho na Área de Trabalho" SecDesktop
    SetOutPath "$INSTDIR"
    CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "Personaliza a aparência do Discord"
SectionEnd

!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
    !insertmacro MUI_DESCRIPTION_TEXT ${SecApp} "O programa, o atalho no Menu Iniciar e o desinstalador."
    !insertmacro MUI_DESCRIPTION_TEXT ${SecDesktop} "Cria um atalho para abrir o ${APP} pela Área de Trabalho."
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section "Uninstall"
    ${IfNot} ${FileExists} "$INSTDIR\${MARCA}"
        MessageBox MB_ICONSTOP|MB_OK "Esta pasta não parece ser uma instalação do ${APP}:$\r$\n$INSTDIR" /SD IDOK
        SetErrorLevel 4
        Quit
    ${EndIf}
    !insertmacro FecharApp

    !include "${LISTA_REMOVER}"
    Delete "$INSTDIR\${UNINST}"
    RMDir /r "$INSTDIR\dados\janela"

    ${GetParameters} $1
    ClearErrors
    ${GetOptions} $1 "/ATUALIZAR" $2
    ${If} ${Errors}
        ReadRegStr $0 HKCU "${INICIO}" "${APP}"
        ${If} $0 == '"$INSTDIR\app\${EXE}" --segundo-plano'
            DeleteRegValue HKCU "${INICIO}" "${APP}"
            DeleteRegValue HKCU "${INICIO_ESTADO}" "${APP}"
        ${EndIf}
    ${EndIf}

    ReadRegStr $0 HKCU "${CHAVE}" "InstallLocation"
    ${If} $0 == $INSTDIR
        Delete "$DESKTOP\${APP}.lnk"
        Delete "$SMPROGRAMS\${APP}\${APP}.lnk"
        Delete "$SMPROGRAMS\${APP}\Desinstalar ${APP}.lnk"
        RMDir "$SMPROGRAMS\${APP}"
        DeleteRegKey HKCU "${CHAVE}"
    ${EndIf}

    MessageBox MB_ICONQUESTION|MB_YESNO|MB_DEFBUTTON2 "Apagar também suas configurações, imagens, fontes e temas gerados?$\r$\n$\r$\nEscolha Não para mantê-los em:$\r$\n$INSTDIR\dados" /SD IDNO IDNO manter
        Delete "$INSTDIR\dados\config.json"
        Delete "$INSTDIR\dados\config.json.izanami-bak"
        Delete "$INSTDIR\dados\state.json"
        Delete "$INSTDIR\dados\padrao.json"
        Delete "$INSTDIR\${MARCA}"
        RMDir /r "$INSTDIR\dados\assets"
        RMDir /r "$INSTDIR\dados\output"
        RMDir /r "$INSTDIR\dados\temas"
        RMDir "$INSTDIR\dados"
    manter:
    SetOutPath "$TEMP"
    RMDir "$INSTDIR"
SectionEnd
