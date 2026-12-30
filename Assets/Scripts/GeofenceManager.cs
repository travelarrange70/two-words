using System;
using System.Collections.Generic;
using TwoWords.Audio;
using TwoWords.Location;
using TwoWords.UI;
using UnityEngine;

namespace TwoWords.Gameplay
{
    public enum GeofenceZoneType
    {
        SafeZone,
        CombatZone,
        MysteryTerritory,
        VendorMarket,
        LootSanctuary
    }

    [System.Serializable]
    public class GeofenceZone
    {
        public string zoneId;
        public string zoneName;
        public GeofenceZoneType zoneType;
        public double centerLatitude;
        public double centerLongitude;
        public float radiusMeters;
        public Color zoneColor = Color.cyan;
        public string description;
        public int rewardXp = 50;

        [HideInInspector] public bool isPlayerInside = false;
        [HideInInspector] public float lastEnteredTime = 0f;
    }

    /// <summary>
    /// Manages real-time GPS geofences and spatial zones around the player.
    /// Emits events upon zone entry, dwell/stay, and exit.
    /// </summary>
    public class GeofenceManager : MonoBehaviour
    {
        public static GeofenceManager Instance { get; private set; }

        [Header("Geofence Configurations")]
        public List<GeofenceZone> zones = new List<GeofenceZone>();
        public bool debugDrawGizmos = true;
        public float evaluationInterval = 0.5f;

        // Events
        public event Action<GeofenceZone> OnZoneEntered;
        public event Action<GeofenceZone> OnZoneExited;
        public event Action<GeofenceZone> OnZoneStay;

        private float _lastEvalTime = 0f;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;

            InitializeDefaultZonesIfEmpty();
        }

        private void InitializeDefaultZonesIfEmpty()
        {
            if (zones == null || zones.Count == 0)
            {
                zones = new List<GeofenceZone>
                {
                    new GeofenceZone
                    {
                        zoneId = "zone_haven_1",
                        zoneName = "Neon Haven (Safe Sanctum)",
                        zoneType = GeofenceZoneType.SafeZone,
                        centerLatitude = 37.8044,
                        centerLongitude = -122.2711,
                        radiusMeters = 65.0f,
                        zoneColor = new Color(0f, 1f, 0.6f, 0.4f),
                        description = "Peaceful sanctuary. Health regenerates and combat is disabled.",
                        rewardXp = 100
                    },
                    new GeofenceZone
                    {
                        zoneId = "zone_combat_1",
                        zoneName = "Cyber District Warzone",
                        zoneType = GeofenceZoneType.CombatZone,
                        centerLatitude = 37.8070,
                        centerLongitude = -122.2685,
                        radiusMeters = 90.0f,
                        zoneColor = new Color(1f, 0.2f, 0.4f, 0.4f),
                        description = "High-threat territory. Elite cyber skirmishes and bounties active.",
                        rewardXp = 250
                    },
                    new GeofenceZone
                    {
                        zoneId = "zone_loot_1",
                        zoneName = "Hidden Vault Rift",
                        zoneType = GeofenceZoneType.LootSanctuary,
                        centerLatitude = 37.8020,
                        centerLongitude = -122.2730,
                        radiusMeters = 50.0f,
                        zoneColor = new Color(1f, 0.85f, 0.1f, 0.4f),
                        description = "Rare spatial rift packed with high-tier tech caches and discovery runes.",
                        rewardXp = 150
                    }
                };
            }
        }

        private void Update()
        {
            if (Time.time - _lastEvalTime >= evaluationInterval)
            {
                _lastEvalTime = Time.time;
                EvaluateGeofences();
            }
        }

        private void EvaluateGeofences()
        {
            if (GPSLocationProvider.Instance == null || !GPSLocationProvider.Instance.isLocationReady) return;

            double pLat = GPSLocationProvider.Instance.CurrentLatitude;
            double pLon = GPSLocationProvider.Instance.CurrentLongitude;

            for (int i = 0; i < zones.Count; i++)
            {
                var z = zones[i];
                double distance = GeoCoordinateUtils.HaversineDistanceMeters(pLat, pLon, z.centerLatitude, z.centerLongitude);
                bool inside = distance <= z.radiusMeters;

                if (inside && !z.isPlayerInside)
                {
                    // Zone Entered
                    z.isPlayerInside = true;
                    z.lastEnteredTime = Time.time;
                    Debug.Log($"[Geofence] ENTERED ZONE: {z.zoneName} ({z.zoneType}) - Distance: {distance:F1}m");
                    OnZoneEntered?.Invoke(z);

                    // Floating text notification if manager available
                    if (FloatingTextManager.Instance != null && GPSLocationProvider.Instance != null)
                    {
                        Vector3 pPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
                        FloatingTextManager.Instance.SpawnPopup(pPos + Vector3.up * 2.2f, $"ENTERING: {z.zoneName.ToUpper()}", z.zoneColor);
                    }

                    // Audio chime
                    if (AudioManager.Instance != null)
                    {
                        AudioManager.Instance.PlayChime(z.zoneType == GeofenceZoneType.CombatZone ? 240f : 520f);
                    }
                }
                else if (!inside && z.isPlayerInside)
                {
                    // Zone Exited
                    z.isPlayerInside = false;
                    Debug.Log($"[Geofence] EXITED ZONE: {z.zoneName}");
                    OnZoneExited?.Invoke(z);

                    if (FloatingTextManager.Instance != null && GPSLocationProvider.Instance != null)
                    {
                        Vector3 pPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
                        FloatingTextManager.Instance.SpawnPopup(pPos + Vector3.up * 2.2f, $"EXITED: {z.zoneName}", Color.gray);
                    }
                }
                else if (inside && z.isPlayerInside)
                {
                    OnZoneStay?.Invoke(z);
                }
            }
        }

        public void AddCustomGeofence(string id, string name, GeofenceZoneType type, double lat, double lon, float radius, int xp = 50)
        {
            zones.Add(new GeofenceZone
            {
                zoneId = id,
                zoneName = name,
                zoneType = type,
                centerLatitude = lat,
                centerLongitude = lon,
                radiusMeters = radius,
                rewardXp = xp,
                zoneColor = type == GeofenceZoneType.CombatZone ? Color.red : (type == GeofenceZoneType.SafeZone ? Color.green : Color.yellow)
            });
        }

        private void OnDrawGizmos()
        {
            if (!debugDrawGizmos || zones == null) return;

            foreach (var z in zones)
            {
                Vector3 centerPos = GeoCoordinateUtils.GPSToUnityWorld(z.centerLatitude, z.centerLongitude);
                Gizmos.color = z.isPlayerInside ? Color.white : z.zoneColor;
                Gizmos.DrawWireSphere(centerPos, z.radiusMeters);
            }
        }
    }
}
