using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using TwoWords.Gameplay;
using UnityEngine;
using UnityEngine.Networking;

namespace TwoWords.Network
{
    [System.Serializable]
    public class PlayerUpdatePayload
    {
        public string playerId;
        public double lat;
        public double lng;
        public float altitude;
        public float heading;
        public int score;
        public int level;
        public int doubloons;
        public string mode;
    }

    [System.Serializable]
    public class GpsLockResponse
    {
        public bool success;
        public double lat;
        public double lon;
        public float altitude;
    }

    [System.Serializable]
    public class FleetEventDto
    {
        public string id;
        public string kind;
        public string title;
        public double lat;
        public double lng;
        public float altitude;
        public int hp;
        public int maxHp;
        public int reward;
        public float radiusMeters;
    }

    [System.Serializable]
    public class FleetEventListResponse
    {
        public bool success;
        public int count;
        public List<FleetEventDto> events;
    }

    /// <summary>
    /// Connects Unity to the local TwoWords Backend Server (http://localhost:3001).
    /// Periodically syncs live GPS position, score, level, and fetches server fleet events.
    /// </summary>
    public class BackendNetworkManager : MonoBehaviour
    {
        public static BackendNetworkManager Instance { get; private set; }

        [Header("Server Configuration")]
        public string serverUrl = "http://localhost:3001";
        public float syncIntervalSeconds = 2.0f;
        public string playerId = "Unity_Player_1";

        [Header("Connection Status")]
        public bool isConnected = false;

        private float _lastSyncTime = 0f;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);

            // Auto-load server URL from TwoWordsApiKeys config asset
            TwoWordsApiKeys keys = TwoWordsApiKeys.Load();
            if (keys != null && !string.IsNullOrEmpty(keys.backendServerUrl))
            {
                serverUrl = keys.backendServerUrl;
                Debug.Log($"<color=#00FF99>[BackendNetworkManager] Server URL loaded from config: {serverUrl}</color>");
            }
        }

        private void Start()
        {
            StartCoroutine(CheckServerHealthCoroutine());
            StartCoroutine(FetchGpsLockCoroutine());
            StartCoroutine(FetchServerPOIsCoroutine());
        }

        /// <summary>
        /// Maps fleet world events to map POIs. Skips events without a title so the
        /// map never spawns nameless markers.
        /// </summary>
        public static List<POIData> MapFleetEventsToPOIs(List<FleetEventDto> events)
        {
            var pois = new List<POIData>();
            if (events == null) return pois;

            int fallback = 0;
            foreach (var ev in events)
            {
                if (ev == null || string.IsNullOrEmpty(ev.title)) continue;
                fallback++;
                pois.Add(new POIData
                {
                    id = string.IsNullOrEmpty(ev.id) ? $"evt_{fallback}" : ev.id,
                    title = ev.title,
                    category = string.IsNullOrEmpty(ev.kind) ? "World Event" : ev.kind,
                    latitude = ev.lat,
                    longitude = ev.lng,
                    altitude = ev.altitude
                });
            }
            return pois;
        }

        private void Update()
        {
            if (Time.time - _lastSyncTime > syncIntervalSeconds)
            {
                _lastSyncTime = Time.time;
                if (GPSLocationProvider.Instance != null && GPSLocationProvider.Instance.isLocationReady)
                {
                    StartCoroutine(SendLocationUpdateCoroutine());
                }
            }
        }

        private IEnumerator CheckServerHealthCoroutine()
        {
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/fleet/events"))
            {
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    isConnected = true;
                    Debug.Log($"<color=#00FF99>[BackendNetworkManager] Connected to TwoWords Server at {serverUrl}</color>");
                }
                else
                {
                    isConnected = false;
                    Debug.LogWarning($"[BackendNetworkManager] Backend server not reachable at {serverUrl}: {req.error}");
                }
            }
        }

        private IEnumerator FetchGpsLockCoroutine()
        {
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/gps/lock"))
            {
                yield return req.SendWebRequest();
                if (req.result == UnityWebRequest.Result.Success)
                {
                    try
                    {
                        GpsLockResponse lockResp = JsonUtility.FromJson<GpsLockResponse>(req.downloadHandler.text);
                        if (lockResp != null && lockResp.success && GeoLocationAnchor.Instance != null)
                        {
                            GeoLocationAnchor.Instance.LockAnchor(lockResp.lat, lockResp.lon, lockResp.altitude);
                        }
                    }
                    catch (Exception ex)
                    {
                        Debug.LogWarning($"[BackendNetworkManager] Error parsing GPS lock response: {ex.Message}");
                    }
                }
            }
        }

        private IEnumerator FetchServerPOIsCoroutine()
        {
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/fleet/events"))
            {
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    string json = req.downloadHandler.text;
                    try
                    {
                        FleetEventListResponse response = JsonUtility.FromJson<FleetEventListResponse>(json);
                        if (response != null && MapPOIController.Instance != null)
                        {
                            // The events endpoint returns world events with lat/lng; map
                            // them to POIData (latitude/longitude) instead of assigning
                            // the raw list, which would place every POI at (0,0).
                            List<POIData> pois = MapFleetEventsToPOIs(response.events);
                            MapPOIController.Instance.predefinedPOIs = pois;
                            MapPOIController.Instance.SpawnAllPOIsInWorld();
                            Debug.Log($"[BackendNetworkManager] Synced {pois.Count} POIs from backend.");
                        }
                    }
                    catch (Exception ex)
                    {
                        Debug.LogWarning($"[BackendNetworkManager] Error parsing POI response: {ex.Message}");
                    }
                }
            }
        }

        private IEnumerator SendLocationUpdateCoroutine()
        {
            string modeStr = ViewModeManager.Instance != null && ViewModeManager.Instance.activeMode == MapViewMode.LiveView_AR
                ? "LiveView_AR"
                : "ThirdPerson_GameView";

            int currentScore = GameManager.Instance != null ? GameManager.Instance.playerScore : 0;
            int currentLevel = GameManager.Instance != null ? GameManager.Instance.playerLevel : 1;

            // NOTE: habitStreakDays / shipFuel / legoBricks / idleNauticalMiles are not
            // tracked by GameManager and are not read by the server, so they are omitted
            // from the Unity->server update payload instead of sending zero placeholders.
            PlayerUpdatePayload payload = new PlayerUpdatePayload
            {
                playerId = playerId,
                lat = GPSLocationProvider.Instance.currentLatitude,
                lng = GPSLocationProvider.Instance.currentLongitude,
                altitude = GPSLocationProvider.Instance.currentAltitude,
                heading = GPSLocationProvider.Instance.currentHeading,
                score = currentScore,
                level = currentLevel,
                doubloons = currentScore,
                mode = modeStr
            };

            string json = JsonUtility.ToJson(payload);

            using (UnityWebRequest req = new UnityWebRequest($"{serverUrl}/api/fleet/sync", "POST"))
            {
                byte[] bodyRaw = Encoding.UTF8.GetBytes(json);
                req.uploadHandler = new UploadHandlerRaw(bodyRaw);
                req.downloadHandler = new DownloadHandlerBuffer();
                req.SetRequestHeader("Content-Type", "application/json");

                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    isConnected = true;
                }
                else
                {
                    isConnected = false;
                }
            }
        }
    }
}