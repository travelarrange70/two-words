using UnityEngine;

namespace TwoWords.Physics6DOF
{
    public enum VesselControlMode
    {
        SurfaceBoatMode,
        Submerged6DOFMode
    }

    /// <summary>
    /// UNIT 3: Modular 6-DOF underwater exploration mode.
    /// Press I to toggle between SurfaceBoatMode and Submerged6DOFMode with smooth
    /// dive buoyancy, full 6-DOF controls (surge, sway, heave, pitch, yaw, roll),
    /// and street-level collision tuning.
    /// </summary>
    public class Submerged6DOFMode : MonoBehaviour
    {
        [Header("Mode & Input")]
        public VesselControlMode currentMode = VesselControlMode.SurfaceBoatMode;
        public KeyCode toggleKey = KeyCode.I;

        [Header("Buoyancy & Depth Bounds")]
        public float waterLevelY = 0f;
        public float initialDiveDepthY = -160f; // web: playerController dive target -160
        public float streetLevelFloorY = -319.5f; // web: vertical clamp floor -319.5 (seabed -320 + 0.5)
        public float buoyancyLerpSpeed = 3.5f;

        [Header("6-DOF Linear Speeds (m/s)")]
        public float surgeSpeed = 12f;
        public float swaySpeed = 8f;
        public float heaveSpeed = 7f;
        public float linearDamping = 5f;

        [Header("6-DOF Angular Speeds (deg/s)")]
        public float pitchSpeed = 60f;
        public float yawSpeed = 80f;
        public float rollSpeed = 70f;

        [Header("Street-Level Collision Tuning")]
        public float vesselCollisionRadius = 1.2f;
        public LayerMask collisionMask = ~0;

        private Vector3 _velocity;
        private bool _isDivingToInitialDepth;

        private void Start()
        {
            var parity = FindFirstObjectByType<UnitySubmergedWorldParity>();
            if (parity != null)
            {
                waterLevelY = parity.waterLevelY;
                streetLevelFloorY = parity.seabedLevelY + 0.5f;
            }
        }

        private void Update()
        {
            if (Input.GetKeyDown(toggleKey))
            {
                ToggleMode();
            }

            if (currentMode == VesselControlMode.Submerged6DOFMode)
            {
                UpdateSubmerged6DOF();
            }
            else
            {
                UpdateSurfaceBuoyancy();
            }
        }

        public void ToggleMode()
        {
            if (currentMode == VesselControlMode.SurfaceBoatMode)
            {
                currentMode = VesselControlMode.Submerged6DOFMode;
                _isDivingToInitialDepth = transform.position.y > initialDiveDepthY;
            }
            else
            {
                currentMode = VesselControlMode.SurfaceBoatMode;
                _isDivingToInitialDepth = false;
                _velocity = Vector3.zero;
            }
        }

        private void UpdateSurfaceBuoyancy()
        {
            Vector3 pos = transform.position;
            if (Mathf.Abs(pos.y - waterLevelY) > 0.02f)
            {
                pos.y = Mathf.Lerp(pos.y, waterLevelY, Time.deltaTime * buoyancyLerpSpeed);
                transform.position = pos;
            }

            // Smoothly level pitch and roll when returning to surface boat mode
            Vector3 euler = transform.eulerAngles;
            Quaternion targetRot = Quaternion.Euler(0f, euler.y, 0f);
            transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, Time.deltaTime * buoyancyLerpSpeed);
        }

        private void UpdateSubmerged6DOF()
        {
            float dt = Time.deltaTime;

            // 1. Rotational 6-DOF (Pitch, Yaw, Roll)
            float pitchInput = (Input.GetKey(KeyCode.R) ? 1f : 0f) - (Input.GetKey(KeyCode.F) ? 1f : 0f);
            float yawInput = (Input.GetKey(KeyCode.RightArrow) ? 1f : 0f) - (Input.GetKey(KeyCode.LeftArrow) ? 1f : 0f);
            float rollInput = (Input.GetKey(KeyCode.Z) ? 1f : 0f) - (Input.GetKey(KeyCode.C) ? 1f : 0f);

            transform.Rotate(Vector3.right, -pitchInput * pitchSpeed * dt, Space.Self);
            transform.Rotate(Vector3.up, yawInput * yawSpeed * dt, Space.Self);
            transform.Rotate(Vector3.forward, rollInput * rollSpeed * dt, Space.Self);

            // 2. Translational 6-DOF (Surge, Sway, Heave)
            float surgeInput = (Input.GetKey(KeyCode.W) || Input.GetKey(KeyCode.UpArrow) ? 1f : 0f)
                             - (Input.GetKey(KeyCode.S) || Input.GetKey(KeyCode.DownArrow) ? 1f : 0f);
            float swayInput = (Input.GetKey(KeyCode.D) ? 1f : 0f) - (Input.GetKey(KeyCode.A) ? 1f : 0f);
            float heaveInput = (Input.GetKey(KeyCode.Space) || Input.GetKey(KeyCode.E) ? 1f : 0f)
                             - (Input.GetKey(KeyCode.LeftControl) || Input.GetKey(KeyCode.Q) ? 1f : 0f);

            Vector3 desiredVel = transform.forward * (surgeInput * surgeSpeed)
                               + transform.right * (swayInput * swaySpeed)
                               + transform.up * (heaveInput * heaveSpeed);

            _velocity = Vector3.Lerp(_velocity, desiredVel, dt * linearDamping);
            Vector3 deltaMove = _velocity * dt;

            // Smooth initial dive buoyancy when first submerging
            if (_isDivingToInitialDepth)
            {
                float nextY = Mathf.Lerp(transform.position.y, initialDiveDepthY, dt * buoyancyLerpSpeed);
                deltaMove.y += nextY - transform.position.y;
                if (Mathf.Abs(transform.position.y - initialDiveDepthY) < 0.25f || Mathf.Abs(heaveInput) > 0.01f)
                {
                    _isDivingToInitialDepth = false;
                }
            }

            // 3. Street-level collision tuning
            if (deltaMove.sqrMagnitude > 0.00001f)
            {
                if (Physics.SphereCast(transform.position, vesselCollisionRadius, deltaMove.normalized,
                    out RaycastHit hit, deltaMove.magnitude, collisionMask, QueryTriggerInteraction.Ignore))
                {
                    deltaMove = Vector3.ProjectOnPlane(deltaMove, hit.normal);
                }
            }

            Vector3 nextPos = transform.position + deltaMove;
            nextPos.y = Mathf.Clamp(nextPos.y, streetLevelFloorY, waterLevelY);
            transform.position = nextPos;
        }
    }
}
