; O que o desinstalador do Windows faz a mais: tira do Premiere o que o app pôs. Sem isto, o painel e os mods ficariam
; lá sem nada que os removesse. O instalador também chama o desinstalador para trocar de versão, e aí nada disto roda.
; Este arquivo precisa do BOM do UTF-8: sem ele, o makensis troca os acentos.
!macro NSIS_HOOK_PREUNINSTALL
  ; Chamado pelo instalador, ele roda da própria pasta; pela pessoa, de uma cópia na pasta temporária.
  ${If} $UpdateMode <> 1
  ${AndIf} $EXEDIR != $INSTDIR
    ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --sem-janela tem' $R7
    ${If} $R7 = 0
      ${If} $LANGUAGE = 1046
        StrCpy $R8 "Tirar também o painel e os mods do Premiere?$\r$\n$\r$\nSim: o Premiere volta a ser como era. As suas escolhas ficam guardadas.$\r$\nNão: eles continuam funcionando, mas só este app os atualiza e remove."
        StrCpy $R9 "O Premiere está aberto. Feche o Premiere e tente de novo."
        StrCpy $R6 "Não consegui tirar o painel e os mods. Cancele, abra o PrimeMod e use Remover o PrimeMod, ou ignore e desinstale só o app."
      ${ElseIf} $LANGUAGE = 1034
      ${OrIf} $LANGUAGE = 3082
        StrCpy $R8 "¿Quitar también el panel y los mods de Premiere?$\r$\n$\r$\nSí: Premiere vuelve a estar como antes. Tus opciones se conservan.$\r$\nNo: siguen funcionando, pero solo esta app los actualiza y los quita."
        StrCpy $R9 "Premiere está abierto. Ciérralo e inténtalo de nuevo."
        StrCpy $R6 "No pude quitar el panel y los mods. Cancela, abre PrimeMod y usa Quitar PrimeMod, o ignora y desinstala solo la app."
      ${Else}
        StrCpy $R8 "Remove the panel and the mods from Premiere too?$\r$\n$\r$\nYes: Premiere goes back to how it was. Your choices are kept.$\r$\nNo: they keep working, but only this app updates and removes them."
        StrCpy $R9 "Premiere is open. Close it and try again."
        StrCpy $R6 "Could not remove the panel and the mods. Cancel, open PrimeMod and use Remove PrimeMod, or ignore and uninstall only the app."
      ${EndIf}
      MessageBox MB_YESNO|MB_ICONQUESTION "$R8" /SD IDYES IDNO primemod_fica
      primemod_tira:
      ExecWait '"$INSTDIR\${MAINBINARYNAME}.exe" --sem-janela remover' $R7
      ${If} $R7 = 2
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$R9" /SD IDCANCEL IDRETRY primemod_tira
        SetErrorLevel 2
        Quit
      ${ElseIf} $R7 <> 0
        ; Em silêncio, ninguém responde: o app fica, porque só ele sabe tirar o resto.
        MessageBox MB_ABORTRETRYIGNORE|MB_ICONEXCLAMATION "$R6" /SD IDABORT IDRETRY primemod_tira IDIGNORE primemod_fica
        SetErrorLevel 1
        Quit
      ${EndIf}
      primemod_fica:
    ${ElseIf} $R7 = 3
      ; Só abriu o app, ou já tirou tudo por ele: sobra a cópia da lista de versões, que sem os mods não serve para nada.
      Delete "$LOCALAPPDATA\ThresholdMods\app\lista.json"
      Delete "$LOCALAPPDATA\ThresholdMods\app\lista.assinatura"
      Delete "$LOCALAPPDATA\ThresholdMods\app\ultima"
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
  ${AndIf} $EXEDIR != $INSTDIR
    ; O cache da janela e o que o instalador anotou para si. Nada disto é da pessoa.
    SetShellVarContext current
    RMDir /r "$LOCALAPPDATA\${BUNDLEID}"
    ; "Apagar os dados do aplicativo": os temas e as cores que a pessoa criou. Antes das pastas, que só saem vazias.
    ${If} $DeleteAppDataCheckboxState = 1
      Delete "$LOCALAPPDATA\ThresholdMods\temas.json"
      Delete "$LOCALAPPDATA\ThresholdMods\icones-faixas.json"
    ${EndIf}
    ; A trava que o app cria ao abrir. As pastas só saem vazias: com mods ou anotações dentro, ficam.
    Delete "$LOCALAPPDATA\ThresholdMods\app\trava"
    Delete "$LOCALAPPDATA\ThresholdMods\app\espera"
    Delete "$LOCALAPPDATA\ThresholdMods\app\programa.txt"
    Delete "$LOCALAPPDATA\ThresholdMods\app\procurou"
    Delete "$LOCALAPPDATA\ThresholdMods\app\atualizado.json"
    RMDir "$LOCALAPPDATA\ThresholdMods\app"
    RMDir "$LOCALAPPDATA\ThresholdMods"
    RMDir "$APPDATA\ThresholdMods"
    DeleteRegKey SHCTX "${MANUPRODUCTKEY}"
    DeleteRegKey /ifempty SHCTX "${MANUKEY}"
    ; "Apagar os dados do aplicativo": as escolhas dos mods também.
    ${If} $DeleteAppDataCheckboxState = 1
      DeleteRegKey HKCU "Software\ThresholdMods"
    ${EndIf}
  ${EndIf}
!macroend
