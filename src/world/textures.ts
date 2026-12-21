import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  fabricMap: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  metalMap: THREE.CanvasTexture;
  windowMap: THREE.CanvasTexture;
  windowEmissiveMap: THREE.CanvasTexture;
  solarMap: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  terracottaMap: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  opts?: { repeatX?: number; repeatY?: number; srgb?: boolean; anisotropy?: number },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts?.repeatX || opts?.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  if (opts?.anisotropy) {
    tex.anisotropy = opts.anisotropy;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const rand = seededRand(4217);

  // 1. Asphalt Road + Aggregate Grain
  const [asphC, asphCtx] = makeCanvas(256, 256);
  const [asphBC, asphBCtx] = makeCanvas(256, 256);
  asphCtx.fillStyle = '#333b42';
  asphCtx.fillRect(0, 0, 256, 256);
  asphBCtx.fillStyle = '#7f7f7f';
  asphBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const v = 38 + Math.floor(rand() * 38);
    asphCtx.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
    asphCtx.fillRect(x, y, 2, 2);
    const bv = 90 + Math.floor(rand() * 90);
    asphBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    asphBCtx.fillRect(x, y, 2, 2);
  }
  // Subtle tire wear bands
  asphCtx.fillStyle = 'rgba(18,22,26,0.22)';
  asphCtx.fillRect(36, 0, 44, 256);
  asphCtx.fillRect(176, 0, 44, 256);

  // 2. Meadow Grass Texture
  const [grC, grCtx] = makeCanvas(256, 256);
  const [grBC, grBCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#5f8452';
  grCtx.fillRect(0, 0, 256, 256);
  grBCtx.fillStyle = '#808080';
  grBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const g = 105 + Math.floor(rand() * 48);
    const r = 72 + Math.floor(rand() * 36);
    const b = 58 + Math.floor(rand() * 28);
    grCtx.fillStyle = `rgb(${r},${g},${b})`;
    grCtx.fillRect(x, y, 2 + rand() * 2, 3 + rand() * 4);
    const bv = 95 + Math.floor(rand() * 85);
    grBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    grBCtx.fillRect(x, y, 2, 3);
  }
  // Soft organic soil patches
  for (let i = 0; i < 18; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const rad = 16 + rand() * 34;
    const grad = grCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(72, 108, 60, 0.35)' : 'rgba(130, 145, 86, 0.25)');
    grad.addColorStop(1, 'rgba(95, 132, 82, 0)');
    grCtx.fillStyle = grad;
    grCtx.beginPath();
    grCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    grCtx.fill();
  }

  // 3. Coastal Sand Ripple
  const [sdC, sdCtx] = makeCanvas(256, 256);
  sdCtx.fillStyle = '#d4be8e';
  sdCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    sdCtx.fillStyle = 'rgba(255,244,214,0.16)';
    sdCtx.fillRect(0, y, 256, 5);
    sdCtx.fillStyle = 'rgba(165,135,88,0.12)';
    sdCtx.fillRect(0, y + 6, 256, 4);
  }
  for (let i = 0; i < 2000; i++) {
    const v = rand() > 0.5 ? 'rgba(255,250,235,0.22)' : 'rgba(130,104,68,0.2)';
    sdCtx.fillStyle = v;
    sdCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  // 4. Limestone Architectural Courses
  const [stC, stCtx] = makeCanvas(256, 256);
  const [stBC, stBCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#dcd7c9';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#c8c8c8';
  stBCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    stCtx.fillStyle = 'rgba(110,104,92,0.22)';
    stCtx.fillRect(0, y, 256, 2);
    stBCtx.fillStyle = '#555555';
    stBCtx.fillRect(0, y, 256, 3);
    for (let col = 0; col < 5; col++) {
      const x = (col * 64 + offset) % 256;
      const shade = 205 + Math.floor(rand() * 28);
      stCtx.fillStyle = `rgb(${shade},${shade - 4},${shade - 12})`;
      stCtx.fillRect(x + 2, y + 2, 60, 29);
      stCtx.fillStyle = 'rgba(110,104,92,0.18)';
      stCtx.fillRect(x, y, 2, 32);
      stBCtx.fillStyle = '#5a5a5a';
      stBCtx.fillRect(x, y, 2, 32);
    }
  }

  // 5. Warm Wood Plank Texture
  const [wdC, wdCtx] = makeCanvas(256, 256);
  const [wdBC, wdBCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#8b633c';
  wdCtx.fillRect(0, 0, 256, 256);
  wdBCtx.fillStyle = '#b0b0b0';
  wdBCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const y = p * 32;
    const base = 122 + Math.floor(rand() * 30);
    wdCtx.fillStyle = `rgb(${base},${Math.round(base * 0.72)},${Math.round(base * 0.44)})`;
    wdCtx.fillRect(0, y + 1, 256, 30);
    for (let g = 0; g < 18; g++) {
      wdCtx.fillStyle = `rgba(60,36,18,${0.08 + rand() * 0.14})`;
      wdCtx.fillRect(0, y + rand() * 30, 256, 1.5);
    }
    wdCtx.fillStyle = 'rgba(42,26,12,0.55)';
    wdCtx.fillRect(0, y, 256, 2);
    wdBCtx.fillStyle = '#383838';
    wdBCtx.fillRect(0, y, 256, 2);
  }

  // 6. Woven Fabric (jackets & backpacks)
  const [fbC, fbCtx] = makeCanvas(128, 128);
  const [fbBC, fbBCtx] = makeCanvas(128, 128);
  fbCtx.fillStyle = '#eceff1';
  fbCtx.fillRect(0, 0, 128, 128);
  fbBCtx.fillStyle = '#808080';
  fbBCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      fbCtx.fillStyle = alt ? 'rgba(255,255,255,0.14)' : 'rgba(20,30,40,0.09)';
      fbCtx.fillRect(x, y, 3, 2);
      fbBCtx.fillStyle = alt ? '#c2c2c2' : '#5e5e5e';
      fbBCtx.fillRect(x, y, 3, 3);
    }
  }

  // 7. Brushed Alloy Metal
  const [mtC, mtCtx] = makeCanvas(256, 256);
  mtCtx.fillStyle = '#cfd8dc';
  mtCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const v = 195 + Math.floor(rand() * 35);
    mtCtx.fillStyle = `rgba(${v},${v + 4},${v + 8},0.35)`;
    mtCtx.fillRect(0, y, 256, 1);
  }
  // Subtle panel seam
  mtCtx.strokeStyle = 'rgba(40,56,68,0.22)';
  mtCtx.lineWidth = 2;
  mtCtx.strokeRect(4, 4, 248, 248);

  // 8. Modern Glass Curtain Wall Facade
  const [winC, winCtx] = makeCanvas(256, 256);
  const [winEC, winECtx] = makeCanvas(256, 256);
  winCtx.fillStyle = '#b9c6cc';
  winCtx.fillRect(0, 0, 256, 256);
  winECtx.fillStyle = '#000000';
  winECtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 4; col++) {
      const wx = 12 + col * 62;
      const wy = 10 + r * 41;
      const grad = winCtx.createLinearGradient(wx, wy, wx, wy + 29);
      grad.addColorStop(0, '#4d7c91');
      grad.addColorStop(0.4, '#244150');
      grad.addColorStop(1, '#1a2f3a');
      winCtx.fillStyle = grad;
      winCtx.fillRect(wx, wy, 46, 29);
      // Sky highlight streak
      winCtx.fillStyle = 'rgba(195,238,255,0.28)';
      winCtx.fillRect(wx + 2, wy + 2, 42, 6);
      // Mullion frame
      winCtx.fillStyle = '#6c7c85';
      winCtx.fillRect(wx + 22, wy, 2, 29);
      if ((r * 5 + col * 3) % 3 !== 0) {
        winECtx.fillStyle = (r + col) % 2 === 0 ? '#ffd285' : '#9ee6ff';
        winECtx.fillRect(wx + 2, wy + 2, 19, 25);
        winECtx.fillRect(wx + 25, wy + 2, 19, 25);
      }
    }
  }

  // 9. Solar Cell Matrix
  const [solC, solCtx] = makeCanvas(128, 128);
  solCtx.fillStyle = '#0a2d5a';
  solCtx.fillRect(0, 0, 128, 128);
  solCtx.strokeStyle = '#7dd3fc';
  solCtx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    solCtx.beginPath();
    solCtx.moveTo(i, 0);
    solCtx.lineTo(i, 128);
    solCtx.stroke();
    solCtx.beginPath();
    solCtx.moveTo(0, i);
    solCtx.lineTo(128, i);
    solCtx.stroke();
  }
  solCtx.strokeStyle = 'rgba(186,230,253,0.35)';
  solCtx.lineWidth = 1;
  for (let i = 16; i < 128; i += 32) {
    solCtx.beginPath();
    solCtx.moveTo(i, 0);
    solCtx.lineTo(i, 128);
    solCtx.stroke();
  }

  // 10. Animated Rippled Water + Bump
  const [waC, waCtx] = makeCanvas(256, 256);
  const [waBC, waBCtx] = makeCanvas(256, 256);
  waCtx.fillStyle = '#187092';
  waCtx.fillRect(0, 0, 256, 256);
  waBCtx.fillStyle = '#808080';
  waBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    waCtx.strokeStyle = 'rgba(175, 232, 255, 0.25)';
    waCtx.lineWidth = 3;
    waCtx.beginPath();
    waBCtx.strokeStyle = '#dcdcdc';
    waBCtx.lineWidth = 4;
    waBCtx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4 + y * 0.25) * 4;
      if (x === 0) {
        waCtx.moveTo(x, wy);
        waBCtx.moveTo(x, wy);
      } else {
        waCtx.lineTo(x, wy);
        waBCtx.lineTo(x, wy);
      }
    }
    waCtx.stroke();
    waBCtx.stroke();
  }

  // 11. Terracotta Village Roof Tiles
  const [tcC, tcCtx] = makeCanvas(128, 128);
  tcCtx.fillStyle = '#b45a3c';
  tcCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      tcCtx.fillStyle = (x + y) % 32 === 0 ? '#c46a49' : '#a14c31';
      tcCtx.beginPath();
      tcCtx.arc(x + 8, y + 8, 8, 0, Math.PI, false);
      tcCtx.fill();
      tcCtx.strokeStyle = 'rgba(65,24,14,0.35)';
      tcCtx.lineWidth = 1.5;
      tcCtx.stroke();
    }
  }

  // 12. Soft Radial Ground Contact Shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 58);
  shGrad.addColorStop(0, 'rgba(8, 16, 18, 0.54)');
  shGrad.addColorStop(0.55, 'rgba(8, 16, 18, 0.22)');
  shGrad.addColorStop(1, 'rgba(8, 16, 18, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);

  const asphaltMap = finalizeTex(asphC, { repeatX: 8, repeatY: 1, anisotropy: aniso });
  const asphaltBump = finalizeTex(asphBC, { repeatX: 8, repeatY: 1, srgb: false });
  const grassMap = finalizeTex(grC, { repeatX: 16, repeatY: 16, anisotropy: aniso });
  const grassBump = finalizeTex(grBC, { repeatX: 16, repeatY: 16, srgb: false });
  const sandMap = finalizeTex(sdC, { repeatX: 14, repeatY: 14, anisotropy: aniso });
  const stoneMap = finalizeTex(stC, { repeatX: 2, repeatY: 2, anisotropy: aniso });
  const stoneBump = finalizeTex(stBC, { repeatX: 2, repeatY: 2, srgb: false });
  const woodMap = finalizeTex(wdC, { repeatX: 2, repeatY: 2, anisotropy: aniso });
  const woodBump = finalizeTex(wdBC, { repeatX: 2, repeatY: 2, srgb: false });
  const fabricMap = finalizeTex(fbC, { repeatX: 2, repeatY: 2, anisotropy: aniso });
  const fabricBump = finalizeTex(fbBC, { repeatX: 2, repeatY: 2, srgb: false });
  const metalMap = finalizeTex(mtC, { repeatX: 1, repeatY: 1, anisotropy: aniso });
  const windowMap = finalizeTex(winC, { repeatX: 1, repeatY: 1, anisotropy: aniso });
  const windowEmissiveMap = finalizeTex(winEC, { repeatX: 1, repeatY: 1 });
  const solarMap = finalizeTex(solC, { repeatX: 1, repeatY: 1, anisotropy: aniso });
  const waterMap = finalizeTex(waC, { repeatX: 10, repeatY: 1, anisotropy: aniso });
  const waterBump = finalizeTex(waBC, { repeatX: 10, repeatY: 1, srgb: false });
  const terracottaMap = finalizeTex(tcC, { repeatX: 3, repeatY: 2, anisotropy: aniso });

  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const all = [
    asphaltMap,
    asphaltBump,
    grassMap,
    grassBump,
    sandMap,
    stoneMap,
    stoneBump,
    woodMap,
    woodBump,
    fabricMap,
    fabricBump,
    metalMap,
    windowMap,
    windowEmissiveMap,
    solarMap,
    waterMap,
    waterBump,
    terracottaMap,
    contactShadow,
  ];

  return {
    asphaltMap,
    asphaltBump,
    grassMap,
    grassBump,
    sandMap,
    stoneMap,
    stoneBump,
    woodMap,
    woodBump,
    fabricMap,
    fabricBump,
    metalMap,
    windowMap,
    windowEmissiveMap,
    solarMap,
    waterMap,
    waterBump,
    terracottaMap,
    contactShadow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
