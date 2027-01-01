using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

namespace TwoWords.UI
{
    /// <summary>
    /// Circular Radar / Mini-Map overlay (Pokémon GO / GTA V style).
    /// Displays player heading and real-time blips for nearby POIs and collectibles.
    /// </summary>
    public class RadarMinimapOverlay : MonoBehaviour
    {
        [Header("Radar Settings")]
        [Tooltip("Real-world radius in meters mapped to the edge of the radar circle.")]
        public float radarRadiusMeters = 150.0f;
        public RectTransform radarPanel;
        public RectTransform playerBlip;
        public GameObject blipPrefab;

        [Header("Radar Sweep (Optional)")]
        public RectTransform sweepNeedle;
        public float sweepSpeed = 120.0f; // degrees per second

        private readonly List<GameObject> _activeBlips = new List<GameObject>();

        private void Update()
        {
            if (radarPanel == null) return;

            UpdatePlayerBlip();
            UpdateSweep();
            UpdateRadarBlips();
        }

        private void UpdatePlayerBlip()
        {
            if (GPSLocationProvider.Instance != null && playerBlip != null)
            {
                // Rotate player blip needle with compass heading
                playerBlip.localRotation = Quaternion.Euler(0f, 0f, -GPSLocationProvider.Instance.currentHeading);
            }
        }

        private void UpdateSweep()
        {
            if (sweepNeedle != null)
            {
                sweepNeedle.Rotate(0f, 0f, -sweepSpeed * Time.deltaTime);
            }
        }

        private void UpdateRadarBlips()
        {
            if (GPSLocationProvider.Instance == null || !GPSLocationProvider.Instance.isLocationReady) return;

            Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
            float radarUiRadius = radarPanel.rect.width * 0.5f;

            // Find all interactable objects/collectibles in scene
            var collectibles = FindObjectsByType<Gameplay.CollectibleItem>(FindObjectsSortMode.None);

            // Re-sync blip pool count
            while (_activeBlips.Count < collectibles.Length)
            {
                GameObject newBlip = blipPrefab != null
                    ? Instantiate(blipPrefab, radarPanel)
                    : CreateDefaultBlipImage();
                _activeBlips.Add(newBlip);
            }

            for (int i = 0; i < _activeBlips.Count; i++)
            {
                if (i < collectibles.Length && collectibles[i] != null)
                {
                    _activeBlips[i].SetActive(true);

                    Vector3 itemPos = collectibles[i].transform.position;
                    Vector3 delta = itemPos - playerPos;

                    float distMeters = new Vector2(delta.x, delta.z).magnitude;

                    if (distMeters <= radarRadiusMeters)
                    {
                        // Map delta meters to UI coordinates inside the circle
                        float normX = delta.x / radarRadiusMeters;
                        float normZ = delta.z / radarRadiusMeters;

                        // Rotate according to heading if radar is compass-aligned
                        Vector2 uiPos = new Vector2(normX * radarUiRadius, normZ * radarUiRadius);
                        RectTransform blipRt = _activeBlips[i].GetComponent<RectTransform>();
                        blipRt.anchoredPosition = uiPos;

                        // MMORPG-style vertical elevation cue (GW2 / FFXIV pattern):
                        // tint & fade blips based on vertical delta (above = cyan, below = amber, same-plane = emerald).
                        Image blipImg = _activeBlips[i].GetComponent<Image>();
                        if (blipImg != null)
                        {
                            float dy = delta.y;
                            float alpha = Mathf.Clamp(1f - Mathf.Abs(dy) / 160f, 0.35f, 1f);
                            if (dy > 4f)
                            {
                                blipImg.color = new Color(0.4f, 0.95f, 1f, alpha);
                                blipRt.localScale = Vector3.one * 0.85f;
                            }
                            else if (dy < -4f)
                            {
                                blipImg.color = new Color(1f, 0.7f, 0.25f, alpha);
                                blipRt.localScale = Vector3.one * 0.85f;
                            }
                            else
                            {
                                blipImg.color = new Color(0.3f, 1f, 0.55f, 1f);
                                blipRt.localScale = Vector3.one * 1.15f;
                            }
                        }
                    }
                    else
                    {
                        _activeBlips[i].SetActive(false);
                    }
                }
                else
                {
                    _activeBlips[i].SetActive(false);
                }
            }
        }

        private GameObject CreateDefaultBlipImage()
        {
            GameObject blip = new GameObject("RadarBlip_Auto");
            blip.transform.SetParent(radarPanel, false);

            Image img = blip.AddComponent<Image>();
            img.color = new Color(1f, 0.85f, 0f, 0.9f); // Gold / Yellow blip

            RectTransform rt = blip.GetComponent<RectTransform>();
            rt.sizeDelta = new Vector2(10f, 10f);
            return blip;
        }
    }
}
