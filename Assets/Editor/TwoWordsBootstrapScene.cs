#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using TwoWords.Gameplay;
using TwoWords.Geospatial;
using TwoWords.Navigation;
using TwoWords.UI;

namespace TwoWords.Editor
{
    /// <summary>
    /// Creates a minimal bootstrap scene with the project's runtime hierarchy and
    /// makes it the first build scene. Used to unblock player builds while the
    /// project has no authored scene yet.
    /// </summary>
    public static class TwoWordsBootstrapScene
    {
        private const string ScenePath = "Assets/Scenes/TwoWordsBootstrap.unity";

        [MenuItem("Tools/TwoWords/Create Bootstrap Scene")]
        public static void Create()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var modeType = typeof(UnityEditor.SceneManagement.NewSceneMode);
            var modeNames = Enum.GetNames(modeType);
            var singleName = modeNames.FirstOrDefault(n =>
                n.Equals("SingleMode", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("Singleton", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("SingleScene", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("Single", StringComparison.OrdinalIgnoreCase));
            if (singleName == null)
                singleName = modeNames.FirstOrDefault(n => n.IndexOf("single", StringComparison.OrdinalIgnoreCase) >= 0);
            if (singleName == null)
            {
                Debug.LogError($"[TwoWordsBootstrap] No single-scene mode in {string.Join(", ", modeNames)}");
                return;
            }
            Debug.Log($"[TwoWordsBootstrap] NewSceneMode values: {string.Join(", ", modeNames)} -> using {singleName}");
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, (UnityEditor.SceneManagement.NewSceneMode)Enum.Parse(modeType, singleName));

            var controller = new GameObject("[GameController]");
            Ensure<GPSLocationProvider>(controller);
            Ensure<ViewModeManager>(controller);
            Ensure<GeospatialLiveViewManager>(controller);
            Ensure<Google3DTilesMapController>(controller);
            Ensure<MapPOIController>(controller);
            Ensure<Network.BackendNetworkManager>(controller);

            new GameObject("Geospatial Creator Origin");

            var avatar = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            avatar.name = "PlayerAvatar";
            avatar.transform.position = Vector3.zero;
            Ensure<PlayerAvatarController>(avatar);

            var ring = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            ring.name = "GroundRadiusRing";
            ring.transform.SetParent(avatar.transform);
            ring.transform.localPosition = new Vector3(0f, -0.95f, 0f);
            ring.transform.localScale = new Vector3(3f, 0.02f, 3f);

            var route = new GameObject("GPS Route Renderer");
            var routeRenderer = Ensure<GPSRouteRenderer>(route);
            routeRenderer.playerTransform = avatar.transform;

            var lighting = new GameObject("Dynamic World Lighting");
            Ensure<Visuals.DynamicWorldLighting>(lighting);

            var audio = new GameObject("Audio Manager");
            Ensure<Audio.AudioManager>(audio);

            var text = new GameObject("Floating Text Manager");
            Ensure<FloatingTextManager>(text);

            var cameraGo = new GameObject("Main Camera");
            cameraGo.tag = "MainCamera";
            cameraGo.AddComponent<Camera>();
            cameraGo.transform.position = new Vector3(0f, 1.5f, -10f);

            var lightGo = new GameObject("Directional Light");
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1f;

            var scene = EditorSceneManager.GetActiveScene();
            EditorSceneManager.MarkSceneDirty(scene);
            if (!EditorSceneManager.SaveScene(scene, ScenePath))
            {
                Debug.LogError($"[TwoWordsBootstrap] Failed to save {ScenePath}");
                return;
            }

            AssetDatabase.Refresh();
            var sceneAsset = AssetDatabase.LoadAssetAtPath<SceneAsset>(ScenePath);
            if (sceneAsset == null)
            {
                Debug.LogError($"[TwoWordsBootstrap] Scene asset not found at {ScenePath}");
                return;
            }

            var scenes = new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            scenes.RemoveAll(s => s.path == ScenePath);
            scenes.Insert(0, new EditorBuildSettingsScene(ScenePath, true));
            EditorBuildSettings.scenes = scenes.ToArray();

            Debug.Log($"[TwoWordsBootstrap] Saved {ScenePath} and set it as the first build scene.");
        }

        /// <summary>
        /// Creates a lean build-test scene with the core hierarchy but without the
        /// Cesium/Google 3D Tiles view components, whose shader variants dominate
        /// the full-scene build (the observed prep was ~36 GB). Sets this scene first.
        /// </summary>
        public static void CreateLean()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var modeType = typeof(UnityEditor.SceneManagement.NewSceneMode);
            var modeNames = Enum.GetNames(modeType);
            var singleName = modeNames.FirstOrDefault(n =>
                n.Equals("Single", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("SingleMode", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("Singleton", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("SingleScene", StringComparison.OrdinalIgnoreCase));
            if (singleName == null)
                singleName = modeNames.FirstOrDefault(n => n.IndexOf("single", StringComparison.OrdinalIgnoreCase) >= 0);
            if (singleName == null)
            {
                Debug.LogError($"[TwoWordsBootstrap] No single-scene mode in {string.Join(", ", modeNames)}");
                return;
            }
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, (UnityEditor.SceneManagement.NewSceneMode)Enum.Parse(modeType, singleName));

            var controller = new GameObject("[GameController]");
            Ensure<GPSLocationProvider>(controller);
            Ensure<ViewModeManager>(controller);
            Ensure<MapPOIController>(controller);
            Ensure<Network.BackendNetworkManager>(controller);

            new GameObject("Geospatial Creator Origin");

            var avatar = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            avatar.name = "PlayerAvatar";
            avatar.transform.position = Vector3.zero;
            Ensure<PlayerAvatarController>(avatar);

            var ring = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            ring.name = "GroundRadiusRing";
            ring.transform.SetParent(avatar.transform);
            ring.transform.localPosition = new Vector3(0f, -0.95f, 0f);
            ring.transform.localScale = new Vector3(3f, 0.02f, 3f);

            var route = new GameObject("GPS Route Renderer");
            var routeRenderer = Ensure<GPSRouteRenderer>(route);
            routeRenderer.playerTransform = avatar.transform;

            var lighting = new GameObject("Dynamic World Lighting");
            Ensure<Visuals.DynamicWorldLighting>(lighting);

            var audio = new GameObject("Audio Manager");
            Ensure<Audio.AudioManager>(audio);

            var text = new GameObject("Floating Text Manager");
            Ensure<FloatingTextManager>(text);

            var cameraGo = new GameObject("Main Camera");
            cameraGo.tag = "MainCamera";
            cameraGo.AddComponent<Camera>();
            cameraGo.transform.position = new Vector3(0f, 1.5f, -10f);

            var lightGo = new GameObject("Directional Light");
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1f;

            const string leanPath = "Assets/Scenes/TwoWordsBootstrapLean.unity";
            var scene = EditorSceneManager.GetActiveScene();
            EditorSceneManager.MarkSceneDirty(scene);
            if (!EditorSceneManager.SaveScene(scene, leanPath))
            {
                Debug.LogError($"[TwoWordsBootstrap] Failed to save {leanPath}");
                return;
            }

            AssetDatabase.Refresh();
            var scenes = new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            scenes.RemoveAll(s => s.path == ScenePath);
            scenes.RemoveAll(s => s.path == leanPath);
            scenes.Insert(0, new EditorBuildSettingsScene(leanPath, true));
            EditorBuildSettings.scenes = scenes.ToArray();

            Debug.Log($"[TwoWordsBootstrap] Saved {leanPath} and set it as the first build scene. The full bootstrap scene was removed from the build list for this lean build.");
        }

        /// <summary>
        /// Creates a truly minimal build scene (camera/light/sphere) with no project
        /// components, so the build does not pull in CesiumForUnity.dll and its
        /// shader library. Sets this as the only build scene.
        /// </summary>
        public static void CreateMinimal()
        {
            Directory.CreateDirectory("Assets/Scenes");
            var modeType = typeof(UnityEditor.SceneManagement.NewSceneMode);
            var modeNames = Enum.GetNames(modeType);
            var singleName = modeNames.FirstOrDefault(n =>
                n.Equals("Single", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("SingleMode", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("Singleton", StringComparison.OrdinalIgnoreCase) ||
                n.Equals("SingleScene", StringComparison.OrdinalIgnoreCase));
            if (singleName == null)
                singleName = modeNames.FirstOrDefault(n => n.IndexOf("single", StringComparison.OrdinalIgnoreCase) >= 0);
            if (singleName == null)
            {
                Debug.LogError($"[TwoWordsBootstrap] No single-scene mode in {string.Join(", ", modeNames)}");
                return;
            }
            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, (UnityEditor.SceneManagement.NewSceneMode)Enum.Parse(modeType, singleName));

            var cameraGo = new GameObject("Main Camera");
            cameraGo.tag = "MainCamera";
            cameraGo.AddComponent<Camera>();
            cameraGo.transform.position = new Vector3(0f, 1.5f, -10f);

            var lightGo = new GameObject("Directional Light");
            var light = lightGo.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1f;

            var sphere = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            sphere.name = "TestSphere";
            sphere.transform.position = new Vector3(0f, 0.5f, 0f);

            var plane = GameObject.CreatePrimitive(PrimitiveType.Plane);
            plane.name = "TestPlane";
            plane.transform.position = Vector3.zero;
            plane.transform.localScale = new Vector3(10f, 1f, 10f);

            const string minimalPath = "Assets/Scenes/TwoWordsMinimal.unity";
            var scene = EditorSceneManager.GetActiveScene();
            EditorSceneManager.MarkSceneDirty(scene);
            if (!EditorSceneManager.SaveScene(scene, minimalPath))
            {
                Debug.LogError($"[TwoWordsBootstrap] Failed to save {minimalPath}");
                return;
            }

            AssetDatabase.Refresh();
            var scenes = new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            scenes.RemoveAll(s => s.path != minimalPath);
            scenes.Insert(0, new EditorBuildSettingsScene(minimalPath, true));
            EditorBuildSettings.scenes = scenes.ToArray();

            Debug.Log($"[TwoWordsBootstrap] Saved {minimalPath} and set it as the only build scene.");
        }

        private static T Ensure<T>(GameObject target) where T : Component
        {
            var comp = target.GetComponent<T>();
            if (comp == null) comp = target.AddComponent<T>();
            return comp;
        }
    }
}
#endif