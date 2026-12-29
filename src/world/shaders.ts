import * as THREE from 'three';

/**
 * Procedural GLSL Rayleigh/Mie-inspired Atmospheric Sky Dome.
 * Dynamically blends dawn, noon, sunset, night, rain, and fog horizons
 * with a glowing sun disk, soft horizon scatter, and drifting cloud bands.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x1f629c) },
      uHorizonColor: { value: new THREE.Color(0x9bd0eb) },
      uGroundColor: { value: new THREE.Color(0x28434a) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4d2) },
      uTime: { value: 0 },
      uCloudAmount: { value: 0.42 },
      uNightFactor: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uCloudAmount;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -1.0, 1.0);

        // Smooth Rayleigh sky gradient with warm horizon atmospheric scatter
        float upT = pow(max(h, 0.0), 0.48);
        vec3 sky = mix(uHorizonColor, uTopColor, upT);
        float horizonBand = exp(-abs(h) * 8.5);
        sky = mix(sky, mix(uHorizonColor, uSunColor, 0.35), horizonBand * 0.34 * (1.0 - uNightFactor * 0.6));
        if (h < 0.0) {
          sky = mix(uHorizonColor, uGroundColor, clamp(-h * 3.0, 0.0, 1.0));
        }

        // Subtle crisp starfield at night (zero extra geometry draw calls)
        if (uNightFactor > 0.08 && h > 0.04) {
          vec2 starUv = floor(dir.xz / (h + 0.25) * 140.0);
          float s = hash(starUv);
          if (s > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + s * 220.0);
            sky += vec3(0.85, 0.92, 1.0) * twinkle * uNightFactor * smoothstep(0.04, 0.25, h) * 0.9;
          }
        }

        // Mie solar scattering & crisp glowing sun disk
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 9.0) * 0.46 * (1.0 - uNightFactor * 0.85);
        float innerHalo = pow(sunDot, 48.0) * 0.55 * (1.0 - uNightFactor);
        float disk = smoothstep(0.9968, 0.9991, sunDot) * 1.55 * (1.0 - uNightFactor);
        sky += uSunColor * (halo + innerHalo + disk);

        // Dual-layer procedural clouds (soft low cumulus + delicate high cirrus streaks)
        if (h > 0.025 && uCloudAmount > 0.02) {
          vec2 uv1 = dir.xz / (h + 0.16) * 1.55 + vec2(uTime * 0.014, uTime * 0.008);
          float c1 = fbm(uv1);
          float cloudMask1 = smoothstep(1.0 - uCloudAmount, 1.0 - uCloudAmount + 0.26, c1);
          float horizonFade = smoothstep(0.025, 0.22, h);

          // Silver-lining sun warmth on cloud tops
          float sunEdge = pow(sunDot, 3.0) * 0.42;
          vec3 cloudLit = mix(vec3(0.97, 0.985, 1.0), uSunColor, sunEdge);
          vec3 cloudShade = mix(vec3(0.76, 0.84, 0.92), uHorizonColor, 0.28);
          vec3 cloudBase = mix(cloudShade, cloudLit, smoothstep(0.35, 0.82, c1));
          cloudBase = mix(cloudBase, vec3(0.14, 0.2, 0.3), uNightFactor * 0.88);
          sky = mix(sky, cloudBase, cloudMask1 * horizonFade * 0.68);

          // Delicate drifting high cirrus layer
          vec2 uv2 = dir.xz / (h + 0.32) * 3.1 + vec2(-uTime * 0.009, uTime * 0.005);
          float c2 = fbm(uv2);
          float cirrus = smoothstep(0.62, 0.88, c2) * horizonFade * (1.0 - uNightFactor * 0.65);
          sky = mix(sky, mix(vec3(0.98, 0.99, 1.0), uSunColor, 0.22), cirrus * 0.22);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

/**
 * Animated GLSL River & Ocean Water Shader.
 * Features dual-layer animated wave normals, Fresnel sky reflections,
 * dynamic sun specular sparkle, depth gradient, and crisp shoreline foam.
 */
export function createWaterShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x28b6cf) },
      uDeepColor: { value: new THREE.Color(0x0b5778) },
      uSkyColor: { value: new THREE.Color(0x8ec3df) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1c4) },
      uWaveScale: { value: 1.0 },
      uOpacity: { value: 0.93 },
      uHalfWidth: { value: 8.5 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveScale;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        float w1 = sin(wp.x * 0.24 + uTime * 1.45) * 0.08;
        float w2 = cos(wp.z * 0.36 - uTime * 1.2) * 0.06;
        pos.z += (w1 + w2) * uWaveScale;
        vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uOpacity;
      uniform float uHalfWidth;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float wave(vec2 p) {
        float w = 0.0;
        w += sin(p.x * 0.75 + uTime * 1.35 + cos(p.y * 0.65 - uTime * 0.8)) * 0.5;
        w += cos(p.x * 1.45 - uTime * 1.8 + sin(p.y * 1.2 + uTime * 1.1)) * 0.28;
        w += sin((p.x + p.y) * 2.1 + uTime * 2.2) * 0.14;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.42;
        float e = 0.08;
        float hL = wave(p - vec2(e, 0.0));
        float hR = wave(p + vec2(e, 0.0));
        float hD = wave(p - vec2(0.0, e));
        float hU = wave(p + vec2(0.0, e));
        vec3 n = normalize(vec3(hL - hR, 0.85, hD - hU));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);

        // Edge proximity for shallow turquoise gradient & animated subsurface caustics
        float edgeDist = min(vUv.y, 1.0 - vUv.y);
        float shallowMask = 1.0 - smoothstep(0.0, 0.28, edgeDist);
        vec3 waterCol = mix(uDeepColor, uShallowColor, shallowMask * 0.82 + 0.16);
        float caustic = sin(p.x * 4.2 + uTime * 1.1) * cos(p.y * 4.6 - uTime * 0.95);
        float causticBand = smoothstep(0.55, 0.95, caustic) * (shallowMask * 0.85 + 0.15);
        waterCol += vec3(0.18, 0.44, 0.52) * causticBand * 0.28;

        // Sky Fresnel reflection
        waterCol = mix(waterCol, uSkyColor, clamp(fresnel * 0.78, 0.1, 0.82));

        // Dual-lobe crisp sun specular sparkle (broad sheen + sharp glints)
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float ndh = max(dot(n, halfVec), 0.0);
        float specSharp = pow(ndh, 130.0) * 1.35;
        float specSoft = pow(ndh, 24.0) * 0.24;
        waterCol += uSunColor * (specSharp + specSoft);

        // Multi-band animated shoreline foam
        float foamNoise = wave(p * 2.4 + vec2(uTime * 0.22, 0.0));
        float foamOuter = smoothstep(0.125, 0.018, edgeDist + foamNoise * 0.028);
        float foamCrest = smoothstep(0.76, 0.92, foamNoise) * (1.0 - shallowMask) * 0.18;
        waterCol = mix(waterCol, vec3(0.93, 0.985, 1.0), clamp(foamOuter * 0.72 + foamCrest, 0.0, 0.82));

        gl_FragColor = vec4(waterCol, uOpacity);
      }
    `,
  });
}
