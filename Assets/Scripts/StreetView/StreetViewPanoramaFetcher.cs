using System.Collections;
using UnityEngine;
using UnityEngine.Networking;

namespace TwoWords.Geospatial
{
    /// <summary>
    /// Fetches Google Street View 360 panorama equirectangular textures 
    /// and applies them to a panoramic sky/sphere renderer.
    /// Imported and enhanced from MyVibeApp.
    /// </summary>
    public class StreetViewPanoramaFetcher : MonoBehaviour
    {
        [SerializeField] private string apiKey = "";
        [SerializeField] private Renderer sphereRenderer;

        private void Awake()
        {
            // Auto-load key from TwoWordsApiKeys if not explicitly set
            if (string.IsNullOrEmpty(apiKey) || apiKey == "YOUR_GOOGLE_MAPS_API_KEY")
            {
                var keys = TwoWordsApiKeys.Load();
                if (keys != null && !string.IsNullOrEmpty(keys.googleCloudApiKey))
                {
                    apiKey = keys.googleCloudApiKey;
                }
            }
        }

        public void FetchStreetView(float lat, float lng)
        {
            StartCoroutine(DownloadPanorama(lat, lng));
        }

        private IEnumerator DownloadPanorama(float lat, float lng)
        {
            string url = $"https://maps.googleapis.com/maps/api/streetview?size=2048x1024&location={lat},{lng}&key={apiKey}";
            using (UnityWebRequest request = UnityWebRequestTexture.GetTexture(url))
            {
                yield return request.SendWebRequest();

                if (request.result == UnityWebRequest.Result.Success)
                {
                    Texture2D texture = DownloadHandlerTexture.GetContent(request);
                    if (sphereRenderer != null)
                    {
                        sphereRenderer.material.mainTexture = texture;
                    }
                    Debug.Log($"[StreetView] Panorama loaded successfully for ({lat}, {lng})");
                }
                else
                {
                    Debug.LogError($"[StreetView] Download Failed: {request.error}");
                }
            }
        }
    }
}
