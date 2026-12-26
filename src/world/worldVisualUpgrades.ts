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
  // Positioned along the northern foothills (-46, 0, -92) north of the perimeter beltway
  group.position.set(-46, 0, -92);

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
  const busYellow = new THREE.MeshStandardMaterial({ color: 0xf4b400, roughness: 0.28, metalness: 0.22 });
  const busDeepYellow = new THREE.MeshStandardMaterial({ color: 0xd99600, roughness: 0.42, metalness: 0.16 });
  const blackTrim = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.85 });
  const whiteRoof = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.08 });
  const stopRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.1 });
  const amberFlash = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.65 });

  // Lower skirt chassis + main coach cabin (three-scale silhouette)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.38, 7.6), blackTrim);
  chassis.position.set(0, 0.62, 0.1);
  chassis.castShadow = true;
  g.add(chassis);

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.88, 6.72), busYellow);
  body.position.set(0, 1.56, -0.35);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Sleek low-profile stepped white thermal roof + escape hatches (flush along cabin top)
  const roofBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 6.58), whiteRoof);
  roofBase.position.set(0, 2.57, -0.35);
  const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 6.36), whiteRoof);
  roofCrown.position.set(0, 2.68, -0.35);
  g.add(roofBase, roofCrown);
  for (const hz of [-2.1, 1.25]) {
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.66), blackTrim);
    hatch.position.set(0, 2.77, hz);
    g.add(hatch);
  }
  const destHeader = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.26, 0.16), blackTrim);
  destHeader.position.set(0, 2.46, 3.01);
  g.add(destHeader);

  // Front sculpted engine nose hood, chrome grille slats & heavy bumpers
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.96, 1.38), busYellow);
  hood.position.set(0, 1.08, 3.55);
  hood.castShadow = true;
  g.add(hood);
  const hoodCap = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 1.24), busDeepYellow);
  hoodCap.position.set(0, 1.58, 3.52);
  hoodCap.rotation.x = 0.08;
  g.add(hoodCap);

  const grilleBacking = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 0.1), blackTrim);
  grilleBacking.position.set(0, 1.04, 4.24);
  g.add(grilleBacking);
  for (let i = -2; i <= 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.045, 0.06), chromeMat);
    slat.position.set(0, 1.04 + i * 0.095, 4.29);
    g.add(slat);
  }
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.26, 0.28), blackTrim);
  bumperF.position.set(0, 0.56, 4.26);
  const bumperR = bumperF.clone();
  bumperR.position.z = -3.82;
  g.add(bumperF, bumperR);

  // Recessed dark windshield with center divider + wiper blades
  const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.94, 0.16), blackTrim);
  wsFrame.position.set(0, 2.02, 3.01);
  wsFrame.rotation.x = -0.14;
  g.add(wsFrame);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.78, 0.12), glassMat);
  windshield.position.set(0, 2.02, 3.06);
  windshield.rotation.x = -0.14;
  g.add(windshield);
  const wsDivider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.14), blackTrim);
  wsDivider.position.set(0, 2.02, 3.07);
  wsDivider.rotation.x = -0.14;
  g.add(wsDivider);

  // Side rub-rails, framed passenger windows & convex wing mirrors
  for (const sx of [-1.2, 1.2]) {
    const railLow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 6.72), blackTrim);
    railLow.position.set(sx, 1.12, -0.35);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 6.72), blackTrim);
    railMid.position.set(sx, 1.5, -0.35);
    g.add(railLow, railMid);

    // Mirror bracket & housing
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), blackTrim);
    arm.position.set(sx + (sx > 0 ? 0.14 : -0.14), 1.98, 2.95);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.18), blackTrim);
    mirror.position.set(sx + (sx > 0 ? 0.3 : -0.3), 1.98, 2.95);
    g.add(arm, mirror);

    for (let wz = -2.85; wz <= 2.05; wz += 1.22) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 1.02), blackTrim);
      frame.position.set(sx, 1.98, wz);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.64, 0.88), glassMat);
      win.position.set(sx, 1.98, wz);
      g.add(frame, win);
    }
  }

  // Boarding door frame on right curb side
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.62, 0.82), blackTrim);
  door.position.set(1.2, 1.38, 2.65);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.56), glassMat);
  doorGlass.position.set(1.2, 1.84, 2.65);
  g.add(door, doorGlass);

  // Articulated hinged Stop Sign Arm with metallic pole + crisp white octagon border
  const stopPivot = new THREE.Group();
  stopPivot.position.set(-1.22, 1.56, 2.38);
  const stopPole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.06), chromeMat);
  stopPole.position.set(-0.1, 0, 0);
  const stopBorder = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.045, 8), whiteRoof);
  stopBorder.rotation.z = Math.PI / 2;
  stopBorder.position.set(-0.22, 0, 0);
  const stopOct = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.055, 8), stopRed);
  stopOct.rotation.z = Math.PI / 2;
  stopOct.position.set(-0.22, 0, 0);
  stopPivot.add(stopPole, stopBorder, stopOct);
  g.add(stopPivot);

  // Headlights, recessed bezels, amber roof clearance flashers & tail lamps
  for (const sx of [-0.72, 0.72]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.1), chromeMat);
    bezel.position.set(sx, 0.94, 4.24);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.12), headlightMat);
    hl.position.set(sx, 0.94, 4.27);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.12), tailMat);
    tl.position.set(sx, 1.0, -3.76);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.14), amberFlash);
    fl.position.set(sx, 2.48, 3.06);
    g.add(bezel, hl, tl, fl);
  }

  // Rear exhaust tailpipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.65, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(-0.82, 0.42, -3.86);
  g.add(exhaust);

  // Wheel fenders & heavy-duty dual-axle wheels
  for (const sx of [-1.18, 1.18]) {
    for (const sz of [-2.05, 2.85]) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 1.18), blackTrim);
      arch.position.set(sx, 0.95, sz);
      g.add(arch);
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.scale.set(1.18, 1.16, 1.18);
      w.position.set(sx, 0.47, sz);
      g.add(w);
      const rm = new THREE.Mesh(rimGeo, rimMat);
      rm.rotation.z = Math.PI / 2;
      rm.scale.set(1.18, 1.22, 1.18);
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

export function buildTransitBusShelter(accentHex = 0xf59e0b): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
  const roofMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.38, metalness: 0.2 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.5,
    roughness: 0.15,
  });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.72 });

  // Base platform
  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 1.8), metalMat);
  pad.position.y = 0.07;
  pad.receiveShadow = true;
  g.add(pad);

  // Two vertical pillars + cantilevered awning roof + glass back screen
  for (const sx of [-1.8, 1.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 8), metalMat);
    col.position.set(sx, 1.25, -0.65);
    col.castShadow = true;
    g.add(col);
  }
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.9, 0.08), glassMat);
  backGlass.position.set(0, 1.35, -0.65);
  g.add(backGlass);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.16, 1.75), roofMat);
  roof.position.set(0, 2.55, 0);
  roof.castShadow = true;
  g.add(roof);

  // Wooden passenger waiting bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.55), benchMat);
  bench.position.set(0, 0.52, -0.18);
  g.add(bench);

  // Bus Stop Beacon Post
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.9, 8), metalMat);
  signPost.position.set(2.45, 1.45, 0.4);
  const signHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.65, 0.1),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.35 }),
  );
  signHead.position.set(2.45, 2.75, 0.4);
  g.add(signPost, signHead);

  return g;
}

export function buildTrainStationPlatform(accentHex = 0x0ea5e9): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.3 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.4 });
  const yellowTrim = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.46,
    roughness: 0.1,
    clearcoat: 0.9,
  });

  // Raised concrete boarding platform + yellow safety edge strip
  const deck = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.45, 4.0), stoneMat);
  deck.position.y = 0.22;
  deck.receiveShadow = true;
  const safety = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.06, 0.28), yellowTrim);
  safety.position.set(0, 0.46, -1.82);
  g.add(deck, safety);

  // Arched canopy trusses + glass roof
  for (const sx of [-4.6, 0, 4.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 10), darkMetal);
    col.position.set(sx, 2.0, 0.95);
    col.castShadow = true;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 3.6), accentMat);
    beam.position.set(sx, 3.85, -0.25);
    g.add(col, beam);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.12, 3.6), glassMat);
  canopy.position.set(0, 3.96, -0.25);
  g.add(canopy);

  // Timetable screen & bench
  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.1, 0.3), darkMetal);
  kiosk.position.set(-3.2, 1.45, 1.15);
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.1, 0.08),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.7 }),
  );
  screen.position.set(-3.2, 1.75, 0.98);
  const bench = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.16, 0.65),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 }),
  );
  bench.position.set(1.8, 0.85, 0.85);
  g.add(kiosk, screen, bench);

  return g;
}

export function buildMathValleyAqueduct(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xdccfb8,
    map: textures.stoneMap,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.75, roughness: 0.28 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.45 });

  // 4 stately Roman/Sabaean geometric piers + arches + top water channel
  for (let i = 0; i < 4; i++) {
    const px = (i - 1.5) * 5.2;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.2, 1.8), stoneMat);
    pier.position.set(px, 3.6, 0);
    pier.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.35, 2.05), brassMat);
    cap.position.set(px, 7.25, 0);
    g.add(pier, cap);
    if (i < 3) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.42, 8, 18, Math.PI),
        stoneMat,
      );
      arch.position.set(px + 2.6, 4.6, 0);
      g.add(arch);
    }
  }

  const channel = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.85, 2.1), stoneMat);
  channel.position.set(0, 7.85, 0);
  channel.castShadow = true;
  const waterTop = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.12, 1.4), waterMat);
  waterTop.position.set(0, 8.3, 0);
  g.add(channel, waterTop);

  return g;
}

export function buildEcoFarmWindmill(textures: ProceduralTextureSet): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, map: textures.woodMap, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.15 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.55, 7.2, 8), stoneMat);
  base.position.y = 3.6;
  base.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.5, 8), woodMat);
  cap.position.y = 7.9;
  group.add(base, cap);

  const rotor = new THREE.Group();
  rotor.position.set(0, 6.7, 1.05);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.3, 0.1), woodMat);
    spar.position.y = 1.65;
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.5, 0.05), bladeMat);
    sail.position.set(0.32, 1.85, 0.02);
    arm.add(spar, sail);
    rotor.add(arm);
  }
  group.add(rotor);

  return { group, rotor };
}

export function buildMedicalCrossBeacon(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const v = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.65, 0.22), mat);
  const h = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 0.22), mat);
  g.add(v, h);
  return g;
}

export function buildRegionArchGate(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const colMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55, metalness: 0.2 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.28,
    roughness: 0.3,
    metalness: 0.5,
  });

  for (const sx of [-4.5, 4.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 5.2, 10), colMat);
    col.position.set(sx, 2.6, 0);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 1.1), trimMat);
    cap.position.set(sx, 5.3, 0);
    g.add(col, cap);
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.3, 8, 22, Math.PI), trimMat);
  arch.position.set(0, 5.2, 0);
  g.add(arch);
  return g;
}

/**
 * Multi-part precision optical mirror bench with brass protractor dial,
 * beveled reflective mirror housing, collimated amber laser diode emitter,
 * and receiver sensor post.
 */
export function buildPrecisionMirrorBench(
  steelMat: THREE.Material,
  copperMat: THREE.Material,
  mirrorGlassMat: THREE.Material,
  indicatorMat: THREE.Material,
): {
  pivot: THREE.Group;
  beamOutPivot: THREE.Group;
  beamOut: THREE.Mesh;
  extras: THREE.Object3D[];
} {
  const extras: THREE.Object3D[] = [];
  const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 10, 32), copperMat);
  brassRing.rotation.x = Math.PI / 2;
  brassRing.position.set(0, 0.52, 0);
  extras.push(brassRing);

  // Articulated brass & steel mirror housing
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.42, 0);
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.9, 12), copperMat);
  yoke.position.set(0, -0.46, 0);
  const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.28, 0.16), steelMat);
  frameOuter.castShadow = true;
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.09, 0.2), copperMat);
  trimTop.position.set(0, 0.65, 0);
  const trimBot = trimTop.clone();
  trimBot.position.set(0, -0.65, 0);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.08, 0.19), mirrorGlassMat);
  pivot.add(yoke, frameOuter, trimTop, trimBot, glass);

  // Collimated Laser Emitter Tower (left)
  const emitterPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.4, 12), steelMat);
  emitterPost.position.set(-1.68, 0.7, 1.45);
  emitterPost.castShadow = true;
  const emitterBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 14), copperMat);
  emitterBody.rotation.x = Math.PI / 2;
  emitterBody.rotation.z = 0.68;
  emitterBody.position.set(-1.68, 1.42, 1.45);
  const emitterTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  emitterTip.position.set(-1.54, 1.42, 1.32);
  extras.push(emitterPost, emitterBody, emitterTip);

  // Incoming collimated warm amber laser beam
  const beamIn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 2.25, 10),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 }),
  );
  beamIn.rotation.x = Math.PI / 2;
  beamIn.rotation.z = -0.78;
  beamIn.position.set(-0.82, 1.42, 0.72);
  extras.push(beamIn);

  // Reflected cyan beam pivot
  const beamOutPivot = new THREE.Group();
  beamOutPivot.position.set(0, 1.42, 0);
  const beamOut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 2.38, 10),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 }),
  );
  beamOut.rotation.x = Math.PI / 2;
  beamOut.rotation.z = 0.78;
  beamOut.position.set(0.86, 0, 0.76);
  beamOutPivot.add(beamOut);

  // Receiver optical dish + sensor post (right)
  const sensorPost = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 1.4, 12), steelMat);
  sensorPost.position.set(1.72, 0.7, 1.5);
  sensorPost.castShadow = true;
  const sensorRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 10, 20), copperMat);
  sensorRim.position.set(1.72, 1.42, 1.5);
  sensorRim.rotation.y = -0.72;
  const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), indicatorMat);
  sensor.position.set(1.72, 1.42, 1.5);
  extras.push(sensorPost, sensorRim, sensor);

  return { pivot, beamOutPivot, beamOut, extras };
}


