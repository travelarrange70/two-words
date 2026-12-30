using System;
using UnityEngine;

namespace TwoWords.Location
{
    /// <summary>
    /// Math utility for Geographic WGS84 GPS coordinates, Web Mercator projection,
    /// and conversions between real-world Lat/Lon and Unity 3D World Space (meters).
    /// </summary>
    public static class GeoCoordinateUtils
    {
        // WGS84 Earth semi-major axis in meters
        public const double EarthRadius = 6378137.0;

        /// <summary>
        /// Converts GPS Latitude and Longitude to Web Mercator meters (EPSG:3857).
        /// </summary>
        public static Vector2d LatLonToWebMercator(double latitude, double longitude)
        {
            double x = longitude * EarthRadius * Math.PI / 180.0;
            double latRad = latitude * Math.PI / 180.0;
            double y = (EarthRadius / 2.0) * Math.Log((1.0 + Math.Sin(latRad)) / (1.0 - Math.Sin(latRad)));
            return new Vector2d(x, y);
        }

        /// <summary>
        /// Converts Web Mercator meters back to GPS Latitude and Longitude.
        /// </summary>
        public static Vector2d WebMercatorToLatLon(double x, double y)
        {
            double lon = (x / (EarthRadius * Math.PI)) * 180.0;
            double latRad = (Math.PI / 2.0) - (2.0 * Math.Atan(Math.Exp(-y / EarthRadius)));
            double lat = latRad * 180.0 / Math.PI;
            return new Vector2d(lat, lon);
        }

        /// <summary>
        /// Converts a target GPS coordinate to Unity World Space (X, Y, Z in meters)
        /// relative to a reference origin GPS coordinate.
        /// Unity +X = East (+Lon), +Z = North (+Lat), +Y = Altitude (Up).
        /// </summary>
        public static Vector3 GPSToUnityPosition(double targetLat, double targetLon, float targetAlt, double originLat, double originLon, float originAlt = 0f)
        {
            double latMid = (originLat + targetLat) * 0.5 * Math.PI / 180.0;
            double metersPerDegreeLat = 111132.954 - 559.822 * Math.Cos(2.0 * latMid) + 1.175 * Math.Cos(4.0 * latMid);
            double metersPerDegreeLon = (Math.PI / 180.0) * EarthRadius * Math.Cos(latMid);

            double deltaLat = targetLat - originLat;
            double deltaLon = targetLon - originLon;

            float x = (float)(deltaLon * metersPerDegreeLon);
            float z = (float)(deltaLat * metersPerDegreeLat);
            float y = targetAlt - originAlt;

            return new Vector3(x, y, z);
        }

        /// <summary>
        /// Converts a Unity World position back to GPS coordinates relative to the origin coordinate.
        /// </summary>
        public static Vector2d UnityPositionToGPS(Vector3 unityPos, double originLat, double originLon)
        {
            double latMid = originLat * Math.PI / 180.0;
            double metersPerDegreeLat = 111132.954 - 559.822 * Math.Cos(2.0 * latMid) + 1.175 * Math.Cos(4.0 * latMid);
            double metersPerDegreeLon = (Math.PI / 180.0) * EarthRadius * Math.Cos(latMid);

            double deltaLat = unityPos.z / metersPerDegreeLat;
            double deltaLon = unityPos.x / metersPerDegreeLon;

            return new Vector2d(originLat + deltaLat, originLon + deltaLon);
        }

        /// <summary>
        /// Calculates the distance in meters between two GPS points using the Haversine formula.
        /// </summary>
        public static double HaversineDistance(double lat1, double lon1, double lat2, double lon2)
        {
            double dLat = (lat2 - lat1) * Math.PI / 180.0;
            double dLon = (lon2 - lon1) * Math.PI / 180.0;

            double rLat1 = lat1 * Math.PI / 180.0;
            double rLat2 = lat2 * Math.PI / 180.0;

            double a = Math.Sin(dLat / 2.0) * Math.Sin(dLat / 2.0) +
                       Math.Cos(rLat1) * Math.Cos(rLat2) *
                       Math.Sin(dLon / 2.0) * Math.Sin(dLon / 2.0);

            double c = 2.0 * Math.Atan2(Math.Sqrt(a), Math.Sqrt(1.0 - a));
            return EarthRadius * c;
        }

        public static double HaversineDistanceMeters(double lat1, double lon1, double lat2, double lon2)
        {
            return HaversineDistance(lat1, lon1, lat2, lon2);
        }

        public static Vector3 GPSToUnityWorld(double lat, double lon, float alt = 0f)
        {
            if (GPSLocationProvider.Instance != null)
            {
                return GPSToUnityPosition(lat, lon, alt,
                    GPSLocationProvider.Instance.originLatitude,
                    GPSLocationProvider.Instance.originLongitude,
                    GPSLocationProvider.Instance.originAltitude);
            }
            return GPSToUnityPosition(lat, lon, alt, 37.7749, -122.4194, 0f);
        }

        /// <summary>
        /// Calculates compass bearing (0-360 degrees) from coordinate A to coordinate B.
        /// </summary>
        public static float CalculateBearing(double lat1, double lon1, double lat2, double lon2)
        {
            double dLon = (lon2 - lon1) * Math.PI / 180.0;
            double rLat1 = lat1 * Math.PI / 180.0;
            double rLat2 = lat2 * Math.PI / 180.0;

            double y = Math.Sin(dLon) * Math.Cos(rLat2);
            double x = Math.Cos(rLat1) * Math.Sin(rLat2) -
                       Math.Sin(rLat1) * Math.Cos(rLat2) * Math.Cos(dLon);

            double initialBearingRad = Math.Atan2(y, x);
            return (float)((initialBearingRad * 180.0 / Math.PI + 360.0) % 360.0);
        }

        /// <summary>
        /// Converts GPS coordinate to Slippy Map Tile XY at a given zoom level.
        /// </summary>
        public static Vector2Int LatLonToTileXY(double lat, double lon, int zoom)
        {
            int n = 1 << zoom;
            int x = (int)Math.Floor((lon + 180.0) / 360.0 * n);
            double latRad = lat * Math.PI / 180.0;
            int y = (int)Math.Floor((1.0 - Math.Log(Math.Tan(latRad) + 1.0 / Math.Cos(latRad)) / Math.PI) / 2.0 * n);
            return new Vector2Int(x, y);
        }

        /// <summary>
        /// Converts Slippy Map Tile XY at zoom level to the NW corner Lat/Lon.
        /// </summary>
        public static Vector2d TileXYToLatLon(int x, int y, int zoom)
        {
            int n = 1 << zoom;
            double lon = (double)x / n * 360.0 - 180.0;
            double latRad = Math.Atan(Math.Sinh(Math.PI * (1.0 - 2.0 * y / n)));
            double lat = latRad * 180.0 / Math.PI;
            return new Vector2d(lat, lon);
        }
    }

    [System.Serializable]
    public struct Vector2d
    {
        public double x; // Latitude or X meters
        public double y; // Longitude or Y meters

        public Vector2d(double x, double y)
        {
            this.x = x;
            this.y = y;
        }

        public override string ToString() => $"({x:F7}, {y:F7})";
    }
}
