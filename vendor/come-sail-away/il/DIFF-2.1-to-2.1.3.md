# Come Sail Away 2.1 -> 2.1.3: the assembly's method-level diff (M2-7, 2026-11-29)

Both assemblies dumped with `tools/ilDump.py` (read, never run), every method body compared with its IL offsets, branch targets, locals tokens and the compiler's renumbered closure/iterator names folded out. The 2.1 dump is not kept (the 2.1 DLL left the tree with this refresh); this file is what the diff found.

## Fields
- `ComeSailAway` gains `static int[] portLocationIds` (417 ids, `Tables/portLocationIds.json`) and `screenScaleMapX` / `screenScaleMapY`.
- `Boat`, `ComeSailAwaySaveData`, `PlacedBoatData`, `MapMarkerData`, the two item classes, `WaterWalkingSilent`, `FixDeformations`, `ApplyGameTextures`, `RudderAnimationEventListener`: unchanged.

## New methods
- `ComeSailAway::GetAllBoatGameObject`
- `ComeSailAway::GetBoatIndexFromGameObject`
- `ComeSailAway::GetLocalBoatPosition`
- `ComeSailAway::GetGlobalBoatPosition`
- `ComeSailAway::MaskMapId`
- `ComeSailAway::HasPort (MapSummary / RegionMapTable / int)`
- `ComeSailAway::.cctor (portLocationIds = int[417])`

## Changed methods (the law delta)

### Start
```
@@ -311,8 +311,8 @@
   call           UnityEngine.Quaternion::AngleAxis
   call           UnityEngine.Vector3::get_forward
   call           UnityEngine.Quaternion::op_Multiply
-  stloc.s        local(0x0004)
-  ldloca.s       local(0x0004)
+  stloc.s        local(0x0005)
+  ldloca.s       local(0x0005)
   call           UnityEngine.Vector3::get_normalized
   stfld          ComeSailAway::windVectorTarget
   ldarg.0
@@ -331,28 +331,28 @@
   ldc.i4.0
   stloc.3
   ldc.i4.0
-  stloc.s        local(0x0005)
+  stloc.s        local(0x0006)
   br.s <t>
   ldloc.1
   ldloc.2
   ldloc.3
-  ldloca.s       local(0x0006)
+  ldloca.s       local(0x0007)
   call           DaggerfallWorkshop.Utility.AssetInjection.TextureReplacement::TryImportTexture
   pop
   ldarg.0
   ldfld          ComeSailAway::windDirectionWidgetTextures
-  ldloc.s        local(0x0005)
   ldloc.s        local(0x0006)
+  ldloc.s        local(0x0007)
   stelem.ref
   ldloc.3
   ldc.i4.1
   add
   stloc.3
-  ldloc.s        local(0x0005)
+  ldloc.s        local(0x0006)
   ldc.i4.1
   add
-  stloc.s        local(0x0005)
-  ldloc.s        local(0x0005)
+  stloc.s        local(0x0006)
+  ldloc.s        local(0x0006)
   ldarg.0
   call           ComeSailAway::get_windDirectionWidgetFrameCount
   blt.s          6754
@@ -428,6 +428,14 @@
   ldftn          PurgeBoat::Execute
   newobj         Wenzil.Console.ConsoleCommandCallback::.ctor
   call           Wenzil.Console.ConsoleCommandsDatabase::RegisterCommand
+  newobj         WaterWalkingSilent::.ctor
+  stloc.s        local(0x0004)
+  call           DaggerfallWorkshop.Game.GameManager::get_Instance
+  callvirt       DaggerfallWorkshop.Game.GameManager::get_EntityEffectBroker
+  ldloc.s        local(0x0004)
+  ldc.i4.1
+  callvirt       DaggerfallWorkshop.Game.MagicAndEffects.EntityEffectBroker::RegisterEffectTemplate
+  pop
   ldsfld         ComeSailAway::mod
   ldarg.0
   ldftn          ComeSailAway::LoadSettings
```

### IsNearPort
```
@@ -24,19 +24,8 @@
   ldloca.s       local(0x0004)
   callvirt       DaggerfallWorkshop.Utility.ContentReader::HasLocation
   brfalse.s <t>
-  call           DaggerfallWorkshop.DaggerfallUnity::get_Instance
-  callvirt       DaggerfallWorkshop.DaggerfallUnity::get_ContentReader
   ldloc.s        local(0x0004)
-  ldfld          MapSummary::RegionIndex
-  ldloc.s        local(0x0004)
-  ldfld          MapSummary::MapIndex
-  ldloca.s       local(0x0005)
-  callvirt       DaggerfallWorkshop.Utility.ContentReader::GetLocation
-  brfalse.s <t>
-  ldloc.s        local(0x0005)
-  ldfld          DaggerfallConnect.DFLocation::Exterior
-  ldfld          LocationExterior::ExteriorData
-  ldfld          ExteriorData::PortTownAndUnknown
+  call           ComeSailAway::HasPort
   brfalse.s <t>
   ldc.i4.1
   stloc.0
@@ -52,7 +41,7 @@
   add
   ldc.i4.1
   sub
-  blt.s          7224
+  blt.s          7248
   ldloc.2
   ldc.i4.1
   add
@@ -64,7 +53,7 @@
   add
   ldc.i4.1
   sub
-  blt.s          7213
+  blt.s          7237
   ldloc.0
   ret
 
```

### MessageReceiver
```
@@ -4,46 +4,52 @@
   stloc.0
   ldloc.0
   ldc.i4         1188045064
-  bgt.un.s       13313
+  bgt.un.s       13304
+  ldloc.0
+  ldc.i4         355059755
+  bgt.un.s       13269
+  ldloc.0
+  ldc.i4         207384324
+  beq            13500
   ldloc.0
   ldc.i4         285125220
-  bgt.un.s       13278
-  ldloc.0
-  ldc.i4         207384324
-  beq            13498
-  ldloc.0
-  ldc.i4         285125220
-  beq            13540
-  br <t>
+  beq            13542
   ldloc.0
   ldc.i4         355059755
-  beq            13561
+  beq            13563
+  br <t>
   ldloc.0
   ldc.i4         979961581
-  beq            13477
+  beq            13479
+  ldloc.0
+  ldc.i4         1038631490
+  beq            13605
   ldloc.0
   ldc.i4         1188045064
-  beq.s          13393
-  br <t>
+  beq.s          13395
+  br <t>
+  ldloc.0
+  ldc.i4         -1369181989
+  bgt.un.s       13344
+  ldloc.0
+  ldc.i4         1221685774
+  beq.s          13437
   ldloc.0
   ldc.i4         2131374451
-  bgt.un.s       13345
-  ldloc.0
-  ldc.i4         1221685774
-  beq.s          13435
-  ldloc.0
-  ldc.i4         2131374451
-  beq            13519
-  br <t>
+  beq            13521
   ldloc.0
   ldc.i4         -1369181989
-  beq.s          13414
+  beq.s          13416
+  br <t>
   ldloc.0
   ldc.i4         -895324336
-  beq.s          13456
+  beq.s          13458
+  ldloc.0
+  ldc.i4         -774462706
+  beq            13584
   ldloc.0
   ldc.i4         -204564063
-  bne.un         13772
+  bne.un         13870
   ldarg.1
   ldstr          "GetWind"
   call           System.String::op_Equality
@@ -91,6 +97,16 @@
   br <t>
   ldarg.1
   ldstr          "GetBoatMeshObject"
+  call           System.String::op_Equality
+  brtrue <t>
+  br <t>
+  ldarg.1
+  ldstr          "GetAllBoatGameObjects"
+  call           System.String::op_Equality
+  brtrue <t>
+  br <t>
+  ldarg.1
+  ldstr          "GetBoatIndexFromGameObject"
   call           System.String::op_Equality
   brtrue <t>
   br <t>
@@ -135,7 +151,7 @@
   call           ComeSailAway::StopSailingDelayed
   ret
   ldarg.3
-  brfalse.s <t>
+  brfalse <t>
   ldarg.3
   ldstr          "IsPlayerSailing"
   ldarg.0
@@ -159,6 +175,23 @@
   ldarg.0
   ldfld          ComeSailAway::CurrentBoat
   ldfld          Boat::MeshObject
+  callvirt       DaggerfallWorkshop.Game.Utility.ModSupport.DFModMessageCallback::Invoke
+  ret
+  ldarg.3
+  brfalse.s <t>
+  ldarg.3
+  ldstr          "GetAllBoatGameObjects"
+  call           ComeSailAway::GetAllBoatGameObject
+  callvirt       DaggerfallWorkshop.Game.Utility.ModSupport.DFModMessageCallback::Invoke
+  ret
+  ldarg.3
+  brfalse.s <t>
+  ldarg.3
+  ldstr          "GetBoatIndexFromGameObject"
+  ldarg.2
+  isinst         typeref:UnityEngine.GameObject
+  call           ComeSailAway::GetBoatIndexFromGameObject
+  box            typeref:System.Int32
   callvirt       DaggerfallWorkshop.Game.Utility.ModSupport.DFModMessageCallback::Invoke
   ret
   ldstr          "{0}: unknown message received ({1})."
```

### OnPostFastTravel
```
@@ -2,5 +2,14 @@
   ldsfld         ComeSailAway::Instance
   ldc.i4.0
   callvirt       ComeSailAway::ResetTimeScale
+  ldsfld         ComeSailAway::Instance
+  callvirt       ComeSailAway::UpdateBoatVisibility
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::waveObject
+  ldnull
+  call           UnityEngine.Object::op_Inequality
+  brfalse.s <t>
+  ldsfld         ComeSailAway::Instance
+  callvirt       ComeSailAway::UpdateWaveMesh
   ret
 
```

### OnPositionUpdate
```
@@ -1,11 +1,11 @@
-  maxstack=3 locals_sig=token(0x11000019)
+  maxstack=3 locals_sig=token(0x1100001A)
   ldarg.0
   call           ComeSailAway::UpdateWaveMesh
   ldarg.0
   ldfld          ComeSailAway::AllBoats
   callvirt       ::get_Count
   ldc.i4.1
-  bge.s          14425
+  bge.s          14717
   ret
   ldarg.0
   ldfld          ComeSailAway::AllBoats
@@ -30,14 +30,6 @@
   ldarg.0
   ldloc.1
   call           ComeSailAway::UpdateBoatVisibility
-  ldloc.1
-  ldfld          Boat::GameObject
-  callvirt       UnityEngine.GameObject::get_activeSelf
-  brfalse.s <t>
-  ldarg.0
-  ldloc.1
-  ldarg.1
-  call           ComeSailAway::OnPositionUpdateBoat
   ldloca.s       local(0x0000)
   call           ::MoveNext
   brtrue.s <t>
```

### OnPositionUpdateBoat
```
@@ -1,4 +1,4 @@
-  maxstack=3 locals_sig=token(0x1100001B)
+  maxstack=3 locals_sig=token(0x1100001C)
   ldarg.1
   ldfld          Boat::WakeEmitter
   callvirt       UnityEngine.ParticleSystem::Stop
@@ -18,7 +18,7 @@
   ldfld          Boat::WakeEmitter
   callvirt       UnityEngine.ParticleSystem::get_particleCount
   ldc.i4.0
-  ble.s          14713
+  ble.s          14985
   ldarg.1
   ldfld          Boat::WakeEmitter
   callvirt       UnityEngine.ParticleSystem::get_particleCount
@@ -48,7 +48,7 @@
   ldarg.1
   ldfld          Boat::WakeEmitter
   callvirt       UnityEngine.ParticleSystem::get_particleCount
-  blt.s          14659
+  blt.s          14931
   ldarg.1
   ldfld          Boat::WakeEmitter
   ldloc.1
@@ -57,7 +57,7 @@
   ldfld          Boat::OarParticles
   callvirt       ::get_Count
   ldc.i4.0
-  ble            14884
+  ble            15156
   ldarg.1
   ldfld          Boat::OarParticles
   callvirt       ::GetEnumerator
@@ -74,7 +74,7 @@
   ldloc.s        local(0x0005)
   callvirt       UnityEngine.ParticleSystem::get_particleCount
   ldc.i4.0
-  ble.s          14859
+  ble.s          15131
   ldloc.s        local(0x0005)
   callvirt       UnityEngine.ParticleSystem::get_particleCount
   newarr         typeref:Particle
@@ -101,7 +101,7 @@
   ldloc.s        local(0x0007)
   ldloc.s        local(0x0005)
   callvirt       UnityEngine.ParticleSystem::get_particleCount
-  blt.s          14807
+  blt.s          15079
   ldloc.s        local(0x0005)
   ldloc.s        local(0x0006)
   callvirt       UnityEngine.ParticleSystem::SetParticles
@@ -116,7 +116,7 @@
   ldarg.1
   ldarg.0
   ldfld          ComeSailAway::CurrentBoat
-  bne.un.s       14984
+  bne.un.s       15269
   ldarg.0
   ldfld          ComeSailAway::playerObject
   callvirt       UnityEngine.GameObject::get_transform
@@ -130,12 +130,17 @@
   callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
   callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
   stfld          Boat::MapPixel
+  ldarg.1
+  ldarg.0
+  ldarg.1
+  call           ComeSailAway::GetLocalBoatPosition
+  stfld          Boat::Position
   ldarg.0
   ldflda         ComeSailAway::MoveVectorCurrent
   call           UnityEngine.Vector3::get_magnitude
   ldarg.0
   call           ComeSailAway::get_wakeThreshold
-  blt.un.s       14984
+  blt.un.s       15269
   ldarg.0
   call           ComeSailAway::get_DisableParticles
   brtrue.s <t>
```

### UpdateBoatVisibility (both overloads)
```
@@ -1,9 +1,9 @@
-  maxstack=3 locals_sig=token(0x11000020)
+  maxstack=3 locals_sig=token(0x11000021)
   ldarg.0
   ldfld          ComeSailAway::AllBoats
   callvirt       ::get_Count
   ldc.i4.1
-  bge.s          27891
+  bge.s          28175
   ret
   call           DaggerfallWorkshop.Game.GameManager::get_Instance
   callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerEnterExit
@@ -27,15 +27,15 @@
   callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
   callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
   ldfld          DaggerfallConnect.Utility.DFPosition::X
-  bne.un.s       28037
-  ldloc.1
-  ldfld          Boat::MapPixel
-  ldfld          DaggerfallConnect.Utility.DFPosition::Y
-  call           DaggerfallWorkshop.Game.GameManager::get_Instance
-  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
-  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
-  ldfld          DaggerfallConnect.Utility.DFPosition::Y
-  bne.un.s       28037
+  bne.un.s       28321
+  ldloc.1
+  ldfld          Boat::MapPixel
+  ldfld          DaggerfallConnect.Utility.DFPosition::Y
+  call           DaggerfallWorkshop.Game.GameManager::get_Instance
+  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
+  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
+  ldfld          DaggerfallConnect.Utility.DFPosition::Y
+  bne.un.s       28321
   ldloc.1
   ldfld          Boat::GameObject
   callvirt       UnityEngine.GameObject::get_activeSelf
@@ -97,7 +97,7 @@
   call           UnityEngine.Mathf::Abs
   call           UnityEngine.Mathf::Max
   ldc.i4.1
-  ble.s          28275
+  ble.s          28559
   ldloc.3
   ldfld          Boat::inside
   brfalse.s <t>
@@ -124,6 +124,13 @@
   ldfld          Boat::GameObject
   ldc.i4.1
   callvirt       UnityEngine.GameObject::SetActive
+  ldloc.3
+  ldfld          Boat::GameObject
+  callvirt       UnityEngine.GameObject::get_transform
+  ldarg.0
+  ldloc.3
+  call           ComeSailAway::GetGlobalBoatPosition
+  callvirt       UnityEngine.Transform::set_position
   ldarg.0
   ldloc.3
   ldloc.3
@@ -140,7 +147,7 @@
   ldloc.2
   callvirt       ::get_Count
   ldc.i4.0
-  ble.s          28419
+  ble.s          28726
   ldloc.2
   callvirt       ::GetEnumerator
   stloc.0
@@ -184,15 +191,15 @@
   callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
   callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
   ldfld          DaggerfallConnect.Utility.DFPosition::X
-  bne.un.s       28599
-  ldarg.1
-  ldfld          Boat::MapPixel
-  ldfld          DaggerfallConnect.Utility.DFPosition::Y
-  call           DaggerfallWorkshop.Game.GameManager::get_Instance
-  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
-  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
-  ldfld          DaggerfallConnect.Utility.DFPosition::Y
-  bne.un.s       28599
+  bne.un.s       28907
+  ldarg.1
+  ldfld          Boat::MapPixel
+  ldfld          DaggerfallConnect.Utility.DFPosition::Y
+  call           DaggerfallWorkshop.Game.GameManager::get_Instance
+  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
+  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
+  ldfld          DaggerfallConnect.Utility.DFPosition::Y
+  bne.un.s       28907
   ldarg.1
   ldfld          Boat::GameObject
   callvirt       UnityEngine.GameObject::get_activeSelf
@@ -237,24 +244,31 @@
   call           UnityEngine.Mathf::Abs
   call           UnityEngine.Mathf::Max
   ldc.i4.1
-  ble.s          28753
-  ldarg.1
-  ldfld          Boat::GameObject
-  callvirt       UnityEngine.GameObject::get_activeSelf
-  brfalse.s <t>
-  ldarg.1
-  ldfld          Boat::GameObject
-  ldc.i4.0
-  callvirt       UnityEngine.GameObject::SetActive
-  br.s <t>
-  ldarg.1
-  ldfld          Boat::GameObject
-  callvirt       UnityEngine.GameObject::get_activeSelf
-  brtrue.s <t>
-  ldarg.1
-  ldfld          Boat::GameObject
-  ldc.i4.1
-  callvirt       UnityEngine.GameObject::SetActive
+  ble.s          29061
+  ldarg.1
+  ldfld          Boat::GameObject
+  callvirt       UnityEngine.GameObject::get_activeSelf
+  brfalse.s <t>
+  ldarg.1
+  ldfld          Boat::GameObject
+  ldc.i4.0
+  callvirt       UnityEngine.GameObject::SetActive
+  br.s <t>
+  ldarg.1
+  ldfld          Boat::GameObject
+  callvirt       UnityEngine.GameObject::get_activeSelf
+  brtrue.s <t>
+  ldarg.1
+  ldfld          Boat::GameObject
+  ldc.i4.1
+  callvirt       UnityEngine.GameObject::SetActive
+  ldarg.1
+  ldfld          Boat::GameObject
+  callvirt       UnityEngine.GameObject::get_transform
+  ldarg.0
+  ldarg.1
+  call           ComeSailAway::GetGlobalBoatPosition
+  callvirt       UnityEngine.Transform::set_position
   ldarg.0
   ldarg.1
   ldarg.1
```

### OnGUI
```
@@ -1,4 +1,4 @@
-  maxstack=8 locals_sig=token(0x11000023)
+  maxstack=8 locals_sig=token(0x11000024)
   ldc.i4.m1
   call           UnityEngine.GUI::set_depth
   call           DaggerfallWorkshop.Game.DaggerfallUI::get_Instance
@@ -27,7 +27,7 @@
   ldarg.0
   ldfld          ComeSailAway::scaleToScreen
   ldc.i4.2
-  bne.un.s       29564
+  bne.un.s       29896
   ldarg.0
   ldarg.0
   ldflda         ComeSailAway::screenRect
@@ -52,7 +52,7 @@
   ldarg.0
   ldfld          ComeSailAway::scaleToScreen
   ldc.i4.1
-  bne.un.s       29613
+  bne.un.s       29945
   ldarg.0
   ldarg.0
   ldflda         ComeSailAway::screenRect
@@ -74,6 +74,22 @@
   ldarg.0
   ldc.r4         1.0
   stfld          ComeSailAway::screenScaleX
+  ldarg.0
+  ldarg.0
+  ldflda         ComeSailAway::screenRect
+  call           UnityEngine.Rect::get_height
+  conv.r4
+  ldc.r4         720.0
+  div
+  stfld          ComeSailAway::screenScaleMapY
+  ldarg.0
+  ldarg.0
+  ldflda         ComeSailAway::screenRect
+  call           UnityEngine.Rect::get_width
+  conv.r4
+  ldc.r4         1280.0
+  div
+  stfld          ComeSailAway::screenScaleMapX
   ldc.r4         0.0
   stloc.0
   call           DaggerfallWorkshop.Game.DaggerfallUI::get_Instance
@@ -118,12 +134,12 @@
   call           DaggerfallWorkshop.Game.DaggerfallUI::DrawTexture
   ldc.r4         1000.0
   ldarg.0
-  ldfld          ComeSailAway::screenScaleX
+  ldfld          ComeSailAway::screenScaleMapX
   mul
   stloc.s        local(0x0004)
   ldc.r4         500.0
   ldarg.0
-  ldfld          ComeSailAway::screenScaleY
+  ldfld          ComeSailAway::screenScaleMapY
   mul
   stloc.s        local(0x0005)
   ldloca.s       local(0x0006)
@@ -133,9 +149,6 @@
   ldarg.0
   ldflda         ComeSailAway::screenRect
   call           UnityEngine.Rect::get_width
-  ldarg.0
-  ldfld          ComeSailAway::screenScaleX
-  mul
   ldc.r4         2.0
   div
   add
@@ -149,9 +162,6 @@
   ldarg.0
   ldflda         ComeSailAway::screenRect
   call           UnityEngine.Rect::get_height
-  ldarg.0
-  ldfld          ComeSailAway::screenScaleY
-  mul
   ldc.r4         2.0
   div
   add
@@ -203,7 +213,7 @@
   mul
   call           UnityEngine.Mathf::Sin
   ldc.r4         0.0
-  ble.un         30225
+  ble.un         30591
   call           DaggerfallWorkshop.Game.GameManager::get_Instance
   callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
   callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
@@ -215,7 +225,7 @@
   ldfld          DaggerfallConnect.Utility.DFPosition::X
   conv.r4
   ldarg.0
-  ldfld          ComeSailAway::screenScaleX
+  ldfld          ComeSailAway::screenScaleMapX
   mul
   ldarg.0
   call           ComeSailAway::get_mapLineThicknessFinal
@@ -241,7 +251,7 @@
   ldfld          DaggerfallConnect.Utility.DFPosition::Y
   conv.r4
   ldarg.0
-  ldfld          ComeSailAway::screenScaleY
+  ldfld          ComeSailAway::screenScaleMapY
   mul
   add
   ldarg.0
@@ -479,7 +489,7 @@
   ldarg.0
   ldfld          ComeSailAway::mapMarkers
   callvirt       ::get_Count
-  blt            30731
+  blt            31097
   ldc.i4.0
   stloc.s        local(0x000E)
   br <t>
@@ -535,7 +545,7 @@
   ldarg.0
   ldfld          ComeSailAway::mapMarkerClickRange
   conv.r4
-  bgt.un.s       31234
+  bgt.un.s       31600
   call           DaggerfallWorkshop.Game.DaggerfallUI::get_DefaultFont
   ldarg.0
   ldfld          ComeSailAway::mapMarkers
@@ -569,7 +579,7 @@
   ldarg.0
   ldfld          ComeSailAway::mapMarkers
   callvirt       ::get_Count
-  blt            30988
+  blt            31354
   call           DaggerfallWorkshop.Game.GameManager::get_IsGamePaused
   brtrue.s <t>
   call           DaggerfallWorkshop.Game.InputManager::get_Instance
```

### StopSailing
```
@@ -1,4 +1,4 @@
-  maxstack=3 locals_sig=token(0x11000031)
+  maxstack=3 locals_sig=token(0x11000032)
   call           DaggerfallWorkshop.Game.InputManager::get_Instance
   callvirt       DaggerfallWorkshop.Game.InputManager::get_ToggleAutorun
   brfalse.s <t>
@@ -31,7 +31,7 @@
   ldarg.0
   ldfld          ComeSailAway::sailPosition
   ldc.i4.0
-  ble.s          45382
+  ble.s          45750
   ldarg.0
   call           ComeSailAway::LowerSails
   ldarg.0
@@ -62,6 +62,13 @@
   callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
   callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
   stfld          Boat::MapPixel
+  ldarg.0
+  ldfld          ComeSailAway::CurrentBoat
+  ldarg.0
+  ldarg.0
+  ldfld          ComeSailAway::CurrentBoat
+  call           ComeSailAway::GetLocalBoatPosition
+  stfld          Boat::Position
   ldarg.0
   ldc.i4.1
   call           ComeSailAway::ResetTimeScale
@@ -97,7 +104,7 @@
   ldfld          Boat::RudderEmitters
   callvirt       ::get_Count
   ldc.i4.0
-  ble.s          45668
+  ble.s          46059
   ldarg.0
   ldfld          ComeSailAway::CurrentBoat
   ldfld          Boat::RudderEmitters
```

### StopSailingDelayed
```
@@ -1,7 +1,10 @@
   maxstack=8 locals_sig=None
   ldarg.0
   ldfld          ComeSailAway::disembarking
-  brfalse.s <t>
+  brtrue.s <t>
+  ldarg.0
+  ldfld          ComeSailAway::CurrentBoat
+  brtrue.s <t>
   ret
   ldarg.0
   ldarg.0
RENUMBER-ONLY ComeSailAway::StopSailingCoroutine
```

### SetBoatPositionAndDirection (both overloads)
```
@@ -1,3 +1,47 @@
+  maxstack=3 locals_sig=None
+  ldarg.1
+  ldfld          Boat::WakeEmitter
+  callvirt       UnityEngine.ParticleSystem::Stop
+  call           UnityEngine.Vector3::get_zero
+  pop
+  ldarg.1
+  ldfld          Boat::GameObject
+  callvirt       UnityEngine.GameObject::get_transform
+  ldarg.2
+  callvirt       UnityEngine.Transform::set_position
+  ldarg.1
+  ldfld          Boat::GameObject
+  callvirt       UnityEngine.GameObject::get_transform
+  ldarg.3
+  callvirt       UnityEngine.Transform::set_forward
+  ldarg.s        argument(0x0004)
+  brfalse.s <t>
+  ldarg.1
+  ldarg.s        argument(0x0004)
+  stfld          Boat::MapPixel
+  br.s <t>
+  ldarg.1
+  call           DaggerfallWorkshop.Game.GameManager::get_Instance
+  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
+  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
+  stfld          Boat::MapPixel
+  ldstr          "COME SAIL AWAY - BOAT MAP PIXEL SET TO "
+  ldarg.1
+  ldfld          Boat::MapPixel
+  callvirt       System.Object::ToString
+  call           System.String::Concat
+  call           UnityEngine.Debug::Log
+  ldarg.1
+  ldarg.0
+  ldarg.1
+  call           ComeSailAway::GetLocalBoatPosition
+  stfld          Boat::Position
+  ldarg.0
+  ldarg.1
+  ldarg.s        argument(0x0004)
+  call           ComeSailAway::UpdateBoatNodes
+  ret
+
   maxstack=3 locals_sig=None
   ldarg.1
   ldfld          Boat::WakeEmitter
@@ -12,11 +56,6 @@
   callvirt       UnityEngine.GameObject::get_transform
   ldarg.3
   callvirt       UnityEngine.Transform::set_forward
-  ldarg.1
-  call           DaggerfallWorkshop.Game.GameManager::get_Instance
-  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
-  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
-  stfld          Boat::MapPixel
   ldarg.s        argument(0x0004)
   ldnull
   call           UnityEngine.Object::op_Inequality
@@ -33,32 +72,26 @@
   ldarg.s        argument(0x0004)
   call           ComeSailAway::GetMapPixelFromTerrain
   stfld          Boat::MapPixel
+  br.s <t>
+  ldarg.1
+  call           DaggerfallWorkshop.Game.GameManager::get_Instance
+  callvirt       DaggerfallWorkshop.Game.GameManager::get_PlayerGPS
+  callvirt       DaggerfallWorkshop.PlayerGPS::get_CurrentMapPixel
+  stfld          Boat::MapPixel
+  ldstr          "COME SAIL AWAY - BOAT MAP PIXEL SET TO "
+  ldarg.1
+  ldfld          Boat::MapPixel
+  callvirt       System.Object::ToString
+  call           System.String::Concat
+  call           UnityEngine.Debug::Log
+  ldarg.1
+  ldarg.0
+  ldarg.1
+  call           ComeSailAway::GetLocalBoatPosition
+  stfld          Boat::Position
   ldarg.0
   ldarg.1
   ldarg.s        argument(0x0004)
   call           ComeSailAway::UpdateBoatNodes
   ret
 
-  maxstack=8 locals_sig=None
-  ldarg.1
-  ldfld          Boat::WakeEmitter
-  callvirt       UnityEngine.ParticleSystem::Stop
-  ldarg.1
-  ldfld          Boat::GameObject
-  callvirt       UnityEngine.GameObject::get_transform
-  ldarg.2
-  callvirt       UnityEngine.Transform::set_position
-  ldarg.1
-  ldfld          Boat::GameObject
-  callvirt       UnityEngine.GameObject::get_transform
-  ldarg.3
-  callvirt       UnityEngine.Transform::set_forward
-  ldarg.1
-  ldarg.s        argument(0x0004)
-  stfld          Boat::MapPixel
-  ldarg.0
-  ldarg.1
-  ldarg.s        argument(0x0004)
-  call           ComeSailAway::UpdateBoatNodes
-  ret
-
```

### ComeSailAwaySaveData.GetSaveData
```
@@ -1,4 +1,4 @@
-  maxstack=3 locals_sig=token(0x1100003C)
+  maxstack=4 locals_sig=token(0x1100003F)
   newobj         ComeSailAwaySaveData::.ctor
   stloc.0
   ldloc.0
@@ -12,7 +12,7 @@
   ldfld          ComeSailAway::AllBoats
   callvirt       ::get_Count
   ldc.i4.0
-  ble            52747
+  ble            53960
   ldc.i4.0
   stloc.2
   br <t>
@@ -46,15 +46,45 @@
   callvirt       ::get_Item
   ldfld          Boat::MapPixel
   stfld          PlacedBoatData::MapPixel
-  ldloc.3
-  ldsfld         ComeSailAway::Instance
-  ldfld          ComeSailAway::AllBoats
-  ldloc.2
-  callvirt       ::get_Item
-  ldfld          Boat::GameObject
-  callvirt       UnityEngine.GameObject::get_transform
-  callvirt       UnityEngine.Transform::get_position
+  ldsfld         ComeSailAway::Instance
+  callvirt       ComeSailAway::get_IsSailing
+  brfalse.s <t>
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::AllBoats
+  ldloc.2
+  callvirt       ::get_Item
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::CurrentBoat
+  bne.un.s       53690
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::AllBoats
+  ldloc.2
+  callvirt       ::get_Item
+  ldsfld         ComeSailAway::Instance
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::AllBoats
+  ldloc.2
+  callvirt       ::get_Item
+  callvirt       ComeSailAway::GetLocalBoatPosition
+  stfld          Boat::Position
+  ldloc.3
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::AllBoats
+  ldloc.2
+  callvirt       ::get_Item
+  ldfld          Boat::Position
   stfld          PlacedBoatData::Position
+  ldstr          "COME SAIL AWAY - SAVING BOAT AT "
+  ldloc.3
+  ldfld          PlacedBoatData::MapPixel
+  callvirt       System.Object::ToString
+  ldstr          " WITH LOCAL POSITION AT "
+  ldloc.3
+  ldflda         PlacedBoatData::Position
+  constrained.   typeref:UnityEngine.Vector3
+  callvirt       System.Object::ToString
+  call           System.String::Concat
+  call           UnityEngine.Debug::Log
   ldloc.3
   ldsfld         ComeSailAway::Instance
   ldfld          ComeSailAway::AllBoats
@@ -97,7 +127,7 @@
   ldfld          ComeSailAway::AllBoats
   ldloc.2
   callvirt       ::get_Item
-  bne.un.s       52722
+  bne.un.s       53935
   ldloc.2
   stloc.1
   ldloc.2
@@ -108,12 +138,12 @@
   ldsfld         ComeSailAway::Instance
   ldfld          ComeSailAway::AllBoats
   callvirt       ::get_Count
-  blt            52401
-  ldsfld         ComeSailAway::Instance
-  ldfld          ComeSailAway::mapMarkers
-  callvirt       ::get_Count
-  ldc.i4.0
-  ble            52959
+  blt            53489
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::mapMarkers
+  callvirt       ::get_Count
+  ldc.i4.0
+  ble            54172
   ldstr          "COME SAIL AWAY - SAVING MAP MARKERS!"
   call           UnityEngine.Debug::Log
   ldc.i4.0
@@ -162,7 +192,7 @@
   ldsfld         ComeSailAway::Instance
   ldfld          ComeSailAway::mapMarkers
   callvirt       ::get_Count
-  blt            52786
+  blt            53999
   ldloc.0
   ldloc.1
   stfld          ComeSailAwaySaveData::currentBoat
@@ -190,7 +220,7 @@
   ldfld          ComeSailAway::PackedCargoes
   callvirt       ::get_Count
   ldc.i4.0
-  ble.s          53158
+  ble.s          54371
   ldloc.0
   newobj         ::.ctor
   stfld          ComeSailAwaySaveData::packedCargoes
@@ -215,7 +245,7 @@
   brtrue.s <t>
   leave.s <t>
   ldloca.s       local(0x0006)
-  constrained.   typespec:1b000022
+  constrained.   typespec:1b000023
   callvirt       System.IDisposable::Dispose
   endfinally
   ldloc.0
```

### ComeSailAwaySaveData.RestoreSaveData
```
@@ -1,4 +1,4 @@
-  maxstack=5 locals_sig=token(0x1100003D)
+  maxstack=5 locals_sig=token(0x11000040)
   ldsfld         ComeSailAway::Instance
   callvirt       ComeSailAway::get_IsSailing
   brfalse.s <t>
@@ -8,21 +8,21 @@
   ldfld          ComeSailAway::AllBoats
   callvirt       ::get_Count
   ldc.i4.0
-  ble.s          53303
+  ble.s          54519
   ldsfld         ComeSailAway::Instance
   ldfld          ComeSailAway::AllBoats
   callvirt       ::GetEnumerator
-  stloc.2
+  stloc.1
   br.s <t>
-  ldloca.s       local(0x0002)
+  ldloca.s       local(0x0001)
   call           ::get_Current
   ldfld          Boat::GameObject
   call           UnityEngine.Object::Destroy
-  ldloca.s       local(0x0002)
+  ldloca.s       local(0x0001)
   call           ::MoveNext
   brtrue.s <t>
   leave.s <t>
-  ldloca.s       local(0x0002)
+  ldloca.s       local(0x0001)
   constrained.   typespec:1b00000b
   callvirt       System.IDisposable::Dispose
   endfinally
@@ -35,15 +35,6 @@
   ldarg.1
   castclass      typedef:ComeSailAwayMod.ComeSailAwaySaveData
   stloc.0
-  call           DaggerfallWorkshop.Game.GameManager::get_Instance
-  callvirt       DaggerfallWorkshop.Game.GameManager::get_StreamingWorld
-  callvirt       DaggerfallWorkshop.StreamingWorld::get_WorldCompensation
-  ldfld          UnityEngine.Vector3::y
-  ldloc.0
-  ldflda         ComeSailAwaySaveData::worldCompensation
-  ldfld          UnityEngine.Vector3::y
-  sub
-  stloc.1
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedBoats
   brfalse <t>
@@ -51,102 +42,110 @@
   ldfld          ComeSailAwaySaveData::placedBoats
   callvirt       ::get_Count
   ldc.i4.0
-  ble            53653
+  ble            54865
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedBoats
   callvirt       ::GetEnumerator
+  stloc.2
+  br <t>
+  ldloca.s       local(0x0002)
+  call           ::get_Current
   stloc.3
-  br <t>
-  ldloca.s       local(0x0003)
-  call           ::get_Current
-  stloc.s        local(0x0004)
-  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::Hull
-  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::Variant
   newobj         Boat::.ctor
-  stloc.s        local(0x0005)
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0004)
+  stloc.s        local(0x0004)
+  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::UID
   stfld          Boat::uid
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0004)
+  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::Position
-  call           UnityEngine.Vector3::get_up
-  ldloc.1
-  call           UnityEngine.Vector3::op_Multiply
-  call           UnityEngine.Vector3::op_Addition
   stfld          Boat::Position
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0004)
+  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::Direction
   stfld          Boat::Direction
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0004)
+  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::MapPixel
   stfld          Boat::MapPixel
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0004)
+  ldstr          "COME SAIL AWAY - PLACING BOAT AT "
+  ldloc.s        local(0x0004)
+  ldfld          Boat::MapPixel
+  callvirt       System.Object::ToString
+  ldstr          " WITH LOCAL POSITION AT "
+  ldloc.s        local(0x0004)
+  ldflda         Boat::Position
+  constrained.   typeref:UnityEngine.Vector3
+  callvirt       System.Object::ToString
+  call           System.String::Concat
+  call           UnityEngine.Debug::Log
+  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::inside
   stfld          Boat::inside
   ldsfld         ComeSailAway::Instance
   ldfld          ComeSailAway::AllBoats
-  ldloc.s        local(0x0005)
+  ldloc.s        local(0x0004)
   callvirt       ::Add
   ldsfld         ComeSailAway::Instance
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0005)
-  ldfld          Boat::Position
-  ldloc.s        local(0x0005)
+  ldloc.s        local(0x0004)
+  ldsfld         ComeSailAway::Instance
+  ldloc.s        local(0x0004)
+  callvirt       ComeSailAway::GetGlobalBoatPosition
+  ldloc.s        local(0x0004)
   ldfld          Boat::Direction
-  ldloc.s        local(0x0005)
+  ldloc.s        local(0x0004)
   ldfld          Boat::MapPixel
   callvirt       ComeSailAway::PlaceBoat
-  ldloc.s        local(0x0005)
+  ldloc.s        local(0x0004)
   ldfld          Boat::Cargo
   callvirt       DaggerfallWorkshop.DaggerfallLoot::get_Items
-  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::Items
   callvirt       DaggerfallWorkshop.Game.Items.ItemCollection::DeserializeItems
-  ldloc.s        local(0x0005)
+  ldloc.s        local(0x0004)
   ldfld          Boat::Cargo
   ldc.i4.6
   stfld          DaggerfallWorkshop.DaggerfallLoot::ContainerImage
   ldsfld         ComeSailAway::Instance
-  ldloc.s        local(0x0005)
-  ldloc.s        local(0x0004)
+  ldloc.s        local(0x0004)
+  ldloc.3
   ldfld          PlacedBoatData::lights
   callvirt       ComeSailAway::SetLights
-  ldloca.s       local(0x0003)
+  ldloca.s       local(0x0002)
   call           ::MoveNext
   brtrue <t>
   leave.s <t>
-  ldloca.s       local(0x0003)
-  constrained.   typespec:1b000024
+  ldloca.s       local(0x0002)
+  constrained.   typespec:1b000025
   callvirt       System.IDisposable::Dispose
   endfinally
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedMapMarkers
   callvirt       ::get_Count
   ldc.i4.0
-  ble            53863
+  ble            55075
   ldstr          "COME SAIL AWAY - LOADED SAVE HAS MAP MARKERS!"
   call           UnityEngine.Debug::Log
   ldc.i4.0
-  stloc.s        local(0x0006)
+  stloc.s        local(0x0005)
   br <t>
   ldsfld         ComeSailAway::Instance
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedMapMarkers
-  ldloc.s        local(0x0006)
+  ldloc.s        local(0x0005)
   callvirt       ::get_Item
   ldflda         MapMarkerData::position
   ldfld          UnityEngine.Vector2::x
   call           UnityEngine.Mathf::RoundToInt
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedMapMarkers
-  ldloc.s        local(0x0006)
+  ldloc.s        local(0x0005)
   callvirt       ::get_Item
   ldflda         MapMarkerData::position
   ldfld          UnityEngine.Vector2::y
@@ -154,43 +153,43 @@
   newobj         UnityEngine.Vector2Int::.ctor
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedMapMarkers
-  ldloc.s        local(0x0006)
+  ldloc.s        local(0x0005)
   callvirt       ::get_Item
   ldfld          MapMarkerData::color
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedMapMarkers
-  ldloc.s        local(0x0006)
+  ldloc.s        local(0x0005)
   callvirt       ::get_Item
   ldfld          MapMarkerData::label
   callvirt       ComeSailAway::AddMapMarker
   ldstr          "COME SAIL AWAY - LOADED MAP MARKER AT "
   ldloc.0
   ldfld          ComeSailAwaySaveData::placedMapMarkers
-  ldloc.s        local(0x0006)
+  ldloc.s        local(0x0005)
   callvirt       ::get_Item
   ldflda         MapMarkerData::position
   constrained.   typeref:UnityEngine.Vector2
   callvirt       System.Object::ToString
   call           System.String::Concat
   call           UnityEngine.Debug::Log
-  ldloc.s        local(0x0006)
+  ldloc.s        local(0x0005)
   ldc.i4.1
   add
-  stloc.s        local(0x0006)
-  ldloc.s        local(0x0006)
-  ldloc.0
-  ldfld          ComeSailAwaySaveData::placedMapMarkers
-  callvirt       ::get_Count
-  blt            53688
-  ldsfld         ComeSailAway::Instance
-  ldfld          ComeSailAway::AllBoats
-  callvirt       ::get_Count
-  ldc.i4.0
-  ble.s          53988
+  stloc.s        local(0x0005)
+  ldloc.s        local(0x0005)
+  ldloc.0
+  ldfld          ComeSailAwaySaveData::placedMapMarkers
+  callvirt       ::get_Count
+  blt            54900
+  ldsfld         ComeSailAway::Instance
+  ldfld          ComeSailAway::AllBoats
+  callvirt       ::get_Count
+  ldc.i4.0
+  ble.s          55200
   ldloc.0
   ldfld          ComeSailAwaySaveData::currentBoat
   ldc.i4.m1
-  beq.s          53988
+  beq.s          55200
   ldsfld         ComeSailAway::Instance
   ldloc.0
   ldfld          ComeSailAwaySaveData::TemporaryShip
@@ -205,7 +204,7 @@
   ldloc.0
   ldfld          ComeSailAwaySaveData::sailPosition
   ldc.i4.0
-  ble.s          53956
+  ble.s          55168
   ldsfld         ComeSailAway::Instance
   callvirt       ComeSailAway::RaiseSails
   ldsfld         ComeSailAway::Instance
@@ -227,33 +226,33 @@
   ldfld          ComeSailAwaySaveData::packedCargoes
   callvirt       ::get_Count
   ldc.i4.0
-  ble.s          54127
+  ble.s          55339
   ldloc.0
   ldfld          ComeSailAwaySaveData::packedCargoes
   callvirt       ::GetEnumerator
+  stloc.s        local(0x0006)
+  br.s <t>
+  ldloca.s       local(0x0006)
+  call           ::get_Current
   stloc.s        local(0x0007)
-  br.s <t>
+  newobj         DaggerfallWorkshop.Game.Items.ItemCollection::.ctor
+  stloc.s        local(0x0008)
+  ldloc.s        local(0x0008)
   ldloca.s       local(0x0007)
-  call           ::get_Current
-  stloc.s        local(0x0008)
-  newobj         DaggerfallWorkshop.Game.Items.ItemCollection::.ctor
-  stloc.s        local(0x0009)
-  ldloc.s        local(0x0009)
-  ldloca.s       local(0x0008)
   call           ::get_Value
   callvirt       DaggerfallWorkshop.Game.Items.ItemCollection::DeserializeItems
   ldsfld         ComeSailAway::Instance
   ldfld          ComeSailAway::PackedCargoes
-  ldloca.s       local(0x0008)
+  ldloca.s       local(0x0007)
   call           ::get_Key
-  ldloc.s        local(0x0009)
+  ldloc.s        local(0x0008)
   callvirt       ::Add
-  ldloca.s       local(0x0007)
+  ldloca.s       local(0x0006)
   call           ::MoveNext
   brtrue.s <t>
   leave.s <t>
-  ldloca.s       local(0x0007)
-  constrained.   typespec:1b000025
+  ldloca.s       local(0x0006)
+  constrained.   typespec:1b000026
   callvirt       System.IDisposable::Dispose
   endfinally
   ldsfld         ComeSailAway::Instance
```

## Every other method
Identical instruction for instruction once the offsets, branch targets, locals-signature tokens and the compiler's generated names are folded out: the sailing, the waves, the placement ray, the collision, the cargo rule, the sails and the wind, the items and shops, the console, the audio, the map's clicks.
