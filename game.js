import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
/* make sure the self-hosted fonts are ready before any canvas sign/mural texture is drawn (never block longer than 2.5 s) */
await Promise.race([Promise.allSettled(['italic 500 40px "Cormorant Garamond"', 'italic 400 30px "Cormorant Garamond"', '700 30px Montserrat', '600 40px Montserrat'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]);
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ═════════════════════════════ utils ═════════════════════════════ */
const V3 = THREE.Vector3, C = (h) => new THREE.Color(h);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 1990;
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + rnd() * (b - a);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const $ = (id) => document.getElementById(id);

/* sunset-era pastels: warm creams, apricots, seafoam, sky — pink is held back for after dark */
const PAL = ['#fbeed5', '#ffd2a8', '#bfe8d3', '#bcdcf2', '#ffe69a', '#ffb394', '#cfe9e0', '#9fdcd4'];
const ACCENT = ['#e8795a', '#2fb5ad', '#3d7fc4', '#f2a93b', '#2fb5ad'];
const INK = 0x5b3a52;
const LAND = { x0: -70, x1: 50, z0: -170, z1: 170 };

/* ═════════════════════════════ renderer ═════════════════════════════ */
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.3, 2600);
scene.fog = new THREE.FogExp2(0xffc766, 0.0021);

const toonGrad = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 170, 225, 255]), 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGrad, ...o });
const lineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.85 });
const edged = (mesh, angle = 35) => { mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, angle), lineMat)); return mesh; };
const shadowed = (o, cast = true, recv = true) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = recv; } }); return o; };
const outlineMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uT: { value: 0.012 } },
  vertexShader: `uniform float uT; void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position+normal*uT,1.0); }`,
  fragmentShader: `void main(){ gl_FragColor = vec4(0.357,0.227,0.322,1.0); }` });
const outlined = (m, t) => { const o = new THREE.Mesh(m.geometry, t ? outlineMat.clone() : outlineMat); if (t) o.material.uniforms.uT.value = t; m.add(o); return m; };

/* ═════════════════════════════ sky / sun state ═════════════════════════════ */
const SUN_AZ = new V3(0.96, 0, -0.28).normalize();    // over the ocean, east
const sunDir = new V3();
let sunSide = 1, sunSideS = 1;   // +1: sun over the ocean (east, morning/story), -1: behind the city (west, afternoon)
const setSun = (alt) => sunDir.set(SUN_AZ.x * sunSideS * Math.cos(alt), Math.sin(alt), SUN_AZ.z * Math.cos(alt));
/* real Miami clock (America/New_York, follows daylight saving) → solar altitude at South Beach */
const MIAMI = { lat: 25.78 * Math.PI / 180, lon: -80.13 };
function miamiClock() {
  const d = new Date(), f = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
  const utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600, solar = (utc + MIAMI.lon / 15 + 24) % 24;
  const n = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI / 365 * (n + 10)), H = (solar - 12) * Math.PI / 12;
  const alt = Math.asin(Math.sin(MIAMI.lat) * Math.sin(dec) + Math.cos(MIAMI.lat) * Math.cos(dec) * Math.cos(H));
  return { text: f, alt, side: H > 0 ? -1 : 1 };
}
const ALT0 = 0.24; let sunAlt = ALT0, sunTarget = ALT0, sunRate = 0.9; setSun(sunAlt);
const NIGHT = { zen: '#04061a', up: '#0a1033', mid: '#141b4a', hor: '#262c66', glow: '#262c66' };
/* night looks: Midnight Noir / Miami Dusk / Gold Gatsby (blend into the night sky, fog and fill light) */
const LOOKS = {
  midnight: { name: 'Midnight Noir', pal: NIGHT, hemi: '#7f93e6', ground: '#1a1d4a' },
  dusk: { name: 'Miami Dusk', pal: { zen: '#1d0c2a', up: '#3a1745', mid: '#6a2a52', hor: '#b85470', glow: '#e07a72' }, hemi: '#e9a8a0', ground: '#4d2440' },
  gatsby: { name: 'Gold Gatsby', pal: { zen: '#100d1a', up: '#1c1730', mid: '#392c3a', hor: '#6e4e36', glow: '#9a7040' }, hemi: '#d9b77a', ground: '#3a2a1a' },
};
let nightLook = 'midnight'; const LOOKC = { hemi: new THREE.Color(LOOKS.midnight.hemi), ground: new THREE.Color(LOOKS.midnight.ground) }; for (const k of ['zen', 'up', 'mid', 'hor', 'glow']) LOOKC[k] = new THREE.Color(NIGHT[k]);
function setLook(id) { if (!LOOKS[id]) return; nightLook = id; document.querySelectorAll('#looks button').forEach((b) => b.classList.toggle('on', b.dataset.l === id)); }
const ST = {
  A: { zen: '#3f78b8', up: '#86b4e4', mid: '#ffe3b5', hor: '#ffc766', glow: '#ffd27a' },
  B: { zen: '#2b4c8c', up: '#7d86c8', mid: '#ffb98c', hor: '#ff8f3f', glow: '#ff8a33' },
  C: { zen: '#141640', up: '#3a3377', mid: '#a8458a', hor: '#ff7a8a', glow: '#ff7b8f' },
};
for (const k in ST) for (const j in ST[k]) ST[k][j] = C(ST[k][j]);
const U = { uZen: { value: C('#000') }, uUp: { value: C('#000') }, uMid: { value: C('#000') }, uHor: { value: C('#000') }, uGlow: { value: C('#000') },
  uSunDir: { value: sunDir }, uSunVis: { value: 1 }, uDusk: { value: 0 }, uTime: { value: 0 } };
const SKY = /* glsl */`
uniform vec3 uZen, uUp, uMid, uHor, uGlow, uSunDir; uniform float uSunVis, uDusk, uTime;
vec3 skyBase(vec3 d){
  float h = max(d.y, 0.0);
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.14, h));
  c = mix(c, uUp, smoothstep(0.10, 0.42, h));
  c = mix(c, uZen, smoothstep(0.35, 0.95, h));
  float s = max(dot(normalize(d), uSunDir), 0.0);
  c = mix(c, uGlow, pow(s, 10.0)*0.55*uSunVis + pow(s, 2.5)*0.14*uSunVis);
  return c;
}
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=0.5; } return s; }
`;
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: SKY + /* glsl */`
  varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    vec3 col = skyBase(d);
    if(d.y < 0.0) col = uHor;
    // crisp paper-cut clouds
    if(d.y > 0.012){
      vec2 cp = d.xz/(d.y+0.2)*1.25 + vec2(uTime*0.004, 0.0);
      float n = fbm(cp), n2 = fbm(cp + normalize(uSunDir.xz)*0.10);
      float m = smoothstep(0.575, 0.585, n);
      float lit = 1.0 - smoothstep(0.0, 0.02, n2 - n);
      vec3 cl = mix(mix(uUp, uMid, 0.35)*0.92, mix(uMid*1.08, uGlow, 0.55), lit);
      col = mix(col, cl, m * smoothstep(0.012, 0.07, d.y) * 0.96);
    }
    // stars after dark
    vec2 sp = d.xz/(abs(d.y)+0.4)*70.0, sid = floor(sp), sf = fract(sp)-0.5;
    float st = hash21(sid); vec2 off = (vec2(hash21(sid+3.1), hash21(sid+7.7))-0.5)*0.6;
    float dotm = smoothstep(0.07, 0.0, length(sf-off));
    col += step(0.9, st) * dotm * smoothstep(0.1,0.45,d.y) * uDusk * (0.7+0.3*sin(uTime*2.0+st*60.0)) * 1.4;
    // the sun: crisp disc, two soft rings, clipped by the horizon
    float sd = dot(d, uSunDir), R = 0.0052;
    float clip = smoothstep(-0.002, 0.006, d.y);
    float disc = smoothstep(1.0-R, 1.0-R*0.9, sd) * clip;
    float r1 = smoothstep(1.0-R*3.6, 1.0-R*3.3, sd) * clip, r2 = smoothstep(1.0-R*8.0, 1.0-R*7.4, sd) * clip;
    col = mix(col, mix(uGlow, vec3(1.0,0.86,0.5), 0.5), r2*0.32*uSunVis);
    col = mix(col, mix(uGlow, vec3(1.0,0.92,0.62), 0.7), r1*0.5*uSunVis);
    col = mix(col, vec3(1.0,0.96,0.78)*1.35, disc*uSunVis);
    gl_FragColor = vec4(col, 1.0);
  }` }));
sky.renderOrder = -10; scene.add(sky);

/* ═════════════════════════════ lights + shadows ═════════════════════════════ */
const hemi = new THREE.HemisphereLight(0xbcd4f2, 0xf2c98f, 1.1); scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xffe0a0, 3); sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048); const sc = sunLight.shadow.camera; sc.left = sc.bottom = -75; sc.right = sc.top = 75; sc.near = 5; sc.far = 420;
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.06; scene.add(sunLight, sunLight.target);

/* ═════════════════════════════ water ═════════════════════════════ */
const WU = { ...U, uCam: { value: new V3() }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.0021 }, uDeep: { value: C('#1c8da3') }, uShallow: { value: C('#7fe3cf') } };
const water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: WU,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: SKY + /* glsl */`
  uniform vec3 uCam, uFog, uDeep, uShallow; uniform float uFogD; varying vec3 vW;
  void main(){
    vec2 p = vW.xz; float t = uTime;
    float dx = cos(p.x*0.20+t*0.6)*0.20 + cos(p.x*0.8+p.y*0.5-t*1.2)*0.09;
    float dz = cos(p.y*0.28-t*0.5)*0.20 + cos(p.y*1.0-p.x*0.4+t*1.0)*0.09;
    vec3 n = normalize(vec3(-dx, 1.0, -dz));
    vec3 V = normalize(uCam - vW);
    float fres = pow(1.0 - max(dot(n,V),0.0), 3.0);
    vec3 R = reflect(-V, n); R.y = abs(R.y);
    float shore = max(max(p.x-50.0, -70.0-p.x), 0.0);
    vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 60.0, shore));
    col = mix(col, skyBase(R), clamp(0.22 + fres*0.8, 0.0, 1.0));
    // drawn wave crests
    float crest = sin(p.x*0.55 + sin(p.y*0.12+t*0.2)*2.0 + t*0.55) * sin(p.y*0.31 - t*0.35);
    col = mix(col, uGlow*1.05, smoothstep(0.86, 0.9, crest)*0.35*uSunVis + smoothstep(0.9,0.93,crest)*0.12);
    // sun path: banded, hand-drawn glints
    float sunAlign = max(dot(normalize(vec3(R.x,0.0,R.z)), normalize(vec3(uSunDir.x,0.0,uSunDir.z))), 0.0);
    float path = pow(sunAlign, 28.0) * smoothstep(0.0, 0.4, R.y);
    float glint = step(0.72, noise(vec2(p.x*0.5 + t*0.3, p.y*1.7)) ) * path;
    col += vec3(1.0,0.82,0.48) * (glint*1.35 + path*0.22) * uSunVis;
    // foam
    float edge = p.x > 0.0 ? p.x - 50.0 : -70.0 - p.x;
    float wob = sin(p.y*0.16 + t*0.8)*1.4 + sin(p.y*0.45 - t*1.3)*0.4;
    float foam = smoothstep(1.4, 0.7, abs(edge - 1.5 - wob - sin(t*0.5)*1.0)) * 0.9;
    col = mix(col, vec3(1.0,0.97,0.9), clamp(foam,0.0,1.0));
    float f = 1.0 - exp(-pow(length(uCam - vW)*uFogD, 2.0));
    gl_FragColor = vec4(mix(col, uFog, clamp(f,0.0,1.0)), 1.0);
  }` }));
water.position.y = -0.35; scene.add(water);

/* ═════════════════════════════ canvas helpers ═════════════════════════════ */
const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
const GLOW = (() => { const [c, g] = cvs(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const LINEN = (() => {
  const [c, g] = cvs(64, 64); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 64; i += 2) { g.fillStyle = `rgba(150,130,100,${0.06 + ((i * 7) % 5) * 0.012})`; g.fillRect(i, 0, 1, 64); g.fillRect(0, i, 64, 1); }
  for (let k = 0; k < 90; k++) { g.fillStyle = 'rgba(120,100,70,.10)'; g.fillRect(rr(0, 60), rr(0, 64), rr(3, 9), 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4; return t;
})();
const BEAMTEX = (() => { const [c, g] = cvs(64, 256); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,.9)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); const t = new THREE.CanvasTexture(c); return t; })();

/* ═════════════════════════════ ground ═════════════════════════════ */
const groundTex = (() => {
  const W = 2048, H = 256, [c, g] = cvs(W, H);
  const X = (x) => ((x - LAND.x0) / (LAND.x1 - LAND.x0)) * W;
  const band = (a, b, col) => { g.fillStyle = col; g.fillRect(X(a), 0, X(b) - X(a), H); };
  band(-70, -10, '#f1e2cd'); band(-10, -6, '#f6ead6'); band(-6, 6, '#7d84a0'); band(6, 9.5, '#f6ead6');
  band(9.5, 25, '#b9e0a3'); band(25, 45.5, '#f8e3b5'); band(45.5, 50, '#e4c293');
  g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 700; i++) g.fillRect(X(rr(25, 45)), rr(0, H), rr(6, 22), 2);   // soft sand ripples
  g.fillStyle = 'rgba(70,120,60,.18)'; for (let i = 0; i < 500; i++) g.fillRect(X(rr(9.5, 25)), rr(0, H), 3, 5);          // lawn flecks
  g.strokeStyle = 'rgba(150,110,90,.28)'; g.lineWidth = 2;
  [[-10, -6], [6, 9.5]].forEach(([a, b]) => { for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(X(a), y); g.lineTo(X(b), y); g.stroke(); } });
  g.fillStyle = '#fff'; g.fillRect(X(-6.1) - 3, 0, 6, H); g.fillRect(X(6.1) - 3, 0, 6, H);
  g.fillStyle = '#ffe69a'; g.fillRect(X(-0.12), 0, X(0.12) - X(-0.12), H * 0.5);
  g.fillStyle = 'rgba(255,255,255,.7)'; [-3, 3].forEach((x) => g.fillRect(X(x) - 2, 0, 4, H * 0.3));
  g.fillStyle = '#fff6e4'; g.fillRect(X(15.5), 0, X(18.5) - X(15.5), H);
  for (const [a, b] of [[-10, -6], [6, 9.5]]) for (let i = 0; i < 2600; i++) { g.fillStyle = pick(['rgba(232,121,90,.35)', 'rgba(47,181,173,.3)', 'rgba(242,169,59,.3)', 'rgba(255,255,255,.5)']); g.fillRect(X(rr(a, b)), rr(0, H), 2, 2); }   // terrazzo chips
  for (let y = 0; y < H; y += 32) { g.fillStyle = (y / 32) % 2 ? '#2fb5ad' : '#e8795a'; g.fillRect(X(-6.7), y, X(-6.2) - X(-6.7), 32); g.fillRect(X(6.2), y, X(6.7) - X(6.2), 32); }   // deco curb
  return tex(c, 1, LAND.z1 * 2 / 16);
})();
const land = new THREE.Mesh(new THREE.PlaneGeometry(LAND.x1 - LAND.x0, LAND.z1 - LAND.z0).rotateX(-Math.PI / 2), toon(0xffffff, { map: groundTex }));
land.position.set((LAND.x0 + LAND.x1) / 2, 0, 0); land.receiveShadow = true; scene.add(land);
const landBase = new THREE.Mesh(new THREE.BoxGeometry(LAND.x1 - LAND.x0, 2, LAND.z1 - LAND.z0), toon(0xeacba0));
landBase.position.set((LAND.x0 + LAND.x1) / 2, -1.02, 0); scene.add(landBase);

/* ═════════════════════════════ art-deco hotels ═════════════════════════════ */
const windowMats = [], neonMats = [], colliders = [], HOTELS = [];
let QUEST_ROOF = null;
const VILLA = { cz: 62, done: false };
function facade(base) {
  const S = 256, [a, ga] = cvs(S, S), [e, ge] = cvs(S, S);
  ga.fillStyle = base; ga.fillRect(0, 0, S, S); ge.fillStyle = '#000'; ge.fillRect(0, 0, S, S);
  const col = C(base), hsl = {}; col.getHSL(hsl);
  const band = '#' + new THREE.Color().setHSL(hsl.h, clamp(hsl.s * 0.9 + 0.1, 0, 1), clamp(hsl.l - 0.13, 0, 1)).getHexString();
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const x = q * 64 + 17, y = r * 64 + 13;
    ga.fillStyle = '#fff8ea'; ga.fillRect(x - 3, y - 3, 36, 42);
    const gr = ga.createLinearGradient(0, y, 0, y + 36); gr.addColorStop(0, '#9cc9ec'); gr.addColorStop(1, '#3d6fa6'); ga.fillStyle = gr; ga.fillRect(x, y, 30, 36);
    ga.fillStyle = 'rgba(255,255,255,.35)'; ga.beginPath(); ga.moveTo(x + 4, y + 36); ga.lineTo(x + 16, y); ga.lineTo(x + 24, y); ga.lineTo(x + 12, y + 36); ga.fill();
    ga.fillStyle = '#fff8ea'; ga.fillRect(x + 14, y, 2, 36);
    if (rnd() < 0.55) { ge.fillStyle = pick(['#ffd88a', '#ffe9b8', '#ffc27a']); ge.fillRect(x + 1, y + 1, 28, 34); }
  }
  for (let r = 0; r < 4; r++) { ga.fillStyle = band; ga.fillRect(0, r * 64 + 56, S, 6); }
  return [a, e];
}
const facadeCache = new Map();
function facadeMat(hex, w, h) {
  if (!facadeCache.has(hex)) facadeCache.set(hex, facade(hex));
  const [a, e] = facadeCache.get(hex), rx = Math.max(1, Math.round(w / 13)), ry = Math.max(1, Math.round(h / 12.5));
  const m = toon(0xffffff, { map: tex(a, rx, ry), emissive: 0xffffff, emissiveMap: tex(e, rx, ry), emissiveIntensity: 0 }); windowMats.push(m); return m;
}
function signTexture(text, color, w = 512, h = 160, vertical = false) {
  const [c, g] = cvs(w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
  if (vertical) {
    g.font = `700 ${Math.min(w * 0.7, h / (text.length + 0.6) * 0.95)}px Montserrat, sans-serif`; const ch = text.toUpperCase().split(''), step = h / (ch.length + 0.6);
    ch.forEach((l, i) => { g.lineWidth = 7; g.strokeStyle = color; g.strokeText(l, w / 2, (i + 0.85) * step); g.fillStyle = '#fff8ea'; g.fillText(l, w / 2, (i + 0.85) * step); });
  } else {
    g.font = `italic 500 ${h * 0.62}px "Cormorant Garamond","Brush Script MT","Snell Roundhand",cursive`;
    g.lineWidth = 9; g.strokeStyle = color; g.strokeText(text, w / 2, h / 2); g.fillStyle = '#fff8ea'; g.fillText(text, w / 2, h / 2);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const neon = (hex) => { const m = new THREE.MeshBasicMaterial({ color: C(hex), toneMapped: false }); neonMats.push({ m, hex }); return m; };
const signMat = (t) => { const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }); neonMats.push({ m, hex: '#ffffff', sign: true }); return m; };
const NAMES = ['Casa Luna', 'Aurora', 'Mirage', 'The Pearl', 'Seashell', 'Palmetto', 'Coral Deco', 'Starlite', 'Rosewater', 'Lilac Court', 'Opal', 'Sirena', 'Marlin', 'Halcyon'];

const CROWD = [], BEAMS = [], CLUBGLOW = [], MUSIC = [], NIGHTFX = [], CLUBS = [];
const hash01 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
function hotel(cx, cz, w, d, h, opts = {}) {
  const g = new THREE.Group(), base = opts.color || pick(PAL);
  const x0 = cx - d / 2, x1 = cx + d / 2, z0 = cz - w / 2, z1 = cz + w / 2;
  const sideMat = facadeMat(base, w, h), endMat = facadeMat(base, d, h), roofMat = toon(C(base).multiplyScalar(0.95));
  const body = edged(new THREE.Mesh(new THREE.BoxGeometry(d, h, w), [sideMat, sideMat, roofMat, roofMat, endMat, endMat])); body.position.set(cx, h / 2, cz); g.add(body);
  const cream = toon(0xfff6e6), trim = pick(ACCENT), trim2 = pick(ACCENT.filter((n) => n !== trim));
  if (opts.detail !== false) {
    const floors = Math.floor(h / 3.4);
    for (let f = 1; f < Math.min(floors, 5); f++) { const led = edged(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, w + 0.5), cream)); led.position.set(x1 + 0.7, f * (h / floors) - 0.2, cz); g.add(led); const tube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, w + 0.5), neon(f % 2 ? '#5fe3cf' : trim2)); tube.position.set(x1 + 1.42, f * (h / floors) - 0.2, cz); g.add(tube); }
    const th = h * rr(0.35, 0.6), tw = w * rr(0.32, 0.45), td = d * rr(0.5, 0.7);
    const tower = edged(new THREE.Mesh(new THREE.BoxGeometry(td, th, tw), [endMat, endMat, roofMat, roofMat, sideMat, sideMat])); const tz = cz + rr(-w * 0.15, w * 0.15);
    tower.position.set(x1 - td / 2 - 0.5, h + th / 2, tz); g.add(tower);
    const cap = edged(new THREE.Mesh(new THREE.BoxGeometry(td + 0.8, 0.4, tw + 0.8), cream)); cap.position.set(tower.position.x, h + th + 0.2, tz); g.add(cap);
    const n1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, w + 0.3), neon(trim)); n1.position.set(x1 + 0.12, h + 0.12, cz); g.add(n1);
    const n2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, w + 0.3), neon(trim2)); n2.position.set(x1 + 0.12, h * 0.55, cz); g.add(n2);
    { const wm = new THREE.MeshBasicMaterial({ map: GLOW, color: C(trim), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); NIGHTFX.push({ m: wm, k: 0.55 });
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.05, h * 1.05), wm); wash.position.set(x1 + 0.06, h / 2, cz); wash.rotation.y = Math.PI / 2; g.add(wash);
      const rm = new THREE.MeshBasicMaterial({ map: GLOW, color: C(trim2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); NIGHTFX.push({ m: rm, k: 0.42 });
      const refl = new THREE.Mesh(new THREE.PlaneGeometry(8, w * 1.1).rotateX(-Math.PI / 2), rm); refl.position.set(-3.2, 0.04, cz); g.add(refl); }
    const sx = x1 - 1.2, sz = cz + rr(-w * 0.3, w * 0.3), nm = opts.name || pick(NAMES);
    const fin = edged(new THREE.Mesh(new THREE.BoxGeometry(0.35, 7, 1.2), toon(base))); fin.position.set(sx, h + th + 3.8, sz); g.add(fin);
    const finMat = signMat(signTexture(nm, trim, 200, 560, true));
    const fs = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 7.6), finMat); fs.position.set(sx + 0.2, h + th + 3.8, sz); fs.rotation.y = Math.PI / 2; g.add(fs);
    const fs2 = fs.clone(); fs2.position.x = sx - 0.2; fs2.rotation.y = -Math.PI / 2; g.add(fs2);
    const sw = Math.min(w * 0.7, 10), sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.31), signMat(signTexture(nm, trim))); sign.position.set(x1 + 1.55, 5.2, cz); sign.rotation.y = Math.PI / 2; g.add(sign);
    const porch = edged(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, w * 0.8), cream)); porch.position.set(x1 + 1.3, 4.2, cz); g.add(porch);
    const cols = Math.max(3, Math.floor(w / 3.2));
    for (let i = 0; i < cols; i++) { const pz = cz - (w * 0.8) / 2 + 0.4 + (i * (w * 0.8 - 0.8)) / (cols - 1); const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.1, 10), cream); pc.position.set(x1 + 2.4, 2.1, pz); g.add(pc); }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, w * 0.8), toon(trim)); stripe.position.set(x1 + 2.62, 4.05, cz); g.add(stripe);
    const awn = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, w * 0.8), toon(trim2)); awn.position.set(x1 + 2.6, 3.4, cz); g.add(awn);
    if (Math.floor(Math.abs(cz) * 7) % 2) for (let k = 0; k < 3; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 20), neon(k % 2 ? '#5fe3cf' : trim2)); ring.rotation.y = Math.PI / 2; ring.position.set(x1 + 0.2, 5.6 + k * 1.2, cz - w / 2 + 1.1); g.add(ring); }
    if (opts.club) {
      const cw = w * 0.8, mq = signMat(signTexture(`Club ${nm}`, '#ff6f6f', 640, 180));
      for (const sgn of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.0), mq); m.position.set(x1 + 3.05, 3.0, cz + sgn * (cw / 2 - 0.2)); m.rotation.y = sgn > 0 ? 0 : Math.PI; g.add(m); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.5), toon(0xe8b64a)); arm.position.set(x1 + 2.6, 3.55, cz + sgn * (cw / 2 - 0.2)); g.add(arm); }
      const gm = new THREE.MeshBasicMaterial({ color: 0xff6f6f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); CLUBGLOW.push(gm);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(cw, 3.4), gm); floor.position.set(x1 + 0.06, 2.0, cz); floor.rotation.y = Math.PI / 2; g.add(floor);
      MUSIC.push({ x: x1 + 2, z: cz, kind: 'club' }); CLUBS.push({ name: nm, x: x1 + 3.4, z: cz, h });
      const ropeM = toon(0xb3203f), goldM = toon(0xe8b64a);
      for (const [za, zb] of [[-cw / 2 + 1, -1.2], [1.2, cw / 2 - 1]]) {
        const len = zb - za, rope = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), ropeM); rope.position.set(x1 + 3.4, 0.85, cz + (za + zb) / 2); g.add(rope);
        for (const zz of [za, zb]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.95, 8), goldM); post.position.set(x1 + 3.4, 0.48, cz + zz); g.add(post); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), goldM); ball.position.set(x1 + 3.4, 0.98, cz + zz); g.add(ball); }
      }
      for (let k = 0; k < 10; k++) CROWD.push({ x: x1 + 3.95 + hash01(cz, k) * 0.5, z: cz - cw / 2 + 1.2 + (k / 9) * (cw - 2.4), ph: hash01(k, cz) * 6.28, dance: 0, ci: Math.floor(hash01(cz + 1, k) * 6), si: Math.floor(hash01(k, cz + 2) * 4) });
      for (let k = 0; k < 7; k++) CROWD.push({ x: x1 + 1.0 + hash01(cz + 3, k) * 1.4, z: cz - cw / 2 + 1 + hash01(k, cz + 4) * (cw - 2), ph: hash01(k, cz + 5) * 6.28, dance: 1, ci: Math.floor(hash01(cz + 6, k) * 6), si: Math.floor(hash01(k, cz + 7) * 4) });
      const bm = new THREE.MeshBasicMaterial({ color: 0xff6f6f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      for (let b = 0; b < 2; b++) { const m = bm.clone(); m.color.set(b ? '#5fe3cf' : '#ff6f6f'); const geo = new THREE.CylinderGeometry(2.2, 0.08, 70, 14, 1, true); geo.translate(0, 35, 0); const piv = new THREE.Group(); piv.position.set(tower.position.x, h + th + 0.4, tz); piv.add(new THREE.Mesh(geo, m)); g.add(piv); BEAMS.push({ piv, m, ph: b * 3.1 + hash01(cz, 9) * 6, sp: 0.5 + b * 0.2 }); }
    }
    if (opts.quest) QUEST_ROOF = { x: tower.position.x, y: h + th + 5.5, z: tz };
  }
  shadowed(g); scene.add(g);
  colliders.push({ x0, x1: x1 + 2.7, z0, z1, h: h + 1 }); HOTELS.push({ cx, cz, w, d, h });
}
(function strip() {
  let z = -158, i = 0, questDone = false;
  while (z < 150) {
    if (!VILLA.done && z > 44) { VILLA.done = true; VILLA.cz = z + 17; z += 34 + rr(3, 4); continue; }
    const w = rr(15, 24), d = rr(14, 20); let h = rr(9, 24), quest = false;
    if (!questDone && z + w / 2 > -42 && z + w / 2 < -12) { h = 19; quest = true; questDone = true; }
    hotel(-11.5 - d / 2 - rr(0, 1.5), z + w / 2, w, d, h, { name: NAMES[i++ % NAMES.length], quest, club: i % 3 === 2 }); z += w + rr(2.5, 5);
  }
  z = -160;
  while (z < 160) { const w = rr(18, 30), d = rr(14, 22), h = rr(22, 46); hotel(-42 - d / 2 - rr(0, 5), z + w / 2, w, d, h, { detail: false }); z += w + rr(4, 9); }
})();

/* distant downtown across the bay */
(function skyline() {
  const mat = new THREE.MeshBasicMaterial({ color: 0x8fa2d6 });
  for (let i = 0; i < 38; i++) {
    const w = rr(14, 30), h = rr(50, 190) * (i % 9 === 0 ? 1.4 : 1), d = rr(14, 26);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(rr(-380, -290), h / 2 - 2, -330 + (i / 38) * 720 + rr(-6, 6)); scene.add(b);
  }
})();

/* ═════════════════════════════ palms ═════════════════════════════ */
const palmGeo = (() => {
  const parts = [], curve = new THREE.CatmullRomCurve3([new V3(0, 0, 0), new V3(0.35, 3, 0.1), new V3(0.85, 6, 0.1), new V3(1.1, 8.6, 0)]);
  const trunk = new THREE.TubeGeometry(curve, 10, 0.27, 7, false); trunk.deleteAttribute('uv');
  const tc = [], tp = trunk.attributes.position;
  for (let i = 0; i < tp.count; i++) { const k = clamp(tp.getY(i) / 8.6, 0, 1), band = Math.floor(tp.getY(i) * 2.6) % 2 ? 0.94 : 1; const cc = C('#d8b48a').lerp(C('#efd6b0'), k * 0.5).multiplyScalar(band); tc.push(cc.r, cc.g, cc.b); }
  trunk.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); parts.push(trunk);
  const top = curve.getPoint(1);
  for (let i = 0; i < 10; i++) {
    const f = new THREE.PlaneGeometry(1, 1, 2, 8); f.deleteAttribute('uv'); const p = f.attributes.position, cs = [];
    const len = rr(4.2, 5.4), yaw = (i / 10) * Math.PI * 2 + rr(-0.15, 0.15), up = rr(0.1, 0.5);
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + 0.5, s = p.getX(j), wid = 1.25 * Math.sin(Math.PI * (t * 0.85 + 0.08)) * (1 - t * 0.3);
      const out = t * len, y = up * out - 0.17 * out * out * 0.45, lx = out, ly = y + Math.abs(s) * wid * 0.45, lz = s * wid, c = Math.cos(yaw), sn = Math.sin(yaw);
      p.setXYZ(j, top.x + lx * c - lz * sn, top.y + ly, top.z + lx * sn + lz * c);
      const gcol = C('#2f9d78').lerp(C('#a9e6a0'), t * 0.75); cs.push(gcol.r, gcol.g, gcol.b);
    }
    f.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); parts.push(f);
  }
  const m = mergeGeometries(parts); m.computeVertexNormals(); return m;
})();
const palmSpots = [];
for (let z = -160; z < 165; z += rr(10, 13)) palmSpots.push([7.6, z]);
for (let z = -158; z < 165; z += rr(16, 20)) palmSpots.push([-9.6, z]);
for (let i = 0; i < 34; i++) palmSpots.push([rr(11, 24), rr(-165, 165)]);
for (let i = 0; i < 12; i++) palmSpots.push([rr(27, 40), rr(-165, 165)]);
for (let a = 0; a < 8; a++) palmSpots.push([16 + Math.cos(a / 8 * 6.283) * 8.5, Math.sin(a / 8 * 6.283) * 8.5]);
[[-14, 5.5], [-14, -5.5], [-20, 7], [-20, -7]].forEach(([x, dz]) => palmSpots.push([x, VILLA.cz + dz]));
const lampGlobeMat = new THREE.MeshBasicMaterial({ color: C('#fff3d6'), toneMapped: false }), lampHaloMat = new THREE.MeshBasicMaterial({ map: GLOW, color: C('#ffcf6e'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
/* ═════════════════════════════ Little Haiti · North Miami ═════════════════════════════ */
const LH = { z0: -170, z1: -286 }; let spawnTapTap = () => {}; const LHMURAL = [];
(function littleHaiti() {
  const len = LH.z0 - LH.z1, cz0 = (LH.z0 + LH.z1) / 2;
  const gt = groundTex.clone(); gt.needsUpdate = true; gt.repeat.set(1, len / 16);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LAND.x1 - LAND.x0, len).rotateX(-Math.PI / 2), toon(0xffffff, { map: gt })); ground.position.set((LAND.x0 + LAND.x1) / 2, 0, cz0); ground.receiveShadow = true; scene.add(ground);
  const base = new THREE.Mesh(new THREE.BoxGeometry(LAND.x1 - LAND.x0, 2, len), toon(0xeacba0)); base.position.set((LAND.x0 + LAND.x1) / 2, -1.02, cz0); scene.add(base);
  const BRIGHT = ['#14b8c4', '#ffc93c', '#ff6f59', '#2f6fdb', '#e8438f', '#35c27a', '#ff9f1c', '#8e5bd9'], DEEP = ['#14606b', '#a86a00', '#9b2d1f', '#173f8c', '#8f1f55', '#1b7a48', '#b05e00', '#4d2f8a'];
  const white = toon(0xfff9ee), roofCols = ['#c4513a', '#1f8a8a', '#3a3f6b', '#d98b2b'].map((c) => toon(c));
  /* painted-cottage front texture */
  const cotCache = new Map();
  const cottageMat = (i) => {
    if (cotCache.has(i)) return cotCache.get(i);
    const [c, g] = cvs(256, 256), wall = BRIGHT[i % 8], sh = DEEP[(i + 3) % 8];
    g.fillStyle = wall; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 10; y < 256; y += 14) g.fillRect(0, y, 256, 2);
    g.fillStyle = '#fff9ee'; for (let x = 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 8, 22); g.lineTo(x + 16, 0); g.fill(); }
    const win = (x, y) => { g.fillStyle = sh; g.fillRect(x - 12, y, 12, 64); g.fillRect(x + 48, y, 12, 64); g.fillStyle = '#fff9ee'; g.fillRect(x - 2, y - 4, 54, 72); g.fillStyle = '#2f4b7a'; g.fillRect(x + 2, y, 46, 64); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 6, y + 4, 12, 56); g.fillStyle = '#fff9ee'; g.fillRect(x + 24, y, 2, 64); g.fillRect(x + 2, y + 30, 46, 2); };
    win(22, 150); win(176, 150);
    g.fillStyle = sh; g.fillRect(106, 128, 46, 128); g.fillStyle = '#fff9ee'; g.fillRect(102, 124, 54, 6); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(112, 140, 34, 36); g.fillStyle = '#ffd25a'; g.beginPath(); g.arc(144, 198, 3, 0, 7); g.fill();
    const m = toon(0xffffff, { map: tex(c) }); cotCache.set(i, m); return m;
  };
  const gableGeo = (w, d, h, over = 0.5) => { const sp = new THREE.Shape(); sp.moveTo(-w / 2 - over, 0); sp.lineTo(w / 2 + over, 0); sp.lineTo(0, h); sp.closePath(); const g = new THREE.ExtrudeGeometry(sp, { depth: d + over * 2, bevelEnabled: false }); g.translate(0, 0, -(d + over * 2) / 2); g.rotateY(Math.PI / 2); return g; };
  const cottage = (cx, cz, w, d, h, i) => {
    const g = new THREE.Group(), x1 = cx + d / 2, wallM = toon(BRIGHT[i % 8]), front = cottageMat(i);
    const body = edged(new THREE.Mesh(new THREE.BoxGeometry(d, h, w), [front, wallM, wallM, wallM, wallM, wallM])); body.position.set(cx, h / 2, cz); g.add(body);
    const roof = edged(new THREE.Mesh(gableGeo(w, d, h * 0.55), roofCols[i % 4])); roof.position.set(cx, h, cz); g.add(roof);
    const gab = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), toon(DEEP[(i + 3) % 8])); gab.rotation.y = Math.PI / 2; gab.position.set(x1 + 0.03, h + h * 0.22, cz); g.add(gab);
    const slab = edged(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, w * 0.82), white)); slab.position.set(x1 + 0.95, 0.3, cz); g.add(slab);
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8), white); post.position.set(x1 + 1.7, 1.5, cz + s * (w * 0.41 - 0.15)); g.add(post); }
    const pr = edged(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, w * 0.88), toon(DEEP[(i + 5) % 8]))); pr.position.set(x1 + 1.0, 2.78, cz); pr.rotation.z = 0.12; g.add(pr);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, w * 0.82), white); fr.position.set(x1 + 1.78, 2.5, cz); g.add(fr);
    shadowed(g); scene.add(g); colliders.push({ x0: cx - d / 2, x1: x1 + 1.9, z0: cz - w / 2, z1: cz + w / 2, h: h + 2 });
    if (i % 3 === 0) for (let k = 0; k < 3; k++) CROWD.push({ x: x1 + 1.1 + hash01(cz, k) * 0.4, z: cz - w * 0.25 + k * 1.2 * (w > 8 ? 1.1 : 1), ph: hash01(k, cz) * 6.28, dance: 0, ci: Math.floor(hash01(cz + 1, k) * 6), si: Math.floor(hash01(k, cz + 2) * 4) });
  };
  const mz0 = -252, mz1 = -228;
  let z = LH.z0 - 6, i = 0;
  while (z > LH.z1 + 6) {
    const w = rr(7, 9.5), d = rr(6, 8), h = rr(4.2, 5.2);
    if (z - w < mz1 && z > mz0) { z = mz0 - 2; continue; }
    cottage(-11.5 - d / 2 - rr(0, 1), z - w / 2, w, d, h, i++); z -= w + rr(1.6, 3);
  }
  /* mural boards on the park side */
  const mural = (seed) => {
    const [c, g] = cvs(1024, 384), pal = [['#14b8c4', '#e8438f'], ['#ffc93c', '#2f6fdb'], ['#ff6f59', '#35c27a']][seed % 3];
    const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]); g.fillStyle = gr; g.fillRect(0, 0, 1024, 384);
    g.fillStyle = '#fff2b8'; g.beginPath(); g.arc(250 + seed * 120, 150, 70, 0, 7); g.fill(); g.strokeStyle = '#fff2b8'; g.lineWidth = 6; for (let r = 0; r < 16; r++) { const a = r / 16 * 6.283; g.beginPath(); g.moveTo(250 + seed * 120 + Math.cos(a) * 84, 150 + Math.sin(a) * 84); g.lineTo(250 + seed * 120 + Math.cos(a) * 124, 150 + Math.sin(a) * 124); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 6; k++) { g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, 300 + k * 14 + Math.sin(x / 40 + k) * 8); g.lineTo(1024, 384); g.lineTo(0, 384); g.fill(); }
    for (let k = 0; k < 5; k++) { const x = 560 + k * 90 + hash01(seed, k) * 30; g.strokeStyle = '#1b5e3f'; g.lineWidth = 8; g.beginPath(); g.moveTo(x, 330); g.quadraticCurveTo(x + 14, 220, x - 6, 140); g.stroke(); g.fillStyle = '#35c27a'; for (let l = 0; l < 6; l++) { const a = -2.9 + l * 0.6; g.beginPath(); g.ellipse(x - 6 + Math.cos(a) * 26, 140 + Math.sin(a) * 14, 28, 7, a, 0, 7); g.fill(); } }
    for (let k = 0; k < 9; k++) { g.fillStyle = pick(['#fff9ee', '#ffd25a', '#ff6f59', '#e8438f']); const x = 40 + hash01(seed, k + 9) * 940, y = 40 + hash01(k, seed + 4) * 120; for (let p = 0; p < 6; p++) { g.beginPath(); g.ellipse(x + Math.cos(p) * 12, y + Math.sin(p) * 12, 11, 6, p, 0, 7); g.fill(); } g.fillStyle = '#7a3b00'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
    g.lineWidth = 14; g.strokeStyle = '#fff9ee'; g.strokeRect(7, 7, 1010, 370); g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '600 44px Montserrat, sans-serif'; g.textAlign = 'center'; g.fillText(['LAKAY', 'SOLÈY', 'FANMI'][seed % 3], 512, 62);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  [-196, -218, -262, -278].forEach((zz, k) => {
    const mm = new THREE.MeshBasicMaterial({ map: mural(k), toneMapped: false }); LHMURAL.push(mm); const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2), mm); m.position.set(12, 3.4, zz); m.rotation.y = -Math.PI / 2; scene.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.4, 14.4), white); back.position.set(12.25, 3.4, zz); scene.add(back); colliders.push({ x0: 11.8, x1: 12.5, z0: zz - 7, z1: zz + 7, h: 6 });
  });
  /* gate banner */
  { const bt = signTexture('Little Haiti · Lakay', '#ff8f3f', 1024, 230), bm = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.1), signMat(bt)); bm.position.set(0, 8.4, LH.z0 - 1); bm.rotation.y = Math.PI / 2; scene.add(bm);
    for (const x of [-7.4, 7.4]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 9.6, 8), white); p.position.set(x, 4.8, LH.z0 - 1); scene.add(p); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 15), white); bar.position.set(0, 9.9, LH.z0 - 1); scene.add(bar); }
  /* lamps + bunting */
  const flagMats = BRIGHT.map((c) => new THREE.MeshBasicMaterial({ color: C(c), side: THREE.DoubleSide, toneMapped: false })), tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.28, 0, 0, 0.28, 0, -0.62, 0], 3));
  for (let lz = LH.z0 - 8; lz > LH.z1; lz -= 16) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6, 8), toon(0xfff6e6)); pole.position.set(-6.8, 3, lz); scene.add(pole); const pole2 = pole.clone(); pole2.position.set(6.6, 3, lz); scene.add(pole2);
    for (const x of [-6.8, 6.6]) { const gl = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), lampGlobeMat); gl.position.set(x, 6.2, lz); scene.add(gl); const ha = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), lampHaloMat); ha.position.set(x, 6.2, lz); scene.add(ha); }
    for (let f = 1; f < 14; f++) { const u = f / 14, f1 = new THREE.Mesh(tri, flagMats[(f + Math.round(-lz)) % 8]); f1.position.set(-6.8 + 13.4 * u, 5.9 - Math.sin(Math.PI * u) * 0.9, lz); scene.add(f1); }
  }
  for (let pz = LH.z0 - 10; pz > LH.z1; pz -= rr(11, 14)) { palmSpots.push([7.6, pz]); palmSpots.push([-9.6, pz - 5]); }
  for (let k = 0; k < 14; k++) palmSpots.push([rr(14, 24), rr(LH.z1, LH.z0)]);
  /* Marché Soleil — open-air market hall */
  { const X0 = -34, X1 = -13, cz = (mz0 + mz1) / 2, Wd = X1 - X0, Dp = mz1 - mz0, g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.2, Dp), toon('#f2d9a8')); floor.position.set((X0 + X1) / 2, 0.1, cz); g.add(floor);
    const [rc, rg] = cvs(256, 256); for (let k = 0; k < 8; k++) { rg.fillStyle = BRIGHT[k]; rg.fillRect(k * 32, 0, 32, 256); } const rt = tex(rc, 1, 1);
    const roof = edged(new THREE.Mesh(new THREE.BoxGeometry(Wd + 1.4, 0.3, Dp + 1.4), [toon(0xffffff), toon(0xffffff), toon(0xffffff, { map: rt }), toon(0xfff9ee), toon(0xffffff), toon(0xffffff)])); roof.position.set((X0 + X1) / 2, 4.6, cz); g.add(roof);
    for (const px of [X0 + 1, (X0 + X1) / 2, X1 - 1]) for (const pz of [mz0 + 1, cz, mz1 - 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4.5, 8), white); p.position.set(px, 2.3, pz); g.add(p); }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.2), signMat(signTexture('Marché Soleil', '#ff6f59', 800, 180))); sg.position.set(X1 + 0.9, 5.7, cz); sg.rotation.y = Math.PI / 2; g.add(sg);
    const crates = []; const stallM = toon('#a87850'), clothC = ['#ff6f59', '#ffc93c', '#14b8c4', '#e8438f', '#35c27a'];
    for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) {
      const sx = X0 + 4.5 + r * 6.2, sz = mz0 + 4 + q * 14, tb = edged(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.3), stallM)); tb.position.set(sx, 0.65, sz); g.add(tb);
      const cl = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.04, 1.4), toon(clothC[(r * 2 + q) % 5])); cl.position.set(sx, 1.12, sz); g.add(cl);
      for (let k = 0; k < 9; k++) crates.push([sx - 1.2 + (k % 5) * 0.6, 1.3 + (k > 4 ? 0.25 : 0), sz + (k > 4 ? 0.2 : -0.2), pick(['#ff9f1c', '#ffd25a', '#35c27a', '#e8438f', '#ff6f59', '#a6e22e'])]);
      for (let k = 0; k < 3; k++) CROWD.push({ x: sx - 1 + k, z: sz + 1.6, ph: hash01(k, sx) * 6.28, dance: 0, ci: Math.floor(hash01(sx, k) * 6), si: Math.floor(hash01(k, sz) * 4) });
    }
    const fruit = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), toon(0xffffff), crates.length); crates.forEach(([x, y, zz, col], k) => { fruit.setMatrixAt(k, new THREE.Matrix4().makeTranslation(x, y, zz)); fruit.setColorAt(k, C(col)); }); g.add(fruit);
    for (let k = 0; k < 9; k++) CROWD.push({ x: X0 + 12 + hash01(k, 3) * 2.4, z: cz - 3 + hash01(3, k) * 6, ph: hash01(k, 7) * 6.28, dance: 1, ci: Math.floor(hash01(k, 11) * 6), si: Math.floor(hash01(11, k) * 4) });
    for (let k = 0; k < 28; k++) { const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), neon(pick(['#ffd27a', '#ff9a7a', '#7de3e0']))); bulb.position.set(X0 + 1 + (k / 27) * (Wd - 2), 4.1 - Math.sin(Math.PI * k / 27) * 0.01 + (k % 2) * 0.12, cz + Math.sin(k) * 4); g.add(bulb); }
    MUSIC.push({ x: (X0 + X1) / 2, z: cz, kind: 'market' });
    shadowed(g); scene.add(g); colliders.push({ x0: X0 - 0.5, x1: X1 + 0.5, z0: mz0, z1: mz1, h: 0 });
  }
  /* tap-tap: a painted bus, rideable */
  spawnTapTap = () => { const g = new THREE.Group(), wheels = [], dark = toon('#241d2c'), chrome = toon('#f6f4ee');
    const [pc, pg] = cvs(1024, 256), words = ['SOLÈY', 'LAKAY', 'BON VWAYAJ'];
    for (let k = 0; k < 4; k++) { pg.fillStyle = BRIGHT[(k * 2) % 8]; pg.fillRect(k * 256, 0, 256, 256); pg.fillStyle = 'rgba(255,255,255,.85)'; pg.beginPath(); pg.arc(k * 256 + 128, 100, 46, 0, 7); pg.fill(); pg.fillStyle = DEEP[(k * 2 + 1) % 8]; pg.beginPath(); pg.arc(k * 256 + 128, 100, 28, 0, 7); pg.fill(); pg.fillStyle = '#fff9ee'; pg.font = '700 30px Montserrat, sans-serif'; pg.textAlign = 'center'; pg.fillText(words[k % 3], k * 256 + 128, 220); }
    pg.strokeStyle = '#fff9ee'; pg.lineWidth = 10; pg.strokeRect(5, 5, 1014, 246);
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
    const box = (w, h, d, m, x, y, zz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, zz); g.add(b); return b; };
    edged(box(2.1, 0.5, 5.4, dark, 0, 0.6, 0)); edged(box(2.0, 0.9, 1.7, toon('#ffc93c'), 0, 1.25, 1.75));
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), new THREE.MeshBasicMaterial({ map: pt, toneMapped: false })); p.position.set(s * 1.07, 1.55, -0.95); p.rotation.y = s * Math.PI / 2; g.add(p); const q = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.55), toon('#2f6fdb', { side: THREE.DoubleSide })); q.position.set(s * 1.07, 0.9, -0.95); q.rotation.y = s * Math.PI / 2; g.add(q); }
    edged(box(2.3, 0.14, 5.6, toon('#e8438f'), 0, 2.55, 0.1)); for (const [x, zz] of [[-0.95, 2.4], [0.95, 2.4], [-0.95, -2.5], [0.95, -2.5]]) box(0.1, 1.9, 0.1, chrome, x, 1.6, zz);
    box(2.0, 0.9, 0.08, toon('#ffc93c'), 0, 1.25, -2.7);
    for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), neon('#fff3c4')); hl.position.set(s * 0.7, 0.8, 2.65); g.add(hl); }
    for (const [x, zz] of [[-1, 1.6], [1, 1.6], [-1, -1.7], [1, -1.7]]) { const w = wheelPiece(0.42, 0.28, dark, chrome); w.position.set(x * 1.07, 0.42, zz); g.add(w); wheels.push(w); }
    const v = { g, wheels, type: 'car', name: 'tap-tap bus', max: 24, acc: 1.1, turn: 1.0, seatX: -0.5, seatY: 0.35, seatZ: 1.7 }; addVeh(v, -3, -192, 0); };
  /* the north end of the strip looks out to the water: a few umbrellas and towels */
})();

/* nightlife crowd */
const LINENMATS = [];
const PEOPLE = (() => {
  const n = CROWD.length, I = (geo, count = n) => { const m = new THREE.InstancedMesh(geo, toon(0xffffff, { map: LINEN, emissive: C('#ffeccb'), emissiveIntensity: 0 }), count); LINENMATS.push(m.material); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const torso = I(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10)), lower = I(new THREE.CylinderGeometry(0.17, 0.3, 0.62, 12)), head = I(new THREE.SphereGeometry(0.17, 12, 10)), arms = I(new THREE.CapsuleGeometry(0.06, 0.55, 3, 6), n * 2);
  const hatGeo = mergeGeometries([new THREE.CylinderGeometry(0.15, 0.17, 0.14, 14).translate(0, 0.07, 0), new THREE.CylinderGeometry(0.34, 0.34, 0.02, 20)]); const hat = I(hatGeo);
  const tie = I(new THREE.BoxGeometry(0.06, 0.22, 0.03)), pearls = I(new THREE.TorusGeometry(0.15, 0.018, 6, 18)), sash = I(new THREE.BoxGeometry(0.46, 0.07, 0.42));
  const lin = ['#fffdf7', '#f7f1e3', '#eee6d2', '#fff9ec'].map((x) => C(x)), acc = ['#ff8a6a', '#9fe3dc', '#ffd27a', '#9fe3cf'].map((x) => C(x)), sk = ['#f1c9a5', '#d9a074', '#a8714a', '#7a4a2e'].map((x) => C(x));
  CROWD.forEach((p, i) => {
    p.t = hash01(i, 5) < 0.5 ? 0 : 1; p.hat = hash01(i, 9) < (p.t ? 0.85 : 0.4); const L = lin[(i + p.ci) % 4];
    torso.setColorAt(i, L); lower.setColorAt(i, lin[(i + 1) % 4]); head.setColorAt(i, sk[p.si]); hat.setColorAt(i, lin[(i + 2) % 4]); arms.setColorAt(i * 2, L); arms.setColorAt(i * 2 + 1, L);
    tie.setColorAt(i, acc[i % 4]); pearls.setColorAt(i, C('#fffaf0')); sash.setColorAt(i, acc[(i + 1) % 4]);
  });
  head.material = toon(0xffffff); head.material.map = null; head.material.needsUpdate = true;
  return { torso, lower, head, arms, hat, tie, pearls, sash, m: new THREE.Matrix4(), q: new THREE.Quaternion(), pos: new V3(), sc: new V3(), o: new V3(), up: new V3(0, 1, 0), e: new THREE.Euler() };
})();
function updateCrowd(t, dusk) {
  const k = sstep(0.15, 0.7, dusk), P = PEOPLE, { m, q, pos, sc, o, up, e } = P, one = sc.clone().set(1, 1, 1), ZERO = new V3(0.0001, 0.0001, 0.0001);
  const put = (mesh, idx, x, y, z, s3) => { pos.set(x, y, z); m.compose(pos, q, s3 || sc); mesh.setMatrixAt(idx, m); };
  CROWD.forEach((p, i) => {
    const beat = Math.abs(Math.sin(t * 4.2 + p.ph)), hop = p.dance ? beat * 0.22 : Math.sin(t * 1.6 + p.ph) * 0.02, sway = p.dance ? Math.sin(t * 2.1 + p.ph) * 0.18 : 0, yaw = p.dance ? Math.sin(t * 1.3 + p.ph) * 0.9 : Math.PI / 2;
    q.setFromAxisAngle(up, yaw); sc.set(k, k, k); const px = p.x + sway * 0.4, pz = p.z, y0 = hop * k, c = Math.cos(yaw), s = Math.sin(yaw), fwd = (d) => [px + s * d * k, pz + c * d * k];
    put(P.lower, i, px, 0.31 * k + y0, pz, p.t ? sc.clone().set(k * 0.7, k, k * 0.7) : sc.clone().set(k * 1.25, k, k * 1.25));
    put(P.torso, i, px, 0.98 * k + y0, pz); put(P.head, i, px, 1.5 * k + y0, pz);
    const swing = p.dance ? Math.sin(t * 4.2 + p.ph) * 0.5 : 0;
    for (const sd of [-1, 1]) { const ax = px + c * sd * 0.27 * k, az = pz - s * sd * 0.27 * k; q.setFromEuler(e.set(swing * sd * (p.dance ? 1 : 0.1), yaw, sd * 0.1, 'YXZ')); put(P.arms, i * 2 + (sd > 0 ? 1 : 0), ax, 0.95 * k + y0, az); }
    q.setFromAxisAngle(up, yaw);
    put(P.hat, i, px, (p.hat ? 1.6 : -5) * k + y0, pz, p.hat ? sc : ZERO);
    const [tx, tz] = fwd(0.2); put(P.tie, i, tx, p.t ? 1.0 * k + y0 : -5, tz, p.t ? sc : ZERO); put(P.pearls, i, px, p.t ? -5 : 1.28 * k + y0, pz, p.t ? ZERO : sc);
    if (p.t) { const [sx2, sz2] = fwd(0); put(P.sash, i, sx2, 0.7 * k + y0, sz2, sc.clone().set(k * 0.6, k, k * 0.6)); } else put(P.sash, i, px, -5, pz, ZERO);
  });
  LINENMATS.forEach((mm) => (mm.emissiveIntensity = 0.42 * sstep(0.1, 0.8, dusk)));
  for (const key of ['lower', 'torso', 'head', 'arms', 'hat', 'tie', 'pearls', 'sash']) P[key].instanceMatrix.needsUpdate = true;
  const g = sstep(0.1, 0.8, dusk); NIGHTFX.forEach((o) => (o.m.opacity = o.k * g));
  CLUBGLOW.forEach((gm, i) => { gm.color.setHSL((t * 0.12 + i * 0.3) % 1, 0.9, 0.55); gm.opacity = g * (0.35 + 0.2 * Math.sin(t * 8.4 + i)); });
  BEAMS.forEach((b) => { b.piv.rotation.z = Math.sin(t * b.sp + b.ph) * 0.55; b.piv.rotation.x = Math.cos(t * b.sp * 0.8 + b.ph) * 0.45; b.m.opacity = g * 0.2; });
}


const palms = new THREE.InstancedMesh(palmGeo, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), palmSpots.length);
palmSpots.forEach(([x, z], i) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.06, 0.06), rnd() * 6.28, rr(-0.06, 0.06))), s = rr(0.85, 1.3); palms.setMatrixAt(i, new THREE.Matrix4().compose(new V3(x, 0, z), q, new V3(s, s * rr(0.9, 1.15), s))); palms.setColorAt(i, C('#ffffff').lerp(pick([C('#d6ffd0'), C('#ffffff'), C('#c8f2e0')]), rnd())); });
palms.castShadow = true; palms.receiveShadow = true; scene.add(palms);

/* ═════════════════════════════ beach, lamps, fountain ═════════════════════════════ */
const TOWERS = [];
(function beach() {
  const colors = ['#ffb394', '#9fdcd4', '#ffe69a', '#bcdcf2', '#cfe9e0'];
  for (let z = -140, i = 0; z < 160; z += 36, i++) {
    const c = colors[i % colors.length], g = new THREE.Group(), wood = toon(0xfff6e6), body = toon(c);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), wood); l.position.set(a * 1.1, 1.2, b * 1.1); g.add(l); });
    const deck = edged(new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 3), wood)); deck.position.y = 2.4; g.add(deck);
    const cabin = edged(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 2.2), body)); cabin.position.y = 3.4; g.add(cabin);
    const roof = edged(new THREE.Mesh(new THREE.ConeGeometry(2, 0.9, 4), toon('#fff6e6'))); roof.rotation.y = Math.PI / 4; roof.position.y = 4.75; g.add(roof);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), toon('#9cc9ec')); win.position.set(1.11, 3.5, 0); win.rotation.y = Math.PI / 2; g.add(win);
    const stairs = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.8), wood); stairs.position.set(-1.6, 1.2, 0); stairs.rotation.z = 0.7; g.add(stairs);
    const px = 35 + rr(-1.5, 1.5), pz = z + rr(-3, 3); g.position.set(px, 0, pz); g.rotation.y = rr(-0.2, 0.2); scene.add(shadowed(g)); TOWERS.push({ x: px, z: pz });
  }
  const stripeTex = (col) => { const [c, g] = cvs(128, 8); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff6e6' : col; g.fillRect(i * 16, 0, 16, 8); } return tex(c); };
  const cols = ['#e8795a', '#2fb5ad', '#f2a93b', '#3d7fc4'], mats = cols.map((c) => toon(0xffffff, { map: stripeTex(c) }));
  for (let i = 0; i < 28; i++) {
    const x = rr(28, 44), z = rr(-160, 160), um = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.9, 16), mats[i % 4]); um.position.set(x, 2.3, z); um.rotation.y = rnd() * 6;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), toon(0xffffff)); pole.position.set(x, 1.1, z);
    const towel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2).rotateX(-Math.PI / 2), toon(pick(PAL))); towel.position.set(x + 1.6, 0.03, z + rr(-0.5, 0.5)); towel.rotation.y = rr(-0.4, 0.4);
    scene.add(shadowed(um), shadowed(pole), towel);
  }
})();
(function lamps() {
  const spots = []; for (let z = -160; z <= 160; z += 16) { spots.push([-6.8, z]); spots.push([6.6, z + 8]); }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 6, 8), toon(0xfff6e6), spots.length), globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 14, 10), lampGlobeMat, spots.length), halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), lampHaloMat, spots.length);
  spots.forEach(([x, z], i) => { pole.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 3, z)); globe.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 6.2, z)); halo.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 6.2, z)); });
  const dirOf = (x) => (x < 0 ? 1 : -1), arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), toon(0xfff6e6), spots.length), globe2 = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 12, 10), lampGlobeMat, spots.length), halo2 = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.8, 2.8), lampHaloMat, spots.length);
  spots.forEach(([x, z], i) => { const d = dirOf(x); arm.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + d * 0.47, 5.75, z)); globe2.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + d * 0.95, 5.9, z)); halo2.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + d * 0.95, 5.9, z)); });
  const poolM = new THREE.MeshBasicMaterial({ map: GLOW, color: C('#ffcf7a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); NIGHTFX.push({ m: poolM, k: 0.5 });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), poolM, spots.length); spots.forEach(([x, z], i) => pools.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x + (x < 0 ? 2 : -2), 0.05, z))); scene.add(pools);
  pole.castShadow = true; scene.add(pole, globe, halo, arm, globe2, halo2);
})();
const FOUNT = { x: 16, z: 0, r: 4.6 };
const fountainDrops = (() => {
  const g = new THREE.Group(), stone = toon(0xfff6e6), wat = toon('#7fe3e0', { emissive: C('#3fb7c8'), emissiveIntensity: 0.25 });
  const add = (geo, mat, y, edge) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(edge ? edged(m) : m); return m; };
  add(new THREE.CylinderGeometry(4.6, 4.9, 0.9, 48), stone, 0.45, true); add(new THREE.CylinderGeometry(4.2, 4.2, 0.1, 48), wat, 0.88);
  add(new THREE.CylinderGeometry(0.6, 0.9, 3.6, 18), stone, 2.2, true); add(new THREE.CylinderGeometry(2.1, 1.2, 0.6, 32), stone, 3.4, true); add(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 32), wat, 3.72);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.09, 8, 80), toon('#2fb5ad')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.95; g.add(ring);
  g.position.set(FOUNT.x, 0, FOUNT.z); scene.add(shadowed(g));
  const N = 140, pos = new Float32Array(N * 3), pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: GLOW, size: 0.3, color: 0xd8f6ff, transparent: true, depthWrite: false }));
  pts.frustumCulled = false; scene.add(pts); return { pts, pos, N };
})();


/* ═════════════════════════════ Amsterdam Palace (1930), as it stood in 1990 ═════════════════════════════ */
const ironTex = (() => { const [c, g] = cvs(128, 128); g.strokeStyle = '#3a3040'; g.lineWidth = 5; g.fillStyle = '#3a3040'; for (let x = 8; x < 128; x += 16) { g.beginPath(); g.moveTo(x, 22); g.lineTo(x, 128); g.stroke(); g.fillStyle = '#e8b64a'; g.beginPath(); g.moveTo(x - 5, 22); g.lineTo(x, 6); g.lineTo(x + 5, 22); g.fill(); } g.fillStyle = '#3a3040'; g.fillRect(0, 62, 128, 5); g.fillRect(0, 104, 128, 5); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const ironMat = (len, h) => { const t = ironTex.clone(); t.repeat.set(len / 2, 1); t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }); };
function buildVilla() {
  const cz = VILLA.cz, g = new THREE.Group(), stucco = '#f6e6c4', cream = toon(0xfff6e6), tile = toon('#d9774e'), gold = toon('#e8b64a'), dark = toon('#2d2a45');
  const [fa, fe] = (() => {
    const [a, ga] = cvs(256, 256), [e, ge] = cvs(256, 256); ga.fillStyle = stucco; ga.fillRect(0, 0, 256, 256); ge.fillStyle = '#000'; ge.fillRect(0, 0, 256, 256);
    const arch = (ctx, x, y, r, h) => { ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0); ctx.lineTo(x + 2 * r, y + h); ctx.closePath(); ctx.fill(); };
    for (let r = 0; r < 2; r++) for (let q = 0; q < 3; q++) {
      const x = q * 85 + 20, y = r * 128 + 18;
      ga.fillStyle = '#fff6e6'; arch(ga, x - 4, y - 4, 25, 98);
      const gr = ga.createLinearGradient(0, y, 0, y + 90); gr.addColorStop(0, '#9cc9ec'); gr.addColorStop(1, '#3d6fa6'); ga.fillStyle = gr; arch(ga, x, y, 21, 90);
      ga.fillStyle = '#fff6e6'; ga.fillRect(x + 20, y, 2, 90); ga.fillRect(x, y + 44, 42, 2);
      if (rnd() < 0.6) { ge.fillStyle = '#ffd88a'; arch(ge, x, y, 21, 90); }
    }
    ga.fillStyle = '#e8b64a'; ga.fillRect(0, 120, 256, 5); return [a, e];
  })();
  const vm = (rx, ry) => { const m = toon(0xffffff, { map: tex(fa, rx, ry), emissive: 0xffffff, emissiveMap: tex(fe, rx, ry), emissiveIntensity: 0 }); windowMats.push(m); return m; };
  const roofMat = toon(stucco), mf = vm(3, 1.6), ms = vm(2, 1.6);
  const box = (cx, cy, cz2, d, h, w, mats, e = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), mats); m.position.set(cx, cy, cz2); g.add(e ? edged(m) : m); return m; };
  const hip = new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4);
  const roof = (cx, y, cz2, d, h, w) => { const r = edged(new THREE.Mesh(hip, tile)); r.scale.set(d, h, w); r.position.set(cx, y + h / 2, cz2); g.add(r); };
  // main block + wings
  box(-30, 6.5, cz, 16, 13, 28, [mf, mf, roofMat, roofMat, ms, ms]); roof(-30, 13, cz, 18, 3.4, 30);
  for (const s of [-1, 1]) { box(-17.5, 4.25, cz + s * 11.5, 9, 8.5, 8, [ms, ms, roofMat, roofMat, mf, mf]); roof(-17.5, 8.5, cz + s * 11.5, 10.4, 2.4, 9.4); }
  const band = box(-21.9, 12.6, cz, 0.3, 0.5, 28.6, gold, false);
  // campanile
  box(-27, 19, cz - 10, 5, 12, 5, toon(stucco)); box(-27, 24.2, cz - 10, 6, 0.5, 6, cream);
  for (const [dx, dz, w, d] of [[2.55, 0, 0.1, 2.2], [-2.55, 0, 0.1, 2.2], [0, 2.55, 2.2, 0.1], [0, -2.55, 2.2, 0.1]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(d || 0.1, 3, w || 0.1), dark); o.position.set(-27 + dx, 22.2, cz - 10 + dz); g.add(o); }
  roof(-27, 24.45, cz - 10, 6.4, 4, 6.4); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), gold); ball.position.set(-27, 29.2, cz - 10); g.add(ball);
  // arched entry portal
  box(-21.4, 3.5, cz, 1.3, 7, 6.6, cream); const top = edged(new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 1.3, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), cream)); top.position.set(-21.4, 7, cz); g.add(top);
  box(-20.72, 3.2, cz, 0.2, 6.4, 4.8, dark, false); const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.2, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), dark); inner.position.set(-20.72, 6.4, cz); g.add(inner);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 5.6), ironMat(4.8)); door.rotation.y = Math.PI / 2; door.position.set(-20.55, 2.8, cz); g.add(door);
  const crest = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), gold); crest.rotation.y = Math.PI / 2; crest.position.set(-20.5, 8.6, cz); g.add(crest);
  // street wall, iron fence, gate
  const WX = -12.6, gap = 2.5;
  for (const s of [-1, 1]) { const len = 16.5 - gap, mid = cz + s * (gap + len / 2); box(WX, 0.9, mid, 0.5, 1.8, len, cream); const f = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.7), ironMat(len)); f.rotation.y = Math.PI / 2; f.position.set(WX, 2.65, mid); g.add(f); colliders.push({ x0: WX - 0.3, x1: WX + 0.3, z0: mid - len / 2, z1: mid + len / 2, h: 3.5 }); }
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(gap * 2, 3.6), ironMat(gap * 2)); gate.rotation.y = Math.PI / 2; gate.position.set(WX, 1.8, cz); g.add(gate);
  for (const z of [cz - gap - 0.3, cz + gap + 0.3]) { box(WX, 2.2, z, 0.9, 4.4, 0.9, cream); const l = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), lampGlobeMat); l.position.set(WX, 4.9, z); g.add(l); }
  // plaque
  const [pc, pg] = cvs(512, 128); pg.fillStyle = '#2d2a45'; pg.fillRect(0, 0, 512, 128); pg.strokeStyle = '#e8b64a'; pg.lineWidth = 4; pg.strokeRect(8, 8, 496, 112); pg.fillStyle = '#e8b64a'; pg.textAlign = 'center'; pg.font = '600 40px Montserrat, sans-serif'; pg.fillText('AMSTERDAM PALACE', 256, 62); pg.font = 'italic 30px "Cormorant Garamond", serif'; pg.fillText('built 1930', 256, 102);
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: pt })); plaque.rotation.y = Math.PI / 2; plaque.position.set(WX + 0.3, 1.1, cz + gap + 2.2); g.add(plaque);
  // courtyard mosaic pool
  const [mc, mg] = cvs(256, 512); mg.fillStyle = '#35b5c9'; mg.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 16) for (let x = 0; x < 256; x += 16) { mg.fillStyle = pick(['#35b5c9', '#5cc9d6', '#2a9db8', '#8fe0e0']); mg.fillRect(x + 1, y + 1, 14, 14); }
  mg.strokeStyle = '#e8b64a'; mg.lineWidth = 12; mg.strokeRect(14, 14, 228, 484); mg.lineWidth = 5; mg.strokeRect(44, 44, 168, 424); mg.fillStyle = '#e8b64a'; mg.beginPath(); mg.arc(128, 256, 34, 0, 7); mg.fill(); mg.fillStyle = '#35b5c9'; mg.beginPath(); mg.arc(128, 256, 22, 0, 7); mg.fill();
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc) })); pool.material.map.colorSpace = THREE.SRGBColorSpace; pool.position.set(-16.6, 0.07, cz); g.add(pool);
  for (const [px, pz, w, d] of [[-14.4, 0, 0.5, 9.5], [-18.8, 0, 0.5, 9.5], [-16.6, 4.7, 4.7, 0.5], [-16.6, -4.7, 4.7, 0.5]]) { const c = edged(new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), cream)); c.position.set(px, 0.15, cz + pz); g.add(c); }
  shadowed(g); scene.add(g);
  colliders.push({ x0: -38, x1: -22, z0: cz - 14, z1: cz + 14, h: 14 }, { x0: -22, x1: -20.5, z0: cz - 3.4, z1: cz + 3.4, h: 11 });
  for (const s of [-1, 1]) colliders.push({ x0: -22, x1: -13, z0: cz + s * 11.5 - 4, z1: cz + s * 11.5 + 4, h: 9 });
}
buildVilla();

/* ═════════════════════════════ beach volleyball ═════════════════════════════ */
const volleyBalls = [];
(function volleyball() {
  const [nc, ng] = cvs(256, 32); ng.strokeStyle = 'rgba(255,255,255,.85)'; ng.lineWidth = 1.5; for (let x = 0; x <= 256; x += 8) { ng.beginPath(); ng.moveTo(x, 6); ng.lineTo(x, 32); ng.stroke(); } for (let y = 10; y <= 32; y += 7) { ng.beginPath(); ng.moveTo(0, y); ng.lineTo(256, y); ng.stroke(); } ng.fillStyle = '#fff6e6'; ng.fillRect(0, 0, 256, 7);
  const netTex = new THREE.CanvasTexture(nc); netTex.colorSpace = THREE.SRGBColorSpace; netTex.wrapS = THREE.RepeatWrapping; netTex.repeat.set(1, 1);
  const [lc, lg] = cvs(512, 256); lg.strokeStyle = 'rgba(255,255,255,.9)'; lg.lineWidth = 7; lg.strokeRect(8, 8, 496, 240); lg.beginPath(); lg.moveTo(256, 8); lg.lineTo(256, 248); lg.stroke();
  const [bc, bg] = cvs(128, 64); ['#fff6e6', '#2fb5ad', '#f2a93b', '#fff6e6', '#2fb5ad', '#f2a93b', '#fff6e6', '#2fb5ad'].forEach((c, i) => { bg.fillStyle = c; bg.fillRect(i * 16, 0, 16, 64); });
  const ballMat = toon(0xffffff, { map: new THREE.CanvasTexture(bc) }); ballMat.map.colorSpace = THREE.SRGBColorSpace;
  const pad = toon('#e8795a'), pole = toon(0xfff6e6);
  for (const [x, z] of [[33, 26], [33, 50], [34, -9]]) {
    const g = new THREE.Group();
    const court = new THREE.Mesh(new THREE.PlaneGeometry(16, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(lc), transparent: true, depthWrite: false, opacity: 0.8 })); court.material.map.colorSpace = THREE.SRGBColorSpace; court.position.y = 0.05; g.add(court);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.7, 10), pole); p.position.set(0, 1.35, s * 4.8); g.add(p); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 10), pad); b.position.set(0, 0.55, s * 4.8); g.add(b); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.05).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: netTex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide, depthWrite: false })); net.position.y = 2.15; g.add(net);
    const cord = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 9.6), toon(0xffffff)); cord.position.y = 1.62; g.add(cord);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), ballMat); ball.position.set(rr(2, 5), 0.22, rr(-2, 2)); ball.userData = { x: ball.position.x, z: ball.position.z, ph: rnd() * 6, bounce: volleyBalls.length === 0 }; g.add(ball); volleyBalls.push(ball);
    g.position.set(x, 0, z); g.rotation.y = rr(-0.06, 0.06); scene.add(shadowed(g, true, false));
  }
})();

/* ═════════════════════════════ Ocean Drive sidewalk cafés ═════════════════════════════ */
(function cafes() {
  const spots = []; for (let z = -150; z < 152; z += 9) { if ((((z + 160) % 16) + 16) % 16 < 2 || Math.abs(z - VILLA.cz) < 20) continue; spots.push([-7.6, z + rr(-1, 1)]); }
  const [sc, sg] = cvs(64, 8); for (let i = 0; i < 8; i++) { sg.fillStyle = i % 2 ? '#d8d2c8' : '#ffffff'; sg.fillRect(i * 8, 0, 8, 8); }
  const um = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 0.65, 12), toon(0xffffff, { map: tex(sc) }), spots.length);
  const pl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), toon(0xfff6e6), spots.length), tp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), toon(0xfff6e6), spots.length), ch = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), toon('#2fb5ad'), spots.length * 2);
  const cols = ['#e8795a', '#2fb5ad', '#f2a93b', '#3d7fc4', '#ffb394'];
  spots.forEach(([x, z], i) => { um.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 2.55, z)); um.setColorAt(i, C(cols[i % 5]).lerp(C('#ffffff'), 0.15)); pl.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.15, z)); tp.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0.78, z)); ch.setMatrixAt(i * 2, new THREE.Matrix4().makeTranslation(x, 0.48, z - 0.85)); ch.setMatrixAt(i * 2 + 1, new THREE.Matrix4().makeTranslation(x, 0.48, z + 0.85)); });
  for (const m of [um, pl, tp, ch]) m.castShadow = true; scene.add(um, pl, tp, ch);
})();

/* ═════════════════════════════ pier + altar ═════════════════════════════ */
const PIER = { x0: 50, x1: 120, z: -85, w: 8, y: 1.4 }, ALTAR = { x: 112, z: -85 };
const altar = { group: new THREE.Group(), charge: 0, ready: false };
(function pier() {
  const len = PIER.x1 - PIER.x0, g = new THREE.Group();
  const [pc, pg] = cvs(256, 64); pg.fillStyle = '#f3d6b0'; pg.fillRect(0, 0, 256, 64); pg.fillStyle = 'rgba(120,80,60,.35)'; for (let i = 0; i < 8; i++) pg.fillRect(i * 32, 0, 2, 64);
  const deck = edged(new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, PIER.w), toon(0xffffff, { map: tex(pc, len / 8, 1) }))); deck.position.set((PIER.x0 + PIER.x1) / 2, PIER.y - 0.15, PIER.z); g.add(deck);
  const pil = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 7, 8), toon('#c9a07a'), 60); let k = 0;
  for (let x = PIER.x0 + 2; x < PIER.x1; x += 6) for (const s of [-1, 1]) pil.setMatrixAt(k++, new THREE.Matrix4().makeTranslation(x, -2.2, PIER.z + s * 3.4)); g.add(pil);
  for (const s of [-1, 1]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.1), toon(0xfff6e6)); rail.position.set((PIER.x0 + PIER.x1) / 2, PIER.y + 1.0, PIER.z + s * 3.9); g.add(rail); for (let x = PIER.x0 + 1; x < PIER.x1; x += 4) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), toon(0xfff6e6)); p.position.set(x, PIER.y + 0.5, PIER.z + s * 3.9); g.add(p); } }
  for (let x = PIER.x0 + 4; x < PIER.x1 - 10; x += 10) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), lampGlobeMat); l.position.set(x, PIER.y + 3.2, PIER.z + s * 3.8); g.add(l); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), toon(0xfff6e6)); p.position.set(x, PIER.y + 1.5, PIER.z + s * 3.8); g.add(p); }
  scene.add(shadowed(g));
  const ag = altar.group; ag.position.set(ALTAR.x, PIER.y, ALTAR.z);
  for (let i = 0; i < 3; i++) { const st = edged(new THREE.Mesh(new THREE.CylinderGeometry(5 - i * 1.3, 5.3 - i * 1.3, 0.35, 40), toon(i % 2 ? '#fff6e6' : '#f3dcb8'))); st.position.y = 0.17 + i * 0.35; ag.add(st); }
  const ped = edged(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1.6, 12), toon('#fff6e6'))); ped.position.y = 1.9; ag.add(ped);
  scene.add(shadowed(ag));
})();
const crystalGeo = new THREE.OctahedronGeometry(0.5, 0).scale(0.62, 1.3, 0.62);
function makeCrystal(colHex, size = 1) {
  const g = new THREE.Group(), col = C(colHex);
  const m = new THREE.Mesh(crystalGeo, new THREE.MeshToonMaterial({ color: col, gradientMap: toonGrad, emissive: col, emissiveIntensity: 0.5, transparent: true, opacity: 0.92 })); m.scale.setScalar(size);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(crystalGeo), new THREE.LineBasicMaterial({ color: 0xffffff })); m.add(e); g.add(m);
  const core = new THREE.Mesh(crystalGeo, new THREE.MeshBasicMaterial({ color: col.clone().lerp(C('#ffffff'), 0.7), toneMapped: false })); core.scale.setScalar(size * 0.45); g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(5 * size); g.add(halo);
  g.userData = { m, core, halo }; return g;
}
const altarCrystal = makeCrystal('#cfeee6', 2.4); altarCrystal.position.y = 5.1; altar.group.add(altarCrystal);
const altarBeam = (() => { const g = new THREE.Group(); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 70), new THREE.MeshBasicMaterial({ map: BEAMTEX, color: C('#ffe08a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); p.position.y = 35; p.rotation.y = i * Math.PI / 2; g.add(p); } g.position.y = 1; altar.group.add(g); return g; })();

/* ═════════════════════════════ boats + gulls ═════════════════════════════ */
const boats = [], gulls = [];
for (let i = 0; i < 9; i++) {
  const g = new THREE.Group(), col = pick(['#fff6e6', '#ffe69a', '#bcdcf2', '#ffd2a8']);
  const hull = edged(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.35, 4.2, 6).rotateZ(Math.PI / 2), toon('#fff6e6'))); hull.position.y = 0.4; g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.2, 6), toon(0xffffff)); mast.position.y = 3.4; g.add(mast);
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(3.2, 0); sh.lineTo(0, 5.4); sh.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshToonMaterial({ color: col, gradientMap: toonGrad, side: THREE.DoubleSide })); sail.position.set(-0.1, 1.0, 0); sail.rotation.y = Math.PI / 2; g.add(sail);
  g.position.set(i < 7 ? rr(90, 260) : rr(-230, -110), -0.2, rr(-200, 120)); g.rotation.y = rr(-0.5, 0.5) + (i < 7 ? 0 : 3); g.userData = { ph: rnd() * 6 }; scene.add(shadowed(g, true, false)); boats.push(g);
}
for (let i = 0; i < 9; i++) {
  const g = new THREE.Group(), wingGeo = new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.4, 0.15); s.lineTo(0.3, -0.35); s.closePath(); return s; })());
  const wm = new THREE.MeshBasicMaterial({ color: 0xfffaf0, side: THREE.DoubleSide }), l = new THREE.Mesh(wingGeo, wm), r = new THREE.Mesh(wingGeo, wm); r.scale.x = -1; l.rotation.x = r.rotation.x = -Math.PI / 2;
  const bod = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6).scale(1.4, 0.8, 0.8), wm); g.add(l, r, bod); g.userData = { l, r, cx: rr(25, 60), cz: rr(-120, 40), rad: rr(10, 24), h: rr(12, 26), sp: rr(0.25, 0.45) * (rnd() < 0.5 ? -1 : 1), ph: rnd() * 6 }; scene.add(g); gulls.push(g);
}

/* ═════════════════════════════ dust motes ═════════════════════════════ */
const AMB = 160, ambPos = new Float32Array(AMB * 3), ambV = [];
for (let i = 0; i < AMB; i++) { ambPos.set([rr(-60, 60), rr(0.5, 26), rr(-60, 60)], i * 3); ambV.push(new V3(rr(-0.3, 0.3), rr(0.05, 0.35), rr(-0.3, 0.3))); }
const ambGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(ambPos, 3));
const amb = new THREE.Points(ambGeo, new THREE.PointsMaterial({ map: GLOW, size: 0.3, color: 0xffe1a0, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); amb.frustumCulled = false; scene.add(amb);

const PIN = (() => {
  const [c, g] = cvs(64, 64); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(120,115,140,.38)'; for (let x = 4; x < 64; x += 16) g.fillRect(x, 0, 1.5, 64);
  for (let i = 0; i < 64; i += 2) { g.fillStyle = 'rgba(150,130,100,.07)'; g.fillRect(0, i, 64, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.anisotropy = 4; return t;
})();
/* ═════════════════════════════ the heroine ═════════════════════════════ */
const player = { pos: new V3(14, 0, 34), vel: new V3(), face: Math.PI / 2, vy: 0, phase: 0 };
const hero = new THREE.Group(); scene.add(hero);
const M = { skin: toon('#f2c3a1'), dress: toon('#fff1d6'), shoe: toon('#fff6e6'), gold: toon('#ffcf6e', { emissive: C('#ffb347'), emissiveIntensity: 0.35 }), hair: toon('#b4552b'), eye: new THREE.MeshBasicMaterial({ color: 0x3a2342 }) };
const legs = [-1, 1].map((s) => {
  const pv = new THREE.Group(); pv.position.set(s * 0.095, 0.93, 0);
  const leg = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.048, 0.86, 12), M.skin)); leg.position.y = -0.43; pv.add(leg);
  const shoe = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8).scale(0.9, 0.7, 1.7), M.shoe)); shoe.position.set(0, -0.88, 0.05); pv.add(shoe);
  const heel = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 6), M.gold); heel.position.set(0, -0.92, -0.04); pv.add(heel);
  hero.add(pv); return pv;
});
const dressPts = [[0.02, 0.58], [0.36, 0.60], [0.30, 0.78], [0.21, 0.94], [0.135, 1.06], [0.15, 1.17], [0.165, 1.27], [0.1, 1.37]].map(([x, y]) => new THREE.Vector2(x, y));
const skirt = outlined(new THREE.Mesh(new THREE.LatheGeometry(dressPts, 36), toon('#fff1d6', { side: THREE.DoubleSide, map: LINEN }))); hero.add(skirt);
const hem = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.012, 6, 40), M.gold); hem.rotation.x = Math.PI / 2; hem.position.y = 0.61; hero.add(hem);
const overskirt = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0.5], [0.44, 0.54], [0.33, 0.8], [0.2, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 30, 0, Math.PI * 1.1), toon('#ffd9a3', { side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); overskirt.rotation.y = Math.PI * 0.95; hero.add(overskirt);
const arms = [-1, 1].map((s) => { const pv = new THREE.Group(); pv.position.set(s * 0.175, 1.31, 0); const a = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.6, 10), M.skin)); a.position.y = -0.3; pv.add(a); const hnd = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.skin); hnd.position.y = -0.62; pv.add(hnd); pv.rotation.z = s * 0.1; hero.add(pv); return pv; });
const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.12, 10), M.skin); neck.position.y = 1.42; hero.add(neck);
const choker = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.01, 6, 16), M.gold); choker.rotation.x = Math.PI / 2; choker.position.y = 1.43; hero.add(choker);
const head = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18).scale(0.95, 1.15, 1), M.skin)); head.position.y = 1.55; hero.add(head);
for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5).scale(0.8, 1.5, 0.5), M.eye); eye.position.set(s * 0.036, 1.56, 0.094); hero.add(eye); }
const hairCap = outlined(new THREE.Mesh(new THREE.SphereGeometry(0.108, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.68).scale(1, 1.15, 1.04), M.hair)); hairCap.position.set(0, 1.57, -0.012); hairCap.rotation.x = -0.28; hero.add(hairCap);
const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI, 0, Math.PI * 0.5).scale(1.2, 0.8, 0.9), M.hair); bangs.position.set(0, 1.6, 0.06); bangs.rotation.set(0.6, 0, 0); hero.add(bangs);
const brandGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xffcf6e, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false })); brandGlow.scale.setScalar(0.5); arms[0].add(brandGlow); brandGlow.position.set(0, -0.64, 0.02);
const heroLight = new THREE.PointLight(0xffd9b0, 0, 11, 1.4); scene.add(heroLight);
const heroShadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: GLOW, color: 0x3a2342, transparent: true, opacity: 0.28, depthWrite: false })); scene.add(heroShadowBlob);
shadowed(hero, true, false);

/* ═════════════════════════════ characters ═════════════════════════════ */
const MR = { suit: toon('#f7f3ea', { side: THREE.DoubleSide, map: PIN }), shoe: toon('#2b2230'), skin: toon('#c98f62'), hair: toon('#1d1620'), shade: new THREE.MeshBasicMaterial({ color: 0x121018 }) };
const MARENSKIRT = skirt.material;
const maren0 = { skirtGeo: skirt.children[0].geometry };
/* short jacket: hem at the hip (was knee-length), straight chest, flat squared shoulder line */
const jacketGeo = new THREE.LatheGeometry([[0.02, 0.86], [0.215, 0.88], [0.225, 1.0], [0.2, 1.14], [0.215, 1.28], [0.225, 1.33], [0.1, 1.37]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
const shades = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.034, 0.03), MR.shade); shades.position.set(0, 1.565, 0.096); shades.visible = false; hero.add(shades);
const stache = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.02), MR.hair); stache.position.set(0, 1.51, 0.098); stache.visible = false; hero.add(stache);
const PEARL = toon('#fffaf0', { emissive: C('#ffffff'), emissiveIntensity: 0.25 }), GOLDM = toon('#ffcf6e', { emissive: C('#ffb347'), emissiveIntensity: 0.3 }), PINK = toon('#ff8a6a');
const marenOnly = [], rafaelOnly = [];
(() => {
  const add = (m, arr) => { hero.add(m); arr.push(m); return m; };
  for (const [sag, rad] of [[0.2, 0.012], [0.34, 0.012]]) { const curve = new THREE.CatmullRomCurve3([new V3(-0.055, 1.42, 0.02), new V3(-0.09, 1.3 - sag * 0.4, 0.1), new V3(0, 1.22 - sag, 0.15), new V3(0.09, 1.3 - sag * 0.4, 0.1), new V3(0.055, 1.42, 0.02)]); add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, rad, 6, false), PEARL), marenOnly); }
  const band = add(new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.011, 6, 24, Math.PI * 1.55), GOLDM), marenOnly); band.position.set(0, 1.585, 0); band.rotation.set(Math.PI / 2 - 0.15, 0, Math.PI * 0.725);
  const fe = add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6).scale(0.35, 2.6, 0.5), toon('#9fe3dc')), marenOnly); fe.position.set(0.09, 1.66, 0.04); fe.rotation.z = -0.5;
  const fe2 = add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6).scale(0.3, 2.2, 0.4), toon('#fff1d6')), marenOnly); fe2.position.set(0.1, 1.65, 0.04); fe2.rotation.z = -0.8;
  for (const [y, r] of [[0.78, 0.306], [0.94, 0.215], [0.62, 0.352]]) { const b = add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 36), GOLDM), marenOnly); b.rotation.x = Math.PI / 2; b.position.y = y; }
  const tie = add(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.17, 0.012), PINK), rafaelOnly); tie.position.set(0, 1.25, 0.208);
  const vest = add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.008), toon('#e9b6a4')), rafaelOnly); vest.position.set(0, 1.2, 0.202);
  const ps = add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.012), PINK), rafaelOnly); ps.position.set(0.11, 1.27, 0.205);
  const chain = add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.005, 4, 14, Math.PI), GOLDM), rafaelOnly); chain.position.set(0, 1.07, 0.207); chain.rotation.z = Math.PI;
  { /* brass lapel pin: sunburst disc with a teal stone, on the left lapel (opposite the pocket square) */
    const disc = add(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 14), GOLDM), rafaelOnly); disc.rotation.x = Math.PI / 2; disc.position.set(-0.105, 1.262, 0.208);
    const stone = add(new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), toon('#2fb5ad')), rafaelOnly); stone.position.set(-0.105, 1.262, 0.215);
    for (let r = 0; r < 6; r++) { const ray = add(new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.006), GOLDM), rafaelOnly); const an = (r / 6) * Math.PI * 2; ray.position.set(-0.105 + Math.sin(an) * 0.027, 1.262 + Math.cos(an) * 0.027, 0.208); ray.rotation.z = -an; } }
  { /* squared shoulders: structured pads that stick out past the arm line, plus a cream hem trim on the short jacket */
    const pad = add(outlined(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.25), MR.suit)), rafaelOnly); pad.position.set(0, 1.335, 0);
    const trim = add(new THREE.Mesh(new THREE.TorusGeometry(0.221, 0.007, 5, 28), toon('#e8b64a')), rafaelOnly); trim.rotation.x = Math.PI / 2; trim.position.y = 0.885; }
  const crown = add(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.085, 16), toon('#fff1d6')), rafaelOnly); crown.position.set(0, 1.69, 0);
  const brim = add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.008, 22), toon('#fff1d6')), rafaelOnly); brim.position.set(0, 1.645, 0);
  const hb = add(new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.096, 0.02, 16), PINK), rafaelOnly); hb.position.set(0, 1.66, 0);
  /* — more 1920s — */
  const hairM = M.hair, wave = toon('#8c3f1e');
  const bob = add(new THREE.Mesh(new THREE.SphereGeometry(0.126, 28, 18, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0, Math.PI * 0.8).scale(1, 1.08, 1.04), hairM), marenOnly); bob.position.set(0, 1.56, -0.008);
  for (const [y, r] of [[1.62, 0.12], [1.58, 0.124], [1.54, 0.122]]) { const w = add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 4, 24, Math.PI * 1.45), wave), marenOnly); w.position.set(0, y, -0.008); w.rotation.set(Math.PI / 2, 0, Math.PI * 0.275 + 0.0); w.rotation.z = Math.PI * 0.775 + Math.PI / 2 - Math.PI * 0.5; }
  const fringe = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.004, 0.24, 4), GOLDM, 56); const mm4 = new THREE.Matrix4();
  for (let i = 0; i < 56; i++) { const a = i / 56 * Math.PI * 2; mm4.makeTranslation(Math.cos(a) * 0.35, 0.49, Math.sin(a) * 0.35); fringe.setMatrixAt(i, mm4); } add(fringe, marenOnly);
  for (const a of arms) { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.036, 0.4, 10), toon('#fffdf7', { map: LINEN })); gl.position.y = -0.4; a.add(gl); marenOnly.push(gl); const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.008, 5, 12), GOLDM); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.2; a.add(cuff); marenOnly.push(cuff); }
  const sun = add(new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), GOLDM), marenOnly); sun.position.set(0.07, 1.27, 0.176); for (let r = 0; r < 8; r++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.004), GOLDM); sp.position.set(0.07 + Math.cos(r * 0.785) * 0.034, 1.27 + Math.sin(r * 0.785) * 0.034, 0.176); sp.rotation.z = r * 0.785 - Math.PI / 2; hero.add(sp); marenOnly.push(sp); }
  for (const [i, l] of legs.entries()) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.12, 10), toon('#fffdf7')); sp.position.set(0, -0.82, 0.01); l.add(sp); rafaelOnly.push(sp); const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.05), toon('#1d1620')); st.position.set(0, -0.78, 0.045); l.add(st); rafaelOnly.push(st); }
  for (const sd of [-1, 1]) { const gl = add(new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.004, 4, 14), toon('#e8b64a')), rafaelOnly); gl.position.set(sd * 0.038, 1.563, 0.1); }
  const bridge = add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), toon('#e8b64a')), rafaelOnly); bridge.position.set(0, 1.565, 0.1);
  const nav = add(new THREE.Mesh(new THREE.CylinderGeometry(0.097, 0.097, 0.012, 16), toon('#1f2a52')), rafaelOnly); nav.position.set(0, 1.672, 0);
  crown.scale.set(1, 0.7, 1); crown.position.y = 1.68; brim.scale.set(0.88, 1, 0.88); brim.position.y = 1.645; hb.position.y = 1.662;
  rafaelOnly.forEach((m) => (m.visible = false));
})();
function applyChar(id) {
  const R = id === 'rafael', old = MAREN; S.char = id; MAREN = R ? 'Rafael' : 'Maren';
  legs.forEach((l) => { l.children[0].material = R ? MR.suit : M.skin; l.children[1].material = R ? MR.shoe : M.shoe; l.children[2].visible = !R; });
  arms.forEach((a) => { a.children[0].material = R ? MR.suit : M.skin; a.children[1].material = R ? MR.skin : M.skin; });
  skirt.children.forEach((c) => { if (c.geometry) c.geometry = R ? jacketGeo : maren0.skirtGeo; }); skirt.geometry = R ? jacketGeo : maren0.skirtGeo; skirt.material = R ? MR.suit : MARENSKIRT;
  hem.visible = overskirt.visible = !R; bangs.visible = !R; shades.visible = false; stache.visible = R;
  neck.material = head.material = R ? MR.skin : M.skin; hairCap.material = R ? MR.hair : M.hair;
  ribbons.forEach((r, i) => (r.mesh.visible = !R && i === 2)); marenOnly.forEach((m) => (m.visible = !R)); rafaelOnly.forEach((m) => (m.visible = R));
  if (typeof INTRO !== 'undefined') INTRO.forEach((l) => { if (l.who === old) l.who = MAREN; });
}

/* ═════════════════════════════ rides: cruiser bikes + luxury cars ═════════════════════════════ */
const VEH = [];
function addVeh(v, x, z, face) { v.g.position.set(x, 0, z); v.g.rotation.y = face; v.face = face; v.speed = 0; v.wheel = 0; shadowed(v.g); scene.add(v.g); VEH.push(v); return v; }
function wheelPiece(r, w, tire, rim) { const p = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tire); t.rotation.z = Math.PI / 2; p.add(t); const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w * 1.08, 14), rim); c.rotation.z = Math.PI / 2; p.add(c); return p; }
function makeBike(body, accent, name) {
  const g = new THREE.Group(), bm = toon(body), am = toon(accent), dark = toon('#2a2330'), chrome = toon('#f3f1ec'), wheels = [];
  for (const z of [-0.62, 0.62]) { const w = new THREE.Group(), tr = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.04, 8, 24), dark); tr.rotation.y = Math.PI / 2; w.add(tr); const sp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.7, 0.02), chrome); w.add(sp); w.position.set(0, 0.41, z); g.add(w); wheels.push(w);
    const fen = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 16, Math.PI), am); fen.rotation.set(0, Math.PI / 2, 0); fen.position.set(0, 0.41, z); g.add(fen); }
  const bar = (a, b, r = 0.03, m = bm) => { const d = new V3().subVectors(b, a), mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), m); mesh.position.copy(a).addScaledVector(d, 0.5); mesh.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); g.add(mesh); };
  bar(new V3(0, 0.41, -0.62), new V3(0, 0.84, -0.18)); bar(new V3(0, 0.84, -0.18), new V3(0, 0.88, 0.45)); bar(new V3(0, 0.41, 0), new V3(0, 0.84, -0.18)); bar(new V3(0, 0.41, 0), new V3(0, 0.88, 0.45)); bar(new V3(0, 0.88, 0.45), new V3(0, 0.41, 0.62));
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.36), am); seat.position.set(0, 0.92, -0.22); g.add(seat);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.03), chrome); hb.position.set(0, 1.0, 0.5); g.add(hb);
  const bask = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.3), am); bask.position.set(0, 0.88, 0.68); g.add(bask);
  return { g, wheels, type: 'bike', name, max: 15, acc: 2.6, turn: 1.9, seatX: 0, seatY: 0, seatZ: -0.15 };
}
function makeCar({ body, trim, fins = 1, len = 4.6, canopy = false, name }) {
  const g = new THREE.Group(), bm = toon(body), tm = toon(trim), chrome = toon('#f6f4ee', { emissive: C('#ffffff'), emissiveIntensity: 0.18 }), glass = toon('#a9e0ee', { transparent: true, opacity: 0.55 }), dark = toon('#241d2c'), seatM = toon('#b3203f'), wheels = [];
  const W = 2.0, L = len, box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  edged(box(W, 0.5, L, bm, 0, 0.62, 0)); edged(box(W * 0.92, 0.2, L * 0.3, bm, 0, 0.92, L * 0.3)); edged(box(W * 0.92, 0.2, L * 0.2, bm, 0, 0.92, -L * 0.4));
  box(W * 1.01, 0.1, L * 0.98, tm, 0, 0.5, 0);
  box(W * 0.8, 0.16, 0.8, seatM, 0, 0.88, -0.1); box(W * 0.8, 0.55, 0.14, seatM, 0, 1.12, -0.58);
  const ws = box(W * 0.92, 0.5, 0.05, glass, 0, 1.18, L * 0.1); ws.rotation.x = -0.4; box(W * 0.95, 0.06, 0.07, chrome, 0, 1.43, L * 0.1 - 0.08).rotation.x = -0.4;
  for (const s of [-1, 1]) { const f = box(0.12, 0.5 * fins, 1.0, bm, s * W * 0.46, 1.02 + 0.2 * fins * 0.5, -L / 2 + 0.55); f.rotation.x = 0.25; const tl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), neon('#ff3b5c')); tl.position.set(s * W * 0.46, 1.1 + 0.25 * fins, -L / 2 + 0.1); g.add(tl);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), neon('#fff3c4')); hl.position.set(s * W * 0.34, 0.74, L / 2 + 0.02); g.add(hl); }
  box(W * 1.04, 0.16, 0.16, chrome, 0, 0.42, L / 2 + 0.06); box(W * 1.04, 0.16, 0.16, chrome, 0, 0.42, -L / 2 - 0.06); box(W * 0.5, 0.2, 0.05, dark, 0, 0.62, L / 2 + 0.01);
  const orn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), toon('#e8b64a')); orn.rotation.x = Math.PI / 2; orn.position.set(0, 1.05, L / 2 - 0.1); g.add(orn);
  for (const [x, z] of [[-1, 0.3], [1, 0.3], [-1, -0.3], [1, -0.3]]) { const w = wheelPiece(0.4, 0.26, dark, chrome); w.position.set(x * (W / 2 + 0.02), 0.4, z * L); g.add(w); wheels.push(w); }
  if (canopy) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.5, 12, 1, true), toon('#fff6e6', { side: THREE.DoubleSide })); c.position.set(0, 2.5, -0.2); g.add(c); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), chrome); pole.position.set(0, 1.75, -0.2); g.add(pole); const tip = new THREE.Mesh(new THREE.ConeGeometry(1.92, 0.12, 12, 1, true), toon('#ff9a7a', { side: THREE.DoubleSide })); tip.position.set(0, 2.62, -0.2); g.add(tip); }
  return { g, wheels, type: 'car', name, max: 32, acc: 1.3, turn: 1.25, seatX: -0.45, seatY: -0.32, seatZ: -0.15 };
}
addVeh(makeCar({ body: '#ff9a7a', trim: '#fff6e6', fins: 1.3, name: 'flamingo fin cruiser' }), 3, 24, Math.PI);
addVeh(makeCar({ body: '#fff6e6', trim: '#e8b64a', fins: 0.4, len: 5.1, name: 'ivory gold coupe' }), -4.6, -22, 0);
addVeh(makeCar({ body: '#8fe3cf', trim: '#fff6e6', fins: 0.9, canopy: true, name: 'seafoam parade car' }), -4.6, 78, 0);
addVeh(makeCar({ body: '#1fa58a', trim: '#e8b64a', fins: 0.2, len: 4.8, name: 'teal lowrider' }), 3, -62, Math.PI);
addVeh(makeBike('#fff1d6', '#1fa58a', 'cream cruiser bike'), 11, 28, 1.2);
addVeh(makeBike('#ff8a6a', '#fff6e6', 'rose cruiser bike'), -6.6, 8, 0.3);
addVeh(makeBike('#9fe3dc', '#e86a4a', 'mint cruiser bike'), -6.6, -42, 3.0);
addVeh(makeBike('#9fe3cf', '#ffd27a', 'lilac cruiser bike'), 10, -78, 1.6);
spawnTapTap();
let pressE = false;
function rideStep(dt, ix, iz, run) {
  const v = S.ride, max = v.max * (run ? 1.5 : 1), tgt = iz > 0 ? iz * max : iz * max * 0.4;
  v.speed += (tgt - v.speed) * (1 - Math.exp(-dt * (Math.abs(tgt) > Math.abs(v.speed) ? v.acc : v.acc * 1.8)));
  player.face += ix * v.turn * dt * clamp(Math.abs(v.speed) / 5, 0, 1) * (v.speed < 0 ? -1 : 1);
  player.vel.set(Math.sin(player.face) * v.speed, 0, Math.cos(player.face) * v.speed); v.wheel += v.speed * dt / 0.4;
  const dd = Math.atan2(Math.sin(player.face + Math.PI - camYaw), Math.cos(player.face + Math.PI - camYaw)); if (!drag && Math.abs(v.speed) > 2) camYaw += dd * (1 - Math.exp(-dt * 1.8));
}
function toggleRide() {
  if (S.ride) { const f = player.face; S.ride.speed = 0; S.ride = null; player.pos.x += Math.cos(f) * 2; player.pos.z += -Math.sin(f) * 2; player.vel.set(0, 0, 0); return; }
  let best = null, bd = 3.6; for (const v of VEH) { const d = Math.hypot(v.g.position.x - player.pos.x, v.g.position.z - player.pos.z); if (d < bd) { bd = d; best = v; } }
  if (best) { S.ride = best; player.pos.x = best.g.position.x; player.pos.z = best.g.position.z; player.face = best.g.rotation.y; player.vel.set(0, 0, 0); camDistT = Math.max(camDistT, best.type === 'car' ? 11 : 8); }
}
function poseRide() {
  const v = S.ride, f = player.face; legs.forEach((l) => (l.rotation.x = v.type === 'car' ? 1.45 : 0.65)); arms.forEach((a) => { a.rotation.x = v.type === 'car' ? -1.15 : -1.05; a.rotation.z = 0.05; });
  hero.position.x += Math.cos(f) * v.seatX + Math.sin(f) * v.seatZ; hero.position.z += -Math.sin(f) * v.seatX + Math.cos(f) * v.seatZ; hero.position.y += v.seatY; hero.rotation.x = 0;
}
function updateVeh(t) {
  for (const v of VEH) { if (S.ride === v) { v.g.position.set(player.pos.x, Math.max(0, player.pos.y), player.pos.z); v.g.rotation.y = player.face; } v.wheels.forEach((w) => (w.rotation.x = v.wheel)); }
}

/* the other dreamer + the green light */
let npc = null;
function spawnOther() {
  if (npc) return; const mine = S.char, other = mine === 'maren' ? 'rafael' : 'maren';
  const savedRib = ribbons.map((r) => r.mesh.visible); applyChar(other); npc = hero.clone(true); scene.add(npc); applyChar(mine);
  npc.visible = true; npc.position.set(9.5, 0, 6); S.otherName = other === 'rafael' ? 'Rafael' : 'Maren';
}
const GREEN = (() => {
  const g = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.4, 8), toon('#fff6e6')); post.position.y = 1.7; g.add(post);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial({ color: 0x5dffa6, toneMapped: false })); lamp.position.y = 3.6; g.add(lamp);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0x5dffa6, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(5); halo.position.y = 3.6; g.add(halo);
  g.position.set(PIER.x1 - 1.2, PIER.y, PIER.z); scene.add(g); return { lamp, halo };
})();
function makeRibbon(cA, cB, n, width, anchor, k0, lat, sp) {
  const pts = Array.from({ length: n }, () => new V3()), pos = new Float32Array(n * 6), col = new Float32Array(n * 6), idx = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), c = C(cA).lerp(C(cB), t); for (let k = 0; k < 2; k++) col.set([c.r, c.g, c.b], (i * 2 + k) * 3); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); mesh.frustumCulled = false; scene.add(mesh);
  return { pts, pos, n, width, anchor, k0, lat, sp, mesh, init: false };
}
const ribbons = [makeRibbon('#b4552b', '#e08a4a', 24, 0.085, new V3(0, 1.62, -0.1), 14, 0.0, 0.1), makeRibbon('#a34a25', '#d27a3c', 20, 0.07, new V3(0.05, 1.6, -0.09), 12, 0.5, 0.085), makeRibbon('#2fb5ad', '#fff1d6', 26, 0.12, new V3(0, 1.0, -0.14), 10, -0.7, 0.11)];
const tA = new V3(), tB = new V3(), tC = new V3(), tD = new V3(), tE = new V3(), tF = new V3();
function updateRibbons(dt, t) {
  hero.updateMatrixWorld(true);
  const sf = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 8), bx = -Math.sin(player.face), bz = -Math.cos(player.face), rx2 = Math.cos(player.face), rz2 = -Math.sin(player.face);
  for (const r of ribbons) {
    tA.copy(r.anchor); hero.localToWorld(tA); if (r.init && r.pts[r.n - 1].distanceTo(tA) > 12) r.init = false; if (!r.init) { r.pts.forEach((p) => p.copy(tA)); r.init = true; } r.pts[0].copy(tA);
    for (let i = 1; i < r.n; i++) {
      const ext = i * r.sp * (0.45 + 0.55 * sf), wave = Math.sin(t * 2.3 + i * 0.55 + r.lat * 3) * 0.012 * i;
      tF.set(tA.x + bx * ext + rx2 * (r.lat * i * 0.012 + wave), tA.y - i * 0.006 * (1.2 - sf) - i * 0.003 + Math.sin(t * 1.7 + i * 0.4) * 0.006 * i, tA.z + bz * ext + rz2 * (r.lat * i * 0.012 + wave));
      r.pts[i].lerp(tF, 1 - Math.exp(-dt * Math.max(3, r.k0 - i * 0.35)));
    }
    for (let i = 0; i < r.n; i++) {
      const p = r.pts[i]; tB.subVectors(r.pts[Math.min(i + 1, r.n - 1)], r.pts[Math.max(i - 1, 0)]); if (tB.lengthSq() < 1e-8) tB.set(bx, 0, bz);
      tC.subVectors(camera.position, p); tD.crossVectors(tB, tC); const sn = tD.length() / (tB.length() * tC.length() + 1e-6); tD.normalize();
      tE.set(rx2, 0, rz2); if (tE.dot(tD) < 0) tE.negate(); tD.lerp(tE, 1 - sstep(0.1, 0.55, sn)).normalize();
      const w = r.width * (1 - 0.65 * i / (r.n - 1)) * (i < 2 ? 0.6 : 1);
      r.pos.set([p.x + tD.x * w, p.y + tD.y * w, p.z + tD.z * w, p.x - tD.x * w, p.y - tD.y * w, p.z - tD.z * w], i * 6);
    }
    r.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

/* sparkle bursts */
const SP = 320, spPos = new Float32Array(SP * 3), spCol = new Float32Array(SP * 3), spLife = new Float32Array(SP), spVel = Array.from({ length: SP }, () => new V3());
const spGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spPos, 3)).setAttribute('color', new THREE.BufferAttribute(spCol, 3));
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ map: GLOW, size: 0.4, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparks.frustumCulled = false; scene.add(sparks); let spHead = 0;
for (let i = 0; i < SP; i++) spPos[i * 3 + 1] = -999;
const emit = (p, v, hex, life = 1.2) => { const i = spHead++ % SP; spPos.set([p.x, p.y, p.z], i * 3); spVel[i].copy(v); const c = C(hex).multiplyScalar(1.5); spCol.set([c.r, c.g, c.b], i * 3); spLife[i] = life; };
function updateSparks(dt) {
  for (let i = 0; i < SP; i++) { if (spLife[i] <= 0) { spPos[i * 3 + 1] = -999; continue; } spLife[i] -= dt; const v = spVel[i]; spPos[i * 3] += v.x * dt; spPos[i * 3 + 1] += v.y * dt; spPos[i * 3 + 2] += v.z * dt; v.multiplyScalar(1 - dt * 1.6); v.y += dt * 0.6; spCol[i * 3] *= 1 - dt * 0.9; spCol[i * 3 + 1] *= 1 - dt * 0.9; spCol[i * 3 + 2] *= 1 - dt * 0.9; }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true;
}

/* ═════════════════════════════ shards of dusk ═════════════════════════════ */
const tower = TOWERS.reduce((a, b) => (Math.abs(b.z + 32) < Math.abs(a.z + 32) ? b : a));
const SHARDS = [
  { name: 'Wind', c: '#8fe3c0', p: [FOUNT.x, 6.6, FOUNT.z], t: 'A shard of Wind. It smells like salt, sunscreen, and somebody’s radio.' },
  { name: 'Sun', c: '#ffd36a', p: [QUEST_ROOF.x, QUEST_ROOF.y, QUEST_ROOF.z], t: 'A shard of Sun. Rooftops are the only place the day still lingers.' },
  { name: 'Tide', c: '#7cc4ff', p: [tower.x, 6.2, tower.z], t: 'A shard of Tide. The sea comes in softly here, as if apologizing.' },
  { name: 'Ember', c: '#ff9a5c', p: [43, 2.6, -60], t: 'A shard of Ember. Four, now. The sky is the color of the inside of a peach.' },
].map((o, i) => {
  const g = makeCrystal(o.c, 1.15), col = C(o.c);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.035, 6, 48), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); ring.rotation.x = Math.PI / 2; g.add(ring);
  const beams = new THREE.Group(); for (let k = 0; k < 2; k++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 46), new THREE.MeshBasicMaterial({ map: BEAMTEX, color: col, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); pl.position.y = -22; pl.rotation.y = k * Math.PI / 2; beams.add(pl); } g.add(beams);
  g.position.set(...o.p); scene.add(g); return { ...o, g, ring, got: false, ph: i * 1.9, base: new V3(...o.p), idx: i };
});

/* ═════════════════════════════ UI + story ═════════════════════════════ */
const S = { northSeen: false, metA: false, metB: false, char: 'maren', ride: null, live: false, villaSeen: false, started: false, talking: false, cine: false, got: 0, ready: false, ritual: false, ended: false, warned: 0 };
const dlgEl = $('dialog'), whoEl = dlgEl.querySelector('.who'), txtEl = dlgEl.querySelector('.txt'); let dlg = null;
function talk(lines, onDone) { dlg = { lines, i: 0, onDone, shown: 0 }; S.talking = true; dlgEl.classList.remove('hidden'); setLine(); }
function setLine() { const l = dlg.lines[dlg.i]; whoEl.textContent = l.who || ''; whoEl.style.display = l.who ? '' : 'none'; dlgEl.classList.toggle('narr', !l.who); dlg.text = l.t; dlg.shown = 0; txtEl.textContent = ''; if (l.fx) l.fx(); }
function advance() { if (!dlg) return; if (dlg.shown < dlg.text.length) { dlg.shown = dlg.text.length; txtEl.textContent = dlg.text; return; } dlg.i++; if (dlg.i >= dlg.lines.length) { const d = dlg.onDone; dlg = null; S.talking = false; dlgEl.classList.add('hidden'); if (d) d(); } else setLine(); }
dlgEl.addEventListener('pointerdown', (e) => { e.stopPropagation(); advance(); });
const setObj = (t) => { $('obj').textContent = t; };
const gems = [...document.querySelectorAll('.gems i')];
let MAREN = 'Maren'; const VOICE = 'The Crystal';
let brandPulse = 0, minis = [], cineT = 0, altarCharge = 0;
const INTRO = [
  { t: 'The last week of summer, 1990. South Beach is holding its breath.' },
  { who: MAREN, t: 'Every evening the light has to go somewhere. Tonight, apparently, it’s going to the sea.' },
  { who: VOICE, t: 'Maren. You were marked this afternoon, whether you wanted it or not.', fx: () => { brandPulse = 3; } },
  { who: MAREN, t: 'A brand on my palm. Lovely. Let me guess — there’s a Focus.' },
  { who: VOICE, t: 'Gather four shards of dusk before the sun touches the water. Bring them to the pier, and the evening will remember you.' },
  { who: MAREN, t: '…Fine. But I’m stopping at the fountain first.' },
];
$('go').onclick = () => { spawnOther(); $('start').classList.add('hidden'); $('hud').classList.remove('hidden'); S.started = true; startAudio();
  setTimeout(() => talk(INTRO, () => { $('banner').classList.add('on'); setTimeout(() => $('banner').classList.remove('on'), 6500); setObj('Find the four shards of dusk.'); setTimeout(() => document.querySelector('.keys').classList.add('dim'), 16000); }), 500); };
const clockEl = $('clock'), hintEl = $('hint');
document.querySelectorAll('.pick button').forEach((b) => (b.onclick = () => { document.querySelectorAll('.pick button').forEach((x) => x.classList.toggle('on', x === b)); applyChar(b.dataset.c); }));
$('stay').onclick = () => { $('end').classList.add('hidden'); S.live = true; clockEl.classList.add('on'); setObj('South Beach now keeps Miami time.'); empireOn(); };

function collect(s) {
  s.got = true; S.got++; gems[s.idx].style.setProperty('--c', s.c); gems[s.idx].classList.add('on'); chime(s.idx);
  for (let i = 0; i < 60; i++) { tA.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(2, 8)); emit(s.g.position, tA, s.c, rr(1, 2)); }
  sunTarget = ALT0 - S.got * 0.053; sunRate = 0.9;
  const last = S.got === 4;
  talk([{ who: MAREN, t: s.t }, ...(last ? [{ who: VOICE, t: 'The pier. Hurry — the light will not wait.' }] : [])], () => {
    if (last) { S.ready = true; setObj('Go to the crystal at the end of the pier.'); } else setObj(`Shards of dusk: ${S.got} of 4.`);
  });
}
function startRitual() {
  S.ritual = true; S.cine = true; cineT = 0; altarCharge = 0; player.vel.set(0, 0, 0);
  player.pos.set(ALTAR.x - 7.5, PIER.y + 0.55, ALTAR.z); player.face = Math.PI / 2; $('compass').style.display = 'none'; setObj('');
  minis = SHARDS.map((s, i) => { const c = makeCrystal(s.c, 0.7); c.position.copy(player.pos).add(new V3(-1, 2, (i - 1.5) * 1.1)); c.userData.start = c.position.clone(); scene.add(c); return c; });
  setTimeout(() => talk([
    { who: VOICE, t: 'Little spark. You carried the whole day this far.' },
    { who: MAREN, t: 'And the brand?', fx: () => { brandPulse = 4; } },
    { who: VOICE, t: 'It was only ever a door. You opened it yourself.' },
  ], () => { sunTarget = -0.17; sunRate = 0.55; setTimeout(() => talk([{ t: 'The sun slips into the sea. Along Ocean Drive, the neon wakes up.' }, { t: 'Across the water a small green light blinks on — close enough to touch, and just out of reach.' }], () => { S.cine = false; S.ended = true; $('end').classList.remove('hidden'); setObj(''); }), 11000); }), 5600);
}


/* ═════════════════════ Empire: the Ocean Drive nightlife layer (unlocks after "Wander on") ═════════════════════ */
const EMP = { on: false, day: 1, cash: 2500, prestige: 10, heat: 5, over: false, clubs: [], open: false };
const TIERS = [[1500, 650, 5], [3500, 1450, 9], [7000, 2900, 14], [11000, 4500, 18]];
const beaconMat = new THREE.MeshBasicMaterial({ color: 0x5dffa6, toneMapped: false });
CLUBS.forEach((c, i) => { const t = TIERS[i % 4], sc = 1 + 0.5 * Math.floor(i / 4); Object.assign(c, { cost: Math.round(t[0] * sc), income: Math.round(t[1] * sc), heat: t[2], owned: false, beacon: null }); EMP.clubs.push(c); });
const empEl = document.createElement('div'); empEl.id = 'empire';
empEl.innerHTML = `<div id="emp-bar"><span>Night <b id="e-day">1</b></span><span>Cash <b id="e-cash">$2,500</b></span><span>Prestige <b id="e-pres">10</b>/100</span><span>Heat <b id="e-heat">5</b>/100</span><button id="e-open">Empire · B</button></div>
<div id="emp-panel" class="hidden"><h3>Ocean Drive</h3><div id="e-clubs"></div>
<div class="row"><button id="e-night">Close the night</button><button id="e-gala">Palace gala · $1,200</button></div>
<h3>People of the Drive</h3><div id="e-people"></div>
<button id="e-pier" class="wide">Claim the Green Light pier · $15,000 + 75 Prestige</button><small>Walk up to a club and press <kbd>F</kbd> to buy it.</small></div>
<div id="e-toast"></div><div id="e-out" class="hidden"><div><small id="eo-badge"></small><h2 id="eo-title"></h2><p id="eo-body"></p><button id="eo-again">Start a new run</button></div></div>`;
$('hud').appendChild(empEl);
const lookEl = document.createElement('div'); lookEl.id = 'looks'; lookEl.innerHTML = '<small>Night look · N</small>' + Object.entries(LOOKS).map(([k, v]) => `<button data-l="${k}"${k === nightLook ? ' class="on"' : ''}>${v.name}</button>`).join('');
$('hud').appendChild(lookEl); lookEl.querySelectorAll('button').forEach((b) => (b.onclick = () => setLook(b.dataset.l)));
const eT = $('e-toast'); let eTimer = 0;
const etoast = (m) => { eT.textContent = m; eT.classList.add('on'); clearTimeout(eTimer); eTimer = setTimeout(() => eT.classList.remove('on'), 3400); };
const money = (n) => '$' + n.toLocaleString();
function empireRender() {
  $('e-day').textContent = EMP.day; $('e-cash').textContent = money(EMP.cash); $('e-pres').textContent = EMP.prestige; $('e-heat').textContent = EMP.heat;
  $('e-clubs').innerHTML = ''; EMP.clubs.forEach((c, i) => { const r = document.createElement('div'); r.className = 'club'; r.innerHTML = `<div><b>Club ${c.name}</b><small>+${money(c.income)}/night · +${c.heat} Heat</small></div>`; const b = document.createElement('button'); b.textContent = c.owned ? 'Owned' : 'Buy ' + money(c.cost); b.disabled = c.owned; b.onclick = () => empireBuy(c); r.appendChild(b); $('e-clubs').appendChild(r); });
}
function empireMutate(dc, dp, dh, msg) {
  if (EMP.over) return; EMP.cash = Math.max(0, EMP.cash + dc); EMP.prestige = clamp(EMP.prestige + dp, 0, 100); EMP.heat = clamp(EMP.heat + dh, 0, 100); empireRender(); if (msg) etoast(msg);
  if (EMP.heat >= 85) empireEnd('The spotlight burns out', 'Inspectors close the clubs', `Heat reached ${EMP.heat}/100. The city’s attention landed on Ocean Drive all at once, and the doors were shuttered before you could cross the bay.`);
}
function empireBuy(c) {
  if (EMP.over || c.owned) return; if (EMP.cash < c.cost) { etoast(`Need ${money(c.cost)} for Club ${c.name}.`); return; }
  c.owned = true; if (!c.beacon) { c.beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), beaconMat); c.beacon.position.set(c.x - 1.2, c.h + 14, c.z); scene.add(c.beacon); } c.beacon.visible = true;
  empireMutate(-c.cost, 8, 4, `Club ${c.name} is yours. (+8 Prestige)`);
}
function empireNearClub() { for (const c of EMP.clubs) if (Math.hypot(player.pos.x - c.x, player.pos.z - c.z) < 9 && player.pos.y < 12) return c; return null; }
function empireBuyNear() { if (!EMP.on) return; const c = empireNearClub(); if (c) empireBuy(c); }
function empireHint() { if (!EMP.on || EMP.over) return ''; const c = empireNearClub(); return c && !c.owned ? `F · buy Club ${c.name} · ${money(c.cost)}` : c ? `Club ${c.name} · yours` : ''; }
function empireToggle() { if (!EMP.on) return; EMP.open = !EMP.open; $('emp-panel').classList.toggle('hidden', !EMP.open); }
function empireEnd(badge, title, body) { EMP.over = true; $('eo-badge').textContent = badge; $('eo-title').textContent = title; $('eo-body').textContent = body; $('e-out').classList.remove('hidden'); }
function empireReset() { Object.assign(EMP, { day: 1, cash: 2500, prestige: 10, heat: 5, over: false }); EMP.clubs.forEach((c) => { c.owned = false; if (c.beacon) c.beacon.visible = false; }); $('e-out').classList.add('hidden'); empireRender(); etoast('A new run begins on Ocean Drive.'); }
const PEOPLE_CONTACTS = [
  { name: 'The Muse', role: 'High-society broker', quote: 'Money opens the velvet rope, darling. Only Prestige gets you invited to the Green Light.', acts: [['Champagne toast · −$800, +10 Prestige', () => { if (EMP.cash < 800) return etoast('Need $800 for a champagne toast.'); empireMutate(-800, 10, -3, 'The Muse introduced you to the Palm Island donors.'); }], ['Ask about the pier', () => etoast('The Muse: “Reach 75 Prestige and $15,000 to claim the pier.”')]] },
  { name: 'The Doorman', role: 'Keeps the Drive running', quote: 'Say the word and I’ll work the strip tonight. Fast money, boss. Just expect a few sirens.', acts: [['Weekend door takings · +$1,100, +11 Heat', () => empireMutate(1100, 0, 11, 'The doorman brought in the weekend takings.')], ['Quiet word with the inspectors · −$500, −12 Heat', () => { if (EMP.cash < 500) return etoast('Need $500.'); empireMutate(-500, 0, -12, 'The street cooled down.'); }]] },
  { name: 'The Rival', role: 'Owns the east pier', quote: 'White suit, big dreams, a green light. Cross my bay without tribute and I’ll sink your clubs.', acts: [['Pay tribute · −$1,000, −15 Heat', () => { if (EMP.cash < 1000) return etoast('Need $1,000 for tribute.'); empireMutate(-1000, 2, -15, 'The rival accepted. Heat dropped.'); }], ['Publicly snub him · +8 Prestige, +14 Heat', () => empireMutate(0, 8, 14, 'Word spread down the Drive.')]] },
];
PEOPLE_CONTACTS.forEach((p) => { const d = document.createElement('div'); d.className = 'person'; d.innerHTML = `<b>${p.name}</b> <small>${p.role}</small><p>“${p.quote}”</p>`; p.acts.forEach(([l, f]) => { const b = document.createElement('button'); b.textContent = l; b.onclick = f; d.appendChild(b); }); $('e-people').appendChild(d); });
$('e-open').onclick = empireToggle;
$('e-night').onclick = () => { if (EMP.over) return; let cash = 400, heat = 2; EMP.clubs.forEach((c) => { if (c.owned) { cash += c.income; heat += c.heat; } }); EMP.day++; empireMutate(cash, 0, heat, `Night ${EMP.day}: +${money(cash)} from Ocean Drive (+${heat} Heat).`); };
$('e-gala').onclick = () => { if (EMP.over) return; if (EMP.cash < 1200) return etoast('Need $1,200 to host a gala at the Palace.'); empireMutate(-1200, 14, -10, 'The Palace gala raised Prestige (+14) and cooled Heat (−10).'); };
$('e-pier').onclick = () => {
  if (EMP.over) return; if (EMP.prestige < 75 || EMP.cash < 15000) return etoast('Requires 75 Prestige and $15,000 to claim the Green Light pier.');
  EMP.cash -= 15000; empireRender();
  EMP.heat <= 35 ? empireEnd('Ending · Prestige victory', 'The Golden Dream', `You crossed the bay with ${EMP.prestige} Prestige and only ${EMP.heat} Heat, and claimed the Green Light as South Beach royalty.`) : empireEnd('Ending · Bittersweet victory', 'The Ghost of Biscayne', `You reached the Green Light, though ${EMP.heat} Heat still lingers over Ocean Drive. A fragile empire built on neon and champagne.`);
};
$('eo-again').onclick = empireReset;
function empireOn() { if (EMP.on) return; EMP.on = true; empEl.classList.add('on'); empireRender(); etoast('Empire unlocked. Walk up to a club and press F, or press B.'); }
function empireTick(t) { for (const c of EMP.clubs) if (c.beacon && c.beacon.visible) { c.beacon.rotation.y = t * 1.8; c.beacon.position.y = c.h + 14 + Math.sin(t * 2 + c.z) * 0.3; } }

/* ═════════════════════════════ input ═════════════════════════════ */
const keys = new Set(); let camYaw = -Math.PI / 2, camPitch = 0.1, camDist = 6.8, camDistT = 6.8; const touch = { mx: 0, mz: 0, rise: false };
addEventListener('keydown', (e) => {
  if (e.code === 'KeyE' && !e.repeat && !S.talking) pressE = true;
  if (e.code === 'KeyN' && !e.repeat) { const ids = Object.keys(LOOKS); setLook(ids[(ids.indexOf(nightLook) + 1) % ids.length]); }
  if (e.code === 'KeyF' && !e.repeat && !S.talking) empireBuyNear();
  if (e.code === 'KeyB' && !e.repeat && !S.talking) empireToggle();
  if (S.talking && ['Space', 'Enter', 'KeyE'].includes(e.code)) { e.preventDefault(); advance(); return; }
  keys.add(e.code); if (e.code === 'KeyM') toggleMusic(); if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!drag || e.pointerType === 'touch') return; camYaw -= (e.clientX - drag.x) * 0.0055; camPitch = clamp(camPitch + (e.clientY - drag.y) * 0.0045, -0.1, 1.3); drag = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('wheel', (e) => { camDistT = clamp(camDistT + e.deltaY * 0.01, 4, 22); e.preventDefault(); }, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
const stick = $('stick'), knob = stick.firstElementChild; let stickId = null, lookId = null, lastLook = null;
addEventListener('touchstart', (e) => { for (const t of e.changedTouches) { if (t.clientX < innerWidth * 0.45 && t.clientY > innerHeight * 0.4 && stickId === null) stickId = t.identifier; else if (t.target.id === 'rise') touch.rise = true; else if (lookId === null) { lookId = t.identifier; lastLook = [t.clientX, t.clientY]; } } }, { passive: false });
addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) {
  if (t.identifier === stickId) { const r = stick.getBoundingClientRect(); let dx = (t.clientX - (r.left + r.width / 2)) / 55, dy = (t.clientY - (r.top + r.height / 2)) / 55; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } touch.mx = dx; touch.mz = dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`; }
  else if (t.identifier === lookId) { camYaw -= (t.clientX - lastLook[0]) * 0.006; camPitch = clamp(camPitch + (t.clientY - lastLook[1]) * 0.005, -0.1, 1.3); lastLook = [t.clientX, t.clientY]; } } }, { passive: false });
addEventListener('touchend', (e) => { for (const t of e.changedTouches) { if (t.identifier === stickId) { stickId = null; touch.mx = touch.mz = 0; knob.style.transform = ''; } if (t.identifier === lookId) lookId = null; if (t.target.id === 'rise') touch.rise = false; } });

/* ═════════════════════════════ audio ═════════════════════════════ */
let actx, master, verb, musicOn = true;
function startAudio() {
  if (actx) return; actx = new (window.AudioContext || window.webkitAudioContext)();
  master = actx.createGain(); master.gain.value = 0; master.connect(actx.destination); master.gain.linearRampToValueAtTime(0.5, actx.currentTime + 4);
  const len = actx.sampleRate * 3.2, ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
  verb = actx.createConvolver(); verb.buffer = ir; const vg = actx.createGain(); vg.gain.value = 0.8; verb.connect(vg); vg.connect(master);
  const nb = actx.createBuffer(1, actx.sampleRate * 4, actx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = actx.createBufferSource(); ns.buffer = nb; ns.loop = true; const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; const sg = actx.createGain(); sg.gain.value = 0.07;
  const lfo = actx.createOscillator(); lfo.frequency.value = 0.12; const lg = actx.createGain(); lg.gain.value = 0.05; lfo.connect(lg); lg.connect(sg.gain); lfo.start(); ns.connect(lp); lp.connect(sg); sg.connect(master); ns.start();
  const chords = [[130.8, 196, 246.9, 329.6], [110, 164.8, 220, 261.6, 329.6], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 329.6, 392]]; let ci = 0;
  const play = () => { const t = actx.currentTime, dur = 8.5; chords[ci++ % 4].forEach((f, k) => { for (const det of [-6, 6]) { const o = actx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; const fl = actx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900 + k * 100; const g = actx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.034, t + 2.2); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(fl); fl.connect(g); g.connect(master); g.connect(verb); o.start(t); o.stop(t + dur + 0.2); } }); };
  play(); setInterval(play, 8000); startVenueMusic();
  const pent = [392, 440, 523.25, 587.33, 659.25, 783.99, 880]; setInterval(() => { if (rnd() < 0.6) bell(pick(pent), 0.045); }, 1400);
}
/* live music from venues: club beats along Ocean Drive, drums + steel-pan at the market */
let musStep = 0, musTimer = null, noiseBuf = null;
function startVenueMusic() { if (musTimer) return; musTimer = setInterval(venueTick, 140); }
function tone(type, f0, f1, t, dur, vol, lp) {
  const o = actx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = o; if (lp) { const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); n = f; } n.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(t, dur, vol, hp) {
  if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = actx.createBufferSource(); s.buffer = noiseBuf; const f = actx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = actx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
}
function clubBeat(k, t, v) {
  if (k % 4 === 0) tone('sine', 140, 45, t, 0.16, 0.55 * v);
  if (k % 2 === 1) hiss(t, 0.05, 0.12 * v, 7000);
  if ([0, 3, 6, 10, 12].includes(k)) tone('sawtooth', [55, 55, 65.41, 82.41, 98][[0, 3, 6, 10, 12].indexOf(k)], 0, t, 0.22, 0.2 * v, 420);
  if (k === 4 || k === 12) [220, 261.63, 329.63].forEach((f) => tone('triangle', f, 0, t, 0.3, 0.07 * v, 1800));
  tone('triangle', [440, 523.25, 659.25, 783.99][(k * 3) % 4], 0, t, 0.09, 0.035 * v, 2600);
}
function marketBeat(k, t, v) {
  if ([0, 3, 6, 8, 11, 14].includes(k)) tone('sine', 230, 170, t, 0.12, 0.4 * v);
  if ([2, 5, 10, 13].includes(k)) tone('sine', 340, 270, t, 0.09, 0.28 * v);
  if (k % 2 === 0) hiss(t, 0.04, 0.07 * v, 6000);
  if (k % 4 === 2) { const pan = [392, 440, 523.25, 587.33, 659.25, 783.99]; tone('sine', pan[(k * 5 + musStep) % 6], 0, t, 0.5, 0.12 * v); tone('sine', pan[(k * 5 + musStep) % 6] * 2.01, 0, t, 0.3, 0.04 * v); }
}
function venueTick() {
  if (!actx || !musicOn || !S.started || S.cine) return;
  const nightK = U.uDusk.value, k = musStep++ % 16, t = actx.currentTime + 0.05;
  MUSIC.map((m) => ({ m, v: Math.pow(Math.max(0, 1 - Math.hypot(player.pos.x - m.x, player.pos.z - m.z) / 46), 2) * (m.kind === 'club' ? 0.12 + 0.88 * nightK : 0.9) })).filter((o) => o.v > 0.03).sort((a, b) => b.v - a.v).slice(0, 3).forEach(({ m, v }) => (m.kind === 'club' ? clubBeat(k, t, v) : marketBeat(k, t, v)));
}
function bell(f, vol = 0.07) { if (!actx || !musicOn) return; const t = actx.currentTime; for (const [m, v] of [[1, 1], [2.01, 0.3], [3.98, 0.12]]) { const o = actx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const g = actx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); o.connect(g); g.connect(master); g.connect(verb); o.start(t); o.stop(t + 2.8); } }
const chime = (i) => [0, 4, 7, 12].forEach((s, k) => setTimeout(() => bell(523.25 * Math.pow(2, (s + i * 2) / 12), 0.1), k * 90));
function toggleMusic() { musicOn = !musicOn; if (master) master.gain.linearRampToValueAtTime(musicOn ? 0.5 : 0, actx.currentTime + 0.4); }

/* ═════════════════════════════ post ═════════════════════════════ */
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.5, 0.96); composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float v = smoothstep(1.0, 0.25, length(vUv-0.5)); c *= mix(0.8, 1.0, v); gl_FragColor = vec4(c,1.0); }` }));
function resize() { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* ═════════════════════════════ loop ═════════════════════════════ */
const groundAt = (x, z) => (x > PIER.x0 - 1 && x < PIER.x1 + 1 && Math.abs(z - PIER.z) < PIER.w / 2) ? PIER.y : 0;
const clock = new THREE.Clock(); let tAcc = 0; const arrow = $('arrow'), distEl = $('dist');
const tmp = new V3(), tmp2 = new V3(), camLook = new V3(), tmpC = new THREE.Color();

function step(dt) {
  tAcc += dt; const t = tAcc, free = S.started && !S.talking && !S.cine;
  /* movement */
  let ix = 0, iz = 0;
  if (free) { if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1; if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1; ix += touch.mx; iz -= touch.mz; }
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw), run = free && (keys.has('ShiftLeft') || keys.has('ShiftRight')), speed = run ? 21 : 10.5;
  const kk = 1 - Math.exp(-dt * 6);
  if (pressE) { pressE = false; if (free) toggleRide(); }
  empireTick(t);
  if (S.ride) rideStep(dt, ix, iz, run); else { player.vel.x += ((fx * iz + rx * ix) * speed - player.vel.x) * kk; player.vel.z += ((fz * iz + rz * ix) * speed - player.vel.z) * kk; }
  const rising = free && !S.ride && (keys.has('Space') || touch.rise), sinking = free && !S.ride && (keys.has('KeyC') || keys.has('ControlLeft'));
  if (rising) player.vy = Math.min(player.vy + 30 * dt, run ? 13 : 9); else if (sinking) player.vy = Math.max(player.vy - 28 * dt, -14); else player.vy += (-4 - player.vy) * (1 - Math.exp(-dt * 1.6));
  if (S.ride) player.vy = 0;
  if (!S.cine) { player.pos.x += player.vel.x * dt; player.pos.z += player.vel.z * dt; player.pos.y += player.vy * dt; }
  const floor = groundAt(player.pos.x, player.pos.z);
  if (player.pos.y < floor) { player.pos.y += (floor - player.pos.y) * Math.min(1, dt * 14); player.vy = Math.max(player.vy, 0); }
  player.pos.y = Math.min(player.pos.y, 80); player.pos.x = clamp(player.pos.x, -150, 240); player.pos.z = clamp(player.pos.z, -292, LAND.z1 + 6);
  for (const b of colliders) {
    if (player.pos.y > b.h + 0.4) continue; const r = 0.7, cx = clamp(player.pos.x, b.x0, b.x1), cz = clamp(player.pos.z, b.z0, b.z1), dx = player.pos.x - cx, dz = player.pos.z - cz;
    if (dx * dx + dz * dz < r * r) { if (dx === 0 && dz === 0) { const px = Math.min(player.pos.x - b.x0, b.x1 - player.pos.x), pz = Math.min(player.pos.z - b.z0, b.z1 - player.pos.z); if (px < pz) player.pos.x += (player.pos.x - (b.x0 + b.x1) / 2 > 0 ? 1 : -1) * (px + r); else player.pos.z += (player.pos.z - (b.z0 + b.z1) / 2 > 0 ? 1 : -1) * (pz + r); } else { const d = Math.hypot(dx, dz); player.pos.x += (dx / d) * (r - d); player.pos.z += (dz / d) * (r - d); } }
  }
  { const dx = player.pos.x - FOUNT.x, dz = player.pos.z - FOUNT.z, d = Math.hypot(dx, dz); if (d < FOUNT.r + 0.7 && player.pos.y < 1.6) { player.pos.x = FOUNT.x + dx / d * (FOUNT.r + 0.7); player.pos.z = FOUNT.z + dz / d * (FOUNT.r + 0.7); } }
  const sp = Math.hypot(player.vel.x, player.vel.z), air = player.pos.y - floor > 0.5;
  if (!S.ride && sp > 0.8 && !S.cine) { let d = Math.atan2(player.vel.x, player.vel.z) - player.face; d = Math.atan2(Math.sin(d), Math.cos(d)); player.face += d * (1 - Math.exp(-dt * 9)); }

  /* heroine pose */
  player.phase += dt * sp * 0.72; const sw = air ? 0 : Math.sin(player.phase) * clamp(sp / 9, 0, 1) * 0.75;
  legs[0].rotation.x = air ? 0.35 : sw; legs[1].rotation.x = air ? 0.1 : -sw; arms[0].rotation.x = air ? -0.4 : -sw * 0.8; arms[1].rotation.x = air ? -0.4 : sw * 0.8;
  arms[0].rotation.z = -0.1 - (air ? 0.5 : 0); arms[1].rotation.z = 0.1 + (air ? 0.5 : 0);
  const bob = air ? Math.sin(t * 2.4) * 0.06 : Math.abs(Math.sin(player.phase)) * 0.045 * clamp(sp / 9, 0, 1) + Math.sin(t * 1.6) * 0.008;
  hero.position.set(player.pos.x, player.pos.y + bob, player.pos.z); hero.rotation.y = player.face; hero.rotation.x = clamp(sp * 0.008, 0, 0.16); if (S.ride) { player.phase = 0; poseRide(); }
  const fl = 1 + Math.sin(t * 3 + player.phase) * 0.03 + (air ? 0.07 : 0); skirt.scale.set(fl, 1, fl); overskirt.scale.set(fl * 1.03, 1, fl * 1.03);
  brandPulse = Math.max(0, brandPulse - dt); brandGlow.material.opacity = brandPulse > 0 ? 0.8 * Math.min(1, brandPulse) * (0.7 + 0.3 * Math.sin(t * 8)) : S.ended ? 0 : 0.14;
  heroShadowBlob.position.set(player.pos.x, floor + 0.04, player.pos.z); heroShadowBlob.material.opacity = clamp(0.3 - (player.pos.y - floor) * 0.015, 0.04, 0.3);
  updateRibbons(dt, t); updateVeh(t);
  { const k = 0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 0.37 + 1); GREEN.halo.material.opacity = (0.25 + 0.45 * sstep(0.1, 0.9, U.uDusk.value)) * k; GREEN.halo.scale.setScalar(4 + 1.5 * k); }
  if (npc) {
    if (S.metA) npc.position.set(ALTAR.x - 6, PIER.y, ALTAR.z + 3);
    const dx = player.pos.x - npc.position.x, dz = player.pos.z - npc.position.z; npc.rotation.y = Math.atan2(dx, dz); npc.position.y = (S.metA ? PIER.y : 0) + Math.sin(t * 1.5) * 0.01;
    const P = MAREN, O = S.otherName, d = Math.hypot(dx, dz), mine = S.char === 'rafael';
    if (free && !S.metA && d < 8) { S.metA = true; talk([
      { who: O, t: 'You came for the sunset too? Everyone does. They think it’s free.' },
      { who: P, t: 'Isn’t it?' },
      { who: O, t: S.otherName === 'Rafael' ? 'Nothing on this street is free. I laid its first stones when nobody wanted it. I’m still paying.' : 'Nothing on this street is free. I arrived with one suitcase and my name on nothing. Look at me now — I’m still paying.' },
      { who: O, t: 'Down the pier there’s a green light. Some nights I think it’s the only reason I stayed.' },
      { who: P, t: 'Then we’re chasing the same thing.' },
      { who: O, t: 'Everyone on Ocean Drive is. Collect your shards. I’ll wait where the water ends.' }]); }
    else if (free && S.ready && S.metA && !S.metB && d < 12) { S.metB = true; talk([
      { who: O, t: 'You have them all. Then the light is yours tonight — or it’s mine.' },
      { who: P, t: 'Why can’t it be both of ours?' },
      { who: O, t: 'A dream only ever has room for one name on the door. …But go on. I’d rather watch it come alive than never have seen it.' }]); }
  }
  { let msg = ''; if (S.ride) msg = `E · hop off  ·  A D steer  ·  Shift boost`; else if (free) { for (const v of VEH) if (Math.hypot(v.g.position.x - player.pos.x, v.g.position.z - player.pos.z) < 3.6) { msg = `E · ride the ${v.name}`; break; } } if (free && !msg) msg = empireHint(); if (hintEl.textContent !== msg) { hintEl.textContent = msg; hintEl.classList.toggle('on', !!msg); } }
  if (air && rising) for (let i = 0; i < 2; i++) { tmp.set(player.pos.x + rr(-0.3, 0.3), player.pos.y + 0.2, player.pos.z + rr(-0.3, 0.3)); tmp2.set(rr(-0.3, 0.3), -rr(0.5, 2), rr(-0.3, 0.3)); emit(tmp, tmp2, '#ffe1a0', 0.8); }
  updateSparks(dt);

  /* shards */
  let near = null, nd = 1e9;
  for (const s of SHARDS) {
    if (s.got) { s.g.visible = false; continue; }
    s.g.position.y = s.base.y + Math.sin(t * 1.4 + s.ph) * 0.35; s.g.userData.m.rotation.y = t * 0.8 + s.ph; s.ring.rotation.z = t * 0.7;
    const d = s.g.position.distanceTo(tmp.set(player.pos.x, player.pos.y + 1, player.pos.z)); if (d < nd) { nd = d; near = s; }
    if (d < 3.2 && free) collect(s);
  }
  let target = near ? near.g.position : null;
  if (!near && S.ready && !S.ritual) target = tmp2.set(ALTAR.x, PIER.y + 4, ALTAR.z);
  if (target && S.started && !S.cine) { const dx = target.x - player.pos.x, dz = target.z - player.pos.z; arrow.style.transform = `rotate(${Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz)}rad)`; const dy = target.y - player.pos.y; distEl.textContent = `${Math.round(Math.hypot(dx, dz))} m ${dy > 7 ? '· above' : ''}`; } else distEl.textContent = '';

  if (free && !S.northSeen && player.pos.z < LH.z0 - 6 && player.pos.x < 14) { S.northSeen = true; const bn = $('banner'); bn.innerHTML = '<b>Little Haiti</b><span>North Miami · Lakay</span>'; bn.classList.add('on'); setTimeout(() => bn.classList.remove('on'), 6500); talk([{ who: MAREN, t: 'The colors get louder up here. Somewhere a drum is keeping time, and the air smells like fried plantain and sugarcane.' }, { who: MAREN, t: 'Little Haiti. The porches are painted like the inside of a mango. Nobody here is whispering.' }, { who: MAREN, t: 'Everyone on this street built something out of nothing, and painted it gold. Maybe that’s the only kind of dream that lasts.' }]); }
  if (free && !S.villaSeen && Math.hypot(player.pos.x + 14, player.pos.z - VILLA.cz) < 24) { S.villaSeen = true; talk([{ who: MAREN, t: 'The Amsterdam Palace. Built in 1930 by an heir who wanted a Spanish castle on the sand.' }, { who: MAREN, t: 'Iron gates, a mosaic pool, a bell tower — it still thinks it’s 1930 in there. I love it.' }]); }
  for (const b of volleyBalls) { const u = b.userData; b.position.y = u.bounce ? 0.22 + Math.abs(Math.sin(t * 2.2 + u.ph)) * 1.6 : 0.22; b.rotation.z = t * 2; }
  /* altar */
  if (S.ready && !S.ritual) altarCharge = Math.min(1, altarCharge + dt * 0.4);
  altarCrystal.position.y = 5.1 + Math.sin(t * 1.2) * 0.25; altarCrystal.userData.m.rotation.y = t * 0.5;
  const ac = C('#cfeee6').lerp(C('#ffd36a'), altarCharge); altarCrystal.userData.m.material.color.copy(ac); altarCrystal.userData.m.material.emissive.copy(ac); altarCrystal.userData.halo.material.color.copy(ac); altarCrystal.userData.halo.material.opacity = 0.25 + altarCharge * 0.6;
  altarBeam.children.forEach((p) => { p.material.opacity = altarCharge * 0.4; });
  if (S.ready && !S.ritual && free && Math.hypot(player.pos.x - ALTAR.x, player.pos.z - ALTAR.z) < 7 && player.pos.y < 14) startRitual();
  else if (!S.ready && free && S.warned < t && Math.hypot(player.pos.x - ALTAR.x, player.pos.z - ALTAR.z) < 8) { S.warned = t + 25; talk([{ who: VOICE, t: 'Not yet… the shards of dusk are still scattered along the shore.' }]); }
  if (S.ritual) {
    cineT += dt; altarCharge = Math.min(1, cineT / 5);
    minis.forEach((c, i) => { const k = clamp((cineT - 0.4 - i * 0.35) / 3.8, 0, 1), e = k * k * (3 - 2 * k), a = (1 - e) * 5 + i * 1.57; const tgt = tmp.set(ALTAR.x, PIER.y + 5.1, ALTAR.z); c.position.set(lerp(c.userData.start.x, tgt.x, e) + Math.cos(a) * (1 - e) * 2.2, lerp(c.userData.start.y, tgt.y, e) + Math.sin(a * 1.3) * (1 - e), lerp(c.userData.start.z, tgt.z, e) + Math.sin(a) * (1 - e) * 2.2); c.userData.m.rotation.y = t * 3; c.visible = k < 1; if (k >= 1 && !c.userData.done) { c.userData.done = true; chime(i + 1); for (let n = 0; n < 40; n++) { tmp2.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(rr(2, 7)); emit(tgt, tmp2, SHARDS[i].c, 1.8); } } });
  }

  /* world animation */
  for (const b of boats) { b.position.y = -0.15 + Math.sin(t * 0.9 + b.userData.ph) * 0.12; b.rotation.z = Math.sin(t * 0.8 + b.userData.ph) * 0.05; }
  for (const g of gulls) { const u = g.userData, a = t * u.sp + u.ph; g.position.set(u.cx + Math.cos(a) * u.rad, u.h + Math.sin(t * 0.7 + u.ph) * 1.2, u.cz + Math.sin(a) * u.rad); g.rotation.y = -a + (u.sp > 0 ? 0 : Math.PI) + Math.PI / 2; const f = Math.sin(t * 5 + u.ph) * 0.5; u.l.rotation.y = f; u.r.rotation.y = -f; }
  { const f = fountainDrops; for (let i = 0; i < f.N; i++) { const arm = i % 8, ph = (t * 0.55 + i * 0.137) % 1, ang = (arm / 8) * 6.283 + (i / f.N) * 0.7, rad = ph * 3.2, y = 3.9 + Math.sin(ph * Math.PI) * 2.2 - ph * ph * 3.5; f.pos[i * 3] = FOUNT.x + Math.cos(ang) * rad; f.pos[i * 3 + 1] = Math.max(y, 0.9); f.pos[i * 3 + 2] = FOUNT.z + Math.sin(ang) * rad; } f.pts.geometry.attributes.position.needsUpdate = true; }
  for (let i = 0; i < AMB; i++) { const v = ambV[i]; let x = ambPos[i * 3] + v.x * dt, y = ambPos[i * 3 + 1] + v.y * dt, z = ambPos[i * 3 + 2] + v.z * dt; if (x - player.pos.x > 60) x -= 120; if (x - player.pos.x < -60) x += 120; if (z - player.pos.z > 60) z -= 120; if (z - player.pos.z < -60) z += 120; if (y > 28) y = 0.5; ambPos[i * 3] = x; ambPos[i * 3 + 1] = y; ambPos[i * 3 + 2] = z; }
  ambGeo.attributes.position.needsUpdate = true;
  if (dlg && dlg.shown < dlg.text.length) { dlg.shown = Math.min(dlg.text.length, dlg.shown + dt * 58); txtEl.textContent = dlg.text.slice(0, Math.floor(dlg.shown)); }

  /* sun + sky */
  if (S.live) { const mc = miamiClock(); sunTarget = mc.alt; sunSide = mc.side; sunRate = 0.5; if (clockEl.textContent !== mc.text) clockEl.textContent = mc.text; }
  sunSideS += (sunSide - sunSideS) * (1 - Math.exp(-dt * 0.6));
  sunAlt += (sunTarget - sunAlt) * (1 - Math.exp(-dt * sunRate * 0.6)); setSun(sunAlt);
  const p = clamp((ALT0 - sunAlt) / (ALT0 - 0.02), 0, 1), dusk = clamp((0.02 - sunAlt) / 0.14, 0, 1), vis = sstep(-0.1, 0.03, sunAlt), night = clamp((-0.12 - sunAlt) / 0.2, 0, 1);
  { const L = LOOKS[nightLook], a = 1 - Math.exp(-dt * 2.2); for (const k of ['zen', 'up', 'mid', 'hor', 'glow']) LOOKC[k].lerp(tmpC.set(L.pal[k]), a); LOOKC.hemi.lerp(tmpC.set(L.hemi), a); LOOKC.ground.lerp(tmpC.set(L.ground), a); }
  for (const k of ['zen', 'up', 'mid', 'hor', 'glow']) { const key = 'u' + k[0].toUpperCase() + k.slice(1); U[key].value.copy(ST.A[k]).lerp(ST.B[k], p).lerp(ST.C[k], dusk).lerp(LOOKC[k], night); }
  U.uSunVis.value = vis; U.uDusk.value = dusk; U.uTime.value = t;
  WU.uDeep.value.set('#1c8da3').lerp(C('#17407a'), dusk).lerp(C('#071433'), night); WU.uShallow.value.set('#7fe3cf').lerp(C('#8fa6e8'), dusk);
  scene.fog.color.copy(U.uHor.value); WU.uFog.value.copy(U.uHor.value);
  hemi.color.copy(U.uUp.value).lerp(C('#ffffff'), 0.35); hemi.groundColor.set('#f2c98f').lerp(C('#6a4a8a'), dusk); hemi.intensity = lerp(1.1, 1.05, dusk); if (night > 0) { hemi.color.lerp(LOOKC.hemi, night); hemi.groundColor.lerp(LOOKC.ground, night); hemi.intensity = lerp(hemi.intensity, 0.9, night); }
  sunLight.intensity = 3 * sstep(-0.01, 0.07, sunAlt); sunLight.color.set('#ffe6b0').lerp(C('#ff9a4a'), p);
  sunLight.castShadow = sunAlt > 0.025; sunLight.position.copy(player.pos).addScaledVector(sunDir, 180); sunLight.target.position.copy(player.pos);
  const windows = sstep(0.1, 0.9, dusk); windowMats.forEach((w) => (w.emissiveIntensity = windows * 1.25));
  neonMats.forEach((n) => { n.m.color.set(n.hex).multiplyScalar(n.sign ? lerp(0.95, 1.9, dusk) : lerp(0.95, 2.4, dusk)); });
  lampGlobeMat.color.set('#fff3d6').lerp(C('#ffd27a').multiplyScalar(2.2), dusk); lampHaloMat.opacity = dusk * 0.9;
  heroLight.intensity = 7 * Math.max(night, dusk * 0.5); heroLight.position.set(player.pos.x + Math.sin(player.face) * 1.6 + Math.cos(player.face) * 0.6, player.pos.y + 2.4, player.pos.z + Math.cos(player.face) * 1.6 - Math.sin(player.face) * 0.6);
  LHMURAL.forEach((m) => m.color.setScalar(lerp(1, 0.6, Math.max(dusk * 0.45, night))));
  bloom.strength = lerp(0.2, 0.5, dusk); updateCrowd(t, dusk);

  /* camera */
  camDist += (camDistT - camDist) * (1 - Math.exp(-dt * 6));
  if (S.cine) {
    const bx = ALTAR.x - 16 + Math.min(cineT * 0.22, 3), want = tmp.set(bx, PIER.y + 3.2, ALTAR.z + 3.5);
    camera.position.lerp(want, 1 - Math.exp(-dt * 2)); camLook.lerp(tmp2.set(ALTAR.x + 30, PIER.y + 7 + (sunAlt < 0.1 ? 0 : 3), ALTAR.z - 4), 1 - Math.exp(-dt * 1.5));
    camera.lookAt(camLook);
  } else {
    const tgt = tmp2.set(player.pos.x, player.pos.y + 1.45, player.pos.z), cp = Math.cos(camPitch);
    const want = tmp.set(tgt.x + Math.sin(camYaw) * cp * camDist, tgt.y + Math.sin(camPitch) * camDist, tgt.z + Math.cos(camYaw) * cp * camDist); want.y = Math.max(want.y, 0.7);
    camera.position.lerp(want, 1 - Math.exp(-dt * 9)); camera.lookAt(tgt); camLook.copy(tgt);
  }
  camera.fov = lerp(camera.fov, 58 + (run && sp > 5 ? 6 : 0), 1 - Math.exp(-dt * 4)); camera.updateProjectionMatrix();
  sky.position.copy(camera.position); water.position.x = camera.position.x; water.position.z = camera.position.z; WU.uCam.value.copy(camera.position);
}
if (location.hash === '#debug') window.__g = { rafaelOnly, marenOnly, VILLA, player, S, SHARDS, camera, step, sunSet: (a) => { sunAlt = sunTarget = a; }, collect: (i) => collect(SHARDS[i]), set yaw(v) { camYaw = v; }, set pitch(v) { camPitch = v; }, set dist(v) { camDistT = camDist = v; }, skip() { while (dlg) advance(); }, startRitual };
renderer.setAnimationLoop(() => { step(Math.min(clock.getDelta(), 0.05)); composer.render(); });
