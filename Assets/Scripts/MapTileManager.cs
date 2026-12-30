using System;
using System.Collections;
using System.Collections.Generic;
using TwoWords.Location;
using UnityEngine;
using UnityEngine.Networking;

namespace TwoWords.MapRendering
{
    public enum MapProviderType
    {
        CartoDB_DarkMatter,
        CartoDB_Positron,
        CartoDB_Voyager,
        OpenStreetMap_NoKeyNeeded,
        Mapbox_Raster,
        GoogleMaps_StaticRaster
    }

    public class MapTileManager : MonoBehaviour
    {
        public static MapTileManager Instance { get; private set; }

        [Header("Map Provider Settings")]
        public MapProviderType providerType = MapProviderType.CartoDB_DarkMatter;
        [Tooltip("Zoom level (typically 16-18 for street/neighborhood level).")]
        [Range(14, 19)]
        public int zoomLevel = 16;
        [Tooltip("Number of tile rings around player to load (1 = 3x3 grid, 2 = 5x5 grid).")]
        [Range(1, 3)]
        public int tileRadius = 1;

        [Header("CARTO Basemaps API Key")]
        public string cartoApiKey = "cb1_2yc9_1_38ca4d5dc3b5232a89d6a7fb";

        [Header("Mapbox & Google API Credentials (Optional)")]
        public string mapboxAccessToken = "";
        public string mapboxStyleId = "mapbox/streets-v12";
        public string googleMapsApiKey = "";

        [Header("Materials & Rendering")]
        public Material defaultTileMaterial;
        public Material buildingMaterial;
        public bool generateProceduralBuildings = true;

        [Header("Tracking Anchor")]
        public Transform playerTransform;

        // Active loaded tiles dictionary: Key = TileXY, Value = Tile GameObject
        private readonly Dictionary<Vector2Int, GameObject> _activeTiles = new Dictionary<Vector2Int, GameObject>();
        private Vector2Int _currentCenterTile = new Vector2Int(int.MinValue, int.MinValue);
        private bool _isUpdating = false;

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
            if (defaultTileMaterial == null)
            {
                // Fallback unlit / standard shader material
                Shader shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
                defaultTileMaterial = new Material(shader);
            }

            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated += HandleLocationUpdated;
            }
        }

        private void OnDestroy()
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= HandleLocationUpdated;
            }
        }

        private void HandleLocationUpdated(Vector3 unityPos, double lat, double lon)
        {
            Vector2Int playerTile = GeoCoordinateUtils.LatLonToTileXY(lat, lon, zoomLevel);

            if (playerTile != _currentCenterTile && !_isUpdating)
            {
                _currentCenterTile = playerTile;
                StartCoroutine(UpdateTilesCoroutine(playerTile));
            }
        }

        private IEnumerator UpdateTilesCoroutine(Vector2Int centerTile)
        {
            _isUpdating = true;
            HashSet<Vector2Int> requiredTiles = new HashSet<Vector2Int>();

            for (int dx = -tileRadius; dx <= tileRadius; dx++)
            {
                for (int dy = -tileRadius; dy <= tileRadius; dy++)
                {
                    Vector2Int tile = new Vector2Int(centerTile.x + dx, centerTile.y + dy);
                    requiredTiles.Add(tile);

                    if (!_activeTiles.ContainsKey(tile))
                    {
                        CreateAndDownloadTile(tile);
                        yield return new WaitForSeconds(0.05f); // Stagger downloads
                    }
                }
            }

            // Cleanup out-of-range tiles
            List<Vector2Int> toRemove = new List<Vector2Int>();
            foreach (var kvp in _activeTiles)
            {
                if (!requiredTiles.Contains(kvp.Key))
                {
                    toRemove.Add(kvp.Key);
                }
            }

            foreach (var tile in toRemove)
            {
                if (_activeTiles.TryGetValue(tile, out GameObject tileObj))
                {
                    Destroy(tileObj);
                    _activeTiles.Remove(tile);
                }
            }

            _isUpdating = false;
        }

        private void CreateAndDownloadTile(Vector2Int tileXY)
        {
            GameObject tileObj = new GameObject($"Tile_{tileXY.x}_{tileXY.y}");
            tileObj.transform.SetParent(transform);

            // Compute Tile Bounds in GPS and Unity coordinates
            Vector2d nwGps = GeoCoordinateUtils.TileXYToLatLon(tileXY.x, tileXY.y, zoomLevel);
            Vector2d seGps = GeoCoordinateUtils.TileXYToLatLon(tileXY.x + 1, tileXY.y + 1, zoomLevel);

            double originLat = GPSLocationProvider.Instance != null ? GPSLocationProvider.Instance.originLatitude : nwGps.x;
            double originLon = GPSLocationProvider.Instance != null ? GPSLocationProvider.Instance.originLongitude : nwGps.y;

            Vector3 nwPos = GeoCoordinateUtils.GPSToUnityPosition(nwGps.x, nwGps.y, 0f, originLat, originLon);
            Vector3 sePos = GeoCoordinateUtils.GPSToUnityPosition(seGps.x, seGps.y, 0f, originLat, originLon);

            // Build Mesh for Ground Plane
            MeshFilter mf = tileObj.AddComponent<MeshFilter>();
            MeshRenderer mr = tileObj.AddComponent<MeshRenderer>();
            mr.material = new Material(defaultTileMaterial);

            Mesh mesh = new Mesh();
            mesh.name = $"TileMesh_{tileXY.x}_{tileXY.y}";

            Vector3[] vertices = new Vector3[4]
            {
                new Vector3(nwPos.x, 0f, nwPos.z), // NW (top-left)
                new Vector3(sePos.x, 0f, nwPos.z), // NE (top-right)
                new Vector3(nwPos.x, 0f, sePos.z), // SW (bottom-left)
                new Vector3(sePos.x, 0f, sePos.z)  // SE (bottom-right)
            };

            Vector2[] uvs = new Vector2[4]
            {
                new Vector2(0f, 1f),
                new Vector2(1f, 1f),
                new Vector2(0f, 0f),
                new Vector2(1f, 0f)
            };

            int[] triangles = new int[6] { 0, 1, 2, 2, 1, 3 };

            mesh.vertices = vertices;
            mesh.uv = uvs;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            mf.mesh = mesh;
            tileObj.AddComponent<MeshCollider>();

            _activeTiles[tileXY] = tileObj;

            // Start Texture Download
            StartCoroutine(DownloadTileTextureCoroutine(tileXY, mr, nwPos, sePos));
        }

        private IEnumerator DownloadTileTextureCoroutine(Vector2Int tileXY, MeshRenderer renderer, Vector3 nwPos, Vector3 sePos)
        {
            string url = GetTileUrl(tileXY);
            using (UnityWebRequest request = UnityWebRequestTexture.GetTexture(url))
            {
                request.SetRequestHeader("User-Agent", "UnityTwoWordsApp/1.0 (CARTO Basemaps Integration)");

                yield return request.SendWebRequest();

                if (request.result == UnityWebRequest.Result.Success && renderer != null)
                {
                    Texture2D texture = DownloadHandlerTexture.GetContent(request);
                    texture.wrapMode = TextureWrapMode.Clamp;
                    renderer.material.mainTexture = texture;
                }
                else
                {
                    Debug.LogWarning($"[MapTileManager] Failed to load tile {tileXY}: {request.error}");
                }
            }

            if (generateProceduralBuildings)
            {
                GenerateProceduralCityScenery(renderer.gameObject, nwPos, sePos);
            }
        }

        private string GetTileUrl(Vector2Int tileXY)
        {
            string keyParam = !string.IsNullOrEmpty(cartoApiKey) ? $"?api_key={cartoApiKey}" : "";

            switch (providerType)
            {
                case MapProviderType.CartoDB_DarkMatter:
                    return $"https://a.basemaps.cartocdn.com/dark_all/{zoomLevel}/{tileXY.x}/{tileXY.y}@2x.png{keyParam}";

                case MapProviderType.CartoDB_Positron:
                    return $"https://a.basemaps.cartocdn.com/light_all/{zoomLevel}/{tileXY.x}/{tileXY.y}@2x.png{keyParam}";

                case MapProviderType.CartoDB_Voyager:
                    return $"https://a.basemaps.cartocdn.com/rastertiles/voyager/{zoomLevel}/{tileXY.x}/{tileXY.y}@2x.png{keyParam}";

                case MapProviderType.Mapbox_Raster:
                    return $"https://api.mapbox.com/styles/v1/{mapboxStyleId}/tiles/512/{zoomLevel}/{tileXY.x}/{tileXY.y}@2x?access_token={mapboxAccessToken}";

                case MapProviderType.GoogleMaps_StaticRaster:
                    return $"https://maps.googleapis.com/maps/api/staticmap?center={tileXY.y},{tileXY.x}&zoom={zoomLevel}&size=512x512&key={googleMapsApiKey}";

                case MapProviderType.OpenStreetMap_NoKeyNeeded:
                default:
                    return $"https://tile.openstreetmap.org/{zoomLevel}/{tileXY.x}/{tileXY.y}.png";
            }
        }

        private void GenerateProceduralCityScenery(GameObject tileParent, Vector3 nwPos, Vector3 sePos)
        {
            float width = Mathf.Abs(sePos.x - nwPos.x);
            float height = Mathf.Abs(nwPos.z - sePos.z);
            Vector3 center = (nwPos + sePos) * 0.5f;

            System.Random rand = new System.Random(tileParent.name.GetHashCode());
            int buildingCount = rand.Next(5, 9);

            Color[] cyberRooftopGlows = new Color[]
            {
                new Color(0f, 0.9f, 1f, 1f),   // Neon Cyan
                new Color(0.6f, 0.2f, 1f, 1f), // Cyber Violet
                new Color(0f, 1f, 0.6f, 1f),   // Emerald Matrix
                new Color(1f, 0.4f, 0.1f, 1f)  // Sunset Amber
            };

            for (int i = 0; i < buildingCount; i++)
            {
                float bx = (float)(rand.NextDouble() * 0.76 - 0.38) * width;
                float bz = (float)(rand.NextDouble() * 0.76 - 0.38) * height;
                float bWidth = (float)(rand.NextDouble() * 22 + 16);
                float bDepth = (float)(rand.NextDouble() * 22 + 16);
                float bHeight = (float)(rand.NextDouble() * 45 + 15);

                Vector3 buildingPos = new Vector3(center.x + bx, bHeight * 0.5f, center.z + bz);

                // Check geospacing clearance before placing building
                if (!SpatialSpacingManager.IsPositionClear(buildingPos, 10.0f))
                {
                    continue;
                }

                GameObject building = GameObject.CreatePrimitive(PrimitiveType.Cube);
                building.name = $"ProceduralBuilding_{i}";
                building.transform.SetParent(tileParent.transform);
                building.transform.position = buildingPos;
                building.transform.localScale = new Vector3(bWidth, bHeight, bDepth);

                // Register obstacle in spatial manager to avoid overlapping objects
                Bounds bBounds = new Bounds(buildingPos, new Vector3(bWidth, bHeight, bDepth));
                SpatialSpacingManager.RegisterObstacle(bBounds);
                SpatialSpacingManager.ClaimGeospace(buildingPos);

                if (buildingMaterial != null)
                {
                    building.GetComponent<Renderer>().material = buildingMaterial;
                }

                // Add glowing rooftop beacon/antenna or helipad for cyber aesthetics
                GameObject rooftopFeature = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                rooftopFeature.name = $"RooftopBeacon_{i}";
                rooftopFeature.transform.SetParent(building.transform);
                rooftopFeature.transform.localPosition = new Vector3(0, 0.52f, 0);
                rooftopFeature.transform.localScale = new Vector3(0.2f, 0.08f, 0.2f);

                Renderer rRenderer = rooftopFeature.GetComponent<Renderer>();
                if (rRenderer != null)
                {
                    Shader unlitShader = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");
                    Material glowMat = new Material(unlitShader);
                    glowMat.color = cyberRooftopGlows[rand.Next(cyberRooftopGlows.Length)];
                    rRenderer.material = glowMat;
                }
            }
        }
    }
}
