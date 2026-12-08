import * as THREE from 'three';

export function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([95, 175, 255]);
  const texture = new THREE.DataTexture(colors, colors.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export function addInkOutline(mesh: THREE.Mesh, thickness = 1.045): void {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: '#121826',
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(thickness);
  mesh.add(outline);
}

export function createPlayerShip(colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const gradientMap = createToonGradientMap();

  const hullMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap });
  const deckMat = new THREE.MeshToonMaterial({ color: '#d99b52', gradientMap });
  const trimMat = new THREE.MeshToonMaterial({ color: '#facc15', gradientMap });
  const mastMat = new THREE.MeshToonMaterial({ color: '#8b5a2b', gradientMap });
  const sailMat = new THREE.MeshToonMaterial({
    color: '#fffdf7',
    gradientMap,
    side: THREE.DoubleSide,
  });

  // Main hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 3.4), hullMat);
  hull.position.y = 0.42;
  addInkOutline(hull, 1.05);

  // Tapered anime prow
  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.4, 4), hullMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.y = Math.PI / 4;
  prow.position.set(0, 0.48, -2.35);
  addInkOutline(prow, 1.06);

  // Wooden deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 3.1), deckMat);
  deck.position.y = 0.88;

  // Gold anime gunwale trim
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.14, 3.48), trimMat);
  trim.position.y = 0.82;

  // Mast & crow's nest
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.8, 8), mastMat);
  mast.position.y = 2.75;
  addInkOutline(mast, 1.08);

  const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.32, 8), deckMat);
  crowsNest.position.y = 4.15;
  addInkOutline(crowsNest, 1.07);

  // Billowing curved main sail
  const sailGeo = new THREE.PlaneGeometry(2.3, 2.1, 8, 8);
  const posAttr = sailGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const curve = Math.cos((x / 1.15) * (Math.PI / 2)) * 0.38 + Math.cos((y / 1.05) * (Math.PI / 2)) * 0.15;
    posAttr.setZ(i, -curve);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0, 2.65, -0.15);

  // Masthead anime pennant
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.42),
    new THREE.MeshToonMaterial({ color: '#ef4444', gradientMap, side: THREE.DoubleSide })
  );
  flag.position.set(0.5, 4.55, 0);

  group.add(hull, prow, deck, trim, mast, crowsNest, sail, flag);
  return group;
}
