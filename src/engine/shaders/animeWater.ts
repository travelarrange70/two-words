import * as THREE from 'three';

export interface AnimeWaterHandle {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uPlayerPos: { value: THREE.Vector3 };
    uSunDir: { value: THREE.Vector3 };
    uOpacity: { value: number };
    uHorizonColor: { value: THREE.Color };
  };
}

/**
 * CPU-side wave height matching the GLSL vertex shader so boats bob in sync.
 */
export function getAnimeWaveHeight(x: number, z: number, time: number): number {
  const w1 = Math.sin(x * 0.14 + time * 1.35) * 0.28;
  const w2 = Math.cos(z * 0.18 + time * 1.1) * 0.22;
  const w3 = Math.sin((x + z) * 0.09 - time * 0.85) * 0.16;
  return w1 + w2 + w3;
}

/**
 * Creates a stylized Japanese anime / JRPG ocean mesh with cel-shaded bands,
 * panning Voronoi-style cellular ripples, and dynamic boat wake foam.
 */
export function createAnimeWaterMesh(): AnimeWaterHandle {
  const uniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.35).normalize() },
    uOpacity: { value: 0.12 },
    uDeepColor: { value: new THREE.Color('#0c4196') },
    uMidColor: { value: new THREE.Color('#19b5e5') },
    uShallowColor: { value: new THREE.Color('#6ef3ff') },
    uFoamColor: { value: new THREE.Color('#ffffff') },
    uHorizonColor: { value: new THREE.Color('#b4f4ff') },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveHeight;

      float waveFn(vec2 p, float t) {
        float w1 = sin(p.x * 0.14 + t * 1.35) * 0.28;
        float w2 = cos(p.y * 0.18 + t * 1.10) * 0.22;
        float w3 = sin((p.x + p.y) * 0.09 - t * 0.85) * 0.16;
        return w1 + w2 + w3;
      }

      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        float h = waveFn(worldPosition.xz, uTime);
        worldPosition.y += h;

        // Finite-difference normal for cel-shaded specular/lighting bands
        float eps = 0.35;
        float hx = waveFn(worldPosition.xz + vec2(eps, 0.0), uTime);
        float hz = waveFn(worldPosition.xz + vec2(0.0, eps), uTime);
        vec3 n = normalize(vec3(h - hx, eps, h - hz));

        vWorldPos = worldPosition.xyz;
        vNormal = n;
        vWaveHeight = h;

        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform vec3 uSunDir;
      uniform float uOpacity;
      uniform vec3 uDeepColor;
      uniform vec3 uMidColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uHorizonColor;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying float vWaveHeight;

      // 2D hash & Voronoi cellular distance for anime water ripples
      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      float voronoi(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            o = 0.5 + 0.5 * sin(uTime * 0.8 + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md) md = d;
          }
        }
        return sqrt(md);
      }

      void main() {
        vec3 sunDir = normalize(uSunDir);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float distFromCam = length(vWorldPos.xz - uPlayerPos.xz);

        // V1: Horizon normal flattening (Wind Waker / Sea of Thieves) kills far-field shimmer
        float flattenFactor = smoothstep(70.0, 165.0, distFromCam);
        vec3 surfNormal = normalize(mix(normalize(vNormal), vec3(0.0, 1.0, 0.0), flattenFactor));

        // Stepped cel-shaded lighting
        float ndotl = max(dot(surfNormal, sunDir), 0.0);
        vec3 waterCol = uDeepColor;
        if (ndotl > 0.52) {
          waterCol = uMidColor;
        }
        if (ndotl > 0.78 || vWaveHeight > 0.36) {
          waterCol = uShallowColor;
        }

        // V2: Backlit wave-crest subsurface scattering (Genshin / Sea of Thieves)
        float sss = pow(max(dot(viewDir, -sunDir), 0.0), 4.0) * clamp((vWaveHeight + 0.15) * 1.6, 0.0, 1.0);
        waterCol = mix(waterCol, uShallowColor * 1.22, sss * 0.45 * (1.0 - flattenFactor));

        // Panning Voronoi cellular anime ripple lines
        vec2 uv1 = vWorldPos.xz * 0.22 + vec2(uTime * 0.08, uTime * 0.05);
        vec2 uv2 = vWorldPos.xz * 0.16 - vec2(uTime * 0.06, -uTime * 0.04);
        float v1 = voronoi(uv1);
        float v2 = voronoi(uv2);
        float cell = abs(v1 - v2);
        float rippleLine = 1.0 - smoothstep(0.02, 0.075, cell);
        waterCol = mix(waterCol, uFoamColor, rippleLine * 0.55);

        // Dynamic boat wake / foam ring around player ship
        float distToBoat = length(vWorldPos.xz - uPlayerPos.xz);
        float ring = sin(distToBoat * 3.2 - uTime * 5.0);
        float wakeMask = (1.0 - smoothstep(1.5, 5.5, distToBoat)) * step(0.45, ring);
        float hullFoam = 1.0 - smoothstep(1.4, 2.2, distToBoat);
        waterCol = mix(waterCol, uFoamColor, clamp(wakeMask * 0.7 + hullFoam * 0.85, 0.0, 1.0));

        // Crisp anime horizon blend (pushed out so nearby submerged city is crystal clear)
        float fogFactor = smoothstep(95.0, 185.0, distFromCam);
        waterCol = mix(waterCol, uHorizonColor, fogFactor);

        // Fresnel-modulated translucency: clearer looking down at submerged city, richer at horizon
        float fresnel = pow(1.0 - abs(dot(surfNormal, viewDir)), 2.0);
        float foamAlpha = clamp(wakeMask * 0.35 + hullFoam * 0.45, 0.0, 1.0);
        float baseAlpha = clamp(uOpacity * mix(0.65, 1.35, fresnel), 0.04, 0.85);
        float alpha = mix(baseAlpha, 0.25, max(foamAlpha * 0.35, fogFactor * 0.45));
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });

  const geometry = new THREE.PlaneGeometry(1200, 1200, 128, 128);
  geometry.rotateX(-Math.PI / 2);

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = false;
  mesh.renderOrder = 2;

  return { mesh, uniforms };
}

/**
 * Creates a Makoto Shinkai / Studio Ghibli style gradient sky dome.
 */
export interface AnimeSkyHandle {
  mesh: THREE.Mesh;
  uniforms: {
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uTime: { value: number };
    uUnderwaterBlend: { value: number };
    uUnderwaterColor: { value: THREE.Color };
  };
}

/**
 * Creates a Makoto Shinkai / Studio Ghibli style gradient sky dome
 * with stepped anime horizon clouds and twinkling night stars.
 */
export function createAnimeSkyDome(): AnimeSkyHandle {
  const skyGeo = new THREE.SphereGeometry(280, 32, 24);
  const uniforms = {
    uZenithColor: { value: new THREE.Color('#1659c7') },
    uMidColor: { value: new THREE.Color('#4fc3ff') },
    uHorizonColor: { value: new THREE.Color('#c8f7ff') },
    uSunDir: { value: new THREE.Vector3(0.45, 0.75, 0.35).normalize() },
    uTime: { value: 0 },
    uUnderwaterBlend: { value: 0 },
    uUnderwaterColor: { value: new THREE.Color('#04243a') },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uUnderwaterBlend;
      uniform vec3 uUnderwaterColor;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenithColor, smoothstep(0.28, 0.85, h));

        // Stepped Makoto Shinkai horizon clouds
        float cloudBand = smoothstep(0.02, 0.09, h) * (1.0 - smoothstep(0.16, 0.30, h));
        float angle = atan(dir.z, dir.x);
        float cloudWave = sin(angle * 7.0 + uTime * 0.06) * 0.5 + sin(angle * 15.0 - uTime * 0.09) * 0.3 + 0.5;
        float steppedCloud = smoothstep(0.48, 0.56, cloudWave * cloudBand);
        vec3 cloudCol = mix(uHorizonColor, vec3(1.0, 0.98, 0.95), 0.75);
        col = mix(col, cloudCol, steppedCloud * 0.65);

        // Twinkling stars when sun dips low
        float nightFactor = smoothstep(0.25, -0.05, uSunDir.y);
        if (nightFactor > 0.01 && h > 0.12) {
          vec2 starUv = floor(dir.xz / (h + 0.35) * 90.0);
          float starRnd = hash21(starUv);
          if (starRnd > 0.985) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 3.0 + starRnd * 100.0);
            col += vec3(0.9, 0.95, 1.0) * nightFactor * twinkle * 0.9;
          }
        }

        // Anime sun disc + soft halo
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.96, 0.82) * pow(sunAmt, 16.0) * 0.35 * smoothstep(-0.1, 0.2, uSunDir.y);
        col = mix(col, vec3(1.0, 0.99, 0.9), smoothstep(0.996, 0.999, sunAmt));

        // Underwater water-column tint so the submerged horizon blends smoothly with scene fog
        if (uUnderwaterBlend > 0.001) {
          float horizonMask = 1.0 - smoothstep(0.05, 0.55, h);
          col = mix(col, uUnderwaterColor, clamp(uUnderwaterBlend, 0.0, 1.0) * mix(0.55, 0.96, horizonMask));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  return { mesh: new THREE.Mesh(skyGeo, skyMat), uniforms };
}
