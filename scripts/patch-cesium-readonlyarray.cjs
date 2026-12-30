#!/usr/bin/env node
/*
 * Re-apply the local Cesium for Unity patch required by this project.
 *
 * Why: Cesium 1.25.1 calls LINQ `.Any()` on `InputActionProperty.bindings`,
 * which is `UnityEngine.InputSystem.Utilities.ReadOnlyArray<InputBinding>`.
 * With the project's resolved Input System 1.20.0 / Mathematics 1.3.3, the
 * Unity 6 compiler reports CS1061 for `.Any()`; the type exposes `Count`
 * (not `Length`), so the intent (non-empty bindings) is expressed directly.
 *
 * Packages/ is gitignored; this script is idempotent and is the record of the
 * local patch. Run after package reimport/update, or add it to your import
 * step: node scripts/patch-cesium-readonlyarray.cjs
 */
const fs = require('fs');
const path = require('path');

const target = path.join(__dirname, '..', 'Packages', 'com.cesium.unity', 'Source', 'Runtime', 'CesiumCameraController.cs');
const broken = 'property.action.bindings.Any()';
const fixed = 'property.action.bindings.Count > 0';

if (!fs.existsSync(target)) {
    console.error(`Cesium package not found at ${target}`);
    process.exit(2);
}

let src = fs.readFileSync(target, 'utf8');
if (src.includes(fixed)) {
    console.log('Cesium patch already applied.');
    process.exit(0);
}
if (!src.includes(broken)) {
    console.error('Pattern not found; the Cesium package may have been updated. Manual review required.');
    process.exit(1);
}

src = src.replace(broken, fixed);
fs.writeFileSync(target, src);
console.log('Applied Cesium ReadOnlyArray<>.Any patch.');