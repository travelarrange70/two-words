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
    public float streetLevelY = -319.85f; // STREET_Y in web (SEABED_Y + 0.15)
    public float seabedLevelY = -320f;    // SEABED_Y in web

    [Header("Water Appearance")]
    public Color waterTint = new Color(0.06f, 0.58f, 0.85f, 0.22f);
    public Color buildingColor = new Color(0.09f, 0.31f, 0.39f, 1f);
    public Color seabedColor = new Color(0.02f, 0.09f, 0.17f, 1f);

    private Transform _root;
    private readonly List<GameObject> _spawnedObjects = new List<GameObject>();

    /// <summary>Live buildings from SubmergedCityFetcher; null until the first successful re-query.</summary>
    private SubmergedBuildingTable.Building[] _runtimeBuildings;

    /// <summary>
    /// Buildings currently rendered by the parity world: the live runtime set when the
    /// fetcher has hydrated it, otherwise the generated snapshot. Shared with the
    /// 6-DoF dive-bounds provider so collision volumes match the visible city.
    /// </summary>
    public IReadOnlyList<SubmergedBuildingTable.Building> CurrentBuildings =>
        _runtimeBuildings != null && _runtimeBuildings.Length > 0 ? _runtimeBuildings : SubmergedBuildingTable.Items;

    /// <summary>Live streets from SubmergedCityFetcher; null until the first successful re-query.</summary>
    private SubmergedCityFetcher.StreetRoute[] _runtimeStreets;

    /// <summary>Emissive roof material shared by buildings in the current grid (cyan beacon, web parity).</summary>
    private Material _roofMaterial;

    private void Start()
    {
        BuildSubmergedParityWorld();
        if (GeoLocationAnchor.Instance != null)
        {
            GeoLocationAnchor.Instance.OnOriginShifted += (_, _, _) => BuildSubmergedParityWorld();
        }

        // Re-query the backend around the locked anchor and swap the generated snapshot for
        // live data. The fetcher keeps the static table as its fallback and never throws.
        var fetcherObject = new GameObject("SubmergedCityFetcher");
        fetcherObject.transform.SetParent(transform, false);
        fetcherObject.AddComponent<SubmergedCityFetcher>();
        SubmergedCityFetcher.BuildingsUpdated += SetRuntimeBuildings;
        SubmergedCityFetcher.StreetsUpdated += SetRuntimeStreets;
    }

    private void OnDestroy()
    {
        SubmergedCityFetcher.BuildingsUpdated -= SetRuntimeBuildings;
        SubmergedCityFetcher.StreetsUpdated -= SetRuntimeStreets;
    }

    /// <summary>
    /// Installs a runtime building list (from SubmergedCityFetcher) and rebuilds the world so
    /// the submerged city follows live GPS data instead of the generated snapshot.
    /// </summary>
    public void SetRuntimeBuildings(SubmergedBuildingTable.Building[] buildings)
    {
        _runtimeBuildings = buildings;
        BuildSubmergedParityWorld();
    }

    /// <summary>
    /// Installs a runtime street list (from SubmergedCityFetcher) and rebuilds the world so
    /// real OSM streets manifest on the seabed underneath the player's GPS location.
    /// </summary>
    public void SetRuntimeStreets(SubmergedCityFetcher.StreetRoute[] streets)
    {
        _runtimeStreets = streets;
        BuildSubmergedParityWorld();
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
        CreateSubmergedStreets();
        CreateSubmergedCityGrid();
        CreateNamedIslands();
        CreateWorldItems();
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

    private void CreateSubmergedStreets()
    {
        if (_runtimeStreets == null || _runtimeStreets.Length == 0) return;

        double originLat;
        double originLon;
        TryGetOrigin(out originLat, out originLon);

        var streetsRoot = new GameObject("SubmergedStreets").transform;
        streetsRoot.SetParent(_root, false);

        var roadMat = new Material(Shader.Find("Standard"));
        roadMat.color = new Color(0.08f, 0.22f, 0.34f, 1f);
        roadMat.EnableKeyword("_EMISSION");
        roadMat.SetColor("_EmissionColor", new Color(0.05f, 0.35f, 0.55f, 1f));
        roadMat.enableInstancing = true;

        foreach (var route in _runtimeStreets)
        {
            if (route == null || route.points == null || route.points.Length < 2) continue;
            float roadWidth = Mathf.Clamp(route.width, 1.5f, 12f);

            for (int i = 0; i < route.points.Length - 1; i++)
            {
                Vector3 a = GeoCoordinateUtils.GPSToUnityPosition(
                    route.points[i].lat, route.points[i].lon, streetLevelY, originLat, originLon, 0f);
                Vector3 b = GeoCoordinateUtils.GPSToUnityPosition(
                    route.points[i + 1].lat, route.points[i + 1].lon, streetLevelY, originLat, originLon, 0f);

                Vector3 delta = b - a;
                float length = delta.magnitude;
                if (length < 0.25f) continue;

                var seg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                seg.name = string.IsNullOrEmpty(route.name) ? $"Street_{route.id}_{i}" : $"{route.name}_{i}";
                seg.transform.SetParent(streetsRoot, false);
                seg.transform.position = (a + b) * 0.5f;
                seg.transform.rotation = Quaternion.LookRotation(delta.normalized, Vector3.up);
                seg.transform.localScale = new Vector3(roadWidth, 0.12f, length);

                var col = seg.GetComponent<Collider>();
                if (col != null) DestroySafe(col);

                var renderer = seg.GetComponent<Renderer>();
                if (renderer != null) renderer.sharedMaterial = roadMat;

                _spawnedObjects.Add(seg);
            }
        }
    }

    private void CreateSubmergedCityGrid()
    {
        var bldgMat = new Material(Shader.Find("Standard"));
        bldgMat.color = buildingColor;
        bldgMat.enableInstancing = true;

        _roofMaterial = new Material(Shader.Find("Standard"));
        _roofMaterial.color = buildingColor;
        _roofMaterial.enableInstancing = true;
        _roofMaterial.EnableKeyword("_EMISSION");
        _roofMaterial.SetColor("_EmissionColor", new Color(0.24f, 0.72f, 0.97f, 1f));

        if (_runtimeBuildings != null && _runtimeBuildings.Length > 0)
        {
            // Live data was requested around the current anchor, so it already matches it and
            // the 600m dataset-distance guard does not apply.
            foreach (var b in _runtimeBuildings)
            {
                CreateSubmergedBuilding(b, bldgMat);
            }
            return;
        }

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

    private float ComputeBuildingHeight(float height, int levels)
    {
        // Mirrors src/engine/submergedWorld.ts:
        //   rawH = height ?? (levels ? levels * 3.5 : 24)
        //   h    = min(310, max(12, rawH * 0.85))  // 310 = |SEABED_Y| - 10
        float rawH = height > 0f ? height : (levels > 0 ? levels * 3.5f : 24f);
        float maxHeight = Mathf.Abs(seabedLevelY) - 10f;
        return Mathf.Min(maxHeight, Mathf.Max(12f, rawH * 0.85f));
    }

    private static float FootprintForType(string type)
    {
        // Mirrors the web layer's commercial/office widening (18 vs 12).
        return (type == "commercial" || type == "office") ? 18f : 12f;
    }

    /// <summary>
    /// Returns the live GPS anchor when locked, otherwise the building table centroid
    /// (editor fallback). Shared by buildings and streets so both use the same origin.
    /// </summary>
    private bool TryGetOrigin(out double originLat, out double originLon)
    {
        var anchor = GeoLocationAnchor.Instance;
        if (anchor != null && anchor.isLocked)
        {
            originLat = anchor.anchorLatitude;
            originLon = anchor.anchorLongitude;
            return true;
        }

        EnsureCentroid();
        originLat = _centroidLat;
        originLon = _centroidLon;
        return true;
    }

    private void CreateSubmergedBuilding(SubmergedBuildingTable.Building b, Material mat)
    {
        double originLat;
        double originLon;
        TryGetOrigin(out originLat, out originLon);
        // Scene is sea-level: ignore GPS altitude so buildings sit on the same
        // seabed as the web layer (which also uses altitude 0).
        float originAlt = 0f;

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
        var bldgCol = bldg.GetComponent<Collider>();
        if (bldgCol != null) DestroySafe(bldgCol);
        var renderer = bldg.GetComponent<Renderer>();
        if (renderer != null) renderer.material = mat;
        _spawnedObjects.Add(bldg);

        // Roof cap, matching the web layer's roof beacon (footprint * 0.65, 0.35, footprint * 0.65).
        var roof = GameObject.CreatePrimitive(PrimitiveType.Cube);
        roof.name = $"SubmergedBuildingRoof_{b.Id}";
        roof.transform.SetParent(_root, false);
        roof.transform.position = new Vector3(basePos.x, seabedLevelY + height + 0.18f, basePos.z);
        roof.transform.localScale = new Vector3(footprint * 0.65f, 0.35f, footprint * 0.65f);
        var roofCol = roof.GetComponent<Collider>();
        if (roofCol != null) DestroySafe(roofCol);
        var roofRenderer = roof.GetComponent<Renderer>();
        if (roofRenderer != null) roofRenderer.material = _roofMaterial != null ? _roofMaterial : mat;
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

            var islandObj = new GameObject(isl.name);
            islandObj.transform.SetParent(_root, false);
            islandObj.transform.position = pos;
            _spawnedObjects.Add(islandObj);

            // Web island stack (entityManager.ts:569-627): foam ring, sand, grass,
            // dock, tower, roof, beacon and a billboarded nameplate at y=10.4.
            CreateFoamRing($"{isl.name}_FoamRing", islandObj.transform);
            CreateTaperedCylinder($"{isl.name}_Sand", 8.2f, 6.8f, 0.95f,
                new Color(253f / 255f, 230f / 255f, 138f / 255f), islandObj.transform, new Vector3(0f, 0.35f, 0f));
            CreateTaperedCylinder($"{isl.name}_Grass", 5.8f, 4.8f, 1.15f,
                new Color(74f / 255f, 222f / 255f, 128f / 255f), islandObj.transform, new Vector3(0f, 1.18f, 0f));
            CreateTaperedCylinder($"{isl.name}_Tower", 1.6f, 1.1f, 4.6f,
                new Color(248f / 255f, 250f / 255f, 252f / 255f), islandObj.transform, new Vector3(0f, 3.8f, 0f));
            CreateTaperedCylinder($"{isl.name}_Roof", 1.5f, 0f, 1.4f, isl.color, islandObj.transform, new Vector3(0f, 6.7f, 0f));
            CreateBeacon($"{isl.name}_Beacon", isl.color, islandObj.transform, new Vector3(0f, 8.0f, 0f));

            // Dock, nameplate and pickable tokens mirror the web Island Exploration
            // Game View so the Unity scene has the same interactive landmarks. All
            // children are parented to the island, so an origin shift re-projects
            // the whole group with it.
            var dock = GameObject.CreatePrimitive(PrimitiveType.Cube);
            dock.name = isl.name + "_Dock";
            dock.transform.SetParent(islandObj.transform, false);
            dock.transform.localPosition = new Vector3(0f, 0.45f, 7.6f);
            dock.transform.localScale = new Vector3(2.2f, 0.3f, 4.4f);
            var dockMat = new Material(Shader.Find("Standard"));
            dockMat.color = new Color(0.573f, 0.251f, 0.055f); // #92400e
            dock.GetComponent<Renderer>().material = dockMat;
            _spawnedObjects.Add(dock);

            var plate = GameObject.CreatePrimitive(PrimitiveType.Cube);
            plate.name = isl.name + "_Nameplate";
            plate.transform.SetParent(islandObj.transform, false);
            plate.transform.localPosition = new Vector3(0f, 10.4f, 0f);
            plate.transform.localScale = new Vector3(6.5f, 2.2f, 0.1f);
            var plateMat = new Material(Shader.Find("Standard"));
            plateMat.color = new Color(0.059f, 0.090f, 0.165f); // #0f172a
            plate.GetComponent<Renderer>().material = plateMat;
            _spawnedObjects.Add(plate);

            var label = new GameObject("Label");
            label.transform.SetParent(plate.transform, false);
            // Lift the text off the plate's front face (plate is 0.1 thick, so z=0 is inside it).
            label.transform.localPosition = new Vector3(0f, 0f, 0.11f);
            var text = label.AddComponent<TextMesh>();
            string labelText = "🏝️ " + isl.name;
            if (labelText.Length > 14) labelText = labelText.Substring(0, 14); // web truncates to 14 chars
            text.text = labelText;
            text.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            text.characterSize = 0.5f;
            text.anchor = TextAnchor.MiddleCenter;
            text.color = Color.white;
            label.AddComponent<Billboard>();
            _spawnedObjects.Add(label);

            for (int i = 0; i < 3; i++)
            {
                Vector3 offset = i == 0
                    ? new Vector3(6f, 0f, 6f)
                    : i == 1 ? new Vector3(-6f, 0f, 6f) : new Vector3(0f, 0f, -8f);

                var token = GameObject.CreatePrimitive(PrimitiveType.Cube);
                token.name = isl.name + $"_Token_{i}";
                token.transform.SetParent(islandObj.transform, false);
                token.transform.localPosition = offset + new Vector3(0f, 2.2f, 0f);
                token.transform.localScale = Vector3.one * 0.8f;
                _spawnedObjects.Add(token);
            }
        }
    }

    private static Material NewMat(Color color, bool transparent = false)
    {
        var mat = new Material(Shader.Find(transparent ? "Unlit/Transparent" : "Standard"));
        mat.color = color;
        if (transparent)
        {
            mat.SetInt("_ZWrite", 0);
            mat.renderQueue = 3000;
        }
        return mat;
    }

    private static Mesh CreateTaperedCylinderMesh(float bottomRadius, float topRadius, float height)
    {
        // Start from Unity's capped cylinder (height 1, radius 1) and deform the vertices,
        // which preserves the primitive's correct winding, caps and normals.
        var temp = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        var src = temp.GetComponent<MeshFilter>().sharedMesh;
        var mesh = UnityEngine.Object.Instantiate(src);
        UnityEngine.Object.DestroyImmediate(temp);

        var verts = mesh.vertices;
        for (int i = 0; i < verts.Length; i++)
        {
            // Unity's Cylinder primitive is height 2 and radius 0.5, centered at origin.
            float t = Mathf.Clamp01(verts[i].y / 2f + 0.5f);
            float r = Mathf.Lerp(bottomRadius, topRadius, t);
            verts[i].x *= r * 2f;
            verts[i].z *= r * 2f;
            verts[i].y *= height * 0.5f;
        }
        mesh.vertices = verts;
        mesh.RecalculateNormals();
        mesh.RecalculateBounds();
        return mesh;
    }

    private void CreateTaperedCylinder(string name, float bottomRadius, float topRadius, float height,
        Color color, Transform parent, Vector3 localPosition)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        go.transform.localPosition = localPosition;
        go.AddComponent<MeshFilter>().sharedMesh = CreateTaperedCylinderMesh(bottomRadius, topRadius, height);
        go.AddComponent<MeshRenderer>().sharedMaterial = NewMat(color);
        _spawnedObjects.Add(go);
    }

    private static Mesh CreateRingMesh(float innerRadius, float outerRadius, int segments)
    {
        var verts = new Vector3[segments * 2];
        var uvs = new Vector2[segments * 2];
        var tris = new int[segments * 6];

        for (int i = 0; i < segments; i++)
        {
            float a0 = (float)i / segments * Mathf.PI * 2f;
            float a1 = (float)(i + 1) / segments * Mathf.PI * 2f;
            int i0 = i * 2;
            int j0 = ((i + 1) % segments) * 2;

            verts[i0] = new Vector3(Mathf.Cos(a0) * innerRadius, 0f, Mathf.Sin(a0) * innerRadius);
            verts[i0 + 1] = new Vector3(Mathf.Cos(a0) * outerRadius, 0f, Mathf.Sin(a0) * outerRadius);
            uvs[i0] = new Vector2(0f, 0f);
            uvs[i0 + 1] = new Vector2(1f, 0f);

            tris[i * 6] = i0;
            tris[i * 6 + 1] = j0;
            tris[i * 6 + 2] = j0 + 1;
            tris[i * 6 + 3] = i0;
            tris[i * 6 + 4] = j0 + 1;
            tris[i * 6 + 5] = i0 + 1;
        }

        var mesh = new Mesh { name = "FoamRing" };
        mesh.vertices = verts;
        mesh.uv = uvs;
        mesh.triangles = tris;
        mesh.RecalculateNormals();
        mesh.RecalculateBounds();
        return mesh;
    }

    private void CreateFoamRing(string name, Transform parent)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        go.transform.localPosition = new Vector3(0f, 0.08f, 0f);
        go.AddComponent<MeshFilter>().sharedMesh = CreateRingMesh(8.2f, 9.2f, 32);
        go.AddComponent<MeshRenderer>().sharedMaterial = NewMat(new Color(1f, 1f, 1f, 0.85f), transparent: true);
        _spawnedObjects.Add(go);
    }

    private static Mesh CreateOctahedronMesh(float radius)
    {
        var verts = new Vector3[]
        {
            new Vector3(radius, 0f, 0f), new Vector3(-radius, 0f, 0f),
            new Vector3(0f, radius, 0f), new Vector3(0f, -radius, 0f),
            new Vector3(0f, 0f, radius), new Vector3(0f, 0f, -radius),
        };
        var tris = new int[]
        {
            0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4,
            0, 4, 5, 4, 1, 5, 1, 3, 5, 3, 0, 5,
        };

        var mesh = new Mesh { name = "Octahedron" };
        mesh.vertices = verts;
        mesh.triangles = tris;
        mesh.RecalculateNormals();
        mesh.RecalculateBounds();
        return mesh;
    }

    private void CreateBeacon(string name, Color color, Transform parent, Vector3 localPosition)
    {
        var go = new GameObject(name);
        go.transform.SetParent(parent, false);
        go.transform.localPosition = localPosition;
        go.AddComponent<MeshFilter>().sharedMesh = CreateOctahedronMesh(0.85f);
        go.AddComponent<MeshRenderer>().sharedMaterial = NewMat(color, transparent: true);
        _spawnedObjects.Add(go);
    }

    private static readonly (string Id, float Dx, float Dz, float Alt, int Value, string Color)[] PartnerItems =
    {
        ("partner_starbucks_1", 18f, -22f, 4f, 40, "#00704A"),
        ("partner_mcdonalds_1", -16f, -18f, 2.5f, 35, "#FFC72C"),
        ("partner_target_1", -24f, 16f, 2.5f, 50, "#CC0000"),
        ("partner_costco_1", 28f, 24f, 2.5f, 75, "#005DAA"),
        ("npc_tetsuo_shrine", -34f, -26f, 2.5f, 80, "#38bdf8"),
        ("npc_kaneda_garage", 42f, -22f, 2.5f, 65, "#ef4444"),
        ("npc_kei_outpost", -36f, 38f, 2.5f, 55, "#f4c95d"),
    };

    private static readonly (string Id, float Dx, float Dz, float Alt, int Value, string Color)[] RelicItems =
    {
        ("relic_harbor_chronometer", 12f, -10f, 1f, 90, "#fbbf24"),
        ("relic_sunken_neon_sign", -18f, -14f, -6.8f, 110, "#38bdf8"),
        ("relic_brass_diving_bell", 20f, -18f, -7.5f, 100, "#f59e0b"),
        ("relic_subway_master_key", -28f, 14f, -10.8f, 140, "#a855f7"),
        ("relic_esper_tuning_fork", 26f, 18f, -10.6f, 150, "#22d3ee"),
        ("relic_armada_sea_seal", -12f, 28f, -10.9f, 135, "#60a5fa"),
        ("relic_twoword_codex", 0f, -32f, -12.6f, 250, "#f472b6"),
    };

    /// <summary>
    /// Seeds the same 60 origin-relative items as the web layer: 28 procedural surface
    /// items, 18 submerged items, 7 partner landmarks, and 7 story relics. Positions
    /// use the shared convention x=east, z=south (web world z is south-positive), so
    /// dz is negated on the Z axis here. Each item gets a collider for pickup.
    /// </summary>
    private void CreateWorldItems()
    {
        var root = new GameObject("WorldItems").transform;
        root.SetParent(_root, false);

        string[] surfaceTypes = { "doubloons", "cannonball", "repair_kit", "ancient_relic", "rum_cask", "pirate_sword", "wooden_leg", "captain_hat", "spyglass" };
        for (int i = 0; i < 28; i++)
        {
            float angle = (i / 28f) * Mathf.PI * 2f + (i % 3) * 0.18f;
            float dist = 14f + (i % 6) * 14f;
            string type = surfaceTypes[i % surfaceTypes.Length];
            SpawnItem(root, $"WorldItem_Item_{i}", Mathf.Sin(angle) * dist, 1.2f, -Mathf.Cos(angle) * dist, ItemColor(type));
        }

        string[] submergedTypes = { "doubloons", "ancient_relic", "repair_kit", "spyglass", "captain_hat", "cannonball" };
        for (int i = 0; i < 18; i++)
        {
            float angle = (i / 18f) * Mathf.PI * 2f + 0.25f;
            float dist = 10f + (i % 5) * 11f;
            bool midWater = i % 3 == 0;
            float alt = midWater ? -5.0f : -10.4f - (i % 4) * 0.25f;
            string type = submergedTypes[i % submergedTypes.Length];
            SpawnItem(root, $"WorldItem_SubmergedItem_{i}", Mathf.Sin(angle) * dist, alt, -Mathf.Cos(angle) * dist, ItemColor(type));
        }

        foreach (var p in PartnerItems)
            SpawnItem(root, $"WorldItem_Partner_{p.Id}", p.Dx, p.Alt, -p.Dz, p.Color);

        foreach (var r in RelicItems)
            SpawnItem(root, $"WorldItem_Relic_{r.Id}", r.Dx, r.Alt, -r.Dz, r.Color);
    }

    private static string ItemColor(string type) => type switch
    {
        "doubloons" => "#ffd166",
        "cannonball" => "#94a3b8",
        "repair_kit" => "#34d399",
        "ancient_relic" => "#c084fc",
        "rum_cask" => "#fb923c",
        "pirate_sword" => "#f43f5e",
        "wooden_leg" => "#d97706",
        "captain_hat" => "#a855f7",
        "spyglass" => "#38bdf8",
        _ => "#ffffff",
    };

    private static void SpawnItem(Transform parent, string name, float x, float y, float z, string colorHex)
    {
        var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
        go.name = name;
        go.transform.SetParent(parent, false);
        go.transform.localPosition = new Vector3(x, y, z);
        go.transform.localScale = Vector3.one * 0.7f;

        var renderer = go.GetComponent<Renderer>();
        if (renderer != null)
        {
            var mat = new Material(Shader.Find("Standard"));
            if (ColorUtility.TryParseHtmlString(colorHex, out var color)) mat.color = color;
            renderer.material = mat;
        }
    }

    private static void DestroySafe(UnityEngine.Object obj)
    {
        if (obj == null) return;
        if (Application.isPlaying) Destroy(obj);
        else DestroyImmediate(obj);
    }
}
