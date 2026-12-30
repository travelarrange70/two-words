using System;
using UnityEngine;

public class ARModeTransitionManager : MonoBehaviour
{
    public static ARModeTransitionManager Instance { get; private set; }

    [Header("Mode Roots / Cameras")]
    [SerializeField] private GameObject worldMapCameraRoot;   // 3rd-person GPS map view
    [SerializeField] private GameObject firstPersonARRoot;    // 1st-person AR Live View
    [SerializeField] private GameObject arSessionOrigin;      // ARCore / XR Origin (optional)

    [Header("UI Overlays")]
    [SerializeField] private GameObject worldMapHud;
    [SerializeField] private GameObject firstPersonArHud;

    public bool IsInFirstPersonAR { get; private set; }
    public string ActiveLandId { get; private set; }

    public event Action<string> OnEnteredAR;
    public event Action<string> OnExitedAR;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
        ApplyMode(false);
    }

    public void EnterFirstPersonAR(string landId)
    {
        if (IsInFirstPersonAR && ActiveLandId == landId) return;
        ActiveLandId = landId;
        ApplyMode(true);
        OnEnteredAR?.Invoke(landId);
    }

    public void ExitToWorldMap(string landId)
    {
        if (!IsInFirstPersonAR) return;
        if (!string.IsNullOrEmpty(landId) && ActiveLandId != landId) return;

        var exitedLand = ActiveLandId;
        ActiveLandId = null;
        ApplyMode(false);
        OnExitedAR?.Invoke(exitedLand);
    }

    private void ApplyMode(bool firstPersonAR)
    {
        IsInFirstPersonAR = firstPersonAR;

        if (worldMapCameraRoot != null) worldMapCameraRoot.SetActive(!firstPersonAR);
        if (firstPersonARRoot != null) firstPersonARRoot.SetActive(firstPersonAR);
        if (arSessionOrigin != null) arSessionOrigin.SetActive(firstPersonAR);

        if (worldMapHud != null) worldMapHud.SetActive(!firstPersonAR);
        if (firstPersonArHud != null) firstPersonArHud.SetActive(firstPersonAR);
    }
}
