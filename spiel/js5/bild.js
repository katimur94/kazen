// Bildausgabe: HDR, Leuchten, Farbstimmung und automatische Anpassung an das Geraet
import { THREE, Z, clamp, damp } from './basis.js';
export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(40, 1, .3, 260);
const gl = renderer.getContext();
const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
export const Q = { stufe: 1, skala: 1, leuchten: true, fest: false, ms: 16 };
const wunsch = new URLSearchParams(location.search).get('q');
Q.stufe = wunsch !== null ? +wunsch : Z.handy ? 1 : 2; Q.fest = wunsch !== null;

const quad = new THREE.Mesh(new THREE.BufferGeometry(), null); quad.frustumCulled = false;
quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const vs = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';
const pass = (fs, un, bl = THREE.NoBlending) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: un, depthTest: false, depthWrite: false, blending: bl, toneMapped: false });
const hell = pass(`uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.); vec3 s=min(texture2D(t,vUv+o*px).rgb,vec3(12.)); float l=max(s.r,max(s.g,s.b)); c+=s*max(l-.95,0.)/max(l,1e-3)/(1.+l*.12); } gl_FragColor=vec4(c*.25,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
const runter = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv-vec2(px.x,-px.y)).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
const hoch = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv-vec2(px.x,-px.y)).rgb)*2.; c+=texture2D(t,vUv+vec2(px.x*2.,0.)).rgb+texture2D(t,vUv-vec2(px.x*2.,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y*2.)).rgb+texture2D(t,vUv-vec2(0.,px.y*2.)).rgb; gl_FragColor=vec4(c/12.*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, THREE.AdditiveBlending);
export const ende = pass(`uniform sampler2D t, b; uniform float uB, uZug, uBlitz, uWeh, uZeit, uKaze; uniform vec3 uTon; uniform vec2 uSeite;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 d=vUv-.5;  vec3 c;
  if(uZug>.004){ c=vec3(0.); float j=h(gl_FragCoord.xy*.37+uZeit); for(int i=0;i<9;i++){ c+=texture2D(t,vUv-d*uZug*(float(i)+j)/9.).rgb; } c/=9.; } else c=texture2D(t,vUv).rgb;
  c+=texture2D(b,vUv).rgb*uB;
  c*=uTon; float r=dot(d*uSeite,d*uSeite);
  c*=1.-r*1.05; c=aces(c*.92);
  float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.08);
  c=mix(c,vec3(1.),uBlitz*.35);
  c=mix(c,vec3(.62,.05,.03),uWeh*smoothstep(.1,.42,r));
  c+=vec3(.05,.2,.5)*uKaze*smoothstep(.14,.4,r);
  c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h(vUv*913.+fract(uZeit))-.5)*.012;
  gl_FragColor=vec4(c,1.); }`, { t: { value: null }, b: { value: null }, uB: { value: .85 }, uZug: { value: 0 }, uBlitz: { value: 0 }, uWeh: { value: 0 }, uKaze: { value: 0 }, uZeit: { value: 0 }, uTon: { value: new THREE.Color(1, 1, 1) }, uSeite: { value: new THREE.Vector2(1, 1) } });
let rt = null, kette = [], schattenLicht = null;
export function schattenVon(l) { schattenLicht = l; stufeSetzen(); }
function stufeSetzen() {
  if (schattenLicht) {
    const s = [512, 1024, 2048][Q.stufe]; if (schattenLicht.shadow.mapSize.x !== s) { schattenLicht.shadow.mapSize.set(s, s); schattenLicht.shadow.map?.dispose(); schattenLicht.shadow.map = null; }
  }
  Q.leuchten = Q.stufe > 0; groesse();
}
export function groesse() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, [1, 1.5, 1.75][Q.stufe]) * Q.skala;
  renderer.setPixelRatio(dpr); renderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const W = Math.max(2, Math.floor(w * dpr)), H = Math.max(2, Math.floor(h * dpr)), typ = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  rt?.dispose(); kette.forEach(k => k.dispose()); kette = [];
  rt = new THREE.WebGLRenderTarget(W, H, { type: typ, samples: Q.stufe === 2 ? 4 : Q.stufe === 1 ? 2 : 0 });
  let a = W, b = H; for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); if (i) kette.push(new THREE.WebGLRenderTarget(a, b, { type: typ, depthBuffer: false })); }
  ende.uniforms.uSeite.value.set(Math.min(1.25, camera.aspect ** .3), Math.min(1.25, camera.aspect ** -.3));
}
addEventListener('resize', groesse);
const schirm = (m, ziel) => { quad.material = m; renderer.setRenderTarget(ziel); renderer.render(qs, qc); };
export function zeichne() {
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
  if (Q.leuchten) {
    hell.uniforms.t.value = rt.texture; hell.uniforms.px.value.set(1 / rt.width, 1 / rt.height); schirm(hell, kette[0]);
    for (let i = 1; i < kette.length; i++) { runter.uniforms.t.value = kette[i - 1].texture; runter.uniforms.px.value.set(.75 / kette[i].width, .75 / kette[i].height); schirm(runter, kette[i]); }
    for (let i = kette.length - 1; i > 0; i--) { hoch.uniforms.t.value = kette[i].texture; hoch.uniforms.px.value.set(.5 / kette[i].width, .5 / kette[i].height); hoch.uniforms.k.value = .9; schirm(hoch, kette[i - 1]); }
    ende.uniforms.b.value = kette[0].texture; ende.uniforms.uB.value = .55;
  } else ende.uniforms.uB.value = 0;
  ende.uniforms.t.value = rt.texture; schirm(ende, null);
  renderer.autoClear = true; renderer.shadowMap.autoUpdate = true;
}
// Bildrate beobachten und Aufloesung nachregeln
let sum = 0, n = 0, schlecht = 0, gut = 0;
export function messe(ms) {
  if (ms > 250) return; Q.ms = damp(Q.ms, ms, 2, ms / 1000);
  if (Q.fest) return; sum += ms; n++;
  if (sum < 900) return;
  const m = sum / n; sum = n = 0;
  if (m > 21) { schlecht++; gut = 0; } else if (m < 17.6) { gut++; schlecht = 0; } else schlecht = 0;
  if (schlecht >= 2) { schlecht = 0; if (Q.skala > .72) { Q.skala = clamp(Q.skala - .14, .6, 1); groesse(); } else if (Q.stufe > 0) { Q.stufe--; Q.skala = 1; stufeSetzen(); } }
}
groesse();
