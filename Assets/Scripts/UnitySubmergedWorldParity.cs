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
            Destroy(_root.gameObject);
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
        if (col != null) Destroy(col);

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
            double lat = anchorLat + isl.dz / 111320.0;
            double lon = anchorLon + isl.dx / (111320.0 * cosOriginLat);
            Vector3 pos = anchored
                ? GeoCoordinateUtils.GPSToUnityPosition(lat, lon, 0.5f, anchorLat, anchorLon, anchorAlt)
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
        }
    }
}
