using UnityEngine;

namespace TwoWords.Gameplay
{
    public class PlayerAvatarController : MonoBehaviour
    {
        [Header("Movement & Smoothing")]
        [Tooltip("Interpolation speed to prevent GPS discrete jitter.")]
        public float positionLerpSpeed = 6.0f;
        public float rotationLerpSpeed = 10.0f;
        public float movementThreshold = 0.05f;

        [Header("Visual References")]
        public GameObject avatarModel;
        public GameObject groundPulseRing;

        [Header("Animation (Optional)")]
        public Animator animator;
        public string speedParamName = "Speed";
        public string isMovingParamName = "IsMoving";

        private Vector3 _targetPosition;
        private Quaternion _targetRotation;
        private Vector3 _lastFramePosition;
        private float _currentSpeed = 0f;

        private void Start()
        {
            _targetPosition = transform.position;
            _targetRotation = transform.rotation;
            _lastFramePosition = transform.position;

            if (animator == null)
            {
                animator = GetComponentInChildren<Animator>();
            }

            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated += HandleLocationUpdated;
                GPSLocationProvider.Instance.OnHeadingUpdated += HandleHeadingUpdated;

                if (GPSLocationProvider.Instance.isLocationReady)
                {
                    Vector3 initPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
                    transform.position = initPos;
                    _targetPosition = initPos;
                }
            }
        }

        private void OnDestroy()
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= HandleLocationUpdated;
                GPSLocationProvider.Instance.OnHeadingUpdated -= HandleHeadingUpdated;
            }
        }

        private void Update()
        {
            // Smoothly lerp position towards target GPS world position
            transform.position = Vector3.Lerp(transform.position, _targetPosition, Time.deltaTime * positionLerpSpeed);

            // Smoothly rotate towards heading
            transform.rotation = Quaternion.Slerp(transform.rotation, _targetRotation, Time.deltaTime * rotationLerpSpeed);

            // Calculate instantaneous movement speed
            float displacement = Vector3.Distance(transform.position, _lastFramePosition);
            _currentSpeed = displacement / Mathf.Max(Time.deltaTime, 0.001f);
            _lastFramePosition = transform.position;

            UpdateAnimator();
        }

        private void HandleLocationUpdated(Vector3 unityPosition, double lat, double lon)
        {
            // If teleported or first startup, snap directly
            if (Vector3.Distance(transform.position, unityPosition) > 100f)
            {
                transform.position = unityPosition;
            }

            _targetPosition = unityPosition;
        }

        private void HandleHeadingUpdated(float compassHeading)
        {
            _targetRotation = Quaternion.Euler(0f, compassHeading, 0f);
        }

        private void UpdateAnimator()
        {
            if (animator == null) return;

            bool isMoving = _currentSpeed > movementThreshold;
            animator.SetFloat(speedParamName, _currentSpeed);
            animator.SetBool(isMovingParamName, isMoving);
        }
    }
}
