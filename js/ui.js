import { $, wait } from './core/util.js';
import { sfx } from './core/audio.js';

let sayT = null, toastT = null; const timers = [];
export const ui = {
  mode(m) { document.body.dataset.mode = m; },
  show() { $('hud').classList.remove('hidden'); document.body.classList.add('playing'); },
  hide() { $('hud').classList.add('hidden'); document.body.classList.remove('playing'); },
  objective(t) { $('objText').textContent = t || ''; $('obj').style.display = t ? '' : 'none'; },
  prompt(t) { const p = $('prompt'); if (t) { if (p.textContent !== t) p.textContent = t; p.classList.add('on'); } else p.classList.remove('on'); },
  say(who, text, ms = 4200) {
    clearTimeout(sayT); const s = $('sub'); s.querySelector('b').textContent = who; s.querySelector('span').textContent = text; s.classList.add('on'); sayT = setTimeout(() => s.classList.remove('on'), ms);
  },
  sequence(lines, gap = 4800) { lines.forEach(([w, t], i) => timers.push(setTimeout(() => this.say(w, t, gap - 300), 400 + i * gap))); },
  toast(text, ms = 2600) { clearTimeout(toastT); const t = $('toast'); t.textContent = text; t.classList.add('on'); toastT = setTimeout(() => t.classList.remove('on'), ms); },
  clearTimers() { timers.splice(0).forEach(clearTimeout); clearTimeout(sayT); clearTimeout(toastT); $('sub').classList.remove('on'); $('toast').classList.remove('on'); this.prompt(null); },
  setHealth(h, max) {
    const box = $('hp'), n = 10; if (box.children.length !== n) { box.innerHTML = '<i></i>'.repeat(n); }
    const on = Math.ceil((h / max) * n); [...box.children].forEach((e, i) => { e.classList.toggle('off', i >= on); e.classList.toggle('low', on <= 3); });
  },
  setDusted(n) { $('dustedN').textContent = String(n).padStart(2, '0'); },
  setMedal(frac) { $('medalRing').style.strokeDashoffset = String(125.7 * (1 - frac)); $('medal').style.opacity = frac >= 1 ? 1 : 0.7; },
  hurt() { const h = $('hurt'); h.style.opacity = 1; setTimeout(() => (h.style.opacity = 0), 140); },
  flash(color = '#fff', hold = 140) { const f = $('flash'); f.style.background = color; f.style.opacity = 1; setTimeout(() => (f.style.opacity = 0), hold); },
  async fade(on) { const f = $('fade'); f.classList.toggle('on', on); await wait(950); },
  async card(kicker, title, sub, { ledger = false, ms = 3400 } = {}) {
    const c = $('card'); c.className = ledger ? 'ledger' : ''; c.style.transition = ''; c.style.opacity = 1;
    c.querySelector('small').textContent = kicker; c.querySelector('h1').textContent = title; c.querySelector('p').textContent = sub;
    void c.offsetWidth; c.classList.add('in');
    await this.fade(false); await wait(ms);
    c.style.transition = 'opacity 1s'; c.style.opacity = 0; await wait(1000);
    c.classList.add('hidden'); c.classList.remove('in'); c.style.transition = '';
  },
  /** modal plaque; resolves when dismissed */
  plaque({ kicker, title, body, cite }) {
    return new Promise((resolve) => {
      const p = $('plaque'); $('plKicker').textContent = kicker; $('plTitle').textContent = title; $('plBody').textContent = body; $('plCite').textContent = cite;
      p.classList.remove('hidden'); document.exitPointerLock?.(); sfx.page();
      const done = () => { removeEventListener('keydown', key); p.removeEventListener('click', done); p.classList.add('hidden'); sfx.ui(); resolve(); };
      const key = (e) => { if (['KeyE', 'Enter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); done(); } };
      setTimeout(() => { addEventListener('keydown', key); p.addEventListener('click', done); }, 450);
    });
  },
};
