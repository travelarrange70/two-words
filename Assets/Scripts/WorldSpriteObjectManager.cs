using System;
using System.Collections.Generic;
using UnityEngine;
using TwoWords.Location;

namespace TwoWords.Gameplay
{
    public enum WorldObjectType
    {
        PirateShip,
        TreasureChest,
        EnergyRelic,
        SeaBuoy,
        NavalMine,
        MedicalPost,
        RepairDock
    }

    [System.Serializable]
    public class WorldObjectConfig
    {
        public string id;
        public string name;
        public WorldObjectType objectType;
        public double latitude;
        public double longitude;
        public float altitude;
        public int rewardXp = 100;
        public int doubloons = 50;
        public int hullHp = 100;
        public int maxHullHp = 100;
        public Color objectColor = Color.yellow;
        public string description;
        public Sprite customSprite;
    }

    /// <summary>
    /// Spawns, renders, and animates interactive 2D billboarding sprites and 3D world objects 
    /// across the GPS cartography world map (Pirate Vessels, Sunken Loot, Floating Mines, Repair Docks).
    /// </summary>
    public class WorldSpriteObjectManager : MonoBehaviour
    {
        public static WorldSpriteObjectManager Instance { get; private set; }

        [Header("World Objects Data")]
        public List<WorldObjectConfig> predefinedObjects = new List<WorldObjectConfig>();

        [Header("Spawn Controls")]
        public bool spawnProceduralAroundPlayer = true;
        public int proceduralCount = 12;
        public float spawnRadiusMeters = 350f;

        [Header("Interaction Radius")]
        public float interactionRadius = 25f;

        private readonly List<GameObject> _instantiatedWorldObjects = new List<GameObject>();
        private Camera _mainCamera;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        private void Start()
        {
            _mainCamera = Camera.main;

            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated += OnFirstLocationFix;
            }
        }

        private void OnDestroy()
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= OnFirstLocationFix;
            }
        }

        private void OnFirstLocationFix(Vector3 pos, double lat, double lon)
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= OnFirstLocationFix;
            }

            InitializeWorldObjects(lat, lon);
        }

        public void InitializeWorldObjects(double centerLat, double centerLon)
        {
            ClearWorldObjects();

            // 1. Initialize Default Themed Encounters if list is empty
            if (predefinedObjects == null || predefinedObjects.Count == 0)
            {
                PopulateDefaultEncounterData(centerLat, centerLon);
            }

            // 2. Spawn Predefined World Objects
            foreach (var cfg in predefinedObjects)
            {
                SpawnWorldObjectEntity(cfg);
            }

            // 3. Procedural Random Spawns around player's real coordinates
            if (spawnProceduralAroundPlayer)
            {
                SpawnProceduralObjects(centerLat, centerLon);
            }
        }

        private void PopulateDefaultEncounterData(double lat, double lon)
        {
            predefinedObjects = new List<WorldObjectConfig>
            {
                new WorldObjectConfig
                {
                    id = "ship_black_flag_1",
                    name = "Crimson Corsair Sloop",
                    objectType = WorldObjectType.PirateShip,
                    latitude = lat + 0.0012,
                    longitude = lon + 0.0015,
                    rewardXp = 250,
                    doubloons = 120,
                    hullHp = 100,
                    maxHullHp = 100,
                    objectColor = new Color(0.9f, 0.2f, 0.2f),
                    description = "Rogue pirate sloop patrolling local territorial waters."
                },
                new WorldObjectConfig
                {
                    id = "chest_sunken_gold_1",
                    name = "Sunken Spanish Chest",
                    objectType = WorldObjectType.TreasureChest,
                    latitude = lat - 0.0008,
                    longitude = lon + 0.0011,
                    rewardXp = 150,
                    doubloons = 200,
                    objectColor = new Color(1f, 0.85f, 0.2f),
                    description = "Gilded treasure chest overflowing with gold doubloons."
                },
                new WorldObjectConfig
                {
                    id = "repair_drydock_1",
                    name = "Harbor Shipwright & Medical Post",
                    objectType = WorldObjectType.RepairDock,
                    latitude = lat + 0.0006,
                    longitude = lon - 0.0013,
                    rewardXp = 80,
                    doubloons = 0,
                    objectColor = new Color(0.1f, 0.8f, 0.4f),
                    description = "Neutral maritime haven offering hull repairs and medical treatment."
                },
                new WorldObjectConfig
                {
                    id = "mine_explosive_1",
                    name = "Naval Spike Mine",
                    objectType = WorldObjectType.NavalMine,
                    latitude = lat - 0.0015,
                    longitude = lon - 0.0009,
                    rewardXp = 50,
                    doubloons = 30,
                    objectColor = new Color(1f, 0.4f, 0.1f),
                    description = "Floating explosive mine that detonates on close contact."
                }
            };
        }

        private void SpawnProceduralObjects(double lat, double lon)
        {
            for (int i = 0; i < proceduralCount; i++)
            {
                float angle = UnityEngine.Random.Range(0f, 360f) * Mathf.Deg2Rad;
                float dist = UnityEngine.Random.Range(40f, spawnRadiusMeters);

                // Offset GPS coordinates (approx 111,320m per lat degree)
                double dLat = (dist * Mathf.Cos(angle)) / 111320.0;
                double dLon = (dist * Mathf.Sin(angle)) / (111320.0 * Math.Cos(lat * Math.PI / 180.0));

                WorldObjectType randomType = (WorldObjectType)UnityEngine.Random.Range(0, 5);

                var cfg = new WorldObjectConfig
                {
                    id = $"proc_obj_{i}_{DateTime.UtcNow.Ticks}",
                    name = GetProceduralName(randomType, i + 1),
                    objectType = randomType,
                    latitude = lat + dLat,
                    longitude = lon + dLon,
                    rewardXp = UnityEngine.Random.Range(75, 200),
                    doubloons = UnityEngine.Random.Range(25, 150),
                    hullHp = 100,
                    maxHullHp = 100,
                    objectColor = GetTypeColor(randomType),
                    description = $"Procedural maritime entity spawned in Oakland Sector {i + 1}."
                };

                SpawnWorldObjectEntity(cfg);
            }
        }

        private string GetProceduralName(WorldObjectType type, int index)
        {
            switch (type)
            {
                case WorldObjectType.PirateShip: return $"Corsair Skiff #{index}";
                case WorldObjectType.TreasureChest: return $"Submerged Chest #{index}";
                case WorldObjectType.EnergyRelic: return $"Aether Dynamo Relic #{index}";
                case WorldObjectType.SeaBuoy: return $"Navigation Beacon #{index}";
                case WorldObjectType.NavalMine: return $"Drifting Depth Mine #{index}";
                case WorldObjectType.MedicalPost: return $"Field Clinic #{index}";
                case WorldObjectType.RepairDock: return $"Harbor Slipway #{index}";
                default: return $"Mystery Object #{index}";
            }
        }

        private Color GetTypeColor(WorldObjectType type)
        {
            switch (type)
            {
                case WorldObjectType.PirateShip: return new Color(1f, 0.25f, 0.25f);
                case WorldObjectType.TreasureChest: return new Color(1f, 0.84f, 0f);
                case WorldObjectType.EnergyRelic: return new Color(0f, 0.95f, 1f);
                case WorldObjectType.SeaBuoy: return new Color(0.3f, 0.6f, 1f);
                case WorldObjectType.NavalMine: return new Color(1f, 0.35f, 0.1f);
                case WorldObjectType.MedicalPost: return new Color(0.2f, 1f, 0.6f);
                case WorldObjectType.RepairDock: return new Color(0.1f, 0.8f, 0.4f);
                default: return Color.white;
            }
        }

        public GameObject SpawnWorldObjectEntity(WorldObjectConfig cfg)
        {
            if (GPSLocationProvider.Instance == null) return null;

            Vector3 worldPos = GeoCoordinateUtils.GPSToUnityPosition(
                cfg.latitude, cfg.longitude, cfg.altitude,
                GPSLocationProvider.Instance.originLatitude,
                GPSLocationProvider.Instance.originLongitude,
                GPSLocationProvider.Instance.originAltitude);

            GameObject root = new GameObject($"WorldObject_{cfg.name}");
            root.transform.SetParent(transform);
            root.transform.position = worldPos;

            // 1. Procedural 2D Billboarding Sprite Quad with Animated World Sprite
            GameObject spriteQuad = GameObject.CreatePrimitive(PrimitiveType.Quad);
            spriteQuad.name = "BillboardSprite";
            spriteQuad.transform.SetParent(root.transform);
            spriteQuad.transform.localPosition = new Vector3(0, 1.8f, 0);
            spriteQuad.transform.localScale = new Vector3(2.5f, 2.5f, 2.5f);

            // Remove mesh collider from quad to prevent physics blockage
            Collider quadCol = spriteQuad.GetComponent<Collider>();
            if (quadCol != null) Destroy(quadCol);

            // Generate customized procedural 2D sprite texture
            Sprite procSprite = cfg.customSprite != null 
                ? cfg.customSprite 
                : ProceduralSpriteGenerator.CreateProceduralSprite(cfg.objectType);

            Material spriteMat = new Material(Shader.Find("Sprites/Default") ?? Shader.Find("Universal Render Pipeline/Unlit"));
            if (procSprite != null && procSprite.texture != null)
            {
                spriteMat.mainTexture = procSprite.texture;
            }
            spriteMat.color = Color.white;
            spriteQuad.GetComponent<MeshRenderer>().material = spriteMat;

            // Add dynamic procedural animation (pulse, sway, breathe)
            spriteQuad.AddComponent<AnimatedWorldSprite>();

            // 2. Base 3D Anchor (Vessel Hull, Chest Base, or Floating Buoy)
            GameObject baseVisual = Create3DBaseVisual(cfg.objectType, cfg.objectColor);
            baseVisual.transform.SetParent(root.transform);
            baseVisual.transform.localPosition = Vector3.zero;

            // 3. Floating Interactive Controller
            WorldObjectEntity entity = root.AddComponent<WorldObjectEntity>();
            entity.Initialize(cfg);

            // 4. Trigger Sphere
            SphereCollider sphere = root.AddComponent<SphereCollider>();
            sphere.isTrigger = true;
            sphere.radius = interactionRadius;

            _instantiatedWorldObjects.Add(root);
            return root;
        }

        private GameObject Create3DBaseVisual(WorldObjectType type, Color color)
        {
            GameObject visual = new GameObject("BaseCompositeMesh");

            switch (type)
            {
                case WorldObjectType.PirateShip:
                    // 1. Hull
                    GameObject hull = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    hull.transform.SetParent(visual.transform);
                    hull.transform.localPosition = new Vector3(0, 0, 0);
                    hull.transform.localScale = new Vector3(1.6f, 0.8f, 3.6f);
                    RemoveCollider(hull);

                    // 2. Bowsprit / Bow Nose
                    GameObject bow = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    bow.transform.SetParent(visual.transform);
                    bow.transform.localPosition = new Vector3(0, 0.2f, 2.0f);
                    bow.transform.localRotation = Quaternion.Euler(60f, 0, 0);
                    bow.transform.localScale = new Vector3(0.3f, 0.8f, 0.3f);
                    RemoveCollider(bow);

                    // 3. Deck Mast
                    GameObject mast = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    mast.transform.SetParent(visual.transform);
                    mast.transform.localPosition = new Vector3(0, 1.4f, 0);
                    mast.transform.localScale = new Vector3(0.2f, 1.4f, 0.2f);
                    RemoveCollider(mast);
                    break;

                case WorldObjectType.TreasureChest:
                    // Chest Base
                    GameObject box = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    box.transform.SetParent(visual.transform);
                    box.transform.localPosition = Vector3.zero;
                    box.transform.localScale = new Vector3(1.4f, 0.7f, 1.0f);
                    RemoveCollider(box);

                    // Curved Lid
                    GameObject lid = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    lid.transform.SetParent(visual.transform);
                    lid.transform.localPosition = new Vector3(0, 0.4f, 0);
                    lid.transform.localRotation = Quaternion.Euler(0, 0, 90f);
                    lid.transform.localScale = new Vector3(1.0f, 0.7f, 1.0f);
                    RemoveCollider(lid);
                    break;

                case WorldObjectType.NavalMine:
                    // Central mine body
                    GameObject mineBody = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    mineBody.transform.SetParent(visual.transform);
                    mineBody.transform.localPosition = Vector3.zero;
                    mineBody.transform.localScale = new Vector3(1.2f, 1.2f, 1.2f);
                    RemoveCollider(mineBody);

                    // Cross contact spikes
                    for (int i = 0; i < 3; i++)
                    {
                        GameObject spike = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                        spike.transform.SetParent(visual.transform);
                        spike.transform.localPosition = Vector3.zero;
                        spike.transform.localRotation = Quaternion.Euler(i == 0 ? 90 : 0, i == 1 ? 90 : 0, i == 2 ? 90 : 0);
                        spike.transform.localScale = new Vector3(0.2f, 1.2f, 0.2f);
                        RemoveCollider(spike);
                    }
                    break;

                case WorldObjectType.RepairDock:
                case WorldObjectType.MedicalPost:
                    // Pier platform
                    GameObject pier = GameObject.CreatePrimitive(PrimitiveType.Cube);
                    pier.transform.SetParent(visual.transform);
                    pier.transform.localPosition = new Vector3(0, -0.2f, 0);
                    pier.transform.localScale = new Vector3(3.2f, 0.3f, 3.2f);
                    RemoveCollider(pier);

                    // Lantern / cross beacon
                    GameObject beacon = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    beacon.transform.SetParent(visual.transform);
                    beacon.transform.localPosition = new Vector3(0, 1.0f, 0);
                    beacon.transform.localScale = new Vector3(0.3f, 1.0f, 0.3f);
                    RemoveCollider(beacon);
                    break;

                default:
                    GameObject buoy = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    buoy.transform.SetParent(visual.transform);
                    buoy.transform.localPosition = Vector3.zero;
                    buoy.transform.localScale = new Vector3(1.0f, 0.8f, 1.0f);
                    RemoveCollider(buoy);
                    break;
            }

            Material mat = new Material(Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard"));
            mat.color = color;

            foreach (var renderer in visual.GetComponentsInChildren<MeshRenderer>())
            {
                renderer.material = mat;
            }

            return visual;
        }

        private static void RemoveCollider(GameObject obj)
        {
            Collider col = obj.GetComponent<Collider>();
            if (col != null) Destroy(col);
        }

        public void ClearWorldObjects()
        {
            foreach (var obj in _instantiatedWorldObjects)
            {
                if (obj != null) Destroy(obj);
            }
            _instantiatedWorldObjects.Clear();
        }
    }

    /// <summary>
    /// Attached to each spawned World Object in Unity.
    /// Handles 2D billboarding toward camera, bobbing water physics, and click/proximity interactions.
    /// </summary>
    public class WorldObjectEntity : MonoBehaviour
    {
        public WorldObjectConfig Config { get; private set; }

        public float rotationSpeed = 35f;
        public float bobHeight = 0.35f;
        public float bobFrequency = 1.8f;

        private Vector3 _originPos;
        private Camera _cam;
        private Transform _spriteTransform;
        private bool _isInteracted = false;

        public void Initialize(WorldObjectConfig cfg)
        {
            Config = cfg;
        }

        private void Start()
        {
            _originPos = transform.position;
            _cam = Camera.main;

            Transform quad = transform.Find("BillboardSprite");
            if (quad != null) _spriteTransform = quad;
        }

        private void Update()
        {
            if (_cam == null) _cam = Camera.main;

            // 1. Bobbing Water Floating Animation
            float yOffset = Mathf.Sin(Time.time * bobFrequency) * bobHeight;
            transform.position = new Vector3(_originPos.x, _originPos.y + yOffset, _originPos.z);

            // 2. Slow base yaw rotation for 3D ships and buoys
            transform.Rotate(Vector3.up, rotationSpeed * Time.deltaTime, Space.World);

            // 3. Billboard 2D Sprite quad directly toward player's camera
            if (_spriteTransform != null && _cam != null)
            {
                _spriteTransform.rotation = Quaternion.LookRotation(_spriteTransform.position - _cam.transform.position);
            }

            // 4. Proximity Check with Player Avatar
            if (!_isInteracted && GPSLocationProvider.Instance != null && GPSLocationProvider.Instance.isLocationReady)
            {
                Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
                float dist = Vector3.Distance(transform.position, playerPos);

                if (dist <= 8.0f) // Close encounter radius
                {
                    TriggerInteraction();
                }
            }
        }

        public void TriggerInteraction()
        {
            if (_isInteracted) return;
            _isInteracted = true;

            Debug.Log($"<color=#FFD700>[WorldObject] Interacted with: {Config.name} ({Config.objectType})</color>");

            // 1. Notify GameManager for XP & Score
            if (GameManager.Instance != null)
            {
                GameManager.Instance.AddScore(Config.rewardXp);
                GameManager.Instance.CollectItem(Config.name, Config.doubloons);
            }

            // 2. Audio Chime & Specialized Sound Effects
            if (TwoWords.Audio.AudioManager.Instance != null)
            {
                if (Config.objectType == WorldObjectType.NavalMine)
                {
                    TwoWords.Audio.AudioManager.Instance.PlayCannonBlast();
                }
                else if (Config.objectType == WorldObjectType.RepairDock || Config.objectType == WorldObjectType.MedicalPost)
                {
                    TwoWords.Audio.AudioManager.Instance.PlayRepairHammer();
                }
                else
                {
                    TwoWords.Audio.AudioManager.Instance.PlayChime(Config.objectType == WorldObjectType.PirateShip ? 320f : 580f);
                }
            }

            // 3. Visual Floating Text
            if (TwoWords.UI.FloatingTextManager.Instance != null)
            {
                TwoWords.UI.FloatingTextManager.Instance.SpawnPopup(
                    transform.position + Vector3.up * 2.5f,
                    $"{Config.name}\n+{Config.rewardXp} XP  +{Config.doubloons} 💰",
                    Config.objectColor);
            }

            // If it's a naval mine, explode and remove; if it's a ship/dock, set interaction cooldown
            if (Config.objectType == WorldObjectType.NavalMine || Config.objectType == WorldObjectType.TreasureChest)
            {
                Destroy(gameObject, 0.8f);
            }
        }

        private void OnMouseDown()
        {
            TriggerInteraction();
        }
    }
}
