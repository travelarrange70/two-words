using System.Collections;
using UnityEngine;

namespace TwoWords.Vibe
{
    /// <summary>
    /// Lightweight GPS location provider from MyVibeApp.
    /// Kept within the TwoWords.Vibe namespace to avoid naming collision with TwoWords.Location.GPSLocationProvider.
    /// </summary>
    public class VibeGPSLocationProvider : MonoBehaviour
    {
        public float latitude { get; private set; }
        public float longitude { get; private set; }
        public bool isLocationReady { get; private set; }

        private IEnumerator Start()
        {
            if (!Input.location.isEnabledByUser)
            {
                Debug.LogWarning("[VibeGPS] GPS is not enabled on device.");
                yield break;
            }

            Input.location.Start(5f, 5f);
            int maxWait = 20;

            while (Input.location.status == LocationServiceStatus.Initializing && maxWait > 0)
            {
                yield return new WaitForSeconds(1);
                maxWait--;
            }

            if (maxWait < 1 || Input.location.status == LocationServiceStatus.Failed)
            {
                Debug.LogError("[VibeGPS] Unable to determine device location.");
                yield break;
            }

            latitude = Input.location.lastData.latitude;
            longitude = Input.location.lastData.longitude;
            isLocationReady = true;
            Debug.Log($"[VibeGPS] Fixed: Lat {latitude}, Long {longitude}");
        }
    }
}
