using UnityEngine;

public enum MapViewMode
{
    LiveView_AR,
    ThirdPerson_GameView
}

public class ViewModeManager : MonoBehaviour
{
    public static ViewModeManager Instance { get; private set; }

    [Header("Current Mode")]
    public MapViewMode activeMode = MapViewMode.ThirdPerson_GameView;

    [Header("Camera Rigs")]
    [SerializeField] private GameObject arSessionRig;
    [SerializeField] private GameObject thirdPersonCinemachineRig;
    [SerializeField] private GameObject playerAvatarObj;

    [Header("UI Overlays")]
    [SerializeField] private Canvas arOverlayCanvas;
    [SerializeField] private Canvas mapOverlayCanvas;

    [Header("Map Systems")]
    [SerializeField] private GameObject mapWorldTileRoot;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
    }

    private void Start()
    {
        // Initialize with default mode
        if (activeMode == MapViewMode.LiveView_AR)
        {
            EnableLiveViewMode();
        }
        else
        {
            EnableThirdPersonMode();
        }
    }

    private void Update()
    {
        // Hotkey for quick testing in editor or standalone
        if (Input.GetKeyDown(KeyCode.Tab) || Input.GetKeyDown(KeyCode.V) || Input.GetKeyDown(KeyCode.Space))
        {
            ToggleMode();
        }
    }

    public void ToggleMode()
    {
        if (activeMode == MapViewMode.ThirdPerson_GameView)
        {
            EnableLiveViewMode();
        }
        else
        {
            EnableThirdPersonMode();
        }
    }

    public void EnableLiveViewMode()
    {
        activeMode = MapViewMode.LiveView_AR;

        if (arSessionRig) arSessionRig.SetActive(true);
        if (thirdPersonCinemachineRig) thirdPersonCinemachineRig.SetActive(false);
        if (playerAvatarObj) playerAvatarObj.SetActive(false); // First person: hide avatar

        if (arOverlayCanvas) arOverlayCanvas.enabled = true;
        if (mapOverlayCanvas) mapOverlayCanvas.enabled = false;

        Debug.Log("[ViewModeManager] Switched to Google Maps 'Live View' (AR Mode)");
    }

    public void EnableThirdPersonMode()
    {
        activeMode = MapViewMode.ThirdPerson_GameView;

        if (arSessionRig) arSessionRig.SetActive(false);
        if (thirdPersonCinemachineRig) thirdPersonCinemachineRig.SetActive(true);
        if (playerAvatarObj) playerAvatarObj.SetActive(true);  // Third person: show avatar

        if (arOverlayCanvas) arOverlayCanvas.enabled = false;
        if (mapOverlayCanvas) mapOverlayCanvas.enabled = true;

        Debug.Log("[ViewModeManager] Switched to Pokémon GO / GTA V (Third-Person Map Mode)");
    }
}
