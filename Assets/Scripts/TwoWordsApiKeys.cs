using UnityEngine;

namespace TwoWords
{
    /// <summary>
    /// ScriptableObject holding the runtime API keys for TwoWords.
    /// Create via: Assets → Create → TwoWords → API Keys Config
    /// Then assign to Google3DTilesMapController and ARCoreSessionConfig in the Inspector.
    ///
    /// The asset itself is gitignored because it holds API keys, so this class carries no key
    /// defaults: the local asset supplies them. Keep backendServerUrl at http://localhost:3001.
    /// </summary>
    [CreateAssetMenu(fileName = "TwoWordsApiKeys", menuName = "TwoWords/API Keys Config")]
    public class TwoWordsApiKeys : ScriptableObject
    {
        [Header("Google Cloud Platform")]
        [Tooltip("Google Map Tiles API + ARCore API key from GCP Console. Supplied by the gitignored local TwoWordsApiKeys.asset.")]
        public string googleCloudApiKey = string.Empty;

        [Header("Carto Basemaps (Web Dashboard)")]
        [Tooltip("Carto Basemaps API key for the web companion map. Supplied by the local asset.")]
        public string cartoBasemapsApiKey = string.Empty;

        [Header("Backend Server")]
        [Tooltip("TwoWords backend URL. Defaults to the live local server (:3001); keep the gitignored TwoWordsApiKeys.asset in sync.")]
        public string backendServerUrl = "http://localhost:3001";

        /// <summary>
        /// Loads the API keys asset from Resources/TwoWordsApiKeys at runtime.
        /// </summary>
        public static TwoWordsApiKeys Load()
        {
            TwoWordsApiKeys keys = Resources.Load<TwoWordsApiKeys>("TwoWordsApiKeys");
            if (keys == null)
            {
                Debug.LogWarning("[TwoWordsApiKeys] 'Resources/TwoWordsApiKeys' asset not found. Using default fallback configuration.");
                keys = CreateInstance<TwoWordsApiKeys>();
            }
            return keys;
        }
    }
}