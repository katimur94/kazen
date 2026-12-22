// Ton: Schlaege, Schritte, Brandung und Trommelmusik
import { rnd, clamp, Z } from './basis.js';
let ac = null, haupt, mg, sg, an = true; const puffer = {}, roh = {}, zuletzt = {};
try { an = localStorage.getItem('kazen_ton') !== '0'; } catch { }
const KURZ = ['schlag0', 'schlag1', 'schlag2', 'wucht0', 'wucht1', 'wucht2', 'stein0', 'stein1', 'stein2', 'panzer0', 'panzer1', 'panzer2', 'schritt0', 'schritt1', 'schritt2', 'landen', 'stoff', 'splitter', 'muenzen', 'glocke', 'donner', 'fels', 'grollen', 'platschen', 'krachen', 'herz', 'kraft', 'brandung'];
for (const n of KURZ) roh[n] = fetch('ton/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
function rausch(d, f) {
  const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0); let l = 0;
  for (let i = 0; i < a.length; i++) { const [v, k] = f(i / a.length); l += (Math.random() * 2 - 1 - l) * k; a[i] = l * v; }
  return b;
}
export function tonStart() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  haupt = ac.createGain(); haupt.gain.value = an ? 1 : 0;
  const k = ac.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 6; k.release.value = .18; haupt.connect(k); k.connect(ac.destination);
  mg = ac.createGain(); mg.gain.value = .42; mg.connect(haupt); sg = ac.createGain(); sg.gain.value = .9; sg.connect(haupt);
  puffer.schwung = rausch(.24, t => [Math.sin(Math.PI * t) ** 2 * 1.5, .08 + .34 * Math.sin(Math.PI * t)]);
  puffer.schwung2 = rausch(.4, t => [Math.sin(Math.PI * t ** .7) ** 2 * 2.2, .03 + .16 * Math.sin(Math.PI * t)]);
  puffer.knistern = rausch(.35, t => [(Math.random() < .12 ? 2.4 : .15) * (1 - t) ** 1.5, .9]);
  { // tiefer Trommelschlag unter schweren Treffern
    const b = ac.createBuffer(1, ac.sampleRate * .7, ac.sampleRate), a = b.getChannelData(0); let p = 0;
    for (let i = 0; i < a.length; i++) { const t = i / ac.sampleRate; p += 6.283 * (38 + 95 * Math.exp(-t * 16)) / ac.sampleRate; a[i] = Math.sin(p) * Math.exp(-t * 6.5) * .95; }
    puffer.bass = b;
  }
  for (const n of KURZ) roh[n].then(b => b && ac.decodeAudioData(b.slice(0)).then(x => { puffer[n] = x; if (n === 'brandung') schleife(n, .3); })).catch(() => { });
}
export function ton(n, v = 1, r = 1, pan = 0) {
  if (!ac || !an || !puffer[n]) return;
  const t = ac.currentTime; if (zuletzt[n] && t - zuletzt[n] < .028) return; zuletzt[n] = t;
  const s = ac.createBufferSource(); s.buffer = puffer[n]; s.playbackRate.value = r * rnd(.94, 1.06) * (Z.lupe > 0 ? .7 : 1);
  const g = ac.createGain(); g.gain.value = v; s.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -.8, .8); g.connect(p); p.connect(sg); } else g.connect(sg);
  s.start();
}
export const tonEines = (n, z, v, r, p) => ton(n + Math.floor(Math.random() * z), v, r, p);
function schleife(n, v) { const s = ac.createBufferSource(); s.buffer = puffer[n]; s.loop = true; const g = ac.createGain(); g.gain.value = v; s.connect(g); g.connect(sg); s.start(); }
const mus = {}; let laeuft = null;
export function musik(n) {
  if (!ac || laeuft === n) return; laeuft = n; const t = ac.currentTime;
  for (const k in mus) {
    const g = mus[k].g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(k === n ? 1 : 0, t + (k === n ? 1.2 : 2));
    if (k !== n) setTimeout(() => { if (laeuft !== k) mus[k].a.pause(); }, 2200); else if (an) mus[k].a.play().catch(() => { });
  }
  if (n && !mus[n]) {
    const a = new Audio('ton/m_' + n + '.mp3'); a.loop = true; const s = ac.createMediaElementSource(a), g = ac.createGain();
    g.gain.value = 0; s.connect(g); g.connect(mg); g.gain.linearRampToValueAtTime(1, t + 1.5); mus[n] = { a, g }; if (an) a.play().catch(() => { });
  }
}
export const tonAn = () => an;
export function tonSchalter() {
  an = !an; try { localStorage.setItem('kazen_ton', an ? '1' : '0'); } catch { }
  if (haupt) haupt.gain.value = an ? 1 : 0;
  for (const k in mus) { if (!an) mus[k].a.pause(); else if (k === laeuft) mus[k].a.play().catch(() => { }); }
  return an;
}
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) { ac.suspend(); for (const k in mus) mus[k].a.pause(); }
  else { ac.resume(); if (an && laeuft && mus[laeuft]) mus[laeuft].a.play().catch(() => { }); }
});
