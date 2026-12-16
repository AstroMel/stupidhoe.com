import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ─────────────────────────── basics ─────────────────────────── */
const V3 = THREE.Vector3, C = (h) => new THREE.Color(h);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
let seed = 1990;
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + rnd() * (b - a);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

const PAL = ['#ffb3d9', '#ffd1b8', '#b8f5e1', '#d4c1ff', '#fff0b3', '#ffb0a8', '#aeeaff', '#ffc6e8'];
const NEON = ['#ff4fa3', '#4ff1ff', '#b98cff', '#ff9a5c', '#5dffc2'];

/* land extents (x east, z north–south). Ocean east of x=50, bay west of x=-70 */
const LAND = { x0: -70, x1: 50, z0: -170, z1: 170 };
const ROAD_W = 6;

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.3, 2400);
scene.fog = new THREE.FogExp2(0xffb8a8, 0.0032);

/* ─────────────────────────── sky ─────────────────────────── */
const SUN_DIR = new V3(-0.92, 0.17, -0.22).normalize();
const SK = {
  hor: [C('#ffbfa3'), C('#ff5fb0')], mid: [C('#ff7cc4'), C('#5a2a8a')], top: [C('#7e60cf'), C('#0b0533')],
  deep: [C('#1ba7b8'), C('#1a2670')], shallow: [C('#72f2dc'), C('#8a6cff')],
};
const U = {
  uHor: { value: SK.hor[0].clone() }, uMid: { value: SK.mid[0].clone() }, uTop: { value: SK.top[0].clone() },
  uMix: { value: 0 }, uTime: { value: 0 }, uSunDir: { value: SUN_DIR },
};
const SKY_CHUNK = /* glsl */`
uniform vec3 uHor, uMid, uTop; uniform float uMix, uTime; uniform vec3 uSunDir;
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.22, h));
  return mix(c, uTop, smoothstep(0.12, 0.8, h));
}
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1200, 40, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: SKY_CHUNK + /* glsl */`
    varying vec3 vDir;
    void main(){
      vec3 d = normalize(vDir);
      vec3 col = skyBase(d);
      if(d.y < 0.0) col = mix(uHor, uHor*0.6, clamp(-d.y*6.0,0.0,1.0));
      // stars appear with dusk
      vec2 sp = d.xz/(abs(d.y)+0.35)*90.0; float st = hash21(floor(sp));
      float tw = 0.6+0.4*sin(uTime*2.0+st*50.0);
      col += step(0.985, st) * tw * smoothstep(0.08,0.4,d.y) * uMix * vec3(1.0,0.92,1.0) * 1.6;
      // soft dreamy clouds
      if(d.y > 0.01){
        vec2 cp = d.xz/(d.y+0.22)*1.35 + vec2(uTime*0.006, uTime*0.003);
        float cl = smoothstep(0.48, 0.95, fbm(cp));
        vec3 lit = mix(vec3(1.0,0.78,0.82), vec3(0.62,0.40,0.78), uMix);
        float sunSide = pow(max(dot(normalize(vec3(d.x,0.0,d.z)), normalize(vec3(uSunDir.x,0.0,uSunDir.z))),0.0),3.0);
        lit = mix(lit*0.85, lit*1.25 + vec3(0.25,0.08,0.0), sunSide);
        col = mix(col, lit, cl*0.78*smoothstep(0.01,0.14,d.y));
      }
      // retro striped sun
      float sd = dot(d, uSunDir);
      float sunY = uSunDir.y - uMix*0.10;
      vec3 sdir = normalize(vec3(uSunDir.x, sunY, uSunDir.z));
      sd = dot(d, sdir);
      float R = 0.0075 + 0.0;
      float disc = smoothstep(1.0-R*1.0, 1.0-R*0.8, sd);
      float sy = (d.y - sdir.y) / 0.095;
      float gap = smoothstep(0.2, -0.9, sy) * 0.62;
      float stripe = step(gap, fract(sy*5.5));
      disc *= (sy > 0.2) ? 1.0 : stripe;
      vec3 sunCol = mix(vec3(1.0,0.35,0.62), vec3(1.0,0.93,0.55), smoothstep(-0.9,0.9,sy));
      col += sunCol * disc * 2.2 * (1.0 - uMix*0.35);
      col += vec3(1.0,0.55,0.55) * pow(max(sd,0.0), 40.0) * 0.55 + vec3(1.0,0.4,0.7) * pow(max(sd,0.0), 6.0) * 0.20;
      gl_FragColor = vec4(col, 1.0);
    }`,
  })
);
sky.renderOrder = -10;
scene.add(sky);

/* ─────────────────────────── lights ─────────────────────────── */
const hemi = new THREE.HemisphereLight(0xffb6dc, 0x8a6fd0, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffa987, 2.2);
sun.position.copy(SUN_DIR).multiplyScalar(300);
scene.add(sun);
const glowLight = new THREE.PointLight(0xff8ccf, 6, 14, 2);
scene.add(glowLight);

/* ─────────────────────────── water ─────────────────────────── */
const waterU = { ...U, uCam: { value: new V3() }, uDeep: { value: SK.deep[0].clone() }, uShallow: { value: SK.shallow[0].clone() }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.0032 } };
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(3600, 3600).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: waterU, transparent: false,
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: SKY_CHUNK + /* glsl */`
    uniform vec3 uCam, uDeep, uShallow, uFog; uniform float uFogD; varying vec3 vW;
    void main(){
      vec2 p = vW.xz; float t = uTime;
      float dx = cos(p.x*0.22+t*0.7)*0.22 + cos(p.x*0.9+p.y*0.6-t*1.3)*0.10 + cos(p.x*2.3-p.y*1.7+t*2.1)*0.05;
      float dz = cos(p.y*0.31-t*0.6)*0.22 + cos(p.y*1.1-p.x*0.5+t*1.1)*0.10 + cos(p.y*2.7+p.x*1.9-t*1.8)*0.05;
      vec3 n = normalize(vec3(-dx, 1.0, -dz));
      vec3 V = normalize(uCam - vW);
      float fres = pow(1.0 - max(dot(n,V),0.0), 3.0);
      vec3 R = reflect(-V, n); R.y = abs(R.y);
      float shore = max(max(p.x-50.0, -70.0-p.x), 0.0);
      vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 55.0, shore));
      vec3 refl = skyBase(R);
      col = mix(col, refl, clamp(0.30 + fres*0.75, 0.0, 1.0));
      // glitter path from the low sun + soft sparkles
      float g = pow(max(dot(R, uSunDir),0.0), 260.0) * 3.2 + pow(max(dot(R, uSunDir),0.0), 18.0)*0.35;
      col += vec3(1.0,0.72,0.6) * g * (1.0-uMix*0.4);
      float sp = step(0.992, hash21(floor(p*2.2 + floor(t*3.0)))) * 0.5;
      col += vec3(1.0,0.9,1.0) * sp * (0.35 + uMix*0.5) * smoothstep(5.0,60.0,shore);
      // foam on both shores
      float edge = p.x > 0.0 ? p.x - 50.0 : -70.0 - p.x;
      float wob = sin(p.y*0.18 + t*0.9)*1.6 + sin(p.y*0.5 - t*1.4)*0.5;
      float foam = smoothstep(2.2, 0.0, abs(edge - 1.0 - wob - sin(t*0.6)*1.2)) * 0.8 + smoothstep(1.6, 0.0, edge)*0.5;
      col = mix(col, vec3(1.0,0.95,0.98), clamp(foam,0.0,1.0)*(p.x>-71.0 && p.x<51.0 ? 0.0 : 1.0));
      float dist = length(uCam - vW);
      float f = 1.0 - exp(-pow(dist*uFogD, 2.0));
      gl_FragColor = vec4(mix(col, uFog, clamp(f,0.0,1.0)), 1.0);
    }`,
  })
);
water.position.y = -0.35;
scene.add(water);

/* ─────────────────────────── helpers: textures ─────────────────────────── */
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }
function glowTex() {
  const [c, g] = cvs(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const GLOW = glowTex();

/* ground: one strip texture across x, tiled along z */
const groundTex = (() => {
  const W = 2048, H = 256, [c, g] = cvs(W, H);
  const X = (x) => ((x - LAND.x0) / (LAND.x1 - LAND.x0)) * W;
  const band = (a, b, col) => { g.fillStyle = col; g.fillRect(X(a), 0, X(b) - X(a), H); };
  band(-70, -10, '#e9d6ea'); band(-10, -6, '#f6d8e6'); band(-6, 6, '#463a5e'); band(6, 9.5, '#f6d8e6');
  band(9.5, 25, '#a9e8c9'); band(25, 46, '#fbe3c8'); band(46, 50, '#e0b09b');
  // sand grain & lawn speckle
  for (let i = 0; i < 26000; i++) { const x = rr(25, 46), y = rr(0, H); g.fillStyle = `rgba(${200 + rr(0, 40)},${170 + rr(0, 40)},${140 + rr(0, 30)},.35)`; g.fillRect(X(x), y, 2, 2); }
  for (let i = 0; i < 14000; i++) { const x = rr(9.5, 25), y = rr(0, H); g.fillStyle = `rgba(${120 + rr(0, 50)},${200 + rr(0, 40)},${160 + rr(0, 30)},.3)`; g.fillRect(X(x), y, 2, 3); }
  for (let i = 0; i < 9000; i++) { const x = rr(-6, 6), y = rr(0, H); g.fillStyle = `rgba(255,255,255,${rr(0.02, 0.08)})`; g.fillRect(X(x), y, 2, 2); }
  // sidewalks: tile seams
  g.strokeStyle = 'rgba(160,120,160,.35)'; g.lineWidth = 2;
  [[-10, -6], [6, 9.5]].forEach(([a, b]) => { for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(X(a), y); g.lineTo(X(b), y); g.stroke(); } });
  // curb lines
  [[-6.1, '#ffffff'], [6.1, '#ffffff']].forEach(([x, col]) => { g.fillStyle = col; g.globalAlpha = .55; g.fillRect(X(x) - 3, 0, 6, H); g.globalAlpha = 1; });
  // dashed centre line + lane marks
  g.fillStyle = '#ffd9ef'; g.fillRect(X(-0.12), 0, X(0.12) - X(-0.12), H * 0.5);
  g.fillStyle = 'rgba(255,255,255,.55)'; [-3, 3].forEach((x) => g.fillRect(X(x) - 2, 0, 4, H * 0.3));
  // park path
  g.fillStyle = 'rgba(255,230,240,.7)'; g.fillRect(X(15.5), 0, X(18.5) - X(15.5), H);
  const t = tex(c, 1, LAND.z1 * 2 / 16); return t;
})();
const land = new THREE.Mesh(new THREE.PlaneGeometry(LAND.x1 - LAND.x0, LAND.z1 - LAND.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
land.position.set((LAND.x0 + LAND.x1) / 2, 0, 0);
scene.add(land);
const landBase = new THREE.Mesh(new THREE.BoxGeometry(LAND.x1 - LAND.x0, 2, LAND.z1 - LAND.z0), new THREE.MeshStandardMaterial({ color: 0xe2b9a8, roughness: 1 }));
landBase.position.set((LAND.x0 + LAND.x1) / 2, -1.02, 0);
scene.add(landBase);

/* ─────────────────────────── art deco hotels ─────────────────────────── */
const windowMats = [];
const colliders = []; // {x0,x1,z0,z1,h}
const roofs = []; // for orb placement
const signMats = [];

function facade(baseHex) {
  const S = 256, [a, ga] = cvs(S, S), [e, ge] = cvs(S, S);
  ga.fillStyle = baseHex; ga.fillRect(0, 0, S, S); ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  const col = new THREE.Color(baseHex), hsl = {}; col.getHSL(hsl);
  const band = '#' + new THREE.Color().setHSL(hsl.h, hsl.s * 0.9, clamp(hsl.l - 0.12, 0, 1)).getHexString();
  const cell = 64;
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const x = q * cell + 17, y = r * cell + 14;
    const lit = rnd() < 0.32;
    const gr = ga.createLinearGradient(0, y, 0, y + 36); gr.addColorStop(0, '#5b63a8'); gr.addColorStop(1, '#232c62');
    ga.fillStyle = gr; ga.fillRect(x, y, 30, 36);
    ga.fillStyle = 'rgba(255,255,255,.5)'; ga.fillRect(x, y + 34, 30, 3); // sill
    ga.fillStyle = band; ga.fillRect(x - 3, y - 4, 36, 3); // lintel
    if (lit) { ge.fillStyle = pick(['#ffcf8a', '#ff9fd0', '#ffe8b0', '#9ff0ff']); ge.fillRect(x + 2, y + 2, 26, 32); ga.fillStyle = ge.fillStyle; ga.globalAlpha = .55; ga.fillRect(x + 2, y + 2, 26, 32); ga.globalAlpha = 1; }
  }
  for (let r = 0; r < 4; r++) { ga.fillStyle = band; ga.fillRect(0, r * cell + 60, S, 4); ga.fillStyle = 'rgba(255,255,255,.35)'; ga.fillRect(0, r * cell + 56, S, 2); }
  return [a, e];
}
const facadeCache = new Map();
function facadeMat(hex, w, h) {
  if (!facadeCache.has(hex)) facadeCache.set(hex, facade(hex));
  const [a, e] = facadeCache.get(hex);
  const rx = Math.max(1, Math.round(w / 13)), ry = Math.max(1, Math.round(h / 12.5));
  const m = new THREE.MeshStandardMaterial({ map: tex(a, rx, ry), emissive: 0xffffff, emissiveMap: tex(e, rx, ry), emissiveIntensity: 0.15, roughness: 0.85 });
  windowMats.push(m); return m;
}
function signTexture(text, color, w = 512, h = 160, vertical = false) {
  const [c, g] = cvs(w, h); g.clearRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = vertical ? `600 ${h * 0.22}px Montserrat, sans-serif` : `italic 400 ${h * 0.62}px "Brush Script MT","Snell Roundhand","Segoe Script",cursive`;
  if (vertical) { const ch = text.toUpperCase().split(''); ch.forEach((l, i) => { g.shadowColor = color; g.shadowBlur = 22; g.fillStyle = '#fff'; g.fillText(l, w / 2, (i + 0.8) * (h / (ch.length + 0.6))); g.shadowBlur = 8; g.lineWidth = 2; g.strokeStyle = color; g.strokeText(l, w / 2, (i + 0.8) * (h / (ch.length + 0.6))); }); }
  else {
    for (const [b, lw] of [[34, 0], [16, 0], [6, 3]]) { g.shadowColor = color; g.shadowBlur = b; g.lineWidth = lw; g.strokeStyle = color; g.fillStyle = (lw || b > 20) ? color : '#fff'; if (lw) g.strokeText(text, w / 2, h / 2); g.fillText(text, w / 2, h / 2); }
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function neonBasic(hex, k = 2.4) { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false }); signMats.push({ m, k, hex }); return m; }

const NAMES = ['Casa Luna', 'Aurora', 'Mirage', 'The Pearl', 'Seashell', 'Palmetto', 'Coral Deco', 'Starlite', 'Rosewater', 'Lilac Court', 'Opal', 'Sirena', 'Marlin', 'Halcyon'];
const HOTELS = [];
function hotel(cx, cz, w, d, h, opts = {}) {
  const g = new THREE.Group();
  const base = opts.color || pick(PAL);
  const x0 = cx - d / 2, x1 = cx + d / 2, z0 = cz - w / 2, z1 = cz + w / 2;
  const sideMat = facadeMat(base, w, h), endMat = facadeMat(base, d, h);
  const roofMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(base).multiplyScalar(0.92), roughness: 1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), [sideMat, endMat, roofMat, roofMat, endMat, endMat]);
  // materials: px, nx → sides along z (width=w) ; pz,nz → ends (width=d)
  body.material = [sideMat, sideMat, roofMat, roofMat, endMat, endMat];
  body.position.set(cx, h / 2, cz); g.add(body);
  const trim = pick(NEON), trim2 = pick(NEON.filter((n) => n !== trim));
  const cream = new THREE.MeshStandardMaterial({ color: 0xfff4ea, roughness: 0.8 });
  if (opts.detail !== false) {
    // eyebrows (shading ledges) on the east face
    const floors = Math.floor(h / 3.4);
    for (let f = 1; f < Math.min(floors, 5); f++) {
      const led = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, w + 0.5), cream); led.position.set(x1 + 0.7, f * (h / floors) - 0.2, cz); g.add(led);
    }
    // stepped central tower
    const th = h * rr(0.35, 0.6), tw = w * rr(0.32, 0.45), td = d * rr(0.5, 0.7);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(td, th, tw), [endMat, endMat, roofMat, roofMat, sideMat, sideMat]);
    tower.position.set(x1 - td / 2 - 0.5, h + th / 2, cz + rr(-w * 0.15, w * 0.15)); g.add(tower);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(td + 0.8, 0.4, tw + 0.8), cream); cap.position.set(tower.position.x, h + th + 0.2, tower.position.z); g.add(cap);
    // neon outline of the rooftop edge (east + ends)
    const n1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, w + 0.3), neonBasic(trim)); n1.position.set(x1 + 0.1, h + 0.12, cz); g.add(n1);
    const n2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, w + 0.3), neonBasic(trim2)); n2.position.set(x1 + 0.1, h * 0.55, cz); g.add(n2);
    // vertical fin sign + spire
    const spireX = x1 - 1.2, spireZ = cz + rr(-w * 0.3, w * 0.3);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7, 1.2), new THREE.MeshStandardMaterial({ color: base, roughness: 0.7 }));
    fin.position.set(spireX, h + th + 3.8, spireZ); g.add(fin);
    const finTex = signTexture(opts.name || pick(NAMES), '#ff4fa3', 120, 560, true);
    const finMat = new THREE.MeshBasicMaterial({ map: finTex, transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(2, 2, 2) });
    const finSign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7.6), finMat); finSign.position.set(spireX + 0.2, h + th + 3.8, spireZ); finSign.rotation.y = Math.PI / 2; g.add(finSign);
    const finSign2 = finSign.clone(); finSign2.position.x = spireX - 0.2; finSign2.rotation.y = -Math.PI / 2; g.add(finSign2);
    // canopy sign over the entrance
    const col = pick(NEON); const stex = signTexture(opts.name || pick(NAMES), col);
    const sm = new THREE.MeshBasicMaterial({ map: stex, transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(1.8, 1.8, 1.8) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.7, 10), Math.min(w * 0.7, 10) * 0.31), sm);
    sign.position.set(x1 + 1.55, 5.1, cz); sign.rotation.y = Math.PI / 2; g.add(sign);
    // porch: low colonnade
    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, w * 0.8), cream); porch.position.set(x1 + 1.3, 4.2, cz); g.add(porch);
    const cols = Math.max(3, Math.floor(w / 3.2));
    for (let i = 0; i < cols; i++) { const cz2 = cz - (w * 0.8) / 2 + 0.4 + (i * (w * 0.8 - 0.8)) / (cols - 1); const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.1, 8), cream); pc.position.set(x1 + 2.4, 2.1, cz2); g.add(pc); }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, w * 0.8), neonBasic(trim2, 2)); stripe.position.set(x1 + 2.62, 4.05, cz); g.add(stripe);
    roofs.push({ x: x1 - td / 2 - 0.5, y: h + th + 12, z: tower.position.z, name: opts.name });
  }
  scene.add(g);
  colliders.push({ x0, x1: x1 + 2.7, z0, z1, h: h + 1 });
  HOTELS.push({ cx, cz, w, d, h });
  return g;
}

(function buildStrip() {
  let z = -158, i = 0;
  const used = new Set();
  while (z < 150) {
    const w = rr(15, 24), d = rr(14, 20), h = rr(9, 24);
    const nm = NAMES[i % NAMES.length]; i++;
    hotel(-11.5 - d / 2 - rr(0, 1.5), z + w / 2, w, d, h, { name: nm });
    z += w + rr(2.5, 5);
  }
  // back row, plain, taller — a deco-ish wall of blocks behind
  z = -160;
  while (z < 160) {
    const w = rr(18, 30), d = rr(14, 22), h = rr(22, 46);
    hotel(-42 - d / 2 - rr(0, 5), z + w / 2, w, d, h, { detail: false, color: pick(PAL) });
    z += w + rr(4, 9);
  }
  // one round corner "casino" tower on the strip
  const rcx = -24, rcz = 34, rad = 9, rh = 30;
  const rm = new THREE.MeshStandardMaterial({ map: tex(facade('#ffc6e8')[0], 6, 3), emissive: 0xffffff, emissiveMap: tex(facade('#ffc6e8')[1], 6, 3), emissiveIntensity: 0.15, roughness: 0.8 });
  windowMats.push(rm);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, rh, 40), rm); drum.position.set(rcx, rh / 2, rcz); scene.add(drum);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.1, 0.18, 8, 64), neonBasic('#4ff1ff')); ring.rotation.x = Math.PI / 2; ring.position.set(rcx, rh * 0.62, rcz); scene.add(ring);
  const ring2 = ring.clone(); ring2.material = neonBasic('#ff4fa3'); ring2.position.y = rh + 0.1; scene.add(ring2);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd4c1ff, roughness: 0.4, emissive: 0x6a3fd0, emissiveIntensity: 0.5 })); dome.position.set(rcx, rh, rcz); scene.add(dome);
  colliders.push({ x0: rcx - rad, x1: rcx + rad, z0: rcz - rad, z1: rcz + rad, h: rh });
  roofs.push({ x: rcx, y: rh + rad * 0.7 + 3, z: rcz, name: 'dome' });
})();

/* distant downtown skyline across the bay */
(function skyline() {
  const [c, g] = cvs(64, 256); g.fillStyle = '#3a2a66'; g.fillRect(0, 0, 64, 256);
  for (let y = 4; y < 256; y += 8) for (let x = 4; x < 64; x += 8) if (rnd() < 0.42) { g.fillStyle = pick(['#ffcf8a', '#ff9fd0', '#9ff0ff', '#ffe8b0']); g.fillRect(x, y, 4, 4); }
  for (let i = 0; i < 42; i++) {
    const w = rr(14, 30), h = rr(50, 200) * (i % 9 === 0 ? 1.4 : 1), d = rr(14, 26);
    const t = tex(c, Math.max(1, w / 18), Math.max(1, h / 36));
    const m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.8, 0.7, 1) });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(rr(-360, -270), h / 2 - 2, -330 + (i / 42) * 720 + rr(-6, 6)); scene.add(b);
    if (i % 7 === 0) { const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 12, d * 0.5), neonBasic(pick(NEON), 1.6)); crown.position.set(b.position.x, h + 4, b.position.z); scene.add(crown); }
  }
})();

/* ─────────────────────────── palms ─────────────────────────── */
const palmGeo = (() => {
  const parts = [];
  const curve = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0.35, 3, 0.1), new V3(0.85, 6, 0.1), new V3(1.1, 8.6, 0)]);
  const trunk = new THREE.TubeGeometry(curve, 10, 0.26, 6, false); trunk.deleteAttribute('uv');
  const tc = []; const tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) { const k = clamp(tp.getY(i) / 8.6, 0, 1); const cc = C('#d9b8a0').lerp(C('#f3dcc8'), k * 0.4); tc.push(cc.r, cc.g, cc.b); }
  trunk.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); parts.push(trunk);
  const top = curve.getPoint(1);
  for (let i = 0; i < 10; i++) {
    const f = new THREE.PlaneGeometry(1, 1, 2, 8); f.deleteAttribute('uv'); const p = f.attributes.position; const cs = [];
    const len = rr(4.2, 5.4), yaw = (i / 10) * Math.PI * 2 + rr(-0.15, 0.15), up = rr(0.1, 0.5);
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + 0.5, s = p.getX(j);
      const wid = 1.25 * Math.sin(Math.PI * (t * 0.85 + 0.08)) * (1 - t * 0.3);
      const out = t * len, y = up * out - 0.17 * out * out * 0.45;
      const lx = out, ly = y + Math.abs(s) * wid * 0.45, lz = s * wid;
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      p.setXYZ(j, top.x + lx * c - lz * sn, top.y + ly, top.z + lx * sn + lz * c);
      const gcol = C('#3fb58a').lerp(C('#b6f3c8'), t * 0.7); cs.push(gcol.r, gcol.g, gcol.b);
    }
    f.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); parts.push(f);
  }
  const m = mergeGeometries(parts); m.computeVertexNormals(); return m;
})();
const palmMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
const palmSpots = [];
for (let z = -160; z < 165; z += rr(8, 11)) palmSpots.push([7.6, z]);
for (let z = -158; z < 165; z += rr(13, 17)) palmSpots.push([-9.6, z]);
for (let i = 0; i < 46; i++) palmSpots.push([rr(11, 24), rr(-165, 165)]);
for (let i = 0; i < 16; i++) palmSpots.push([rr(26, 40), rr(-165, 165)]);
for (let a = 0; a < 8; a++) palmSpots.push([16 + Math.cos(a / 8 * 6.283) * 8, Math.sin(a / 8 * 6.283) * 8]);
const palms = new THREE.InstancedMesh(palmGeo, palmMat, palmSpots.length);
palmSpots.forEach(([x, z], i) => {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.06, 0.06), rnd() * 6.28, rr(-0.06, 0.06)));
  const s = rr(0.85, 1.35); m.compose(new V3(x, 0, z), q, new V3(s, s * rr(0.9, 1.15), s)); palms.setMatrixAt(i, m);
  palms.setColorAt(i, C('#ffffff').lerp(pick([C('#c8ffe6'), C('#ffffff'), C('#e0ffd8'), C('#bfeaff')]), rnd()));
});
scene.add(palms);

/* lifeguard towers + umbrellas */
(function beach() {
  const colors = ['#ff8ccf', '#7ff3ff', '#ffd27a', '#c8a8ff', '#9bffd0'];
  for (let z = -150, i = 0; z < 160; z += 38, i++) {
    const c = colors[i % colors.length], g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0xfff4ea, roughness: 1 }), body = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, emissive: c, emissiveIntensity: 0.12 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 6), wood); l.position.set(a * 1.1, 1.2, b * 1.1); g.add(l); });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 3), wood); deck.position.y = 2.4; g.add(deck);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 2.2), body); cabin.position.y = 3.4; g.add(cabin);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2, 0.9, 4), body); roof.rotation.y = Math.PI / 4; roof.position.y = 4.75; g.add(roof);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), neonBasic('#fff0b3', 1.5)); win.position.set(1.11, 3.5, 0); win.rotation.y = Math.PI / 2; g.add(win);
    const stairs = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.8), wood); stairs.position.set(-1.6, 1.2, 0); stairs.rotation.z = 0.7; g.add(stairs);
    g.position.set(35 + rr(-2, 2), 0, z + rr(-4, 4)); g.rotation.y = rr(-0.25, 0.25); scene.add(g);
  }
  const ug = new THREE.ConeGeometry(1.7, 0.9, 12), um = new THREE.InstancedMesh(ug, new THREE.MeshStandardMaterial({ roughness: 0.7 }), 38);
  const pg = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 5), pm = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0xffffff }), 38);
  for (let i = 0; i < 38; i++) {
    const x = rr(28, 44), z = rr(-160, 160), m = new THREE.Matrix4(); const t = new THREE.Matrix4().makeTranslation(x, 2.3, z);
    um.setMatrixAt(i, t); um.setColorAt(i, C(pick(['#ff8ccf', '#7ff3ff', '#fff0b3', '#c8a8ff', '#ffffff', '#ffb09a'])));
    pm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.1, z));
  }
  scene.add(um, pm);
})();

/* street lamps (deco double globes) */
(function lamps() {
  const spots = []; for (let z = -160; z <= 160; z += 16) { spots.push([-6.8, z]); spots.push([6.6, z + 8]); }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 6, 6), new THREE.MeshStandardMaterial({ color: 0xfff4ea }), spots.length);
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 1.9), toneMapped: false }), spots.length);
  const halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: GLOW, color: new THREE.Color(1.0, 0.45, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), spots.length);
  const cam = new THREE.Object3D();
  spots.forEach(([x, z], i) => { pole.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 3, z)); globe.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 6.2, z)); halo.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 6.2, z)); });
  scene.add(pole, globe, halo); window.__halo = halo;
})();

/* ─────────────────────────── fountain ─────────────────────────── */
const FOUNT = { x: 16, z: 0, r: 4.6 };
const fountainGlow = [];
(function fountain() {
  const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: 0xfff0f6, roughness: 0.5 });
  const wat = new THREE.MeshStandardMaterial({ color: 0x9ff7ff, emissive: 0x4ff1ff, emissiveIntensity: 0.7, roughness: 0.1, transparent: true, opacity: 0.85 });
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.9, 40), stone); b1.position.y = 0.45; g.add(b1);
  const w1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.1, 40), wat); w1.position.y = 0.88; g.add(w1);
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 3.6, 16), stone); b2.position.y = 2.2; g.add(b2);
  const b3 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.2, 0.6, 28), stone); b3.position.y = 3.4; g.add(b3);
  const w3 = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 28), wat); w3.position.y = 3.72; g.add(w3);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.09, 8, 80), neonBasic('#ff4fa3')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.95; g.add(ring);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 2.2), toneMapped: false })); pearl.position.y = 4.5; g.add(pearl);
  g.position.set(FOUNT.x, 0, FOUNT.z); scene.add(g);
  // arcs of droplets
  const N = 160, pos = new Float32Array(N * 3), pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: GLOW, size: 0.32, color: 0xbff8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts); fountainGlow.push({ pts, pos, N });
})();

/* ─────────────────────────── pier + ferris wheel ─────────────────────────── */
const PIER = { x0: 50, x1: 126, z: -90, w: 8, y: 1.4 };
let wheel;
(function pier() {
  const len = PIER.x1 - PIER.x0, g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, PIER.w), new THREE.MeshStandardMaterial({ color: 0xf0cdb8, roughness: 0.9 }));
  deck.position.set((PIER.x0 + PIER.x1) / 2, PIER.y - 0.15, PIER.z); g.add(deck);
  const pil = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 7, 6), new THREE.MeshStandardMaterial({ color: 0xcaa89a }), 40);
  let k = 0; for (let x = PIER.x0 + 2; x < PIER.x1; x += 6) for (const s of [-1, 1]) { if (k < 40) pil.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(x, -2.2, PIER.z + s * 3.4)); }
  g.add(pil);
  for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.1), neonBasic('#ff4fa3', 2)); rail.position.set((PIER.x0 + PIER.x1) / 2, PIER.y + 1.0, PIER.z + s * 3.9); g.add(rail); }
  for (let x = PIER.x0 + 4; x < PIER.x1; x += 10) for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2, 1.4), toneMapped: false })); l.position.set(x, PIER.y + 3.2, PIER.z + s * 3.8); g.add(l);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 5), new THREE.MeshStandardMaterial({ color: 0xfff4ea })); p.position.set(x, PIER.y + 1.5, PIER.z + s * 3.8); g.add(p);
  }
  // end pavilion
  const pv = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 3.6, 16), new THREE.MeshStandardMaterial({ color: 0xffc6e8, roughness: 0.7 })); pv.position.set(PIER.x1 - 4, PIER.y + 1.8, PIER.z); g.add(pv);
  const pr = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.6, 16), new THREE.MeshStandardMaterial({ color: 0x7ff3ff, emissive: 0x29c8e8, emissiveIntensity: 0.4 })); pr.position.set(PIER.x1 - 4, PIER.y + 4.9, PIER.z); g.add(pr);
  const ps = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.1), new THREE.MeshBasicMaterial({ map: signTexture('Pier 90', '#4ff1ff'), transparent: true, toneMapped: false, depthWrite: false, color: new THREE.Color(1.8, 1.8, 1.8) })); ps.position.set(PIER.x1 - 7.1, PIER.y + 2.4, PIER.z); ps.rotation.y = -Math.PI / 2; g.add(ps);
  scene.add(g);

  // Ferris wheel straddling the pier
  const cx = 88, R = 14, hubY = 17.5;
  wheel = new THREE.Group(); wheel.position.set(cx, hubY, PIER.z);
  const spin = new THREE.Group(); wheel.add(spin);
  const rim = (r, hex) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 8, 90), neonBasic(hex, 2.2)); spin.add(t); return t; };
  rim(R, '#4ff1ff'); rim(R * 0.62, '#ff4fa3');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(R, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, 1.8), toneMapped: false }));
    sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); sp.rotation.z = a; spin.add(sp);
    const gon = new THREE.Group(); gon.userData.a = a; const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 0.9, 4, 10), new THREE.MeshStandardMaterial({ color: pick(['#ffb3d9', '#b8f5e1', '#fff0b3', '#d4c1ff']), emissive: pick(['#ff4fa3', '#4ff1ff', '#ffcf6a']), emissiveIntensity: 0.9, roughness: 0.4 })); pod.position.y = -1.3; gon.add(pod);
    gon.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); spin.add(gon); spin.userData.gondolas = (spin.userData.gondolas || []).concat(gon);
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), neonBasic('#fff0b3', 2)); spin.add(hub);
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, hubY + 1.5, 6), new THREE.MeshStandardMaterial({ color: 0xfff4ea })); leg.position.set(e * 5.2, -hubY / 2 + 0.75, s * 2.2); leg.rotation.z = -e * 0.52; wheel.add(leg);
  }
  wheel.userData.spin = spin; scene.add(wheel);
})();

/* ─────────────────────────── cars ─────────────────────────── */
const cars = [];
function makeCar(hex) {
  const g = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3, metalness: 0.15, emissive: hex, emissiveIntensity: 0.1 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 4.4), pm); body.position.y = 0.75; g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 2.1), new THREE.MeshStandardMaterial({ color: 0x2b2f6a, roughness: 0.15, metalness: 0.5 })); cab.position.set(0, 1.4, -0.2); g.add(cab);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 2.2), pm); top.position.set(0, 1.76, -0.2); g.add(top);
  const wm = new THREE.MeshStandardMaterial({ color: 0x1b1030, roughness: 0.8 });
  for (const [x, z] of [[-1, -1.4], [1, -1.4], [-1, 1.4], [1, 1.4]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), wm); w.rotation.z = Math.PI / 2; w.position.set(x * 0.95, 0.42, z); g.add(w); }
  const hl = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 2), toneMapped: false }), tl = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.6), toneMapped: false });
  for (const x of [-0.65, 0.65]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.08), hl); a.position.set(x, 0.85, 2.22); g.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.08), tl); b.position.set(x, 0.85, -2.22); g.add(b); }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.6), new THREE.MeshBasicMaterial({ map: GLOW, color: new THREE.Color(hex).multiplyScalar(1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); under.rotation.x = -Math.PI / 2; under.position.y = 0.06; g.add(under);
  return g;
}
const carCols = ['#ff8ccf', '#7ff3ff', '#fff0b3', '#c8a8ff', '#9bffd0', '#ffb09a', '#ffffff'];
for (let i = 0; i < 9; i++) {
  const c = makeCar(carCols[i % carCols.length]), dir = i % 2 ? 1 : -1;
  c.position.set(dir > 0 ? 2.2 : -2.2, 0, rr(LAND.z0, LAND.z1)); c.rotation.y = dir > 0 ? Math.PI : 0;
  c.userData = { dir, speed: rr(6, 10) }; scene.add(c); cars.push(c);
}
for (let i = 0; i < 7; i++) { const c = makeCar(pick(carCols)); c.position.set(-5, 0, -150 + i * 44 + rr(-8, 8)); c.rotation.y = 0; c.scale.setScalar(0.92); scene.add(c); }

/* ─────────────────────────── sailboats ─────────────────────────── */
const boats = [];
for (let i = 0; i < 12; i++) {
  const g = new THREE.Group(), col = pick(PAL);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, 4.2, 6).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfff4ea, roughness: 0.5 })); hull.position.y = 0.4; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.2, 5), new THREE.MeshStandardMaterial({ color: 0xffffff })); mast.position.y = 3.4; g.add(mast);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(3.2, 0); sh.lineTo(0, 5.4); sh.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.15), side: THREE.DoubleSide })); sail.position.set(-0.1, 1.0, 0); sail.rotation.y = Math.PI / 2; g.add(sail);
  const east = i < 6; g.position.set(east ? rr(80, 200) : rr(-230, -100), -0.2, rr(-160, 160)); g.rotation.y = rr(0, 6.28); g.userData = { ph: rnd() * 6 }; scene.add(g); boats.push(g);
}

/* ─────────────────────────── ambient sparkles ─────────────────────────── */
const AMB = 420, ambPos = new Float32Array(AMB * 3), ambCol = new Float32Array(AMB * 3), ambVel = [];
for (let i = 0; i < AMB; i++) { const c = C(pick([...PAL, ...NEON])); ambCol.set([c.r, c.g, c.b], i * 3); ambVel.push(new V3(rr(-0.3, 0.3), rr(0.1, 0.5), rr(-0.3, 0.3))); }
const ambGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(ambPos, 3)).setAttribute('color', new THREE.BufferAttribute(ambCol, 3));
const amb = new THREE.Points(ambGeo, new THREE.PointsMaterial({ map: GLOW, size: 0.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
amb.frustumCulled = false; scene.add(amb);
for (let i = 0; i < AMB; i++) ambPos.set([rr(-60, 60), rr(0, 30), rr(-60, 60)], i * 3);

/* ─────────────────────────── player (the dreamer) ─────────────────────────── */
const player = { pos: new V3(12, 0, 128), vel: new V3(), face: Math.PI, vy: 0 };
const dreamer = new THREE.Group(); scene.add(dreamer);
const gown = (r0, op, ci) => {
  const pts = [[0.02, 0.55], [r0, 0.62], [r0 * 0.78, 0.9], [r0 * 0.45, 1.15], [0.2, 1.3], [0.17, 1.45], [0.26, 1.62], [0.1, 1.78]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshStandardMaterial({ color: ci, emissive: ci, emissiveIntensity: 0.45, transparent: true, opacity: op, side: THREE.DoubleSide, roughness: 0.4 }));
};
const skirtA = gown(0.95, 0.88, 0xffd7ee), skirtB = gown(1.25, 0.45, 0xd4c1ff); dreamer.add(skirtA, skirtB);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffe3d4, emissive: 0xffb8c8, emissiveIntensity: 0.25, roughness: 0.5 })); head.position.y = 1.98; dreamer.add(head);
const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.225, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0x3a1f5e, emissive: 0x7a3fd0, emissiveIntensity: 0.35, roughness: 0.4 })); hairCap.position.set(-0.03, 2.01, 0); hairCap.rotation.x = -0.3; dreamer.add(hairCap);
const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.6, 1.6), toneMapped: false })); halo.rotation.x = Math.PI / 2; halo.position.y = 2.42; dreamer.add(halo);
function wingShape() { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.5, 1.4, 1.6, 1.9, 2.0, 1.2); s.bezierCurveTo(2.2, 0.6, 1.4, 0.3, 0.9, 0.2); s.bezierCurveTo(1.6, 0.0, 1.9, -0.8, 1.3, -1.1); s.bezierCurveTo(0.8, -1.3, 0.3, -0.7, 0, 0); return s; }
const wingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.8, 1.4), transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.ShapeGeometry(wingShape(), 14), wingMat); const pivot = new THREE.Group(); w.scale.set(0.85, 0.85, 1); w.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; w.rotation.order = 'YXZ'; pivot.add(w); pivot.position.set(0, 1.45, -0.12); pivot.userData.s = s; dreamer.add(pivot); return { w, pivot, s }; });
// wings lie in the XY plane then fold sideways
wings.forEach(({ w, s }) => { w.rotation.set(0, 0, 0); w.scale.set(s * 0.9, 0.9, 1); });
const shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: GLOW, color: 0x2a0a50, transparent: true, opacity: 0.45, depthWrite: false })); scene.add(shadowBlob);

/* ribbons that stream behind her */
function makeRibbon(cA, cB, len, width, yOff, side) {
  const N = len, pts = Array.from({ length: N }, () => new V3()), pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3), idx = [];
  for (let i = 0; i < N; i++) { const t = i / (N - 1), c = C(cA).lerp(C(cB), t).multiplyScalar(1.8 * (1 - t * 0.6)); for (let k = 0; k < 2; k++) col.set([c.r, c.g, c.b], (i * 2 + k) * 3); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); mesh.frustumCulled = false; scene.add(mesh);
  return { pts, pos, N, width, yOff, side, mesh, init: false };
}
const ribbons = [makeRibbon('#ff8ccf', '#7ff3ff', 34, 0.55, 1.9, 0), makeRibbon('#c8a8ff', '#ffd1b8', 28, 0.4, 1.55, 0.28), makeRibbon('#7ff3ff', '#ff4fa3', 28, 0.4, 1.55, -0.28)];
function updateRibbons(dt, t) {
  for (const r of ribbons) {
    const a = new V3(player.pos.x, player.pos.y + r.yOff, player.pos.z); const fwd = new V3(Math.sin(player.face), 0, Math.cos(player.face));
    a.addScaledVector(fwd, -0.15); a.x += Math.cos(player.face) * r.side; a.z -= Math.sin(player.face) * r.side;
    if (!r.init) { r.pts.forEach((p) => p.copy(a)); r.init = true; }
    r.pts[0].copy(a);
    for (let i = 1; i < r.N; i++) {
      const k = 1 - Math.exp(-dt * (13 - i * 0.28)); const p = r.pts[i], pr = r.pts[i - 1];
      p.lerp(pr, k); p.y += Math.sin(t * 2.2 + i * 0.45 + r.side * 5) * 0.012 * i + 0.003 * i; // gently float upward
    }
    const toCam = new V3(); const tang = new V3(), side = new V3();
    for (let i = 0; i < r.N; i++) {
      const p = r.pts[i], q = r.pts[Math.min(i + 1, r.N - 1)], o = r.pts[Math.max(i - 1, 0)];
      tang.subVectors(q, o); if (tang.lengthSq() < 1e-6) tang.set(0, 0, 1);
      toCam.subVectors(camera.position, p); side.crossVectors(tang, toCam).normalize();
      const w = r.width * Math.pow(1 - i / (r.N - 1), 0.75) * (1 + Math.sin(t * 3 + i * 0.5) * 0.12) * (i < 3 ? 0.4 + i * 0.2 : 1);
      r.pos.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], i * 6);
    }
    r.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

/* trail sparkles + burst particles */
const SP = 520, spPos = new Float32Array(SP * 3), spCol = new Float32Array(SP * 3), spLife = new Float32Array(SP), spVel = Array.from({ length: SP }, () => new V3());
const spGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spPos, 3)).setAttribute('color', new THREE.BufferAttribute(spCol, 3));
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ map: GLOW, size: 0.55, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
sparks.frustumCulled = false; scene.add(sparks); let spHead = 0;
function emit(p, v, hex, life = 1.2) { const i = spHead++ % SP; spPos.set([p.x, p.y, p.z], i * 3); spVel[i].copy(v); const c = C(hex).multiplyScalar(1.6); spCol.set([c.r, c.g, c.b], i * 3); spLife[i] = life; }
function updateSparks(dt) {
  for (let i = 0; i < SP; i++) {
    if (spLife[i] <= 0) { spPos[i * 3 + 1] = -999; continue; }
    spLife[i] -= dt; const v = spVel[i]; spPos[i * 3] += v.x * dt; spPos[i * 3 + 1] += v.y * dt; spPos[i * 3 + 2] += v.z * dt; v.multiplyScalar(1 - dt * 1.4); v.y += dt * 0.5;
    const f = clamp(spLife[i], 0, 1); spCol[i * 3] *= 1 - dt * 0.8 * (1 - f * 0); spCol[i * 3 + 1] *= 1 - dt * 0.8; spCol[i * 3 + 2] *= 1 - dt * 0.8;
  }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true;
}

/* ─────────────────────────── dream pearls ─────────────────────────── */
const hotelRoof = (i) => roofs[Math.min(i, roofs.length - 1)];
const R1 = hotelRoof(3), R2 = hotelRoof(8), R3 = hotelRoof(roofs.length - 1);
const PEARLS = [
  { p: [FOUNT.x, 6.2, FOUNT.z], c: '#ff8ccf', t: 'The fountain remembers every wish.' },
  { p: [0, 2.2, -18], c: '#7ff3ff', t: 'Ocean Drive hums a slow, warm song.' },
  { p: [R1.x, R1.y, R1.z], c: '#ffd27a', t: 'Up on the rooftops, the whole coast blushes.' },
  { p: [-24, 41.5, 34], c: '#c8a8ff', t: 'The round tower keeps the evening for you.' },
  { p: [36, 6.2, 52], c: '#9bffd0', t: 'A lifeguard tower, painted like candy.' },
  { p: [PIER.x1 - 4, 8.5, PIER.z], c: '#ff4fa3', t: 'The end of the pier — where the sea begins to dream.' },
  { p: [88, 33, PIER.z], c: '#7ff3ff', t: 'The wheel turns, and the stars lean in.' },
  { p: [R2.x, R2.y, R2.z], c: '#ff9a5c', t: 'Pink stucco, peach sky, a little forever.' },
  { p: [-96, 3, 40], c: '#b98cff', t: 'The bay glitters like a thousand tiny mirrors.' },
  { p: [18, 3, 142], c: '#ffb3d9', t: 'North beach, where the palms whisper.' },
  { p: [R3.x, R3.y, R3.z], c: '#fff0b3', t: 'Somebody left the neon on for you.' },
  { p: [4, 66, 12], c: '#ffffff', t: 'Above everything: a quiet, glowing sky.' },
].map((o, i) => {
  const g = new THREE.Group(), col = C(o.c);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 2), new THREE.MeshBasicMaterial({ color: col.clone().lerp(C('#ffffff'), 0.55).multiplyScalar(2.4), toneMapped: false }));
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.04, 8, 48), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2), toneMapped: false })); const ring2 = ring1.clone(); ring2.rotation.x = Math.PI / 2;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: col.clone().multiplyScalar(1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sprite.scale.set(9, 9, 1);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.5, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.9), transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 30;
  g.add(core, ring1, ring2, sprite, beam); g.position.set(...o.p); scene.add(g);
  return { ...o, g, ring1, ring2, got: false, ph: i * 1.7, base: new V3(...o.p), idx: i };
});
let collected = 0;

/* ─────────────────────────── input / camera ─────────────────────────── */
const keys = new Set(); let camYaw = 0, camPitch = 0.28, camDist = 9.5, camDistT = 9.5, started = false, finished = false;
const touch = { mx: 0, mz: 0, rise: false };
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'KeyM') toggleMusic(); if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!drag || e.pointerType === 'touch') return; camYaw -= (e.clientX - drag.x) * 0.0055; camPitch = clamp(camPitch + (e.clientY - drag.y) * 0.0045, -0.15, 1.35); drag = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('wheel', (e) => { camDistT = clamp(camDistT + e.deltaY * 0.01, 4, 24); e.preventDefault(); }, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const isTouch = matchMedia('(pointer:coarse)').matches; if (isTouch) document.body.classList.add('touch');
const stick = document.getElementById('stick'), knob = stick.firstElementChild; let stickId = null, lookId = null, lastLook = null;
addEventListener('touchstart', (e) => {
  for (const t of e.changedTouches) {
    const r = stick.getBoundingClientRect();
    if (t.clientX < innerWidth * 0.45 && t.clientY > innerHeight * 0.4 && stickId === null) { stickId = t.identifier; }
    else if (t.target.id === 'rise') touch.rise = true;
    else if (lookId === null) { lookId = t.identifier; lastLook = [t.clientX, t.clientY]; }
  }
}, { passive: false });
addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === stickId) { const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (t.clientX - cx) / 55, dy = (t.clientY - cy) / 55; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } touch.mx = dx; touch.mz = dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; }
    else if (t.identifier === lookId) { camYaw -= (t.clientX - lastLook[0]) * 0.006; camPitch = clamp(camPitch + (t.clientY - lastLook[1]) * 0.005, -0.15, 1.35); lastLook = [t.clientX, t.clientY]; }
  }
}, { passive: false });
addEventListener('touchend', (e) => { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; touch.mx = touch.mz = 0; knob.style.transform = ''; } if (t.identifier === lookId) lookId = null; if (t.target.id === 'rise') touch.rise = false; } });

/* ─────────────────────────── audio ─────────────────────────── */
let actx, master, verb, musicOn = true, chordTimer, bellTimer;
function startAudio() {
  if (actx) return; actx = new (window.AudioContext || window.webkitAudioContext)();
  master = actx.createGain(); master.gain.value = 0; master.connect(actx.destination); master.gain.linearRampToValueAtTime(0.55, actx.currentTime + 4);
  const len = actx.sampleRate * 3.6, ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb = actx.createConvolver(); verb.buffer = ir; const vg = actx.createGain(); vg.gain.value = 0.9; verb.connect(vg); vg.connect(master);
  // surf
  const nb = actx.createBuffer(1, actx.sampleRate * 4, actx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = actx.createBufferSource(); ns.buffer = nb; ns.loop = true; const bp = actx.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 520; const sg = actx.createGain(); sg.gain.value = 0.06;
  const lfo = actx.createOscillator(); lfo.frequency.value = 0.11; const lg = actx.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(sg.gain); lfo.start(); ns.connect(bp); bp.connect(sg); sg.connect(master); ns.start();
  const chords = [[174.6, 220, 261.6, 329.6, 392], [164.8, 196, 246.9, 293.7], [146.8, 174.6, 220, 261.6, 329.6], [130.8, 164.8, 196, 246.9]];
  let ci = 0;
  const playChord = () => {
    const t = actx.currentTime, dur = 8.5;
    chords[ci++ % chords.length].forEach((f, k) => {
      for (const det of [-7, 7]) {
        const o = actx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 + k * 120; const g = actx.createGain();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.028, t + 2.4); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(lp); lp.connect(g); g.connect(master); g.connect(verb); o.start(t); o.stop(t + dur + 0.2);
      }
    });
    // soft sub
    const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = chords[(ci - 1) % chords.length][0] / 2; const g = actx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 1.5); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.2);
  };
  playChord(); chordTimer = setInterval(playChord, 8000);
  const pent = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5];
  bellTimer = setInterval(() => { if (rnd() < 0.7) bell(pick(pent), 0.05); }, 1100);
}
function bell(f, vol = 0.07) {
  if (!actx || !musicOn) return; const t = actx.currentTime;
  for (const [m, v] of [[1, 1], [2.01, 0.35], [3.98, 0.15]]) { const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const g = actx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8); o.connect(g); g.connect(master); g.connect(verb); o.start(t); o.stop(t + 3); }
}
function chime(i) { [0, 4, 7, 12].forEach((s, k) => setTimeout(() => bell(523.25 * Math.pow(2, (s + (i % 5)) / 12), 0.1), k * 90)); }
function toggleMusic() { musicOn = !musicOn; if (master) master.gain.linearRampToValueAtTime(musicOn ? 0.55 : 0, actx.currentTime + 0.4); }

/* ─────────────────────────── post-processing ─────────────────────────── */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.7, 0.92); composer.addPass(bloom);
composer.addPass(new OutputPass());
const dream = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec2 c = vUv-0.5; float ab = dot(c,c)*0.012;
    vec3 col = vec3(texture2D(tDiffuse, vUv - c*ab).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + c*ab).b);
    float l = dot(col, vec3(0.333));
    col = mix(col, vec3(0.86,0.70,1.0), 0.09*(1.0-smoothstep(0.0,0.55,l)));   // lavender-lifted shadows
    col = mix(vec3(l), col, 1.12);                                           // slight saturation boost
    float v = smoothstep(0.95, 0.2, length(c)); col = mix(col*0.55 + vec3(0.18,0.05,0.2)*0.4, col, v); // dreamy vignette
    col += (h(vUv*vec2(1920.0,1080.0)+fract(uTime)*50.0)-0.5)*0.03;
    gl_FragColor = vec4(col,1.0);
  }`,
}); composer.addPass(dream);
function resize() { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* ─────────────────────────── HUD ─────────────────────────── */
const $ = (id) => document.getElementById(id);
const hud = $('hud'), toast = $('toast'), arrow = $('arrow'), distEl = $('dist'), nEl = $('n');
let toastT; function say(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 4200); }
$('go').onclick = () => { $('start').classList.add('hidden'); hud.classList.remove('hidden'); started = true; startAudio(); say('Twelve dream pearls are hiding along the coast.'); setTimeout(() => document.querySelector('.keys').classList.add('dim'), 14000); };
$('stay').onclick = () => $('end').classList.add('hidden');
$('rise').addEventListener('pointerdown', () => { touch.rise = true; }); $('rise').addEventListener('pointerup', () => { touch.rise = false; });

/* ─────────────────────────── game loop ─────────────────────────── */
function groundAt(x, z) { return (x > PIER.x0 - 1 && x < PIER.x1 + 1 && Math.abs(z - PIER.z) < PIER.w / 2) ? PIER.y : 0; }
const clock = new THREE.Clock(); let mixVal = 0, mixTarget = 0, tAcc = 0, trailAcc = 0;
const tmpA = new V3(), tmpB = new V3(), col3 = new THREE.Color();

function step(dt) {
  tAcc += dt; const t = tAcc;
  // ---- movement
  let ix = 0, iz = 0;
  if (started) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    ix += touch.mx; iz -= touch.mz;
  }
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const fast = keys.has('ShiftLeft') || keys.has('ShiftRight'); const speed = (fast ? 26 : 11);
  const wx = (fx * iz + rx * ix) * speed, wz = (fz * iz + rz * ix) * speed;
  const k = 1 - Math.exp(-dt * 5); player.vel.x += (wx - player.vel.x) * k; player.vel.z += (wz - player.vel.z) * k;
  const rising = started && (keys.has('Space') || touch.rise), sinking = started && (keys.has('KeyC') || keys.has('ControlLeft'));
  if (rising) player.vy = Math.min(player.vy + 34 * dt, fast ? 15 : 10); else if (sinking) player.vy = Math.max(player.vy - 30 * dt, -16); else player.vy += (-3.2 - player.vy) * (1 - Math.exp(-dt * 1.4));
  player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt; player.pos.y += player.vy * dt;
  const floor = groundAt(player.pos.x, player.pos.z);
  if (player.pos.y < floor + 0.55) { player.pos.y += (floor + 0.55 - player.pos.y) * Math.min(1, dt * 12); player.vy = Math.max(player.vy, 0); }
  player.pos.y = Math.min(player.pos.y, 90);
  player.pos.x = clamp(player.pos.x, -150, 240); player.pos.z = clamp(player.pos.z, LAND.z0 - 6, LAND.z1 + 6);
  // building collisions
  for (const b of colliders) {
    if (player.pos.y > b.h + 0.4) continue; const r = 0.9;
    const cx = clamp(player.pos.x, b.x0, b.x1), cz = clamp(player.pos.z, b.z0, b.z1); const dx = player.pos.x - cx, dz = player.pos.z - cz;
    if (dx * dx + dz * dz < r * r) {
      if (dx === 0 && dz === 0) { const px = Math.min(player.pos.x - b.x0, b.x1 - player.pos.x), pz = Math.min(player.pos.z - b.z0, b.z1 - player.pos.z); if (px < pz) player.pos.x += (player.pos.x - (b.x0 + b.x1) / 2 > 0 ? 1 : -1) * (px + r); else player.pos.z += (player.pos.z - (b.z0 + b.z1) / 2 > 0 ? 1 : -1) * (pz + r); }
      else { const d = Math.hypot(dx, dz); player.pos.x += (dx / d) * (r - d); player.pos.z += (dz / d) * (r - d); }
    }
  }
  { const fx2 = player.pos.x - FOUNT.x, fz2 = player.pos.z - FOUNT.z, d = Math.hypot(fx2, fz2); if (d < FOUNT.r + 0.9 && player.pos.y < 1.8) { player.pos.x = FOUNT.x + (fx2 / d) * (FOUNT.r + 0.9); player.pos.z = FOUNT.z + (fz2 / d) * (FOUNT.r + 0.9); } }
  const sp = Math.hypot(player.vel.x, player.vel.z);
  if (sp > 0.8) { const target = Math.atan2(player.vel.x, player.vel.z); let d = target - player.face; d = Math.atan2(Math.sin(d), Math.cos(d)); player.face += d * (1 - Math.exp(-dt * 8)); }

  // ---- dreamer visuals
  const bob = Math.sin(t * 2.1) * 0.08;
  dreamer.position.set(player.pos.x, player.pos.y + bob, player.pos.z); dreamer.rotation.y = player.face; dreamer.rotation.x = clamp(sp * 0.012, 0, 0.3) + clamp(-player.vy * 0.015, -0.15, 0.12);
  skirtA.rotation.y = t * 0.6; skirtB.rotation.y = -t * 0.45; const sw = 1 + Math.sin(t * 3) * 0.04 + sp * 0.01; skirtB.scale.set(sw, 1 + Math.sin(t * 2.4) * 0.05, sw); skirtA.scale.set(1 + Math.sin(t * 2.6 + 1) * 0.03, 1, 1 + Math.sin(t * 2.6 + 1) * 0.03);
  const flap = Math.sin(t * (rising ? 9 : 3.2)) * (rising ? 0.55 : 0.22);
  wings.forEach(({ pivot, s }) => { pivot.rotation.y = s * (0.9 + flap); pivot.rotation.z = s * -0.15; });
  halo.rotation.z = t * 1.2; halo.position.y = 2.42 + Math.sin(t * 2.5) * 0.04;
  shadowBlob.position.set(player.pos.x, floor + 0.05, player.pos.z); const hgt = Math.max(0, player.pos.y - floor); shadowBlob.scale.setScalar(clamp(1.6 - hgt * 0.04, 0.4, 1.6)); shadowBlob.material.opacity = clamp(0.5 - hgt * 0.01, 0.08, 0.5);
  glowLight.position.set(player.pos.x, player.pos.y + 2.2, player.pos.z);
  updateRibbons(dt, t);
  // sparkle trail
  trailAcc += dt * (8 + sp * 1.4 + (rising ? 30 : 0)); while (trailAcc > 1) { trailAcc--; tmpA.set(player.pos.x + rr(-0.5, 0.5), player.pos.y + rr(0.2, 2), player.pos.z + rr(-0.5, 0.5)); tmpB.set(rr(-0.6, 0.6) - player.vel.x * 0.08, rr(-0.3, 0.9) - (rising ? 2.5 : 0), rr(-0.6, 0.6) - player.vel.z * 0.08); emit(tmpA, tmpB, pick(['#ffb3d9', '#7ff3ff', '#ffe9a8', '#c8a8ff']), rr(0.7, 1.6)); }
  updateSparks(dt);

  // ---- pearls
  let nearest = null, nd = 1e9;
  for (const p of PEARLS) {
    if (p.got) { p.g.visible = false; continue; }
    p.g.position.y = p.base.y + Math.sin(t * 1.4 + p.ph) * 0.5; p.ring1.rotation.x = t * 0.9 + p.ph; p.ring1.rotation.y = t * 0.6; p.ring2.rotation.y = t * 0.8; p.ring2.rotation.z = t * 0.5;
    p.g.children[0].scale.setScalar(1 + Math.sin(t * 3 + p.ph) * 0.08);
    const d = p.g.position.distanceTo(player.pos.clone().setY(player.pos.y + 1.2));
    if (d < nd) { nd = d; nearest = p; }
    if (d < 3.4) {
      p.got = true; collected++; nEl.textContent = collected; say(p.t); chime(p.idx);
      for (let i = 0; i < 70; i++) { tmpB.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(2, 9)); emit(p.g.position, tmpB, p.c, rr(1, 2.2)); }
      mixTarget = collected / 12;
      if (collected === 12 && !finished) { finished = true; setTimeout(() => $('end').classList.remove('hidden'), 3800); }
    }
  }
  if (nearest) {
    const dx = nearest.g.position.x - player.pos.x, dz = nearest.g.position.z - player.pos.z; const a = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
    arrow.style.transform = `rotate(${a}rad)`; const dy = nearest.g.position.y - player.pos.y;
    distEl.textContent = `${Math.round(Math.hypot(dx, dz))} m ${dy > 6 ? '· up' : dy < -6 ? '· down' : ''}`;
  } else distEl.textContent = '';

  // ---- world animation
  for (const c of cars) { c.position.z += c.userData.dir * c.userData.speed * dt; if (c.position.z > LAND.z1) c.position.z = LAND.z0; if (c.position.z < LAND.z0) c.position.z = LAND.z1; }
  for (const b of boats) { b.position.y = -0.15 + Math.sin(t * 0.9 + b.userData.ph) * 0.12; b.rotation.z = Math.sin(t * 0.8 + b.userData.ph) * 0.05; b.position.x += Math.sin(t * 0.05 + b.userData.ph) * 0.01; }
  wheel.userData.spin.rotation.z = t * 0.09; wheel.userData.spin.userData.gondolas.forEach((g) => { g.rotation.z = -wheel.userData.spin.rotation.z; });
  for (const f of fountainGlow) {
    for (let i = 0; i < f.N; i++) { const arm = i % 8, ph = ((t * 0.55 + i * 0.137) % 1), ang = (arm / 8) * 6.283 + (i / f.N) * 0.7; const rad = ph * 3.2, y = 3.9 + Math.sin(ph * Math.PI) * 2.2 - ph * ph * 3.5; f.pos[i * 3] = FOUNT.x + Math.cos(ang) * rad; f.pos[i * 3 + 1] = Math.max(y, 0.9); f.pos[i * 3 + 2] = FOUNT.z + Math.sin(ang) * rad; }
    f.pts.geometry.attributes.position.needsUpdate = true;
  }
  // ambient motes wrap around the player
  for (let i = 0; i < AMB; i++) {
    const v = ambVel[i]; let x = ambPos[i * 3] + v.x * dt, y = ambPos[i * 3 + 1] + v.y * dt, z = ambPos[i * 3 + 2] + v.z * dt;
    if (x - player.pos.x > 60) x -= 120; if (x - player.pos.x < -60) x += 120; if (z - player.pos.z > 60) z -= 120; if (z - player.pos.z < -60) z += 120; if (y > 34) y = 0.5;
    ambPos[i * 3] = x; ambPos[i * 3 + 1] = y; ambPos[i * 3 + 2] = z;
  }
  ambGeo.attributes.position.needsUpdate = true;

  // ---- dusk progression
  mixVal += (mixTarget * 0.92 - mixVal) * (1 - Math.exp(-dt * 0.5)); const mv = finished ? mixVal + (1 - mixVal) * 0.2 : mixVal;
  U.uMix.value = mv; U.uTime.value = t;
  U.uHor.value.copy(SK.hor[0]).lerp(SK.hor[1], mv); U.uMid.value.copy(SK.mid[0]).lerp(SK.mid[1], mv); U.uTop.value.copy(SK.top[0]).lerp(SK.top[1], mv);
  waterU.uDeep.value.copy(SK.deep[0]).lerp(SK.deep[1], mv); waterU.uShallow.value.copy(SK.shallow[0]).lerp(SK.shallow[1], mv);
  scene.fog.color.copy(U.uHor.value); waterU.uFog.value.copy(U.uHor.value);
  hemi.intensity = lerp(1.25, 0.55, mv); sun.intensity = lerp(2.2, 0.35, mv); sun.color.setHex(0xffa987).lerp(C('#8a5cff'), mv);
  hemi.color.setHex(0xffb6dc).lerp(C('#8a6cff'), mv); hemi.groundColor.setHex(0x8a6fd0).lerp(C('#2a1060'), mv);
  glowLight.intensity = lerp(5, 14, mv);
  windowMats.forEach((m) => (m.emissiveIntensity = lerp(0.15, 1.6, mv)));
  bloom.strength = lerp(0.5, 0.9, mv);
  for (const hm of [window.__halo]) hm.material.opacity = 1;

  // ---- camera
  camDist += (camDistT - camDist) * (1 - Math.exp(-dt * 6));
  const tgt = tmpA.set(player.pos.x, player.pos.y + 1.7, player.pos.z);
  if (!started) camYaw += dt * 0.07;
  const cp = Math.cos(camPitch);
  const want = tmpB.set(tgt.x + Math.sin(camYaw) * cp * camDist, tgt.y + Math.sin(camPitch) * camDist, tgt.z + Math.cos(camYaw) * cp * camDist);
  want.y = Math.max(want.y, 0.8);
  camera.position.lerp(want, 1 - Math.exp(-dt * 9)); camera.lookAt(tgt);
  camera.fov = lerp(camera.fov, 62 + (fast && sp > 5 ? 10 : 0), 1 - Math.exp(-dt * 4)); camera.updateProjectionMatrix();

  sky.position.copy(camera.position); water.position.x = camera.position.x; water.position.z = camera.position.z; waterU.uCam.value.copy(camera.position);
  dream.uniforms.uTime.value = t;
}
if (location.hash === '#debug') window.__g = { player, PEARLS, camera, get collected() { return collected; }, set yaw(v) { camYaw = v; }, set pitch(v) { camPitch = v; }, set dist(v) { camDistT = v; camDist = v; }, setMix(v) { mixTarget = v; mixVal = v; } };
renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 0.05); step(dt); composer.render(); });
