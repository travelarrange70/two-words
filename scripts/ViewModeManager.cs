using UnityEngine;

public enum ViewMode
{
    // Original names were CYBERCITY3D and DAYLIGHT3D – renamed for clarity.
    NeonCity3D,   // formerly CYBERCITY3D
    Sunlit3D,     // formerly DAYLIGHT3D
    LiveStreetView // new mode: first‑person live camera with real‑world overlay
}

/// <summary>
/// Simple manager that switches between the two view modes.
/// Attach this component to a GameObject that persists across scenes (e.g. a singleton).
/// </summary>
public class ViewModeManager : MonoBehaviour
{
    public static ViewModeManager Instance { get; private set; }

    [SerializeField]
    private ViewMode currentMode = ViewMode.NeonCity3D;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
        DontDestroyOnLoad(gameObject);
    }

    /// <summary>
    /// Returns the active view mode.
    /// </summary>
    // Provides read‑only access to the currently selected view mode.
    public ViewMode CurrentMode => currentMode;

    /// <summary>
    /// Call to toggle between the two modes.
    /// </summary>
    public void ToggleMode()
    {
        // Cycle through the three view modes
        currentMode = currentMode switch
        {
            ViewMode.NeonCity3D => ViewMode.Sunlit3D,
            ViewMode.Sunlit3D => ViewMode.LiveStreetView,
            ViewMode.LiveStreetView => ViewMode.NeonCity3D,
            _ => ViewMode.NeonCity3D,
        };
        ApplyMode();
    }

    /// <summary>
    /// Apply visual changes associated with the selected mode.
    /// This placeholder simply logs; replace with your rendering pipeline adjustments.
    /// </summary>
    private void ApplyMode()
    {
        Debug.Log($"Switched view mode to {currentMode}");
        // TODO: Hook into your post‑processing, lighting, skybox, etc. here.
    }
}

