import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadBrand } from './core/brand.js';
import { Input } from './core/input.js';
import { Player } from './core/player.js';
import { Dust, Pulse } from './core/fx.js';
import { initAudio, toggleMute, setBed, sfx } from './core/audio.js';
import { ui } from './ui.js';
import { $, clamp, wait } from './core/util.js';
import { SCRIPT } from '../content/script.js';
import { createAct1 } from './acts/act1.js';
import { createAct2 } from './acts/act2.js';
import { createAct3 } from './acts/act3.js';

const params = new URLSearchParams(location.search);
const FAST = params.has('fast');          // ?fast=1  short cards (for testing)
const MAKERS = { 1: createAct1, 2: createAct2, 3: createAct3 };

async function boot() {
  const B = await loadBrand();

  // title screen text comes from content/script.js
  const T = SCRIPT.title;
  $('tName').textContent = T.name; $('tSub').textContent = T.sub; $('tTag').textContent = T.tagline; $('tNote').textContent = T.note; $('tCredit').textContent = T.credit;
  $('tKeys').innerHTML = T.controls.map(([k, v]) => `<span><b>${k}</b>${v}</span>`).join('');

  // renderer + post
  const canvas = $('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const DPR = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(DPR); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 700);
  scene.add(camera);
  const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.85, 0.6, 0.62);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  const input = new Input(canvas);
  const G = { B, scene, camera, renderer, composer, bloom, input, ui, state: { purged: 0, act: 0 }, mode: 'title', frozen: false, act: null, tracers: [] };
  G.player = new Player(G);
  G.fx = { dust: new Dust(scene), pulse: new Pulse(scene, B.num('pulp-thule-glow')) };

  G.setLook = ({ bloom: b, exposure, tone }) => {
    if (b) { bloom.strength = b[0]; bloom.radius = b[1]; bloom.threshold = b[2]; bloom.enabled = b[0] > 0.01; }
    if (exposure !== undefined) renderer.toneMappingExposure = exposure;
    if (tone !== undefined && renderer.toneMapping !== tone) renderer.toneMapping = tone;
  };
  G.tracer = (from, to, color, ttl = 0.09) => {
    const len = from.distanceTo(to); if (len < 0.01) return;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 4), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }));
    m.position.copy(from).add(to).multiplyScalar(0.5); m.scale.y = len; m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    scene.add(m); G.tracers.push({ m, ttl, max: ttl });
  };
  G.hurt = (n) => {
    if (G.mode !== 'play' || G.frozen || G.state.act !== 1) return;
    const p = G.player; p.hp -= n; ui.hurt(); sfx.hurt(); ui.setHealth(Math.max(0, p.hp), p.max);
    if (p.hp <= 0) G.die();
  };
  G.die = async () => {
    G.frozen = true; await ui.fade(true); G.act.respawn(); await wait(250); await ui.fade(false); G.frozen = false;
  };

  /** Switch act. Fades to black, builds the next act, shows its title card, fades up. */
  G.goto = async (n) => {
    const first = G.mode !== 'play';
    G.frozen = true; input.enabled = false; G.mode = 'card'; ui.prompt(null);
    if (!first) { sfx.fade(); await ui.fade(true); } else { $('fade').classList.add('on'); }
    if (G.act) { G.act.dispose(); G.act = null; }
    G.state.act = n; G.act = MAKERS[n](G); G.act.enter(); ui.show();
    const card = SCRIPT['act' + n].card;
    $('title').classList.add('hidden');
    await ui.card(card.kicker, card.title, card.sub, { ledger: n === 3, ms: FAST ? 300 : 3400 });
    G.mode = 'play'; G.frozen = false; input.enabled = true;
  };
  G.showEnd = () => {
    const E = SCRIPT.end; G.frozen = true; document.exitPointerLock?.();
    $('enKicker').textContent = E.kicker; $('enTitle').textContent = E.title;
    $('enBody').innerHTML = E.body.map((t) => `<p>${t}</p>`).join(''); $('enSrcHead').textContent = E.sourcesHead;
    $('enSrc').innerHTML = E.sources.map((s) => `<li>${s}</li>`).join(''); $('enBack').textContent = E.back; $('enAgain').textContent = E.again;
    $('end').classList.remove('hidden'); sfx.page();
  };
  $('enBack').onclick = () => { $('end').classList.add('hidden'); G.frozen = false; G.act.resume?.(); };
  $('enAgain').onclick = () => { location.href = location.pathname; };
  $('go').onclick = () => { initAudio(); G.state.purged = 0; G.goto(1); };
  if (params.has('act')) { initAudio(); G.goto(clamp(+params.get('act') || 1, 1, 3)); }

  addEventListener('keydown', (e) => { if (e.code === 'KeyM') { const m = toggleMute(); if (G.mode === 'play') ui.toast(m ? 'Sound off' : 'Sound on', 900); } });
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); rt.setSize(innerWidth * DPR, innerHeight * DPR);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  });

  // main loop
  const clock = new THREE.Clock(); let t = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05); t += dt;
    const act = G.act;
    if (act) {
      if (!G.frozen && G.mode === 'play') G.player.update(dt, input, act.solids);
      act.update(dt, t);
      G.player.sync(camera);
      G.fx.dust.update(dt); G.fx.pulse.update(dt);
      for (let i = G.tracers.length - 1; i >= 0; i--) { const k = G.tracers[i]; k.ttl -= dt; k.m.material.opacity = Math.max(0, k.ttl / k.max); if (k.ttl <= 0) { scene.remove(k.m); k.m.geometry.dispose(); k.m.material.dispose(); G.tracers.splice(i, 1); } }
    }
    input.endFrame();
    composer.render();
  });
  window.__G = G; // handy for debugging / Playwright
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;z-index:99;left:10px;top:10px;color:#f55;font:12px monospace">${e.stack || e}</pre>`); });
