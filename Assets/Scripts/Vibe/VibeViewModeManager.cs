using UnityEngine;

namespace TwoWords.Vibe
{
    /// <summary>
    /// Lightweight camera view mode manager from MyVibeApp.
    /// Kept within the TwoWords.Vibe namespace to avoid naming collision with TwoWords.Geospatial.ViewModeManager.
    /// </summary>
    public class VibeViewModeManager : MonoBehaviour
    {
        [SerializeField] private Camera overheadMapCamera;
        [SerializeField] private Camera arLiveViewCamera;
        [SerializeField] private GameObject streetViewSphere;

        public void SetOverheadMapView()
        {
            if (overheadMapCamera != null) overheadMapCamera.gameObject.SetActive(true);
            if (arLiveViewCamera != null) arLiveViewCamera.gameObject.SetActive(false);
            if (streetViewSphere != null) streetViewSphere.SetActive(false);
        }

        public void SetARLiveView()
        {
            if (overheadMapCamera != null) overheadMapCamera.gameObject.SetActive(false);
            if (arLiveViewCamera != null) arLiveViewCamera.gameObject.SetActive(true);
            if (streetViewSphere != null) streetViewSphere.SetActive(false);
        }

        public void SetStreetViewMode()
        {
            if (overheadMapCamera != null) overheadMapCamera.gameObject.SetActive(false);
            if (arLiveViewCamera != null) arLiveViewCamera.gameObject.SetActive(true);
            if (streetViewSphere != null) streetViewSphere.SetActive(true);
        }
    }
}
