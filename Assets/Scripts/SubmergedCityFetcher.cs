using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using UnityEngine;
using UnityEngine.Networking;

/// <summary>
/// Runtime re-query of the submerged-building dataset from the local TwoWords backend so the
/// Unity layer is not pinned to the snapshot baked into SubmergedBuildingTable.g.cs.
///
/// The backend (GET {serverUrl}/api/buildings?lat&lon&radius) returns the same OSM buildings,
/// heights and types as the web layer's submerged world, so the Unity city can follow the live
/// GPS origin instead of a fixed Oakland centroid. Results are mapped onto
/// SubmergedBuildingTable.Building (same field names/types) and published through
/// <see cref="BuildingsUpdated"/>; UnitySubmergedWorldParity consumes them and rebuilds.
///
/// Failure policy: a failed, empty or unparsable response logs a warning and leaves
/// <see cref="Current"/> untouched, so callers keep falling back to the generated snapshot.
/// </summary>
public class SubmergedCityFetcher : MonoBehaviour
{
    /// <summary>Default backend base URL (TwoWordsApiKeys.backendServerUrl in the Unity project).</summary>
    public const string DefaultServerUrl = "http://localhost:3001";

    /// <summary>Default query radius in metres; the backend clamps it to 100-1200 and caps results at 80.</summary>
    public const int DefaultRadius = 600;

    /// <summary>Decimals used for the throttle key (~11 m at this latitude) and the query string (F6).</summary>
    private const int CoordinateDecimals = 4;

    /// <summary>Minimum gap between two requests for the same 4-decimal coordinate key.</summary>
    private const float PerKeyCooldownSeconds = 30f;

    /// <summary>Minimum gap between any two requests, bounding storms of origin updates.</summary>
    private const float MinRequestGapSeconds = 1f;

    [Header("Backend")]
    [Tooltip("Base URL of the TwoWords backend serving /api/buildings.")]
    public string serverUrl = DefaultServerUrl;
    [Tooltip("Search radius in metres (backend clamps to 100-1200).")]
    public int radius = DefaultRadius;
    [Tooltip("UnityWebRequest timeout in seconds.")]
    public float requestTimeoutSeconds = 8f;

    /// <summary>Latest successfully parsed buildings; null until the first successful response.</summary>
    public static SubmergedBuildingTable.Building[] Current { get; private set; }

    /// <summary>Latest successfully parsed streets; null until the first successful response.</summary>
    public static StreetRoute[] CurrentStreets { get; private set; }

    /// <summary>Raised on the main thread after a successful re-query with the new building array.</summary>
    public static event Action<SubmergedBuildingTable.Building[]> BuildingsUpdated;

    /// <summary>Raised on the main thread after a successful re-query with the new street routes.</summary>
    public static event Action<StreetRoute[]> StreetsUpdated;

    [Serializable]
    public struct StreetPoint
    {
        public double lat;
        public double lon;
    }

    [Serializable]
    public class StreetRoute
    {
        public long id;
        public string name;
        public string highway;
        public float width;
        public StreetPoint[] points;
    }

    private readonly Dictionary<string, float> _lastRequestByKey = new Dictionary<string, float>();
    private bool _requestPending;
    private bool _streetsRequestPending;
    private float _nextRequestTime;
    private GeoLocationAnchor _anchor;

    private void Start()
    {
        _anchor = GeoLocationAnchor.Instance;
        if (_anchor == null) return;

        // LockAnchor fires on the initial lock and on every recentre, so this single
        // subscription covers both the "already locked on Start" and "locked later" cases.
        _anchor.OnAnchorLocked += HandleAnchorLocked;

        if (_anchor.isLocked)
        {
            FetchAroundAnchor();
        }
    }

    private void OnDestroy()
    {
        if (_anchor != null)
        {
            _anchor.OnAnchorLocked -= HandleAnchorLocked;
            _anchor = null;
        }
    }

    private void HandleAnchorLocked(double latitude, double longitude, float altitude)
    {
        FetchAroundAnchor();
    }

    private void FetchAroundAnchor()
    {
        var anchor = GeoLocationAnchor.Instance;
        if (anchor == null || !anchor.isLocked) return;

        StartCoroutine(FetchBuildingsCoroutine(anchor.anchorLatitude, anchor.anchorLongitude));
        StartCoroutine(FetchStreetsCoroutine(anchor.anchorLatitude, anchor.anchorLongitude));
    }

    private IEnumerator FetchStreetsCoroutine(double latitude, double longitude)
    {
        if (_streetsRequestPending) yield break;
        _streetsRequestPending = true;

        string url = BuildUrl(latitude, longitude, "/api/streets");
        UnityWebRequest request = TryCreateRequest(url);
        if (request == null)
        {
            _streetsRequestPending = false;
            yield break;
        }

        try
        {
            request.timeout = Mathf.Max(1, Mathf.RoundToInt(requestTimeoutSeconds));
            yield return request.SendWebRequest();
            ProcessStreetsResponse(request);
        }
        finally
        {
            request.Dispose();
            _streetsRequestPending = false;
        }
    }

    private void ProcessStreetsResponse(UnityWebRequest request)
    {
        try
        {
            if (request.result != UnityWebRequest.Result.Success)
            {
                Debug.LogWarning($"[SubmergedCityFetcher] Street request failed ({request.responseCode}: {request.error}).");
                return;
            }

            string json = request.downloadHandler != null ? request.downloadHandler.text : null;
            if (string.IsNullOrEmpty(json)) return;

            StreetsPayload payload = JsonUtility.FromJson<StreetsPayload>(json);
            if (payload == null || payload.streets == null || payload.streets.Count == 0) return;

            var routes = new List<StreetRoute>(payload.streets.Count);
            foreach (ApiStreet s in payload.streets)
            {
                if (s == null || s.points == null || s.points.Count < 2) continue;
                var pts = new StreetPoint[s.points.Count];
                for (int i = 0; i < s.points.Count; i++)
                {
                    pts[i] = new StreetPoint { lat = s.points[i].lat, lon = s.points[i].lon };
                }
                routes.Add(new StreetRoute
                {
                    id = s.id,
                    name = s.name ?? "",
                    highway = s.highway ?? "road",
                    width = s.width > 0f ? s.width : 3.4f,
                    points = pts
                });
            }

            if (routes.Count > 0)
            {
                CurrentStreets = routes.ToArray();
                Debug.Log($"[SubmergedCityFetcher] Runtime streets updated ({CurrentStreets.Length}).");
                StreetsUpdated?.Invoke(CurrentStreets);
            }
        }
        catch (Exception ex)
        {
            Debug.LogWarning($"[SubmergedCityFetcher] Street response handling failed ({ex.GetType().Name}: {ex.Message}).");
        }
    }

    private IEnumerator FetchBuildingsCoroutine(double latitude, double longitude)
    {
        string key = MakeCoordinateKey(latitude, longitude);
        float now = Time.time;

        // One request in flight at a time: a storm of origin updates must never stack
        // requests. The pending coroutine finishes and the next event re-fires.
        if (_requestPending) yield break;

        // Global gap bounds the request rate even when every update is a new key.
        if (now < _nextRequestTime) yield break;

        // Per-key cooldown: re-querying the same 4-decimal cell is pointless (the data
        // did not move) and is the main defence against a stream of tiny origin deltas.
        if (_lastRequestByKey.TryGetValue(key, out float lastRequestTime) &&
            now - lastRequestTime < PerKeyCooldownSeconds)
        {
            yield break;
        }

        _requestPending = true;
        _lastRequestByKey[key] = now;
        _nextRequestTime = now + MinRequestGapSeconds;

        string url = BuildUrl(latitude, longitude);
        Debug.Log($"[SubmergedCityFetcher] Requesting {url}");

        // Built outside the coroutine body so a bad URL cannot throw out of the iterator.
        UnityWebRequest request = TryCreateRequest(url);
        if (request == null)
        {
            _requestPending = false;
            yield break;
        }

        try
        {
            request.timeout = Mathf.Max(1, Mathf.RoundToInt(requestTimeoutSeconds));
            yield return request.SendWebRequest();
            ProcessResponse(request);
        }
        finally
        {
            request.Dispose();
            _requestPending = false;
        }
    }

    private UnityWebRequest TryCreateRequest(string url)
    {
        try
        {
            return UnityWebRequest.Get(url);
        }
        catch (Exception ex)
        {
            Debug.LogWarning($"[SubmergedCityFetcher] Could not create request ({ex.GetType().Name}: {ex.Message}); keeping the previous building list.");
            return null;
        }
    }

    /// <summary>
    /// Applies a completed response. Any failure logs a warning and leaves <see cref="Current"/>
    /// untouched so the caller keeps the generated snapshot. Never throws.
    /// </summary>
    private void ProcessResponse(UnityWebRequest request)
    {
        try
        {
            if (request.result != UnityWebRequest.Result.Success)
            {
                Debug.LogWarning(
                    $"[SubmergedCityFetcher] Building request failed ({request.responseCode}: {request.error}); keeping the previous building list.");
                return;
            }

            string json = request.downloadHandler != null ? request.downloadHandler.text : null;
            if (string.IsNullOrEmpty(json))
            {
                Debug.LogWarning("[SubmergedCityFetcher] Empty building response; keeping the previous building list.");
                return;
            }

            SubmergedBuildingTable.Building[] buildings = ParseBuildings(json);
            if (buildings == null || buildings.Length == 0)
            {
                Debug.LogWarning("[SubmergedCityFetcher] Building response had no usable buildings; keeping the previous building list.");
                return;
            }

            Current = buildings;
            Debug.Log($"[SubmergedCityFetcher] Runtime buildings updated ({Current.Length}).");
            BuildingsUpdated?.Invoke(Current);
        }
        catch (Exception ex)
        {
            Debug.LogWarning(
                $"[SubmergedCityFetcher] Building response handling failed ({ex.GetType().Name}: {ex.Message}); keeping the previous building list.");
        }
    }

    private string BuildUrl(double latitude, double longitude, string endpoint = "/api/buildings")
    {
        string baseUrl = string.IsNullOrEmpty(serverUrl) ? DefaultServerUrl : serverUrl.TrimEnd('/');
        int effectiveRadius = Mathf.Clamp(radius, 100, 1200);

        return $"{baseUrl}{endpoint}" +
               $"?lat={latitude.ToString("F6", CultureInfo.InvariantCulture)}" +
               $"&lon={longitude.ToString("F6", CultureInfo.InvariantCulture)}" +
               $"&radius={effectiveRadius}";
    }

    private static string MakeCoordinateKey(double latitude, double longitude)
    {
        return latitude.ToString("F" + CoordinateDecimals, CultureInfo.InvariantCulture) + "," +
               longitude.ToString("F" + CoordinateDecimals, CultureInfo.InvariantCulture);
    }

    /// <summary>
    /// Parses the backend payload into the shared building struct. Returns null when the JSON
    /// is unusable or contains no building with valid coordinates, so the caller keeps the
    /// generated snapshot instead of spawning an empty or garbage city.
    /// </summary>
    private static SubmergedBuildingTable.Building[] ParseBuildings(string json)
    {
        Payload payload = JsonUtility.FromJson<Payload>(json);
        if (payload == null || payload.buildings == null) return null;

        var buildings = new List<SubmergedBuildingTable.Building>(payload.buildings.Count);
        foreach (ApiBuilding api in payload.buildings)
        {
            if (api == null) continue;
            if (double.IsNaN(api.lat) || double.IsNaN(api.lon)) continue;

            buildings.Add(new SubmergedBuildingTable.Building
            {
                Id = api.id,
                Name = api.name,
                Type = api.type,
                Lat = api.lat,
                Lon = api.lon,
                Height = api.height,
                Levels = api.levels
            });
        }

        return buildings.Count > 0 ? buildings.ToArray() : null;
    }

    // The fields below are populated by JsonUtility deserialization, which the compiler
    // cannot see, so the never-assigned warnings are expected and suppressed locally.
#pragma warning disable CS0649
    [System.Serializable]
    private class Payload
    {
        public int count;
        public List<ApiBuilding> buildings;
    }

    [System.Serializable]
    private class ApiBuilding
    {
        public int id;
        public string name;
        public string type;
        public float lat;
        public float lon;
        public float height;
        public int levels;
    }

    [System.Serializable]
    private class StreetsPayload
    {
        public int count;
        public List<ApiStreet> streets;
    }

    [System.Serializable]
    private class ApiStreet
    {
        public long id;
        public string name;
        public string highway;
        public float width;
        public List<ApiStreetPoint> points;
    }

    [System.Serializable]
    private class ApiStreetPoint
    {
        public double lat;
        public double lon;
    }
#pragma warning restore CS0649
}
