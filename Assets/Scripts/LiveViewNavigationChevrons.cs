using System.Collections.Generic;
using TwoWords.Location;
using UnityEngine;

namespace TwoWords.Geospatial
{
    /// <summary>
    /// Renders Google Maps 'Live View' animated ground chevrons/arrows
    /// guiding the user along physical streets directly to the target destination.
    /// </summary>
    public class LiveViewNavigationChevrons : MonoBehaviour
    {
        public static LiveViewNavigationChevrons Instance { get; private set; }

        [Header("Chevron Visuals")]
        public GameObject chevronPrefab;
        public int numberOfChevrons = 10;
        public float spacingMeters = 2.5f;
        public float animationSpeed = 3.0f;
        public Color chevronColor = new Color(0.1f, 0.7f, 1.0f, 0.9f); // Google Maps Blue

        [Header("Active Destination (GPS)")]
        public double destinationLat = 37.7760;
        public double destinationLon = -122.4180;
        public float heightAboveGround = 0.05f;

        private readonly List<GameObject> _spawnedChevrons = new List<GameObject>();
        private Material _chevronMaterial;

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
            CreateChevrons();
        }

        private void Update()
        {
            UpdateChevronsAlongPath();
        }

        private void CreateChevrons()
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Unlit") ?? Shader.Find("Unlit/Color");
            _chevronMaterial = new Material(shader);
            _chevronMaterial.color = chevronColor;

            for (int i = 0; i < numberOfChevrons; i++)
            {
                GameObject chevron = chevronPrefab != null
                    ? Instantiate(chevronPrefab, transform)
                    : CreateDefaultChevronMesh();

                chevron.name = $"Chevron_{i}";
                _spawnedChevrons.Add(chevron);
            }
        }

        private GameObject CreateDefaultChevronMesh()
        {
            GameObject obj = new GameObject("DefaultChevron");
            obj.transform.SetParent(transform);

            // V-shaped arrow geometry
            GameObject leftWing = GameObject.CreatePrimitive(PrimitiveType.Cube);
            leftWing.transform.SetParent(obj.transform);
            leftWing.transform.localPosition = new Vector3(-0.35f, 0f, 0f);
            leftWing.transform.localRotation = Quaternion.Euler(0f, 35f, 0f);
            leftWing.transform.localScale = new Vector3(0.18f, 0.03f, 0.8f);

            GameObject rightWing = GameObject.CreatePrimitive(PrimitiveType.Cube);
            rightWing.transform.SetParent(obj.transform);
            rightWing.transform.localPosition = new Vector3(0.35f, 0f, 0f);
            rightWing.transform.localRotation = Quaternion.Euler(0f, -35f, 0f);
            rightWing.transform.localScale = new Vector3(0.18f, 0.03f, 0.8f);

            if (_chevronMaterial != null)
            {
                leftWing.GetComponent<Renderer>().material = _chevronMaterial;
                rightWing.GetComponent<Renderer>().material = _chevronMaterial;
            }

            return obj;
        }

        private void UpdateChevronsAlongPath()
        {
            if (GPSLocationProvider.Instance == null || !GPSLocationProvider.Instance.isLocationReady) return;

            Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
            double originLat = GPSLocationProvider.Instance.originLatitude;
            double originLon = GPSLocationProvider.Instance.originLongitude;

            Vector3 destPos = GeoCoordinateUtils.GPSToUnityPosition(destinationLat, destinationLon, 0f, originLat, originLon);
            Vector3 delta = destPos - playerPos;
            delta.y = 0f;

            if (delta.sqrMagnitude < 0.2f)
            {
                SetChevronsActive(false);
                return;
            }

            SetChevronsActive(true);

            Vector3 dirNorm = delta.normalized;
            Quaternion rot = Quaternion.LookRotation(dirNorm, Vector3.up);

            float totalDistance = delta.magnitude;
            float animatedOffset = (Time.time * animationSpeed) % spacingMeters;

            for (int i = 0; i < _spawnedChevrons.Count; i++)
            {
                float distAlongLine = (i * spacingMeters) + animatedOffset + 1.2f;

                if (distAlongLine < totalDistance)
                {
                    _spawnedChevrons[i].SetActive(true);
                    Vector3 pos = playerPos + dirNorm * distAlongLine;
                    pos.y += heightAboveGround;

                    _spawnedChevrons[i].transform.position = pos;
                    _spawnedChevrons[i].transform.rotation = rot;
                }
                else
                {
                    _spawnedChevrons[i].SetActive(false);
                }
            }
        }

        private void SetChevronsActive(bool active)
        {
            for (int i = 0; i < _spawnedChevrons.Count; i++)
            {
                if (_spawnedChevrons[i] != null) _spawnedChevrons[i].SetActive(active);
            }
        }

        public void SetNavigationTarget(double lat, double lon)
        {
            destinationLat = lat;
            destinationLon = lon;
        }
    }
}
