import * as THREE from 'three';

let cachedToonGradientMap: THREE.DataTexture | null = null;

export function createToonGradientMap(): THREE.DataTexture {
  if (cachedToonGradientMap) return cachedToonGradientMap;
  const colors = new Uint8Array([95, 175, 255]);
  const texture = new THREE.DataTexture(colors, colors.length, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  cachedToonGradientMap = texture;
  return texture;
}

/**
 * Applies a stepped anime Fresnel rim-light highlight to a MeshToonMaterial.
 */
export function applyAnimeRimLighting(
  material: THREE.MeshToonMaterial,
  rimColor = '#bae6fd',
  rimStrength = 0.55
): THREE.MeshToonMaterial {
  const rim = new THREE.Color(rimColor);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rim };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <tonemapping_fragment>',
        `
        vec3 viewDir = normalize(vViewPosition);
        float fresnel = 1.0 - max(dot(normalize(vNormal), viewDir), 0.0);
        float steppedRim = smoothstep(0.58, 0.72, fresnel) * uRimStrength;
        gl_FragColor.rgb += uRimColor * steppedRim;
        #include <tonemapping_fragment>
        `
      );
  };
  material.customProgramCacheKey = () => `anime-rim-${rimColor}-${rimStrength}`;
  return material;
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

  const hullMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: colorHex, gradientMap }), '#bae6fd', 0.5);
  const deckMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: '#d99b52', gradientMap }), '#fde68a', 0.35);
  const trimMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: '#facc15', gradientMap }), '#fef08a', 0.6);
  const mastMat = new THREE.MeshToonMaterial({ color: '#8b5a2b', gradientMap });
  const sailMat = applyAnimeRimLighting(
    new THREE.MeshToonMaterial({
      color: '#fffdf7',
      gradientMap,
      side: THREE.DoubleSide,
    }),
    '#e0f2fe',
    0.45
  );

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
  addInkOutline(deck, 1.045);

  // Gold anime gunwale trim
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.14, 3.48), trimMat);
  trim.position.y = 0.82;
  addInkOutline(trim, 1.045);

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
  sail.name = 'ship_sail_main';
  sail.position.set(0, 2.65, -0.15);
  addInkOutline(sail, 1.045);

  // Optional extra topsail (unlocked via ship customization / wind_sails upgrade)
  const extraSail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1, 6, 6), sailMat.clone());
  extraSail.name = 'ship_sail_extra';
  extraSail.position.set(0, 3.85, -0.12);
  extraSail.visible = false;
  addInkOutline(extraSail, 1.045);

  // Masthead anime pennant
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.42),
    new THREE.MeshToonMaterial({ color: '#ef4444', gradientMap, side: THREE.DoubleSide })
  );
  flag.position.set(0.5, 4.55, 0);
  addInkOutline(flag, 1.05);

  hull.name = 'ship_hull';
  prow.name = 'ship_prow';
  flag.name = 'ship_flag';
  group.add(hull, prow, deck, trim, mast, crowsNest, sail, extraSail, flag);
  return group;
}

export function animatePlayerShip(ship: THREE.Group, elapsed: number): void {
  const mainSail = ship.getObjectByName('ship_sail_main');
  if (mainSail) {
    mainSail.scale.z = 1 + Math.sin(elapsed * 2.6) * 0.12;
    mainSail.rotation.y = Math.sin(elapsed * 1.4) * 0.06;
  }
  const extraSail = ship.getObjectByName('ship_sail_extra');
  if (extraSail && extraSail.visible) {
    extraSail.scale.z = 1 + Math.cos(elapsed * 3.1) * 0.14;
    extraSail.rotation.y = Math.sin(elapsed * 1.7 + 0.6) * 0.08;
  }
  const flag = ship.getObjectByName('ship_flag');
  if (flag) {
    flag.rotation.y = Math.sin(elapsed * 5.2) * 0.22;
  }
}

export function customizePlayerShip(
  ship: THREE.Group,
  opts: { hullColor?: string; sailColor?: string; addExtraSail?: boolean }
): void {
  if (opts.hullColor) {
    for (const name of ['ship_hull', 'ship_prow']) {
      const mesh = ship.getObjectByName(name);
      if (mesh instanceof THREE.Mesh && mesh.material instanceof THREE.MeshToonMaterial) {
        mesh.material.color.set(opts.hullColor);
      }
    }
  }
  if (opts.sailColor) {
    for (const name of ['ship_sail_main', 'ship_sail_extra']) {
      const mesh = ship.getObjectByName(name);
      if (mesh instanceof THREE.Mesh && mesh.material instanceof THREE.MeshToonMaterial) {
        mesh.material.color.set(opts.sailColor);
      }
    }
  }
  if (opts.addExtraSail !== undefined) {
    const extraSail = ship.getObjectByName('ship_sail_extra');
    if (extraSail) extraSail.visible = opts.addExtraSail;
  }
}

export interface AvatarStyle {
  skinColor: string;
  hairColor: string;
  outfitColor: string;
  hatStyle: 'tricorn' | 'bandana' | 'none';
}

export function createPlayerAvatar(colorHex: string, style?: Partial<AvatarStyle>): THREE.Group {
  const group = new THREE.Group();
  const gradientMap = createToonGradientMap();

  const coatMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: style?.outfitColor ?? colorHex, gradientMap }), '#bae6fd', 0.45);
  const skinMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: style?.skinColor ?? '#fcd34d', gradientMap }), '#fef3c7', 0.35);
  const hairMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: style?.hairColor ?? '#1e293b', gradientMap }), '#e0f2fe', 0.4);
  const hatMat = applyAnimeRimLighting(new THREE.MeshToonMaterial({ color: '#1e293b', gradientMap }), '#94a3b8', 0.4);
  const goldMat = new THREE.MeshToonMaterial({ color: '#facc15', gradientMap });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.7, 0.35), hatMat);
  legs.position.y = 0.35;
  addInkOutline(legs, 1.08);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.38), coatMat);
  torso.position.y = 1.05;
  addInkOutline(torso, 1.07);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), skinMat);
  head.position.y = 1.68;
  addInkOutline(head, 1.07);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.7;
  addInkOutline(hair, 1.06);

  group.add(legs, torso, head, hair);

  const hatStyle = style?.hatStyle ?? 'tricorn';
  if (hatStyle === 'tricorn') {
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 10), hatMat);
    hatBrim.position.y = 1.9;
    addInkOutline(hatBrim, 1.06);
    const hatCrown = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.42), hatMat);
    hatCrown.position.y = 2.05;
    addInkOutline(hatCrown, 1.06);
    const hatEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), goldMat);
    hatEmblem.position.set(0, 2.05, -0.22);
    addInkOutline(hatEmblem, 1.08);
    group.add(hatBrim, hatCrown, hatEmblem);
  } else if (hatStyle === 'bandana') {
    const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 10), coatMat);
    bandana.position.y = 1.82;
    addInkOutline(bandana, 1.06);
    group.add(bandana);
  }

  return group;
}
