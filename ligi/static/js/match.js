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
addEventListener('resize', () => { fitView(); if (wasPortrait !== isPortrait()) { wasPortrait = isPortrait(); setCam('tv'); } drawClock(); });
$('#cams').onclick = e => { const b = e.target.closest('[data-cam]'); if (b) setCam(b.dataset.cam); };

/* ---------------- live minute ---------------- */
const minuteNow = () => { if (!S) return 0; if (S.fixture.st === 'ft') return 90; if (S.fixture.st !== 'live' || !S.kickoff_ts) return 0; return Math.max(0, Math.min(90, (Date.now() / 1000 - clockOffset - S.kickoff_ts) / 60)); };

/* ---------------- 3D match clock + hourglass ---------------- */
function drawClock() { if (!S) return; const m = minuteNow(), pct = m / 90 * 100;
  const evs = S.events.map(e => `<i class="cpeg ${e.type}" style="left:${Math.min(100, e.minute / 90 * 100)}%;--c:${e.type === 'goal' ? S.clubs[e.club]?.color || '#f2711c' : e.type === 'red' ? '#e11d48' : '#facc15'}" title="${e.minute}' ${e.type} · ${esc(e.name)}"><b>${e.type === 'goal' ? '⚽' : ''}</b></i>`).join('');
  const crowd = (S.notes || []).map(n => `<i class="cdot" style="left:${Math.min(100, (n.minute || 0) / 90 * 100)}%" title="${n.minute}' ${esc(n.by)}: ${esc(n.note)}"></i>`).join('');
  const dec = S.decisions.map(d => `<i class="cdec" style="left:${Math.min(100, d.minute / 90 * 100)}%" title="${d.minute}' referee: ${DEC[d.decision]}"></i>`).join('');
  $('#clockbar').innerHTML = `<div class="cb3d"><div class="cb-track"><div class="cb-fill" style="width:${pct}%"></div><div class="cb-head" style="left:${pct}%"></div>${[15, 30, 45, 60, 75].map(t => `<span class="cb-tick${t === 45 ? ' ht' : ''}" style="left:${t / 90 * 100}%"><em>${t === 45 ? 'HT' : t + "'"}</em></span>`).join('')}${crowd}${dec}${evs}</div></div>`;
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
  drawClock(); renderPanel(); if (S.me.is_admin) renderAdmin(); }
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
