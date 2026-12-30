using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace TwoWords.Geospatial
{
    /// <summary>
    /// Displays Google VPS (Visual Positioning System) and Geospatial API status,
    /// tracking accuracy down to centimeters, and camera alignment metrics.
    /// </summary>
    public class GeospatialStatusHUD : MonoBehaviour
    {
        [Header("UI Text References")]
        public TextMeshProUGUI vpsStatusText;
        public TextMeshProUGUI horizontalAccuracyText;
        public TextMeshProUGUI headingAccuracyText;
        public TextMeshProUGUI coordinatesText;

        [Header("VPS Quality Indicator")]
        public Image vpsQualityBar;
        public Color highAccuracyColor = new Color(0.0f, 1.0f, 0.5f); // Neon Green
        public Color mediumAccuracyColor = new Color(1.0f, 0.8f, 0.0f); // Yellow
        public Color lowAccuracyColor = new Color(1.0f, 0.3f, 0.3f); // Red

        private void Update()
        {
            UpdateVPSHUD();
        }

        private void UpdateVPSHUD()
        {
            if (GeospatialLiveViewManager.Instance == null) return;

            var manager = GeospatialLiveViewManager.Instance;

            // Status label
            if (vpsStatusText != null)
            {
                switch (manager.trackingQuality)
                {
                    case VPSTrackingQuality.HighAccuracy_CentimeterVPS:
                        vpsStatusText.text = "VPS: LOCKED (Centimeter Accuracy)";
                        vpsStatusText.color = highAccuracyColor;
                        break;

                    case VPSTrackingQuality.Localizing_CameraSearch:
                        vpsStatusText.text = "VPS: Localizing with Street View...";
                        vpsStatusText.color = mediumAccuracyColor;
                        break;

                    case VPSTrackingQuality.LowAccuracy_GpsFallback:
                        vpsStatusText.text = "VPS: GPS Fallback (Standard Accuracy)";
                        vpsStatusText.color = mediumAccuracyColor;
                        break;

                    default:
                        vpsStatusText.text = "VPS: Initializing Camera...";
                        vpsStatusText.color = lowAccuracyColor;
                        break;
                }
            }

            // Accuracy displays
            if (horizontalAccuracyText != null)
            {
                if (manager.horizontalAccuracy < 1.0f)
                {
                    horizontalAccuracyText.text = $"H-Accuracy: ±{Mathf.RoundToInt(manager.horizontalAccuracy * 100)} cm";
                }
                else
                {
                    horizontalAccuracyText.text = $"H-Accuracy: ±{manager.horizontalAccuracy:F1} m";
                }
            }

            if (headingAccuracyText != null)
            {
                headingAccuracyText.text = $"Heading Accuracy: ±{manager.headingAccuracy:F1}°";
            }

            if (coordinatesText != null)
            {
                coordinatesText.text = $"Pose: {manager.liveLatitude:F6}, {manager.liveLongitude:F6}";
            }

            if (vpsQualityBar != null)
            {
                float quality = manager.isVpsTracking ? 1.0f : 0.4f;
                vpsQualityBar.fillAmount = quality;
                vpsQualityBar.color = manager.isVpsTracking ? highAccuracyColor : mediumAccuracyColor;
            }
        }
    }
}
