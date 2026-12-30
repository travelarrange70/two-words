using UnityEngine;

namespace TwoWords.Cameras
{
    /// <summary>
    /// Third-person chase camera controller modeled after Pokémon GO and GTA V isometric map cameras.
    /// Supports follow damping, orbit rotation, pinch-to-zoom, and smooth framing.
    /// </summary>
    public class ThirdPersonMapCameraController : MonoBehaviour
    {
        [Header("Target Follow")]
        public Transform target;
        [Tooltip("Follow distance behind avatar.")]
        public float defaultDistance = 22.0f;
        [Tooltip("Height above avatar.")]
        public float defaultHeight = 15.0f;
        public float followSmoothTime = 0.15f;
        public float rotationSmoothSpeed = 8.0f;

        [Header("Zoom & Tilt (Pinch / Scroll)")]
        public float minDistance = 8.0f;
        public float maxDistance = 60.0f;
        public float zoomSensitivity = 4.0f;

        [Header("Orbit Rotation (Swipe / Drag)")]
        public float orbitSensitivity = 3.0f;
        public bool autoAlignWithPlayerHeading = false;

        private float _currentDistance;
        private float _currentHeight;
        private float _orbitAngle = 0f;
        private Vector3 _velocity;

        private void Start()
        {
            _currentDistance = defaultDistance;
            _currentHeight = defaultHeight;

            if (target != null)
            {
                transform.position = CalculateTargetPosition();
                transform.rotation = CalculateTargetRotation();
            }
        }

        private void LateUpdate()
        {
            if (target == null) return;

            HandleInput();

            Vector3 targetPos = CalculateTargetPosition();
            transform.position = Vector3.SmoothDamp(transform.position, targetPos, ref _velocity, followSmoothTime);

            Quaternion targetRot = CalculateTargetRotation();
            transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, Time.deltaTime * rotationSmoothSpeed);
        }

        private void HandleInput()
        {
            // 1. Mouse Scroll Wheel Zoom
            float scroll = Input.GetAxis("Mouse ScrollWheel");
            if (Mathf.Abs(scroll) > 0.01f)
            {
                _currentDistance = Mathf.Clamp(_currentDistance - scroll * zoomSensitivity * 15f, minDistance, maxDistance);
                _currentHeight = _currentDistance * 0.65f;
            }

            // 2. Mouse Drag Orbit (Right click or Middle click)
            if (Input.GetMouseButton(1) || Input.GetMouseButton(2))
            {
                float deltaX = Input.GetAxis("Mouse X");
                _orbitAngle += deltaX * orbitSensitivity;
            }

            // 3. Mobile Touch Pinch & Rotate
            if (Input.touchCount == 2)
            {
                Touch t0 = Input.GetTouch(0);
                Touch t1 = Input.GetTouch(1);

                Vector2 t0Prev = t0.position - t0.deltaPosition;
                Vector2 t1Prev = t1.position - t1.deltaPosition;

                float prevTouchDeltaMag = (t0Prev - t1Prev).magnitude;
                float touchDeltaMag = (t0.position - t1.position).magnitude;

                float deltaMagnitudeDiff = prevTouchDeltaMag - touchDeltaMag;
                _currentDistance = Mathf.Clamp(_currentDistance + deltaMagnitudeDiff * 0.05f, minDistance, maxDistance);
                _currentHeight = _currentDistance * 0.65f;
            }
            else if (Input.touchCount == 1)
            {
                Touch touch = Input.GetTouch(0);
                if (touch.phase == TouchPhase.Moved && touch.position.y < Screen.height * 0.8f)
                {
                    _orbitAngle += touch.deltaPosition.x * 0.2f;
                }
            }
        }

        private Vector3 CalculateTargetPosition()
        {
            float baseAngle = autoAlignWithPlayerHeading ? target.eulerAngles.y : 0f;
            float totalAngle = baseAngle + _orbitAngle;

            Quaternion rot = Quaternion.Euler(0f, totalAngle, 0f);
            Vector3 offset = rot * new Vector3(0f, _currentHeight, -_currentDistance);
            return target.position + offset;
        }

        private Quaternion CalculateTargetRotation()
        {
            Vector3 lookAtPoint = target.position + Vector3.up * 1.5f;
            Vector3 forward = (lookAtPoint - transform.position).normalized;
            return Quaternion.LookRotation(forward, Vector3.up);
        }

        /// <summary>
        /// Resets the camera orientation back to facing North (like clicking the compass button in Pokémon GO).
        /// </summary>
        public void ResetToNorth()
        {
            _orbitAngle = 0f;
        }
    }
}
