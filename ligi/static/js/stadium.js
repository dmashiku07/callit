/* LIGI 3D venue page (stadiums, TFF HQ, club headquarters, training grounds).
   Map-style orbit outside, game-style walking inside, rooms opened by role.
   The built-in model is shown until an admin switches the venue to its uploaded model; it can be switched back any time. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {PointerLockControls} from 'three/addons/controls/PointerLockControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import {makeStandIn, makeBuildingStandIn, makeTrainingStandIn} from './standin.js';
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree; THREE.Mesh.prototype.raycast = acceleratedRaycast;

const CFG = JSON.parse(document.getElementById('cfg').textContent);
const SITE = CFG.site, ADMIN = CFG.real_role === 'admin';
const CSRF = document.querySelector('meta[name=csrf]').content;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.add('hidden'), 3200); };
const api = async (url, body) => { const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': CSRF}, body: JSON.stringify(body || {})}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong'); return j; };
const FN = CFG.rooms, COLORS = {pitch: '#3f9748', scoreboard: '#13233a', dressing: '#d61f2c', technical: '#7c3aed', control: '#0ea5e9', medical: '#10b981', office: '#ca8a04', server: '#14b8a6', waiting: '#f2711c', stands: '#94a3b8'};
const ROLE_NAME = {fan: 'Fan', contributor: 'Contributor', player: 'Player', staff: 'Stadium staff', admin: 'Admin'};
const GUESS = [[/pitch|field|grass|turf|lawn|mown/i, 'pitch'], [/score|screen|board|led|display|video/i, 'scoreboard'], [/dress|locker|changing/i, 'dressing'], [/dugout|bench|technical|coach|tactic/i, 'technical'], [/control|operat/i, 'control'], [/medic|clinic|physio/i, 'medical'], [/office|admin|reception desk/i, 'office'], [/server|rack|records/i, 'server'], [/lobby|concourse|entry|entrance|plaza|gate|walkway|fan|hall|shop|vip|lounge|reception/i, 'waiting'], [/seat|stand|tribune|bleach|chair/i, 'stands']];
let role = CFG.role;                      // admins can preview other roles; the server still checks the real role
let MODEL = CFG.model;                    // the uploaded model for this venue, if any
let showing = MODEL && MODEL.active ? 'uploaded' : 'builtin';
const can = f => !f || FN[f].roles.includes(role);
const NAME_OF = {stadium: 'stadium', hq: 'headquarters', club: 'club headquarters', booking: 'training ground'};
const RENAME = {hq: {control: 'Operations room', office: 'Registrations office', server: 'Records room', waiting: 'Reception', scoreboard: 'Announcements screen'},
  club: {technical: 'Tactics room', office: 'Club office', server: 'Records room', waiting: 'Lobby', scoreboard: 'Announcements screen'},
  booking: {office: 'Ground office', technical: 'Technical area'}}[SITE.type] || {};
Object.keys(FN).forEach(k => { if (RENAME[k]) FN[k] = {...FN[k], name: RENAME[k]}; });

/* ---------- scene ---------- */
const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; $('#view').appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe3f2'); scene.fog = new THREE.Fog('#cfe3f2', 400, 1600);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 5000); camera.position.set(190, 150, 230);
scene.add(new THREE.HemisphereLight('#ffffff', '#7a8b6f', 1.6));
const sun = new THREE.DirectionalLight('#fff6e8', 2.2); sun.position.set(150, 260, 120); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -260, right: 260, top: 260, bottom: -260, far: 900}); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({color: '#b9c4a6'})); ground.rotation.x = -Math.PI / 2; ground.position.y = -.03; ground.receiveShadow = true; scene.add(ground);
const orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * .495;
const plc = new PointerLockControls(camera, document.body);
let model = null, colliders = [], pickables = [], standIn = true, spawnAt = null, CAMS = [], TAGS = [];

function builtin() {
  if (SITE.type === 'stadium') return makeStandIn({track: SITE.track, board: CFG.board});
  if (SITE.type === 'booking') return makeTrainingStandIn();
  return makeBuildingStandIn({kind: SITE.type === 'hq' ? 'hq' : 'club', color: CFG.club_color || '#f2711c', board: CFG.board});
}
function setModel(obj, isStand) {
  if (model) scene.remove(model); model = obj; standIn = isStand; scene.add(obj); colliders = []; pickables = [];
  obj.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (!isStand || o.userData.coll) colliders.push(o); if (!isStand || o.userData.fn || o.userData.lift) pickables.push(o); if (!isStand && o.geometry && !o.geometry.boundsTree) { try { o.geometry.computeBoundsTree(); } catch (e) {} } });
  TAGS = isStand ? (obj.userData.tags || []) : []; buildTags();
  CAMS = isStand ? obj.userData.cams : uploadedCams(obj); spawnAt = isStand ? obj.userData.spawn : null; drawCams();
  hiOld.clear(); lockOld.clear(); renderParts(); refreshLocks(); credit();
}

/* ---------- uploaded model ---------- */
const loader = new GLTFLoader(); const draco = new DRACOLoader(); draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/'); loader.setDRACOLoader(draco);
const baseName = n => String(n || '').replace(/[._]\d+$/, '').replace(/\.\d+$/, '').replace(/\s+\d+$/, '').trim();
const partName = m => m.parent && m.parent !== model && m.parent.name && !/^(root|GLTF_SceneRootNode|Sketchfab_model|RootNode)$/i.test(m.parent.name) ? m.parent.name : m.name;
function place(o, size, rot) {
  o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), mx = Math.max(sz.x, sz.z) || 1;
  o.scale.setScalar(size / mx); o.rotation.y = -THREE.MathUtils.degToRad(rot || 0); o.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(o), c = b2.getCenter(new THREE.Vector3()); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y; o.updateMatrixWorld(true);
}
let uploadedObj = null;
function loadUploaded(onDone) {
  if (!MODEL) return;
  if (uploadedObj && uploadedObj.userData.url === MODEL.url + MODEL.uploaded_at) { place(uploadedObj, MODEL.size_m || CFG.default_size, MODEL.rot); setModel(uploadedObj, false); frameAll(); onDone && onDone(); return; }
  $('#m-src').textContent = 'Loading the uploaded model…';
  loader.load(MODEL.url + '?v=' + MODEL.uploaded_at, gl => { const o = gl.scene; o.userData.url = MODEL.url + MODEL.uploaded_at; uploadedObj = o;
    place(o, MODEL.size_m || CFG.default_size, MODEL.rot);
    const owner = {}; Object.entries(MODEL.parts || {}).forEach(([fn, names]) => names.forEach(n => owner[n] = fn));
    o.traverse(m => { if (!m.isMesh) return; m.userData.part = partName(m);
      if (MODEL.parts) { if (owner[m.name] || owner[m.userData.part]) m.userData.fn = owner[m.name] || owner[m.userData.part]; }
      else { const g = GUESS.find(([r]) => r.test(m.userData.part + ' ' + m.name + ' ' + (m.material?.name || ''))); if (g) { m.userData.fn = g[1]; m.userData.guessed = 1; } } });
    setModel(o, false); frameAll(); status(); onDone && onDone(); },
    p => { if (p.total) $('#m-src').textContent = `Loading the uploaded model… ${Math.round(p.loaded / p.total * 100)}%`; },
    () => { toast('The uploaded model did not load. Showing the built-in model.'); showing = 'builtin'; setModel(builtin(), true); status(); });
}
function uploadedCams(o) { const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), r = Math.max(s.x, s.z);
  return [['Overview', [r * .55, r * .42, r * .62], [0, 0, 0]], ['Side, high', [0, r * .35, -r * .7], [0, 0, 0]], ['End, low', [-r * .62, r * .12, 0], [0, 0, 0]], ['Top down', [0, r * 1.1, 1], [0, 0, 0]]]; }
function credit() { const c = MODEL?.credit; $('#credit').innerHTML = !standIn && c ? `Model: ${c.source ? `<a href="${esc(c.source)}" target="_blank" rel="noopener">${esc(c.title || 'source')}</a>` : esc(c.title || '')}${c.author ? ' by ' + esc(c.author.replace(/\s*\(http.*\)$/, '')) : ''}${c.license ? ' · ' + esc(c.license.replace(/\s*\(http.*\)$/, '')) : ''}` : ''; }

/* ---------- right panel ---------- */
function renderParts() {
  if (linking) return renderLinking();
  $('#r-kick').textContent = `Parts of this ${NAME_OF[SITE.type] || 'venue'}`; $('#r-title').textContent = 'What you can open';
  const present = new Set(pickables.map(m => m.userData.fn).filter(Boolean));
  const list = standIn && SITE.type !== 'stadium' ? Object.keys(FN).filter(f => present.has(f)) : Object.keys(FN);
  $('#r-body').innerHTML = list.map(f => { const ok = can(f), here = present.has(f); return `<button class="part${ok ? '' : ' locked'}" data-fn="${f}"><span class="dot" style="background:${COLORS[f]}"></span><span class="g"><b>${FN[f].name}</b><small>${FN[f].function}${here ? '' : ' · not in this model'}</small></span>${ok ? '<span class="pill">open</span>' : '<span class="pill lock">locked</span>'}</button>`; }).join('')
    + `<p class="sub" style="padding:4px">Click a part in 3D, or walk inside and press <b>E</b> in front of a door. Rooms the model doesn't have still open from this list.</p>`;
}
async function openRoom(f) {
  $('#r-kick').textContent = 'Room'; $('#r-title').textContent = FN[f].name;
  if (!can(f)) { $('#r-body').innerHTML = lockedCard(f); return; }
  $('#r-body').innerHTML = '<div class="card"><p class="sub">Opening…</p></div>';
  const r = await fetch(`/api/stadium/${SITE.id}/room/${f}`); const j = await r.json().catch(() => ({}));
  if (!r.ok) { $('#r-body').innerHTML = lockedCard(f, j.error); return; }
  $('#r-body').innerHTML = `<div class="card" style="border-left:4px solid ${COLORS[f]}"><div class="eyebrow">Opens</div><p class="sub" style="color:var(--ink2)">${esc(FN[f].function)}</p></div>${roomHtml(f, j)}<button class="btn wide" data-back>Back to all parts</button>`;
}
const lockedCard = (f, msg) => `<div class="card" style="background:#13233a;color:#fff"><b>Locked for ${ROLE_NAME[role]}</b><p class="sub" style="color:#cbd5e1;margin-top:4px">${esc(msg || 'This room opens for: ' + FN[f].roles.map(r => ROLE_NAME[r]).join(', '))}</p></div><button class="btn wide" data-back>Back to all parts</button>`;
const fxLine = f => f ? `<a class="item" href="/match/${f.id}"><span class="av" style="background:${f.st === 'live' ? '#e11d48' : '#13233a'}">${f.st === 'live' ? f.min + "'" : 'FT'}</span><span class="grow"><b>${esc(f.home.toUpperCase())} ${f.st === 'ns' ? 'v' : f.hs + ' – ' + f.as} ${esc(f.away.toUpperCase())}</b><small>${esc(f.day)}${f.st === 'live' ? ' · open the match centre' : ''}</small></span></a>` : '<p class="sub">No match yet.</p>';
function roomHtml(f, j) {
  if (f === 'pitch') return `<div class="card"><div class="eyebrow">${j.fixture?.st === 'live' ? 'Live on this pitch' : 'Last match here'}</div>${fxLine(j.fixture)}</div>`;
  if (f === 'scoreboard') return `<div class="card"><div class="eyebrow">On the board</div>${(j.announcements || []).map(a => `<p class="sub" style="color:var(--ink2);margin:6px 0"><b>${esc(a.day)}</b> · ${esc(a.t)}</p>`).join('')}</div>`;
  if (f === 'dressing') return `<div class="card"><div class="eyebrow">${esc(j.club || 'Squad')}</div>${(j.squad || []).map(p => `<div class="row"><span>#${p.shirt} ${esc(p.name)}</span><span class="pill">${p.pos}</span></div>`).join('') || '<p class="sub">No squad is based here.</p>'}</div>`;
  if (f === 'technical') return j.lineups ? ['home', 'away'].map(s => `<div class="card"><div class="eyebrow">${s === 'home' ? 'Home' : 'Away'} line-up</div>${j.lineups[s].filter(p => !p.bench).map(p => `<div class="row"><span>#${p.no} ${esc(p.name)}</span><span class="pill">${p.pos}</span></div>`).join('')}</div>`).join('') : '<div class="card"><p class="sub">No line-up yet.</p></div>';
  if (f === 'medical') return `<div class="card"><div class="eyebrow">Clearance today</div>${j.note ? `<p class="sub">${esc(j.note)}</p>` : ''}${(j.records || []).map(p => `<div class="row"><span>#${p.shirt ?? ''} ${esc(p.name)}</span><span class="pill ${p.cleared ? 'ok' : 'no'}">${p.cleared ? 'cleared' : 'not cleared'}</span></div>`).join('') || '<p class="sub">No record linked to your account.</p>'}</div>`;
  if (f === 'control') return `<div class="card"><div class="eyebrow">Today here</div>${(j.today || []).map(fxLine).join('') || '<p class="sub">No match today.</p>'}</div><div class="card"><div class="eyebrow">Match-day checklist</div>${j.checklist.map(c => `<label class="toggle"><span class="name">${esc(c)}</span><input type="checkbox" style="width:auto"></label>`).join('')}</div>`;
  if (f === 'office') return `<div class="card"><div class="eyebrow">Bookings for this venue</div>${(j.bookings || []).map(b => `<div class="row"><span>${esc(b.day)} · ${esc(b.requested_by)}<br><small class="sub">${esc(b.purpose)}</small></span><span class="pill ${b.status === 'approved' ? 'ok' : b.status === 'declined' ? 'no' : 'or'}">${b.status}</span></div>`).join('') || '<p class="sub">No bookings.</p>'}<a class="btn wide" href="/app#${SITE.id}" style="margin-top:8px">Decide bookings on the map</a></div>`;
  if (f === 'server') return `<div class="stats3"><div class="stat"><b>${j.stats.matches}</b><span>matches</span></div><div class="stat"><b>${j.stats.players}</b><span>players</span></div><div class="stat"><b>${j.stats.records}</b><span>records</span></div></div>`;
  if (f === 'waiting') return `<div class="card"><div class="eyebrow">Next here</div>${(j.next || []).map(fxLine).join('') || '<p class="sub">Nothing scheduled.</p>'}</div><div class="card"><div class="eyebrow">Advertising space</div><p class="sub">Screens here are sold to sponsors. Visitors pass through on their way in.</p></div>`;
  if (f === 'stands') return `<div class="card"><div class="row"><span class="k">Capacity</span><span>${(j.capacity || 0).toLocaleString()}</span></div><p class="sub">Pick a camera point on the left to watch from a seat. Paid subscribers get the special angles.</p></div>`;
  return '';
}
$('#r-body').addEventListener('click', e => {
  if (e.target.closest('[data-back]')) { highlight(null); renderParts(); return; }
  if (linking) return linkClick(e);
  const b = e.target.closest('[data-fn]'); if (b) { const ms = pickables.filter(m => m.userData.fn === b.dataset.fn); if (ms.length) focusOn(ms); openRoom(b.dataset.fn); } });

/* ---------- highlight + locks ---------- */
const hiMat = new THREE.MeshStandardMaterial({color: '#f2711c', emissive: '#f2711c', emissiveIntensity: .5}); const hiOld = new Map();
function highlight(ms) { hiOld.forEach((mat, o) => o.material = mat); hiOld.clear(); if (!ms) return; (Array.isArray(ms) ? ms : [ms]).forEach(o => { hiOld.set(o, lockOld.get(o) || o.material); o.material = hiMat; }); }
const lockMat = new THREE.MeshStandardMaterial({color: '#1e293b', roughness: .9}); const lockOld = new Map();
function refreshLocks() { lockOld.forEach((mat, o) => { if (!hiOld.has(o)) o.material = mat; }); lockOld.clear(); if (!standIn) return; pickables.forEach(o => { const f = o.userData.fn; if (f && !can(f) && /WALL|SIGN|FLOOR|RACK|BED|DESK|BENCH|GLASS|BACK|_W$|_E$/.test(o.name)) { lockOld.set(o, o.material); o.material = lockMat; } }); }
if (ADMIN) {
  $('#roles').innerHTML = Object.entries(ROLE_NAME).map(([k, n]) => `<button class="chip${k === role ? ' on' : ''}" data-role="${k}">${n}</button>`).join('');
  $('#roles').onclick = e => { const b = e.target.closest('[data-role]'); if (!b) return; role = b.dataset.role; document.querySelectorAll('[data-role]').forEach(c => c.classList.toggle('on', c === b)); refreshLocks(); renderParts(); toast('Previewing as ' + ROLE_NAME[role] + '. Room contents still follow your real role.'); };
} else { $('#roles-card').classList.add('hidden'); $('#model-card').classList.add('hidden'); }

/* ---------- labels over rooms (built-in models) ---------- */
let tagEls = [];
function buildTags() { $('#tags').innerHTML = ''; tagEls = TAGS.map(() => { const d = document.createElement('div'); d.className = 'tag'; $('#tags').appendChild(d); return d; }); }
function drawTags() { TAGS.forEach(([f, p], i) => { const d = tagEls[i]; if (!d) return; if (!standIn || nav === 'walk') { d.style.display = 'none'; return; } const v = new THREE.Vector3(...p).project(camera); if (v.z > 1) { d.style.display = 'none'; return; } d.style.display = ''; d.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; const ok = can(f); d.className = 'tag' + (ok ? '' : ' lock'); d.textContent = (ok ? '' : '🔒 ') + FN[f].name; }); }

/* ---------- camera moves ---------- */
let tween = null;
function flyTo(pos, look, ms = 1200) { const p0 = camera.position.clone(), t0 = orbit.target.clone(), s = performance.now(); tween = t => { const k = Math.min(1, (t - s) / ms), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; camera.position.lerpVectors(p0, pos, e); orbit.target.lerpVectors(t0, look, e); if (k >= 1) tween = null; }; }
function focusOn(ms) { const b = new THREE.Box3(); ms.forEach(m => b.expandByObject(m)); const c = b.getCenter(new THREE.Vector3()), r = Math.max(8, b.getSize(new THREE.Vector3()).length() * .8); if (nav === 'walk') setNav('orbit'); flyTo(c.clone().add(new THREE.Vector3(r * .6, r * .75, r * .9)), c); }
function frameAll() { const b = new THREE.Box3().setFromObject(model), r = b.getSize(new THREE.Vector3()).length(); flyTo(new THREE.Vector3(r * .55, r * .42, r * .62), new THREE.Vector3(0, 0, 0)); }
function drawCams() { $('#cams').innerHTML = (CAMS || []).map((c, i) => `<button class="chip" data-cam="${i}">${c[0]}</button>`).join(''); }
$('#cams').onclick = e => { const b = e.target.closest('[data-cam]'); if (!b) return; if (nav === 'walk') setNav('orbit'); const c = CAMS[+b.dataset.cam]; flyTo(new THREE.Vector3(...c[1]), new THREE.Vector3(...c[2])); };

/* ---------- navigation modes ---------- */
let nav = 'orbit'; const keys = {};
function setNav(n) { nav = n; document.querySelectorAll('[data-nav]').forEach(c => c.classList.toggle('on', c.dataset.nav === n));
  orbit.enabled = n === 'orbit'; $('#cross').classList.toggle('hidden', n !== 'walk');
  if (n === 'walk') { spawn(); $('#lockmsg').classList.remove('hidden'); $('#nav-help').textContent = 'Mouse to look · W A S D to move · Shift to run · E to use · Esc to stop. Touch: double-tap the floor.'; }
  else { plc.unlock(); $('#lockmsg').classList.add('hidden'); $('#prompt').classList.add('hidden'); $('#nav-help').textContent = 'Drag to rotate · right-drag to pan · scroll to zoom · click a part to open it.'; frameAll(); }
  hud(); }
document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => setNav(b.dataset.nav));
function spawn() { tween = null; if (spawnAt) { camera.position.set(...spawnAt.pos); camera.lookAt(...spawnAt.look); } else { const b = new THREE.Box3().setFromObject(model); camera.position.set(0, b.min.y + 1.7, 0); camera.lookAt(0, 1.7, -50); } }
$('#golock').onclick = e => { e.stopPropagation(); plc.lock(); }; $('#lockmsg').onclick = () => plc.lock();
plc.addEventListener('lock', () => $('#lockmsg').classList.add('hidden')); plc.addEventListener('unlock', () => { if (nav === 'walk') $('#lockmsg').classList.remove('hidden'); });
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; keys[e.code] = 1; if (e.code === 'KeyE' && nav === 'walk') use(); }); addEventListener('keyup', e => keys[e.code] = 0);
function hud() { $('#hud').innerHTML = nav === 'walk' ? '<span><kbd>W A S D</kbd> walk</span><span><kbd>Shift</kbd> run</span><span><kbd>E</kbd> use</span><span><kbd>Esc</kbd> stop</span>' : '<span>Drag to rotate · scroll to zoom · click a part</span><span>Try <b>Walk inside</b></span>'; }
hud();
const ray = new THREE.Raycaster(), dir = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
function blocked(pos, mv) { if (!colliders.length) return false; const d = mv.clone().setY(0); const len = d.length(); if (len < 1e-4) return false; d.normalize(); for (const h of [.5, 1.4]) { ray.set(new THREE.Vector3(pos.x, pos.y - 1.7 + h, pos.z), d); ray.far = len + .45; if (ray.intersectObjects(colliders, false).length) return true; } return false; }
function settle() { const floors = standIn ? [...pickables.filter(m => m.userData.floor), ...model.children.filter(o => o.userData?.floor), ground] : [...colliders, ground]; ray.set(camera.position.clone().add(new THREE.Vector3(0, .6, 0)), down); ray.far = 4; const h = ray.intersectObjects(floors, true)[0]; if (h) camera.position.y += (h.point.y + 1.7 - camera.position.y) * .35; }
let glide = null, looking = null;
function walkStep(dt) {
  if (glide) { const d = glide.clone().sub(camera.position).setY(0); if (d.length() < .3) glide = null; else { const mv = d.normalize().multiplyScalar(Math.min(6 * dt, d.length())); if (!blocked(camera.position, mv)) camera.position.add(mv); else glide = null; } settle(); return; }
  if (!plc.isLocked) return; const sp = (keys.ShiftLeft || keys.ShiftRight ? 11 : 4.5) * dt; const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (f || r) { camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize(); const mv = dir.multiplyScalar(f).add(right.multiplyScalar(r)).normalize().multiplyScalar(sp); if (!blocked(camera.position, mv)) camera.position.add(mv); }
  settle();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera); ray.far = 6; const hit = ray.intersectObjects(pickables, false)[0]; looking = hit?.object || null;
  const pr = $('#prompt'); if (looking && (looking.userData.fn || looking.userData.lift)) { const fn = looking.userData.fn, ok = can(fn); pr.classList.remove('hidden'); pr.innerHTML = looking.userData.lift ? (ok ? '<kbd>E</kbd> take the lift' : '🔒 Lift: control room staff only') : ok ? `<kbd>E</kbd> open ${esc(FN[fn].name)}` : `🔒 ${esc(FN[fn].name)}: no access`; } else pr.classList.add('hidden'); }
function use() { if (!looking) return; const f = looking.userData.fn; if (!can(f)) return toast('No access for ' + ROLE_NAME[role]);
  if (looking.userData.lift === 'up') { camera.position.set(0, 15.9, -80); toast('Control room'); return; } if (looking.userData.lift === 'down') { camera.position.set(0, 1.7, -67); toast('Back to the corridor'); return; }
  if (f) { openRoom(f); toast('Opened ' + FN[f].name); } }
renderer.domElement.addEventListener('dblclick', e => { if (nav !== 'walk' || plc.isLocked) return; const p = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(p, camera); ray.far = 400; const h = ray.intersectObjects([...colliders, ground, ...pickables], false)[0]; if (h) { glide = h.point.clone(); $('#lockmsg').classList.add('hidden'); } });
let downAt = null; renderer.domElement.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => { if (nav !== 'orbit' || !downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 4) return; const p = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(p, camera); ray.far = 8000; const h = ray.intersectObjects(pickables, false)[0]; if (!h) return; const m = h.object;
  if (linking) return linkPick(m);
  highlight(m); if (m.userData.fn) openRoom(m.userData.fn); else if (m.userData.lift) openRoom('control'); });

/* ---------- admin: venue model card ---------- */
const mb = n => (n / 1048576).toFixed(1) + ' MB';
function status() { if (!ADMIN) { $('#m-src').textContent = standIn ? 'Built-in model' : 'Real model'; return; }
  $('#m-src').textContent = standIn ? 'Built-in model' : (MODEL?.active ? 'Uploaded model · everyone sees this' : 'Uploaded model · preview, only you see this');
  const c = MODEL?.credit;
  $('#mc-body').innerHTML = `
    <div class="row"><span class="k">Everyone sees</span><span class="pill ${MODEL?.active ? 'or' : ''}">${MODEL?.active ? 'Uploaded model' : 'Built-in model'}</span></div>
    ${MODEL ? `<div class="row"><span class="k">Uploaded</span><span>${esc(c?.title || MODEL.main)} · ${mb(MODEL.size_bytes || 0)}</span></div>
      <div class="chips" style="margin:6px 0"><button class="chip${standIn ? ' on' : ''}" data-show="builtin">Show built-in</button><button class="chip${!standIn ? ' on' : ''}" data-show="uploaded">Show uploaded</button></div>
      ${MODEL.active ? '<button class="btn wide" data-active="0">Switch everyone back to the built-in model</button>' : '<button class="btn primary wide" data-active="1">Use the uploaded model for everyone</button>'}
      ${!standIn ? `<div class="coords" style="margin-top:8px"><div><label>Size (longest side, m)</label><input type="number" id="mc-size" min="5" max="2000" value="${MODEL.size_m || CFG.default_size}"></div><div><label>Turn (degrees)</label><input type="number" id="mc-rot" min="0" max="359" value="${MODEL.rot || 0}"></div></div>
        <button class="btn wide" data-apply style="margin-top:6px">Apply size and turn</button>
        <button class="btn wide" data-link style="margin-top:6px">Link parts to functions${MODEL.parts ? '' : ' (guessed so far)'}</button>` : ''}` : '<p class="sub">No model uploaded yet. The built-in model is shown.</p>'}
    <div class="eyebrow" style="margin-top:10px">${MODEL ? 'Replace the upload' : 'Upload a model'}</div>
    <div class="chips"><button class="chip primary" data-pick="folder">Choose a folder</button><button class="chip" data-pick="files">Choose files (.glb)</button></div>
    <p class="sub" style="margin-top:4px">For a Sketchfab glTF download, unzip it and choose the folder (scene.gltf, scene.bin, textures).</p>
    <div class="upbar hidden" id="upbar"><i></i></div>
    ${MODEL ? '<button class="chip" data-remove style="margin-top:8px">Delete the upload</button>' : ''}
    ${CFG.persistent ? '' : '<div class="form-error" style="margin-top:8px">Uploads are kept only until the next deploy. Add a Railway Volume and set MODELS_DIR to keep them.</div>'}`;
}
$('#mc-body').addEventListener('click', async e => { const t = e.target.closest('button'); if (!t) return;
  try {
    if (t.dataset.show) { if (t.dataset.show === 'uploaded') loadUploaded(); else { setModel(builtin(), true); frameAll(); } setTimeout(status, 50); }
    else if (t.dataset.active) { const j = await api(`/api/venues/${SITE.id}/model/settings`, {active: t.dataset.active === '1'}); MODEL = j.model; if (MODEL.active && standIn) loadUploaded(); if (!MODEL.active && !standIn) { setModel(builtin(), true); frameAll(); } status(); toast(MODEL.active ? 'Everyone now sees the uploaded model, on this page and on the map' : 'Everyone sees the built-in model again. The upload is kept.'); }
    else if (t.dataset.apply !== undefined) { const j = await api(`/api/venues/${SITE.id}/model/settings`, {size_m: $('#mc-size').value, rot: $('#mc-rot').value}); MODEL = j.model; place(model, MODEL.size_m, MODEL.rot); CAMS = uploadedCams(model); drawCams(); frameAll(); toast('Saved. The map uses the same size and turn.'); }
    else if (t.dataset.link !== undefined) startLinking();
    else if (t.dataset.pick) { const inp = t.dataset.pick === 'folder' ? $('#up-folder') : $('#up-files'); inp.value = ''; inp.click(); }
    else if (t.dataset.remove !== undefined) { if (!confirmBox(t)) return; await api(`/api/venues/${SITE.id}/model/delete`); MODEL = null; uploadedObj = null; setModel(builtin(), true); frameAll(); status(); toast('Upload deleted. The built-in model is back.'); }
  } catch (err) { toast(err.message); } });
function confirmBox(t) { if (t.dataset.sure) return true; t.dataset.sure = 1; t.textContent = 'Press again to delete'; setTimeout(() => { delete t.dataset.sure; t.textContent = 'Delete the upload'; }, 4000); return false; }
['#up-folder', '#up-files'].forEach(id => $(id).addEventListener('change', e => upload([...e.target.files])));
function upload(files) {
  if (!files.length) return;
  const keep = files.filter(f => /\.(gltf|glb|bin|png|jpe?g|webp|ktx2)$/i.test(f.name));
  if (!keep.some(f => /\.(gltf|glb)$/i.test(f.name))) return toast('That selection has no .gltf or .glb file.');
  const fd = new FormData(); keep.forEach(f => fd.append('files', f, f.name)); fd.append('paths', JSON.stringify(keep.map(f => f.webkitRelativePath || f.name)));
  const bar = $('#upbar'); bar.classList.remove('hidden'); bar.firstElementChild.style.width = '0%';
  const x = new XMLHttpRequest(); x.open('POST', `/api/venues/${SITE.id}/model`); x.setRequestHeader('X-CSRF-Token', CSRF);
  x.upload.onprogress = p => { if (p.total) bar.firstElementChild.style.width = Math.round(p.loaded / p.total * 100) + '%'; };
  x.onload = () => { bar.classList.add('hidden'); let j = {}; try { j = JSON.parse(x.responseText); } catch (e) {} if (x.status !== 200) return toast(j.error || 'The upload failed.');
    MODEL = j.model; uploadedObj = null; toast('Uploaded. Showing a preview only you can see. Press "Use the uploaded model for everyone" when it looks right.'); loadUploaded(() => status()); status(); };
  x.onerror = () => { bar.classList.add('hidden'); toast('The upload failed. Check your connection and try again.'); };
  x.send(fd); toast(`Uploading ${keep.length} files · ${mb(keep.reduce((a, f) => a + f.size, 0))}`);
}

/* ---------- admin: link parts of the uploaded model to functions ---------- */
let linking = false, linkSel = null;
function startLinking() { linking = true; linkSel = null; if (nav === 'walk') setNav('orbit'); renderLinking(); toast('Click any part of the model to link it'); }
function renderLinking() { const by = {}; pickables.forEach(m => { if (m.userData.fn) by[m.userData.fn] = (by[m.userData.fn] || 0) + 1; });
  $('#r-kick').textContent = 'Linking parts'; $('#r-title').textContent = linkSel ? linkSel.userData.part : 'Click a part of the model';
  const same = linkSel ? pickables.filter(m => baseName(m.userData.part) === baseName(linkSel.userData.part)).length : 0;
  $('#r-body').innerHTML = (linkSel ? `<div class="card"><div class="eyebrow">This part opens</div><select id="lk-fn"><option value="">Nothing</option>${Object.keys(FN).map(k => `<option value="${k}"${k === linkSel.userData.fn ? ' selected' : ''}>${FN[k].name}</option>`).join('')}</select>
      ${same > 1 ? `<label class="sub" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" id="lk-all" checked style="width:auto">Also the ${same - 1} other parts named "${esc(baseName(linkSel.userData.part))}"</label>` : ''}
      <button class="btn wide" id="lk-set" style="margin-top:8px">Link</button></div>` : '<div class="card"><p class="sub">Click a part in the 3D view. Parts were first guessed from their names; fix any that are wrong, then save.</p></div>')
    + `<div class="card"><div class="eyebrow">Linked so far</div>${Object.keys(FN).map(f => `<div class="row"><span><span class="dot" style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${COLORS[f]};margin-right:6px"></span>${FN[f].name}</span><span class="pill">${by[f] || 0}</span></div>`).join('')}</div>
    <button class="btn primary wide" id="lk-save">Save the links</button><button class="btn wide" id="lk-cancel">Stop linking</button>`; }
function linkPick(m) { linkSel = m; highlight(pickables.filter(x => baseName(x.userData.part) === baseName(m.userData.part))); renderLinking(); }
async function linkClick(e) { const t = e.target;
  if (t.id === 'lk-set') { const fn = $('#lk-fn').value || undefined, all = $('#lk-all')?.checked; (all ? pickables.filter(m => baseName(m.userData.part) === baseName(linkSel.userData.part)) : [linkSel]).forEach(m => { m.userData.fn = fn; delete m.userData.guessed; }); linkSel = null; highlight(null); renderLinking(); }
  else if (t.id === 'lk-save') { const parts = {}; pickables.forEach(m => { if (m.userData.fn) (parts[m.userData.fn] = parts[m.userData.fn] || []).push(m.name); });
    try { const j = await api(`/api/venues/${SITE.id}/model/settings`, {parts}); MODEL = j.model; linking = false; highlight(null); renderParts(); status(); toast('Links saved'); } catch (err) { toast(err.message); } }
  else if (t.id === 'lk-cancel') { linking = false; linkSel = null; highlight(null); renderParts(); } }

/* ---------- start ---------- */
let last = performance.now();
function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; if (tween) tween(t); if (nav === 'orbit') orbit.update(); else walkStep(dt); renderer.render(scene, camera); drawTags(); requestAnimationFrame(loop); }
setModel(builtin(), true); status(); frameAll();
if (showing === 'uploaded') loadUploaded();
requestAnimationFrame(loop);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
window.__ligi = {setNav, openRoom, upload, status: () => ({standIn, model: MODEL, parts: pickables.length}), walkTo: (x, z) => camera.position.set(x, 1.7, z), look: (x, y, z) => camera.lookAt(x, y, z)};
