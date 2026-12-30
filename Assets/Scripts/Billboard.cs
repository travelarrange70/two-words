using UnityEngine;

/// <summary>
/// Keeps a world-space label (island nameplates) facing the main camera each frame.
/// </summary>
public class Billboard : MonoBehaviour
{
    private Camera _camera;

    private void LateUpdate()
    {
        if (_camera == null) _camera = Camera.main;
        if (_camera != null) transform.rotation = _camera.transform.rotation;
    }
}