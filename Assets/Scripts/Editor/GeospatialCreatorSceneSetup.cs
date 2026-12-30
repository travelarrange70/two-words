#if UNITY_EDITOR
using TwoWords.Gameplay;
using TwoWords.Geospatial;
using TwoWords.Navigation;
using TwoWords.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace TwoWords.Editor
{
    /// <summary>
    /// One-click setup utility for Google ARCore Geospatial Creator, Visual Positioning System (VPS),
    /// and Cesium Photorealistic 3D Tiles in the Unity Editor.
    /// </summary>
    public static class GeospatialCreatorSceneSetup
    {
        [MenuItem("Tools/Geospatial Creator/Setup Complete Live View & 3D Map Scene", false, 10)]
        public static void SetupSceneHierarchy()
        {
            Undo.IncrementCurrentGroup();
            int undoGroup = Undo.GetCurrentGroup();
            Undo.SetCurrentGroupName("Setup Google Geospatial Creator Scene");

            Debug.Log("<color=#00FF99>=== Setting up Google Geospatial Creator & Live View Scene ===</color>");

            // 1. Root Controller
            GameObject gameController = GameObject.Find("[GameController]");
            if (gameController == null)
            {
                gameController = new GameObject("[GameController]");
                Undo.RegisterCreatedObjectUndo(gameController, "Create [GameController]");
            }

            EnsureComponent<GPSLocationProvider>(gameController);
            EnsureComponent<ViewModeManager>(gameController);
            EnsureComponent<GeospatialLiveViewManager>(gameController);
            EnsureComponent<Google3DTilesMapController>(gameController);
            EnsureComponent<MapPOIController>(gameController);
            EnsureComponent<Network.BackendNetworkManager>(gameController);

            // 2. Geospatial Origin Anchor
            GameObject geoOrigin = GameObject.Find("Geospatial Creator Origin");
            if (geoOrigin == null)
            {
                geoOrigin = new GameObject("Geospatial Creator Origin");
                geoOrigin.transform.position = Vector3.zero;
                Undo.RegisterCreatedObjectUndo(geoOrigin, "Create Geospatial Creator Origin");
            }

            // 3. Player Avatar (for GTA V / Pokémon GO 3D Mode)
            GameObject playerAvatar = GameObject.Find("PlayerAvatar");
            if (playerAvatar == null)
            {
                playerAvatar = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                playerAvatar.name = "PlayerAvatar";
                playerAvatar.transform.position = Vector3.zero;
                Undo.RegisterCreatedObjectUndo(playerAvatar, "Create PlayerAvatar");

                // Visual marker ring
                GameObject ring = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                ring.name = "GroundRadiusRing";
                ring.transform.SetParent(playerAvatar.transform);
                ring.transform.localPosition = new Vector3(0f, -0.95f, 0f);
                ring.transform.localScale = new Vector3(3f, 0.02f, 3f);
            }
            EnsureComponent<Gameplay.PlayerAvatarController>(playerAvatar);

            // 4. Directional Route Line
            GameObject routeObj = GameObject.Find("GPS Route Renderer");
            if (routeObj == null)
            {
                routeObj = new GameObject("GPS Route Renderer");
                Undo.RegisterCreatedObjectUndo(routeObj, "Create GPS Route Renderer");
            }
            GPSRouteRenderer routeRenderer = EnsureComponent<GPSRouteRenderer>(routeObj);
            routeRenderer.playerTransform = playerAvatar.transform;

            // 5. Lighting & Atmosphere
            GameObject lightObj = GameObject.Find("Dynamic World Lighting");
            if (lightObj == null)
            {
                lightObj = new GameObject("Dynamic World Lighting");
                Undo.RegisterCreatedObjectUndo(lightObj, "Create Dynamic World Lighting");
            }
            EnsureComponent<Visuals.DynamicWorldLighting>(lightObj);

            // 6. Audio & Haptics Manager
            GameObject audioObj = GameObject.Find("Audio Manager");
            if (audioObj == null)
            {
                audioObj = new GameObject("Audio Manager");
                Undo.RegisterCreatedObjectUndo(audioObj, "Create Audio Manager");
            }
            EnsureComponent<Audio.AudioManager>(audioObj);

            // 7. Floating Text Manager
            GameObject textObj = GameObject.Find("Floating Text Manager");
            if (textObj == null)
            {
                textObj = new GameObject("Floating Text Manager");
                Undo.RegisterCreatedObjectUndo(textObj, "Create Floating Text Manager");
            }
            EnsureComponent<FloatingTextManager>(textObj);

            Undo.CollapseUndoOperations(undoGroup);
            EditorSceneManager.MarkSceneDirty(EditorSceneManager.GetActiveScene());

            Debug.Log("<color=#00FF99>✔ Scene setup complete! You can now author Geospatial Anchors or press Play.</color>");
            EditorUtility.DisplayDialog("Geospatial Creator Setup",
                "Google ARCore Geospatial & VPS Scene Hierarchy has been configured successfully!\n\n" +
                "1. Check the [GameController] object in the Inspector.\n" +
                "2. Set your Google Cloud Map Tiles API Key in Google3DTilesMapController.\n" +
                "3. Press Play to test Live View & GTA V / Pokémon GO modes in the Editor simulator.", "OK");
        }

        private static T EnsureComponent<T>(GameObject target) where T : Component
        {
            T comp = target.GetComponent<T>();
            if (comp == null)
            {
                comp = Undo.AddComponent<T>(target);
            }
            return comp;
        }
    }
}
#endif
