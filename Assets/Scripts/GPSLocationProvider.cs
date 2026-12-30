using System;
using System.Collections;
using TwoWords.Location;
using UnityEngine;

public class GPSLocationProvider : MonoBehaviour
{
    public static GPSLocationProvider Instance { get; private set; }

    [Header("Origin Anchor (Reference GPS)")]
    [Tooltip("The initial GPS point that maps to Unity (0,0,0). Set automatically on first GPS fix.")]
    public bool autoSetOriginOnFirstFix = true;
    public double originLatitude = 37.7749;   // Default: San Francisco
    public double originLongitude = -122.4194;
    public float originAltitude = 0f;

    [Header("Current Live GPS Data")]
    public double currentLatitude = 37.7749;
    public double currentLongitude = -122.4194;
    public double CurrentLatitude => currentLatitude;
    public double CurrentLongitude => currentLongitude;
    public float currentAltitude = 0f;
    public float currentHeading = 0f;          // 0 = North, 90 = East, 180 = South, 270 = West
    public float horizontalAccuracy = 5f;
    public bool isLocationReady = false;

    [Header("GPS Service Settings")]
    public float desiredAccuracyInMeters = 1f;
    public float updateDistanceInMeters = 0.5f;

    [Header("Editor Simulator (WASD to walk)")]
    public bool useEditorSimulation = true;
    [Tooltip("Simulated walking speed in m/s (1.4 = walk, 4.0 = jog, 15.0 = drive).")]
    public float simulatedMoveSpeed = 4.0f;

    // Events for other systems
    public event Action<Vector3, double, double> OnLocationUpdated; // (UnityPos, Lat, Lon)
    public event Action<float> OnHeadingUpdated;                   // (CompassHeading)

    private bool _isServiceRunning = false;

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
#if UNITY_EDITOR
        if (useEditorSimulation)
        {
            InitializeSimulator();
            return;
        }
#endif
        StartCoroutine(StartLocationServiceCoroutine());
    }

    private void Update()
    {
#if UNITY_EDITOR
        if (useEditorSimulation)
        {
            UpdateEditorSimulation();
            return;
        }
#endif
        if (_isServiceRunning)
        {
            PollHardwareLocation();
        }
    }

    private void InitializeSimulator()
    {
        Debug.Log("[GPSLocationProvider] Running in Editor Simulation Mode. Use W/A/S/D to move.");
        currentLatitude = originLatitude;
        currentLongitude = originLongitude;
        currentAltitude = originAltitude;
        isLocationReady = true;

        Vector3 unityPos = GeoCoordinateUtils.GPSToUnityPosition(
            currentLatitude, currentLongitude, currentAltitude,
            originLatitude, originLongitude, originAltitude);

        OnLocationUpdated?.Invoke(unityPos, currentLatitude, currentLongitude);
        OnHeadingUpdated?.Invoke(currentHeading);
    }

    private void UpdateEditorSimulation()
    {
        bool moved = false;
        float dt = Time.deltaTime;

        // Rotation: A / D
        if (Input.GetKey(KeyCode.A))
        {
            currentHeading = (currentHeading - 90f * dt + 360f) % 360f;
            OnHeadingUpdated?.Invoke(currentHeading);
        }
        if (Input.GetKey(KeyCode.D))
        {
            currentHeading = (currentHeading + 90f * dt) % 360f;
            OnHeadingUpdated?.Invoke(currentHeading);
        }

        // Translation: W / S
        float moveForward = 0f;
        if (Input.GetKey(KeyCode.W)) moveForward += 1f;
        if (Input.GetKey(KeyCode.S)) moveForward -= 1f;

        if (Mathf.Abs(moveForward) > 0.01f)
        {
            float rad = currentHeading * Mathf.Deg2Rad;
            float deltaX = Mathf.Sin(rad) * moveForward * simulatedMoveSpeed * dt; // East/West
            float deltaZ = Mathf.Cos(rad) * moveForward * simulatedMoveSpeed * dt; // North/South

            Vector3 currentUnityPos = GeoCoordinateUtils.GPSToUnityPosition(
                currentLatitude, currentLongitude, currentAltitude,
                originLatitude, originLongitude, originAltitude);

            currentUnityPos.x += deltaX;
            currentUnityPos.z += deltaZ;

            Vector2d newGps = GeoCoordinateUtils.UnityPositionToGPS(currentUnityPos, originLatitude, originLongitude);
            currentLatitude = newGps.x;
            currentLongitude = newGps.y;
            moved = true;
        }

        if (moved)
        {
            Vector3 unityPos = GeoCoordinateUtils.GPSToUnityPosition(
                currentLatitude, currentLongitude, currentAltitude,
                originLatitude, originLongitude, originAltitude);

            OnLocationUpdated?.Invoke(unityPos, currentLatitude, currentLongitude);
        }
    }

    private IEnumerator StartLocationServiceCoroutine()
    {
        Input.compass.enabled = true;
        if (SystemInfo.supportsGyroscope)
        {
            Input.gyro.enabled = true;
        }

        if (!Input.location.isEnabledByUser)
        {
            Debug.LogWarning("[GPSLocationProvider] Location is not enabled by user.");
            yield return new WaitForSeconds(1.0f);
        }

        Input.location.Start(desiredAccuracyInMeters, updateDistanceInMeters);

        int maxWait = 20;
        while (Input.location.status == LocationServiceStatus.Initializing && maxWait > 0)
        {
            yield return new WaitForSeconds(1);
            maxWait--;
        }

        if (maxWait < 1 || Input.location.status == LocationServiceStatus.Failed)
        {
            Debug.LogError("[GPSLocationProvider] Unable to determine device location. Fallback to default origin.");
            yield break;
        }

        _isServiceRunning = true;
        isLocationReady = true;

        LocationInfo info = Input.location.lastData;
        if (autoSetOriginOnFirstFix)
        {
            originLatitude = info.latitude;
            originLongitude = info.longitude;
            originAltitude = info.altitude;
            Debug.Log($"[GPSLocationProvider] Origin initialized at GPS: ({originLatitude}, {originLongitude})");
        }

        UpdateFromLocationInfo(info);
    }

    private void PollHardwareLocation()
    {
        if (Input.location.status != LocationServiceStatus.Running) return;

        LocationInfo info = Input.location.lastData;
        UpdateFromLocationInfo(info);

        if (Input.compass.enabled)
        {
            float newHeading = Input.compass.trueHeading >= 0 ? Input.compass.trueHeading : Input.compass.magneticHeading;
            if (Mathf.Abs(newHeading - currentHeading) > 0.5f)
            {
                currentHeading = newHeading;
                OnHeadingUpdated?.Invoke(currentHeading);
            }
        }
    }

    private void UpdateFromLocationInfo(LocationInfo info)
    {
        currentLatitude = info.latitude;
        currentLongitude = info.longitude;
        currentAltitude = info.altitude;
        horizontalAccuracy = info.horizontalAccuracy;

        Vector3 unityPos = GeoCoordinateUtils.GPSToUnityPosition(
            currentLatitude, currentLongitude, currentAltitude,
            originLatitude, originLongitude, originAltitude);

        OnLocationUpdated?.Invoke(unityPos, currentLatitude, currentLongitude);
    }

    public Vector3 GetPlayerUnityPosition()
    {
        return GeoCoordinateUtils.GPSToUnityPosition(
            currentLatitude, currentLongitude, currentAltitude,
            originLatitude, originLongitude, originAltitude);
    }
}
