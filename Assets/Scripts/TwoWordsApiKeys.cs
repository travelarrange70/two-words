using UnityEngine;

namespace TwoWords
{
    /// <summary>
    /// ScriptableObject holding all runtime API keys for TwoWords.
    /// Create via: Assets → Create → TwoWords → API Keys Config
    /// Then assign to Google3DTilesMapController and ARCoreSessionConfig in the Inspector.
    /// </summary>
    [CreateAssetMenu(fileName = "TwoWordsApiKeys", menuName = "TwoWords/API Keys Config")]
    public class TwoWordsApiKeys : ScriptableObject
    {
        [Header("Google Cloud Platform")]
        [Tooltip("Google Map Tiles API + ARCore API key from GCP Console.")]
        public string googleCloudApiKey = "AlzaSyBK4SuITS4VEljwEc4ZsqqWECqTxHB9zGY";

        [Header("Carto Basemaps (Web Dashboard)")]
        [Tooltip("Carto Basemaps API key for the web companion map.")]
        public string cartoBasemapsApiKey = "cb1_2yc9_1_38ca4d5dc3b5232a89d6a7fb";

        [Header("Backend Server")]
        [Tooltip("TwoWords backend URL. Use localhost:3000 for dev, your server IP for production.")]
        public string backendServerUrl = "http://localhost:3000";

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
