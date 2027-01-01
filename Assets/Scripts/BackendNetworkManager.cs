using System;
using System.Collections;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Net.WebSockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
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

    [System.Serializable]
    public class POIListResponse
    {
        public bool success;
        public int count;
        public List<POIData> pois;
    }

    /// <summary>
    /// Connects Unity to the local TwoWords Backend Server (http://localhost:3001).
    /// Keeps a persistent /ws/fleet connection for live fleet events and position
    /// broadcasts, with a REST fallback (/api/player/update, /api/fleet/events) when
    /// the socket is unavailable. Periodically syncs GPS position, score, level,
    /// fetches the GPS lock, and merges server POIs + fleet events onto the map.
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
        public bool isWebSocketConnected = false;

        private float _lastSyncTime = 0f;
        private ClientWebSocket _ws;
        private CancellationTokenSource _wsCts;
        private readonly ConcurrentQueue<string> _incomingWsMessages = new ConcurrentQueue<string>();
        private int _wsReconnectAttempts = 0;

        private List<POIData> _staticPois = new List<POIData>();
        private List<POIData> _fleetPois;

        public event Action<string> OnFleetSocketMessage;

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
            StartCoroutine(FetchFleetEventsCoroutine());
            StartWebSocketLoop();
        }

        private void OnDestroy()
        {
            StopWebSocketLoop();
        }

        private string GetFleetWebSocketUrl()
        {
            string url = serverUrl.TrimEnd('/');
            if (url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                return "wss://" + url.Substring("https://".Length) + "/ws/fleet";
            }
            if (url.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
            {
                return "ws://" + url.Substring("http://".Length) + "/ws/fleet";
            }
            return url + "/ws/fleet";
        }

        private void StartWebSocketLoop()
        {
            StopWebSocketLoop();
            _wsCts = new CancellationTokenSource();
            _ = RunWebSocketLoopAsync(_wsCts.Token);
        }

        private void StopWebSocketLoop()
        {
            if (_wsCts != null)
            {
                _wsCts.Cancel();
                _wsCts.Dispose();
                _wsCts = null;
            }
            if (_ws != null)
            {
                try { _ws.Dispose(); } catch { }
                _ws = null;
            }
            isWebSocketConnected = false;
        }

        private async Task RunWebSocketLoopAsync(CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                _ws = new ClientWebSocket();
                try
                {
                    var uri = new Uri(GetFleetWebSocketUrl());
                    await _ws.ConnectAsync(uri, ct);
                    _wsReconnectAttempts = 0;
                    isWebSocketConnected = true;
                    isConnected = true;

                    double lat = GPSLocationProvider.Instance != null ? GPSLocationProvider.Instance.currentLatitude : 37.804456;
                    double lng = GPSLocationProvider.Instance != null ? GPSLocationProvider.Instance.currentLongitude : -122.271356;
                    string joinJson = $"{{\"type\":\"join\",\"playerId\":\"{playerId}\",\"name\":\"{playerId}\",\"lat\":{lat},\"lng\":{lng},\"platform\":\"unity\"}}";
                    await SendWsTextAsync(joinJson, ct);

                    Task heartbeatTask = RunWsHeartbeatAsync(_ws, ct);
                    await ReceiveWsLoopAsync(_ws, ct);
                    await heartbeatTask;
                }
                catch (OperationCanceledException)
                {
                    break;
                }
                catch (Exception ex)
                {
                    Debug.LogWarning($"[BackendNetworkManager] WS connection error: {ex.Message}");
                }
                finally
                {
                    isWebSocketConnected = false;
                    if (_ws != null)
                    {
                        try { _ws.Dispose(); } catch { }
                        _ws = null;
                    }
                }

                if (ct.IsCancellationRequested) break;
                int delayMs = Math.Min(30000, (int)(1000 * Math.Pow(2, _wsReconnectAttempts)));
                _wsReconnectAttempts++;
                try { await Task.Delay(delayMs, ct); } catch (OperationCanceledException) { break; }
            }
        }

        private async Task RunWsHeartbeatAsync(ClientWebSocket socket, CancellationToken ct)
        {
            while (!ct.IsCancellationRequested && socket.State == WebSocketState.Open)
            {
                try
                {
                    await Task.Delay(15000, ct);
                    if (socket.State == WebSocketState.Open)
                    {
                        await SendWsTextAsync("{\"type\":\"ping\"}", ct);
                    }
                }
                catch (OperationCanceledException) { break; }
                catch { break; }
            }
        }

        private async Task ReceiveWsLoopAsync(ClientWebSocket socket, CancellationToken ct)
        {
            byte[] buffer = new byte[16384];
            StringBuilder sb = new StringBuilder();
            while (!ct.IsCancellationRequested && socket.State == WebSocketState.Open)
            {
                var segment = new ArraySegment<byte>(buffer);
                WebSocketReceiveResult result = await socket.ReceiveAsync(segment, ct);
                if (result.MessageType == WebSocketMessageType.Close)
                {
                    try { await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "closing", ct); } catch { }
                    break;
                }
                sb.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
                if (result.EndOfMessage)
                {
                    _incomingWsMessages.Enqueue(sb.ToString());
                    sb.Clear();
                }
            }
        }

        private async Task SendWsTextAsync(string json, CancellationToken ct = default)
        {
            if (_ws == null || _ws.State != WebSocketState.Open) return;
            byte[] bytes = Encoding.UTF8.GetBytes(json);
            await _ws.SendAsync(new ArraySegment<byte>(bytes), WebSocketMessageType.Text, true, ct);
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
            while (_incomingWsMessages.TryDequeue(out string rawMsg))
            {
                OnFleetSocketMessage?.Invoke(rawMsg);
            }

            if (Time.time - _lastSyncTime > syncIntervalSeconds)
            {
                _lastSyncTime = Time.time;
                if (GPSLocationProvider.Instance != null && GPSLocationProvider.Instance.isLocationReady)
                {
                    if (isWebSocketConnected && _ws != null && _ws.State == WebSocketState.Open)
                    {
                        double lat = GPSLocationProvider.Instance.currentLatitude;
                        double lng = GPSLocationProvider.Instance.currentLongitude;
                        float heading = GPSLocationProvider.Instance.currentHeading;
                        string posJson = $"{{\"type\":\"position\",\"lat\":{lat},\"lng\":{lng},\"heading\":{heading}}}";
                        _ = SendWsTextAsync(posJson, _wsCts != null ? _wsCts.Token : CancellationToken.None);
                    }
                    else
                    {
                        StartCoroutine(SendLocationUpdateCoroutine());
                    }
                }
            }
        }

        private IEnumerator CheckServerHealthCoroutine()
        {
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/status"))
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
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/pois"))
            {
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    try
                    {
                        POIListResponse response = JsonUtility.FromJson<POIListResponse>(req.downloadHandler.text);
                        _staticPois = response != null && response.pois != null ? response.pois : new List<POIData>();
                        ApplyPois();
                    }
                    catch (Exception ex)
                    {
                        Debug.LogWarning($"[BackendNetworkManager] Error parsing POI response: {ex.Message}");
                    }
                }
            }
        }

        private IEnumerator FetchFleetEventsCoroutine()
        {
            using (UnityWebRequest req = UnityWebRequest.Get($"{serverUrl}/api/fleet/events"))
            {
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    try
                    {
                        FleetEventListResponse response = JsonUtility.FromJson<FleetEventListResponse>(req.downloadHandler.text);
                        _fleetPois = MapFleetEventsToPOIs(response != null ? response.events : null);
                        ApplyPois();
                    }
                    catch (Exception ex)
                    {
                        Debug.LogWarning($"[BackendNetworkManager] Error parsing fleet event response: {ex.Message}");
                    }
                }
            }
        }

        /// <summary>
        /// Merges static POIs and fleet events (de-duplicated by id) and re-spawns the map pins.
        /// </summary>
        private void ApplyPois()
        {
            if (MapPOIController.Instance == null) return;

            var merged = new List<POIData>(_staticPois);
            var seen = new HashSet<string>();
            foreach (var poi in merged)
            {
                if (!string.IsNullOrEmpty(poi.id)) seen.Add(poi.id);
            }
            if (_fleetPois != null)
            {
                foreach (var poi in _fleetPois)
                {
                    if (string.IsNullOrEmpty(poi.id) || !seen.Add(poi.id)) continue;
                    merged.Add(poi);
                }
            }

            MapPOIController.Instance.predefinedPOIs = merged;
            MapPOIController.Instance.SpawnAllPOIsInWorld();
            Debug.Log($"[BackendNetworkManager] Synced {merged.Count} POIs from backend.");
        }

        private IEnumerator SendLocationUpdateCoroutine()
        {
            string modeStr = ViewModeManager.Instance != null && ViewModeManager.Instance.activeMode == MapViewMode.LiveView_AR
                ? "LiveView_AR"
                : "ThirdPerson_GameView";

            int currentScore = GameManager.Instance != null ? GameManager.Instance.playerScore : 0;
            int currentLevel = GameManager.Instance != null ? GameManager.Instance.playerLevel : 1;

            PlayerUpdatePayload payload = new PlayerUpdatePayload
            {
                playerId = playerId,
                latitude = GPSLocationProvider.Instance.currentLatitude,
                longitude = GPSLocationProvider.Instance.currentLongitude,
                altitude = GPSLocationProvider.Instance.currentAltitude,
                heading = GPSLocationProvider.Instance.currentHeading,
                score = currentScore,
                level = currentLevel,
                mode = modeStr
            };

            string json = JsonUtility.ToJson(payload);

            using (UnityWebRequest req = new UnityWebRequest($"{serverUrl}/api/player/update", "POST"))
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