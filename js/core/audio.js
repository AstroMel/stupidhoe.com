/** Tiny WebAudio synth: no asset files, so the repo stays text-only. */
let ctx = null, master = null, muted = false, bed = null;

export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.55; return muted; }

function noiseBuf(sec) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b;
}
function burst({ dur = 0.15, f = 900, q = 1, g = 0.4, type = 'bandpass', sweep = 0, delay = 0 }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = noiseBuf(dur);
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(40, f + sweep), t + dur);
  const gn = ctx.createGain(); gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl).connect(gn).connect(master); s.start(t); s.stop(t + dur);
}
function tone({ f = 440, dur = 0.2, type = 'sine', g = 0.15, slide = 0, delay = 0 }) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), gn = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
  gn.gain.setValueAtTime(g, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(gn).connect(master); o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  shot() { burst({ dur: 0.18, f: 2400, q: 0.7, g: 0.5, sweep: -1800 }); tone({ f: 140, dur: 0.12, type: 'square', g: 0.12, slide: -90 }); },
  enemyShot() { burst({ dur: 0.16, f: 1500, q: 0.8, g: 0.22, sweep: -1000 }); },
  dust() { burst({ dur: 0.7, f: 600, q: 0.5, g: 0.3, type: 'highpass', sweep: 3000 }); tone({ f: 520, dur: 0.5, g: 0.08, slide: 700 }); },
  pulse() { tone({ f: 90, dur: 1.2, type: 'sawtooth', g: 0.22, slide: 400 }); burst({ dur: 1.0, f: 200, q: 0.4, g: 0.35, type: 'lowpass', sweep: 4000 }); },
  thunder() { burst({ dur: 2.6, f: 260, q: 0.4, g: 0.7, type: 'lowpass', sweep: -180 }); },
  hurt() { tone({ f: 120, dur: 0.25, type: 'sawtooth', g: 0.25, slide: -70 }); },
  ui() { tone({ f: 660, dur: 0.07, type: 'triangle', g: 0.08 }); },
  page() { burst({ dur: 0.12, f: 3200, q: 0.6, g: 0.12, type: 'highpass' }); tone({ f: 300, dur: 0.1, type: 'triangle', g: 0.05 }); },
  click() { tone({ f: 1800, dur: 0.03, type: 'square', g: 0.05 }); },
  fade() { tone({ f: 330, dur: 1.2, type: 'sine', g: 0.08, slide: -230 }); },
  door() { burst({ dur: 1.2, f: 180, q: 0.5, g: 0.25, type: 'lowpass' }); },
  step() { burst({ dur: 0.06, f: 220, q: 1, g: 0.06, type: 'lowpass' }); },
};

/** Looping ambience: 'storm' (wind+rain), 'cold' (thin room tone), 'hum' (fluorescent), or null. */
export function setBed(kind) {
  if (!ctx) return;
  if (bed) { const old = bed; old.g.gain.cancelScheduledValues(ctx.currentTime); old.g.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => old.nodes.forEach((n) => { try { n.stop?.(); n.disconnect?.(); } catch { /* done */ } }), 1800); bed = null; }
  if (!kind) return;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, ctx.currentTime, 0.8); g.connect(master);
  const nodes = [];
  const loopNoise = (type, f, vol) => {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(3); s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f;
    const v = ctx.createGain(); v.gain.value = vol; s.connect(fl).connect(v).connect(g); s.start(); nodes.push(s, fl, v);
  };
  const osc = (f, vol) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const v = ctx.createGain(); v.gain.value = vol; o.connect(v).connect(g); o.start(); nodes.push(o, v); };
  if (kind === 'storm') { loopNoise('lowpass', 380, 0.5); loopNoise('highpass', 5200, 0.07); osc(55, 0.05); }
  if (kind === 'cold') { loopNoise('lowpass', 260, 0.14); osc(50, 0.03); }
  if (kind === 'hum') { osc(60, 0.045); osc(120, 0.025); osc(7200, 0.002); loopNoise('bandpass', 1400, 0.012); }
  bed = { g, nodes };
}
