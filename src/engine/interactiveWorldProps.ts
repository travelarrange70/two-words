import * as THREE from 'three';

export interface WorldPropInteraction {
  kind: 'fish' | 'rock';
  name: string;
  doubloons: number;
  bonusSpin: boolean;
  worldPos: THREE.Vector3;
}

interface SwimFish {
  mesh: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  cooldownUntil: number;
}

interface IslandRock {
  mesh: THREE.Mesh;
  cooldownUntil: number;
}

export class InteractiveWorldProps {
  private group = new THREE.Group();
  private fishes: SwimFish[] = [];
  private rocks: IslandRock[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  constructor(scene: THREE.Scene) {
    this.group.name = 'interactive-world-props';
    scene.add(this.group);
    this.spawnFishes(10);
    this.spawnRocks(10);
  }

  private spawnFishes(count: number): void {
    const fishColors = [0x38bdf8, 0xfbbf24, 0xf472b6, 0x34d399];
    for (let i = 0; i < count; i++) {
      const fish = new THREE.Group();
      const color = fishColors[i % fishColors.length];
      const body = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.3, 6),
        new THREE.MeshToonMaterial({ color })
      );
      body.rotation.x = Math.PI / 2;
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.3, 0.6, 4),
        new THREE.MeshToonMaterial({ color: 0xffffff })
      );
      tail.rotation.x = -Math.PI / 2;
      tail.position.z = -0.75;
      fish.add(body, tail);

      const angle = (i / count) * Math.PI * 2;
      const dist = 12 + (i % 4) * 7;
      const cx = Math.cos(angle) * dist;
      const cz = Math.sin(angle) * dist;
      fish.position.set(cx, -0.35, cz);
      fish.userData = { interactiveKind: 'fish', index: i };

      this.group.add(fish);
      this.fishes.push({
        mesh: fish,
        centerX: cx,
        centerZ: cz,
        radius: 3.5 + (i % 3) * 1.5,
        speed: 0.7 + (i % 4) * 0.25,
        phase: i * 1.1,
        cooldownUntil: 0,
      });
    }
  }

  private spawnRocks(count: number): void {
    const rockMat = new THREE.MeshToonMaterial({ color: 0x64748b });
    const crystalMat = new THREE.MeshToonMaterial({ color: 0x94a3b8 });
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.35;
      const dist = 16 + (i % 3) * 9;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.9 + (i % 3) * 0.35, 0),
        i % 3 === 0 ? crystalMat : rockMat
      );
      rock.position.set(Math.cos(angle) * dist, 0.25, Math.sin(angle) * dist);
      rock.rotation.set(i * 0.4, i * 0.7, 0);
      rock.userData = { interactiveKind: 'rock', index: i };

      this.group.add(rock);
      this.rocks.push({ mesh: rock, cooldownUntil: 0 });
    }
  }

  update(elapsedSec: number): void {
    for (const f of this.fishes) {
      const t = elapsedSec * f.speed + f.phase;
      const x = f.centerX + Math.cos(t) * f.radius;
      const z = f.centerZ + Math.sin(t) * f.radius;
      const dx = -Math.sin(t) * f.radius;
      const dz = Math.cos(t) * f.radius;
      f.mesh.position.set(x, -0.35 + Math.sin(t * 2.2) * 0.14, z);
      f.mesh.rotation.y = Math.atan2(dx, dz);
    }
  }

  tryInteract(
    clientX: number,
    clientY: number,
    domElement: HTMLElement,
    camera: THREE.Camera
  ): WorldPropInteraction | null {
    const rect = domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, camera);

    const hits = this.raycaster.intersectObjects(this.group.children, true);
    if (hits.length === 0) return null;

    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && !obj.userData?.interactiveKind) {
      obj = obj.parent;
    }
    if (!obj) return null;

    const now = Date.now();
    const kind = obj.userData.interactiveKind as 'fish' | 'rock';
    const idx = Number(obj.userData.index ?? 0);

    if (kind === 'fish') {
      const fish = this.fishes[idx];
      if (!fish || now < fish.cooldownUntil) return null;
      fish.cooldownUntil = now + 8000;
      fish.mesh.position.y += 1.1;
      const doubloons = 3 + Math.floor(Math.random() * 6);
      return {
        kind: 'fish',
        name: 'Sparkling Reef Fish',
        doubloons,
        bonusSpin: Math.random() < 0.25,
        worldPos: fish.mesh.position.clone(),
      };
    }

    const rock = this.rocks[idx];
    if (!rock || now < rock.cooldownUntil) return null;
    rock.cooldownUntil = now + 10000;
    rock.mesh.rotation.y += 0.8;
    const doubloons = 4 + Math.floor(Math.random() * 7);
    return {
      kind: 'rock',
      name: 'Barnacle Island Rock',
      doubloons,
      bonusSpin: Math.random() < 0.3,
      worldPos: rock.mesh.position.clone(),
    };
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const material = obj.material;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      }
    });
    this.group.removeFromParent();
    this.fishes = [];
    this.rocks = [];
  }
}
