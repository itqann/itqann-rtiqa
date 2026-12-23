import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface TrafficSignalHandle {
  axis: 'x' | 'z';
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface AnimatedWaterfallHandle {
  waterMat: THREE.MeshStandardMaterial;
  mistPoints: THREE.Points;
}

export interface AnimatedDoorHandle {
  hingeX: number;
  hingeZ: number;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  openT: number;
}

/**
 * Generates an organic multi-ridge displaced mountain using smooth trigonometric
 * elevation sculpting and vertex-colored rock/moss/snowline strata.
 */
export function buildSculptedMountain(
  radius: number,
  height: number,
  seed: number,
): THREE.Mesh {
  const segR = 26;
  const segH = 12;
  const geo = new THREE.ConeGeometry(radius, height, segR, segH);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const normH = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1);

    // Sculpt broader organic multi-ridge slopes & softer summits
    const ang = Math.atan2(z, x);
    const ridge1 = Math.sin(ang * 3.0 + seed * 1.7) * 0.18;
    const ridge2 = Math.cos(ang * 5.0 - seed * 2.3) * 0.11;
    const ridge3 = Math.sin(ang * 2.0 + normH * 3.0 + seed) * 0.08;
    const strata = Math.sin(normH * 8.0 + seed) * 0.04;
    const shoulder = Math.pow(1 - normH, 0.72) * 0.16;
    const radialScale = 1 + shoulder + (ridge1 + ridge2 + ridge3 + strata) * (1 - normH * 0.48);

    x *= radialScale;
    z *= radialScale;
    // Slight summit offset so mountains never look like sharp symmetric pyramids
    x += normH * normH * Math.sin(seed * 3.1) * radius * 0.16;
    z += normH * normH * Math.cos(seed * 2.4) * radius * 0.13;
    // Gently broaden/round off peak so silhouette feels like eroded natural peaks
    if (normH > 0.78) {
      y -= (normH - 0.78) * height * 0.42;
    }

    pos.setXYZ(i, x, y, z);

    // Elevation vertex color gradient: foothill olive -> weathered slate rock -> muted misty cap
    const snowNoise = Math.sin(ang * 4.0 + seed) * 0.08;
    if (normH + snowNoise > 0.74) {
      col.setHex(0xcbd5e1).lerp(new THREE.Color(0xe2e8f0), Math.min(1, (normH - 0.74) * 3.2));
    } else if (normH > 0.34) {
      col.setHex(0x52636d).lerp(new THREE.Color(0x748591), (normH - 0.34) / 0.4);
    } else {
      col.setHex(0x3f5d47).lerp(new THREE.Color(0x52636d), normH / 0.34);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.03,
    flatShading: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWaterfallAndCliff(textures: ProceduralTextureSet): {
  group: THREE.Group;
  handle: AnimatedWaterfallHandle;
} {
  const group = new THREE.Group();
  // Positioned along the northern riverbank edge (-46, 0, -96) cascading into a crystal plunge pool
  group.position.set(-46, 0, -76);

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x5c6970,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.9,
  });

  // Stepped natural rock cliff face
  const cliffLeft = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 1), rockMat);
  cliffLeft.scale.set(1.2, 1.5, 0.9);
  cliffLeft.position.set(-8.5, 8, -4.5);
  cliffLeft.castShadow = true;
  cliffLeft.receiveShadow = true;
  const cliffRight = cliffLeft.clone();
  cliffRight.position.set(8.5, 7.2, -4.2);
  const cliffBack = new THREE.Mesh(new THREE.DodecahedronGeometry(11.5, 1), rockMat);
  cliffBack.scale.set(1.6, 1.55, 0.95);
  cliffBack.position.set(0, 8.8, -8.5);
  group.add(cliffLeft, cliffRight, cliffBack);

  // Flowing water sheet pouring down
  const fallTex = textures.waterMap.clone();
  fallTex.needsUpdate = true;
  fallTex.wrapS = THREE.RepeatWrapping;
  fallTex.wrapT = THREE.RepeatWrapping;
  fallTex.repeat.set(1.5, 2.5);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    map: fallTex,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.28,
    transparent: true,
    opacity: 0.86,
    roughness: 0.14,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const waterSheet = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 15.5, 4, 8), waterMat);
  waterSheet.position.set(0, 7.4, -2.0);
  waterSheet.rotation.x = -0.14;
  group.add(waterSheet);

  // Plunge pool rim + turquoise basin
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(8.2, 8.8, 0.2, 24),
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.12,
      metalness: 0.45,
      transparent: true,
      opacity: 0.9,
    }),
  );
  pool.position.set(0, 0.11, 2.5);
  group.add(pool);

  // Animated splash mist particles at base of waterfall
  const count = 80;
  const posArr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    posArr[i * 3] = (Math.random() - 0.5) * 7.8;
    posArr[i * 3 + 1] = 0.2 + Math.random() * 2.2;
    posArr[i * 3 + 2] = -0.5 + (Math.random() - 0.5) * 3.8;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const mistPoints = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.48, transparent: true, opacity: 0.65, depthWrite: false }),
  );
  group.add(mistPoints);

  return { group, handle: { waterMat, mistPoints } };
}

export function buildRoadTunnelPortal(x: number, z: number, facingEast: boolean): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = facingEast ? Math.PI / 2 : -Math.PI / 2;

  const concMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.35 });
  const warnMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.85 });

  // Outer retaining frame & dark arched bore
  for (const sx of [-5.2, 5.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 6.2, 3.2), concMat);
    pillar.position.set(sx, 3.1, 0);
    pillar.castShadow = true;
    g.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(12.6, 2.0, 3.4), concMat);
  lintel.position.set(0, 6.2, 0);
  lintel.castShadow = true;
  g.add(lintel);

  const archRing = new THREE.Mesh(
    new THREE.TorusGeometry(4.3, 0.45, 8, 22, Math.PI),
    trimMat,
  );
  archRing.position.set(0, 2.2, 1.5);
  g.add(archRing);

  // Dark deep tunnel interior plane so road vanishes convincingly into the hillside
  const bore = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 20, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x05090d }),
  );
  bore.position.set(0, 2.2, 1.1);
  g.add(bore);
  const boreFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 2.3),
    new THREE.MeshBasicMaterial({ color: 0x05090d }),
  );
  boreFloor.position.set(0, 1.15, 1.1);
  g.add(boreFloor);

  for (const lx of [-3.6, 0, 3.6]) {
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.25), warnMat);
    beacon.position.set(lx, 6.1, 1.75);
    g.add(beacon);
  }

  // Earthy mound enveloping the tunnel portal
  const mound = new THREE.Mesh(
    new THREE.DodecahedronGeometry(9.0, 1),
    new THREE.MeshStandardMaterial({ color: 0x4b634b, roughness: 0.94 }),
  );
  mound.scale.set(1.4, 0.95, 0.95);
  mound.position.set(0, 5.2, -5.8);
  g.add(mound);

  return g;
}

export function buildTrafficLightGantry(
  x: number,
  z: number,
  axis: 'x' | 'z',
): { group: THREE.Group; handle: TrafficSignalHandle } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = axis === 'x' ? Math.PI / 2 : 0;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.8 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.6, 8), poleMat);
  pole.position.set(0, 2.8, 0);
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat);
  arm.position.set(1.3, 5.2, 0);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.28, 0.38), poleMat);
  housing.position.set(2.45, 4.95, 0);
  g.add(pole, arm, housing);

  const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.2, roughness: 0.2 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.05, roughness: 0.2 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.05, roughness: 0.2 });

  const lampGeo = new THREE.SphereGeometry(0.13, 10, 8);
  const red = new THREE.Mesh(lampGeo, redMat);
  red.position.set(2.45, 5.34, 0.16);
  const amber = new THREE.Mesh(lampGeo, amberMat);
  amber.position.set(2.45, 4.95, 0.16);
  const green = new THREE.Mesh(lampGeo, greenMat);
  green.position.set(2.45, 4.56, 0.16);
  g.add(red, amber, green);

  return { group: g, handle: { axis, redMat, amberMat, greenMat } };
}

export function buildSchoolBusGroup(
  wheelGeo: THREE.BufferGeometry,
  rimGeo: THREE.BufferGeometry,
  wheelMat: THREE.Material,
  rimMat: THREE.Material,
  glassMat: THREE.Material,
  headlightMat: THREE.Material,
  tailMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const busYellow = new THREE.MeshStandardMaterial({ color: 0xf5b700, roughness: 0.28, metalness: 0.22 });
  const blackTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.35 });
  const whiteRoof = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 });
  const stopRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.4 });
  const amberFlash = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.7 });

  // Main coach cabin
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.36, 2.05, 6.8), busYellow);
  body.position.set(0, 1.52, -0.35);
  body.castShadow = true;
  g.add(body);

  // Rounded white thermal roof + escape hatches
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.24, 6.6), whiteRoof);
  roof.position.set(0, 2.64, -0.35);
  g.add(roof);
  for (const hz of [-2.0, 1.2]) {
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.65), blackTrim);
    hatch.position.set(0, 2.8, hz);
    g.add(hatch);
  }

  // Classic front engine nose hood & heavy black steel bumpers
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.35), busYellow);
  hood.position.set(0, 1.06, 3.55);
  hood.castShadow = true;
  g.add(hood);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.56, 0.12), blackTrim);
  grille.position.set(0, 1.06, 4.24);
  g.add(grille);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 0.26), blackTrim);
  bumperF.position.set(0, 0.58, 4.22);
  const bumperR = bumperF.clone();
  bumperR.position.z = -3.82;
  g.add(bumperF, bumperR);

  // Windshield & continuous side black belt stripes + windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.85, 0.14), glassMat);
  windshield.position.set(0, 2.02, 3.06);
  windshield.rotation.x = -0.14;
  g.add(windshield);
  for (const sx of [-1.2, 1.2]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 6.72), blackTrim);
    stripe.position.set(sx, 1.18, -0.35);
    g.add(stripe);
    for (let wz = -2.8; wz <= 2.2; wz += 1.22) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.92), glassMat);
      win.position.set(sx, 1.98, wz);
      g.add(win);
    }
  }

  // Iconic Stop Sign Arm (left side) + Amber roof flashers + Head/Tail lights
  const stopArm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 8), stopRed);
  stopArm.rotation.z = Math.PI / 2;
  stopArm.position.set(-1.32, 1.5, 2.4);
  g.add(stopArm);

  for (const sx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), headlightMat);
    hl.position.set(sx, 0.92, 4.26);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), tailMat);
    tl.position.set(sx, 0.98, -3.78);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.14), amberFlash);
    fl.position.set(sx, 2.52, 3.12);
    g.add(hl, tl, fl);
  }

  // Heavy-duty dual-axle wheels
  for (const sx of [-1.18, 1.18]) {
    for (const sz of [-2.05, 2.85]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.scale.set(1.18, 1.15, 1.18);
      w.position.set(sx, 0.47, sz);
      g.add(w);
      const rm = new THREE.Mesh(rimGeo, rimMat);
      rm.rotation.z = Math.PI / 2;
      rm.scale.set(1.18, 1.2, 1.18);
      rm.position.set(sx, 0.47, sz);
      g.add(rm);
    }
  }

  return g;
}

export function buildJetAirplane(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.42 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.25, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.08, metalness: 0.9 });

  const fuselage = new THREE.Mesh(new THREE.CapsuleGeometry(0.92, 8.8, 10, 18), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  g.add(fuselage);

  // Snug fitted fuselage livery bands (eliminates flattened ribbon seam)
  for (const bz of [-2.4, 2.2]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.935, 0.935, 0.82, 20, 1, true), tealMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0, bz);
    g.add(band);
  }
  const dorsalFairing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 5.2), tealMat);
  dorsalFairing.position.set(0, 0.9, -1.6);
  g.add(dorsalFairing);

  // Cockpit visor glass
  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 1.45), glassMat);
  cockpit.position.set(0, 0.42, 4.15);
  cockpit.rotation.x = 0.28;
  g.add(cockpit);

  // Swept main wings + turbofan nacelles + nav beacons
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, 2.0), bodyMat);
    wing.position.set(sx * 3.1, -0.16, -0.3);
    wing.rotation.y = sx * -0.26;
    wing.castShadow = true;
    g.add(wing);

    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 1.85, 14), darkMat);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(sx * 2.55, -0.58, 0.35);
    g.add(eng);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 1.05), bodyMat);
    hStab.position.set(sx * 1.4, 0.15, -4.45);
    hStab.rotation.y = sx * -0.25;
    g.add(hStab);

    // Wingtip navigation light (Red port / Green starboard)
    const nav = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: sx < 0 ? 0xef4444 : 0x22c55e }),
    );
    nav.position.set(sx * 5.9, -0.12, -1.05);
    g.add(nav);
  }

  // Tall teal tail fin
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 2.1), tealMat);
  tail.position.set(0, 1.45, -4.15);
  tail.rotation.x = -0.32;
  g.add(tail);

  return g;
}

export function buildAcademySportsCourt(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  // Positioned cleanly in the open courtyard east of the avenue, north of the river
  g.position.set(37, 0.06, 0.5);

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(14.5, 0.12, 8.0),
    new THREE.MeshStandardMaterial({
      map: textures.courtMap,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  slab.receiveShadow = true;
  g.add(slab);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
  const boardMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.55, roughness: 0.35 });

  for (const sx of [-1, 1]) {
    const px = sx * 6.85;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.6, 8), poleMat);
    pole.position.set(px, 1.8, 0);
    pole.castShadow = true;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 1.65), boardMat);
    board.position.set(px - sx * 0.45, 3.35, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 14), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(px - sx * 0.72, 3.05, 0);
    g.add(pole, board, rim);
  }

  return g;
}

export function buildCoastalBeachCove(textures?: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  // Open sandy north riverbank clearing (clear of river Z=8.8..19.2 and north road Z=-17.2)
  g.position.set(-44, 0.05, 5.2);

  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xebd7a7,
    map: textures?.sandMap,
    roughness: 0.94,
  });
  const beachPatch = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11.2, 0.12, 24), sandMat);
  beachPatch.scale.set(1.25, 1, 0.42);
  beachPatch.receiveShadow = true;
  g.add(beachPatch);

  const colors = [0x0ea5e9, 0xf59e0b, 0x10b981, 0xe11d48];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.6, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.8 });

  for (let i = 0; i < 4; i++) {
    const ux = (i - 1.5) * 4.4;
    const uz = (i % 2) * 1.1 - 0.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.3, 6), poleMat);
    pole.position.set(ux, 1.15, uz);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.7 }),
    );
    canopy.position.set(ux, 2.35, uz);
    canopy.castShadow = true;
    const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 1.85), woodMat);
    lounger.position.set(ux + 1.05, 0.2, uz + 0.5);
    lounger.rotation.y = 0.18;
    g.add(pole, canopy, lounger);
  }
  return g;
}
