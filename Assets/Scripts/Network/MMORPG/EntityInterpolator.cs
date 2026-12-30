using System.Collections.Generic;
using TwoWords.Location;
using UnityEngine;

namespace TwoWords.Network.MMORPG
{
    public struct EntitySnapshot
    {
        public float Timestamp;
        public double Latitude;
        public double Longitude;
        public float Altitude;
        public Vector3 LocalPosition;
        public Quaternion Rotation;
    }

    /// <summary>
    /// Client-side MMORPG entity snapshot interpolator.
    /// Buffers incoming GPS-anchored snapshots and smoothly interpolates transform
    /// behind server time, re-projecting positions on GeoLocationAnchor origin shifts.
    /// </summary>
    public class EntityInterpolator : MonoBehaviour
    {
        [SerializeField] private float interpolationDelay = 0.12f;
        [SerializeField] private int maxBufferSize = 24;

        private readonly List<EntitySnapshot> _snapshotBuffer = new List<EntitySnapshot>();

        private void OnEnable()
        {
            if (GeoLocationAnchor.Instance != null)
            {
                GeoLocationAnchor.Instance.OnOriginShifted += HandleOriginShifted;
            }
        }

        private void OnDisable()
        {
            if (GeoLocationAnchor.Instance != null)
            {
                GeoLocationAnchor.Instance.OnOriginShifted -= HandleOriginShifted;
            }
        }

        public void OnGpsSnapshotReceived(double lat, double lon, float alt, float headingDeg, float serverTime)
        {
            Vector3 localPos = ProjectToLocal(lat, lon, alt);
            Quaternion rot = Quaternion.Euler(0f, headingDeg, 0f);

            _snapshotBuffer.Add(new EntitySnapshot
            {
                Timestamp = serverTime,
                Latitude = lat,
                Longitude = lon,
                Altitude = alt,
                LocalPosition = localPos,
                Rotation = rot
            });

            if (_snapshotBuffer.Count > maxBufferSize)
            {
                _snapshotBuffer.RemoveAt(0);
            }
        }

        private void Update()
        {
            if (_snapshotBuffer.Count < 2) return;

            float targetTime = Time.time - interpolationDelay;
            int olderIndex = 0;
            int newerIndex = 0;

            for (int i = 0; i < _snapshotBuffer.Count; i++)
            {
                if (_snapshotBuffer[i].Timestamp >= targetTime)
                {
                    newerIndex = i;
                    olderIndex = Mathf.Max(0, i - 1);
                    break;
                }
            }

            if (olderIndex == newerIndex) return;

            EntitySnapshot older = _snapshotBuffer[olderIndex];
            EntitySnapshot newer = _snapshotBuffer[newerIndex];

            float totalTime = newer.Timestamp - older.Timestamp;
            float elapsed = targetTime - older.Timestamp;
            float t = totalTime > 0f ? Mathf.Clamp01(elapsed / totalTime) : 1f;

            transform.position = Vector3.Lerp(older.LocalPosition, newer.LocalPosition, t);
            transform.rotation = Quaternion.Slerp(older.Rotation, newer.Rotation, t);
        }

        private void HandleOriginShifted(double originLat, double originLon, float originAlt)
        {
            for (int i = 0; i < _snapshotBuffer.Count; i++)
            {
                EntitySnapshot snap = _snapshotBuffer[i];
                snap.LocalPosition = GeoCoordinateUtils.GPSToUnityPosition(
                    snap.Latitude, snap.Longitude, snap.Altitude,
                    originLat, originLon, originAlt
                );
                _snapshotBuffer[i] = snap;
            }
        }

        private static Vector3 ProjectToLocal(double lat, double lon, float alt)
        {
            if (GeoLocationAnchor.Instance != null && GeoLocationAnchor.Instance.isLocked)
            {
                return GeoCoordinateUtils.GPSToUnityPosition(
                    lat, lon, alt,
                    GeoLocationAnchor.Instance.anchorLatitude,
                    GeoLocationAnchor.Instance.anchorLongitude,
                    GeoLocationAnchor.Instance.anchorAltitude
                );
            }
            return GeoCoordinateUtils.GPSToUnityWorld(lat, lon, alt);
        }
    }
}
