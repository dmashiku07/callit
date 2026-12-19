/* LIGI match centre: 3D pitch with live players, 3D match clock + digital hourglass,
   contributor tools (cards, what I saw, verdicts on referee calls, YouTube clips), admin match control. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {makeStandIn, canvasTex} from './standin.js';

const FID = JSON.parse(document.getElementById('cfg').textContent).fid;
const CSRF = document.querySelector('meta[name=csrf]').content;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.add('hidden'), 2800); };
const api = async (url, body) => { const r = await fetch(url, body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': CSRF}, body: JSON.stringify(body)}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong'); return j; };
const DEC = {yellow: 'Yellow card', red: 'Red card', penalty: 'Penalty', no_foul: 'No foul', goal: 'Goal', offside: 'Offside', agree: 'Agree with the referee'};

let S = null, sel = null, tab = 'call', clockOffset = 0;

/* ---------------- 3D pitch ---------------- */
const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight); renderer.shadowMap.enabled = true; $('#view').appendChild(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe3f2'); scene.fog = new THREE.Fog('#cfe3f2', 300, 1100);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .1, 3000); camera.position.set(0, 40, 112);
scene.add(new THREE.HemisphereLight('#ffffff', '#7a8b6f', 1.7));
const sun = new THREE.DirectionalLight('#fff6e8', 2); sun.position.set(120, 240, -80); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -200, right: 200, top: 200, bottom: -200, far: 600}); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({color: '#b9c4a6'})); ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; scene.add(ground);
const stadium = makeStandIn({}); scene.add(stadium);
const orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * .46; orbit.minDistance = 30; orbit.maxDistance = 320; orbit.target.set(0, 0, -4);
const screen = stadium.getObjectByName('SCOREBOARD_SCREEN');
const FORM = [[-47, 0], [-32, -24], [-34, -8], [-34, 8], [-32, 24], [-14, -16], [-16, 0], [-14, 16], [6, -22], [10, 0], [6, 22]];
const tokens = []; const tokenGroup = new THREE.Group(); scene.add(tokenGroup);
function tokenTex(no, color, flag) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = color; x.fill(); x.lineWidth = 9; x.strokeStyle = '#fff'; x.stroke();
  x.fillStyle = '#fff'; x.font = '800 56px Manrope, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(no ?? '', 64, 68);
  if (flag) { x.fillStyle = flag === 'red' ? '#e11d48' : '#facc15'; x.fillRect(86, 8, 26, 36); x.strokeStyle = '#13233a'; x.lineWidth = 3; x.strokeRect(86, 8, 26, 36); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const ringMat = new THREE.MeshBasicMaterial({color: '#f2711c', transparent: true, opacity: .9});
const selRing = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.8, 40), ringMat); selRing.rotation.x = -Math.PI / 2; selRing.visible = false; scene.add(selRing);
const ball = new THREE.Mesh(new THREE.SphereGeometry(.7, 16, 12), new THREE.MeshStandardMaterial({color: '#fff'})); ball.castShadow = true; scene.add(ball);
function buildTokens() {
  tokens.forEach(t => tokenGroup.remove(t.sprite)); tokens.length = 0;
  [['home', 1], ['away', -1]].forEach(([side, dir]) => S.lineups[side].filter(p => !p.bench).forEach((p, k) => {
    const club = S.fixture[side], color = S.clubs[club].color, card = cardOf(p.id);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tokenTex(p.no, color, card), depthTest: true})); const ts = isPortrait() ? 6.4 : 4.2; sp.scale.set(ts, ts, 1);
    const b = FORM[(p.slot ?? k) % 11]; sp.userData = {p: {...p, club, side}, base: [b[0] * dir * .92, b[1] * dir], card};
    tokenGroup.add(sp); tokens.push({sprite: sp, p});
  }));
}
function cardOf(pid) { const e = S.events.filter(e => e.player_id === pid && (e.type === 'yellow' || e.type === 'red')); if (e.length) return e.some(x => x.type === 'red') ? 'red' : 'yellow';
  const c = S.crowd[pid]; return c ? (c.red ? 'red' : c.yellow ? 'yellow' : null) : null; }   // official first, then cards contributors have called
let ph = 0;
function moveTokens(dt) { const live = S?.fixture.st === 'live'; ph += live ? dt * .35 : 0; const sh = Math.sin(ph) * 12;
  tokens.forEach(({sprite}) => { const [bx, by] = sprite.userData.base; sprite.position.set(bx + (live ? sh : 0), 2.4, by + (live ? Math.sin(ph * 1.3 + by) * 3 : 0)); });
  ball.position.set(live ? sh * 1.5 + Math.cos(ph * 1.7) * 10 : 0, .7, live ? Math.sin(ph * 1.2) * 18 : 0);
  if (sel) { const t = tokens.find(t => t.p.id === sel.id); if (t) { selRing.visible = true; selRing.position.set(t.sprite.position.x, .12, t.sprite.position.z); } } else selRing.visible = false; }
const ray = new THREE.Raycaster(); let downAt = null;
renderer.domElement.addEventListener('pointerdown', e => downAt = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => { if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera); const h = ray.intersectObjects(tokenGroup.children, false)[0]; if (h) pickPlayer(h.object.userData.p); });
let last = performance.now();
function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; if (S) moveTokens(dt); orbit.update(); renderer.render(scene, camera); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
/* camera presets: landscape screens look across the pitch, portrait phones look down its length so the whole pitch fits */
const CAMS = {land: {tv: [0, 40, 112], high: [0, 140, 12], goal: [-118, 18, 0], corner: [60, 9, 44]}, port: {tv: [-128, 64, 0], high: [-38, 178, 0], goal: [-118, 18, 0], corner: [60, 9, 44]}};
const isPortrait = () => innerWidth / innerHeight < .8;
function setCam(k) { camera.position.set(...CAMS[isPortrait() ? 'port' : 'land'][k]); orbit.target.set(0, 0, isPortrait() && k === 'tv' ? 0 : -4); }
function fitView() { const ts = isPortrait() ? 6.4 : 4.2; tokens.forEach(t => t.sprite.scale.set(ts, ts, 1)); camera.aspect = innerWidth / innerHeight; camera.fov = isPortrait() ? 62 : 45; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
let wasPortrait = isPortrait(); fitView(); setCam('tv');
addEventListener('resize', () => { fitView(); if (wasPortrait !== isPortrait()) { wasPortrait = isPortrait(); setCam('tv'); } drawBar(); });
$('#cams').onclick = e => { const b = e.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam); };

/* ---------------- live minute ---------------- */
const minuteNow = () => { if (!S) return 0; if (S.fixture.st === 'ft') return 90; if (S.fixture.st !== 'live' || !S.kickoff_ts) return 0; return Math.max(0, Math.min(90, (Date.now() / 1000 - clockOffset - S.kickoff_ts) / 60)); };

/* ---------------- 3D match clock + hourglass ---------------- */
/* ---- the timeline bar: 3D icons, zoom segments, and close events grouped into one marker you can open ---- */
let zoom = [0, 90], zk = 'full';
const OFF3 = () => (S.tl && S.tl.length ? S.tl : S.events.map(e => ({minute: e.minute, extra: 0, kind: e.type, detail: '', club: e.club, player: e.name || '', assist: '', off: ''})))
  .map((e, i) => ({i, m: e.minute, x: e.extra || 0, t: e.minute + (e.extra || 0), kind: e.kind, d: e.detail || '', name: e.player || '', assist: e.assist || '', off: e.off || '', club: e.club}));
const TMX = () => Math.max(90, Math.ceil(Math.max(0, ...OFF3().map(e => e.t))));
const bpct = t => (t - zoom[0]) / (zoom[1] - zoom[0]) * 100;
const evT = e => e.x ? `${e.m}+${e.x}'` : `${e.m}'`;
const mmss = t => Number.isInteger(t) ? t + "'" : Math.floor(t) + ':' + String(Math.round(t % 1 * 60)).padStart(2, '0');
function drawBar() {
  if (!S) return; const pre = TL3D.presets(minuteNow(), TMX()).find(q => q[0] === zk); if (pre) zoom = pre[2];
  const [a, b] = zoom, w = Math.max(120, $('#clockbar').getBoundingClientRect().width - 20), span = b - a;
  const marks = TL3D.cluster(OFF3().filter(e => e.t >= a - .01 && e.t <= b + .01).map(e => ({t: e.t, e})), w, a, b, 30).map(g => { const t = g.reduce((n, x) => n + x.t, 0) / g.length;
    return g.length > 1 ? `<i class="cpeg3d" data-cl="${g.map(x => x.e.i).join(',')}" style="left:${bpct(t)}%"><s title="${g.length} events close together">${TL3D.icon('cluster', '', g.length)}</s></i>`
      : `<i class="cpeg3d" data-e="${g[0].e.i}" style="left:${bpct(t)}%"><s title="${esc(TL3D.LABEL(g[0].e.kind, g[0].e.d))} ${evT(g[0].e)}">${TL3D.icon(g[0].e.kind, g[0].e.d)}</s></i>`; }).join('');
  const crowd = (S.notes || []).filter(n => (n.minute || 0) >= a && (n.minute || 0) <= b).map(n => `<i class="cdot" style="left:${bpct(n.minute || 0)}%" title="${n.minute}' ${esc(n.by)}: ${esc(n.note)}"></i>`).join('');
  const dec = S.decisions.filter(d => d.minute >= a && d.minute <= b).map(d => `<i class="cdec" style="left:${bpct(d.minute)}%" title="${d.minute}' referee: ${DEC[d.decision]}"></i>`).join('');
  const step = span > 45 ? 15 : span > 20 ? 5 : span > 8 ? 1 : span > 3 ? .5 : .25, ticks = [];
  for (let n = Math.ceil(a / step - 1e-6); n * step <= b + 1e-6; n++) { const t = n * step; ticks.push(`<span class="cb-tick${t === 45 ? ' ht' : ''}" style="left:${bpct(t)}%"><em>${t === 45 && span > 45 ? 'HT' : mmss(t)}</em></span>`); }
  $('#clockbar').innerHTML = `<div class="cb3d"><div class="cb-track"><div class="cb-fill"></div><div class="cb-head"></div>${ticks.join('')}${crowd}${dec}${marks}</div></div>`;
  $('#cbctl').innerHTML = `<button class="cbc" data-zby="1.6" aria-label="Zoom out">−</button><button class="cbc" data-zby=".6" aria-label="Zoom in">+</button>`
    + TL3D.presets(minuteNow(), TMX()).filter(q => q[0] !== 'last').map(([k, l]) => `<button class="cbc ${zk === k ? 'on' : ''}" data-zk="${k}">${l.replace(' match', '').replace('1st half', '1H').replace('2nd half', '2H')}</button>`).join('');
  $('#cblegend').innerHTML = [['goal', 'Goal'], ['yellow', 'Yellow'], ['red', 'Red'], ['sub', 'Sub'], ['var', 'VAR']].map(([k, l]) => `<span>${TL3D.icon(k)}${l}</span>`).join('') + '<span><i style="background:#13233a"></i>Referee call</span><span><i style="background:#7c3aed"></i>Crowd note</span>';
  drawClock();
}
const popRow = e => `<button class="pp-row" data-pop="${e.i}"><span class="pp-i">${TL3D.icon(e.kind, e.d)}</span><span><b>${esc(TL3D.LABEL(e.kind, e.d))}</b><small>${esc(e.kind === 'sub' ? 'On ' + e.name : e.name)}</small></span><em>${evT(e)}</em></button>`;
function showPop(ids) {
  const all = OFF3(), list = ids.map(i => all[i]).filter(Boolean), pop = $('#cbpop'); if (!list.length) return;
  if (list.length > 1) pop.innerHTML = `<div class="pp-h"><span class="pp-i">${TL3D.icon('cluster', '', list.length)}</span><div><b>${list.length} events close together</b><small>${evT(list[0])} to ${evT(list[list.length - 1])}</small></div><button class="x" data-popx>✕</button></div>${list.map(popRow).join('')}<button class="btn primary" style="width:100%;margin-top:8px" data-popzoom="${list[0].t},${list[list.length - 1].t}">Zoom in on these</button>`;
  else { const e = list[0]; pop.innerHTML = `<div class="pp-h"><span class="pp-i">${TL3D.icon(e.kind, e.d)}</span><div><b>${esc(TL3D.LABEL(e.kind, e.d))}</b><small>${evT(e)} · ${esc(S.clubs[e.club]?.name || '')}</small></div><button class="x" data-popx>✕</button></div>
    ${e.kind === 'sub' ? `<p><b>On</b> ${esc(e.name)} · <b>Off</b> ${esc(e.off)}</p>` : `<p><b>${esc(e.name)}</b>${e.assist ? ` <small>Assist ${esc(e.assist)}</small>` : ''}</p>`}${e.d && e.kind !== 'sub' && !/^(Normal goal|Yellow card|Red card)$/.test(e.d) ? `<p><small>${esc(e.d)}</small></p>` : ''}`; }
  pop.classList.remove('hidden');
}
const barEl = $('#clockbar'), ctlEl = $('#cbctl'); let bdrag = null; const bpin = new Map();
ctlEl.addEventListener('click', e => { const z = e.target.closest('[data-zby]'), k = e.target.closest('[data-zk]');
  if (z) { const c = Math.min(Math.max(minuteNow(), zoom[0]), zoom[1]); zoom = TL3D.zoomBy(zoom, +z.dataset.zby, c, TMX()); zk = 'custom'; drawBar(); } else if (k) { zk = k.dataset.zk; drawBar(); } });
barEl.addEventListener('click', e => { if (Date.now() - (barEl._nc || 0) < 300) return; const p = e.target.closest('.cpeg3d'); if (p) showPop(p.dataset.cl ? p.dataset.cl.split(',').map(Number) : [+p.dataset.e]); });
$('#cbpop').addEventListener('click', e => { const r = e.target.closest('[data-pop]'), z = e.target.closest('[data-popzoom]');
  if (e.target.closest('[data-popx]')) $('#cbpop').classList.add('hidden'); else if (r) showPop([+r.dataset.pop]);
  else if (z) { const [t0, t1] = z.dataset.popzoom.split(',').map(Number), mid = (t0 + t1) / 2, half = Math.max(.3, (t1 - t0) / 2 * 1.5 + .15); zoom = TL3D.clamp([mid - half, mid + half], TMX()); zk = 'custom'; $('#cbpop').classList.add('hidden'); drawBar(); } });
barEl.addEventListener('pointerdown', e => { if (e.target.closest('.cpeg3d')) return; bpin.set(e.pointerId, e.clientX); bdrag = {x: e.clientX, z: zoom.slice(), w: Math.max(120, barEl.getBoundingClientRect().width - 20), moved: false, d0: 0}; });
addEventListener('pointermove', e => { if (!bdrag || !bpin.has(e.pointerId)) return; bpin.set(e.pointerId, e.clientX);
  if (bpin.size === 2) { const [x1, x2] = [...bpin.values()], d = Math.abs(x1 - x2); if (!bdrag.d0) bdrag.d0 = d; if (bdrag.d0 > 20 && d > 20) { const sp = bdrag.z[1] - bdrag.z[0], c = (bdrag.z[0] + bdrag.z[1]) / 2, ns = sp * bdrag.d0 / d; zoom = TL3D.clamp([c - ns / 2, c + ns / 2], TMX()); zk = 'custom'; bdrag.moved = true; drawBar(); } return; }
  const dx = e.clientX - bdrag.x; if (Math.abs(dx) > 6) bdrag.moved = true;
  if (bdrag.moved) { const sp = bdrag.z[1] - bdrag.z[0], dm = -dx / bdrag.w * sp; zoom = TL3D.clamp([bdrag.z[0] + dm, bdrag.z[1] + dm], TMX()); zk = 'custom'; drawBar(); } });
const bEnd = e => { bpin.delete(e.pointerId); if (bdrag && !bpin.size) { if (bdrag.moved) barEl._nc = Date.now(); bdrag = null; } };
addEventListener('pointerup', bEnd); addEventListener('pointercancel', bEnd);
barEl.addEventListener('wheel', e => { e.preventDefault(); const r = barEl.getBoundingClientRect(), c = zoom[0] + Math.min(1, Math.max(0, (e.clientX - r.left - 10) / (r.width - 20))) * (zoom[1] - zoom[0]);
  zoom = TL3D.zoomBy(zoom, e.deltaY > 0 ? 1.25 : .8, c, TMX()); zk = 'custom'; drawBar(); }, {passive: false});
function drawClock() { if (!S) return; const m = minuteNow();
  const f = $('.cb-fill'), hd = $('.cb-head'); if (f) { const pp = Math.max(0, Math.min(100, bpct(m))); f.style.width = pp + '%'; hd.style.left = pp + '%'; hd.style.display = m < zoom[0] || m > zoom[1] ? 'none' : ''; }
  const left = Math.max(0, 90 - m), mm = Math.floor(left), ss = Math.floor((left - mm) * 60);
  $('#hg-left').textContent = S.fixture.st === 'ns' ? 'Not started' : S.fixture.st === 'ft' ? 'Full time' : `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  $('#hg-played').textContent = S.fixture.st === 'live' ? `${Math.floor(m)}' played` : S.fixture.st === 'ft' ? '90\'' : '0\'';
  const top = 1 - m / 90, bot = m / 90;
  $('#sand-top').setAttribute('y', 8 + 40 * (1 - top)); $('#sand-top').setAttribute('height', 40 * top);
  $('#sand-bot').setAttribute('y', 92 - 40 * bot); $('#sand-bot').setAttribute('height', 40 * bot);
  $('#hg').classList.toggle('running', S.fixture.st === 'live');
  $('#sc-min').textContent = S.fixture.st === 'live' ? `${Math.floor(m)}'` : S.fixture.st === 'ft' ? 'FT' : 'Not started'; }
setInterval(drawClock, 1000);

/* ---------------- data ---------------- */
async function load() {
  let j; try { j = await api(`/api/fixtures/${FID}/live`); } catch (e) { toast(e.message); return; }
  const first = !S; clockOffset = Date.now() / 1000 - j.server_ts; const oldEv = S ? JSON.stringify([S.events, S.crowd]) : ''; S = j;
  const f = S.fixture, H = S.clubs[f.home], A = S.clubs[f.away];
  $('#sc-home').innerHTML = `<i style="background:${H.color}"></i>${esc(H.name)}`; $('#sc-away').innerHTML = `${esc(A.name)}<i style="background:${A.color}"></i>`; $('#sc-score').textContent = `${f.hs} – ${f.as}`;
  $('#sc-venue').innerHTML = `<a href="/stadium/${esc(S.venue.id)}">${esc(S.venue.name)}</a> · ${esc(f.day)}${f.cup ? ' · Cup' : ''}`;
  if (screen) { screen.material.map = canvasTex([f.st === 'live' ? `LIVE · ${Math.floor(minuteNow())}'` : f.st === 'ft' ? 'FULL TIME' : 'KICK-OFF SOON', `${H.sh} ${f.hs} – ${f.as} ${A.sh}`, S.venue.name]); screen.material.needsUpdate = true; }
  if (first || oldEv !== JSON.stringify([S.events, S.crowd])) buildTokens();
  $('#count').textContent = `${S.counts.contributors} contributors · ${S.counts.contributions} calls`;
  drawBar(); renderPanel(); if (S.me.is_admin) renderAdmin(); }
load(); setInterval(load, 5000);

/* ---------------- right panel ---------------- */
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b)); renderPanel(); });
const allPlayers = () => S ? ['home', 'away'].flatMap(side => S.lineups[side].filter(p => !p.bench).map(p => ({...p, club: S.fixture[side], side}))) : [];
function pickPlayer(p) { document.dispatchEvent(new CustomEvent('mc:call')); sel = p; tab = 'call'; document.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x.dataset.tab === 'call')); renderPanel(); }
const keep = () => { const a = document.activeElement; return a && a.closest && a.closest('#p-body') && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
function renderPanel() { if (!S || keep()) return; const b = $('#p-body'); const C = S.me.can_contribute;
  const gate = C ? '' : `<div class="card" style="background:#13233a;color:#fff"><b>You're following as a ${esc(S.me.role)}</b><p class="sub" style="color:#cbd5e1;margin-top:4px">Contributors make calls during the game. Ask League HQ to turn your account into a contributor account.</p></div>`;
  if (tab === 'call') { const ps = allPlayers(), crowd = sel ? S.crowd[sel.id] || {yellow: 0, red: 0} : null;
    b.innerHTML = gate + `<div class="card"><div class="eyebrow">1 · Tap a player on the pitch</div>${sel ? `<div class="tl-who" style="margin:4px 0"><span class="av" style="background:${S.clubs[sel.club].color}">${esc(sel.no)}</span><div><b>${esc(sel.name)}</b><small>${esc(S.clubs[sel.club].name)} · ${sel.pos}</small></div></div><p class="sub">Crowd so far: <b>${crowd.yellow}</b> yellow · <b>${crowd.red}</b> red</p>` : '<p class="sub">Or pick from the list:</p>'}
      <select id="c-player"><option value="">Choose a player</option>${ps.map(p => `<option value="${p.id}"${sel && sel.id === p.id ? ' selected' : ''}>${esc(S.clubs[p.club].sh)} #${esc(p.no)} ${esc(p.name)}</option>`).join('')}</select></div>
      <div class="card"><div class="eyebrow">2 · Your call at ${Math.floor(minuteNow())}'</div><div class="cardbtns"><button class="ycard" data-card="yellow" ${C ? '' : 'disabled'}>Yellow card</button><button class="rcard" data-card="red" ${C ? '' : 'disabled'}>Red card</button></div>
      <label>What did you see?</label><textarea id="c-note" rows="2" placeholder="e.g. Late tackle from behind on the halfway line" ${C ? '' : 'disabled'}></textarea><button class="btn wide" id="c-note-go" style="margin-top:8px" ${C ? '' : 'disabled'}>Log it at ${Math.floor(minuteNow())}'</button>
      <p class="sub" style="margin-top:6px">Your calls count straight away. A moderator confirms the ones that match the referee.</p></div>
      <div class="card"><div class="eyebrow">Your calls</div>${S.mine.map(c => `<div class="row"><span>${c.minute ?? ''}' · ${c.kind === 'card' ? DEC[c.choice] + ' · ' + esc(allPlayers().find(p => p.id === c.player_id)?.name || '') : c.kind === 'verdict' ? 'Verdict: ' + DEC[c.choice] : c.kind === 'clip' ? 'Clip' : esc(c.note)}</span><span class="pill ${c.status === 'confirmed' ? 'ok' : c.status === 'reviewed' ? 'no' : ''}">${c.status}</span></div>`).join('') || '<p class="sub">Nothing yet.</p>'}</div>`;
    $('#c-player').onchange = e => { const p = allPlayers().find(x => x.id == e.target.value); sel = p || null; renderPanel(); }; }
  else if (tab === 'ref') {
    b.innerHTML = gate + (S.decisions.length ? S.decisions.slice().reverse().map(d => { const tot = Object.values(d.votes).reduce((a, n) => a + n, 0) || 0;
      const opts = ['agree', 'yellow', 'red', 'no_foul', 'penalty'].filter(o => o !== d.decision);
      return `<div class="card"><div class="row" style="margin:0"><div class="eyebrow" style="margin:0">${d.minute}' · referee</div>${d.confirmed ? `<span class="pill ok">confirmed · ${d.agreed} of ${d.total} agreed</span>` : '<span class="pill">open</span>'}</div>
        <h3 style="margin:6px 0 2px">${DEC[d.decision]}${d.player ? ' · ' + esc(d.player) : ''}</h3>${d.description ? `<p class="sub">${esc(d.description)}</p>` : ''}
        <p class="sub" style="margin:4px 0 8px"><b>${d.matching_cards}</b> contributors gave the same card in the app before it was confirmed.</p>
        <div class="eyebrow">What should the call have been?</div>${opts.map(o => { const n = d.votes[o] || 0, pc = tot ? Math.round(n / tot * 100) : 0; return `<button class="vote${d.mine === o ? ' mine' : ''}" data-vote="${o}" data-dec="${d.id}" ${C ? '' : 'disabled'}><span class="vbar" style="width:${pc}%"></span><span class="vt">${DEC[o]}</span><b>${pc}%</b></button>`; }).join('')}
        <p class="sub">${tot} vote${tot === 1 ? '' : 's'}</p></div>`; }).join('') : '<div class="card"><p class="sub">No referee decisions recorded yet. They appear here as the moderator enters them.</p></div>'); }
  else if (tab === 'clips') {
    b.innerHTML = `${S.me.can_contribute ? `<div class="card"><div class="eyebrow">Cut a clip</div><label>YouTube link</label><input id="k-url" placeholder="https://youtu.be/…"><div class="coords"><div><label>Start (seconds)</label><input id="k-s" type="number" min="0" value="0"></div><div><label>End (seconds)</label><input id="k-e" type="number" min="1" value="15"></div></div><label>What happens</label><input id="k-note" placeholder="e.g. The penalty shout, 34'"><button class="btn primary wide" id="k-go" style="margin-top:10px">Add the clip at ${Math.floor(minuteNow())}'</button></div>` : gate}
      ${S.clips.map(c => `<div class="card"><div class="row" style="margin:0"><div class="eyebrow" style="margin:0">${c.minute ?? ''}' · ${esc(c.by)}</div><span class="pill ${c.status === 'confirmed' ? 'ok' : ''}">${c.status}</span></div>${c.note ? `<p style="font-weight:700;color:var(--ink);margin:4px 0">${esc(c.note)}</p>` : ''}<div class="yt" data-yt="${esc(c.yt)}" data-s="${c.start}" data-e="${c.end}"><button class="btn primary">▶ Play here (${c.end - c.start}s)</button></div>${S.me.is_admin ? `<div class="chips" style="margin-top:6px"><button class="chip" data-clip="${c.id}" data-st="confirmed">Approve</button><button class="chip" data-clip="${c.id}" data-st="rejected">Remove</button></div>` : ''}</div>`).join('') || '<div class="card"><p class="sub">No clips yet.</p></div>'}`; }
  else if (tab === 'feed') {
    const items = [...S.events.map(e => ({m: e.minute, h: `<b>${e.type === 'goal' ? 'Goal' : e.type === 'red' ? 'Red card' : 'Yellow card'}</b> · ${esc(e.name)} <span class="pill">official</span>`})),
      ...S.notes.map(n => ({m: n.minute, h: `${esc(n.note)} <small class="sub">· ${esc(n.by)}</small>`})),
      ...S.decisions.map(d => ({m: d.minute, h: `<b>Referee:</b> ${DEC[d.decision]}${d.player ? ' · ' + esc(d.player) : ''}`}))].sort((a, b) => (b.m ?? 0) - (a.m ?? 0));
    b.innerHTML = `<div class="card">${items.map(i => `<div class="feed"><span class="fm">${i.m ?? ''}'</span><span>${i.h}</span></div>`).join('') || '<p class="sub">Nothing yet.</p>'}</div>`; } }
$('#p-body').addEventListener('click', async e => { const t = e.target;
  try {
    if (t.closest('[data-card]')) { if (!sel) return toast('Tap a player first'); await api(`/api/fixtures/${FID}/contribute`, {kind: 'card', player_id: sel.id, choice: t.closest('[data-card]').dataset.card}); toast('Your call is in'); load(); }
    else if (t.id === 'c-note-go') { await api(`/api/fixtures/${FID}/contribute`, {kind: 'note', note: $('#c-note').value, player_id: sel?.id}); $('#c-note').value = ''; toast('Logged'); t.blur(); load(); }
    else if (t.closest('[data-vote]')) { const v = t.closest('[data-vote]'); await api(`/api/fixtures/${FID}/contribute`, {kind: 'verdict', decision_id: +v.dataset.dec, choice: v.dataset.vote}); toast('Verdict saved'); load(); }
    else if (t.id === 'k-go') { await api(`/api/fixtures/${FID}/contribute`, {kind: 'clip', url: $('#k-url').value, start: $('#k-s').value, end: $('#k-e').value, note: $('#k-note').value}); toast('Clip added'); t.blur(); load(); }
    else if (t.closest('[data-clip]')) { const c = t.closest('[data-clip]'); await api(`/api/contributions/${c.dataset.clip}/status`, {status: c.dataset.st}); load(); }
    else if (t.closest('.yt button')) { const y = t.closest('.yt'); y.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(y.dataset.yt)}?start=${+y.dataset.s}&end=${+y.dataset.e}&autoplay=1&rel=0&modestbranding=1" title="Match clip" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`; }
  } catch (err) { toast(err.message); } });

/* ---------------- admin: match control + record the referee's call ---------------- */
function renderAdmin() { const box = $('#admin'); if (keep() && box.contains(document.activeElement)) return; box.classList.remove('hidden'); document.querySelector('[data-dock=cam] span').textContent = 'Control'; const ps = allPlayers();
  box.innerHTML = `<div class="eyebrow">Admin · match control</div><div class="chips"><button class="chip primary" data-ctl="start">${S.fixture.st === 'live' ? 'Restart' : 'Start now'}</button><button class="chip" data-ctl="end">Full time</button></div>
    <select id="a-player" style="margin-top:8px"><option value="">Player…</option>${ps.map(p => `<option value="${p.id}">${esc(S.clubs[p.club].sh)} #${esc(p.no)} ${esc(p.name)}</option>`).join('')}</select>
    <div class="chips" style="margin-top:6px"><button class="chip" data-ctl="goal">Goal</button><button class="chip" data-ctl="yellow">Yellow</button><button class="chip" data-ctl="red">Red</button></div>
    <div class="eyebrow" style="margin-top:10px">Record the referee's call</div><select id="a-dec">${Object.entries(DEC).filter(([k]) => k !== 'agree').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    <input id="a-desc" placeholder="Short description (optional)" style="margin-top:6px"><button class="btn wide" id="a-dec-go" style="margin-top:6px">Record at ${Math.floor(minuteNow())}'</button>
    <a class="btn wide" href="/admin" style="margin-top:6px">Open moderation</a>`; }
$('#admin').addEventListener('click', async e => { const t = e.target; try {
  if (t.closest('[data-ctl]')) { const a = t.closest('[data-ctl]').dataset.ctl; await api(`/api/fixtures/${FID}/control`, {action: a, player_id: $('#a-player').value}); toast(a === 'start' ? 'Kick-off!' : a === 'end' ? 'Full time' : 'Recorded'); load(); }
  else if (t.id === 'a-dec-go') { await api(`/api/fixtures/${FID}/decisions`, {minute: Math.floor(minuteNow()), player_id: $('#a-player').value, decision: $('#a-dec').value, description: $('#a-desc').value}); toast('Referee call recorded: contributors can now vote'); load(); }
} catch (err) { toast(err.message); } });
window.__ligi = {pickPlayer: i => pickPlayer(allPlayers()[i]), tab: t => document.querySelector(`[data-tab="${t}"]`).click()};
