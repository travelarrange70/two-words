using System.Collections.Generic;
using System.Text;
using UnityEditor;
using UnityEngine;
using TwoWords.Physics6DOF;

/// <summary>
/// Headless smoke test for Unit 2: 6-DoF mode, data-driven dive bounds, and the
/// free-swim disembark/re-board cycle.
///
/// Run with:
///   Unity.exe -batchmode -executeMethod Submerged6DOFModeSmokeTest.Run -projectPath &lt;project&gt;
/// </summary>
public static class Submerged6DOFModeSmokeTest
{
    [MenuItem("TwoWords/Run 6-DoF & Free-Swim Smoke Test")]
    public static void Run()
    {
        var failures = new List<string>();
        var log = new StringBuilder();
        var root = new GameObject("Submerged6DOFModeSmoke");

        try
        {
            // Build the submerged city: seabed -320, water 0, 80 buildings + roof caps.
            var parity = root.AddComponent<UnitySubmergedWorldParity>();
            parity.BuildSubmergedParityWorld();

            // Submarine + mode. Initialize() is called directly because this is edit mode.
            var sub = new GameObject("SmokeSubmarine");
            sub.transform.SetParent(root.transform, false);
            sub.transform.position = new Vector3(0f, -60f, 0f);
            var mode = sub.AddComponent<Submerged6DOFMode>();
            mode.Initialize();

            Require(failures, mode.Bounds != null, "bounds instance created");
            Require(failures, mode.Bounds != null && mode.Bounds.VolumeCount > 0,
                $"bounds volumes={mode.Bounds?.VolumeCount} (expected > 0)");
            Require(failures, mode.Bounds != null && mode.Bounds.HasValidOrigin, "bounds origin valid");
            Require(failures, mode.Headlight != null, "headlight created");
            Require(failures, mode.SonarVisual != null, "sonar ring created");

            // Find a clear mid-water spawn away from the building volumes.
            var spawn = FindClearSpawn(mode.Bounds, new Vector3(0f, -60f, 0f));
            Require(failures, spawn != null, "clear mid-water spawn found");
            if (spawn != null) sub.transform.position = spawn.Value;

            // The bounds must agree with the rendered building volumes.
            Transform building = FindBuilding(root.transform);
            Require(failures, building != null, "rendered building found");
            if (building != null && mode.Bounds != null)
            {
                bool solidInside = mode.Bounds.IsSolid(building.position, 0.25f);
                Require(failures, solidInside, "bounds solid at rendered building center");

                float roofTop = building.position.y + building.localScale.y * 0.5f;
                bool solidAboveRoof = mode.Bounds.IsSolid(new Vector3(building.position.x, roofTop + 2f, building.position.z), 0.25f);
                Require(failures, !solidAboveRoof, "bounds not solid above roof");
            }

            // Free-swim disembark.
            bool disembarked = mode.Disembark();
            Require(failures, disembarked, "disembark succeeded");
            Require(failures, mode.IsFreeSwimming, "mode is FreeSwimMode after disembark");
            Require(failures, mode.Avatar != null && mode.Avatar.activeInHierarchy, "avatar active");
            Require(failures, GameObject.Find("FreeSwimCamera") != null, "free-swim camera created");
            if (mode.Avatar != null)
            {
                float distance = Vector3.Distance(mode.Avatar.transform.position, sub.transform.position);
                Require(failures, distance < 5f, $"avatar near sub (distance={distance:F2})");
                Require(failures, !mode.Bounds.IsSolid(mode.Avatar.transform.position, 0.5f), "avatar not inside building volume");
            }

            // Re-board returns to the vessel and restores the normal camera.
            bool reboarded = mode.ReBoard();
            Require(failures, reboarded, "re-board returned true");
            Require(failures, !mode.IsFreeSwimming, "mode is Submerged6DOFMode after re-board");
            Require(failures, mode.Avatar != null && !mode.Avatar.activeInHierarchy, "avatar inactive after re-board");
            Require(failures, GameObject.Find("FreeSwimCamera") == null, "free-swim camera removed after re-board");

            // Disembark is refused inside a building volume.
            if (building != null)
            {
                sub.transform.position = building.position + Vector3.up * (building.localScale.y * 0.5f);
                bool blocked = mode.Disembark();
                Require(failures, !blocked, "disembark refused inside building");
                Require(failures, !mode.IsFreeSwimming, "mode stayed submerged after blocked disembark");
                sub.transform.position = spawn.Value;
            }

            // Re-board leaves the vessel submerged; surface first, then dive again to
            // exercise the headlight/sonar transitions in both directions.
            mode.ToggleMode();
            Require(failures, mode.currentMode == VesselControlMode.SurfaceBoatMode, "toggle to surface");
            Require(failures, mode.SonarVisual != null && !mode.SonarVisual.enabled, "sonar disabled on surface");
            Require(failures, mode.Headlight != null && mode.Headlight.intensity < 1f, "headlight dim on surface");

            mode.ToggleMode();
            Require(failures, mode.currentMode == VesselControlMode.Submerged6DOFMode, "toggle to submerged");
            Require(failures, mode.SonarVisual != null && mode.SonarVisual.enabled, "sonar enabled while submerged");
            Require(failures, mode.Headlight != null && mode.Headlight.intensity > 1f, "headlight on while submerged");
        }
        catch (System.Exception ex)
        {
            failures.Add("exception: " + ex);
            log.AppendLine("FAIL: " + ex);
        }
        finally
        {
            var avatar = GameObject.Find("FreeSwimAvatar");
            if (avatar != null) Object.DestroyImmediate(avatar);
            if (root != null) Object.DestroyImmediate(root);
        }

        foreach (string line in log.ToString().Split('\n'))
            Debug.Log($"[Submerged6DOFModeSmokeTest] {line.TrimEnd()}");

        if (failures.Count > 0)
        {
            foreach (string f in failures) Debug.LogError($"[Submerged6DOFModeSmokeTest] FAIL: {f}");
            Debug.Log($"[Submerged6DOFModeSmokeTest] FAIL ({failures.Count} issue(s))");
            EditorApplication.Exit(1);
            return;
        }

        Debug.Log("[Submerged6DOFModeSmokeTest] PASS");
        EditorApplication.Exit(0);
    }

    private static Vector3? FindClearSpawn(SubmergedDiveBounds bounds, Vector3 seed)
    {
        if (bounds == null) return null;
        float[] offsets = { 0f, 20f, -20f, 40f, -40f, 60f, -60f, 80f, -80f, 120f, -120f };
        foreach (float y in new[] { -60f, -100f, -160f })
        {
            foreach (float dx in offsets)
            {
                foreach (float dz in offsets)
                {
                    var p = new Vector3(seed.x + dx, y, seed.z + dz);
                    if (!bounds.IsSolid(p, 3f)) return p;
                }
            }
        }
        return null;
    }

    private static Transform FindBuilding(Transform root)
    {
        Transform best = null;
        foreach (Transform child in root)
        {
            if (child.name.StartsWith("SubmergedBuilding_") && !child.name.Contains("Roof"))
            {
                best = child;
                break;
            }
            Transform found = FindBuilding(child);
            if (found != null) return found;
        }
        return best;
    }

    private static void Require(List<string> failures, bool condition, string message)
    {
        if (!condition) failures.Add(message);
    }
}