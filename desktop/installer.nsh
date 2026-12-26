; ============================================================================
; Tender LK v1.3.1 — Hardened Per-User NSIS Installer, Recovery & Diagnostics
;
; Fixes v1.3.0 Windows 11 installation failures:
;   1. Enforces per-user installation (%LOCALAPPDATA%\Programs\Tender LK) by
;      default so standard users never hit Program Files permission errors.
;   2. Suspends TenderLK-AutoCrawl-* scheduled tasks during install/upgrade.
;   3. Replaces broad process checks with $INSTDIR-scoped graceful shutdown +
;      child termination + bounded file-lock wait (never touches unrelated
;      Electron or system processes, never matches installer/uninstaller PID).
;   4. Safely recovers from incomplete/broken v1.3.0 installs & stale Program
;      Files entries without ever deleting %APPDATA%\Tender LK user data.
;   5. Verifies critical files exist after extraction; rolls back and returns
;      non-zero exit code on failure instead of silently reporting success.
;   6. Writes structured install diagnostics to %LOCALAPPDATA%\Tender LK\install.log.
; ============================================================================

!include "LogicLib.nsh"
!include "FileFunc.nsh"

Var /GLOBAL TLK_LogFile
Var /GLOBAL TLK_SuspendedTasks
!ifndef BUILD_UNINSTALLER
  Var /GLOBAL TLK_LegacyProgramFilesFound
!endif

!macro TLK_LOG MSG
  Push $R8
  CreateDirectory "$LOCALAPPDATA\Tender LK"
  StrCpy $TLK_LogFile "$LOCALAPPDATA\Tender LK\install.log"
  FileOpen $R8 "$TLK_LogFile" a
  ${If} $R8 != ""
    FileSeek $R8 0 END
    FileWrite $R8 "${MSG}$\r$\n"
    FileClose $R8
  ${EndIf}
  Pop $R8
!macroend

; Runs right after initMultiUser in .onInit for BOTH interactive and silent (/S)
; installs. Guarantees per-user migration (%LOCALAPPDATA%\Programs\Tender LK)
; even when a stale v1.3.0 HKLM/Program Files entry exists, unless /allusers
; was explicitly requested.
!macro customInit
  !insertmacro TLK_LOG "=== Tender LK Installer v${VERSION} .onInit ==="
  StrCpy $TLK_LegacyProgramFilesFound "0"
  StrCpy $TLK_SuspendedTasks "0"

  ${If} ${FileExists} "$PROGRAMFILES64\Tender LK\*.*"
    StrCpy $TLK_LegacyProgramFilesFound "1"
    !insertmacro TLK_LOG "DETECTED_LEGACY_PROGRAM_FILES=$PROGRAMFILES64\Tender LK"
  ${EndIf}

  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/allusers" $R1
  ${If} ${Errors}
    StrCpy $hasPerMachineInstallation "0"
    StrCpy $hasPerUserInstallation "1"
    !insertmacro setInstallModePerUser
    !insertmacro TLK_LOG "INIT_MODE=per-user INSTDIR=$INSTDIR"
  ${Else}
    !insertmacro TLK_LOG "INIT_MODE=per-machine (/allusers requested) INSTDIR=$INSTDIR"
  ${EndIf}
!macroend

; Enforce per-user installation by default on the wizard page too unless /allusers was passed.
!macro customInstallMode
  !ifndef BUILD_UNINSTALLER
    ${GetParameters} $R0
    ClearErrors
    ${GetOptions} $R0 "/allusers" $R1
    ${If} ${Errors}
      StrCpy $isForceCurrentInstall "1"
      !insertmacro TLK_LOG "INSTALL_MODE=per-user (default)"
    ${Else}
      StrCpy $isForceCurrentInstall "0"
      !insertmacro TLK_LOG "INSTALL_MODE=per-machine (/allusers requested)"
    ${EndIf}
  !endif
!macroend

; Safely handle broken/corrupted v1.3.0 uninstallers during upgrade/repair
; so an incomplete prior install never blocks recovery.
!macro customUnInstallCheck
  ${If} ${Errors}
    !insertmacro TLK_LOG "RECOVERY: Prior uninstaller could not be launched; proceeding with clean repair."
    ClearErrors
  ${ElseIf} $R0 != 0
    !insertmacro TLK_LOG "RECOVERY: Prior uninstaller exited with code $R0; clearing stale HKCU install keys while preserving AppData."
    DeleteRegKey HKCU "${INSTALL_REGISTRY_KEY}"
    DeleteRegKey HKCU "${UNINSTALL_REGISTRY_KEY}"
  ${Else}
    !insertmacro TLK_LOG "PRIOR_UNINSTALL=OK"
  ${EndIf}
!macroend

!macro customUnInstallCheckCurrentUser
  ${If} ${Errors}
    !insertmacro TLK_LOG "RECOVERY: Prior per-user uninstaller could not be launched; proceeding with repair."
    ClearErrors
  ${ElseIf} $R0 != 0
    !insertmacro TLK_LOG "RECOVERY: Prior per-user uninstaller returned $R0; proceeding with repair."
  ${EndIf}
!macroend

; Scoped process shutdown, scheduled-task suspension, bounded file-handle wait,
; and safe cleanup of incomplete prior files (never touches %APPDATA%\Tender LK).
!macro customCheckAppRunning
  !insertmacro TLK_LOG "STAGE=pre-install-check INSTDIR=$INSTDIR"
  DetailPrint "Preparing Tender LK installation directory..."

  ; 1. Suspend any active Tender LK scheduled crawl tasks during installation/uninstallation
  ;    so headless crawls cannot start mid-operation and lock files.
  StrCpy $TLK_SuspendedTasks "1"
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot1" /DISABLE`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot2" /DISABLE`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot3" /DISABLE`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot4" /DISABLE`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Login" /DISABLE`
  Pop $0
  !insertmacro TLK_LOG "SCHEDULED_TASKS=suspended-for-install"

  ; 2. Gracefully close ONLY Tender LK-owned processes running from $INSTDIR
  ;    (or legacy Program Files\Tender LK), explicitly skipping this installer/uninstaller PID.
  System::Call "kernel32::GetCurrentProcessId() i .r9"
  !insertmacro TLK_LOG "PROCESS_PID=$9"

  StrCpy $R7 "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe"
  ${If} ${FileExists} "$R7"
    ; Phase A: Graceful shutdown (CloseMainWindow) for Tender LK processes in install dir
    nsExec::Exec `"$R7" -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$myPid=$9; $$d1='$INSTDIR'.TrimEnd('\').ToLower(); $$d2=('$PROGRAMFILES64\Tender LK').TrimEnd('\').ToLower(); $$targets = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $$_.ProcessId -ne $$myPid -and $$_.ExecutablePath -and (($$_.ExecutablePath.ToLower().StartsWith($$d1 + '\')) -or ($$_.ExecutablePath.ToLower().StartsWith($$d2 + '\'))) }; foreach ($$t in $$targets) { $$p = Get-Process -Id $$t.ProcessId -ErrorAction SilentlyContinue; if ($$p) { $$null = $$p.CloseMainWindow() } }; if ($$targets) { Start-Sleep -Milliseconds 1800 }"`
    Pop $0

    ; Phase B: Bounded wait + targeted stop ONLY of remaining Tender LK-owned processes in install dir
    nsExec::Exec `"$R7" -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$myPid=$9; $$d1='$INSTDIR'.TrimEnd('\').ToLower(); $$d2=('$PROGRAMFILES64\Tender LK').TrimEnd('\').ToLower(); $$targets = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $$_.ProcessId -ne $$myPid -and $$_.ExecutablePath -and (($$_.ExecutablePath.ToLower().StartsWith($$d1 + '\')) -or ($$_.ExecutablePath.ToLower().StartsWith($$d2 + '\'))) }; foreach ($$t in $$targets) { Stop-Process -Id $$t.ProcessId -Force -ErrorAction SilentlyContinue }; if ($$targets) { Start-Sleep -Milliseconds 1200 }"`
    Pop $0
  ${Else}
    ; Fallback without PowerShell: strictly target current user's Tender LK.exe only
    nsExec::Exec `"$SYSDIR\taskkill.exe" /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $9" /FI "USERNAME eq %USERNAME%"`
    Pop $0
    Sleep 1500
    nsExec::Exec `"$SYSDIR\taskkill.exe" /F /T /IM "${APP_EXECUTABLE_FILENAME}" /FI "PID ne $9" /FI "USERNAME eq %USERNAME%"`
    Pop $0
    Sleep 800
  ${EndIf}

  !ifndef BUILD_UNINSTALLER
    ; 3. Bounded wait for stale file handles on existing Uninstall Tender LK.exe before overwriting
    StrCpy $R1 0
    tlk_wait_handles:
      IntOp $R1 $R1 + 1
      ClearErrors
      ${If} ${FileExists} "$INSTDIR\${UNINSTALL_FILENAME}"
        Delete "$INSTDIR\${UNINSTALL_FILENAME}"
      ${EndIf}
      ${If} ${Errors}
        ${If} $R1 < 6
          !insertmacro TLK_LOG "HANDLE_WAIT: Attempt $R1 waiting for $INSTDIR\${UNINSTALL_FILENAME} lock release..."
          Sleep 700
          Goto tlk_wait_handles
        ${Else}
          !insertmacro TLK_LOG "HANDLE_LOCK_WARNING: Could not remove existing $INSTDIR\${UNINSTALL_FILENAME} after bounded wait."
        ${EndIf}
      ${EndIf}

    ; 4. If running elevated AND a stale legacy v1.3.0 Program Files directory exists
    ;    while installing per-user, clean the legacy Program Files folder and HKLM keys
    ;    safely (never touching %APPDATA%\Tender LK).
    ${If} $TLK_LegacyProgramFilesFound == "1"
    ${AndIf} $installMode != "all"
      ${If} ${UAC_IsAdmin}
        !insertmacro TLK_LOG "MIGRATION: Cleaning legacy Program Files installation at $PROGRAMFILES64\Tender LK..."
        RMDir /r "$PROGRAMFILES64\Tender LK"
        DeleteRegKey HKLM "${INSTALL_REGISTRY_KEY}"
        DeleteRegKey HKLM "${UNINSTALL_REGISTRY_KEY}"
      ${Else}
        !insertmacro TLK_LOG "MIGRATION_NOTE: Legacy folder $PROGRAMFILES64\Tender LK exists (non-admin install cannot delete Program Files; new per-user install in $INSTDIR will be used)."
      ${EndIf}
    ${EndIf}
  !endif
!macroend

; Strict post-install verification, rollback on missing critical files,
; and scheduled task restoration. Never reports false success!
!macro customInstall
  !insertmacro TLK_LOG "STAGE=verify-critical-files INSTDIR=$INSTDIR"

  StrCpy $R2 ""
  ${IfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    StrCpy $R2 "${APP_EXECUTABLE_FILENAME}"
  ${ElseIfNot} ${FileExists} "$INSTDIR\resources\app.asar"
    StrCpy $R2 "resources\app.asar"
  ${ElseIfNot} ${FileExists} "$INSTDIR\${UNINSTALL_FILENAME}"
    StrCpy $R2 "${UNINSTALL_FILENAME}"
  ${EndIf}

  ${If} $R2 != ""
    !insertmacro TLK_LOG "STAGE=verify-critical-files STATUS=FAILED MISSING=$R2"
    !insertmacro TLK_LOG "ROLLBACK: Removing incomplete installation files in $INSTDIR (preserving %APPDATA%\Tender LK)."

    ; Clean rollback of incomplete binary directory & broken uninstall entry
    DeleteRegKey SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}"
    DeleteRegKey SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}"
    RMDir /r "$INSTDIR"

    ${IfNot} ${Silent}
      MessageBox MB_OK|MB_ICONSTOP "Tender LK installation did not complete because a required file ($R2) could not be written or was blocked by Windows Security.$\r$\n$\r$\nYour private data in %APPDATA%\Tender LK was preserved.$\r$\n$\r$\nDiagnostics log: $LOCALAPPDATA\Tender LK\install.log$\r$\nCheck Windows Event Viewer -> Applications and Services Logs -> Microsoft -> Windows -> CodeIntegrity -> Operational (Event ID 3077) for blocked components, or try the TenderLK-Windows-x64.zip / TenderLK-Portable-x64.exe alternative."
    ${EndIf}

    SetErrorLevel 2
    Abort
  ${EndIf}

  ; Re-enable user scheduled tasks if they existed prior to installation
  ${If} $TLK_SuspendedTasks == "1"
    nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot1" /ENABLE`
    Pop $0
    nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot2" /ENABLE`
    Pop $0
    nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot3" /ENABLE`
    Pop $0
    nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Slot4" /ENABLE`
    Pop $0
    nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Change /TN "TenderLK-AutoCrawl-Login" /ENABLE`
    Pop $0
    !insertmacro TLK_LOG "SCHEDULED_TASKS=restored"
  ${EndIf}

  !insertmacro TLK_LOG "STAGE=complete STATUS=OK VERSION=${VERSION} MODE=$installMode INSTDIR=$INSTDIR"
!macroend

; Clean uninstallation: remove orphaned Tender LK scheduled tasks, keep user data
!macro customUnInstall
  !insertmacro TLK_LOG "STAGE=uninstall VERSION=${VERSION} INSTDIR=$INSTDIR"
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Delete /TN "TenderLK-AutoCrawl-Slot1" /F`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Delete /TN "TenderLK-AutoCrawl-Slot2" /F`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Delete /TN "TenderLK-AutoCrawl-Slot3" /F`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Delete /TN "TenderLK-AutoCrawl-Slot4" /F`
  Pop $0
  nsExec::ExecToLog `"$SYSDIR\schtasks.exe" /Delete /TN "TenderLK-AutoCrawl-Login" /F`
  Pop $0
  DeleteRegKey HKCU "Software\Classes\tenderlk"
  !insertmacro TLK_LOG "STAGE=uninstall STATUS=OK (User data in %APPDATA%\Tender LK preserved)"
!macroend
