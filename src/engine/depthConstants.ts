/**
 * Single source of truth for the vertical layout of the submerged city.
 *
 * The web client, the Unity parity scripts and the vertical vault quests all agree on
 * these numbers so a boat can always reach the floor and vaults always sit on it.
 */

/** Ocean surface / sea level (the ship's neutral waterline). */
export const SEA_LEVEL_Y = 0;

/** Mid-water Twilight Shelf waypoint and the deck height of that ruin layer. */
export const MID_LEVEL_Y = -160;

/** Ocean floor. Buildings, street centre-lines and vault depths are anchored here. */
export const SEABED_Y = -320;

/** Flat street ribbon height, just above the seabed and below the building bases. */
export const STREET_Y = SEABED_Y + 0.15;

/**
 * Dive waypoints in descending order: surface -> mid-water shelf -> seabed.
 * `toggleSubmersible()` steps to the next entry each press, so the cycle is
 * 0 -> -160 -> -320 -> 0 and the final target is the actual ocean floor.
 */
export const DIVE_STEPS = [SEA_LEVEL_Y, MID_LEVEL_Y, SEABED_Y] as const;

export type DiveStepY = (typeof DIVE_STEPS)[number];

/** Distance from the seabed to the ship's keel (the hull mesh origin is the keel). */
export const HULL_KEEL_OFFSET_Y = -0.005;