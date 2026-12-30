using TMPro;
using TwoWords.Location;
using UnityEngine;

namespace TwoWords.AR
{
    /// <summary>
    /// An AR billboard marker placed at a real-world GPS location in Google Maps 'Live View' mode.
    /// Faces the active camera, computes real-time distance, and dynamically scales with distance.
    /// </summary>
    public class ARWaypointMarker : MonoBehaviour
    {
        [Header("GPS Location")]
        public string markerTitle = "Destination";
        public double latitude = 37.7749;
        public double longitude = -122.4194;
        public float altitude = 1.8f; // Height above ground in meters

        [Header("UI & Visuals")]
        public TextMeshPro titleText;
        public TextMeshPro distanceText;
        public GameObject pinIcon;

        [Header("Dynamic Distance Scaling")]
        [Tooltip("Minimum scale for nearby objects.")]
        public float minScale = 1.0f;
        [Tooltip("Maximum scale for distant objects to maintain visibility.")]
        public float maxScale = 5.0f;
        public float maxVisibleDistance = 1000f; // 1 km

        private Camera _mainCamera;

        private void Start()
        {
            _mainCamera = Camera.main;
            UpdateWorldPosition();

            if (titleText != null)
            {
                titleText.text = markerTitle;
            }
        }

        private void LateUpdate()
        {
            if (_mainCamera == null)
            {
                _mainCamera = Camera.main;
                if (_mainCamera == null) return;
            }

            // Always face camera (Billboard effect)
            transform.rotation = Quaternion.LookRotation(transform.position - _mainCamera.transform.position);

            // Compute distance from player/camera
            float distanceMeters = Vector3.Distance(transform.position, _mainCamera.transform.position);

            if (distanceText != null)
            {
                if (distanceMeters >= 1000f)
                {
                    distanceText.text = $"{(distanceMeters / 1000f):F1} km";
                }
                else
                {
                    distanceText.text = $"{Mathf.RoundToInt(distanceMeters)} m";
                }
            }

            // Scale pin slightly as it gets farther so it remains legible
            float scaleFactor = Mathf.Clamp(distanceMeters * 0.05f, minScale, maxScale);
            transform.localScale = Vector3.one * scaleFactor;
        }

        public void SetGPSLocation(string title, double lat, double lon, float alt = 1.8f)
        {
            markerTitle = title;
            latitude = lat;
            longitude = lon;
            altitude = alt;

            if (titleText != null)
            {
                titleText.text = markerTitle;
            }

            UpdateWorldPosition();
        }

        public void UpdateWorldPosition()
        {
            if (GPSLocationProvider.Instance == null) return;

            double originLat = GPSLocationProvider.Instance.originLatitude;
            double originLon = GPSLocationProvider.Instance.originLongitude;

            Vector3 worldPos = GeoCoordinateUtils.GPSToUnityPosition(latitude, longitude, altitude, originLat, originLon);
            transform.position = worldPos;
        }
    }
}
