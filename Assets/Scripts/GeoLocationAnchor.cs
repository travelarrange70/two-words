using System;
using UnityEngine;

/// <summary>
/// Unit 1, Subtask 1.1.1: GeoLocationAnchor service that locks Unity world origin (0,0,0)
/// to live device GPS (via GPSLocationProvider) or an editor override coordinate.
/// </summary>
public class GeoLocationAnchor : MonoBehaviour
{
    public static GeoLocationAnchor Instance { get; private set; }

    [Header("Editor Override Fallback")]
    [Tooltip("When true in Editor or when GPS is unavailable, locks origin to the override coordinates.")]
    public bool useEditorOverride = true;
    [Tooltip("Default: 1761 University Ave, Berkeley, CA")]
    public double overrideLatitude = 37.8719;
    public double overrideLongitude = -122.2731;
    public float overrideAltitude = 0f;

    [Header("Active Anchor State")]
    public double anchorLatitude { get; private set; }
    public double anchorLongitude { get; private set; }
    public float anchorAltitude { get; private set; }
    public bool isLocked { get; private set; }

    [Header("Dynamic Streaming")]
    [Tooltip("Distance in meters before re-anchoring and notifying tile streamers.")]
    public float recenterThresholdMeters = 50f;

    public event Action<double, double, float> OnAnchorLocked;
    public event Action<double, double, float> OnOriginShifted;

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
        if (GPSLocationProvider.Instance != null)
        {
            GPSLocationProvider.Instance.OnLocationUpdated += HandleGpsUpdated;
            if (GPSLocationProvider.Instance.isLocationReady)
            {
                LockAnchor(
                    GPSLocationProvider.Instance.currentLatitude,
                    GPSLocationProvider.Instance.currentLongitude,
                    GPSLocationProvider.Instance.currentAltitude
                );
                return;
            }
        }

        if (useEditorOverride)
        {
            LockAnchor(overrideLatitude, overrideLongitude, overrideAltitude);
        }
    }

    private void OnDestroy()
    {
        if (GPSLocationProvider.Instance != null)
        {
            GPSLocationProvider.Instance.OnLocationUpdated -= HandleGpsUpdated;
        }
    }

    private void HandleGpsUpdated(Vector3 unityPos, double lat, double lon)
    {
        float alt = GPSLocationProvider.Instance != null ? GPSLocationProvider.Instance.currentAltitude : 0f;
        if (!isLocked)
        {
            LockAnchor(lat, lon, alt);
            return;
        }

        if (unityPos.magnitude >= recenterThresholdMeters)
        {
            LockAnchor(lat, lon, alt);
            OnOriginShifted?.Invoke(anchorLatitude, anchorLongitude, anchorAltitude);
        }
    }

    public void LockAnchor(double latitude, double longitude, float altitude = 0f)
    {
        anchorLatitude = latitude;
        anchorLongitude = longitude;
        anchorAltitude = altitude;
        isLocked = true;

        if (GPSLocationProvider.Instance != null)
        {
            GPSLocationProvider.Instance.originLatitude = latitude;
            GPSLocationProvider.Instance.originLongitude = longitude;
            GPSLocationProvider.Instance.originAltitude = altitude;
        }

        OnAnchorLocked?.Invoke(anchorLatitude, anchorLongitude, anchorAltitude);
    }
}
