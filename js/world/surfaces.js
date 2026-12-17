import * as THREE from 'three';
import { canvasTex } from '../core/world.js';

// Grayscale surface textures. They multiply the token color of the material they sit on, so the palette
// stays in design/tokens.json; the greys below are shading values, not brand colors.
const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
const tiled = (w, h, repX, repY, draw) => { const t = canvasTex(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repX, repY); return t; };

/** Flagstones with dark mortar. repX/repY = how many 4x4 tile blocks across the surface. */
export function flagstoneTex(repX, repY, seed = 7) {
  const r = rng(seed);
  return tiled(256, 256, repX, repY, (c, w, h) => {
    const n = 4, cw = w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = grey(205 + r() * 45); c.fillRect(x * cw, y * cw, cw, cw); }
    for (let i = 0; i < 700; i++) { c.fillStyle = grey(140 + r() * 100, 0.3); c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    c.strokeStyle = grey(110); c.lineWidth = 3;
    for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * cw, 0); c.lineTo(i * cw, h); c.stroke(); c.beginPath(); c.moveTo(0, i * cw); c.lineTo(w, i * cw); c.stroke(); }
  });
}

/** Worn linoleum: fine speckle and a few faint scuffs. */
export function speckleTex(repX, repY, seed = 11) {
  const r = rng(seed);
  return tiled(256, 256, repX, repY, (c, w, h) => {
    c.fillStyle = grey(232); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { c.fillStyle = grey(190 + r() * 55, 0.45); c.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
    c.strokeStyle = grey(120, 0.16); c.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60); c.stroke(); }
  });
}
