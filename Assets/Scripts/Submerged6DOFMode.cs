using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace TwoWords.Physics6DOF
{
    public enum VesselControlMode
    {
        SurfaceBoatMode,
        Submerged6DOFMode,
        FreeSwimMode
    }

    /// <summary>
    /// Unit 2: modular 6-DoF submarine exploration with a free-swim disembark/re-board state.
    ///
    /// I toggles SurfaceBoatMode <-> Submerged6DOFMode with smooth dive/surface buoyancy and
    /// full 6-DoF control (surge, sway, heave, pitch, yaw, roll). G leaves the submarine
    /// mid-water into FreeSwimMode (an avatar swims in 3D with the same depth/building bounds)
    /// and G again re-boards seamlessly. Dive bounds are data-driven from the submerged building
    /// table, so the vessel/avatar cannot enter the street grid or get stuck on a roof.
    ///
    /// Headlights and a sonar ring are created/enabled by the component when the vessel is
    /// submerged, and the free-swim camera swaps in for the disembarked avatar.
    /// </summary>
    public class Submerged6DOFMode : MonoBehaviour
    {
        [Header("Mode & Input")]
        public VesselControlMode currentMode = VesselControlMode.SurfaceBoatMode;
        public KeyCode toggleKey = KeyCode.I;
        public KeyCode disembarkKey = KeyCode.G;

        [Header("Buoyancy & Depth Bounds")]
        public float waterLevelY = 0f;
        public float seabedLevelY = -320f;
        public float initialDiveDepthY = -160f; // web: playerController dive waypoint -160
        public float streetLevelFloorY = -319.5f; // seabed -320 + 0.5
        public float buoyancyLerpSpeed = 3.5f;
        public float floorClearance = 0.5f;
        public float ceilingClearance = 0.5f;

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

        [Header("Free-Swim / Disembark")]
        public GameObject avatarPrefab; // optional; a procedural capsule is generated when null
        public float disembarkHeightOffset = 1.2f;
        public float reBoardTransitionSeconds = 0.45f;
        public float freeSwimSpeed = 9f;
        public bool lockCursorDuringFreeSwim = true;

        [Header("Headlight & Sonar")]
        public Light headlight;
        public float headlightRange = 45f;
        public float headlightSpotAngle = 48f;
        public float headlightIntensitySubmerged = 3f;
        public float headlightIntensitySurface = 0.35f;
        public bool createSonarVisual = true;

        /// <summary>Raised whenever the vessel changes control mode.</summary>
        public event Action<VesselControlMode> ModeChanged;
        /// <summary>Raised for player-facing status text (disembark/re-board/errors).</summary>
        public event Action<string> StatusChanged;

        /// <summary>Data-driven solid volumes from the submerged building table.</summary>
        public SubmergedDiveBounds Bounds { get; private set; }
        /// <summary>The disembarked avatar (created on demand).</summary>
        public GameObject Avatar { get; private set; }
        /// <summary>The avatar's free-swim controller.</summary>
        public FreeSwimController FreeSwim { get; private set; }
        public Light Headlight => _headlight;
        public LineRenderer SonarVisual => _sonarLine;
        public bool IsFreeSwimming => currentMode == VesselControlMode.FreeSwimMode;

        private Vector3 _velocity;
        private bool _isDivingToInitialDepth;
        private bool _initialized;

        private UnitySubmergedWorldParity _parity;
        private IReadOnlyList<SubmergedBuildingTable.Building> _lastBuildings;

        private Light _headlight;
        private LineRenderer _sonarLine;
        private float _sonarPhase;

        private Camera _freeSwimCamera;
        private Camera _originalCamera;
        private CursorLockMode _savedCursorLock;
        private bool _savedCursorVisible;
        private bool _cursorSaved;

        private void Start()
        {
            Initialize();
        }

        /// <summary>
        /// Initializes the bounds, avatar and lights. Editor smoke tests call this directly
        /// because Unity does not invoke Start in edit mode.
        /// </summary>
        public void Initialize()
        {
            if (_initialized) return;
            _initialized = true;

            _parity = FindFirstObjectByType<UnitySubmergedWorldParity>();
            if (_parity != null)
            {
                waterLevelY = _parity.waterLevelY;
                seabedLevelY = _parity.seabedLevelY;
                streetLevelFloorY = seabedLevelY + 0.5f;
            }

            IReadOnlyList<SubmergedBuildingTable.Building> buildings =
                _parity != null ? _parity.CurrentBuildings : (IReadOnlyList<SubmergedBuildingTable.Building>)SubmergedBuildingTable.Items;
            _lastBuildings = buildings;
            Bounds = new SubmergedDiveBounds(buildings, seabedLevelY, waterLevelY);

            SetupFreeSwimAvatar();
            SetupLights();
            SubscribeAnchor();
        }

        private void Update()
        {
            EnsureInitialized();

            if (Input.GetKeyDown(disembarkKey))
            {
                if (currentMode == VesselControlMode.FreeSwimMode) ReBoard();
                else if (currentMode == VesselControlMode.Submerged6DOFMode) Disembark();
                else StatusChanged?.Invoke("Free-swim disembark is available while submerged (mid-water).");
            }

            if (Input.GetKeyDown(toggleKey))
            {
                if (currentMode == VesselControlMode.FreeSwimMode) ReBoard();
                else ToggleMode();
            }

            if (currentMode == VesselControlMode.Submerged6DOFMode) UpdateSubmerged6DOF();
            else if (currentMode == VesselControlMode.SurfaceBoatMode) UpdateSurfaceBuoyancy();

            if (currentMode != VesselControlMode.SurfaceBoatMode) TickSonar();

            RefreshBuildingsIfChanged();
        }

        /// <summary>Toggles surface <-> submerged. While free-swimming, re-boards first.</summary>
        public void ToggleMode()
        {
            EnsureInitialized();

            if (currentMode == VesselControlMode.FreeSwimMode)
            {
                ReBoard();
                return;
            }

            if (currentMode == VesselControlMode.SurfaceBoatMode)
            {
                currentMode = VesselControlMode.Submerged6DOFMode;
                _velocity = Vector3.zero;
                _isDivingToInitialDepth = transform.position.y > initialDiveDepthY;
                UpdateLighting(true);
                StatusChanged?.Invoke("🌊 Submersible: 6-DoF controls online. G to free-swim, I to surface.");
            }
            else
            {
                currentMode = VesselControlMode.SurfaceBoatMode;
                _velocity = Vector3.zero;
                _isDivingToInitialDepth = false;
                UpdateLighting(false);
                StatusChanged?.Invoke("⛵ Surface mode: boat buoyancy active. I to dive.");
            }

            ModeChanged?.Invoke(currentMode);
        }

        /// <summary>
        /// Exits the submarine mid-water into FreeSwimMode. Returns false when the vessel is
        /// at the surface/seafloor or inside a building volume.
        /// </summary>
        public bool Disembark()
        {
            EnsureInitialized();

            if (currentMode == VesselControlMode.FreeSwimMode) return false;
            if (Avatar == null) SetupFreeSwimAvatar();
            if (Avatar == null) return false;

            Vector3 pos = transform.position;
            if (pos.y <= seabedLevelY + 2f || pos.y >= waterLevelY - 2f)
            {
                StatusChanged?.Invoke("Free-swim disembark requires mid-water (2m below surface and above seabed).");
                return false;
            }
            if (Bounds != null && Bounds.IsSolid(pos, vesselCollisionRadius))
            {
                StatusChanged?.Invoke("Cannot disembark: submarine is inside a building/seafloor volume.");
                return false;
            }

            // Place the avatar just ahead/above the hull, nudging along a few candidates
            // so it never starts inside a building or the seabed.
            Vector3 avatarSpawn = pos + transform.forward * 1f + Vector3.up * disembarkHeightOffset;
            float avatarRadius = Mathf.Max(0.25f, vesselCollisionRadius * 0.5f);
            if (Bounds != null && Bounds.IsSolid(avatarSpawn, avatarRadius))
            {
                bool foundClear = false;
                float[] forwardSteps = { 0.5f, 1f, 1.5f, 2f, 3f };
                float[] upSteps = { 0f, 1f, 2f, -1f };
                foreach (float forwardStep in forwardSteps)
                {
                    foreach (float upStep in upSteps)
                    {
                        Vector3 candidate = pos + transform.forward * forwardStep
                                          + Vector3.up * (disembarkHeightOffset + upStep);
                        if (!Bounds.IsSolid(candidate, avatarRadius))
                        {
                            avatarSpawn = candidate;
                            foundClear = true;
                            break;
                        }
                    }
                    if (foundClear) break;
                }
                if (!foundClear)
                {
                    StatusChanged?.Invoke("Cannot disembark: no clear space beside the submarine.");
                    return false;
                }
            }

            currentMode = VesselControlMode.FreeSwimMode;
            _velocity = Vector3.zero;
            _isDivingToInitialDepth = false;

            Avatar.transform.SetParent(null, true);
            Avatar.transform.position = avatarSpawn;
            Avatar.transform.rotation = transform.rotation;
            Avatar.SetActive(true);

            if (FreeSwim != null)
            {
                FreeSwim.bounds = Bounds;
                FreeSwim.swimSpeed = freeSwimSpeed;
                FreeSwim.collisionMask = collisionMask;
                FreeSwim.SetNeutralDepth(pos.y);
                FreeSwim.SetControlEnabled(true);
            }

            SetupFreeSwimCamera();
            if (lockCursorDuringFreeSwim) SetCursorLocked(true);
            UpdateLighting(true);
            ModeChanged?.Invoke(currentMode);
            StatusChanged?.Invoke("🏊 Free-swim: WASD/Space to move, mouse/arrows to look, G to re-board.");
            return true;
        }

        /// <summary>
        /// Re-boards the submarine. In play mode this uses a short smooth transition; in
        /// edit mode (smoke tests) it snaps immediately so the state machine is deterministic.
        /// </summary>
        public bool ReBoard()
        {
            EnsureInitialized();
            if (currentMode != VesselControlMode.FreeSwimMode) return false;
            if (Avatar == null) return false;

            if (Application.isPlaying)
            {
                StopAllCoroutines();
                StartCoroutine(ReBoardRoutine());
            }
            else
            {
                ReBoardNow();
            }
            return true;
        }

        private System.Collections.IEnumerator ReBoardRoutine()
        {
            if (FreeSwim != null) FreeSwim.SetControlEnabled(false);

            Vector3 startPos = Avatar.transform.position;
            Quaternion startRot = Avatar.transform.rotation;
            Vector3 target = transform.position + Vector3.up * (disembarkHeightOffset * 0.5f);
            Quaternion targetRot = transform.rotation;

            float t = 0f;
            while (t < reBoardTransitionSeconds)
            {
                t += Time.deltaTime;
                float k = Mathf.Clamp01(t / reBoardTransitionSeconds);
                k = k * k * (3f - 2f * k); // smoothstep
                Avatar.transform.position = Vector3.Lerp(startPos, target, k);
                Avatar.transform.rotation = Quaternion.Slerp(startRot, targetRot, k);
                yield return null;
            }
            ReBoardNow();
        }

        private void ReBoardNow()
        {
            if (Avatar != null)
            {
                Avatar.transform.position = transform.position + Vector3.up * (disembarkHeightOffset * 0.5f);
                Avatar.transform.rotation = transform.rotation;
                Avatar.SetActive(false);
            }

            currentMode = VesselControlMode.Submerged6DOFMode;
            _velocity = Vector3.zero;
            _isDivingToInitialDepth = false;
            if (FreeSwim != null) FreeSwim.SetControlEnabled(false);

            RestoreCamera();
            SetCursorLocked(false);
            UpdateLighting(true);
            ModeChanged?.Invoke(currentMode);
            StatusChanged?.Invoke("⛵ Re-boarded the submarine. Press I to surface, G to free-swim again.");
        }

        private void UpdateSubmerged6DOF()
        {
            float dt = Time.deltaTime;
            if (dt <= 0f) return;

            // 1. Rotational 6-DoF (pitch, yaw, roll).
            float pitchInput = (Input.GetKey(KeyCode.R) ? 1f : 0f) - (Input.GetKey(KeyCode.F) ? 1f : 0f);
            float yawInput = (Input.GetKey(KeyCode.RightArrow) ? 1f : 0f) - (Input.GetKey(KeyCode.LeftArrow) ? 1f : 0f);
            float rollInput = (Input.GetKey(KeyCode.Z) ? 1f : 0f) - (Input.GetKey(KeyCode.C) ? 1f : 0f);

            transform.Rotate(Vector3.right, -pitchInput * pitchSpeed * dt, Space.Self);
            transform.Rotate(Vector3.up, yawInput * yawSpeed * dt, Space.Self);
            transform.Rotate(Vector3.forward, rollInput * rollSpeed * dt, Space.Self);

            // 2. Translational 6-DoF (surge, sway, heave).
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

            // Smooth initial dive buoyancy when first submerging.
            if (_isDivingToInitialDepth)
            {
                float nextY = Mathf.Lerp(transform.position.y, initialDiveDepthY, dt * buoyancyLerpSpeed);
                deltaMove.y += nextY - transform.position.y;
                if (Mathf.Abs(transform.position.y - initialDiveDepthY) < 0.25f || Mathf.Abs(heaveInput) > 0.01f)
                    _isDivingToInitialDepth = false;
            }

            // 3. Physical collision (seabed and any colliders on the mask).
            if (deltaMove.sqrMagnitude > 0.00001f)
            {
                if (Physics.SphereCast(transform.position, vesselCollisionRadius, deltaMove.normalized,
                    out RaycastHit hit, deltaMove.magnitude, collisionMask, QueryTriggerInteraction.Ignore))
                {
                    deltaMove = Vector3.ProjectOnPlane(deltaMove, hit.normal);
                }
            }

            // 4. Data-driven bounds: seabed/water plus building volumes (the parity meshes
            //    are visual-only, so this is what keeps the sub out of the street grid/roofs).
            float floor = Bounds != null ? Bounds.GetGroundY() + floorClearance : streetLevelFloorY;
            float ceiling = Bounds != null ? Bounds.GetCeilingY() - ceilingClearance : waterLevelY;
            Vector3 nextPos = transform.position + deltaMove;
            nextPos.y = Mathf.Clamp(nextPos.y, floor, ceiling);

            if (Bounds != null && Bounds.IsSolid(nextPos, vesselCollisionRadius))
            {
                Vector3 resolved = transform.position;
                Vector3 tryX = new Vector3(deltaMove.x, 0f, 0f);
                if (!Bounds.IsSolid(transform.position + tryX, vesselCollisionRadius)) resolved += tryX;
                Vector3 tryZ = new Vector3(0f, 0f, deltaMove.z);
                if (!Bounds.IsSolid(transform.position + tryZ, vesselCollisionRadius)) resolved += tryZ;
                Vector3 tryY = new Vector3(0f, deltaMove.y, 0f);
                if (!Bounds.IsSolid(transform.position + tryY, vesselCollisionRadius)) resolved += tryY;

                nextPos = resolved;
                nextPos.y = Mathf.Clamp(nextPos.y, floor, ceiling);
                if (Bounds.IsSolid(nextPos, vesselCollisionRadius)) nextPos = transform.position;
            }

            transform.position = nextPos;
        }

        private void UpdateSurfaceBuoyancy()
        {
            Vector3 pos = transform.position;
            if (Mathf.Abs(pos.y - waterLevelY) > 0.02f)
            {
                pos.y = Mathf.Lerp(pos.y, waterLevelY, Time.deltaTime * buoyancyLerpSpeed);
                transform.position = pos;
            }

            // Smoothly level pitch and roll when returning to surface boat mode.
            Vector3 euler = transform.eulerAngles;
            Quaternion targetRot = Quaternion.Euler(0f, euler.y, 0f);
            transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, Time.deltaTime * buoyancyLerpSpeed);
        }

        private void SetupFreeSwimAvatar()
        {
            if (Avatar != null) return;

            GameObject avatar;
            if (avatarPrefab != null)
            {
                avatar = Instantiate(avatarPrefab);
            }
            else
            {
                avatar = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                avatar.name = "FreeSwimAvatar";
                avatar.transform.localScale = new Vector3(0.5f, 0.9f, 0.5f);

                var capsule = avatar.GetComponent<CapsuleCollider>();
                if (capsule != null)
                {
                    if (Application.isPlaying) Destroy(capsule);
                    else DestroyImmediate(capsule);
                }

                var renderer = avatar.GetComponent<Renderer>();
                if (renderer != null)
                {
                    var shader = Shader.Find("Standard");
                    Material mat = shader != null ? new Material(shader) : null;
                    if (mat == null)
                    {
                        var spriteShader = Shader.Find("Sprites/Default");
                        mat = spriteShader != null ? new Material(spriteShader) : null;
                    }
                    if (mat != null)
                    {
                        mat.color = new Color(0.72f, 0.86f, 1f);
                        renderer.material = mat;
                    }
                }
            }

            Avatar = avatar;
            avatar.transform.SetParent(null, true);
            FreeSwim = avatar.AddComponent<FreeSwimController>();
            FreeSwim.bounds = Bounds;
            FreeSwim.swimSpeed = freeSwimSpeed;
            FreeSwim.collisionMask = collisionMask;
            Avatar.SetActive(false);
        }

        private void SetupLights()
        {
            if (headlight != null)
            {
                _headlight = headlight;
            }
            else
            {
                _headlight = transform.Find("Headlight")?.GetComponent<Light>();
                if (_headlight == null)
                {
                    foreach (var light in GetComponentsInChildren<Light>(true))
                    {
                        if (light.type == LightType.Spot)
                        {
                            _headlight = light;
                            break;
                        }
                    }
                }

                if (_headlight == null)
                {
                    var headlightGo = new GameObject("Headlight");
                    headlightGo.transform.SetParent(transform, false);
                    headlightGo.transform.localPosition = new Vector3(0f, 0.4f, 0.6f);
                    _headlight = headlightGo.AddComponent<Light>();
                    _headlight.type = LightType.Spot;
                    _headlight.color = new Color(1f, 0.95f, 0.8f);
                    _headlight.range = headlightRange;
                    _headlight.spotAngle = headlightSpotAngle;
                    _headlight.intensity = 0f;
                    _headlight.shadows = LightShadows.Soft;
                }
            }

            if (createSonarVisual && _sonarLine == null)
            {
                var sonarGo = new GameObject("SonarVisual");
                sonarGo.transform.SetParent(transform, false);
                _sonarLine = sonarGo.AddComponent<LineRenderer>();
                _sonarLine.useWorldSpace = false;
                _sonarLine.loop = true;
                _sonarLine.positionCount = 64;
                _sonarLine.startWidth = 0.1f;
                _sonarLine.endWidth = 0.1f;
                _sonarLine.material = CreateSonarMaterial();
                _sonarLine.enabled = false;
            }
        }

        private static Material CreateSonarMaterial()
        {
            var shader = Shader.Find("Unlit/Transparent");
            if (shader == null) shader = Shader.Find("Sprites/Default");
            if (shader == null) return null;
            var mat = new Material(shader);
            mat.SetColor("_Color", new Color(0.35f, 0.8f, 1f, 0.6f));
            mat.renderQueue = 3000;
            return mat;
        }

        private void UpdateLighting(bool submerged)
        {
            if (_headlight != null)
                _headlight.intensity = submerged ? headlightIntensitySubmerged : headlightIntensitySurface;
            if (_sonarLine != null)
                _sonarLine.enabled = submerged;
        }

        private void TickSonar()
        {
            if (_sonarLine == null || !_sonarLine.enabled) return;

            _sonarPhase += Time.deltaTime * 0.9f;
            _sonarLine.transform.Rotate(0f, 12f * Time.deltaTime, 0f, Space.Self);

            float pulse = Mathf.PingPong(_sonarPhase, 1f);
            float radius = 1.5f + pulse * 10f;
            float alpha = 0.25f + 0.65f * pulse;
            float width = 0.06f + 0.12f * pulse;

            _sonarLine.startWidth = width;
            _sonarLine.endWidth = width;
            _sonarLine.startColor = new Color(0.35f, 0.85f, 1f, alpha);
            _sonarLine.endColor = new Color(0.35f, 0.85f, 1f, alpha);

            for (int i = 0; i < _sonarLine.positionCount; i++)
            {
                float a = (i / (float)_sonarLine.positionCount) * Mathf.PI * 2f;
                _sonarLine.SetPosition(i, new Vector3(Mathf.Cos(a) * radius, 0f, Mathf.Sin(a) * radius));
            }
        }

        private void SetupFreeSwimCamera()
        {
            if (_freeSwimCamera != null) return;

            _originalCamera = Camera.main;

            var camGo = new GameObject("FreeSwimCamera");
            camGo.tag = "MainCamera";
            _freeSwimCamera = camGo.AddComponent<Camera>();
            _freeSwimCamera.fieldOfView = 70f;
            _freeSwimCamera.clearFlags = CameraClearFlags.Depth;
            _freeSwimCamera.backgroundColor = new Color(0.01f, 0.06f, 0.11f);
            _freeSwimCamera.nearClipPlane = 0.1f;
            _freeSwimCamera.farClipPlane = 500f;
            _freeSwimCamera.transform.SetParent(Avatar.transform, false);
            _freeSwimCamera.transform.localPosition = new Vector3(0f, 1.2f, 0f);
            _freeSwimCamera.transform.localRotation = Quaternion.identity;

            if (_originalCamera != null) _originalCamera.enabled = false;
        }

        private void RestoreCamera()
        {
            if (_freeSwimCamera != null)
            {
                if (Application.isPlaying) Destroy(_freeSwimCamera);
                else DestroyImmediate(_freeSwimCamera);
                _freeSwimCamera = null;
            }
            if (_originalCamera != null) _originalCamera.enabled = true;
        }

        private void SetCursorLocked(bool locked)
        {
            if (!_cursorSaved)
            {
                _savedCursorLock = Cursor.lockState;
                _savedCursorVisible = Cursor.visible;
                _cursorSaved = true;
            }
            Cursor.lockState = locked ? CursorLockMode.Locked : _savedCursorLock;
            Cursor.visible = !locked && _savedCursorVisible;
        }

        private void SubscribeAnchor()
        {
            var anchor = GeoLocationAnchor.Instance;
            if (anchor == null) return;
            anchor.OnOriginShifted += HandleOriginChanged;
            anchor.OnAnchorLocked += HandleOriginChanged;
        }

        private void HandleOriginChanged(double latitude, double longitude, float altitude)
        {
            RefreshBoundsFromBuildings();
        }

        private void OnDestroy()
        {
            var anchor = GeoLocationAnchor.Instance;
            if (anchor != null)
            {
                anchor.OnOriginShifted -= HandleOriginChanged;
                anchor.OnAnchorLocked -= HandleOriginChanged;
            }
        }

        private void RefreshBuildingsIfChanged()
        {
            if (_parity == null) _parity = FindFirstObjectByType<UnitySubmergedWorldParity>();
            if (_parity == null) return;

            var buildings = _parity.CurrentBuildings;
            if (ReferenceEquals(_lastBuildings, buildings)) return;

            _lastBuildings = buildings;
            if (Bounds != null)
            {
                Bounds.SetBuildings(buildings);
                Bounds.Refresh();
            }
        }

        private void RefreshBoundsFromBuildings()
        {
            if (Bounds == null) return;
            var buildings = _parity != null ? _parity.CurrentBuildings : (IReadOnlyList<SubmergedBuildingTable.Building>)SubmergedBuildingTable.Items;
            _lastBuildings = buildings;
            Bounds.SetBuildings(buildings);
            Bounds.SetDepths(seabedLevelY, waterLevelY);
            Bounds.Refresh();
        }

        private void EnsureInitialized()
        {
            if (!_initialized) Initialize();
        }
    }
}