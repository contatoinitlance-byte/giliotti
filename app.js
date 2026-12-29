import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import C from "./config.js";

const $ = id => document.getElementById(id);
const mobile = matchMedia("(pointer:coarse)").matches;
const V = C.velocidade, K = C.cores;
$("titulo").textContent = `${C.textoCentral}, ${C.nome}`;
$("dica").textContent = C.dica;
document.title = "Galáxia em Código";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(K.fundo);
const camera = new THREE.PerspectiveCamera(50, 1, .1, 1000);
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 18, maxDistance: 220 });

const galaxy = new THREE.Group(), heart = new THREE.Group();
scene.add(galaxy, heart);
const rnd = (a = 1) => (Math.random() - .5) * a;

// Textura desenhada em canvas
function tex(size, draw) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glow = color => tex(128, (g, s) => {
  const r = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
  r.addColorStop(0, color); r.addColorStop(1, color.slice(0, 7) + "00");
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
function sprite(map, scale, opacity = 1, additive = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, opacity, transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  s.scale.setScalar(scale); s.userData.op = opacity;
  return s;
}

// Nuvem de pontos com brilho suave e cintilação
const uTime = { value: 0 }, clouds = [];
function cloud(n, size, make, parent) {
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const [v, col] = make(i); p.set(v, i * 3); col.toArray(c, i * 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(c, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime, uOp: { value: 1 }, uSize: { value: size * renderer.getPixelRatio() } },
    vertexShader: `uniform float uTime,uSize;attribute vec3 color;varying vec3 vC;
      void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
      float t=.75+.25*sin(uTime*2.+position.x*7.+position.z*3.);vC=color*t;
      gl_PointSize=clamp(uSize*60./-m.z,1.,24.);}`,
    fragmentShader: `uniform float uOp;varying vec3 vC;
      void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC,smoothstep(.5,0.,d)*uOp);}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const pts = new THREE.Points(geo, mat); parent.add(pts); clouds.push(pts);
  return pts;
}

// Braços espirais
const ARMS = 4;
const spiral = (r, arm) => arm * Math.PI * 2 / ARMS + r * .13;
const col = k => new THREE.Color(k);
cloud(mobile ? 14000 : 32000, 2.2, i => {
  const r = 4 + Math.pow(Math.random(), 1.4) * 46, a = spiral(r, i % ARMS) + rnd(1) * Math.abs(rnd(2));
  const c = col(K.rosa).lerp(col(i % 3 ? K.lilas : K.azul), r / 50).lerp(col(K.branco), Math.random() * .5);
  return [[Math.cos(a) * r, rnd(5) * Math.abs(rnd(2)) * (1 - r / 60), Math.sin(a) * r], c.multiplyScalar(r < 12 ? .45 : .9)];
}, galaxy);
// Estrelas distantes
cloud(mobile ? 1500 : 3000, 2.5, () => {
  const v = new THREE.Vector3().randomDirection().multiplyScalar(250 + Math.random() * 200);
  return [v.toArray(), col(K.branco).multiplyScalar(.7)];
}, scene);
// Nebulosas
const nebTex = [K.rosa, K.roxo, K.azul, K.lilas].map(k => glow(k));
for (let i = 0; i < 70; i++) {
  const r = 8 + Math.random() * 36, a = spiral(r, i % ARMS) + rnd(.5);
  const s = sprite(nebTex[i % 4], 9 + Math.random() * 12, i % 4 === 1 ? .22 : .08);
  s.position.set(Math.cos(a) * r, rnd(2), Math.sin(a) * r); galaxy.add(s);
}

// Coração: curva paramétrica
function hp(t, k) {
  return [16 * Math.sin(t) ** 3 * k, (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t) + 2.5) * k];
}
const heartColor = y => col(K.rosa).lerp(col(K.lilas), THREE.MathUtils.clamp(.5 + y / 12, 0, 1)).lerp(col(K.branco), Math.random() * .35);
const HS = .5;
cloud(mobile ? 2200 : 4000, 2.6, () => {          // contorno
  const [x, y] = hp(Math.random() * 6.283, HS);
  return [[x + rnd(.35), y + rnd(.35), rnd(1.4)], heartColor(y)];
}, heart);
cloud(mobile ? 1200 : 2400, 2, () => {            // volume e halo
  const k = Math.random() < .7 ? Math.sqrt(Math.random()) : 1 + Math.random() * .4;
  const [x, y] = hp(Math.random() * 6.283, HS * k);
  return [[x, y, rnd(4 * Math.max(.2, 1.2 - k))], heartColor(y).multiplyScalar(.35)];
}, heart);
const line = new THREE.CatmullRomCurve3([...Array(120)].map((_, i) => new THREE.Vector3(...hp(i / 120 * 6.283, HS), 0)), true);
for (const [radius, opacity] of [[.08, 1], [.35, .18]]) {
  const m = new THREE.Mesh(new THREE.TubeGeometry(line, 240, radius, 8, true),
    new THREE.MeshBasicMaterial({ color: K.rosa, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.userData.op = opacity; heart.add(m);
}
const shade = sprite(glow("#03020Add"), 17, .9, false); shade.renderOrder = 1;
const label = sprite(tex(1024, () => {}), 13, 1, false); label.renderOrder = 2; label.material.depthTest = false;
function drawLabel() {
  label.material.map = tex(1024, g => {
    g.textAlign = "center"; g.fillStyle = "#fff"; g.shadowColor = K.rosa; g.shadowBlur = 24;
    let px = 130; const font = () => g.font = `500 ${px}px "Cormorant Garamond", Georgia, serif`;
    font(); while (g.measureText(C.textoCentral).width > 880) { px -= 4; font(); }
    g.fillText(C.textoCentral, 512, 530);
  });
}
drawLabel(); document.fonts.load('500 100px "Cormorant Garamond"').then(drawLabel);
heart.add(shade, label);

// Planetas com fotos
const planetTex = (img, i) => tex(512, (g, s) => {
  const halo = g.createRadialGradient(256, 256, 170, 256, 256, 256);
  halo.addColorStop(0, K.rosa); halo.addColorStop(1, K.lilas + "00");
  g.fillStyle = halo; g.fillRect(0, 0, s, s);
  g.save(); g.beginPath(); g.arc(256, 256, 180, 0, 7); g.clip();
  if (img) { const m = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 76, 76, 360, 360);
  } else { g.fillStyle = K.roxo; g.fillRect(0, 0, s, s);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "52px Georgia"; g.fillText(`foto ${i + 1}`, 256, 272); }
  g.restore(); g.lineWidth = 7; g.strokeStyle = "#fff"; g.beginPath(); g.arc(256, 256, 182, 0, 7); g.stroke();
});
const planets = [], N = C.quantidadePlanetas;
for (let i = 0; i < N && C.fotos.length; i++) {
  const n = i % C.fotos.length, foto = C.fotos[n];
  const p = sprite(planetTex(null, n), 6.5, 1, false);
  const r = 15 + (i / Math.max(1, N - 1)) * 21, a = spiral(r, i % ARMS);
  p.position.set(Math.cos(a) * r, (i % 3 - 1) * 1.8, Math.sin(a) * r);
  p.userData.frase = foto.frase; p.renderOrder = 3; galaxy.add(p); planets.push(p);
  const img = new Image();
  img.onload = () => { p.material.map.dispose(); p.material.map = planetTex(img, n); };
  img.src = `public/images/${foto.arquivo}`;
}

// Câmera, foco e toque
let focus = null, tween = null, dim = 0, ready = false;
const home = () => new THREE.Vector3(0, .75, .66).normalize().multiplyScalar(74 * Math.max(1, .85 / camera.aspect));
function fly(pos, target, dur, done) {
  controls.enabled = false;
  tween = { p: camera.position.clone(), t: controls.target.clone(), pos, target, dur: dur / V, k: 0, done };
}
function open(p) {
  focus = p; ready = false;
  const at = p.getWorldPosition(new THREE.Vector3());
  const d = 17 * Math.max(1, .8 / camera.aspect);
  const dir = camera.position.clone().sub(at).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const target = at.addScaledVector(up, -d * .11);    // foto acima da frase
  controls.minDistance = 5;
  fly(target.clone().addScaledVector(dir, d), target, 2);
  $("frase").textContent = p.userData.frase; $("frase").className = "on";
  $("dica").className = ""; $("voltar").hidden = false;
}
function close() {
  focus = null; $("frase").className = ""; $("voltar").hidden = true;
  fly(home(), new THREE.Vector3(), 2, () => { controls.minDistance = 18; ready = true; });
}
$("voltar").onclick = close;
addEventListener("keydown", e => e.key === "Escape" && focus && close());

// Toque/clique: só abre se for um dedo e sem arrastar (não confunde com pinça)
const ray = new THREE.Raycaster(), down = new Set();
let start = null;
const el = renderer.domElement;
el.addEventListener("pointerdown", e => { down.add(e.pointerId); start = down.size === 1 ? [e.clientX, e.clientY] : null; });
el.addEventListener("pointercancel", e => { down.delete(e.pointerId); start = null; });
el.addEventListener("pointerup", e => {
  down.delete(e.pointerId);
  if (!start || focus || !ready || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 8) return;
  ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, camera);
  const hit = ray.intersectObjects(planets)[0];
  if (hit) open(hit.object);
});

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

// Introdução
camera.position.copy(home()).multiplyScalar(2.2);
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
fly(home(), new THREE.Vector3(), calm ? .1 : 6, () => {
  ready = true; $("dica").className = "on";
  setTimeout(() => $("dica").className = "", 9000);
});

const clock = new THREE.Clock(), ramp = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b);
let time = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05); time += dt; uTime.value = time * V;
  const t = calm ? 99 : time * V;
  if (!focus && !calm) galaxy.rotation.y -= dt * .025 * V;
  dim += ((focus ? 1 : 0) - dim) * Math.min(1, dt * 3);
  const light = 1 - dim * .75;
  for (const c of clouds) c.material.uniforms.uOp.value = light * (c.parent === heart ? ramp(t, 2.5, 4.5) : ramp(t, 0, 3));
  galaxy.children.forEach(o => { if (o.isSprite) o.material.opacity = o.userData.op * (o === focus ? 1 : light) * ramp(t, 1, 5); });
  heart.children.forEach(o => { if (!o.isPoints) o.material.opacity = o.userData.op * light * ramp(t, o === label ? 4.5 : 2.5, o === label ? 6 : 4.5); });
  heart.quaternion.copy(camera.quaternion);
  heart.scale.setScalar(1 + Math.sin(time * 1.6 * V) * .035);
  if (focus) focus.scale.setScalar(6.5 + dim * 1.5);
  planets.forEach(p => { if (p !== focus) p.scale.setScalar(6.5); });
  if (tween) {
    tween.k = Math.min(1, tween.k + dt / tween.dur);
    const k = tween.k, e = k * k * k * (k * (k * 6 - 15) + 10);
    camera.position.lerpVectors(tween.p, tween.pos, e);
    controls.target.lerpVectors(tween.t, tween.target, e);
    camera.lookAt(controls.target);
    if (k === 1) { const done = tween.done; tween = null; controls.enabled = true; done?.(); }
  } else controls.update();
  renderer.render(scene, camera);
});
window.__g = { camera, controls, planets };   // usado em testes
