using System.Collections.Generic;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEngine;

/// <summary>
/// Headless smoke test for the Unity <-> Web submerged-city parity layer.
/// Builds UnitySubmergedWorldParity in an empty scene (no GPS anchor, so the
/// centroid fallback path is exercised) and asserts the same geometry contract
/// that scripts/check-submerged-parity.cjs enforces on the data side:
///   80 buildings + 80 roof caps, 4 named islands with dock/nameplate/3 tokens each,
///   water at y=0, seabed at y=-120, heights clamped to [12, 110],
///   footprints 18 (commercial/office) / 12 (else).
/// Run with:
///   Unity.exe -batchmode -executeMethod SubmergedParitySmokeTest.Run -projectPath &lt;project&gt;
/// </summary>
public static class SubmergedParitySmokeTest
{
    private const int ExpectedBuildings = 80;
    private const float SeabedY = -120f;
    private const float WaterY = 0f;

    [MenuItem("TwoWords/Run Submerged Parity Smoke Test")]
    public static void Run()
    {
        var failures = new List<string>();
        var log = new StringBuilder();

        GameObject root = new GameObject("SubmergedParitySmoke");
        try
        {
            var parity = root.AddComponent<UnitySubmergedWorldParity>();
            parity.BuildSubmergedParityWorld();

            GameObject water = GameObject.Find("TranslucentAnimeWater");
            GameObject seabed = GameObject.Find("SubmergedSeabed");
            Require(failures, water != null, "water plane exists");
            Require(failures, seabed != null, "seabed plane exists");

            if (water != null)
                Require(failures, Mathf.Abs(water.transform.position.y - WaterY) < 0.01f,
                    $"water y={water.transform.position.y:F2} (expected {WaterY:F2})");
            if (seabed != null)
                Require(failures, Mathf.Abs(seabed.transform.position.y - SeabedY) < 0.01f,
                    $"seabed y={seabed.transform.position.y:F2} (expected {SeabedY:F2})");

            // Roofs share the building id prefix, so exclude them before counting.
            GameObject[] all = root.GetComponentsInChildren<Transform>(true).Select(t => t.gameObject).ToArray();
            var buildings = all.Where(o => o.name.StartsWith("SubmergedBuilding_") && !o.name.Contains("Roof")).ToList();
            var roofs = all.Where(o => o.name.StartsWith("SubmergedBuildingRoof_")).ToList();

            Require(failures, buildings.Count == ExpectedBuildings,
                $"buildings={buildings.Count} (expected {ExpectedBuildings})");
            Require(failures, roofs.Count == ExpectedBuildings,
                $"roofs={roofs.Count} (expected {ExpectedBuildings})");

            var footprints = new Dictionary<float, int>();
            float minHeight = float.MaxValue;
            float maxHeight = float.MinValue;
            foreach (var b in buildings)
            {
                float h = b.transform.localScale.y;
                float f = b.transform.localScale.x;
                minHeight = Mathf.Min(minHeight, h);
                maxHeight = Mathf.Max(maxHeight, h);
                footprints[f] = footprints.TryGetValue(f, out int n) ? n + 1 : 1;

                Require(failures, h >= 12f - 0.01f && h <= 110f + 0.01f,
                    $"building {b.name} height {h:F2} outside [12,110]");
                Require(failures, Mathf.Abs(b.transform.position.y - (SeabedY + h * 0.5f)) < 0.01f,
                    $"building {b.name} base not seated on seabed");
            }

            Require(failures, footprints.TryGetValue(18f, out int commercial18) && commercial18 == 4,
                $"18m footprints={commercial18} (expected 4)");
            Require(failures, footprints.TryGetValue(12f, out int standard12) && standard12 == 76,
                $"12m footprints={standard12} (expected 76)");

            string[] islandNames =
            {
                "Oakland Corsair Harbor",
                "Tetsuo's Neon Dojo Isle",
                "Crimson Cove Island",
                "Shinkai Shrine Atoll",
            };
            foreach (string name in islandNames)
                Require(failures, GameObject.Find(name) != null, $"island '{name}' exists");

            var docks = all.Where(o => o.name.EndsWith("_Dock")).ToList();
            var plates = all.Where(o => o.name.EndsWith("_Nameplate")).ToList();
            var tokens = all.Where(o => o.name.Contains("_Token_")).ToList();

            Require(failures, docks.Count == islandNames.Length,
                $"docks={docks.Count} (expected {islandNames.Length})");
            Require(failures, plates.Count == islandNames.Length,
                $"nameplates={plates.Count} (expected {islandNames.Length})");
            Require(failures, tokens.Count == islandNames.Length * 3,
                $"tokens={tokens.Count} (expected {islandNames.Length * 3})");
            foreach (var token in tokens)
                Require(failures, token.GetComponent<Collider>() != null,
                    $"token {token.name} is pickable (has collider)");

            foreach (var plate in plates)
            {
                var label = plate.transform.Find("Label");
                var textMesh = label != null ? label.GetComponent<TextMesh>() : null;
                Require(failures, label != null, $"nameplate '{plate.name}' has a Label child");
                Require(failures, textMesh != null && !string.IsNullOrEmpty(textMesh.text),
                    $"nameplate '{plate.name}' has visible text");
                Require(failures, label != null && label.localPosition.z > 0.1f,
                    $"nameplate '{plate.name}' text is in front of the plate (z={label?.localPosition.z:F2})");
            }

            log.AppendLine($"buildings={buildings.Count} roofs={roofs.Count} islands={islandNames.Length} " +
                           $"docks={docks.Count} nameplates={plates.Count} tokens={tokens.Count}");
            log.AppendLine($"height range={minHeight:F2}..{maxHeight:F2} footprints(18/12)={commercial18}/{standard12}");
            log.AppendLine(failures.Count == 0 ? "PASS" : "FAIL");
        }
        catch (System.Exception ex)
        {
            failures.Add("exception: " + ex);
            log.AppendLine("FAIL: " + ex);
        }
        finally
        {
            if (root != null) Object.DestroyImmediate(root);
        }

        foreach (string line in log.ToString().Split('\n'))
            Debug.Log($"[SubmergedParitySmokeTest] {line.TrimEnd()}");

        if (failures.Count > 0)
        {
            foreach (string f in failures) Debug.LogError($"[SubmergedParitySmokeTest] FAIL: {f}");
            EditorApplication.Exit(1);
            return;
        }

        Debug.Log("[SubmergedParitySmokeTest] PASS");
        EditorApplication.Exit(0);
    }

    private static void Require(List<string> failures, bool condition, string message)
    {
        if (!condition) failures.Add(message);
    }
}