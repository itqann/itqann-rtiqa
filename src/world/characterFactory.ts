import * as THREE from 'three';
import { BackpackId, BuddySkinId, ExplorerAppearance, OutfitStyleId, ParachuteSkinId, ShoeStyleId } from '../core/catalog';
import { batchStaticMeshesByMaterial } from './staticBatching';
import {
  animateGltfHumanoid,
  applyAppearanceToGltfRig,
  disposeClonedSubtreeSafe,
  HumanoidModelKey,
  HydratedGltfRig,
  instantiateGltfHumanoid,
} from './gltfHydrator';

export interface ExplorerRig {
  root: THREE.Group;
  model: THREE.Group;
  torsoGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  handMount: THREE.Group;
  headGroup: THREE.Group;
  backpackMount: THREE.Group;
  outfitMount: THREE.Group;
  hatMount: THREE.Group;
  eyeMount: THREE.Group;
  leftShoeMount: THREE.Group;
  rightShoeMount: THREE.Group;
  shieldMesh: THREE.Mesh;
  parachuteGroup: THREE.Group;
  revealRing: THREE.Mesh;
  resonanceRing: THREE.Mesh;
  nameSprite?: THREE.Sprite;
  jacketMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  walkPhase: number;
  currentBackpackId: string;
  currentToolId: string;
  currentOutfitStyle: OutfitStyleId;
  currentAppearanceKey: string;
  gltfRig?: HydratedGltfRig;
  gltfHydrating?: boolean;
}

function makeMat(
  color: number | string,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  },
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.62,
    metalness: opts?.metalness ?? 0.08,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
  });
}

function addRoundedBox(
  w: number,
  h: number,
  d: number,
  r: number,
  x: number,
  y: number,
  z: number,
  color: number | string,
  parent: THREE.Object3D,
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number },
): THREE.Mesh {
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - r * 1.4),
    bevelEnabled: true,
    bevelThickness: r * 0.7,
    bevelSize: r * 0.55,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, makeMat(color, opts));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addCyl(
  rt: number,
  rb: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  color: number | string,
  parent: THREE.Object3D,
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number },
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, seg),
    makeMat(color, opts),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addSphere(
  r: number,
  x: number,
  y: number,
  z: number,
  color: number | string,
  parent: THREE.Object3D,
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; transparent?: boolean; opacity?: number },
  segs = 14,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r, segs, Math.max(8, Math.round(segs * 0.75))),
    makeMat(color, opts),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function buildBackpackMesh(backpackId: string): THREE.Group {
  const g = new THREE.Group();
  const id = backpackId as BackpackId;

  // Shared leather/nylon harness strap accents
  const strapColor = 0x1e293b;

  if (id === 'adventurer-pack') {
    addRoundedBox(0.46, 0.62, 0.24, 0.06, 0, 0.04, -0.14, 0x2d6a4f, g, { roughness: 0.78 });
    addRoundedBox(0.48, 0.16, 0.26, 0.05, 0, 0.3, -0.14, 0x40916c, g, { roughness: 0.72 });
    // Rolled canvas bedroll with leather straps
    const mat = addCyl(0.085, 0.085, 0.52, 14, 0, 0.44, -0.14, 0xd8a348, g, { roughness: 0.82 });
    mat.rotation.z = Math.PI / 2;
    addCyl(0.09, 0.09, 0.04, 12, -0.16, 0.44, -0.14, 0x5c3d22, g).rotation.z = Math.PI / 2;
    addCyl(0.09, 0.09, 0.04, 12, 0.16, 0.44, -0.14, 0x5c3d22, g).rotation.z = Math.PI / 2;
    // Contoured side pouches + canteen bottle
    addRoundedBox(0.11, 0.3, 0.17, 0.03, -0.27, -0.05, -0.14, 0x1b4332, g);
    addRoundedBox(0.11, 0.3, 0.17, 0.03, 0.27, -0.05, -0.14, 0x1b4332, g);
    addCyl(0.042, 0.042, 0.2, 10, 0.28, 0.14, -0.14, 0x94a3b8, g, { metalness: 0.75, roughness: 0.25 });
    // Brass buckle leather flap pocket
    addRoundedBox(0.32, 0.19, 0.08, 0.025, 0, -0.11, -0.28, 0xb87d22, g);
    addRoundedBox(0.05, 0.06, 0.03, 0.01, -0.09, 0.22, -0.28, 0xfbbf24, g, { metalness: 0.85, roughness: 0.2 });
    addRoundedBox(0.05, 0.06, 0.03, 0.01, 0.09, 0.22, -0.28, 0xfbbf24, g, { metalness: 0.85, roughness: 0.2 });
  } else if (id === 'scientist-pack') {
    addRoundedBox(0.46, 0.56, 0.23, 0.055, 0, 0.02, -0.13, 0xe2e8f0, g, { roughness: 0.32, metalness: 0.28 });
    addRoundedBox(0.48, 0.09, 0.25, 0.03, 0, 0.27, -0.13, 0x0f172a, g, { roughness: 0.38, metalness: 0.55 });
    // Dual pressurized glass canisters with luminous reagent fluid
    for (const [sx, col, em] of [
      [-0.13, 0x38bdf8, 0x0284c7],
      [0.13, 0x2dd4bf, 0x0d9488],
    ] as const) {
      addCyl(0.072, 0.072, 0.44, 14, sx, 0.04, -0.27, 0xe0f2fe, g, {
        roughness: 0.08,
        metalness: 0.15,
        transparent: true,
        opacity: 0.48,
      });
      addCyl(0.056, 0.056, 0.34, 12, sx, -0.01, -0.27, col, g, {
        roughness: 0.15,
        emissive: em,
        emissiveIntensity: 0.85,
      });
      addCyl(0.076, 0.076, 0.05, 12, sx, 0.26, -0.27, 0x334155, g, { metalness: 0.8 });
      addCyl(0.076, 0.076, 0.05, 12, sx, -0.18, -0.27, 0x334155, g, { metalness: 0.8 });
    }
    // Telemetry probe antenna
    addCyl(0.014, 0.018, 0.32, 8, 0.19, 0.45, -0.13, 0x94a3b8, g, { metalness: 0.85 });
    addSphere(0.036, 0.19, 0.62, -0.13, 0x38bdf8, g, { emissive: 0x38bdf8, emissiveIntensity: 1.0 });
  } else if (id === 'engineer-pack') {
    addRoundedBox(0.52, 0.58, 0.27, 0.05, 0, 0.03, -0.15, 0xd99b26, g, { roughness: 0.38, metalness: 0.35 });
    addRoundedBox(0.54, 0.07, 0.29, 0.02, 0, 0.04, -0.15, 0x1e293b, g, { roughness: 0.45, metalness: 0.65 });
    addRoundedBox(0.54, 0.07, 0.29, 0.02, 0, -0.2, -0.15, 0x1e293b, g, { roughness: 0.45, metalness: 0.65 });
    // Mini diagnostic tool rack & articulated beacon arm
    addCyl(0.022, 0.03, 0.42, 10, -0.2, 0.46, -0.15, 0x64748b, g, { metalness: 0.85 });
    addSphere(0.052, -0.2, 0.68, -0.15, 0xf59e0b, g, { emissive: 0xf59e0b, emissiveIntensity: 1.0 });
    addRoundedBox(0.26, 0.19, 0.09, 0.025, 0.05, 0.12, -0.31, 0x334155, g, { metalness: 0.72 });
    addCyl(0.03, 0.03, 0.16, 8, 0.26, -0.02, -0.19, 0x94a3b8, g, { metalness: 0.9 });
  } else if (id === 'medic-pack') {
    addRoundedBox(0.48, 0.56, 0.24, 0.06, 0, 0.02, -0.14, 0xf1f5f9, g, { roughness: 0.3, metalness: 0.14 });
    addRoundedBox(0.24, 0.075, 0.045, 0.015, 0, 0.06, -0.27, 0x10b981, g, {
      emissive: 0x059669,
      emissiveIntensity: 0.55,
    });
    addRoundedBox(0.075, 0.24, 0.045, 0.015, 0, 0.06, -0.27, 0x10b981, g, {
      emissive: 0x059669,
      emissiveIntensity: 0.55,
    });
    addRoundedBox(0.5, 0.08, 0.14, 0.02, 0, 0.32, -0.14, 0x059669, g, { roughness: 0.42 });
  } else if (id === 'explorer-pack') {
    addRoundedBox(0.48, 0.62, 0.24, 0.06, 0, 0.04, -0.14, 0x5b21b6, g, { roughness: 0.65 });
    addRoundedBox(0.4, 0.22, 0.1, 0.03, 0, -0.11, -0.28, 0x3b0764, g);
    // Brass compass housing with glossy face
    const rim = addCyl(0.12, 0.135, 0.06, 18, 0, 0.14, -0.28, 0xd97706, g, { roughness: 0.2, metalness: 0.88 });
    rim.rotation.x = Math.PI / 2;
    const face = addCyl(0.095, 0.095, 0.07, 16, 0, 0.14, -0.285, 0x0f172a, g, { roughness: 0.1 });
    face.rotation.x = Math.PI / 2;
    addRoundedBox(0.025, 0.11, 0.02, 0.006, 0, 0.14, -0.325, 0xfbbf24, g, { emissive: 0xf59e0b, emissiveIntensity: 0.6 });
    // Rolled leather-tied star chart on top
    const mapRoll = addCyl(0.068, 0.068, 0.48, 14, 0, 0.41, -0.14, 0xfef3c7, g, { roughness: 0.86 });
    mapRoll.rotation.z = Math.PI / 2;
  } else if (id === 'astronaut-pack') {
    addRoundedBox(0.56, 0.64, 0.26, 0.06, 0, 0.05, -0.14, 0xf8fafc, g, { roughness: 0.24, metalness: 0.38 });
    addRoundedBox(0.42, 0.24, 0.08, 0.025, 0, 0.08, -0.29, 0x0f172a, g, { roughness: 0.18, metalness: 0.8 });
    addRoundedBox(0.28, 0.05, 0.04, 0.01, 0, 0.14, -0.33, 0xf59e0b, g, { emissive: 0xf59e0b, emissiveIntensity: 1.0 });
    // Dual rounded O2 pods
    for (const sx of [-0.23, 0.23]) {
      addCyl(0.092, 0.092, 0.52, 16, sx, 0.05, -0.19, 0xe2e8f0, g, { roughness: 0.2, metalness: 0.78 });
      addSphere(0.092, sx, 0.31, -0.19, 0xe2e8f0, g, { roughness: 0.2, metalness: 0.78 }, 12);
      addSphere(0.092, sx, -0.21, -0.19, 0x334155, g, { roughness: 0.3, metalness: 0.8 }, 12);
      addCyl(0.05, 0.072, 0.12, 12, sx * 0.65, -0.32, -0.18, 0x38bdf8, g, { emissive: 0x0ea5e9, emissiveIntensity: 1.2 });
    }
    // Swept aerodynamic stabilizer winglets
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.32, 0.16);
    wingShape.lineTo(0.28, 0.02);
    wingShape.lineTo(0, -0.06);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 });
    const wR = new THREE.Mesh(wingGeo, makeMat(0xf59e0b, { roughness: 0.22, metalness: 0.85 }));
    wR.position.set(0.26, 0.2, -0.18);
    g.add(wR);
    const wL = wR.clone();
    wL.scale.x = -1;
    wL.position.x = -0.26;
    g.add(wL);
  } else {
    // Classic contoured leather-trimmed School Bag
    addRoundedBox(0.45, 0.52, 0.22, 0.06, 0, 0.02, -0.12, 0xc98a2e, g, { roughness: 0.74 });
    addRoundedBox(0.36, 0.2, 0.08, 0.03, 0, -0.1, -0.24, 0xa86f1c, g, { roughness: 0.78 });
    addRoundedBox(0.46, 0.12, 0.24, 0.04, 0, 0.23, -0.12, 0xe0aa4c, g, { roughness: 0.7 });
    // Brass clasp + carry handle
    addRoundedBox(0.08, 0.06, 0.03, 0.01, 0, 0.13, -0.25, 0xfbbf24, g, { metalness: 0.88, roughness: 0.2 });
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.018, 8, 16, Math.PI),
      makeMat(0x6b4210, { roughness: 0.7 }),
    );
    handle.position.set(0, 0.28, -0.12);
    g.add(handle);
  }

  // Subtle side-strap connectors joining pack to torso
  for (const sx of [-0.21, 0.21]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.06), makeMat(strapColor, { roughness: 0.78 }));
    strap.position.set(sx, 0.08, -0.02);
    g.add(strap);
  }

  return g;
}

export function buildHandheldTool(toolId: string): THREE.Group {
  const g = new THREE.Group();
  if (!toolId || toolId === 'pencil' || toolId === 'color-pencils') {
    // Detailed scientific stylus / graphite pencil
    const shaft = addCyl(0.016, 0.016, 0.36, 6, 0, 0.14, 0.04, toolId === 'color-pencils' ? 0xfb7185 : 0xfbbf24, g, { roughness: 0.45 });
    shaft.rotation.x = Math.PI * 0.42;
    const tip = addCyl(0.002, 0.016, 0.07, 6, 0, 0.2, 0.22, 0xfde68a, g, { roughness: 0.6 });
    tip.rotation.x = Math.PI * 0.42;
    addCyl(0.003, 0.007, 0.025, 6, 0, 0.21, 0.26, 0x1e293b, g);
  } else if (toolId === 'book' || toolId === 'notebook' || toolId === 'blueprint') {
    const covColor = toolId === 'book' ? 0x0284c7 : toolId === 'blueprint' ? 0x4338ca : 0x0f766e;
    addRoundedBox(0.24, 0.3, 0.045, 0.008, 0, 0.06, 0.12, covColor, g, { roughness: 0.55 });
    addRoundedBox(0.21, 0.27, 0.032, 0.005, 0.01, 0.06, 0.125, 0xfef9c3, g, { roughness: 0.88 });
  } else if (toolId === 'magnifier') {
    addCyl(0.015, 0.018, 0.24, 8, 0, 0.04, 0.08, 0x78350f, g, { roughness: 0.7 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 10, 20), makeMat(0xf59e0b, { metalness: 0.85, roughness: 0.2 }));
    rim.position.set(0, 0.18, 0.16);
    rim.rotation.x = Math.PI * 0.2;
    g.add(rim);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.095, 16),
      makeMat(0xbae6fd, { transparent: true, opacity: 0.42, roughness: 0.06, metalness: 0.2, side: THREE.DoubleSide }),
    );
    glass.position.copy(rim.position);
    glass.rotation.copy(rim.rotation);
    g.add(glass);
  } else if (toolId === 'tablet' || toolId === 'calculator') {
    addRoundedBox(0.28, 0.21, 0.024, 0.01, 0, 0.08, 0.16, 0x1e293b, g, { metalness: 0.72, roughness: 0.28 });
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.23, 0.16),
      makeMat(0x38bdf8, { emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.1 }),
    );
    scr.position.set(0, 0.08, 0.176);
    g.add(scr);
  } else if (toolId === 'telescope') {
    const body = addCyl(0.042, 0.03, 0.48, 14, 0, 0.12, 0.18, 0xe2e8f0, g, { metalness: 0.65, roughness: 0.25 });
    body.rotation.x = Math.PI * 0.46;
    const lens = addCyl(0.046, 0.046, 0.04, 14, 0, 0.16, 0.41, 0x0ea5e9, g, { emissive: 0x0284c7, emissiveIntensity: 0.7 });
    lens.rotation.x = Math.PI * 0.46;
  } else if (toolId === 'compass') {
    const base = addCyl(0.09, 0.09, 0.03, 16, 0, 0.06, 0.12, 0xd97706, g, { metalness: 0.85, roughness: 0.22 });
    base.rotation.x = 0.25;
    addSphere(0.03, 0, 0.09, 0.12, 0x38bdf8, g, { emissive: 0x0284c7, emissiveIntensity: 0.9 });
  } else {
    // Sleek holographic field scanner stylus
    const rod = addCyl(0.022, 0.026, 0.34, 10, 0, 0.1, 0.1, 0x334155, g, { metalness: 0.75, roughness: 0.28 });
    rod.rotation.x = Math.PI * 0.42;
    addSphere(0.042, 0, 0.18, 0.26, 0x2dd4bf, g, { emissive: 0x14b8a6, emissiveIntensity: 1.1 });
  }
  return g;
}

function clearGroup(g: THREE.Group): void {
  while (g.children.length > 0) {
    const child = g.children[0];
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
    g.remove(child);
  }
}

export function applyHeadwear(hatMount: THREE.Group, appearance: ExplorerAppearance): void {
  clearGroup(hatMount);
  if (appearance.headwear === 'cap') {
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
      makeMat(appearance.jacketColor, { roughness: 0.72 }),
    );
    crown.scale.set(0.96, 0.88, 1.04);
    crown.position.set(0, 0.075, -0.01);
    crown.castShadow = true;
    hatMount.add(crown);
    // Curved brim
    const brim = addRoundedBox(0.28, 0.026, 0.19, 0.01, 0, 0.07, 0.17, '#1e293b', hatMount, { roughness: 0.65 });
    brim.rotation.x = 0.08;
    addSphere(0.022, 0, 0.25, -0.01, '#f8fafc', hatMount, {}, 8);
  } else if (appearance.headwear === 'beret') {
    const beret = addCyl(0.22, 0.18, 0.085, 18, -0.01, 0.17, -0.02, '#9a3412', hatMount, { roughness: 0.85 });
    beret.rotation.z = -0.14;
    addCyl(0.016, 0.016, 0.04, 8, -0.02, 0.23, -0.02, '#7c2d12', hatMount);
  } else if (appearance.headwear === 'helmet') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      makeMat('#eab308', { roughness: 0.24, metalness: 0.3 }),
    );
    shell.position.set(0, 0.06, 0);
    shell.castShadow = true;
    hatMount.add(shell);
    addRoundedBox(0.32, 0.036, 0.14, 0.01, 0, 0.03, 0.19, '#ca8a04', hatMount, { roughness: 0.3 });
    addRoundedBox(0.08, 0.06, 0.04, 0.01, 0, 0.14, 0.21, '#f8fafc', hatMount, { emissive: 0xfff7ed, emissiveIntensity: 0.9 });
  } else if (appearance.headwear === 'visor') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 22, 16),
      makeMat('#f1f5f9', { roughness: 0.2, metalness: 0.35 }),
    );
    helmet.position.set(0, 0.02, -0.01);
    hatMount.add(helmet);
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 20, 12, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.22, Math.PI * 0.42),
      makeMat('#0ea5e9', { roughness: 0.06, metalness: 0.92, emissive: 0x0369a1, emissiveIntensity: 0.45 }),
    );
    glass.position.set(0, 0.02, 0.055);
    glass.rotation.y = Math.PI * 0.5;
    hatMount.add(glass);
  } else if (appearance.headwear === 'keffiyeh') {
    // Traditional draped headscarf with open front face so eyes/smile stay fully visible
    const clothMat = makeMat('#f8fafc', { roughness: 0.78, side: THREE.DoubleSide });
    const drape = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.245, 0.34, 18, 1, true, Math.PI * 0.34, Math.PI * 1.32),
      clothMat,
    );
    drape.position.set(0, -0.025, -0.032);
    drape.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.212, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
      clothMat,
    );
    crown.position.set(0, 0.11, -0.015);
    const agal = new THREE.Mesh(
      new THREE.TorusGeometry(0.198, 0.022, 8, 22),
      makeMat('#111827', { roughness: 0.55 }),
    );
    agal.rotation.x = Math.PI / 2;
    agal.position.set(0, 0.165, -0.01);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.01, 6, 20),
      makeMat('#b91c1c', { roughness: 0.7 }),
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0.135, -0.01);
    hatMount.add(drape, crown, agal, band);
  } else if (appearance.headwear === 'hijab') {
    // Elegant wrap framing the face cleanly without obstructing eyes or smile
    const hijabMat = makeMat(appearance.jacketColor, { roughness: 0.74, side: THREE.DoubleSide });
    const wrap = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 20, 14, Math.PI * 0.36, Math.PI * 1.28, 0, Math.PI * 0.65),
      hijabMat,
    );
    wrap.position.set(0, 0.06, -0.03);
    wrap.castShadow = true;
    const topCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.222, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
      hijabMat,
    );
    topCap.position.set(0, 0.095, -0.018);
    const neckDrape = addCyl(0.18, 0.23, 0.16, 16, 0, -0.17, -0.015, appearance.jacketColor, hatMount, {
      roughness: 0.75,
    });
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.182, 0.012, 8, 20, Math.PI * 1.1),
      makeMat('#f8fafc', { roughness: 0.6 }),
    );
    trim.position.set(0, 0.04, 0.045);
    trim.rotation.z = -Math.PI * 0.05;
    hatMount.add(wrap, topCap, neckDrape, trim);
  } else if (appearance.headwear === 'straw-hat') {
    const brim = addCyl(0.36, 0.38, 0.025, 22, 0, 0.08, 0, '#e9c46a', hatMount, { roughness: 0.85 });
    brim.castShadow = true;
    addCyl(0.175, 0.205, 0.13, 18, 0, 0.15, 0, '#f4d58d', hatMount, { roughness: 0.86 });
    addCyl(0.208, 0.208, 0.032, 18, 0, 0.105, 0, '#0d9488', hatMount, { roughness: 0.55 });
  }
}

export function applyEyewear(eyeMount: THREE.Group, appearance: ExplorerAppearance): void {
  clearGroup(eyeMount);
  if (appearance.eyewear === 'glasses') {
    for (const sx of [-0.072, 0.072]) {
      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(0.048, 0.008, 8, 16),
        makeMat(0x0f172a, { metalness: 0.78, roughness: 0.25 }),
      );
      frame.position.set(sx, 0, 0.01);
      eyeMount.add(frame);
    }
    addRoundedBox(0.05, 0.012, 0.014, 0.004, 0, 0.01, 0.01, 0x0f172a, eyeMount, { metalness: 0.78 });
  } else if (appearance.eyewear === 'goggles') {
    addRoundedBox(0.32, 0.1, 0.055, 0.022, 0, 0, 0, 0x334155, eyeMount, { roughness: 0.3, metalness: 0.65 });
    for (const sx of [-0.072, 0.072]) {
      const lens = addCyl(0.042, 0.042, 0.03, 14, sx, 0, 0.028, 0x38bdf8, eyeMount, {
        roughness: 0.08,
        metalness: 0.85,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
      });
      lens.rotation.x = Math.PI / 2;
    }
  } else if (appearance.eyewear === 'tech-visor') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.205, 0.075, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      makeMat(0x06b6d4, {
        roughness: 0.1,
        metalness: 0.9,
        emissive: 0x0891b2,
        emissiveIntensity: 0.7,
        side: THREE.DoubleSide,
      }),
    );
    band.position.set(0, 0, -0.17);
    eyeMount.add(band);
  }
}

export function createNameplateSprite(text: string, isTeammate: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isTeammate ? 'rgba(10, 48, 76, 0.9)' : 'rgba(10, 20, 26, 0.84)';
    ctx.beginPath();
    ctx.roundRect(8, 8, 240, 40, 10);
    ctx.fill();
    ctx.strokeStyle = isTeammate ? 'rgba(56, 189, 248, 0.88)' : 'rgba(245, 158, 11, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 20px "Cairo", "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = isTeammate ? '#7dd3fc' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 18), 128, 29);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.7, 0.58, 1);
  sprite.position.set(0, 2.38, 0);
  sprite.renderOrder = 10;
  return sprite;
}

function applyOutfitMesh(mount: THREE.Group, style: OutfitStyleId, jacketColor: string): void {
  while (mount.children.length > 0) {
    mount.remove(mount.children[0]);
  }
  if (style === 'lab-coat') {
    // Crisp open white scientist coat skirt flaps + collar lapels + pen pocket
    for (const sx of [-0.155, 0.155]) {
      const flap = addRoundedBox(0.16, 0.38, 0.28, 0.025, sx, -0.14, 0, 0xf8fafc, mount, { roughness: 0.48 });
      flap.rotation.z = sx > 0 ? -0.05 : 0.05;
    }
    addRoundedBox(0.46, 0.36, 0.06, 0.02, 0, -0.14, -0.145, 0xf1f5f9, mount, { roughness: 0.5 });
    // Pen pocket on left chest
    addRoundedBox(0.08, 0.09, 0.02, 0.005, -0.1, 0.34, 0.175, 0xe2e8f0, mount, { roughness: 0.4 });
    addCyl(0.01, 0.01, 0.08, 6, -0.115, 0.39, 0.178, 0x0ea5e9, mount, { roughness: 0.3 });
    addCyl(0.01, 0.01, 0.08, 6, -0.085, 0.39, 0.178, 0x10b981, mount, { roughness: 0.3 });
  } else if (style === 'heritage-robe') {
    // Flowing Yemeni scholar thobe skirt + gold/amber woven sash & shoulder shawl
    addCyl(0.22, 0.28, 0.42, 14, 0, -0.18, 0, jacketColor, mount, { roughness: 0.78 });
    addRoundedBox(0.46, 0.09, 0.32, 0.02, 0, 0.02, 0, 0xd97706, mount, { roughness: 0.52, metalness: 0.2 });
    addRoundedBox(0.11, 0.52, 0.04, 0.015, 0.12, 0.28, 0.155, 0xfbbf24, mount, { roughness: 0.45, metalness: 0.3 });
    addRoundedBox(0.11, 0.52, 0.04, 0.015, 0.12, 0.28, -0.155, 0xfbbf24, mount, { roughness: 0.45, metalness: 0.3 });
  } else if (style === 'sport-hoodie') {
    // Folded rear hood + chest stripe + kangaroo pocket
    const hood = addRoundedBox(0.32, 0.14, 0.2, 0.05, 0, 0.53, -0.13, jacketColor, mount, { roughness: 0.72 });
    hood.rotation.x = 0.28;
    addRoundedBox(0.42, 0.06, 0.32, 0.015, 0, 0.28, 0.01, 0x38bdf8, mount, { roughness: 0.35, emissive: 0x0284c7, emissiveIntensity: 0.25 });
    addRoundedBox(0.26, 0.14, 0.04, 0.02, 0, 0.12, 0.165, 0x0f172a, mount, { roughness: 0.65 });
  } else if (style === 'astro-suit') {
    // Sculpted EVA shoulder pauldrons + chest telemetry core
    for (const sx of [-0.285, 0.285]) {
      const pauldron = addRoundedBox(0.14, 0.09, 0.24, 0.03, sx, 0.48, 0, 0xe2e8f0, mount, { roughness: 0.28, metalness: 0.65 });
      pauldron.rotation.z = sx > 0 ? -0.22 : 0.22;
    }
    addRoundedBox(0.22, 0.18, 0.05, 0.02, 0, 0.34, 0.165, 0x1e293b, mount, { roughness: 0.3, metalness: 0.72 });
    addSphere(0.045, 0, 0.34, 0.185, 0x22d3ee, mount, { emissive: 0x06b6d4, emissiveIntensity: 1.1 }, 10);
  } else if (style === 'field-vest') {
    // Multi-pocket explorer vest with warm canvas trim & brass compass clasp
    for (const sx of [-0.135, 0.135]) {
      addRoundedBox(0.14, 0.42, 0.32, 0.02, sx, 0.24, 0, 0x926c44, mount, { roughness: 0.78 });
      addRoundedBox(0.11, 0.12, 0.04, 0.01, sx, 0.12, 0.165, 0x5c4028, mount, { roughness: 0.8 });
    }
    addCyl(0.032, 0.032, 0.02, 10, 0.12, 0.36, 0.168, 0xfbbf24, mount, { metalness: 0.75, roughness: 0.25 });
  } else {
    // Explorer jacket utility trim pockets
    for (const sx of [-0.15, 0.15]) {
      addRoundedBox(0.11, 0.11, 0.04, 0.015, sx, 0.06, 0.162, 0x0f172a, mount, { roughness: 0.62 });
    }
  }
}

export function createExplorerRig(
  appearance: ExplorerAppearance,
  backpackId: string,
  shadowTex: THREE.Texture,
  label?: { text: string; isTeammate: boolean },
  initialToolId = 'pencil',
): ExplorerRig {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  // Soft radial contact shadow
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: appearance.jacketColor,
    roughness: 0.64,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: appearance.pantsColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: appearance.skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: appearance.hairColor,
    roughness: 0.82,
  });
  const bootMat = makeMat(0x1f2937, { roughness: 0.55, metalness: 0.15 });
  const beltMat = makeMat(0x3a2a1a, { roughness: 0.5, metalness: 0.25 });

  // Sculpted Torso Group (allows natural breathing & sprint lean)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.92, 0);
  model.add(torsoGroup);

  // Contoured LatheGeometry human upper torso (waist -> ribcage -> shoulders)
  const torsoProfile = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.18, -0.12),
    new THREE.Vector2(0.195, -0.02),
    new THREE.Vector2(0.175, 0.14), // athletic tapered waist
    new THREE.Vector2(0.225, 0.34), // chest breadth
    new THREE.Vector2(0.235, 0.48), // shoulder line
    new THREE.Vector2(0.14, 0.56), // collarbone
    new THREE.Vector2(0.075, 0.58), // neck base
  ];
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 18), jacketMat);
  torsoMesh.scale.set(1.12, 1.0, 0.76);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Front zipper trim, tailored jacket lapels, chest pockets & Rtiqa emblem badge
  addRoundedBox(0.028, 0.5, 0.014, 0.006, 0, 0.26, 0.168, 0x0f172a, torsoGroup, { metalness: 0.6 });
  for (const sx of [-0.072, 0.072]) {
    const lapel = addRoundedBox(0.052, 0.14, 0.014, 0.006, sx, 0.44, 0.156, 0xe2e8f0, torsoGroup, { roughness: 0.5 });
    lapel.rotation.z = sx > 0 ? -0.36 : 0.36;
    const pocket = addRoundedBox(0.068, 0.052, 0.012, 0.005, sx * 1.25, 0.16, 0.156, 0x1e293b, torsoGroup, { roughness: 0.65 });
    pocket.rotation.y = sx > 0 ? 0.16 : -0.16;
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.034, 10, 18), makeMat(0xf1f5f9, { roughness: 0.45 }));
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.55, 0);
  torsoGroup.add(collar);
  // Chest badge (Rtiqa emblem glow)
  addRoundedBox(0.082, 0.082, 0.025, 0.015, 0.11, 0.35, 0.168, 0x14b8a6, torsoGroup, {
    emissive: 0x0d9488,
    emissiveIntensity: 0.45,
  });
  // Utility belt with metallic buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.032, 8, 20), beltMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.12, 0.78, 1);
  belt.position.set(0, -0.02, 0);
  torsoGroup.add(belt);
  addRoundedBox(0.075, 0.06, 0.03, 0.008, 0, -0.02, 0.165, 0xd97706, torsoGroup, { metalness: 0.88, roughness: 0.2 });
  // Backpack chest straps crossing over shoulders
  for (const sx of [-0.12, 0.12]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.54, 0.03), makeMat(0x1e293b, { roughness: 0.75 }));
    strap.position.set(sx, 0.28, 0.158);
    strap.rotation.z = sx > 0 ? -0.1 : 0.1;
    torsoGroup.add(strap);
  }

  // Sculpted Neck & Human Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.61, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 12), skinMat);
  neck.position.set(0, 0.0, 0);
  neck.castShadow = true;
  headGroup.add(neck);

  // Cranium + tapered jawline
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 22, 16), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.set(0, 0.19, 0.01);
  head.castShadow = true;
  headGroup.add(head);

  // Subtle sculpted chin / jaw
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), skinMat);
  jaw.scale.set(0.95, 0.78, 0.92);
  jaw.position.set(0, 0.095, 0.06);
  headGroup.add(jaw);

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 8), skinMat);
  nose.rotation.x = Math.PI * 0.4;
  nose.position.set(0, 0.165, 0.188);
  headGroup.add(nose);

  // Ears
  for (const sx of [-0.168, 0.168]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
    ear.scale.set(0.48, 0.92, 0.72);
    ear.position.set(sx, 0.18, 0);
    headGroup.add(ear);
  }

  // Glossy sclera + iris + catchlight eyes + eyebrows
  for (const sx of [-0.068, 0.068]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), makeMat(0xf8fafc, { roughness: 0.15 }));
    sclera.position.set(sx, 0.2, 0.156);
    headGroup.add(sclera);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), makeMat(0x1e293b, { roughness: 0.1 }));
    iris.position.set(sx, 0.2, 0.175);
    headGroup.add(iris);
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), makeMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.0 }));
    catchlight.position.set(sx + 0.006, 0.206, 0.188);
    headGroup.add(catchlight);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.014, 0.016), hairMat);
    brow.position.set(sx, 0.242, 0.162);
    brow.rotation.z = sx > 0 ? -0.06 : 0.06;
    headGroup.add(brow);
  }
  // Subtle friendly smile line
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.006, 6, 10, Math.PI),
    makeMat(0x8c5540, { roughness: 0.6 }),
  );
  mouth.position.set(0, 0.118, 0.164);
  mouth.rotation.x = Math.PI * 0.92;
  headGroup.add(mouth);

  // Layered realistic sculpted hair cap + temples/side locks + swept fringe
  const hairCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.194, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairCrown.scale.set(0.95, 1.0, 1.02);
  hairCrown.position.set(0, 0.22, -0.01);
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), hairMat);
  hairBack.scale.set(0.95, 0.92, 0.68);
  hairBack.position.set(0, 0.175, -0.09);
  headGroup.add(hairBack);
  for (const sx of [-0.145, 0.145]) {
    const sideLock = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), hairMat);
    sideLock.scale.set(0.65, 1.45, 0.85);
    sideLock.position.set(sx, 0.215, 0.03);
    headGroup.add(sideLock);
  }
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), hairMat);
  fringe.scale.set(1.38, 0.42, 0.62);
  fringe.position.set(0.01, 0.305, 0.12);
  fringe.rotation.z = -0.12;
  headGroup.add(fringe);

  const hatMount = new THREE.Group();
  hatMount.position.set(0, 0.21, 0.01);
  headGroup.add(hatMount);
  applyHeadwear(hatMount, appearance);

  const eyeMount = new THREE.Group();
  eyeMount.position.set(0, 0.2, 0.185);
  headGroup.add(eyeMount);
  applyEyewear(eyeMount, appearance);

  // Modular Outfit Layer Mount (tailored lab coat, heritage robe, hoodie, astro suit, explorer jacket)
  const outfitMount = new THREE.Group();
  const initOutfitStyle: OutfitStyleId = appearance.outfitStyle ?? 'explorer-jacket';
  applyOutfitMesh(outfitMount, initOutfitStyle, appearance.jacketColor);
  torsoGroup.add(outfitMount);

  // Backpack Mount
  const backpackMount = new THREE.Group();
  backpackMount.position.set(0, 0.26, -0.175);
  backpackMount.add(buildBackpackMesh(backpackId));
  torsoGroup.add(backpackMount);

  // Helper to build articulated arms (shoulder -> upper arm -> elbow -> forearm -> hand)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.295, 0.45, 0);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), jacketMat);
    deltoid.castShadow = true;
    shoulder.add(deltoid);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.3, 12), jacketMat);
    upperArm.position.set(0, -0.15, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.3, 0);
    shoulder.add(elbow);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), jacketMat);
    elbow.add(elbowBall);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.26, 12), skinMat);
    forearm.position.set(0, -0.13, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.056, 0.05, 10), makeMat(0x1e293b, { roughness: 0.7 }));
    cuff.position.set(0, -0.02, 0);
    elbow.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    hand.scale.set(0.85, 1.08, 0.65);
    hand.position.set(0, -0.28, 0.01);
    hand.castShadow = true;
    elbow.add(hand);

    if (side === -1) {
      const watch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.052, 0.028, 10),
        makeMat(0x0ea5e9, { metalness: 0.72, roughness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.4 }),
      );
      watch.position.set(0, -0.22, 0);
      elbow.add(watch);
    }

    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const { shoulder: leftArm, elbow: leftElbow } = buildArm(-1);
  const { shoulder: rightArm, elbow: rightElbow } = buildArm(1);

  // Handheld scientific tool mount attached to right hand
  const handMount = new THREE.Group();
  handMount.position.set(0, -0.29, 0.03);
  handMount.add(buildHandheldTool(initialToolId));
  rightElbow.add(handMount);

  // Helper to build articulated legs (hip -> thigh -> knee -> calf -> curved boot)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, 0.84, 0);
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), pantsMat);
    hip.add(hipCap);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.076, 0.4, 14), pantsMat);
    thigh.position.set(0, -0.2, 0);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.074, 12, 10), makeMat(0x1e293b, { roughness: 0.55 }));
    kneePad.position.set(0, 0, 0.015);
    knee.add(kneePad);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.36, 12), pantsMat);
    calf.position.set(0, -0.18, 0);
    calf.castShadow = true;
    knee.add(calf);

    // Modular Shoe Mount (supports Campus Sneakers, Alpine Boots, Aero Runners, Desert Trail Boots)
    const shoeMount = new THREE.Group();
    knee.add(shoeMount);

    // Boot cuff collar
    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.07, 0.05, 10), bootMat);
    bootCuff.position.set(0, -0.34, 0);
    knee.add(bootCuff);

    model.add(hip);
    return { hip, knee, shoeMount };
  };

  const applyShoes = (mount: THREE.Group, style: ShoeStyleId, colorHex: string) => {
    clearGroup(mount);
    const col = new THREE.Color(colorHex || '#e2e8f0');
    if (style === 'aero-runners') {
      addRoundedBox(0.135, 0.09, 0.27, 0.028, 0, -0.39, 0.05, col.getHex(), mount, { roughness: 0.35, metalness: 0.2 });
      addRoundedBox(0.148, 0.036, 0.285, 0.012, 0, -0.445, 0.05, 0x0ea5e9, mount, {
        roughness: 0.3,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
      });
      addRoundedBox(0.14, 0.03, 0.06, 0.01, 0, -0.38, -0.08, 0xf8fafc, mount, { roughness: 0.4 });
    } else if (style === 'hiking-boots') {
      addRoundedBox(0.148, 0.14, 0.26, 0.03, 0, -0.375, 0.045, col.getHex(), mount, { roughness: 0.68 });
      addRoundedBox(0.156, 0.048, 0.275, 0.014, 0, -0.445, 0.045, 0x1e293b, mount, { roughness: 0.9 });
    } else if (style === 'desert-boots') {
      addRoundedBox(0.14, 0.12, 0.255, 0.03, 0, -0.385, 0.045, col.getHex(), mount, { roughness: 0.72 });
      addRoundedBox(0.148, 0.04, 0.265, 0.012, 0, -0.445, 0.045, 0x78350f, mount, { roughness: 0.85 });
      addRoundedBox(0.146, 0.028, 0.1, 0.008, 0, -0.34, 0.02, 0xf59e0b, mount, { roughness: 0.4, metalness: 0.4 });
    } else {
      addRoundedBox(0.135, 0.105, 0.25, 0.03, 0, -0.39, 0.045, col.getHex(), mount, { roughness: 0.5 });
      addRoundedBox(0.142, 0.04, 0.265, 0.012, 0, -0.445, 0.045, 0x111827, mount, { roughness: 0.88 });
    }
  };

  const { hip: leftLeg, knee: leftKnee, shoeMount: leftShoeMount } = buildLeg(-1);
  const { hip: rightLeg, knee: rightKnee, shoeMount: rightShoeMount } = buildLeg(1);
  const initShoeStyle = appearance.shoeStyle ?? 'sneakers';
  const initShoeColor = appearance.shoeColor ?? '#e2e8f0';
  applyShoes(leftShoeMount, initShoeStyle, initShoeColor);
  applyShoes(rightShoeMount, initShoeStyle, initShoeColor);

  // Protective Knowledge Shield Dome (harmonic geodesic sphere)
  const shieldMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.18, 1),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.3,
      wireframe: true,
    }),
  );
  shieldMesh.position.set(0, 1.05, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Field Resonance Crest Ring around base (physics=cyan, optics=amber, energy=emerald)
  const resonanceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
    }),
  );
  resonanceRing.rotation.x = -Math.PI / 2;
  resonanceRing.position.y = 0.06;
  resonanceRing.visible = false;
  root.add(resonanceRing);

  // Optics Flash Reveal Ring
  const revealRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1.22, 28),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthTest: false,
    }),
  );
  revealRing.rotation.x = -Math.PI / 2;
  revealRing.position.y = 0.22;
  revealRing.visible = false;
  revealRing.renderOrder = 9;
  root.add(revealRing);

  // Sculpted Multi-Cell Parafoil Parachute Canopy (with skin palettes)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 2.25, 0);
  const resolveCanopyColors = (skin: ParachuteSkinId | undefined, jacketColor: string): string[] => {
    if (skin === 'sunrise-gold') return ['#f59e0b', '#fef3c7', '#d97706', '#0f172a', '#d97706', '#fef3c7', '#f59e0b'];
    if (skin === 'crimson-wing') return ['#ef4444', '#f8fafc', '#be123c', '#fbbf24', '#be123c', '#f8fafc', '#ef4444'];
    if (skin === 'emerald-star') return ['#10b981', '#ecfdf5', '#059669', '#f59e0b', '#059669', '#ecfdf5', '#10b981'];
    return [jacketColor, '#f8fafc', '#14b8a6', '#f59e0b', '#14b8a6', '#f8fafc', jacketColor];
  };
  const canopyCells: THREE.Mesh[] = [];
  const cellColors = resolveCanopyColors(appearance.parachuteSkin, appearance.jacketColor);
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3;
    const archY = 2.05 - t * t * 0.52;
    const cell = addRoundedBox(0.86, 0.28, 1.75, 0.08, t * 2.28, archY, 0, cellColors[i], parachuteGroup, { roughness: 0.58 });
    cell.rotation.z = -t * 0.34;
    cell.castShadow = false;
    canopyCells.push(cell);
  }
  parachuteGroup.userData.canopyCells = canopyCells;
  // Stabilizing wingtip fins
  for (const sx of [-1, 1]) {
    const fin = addRoundedBox(0.06, 0.56, 1.55, 0.02, sx * 2.75, 1.48, 0, '#0f172a', parachuteGroup, { roughness: 0.5 });
    fin.rotation.z = sx * 0.28;
  }
  // Suspension harness lines
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (const sx of [-2.0, -0.7, 0.7, 2.0]) {
    for (const sz of [-0.55, 0.55]) {
      const start = new THREE.Vector3(sx * 0.14, -0.45, sz * 0.18);
      const end = new THREE.Vector3(sx, 1.75 - Math.abs(sx) * 0.12, sz);
      const dir = end.clone().sub(start);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, dir.length(), 4), cordMat);
      cord.position.copy(start).addScaledVector(dir, 0.5);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parachuteGroup.add(cord);
    }
  }
  parachuteGroup.visible = false;
  root.add(parachuteGroup);

  let nameSprite: THREE.Sprite | undefined;
  if (label) {
    nameSprite = createNameplateSprite(label.text, label.isTeammate);
    root.add(nameSprite);
  }

  // Bake static sub-parts inside each rigid joint group in joint-local space
  const dynRigMats = new Set<THREE.Material>([jacketMat, pantsMat, skinMat, hairMat]);
  const bakeJoint = (grp: THREE.Group, skipChildren: THREE.Object3D[] = []) => {
    const res = batchStaticMeshesByMaterial(grp, new Set(skipChildren), dynRigMats, grp);
    if (res.mergedMeshes > 0) {
      while (res.group.children.length > 0) grp.add(res.group.children[0]);
    }
  };
  bakeJoint(headGroup, [hatMount, eyeMount]);
  bakeJoint(torsoGroup, [headGroup, backpackMount, outfitMount, leftArm, rightArm]);
  bakeJoint(leftArm, [leftElbow]);
  bakeJoint(rightArm, [rightElbow]);
  bakeJoint(leftElbow);
  bakeJoint(rightElbow, [handMount]);
  bakeJoint(leftLeg, [leftKnee]);
  bakeJoint(rightLeg, [rightKnee]);
  bakeJoint(leftKnee, [leftShoeMount]);
  bakeJoint(rightKnee, [rightShoeMount]);
  bakeJoint(backpackMount);
  bakeJoint(hatMount);
  bakeJoint(parachuteGroup);

  return {
    root,
    model,
    torsoGroup,
    leftLeg,
    leftKnee,
    rightLeg,
    rightKnee,
    leftArm,
    leftElbow,
    rightArm,
    rightElbow,
    handMount,
    headGroup,
    backpackMount,
    outfitMount,
    hatMount,
    eyeMount,
    leftShoeMount,
    rightShoeMount,
    shieldMesh,
    parachuteGroup,
    revealRing,
    resonanceRing,
    nameSprite,
    jacketMat,
    pantsMat,
    skinMat,
    hairMat,
    walkPhase: 0,
    currentBackpackId: backpackId,
    currentToolId: initialToolId,
    currentOutfitStyle: initOutfitStyle,
    currentAppearanceKey: JSON.stringify(appearance),
  };
}

export function syncExplorerAppearance(
  rig: ExplorerRig,
  appearance: ExplorerAppearance,
  backpackId: string,
  bestToolId = 'pencil',
): void {
  const key = JSON.stringify(appearance);
  if (rig.currentAppearanceKey !== key) {
    rig.jacketMat.color.set(appearance.jacketColor);
    rig.pantsMat.color.set(appearance.pantsColor);
    rig.skinMat.color.set(appearance.skinColor);
    rig.hairMat.color.set(appearance.hairColor);
    applyHeadwear(rig.hatMount, appearance);
    applyEyewear(rig.eyeMount, appearance);

    // Sync shoes
    const style = appearance.shoeStyle ?? 'sneakers';
    const colHex = appearance.shoeColor ?? '#e2e8f0';
    for (const mount of [rig.leftShoeMount, rig.rightShoeMount]) {
      clearGroup(mount);
      if (style === 'aero-runners') {
        addRoundedBox(0.135, 0.09, 0.27, 0.028, 0, -0.39, 0.05, colHex, mount, { roughness: 0.35, metalness: 0.2 });
        addRoundedBox(0.148, 0.036, 0.285, 0.012, 0, -0.445, 0.05, 0x0ea5e9, mount, {
          roughness: 0.3,
          emissive: 0x0284c7,
          emissiveIntensity: 0.35,
        });
      } else if (style === 'hiking-boots') {
        addRoundedBox(0.148, 0.14, 0.26, 0.03, 0, -0.375, 0.045, colHex, mount, { roughness: 0.68 });
        addRoundedBox(0.156, 0.048, 0.275, 0.014, 0, -0.445, 0.045, 0x1e293b, mount, { roughness: 0.9 });
      } else if (style === 'desert-boots') {
        addRoundedBox(0.14, 0.12, 0.255, 0.03, 0, -0.385, 0.045, colHex, mount, { roughness: 0.72 });
        addRoundedBox(0.148, 0.04, 0.265, 0.012, 0, -0.445, 0.045, 0x78350f, mount, { roughness: 0.85 });
      } else {
        addRoundedBox(0.135, 0.105, 0.25, 0.03, 0, -0.39, 0.045, colHex, mount, { roughness: 0.5 });
        addRoundedBox(0.142, 0.04, 0.265, 0.012, 0, -0.445, 0.045, 0x111827, mount, { roughness: 0.88 });
      }
    }

    // Sync parachute canopy colors
    const cells = rig.parachuteGroup.userData.canopyCells as THREE.Mesh[] | undefined;
    if (cells && cells.length === 7) {
      const skin = appearance.parachuteSkin ?? 'rtiqa-teal';
      const palette =
        skin === 'sunrise-gold'
          ? ['#f59e0b', '#fef3c7', '#d97706', '#0f172a', '#d97706', '#fef3c7', '#f59e0b']
          : skin === 'crimson-wing'
            ? ['#ef4444', '#f8fafc', '#be123c', '#fbbf24', '#be123c', '#f8fafc', '#ef4444']
            : skin === 'emerald-star'
              ? ['#10b981', '#ecfdf5', '#059669', '#f59e0b', '#059669', '#ecfdf5', '#10b981']
              : [appearance.jacketColor, '#f8fafc', '#14b8a6', '#f59e0b', '#14b8a6', '#f8fafc', appearance.jacketColor];
      cells.forEach((c, idx) => {
        (c.material as THREE.MeshStandardMaterial).color.set(palette[idx]);
      });
    }

    const nextOutfit: OutfitStyleId = appearance.outfitStyle ?? 'explorer-jacket';
    applyOutfitMesh(rig.outfitMount, nextOutfit, appearance.jacketColor);
    rig.currentOutfitStyle = nextOutfit;

    rig.currentAppearanceKey = key;
    if (rig.gltfRig) {
      applyAppearanceToGltfRig(rig.gltfRig, appearance);
    }
  }
  if (rig.currentBackpackId !== backpackId) {
    clearGroup(rig.backpackMount);
    rig.backpackMount.add(buildBackpackMesh(backpackId));
    rig.currentBackpackId = backpackId;
  }
  if (rig.currentToolId !== bestToolId) {
    clearGroup(rig.handMount);
    rig.handMount.add(buildHandheldTool(bestToolId));
    rig.currentToolId = bestToolId;
  }
}

/**
 * Progressively upgrades an ExplorerRig from its frame-1 procedural mesh to a
 * real bundled CC0-1.0 Quaternius 49-bone rigged humanoid (.glb). Never blocks
 * rendering and falls back silently if unavailable.
 */
export function hydrateExplorerRigGltf(
  rig: ExplorerRig,
  modelKey: HumanoidModelKey,
  appearance: ExplorerAppearance,
  targetHeight = 1.78,
): void {
  if (rig.gltfRig || rig.gltfHydrating) return;
  rig.gltfHydrating = true;
  void instantiateGltfHumanoid(modelKey, targetHeight)
    .then((hydrated) => {
      if (!hydrated) return;
      if (!rig.root.parent) {
        disposeClonedSubtreeSafe(hydrated.scene);
        return;
      }
      rig.gltfRig = hydrated;
      applyAppearanceToGltfRig(hydrated, appearance);
      // Pre-apply relaxed idle pose before attaching so T-pose never flashes for a single frame
      animateGltfHumanoid(hydrated, 0, 0.25, {
        speed: 0,
        sprinting: false,
        crouching: false,
        swimming: false,
        skydiving: false,
        parachuteOpen: false,
        downed: false,
        casting: false,
      });
      // Hide procedural body groups while preserving rings, shield, parachute, and nameplate.
      // Re-parent headwear, eyewear, and handheld tool onto rig.model (1:1 metric space)
      // scaled cleanly to fit normalized Quaternius GLTF humanoids without inheriting FBX bone scaling.
      rig.model.add(rig.hatMount);
      rig.model.add(rig.eyeMount);
      rig.model.add(rig.handMount);
      rig.hatMount.scale.setScalar(0.78);
      rig.eyeMount.scale.setScalar(0.74);
      rig.handMount.scale.setScalar(0.84);
      rig.torsoGroup.visible = false;
      rig.leftLeg.visible = false;
      rig.rightLeg.visible = false;
      rig.model.add(hydrated.scene);
      syncAccessoriesToGltfBones(rig);
    })
    .finally(() => {
      rig.gltfHydrating = false;
    });
}

const _accPos = new THREE.Vector3();
const _accQuat = new THREE.Quaternion();
const _accScale = new THREE.Vector3();
const _accModelInvQ = new THREE.Quaternion();
const _accRestInvQ = new THREE.Quaternion();
const _accCharQ = new THREE.Quaternion();
const _accOffset = new THREE.Vector3();

function syncAccessoriesToGltfBones(rig: ExplorerRig): void {
  const gltfRig = rig.gltfRig;
  if (!gltfRig) return;
  rig.model.updateMatrixWorld(true);
  rig.model.getWorldQuaternion(_accModelInvQ).invert();

  const headBone = gltfRig.bones.head;
  if (headBone) {
    headBone.matrixWorld.decompose(_accPos, _accQuat, _accScale);
    rig.model.worldToLocal(_accPos);
    const restHead = gltfRig.bones.restWrapperQuats.get(headBone);
    if (restHead) {
      _accRestInvQ.copy(restHead).invert();
      _accCharQ.copy(_accModelInvQ).multiply(_accQuat).multiply(_accRestInvQ);
    } else {
      _accCharQ.identity();
    }

    _accOffset.set(0, 0.082, 0.008).applyQuaternion(_accCharQ);
    rig.hatMount.position.copy(_accPos).add(_accOffset);
    rig.hatMount.quaternion.copy(_accCharQ);

    _accOffset.set(0, 0.082, 0.128).applyQuaternion(_accCharQ);
    rig.eyeMount.position.copy(_accPos).add(_accOffset);
    rig.eyeMount.quaternion.copy(_accCharQ);
  }

  const lowerArmR = gltfRig.bones.lowerArmR;
  if (lowerArmR) {
    lowerArmR.matrixWorld.decompose(_accPos, _accQuat, _accScale);
    rig.model.worldToLocal(_accPos);
    const restArm = gltfRig.bones.restWrapperQuats.get(lowerArmR);
    if (restArm) {
      _accRestInvQ.copy(restArm).invert();
      _accCharQ.copy(_accModelInvQ).multiply(_accQuat).multiply(_accRestInvQ);
      // In T-pose rest, Quaternius lowerArm.R extends along -X; offset ~0.22m to wrist/palm
      _accOffset.set(-0.22, -0.02, 0.02).applyQuaternion(_accCharQ);
      rig.handMount.position.copy(_accPos).add(_accOffset);
      rig.handMount.quaternion.copy(_accCharQ);
    }
  }
}

export function animateExplorerRig(
  rig: ExplorerRig,
  elapsed: number,
  dt: number,
  opts: {
    speed: number;
    sprinting: boolean;
    crouching: boolean;
    swimming: boolean;
    skydiving: boolean;
    parachuteOpen: boolean;
    downed: boolean;
    casting: boolean;
    waving?: boolean;
    dodging?: boolean;
    climbing?: boolean;
    sitting?: boolean;
    landSquash?: number;
  },
): void {
  const blend = 1 - Math.exp(-12 * Math.min(0.05, dt));
  const sq = Math.max(0, Math.min(1, opts.landSquash ?? 0));
  if (sq > 0.01) {
    rig.model.scale.set(1 + sq * 0.12, 1 - sq * 0.14, 1 + sq * 0.12);
  } else {
    rig.model.scale.set(1, 1, 1);
  }

  if (rig.gltfRig) {
    animateGltfHumanoid(rig.gltfRig, elapsed, dt, opts);
    syncAccessoriesToGltfBones(rig);
    return;
  }

  if (opts.sitting) {
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, -0.05, blend);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -1.4, blend);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, -1.4, blend);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 1.4, blend);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 1.4, blend);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, -0.9, blend);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.9, blend);
    rig.model.position.y = THREE.MathUtils.lerp(rig.model.position.y, -0.26, blend);
    return;
  }

  if (opts.climbing) {
    const alt = Math.sin(elapsed * 5.2);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.22, blend);
    rig.leftArm.rotation.x = -2.0 - alt * 0.55;
    rig.rightArm.rotation.x = -2.0 + alt * 0.55;
    rig.leftLeg.rotation.x = -0.5 + alt * 0.4;
    rig.rightLeg.rotation.x = -0.5 - alt * 0.4;
    rig.leftKnee.rotation.x = 0.8 - alt * 0.3;
    rig.rightKnee.rotation.x = 0.8 + alt * 0.3;
    rig.model.position.y = THREE.MathUtils.lerp(rig.model.position.y, 0.05, blend);
    return;
  }

  if (opts.downed) {
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.3, blend);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.7, blend);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.85, blend);
    return;
  }

  if (opts.dodging) {
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.52, blend);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, 0.34, blend);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, -0.45, blend);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0.55, blend);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, 0.65, blend);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, 0.72, blend);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, 0.75, blend);
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, -0.65, blend);
    rig.model.position.y = THREE.MathUtils.lerp(rig.model.position.y, -0.18, blend);
    return;
  }

  if (opts.skydiving) {
    const sway = Math.sin(elapsed * 2.2) * 0.08;
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, opts.parachuteOpen ? 0.05 : 0.95, blend);
    rig.torsoGroup.rotation.z = sway;
    rig.leftArm.rotation.x = opts.parachuteOpen ? -2.4 : -0.8;
    rig.rightArm.rotation.x = opts.parachuteOpen ? -2.4 : -0.8;
    rig.leftArm.rotation.z = opts.parachuteOpen ? 0.45 : 0.9;
    rig.rightArm.rotation.z = opts.parachuteOpen ? -0.45 : -0.9;
    rig.leftLeg.rotation.x = opts.parachuteOpen ? 0.2 : -0.25;
    rig.rightLeg.rotation.x = opts.parachuteOpen ? 0.1 : -0.15;
    rig.leftKnee.rotation.x = 0.35;
    rig.rightKnee.rotation.x = 0.35;
    return;
  }

  if (opts.swimming) {
    const ph = elapsed * 5.2;
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, 0.18, blend);
    rig.leftArm.rotation.x = Math.sin(ph) * 0.75 - 1.1;
    rig.rightArm.rotation.x = -Math.sin(ph) * 0.75 - 1.1;
    rig.leftElbow.rotation.x = -0.35;
    rig.rightElbow.rotation.x = -0.35;
    rig.leftLeg.rotation.x = Math.sin(ph * 1.4) * 0.45;
    rig.rightLeg.rotation.x = -Math.sin(ph * 1.4) * 0.45;
    rig.leftKnee.rotation.x = 0.25;
    rig.rightKnee.rotation.x = 0.25;
    return;
  }

  if (opts.speed > 0.2) {
    // Distance-synced stride phase prevents foot skating at any speed
    rig.walkPhase += Math.max(0.8, opts.speed) * dt * (opts.crouching ? 1.55 : 1.78);
    const stride = opts.sprinting ? 0.68 : opts.crouching ? 0.36 : 0.46;
    const ph = rig.walkPhase;
    const sinP = Math.sin(ph);

    rig.leftLeg.rotation.x = sinP * stride;
    rig.rightLeg.rotation.x = -sinP * stride;
    rig.leftKnee.rotation.x = Math.max(0, -sinP) * (opts.sprinting ? 0.85 : 0.55) + (opts.crouching ? 0.45 : 0);
    rig.rightKnee.rotation.x = Math.max(0, sinP) * (opts.sprinting ? 0.85 : 0.55) + (opts.crouching ? 0.45 : 0);

    rig.leftArm.rotation.x = -sinP * stride * 0.72;
    rig.rightArm.rotation.x = opts.casting ? -1.3 : sinP * stride * 0.72;
    rig.leftElbow.rotation.x = -0.35 - Math.max(0, sinP) * 0.35;
    rig.rightElbow.rotation.x = opts.casting ? -0.25 : -0.35 - Math.max(0, -sinP) * 0.35;

    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(
      rig.torsoGroup.rotation.x,
      opts.sprinting ? 0.16 : opts.crouching ? 0.28 : 0.05,
      blend,
    );
    rig.torsoGroup.rotation.y = sinP * 0.06;
    rig.torsoGroup.rotation.z = THREE.MathUtils.lerp(rig.torsoGroup.rotation.z, 0, blend);
    rig.model.position.y = Math.abs(Math.sin(ph)) * (opts.sprinting ? 0.065 : 0.035) - (opts.crouching ? 0.18 : 0) - sq * 0.12;
  } else {
    // Natural breathing idle pose or warm greeting wave when player approaches
    const breath = Math.sin(elapsed * 2.1);
    const waveOsc = opts.waving ? Math.sin(elapsed * 7.2) * 0.26 : 0;
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, blend);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, blend);
    rig.leftKnee.rotation.x = THREE.MathUtils.lerp(rig.leftKnee.rotation.x, opts.crouching ? 0.55 : 0.04 + sq * 0.4, blend);
    rig.rightKnee.rotation.x = THREE.MathUtils.lerp(rig.rightKnee.rotation.x, opts.crouching ? 0.55 : 0.04 + sq * 0.4, blend);
    rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, 0.03 + breath * 0.025, blend);
    rig.leftArm.rotation.z = THREE.MathUtils.lerp(rig.leftArm.rotation.z, 0.04, blend);
    rig.rightArm.rotation.z = THREE.MathUtils.lerp(
      rig.rightArm.rotation.z,
      opts.waving ? -0.45 + waveOsc * 0.45 : -0.04,
      blend,
    );
    rig.rightArm.rotation.x = THREE.MathUtils.lerp(
      rig.rightArm.rotation.x,
      opts.casting ? -1.25 : opts.waving ? -2.25 + waveOsc : -0.08 - breath * 0.03,
      blend,
    );
    rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.18, blend);
    rig.rightElbow.rotation.x = THREE.MathUtils.lerp(
      rig.rightElbow.rotation.x,
      opts.waving ? -0.65 + waveOsc * 0.4 : -0.32,
      blend,
    );
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, opts.crouching ? 0.28 : sq * 0.14, blend);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, 0, blend);
    rig.torsoGroup.rotation.z = THREE.MathUtils.lerp(rig.torsoGroup.rotation.z, 0, blend);
    rig.headGroup.rotation.y = THREE.MathUtils.lerp(
      rig.headGroup.rotation.y,
      opts.waving ? Math.sin(elapsed * 2.1) * 0.08 : Math.sin(elapsed * 0.75) * 0.14,
      blend * 0.5,
    );
    rig.headGroup.rotation.x = THREE.MathUtils.lerp(
      rig.headGroup.rotation.x,
      Math.sin(elapsed * 0.52) * 0.04,
      blend * 0.5,
    );
    rig.model.position.y = THREE.MathUtils.lerp(
      rig.model.position.y,
      breath * 0.015 - (opts.crouching ? 0.2 : 0) - sq * 0.14,
      blend,
    );
  }
}

export function createCompanionDrone(skin: BuddySkinId = 'orb-classic'): THREE.Group {
  const g = new THREE.Group();
  const hullColor =
    skin === 'aero-owl'
      ? 0xe0f2fe
      : skin === 'solar-hex'
        ? 0xfef3c7
        : skin === 'crystal-core'
          ? 0xf3e8ff
          : 0xf8fafc;
  const eyeColor =
    skin === 'aero-owl'
      ? 0x38bdf8
      : skin === 'solar-hex'
        ? 0xf59e0b
        : skin === 'crystal-core'
          ? 0xa78bfa
          : 0x2dd4bf;

  const body =
    skin === 'solar-hex'
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 6), makeMat(hullColor, { roughness: 0.24, metalness: 0.45 }))
      : skin === 'crystal-core'
        ? new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), makeMat(hullColor, { roughness: 0.16, metalness: 0.35 }))
        : new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 14), makeMat(hullColor, { roughness: 0.2, metalness: 0.55 }));

  if (skin === 'orb-classic' || skin === 'aero-owl') body.scale.set(1.06, 0.88, 1.0);
  body.castShadow = true;
  g.add(body);

  if (skin === 'aero-owl') {
    // Owl-inspired aerodynamic ear-fins & side wings
    for (const sx of [-1, 1]) {
      const ear = addRoundedBox(0.06, 0.12, 0.06, 0.015, sx * 0.14, 0.2, 0.02, 0x0284c7, g, { roughness: 0.3 });
      ear.rotation.z = sx * -0.35;
      const wing = addRoundedBox(0.18, 0.03, 0.14, 0.01, sx * 0.28, 0, -0.02, 0x38bdf8, g, { roughness: 0.28 });
      wing.rotation.z = sx * 0.15;
    }
  }

  addRoundedBox(0.26, 0.11, 0.1, 0.03, 0, 0.02, 0.17, 0x0f172a, g, { roughness: 0.15, metalness: 0.85 });
  for (const sx of [-0.068, 0.068]) {
    addSphere(0.036, sx, 0.02, 0.22, eyeColor, g, { emissive: eyeColor, emissiveIntensity: 1.4 });
  }
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.022, 10, 28),
    makeMat(eyeColor, { metalness: 0.85, roughness: 0.18, emissive: eyeColor, emissiveIntensity: 0.5 }),
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  addCyl(0.012, 0.018, 0.16, 8, 0, 0.26, 0, 0x94a3b8, g, { metalness: 0.85 });
  addSphere(0.038, 0, 0.35, 0, 0xf59e0b, g, { emissive: 0xf59e0b, emissiveIntensity: 1.2 });
  return g;
}

export function createNpcRig(
  role: 'mentor' | 'scholar' | 'archaeologist' | 'attendant' | 'student' | 'citizen',
  colorHex: string,
  shadowTex: THREE.Texture,
  nameText: string,
  npcId?: string,
): ExplorerRig {
  const isClinic = npcId?.includes('clinic') || npcId?.includes('hospital') || colorHex.toLowerCase() === '#ec4899';
  const isLabOrFactory = npcId?.includes('lab') || npcId?.includes('factory') || npcId?.includes('energy');
  const isFarm = npcId?.includes('farm') || npcId?.includes('botan');
  const isCave = npcId?.includes('cave');

  const headwear: ExplorerAppearance['headwear'] =
    role === 'archaeologist'
      ? isCave
        ? 'helmet'
        : 'keffiyeh'
      : isLabOrFactory
        ? 'visor'
        : role === 'student'
          ? npcId?.includes('yara')
            ? 'hijab'
            : 'cap'
          : role === 'citizen'
            ? 'straw-hat'
            : role === 'attendant'
              ? 'cap'
              : role === 'mentor'
                ? 'none'
                : 'cap';
  const eyewear: ExplorerAppearance['eyewear'] = isLabOrFactory
    ? 'goggles'
    : role === 'mentor' || role === 'scholar'
      ? 'glasses'
      : 'none';
  const outfitStyle: OutfitStyleId =
    isClinic || role === 'scholar'
      ? 'lab-coat'
      : role === 'archaeologist'
        ? isCave
          ? 'field-vest'
          : 'heritage-robe'
        : isLabOrFactory
          ? 'astro-suit'
          : role === 'student' || role === 'attendant'
            ? 'sport-hoodie'
            : role === 'citizen'
              ? 'heritage-robe'
              : 'explorer-jacket';
  const rig = createExplorerRig(
    {
      skinColor: '#c98a60',
      hairColor: role === 'archaeologist' ? '#463222' : '#252a30',
      jacketColor: isClinic ? '#f8fafc' : colorHex,
      pantsColor: isClinic ? '#0f172a' : '#1e293b',
      headwear,
      eyewear,
      outfitStyle,
      shoeStyle: role === 'archaeologist' ? 'desert-boots' : isFarm ? 'hiking-boots' : 'sneakers',
      shoeColor: isClinic ? '#38bdf8' : '#d97706',
    },
    role === 'scholar' ? 'scientist-pack' : isLabOrFactory ? 'adventurer-pack' : 'school-bag',
    shadowTex,
    { text: nameText, isTeammate: true },
    role === 'archaeologist' ? 'compass' : isClinic || isLabOrFactory ? 'tablet' : 'book',
  );

  if (role === 'student') {
    rig.model.scale.setScalar(0.92);
  }

  // Role-specific anatomical silhouette accents (torsoGroup-local coordinates: y in 0.0..0.52)
  if (isClinic) {
    addRoundedBox(0.11, 0.03, 0.02, 0.005, 0.1, 0.36, 0.17, 0xe11d48, rig.torsoGroup, { roughness: 0.35 });
    addRoundedBox(0.03, 0.11, 0.02, 0.005, 0.1, 0.36, 0.17, 0xe11d48, rig.torsoGroup, { roughness: 0.35 });
  } else if (isLabOrFactory) {
    addRoundedBox(0.4, 0.06, 0.27, 0.015, 0, 0.02, 0, 0xf59e0b, rig.torsoGroup, { roughness: 0.45, metalness: 0.4 });
  } else if (isFarm) {
    addRoundedBox(0.32, 0.26, 0.04, 0.01, 0, 0.18, 0.15, 0x15803d, rig.torsoGroup, { roughness: 0.78 });
  }

  return rig;
}

export function createCitizenRig(
  variant: number,
  shadowTex: THREE.Texture,
): ExplorerRig {
  const skins = ['#f0c8a8', '#dca982', '#c98a60', '#a8704a', '#e4b898'];
  const hairs = ['#1e2228', '#3c2a1f', '#5a3a24', '#262b33'];
  const jackets = ['#0284c7', '#0f766e', '#d97706', '#be123c', '#4338ca', '#15803d', '#0369a1', '#b45309'];
  const pants = ['#1e293b', '#334155', '#3f3f46', '#1e3a5f'];
  const hats: ExplorerAppearance['headwear'][] = ['none', 'cap', 'none', 'beret'];
  const eyes: ExplorerAppearance['eyewear'][] = ['none', 'glasses', 'none', 'none'];
  const outfits: OutfitStyleId[] = ['explorer-jacket', 'sport-hoodie', 'lab-coat', 'heritage-robe'];
  const rig = createExplorerRig(
    {
      skinColor: skins[variant % skins.length],
      hairColor: hairs[variant % hairs.length],
      jacketColor: jackets[variant % jackets.length],
      pantsColor: pants[variant % pants.length],
      headwear: hats[variant % hats.length],
      eyewear: eyes[variant % eyes.length],
      outfitStyle: outfits[variant % outfits.length],
      shoeStyle: variant % 2 === 0 ? 'sneakers' : 'aero-runners',
      shoeColor: variant % 3 === 0 ? '#f8fafc' : '#cbd5e1',
    },
    variant % 3 === 0 ? 'school-bag' : variant % 3 === 1 ? 'adventurer-pack' : 'scientist-pack',
    shadowTex,
    undefined,
    variant % 2 === 0 ? 'book' : 'tablet',
  );
  rig.model.scale.setScalar(0.92 + (variant % 3) * 0.05);
  return rig;
}
