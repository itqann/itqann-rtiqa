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
  chalkboardMap: THREE.CanvasTexture;
  courtMap: THREE.CanvasTexture;
  academySignMap: THREE.CanvasTexture;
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

  // 2. High-Detail Meadow Grass Texture (layered organic patches + blades + wildflowers)
  const [grC, grCtx] = makeCanvas(512, 512);
  const [grBC, grBCtx] = makeCanvas(512, 512);
  grCtx.fillStyle = '#4e7c42';
  grCtx.fillRect(0, 0, 512, 512);
  grBCtx.fillStyle = '#808080';
  grBCtx.fillRect(0, 0, 512, 512);
  // Richer organic tonal patches (warm olive + deep emerald + sunlit meadow)
  for (let i = 0; i < 48; i++) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const rad = 32 + rand() * 78;
    const grad = grCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    grad.addColorStop(
      0,
      i % 4 === 0
        ? 'rgba(50, 92, 42, 0.42)'
        : i % 4 === 1
          ? 'rgba(112, 146, 68, 0.34)'
          : i % 4 === 2
            ? 'rgba(68, 118, 54, 0.32)'
            : 'rgba(128, 140, 74, 0.22)',
    );
    grad.addColorStop(1, 'rgba(78, 124, 66, 0)');
    grCtx.fillStyle = grad;
    grCtx.beginPath();
    grCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    grCtx.fill();
  }
  grCtx.lineWidth = 1.3;
  grBCtx.lineWidth = 1.25;
  for (let i = 0; i < 12500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const lean = (rand() - 0.5) * 4.5;
    const len = 4 + rand() * 6.5;
    const g = 98 + Math.floor(rand() * 56);
    const r = 56 + Math.floor(rand() * 42);
    const b = 38 + Math.floor(rand() * 26);
    grCtx.strokeStyle = `rgba(${r},${g},${b},0.72)`;
    grCtx.beginPath();
    grCtx.moveTo(x, y);
    grCtx.lineTo(x + lean, y - len);
    grCtx.stroke();
    const bv = 92 + Math.floor(rand() * 88);
    grBCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    grBCtx.beginPath();
    grBCtx.moveTo(x, y);
    grBCtx.lineTo(x + lean, y - len);
    grBCtx.stroke();
  }
  // Tiny subtle clover & wildflower flecks for natural lawn scale
  for (let i = 0; i < 180; i++) {
    const fx = rand() * 512;
    const fy = rand() * 512;
    grCtx.fillStyle =
      i % 5 === 0
        ? 'rgba(250, 240, 175, 0.55)'
        : i % 3 === 0
          ? 'rgba(244, 248, 232, 0.45)'
          : 'rgba(138, 178, 86, 0.55)';
    grCtx.beginPath();
    grCtx.arc(fx, fy, 1.3 + rand() * 1.1, 0, Math.PI * 2);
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

  // 4. Limestone Architectural Courses (warm bevel relief + recessed mortar AO)
  const [stC, stCtx] = makeCanvas(256, 256);
  const [stBC, stBCtx] = makeCanvas(256, 256);
  stCtx.fillStyle = '#c9c1b0';
  stCtx.fillRect(0, 0, 256, 256);
  stBCtx.fillStyle = '#d4d4d4';
  stBCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    stCtx.fillStyle = 'rgba(72,66,56,0.38)';
    stCtx.fillRect(0, y, 256, 2.5);
    stBCtx.fillStyle = '#404040';
    stBCtx.fillRect(0, y, 256, 3);
    for (let col = 0; col < 5; col++) {
      const x = (col * 64 + offset) % 256;
      const shade = 200 + Math.floor(rand() * 34);
      const warm = Math.floor(rand() * 10);
      const grad = stCtx.createLinearGradient(x, y + 2, x, y + 30);
      grad.addColorStop(0, `rgb(${shade + warm},${shade - 2 + Math.floor(warm * 0.5)},${shade - 14})`);
      grad.addColorStop(1, `rgb(${shade - 14},${shade - 17},${shade - 26})`);
      stCtx.fillStyle = grad;
      stCtx.fillRect(x + 2, y + 2, 60, 28);
      // Subtle top stone edge highlight
      stCtx.fillStyle = 'rgba(255,250,238,0.22)';
      stCtx.fillRect(x + 2, y + 2, 60, 2);
      stCtx.fillStyle = 'rgba(78,70,58,0.32)';
      stCtx.fillRect(x, y, 2, 32);
      stBCtx.fillStyle = '#4a4a4a';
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

  // 13. Classroom Green Chalkboard with Science Formulas
  const [cbC, cbCtx] = makeCanvas(512, 256);
  cbCtx.fillStyle = '#1b4332';
  cbCtx.fillRect(0, 0, 512, 256);
  cbCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  cbCtx.lineWidth = 2;
  for (let i = 0; i < 60; i++) {
    cbCtx.beginPath();
    cbCtx.moveTo(rand() * 512, rand() * 256);
    cbCtx.lineTo(rand() * 512, rand() * 256);
    cbCtx.stroke();
  }
  cbCtx.strokeStyle = '#9c6644';
  cbCtx.lineWidth = 14;
  cbCtx.strokeRect(7, 7, 498, 242);
  cbCtx.fillStyle = '#fefae0';
  cbCtx.font = 'bold 28px "Cairo", "Plus Jakarta Sans", sans-serif';
  cbCtx.textAlign = 'center';
  cbCtx.fillText('أكاديمية رتقاء العلمية', 256, 56);
  cbCtx.font = 'bold 22px monospace';
  cbCtx.fillStyle = '#a8dadc';
  cbCtx.textAlign = 'left';
  cbCtx.fillText('F = m · a', 44, 118);
  cbCtx.fillText('V = I · R', 44, 162);
  cbCtx.fillText('E = m·c²', 44, 206);
  cbCtx.strokeStyle = '#fde68a';
  cbCtx.lineWidth = 3;
  cbCtx.beginPath();
  cbCtx.moveTo(310, 195);
  cbCtx.lineTo(435, 195);
  cbCtx.lineTo(310, 105);
  cbCtx.closePath();
  cbCtx.stroke();
  cbCtx.font = 'bold 18px monospace';
  cbCtx.fillStyle = '#fde68a';
  cbCtx.fillText('a²+b²=c²', 345, 132);
  cbCtx.strokeStyle = '#67e8f9';
  cbCtx.beginPath();
  for (let x = 0; x <= 140; x += 6) {
    const sy = 212 + Math.sin(x * 0.14) * 14;
    if (x === 0) cbCtx.moveTo(310 + x, sy);
    else cbCtx.lineTo(310 + x, sy);
  }
  cbCtx.stroke();

  // 14. Academy Sports Court Texture (basketball/futsal lines)
  const [ctC, ctCtx] = makeCanvas(512, 256);
  ctCtx.fillStyle = '#1e5f74';
  ctCtx.fillRect(0, 0, 512, 256);
  ctCtx.fillStyle = '#256f87';
  ctCtx.fillRect(16, 16, 480, 224);
  ctCtx.fillStyle = '#c86b3a';
  ctCtx.fillRect(16, 76, 86, 104);
  ctCtx.fillRect(410, 76, 86, 104);
  ctCtx.strokeStyle = '#f8fafc';
  ctCtx.lineWidth = 5;
  ctCtx.strokeRect(16, 16, 480, 224);
  ctCtx.beginPath();
  ctCtx.moveTo(256, 16);
  ctCtx.lineTo(256, 240);
  ctCtx.stroke();
  ctCtx.beginPath();
  ctCtx.arc(256, 128, 36, 0, Math.PI * 2);
  ctCtx.stroke();
  ctCtx.strokeRect(16, 76, 86, 104);
  ctCtx.strokeRect(410, 76, 86, 104);
  ctCtx.beginPath();
  ctCtx.arc(102, 128, 30, -Math.PI / 2, Math.PI / 2);
  ctCtx.stroke();
  ctCtx.beginPath();
  ctCtx.arc(410, 128, 30, Math.PI / 2, -Math.PI / 2);
  ctCtx.stroke();

  // 15. Grand Academy Facade Sign Crest
  const [sgC, sgCtx] = makeCanvas(512, 160);
  sgCtx.fillStyle = '#0f2936';
  sgCtx.fillRect(0, 0, 512, 160);
  sgCtx.strokeStyle = '#f59e0b';
  sgCtx.lineWidth = 8;
  sgCtx.strokeRect(8, 8, 496, 144);
  sgCtx.strokeStyle = '#2dd4bf';
  sgCtx.lineWidth = 2;
  sgCtx.strokeRect(18, 18, 476, 124);
  sgCtx.fillStyle = '#f8fafc';
  sgCtx.font = 'bold 42px "Cairo", "Plus Jakarta Sans", sans-serif';
  sgCtx.textAlign = 'center';
  sgCtx.textBaseline = 'middle';
  sgCtx.fillText('أكاديمية رتقاء', 256, 66);
  sgCtx.fillStyle = '#5eead4';
  sgCtx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
  sgCtx.fillText('RTIQA SCIENCE ACADEMY', 256, 114);

  const asphaltMap = finalizeTex(asphC, { repeatX: 8, repeatY: 1, anisotropy: aniso });
  const asphaltBump = finalizeTex(asphBC, { repeatX: 8, repeatY: 1, srgb: false });
  const grassMap = finalizeTex(grC, { repeatX: 30, repeatY: 30, anisotropy: aniso });
  const grassBump = finalizeTex(grBC, { repeatX: 30, repeatY: 30, srgb: false });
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
  const chalkboardMap = finalizeTex(cbC, { repeatX: 1, repeatY: 1, anisotropy: aniso });
  const courtMap = finalizeTex(ctC, { repeatX: 1, repeatY: 1, anisotropy: aniso });
  const academySignMap = finalizeTex(sgC, { repeatX: 1, repeatY: 1, anisotropy: aniso });
  chalkboardMap.wrapS = chalkboardMap.wrapT = THREE.ClampToEdgeWrapping;
  courtMap.wrapS = courtMap.wrapT = THREE.ClampToEdgeWrapping;
  academySignMap.wrapS = academySignMap.wrapT = THREE.ClampToEdgeWrapping;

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
    chalkboardMap,
    courtMap,
    academySignMap,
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
    chalkboardMap,
    courtMap,
    academySignMap,
    contactShadow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
