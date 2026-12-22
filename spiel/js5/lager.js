// Lager: Splitter bleiben erhalten und werden bei Mira, Gen und am Windfaenger ausgegeben
import { $ } from './basis.js';
import { ton } from './ton.js';
const D = { s: 0, st: {}, ryu: 0 }; try { Object.assign(D, JSON.parse(localStorage.getItem('kazen_lager') || '{}')); } catch { }
const sichern = () => { try { localStorage.setItem('kazen_lager', JSON.stringify(D)); } catch { } };
export const lagerDaten = D;
export const SCHIFF = ['Kiel', 'Rumpf', 'Deck', 'Mast', 'Takelage', 'Segel von Hōrai'];
const schiffVorteil = ['+10 Leben', 'Start mit einer Gabe', '+4 % Tempo', '+10 % Splitter', 'Start mit zwei Gaben', 'Einmal wieder aufstehen'];
// p: Grundpreis, f: Preisfaktor je Stufe
export const WAREN = {
  mira: [
    { id: 'handschuh', z: '拳', n: 'Handschuh', t: s => `+6 % Schaden${s ? ', jetzt +' + s * 6 + ' %' : ''}`, max: 6, p: 40, f: 1.55 },
    { id: 'weste', z: '守', n: 'Lederweste', t: s => `+10 Leben${s ? ', jetzt +' + s * 10 : ''}`, max: 6, p: 35, f: 1.55 },
    { id: 'kugeln', z: '雷', n: 'Blitzkugeln', t: () => 'Mira wirft 30 % öfter', max: 3, p: 60, f: 1.8 },
  ],
  gen: [
    { id: 'konter', z: '返', n: 'Konter', t: () => 'Nach einem Windschritt trifft dein nächster Schlag dreifach', max: 1, p: 90, f: 1 },
    { id: 'wirbel', z: '旋', n: 'Wirbelsturm', t: () => 'Neuer Schlag: direkt aus der Rolle „Schlag“', max: 1, p: 140, f: 1 },
    { id: 'hagel', z: '岩', n: 'Steindornen', t: () => 'Neuer Schlag: nach dem Erdspalter noch einmal „Schwer“', max: 1, p: 200, f: 1 },
    { id: 'ruhe', z: '静', n: 'Innere Ruhe', t: () => 'Zwischen den Wellen weicht mehr Stein aus Kai', max: 3, p: 70, f: 1.7 },
  ],
  ryu: [
    { id: 'pakt', z: '影', n: 'Kagemori-Pakt', t: () => 'Ryu kämpft von Welle 1 an mit', max: 1, p: 500, f: 1 },
    { id: 'klinge', z: '刃', n: 'Schattenklinge', t: () => 'Ryu schlägt öfter und härter zu', max: 3, p: 180, f: 1.6 },
  ],
};
const stufe = id => D.st[id] || 0; const preis = w => Math.round(w.p * w.f ** stufe(w.id) / 5) * 5; const schiffPreis = () => [80, 150, 240, 360, 520, 750][stufe('schiff')];
export const schiffStufe = () => stufe('schiff');
export const startGaben = () => stufe('schiff') >= 5 ? 2 : stufe('schiff') >= 2 ? 1 : 0;
export const mitRyu = () => D.ryu && stufe('pakt') > 0;
export function verdient(n) { if (n > 0) { D.s += Math.round(n * (stufe('schiff') >= 4 ? 1.1 : 1)); sichern(); } }
export function ryuBesiegt() { if (!D.ryu) { D.ryu = 1; sichern(); return true; } return false; }
export function anwenden(K) {
  const s = stufe, sch = s('schiff'); K.schaden += s('handschuh') * .06; K.maxhp += s('weste') * 10 + (sch >= 1 ? 10 : 0); K.mira += s('kugeln') * .3; K.tempo += sch >= 3 ? .04 : 0; K.atem += sch >= 6 ? 1 : 0;
  K.konter = s('konter'); K.wirbel = s('wirbel'); K.hagel = s('hagel'); K.ruhe = s('ruhe'); K.ryu = s('klinge');
}
export function zeigeLager(nachKauf) {
  const w = $('lagerliste'); $('lagergeld').textContent = D.s; w.innerHTML = '';
  const spalte = (n, u) => { const d = document.createElement('section'); d.innerHTML = '<h4></h4><p></p>'; d.children[0].textContent = n; d.children[1].textContent = u; w.appendChild(d); return d; };
  const ware = (sp, z, n, t, st, max, pr, kauf) => { const b = document.createElement('button'), voll = st >= max; b.className = 'ware' + (voll ? ' voll' : D.s < pr ? ' arm' : ''); b.innerHTML = '<i></i><b></b><span></span><u></u><em></em>'; b.children[0].textContent = z; b.children[1].textContent = n; b.children[2].textContent = t; b.children[3].textContent = max > 1 ? '●'.repeat(st) + '○'.repeat(max - st) : ''; b.children[4].textContent = voll ? 'Fertig' : pr; b.disabled = voll; b.onclick = () => { if (D.s < pr) { b.classList.remove('nein'); void b.offsetWidth; b.classList.add('nein'); ton('stoff', .4, .7); return; } D.s -= pr; kauf(); sichern(); ton('glocke', .5, 1.2); ton('splitter', .5); zeigeLager(nachKauf); nachKauf?.(); }; sp.appendChild(b); };
  const liste = (sp, l) => { for (const q of l) ware(sp, q.z, q.n, q.t(stufe(q.id)), stufe(q.id), q.max, preis(q), () => { D.st[q.id] = stufe(q.id) + 1; }); };
  const s = stufe('schiff'), sf = spalte('Der Windfänger', s >= 6 ? 'Er ist seetüchtig. Bald stechen wir in See.' : s ? `Schon gebaut: ${SCHIFF.slice(0, s).join(', ')}` : 'Noch ein Haufen nasses Holz. Bau ihn Stück für Stück.'); if (s < 6) ware(sf, '船', SCHIFF[s], schiffVorteil[s], s, 6, schiffPreis(), () => { D.st.schiff = s + 1; });
  liste(spalte('Mira', 'Ich hab da was gebastelt. Ist fast sicher.'), WAREN.mira); liste(spalte('Gen', 'Setz dich, Junge. Und hör ausnahmsweise zu.'), WAREN.gen);
  if (D.ryu) liste(spalte('Ryu', 'Ich schulde dir ein Leben.'), WAREN.ryu); else spalte('???', 'Ein Jäger beobachtet dich vom Kliff. In Welle 10 wird er kommen.');
}
