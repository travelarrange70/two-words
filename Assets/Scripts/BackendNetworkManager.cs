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
        public double latitude;
        public double longitude;
        public float altitude;
        public float heading;
        public int score;
        public int level;
        public int doubloons;
        public int habitStreakDays;
        public int shipFuel;
        public int legoBricks;
        public double idleNauticalMiles;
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
    public class POIListResponse
    {
        public bool success;
        public int count;
        public List<POIData> pois;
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
                        POIListResponse response = JsonUtility.FromJson<POIListResponse>(json);
                        if (response != null && response.pois != null && MapPOIController.Instance != null)
                        {
                            MapPOIController.Instance.predefinedPOIs = response.pois;
                            MapPOIController.Instance.SpawnAllPOIsInWorld();
                            Debug.Log($"[BackendNetworkManager] Synced {response.pois.Count} POIs from backend.");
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
            int currentHabitStreakDays = GameManager.Instance != null ? GameManager.Instance.habitStreakDays : 0;
            int currentShipFuel = GameManager.Instance != null ? GameManager.Instance.shipFuel : 100;
            int currentLegoBricks = GameManager.Instance != null ? GameManager.Instance.legoBricks : 50;
            double currentIdleNauticalMiles = GameManager.Instance != null ? GameManager.Instance.idleNauticalMiles : 0.0;

            PlayerUpdatePayload payload = new PlayerUpdatePayload
            {
                playerId = playerId,
                latitude = GPSLocationProvider.Instance.currentLatitude,
                longitude = GPSLocationProvider.Instance.currentLongitude,
                altitude = GPSLocationProvider.Instance.currentAltitude,
                heading = GPSLocationProvider.Instance.currentHeading,
                score = currentScore,
                level = currentLevel,
                doubloons = currentScore,
                habitStreakDays = currentHabitStreakDays,
                shipFuel = currentShipFuel,
                legoBricks = currentLegoBricks,
                idleNauticalMiles = currentIdleNauticalMiles,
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
