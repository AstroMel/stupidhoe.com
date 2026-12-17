import * as THREE from 'three';

/**
 * Loads design/tokens.json (DTCG format), flattens it, and publishes every token as a CSS variable
 * on :root (e.g. color.pulp.night -> --color-pulp-night). Returns helpers for 3D code.
 */
export async function loadBrand() {
  const res = await fetch(new URL('../../design/tokens.json', import.meta.url));
  const raw = await res.json();
  const flat = {};
  (function walk(o, path) {
    for (const [k, v] of Object.entries(o)) {
      if (k.startsWith('$')) continue;
      if (v && typeof v === 'object' && '$value' in v) flat[[...path, k].join('-')] = v.$value;
      else if (v && typeof v === 'object') walk(v, [...path, k]);
    }
  })(raw, []);
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(flat)) root.setProperty('--' + k, String(v));
  const cache = new Map();
  return {
    flat,
    /** hex string, e.g. B.hex('pulp-thule') */
    hex: (key) => flat['color-' + key],
    /** THREE.Color (fresh copy) */
    col: (key) => new THREE.Color(flat['color-' + key]),
    /** shared THREE.Color number, handy for materials */
    num: (key) => { if (!cache.has(key)) cache.set(key, new THREE.Color(flat['color-' + key]).getHex()); return cache.get(key); },
    game: (key) => flat['game-' + key],
  };
}
