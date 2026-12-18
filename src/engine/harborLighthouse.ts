import * as THREE from 'three';

export interface LighthouseInteractionResult {
  name: string;
  signalMessage: string;
  doubloons: number;
  onCooldown: boolean;
  worldPos: THREE.Vector3;
}

const LIGHTHOUSE_SIGNALS = [
  'Beacon swept the northern reef—clear passage ahead, captain!',
  'The Harbor Lighthouse remembers every ship that braved the fog.',
  'Signal flare lit! Keep your eyes on the horizon for hidden coves.',
  'Twin beams guide resonant crews back to safe waters.',
];

/**
 * Interactive 3D Harbor Lighthouse & Rotating Beacon Tower.
 * Features cel-shaded reef & striped tower geometry, a rotating volumetric-style
 * beacon beam, a procedural CanvasTexture harbor crest, gentle buoy bobbing,
 * click/tap signal-boost interaction, and full GPU resource disposal.
 */
export class HarborLighthouse {
  private group = new THREE.Group();
  private beaconPivot = new THREE.Group();
  private beaconCore: THREE.Mesh;
  private beamMat: THREE.MeshBasicMaterial;
  private mooredBuoy: THREE.Mesh;
  private crestTexture: THREE.CanvasTexture;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private cooldownUntil = 0;
  private boostUntil = 0;
  private signalIndex = 0;
  private basePos = new THREE.Vector3(-18, 0, -22);

  constructor(scene: THREE.Scene) {
    this.group.name = 'harbor-lighthouse';
    this.group.position.copy(this.basePos);

    this.crestTexture = this.createCrestTexture();

    // Rocky reef base
    const rockMat = new THREE.MeshToonMaterial({ color: 0x475569 });
    const mainRock = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.9, 9), rockMat);
    mainRock.position.y = 0.25;
    mainRock.userData = { interactiveKind: 'lighthouse' };
    this.group.add(mainRock);

    const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), rockMat);
    sideRock.position.set(2.1, 0.2, 1.3);
    sideRock.scale.set(1.2, 0.65, 1.0);
    this.group.add(sideRock);

    // Striped cel-shaded lighthouse tower (4 stacked tapered segments)
    const whiteMat = new THREE.MeshToonMaterial({ color: 0xf8fafc });
    const redMat = new THREE.MeshToonMaterial({ color: 0xef4444 });
    const segments = [
      { rTop: 1.15, rBot: 1.35, h: 1.3, y: 1.35, mat: whiteMat },
      { rTop: 0.98, rBot: 1.15, h: 1.3, y: 2.65, mat: redMat },
      { rTop: 0.82, rBot: 0.98, h: 1.3, y: 3.95, mat: whiteMat },
      { rTop: 0.72, rBot: 0.82, h: 1.0, y: 5.1, mat: redMat },
    ];
    for (const seg of segments) {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(seg.rTop, seg.rBot, seg.h, 12),
        seg.mat
      );
      mesh.position.y = seg.y;
      mesh.userData = { interactiveKind: 'lighthouse' };
      this.group.add(mesh);
    }

    // Harbor crest plaque on the lower tower
    const crestMat = new THREE.MeshToonMaterial({
      map: this.crestTexture,
      side: THREE.DoubleSide,
    });
    const crest = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), crestMat);
    crest.position.set(0, 1.5, 1.28);
    crest.userData = { interactiveKind: 'lighthouse' };
    this.group.add(crest);

    // Observation gallery deck
    const deckMat = new THREE.MeshToonMaterial({ color: 0x1e293b });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.9, 0.25, 12), deckMat);
    deck.position.y = 5.7;
    this.group.add(deck);

    // Lantern room glass & cap
    const glassMat = new THREE.MeshToonMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
    });
    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.95, 10),
      glassMat
    );
    lanternGlass.position.y = 6.3;
    this.group.add(lanternGlass);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.75, 10), deckMat);
    roof.position.y = 7.12;
    this.group.add(roof);

    // Rotating beacon pivot (core + dual sweeping light cones)
    this.beaconPivot.position.set(0, 6.3, 0);
    this.group.add(this.beaconPivot);

    const coreMat = new THREE.MeshToonMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.9,
    });
    this.beaconCore = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), coreMat);
    this.beaconCore.userData = { interactiveKind: 'lighthouse' };
    this.beaconPivot.add(this.beaconCore);

    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const beamGeo = new THREE.ConeGeometry(2.4, 14, 14, 1, true);
    // Orient cone tip at beacon center, flaring outward along +Z and -Z
    const beamForward = new THREE.Mesh(beamGeo, this.beamMat);
    beamForward.rotation.x = -Math.PI / 2;
    beamForward.position.z = 7.0;
    this.beaconPivot.add(beamForward);

    const beamBackward = new THREE.Mesh(beamGeo, this.beamMat);
    beamBackward.rotation.x = Math.PI / 2;
    beamBackward.position.z = -7.0;
    this.beaconPivot.add(beamBackward);

    // Small moored harbor buoy beside the reef
    const buoyMat = new THREE.MeshToonMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.25,
    });
    this.mooredBuoy = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), buoyMat);
    this.mooredBuoy.position.set(-3.1, 0.35, 1.8);
    this.mooredBuoy.userData = { interactiveKind: 'lighthouse' };
    this.group.add(this.mooredBuoy);

    scene.add(this.group);
  }

  private createCrestTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 112);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 46px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚓', 64, 52);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('HARBOR', 64, 98);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  update(elapsedSec: number): void {
    const isBoosted = performance.now() < this.boostUntil;
    const spinSpeed = isBoosted ? 2.8 : 0.75;
    this.beaconPivot.rotation.y = elapsedSec * spinSpeed;

    const coreMat = this.beaconCore.material as THREE.MeshToonMaterial;
    coreMat.emissiveIntensity = isBoosted
      ? 1.4 + Math.sin(elapsedSec * 10) * 0.35
      : 0.85 + Math.sin(elapsedSec * 2.5) * 0.2;

    this.beamMat.opacity = isBoosted ? 0.28 : 0.15;

    // Gentle buoy bobbing
    this.mooredBuoy.position.y = 0.35 + Math.sin(elapsedSec * 2.2) * 0.16;
    this.mooredBuoy.rotation.z = Math.sin(elapsedSec * 1.5) * 0.18;
  }

  tryInteract(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): LighthouseInteractionResult | null {
    const rect = domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, camera);
    const hits = this.raycaster.intersectObject(this.group, true);
    if (hits.length === 0) return null;

    const now = performance.now();
    const onCooldown = now < this.cooldownUntil;
    let doubloons = 0;

    if (!onCooldown) {
      doubloons = 2;
      this.cooldownUntil = now + 15000;
    }
    this.boostUntil = now + 3500;

    const signalMessage = LIGHTHOUSE_SIGNALS[this.signalIndex % LIGHTHOUSE_SIGNALS.length];
    this.signalIndex += 1;

    return {
      name: 'Harbor Lighthouse',
      signalMessage,
      doubloons,
      onCooldown,
      worldPos: this.group.position.clone(),
    };
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          for (const mat of obj.material) {
            mat.dispose();
          }
        } else {
          obj.material.dispose();
        }
      }
    });
    this.crestTexture.dispose();
    this.group.removeFromParent();
  }
}
