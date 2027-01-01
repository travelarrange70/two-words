using System.Collections.Generic;
using UnityEngine;
using TwoWords.Location;

namespace TwoWords.Physics6DOF
{
    /// <summary>
    /// Data-driven dive bounds for the submerged city.
    ///
    /// UnitySubmergedWorldParity renders buildings as visual-only meshes (it deliberately
    /// destroys their colliders), so physics queries alone cannot keep the submarine out of
    /// the street grid or roofs. This provider mirrors the same building list, height formula
    /// and GPS transform and treats each footprint as a solid volume from the seabed up to its
    /// roof. It also follows the live anchor and the runtime building set, so bounds adapt
    /// when the submerged city re-queries around the player.
    /// </summary>
    public class SubmergedDiveBounds
    {
        private struct BuildingVolume
        {
            public float MinX;
            public float MaxX;
            public float MinZ;
            public float MaxZ;
            public float MinY;
            public float MaxY;
        }

        private readonly List<BuildingVolume> _volumes = new List<BuildingVolume>(64);
        private IReadOnlyList<SubmergedBuildingTable.Building> _buildings;
        private float _seabedY = -320f;
        private float _waterY = 0f;
        private float _maxBuildingHeight;
        private bool _dirty = true;
        private bool _originValid;

        public int VolumeCount => _volumes.Count;
        public bool HasValidOrigin => _originValid;

        public SubmergedDiveBounds(
            IReadOnlyList<SubmergedBuildingTable.Building> buildings,
            float seabedY,
            float waterY)
        {
            _buildings = buildings != null && buildings.Count > 0
                ? buildings
                : (IReadOnlyList<SubmergedBuildingTable.Building>)SubmergedBuildingTable.Items;
            _seabedY = seabedY;
            _waterY = waterY;
            _maxBuildingHeight = Mathf.Abs(seabedY) - 10f;
            Refresh();
        }

        public void SetBuildings(IReadOnlyList<SubmergedBuildingTable.Building> buildings)
        {
            _buildings = buildings != null && buildings.Count > 0
                ? buildings
                : (IReadOnlyList<SubmergedBuildingTable.Building>)SubmergedBuildingTable.Items;
            _dirty = true;
        }

        public void SetDepths(float seabedY, float waterY)
        {
            _seabedY = seabedY;
            _waterY = waterY;
            _maxBuildingHeight = Mathf.Abs(seabedY) - 10f;
            _dirty = true;
        }

        /// <summary>Rebuilds the solid volumes from the current building list and anchor.</summary>
        public void Refresh()
        {
            _volumes.Clear();

            var anchor = GeoLocationAnchor.Instance;
            bool anchored = anchor != null && anchor.isLocked;
            double originLat;
            double originLon;

            if (anchored)
            {
                originLat = anchor.anchorLatitude;
                originLon = anchor.anchorLongitude;
            }
            else
            {
                // Match UnitySubmergedWorldParity's centroid fallback when no anchor is locked.
                if (_buildings == null || _buildings.Count == 0)
                {
                    _originValid = false;
                    _dirty = false;
                    return;
                }
                double lat = 0d;
                double lon = 0d;
                for (int i = 0; i < _buildings.Count; i++)
                {
                    lat += _buildings[i].Lat;
                    lon += _buildings[i].Lon;
                }
                originLat = lat / _buildings.Count;
                originLon = lon / _buildings.Count;
            }

            // The parity world skips the static dataset when the anchor is farther than 600 m.
            double centroidLat = 0d;
            double centroidLon = 0d;
            if (_buildings != null && _buildings.Count > 0)
            {
                for (int i = 0; i < _buildings.Count; i++)
                {
                    centroidLat += _buildings[i].Lat;
                    centroidLon += _buildings[i].Lon;
                }
                centroidLat /= _buildings.Count;
                centroidLon /= _buildings.Count;
            }

            if (anchored && _buildings != null && _buildings.Count > 0 &&
                GeoCoordinateUtils.HaversineDistance(originLat, originLon, centroidLat, centroidLon) > 600d)
            {
                _originValid = false;
                _dirty = false;
                return;
            }

            _originValid = true;
            for (int i = 0; i < _buildings.Count; i++)
            {
                var b = _buildings[i];
                Vector3 basePos = GeoCoordinateUtils.GPSToUnityPosition(
                    b.Lat, b.Lon, _seabedY, originLat, originLon, 0f);
                float height = ComputeBuildingHeight(b.Height, b.Levels);
                float footprint = (b.Type == "commercial" || b.Type == "office") ? 18f : 12f;
                float half = footprint * 0.5f;
                _volumes.Add(new BuildingVolume
                {
                    MinX = basePos.x - half,
                    MaxX = basePos.x + half,
                    MinZ = basePos.z - half,
                    MaxZ = basePos.z + half,
                    MinY = _seabedY,
                    MaxY = _seabedY + height,
                });
            }
            _dirty = false;
        }

        /// <summary>True when the capsule at <paramref name="position"/> intersects a building volume.</summary>
        public bool IsSolid(Vector3 position, float radius = 0f)
        {
            if (!_originValid) return false;
            if (_dirty) Refresh();

            float r = Mathf.Max(0f, radius);
            for (int i = 0; i < _volumes.Count; i++)
            {
                var v = _volumes[i];
                if (position.x < v.MinX - r || position.x > v.MaxX + r) continue;
                if (position.z < v.MinZ - r || position.z > v.MaxZ + r) continue;
                if (position.y < v.MinY - r || position.y > v.MaxY + r) continue;
                return true;
            }
            return false;
        }

        public float GetGroundY() => _seabedY;
        public float GetCeilingY() => _waterY;

        private float ComputeBuildingHeight(float height, int levels)
        {
            // Mirrors UnitySubmergedWorldParity.ComputeBuildingHeight:
            //   rawH = height ?? levels * 3.5 ?? 24
            //   h    = min(310, max(12, rawH * 0.85))
            float rawH = height > 0f ? height : (levels > 0 ? levels * 3.5f : 24f);
            return Mathf.Min(_maxBuildingHeight, Mathf.Max(12f, rawH * 0.85f));
        }
    }
}