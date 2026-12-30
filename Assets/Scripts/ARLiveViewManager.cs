using System.Collections.Generic;
using TwoWords.Location;
using UnityEngine;

namespace TwoWords.AR
{
    /// <summary>
    /// Manages Google Maps 'Live View' mode:
    /// - AR Camera orientation (via Gyroscope & Compass)
    /// - 3D Directional arrows on the ground guiding user along path
    /// - Floating AR Waypoint pins over landmarks & destinations
    /// </summary>
    public class ARLiveViewManager : MonoBehaviour
    {
        public static ARLiveViewManager Instance { get; private set; }

        [Header("AR Camera Rig")]
        public Camera arCamera;
        [Tooltip("Eye level height above player origin.")]
        public float eyeHeight = 1.6f;
        public bool useGyroscope = true;

        [Header("Ground Navigation Chevrons / Arrows")]
        public GameObject arrowPrefab;
        public int arrowCount = 8;
        public float arrowSpacing = 2.5f;

        [Header("Active Destination (GPS)")]
        public string destinationName = "Target Location";
        public double destinationLat = 37.7760;
        public double destinationLon = -122.4180;

        [Header("AR Marker Prefab")]
        public GameObject waypointMarkerPrefab;

        private readonly List<GameObject> _spawnedArrows = new List<GameObject>();
        private GameObject _destinationMarkerObj;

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
            if (arCamera == null)
            {
                arCamera = Camera.main;
            }

            if (SystemInfo.supportsGyroscope)
            {
                Input.gyro.enabled = true;
            }

            SpawnDestinationMarker();
            GenerateGroundArrows();
        }

        private void Update()
        {
            if (!gameObject.activeInHierarchy) return;

            UpdateCameraOrientation();
            UpdateGroundArrows();
        }

        private void UpdateCameraOrientation()
        {
            if (arCamera == null) return;

            Vector3 playerPos = GPSLocationProvider.Instance != null
                ? GPSLocationProvider.Instance.GetPlayerUnityPosition()
                : Vector3.zero;

            arCamera.transform.position = playerPos + Vector3.up * eyeHeight;

#if !UNITY_EDITOR && (UNITY_ANDROID || UNITY_IOS)
            if (useGyroscope && SystemInfo.supportsGyroscope && Input.gyro.enabled)
            {
                Quaternion gyroAttitude = Input.gyro.attitude;
                Quaternion converted = new Quaternion(gyroAttitude.x, gyroAttitude.y, -gyroAttitude.z, -gyroAttitude.w);
                arCamera.transform.rotation = Quaternion.Euler(90, 0, 0) * converted;
                return;
            }
#endif
            // In editor: orient with compass / mouse look
            float heading = GPSLocationProvider.Instance != null ? GPSLocationProvider.Instance.currentHeading : 0f;
            arCamera.transform.rotation = Quaternion.Euler(0f, heading, 0f);
        }

        private void SpawnDestinationMarker()
        {
            if (waypointMarkerPrefab != null)
            {
                _destinationMarkerObj = Instantiate(waypointMarkerPrefab, Vector3.zero, Quaternion.identity, transform);
                ARWaypointMarker marker = _destinationMarkerObj.GetComponent<ARWaypointMarker>();
                if (marker != null)
                {
                    marker.SetGPSLocation(destinationName, destinationLat, destinationLon, 2.0f);
                }
            }
        }

        private void GenerateGroundArrows()
        {
            if (arrowPrefab == null)
            {
                // Create primitive fallback arrow if no prefab assigned
                arrowPrefab = GameObject.CreatePrimitive(PrimitiveType.Cube);
                arrowPrefab.transform.localScale = new Vector3(0.5f, 0.05f, 1.2f);
                arrowPrefab.name = "DefaultArrowPrefab";
                arrowPrefab.SetActive(false);
            }

            for (int i = 0; i < arrowCount; i++)
            {
                GameObject arrow = Instantiate(arrowPrefab, transform);
                arrow.name = $"NavArrow_{i}";
                arrow.SetActive(true);
                _spawnedArrows.Add(arrow);
            }
        }

        private void UpdateGroundArrows()
        {
            if (GPSLocationProvider.Instance == null) return;

            Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
            double originLat = GPSLocationProvider.Instance.originLatitude;
            double originLon = GPSLocationProvider.Instance.originLongitude;

            Vector3 destPos = GeoCoordinateUtils.GPSToUnityPosition(destinationLat, destinationLon, 0f, originLat, originLon);
            Vector3 dir = (destPos - playerPos);
            dir.y = 0f;

            if (dir.sqrMagnitude < 0.1f) return;

            Vector3 forwardNorm = dir.normalized;
            Quaternion arrowRot = Quaternion.LookRotation(forwardNorm, Vector3.up);

            // Flowing animation effect
            float offsetTime = (Time.time * 2.0f) % arrowSpacing;

            for (int i = 0; i < _spawnedArrows.Count; i++)
            {
                float dist = (i * arrowSpacing) + offsetTime + 1.5f;
                Vector3 arrowPos = playerPos + forwardNorm * dist;
                arrowPos.y = 0.05f; // Stick directly on ground plane

                _spawnedArrows[i].transform.position = arrowPos;
                _spawnedArrows[i].transform.rotation = arrowRot;
            }
        }

        public void SetNewDestination(string name, double lat, double lon)
        {
            destinationName = name;
            destinationLat = lat;
            destinationLon = lon;

            if (_destinationMarkerObj != null)
            {
                ARWaypointMarker marker = _destinationMarkerObj.GetComponent<ARWaypointMarker>();
                if (marker != null)
                {
                    marker.SetGPSLocation(name, lat, lon);
                }
            }
        }
    }
}
