# PROJECT SOUL & ARCHITECTURE DNA
*Auto-generated on 2026-12-30 03:57:15 from `Assets`*

## 1. AI Guardrails (Read First)
- **Do Not Overwrite Working Core Systems:** Treat listed C# Managers, GPS Anchors, and Python Bridges as production DNA unless explicitly asked to refactor.
- **Preserve 2D/3D State Separation:** Keep habit tracking, idle timers, and social state decoupled from 3D GPS scene rendering.
- **Additive Development:** Build new features as modular scripts or endpoints that hook into existing managers.

## 2. Existing Context & Rule Files
- *No root markdown rule files found.*

## 3. Unity Build Scenes (Entry Points)
- *No `EditorBuildSettings.asset` found (or no scenes added to Build Settings yet).*

## 4. Unity C# Core Scripts (2D/3D, GPS, Pirate & Idle Systems)

### `Core\Managers\GameManager.cs`
- **Type:** `GameManager` : `MonoBehaviour`
- **State/Fields:** `int playerScore`, `int playerLevel`, `int itemsCollected`, `float interactionRadius`, `HashSet<string> discoveredPoiIds`
- **Public Methods:** `AddScore()`, `CollectItem()`, `NotifyPOIProximity()`

### `Editor\WorldPlaceholderSpawner.cs`
- **Type:** `WorldPlaceholderSpawner`

### `Gameplay\Enemies\EnemyAI.cs`
- **Type:** `EnemyAI` : `MonoBehaviour`
- **State/Fields:** `float moveSpeed`, `float detectionRadius`, `Transform targetPlayer`
- **Public Methods:** `SetState()`, `Patrol()`, `ChasePlayer()`

### `Gameplay\Enemies\States\ChaseState.cs`
- **Type:** `ChaseState` : `IEnemyState`
- **Public Methods:** `Enter()`, `Execute()`, `Exit()`

### `Gameplay\Enemies\States\IEnemyState.cs`
- **Type:** `IEnemyState`

### `Gameplay\Enemies\States\PatrolState.cs`
- **Type:** `PatrolState` : `IEnemyState`
- **Public Methods:** `Enter()`, `Execute()`, `Exit()`

### `Gameplay\Player\PlayerController.cs`
- **Type:** `PlayerController` : `MonoBehaviour`

### `Scripts\ARLiveViewManager.cs`
- **Type:** `ARLiveViewManager` : `MonoBehaviour`
- **State/Fields:** `Camera arCamera`, `float eyeHeight`, `bool useGyroscope`, `GameObject arrowPrefab`, `int arrowCount`, `float arrowSpacing`, `string destinationName`, `double destinationLat`, `double destinationLon`, `GameObject waypointMarkerPrefab`
- **Public Methods:** `SetNewDestination()`

### `Scripts\ARWaypointMarker.cs`
- **Type:** `ARWaypointMarker` : `MonoBehaviour`
- **State/Fields:** `string markerTitle`, `double latitude`, `double longitude`, `float altitude`, `TextMeshPro titleText`, `TextMeshPro distanceText`, `GameObject pinIcon`, `float minScale`, `float maxScale`, `float maxVisibleDistance`
- **Public Methods:** `SetGPSLocation()`, `UpdateWorldPosition()`

### `Scripts\AudioManager.cs`
- **Type:** `SoundEffectType`
- **Type:** `AudioManager` : `MonoBehaviour`
- **State/Fields:** `AudioClip itemPickupClip`, `AudioClip levelUpClip`, `AudioClip discoveryClip`, `AudioClip switchViewClip`, `bool enableHaptics`
- **Public Methods:** `PlaySound()`, `PlayChime()`, `PlayCannonBlast()`, `PlayRepairHammer()`, `TriggerHaptic()`

### `Scripts\BackendNetworkManager.cs`
- **Type:** `PlayerUpdatePayload`
- **Type:** `POIListResponse`
- **Type:** `BackendNetworkManager` : `MonoBehaviour`
- **State/Fields:** `string playerId`, `double latitude`, `double longitude`, `float altitude`, `float heading`, `int score`, `int level`, `string mode`, `bool success`, `int count`, `List<POIData> pois`, `string serverUrl`

### `Scripts\BrainSyncEditorWindow.cs`
- **Type:** `BrainSyncEditorWindow` : `EditorWindow`

### `Scripts\DynamicWorldLighting.cs`
- **Type:** `LightingPreset`
- **Type:** `DynamicWorldLighting` : `MonoBehaviour`
- **State/Fields:** `LightingPreset activePreset`, `Light sunLight`, `Color daySunColor`, `Color dayAmbientColor`, `Color sunsetSunColor`, `Color sunsetAmbientColor`, `Color nightSunColor`, `Color nightAmbientColor`, `Color neonSunColor`, `Color neonAmbientColor`
- **Public Methods:** `ApplyLightingPreset()`

### `Scripts\FloatingTextManager.cs`
- **Type:** `FloatingTextManager` : `MonoBehaviour`
- **Type:** `FloatingTextAnimator` : `MonoBehaviour`
- **State/Fields:** `float floatSpeed`, `float lifetime`, `Color defaultTextColor`, `float floatSpeed`, `float lifetime`
- **Public Methods:** `SpawnPopup()`, `SpawnFloatingText()`

### `Scripts\GPSLocationProvider.cs`
- **Type:** `GPSLocationProvider` : `MonoBehaviour`
- **State/Fields:** `bool autoSetOriginOnFirstFix`, `double originLatitude`, `double originLongitude`, `float originAltitude`, `double currentLatitude`, `double currentLongitude`, `double CurrentLatitude`, `double CurrentLongitude`, `float currentAltitude`, `float currentHeading`, `float horizontalAccuracy`, `bool isLocationReady`
- **Public Methods:** `GetPlayerUnityPosition()`

### `Scripts\GPSRouteRenderer.cs`
- **Type:** `GPSRouteRenderer` : `MonoBehaviour`
- **State/Fields:** `Transform playerTransform`, `float routeLineWidth`, `Color routeColor`, `float groundHeightOffset`, `float textureScrollSpeed`, `double destinationLat`, `double destinationLon`
- **Public Methods:** `UpdateRouteLine()`, `SetDestination()`

### `Scripts\GeoCoordinateUtils.cs`
- **Type:** `GeoCoordinateUtils`
- **Type:** `Vector2d`
- **State/Fields:** `double x`, `double y`

### `Scripts\GeoLocationAnchor.cs`
- **Type:** `GeoLocationAnchor` : `MonoBehaviour`
- **State/Fields:** `bool useEditorOverride`, `double overrideLatitude`, `double overrideLongitude`, `float overrideAltitude`, `double anchorLatitude`, `double anchorLongitude`, `float anchorAltitude`, `bool isLocked`, `float recenterThresholdMeters`
- **Public Methods:** `LockAnchor()`

### `Scripts\GeofenceManager.cs`
- **Type:** `GeofenceZoneType`
- **Type:** `GeofenceZone`
- **Type:** `GeofenceManager` : `MonoBehaviour`
- **State/Fields:** `string zoneId`, `string zoneName`, `GeofenceZoneType zoneType`, `double centerLatitude`, `double centerLongitude`, `float radiusMeters`, `Color zoneColor`, `string description`, `int rewardXp`, `bool isPlayerInside`, `float lastEnteredTime`, `List<GeofenceZone> zones`
- **Public Methods:** `AddCustomGeofence()`

### `Scripts\GeospatialLiveViewManager.cs`
- **Type:** `VPSTrackingQuality`
- **Type:** `GeospatialLiveViewManager` : `MonoBehaviour`
- **Type:** `GeospatialAnchorData` : `MonoBehaviour`
- **State/Fields:** `VPSTrackingQuality trackingQuality`, `bool isVpsTracking`, `double liveLatitude`, `double liveLongitude`, `double liveAltitude`, `float horizontalAccuracy`, `float verticalAccuracy`, `float headingAccuracy`, `float liveHeading`, `float vpsHorizontalThreshold`, `float vpsHeadingThreshold`, `Camera arCamera`
- **Public Methods:** `CreateGeospatialTerrainAnchor()`

### `Scripts\GeospatialStatusHUD.cs`
- **Type:** `GeospatialStatusHUD` : `MonoBehaviour`
- **State/Fields:** `TextMeshProUGUI vpsStatusText`, `TextMeshProUGUI horizontalAccuracyText`, `TextMeshProUGUI headingAccuracyText`, `TextMeshProUGUI coordinatesText`, `Image vpsQualityBar`, `Color highAccuracyColor`, `Color mediumAccuracyColor`, `Color lowAccuracyColor`

### `Scripts\Google3DTilesMapController.cs`
- **Type:** `Google3DTilesMapController` : `MonoBehaviour`
- **State/Fields:** `string googleMapTilesApiKey`, `bool streamPhotorealistic3DTiles`, `double originLatitude`, `double originLongitude`, `double originHeight`, `float maximumScreenSpaceError`, `bool enableBuildingColliders`
- **Public Methods:** `InitializeGeospatialOrigin()`, `Get3DTilesRootUrl()`, `RebaseOriginToCoordinates()`

### `Scripts\LiveViewNavigationChevrons.cs`
- **Type:** `LiveViewNavigationChevrons` : `MonoBehaviour`
- **State/Fields:** `GameObject chevronPrefab`, `int numberOfChevrons`, `float spacingMeters`, `float animationSpeed`, `Color chevronColor`, `double destinationLat`, `double destinationLon`, `float heightAboveGround`
- **Public Methods:** `SetNavigationTarget()`

### `Scripts\LocationItemSpawner.cs`
- **Type:** `LocationItemSpawner` : `MonoBehaviour`
- **Type:** `CollectibleItem` : `MonoBehaviour`
- **State/Fields:** `int maxActiveItems`, `float minSpawnDistance`, `float maxSpawnDistance`, `float spawnInterval`, `GameObject itemPrefab`, `string itemName`, `int scoreValue`, `float rotationSpeed`, `float bobHeight`, `float bobSpeed`, `float pickupRadius`

### `Scripts\MapHUDController.cs`
- **Type:** `MapHUDController` : `MonoBehaviour`
- **State/Fields:** `TextMeshProUGUI gpsCoordinatesText`, `TextMeshProUGUI compassHeadingText`, `TextMeshProUGUI currentModeText`, `Button switchViewButton`, `Button resetNorthButton`, `RectTransform compassNeedleImage`, `ThirdPersonMapCameraController mapCameraController`

### `Scripts\MapPOIController.cs`
- **Type:** `POIData`
- **Type:** `MapPOIController` : `MonoBehaviour`
- **Type:** `POIClickHandler` : `MonoBehaviour`
- **State/Fields:** `string id`, `string title`, `string category`, `double latitude`, `double longitude`, `float altitude`, `GameObject poiPrefab`, `List<POIData> predefinedPOIs`, `POIData poiData`
- **Public Methods:** `SpawnAllPOIsInWorld()`, `SelectPOIDestination()`

### `Scripts\MapTileManager.cs`
- **Type:** `MapProviderType`
- **Type:** `MapTileManager` : `MonoBehaviour`
- **State/Fields:** `MapProviderType providerType`, `int zoomLevel`, `int tileRadius`, `string cartoApiKey`, `string mapboxAccessToken`, `string mapboxStyleId`, `string googleMapsApiKey`, `Material defaultTileMaterial`, `Material buildingMaterial`, `bool generateProceduralBuildings`, `Transform playerTransform`

### `Scripts\PlaceSearchController.cs`
- **Type:** `PresetLocation`
- **Type:** `PlaceSearchController` : `MonoBehaviour`
- **State/Fields:** `string cityName`, `double latitude`, `double longitude`, `TMP_InputField searchInputField`, `List<PresetLocation> presetLocations`
- **Public Methods:** `TeleportToPresetIndex()`, `OnSearchSubmitted()`, `TeleportPlayerToGPS()`

### `Scripts\PlayerAvatarController.cs`
- **Type:** `PlayerAvatarController` : `MonoBehaviour`
- **State/Fields:** `float positionLerpSpeed`, `float rotationLerpSpeed`, `float movementThreshold`, `GameObject avatarModel`, `GameObject groundPulseRing`, `Animator animator`, `string speedParamName`, `string isMovingParamName`

### `Scripts\ProceduralSpriteGenerator.cs`
- **Type:** `ProceduralSpriteGenerator`
- **Type:** `AnimatedWorldSprite` : `MonoBehaviour`
- **State/Fields:** `float pulseScale`, `float pulseFrequency`, `float swayAngle`, `float swayFrequency`

### `Scripts\RadarMinimapOverlay.cs`
- **Type:** `RadarMinimapOverlay` : `MonoBehaviour`
- **State/Fields:** `float radarRadiusMeters`, `RectTransform radarPanel`, `RectTransform playerBlip`, `GameObject blipPrefab`, `RectTransform sweepNeedle`, `float sweepSpeed`

### `Scripts\SpatialSpacingManager.cs`
- **Type:** `SpatialSpacingManager`

### `Scripts\Submerged6DOFMode.cs`
- **Type:** `VesselControlMode`
- **Type:** `Submerged6DOFMode` : `MonoBehaviour`
- **State/Fields:** `VesselControlMode currentMode`, `KeyCode toggleKey`, `float waterLevelY`, `float initialDiveDepthY`, `float streetLevelFloorY`, `float buoyancyLerpSpeed`, `float surgeSpeed`, `float swaySpeed`, `float heaveSpeed`, `float linearDamping`, `float pitchSpeed`, `float yawSpeed`
- **Public Methods:** `ToggleMode()`

### `Scripts\ThirdPersonMapCameraController.cs`
- **Type:** `ThirdPersonMapCameraController` : `MonoBehaviour`
- **State/Fields:** `Transform target`, `float defaultDistance`, `float defaultHeight`, `float followSmoothTime`, `float rotationSmoothSpeed`, `float minDistance`, `float maxDistance`, `float zoomSensitivity`, `float orbitSensitivity`, `bool autoAlignWithPlayerHeading`
- **Public Methods:** `ResetToNorth()`

### `Scripts\TwoWordsApiKeys.cs`
- **Type:** `TwoWordsApiKeys` : `ScriptableObject`
- **State/Fields:** `string googleCloudApiKey`, `string cartoBasemapsApiKey`, `string backendServerUrl`

### `Scripts\UnderwaterVisualTransition.cs`
- **Type:** `UnderwaterVisualTransition` : `MonoBehaviour`
- **State/Fields:** `float waterLevelY`, `Camera targetCamera`, `Color underwaterFogColor`, `float underwaterFogDensity`, `Color underwaterAmbientColor`, `float transitionSpeed`

### `Scripts\UnitySubmergedWorldParity.cs`
- **Type:** `UnitySubmergedWorldParity` : `MonoBehaviour`
- **State/Fields:** `float waterLevelY`, `float streetLevelY`, `float seabedLevelY`, `Color waterTint`, `Color buildingColor`, `Color seabedColor`
- **Public Methods:** `BuildSubmergedParityWorld()`

### `Scripts\ViewModeManager.cs`
- **Type:** `MapViewMode`
- **Type:** `ViewModeManager` : `MonoBehaviour`
- **State/Fields:** `MapViewMode activeMode`
- **Public Methods:** `ToggleMode()`, `EnableLiveViewMode()`, `EnableThirdPersonMode()`

### `Scripts\WorldSpriteObjectManager.cs`
- **Type:** `WorldObjectType`
- **Type:** `WorldObjectConfig`
- **Type:** `WorldSpriteObjectManager` : `MonoBehaviour`
- **Type:** `WorldObjectEntity` : `MonoBehaviour`
- **State/Fields:** `string id`, `string name`, `WorldObjectType objectType`, `double latitude`, `double longitude`, `float altitude`, `int rewardXp`, `int doubloons`, `int hullHp`, `int maxHullHp`, `Color objectColor`, `string description`
- **Public Methods:** `InitializeWorldObjects()`, `SpawnWorldObjectEntity()`, `ClearWorldObjects()`, `Initialize()`, `TriggerInteraction()`

### `Scripts\AR\ARModeTransitionManager.cs`
- **Type:** `ARModeTransitionManager` : `MonoBehaviour`
- **State/Fields:** `bool IsInFirstPersonAR`, `string ActiveLandId`
- **Public Methods:** `EnterFirstPersonAR()`, `ExitToWorldMap()`

### `Scripts\AR\LandZoneTrigger.cs`
- **Type:** `LandZoneTrigger` : `MonoBehaviour`
- **State/Fields:** `string landId`

### `Scripts\Editor\GeospatialCreatorSceneSetup.cs`
- **Type:** `GeospatialCreatorSceneSetup`

### `Scripts\Editor\UnityAgentBridge.cs`
- **Type:** `UnityAgentBridge`

### `Scripts\Editor\VibeDevSetupTools.cs`
- **Type:** `VibeDevSetupTools`

### `Scripts\StreetView\StreetViewPanoramaFetcher.cs`
- **Type:** `StreetViewPanoramaFetcher` : `MonoBehaviour`
- **Public Methods:** `FetchStreetView()`

### `Scripts\Vibe\VibeGPSLocationProvider.cs`
- **Type:** `VibeGPSLocationProvider` : `MonoBehaviour`
- **State/Fields:** `float latitude`, `float longitude`, `bool isLocationReady`

### `Scripts\Vibe\VibeViewModeManager.cs`
- **Type:** `VibeViewModeManager` : `MonoBehaviour`
- **Public Methods:** `SetOverheadMapView()`, `SetARLiveView()`, `SetStreetViewMode()`

### `Systems\Save\SaveSystem.cs`
- **Type:** `SaveSystem`
- **Type:** `PlayerData`
- **State/Fields:** `int score`, `int level`, `Vector3 position`

### `UI\HUD\UIManager.cs`
- **Type:** `UIManager` : `MonoBehaviour`
- **Public Methods:** `UpdateScore()`

## 5. Python Backend, Bridge & Automation Scripts

## 6. High-Level Directory Map
- **Assets/**
  - `PROJECT_SOUL.md`
  - `extract_project_soul.py`
  - **AddressableAssetsData/**
    - **AssetGroupTemplates/**
    - **AssetGroups/**
      - **Schemas/**
    - **DataBuilders/**
  - **CesiumSettings/**
    - **Resources/**
      - **CesiumIonServers/**
  - **CompositionLayers/**
  - **Core/**
    - **Events/**
    - **Managers/**
      - `GameManager.cs`
  - **Editor/**
    - `WorldPlaceholderSpawner.cs`
  - **Gameplay/**
    - **Enemies/**
      - `EnemyAI.cs`
      - **States/**
        - `ChaseState.cs`
        - `IEnemyState.cs`
        - `PatrolState.cs`
    - **Player/**
      - `PlayerController.cs`
    - **Weapons/**
  - **HDRPDefaultResources/**
  - **LevelPlay/**
    - **Editor/**
      - `LevelPlayVersions.json`
    - **Resources/**
    - **Resources_moved/**
  - **Push Notifications/**
    - **Editor/**
      - **Android/**
  - **Resources/**
    - `BillingMode.json`
  - **Scripts/**
    - `ARLiveViewManager.cs`
    - `ARWaypointMarker.cs`
    - `AudioManager.cs`
    - `BackendNetworkManager.cs`
    - `BrainSyncEditorWindow.cs`
    - `DynamicWorldLighting.cs`
    - `FloatingTextManager.cs`
    - `GPSLocationProvider.cs`
    - `GPSRouteRenderer.cs`
    - `GeoCoordinateUtils.cs`
    - `GeoLocationAnchor.cs`
    - `GeofenceManager.cs`
    - `GeospatialLiveViewManager.cs`
    - `GeospatialStatusHUD.cs`
    - `Google3DTilesMapController.cs`
    - `LiveViewNavigationChevrons.cs`
    - `LocationItemSpawner.cs`
    - `MapHUDController.cs`
    - `MapPOIController.cs`
    - `MapTileManager.cs`
    - `PlaceSearchController.cs`
    - `PlayerAvatarController.cs`
    - `ProceduralSpriteGenerator.cs`
    - `RadarMinimapOverlay.cs`
    - `SpatialSpacingManager.cs`
    - `Submerged6DOFMode.cs`
    - `ThirdPersonMapCameraController.cs`
    - `TwoWordsApiKeys.cs`
    - `UnderwaterVisualTransition.cs`
    - `UnitySubmergedWorldParity.cs`
    - `ViewModeManager.cs`
    - `WorldSpriteObjectManager.cs`
    - **AR/**
      - `ARModeTransitionManager.cs`
      - `LandZoneTrigger.cs`
    - **Editor/**
      - `GeospatialCreatorSceneSetup.cs`
      - `UnityAgentBridge.cs`
      - `VibeDevSetupTools.cs`
    - **StreetView/**
      - `StreetViewPanoramaFetcher.cs`
    - **Vibe/**
      - `VibeGPSLocationProvider.cs`
      - `VibeViewModeManager.cs`
  - **Shaders/**
  - **Systems/**
    - **Audio/**
    - **Input/**
    - **Save/**
      - `SaveSystem.cs`
  - **UI/**
    - **HUD/**
      - `UIManager.cs`
    - **Menus/**
  - **XR/**
    - **Loaders/**
    - **Resources/**
    - **Settings/**
    - **Settings 1/**
    - **UserSimulationSettings/**
      - **Resources/**
  - **XR 1/**
  - **XRI/**
    - **Settings/**
      - **Resources/**