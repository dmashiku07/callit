/* LIGI sign-in page: a slow, steady camera glide through the platform in 3D space that loops forever.
   Chapters: the stadium, a player's profile, the year in blocks, contributors making the call,
   rising players from schools and upcoming clubs. Visitors can scroll, swipe or use the dots to move faster;
   the glide pauses while they interact or sign in, then picks up again. */
import * as THREE from 'three';
import {makeStandIn} from './standin.js';

const CFG = JSON.parse(document.getElementById('cfg').textContent);
const $ = s => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true;
$('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#d7e6f1'); scene.fog = new THREE.Fog('#d7e6f1', 500, 1600);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, .1, 4000);
scene.add(new THREE.HemisphereLight('#ffffff', '#7a8b6f', 1.7));
const sun = new THREE.DirectionalLight('#fff6e8', 2.1); sun.position.set(160, 280, 140); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -240, right: 240, top: 240, bottom: -240, far: 800}); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({color: '#bcc7aa'})); ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; ground.receiveShadow = true; scene.add(ground);
scene.add(makeStandIn({board: ['LIGI', 'Ligi Kuu in 3D', 'Sign in to follow every match']}));

/* ---------- promotional cards floating in space ---------- */
function card(lines, {w = 640, h = 400, accent = '#f2711c', tag = '', big = ''} = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const r = 36; x.fillStyle = 'rgba(255,255,255,.96)'; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, r); x.fill();
  x.strokeStyle = 'rgba(19,35,58,.12)'; x.lineWidth = 3; x.stroke();
  x.fillStyle = accent; x.beginPath(); x.roundRect(36, 36, 140, 34, 17); x.fill(); x.fillStyle = '#fff'; x.font = '800 18px Manrope, sans-serif'; x.fillText(tag.toUpperCase(), 52, 59);
  x.fillStyle = '#13233a'; x.font = '700 44px "Space Grotesk", sans-serif'; x.fillText(lines[0], 36, 128);
  x.font = '600 24px Manrope, sans-serif'; x.fillStyle = '#5b6b80'; lines.slice(1).forEach((l, i) => x.fillText(l, 36, 176 + i * 36));
  if (big) { x.font = '700 92px "Space Grotesk", sans-serif'; x.fillStyle = accent; x.textAlign = 'right'; x.fillText(big, w - 40, h - 44); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w / 10, h / 10), new THREE.MeshBasicMaterial({map: t, transparent: true, side: THREE.FrontSide}));
  return m;
}
const floaters = [];
const float = (m, pos, rotY = 0, amp = 1.5) => { m.position.set(...pos); m.rotation.y = rotY; m.userData.base = m.position.y; m.userData.amp = amp; m.userData.ph = Math.random() * 6; scene.add(m); floaters.push(m); return m; };

// chapter 1: stadium functions
float(card(['The board', 'Live score and League HQ', 'announcements.'], {tag: 'Scoreboard', accent: '#13233a'}), [150, 42, -30], -1.2);
float(card(['Dressing rooms', 'Squad and team management,', 'open to players and staff only.'], {tag: 'Locked by role', accent: '#d61f2c'}), [-42, 34, -58], 0.1);
float(card(['Server room', 'Every match and player record', 'from games played here.'], {tag: 'Data vault', accent: '#14b8a6'}), [42, 34, -58], -0.1);

// chapter 2: player profile + timeline pegs
const PX = 420;
float(card(['Baraka Mollel', 'Forward · #9 · age 24', '27 games · 11 goals · 7.6 avg'], {tag: 'Player', w: 640, h: 360, big: '9'}), [PX - 40, 42, 40], 0.25, 2);
const pegMat = new THREE.MeshStandardMaterial({color: '#f2711c', roughness: .5}), dotMat = new THREE.MeshStandardMaterial({color: '#9aa9bb'});
const ribbon = new THREE.Mesh(new THREE.BoxGeometry(170, 1, 34), new THREE.MeshStandardMaterial({color: '#ffffff'})); ribbon.position.set(PX, 0.5, -10); ribbon.receiveShadow = true; scene.add(ribbon);
for (let i = 0; i < 120; i++) { const x = PX - 82 + i * 1.38;
  if (i % 4 === 0) { const h = 4 + Math.abs(Math.sin(i * 1.7)) * 16; const p = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, h, 8), pegMat); p.position.set(x, h / 2 + 1, -18); p.castShadow = true; scene.add(p); const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), pegMat); cap.position.set(x, h + 1.4, -18); scene.add(cap); }
  if (i % 7 !== 1) { const d = new THREE.Mesh(new THREE.SphereGeometry(.5, 8, 6), dotMat); d.position.set(x, 1.4, -8); scene.add(d); }
  if (i % 13 === 5) { const d = new THREE.Mesh(new THREE.SphereGeometry(.6, 8, 6), new THREE.MeshStandardMaterial({color: '#7c3aed'})); d.position.set(x, 1.4, 0); scene.add(d); } }

// chapter 3: the month as blocks
const CX = -420, blockCols = ['#f2711c', '#cbd5e1', '#cbd5e1', '#7c3aed', '#cbd5e1', '#e11d48', '#eef2f6'];
for (let d = 0; d < 35; d++) { const c = d % 7, r = Math.floor(d / 7), k = (d * 7 + 3) % 11, col = k < 3 ? blockCols[0] : k < 6 ? blockCols[1] : k === 6 ? blockCols[3] : k === 7 ? blockCols[5] : blockCols[6];
  const h = col === '#f2711c' ? 6 + (d % 5) * 3 : col === '#eef2f6' ? .6 : 2.5;
  const b = new THREE.Mesh(new THREE.BoxGeometry(9, h, 9), new THREE.MeshStandardMaterial({color: col, roughness: .7})); b.position.set(CX - 33 + c * 11, h / 2, -25 + r * 11); b.castShadow = b.receiveShadow = true; scene.add(b); }
float(card(['Zoom into a month', 'Every day is a block.', 'Taller blocks were bigger days.'], {tag: 'Timeline', accent: '#7c3aed'}), [CX + 10, 34, -50], 0.35);

// chapter 4: contributors on the pitch
const tokenTex = (no, color) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fillStyle = color; x.fill(); x.lineWidth = 9; x.strokeStyle = '#fff'; x.stroke(); x.fillStyle = '#fff'; x.font = '800 56px Manrope'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(no, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
[[-30, -12, '4', '#d61f2c'], [-16, 8, '8', '#d61f2c'], [-4, -4, '10', '#e08a12'], [8, 14, '6', '#e08a12'], [-22, 20, '2', '#d61f2c'], [14, -18, '9', '#e08a12']].forEach(([x, z, n, c]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tokenTex(n, c)})); s.scale.set(4.4, 4.4, 1); s.position.set(x, 2.6, z); scene.add(s); });
const yc = new THREE.Mesh(new THREE.BoxGeometry(3, 4.2, .25), new THREE.MeshStandardMaterial({color: '#facc15', emissive: '#facc15', emissiveIntensity: .3})); float(yc, [-4, 10, -4], 0, 1.2);
float(card(['Make the call', '2,014 contributors said yellow.', 'The referee agreed.'], {tag: 'Contributors', accent: '#eab308', big: '87%'}), [-34, 14, 24], 2.43, 1.2);

// chapter 5: rising players from schools and upcoming clubs
const RX = 0, RZ = 420, pros = CFG.prospects.length ? CFG.prospects : [{name: 'Your name here', pos: 'FW', age: 16, school: 'Your school'}];
pros.slice(0, 8).forEach((p, i, a) => { const ang = (i / a.length) * Math.PI * 1.2 - Math.PI * .6, r = 70;
  float(card([p.name, `${p.pos} · age ${p.age}`, p.school || 'Academy'], {tag: 'Rising', accent: '#14a874', w: 520, h: 300}), [RX + Math.sin(ang) * r, 40 + (i % 2) * 14, RZ - Math.cos(ang) * r * .6], -ang, 2.2); });

/* ---------- camera: one slow, steady loop through every chapter ---------- */
const SECONDS_PER_CHAPTER = 10;   // slow-motion pace: raise this number to slow it down further
const KEYS = [
  {p: [250, 200, 300], t: [0, 0, 0]},
  {p: [0, 44, 118], t: [0, 18, -40]},
  {p: [PX + 30, 46, 120], t: [PX - 10, 14, -6]},
  {p: [CX + 70, 86, 110], t: [CX, 0, -6]},
  {p: [34, 16, -52], t: [-6, 4, 0]},
  {p: [RX, 70, RZ + 150], t: [RX, 44, RZ - 20]},
  {p: [-230, 160, -260], t: [0, 0, 0]},
];
const K = KEYS.length;
const posPath = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k.p)), true, 'centripetal');
const tgtPath = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k.t)), true, 'centripetal');
const chapters = [...document.querySelectorAll('.chapter')], dots = [...document.querySelectorAll('.dots i')];
let u = 0;                 // where we are on the loop, 0..1
let speed = reduce ? 0 : 1; // 1 = normal glide, eases back up after the visitor stops interacting
let pausedUntil = 0, jump = null, shown = -1;
const wrap = x => ((x % 1) + 1) % 1;
function showChapter() { const i = Math.round(u * K) % K; if (i === shown) return; shown = i; chapters.forEach((c, k) => c.classList.toggle('on', k === i)); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }
const hold = ms => { pausedUntil = performance.now() + ms; };
addEventListener('wheel', e => { if (e.target.closest('.auth')) return; jump = null; u = wrap(u + Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 120) / 120 * (1 / K) * .18); hold(5000); }, {passive: true});
let touchY = null;
addEventListener('touchstart', e => { if (e.target.closest('.auth')) return; touchY = e.touches[0].clientY; hold(5000); }, {passive: true});
addEventListener('touchmove', e => { if (touchY == null) return; const y = e.touches[0].clientY; u = wrap(u + (touchY - y) / innerHeight * (1 / K) * 1.2); touchY = y; jump = null; hold(5000); }, {passive: true});
addEventListener('touchend', () => { touchY = null; });
addEventListener('keydown', e => { if (e.target.closest('input,textarea,select')) return; if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) goTo(Math.round(u * K) + 1); if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) goTo(Math.round(u * K) - 1); });
function goTo(i) { const target = ((i % K) + K) % K / K; let d = target - u; if (d > .5) d -= 1; if (d < -.5) d += 1; jump = {from: u, d, t0: performance.now(), ms: reduce ? 1 : 2600}; hold(7000); }
dots.forEach((d, i) => d.onclick = () => goTo(i));
const auth = document.getElementById('auth');
auth.addEventListener('focusin', () => hold(1e9)); auth.addEventListener('focusout', () => hold(4000));
auth.addEventListener('pointerenter', () => hold(1e9)); auth.addEventListener('pointerleave', () => { if (!auth.contains(document.activeElement)) hold(3000); });
const P = new THREE.Vector3(), T = new THREE.Vector3();
let t0 = performance.now();
function loop(t) { const dt = Math.min(.25, (t - t0) / 1000); t0 = t;   // real time, so the pace holds on slower phones
  if (jump) { const k = Math.min(1, (t - jump.t0) / jump.ms), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; u = wrap(jump.from + jump.d * e); if (k >= 1) jump = null; }
  else if (!reduce) { const want = t < pausedUntil ? 0 : 1; speed += (want - speed) * Math.min(1, dt * .8); u = wrap(u + dt * speed / (SECONDS_PER_CHAPTER * K)); }
  posPath.getPoint(u, P); tgtPath.getPoint(u, T); camera.position.copy(P); camera.lookAt(T);
  if (!reduce) floaters.forEach(m => { m.position.y = m.userData.base + Math.sin(t / 1600 + m.userData.ph) * m.userData.amp; });
  showChapter(); renderer.render(scene, camera); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* ---------- sign in / create account ---------- */
document.querySelectorAll('[data-auth]').forEach(b => b.onclick = () => { const r = b.dataset.auth === 'register'; document.querySelectorAll('[data-auth]').forEach(x => x.classList.toggle('on', x === b)); $('#f-login').classList.toggle('hidden', r); $('#f-register').classList.toggle('hidden', !r); });
if (location.hash === '#signin' || CFG.error) { $('#auth').classList.add('pulse'); goTo(K - 1); }
