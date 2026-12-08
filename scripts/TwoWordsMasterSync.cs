using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;

namespace TwoWords.Core
{
    /// <summary>
    /// TwoWords Master Synchronizer
    /// Connects Gameplay, GPS/VPS Positioning, POI Loot Spawning, and Network Sync.
    /// </summary>
    public class TwoWordsMasterSync : MonoBehaviour
    {
        public static TwoWordsMasterSync Instance { get; private set; }

        [Header("Backend Connection")]
        [SerializeField] private string serverUrl = "http://localhost:3000";
        [SerializeField] private float syncIntervalSeconds = 2.0f;

        [Header("Player Telemetry")]
        [SerializeField] private string playerId = "player_unity_01";
        [SerializeField] private double latitude = 37.7749;
        [SerializeField] private double longitude = -122.4194;
        [SerializeField] private float heading = 0f;
        [SerializeField] private int playerXP = 0;

        [Header("View Mode")]
        public string activeViewMode = "Sunlit3D"; // NeonCity3D, Sunlit3D, LiveViewAR

        [System.Serializable]
        public class POIData
        {
            public string id;
            public string title;
            public string category;
            public double latitude;
            public double longitude;
        }

        [System.Serializable]
        public class POIListResponse
        {
            public List<POIData> pois;
        }

        public event Action<List<POIData>> OnPOIsUpdated;
        public event Action<int> OnXPUpdated;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        private void Start()
        {
            StartCoroutine(SyncLoop());
            StartCoroutine(FetchPOIs());
        }

        public void AddXP(int amount)
        {
            playerXP += amount;
            OnXPUpdated?.Invoke(playerXP);
            Debug.Log($"[TwoWords] +{amount} XP! Current XP: {playerXP}");
        }

        public void SetGPSPosition(double lat, double lon, float compassHeading)
        {
            latitude = lat;
            longitude = lon;
            heading = compassHeading;
        }

        private IEnumerator SyncLoop()
        {
            while (true)
            {
                yield return new WaitForSeconds(syncIntervalSeconds);
                yield return SendPlayerPosition();
            }
        }

        private IEnumerator SendPlayerPosition()
        {
            string json = $"{{\"id\":\"{playerId}\",\"latitude\":{latitude},\"longitude\":{longitude},\"heading\":{heading},\"mode\":\"{activeViewMode}\"}}";
            using (UnityWebRequest req = UnityWebRequest.Post($"{serverUrl}/api/player/position", json, "application/json"))
            {
                yield return req.SendWebRequest();
                if (req.result == UnityWebRequest.Result.Success)
                {
                    // Successfully synced with server
                }
            }
        }

        private IEnumerator FetchPOIs()
        {
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/pois"))
            {
                yield return req.SendWebRequest();
                if (req.result == UnityWebRequest.Result.Success)
                {
                    string json = "{\"pois\":" + req.downloadHandler.text + "}";
                    var data = JsonUtility.FromJson<POIListResponse>(json);
                    if (data != null && data.pois != null)
                    {
                        OnPOIsUpdated?.Invoke(data.pois);
                    }
                }
            }
        }
    }
}
