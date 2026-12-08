using UnityEngine;

/// <summary>
/// Makes the main camera follow the player's GPS‑derived pose.
/// Attach to the Camera GameObject. It reads the player's heading (yaw) and tilt (pitch)
/// from a GPS/IMU source you provide via the IPlayerPose interface.
/// </summary>
public class GpsLockedCamera : MonoBehaviour
{
    // Interface that you must implement elsewhere to supply live GPS pose data.
    public interface IPlayerPose
    {
        float HeadingDegrees { get; } // Yaw, 0 = north, clockwise.
        float PitchDegrees { get; }   // Tilt up/down, positive = looking up.
        Vector3 Position { get; }     // World position in Unity units (already geospaced).
    }

    // Reference to the component that provides pose data.
    [SerializeField]
    private MonoBehaviour poseProvider; // Must implement IPlayerPose.

    private IPlayerPose playerPose;

    private void Awake()
    {
        if (poseProvider == null)
        {
            Debug.LogError("GpsLockedCamera: No pose provider assigned.");
            enabled = false;
            return;
        }
        playerPose = poseProvider as IPlayerPose;
        if (playerPose == null)
        {
            Debug.LogError("GpsLockedCamera: Assigned provider does not implement IPlayerPose.");
            enabled = false;
        }
    }

    private void LateUpdate()
    {
        // Update camera transform to match player pose.
        transform.position = playerPose.Position;
        // Apply heading (yaw) and pitch. Roll is ignored for simplicity.
        Quaternion rot = Quaternion.Euler(-playerPose.PitchDegrees, playerPose.HeadingDegrees, 0f);
        transform.rotation = rot;
    }
}

