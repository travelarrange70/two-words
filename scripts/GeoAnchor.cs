using UnityEngine;

/// <summary>
/// Aligns the world origin with a GPS coordinate so that all objects are geospaced.
/// This is a very lightweight example – in a real app you would convert latitude/longitude
/// to a Unity world position using a map projection (e.g., Mercator) and update the origin
/// as the player moves.
/// </summary>
public class GeoAnchor : MonoBehaviour
{
    // Latitude/longitude of the world origin (e.g., the city centre).
    [SerializeField]
    private double originLatitude = 0.0;
    [SerializeField]
    private double originLongitude = 0.0;

    // Scale factor: meters per Unity unit.
    [SerializeField]
    private float metersPerUnit = 1f;

    // Simple equirectangular conversion – good enough for small areas.
    private Vector3 LatLongToUnity(double lat, double lon)
    {
        double dLat = (lat - originLatitude) * Mathf.Deg2Rad;
        double dLon = (lon - originLongitude) * Mathf.Deg2Rad;
        // Approximate earth radius at mid‑latitudes.
        const double earthRadius = 6371000.0; // meters
        double x = earthRadius * dLon * Mathf.Cos((float)((lat + originLatitude) / 2 * Mathf.Deg2Rad));
        double z = earthRadius * dLat;
        return new Vector3((float)(x / metersPerUnit), 0f, (float)(z / metersPerUnit));
    }

    /// <summary>
    /// Call this from a GPS listener to reposition the world.
    /// </summary>
    public void UpdateOrigin(double latitude, double longitude)
    {
        Vector3 offset = LatLongToUnity(latitude, longitude);
        transform.position = -offset; // move the world opposite to keep player at (0,0,0)
    }
}

