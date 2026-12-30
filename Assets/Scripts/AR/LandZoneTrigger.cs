using UnityEngine;

[RequireComponent(typeof(Collider))]
public class LandZoneTrigger : MonoBehaviour
{
    [Tooltip("Identifier for the land parcel/zone.")]
    public string landId;

    private void Reset()
    {
        var col = GetComponent<Collider>();
        if (col != null) col.isTrigger = true;
    }

    private void OnTriggerEnter(Collider other)
    {
        if (!other.CompareTag("Player")) return;
        ARModeTransitionManager.Instance?.EnterFirstPersonAR(landId);
    }

    private void OnTriggerExit(Collider other)
    {
        if (!other.CompareTag("Player")) return;
        ARModeTransitionManager.Instance?.ExitToWorldMap(landId);
    }
}
