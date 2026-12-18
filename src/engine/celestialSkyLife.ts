import * as THREE from 'three';

interface SeabirdInstance {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  speed: number;
  phase: number;
  flapSpeed: number;
  flapPhase: number;
}

interface SkyLanternInstance {
  root: THREE.Group;
  flame: THREE.Mesh;
  baseX: number;
  baseZ: number;
  minY: number;
  maxY: number;
  riseSpeed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
}

/**
 * Cel-Shaded Seabird Flock & Floating Sky Lanterns.
 * Adds living atmospheric motion above the ocean: articulated gulls soaring
 * along wide elliptical paths with banking & wing-flapping, plus warm glowing
 * sky lanterns with a procedural CanvasTexture crest drifting upward.
 */
export class CelestialSkyLife {
  private readonly group = new THREE.Group();
  private readonly birds: SeabirdInstance[] = [];
  private readonly lanterns: SkyLanternInstance[] = [];
  private readonly lanternTexture: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    this.group.name = 'celestial-sky-life';
    this.lanternTexture = this.createLanternTexture();

    this.buildSeabirds();
    this.buildSkyLanterns();

    scene.add(this.group);
  }

  private buildSeabirds(): void {
    const bodyMat = new THREE.MeshToonMaterial({ color: 0xf8fafc });
    const wingTipMat = new THREE.MeshToonMaterial({ color: 0x64748b });
    const beakMat = new THREE.MeshToonMaterial({ color: 0xf59e0b });

    const bodyGeo = new THREE.ConeGeometry(0.14, 0.72, 6);
    bodyGeo.rotateX(Math.PI / 2);

    const beakGeo = new THREE.ConeGeometry(0.05, 0.22, 5);
    beakGeo.rotateX(Math.PI / 2);

    const innerWingGeo = new THREE.BoxGeometry(0.46, 0.03, 0.22);
    const outerWingGeo = new THREE.BoxGeometry(0.32, 0.025, 0.16);

    const birdCount = 7;
    for (let i = 0; i < birdCount; i++) {
      const root = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      root.add(body);

      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.position.set(0, -0.01, 0.44);
      root.add(beak);

      // Left wing pivot
      const leftWing = new THREE.Group();
      leftWing.position.set(-0.08, 0.03, 0.02);
      const leftInner = new THREE.Mesh(innerWingGeo, bodyMat);
      leftInner.position.set(-0.23, 0, 0);
      leftWing.add(leftInner);
      const leftOuter = new THREE.Mesh(outerWingGeo, wingTipMat);
      leftOuter.position.set(-0.56, -0.01, -0.03);
      leftOuter.rotation.y = 0.18;
      leftWing.add(leftOuter);
      root.add(leftWing);

      // Right wing pivot
      const rightWing = new THREE.Group();
      rightWing.position.set(0.08, 0.03, 0.02);
      const rightInner = new THREE.Mesh(innerWingGeo, bodyMat);
      rightInner.position.set(0.23, 0, 0);
      rightWing.add(rightInner);
      const rightOuter = new THREE.Mesh(outerWingGeo, wingTipMat);
      rightOuter.position.set(0.56, -0.01, -0.03);
      rightOuter.rotation.y = -0.18;
      rightWing.add(rightOuter);
      root.add(rightWing);

      const scale = 0.85 + (i % 3) * 0.18;
      root.scale.setScalar(scale);

      this.group.add(root);
      this.birds.push({
        root,
        leftWing,
        rightWing,
        centerX: (i - 3) * 4.5,
        centerZ: -8 + (i % 2 === 0 ? -6 : 6),
        radiusX: 14 + (i % 4) * 3.5,
        radiusZ: 10 + ((i + 1) % 3) * 4.0,
        baseY: 9.5 + (i % 4) * 1.6,
        speed: 0.22 + (i % 3) * 0.05,
        phase: (i / birdCount) * Math.PI * 2,
        flapSpeed: 5.5 + (i % 3) * 0.9,
        flapPhase: i * 1.1,
      });
    }
  }

  private buildSkyLanterns(): void {
    const paperMat = new THREE.MeshToonMaterial({
      map: this.lanternTexture,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 0.45,
    });
    const rimMat = new THREE.MeshToonMaterial({ color: 0x7c2d12 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const bodyGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.62, 8);
    const rimGeo = new THREE.TorusGeometry(0.22, 0.025, 6, 12);
    rimGeo.rotateX(Math.PI / 2);
    const flameGeo = new THREE.OctahedronGeometry(0.09, 0);

    const lanternCount = 9;
    for (let i = 0; i < lanternCount; i++) {
      const root = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, paperMat);
      root.add(body);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = -0.31;
      root.add(rim);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.y = -0.22;
      root.add(flame);

      const angle = (i / lanternCount) * Math.PI * 2;
      const dist = 16 + (i % 3) * 8;

      this.group.add(root);
      this.lanterns.push({
        root,
        flame,
        baseX: Math.cos(angle) * dist,
        baseZ: Math.sin(angle) * dist - 6,
        minY: 3.5,
        maxY: 22.0,
        riseSpeed: 0.45 + (i % 3) * 0.14,
        swayAmp: 0.7 + (i % 2) * 0.4,
        swayFreq: 0.55 + (i % 3) * 0.15,
        phase: i * 1.7,
      });
    }
  }

  private createLanternTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, '#fb923c');
      grad.addColorStop(0.55, '#facc15');
      grad.addColorStop(1, '#fef08a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);

      // Decorative cel-shaded bands
      ctx.fillStyle = 'rgba(154, 52, 18, 0.35)';
      ctx.fillRect(0, 18, 128, 6);
      ctx.fillRect(0, 102, 128, 6);

      // Simple compass/star motif
      ctx.strokeStyle = 'rgba(124, 45, 18, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(64, 62, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  public update(elapsedSec: number): void {
    for (const bird of this.birds) {
      const t = elapsedSec * bird.speed + bird.phase;
      const x = bird.centerX + Math.cos(t) * bird.radiusX;
      const z = bird.centerZ + Math.sin(t) * bird.radiusZ;
      const y = bird.baseY + Math.sin(t * 2.0) * 0.75;

      // Tangent direction for smooth heading
      const dx = -Math.sin(t) * bird.radiusX;
      const dz = Math.cos(t) * bird.radiusZ;

      bird.root.position.set(x, y, z);
      bird.root.rotation.y = Math.atan2(dx, dz);
      bird.root.rotation.z = Math.sin(t) * 0.22;

      const flap = Math.sin(elapsedSec * bird.flapSpeed + bird.flapPhase) * 0.55;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    }

    for (const lantern of this.lanterns) {
      const span = lantern.maxY - lantern.minY;
      const y =
        lantern.minY +
        ((elapsedSec * lantern.riseSpeed + lantern.phase * 2.1) % span);
      const swayX =
        Math.sin(elapsedSec * lantern.swayFreq + lantern.phase) * lantern.swayAmp;
      const swayZ =
        Math.cos(elapsedSec * lantern.swayFreq * 0.8 + lantern.phase) *
        lantern.swayAmp *
        0.7;

      lantern.root.position.set(lantern.baseX + swayX, y, lantern.baseZ + swayZ);
      lantern.root.rotation.y = elapsedSec * 0.25 + lantern.phase;
      lantern.root.rotation.z = swayX * 0.08;

      const flicker = 0.85 + Math.sin(elapsedSec * 9.0 + lantern.phase) * 0.18;
      lantern.flame.scale.setScalar(flicker);
    }
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const materials = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        for (const mat of materials) {
          if (mat && 'map' in mat && mat.map instanceof THREE.Texture) {
            mat.map.dispose();
          }
          mat?.dispose();
        }
      }
    });
    this.lanternTexture.dispose();
    this.group.removeFromParent();
  }
}
