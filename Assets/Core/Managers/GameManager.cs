using System;
using System.Collections.Generic;
using UnityEngine;

namespace TwoWords.Gameplay
{
    /// <summary>
    /// Central Game Manager for TwoWords:
    /// Tracks Player XP, Score, Discovered POIs, Active Quests, and Game State.
    /// </summary>
    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        [Header("Player Progression")]
        public int playerScore = 0;
        public int playerLevel = 1;
        public int itemsCollected = 0;

        [Header("Interaction Radius (Meters)")]
        [Tooltip("Distance in meters to trigger proximity interaction with POIs / Loot.")]
        public float interactionRadius = 25.0f;

        [Header("Discovered Locations")]
        public HashSet<string> discoveredPoiIds = new HashSet<string>();

        // Events
        public event Action<int> OnScoreChanged;
        public event Action<string> OnItemCollected;
        public event Action<string> OnPOIEnteredRange;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        private void Start()
        {
            Debug.Log("[GameManager] TwoWords Game Manager Initialized.");
        }

        /// <summary>
        /// Adds points to player score and checks level-ups.
        /// </summary>
        public void AddScore(int points)
        {
            playerScore += points;
            int newLevel = 1 + (playerScore / 500);
            if (newLevel > playerLevel)
            {
                playerLevel = newLevel;
                Debug.Log($"<color=#FFD700>[GameManager] LEVEL UP! Now Level {playerLevel}</color>");
            }

            OnScoreChanged?.Invoke(playerScore);
        }

        /// <summary>
        /// Collects an in-world item or geo-cache.
        /// </summary>
        public void CollectItem(string itemName, int value = 100)
        {
            itemsCollected++;
            AddScore(value);
            OnItemCollected?.Invoke(itemName);
            Debug.Log($"[GameManager] Collected: {itemName} (+{value} pts)");
        }

        /// <summary>
        /// Called when the player physically walks within interaction radius of a landmark/POI.
        /// </summary>
        public void NotifyPOIProximity(string poiId, string poiTitle)
        {
            if (!discoveredPoiIds.Contains(poiId))
            {
                discoveredPoiIds.Add(poiId);
                AddScore(250); // Exploration bonus
                Debug.Log($"<color=#00FFFF>[GameManager] New Discovery: {poiTitle}! (+250 Discovery XP)</color>");
            }

            OnPOIEnteredRange?.Invoke(poiTitle);
        }
    }
}
