using UnityEngine;

namespace TwoWords.Geospatial
{
    /// <summary>
    /// Manages Google Photorealistic 3D Tiles streaming (via Google Map Tiles API & Cesium for Unity).
    /// Drops high-fidelity 3D meshes of real-world cities and buildings directly into Unity.
    /// API key is loaded automatically from Assets/Resources/TwoWordsApiKeys ScriptableObject.
    /// </summary>
    public class Google3DTilesMapController : MonoBehaviour
    {
        public static Google3DTilesMapController Instance { get; private set; }

        [Header("Google Map Tiles API")]
        [Tooltip("Auto-populated from TwoWordsApiKeys config. Override here if needed.")]
        public string googleMapTilesApiKey = "";
        public bool streamPhotorealistic3DTiles = true;

        [Header("Geospatial Origin Anchor")]
        public double originLatitude = 37.7749;
        public double originLongitude = -122.4194;
        public double originHeight = 0.0;

        [Header("3D Tiles Settings")]
        [Tooltip("Maximum screen space error (lower = higher quality 3D meshes, higher = faster performance).")]
        public float maximumScreenSpaceError = 16.0f;
        public bool enableBuildingColliders = true;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;

            // Auto-load API key from TwoWordsApiKeys config asset
            if (string.IsNullOrEmpty(googleMapTilesApiKey))
            {
                TwoWordsApiKeys keys = TwoWordsApiKeys.Load();
                if (keys != null)
                {
                    googleMapTilesApiKey = keys.googleCloudApiKey;
                    Debug.Log("<color=#00FF99>[Google3DTilesMapController] Google Map Tiles API key loaded from TwoWordsApiKeys config.</color>");
                }
            }
        }

        private void Start()
        {
            InitializeGeospatialOrigin();

            if (streamPhotorealistic3DTiles)
            {
                Debug.Log($"<color=#00FFCC>[Google3DTilesMapController] 3D Tiles URL: {Get3DTilesRootUrl()}</color>");
            }
        }

        public void InitializeGeospatialOrigin()
        {
            if (GPSLocationProvider.Instance != null && GPSLocationProvider.Instance.isLocationReady)
            {
                originLatitude = GPSLocationProvider.Instance.originLatitude;
                originLongitude = GPSLocationProvider.Instance.originLongitude;
                originHeight = GPSLocationProvider.Instance.originAltitude;
            }

            Debug.Log($"<color=#00FF99>[Google3DTilesMapController] Geospatial Creator Origin Set at: ({originLatitude:F5}, {originLongitude:F5})</color>");
        }

        /// <summary>
        /// Gets the Google Photorealistic 3D Tiles root URL for Cesium for Unity.
        /// Paste this URL into the Cesium3DTileset component's "Ion Asset URL" field.
        /// </summary>
        public string Get3DTilesRootUrl()
        {
            return $"https://tile.googleapis.com/v1/3dtiles/root.json?key={googleMapTilesApiKey}";
        }

        /// <summary>
        /// Recalculates 3D city mesh origin when teleporting to another city.
        /// </summary>
        public void RebaseOriginToCoordinates(double lat, double lon, double height = 0.0)
        {
            originLatitude = lat;
            originLongitude = lon;
            originHeight = height;
            Debug.Log($"[Google3DTilesMapController] Rebased 3D Tiles to ({lat:F5}, {lon:F5})");
        }
    }
}
