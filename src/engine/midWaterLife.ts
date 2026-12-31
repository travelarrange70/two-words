import * as THREE from 'three';
import { SEABED_Y } from './depthConstants';

interface FishState {
  radius: number;
  baseY: number;
  angle: number;
  speed: number;
  bobPhase: number;
  bobAmp: number;
  scale: number;
}

interface KelpState {
  x: number;
  z: number;
  height: number;
  phase: number;
  swaySpeed: number;
  lean: number;
}

interface JellyState {
  x: number;
  baseY: number;
  z: number;
  phase: number;
  speed: number;
  driftRadius: number;
  scale: number;
}

/**
 * Lightweight, non-solid living ocean layer spanning the mid-water zone
 * between the ocean surface (y = 0) and the sunken city seabed (y = -120):
 * - Swaying kelp stalks rising from the seafloor
 * - Schools of instanced fish orbiting in gentle currents
 * - Pulsing translucent jellyfish drifting through the Twilight Shelf
 * - Drifting marine snow / rising micro-bubbles
 */
export class MidWaterLife {
  public readonly group = new THREE.Group();

  private readonly kelpMesh: THREE.InstancedMesh;
  private readonly fishMesh: THREE.InstancedMesh;
  private readonly jellyMesh: THREE.InstancedMesh;
  private readonly lightShaftMesh: THREE.InstancedMesh;
  private readonly snowPoints: THREE.Points;
  private readonly snowBasePositions: Float32Array;

  private readonly kelp: KelpState[] = [];
  private readonly fish: FishState[] = [];
  private readonly jellies: JellyState[] = [];
  private readonly dummy = new THREE.Object3D();
  private time = 0;

  constructor() {
    this.group.name = 'MidWaterOceanLife';
    this.group.userData.navigable = true;

    // 1. Kelp stalks rising from the seabed into the mid-water zone
    const kelpCount = 48;
    const kelpGeo = new THREE.CylinderGeometry(0.18, 0.55, 1, 6, 4);
    kelpGeo.translate(0, 0.5, 0);
    const kelpMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      emissive: 0x064e3b,
      emissiveIntensity: 0.25,
      roughness: 0.7,
      metalness: 0.05,
    });
    this.kelpMesh = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
    this.kelpMesh.name = 'MidWaterKelp';
    for (let i = 0; i < kelpCount; i++) {
      const a = (i / kelpCount) * Math.PI * 2 + ((i * 37) % 10) * 0.04;
      const r = 52 + ((i * 29) % 110);
      this.kelp.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        height: 36 + ((i * 19) % 46),
        phase: (i * 1.37) % (Math.PI * 2),
        swaySpeed: 0.55 + ((i * 11) % 7) * 0.06,
        lean: 0.05 + ((i * 7) % 5) * 0.015,
      });
    }
    this.group.add(this.kelpMesh);

    // 2. Schooling fish orbiting across the mid-water column
    const fishCount = 72;
    const fishGeo = new THREE.ConeGeometry(0.32, 1.35, 5);
    fishGeo.rotateX(Math.PI / 2);
    const fishMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.4,
    });
    this.fishMesh = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
    this.fishMesh.name = 'MidWaterFishSchool';
    for (let i = 0; i < fishCount; i++) {
      const school = i % 4;
      const baseR = 28 + school * 28;
      const baseY = -20 - school * 46;
      this.fish.push({
        radius: baseR + ((i * 13) % 12) - 6,
        baseY: baseY + ((i * 7) % 8) - 4,
        angle: (i / fishCount) * Math.PI * 2 * (school % 2 === 0 ? 1 : -1),
        speed: (0.14 + (school % 3) * 0.04) * (school % 2 === 0 ? 1 : -1),
        bobPhase: i * 0.65,
        bobAmp: 1.2 + (i % 4) * 0.4,
        scale: 0.75 + (i % 5) * 0.16,
      });
    }
    this.group.add(this.fishMesh);

    // 3. Pulsing translucent jellyfish drifting around the Twilight Shelf
    const jellyCount = 14;
    const jellyGeo = new THREE.SphereGeometry(1.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const jellyMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0xa855f7,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.62,
      roughness: 0.25,
      side: THREE.DoubleSide,
    });
    this.jellyMesh = new THREE.InstancedMesh(jellyGeo, jellyMat, jellyCount);
    this.jellyMesh.name = 'MidWaterJellyfish';
    for (let i = 0; i < jellyCount; i++) {
      const a = (i / jellyCount) * Math.PI * 2;
      const r = 20 + ((i * 17) % 68);
      this.jellies.push({
        x: Math.cos(a) * r,
        baseY: -30 - ((i * 17) % 140),
        z: Math.sin(a) * r,
        phase: i * 0.9,
        speed: 0.35 + (i % 4) * 0.08,
        driftRadius: 2.5 + (i % 3) * 1.2,
        scale: 0.8 + (i % 4) * 0.22,
      });
    }
    this.group.add(this.jellyMesh);

    // 4. Drifting marine snow / rising micro-bubbles
    const snowCount = 240;
    const positions = new Float32Array(snowCount * 3);
    const snowSpanY = Math.max(20, Math.abs(SEABED_Y) - 4);
    for (let i = 0; i < snowCount; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 8 + Math.sqrt((i + 1) / snowCount) * 260;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = SEABED_Y + 2 + ((i * 17.3) % snowSpanY);
      positions[i * 3 + 2] = Math.sin(a) * r;
    }
    this.snowBasePositions = new Float32Array(positions);
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.65,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.name = 'MidWaterMarineSnow';
    this.group.add(this.snowPoints);

    // 5. Volumetric vertical light shafts descending from the ocean surface
    const shaftCount = 8;
    const shaftGeo = new THREE.CylinderGeometry(5, 24, 135, 12, 1, true);
    shaftGeo.translate(0, -67.5, 0);
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.lightShaftMesh = new THREE.InstancedMesh(shaftGeo, shaftMat, shaftCount);
    this.lightShaftMesh.name = 'MidWaterLightShafts';
    for (let i = 0; i < shaftCount; i++) {
      const a = (i / shaftCount) * Math.PI * 2 + 0.3;
      const r = 35 + (i % 3) * 45;
      this.dummy.position.set(Math.cos(a) * r, -1, Math.sin(a) * r);
      this.dummy.rotation.set(0.06 * Math.sin(i), a, 0.06 * Math.cos(i));
      this.dummy.scale.set(1 + (i % 2) * 0.35, 1, 1 + (i % 2) * 0.35);
      this.dummy.updateMatrix();
      this.lightShaftMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.lightShaftMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.lightShaftMesh);

    this.update(0);
  }

  public update(dt: number): void {
    this.time += dt;
    const t = this.time;

    // Sway kelp
    for (let i = 0; i < this.kelp.length; i++) {
      const k = this.kelp[i];
      this.dummy.position.set(k.x, SEABED_Y, k.z);
      this.dummy.rotation.set(
        Math.sin(t * k.swaySpeed + k.phase) * k.lean,
        0,
        Math.cos(t * k.swaySpeed * 0.8 + k.phase) * k.lean
      );
      this.dummy.scale.set(1, k.height, 1);
      this.dummy.updateMatrix();
      this.kelpMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.kelpMesh.instanceMatrix.needsUpdate = true;

    // Orbit fish schools
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i];
      const a = f.angle + t * f.speed;
      const x = Math.cos(a) * f.radius;
      const z = Math.sin(a) * f.radius;
      const y = f.baseY + Math.sin(t * 1.4 + f.bobPhase) * f.bobAmp;
      const dir = f.speed >= 0 ? 1 : -1;
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, -a + (dir > 0 ? 0 : Math.PI), 0);
      this.dummy.scale.set(f.scale, f.scale, f.scale);
      this.dummy.updateMatrix();
      this.fishMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.fishMesh.instanceMatrix.needsUpdate = true;

    // Pulse & drift jellyfish
    for (let i = 0; i < this.jellies.length; i++) {
      const j = this.jellies[i];
      const pulse = 1 + Math.sin(t * 2.2 + j.phase) * 0.16;
      const x = j.x + Math.sin(t * j.speed + j.phase) * j.driftRadius;
      const z = j.z + Math.cos(t * j.speed * 0.9 + j.phase) * j.driftRadius;
      const y = j.baseY + Math.sin(t * 0.7 + j.phase) * 2.4;
      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(0, t * 0.15 + j.phase, 0);
      this.dummy.scale.set(j.scale * pulse, j.scale / pulse, j.scale * pulse);
      this.dummy.updateMatrix();
      this.jellyMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.jellyMesh.instanceMatrix.needsUpdate = true;

    // Drift marine snow / rising bubbles
    const posAttr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const baseX = this.snowBasePositions[i];
      const baseY = this.snowBasePositions[i + 1];
      const baseZ = this.snowBasePositions[i + 2];
      const idx = i / 3;
      arr[i] = baseX + Math.sin(t * 0.35 + idx * 0.7) * 1.4;
      arr[i + 1] = SEABED_Y + 2 + ((baseY - SEABED_Y - 2 + t * 1.15) % 116);
      arr[i + 2] = baseZ + Math.cos(t * 0.3 + idx * 0.5) * 1.4;
    }
    posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.kelpMesh.geometry.dispose();
    (this.kelpMesh.material as THREE.Material).dispose();
    this.fishMesh.geometry.dispose();
    (this.fishMesh.material as THREE.Material).dispose();
    this.jellyMesh.geometry.dispose();
    (this.jellyMesh.material as THREE.Material).dispose();
    this.snowPoints.geometry.dispose();
    (this.snowPoints.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
