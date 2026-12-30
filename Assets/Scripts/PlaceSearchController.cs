using System;
using System.Collections;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.Networking;

namespace TwoWords.Navigation
{
    [System.Serializable]
    public struct PresetLocation
    {
        public string cityName;
        public double latitude;
        public double longitude;
    }

    /// <summary>
    /// Search and teleport anywhere in the world.
    /// Supports preset famous locations and online geocoding search for testing any GPS city.
    /// </summary>
    public class PlaceSearchController : MonoBehaviour
    {
        [Header("UI Input")]
        public TMP_InputField searchInputField;

        [Header("Preset Testing Locations")]
        public List<PresetLocation> presetLocations = new List<PresetLocation>()
        {
            new PresetLocation { cityName = "San Francisco (Ferry Building)", latitude = 37.7955, longitude = -122.3937 },
            new PresetLocation { cityName = "New York (Times Square)", latitude = 40.7580, longitude = -73.9855 },
            new PresetLocation { cityName = "Tokyo (Shibuya Crossing)", latitude = 35.6595, longitude = 139.7004 },
            new PresetLocation { cityName = "Paris (Eiffel Tower)", latitude = 48.8584, longitude = 2.2945 },
            new PresetLocation { cityName = "London (Big Ben)", latitude = 51.5007, longitude = -0.1246 }
        };

        public void TeleportToPresetIndex(int index)
        {
            if (index >= 0 && index < presetLocations.Count)
            {
                var loc = presetLocations[index];
                TeleportPlayerToGPS(loc.latitude, loc.longitude, loc.cityName);
            }
        }

        public void OnSearchSubmitted()
        {
            if (searchInputField == null || string.IsNullOrWhiteSpace(searchInputField.text)) return;

            string query = searchInputField.text.Trim();

            // Check if user entered raw Lat/Lon format: "37.7749, -122.4194"
            string[] parts = query.Split(new char[] { ',', ' ' }, StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length == 2 && double.TryParse(parts[0], out double lat) && double.TryParse(parts[1], out double lon))
            {
                TeleportPlayerToGPS(lat, lon, "Custom Coordinates");
                return;
            }

            // Search online via OpenStreetMap Nominatim Geocoding API
            StartCoroutine(SearchOnlineGeocodeCoroutine(query));
        }

        private IEnumerator SearchOnlineGeocodeCoroutine(string query)
        {
            string url = $"https://nominatim.openstreetmap.org/search?format=json&q={UnityWebRequest.EscapeURL(query)}&limit=1";
            using (UnityWebRequest req = UnityWebRequest.Get(url))
            {
                req.SetRequestHeader("User-Agent", "UnityTwoWordsApp/1.0 (GPS Map Demo)");
                yield return req.SendWebRequest();

                if (req.result == UnityWebRequest.Result.Success)
                {
                    string json = req.downloadHandler.text;
                    if (json.StartsWith("[") && json.Length > 2)
                    {
                        // Parse simple Lat/Lon from JSON response
                        int latIdx = json.IndexOf("\"lat\":\"", StringComparison.Ordinal);
                        int lonIdx = json.IndexOf("\"lon\":\"", StringComparison.Ordinal);

                        if (latIdx != -1 && lonIdx != -1)
                        {
                            string latStr = json.Substring(latIdx + 7, json.IndexOf("\"", latIdx + 7) - (latIdx + 7));
                            string lonStr = json.Substring(lonIdx + 7, json.IndexOf("\"", lonIdx + 7) - (lonIdx + 7));

                            if (double.TryParse(latStr, out double lat) && double.TryParse(lonStr, out double lon))
                            {
                                TeleportPlayerToGPS(lat, lon, query);
                                yield break;
                            }
                        }
                    }
                    Debug.LogWarning($"[PlaceSearchController] Location not found for '{query}'");
                }
                else
                {
                    Debug.LogWarning($"[PlaceSearchController] Geocoding request failed: {req.error}");
                }
            }
        }

        public void TeleportPlayerToGPS(double latitude, double longitude, string locationName = "")
        {
            if (GPSLocationProvider.Instance != null)
            {
                Debug.Log($"<color=#00FF99>[PlaceSearchController] Teleporting to {locationName}: ({latitude:F5}, {longitude:F5})</color>");

                // Rebase origin to new destination
                GPSLocationProvider.Instance.originLatitude = latitude;
                GPSLocationProvider.Instance.originLongitude = longitude;
                GPSLocationProvider.Instance.currentLatitude = latitude;
                GPSLocationProvider.Instance.currentLongitude = longitude;

                // Trigger map refresh and POI respawn
                if (MapRendering.MapTileManager.Instance != null)
                {
                    Vector3 newPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
                    // Tile Manager will automatically download new tiles for this location
                }

                if (Gameplay.MapPOIController.Instance != null)
                {
                    Gameplay.MapPOIController.Instance.SpawnAllPOIsInWorld();
                }
            }
        }
    }
}
