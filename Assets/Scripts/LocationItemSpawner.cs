using System.Collections.Generic;
using TwoWords.Location;
using UnityEngine;

namespace TwoWords.Gameplay
{
    /// <summary>
    /// Spawns dynamic GPS-anchored collectibles/loot orbs around the player's real-world location.
    /// Similar to Pokémon spawns or GTA V hidden packages.
    /// </summary>
    public class LocationItemSpawner : MonoBehaviour
    {
        [Header("Spawn Settings")]
        [Tooltip("Max concurrent items around the player.")]
        public int maxActiveItems = 6;
        [Tooltip("Min distance in meters from player to spawn item.")]
        public float minSpawnDistance = 20.0f;
        [Tooltip("Max distance in meters from player to spawn item.")]
        public float maxSpawnDistance = 80.0f;
        [Tooltip("Respawn check interval in seconds.")]
        public float spawnInterval = 10.0f;

        [Header("Item Prefab (Optional)")]
        public GameObject itemPrefab;

        private readonly List<GameObject> _spawnedItems = new List<GameObject>();
        private float _lastSpawnTime = 0f;

        private void Start()
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated += HandleInitialLocation;
            }
        }

        private void OnDestroy()
        {
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= HandleInitialLocation;
            }
        }

        private void HandleInitialLocation(Vector3 pos, double lat, double lon)
        {
            // Initial spawn batch
            SpawnItemsAroundPlayer();
            if (GPSLocationProvider.Instance != null)
            {
                GPSLocationProvider.Instance.OnLocationUpdated -= HandleInitialLocation;
            }
        }

        private void Update()
        {
            if (Time.time - _lastSpawnTime > spawnInterval)
            {
                _lastSpawnTime = Time.time;
                CheckAndRespawnItems();
            }
        }

        private void CheckAndRespawnItems()
        {
            if (GPSLocationProvider.Instance == null || !GPSLocationProvider.Instance.isLocationReady) return;

            Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();

            // Remove items that are too far away (> 250m) or already collected
            _spawnedItems.RemoveAll(item =>
            {
                if (item == null) return true;
                if (Vector3.Distance(item.transform.position, playerPos) > 250f)
                {
                    Destroy(item);
                    return true;
                }
                return false;
            });

            while (_spawnedItems.Count < maxActiveItems)
            {
                SpawnSingleItem(playerPos);
            }
        }

        private void SpawnItemsAroundPlayer()
        {
            if (GPSLocationProvider.Instance == null) return;
            Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();

            for (int i = 0; i < maxActiveItems; i++)
            {
                SpawnSingleItem(playerPos);
            }
        }

        private void SpawnSingleItem(Vector3 playerPos)
        {
            Vector3 spawnPos = Vector3.zero;
            bool foundClearSpot = false;

            // Try up to 8 candidate positions to respect geospacing
            for (int attempt = 0; attempt < 8; attempt++)
            {
                float angle = Random.Range(0f, 360f) * Mathf.Deg2Rad;
                float dist = Random.Range(minSpawnDistance, maxSpawnDistance);
                Vector3 candidate = playerPos + new Vector3(Mathf.Sin(angle) * dist, 1.2f, Mathf.Cos(angle) * dist);

                if (SpatialSpacingManager.IsPositionClear(candidate, 6.0f))
                {
                    spawnPos = candidate;
                    foundClearSpot = true;
                    SpatialSpacingManager.ClaimGeospace(spawnPos);
                    break;
                }
            }

            if (!foundClearSpot)
            {
                float fallbackAngle = Random.Range(0f, 360f) * Mathf.Deg2Rad;
                float fallbackDist = Random.Range(minSpawnDistance, maxSpawnDistance);
                spawnPos = playerPos + new Vector3(Mathf.Sin(fallbackAngle) * fallbackDist, 1.2f, Mathf.Cos(fallbackAngle) * fallbackDist);
            }

            GameObject itemObj = itemPrefab != null
                ? Instantiate(itemPrefab, spawnPos, Quaternion.identity, transform)
                : CreateDefaultCollectibleObject(spawnPos);

            _spawnedItems.Add(itemObj);
        }

        private GameObject CreateDefaultCollectibleObject(Vector3 position)
        {
            GameObject root = new GameObject("Collectible_LootOrb");
            root.transform.SetParent(transform);
            root.transform.position = position;

            // Diamond / octahedron shape from rotated cube
            GameObject visual = GameObject.CreatePrimitive(PrimitiveType.Cube);
            visual.name = "GemVisual";
            visual.transform.SetParent(root.transform);
            visual.transform.localPosition = Vector3.zero;
            visual.transform.localRotation = Quaternion.Euler(45f, 45f, 45f);
            visual.transform.localScale = new Vector3(0.8f, 0.8f, 0.8f);

            // Add spinning and bobbing script
            CollectibleItem item = root.AddComponent<CollectibleItem>();
            item.itemName = "Mystery Energy Crystal";
            item.scoreValue = 150;

            SphereCollider collider = root.AddComponent<SphereCollider>();
            collider.isTrigger = true;
            collider.radius = 2.0f;

            return root;
        }
    }

    /// <summary>
    /// Attached to each collectible item in the world.
    /// Handles floating rotation, bobbing, and player proximity pickup.
    /// </summary>
    public class CollectibleItem : MonoBehaviour
    {
        public string itemName = "Energy Core";
        public int scoreValue = 100;
        public float rotationSpeed = 90.0f;
        public float bobHeight = 0.3f;
        public float bobSpeed = 2.0f;
        public float pickupRadius = 4.0f;

        private Vector3 _basePosition;

        private void Start()
        {
            _basePosition = transform.position;
        }

        private void Update()
        {
            // Spin
            transform.Rotate(Vector3.up, rotationSpeed * Time.deltaTime, Space.World);

            // Bob up and down
            float newY = _basePosition.y + Mathf.Sin(Time.time * bobSpeed) * bobHeight;
            transform.position = new Vector3(transform.position.x, newY, transform.position.z);

            // Check distance to player
            if (GPSLocationProvider.Instance != null && GPSLocationProvider.Instance.isLocationReady)
            {
                Vector3 playerPos = GPSLocationProvider.Instance.GetPlayerUnityPosition();
                if (Vector3.Distance(transform.position, playerPos) <= pickupRadius)
                {
                    Collect();
                }
            }
        }

        private void Collect()
        {
            if (GameManager.Instance != null)
            {
                GameManager.Instance.CollectItem(itemName, scoreValue);
            }

            // Cleanup
            Destroy(gameObject);
        }
    }
}
