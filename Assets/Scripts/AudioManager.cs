using TwoWords.Gameplay;
using UnityEngine;

namespace TwoWords.Audio
{
    public enum SoundEffectType
    {
        ItemPickup,
        LevelUp,
        Discovery,
        ViewModeSwitch,
        ButtonTap
    }

    /// <summary>
    /// Audio and haptic feedback manager.
    /// Includes built-in procedural synthesis so audio works instantly out-of-the-box
    /// without requiring any external sound asset files, while also supporting custom AudioClips.
    /// </summary>
    [RequireComponent(typeof(AudioSource))]
    public class AudioManager : MonoBehaviour
    {
        public static AudioManager Instance { get; private set; }

        [Header("Custom Sound Clips (Optional)")]
        public AudioClip itemPickupClip;
        public AudioClip levelUpClip;
        public AudioClip discoveryClip;
        public AudioClip switchViewClip;

        [Header("Haptics Settings")]
        public bool enableHaptics = true;

        private AudioSource _audioSource;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);

            _audioSource = GetComponent<AudioSource>();
            _audioSource.playOnAwake = false;
        }

        private void Start()
        {
            if (GameManager.Instance != null)
            {
                GameManager.Instance.OnItemCollected += (name) => PlaySound(SoundEffectType.ItemPickup);
                GameManager.Instance.OnPOIEnteredRange += (title) => PlaySound(SoundEffectType.Discovery);
            }
        }

        public void PlaySound(SoundEffectType type)
        {
            AudioClip clipToPlay = null;

            switch (type)
            {
                case SoundEffectType.ItemPickup:
                    clipToPlay = itemPickupClip ?? GenerateProceduralChime(587.33f, 880f); // D5 -> A5
                    TriggerHaptic();
                    break;

                case SoundEffectType.LevelUp:
                    clipToPlay = levelUpClip ?? GenerateProceduralChime(523.25f, 1046.5f); // C5 -> C6
                    TriggerHaptic();
                    break;

                case SoundEffectType.Discovery:
                    clipToPlay = discoveryClip ?? GenerateProceduralChime(440f, 659.25f); // A4 -> E5
                    TriggerHaptic();
                    break;

                case SoundEffectType.ViewModeSwitch:
                    clipToPlay = switchViewClip ?? GenerateProceduralWhoosh();
                    break;

                case SoundEffectType.ButtonTap:
                    clipToPlay = GenerateProceduralChime(800f, 800f, 0.05f);
                    break;
            }

            if (clipToPlay != null && _audioSource != null)
            {
                _audioSource.PlayOneShot(clipToPlay);
            }
        }

        public void PlayChime(float freq = 520f)
        {
            if (_audioSource != null)
            {
                _audioSource.PlayOneShot(GenerateProceduralChime(freq, freq * 1.5f, 0.2f));
            }
        }

        public void PlayCannonBlast()
        {
            if (_audioSource != null)
            {
                _audioSource.PlayOneShot(GenerateProceduralExplosion());
                TriggerHaptic();
            }
        }

        public void PlayRepairHammer()
        {
            if (_audioSource != null)
            {
                _audioSource.PlayOneShot(GenerateProceduralChime(220f, 440f, 0.15f));
            }
        }

        /// <summary>
        /// Generates a procedural low-frequency explosive blast sound.
        /// </summary>
        private AudioClip GenerateProceduralExplosion()
        {
            int sampleRate = 44100;
            float duration = 0.45f;
            int sampleCount = (int)(sampleRate * duration);
            float[] samples = new float[sampleCount];

            for (int i = 0; i < sampleCount; i++)
            {
                float t = (float)i / sampleCount;
                float decay = Mathf.Exp(-t * 8f);
                float noise = (UnityEngine.Random.value * 2f - 1f) * 0.7f;
                float boom = Mathf.Sin(2f * Mathf.PI * Mathf.Lerp(120f, 35f, t) * (i / (float)sampleRate));
                samples[i] = (boom * 0.6f + noise * 0.4f) * decay;
            }

            AudioClip clip = AudioClip.Create("ProceduralExplosion", sampleCount, 1, sampleRate, false);
            clip.SetData(samples, 0);
            return clip;
        }

        public void TriggerHaptic()
        {
#if !UNITY_EDITOR && (UNITY_ANDROID || UNITY_IOS)
            if (enableHaptics)
            {
                Handheld.Vibrate();
            }
#endif
        }

        /// <summary>
        /// Generates a clean procedural synth chime without requiring audio asset files.
        /// </summary>
        private AudioClip GenerateProceduralChime(float startFreq, float endFreq, float duration = 0.25f)
        {
            int sampleRate = 44100;
            int sampleCount = (int)(sampleRate * duration);
            float[] samples = new float[sampleCount];

            for (int i = 0; i < sampleCount; i++)
            {
                float t = (float)i / sampleCount;
                float currentFreq = Mathf.Lerp(startFreq, endFreq, t);
                float envelope = Mathf.Sin(t * Mathf.PI); // Smooth attack and decay

                samples[i] = Mathf.Sin(2f * Mathf.PI * currentFreq * ((float)i / sampleRate)) * envelope * 0.4f;
            }

            AudioClip clip = AudioClip.Create("ProceduralChime", sampleCount, 1, sampleRate, false);
            clip.SetData(samples, 0);
            return clip;
        }

        /// <summary>
        /// Generates a smooth procedural whoosh sound for camera transitions.
        /// </summary>
        private AudioClip GenerateProceduralWhoosh(float duration = 0.35f)
        {
            int sampleRate = 44100;
            int sampleCount = (int)(sampleRate * duration);
            float[] samples = new float[sampleCount];

            for (int i = 0; i < sampleCount; i++)
            {
                float t = (float)i / sampleCount;
                float envelope = Mathf.Sin(t * Mathf.PI);
                float noise = (Random.value * 2f - 1f) * 0.2f;
                float tone = Mathf.Sin(2f * Mathf.PI * Mathf.Lerp(200f, 600f, t) * ((float)i / sampleRate)) * 0.3f;

                samples[i] = (tone + noise) * envelope * 0.3f;
            }

            AudioClip clip = AudioClip.Create("ProceduralWhoosh", sampleCount, 1, sampleRate, false);
            clip.SetData(samples, 0);
            return clip;
        }
    }
}
