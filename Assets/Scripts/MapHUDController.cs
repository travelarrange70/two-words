using TMPro;
using TwoWords.Cameras;
using UnityEngine;
using UnityEngine.UI;

namespace TwoWords.UI
{
    public class MapHUDController : MonoBehaviour
    {
        [Header("UI Text Displays")]
        public TextMeshProUGUI gpsCoordinatesText;
        public TextMeshProUGUI compassHeadingText;
        public TextMeshProUGUI currentModeText;

        [Header("Buttons")]
        public Button switchViewButton;
        public Button resetNorthButton;
        public RectTransform compassNeedleImage;

        [Header("Camera Reference")]
        public ThirdPersonMapCameraController mapCameraController;

        private void Start()
        {
            if (switchViewButton != null)
            {
                switchViewButton.onClick.AddListener(OnSwitchViewClicked);
            }

            if (resetNorthButton != null)
            {
                resetNorthButton.onClick.AddListener(OnResetNorthClicked);
            }
        }

        private void Update()
        {
            UpdateHUDInfo();
        }

        private void UpdateHUDInfo()
        {
            if (GPSLocationProvider.Instance != null && GPSLocationProvider.Instance.isLocationReady)
            {
                if (gpsCoordinatesText != null)
                {
                    gpsCoordinatesText.text = $"GPS: {GPSLocationProvider.Instance.currentLatitude:F5}, {GPSLocationProvider.Instance.currentLongitude:F5}";
                }

                if (compassHeadingText != null)
                {
                    compassHeadingText.text = $"Heading: {Mathf.RoundToInt(GPSLocationProvider.Instance.currentHeading)}°";
                }

                if (compassNeedleImage != null)
                {
                    compassNeedleImage.localRotation = Quaternion.Euler(0f, 0f, GPSLocationProvider.Instance.currentHeading);
                }
            }

            if (currentModeText != null && ViewModeManager.Instance != null)
            {
                currentModeText.text = ViewModeManager.Instance.activeMode == MapViewMode.LiveView_AR
                    ? "Mode: Google Maps 'Live View' (AR)"
                    : "Mode: Pokémon GO / GTA V (3D Map)";
            }
        }

        private void OnSwitchViewClicked()
        {
            if (ViewModeManager.Instance != null)
            {
                ViewModeManager.Instance.ToggleMode();
            }
        }

        private void OnResetNorthClicked()
        {
            if (mapCameraController != null)
            {
                mapCameraController.ResetToNorth();
            }
        }
    }
}
