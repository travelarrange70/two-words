using System;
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
///   water at y=0, seabed at y=-320, heights clamped to [12, 310],
///   footprints 18 (commercial/office) / 12 (else).
/// Run with:
///   Unity.exe -batchmode -executeMethod SubmergedParitySmokeTest.Run -projectPath &lt;project&gt;
/// </summary>
public static class SubmergedParitySmokeTest
{
    private const int ExpectedBuildings = 80;
    private const float SeabedY = -320f;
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

                Require(failures, h >= 12f - 0.01f && h <= 310f + 0.01f,
                    $"building {b.name} height {h:F2} outside [12,310]");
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

            // Web island stack parts (entityManager.ts:569-627), 4 of each.
            string[] partSuffixes = { "_FoamRing", "_Sand", "_Grass", "_Tower", "_Roof", "_Beacon" };
            foreach (string suffix in partSuffixes)
            {
                var parts = all.Where(o => o.name.EndsWith(suffix)).ToList();
                Require(failures, parts.Count == islandNames.Length,
                    $"{suffix} parts={parts.Count} (expected {islandNames.Length})");
            }

            var sandParts = all.Where(o => o.name.EndsWith("_Sand")).ToList();
            foreach (var sand in sandParts)
            {
                var rend = sand.GetComponent<Renderer>();
                Require(failures, rend != null && Mathf.Abs(rend.bounds.size.y - 0.95f) < 0.05f,
                    $"sand {sand.name} height={rend?.bounds.size.y:F2} (expected 0.95)");
            }
            var towerParts = all.Where(o => o.name.EndsWith("_Tower")).ToList();
            foreach (var tower in towerParts)
            {
                var rend = tower.GetComponent<Renderer>();
                Require(failures, rend != null && Mathf.Abs(rend.bounds.size.y - 4.6f) < 0.05f,
                    $"tower {tower.name} height={rend?.bounds.size.y:F2} (expected 4.6)");
            }

            var grassParts = all.Where(o => o.name.EndsWith("_Grass")).ToList();
            foreach (var grass in grassParts)
            {
                var rend = grass.GetComponent<Renderer>();
                Require(failures, rend != null && Mathf.Abs(rend.bounds.size.y - 1.15f) < 0.05f,
                    $"grass {grass.name} height={rend?.bounds.size.y:F2} (expected 1.15)");
            }
            var roofParts = all.Where(o => o.name.EndsWith("_Roof")).ToList();
            foreach (var roof in roofParts)
            {
                var rend = roof.GetComponent<Renderer>();
                Require(failures, rend != null && Mathf.Abs(rend.bounds.size.y - 1.4f) < 0.05f,
                    $"roof {roof.name} height={rend?.bounds.size.y:F2} (expected 1.4)");
            }
            var beaconParts = all.Where(o => o.name.EndsWith("_Beacon")).ToList();
            foreach (var beacon in beaconParts)
            {
                var rend = beacon.GetComponent<Renderer>();
                Require(failures, rend != null && Mathf.Abs(rend.bounds.size.x - 1.7f) < 0.05f,
                    $"beacon {beacon.name} width={rend?.bounds.size.x:F2} (expected 1.7)");
            }
            var foamParts = all.Where(o => o.name.EndsWith("_FoamRing")).ToList();
            foreach (var foam in foamParts)
            {
                var rend = foam.GetComponent<Renderer>();
                Require(failures, rend != null && Mathf.Abs(rend.bounds.size.x - 18.4f) < 0.1f,
                    $"foam {foam.name} diameter={rend?.bounds.size.x:F2} (expected 18.4)");
            }

            foreach (var plate in plates)
            {
                Require(failures, Mathf.Abs(plate.transform.localPosition.y - 10.4f) < 0.01f,
                    $"nameplate '{plate.name}' y={plate.transform.localPosition.y:F2} (expected 10.4)");
                var label = plate.transform.Find("Label");
                var textMesh = label != null ? label.GetComponent<TextMesh>() : null;
                Require(failures, textMesh != null && textMesh.text.Length <= 14,
                    $"nameplate '{plate.name}' text truncated to 14 chars (len={textMesh?.text.Length})");
                Require(failures, label != null && label.GetComponent<Billboard>() != null,
                    $"nameplate '{plate.name}' has a Billboard");
            }

            var items = all.Where(o => o.name.StartsWith("WorldItem_")).ToList();
            Require(failures, items.Count == 60, $"world items={items.Count} (expected 60)");
            float minItemY = float.MaxValue;
            float maxItemY = float.MinValue;
            foreach (var item in items)
            {
                Require(failures, item.GetComponent<Collider>() != null, $"item {item.name} is pickable (has collider)");
                minItemY = Mathf.Min(minItemY, item.transform.localPosition.y);
                maxItemY = Mathf.Max(maxItemY, item.transform.localPosition.y);
            }
            Require(failures, minItemY >= -13f && maxItemY <= 5f,
                $"item y range={minItemY:F1}..{maxItemY:F1} outside [-13,5]");

            var starbucks = GameObject.Find("WorldItem_Partner_partner_starbucks_1");
            Require(failures, starbucks != null
                    && Mathf.Abs(starbucks.transform.localPosition.x - 18f) < 0.01f
                    && Mathf.Abs(starbucks.transform.localPosition.z - 22f) < 0.01f,
                "Starbucks at (18, 4, 22) [dz=-22]");
            var tetsuo = GameObject.Find("WorldItem_Partner_npc_tetsuo_shrine");
            Require(failures, tetsuo != null
                    && Mathf.Abs(tetsuo.transform.localPosition.x + 34f) < 0.01f
                    && Mathf.Abs(tetsuo.transform.localPosition.z - 26f) < 0.01f,
                "Tetsuo token at (-34, 2.5, 26) [dz=-26]");

            // Runtime street data rebuilds the world and lays ribbons on the street level.
            var testRoutes = new[]
            {
                new SubmergedCityFetcher.StreetRoute
                {
                    id = 9001,
                    name = "Parity Street",
                    highway = "residential",
                    width = 4.5f,
                    points = new[]
                    {
                        new SubmergedCityFetcher.StreetPoint { lat = 37.8715, lon = -122.2730 },
                        new SubmergedCityFetcher.StreetPoint { lat = 37.8716, lon = -122.2728 },
                    },
                },
            };
            parity.SetRuntimeStreets(testRoutes);
            Transform streetsRoot = GameObject.Find("SubmergedStreets")?.transform;
            Require(failures, streetsRoot != null, "runtime streets root exists");
            if (streetsRoot != null)
            {
                Require(failures, streetsRoot.childCount == 1,
                    $"street segments={streetsRoot.childCount} (expected 1)");
                if (streetsRoot.childCount > 0)
                {
                    Transform street = streetsRoot.GetChild(0);
                    Require(failures, Mathf.Abs(street.position.y - parity.streetLevelY) < 0.01f,
                        $"street y={street.position.y:F2} (expected {parity.streetLevelY:F2})");
                }
            }

            log.AppendLine($"buildings={buildings.Count} roofs={roofs.Count} islands={islandNames.Length} " +
                           $"docks={docks.Count} nameplates={plates.Count} tokens={tokens.Count} items={items.Count}");

            // Contract: GET /api/fleet/events returns lat/lng, POIData wants
            // latitude/longitude. The mapper must not silently zero them out.
            var mapped = TwoWords.Network.BackendNetworkManager.MapFleetEventsToPOIs(
                new List<TwoWords.Network.FleetEventDto>
                {
                    new TwoWords.Network.FleetEventDto
                    {
                        id = "evt_test",
                        kind = "raid",
                        title = "Test Raid",
                        lat = 37.804456,
                        lng = -122.271356,
                        altitude = 0f
                    }
                });
            Require(failures, mapped.Count == 1, "mapped 1 fleet event to 1 POI");
            if (mapped.Count == 1)
            {
                Require(failures, Math.Abs(mapped[0].latitude - 37.804456) < 1e-9, "event lat -> POI latitude");
                Require(failures, Math.Abs(mapped[0].longitude - -122.271356) < 1e-9, "event lng -> POI longitude");
                Require(failures, mapped[0].category == "raid", "event kind -> POI category");
                Require(failures, mapped[0].title == "Test Raid", "event title preserved");
            }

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
            if (root != null) UnityEngine.Object.DestroyImmediate(root);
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