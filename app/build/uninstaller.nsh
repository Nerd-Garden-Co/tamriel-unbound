; The world-pixel cache is the one storage bucket the game opens (src/world/terrain/pixelCacheStore.js), and Chromium
; keeps a bucket of its own in <userData>\WebStorage\<id>\IndexedDB - never in <userData>\IndexedDB, where the player's
; screenshots, translations and first-visit values share one database folder with the ARENA2 copy. An uninstall takes
; the bucket's folder alone; an update (the old version uninstalled under --updated) takes nothing.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Push $R0
    Push $R1
    ${if} $installMode == "all"
      SetShellVarContext current
    ${endif}
    FindFirst $R0 $R1 "$APPDATA\Daggerfall JavaScript\WebStorage\*"
    ${DoUntil} $R1 == ""
      ${if} $R1 != "."
      ${andIf} $R1 != ".."
      ${andIf} ${FileExists} "$APPDATA\Daggerfall JavaScript\WebStorage\$R1\IndexedDB\indexeddb.leveldb\*.*"
        RMDir /r "$APPDATA\Daggerfall JavaScript\WebStorage\$R1"
      ${endif}
      FindNext $R0 $R1
    ${Loop}
    FindClose $R0
    ${if} $installMode == "all"
      SetShellVarContext all
    ${endif}
    Pop $R1
    Pop $R0
  ${endIf}
!macroend
