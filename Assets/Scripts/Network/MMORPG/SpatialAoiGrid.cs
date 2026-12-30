using System.Collections.Generic;
using UnityEngine;

namespace TwoWords.Network.MMORPG
{
    /// <summary>
    /// Represents a networked MMORPG entity tracked by the Spatial AOI Grid.
    /// Stores both real-world GPS coordinates and local Unity cell coordinates.
    /// </summary>
    public class AoiEntity
    {
        public string EntityId;
        public double Latitude;
        public double Longitude;
        public float Altitude;
        public Vector3 LocalPosition;
        public Vector2Int CurrentCell;
    }

    /// <summary>
    /// Spatial Interest Management (Area of Interest / AOI) grid for MMORPG entities.
    /// Partitions local Unity space into discrete cells so clients/servers only
    /// process entities within a configurable cell radius.
    /// </summary>
    public class SpatialAoiGrid
    {
        private readonly float _cellSizeMeters;
        private readonly Dictionary<Vector2Int, HashSet<AoiEntity>> _cells = new Dictionary<Vector2Int, HashSet<AoiEntity>>();
        private readonly Dictionary<string, AoiEntity> _entitiesById = new Dictionary<string, AoiEntity>();

        public SpatialAoiGrid(float cellSizeMeters = 100f)
        {
            _cellSizeMeters = Mathf.Max(1f, cellSizeMeters);
        }

        public Vector2Int GetCellCoord(Vector3 localPosition)
        {
            return new Vector2Int(
                Mathf.FloorToInt(localPosition.x / _cellSizeMeters),
                Mathf.FloorToInt(localPosition.z / _cellSizeMeters)
            );
        }

        public bool UpdateEntity(AoiEntity entity, Vector3 newLocalPosition)
        {
            if (entity == null || string.IsNullOrEmpty(entity.EntityId)) return false;

            Vector2Int newCell = GetCellCoord(newLocalPosition);
            bool isNew = !_entitiesById.ContainsKey(entity.EntityId);
            bool cellChanged = isNew || entity.CurrentCell != newCell;

            if (!isNew && cellChanged)
            {
                RemoveFromCell(entity, entity.CurrentCell);
            }

            entity.LocalPosition = newLocalPosition;
            entity.CurrentCell = newCell;
            _entitiesById[entity.EntityId] = entity;

            if (cellChanged)
            {
                AddToCell(entity, newCell);
            }

            return cellChanged;
        }

        public void RemoveEntity(string entityId)
        {
            if (string.IsNullOrEmpty(entityId)) return;
            if (_entitiesById.TryGetValue(entityId, out AoiEntity entity))
            {
                RemoveFromCell(entity, entity.CurrentCell);
                _entitiesById.Remove(entityId);
            }
        }

        public List<AoiEntity> GetEntitiesInAoi(Vector2Int centerCell, int viewRadiusCells = 1)
        {
            var observed = new List<AoiEntity>();
            for (int x = -viewRadiusCells; x <= viewRadiusCells; x++)
            {
                for (int z = -viewRadiusCells; z <= viewRadiusCells; z++)
                {
                    var checkCell = new Vector2Int(centerCell.x + x, centerCell.y + z);
                    if (_cells.TryGetValue(checkCell, out HashSet<AoiEntity> bucket))
                    {
                        observed.AddRange(bucket);
                    }
                }
            }
            return observed;
        }

        public void Clear()
        {
            _cells.Clear();
            _entitiesById.Clear();
        }

        private void AddToCell(AoiEntity entity, Vector2Int cellCoord)
        {
            if (!_cells.TryGetValue(cellCoord, out HashSet<AoiEntity> bucket))
            {
                bucket = new HashSet<AoiEntity>();
                _cells[cellCoord] = bucket;
            }
            bucket.Add(entity);
        }

        private void RemoveFromCell(AoiEntity entity, Vector2Int cellCoord)
        {
            if (_cells.TryGetValue(cellCoord, out HashSet<AoiEntity> bucket))
            {
                bucket.Remove(entity);
                if (bucket.Count == 0)
                {
                    _cells.Remove(cellCoord);
                }
            }
        }
    }
}
