using UnityEngine;

namespace TwoWords.Physics6DOF
{
    /// <summary>
    /// Free-swim locomotion for the disembarked avatar.
    ///
    /// Movement is full 3D: W/S surge, A/D sway, Space/Ctrl heave, with mouse (when the
    /// cursor is locked) or arrow keys for yaw/pitch and Q/E for roll. The same
    /// SubmergedDiveBounds provider the submarine uses keeps the avatar inside the water
    /// volume and out of building footprints; the seabed collider provides the physical
    /// floor stop and axis-separated sliding lets the avatar swim along surfaces.
    /// </summary>
    public class FreeSwimController : MonoBehaviour
    {
        [Header("Movement (m/s)")]
        public float swimSpeed = 9f;
        public float acceleration = 6f;
        public bool neutralBuoyancy = true;
        public float neutralBuoyancyStrength = 0.35f;
        public float neutralDepth = -60f;

        [Header("Rotation (deg/s)")]
        public float yawSpeed = 90f;
        public float pitchSpeed = 75f;
        public float rollSpeed = 70f;

        [Header("Collision & Bounds")]
        public float collisionRadius = 0.45f;
        public LayerMask collisionMask = ~0;
        public SubmergedDiveBounds bounds;
        public float floorClearance = 0.6f;
        public float ceilingClearance = 0.6f;

        private Vector3 _velocity;
        private bool _controlEnabled = true;

        public bool ControlEnabled => _controlEnabled;

        public void SetControlEnabled(bool value)
        {
            _controlEnabled = value;
            if (!value) _velocity = Vector3.zero;
        }

        public void SetNeutralDepth(float depth) => neutralDepth = depth;

        public void Teleport(Vector3 position, Quaternion rotation)
        {
            transform.position = position;
            transform.rotation = rotation;
            _velocity = Vector3.zero;
        }

        private void Update()
        {
            if (!_controlEnabled) return;
            float dt = Time.deltaTime;
            if (dt <= 0f) return;

            // Look: mouse when locked, arrows as the always-available fallback.
            float yaw = (Key(KeyCode.RightArrow) ? 1f : 0f) - (Key(KeyCode.LeftArrow) ? 1f : 0f);
            float pitch = (Key(KeyCode.UpArrow) ? 1f : 0f) - (Key(KeyCode.DownArrow) ? 1f : 0f);
            float roll = (Key(KeyCode.E) ? 1f : 0f) - (Key(KeyCode.Q) ? 1f : 0f);
            if (Cursor.lockState == CursorLockMode.Locked)
            {
                yaw += Input.GetAxis("Mouse X") * 2.5f;
                pitch -= Input.GetAxis("Mouse Y") * 2.5f;
            }

            transform.Rotate(Vector3.up, yaw * yawSpeed * dt, Space.Self);
            transform.Rotate(Vector3.right, pitch * pitchSpeed * dt, Space.Self);
            transform.Rotate(Vector3.forward, roll * rollSpeed * dt, Space.Self);

            // Movement: W/S surge, A/D sway, Space/Ctrl heave.
            float surge = (Key(KeyCode.W) ? 1f : 0f) - (Key(KeyCode.S) ? 1f : 0f);
            float sway = (Key(KeyCode.D) ? 1f : 0f) - (Key(KeyCode.A) ? 1f : 0f);
            float heave = (Key(KeyCode.Space) ? 1f : 0f) - (Key(KeyCode.LeftControl) ? 1f : 0f);

            Vector3 desired = transform.forward * (surge * swimSpeed)
                            + transform.right * (sway * swimSpeed)
                            + transform.up * (heave * swimSpeed);
            _velocity = Vector3.Lerp(_velocity, desired, dt * acceleration);

            // Neutral buoyancy: when the player is not heaving, drift gently back to the
            // depth at which they left the vessel so they neither sink nor rocket upward.
            if (neutralBuoyancy && Mathf.Abs(heave) < 0.01f)
            {
                float depthError = neutralDepth - transform.position.y;
                _velocity.y += Mathf.Clamp(depthError * neutralBuoyancyStrength * dt,
                                          -swimSpeed * dt, swimSpeed * dt);
            }

            Vector3 delta = _velocity * dt;
            if (delta.sqrMagnitude > 1e-8f)
            {
                if (Physics.SphereCast(transform.position, collisionRadius, delta.normalized,
                    out RaycastHit hit, delta.magnitude, collisionMask, QueryTriggerInteraction.Ignore))
                {
                    delta = Vector3.ProjectOnPlane(delta, hit.normal);
                }
            }

            Vector3 next = transform.position + delta;
            if (bounds != null)
            {
                float floor = bounds.GetGroundY() + floorClearance;
                float ceiling = bounds.GetCeilingY() - ceilingClearance;
                next.y = Mathf.Clamp(next.y, floor, ceiling);

                if (bounds.IsSolid(next, collisionRadius))
                {
                    // Axis-separated resolution: slide along buildings/roofs instead of
                    // stopping dead on the first blocked axis.
                    Vector3 resolved = transform.position;
                    Vector3 tryX = new Vector3(delta.x, 0f, 0f);
                    if (!bounds.IsSolid(transform.position + tryX, collisionRadius)) resolved += tryX;
                    Vector3 tryZ = new Vector3(0f, 0f, delta.z);
                    if (!bounds.IsSolid(transform.position + tryZ, collisionRadius)) resolved += tryZ;
                    Vector3 tryY = new Vector3(0f, delta.y, 0f);
                    if (!bounds.IsSolid(transform.position + tryY, collisionRadius)) resolved += tryY;

                    next = resolved;
                    next.y = Mathf.Clamp(next.y, floor, ceiling);
                    if (bounds.IsSolid(next, collisionRadius)) next = transform.position;
                }
            }
            transform.position = next;
        }

        private static bool Key(KeyCode key) => Input.GetKey(key);
    }
}