using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class WorldPlaceholderSpawner
{
    public static void PopulateFromCommandLine()
    {
        PopulateWorld(8, 12.0f, 3.5f, 42);
    }

    [MenuItem("Tools/World Builder/Populate Placeholder World")]
    public static void PopulateFromMenu()
    {
        PopulateWorld(8, 12f, 3.5f, 42);
    }

    public static void PopulateWorld(int gridSize, float spacing, float jitter, int seed)
    {
        System.Random rng = new System.Random(seed);

        GameObject root = GameObject.Find("WorldPlaceholders_Root");
        if (root == null)
        {
            root = new GameObject("WorldPlaceholders_Root");
        }

        GameObject terrainGroup = GetOrCreateChild(root.transform, "Terrain_Blocks");
        GameObject landmarksGroup = GetOrCreateChild(root.transform, "Landmarks_Waypoints");
        GameObject spawnsGroup = GetOrCreateChild(root.transform, "Encounter_Spawns");

        float halfOffset = (gridSize - 1) * spacing * 0.5f;

        for (int x = 0; x < gridSize; x++)
        {
            for (int z = 0; z < gridSize; z++)
            {
                float jitterX = (float)((rng.NextDouble() * 2.0 - 1.0) * jitter);
                float jitterZ = (float)((rng.NextDouble() * 2.0 - 1.0) * jitter);

                float posX = (x * spacing) - halfOffset + jitterX;
                float posZ = (z * spacing) - halfOffset + jitterZ;

                GameObject block = GameObject.CreatePrimitive(PrimitiveType.Cube);
                block.name = $"Block_{x}_{z}";
                block.transform.SetParent(terrainGroup.transform);
                block.transform.position = new Vector3(posX, 0.5f, posZ);
                block.transform.localScale = new Vector3(3.5f, 1.0f, 3.5f);
                ApplyColor(block, new Color(0.32f, 0.52f, 0.36f));

                if ((x + z) % 2 == 0)
                {
                    GameObject poi = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                    poi.name = $"Landmark_POI_{x}_{z}";
                    poi.transform.SetParent(landmarksGroup.transform);
                    poi.transform.position = new Vector3(posX + 1.2f, 2.5f, posZ - 1.2f);
                    poi.transform.localScale = new Vector3(0.8f, 2.5f, 0.8f);
                    ApplyColor(poi, new Color(0.24f, 0.56f, 0.88f));
                }

                GameObject spawn = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                spawn.name = $"Spawn_Node_{x}_{z}";
                spawn.transform.SetParent(spawnsGroup.transform);
                spawn.transform.position = new Vector3(posX - 1.2f, 1.0f, posZ + 1.2f);
                spawn.transform.localScale = new Vector3(1.1f, 1.1f, 1.1f);
                ApplyColor(spawn, new Color(0.92f, 0.55f, 0.20f));
            }
        }

        EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());
        EditorSceneManager.SaveOpenScenes();
        AssetDatabase.SaveAssets();
        Debug.Log($"WorldPlaceholderSpawner finished populating {gridSize}x{gridSize} grid.");
    }

    private static GameObject GetOrCreateChild(Transform parent, string childName)
    {
        Transform existing = parent.Find(childName);
        if (existing != null) return existing.gameObject;
        GameObject go = new GameObject(childName);
        go.transform.SetParent(parent);
        return go;
    }

    private static void ApplyColor(GameObject obj, Color color)
    {
        Renderer renderer = obj.GetComponent<Renderer>();
        if (renderer != null)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            Material mat = new Material(shader);
            mat.color = color;
            renderer.sharedMaterial = mat;
        }
    }
}
