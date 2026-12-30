using System;
using System.Collections.Generic;
using TwoWords.Location;
using UnityEngine;

/// <summary>
/// Lane 3 — Unity 3D AR Parity with Web SubmergedWorld & AnimeWater:
/// Generates a translucent water plane (y = 0), submerged seabed & city geometry (y < 0),
/// and named 3D islands anchored to live GPS coordinates.
/// Islands are defined by the SAME local (dx, dz) offsets as src/engine/entityManager.ts,
/// converted to real-world lat/lon and re-projected through GeoCoordinateUtils, so they
/// follow the locked GPS origin instead of hardcoded Vector3 world positions (CLAUDE.md rule 5).
/// The submerged city is built from Assets/Scripts/Generated/SubmergedBuildingTable.g.cs
/// (exported by scripts/gen-submerged-buildings.cjs from GET /api/buildings), so Unity
/// renders the same 80 OSM buildings with the same height/footprint rules as the web
/// layer (src/engine/submergedWorld.ts). The procedural grid is only a fallback when the
/// generated table is missing.
/// </summary>
public class UnitySubmergedWorldParity : MonoBehaviour
{
    [Header("Depth Layout (Meters) — matches src/engine/submergedWorld.ts")]
    public float waterLevelY = 0f;
    public float streetLevelY = -119.85f; // STREET_Y in web (SEABED_Y + 0.15)
    public float seabedLevelY = -120f;    // SEABED_Y in web

    [Header("Water Appearance")]
    public Color waterTint = new Color(0.06f, 0.58f, 0.85f, 0.22f);
    public Color buildingColor = new Color(0.09f, 0.31f, 0.39f, 1f);
    public Color seabedColor = new Color(0.02f, 0.09f, 0.17f, 1f);

    private Transform _root;
    private readonly List<GameObject> _spawnedObjects = new List<GameObject>();

    private void Start()
    {
        BuildSubmergedParityWorld();
        if (GeoLocationAnchor.Instance != null)
        {
            GeoLocationAnchor.Instance.OnOriginShifted += (_, _, _) => BuildSubmergedParityWorld();
        }
    }

    public void BuildSubmergedParityWorld()
    {
        if (_root != null)
        {
            DestroySafe(_root.gameObject);
        }
        _spawnedObjects.Clear();

        _root = new GameObject("UnitySubmergedWorldParity").transform;
        _root.SetParent(transform, false);

        CreateTranslucentWaterPlane();
        CreateSeabedPlane();
        CreateSubmergedCityGrid();
        CreateNamedIslands();
    }

    private void CreateTranslucentWaterPlane()
    {
        var water = GameObject.CreatePrimitive(PrimitiveType.Plane);
        water.name = "TranslucentAnimeWater";
        water.transform.SetParent(_root, false);
        water.transform.position = new Vector3(0f, waterLevelY, 0f);
        water.transform.localScale = new Vector3(40f, 1f, 40f);

        var col = water.GetComponent<Collider>();
        if (col != null) DestroySafe(col);

        var renderer = water.GetComponent<Renderer>();
        if (renderer != null)
        {
            Shader oceanShader = Shader.Find("TwoWords/TranslucentOceanSurface");
            if (oceanShader != null)
            {
                var mat = new Material(oceanShader);
                mat.SetColor("_Color", waterTint);
                renderer.material = mat;
            }
            else
            {
                var mat = new Material(Shader.Find("Standard"));
                mat.color = waterTint;
                mat.SetFloat("_Mode", 3f); // Transparent
                mat.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
                mat.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
                mat.SetInt("_ZWrite", 0);
                mat.EnableKeyword("_ALPHABLEND_ON");
                mat.renderQueue = 3000;
                renderer.material = mat;
            }
        }
        _spawnedObjects.Add(water);
    }

    private void CreateSeabedPlane()
    {
        var seabed = GameObject.CreatePrimitive(PrimitiveType.Plane);
        seabed.name = "SubmergedSeabed";
        seabed.transform.SetParent(_root, false);
        seabed.transform.position = new Vector3(0f, seabedLevelY, 0f);
        seabed.transform.localScale = new Vector3(40f, 1f, 40f);

        var renderer = seabed.GetComponent<Renderer>();
        if (renderer != null)
        {
            var mat = new Material(Shader.Find("Standard"));
            mat.color = seabedColor;
            renderer.material = mat;
        }
        _spawnedObjects.Add(seabed);
    }

    private void CreateSubmergedCityGrid()
    {
        var bldgMat = new Material(Shader.Find("Standard"));
        bldgMat.color = buildingColor;

        if (SubmergedBuildingTable.Items.Length > 0)
        {
            // Same buildings, coordinates and height/footprint rules as the web layer.
            // The table is a snapshot of the Oakland OSM area; when the anchor is far
            // away the city would land kilometres from the seabed plane, so skip it.
            bool anchored = GeoLocationAnchor.Instance != null && GeoLocationAnchor.Instance.isLocked;
            if (anchored)
            {
                EnsureCentroid();
                double anchorDistance = GeoCoordinateUtils.HaversineDistance(
                    GeoLocationAnchor.Instance.anchorLatitude,
                    GeoLocationAnchor.Instance.anchorLongitude,
                    _centroidLat,
                    _centroidLon);
                if (anchorDistance > 600d)
                {
                    Debug.LogWarning(
                        $"[UnitySubmergedWorldParity] Anchor is {anchorDistance:F0}m from the submerged-city dataset (600m); skipping buildings. Runtime re-query around the anchor is still to do.");
                    return;
                }
            }

            foreach (var b in SubmergedBuildingTable.Items)
            {
                CreateSubmergedBuilding(b, bldgMat);
            }
            return;
        }

        // Fallback: procedural grid (only when the generated table is missing).
        int idx = 0;
        for (int gx = -2; gx <= 2; gx++)
        {
            for (int gz = -2; gz <= 2; gz++)
            {
                if (gx == 0 && gz == 0) continue;
                idx++;
                float height = 6f + ((idx * 3.7f) % 9f);
                var bldg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                bldg.name = $"SubmergedBuilding_{idx}";
                bldg.transform.SetParent(_root, false);
                bldg.transform.position = new Vector3(gx * 22f, seabedLevelY + height * 0.5f, gz * 22f);
                bldg.transform.localScale = new Vector3(8f, height, 8f);
                var renderer = bldg.GetComponent<Renderer>();
                if (renderer != null) renderer.material = bldgMat;
                _spawnedObjects.Add(bldg);
            }
        }
    }

    private static float ComputeBuildingHeight(float height, int levels)
    {
        // Mirrors src/engine/submergedWorld.ts:
        //   rawH = height ?? (levels ? levels * 3.5 : 24)
        //   h    = min(110, max(12, rawH * 0.85))
        float rawH = height > 0f ? height : (levels > 0 ? levels * 3.5f : 24f);
        return Mathf.Min(110f, Mathf.Max(12f, rawH * 0.85f));
    }

    private static float FootprintForType(string type)
    {
        // Mirrors the web layer's commercial/office widening (18 vs 12).
        return (type == "commercial" || type == "office") ? 18f : 12f;
    }

    private void CreateSubmergedBuilding(SubmergedBuildingTable.Building b, Material mat)
    {
        bool anchored = GeoLocationAnchor.Instance != null && GeoLocationAnchor.Instance.isLocked;
        double originLat;
        double originLon;
        float originAlt;

        if (anchored)
        {
            originLat = GeoLocationAnchor.Instance.anchorLatitude;
            originLon = GeoLocationAnchor.Instance.anchorLongitude;
            // Scene is sea-level: ignore GPS altitude so buildings sit on the same
            // -120 m seabed as the web layer (which also uses altitude 0).
            originAlt = 0f;
        }
        else
        {
            // Editor fallback: sit the city around its own centroid so it is still
            // visible when no GPS anchor is locked (same intent as the islands' fallback).
            EnsureCentroid();
            originLat = _centroidLat;
            originLon = _centroidLon;
            originAlt = 0f;
        }

        // GPSToUnityPosition returns (X=east meters, Y=altitude delta, Z=north meters).
        Vector3 basePos = GeoCoordinateUtils.GPSToUnityPosition(
            b.Lat, b.Lon, seabedLevelY, originLat, originLon, originAlt);

        float height = ComputeBuildingHeight(b.Height, b.Levels);
        float footprint = FootprintForType(b.Type);

        var bldg = GameObject.CreatePrimitive(PrimitiveType.Cube);
        bldg.name = $"SubmergedBuilding_{b.Id}";
        bldg.transform.SetParent(_root, false);
        bldg.transform.position = new Vector3(basePos.x, seabedLevelY + height * 0.5f, basePos.z);
        bldg.transform.localScale = new Vector3(footprint, height, footprint);
        var renderer = bldg.GetComponent<Renderer>();
        if (renderer != null) renderer.material = mat;
        _spawnedObjects.Add(bldg);

        // Roof cap, matching the web layer's roof beacon (footprint * 0.65, 0.35, footprint * 0.65).
        var roof = GameObject.CreatePrimitive(PrimitiveType.Cube);
        roof.name = $"SubmergedBuildingRoof_{b.Id}";
        roof.transform.SetParent(_root, false);
        roof.transform.position = new Vector3(basePos.x, seabedLevelY + height + 0.18f, basePos.z);
        roof.transform.localScale = new Vector3(footprint * 0.65f, 0.35f, footprint * 0.65f);
        var roofRenderer = roof.GetComponent<Renderer>();
        if (roofRenderer != null) roofRenderer.material = mat;
        _spawnedObjects.Add(roof);
    }

    private bool _centroidReady;
    private double _centroidLat;
    private double _centroidLon;

    private void EnsureCentroid()
    {
        if (_centroidReady || SubmergedBuildingTable.Items.Length == 0) return;
        double lat = 0, lon = 0;
        foreach (var b in SubmergedBuildingTable.Items)
        {
            lat += b.Lat;
            lon += b.Lon;
        }
        _centroidLat = lat / SubmergedBuildingTable.Count;
        _centroidLon = lon / SubmergedBuildingTable.Count;
        _centroidReady = true;
    }

    private void CreateNamedIslands()
    {
        // Same island table as src/engine/entityManager.ts (dx/dz in meters from the locked origin),
        // so Unity and the web 3D map place islands at identical real-world locations.
        (string name, float dx, float dz, Color color)[] islands =
        {
            ("Oakland Corsair Harbor", 25f, 35f, new Color(0.94f, 0.27f, 0.27f)),
            ("Tetsuo's Neon Dojo Isle", -38f, -32f, new Color(0.22f, 0.74f, 0.97f)),
            ("Crimson Cove Island", 48f, -28f, new Color(0.96f, 0.62f, 0.04f)),
            ("Shinkai Shrine Atoll", -42f, 44f, new Color(0.66f, 0.33f, 0.97f)),
        };

        bool anchored = GeoLocationAnchor.Instance != null && GeoLocationAnchor.Instance.isLocked;
        double anchorLat = anchored ? GeoLocationAnchor.Instance.anchorLatitude : 0.0;
        double anchorLon = anchored ? GeoLocationAnchor.Instance.anchorLongitude : 0.0;
        float anchorAlt = anchored ? GeoLocationAnchor.Instance.anchorAltitude : 0f;
        double cosOriginLat = Math.Cos(anchorLat * Math.PI / 180.0);

        foreach (var isl in islands)
        {
            // Convert the local offset to real-world coordinates, then project to the local
            // Unity frame. Never hardcode a world position — on origin shift this whole
            // method re-runs (Start subscribes to OnOriginShifted) and re-projects.
            // Web's geoToWorld3D maps north to -z, so the shared table's dz is
            // south-positive; mirror it here or islands land on the opposite side.
            double lat = anchorLat - isl.dz / 111320.0;
            double lon = anchorLon + isl.dx / (111320.0 * cosOriginLat);
            Vector3 pos = anchored
                ? GeoCoordinateUtils.GPSToUnityPosition(lat, lon, 0.5f, anchorLat, anchorLon, 0f)
                : new Vector3(isl.dx, 0.5f, isl.dz); // Editor fallback: world origin == anchor

            var islandObj = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            islandObj.name = isl.name;
            islandObj.transform.SetParent(_root, false);
            islandObj.transform.position = pos;
            islandObj.transform.localScale = new Vector3(10f, 1.2f, 10f);
            var renderer = islandObj.GetComponent<Renderer>();
            if (renderer != null)
            {
                var mat = new Material(Shader.Find("Standard"));
                mat.color = isl.color;
                renderer.material = mat;
            }
            _spawnedObjects.Add(islandObj);

            // Dock, nameplate and pickable tokens mirror the web Island Exploration
            // Game View so the Unity scene has the same interactive landmarks. All
            // children are parented to the island, so an origin shift re-projects
            // the whole group with it.
            var dock = GameObject.CreatePrimitive(PrimitiveType.Cube);
            dock.name = isl.name + "_Dock";
            dock.transform.SetParent(islandObj.transform, false);
            dock.transform.localPosition = new Vector3(0f, 1.6f, 12f);
            dock.transform.localScale = new Vector3(6f, 1f, 0.8f);
            _spawnedObjects.Add(dock);

            var plate = GameObject.CreatePrimitive(PrimitiveType.Cube);
            plate.name = isl.name + "_Nameplate";
            plate.transform.SetParent(islandObj.transform, false);
            plate.transform.localPosition = new Vector3(0f, 5f, 0f);
            plate.transform.localScale = new Vector3(10f, 2.5f, 0.1f);
            _spawnedObjects.Add(plate);

            var label = new GameObject("Label");
            label.transform.SetParent(plate.transform, false);
            // Lift the text off the plate's front face (plate is 0.1 thick, so z=0 is inside it).
            label.transform.localPosition = new Vector3(0f, 0f, 0.11f);
            var text = label.AddComponent<TextMesh>();
            text.text = isl.name;
            text.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            text.characterSize = 0.18f;
            text.anchor = TextAnchor.MiddleCenter;
            text.color = Color.white;
            _spawnedObjects.Add(label);

            for (int i = 0; i < 3; i++)
            {
                Vector3 offset = i == 0
                    ? new Vector3(6f, 0f, 6f)
                    : i == 1 ? new Vector3(-6f, 0f, 6f) : new Vector3(0f, 0f, -8f);

                var token = GameObject.CreatePrimitive(PrimitiveType.Cube);
                token.name = isl.name + $"_Token_{i}";
                token.transform.SetParent(islandObj.transform, false);
                token.transform.localPosition = offset + new Vector3(0f, 1f, 0f);
                token.transform.localScale = Vector3.one * 0.8f;
                _spawnedObjects.Add(token);
            }
        }
    }

    private static void DestroySafe(UnityEngine.Object obj)
    {
        if (obj == null) return;
        if (Application.isPlaying) Destroy(obj);
        else DestroyImmediate(obj);
    }
}
