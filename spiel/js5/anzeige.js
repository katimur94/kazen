// Anzeige: Leben, Kaze, Zahlen, Sprueche, Untertitel
import { V3, $, rnd, clamp } from './basis.js';
import { camera } from './bild.js';
const N = 26, pool = [], v = V3(); let zi = 0;
for (let i = 0; i < N; i++) { const el = document.createElement('div'); $('zahlen').appendChild(el); pool.push({ el, t: 9, p: V3(), vx: 0, kl: '' }); }
export function zahl(p, txt, kl = '') { const z = pool[zi = (zi + 1) % N]; z.t = 0; z.p.copy(p); z.p.x += rnd(-.35, .35); z.vx = rnd(-.8, .8); z.el.textContent = txt; if (z.kl !== kl) { z.kl = kl; z.el.className = kl; } z.el.style.display = 'block'; }
let breit = innerWidth, hoch = innerHeight; addEventListener('resize', () => { breit = innerWidth; hoch = innerHeight; });
function zahlenUpdate(dt) {
  const w = breit, h = hoch;
  for (const z of pool) { if (z.t > .85) continue; z.t += dt; if (z.t > .85) { z.el.style.display = 'none'; continue; } const k = z.t / .85; z.p.y += dt * 2.2 * (1 - k); z.p.x += z.vx * dt; v.copy(z.p).project(camera); const s = k < .12 ? 1.7 - k / .12 * .7 : 1; z.el.style.transform = `translate3d(${((v.x * .5 + .5) * w).toFixed(1)}px,${((-v.y * .5 + .5) * h).toFixed(1)}px,0) translate(-50%,-50%) scale(${s.toFixed(2)})`; z.el.style.opacity = k > .6 ? ((1 - k) / .4).toFixed(2) : 1; }
}
const sp = $('spruch'); let spT = 0; export function spruch(t, wichtig) { sp.textContent = t; sp.classList.remove('zeig'); void sp.offsetWidth; sp.classList.add('zeig'); sp.classList.toggle('gold', !!wichtig); spT = 1; }
const bn = $('banner'); let bT = 0; export function banner(t, u = '') { bn.firstElementChild.textContent = t; bn.lastElementChild.textContent = u; bn.classList.remove('zeig'); void bn.offsetWidth; bn.classList.add('zeig'); bT = 2.8; }
const re = $('rede'); let rT = 0; export function rede(wer, t, d = 4) { re.innerHTML = ''; const b = document.createElement('b'); b.textContent = wer; b.className = wer.toLowerCase(); re.append(b, t); re.classList.add('zeig'); rT = d; }
const alt = {}; const setz = (k, w, f) => { if (alt[k] !== w) { alt[k] = w; f(w); } };
export function anzeigeUpdate(dt, P, K, S, stufe) {
  zahlenUpdate(dt); if (rT > 0) { rT -= dt; if (rT <= 0) re.classList.remove('zeig'); } if (bT > 0) { bT -= dt; if (bT <= 0) bn.classList.remove('zeig'); }
  setz('hp', (P.hp / K.maxhp).toFixed(3), w => { $('hp').style.transform = `scaleX(${w})`; $('hp2').style.transform = `scaleX(${w})`; document.body.classList.toggle('knapp', w < .28 && w > 0); });
  setz('en', (P.en / 100).toFixed(2), w => { $('en').style.transform = `scaleX(${w})`; }); setz('voll', P.en >= 100 || P.modus > 0, w => $('hud').classList.toggle('voll', w)); setz('farbe', stufe, w => document.body.style.setProperty('--kaze', w));
  setz('welle', S.welle, w => { $('welle').textContent = w; }); setz('spl', S.splitter, w => { $('splitter').textContent = w; });
  setz('combo', P.combo, w => { const c = $('combo'); c.classList.toggle('an', w >= 3); if (w >= 3) { $('cz').textContent = w; $('cz').classList.remove('hopp'); void $('cz').offsetWidth; $('cz').classList.add('hopp'); } });
  setz('boss', !!S.boss, w => $('boss').classList.toggle('an', w)); setz('bn', S.boss?.name ?? '', w => { if (w) $('bname').textContent = w; }); setz('deck', S.boss?.deckung !== undefined ? Math.round(S.boss.deckung) : -1, w => { $('bdeck').style.display = w < 0 ? 'none' : 'block'; $('bdeck').firstElementChild.style.transform = `scaleX(${Math.max(0, w) / 100})`; });
  setz('stein', Math.round(P.stein), w => { $('bild').style.setProperty('--stein', w / 100); $('steinzahl').textContent = w >= 5 ? 'Stein ' + w + ' %' : ''; $('steinzahl').classList.toggle('viel', w >= 70); }); if (S.boss) setz('bhp', clamp(S.boss.hp / S.boss.maxhp, 0, 1).toFixed(3), w => { $('bhp').style.transform = `scaleX(${w})`; $('bhp2').style.transform = `scaleX(${w})`; });
  const sk = (id, cd, max, an) => { setz(id, cd > 0 ? Math.ceil(cd / max * 60) : 0, w => { $(id).style.setProperty('--cd', w / 60); $(id).classList.toggle('cd', w > 0); }); setz(id + 'a', an, w => $(id).classList.toggle('an', w)); };
  sk('s1', P.cd1, K.faustCd, false); sk('s2', P.cd2, K.donnerCd, false); sk('s3', P.modus > 0 ? 0 : 1 - P.en / 100, 1, P.modus > 0 || P.en >= 100);
}
