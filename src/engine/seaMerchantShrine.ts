import * as THREE from 'three';

export interface ShrineInteractionResult {
  speaker: string;
  dialogue: string;
  doubloons: number;
  onCooldown: boolean;
  worldPos: THREE.Vector3;
}

export const NAMED_ISLANDS = [
  'Oakland Corsair Harbor',
  "Tetsuo's Neon Dojo Isle",
  'Crimson Cove Island',
  'Shinkai Shrine Atoll',
] as const;

export function getDailyDemandIsland(date: Date = new Date()): { island: string; multiplier: number } {
  const dayIndex = Math.floor(date.getTime() / (24 * 60 * 60 * 1000)) % NAMED_ISLANDS.length;
  return { island: NAMED_ISLANDS[dayIndex], multiplier: 2 };
}

const MERCHANT_DIALOGUES = [
  'Ahoy, navigator! Pair "Lantern" + "Harbor" to uncover quiet coves.',
  'The submerged streets below remember every voyage. Keep exploring!',
  'Fair winds! Here is a lucky doubloon from the Floating Shrine.',
  'Seek resonant captains nearby—Co-op Bridges double the adventure!',
];

/**
 * Interactive 3D Floating Sea Merchant & Lantern Shrine landmark.
 * Features cel-shaded geometry, a procedural CanvasTexture banner/lantern,
 * gentle wave-bobbing & crystal rotation animations, click/tap dialogue,
 * and full GPU resource disposal.
 */
export class SeaMerchantShrine {
  private group = new THREE.Group();
  private crystalMesh: THREE.Mesh;
  private lanternMesh: THREE.Mesh;
  private merchantArm: THREE.Mesh;
  private bannerTexture: THREE.CanvasTexture;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private cooldownUntil = 0;
  private dialogueIndex = 0;
  private boostUntil = 0;
  private basePos = new THREE.Vector3(10, 0, -14);

  constructor(scene: THREE.Scene) {
    this.group.name = 'sea-merchant-shrine';
    this.group.position.copy(this.basePos);

    this.bannerTexture = this.createBannerTexture();

    // Wooden raft base
    const raftMat = new THREE.MeshToonMaterial({ color: 0x7c4a2d });
    const raft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 3.4), raftMat);
    raft.position.y = 0.05;
    raft.userData = { interactiveKind: 'shrine' };
    this.group.add(raft);

    // Torii-style shrine pillars & lintel
    const pillarMat = new THREE.MeshToonMaterial({ color: 0xdc2626 });
    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 2.5, 8);
    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-1.05, 1.35, -0.9);
    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(1.05, 1.35, -0.9);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 0.36), pillarMat);
    topBeam.position.set(0, 2.65, -0.9);
    const subBeam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.24), pillarMat);
    subBeam.position.set(0, 2.15, -0.9);
    this.group.add(leftPillar, rightPillar, topBeam, subBeam);

    // Procedural banner hanging under the lintel
    const bannerMat = new THREE.MeshToonMaterial({
      map: this.bannerTexture,
      side: THREE.DoubleSide,
    });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), bannerMat);
    banner.position.set(0, 1.72, -0.88);
    banner.userData = { interactiveKind: 'shrine' };
    this.group.add(banner);

    // Glowing paper lantern
    const lanternMat = new THREE.MeshToonMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
    });
    this.lanternMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lanternMat);
    this.lanternMesh.position.set(-1.1, 1.85, 0.9);
    this.lanternMesh.userData = { interactiveKind: 'shrine' };
    this.group.add(this.lanternMesh);

    // Rotating mystic compass crystal
    const crystalMat = new THREE.MeshToonMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
    });
    this.crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crystalMat);
    this.crystalMesh.position.set(0.95, 1.25, 0.85);
    this.crystalMesh.userData = { interactiveKind: 'shrine' };
    this.group.add(this.crystalMesh);

    // Stylized Sea Merchant NPC
    const npcGroup = new THREE.Group();
    npcGroup.position.set(0, 0.25, 0.25);

    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.48, 1.15, 8),
      new THREE.MeshToonMaterial({ color: 0x1e3a8a })
    );
    cloak.position.y = 0.58;
    cloak.userData = { interactiveKind: 'shrine' };

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 8),
      new THREE.MeshToonMaterial({ color: 0xfde68a })
    );
    head.position.y = 1.32;
    head.userData = { interactiveKind: 'shrine' };

    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.06, 10),
      new THREE.MeshToonMaterial({ color: 0x0f172a })
    );
    hatBrim.position.y = 1.54;
    const hatCrown = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.42, 8),
      new THREE.MeshToonMaterial({ color: 0x0f172a })
    );
    hatCrown.position.y = 1.75;

    this.merchantArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.5, 0.14),
      new THREE.MeshToonMaterial({ color: 0x3b82f6 })
    );
    this.merchantArm.position.set(0.42, 0.95, 0.1);
    this.merchantArm.rotation.z = -0.5;

    npcGroup.add(cloak, head, hatBrim, hatCrown, this.merchantArm);
    this.group.add(npcGroup);

    scene.add(this.group);
  }

  private createBannerTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SEA SHRINE', canvas.width / 2, 72);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '20px sans-serif';
      ctx.fillText('TWOWORDS', canvas.width / 2, 114);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  update(elapsedSec: number): void {
    // Gentle wave bobbing
    this.group.position.y = Math.sin(elapsedSec * 1.4) * 0.12;
    this.group.rotation.z = Math.sin(elapsedSec * 0.9) * 0.025;

    // Crystal spin (faster when recently interacted)
    const isBoosted = performance.now() < this.boostUntil;
    const spinSpeed = isBoosted ? 4.2 : 1.1;
    this.crystalMesh.rotation.y = elapsedSec * spinSpeed;
    this.crystalMesh.position.y = 1.25 + Math.sin(elapsedSec * 2.4) * 0.1;

    // Lantern gentle pulse
    const lanternMat = this.lanternMesh.material as THREE.MeshToonMaterial;
    lanternMat.emissiveIntensity = 0.55 + Math.sin(elapsedSec * 3.0) * 0.15;

    // Merchant friendly wave
    this.merchantArm.rotation.z = -0.5 + Math.sin(elapsedSec * (isBoosted ? 6.0 : 2.2)) * 0.28;
  }

  tryInteract(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): ShrineInteractionResult | null {
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, camera);

    const hits = this.raycaster.intersectObjects(this.group.children, true);
    if (hits.length === 0) return null;

    const now = performance.now();
    this.boostUntil = now + 2200;

    const dialogue = MERCHANT_DIALOGUES[this.dialogueIndex % MERCHANT_DIALOGUES.length];
    this.dialogueIndex += 1;

    const worldPos = new THREE.Vector3();
    this.group.getWorldPosition(worldPos);

    if (now < this.cooldownUntil) {
      return {
        speaker: 'Shrine Merchant',
        dialogue,
        doubloons: 0,
        onCooldown: true,
        worldPos,
      };
    }

    this.cooldownUntil = now + 8000;
    return {
      speaker: 'Shrine Merchant',
      dialogue,
      doubloons: 5,
      onCooldown: false,
      worldPos,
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
    this.bannerTexture.dispose();
    this.group.parent?.remove(this.group);
  }
}
