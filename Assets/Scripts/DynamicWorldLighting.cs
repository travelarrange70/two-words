using System;
using UnityEngine;

namespace TwoWords.Visuals
{
    public enum LightingPreset
    {
        Day,
        Sunset_GoldenHour,
        Night,
        Cyberpunk_Neon,
        AutoSyncWithRealTime
    }

    /// <summary>
    /// Manages real-time day/night atmosphere, sun angle, ambient lighting,
    /// and visual style presets (Pokémon GO daytime vs GTA V sunset/night).
    /// </summary>
    public class DynamicWorldLighting : MonoBehaviour
    {
        public static DynamicWorldLighting Instance { get; private set; }

        [Header("Lighting Preset")]
        public LightingPreset activePreset = LightingPreset.Day;
        public Light sunLight;

        [Header("Lighting Colors")]
        public Color daySunColor = new Color(1.0f, 0.96f, 0.88f);
        public Color dayAmbientColor = new Color(0.6f, 0.7f, 0.8f);

        public Color sunsetSunColor = new Color(1.0f, 0.45f, 0.2f);
        public Color sunsetAmbientColor = new Color(0.5f, 0.3f, 0.4f);

        public Color nightSunColor = new Color(0.2f, 0.3f, 0.5f);
        public Color nightAmbientColor = new Color(0.08f, 0.1f, 0.15f);

        public Color neonSunColor = new Color(0.0f, 0.8f, 1.0f);
        public Color neonAmbientColor = new Color(0.1f, 0.05f, 0.2f);

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;

            if (sunLight == null)
            {
                sunLight = RenderSettings.sun ?? FindFirstObjectByType<Light>();
            }
        }

        private void Start()
        {
            ApplyLightingPreset(activePreset);
        }

        private void Update()
        {
            if (activePreset == LightingPreset.AutoSyncWithRealTime)
            {
                UpdateRealTimeSun();
            }
        }

        public void ApplyLightingPreset(LightingPreset preset)
        {
            activePreset = preset;
            if (sunLight == null) return;

            switch (preset)
            {
                case LightingPreset.Day:
                    sunLight.color = daySunColor;
                    sunLight.intensity = 1.2f;
                    sunLight.transform.rotation = Quaternion.Euler(50f, -30f, 0f);
                    RenderSettings.ambientLight = dayAmbientColor;
                    break;

                case LightingPreset.Sunset_GoldenHour:
                    sunLight.color = sunsetSunColor;
                    sunLight.intensity = 1.0f;
                    sunLight.transform.rotation = Quaternion.Euler(15f, -80f, 0f);
                    RenderSettings.ambientLight = sunsetAmbientColor;
                    break;

                case LightingPreset.Night:
                    sunLight.color = nightSunColor;
                    sunLight.intensity = 0.3f;
                    sunLight.transform.rotation = Quaternion.Euler(60f, 120f, 0f);
                    RenderSettings.ambientLight = nightAmbientColor;
                    break;

                case LightingPreset.Cyberpunk_Neon:
                    sunLight.color = neonSunColor;
                    sunLight.intensity = 0.7f;
                    sunLight.transform.rotation = Quaternion.Euler(45f, 45f, 0f);
                    RenderSettings.ambientLight = neonAmbientColor;
                    break;

                case LightingPreset.AutoSyncWithRealTime:
                    UpdateRealTimeSun();
                    break;
            }
        }

        private void UpdateRealTimeSun()
        {
            if (sunLight == null) return;

            DateTime now = DateTime.Now;
            float hourProgress = (float)(now.Hour + now.Minute / 60.0 + now.Second / 3600.0);

            // Sun rotation across 24h cycle (0h = midnight, 12h = noon)
            float sunAngle = (hourProgress / 24.0f) * 360.0f - 90.0f;
            sunLight.transform.rotation = Quaternion.Euler(sunAngle, 170.0f, 0f);

            // Interpolate color and intensity based on elevation angle
            if (hourProgress >= 6f && hourProgress <= 18f)
            {
                float dayFraction = Mathf.Sin((hourProgress - 6f) / 12f * Mathf.PI);
                sunLight.intensity = Mathf.Lerp(0.3f, 1.2f, dayFraction);
                sunLight.color = Color.Lerp(sunsetSunColor, daySunColor, dayFraction);
            }
            else
            {
                sunLight.intensity = 0.25f;
                sunLight.color = nightSunColor;
            }
        }
    }
}
