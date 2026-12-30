using System.Collections.Generic;
using UnityEngine;

namespace TwoWords.Location
{
    /// <summary>
    /// Handles spatial spacing, grid clustering, and collision-free object placement in geospace.
    /// Ensures buildings, loot nodes, and POIs maintain appropriate clearance and do not overlap.
    /// </summary>
    public static class SpatialSpacingManager
    {
        private static readonly List<Bounds> _registeredObstacles = new List<Bounds>();
        private static readonly float CellSize = 15.0f; // Spatial hash cell size (meters)
        private static readonly Dictionary<Vector2Int, List<Vector3>> _occupiedCells = new Dictionary<Vector2Int, List<Vector3>>();

        public static void Clear()
        {
            _registeredObstacles.Clear();
            _occupiedCells.Clear();
        }

        public static void RegisterObstacle(Bounds bounds)
        {
            _registeredObstacles.Add(bounds);
        }

        private static Vector2Int PositionToCell(Vector3 pos)
        {
            return new Vector2Int(
                Mathf.FloorToInt(pos.x / CellSize),
                Mathf.FloorToInt(pos.z / CellSize)
            );
        }

        /// <summary>
        /// Checks whether a target position has adequate geospacing (clearance) from other objects.
        /// </summary>
        public static bool IsPositionClear(Vector3 candidatePosition, float requiredClearance = 8.0f)
        {
            // 1. Check bounds collision against buildings / major structures
            for (int i = 0; i < _registeredObstacles.Count; i++)
            {
                Bounds expanded = _registeredObstacles[i];
                expanded.Expand(requiredClearance);
                if (expanded.Contains(candidatePosition))
                {
                    return false;
                }
            }

            // 2. Check spatial grid hash for nearby dynamic entities / objects
            Vector2Int centerCell = PositionToCell(candidatePosition);
            float reqSq = requiredClearance * requiredClearance;

            for (int dx = -1; dx <= 1; dx++)
            {
                for (int dz = -1; dz <= 1; dz++)
                {
                    Vector2Int neighborCell = new Vector2Int(centerCell.x + dx, centerCell.y + dz);
                    if (_occupiedCells.TryGetValue(neighborCell, out List<Vector3> pointsInCell))
                    {
                        for (int k = 0; k < pointsInCell.Count; k++)
                        {
                            Vector3 diff = pointsInCell[k] - candidatePosition;
                            diff.y = 0; // Evaluate horizontal clearance
                            if (diff.sqrMagnitude < reqSq)
                            {
                                return false;
                            }
                        }
                    }
                }
            }

            return true;
        }

        /// <summary>
        /// Registers an occupied point in geospace so subsequent objects respect its clearance buffer.
        /// </summary>
        public static void ClaimGeospace(Vector3 pos)
        {
            Vector2Int cell = PositionToCell(pos);
            if (!_occupiedCells.ContainsKey(cell))
            {
                _occupiedCells[cell] = new List<Vector3>();
            }
            _occupiedCells[cell].Add(pos);
        }
    }
}
