# Twowords App – View Mode Refactor

This repository contains the minimal code needed to illustrate the requested changes for the **Twowords** app:

1. **Rename view‑mode identifiers**
   - `CYBERCITY3D` → `NeonCity3D`
   - `DAYLIGHT3D` → `Sunlit3D`
2. **Lock the camera to the player’s GPS/pose** – the camera now mirrors the player’s heading, tilt, and forward movement.
3. **Geospatial alignment** – a simple `GeoAnchor` component keeps the world origin aligned with the GPS coordinate system.

> **Note** – The code is written for a Unity (C#) project, but can be adapted to any engine that supports a similar component model.  
> After creating the files, set `C:\Users\x\.gemini\antigravity\scratch\twowords` as the active workspace in Antigravity.
