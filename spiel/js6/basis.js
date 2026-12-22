import * as THREE from 'three';
export { THREE };
export const $ = id => document.getElementById(id);
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const damp = (a, b, l, dt) => b + (a - b) * Math.exp(-l * dt);
export const weich = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const winkelDamp = (a, b, l, dt) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * (1 - Math.exp(-l * dt)); };
export const wahl = a => a[Math.floor(Math.random() * a.length)];
// gemeinsamer Zustand
export const Z = {
  zeit: 0,            // echte Zeit der Welt
  handy: matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 760px)').matches,
  sparsam: matchMedia('(prefers-reduced-motion: reduce)').matches,
  beben: 0, stoss: V3(), stopp: 0, lupe: 0, lupeF: 1, blitz: 0, zoom: 0,
};
export const ARENA = { x: 24, zMin: -13, zMax: 14 };
// Rauschen einmal vorab rechnen: schneller als im Shader und flimmert in der Ferne nicht
const uN = (() => {
  const N = 512, E = 8, P = 64, z = new Float32Array(4096 * 4); for (let i = 0; i < z.length; i++) z[i] = Math.random();
  const w = (x, y, p, o) => { const X = Math.floor(x), Y = Math.floor(y); let fx = x - X, fy = y - Y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const q = (a, b) => z[(((a % p + p) % p) * 73 + ((b % p + p) % p) * 1187 + o * 331) & 16383]; const a = q(X, Y), b = q(X + 1, Y), c = q(X, Y + 1), d = q(X + 1, Y + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  const d = new Uint16Array(N * N * 2), h = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / E, Y = y / E, r = w(X, Y, P, 0) * .5 + w(X + 3.37 + Y * .5, Y - X * .5, P, 5) * .5; let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++) { s += a * w(X * f, Y * f, P * f, 7 + i * 3); a *= .5; f *= 2; } const k = (y * N + x) * 2; d[k] = h(r); d[k + 1] = h(s); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return { value: t };
})();
export const U = {     // gemeinsame Shader-Werte
  uN,
  uZeit: { value: 0 }, uKino: { value: V3(999, 0, 0) }, uKai: { value: V3() }, uRand: { value: new THREE.Color(0xff8a5c) }, uGlut: { value: 1 },
  uLichtR: { value: V3(-.6, .6, -.5).normalize() }, uLicht: { value: new THREE.Color() }, uHimmel: { value: new THREE.Color() }, uHorizont: { value: new THREE.Color() }, uZenit: { value: new THREE.Color() },
  uWasser: { value: new THREE.Color() }, uFlach: { value: new THREE.Color() }, uRegen: { value: 0 }, uMond: { value: new THREE.Color() }, uSterne: { value: 1 },
};
export function beben(s) { Z.beben = Math.min(1, Math.max(Z.beben, s)); }
export function stopp(s) { Z.stopp = Math.max(Z.stopp, s); }
export function zeitlupe(dauer, faktor) { Z.lupe = dauer; Z.lupeF = faktor; }
// ruhiges Rauschen fuer Kamera und Fackeln
export const wackel = t => Math.sin(t * 1.7) * .5 + Math.sin(t * 2.9 + 1.3) * .3 + Math.sin(t * 5.3 + 4.1) * .2;
