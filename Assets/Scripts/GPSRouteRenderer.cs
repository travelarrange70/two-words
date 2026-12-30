using TwoWords.Location;
using UnityEngine;

namespace TwoWords.Navigation
{
    /// <summary>
    /// Renders a dynamic glowing 3D navigation route line (Google Maps walking / GTA V GPS style)
    /// between the player avatar and the active destination waypoint.
    /// </summary>
    [RequireComponent(typeof(LineRenderer))]
    public class GPSRouteRenderer : MonoBehaviour
    {
        public static GPSRouteRenderer Instance { get; private set; }

        [Header("Route Settings")]
        public Transform playerTransform;
        public float routeLineWidth = 0.8f;
        public Color routeColor = new Color(0.1f, 0.6f, 1.0f, 0.85f); // Google Maps Blue
        public float groundHeightOffset = 0.08f;
        public float textureScrollSpeed = 1.5f;

        [Header("Destination Coordinates")]
        public double destinationLat = 37.7760;
        public double destinationLon = -122.4180;

        private LineRenderer _lineRenderer;
        private Material _routeMaterial;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            _lineRenderer = GetComponent<LineRenderer>();
            SetupLineRenderer();
        }

        private void Start()
        {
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

        private void Update()
        {
            // Animate route texture UVs to create a flowing pulse / navigation arrow effect
            if (_routeMaterial != null)
            {
                float offset = -Time.time * textureScrollSpeed;
                _routeMaterial.mainTextureOffset = new Vector2(offset, 0f);
            }

            UpdateRouteLine();
        }

        private void SetupLineRenderer()
        {
            _lineRenderer.startWidth = routeLineWidth;
            _lineRenderer.endWidth = routeLineWidth;
            _lineRenderer.positionCount = 2;
            _lineRenderer.useWorldSpace = true;
            _lineRenderer.alignment = LineAlignment.TransformZ;

            // Create default unlit glowing material
            Shader shader = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");
            _routeMaterial = new Material(shader);
            _routeMaterial.color = routeColor;
            _lineRenderer.material = _routeMaterial;
        }

        private void HandleLocationUpdated(Vector3 unityPos, double lat, double lon)
        {
            UpdateRouteLine();
        }

        public void UpdateRouteLine()
        {
            if (GPSLocationProvider.Instance == null || !GPSLocationProvider.Instance.isLocationReady) return;

            Vector3 startPos = playerTransform != null
                ? playerTransform.position
                : GPSLocationProvider.Instance.GetPlayerUnityPosition();

            startPos.y += groundHeightOffset;

            double originLat = GPSLocationProvider.Instance.originLatitude;
            double originLon = GPSLocationProvider.Instance.originLongitude;

            Vector3 endPos = GeoCoordinateUtils.GPSToUnityPosition(destinationLat, destinationLon, 0f, originLat, originLon);
            endPos.y += groundHeightOffset;

            // Simple direct line (or add waypoints for turn-by-turn routing)
            _lineRenderer.positionCount = 2;
            _lineRenderer.SetPosition(0, startPos);
            _lineRenderer.SetPosition(1, endPos);
        }

        public void SetDestination(double lat, double lon)
        {
            destinationLat = lat;
            destinationLon = lon;
            UpdateRouteLine();
        }
    }
}
