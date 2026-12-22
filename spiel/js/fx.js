// Effekte: ein Zeichenaufruf fuer alle Teilchen, einer fuer alle Blitze, Schweife an Faeusten und Fuessen, Truemmer
import { THREE, V3, U, Z, rnd, clamp } from './basis.js';
import { scene, camera } from './bild.js';
export const B = { flamme: 0, flamme2: 1, funke: 2, bogen: 3, kreis: 4, stern: 5, rauch: 6, magie: 7, wirbel: 8, dreck: 9, glanz: 10, ring: 11, strich: 12, bluete: 13, riss: 14, fuss: 15 };
const atlas = new THREE.TextureLoader().load('assets/atlas.webp'); atlas.colorSpace = THREE.NoColorSpace; atlas.anisotropy = 4;
const MAX = Z.handy ? 700 : 1400;
function viereck() { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }
class Teilchen {
  constructor(max, ordnung) {
    this.max = max; this.n = 0; this.l = [];
    const g = viereck(), a = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; };
    this.p = a('iP', 3); this.f = a('iF', 4); this.c = a('iC', 4); this.a = a('iA', 4); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: atlas } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec3 iP; attribute vec4 iF; attribute vec4 iC; attribute vec4 iA; varying vec2 vU; varying vec4 vC; varying float vAdd;
      void main(){ // iF: Groesse, Drehung, Bild, Art(0 Kamera, 1 flach, 2 gestreckt) ; iA: Achse/Laenge, Zusatz
        float s=sin(iF.y), c=cos(iF.y); vec2 q=position.xy; vec4 mv;
        if(iF.w>1.5){ vec3 ac=mat3(viewMatrix)*iA.xyz; vec4 o=viewMatrix*vec4(iP,1.); vec3 ax=ac; float L=length(ax.xy)+1e-4; vec2 d=ax.xy/L; vec2 n=vec2(-d.y,d.x); o.xyz+=ac*q.x+vec3(n*q.y*iF.x,0.); mv=o; }
        else { vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*iF.x;
          if(iF.w>.5) mv=viewMatrix*vec4(iP+vec3(r.x,0.,-r.y),1.); else { mv=viewMatrix*vec4(iP,1.); mv.xy+=r; mv.xyz*=1.-min(.4,iF.x*.6/max(1.,-mv.z)); } }
        float b=iF.z; vU=(vec2(mod(b,4.),3.-floor(b/4.))+vec2(position.x+.5,position.y+.5)*.97+.015)/4.; vC=iC; vAdd=iA.w; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 vU; varying vec4 vC; varying float vAdd; void main(){ float a=texture2D(t,vU).r*vC.a; if(a<.004) discard; gl_FragColor=vec4(vC.rgb*a,a*(1.-vAdd)); }`,
    });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = ordnung; scene.add(this.m);
  }
  neu(o) { if (this.l.length >= this.max) this.l.shift(); this.l.push(o); }
  update(dt) {
    const l = this.l; let j = 0;
    for (let i = 0; i < l.length; i++) {
      const o = l[i]; o.t += dt; if (o.t >= o.max) continue; if (o.t < 0) { l[j++] = o; continue; }
      if (o.g) o.vy -= o.g * dt; if (o.w) { const k = Math.exp(-o.w * dt); o.vx *= k; o.vy *= k; o.vz *= k; }
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rot += o.spin * dt; if (o.g && o.y < .04) { o.y = .04; o.vy *= -.3; o.vx *= .6; o.vz *= .6; }
      l[j++] = o;
    }
    l.length = j; let n = 0; const P = this.p.array, F = this.f.array, C = this.c.array, A = this.a.array;
    for (let i = 0; i < j; i++) {
      const o = l[i]; if (o.t < 0) continue; const k = o.t / o.max, e = 1 - (1 - k) * (1 - k), s = o.s0 + (o.s1 - o.s0) * e, al = o.op * (o.ein ? Math.min(1, k / o.ein) : 1) * (1 - k ** o.aus), a = n * 3, b = n * 4;
      P[a] = o.x; P[a + 1] = o.y; P[a + 2] = o.z; F[b] = s; F[b + 1] = o.rot; F[b + 2] = o.b; F[b + 3] = o.art;
      C[b] = o.r; C[b + 1] = o.gr; C[b + 2] = o.bl; C[b + 3] = al;
      if (o.art === 2) { A[b] = o.vx * o.lang; A[b + 1] = o.vy * o.lang; A[b + 2] = o.vz * o.lang; }
      A[b + 3] = o.add; n++;
    }
    const g = this.m.geometry; g.instanceCount = n; this.m.visible = n > 0;
    for (const [at, s] of [[this.p, 3], [this.f, 4], [this.c, 4], [this.a, 4]]) { at.clearUpdateRanges(); at.addUpdateRange(0, n * s); at.needsUpdate = true; }
  }
}
const oben = new Teilchen(MAX, 6), boden = new Teilchen(Z.handy ? 120 : 220, 1);
const FA = new Map(); const farbe = h => { let c = FA.get(h); if (!c) { c = new THREE.Color(h); FA.set(h, c); } return c; };
// b: Bild, o: {col, hell, add(0..1), v, g, w, life, s0, s1, op, rot, spin, art, lang, ein, aus, warte}
export function fx(b, x, y, z, o = {}) {
  const c = farbe(o.col ?? 0xffffff), h = o.hell ?? 1, v = o.v;
  (o.boden ? boden : oben).neu({ b, x, y, z, vx: v ? v[0] : 0, vy: v ? v[1] : 0, vz: v ? v[2] : 0, g: o.g ?? 0, w: o.w ?? 0, t: -(o.warte ?? 0), max: o.life ?? .4, s0: o.s0 ?? 1, s1: o.s1 ?? o.s0 ?? 1, op: o.op ?? 1, rot: o.rot ?? 0, spin: o.spin ?? 0, r: c.r * h, gr: c.g * h, bl: c.b * h, add: o.add ?? 1, art: o.art ?? (o.boden ? 1 : 0), lang: o.lang ?? .05, ein: o.ein ?? 0, aus: o.aus ?? 2 });
}
export function funken(p, n, col = 0xffc890, kraft = 1, dir = null) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), s = rnd(2, 8) * kraft; fx(B.strich, p.x, p.y, p.z, { col, hell: 3, art: 2, lang: rnd(.05, .09), v: [Math.cos(a) * s + (dir ? dir.x * 5 : 0), rnd(1, 7) * kraft, Math.sin(a) * s + (dir ? dir.z * 5 : 0)], g: 16, w: 1.5, life: rnd(.2, .5), s0: .16, s1: .03 }); }
}
export function staub(x, z, n, s = 1, y = .2) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.283); fx(B.rauch, x + Math.cos(a) * .25 * s, y, z + Math.sin(a) * .25 * s, { col: staubFarbe, add: 0, op: rnd(.25, .5), v: [Math.cos(a) * rnd(.4, 1.8) * s, rnd(.3, 1.1) * s, Math.sin(a) * rnd(.4, 1.8) * s], w: 2.6, life: rnd(.5, 1), s0: .5 * s, s1: rnd(1.2, 2) * s, rot: rnd(0, 6), spin: rnd(-1, 1), aus: 1.2 }); }
}
let staubFarbe = 0xb59a78; export function setzeStaub(h) { staubFarbe = h; }
export function sandspritzer(x, z, n, s = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(1.5, 4.5) * s; fx(B.dreck, x, .15, z, { col: staubFarbe, add: 0, op: .9, v: [Math.cos(a) * v, rnd(2, 6) * s, Math.sin(a) * v], g: 15, life: rnd(.35, .7), s0: rnd(.3, .7) * s, s1: rnd(.5, 1) * s, rot: rnd(0, 6), spin: rnd(-4, 4) }); } }
export function druckwelle(x, z, r, col = 0x9fd4ff, h = 2) {
  fx(B.ring, x, .07, z, { boden: 1, col, hell: h, s0: .6, s1: r * 2.2, life: .42 }); fx(B.ring, x, .08, z, { boden: 1, col, hell: 1.2, op: .5, s0: .3, s1: r * 1.6, life: .3 });
  fx(B.glanz, x, .4, z, { col, hell: h * .5, s0: r * .5, s1: r * 1.4, life: .18, op: .6 });
  const n = Math.round(6 + r * 2.2); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(-.15, .15), v = r * rnd(2.2, 3.2); fx(B.rauch, x + Math.cos(a) * r * .25, .25, z + Math.sin(a) * r * .25, { col: staubFarbe, add: 0, op: .55, v: [Math.cos(a) * v, rnd(.3, 1.3), Math.sin(a) * v], w: 3.4, life: rnd(.5, .9), s0: .6, s1: rnd(1.4, 2.4), rot: rnd(0, 6), spin: rnd(-1, 1), aus: 1.2 }); }
  sandspritzer(x, z, Math.round(4 + r * 1.5), .7 + r * .1);
}
export function krater(x, z, r, col = 0, life = 7) {
  fx(B.glanz, x, .03, z, { boden: 1, add: 0, col: 0x120c08, op: .55, s0: r * 2, s1: r * 2, life, aus: 6 });
  const rot = rnd(0, 6); fx(B.riss, x, .035, z, { boden: 1, add: 0, col: 0x0a0605, op: .95, s0: r * 2.2, s1: r * 2.4, life, rot, aus: 6 });
  if (col) fx(B.riss, x, .04, z, { boden: 1, col, hell: 3, s0: r * 2.1, s1: r * 2.3, life: 1.3, rot });
}
// Blitze: schwarzer Kern mit gluehendem Rand
const BM = 5200, bp = new Float32Array(BM * 3), bu = new Float32Array(BM * 3), bg = new THREE.BufferGeometry();
bg.setAttribute('position', new THREE.BufferAttribute(bp, 3).setUsage(THREE.DynamicDrawUsage)); bg.setAttribute('b', new THREE.BufferAttribute(bu, 3).setUsage(THREE.DynamicDrawUsage));
{ const ix = []; for (let i = 0; i < BM / 2 - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } bg.setIndex(ix); }
export const blitzFarbe = { value: new THREE.Color(0x3f92ff) };
const bm = new THREE.Mesh(bg, new THREE.ShaderMaterial({
  uniforms: { col: blitzFarbe }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: 'attribute vec3 b; varying vec3 v; void main(){ v=b; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 v; uniform vec3 col; void main(){ float d=min(abs(v.x),1.), a=clamp(v.y,0.,1.); float kern=1.-smoothstep(.42,.52,d); float rand=smoothstep(.36,.5,d)*(1.-smoothstep(.5,1.,d)); rand*=rand; vec3 c=(col*2.+vec3(.04))*rand*a; float al=max(kern,rand*.5)*a; if(v.z>.5){ c=(col*1.6+vec3(1.))*(1.-d)*(1.-d)*a; al=0.; } gl_FragColor=vec4(c*(1.-kern*step(v.z,.5)),al); }`,
})); bm.frustumCulled = false; bm.renderOrder = 7; scene.add(bm);
const blitze = [], q1 = V3(), q2 = V3(), q3 = V3();
export function blitz(a, b, o = {}) {
  if (blitze.length > 60) return; const j = o.j ?? .35, n = (o.n ?? 9) > 7 ? 16 : 8, pts = Array(n + 1); pts[0] = V3().copy(a); pts[n] = V3().copy(b); let jj = Math.min(j * 1.6, .2 * a.distanceTo(b) + .05);
  for (let s = n; s > 1; s >>= 1, jj *= .58) for (let i = s / 2; i < n; i += s) { const p = pts[i] = V3().addVectors(pts[i - s / 2], pts[i + s / 2]).multiplyScalar(.5); p.x += rnd(-jj, jj); p.y += rnd(-jj, jj); p.z += rnd(-jj, jj); }
  blitze.push({ pts, w: o.w ?? .16, t: 0, max: o.life ?? .14, j, hell: o.hell ? 1 : 0 });
  if (o.ast) for (let k = 0; k < o.ast; k++) { const s = pts[1 + Math.floor(Math.random() * (n - 1))], L = o.astL ?? 1.2; blitz(s, V3(s.x + rnd(-1, 1) * L, s.y + rnd(-.7, .5) * L, s.z + rnd(-1, 1) * L), { n: 4, j: j * .6, w: (o.w ?? .16) * .6, life: o.life, hell: o.hell }); }
}
function blitzUpdate(dt) {
  let n = 0;
  for (let i = blitze.length - 1; i >= 0; i--) {
    const b = blitze[i]; b.t += dt; if (b.t >= b.max) { blitze.splice(i, 1); continue; }
    const al = (1 - (b.t / b.max) ** 3) * (Math.random() < .12 ? .35 : 1), m = b.pts.length; if (n + m * 2 + 4 > BM) continue;
    for (let k = 1; k < m - 1; k++) { const p = b.pts[k], jj = b.j * .07; p.x += rnd(-jj, jj); p.y += rnd(-jj, jj); p.z += rnd(-jj, jj); }
    for (let k = 0; k < m; k++) {
      const p = b.pts[k]; q1.subVectors(b.pts[Math.min(k + 1, m - 1)], b.pts[Math.max(k - 1, 0)]); q2.subVectors(camera.position, p); q3.crossVectors(q1, q2).normalize();
      const w = b.w * (k === 0 || k === m - 1 ? .2 : 1), wie = (k === 0 || k === m - 1) ? 2 : 1;
      if (k === 0 && n) { for (let r = 0; r < 2; r++) { const c = n * 3; bp[c] = r ? p.x + q3.x * w : bp[c - 3]; bp[c + 1] = r ? p.y + q3.y * w : bp[c - 2]; bp[c + 2] = r ? p.z + q3.z * w : bp[c - 1]; bu[c] = 1; bu[c + 1] = 0; bu[c + 2] = b.hell; n++; } }
      for (const s of [1, -1]) { const c = n * 3; bp[c] = p.x + q3.x * w * s; bp[c + 1] = p.y + q3.y * w * s; bp[c + 2] = p.z + q3.z * w * s; bu[c] = s; bu[c + 1] = al; bu[c + 2] = b.hell; n++; }
    }
  }
  bg.setDrawRange(0, Math.max(0, (n / 2 - 1) * 6)); bm.visible = n > 2;
  if (n) for (const a of ['position', 'b']) { const t = bg.attributes[a]; t.clearUpdateRanges(); t.addUpdateRange(0, n * 3); t.needsUpdate = true; }
}
// Schweif hinter Faust oder Fuss
export class Schweif {
  constructor(col = 0x9fd8ff) {
    this.N = 14; this.S = 4; const n = (this.N * this.S + 1) * 2; this.pos = new Float32Array(n * 3); this.d = new Float32Array(n * 2); this.pts = []; this.staerke = 0; this.an = 0; this.breit = 1;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('d', new THREE.BufferAttribute(this.d, 2).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < n / 2 - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(ix);
    this.u = { col: { value: new THREE.Color(col) }, k: { value: 1 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec2 d; varying vec2 v; void main(){ v=d; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 col; uniform float k; void main(){ float x=clamp(v.x,0.,1.), q=max(0.,1.-abs(v.y*2.-1.)); float s=.6+.4*sin(v.y*38.+x*5.); float a=pow(x,1.6)*smoothstep(0.,.35,q)*s*k; gl_FragColor=vec4((col*1.5+vec3(.35)*x*x*x*x)*a,a*.3); }' }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  update(a, b, dt) {
    this.staerke += ((this.an > 0 ? 1 : 0) - this.staerke) * (1 - Math.exp(-(this.an > 0 ? 40 : 11) * dt)); this.an -= dt;
    this.pts.unshift([a.x, a.y, a.z, b.x, b.y, b.z]); if (this.pts.length > this.N + 1) this.pts.length = this.N + 1;
    this.m.visible = this.staerke > .02 && this.pts.length > 3; if (!this.m.visible) return;
    const p = this.pts, L = p.length - 1; let n = 0; const cr = (i, k, f) => { const p0 = p[Math.max(0, i - 1)][k], p1 = p[i][k], p2 = p[Math.min(L, i + 1)][k], p3 = p[Math.min(L, i + 2)][k]; return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); };
    for (let i = 0; i < L; i++) for (let s = 0; s < this.S; s++) {
      const f = s / this.S, al = 1 - (i + f) / L; for (let r = 0; r < 2; r++) { const o = r * 3; this.pos[n * 3] = cr(i, o, f); this.pos[n * 3 + 1] = cr(i, o + 1, f); this.pos[n * 3 + 2] = cr(i, o + 2, f); this.d[n * 2] = al; this.d[n * 2 + 1] = r; n++; }
    }
    this.u.k.value = this.staerke * this.breit; this.g.setDrawRange(0, Math.max(0, (n / 2 - 1) * 6)); this.g.attributes.position.needsUpdate = true; this.g.attributes.d.needsUpdate = true;
  }
}
// Steintruemmer und Splitter mit echter Flugbahn
const TN = Z.handy ? 90 : 170, tg = new THREE.IcosahedronGeometry(1, 0); { const p = tg.attributes.position; const h = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!h.has(k)) h.set(k, rnd(.6, 1.25)); const s = h.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .7, p.getZ(i) * s); } tg.computeVertexNormals(); }
const tm = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ color: 0x6d6f74, flatShading: true }), TN); tm.frustumCulled = false; tm.castShadow = !Z.handy; tm.count = TN; scene.add(tm);
const tr = Array.from({ length: TN }, () => ({ t: 9, max: 0, p: V3(0, -9, 0), v: V3(), r: new THREE.Euler(), w: V3(), s: 0 })); let ti = 0; const dm = new THREE.Object3D();
export function truemmer(x, y, z, n, kraft = 1, gr = .12) { for (let i = 0; i < n; i++) { const t = tr[ti = (ti + 1) % TN], a = rnd(0, 6.283), v = rnd(1.5, 6) * kraft; t.t = 0; t.max = rnd(1.4, 2.6); t.p.set(x + rnd(-.3, .3), y + rnd(-.2, .3), z + rnd(-.3, .3)); t.v.set(Math.cos(a) * v, rnd(2.5, 7.5) * kraft, Math.sin(a) * v); t.w.set(rnd(-12, 12), rnd(-12, 12), rnd(-12, 12)); t.s = gr * rnd(.5, 1.7); } }
function truemmerUpdate(dt) {
  for (let i = 0; i < TN; i++) {
    const t = tr[i]; if (t.t < t.max) { t.t += dt; t.v.y -= 20 * dt; t.p.addScaledVector(t.v, dt); if (t.p.y < t.s * .5) { t.p.y = t.s * .5; t.v.y *= -.32; t.v.x *= .62; t.v.z *= .62; t.w.multiplyScalar(.55); } t.r.x += t.w.x * dt; t.r.y += t.w.y * dt; t.r.z += t.w.z * dt; }
    dm.position.copy(t.p); dm.rotation.copy(t.r); dm.scale.setScalar(t.t < t.max ? t.s * Math.min(1, (t.max - t.t) * 3) : 0); dm.updateMatrix(); tm.setMatrixAt(i, dm.matrix);
  }
  tm.instanceMatrix.needsUpdate = true;
}
export function fxUpdate(dt) { oben.update(dt); boden.update(dt); blitzUpdate(dt); truemmerUpdate(dt); }
export const fxZahl = () => [oben.l.length, boden.l.length, blitze.length];
