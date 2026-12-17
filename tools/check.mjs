#!/usr/bin/env node
// ALIBI guardrails. No dependencies. Run: node tools/check.mjs
// Fails (exit 1) on: bad tokens, broken CSS token refs, JS syntax errors, banned/never-use terms in player-facing text,
// plaques without a source cite, over-long quotes, or tracked PDFs.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fails = [], warns = [];
const fail = (m) => fails.push(m), warn = (m) => warns.push(m);
const read = (p) => readFileSync(join(root, p), 'utf8');

// 1. tokens.json -------------------------------------------------------------------------------
let tokens;
try { tokens = JSON.parse(read('design/tokens.json')); } catch (e) { fail('design/tokens.json is not valid JSON: ' + e.message); }
const flat = {};
(function walk(o, path) { for (const [k, v] of Object.entries(o || {})) { if (k.startsWith('$')) continue; if (v && typeof v === 'object' && '$value' in v) flat[[...path, k].join('-')] = v.$value; else if (v && typeof v === 'object') walk(v, [...path, k]); } })(tokens, []);
for (const [k, v] of Object.entries(flat)) if (k.startsWith('color-') && !/^#[0-9a-f]{6}$/i.test(v)) fail(`token ${k} is not a 6-digit hex: ${v}`);

// 2. CSS references only existing tokens ---------------------------------------------------------
const css = read('css/ui.css');
for (const m of css.matchAll(/var\(--((?:color|font|space|radius|motion|game)-[a-z0-9-]+)/g)) if (!(m[1] in flat)) fail(`css/ui.css uses unknown token --${m[1]}`);

// 3. JS syntax -----------------------------------------------------------------------------------
const walkDir = (d) => readdirSync(join(root, d)).flatMap((f) => { const p = join(d, f); return statSync(join(root, p)).isDirectory() ? walkDir(p) : [p]; });
const jsFiles = [...walkDir('js'), ...walkDir('content'), 'tools/check.mjs'].filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
for (const f of jsFiles) { try { execSync(`node --check "${join(root, f)}"`, { stdio: 'pipe' }); } catch (e) { fail(`syntax error in ${f}: ${String(e.stderr).split('\n').slice(0, 3).join(' ')}`); } }

// 4. Player-facing text rules ------------------------------------------------------------------------
const { SCRIPT } = await import(pathToFileURL(join(root, 'content/script.js')));
const strings = [];
(function collect(o, path) { if (typeof o === 'string') strings.push([path, o]); else if (typeof o === 'function') { try { collect(o(3), path + '()'); } catch { /* ignore */ } } else if (Array.isArray(o)) o.forEach((x, i) => collect(x, `${path}[${i}]`)); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) collect(v, path ? `${path}.${k}` : k); })(SCRIPT, '');
for (const m of read('index.html').matchAll(/>([^<>]{3,})</g)) strings.push(['index.html', m[1]]);

const BANNED = [
  [/\bpurg(e|ed|ing)\b|\bcleans(e|ed|ing)\b|\beradicat|\bexterminat/i, 'perpetrator vocabulary for killing (use dust / clear)'],
  [/\b(epic|awesome|brutal|savage|shocking)\b/i, 'celebratory/sensational wording'],
  [/\binfinite\b|\blimitless\b/i, 'overpromise (state real scope)'],
  [/dark chapter|unspeakable|darkest hour/i, 'euphemism'],
  [/swastika|sonnenrad|heil|sieg/i, 'Nazi symbol/slogan (never use; Hayton is cited via paraphrase only)'],
];
const ALLOW = ['swastikas and Nazi signs']; // Exhibit 2 describes the legal ban on swastikas (Hayton p. 259)
for (const [path, s] of strings) {
  let t = s; for (const a of ALLOW) t = t.split(a).join('');
  for (const [re, why] of BANNED) if (re.test(t)) fail(`${path}: "${s.slice(0, 70)}" — ${why}`);
  for (const q of s.matchAll(/“([^”]+)”/g)) if (q[1].split(/\s+/).length > 15) fail(`${path}: quote longer than 15 words (paraphrase instead)`);
}
for (const group of ['act2.exhibits', 'act3.drawers']) {
  const arr = group.split('.').reduce((o, k) => o?.[k], SCRIPT) || [];
  if (arr.length !== 5) fail(`${group} should have 5 entries, has ${arr.length}`);
  for (const e of arr) {
    if (!/^Hayton, pp?\. ?\d/.test(e.cite || '')) fail(`${group}/${e.id}: missing "Hayton, p. N" cite`);
    const w = (e.body || '').split(/\s+/).length; if (w < 20) fail(`${group}/${e.id}: body too short`); if (w > 75) warn(`${group}/${e.id}: body is ${w} words (target ≤ 70)`);
  }
}

// 5. Source PDFs must never be tracked -----------------------------------------------------------------
try { const tracked = execSync('git ls-files', { cwd: root }).toString().split('\n'); for (const f of tracked) if (/\.pdf$/i.test(f)) fail(`PDF is tracked in git (copyright/licence): ${f}`); } catch { warn('git not available; skipped PDF check'); }

// 6. Project skills (.claude/skills/*/SKILL.md) -----------------------------------------------------
let skillCount = 0;
try {
  for (const d of readdirSync(join(root, '.claude/skills'))) {
    const p = join('.claude/skills', d, 'SKILL.md'); let t; try { t = read(p); } catch { fail(`${p}: missing SKILL.md`); continue; }
    skillCount++;
    const fm = t.match(/^---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n/);
    if (!fm) { fail(`${p}: needs frontmatter with name and a one-line description`); continue; }
    if (fm[1].trim() !== d) fail(`${p}: name "${fm[1]}" must match folder "${d}"`);
    if (fm[2].length < 40) fail(`${p}: description too short to trigger on`);
    if (!/Consalvo & Phelps[^\n]{0,40}\bpp?\. ?\d/.test(t) && !/\(p{1,2}\. ?\d/.test(t)) fail(`${p}: no page cite`);
    for (const q of t.matchAll(/“([^”]+)”/g)) if (q[1].split(/\s+/).length > 15) fail(`${p}: quote longer than 15 words`);
    for (const [re, why] of BANNED) if (re.test(t)) fail(`${p}: ${why}`);
  }
} catch { warn('no .claude/skills folder; skipped skills check'); }

for (const w of warns) console.log('warn  ' + w);
for (const f of fails) console.log('FAIL  ' + f);
console.log(fails.length ? `\n${fails.length} problem(s).` : `\nOK — tokens, css refs, ${jsFiles.length} JS files, ${strings.length} strings, exhibits/drawers, ${skillCount} skills all pass.`);
process.exit(fails.length ? 1 : 0);
