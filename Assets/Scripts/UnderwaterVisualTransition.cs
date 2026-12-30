using UnityEngine;

namespace TwoWords.Visuals
{
    /// <summary>
    /// UNIT 2: Smoothly transitions camera fog and ambient lighting when crossing
    /// below the translucent ocean surface (waterLevelY) into submerged 6-DOF space.
    /// </summary>
    public class UnderwaterVisualTransition : MonoBehaviour
    {
        [Header("Water Surface Reference")]
        public float waterLevelY = 0f;
        public Camera targetCamera;

        [Header("Underwater Fog & Lighting")]
        public Color underwaterFogColor = new Color(0.03f, 0.22f, 0.36f, 1f);
        public float underwaterFogDensity = 0.035f;
        public Color underwaterAmbientColor = new Color(0.08f, 0.28f, 0.40f, 1f);
        public float transitionSpeed = 6f;

        private bool _surfaceFogEnabled;
        private FogMode _surfaceFogMode;
        private Color _surfaceFogColor;
        private float _surfaceFogDensity;
        private Color _surfaceAmbientColor;
        private float _submergedBlend;
        private bool _capturedSurfaceSettings;

        private void Start()
        {
            if (targetCamera == null)
            {
                targetCamera = Camera.main;
            }

            var parity = FindFirstObjectByType<UnitySubmergedWorldParity>();
            if (parity != null)
            {
                waterLevelY = parity.waterLevelY;
            }

            CaptureSurfaceSettings();
        }

        private void CaptureSurfaceSettings()
        {
            _surfaceFogEnabled = RenderSettings.fog;
            _surfaceFogMode = RenderSettings.fogMode;
            _surfaceFogColor = RenderSettings.fogColor;
            _surfaceFogDensity = RenderSettings.fogDensity;
            _surfaceAmbientColor = RenderSettings.ambientLight;
            _capturedSurfaceSettings = true;
        }

        private void LateUpdate()
        {
            if (targetCamera == null)
            {
                targetCamera = Camera.main;
                if (targetCamera == null) return;
            }

            if (!_capturedSurfaceSettings)
            {
                CaptureSurfaceSettings();
            }

            bool isUnderwater = targetCamera.transform.position.y < waterLevelY;
            float targetBlend = isUnderwater ? 1f : 0f;
            _submergedBlend = Mathf.MoveTowards(_submergedBlend, targetBlend, Time.deltaTime * transitionSpeed);

            if (_submergedBlend > 0.001f)
            {
                RenderSettings.fog = true;
                RenderSettings.fogMode = FogMode.ExponentialSquared;
                RenderSettings.fogColor = Color.Lerp(_surfaceFogColor, underwaterFogColor, _submergedBlend);
                RenderSettings.fogDensity = Mathf.Lerp(_surfaceFogDensity, underwaterFogDensity, _submergedBlend);
                RenderSettings.ambientLight = Color.Lerp(_surfaceAmbientColor, underwaterAmbientColor, _submergedBlend);
            }
            else
            {
                RestoreSurfaceSettings();
            }
        }

        private void RestoreSurfaceSettings()
        {
            if (!_capturedSurfaceSettings) return;
            RenderSettings.fog = _surfaceFogEnabled;
            RenderSettings.fogMode = _surfaceFogMode;
            RenderSettings.fogColor = _surfaceFogColor;
            RenderSettings.fogDensity = _surfaceFogDensity;
            RenderSettings.ambientLight = _surfaceAmbientColor;
        }

        private void OnDisable()
        {
            RestoreSurfaceSettings();
        }
    }
}
