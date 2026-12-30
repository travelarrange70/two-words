using System.Collections.Generic;
using TwoWords.AR;
using TwoWords.Location;
using UnityEngine;

namespace TwoWords.Gameplay
{
    [System.Serializable]
    public struct POIData
    {
        public string id;
        public string title;
        public string category; // e.g. "Gym", "Restaurant", "Landmark"
        public double latitude;
        public double longitude;
        public float altitude;
    }

    /// <summary>
    /// Spawns and manages 3D interactive POIs (Points of Interest / Pokémon Gyms / Landmarks)
    /// in the 3D Map and syncs them with the Live View navigation system.
    /// </summary>
    public class MapPOIController : MonoBehaviour
    {
        public static MapPOIController Instance { get; private set; }

        [Header("POI Marker Prefab")]
        public GameObject poiPrefab;

        [Header("Sample POIs for Testing")]
        public List<POIData> predefinedPOIs = new List<POIData>()
        {
            new POIData { id = "1", title = "City Plaza Landmark", category = "Landmark", latitude = 37.7758, longitude = -122.4182, altitude = 0f },
            new POIData { id = "2", title = "Coffee Shop Hub", category = "Cafe", latitude = 37.7735, longitude = -122.4210, altitude = 0f },
            new POIData { id = "3", title = "Central Station", category = "Transit", latitude = 37.7770, longitude = -122.4160, altitude = 0f }
        };

        private readonly List<GameObject> _spawnedPOIs = new List<GameObject>();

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
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated += HandleLocationInitialized;
            }
        }

        private void OnDestroy()
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= HandleLocationInitialized;
            }
        }

        private void HandleLocationInitialized(Vector3 pos, double lat, double lon)
        {
            // Unsubscribe so we only spawn once on first GPS fix
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= HandleLocationInitialized;
            }

            SpawnAllPOIsInWorld();
        }

        public void SpawnAllPOIsInWorld()
        {
            ClearSpawnedPOIs();

            if (GPSLocationProvider.Instance == null) return;

            double originLat = GPSLocationProvider.Instance.originLatitude;
            double originLon = GPSLocationProvider.Instance.originLongitude;

            foreach (var poi in predefinedPOIs)
            {
                Vector3 worldPos = GeoCoordinateUtils.GPSToUnityPosition(
                    poi.latitude, poi.longitude, poi.altitude,
                    originLat, originLon);

                GameObject poiObj = poiPrefab != null
                    ? Instantiate(poiPrefab, worldPos, Quaternion.identity, transform)
                    : CreateDefaultPOIGameObject(poi, worldPos);

                poiObj.name = $"POI_{poi.title}";
                _spawnedPOIs.Add(poiObj);
            }
        }

        private GameObject CreateDefaultPOIGameObject(POIData poi, Vector3 worldPos)
        {
            // Default 3D Pin Cylinder + Sphere
            GameObject root = new GameObject($"POI_{poi.title}");
            root.transform.SetParent(transform);
            root.transform.position = worldPos;

            GameObject cylinder = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            cylinder.transform.SetParent(root.transform);
            cylinder.transform.localPosition = new Vector3(0f, 2f, 0f);
            cylinder.transform.localScale = new Vector3(0.6f, 2f, 0.6f);

            GameObject head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            head.transform.SetParent(root.transform);
            head.transform.localPosition = new Vector3(0f, 4.2f, 0f);
            head.transform.localScale = new Vector3(1.8f, 1.8f, 1.8f);

            // Add Click interaction
            SphereCollider sc = root.AddComponent<SphereCollider>();
            sc.center = new Vector3(0f, 3f, 0f);
            sc.radius = 3f;

            POIClickHandler handler = root.AddComponent<POIClickHandler>();
            handler.poiData = poi;

            return root;
        }

        private void ClearSpawnedPOIs()
        {
            foreach (var obj in _spawnedPOIs)
            {
                if (obj != null) Destroy(obj);
            }
            _spawnedPOIs.Clear();
        }

        /// <summary>
        /// Selects a POI and sets it as the active navigation destination in Live View mode.
        /// </summary>
        public void SelectPOIDestination(POIData poi)
        {
            Debug.Log($"[MapPOIController] Selected destination: {poi.title} at ({poi.latitude}, {poi.longitude})");
            if (ARLiveViewManager.Instance != null)
            {
                ARLiveViewManager.Instance.SetNewDestination(poi.title, poi.latitude, poi.longitude);
            }
        }
    }

    public class POIClickHandler : MonoBehaviour
    {
        public POIData poiData;

        private void OnMouseDown()
        {
            if (MapPOIController.Instance != null)
            {
                MapPOIController.Instance.SelectPOIDestination(poiData);
            }
        }
    }
}
