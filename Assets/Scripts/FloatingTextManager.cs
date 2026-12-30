using TMPro;
using TwoWords.Gameplay;
using UnityEngine;

namespace TwoWords.UI
{
    /// <summary>
    /// Spawns animated floating 3D world-space text popups (+100 XP, Level Up, Discovery)
    /// at the location of collected items or above the player avatar.
    /// </summary>
    public class FloatingTextManager : MonoBehaviour
    {
        public static FloatingTextManager Instance { get; private set; }

        [Header("Text Settings")]
        public float floatSpeed = 2.0f;
        public float lifetime = 1.5f;
        public Color defaultTextColor = new Color(1f, 0.9f, 0.2f); // Gold

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        private void Start()
        {
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnItemCollected += HandleItemCollected;
                GameManager.Instance.OnPOIEnteredRange += HandlePOIEntered;
            }
        }

        private void OnDestroy()
        {
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnItemCollected -= HandleItemCollected;
                GameManager.Instance.OnPOIEnteredRange -= HandlePOIEntered;
            }
        }

        private void HandleItemCollected(string itemName)
        {
            Vector3 playerPos = GPSLocationProvider.Instance != null
                ? GPSLocationProvider.Instance.GetPlayerUnityPosition()
                : Vector3.zero;

            SpawnFloatingText($"+100 XP\n{itemName}", playerPos + Vector3.up * 2.0f, defaultTextColor);
        }

        private void HandlePOIEntered(string poiTitle)
        {
            Vector3 playerPos = GPSLocationProvider.Instance != null
                ? GPSLocationProvider.Instance.GetPlayerUnityPosition()
                : Vector3.zero;

            SpawnFloatingText($"DISCOVERED\n{poiTitle}", playerPos + Vector3.up * 2.5f, new Color(0f, 1f, 0.9f));
        }

        public void SpawnPopup(Vector3 worldPosition, string text, Color color)
        {
            SpawnFloatingText(text, worldPosition, color);
        }

        public void SpawnFloatingText(string text, Vector3 worldPosition, Color color)
        {
            GameObject textObj = new GameObject("FloatingText_Popup");
            textObj.transform.position = worldPosition;

            TextMeshPro tmpro = textObj.AddComponent<TextMeshPro>();
            tmpro.text = text;
            tmpro.fontSize = 6;
            tmpro.alignment = TextAlignmentOptions.Center;
            tmpro.color = color;
            tmpro.fontStyle = FontStyles.Bold;

            FloatingTextAnimator anim = textObj.AddComponent<FloatingTextAnimator>();
            anim.floatSpeed = floatSpeed;
            anim.lifetime = lifetime;
        }
    }

    public class FloatingTextAnimator : MonoBehaviour
    {
        public float floatSpeed = 2.0f;
        public float lifetime = 1.5f;

        private TextMeshPro _text;
        private Camera _mainCamera;
        private float _elapsed = 0f;
        private Color _initialColor;

        private void Start()
        {
            _text = GetComponent<TextMeshPro>();
            _mainCamera = Camera.main;
            if (_text != null)
            {
                _initialColor = _text.color;
            }
        }

        private void LateUpdate()
        {
            if (_mainCamera == null) _mainCamera = Camera.main;

            _elapsed += Time.deltaTime;
            float progress = _elapsed / lifetime;

            // Rise upward
            transform.position += Vector3.up * (floatSpeed * Time.deltaTime);

            // Billboard towards camera
            if (_mainCamera != null)
            {
                transform.rotation = Quaternion.LookRotation(transform.position - _mainCamera.transform.position);
            }

            // Fade out
            if (_text != null)
            {
                Color c = _initialColor;
                c.a = Mathf.Lerp(1f, 0f, progress);
                _text.color = c;
            }

            if (_elapsed >= lifetime)
            {
                Destroy(gameObject);
            }
        }
    }
}
