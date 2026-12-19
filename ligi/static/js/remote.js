const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ICON = {
  menu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h10M4 17h16"/></svg>',
  feed: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="4"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  tl: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12h18"/><circle cx="7" cy="12" r="2" fill="currentColor"/><path d="M12 7v10M17 9v6"/></svg>',
  ppl: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5"/></svg>',
  map: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13M15 6.5v13"/></svg>',
  pitch: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.5"/></svg>',
  heart: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.2 0 3.6 1.2 5.2 3 1.6-1.8 3-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  chat: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  back: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
  search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
  cal: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
  shield: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/></svg>',
  gear: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
};
const G = {   // call keys: id, label, glyph
  yellow: ['Yellow', '<i class="cardg" style="background:#facc15"></i>'],
  red: ['Red', '<i class="cardg" style="background:#e11d48"></i>'],
  foul: ['Foul', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2"><path d="M3 10h9l6-3v8l-6-3H3z"/><circle cx="7" cy="15" r="3"/></svg>'],
  penalty: ['Penalty', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2"><path d="M3 5h18v10H3z"/><circle cx="12" cy="19" r="2" fill="#13233a"/></svg>'],
  corner: ['Corner', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2"><path d="M6 21V3"/><path d="M6 4h11l-3 3.5 3 3.5H6" fill="#f2711c" stroke="#f2711c"/><path d="M3 21h8"/></svg>'],
  offside: ['Offside', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2"><path d="M7 21V3"/><path d="M7 4h10v7H7" fill="#facc15"/><path d="M7 4l10 7M17 4 7 11" stroke="#e11d48" stroke-width="1.6"/></svg>'],
  freekick: ['Free kick', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2"><circle cx="6" cy="17" r="3"/><path d="M9 15c4-6 8-8 12-8" stroke-dasharray="2 2.5"/></svg>'],
  goal: ['Goal', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2"><path d="M3 19V6h18v13"/><path d="M3 10h18M3 14h18M9 6v13M15 6v13" stroke-width="1" opacity=".5"/><circle cx="16" cy="15" r="2.6" fill="#fff"/></svg>'],
  great: ['Great play', '<svg width="22" height="22" viewBox="0 0 24 24" fill="#f2711c"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>'],
  keypass: ['Key pass', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="17" r="2"/><path d="M7 15.5 18 6"/><path d="M13 6h5v5"/></svg>'],
  save: ['Save', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2" stroke-linejoin="round"><path d="M7 21v-6L4 11V7a1.5 1.5 0 013 0v3V4.5a1.5 1.5 0 013 0V10V3.5a1.5 1.5 0 013 0V10V5a1.5 1.5 0 013 0v9c0 3-2 5-4 7z"/></svg>'],
  dive: ['Dive', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#13233a" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="5" r="2"/><path d="M14 8 7 13l-4-1M14 8l2 6 5 3M9 21l3-5"/></svg>'],
};
const CALL_ORDER = ['yellow', 'red', 'foul', 'penalty', 'corner', 'offside', 'freekick', 'goal', 'great', 'keypass', 'save', 'dive'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const FID = JSON.parse(document.getElementById('cfg').textContent).fid;
const CSRF = document.querySelector('meta[name=csrf]').content;
const CLUBS = {}, PL = [], OFFICIAL = [], CARDS = {}, FANCARD = {};   // CARDS: official cards; FANCARD: cards fans have called
const FX = {st: 'ns', hs: 0, as: 0, home: '', away: '', open: false, closes: null}, ME = {id: 0, admin: false};
let NOW = 0, SKEW = 0;   // match clock in seconds, and server time minus this device's time
const P = id => PL.find(p => p.id === String(id));
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const DEC = {yellow: 'a yellow card', red: 'a red card', penalty: 'a penalty', no_foul: 'no foul', goal: 'a goal', offside: 'offside'};
const FORM = [[-47, 0], [-32, -24], [-34, -8], [-34, 8], [-32, 24], [-14, -16], [-16, 0], [-14, 16], [6, -22], [10, 0], [6, 22]];   // starting slot -> metres from own goal, across the pitch
const GOOD = new Set(['great', 'keypass', 'goal', 'save']), BAD = new Set(['foul', 'dive', 'yellow', 'red']);
const api = async (url, body) => {
  const r = await fetch(url, body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': CSRF}, body: JSON.stringify(body)});
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong. Reload the page.'); return j;
};
/* the match video. In the real app these are fields on each match record:
   yt = YouTube video id, k1 = video second where the 1st half kicks off, k2 = where the 2nd half starts, lead = seconds of build-up before the play */
const MATCH = {on: false, yt: '', k1: 0, k2: 0, lead: 10};
const ytAt = t => Math.max(0, (t < 2700 ? MATCH.k1 + t : MATCH.k2 + (t - 2700)) - MATCH.lead);
const ytURL = t => `https://www.youtube.com/watch?v=${MATCH.yt}&t=${ytAt(t)}s`;
const hms = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const MATCHK = {goal: e => e.type === 'goal', yellow: e => e.type === 'yellow', red: e => e.type === 'red', foul: e => e.type === 'yellow' || e.type === 'red',
  penalty: e => (e.type === 'var' && /penalty/i.test(e.d)) || (e.type === 'goal' && e.d === 'Penalty'), offside: e => e.type === 'var' && /offside/i.test(e.d)};
const officialFor = x => { let best = null; if (MATCHK[x.call]) OFFICIAL.forEach(e => { const dd = Math.abs(e.t - x.t); if (MATCHK[x.call](e) && dd <= 120 && (!best || dd < best.dd)) best = {e, dd}; }); return best && best.e; };
const evClock = e => e.x ? `${e.m}+${e.x}'` : `${e.m}'`;
const TMAX = () => Math.max(90, Math.ceil(Math.max(NOW, ...OFFICIAL.map(e => e.t)) / 60));
function playInfo(key) {
  if (key[0] === 'o') { const e = OFFICIAL[+key.slice(1)]; return {t: e.t, pid: e.pid, kind: e.type, ev: e, title: TL3D.LABEL(e.type, e.d)}; }
  const x = POSTS.find(z => String(z.id) === key.slice(1)); return {t: x.t, pid: x.pid, kind: x.call, fc: x, title: callLabel(x.call) + ' · fan call', text: x.text, who: x.who};
}
let ACT = Array(91).fill(0), PEAK = 3;   // calls per minute, and the count that makes a minute a peak
const AV = ['#0ea5e9', '#8b5cf6', '#14a874', '#e11d48', '#f59e0b', '#13233a', '#ec4899'];
let POSTS = [], REMOVED = [], REVIEW = null;
const LIKED = new Set();
const CAMS = {broadcast: ['Wide', 'M4 8h16v10H4z'], tactical: ['Top', 'M4 4h16v16H4zM12 4v16M4 12h16'], goal: ['Goal', 'M5 18V8h14v10M9 8v10M15 8v10'], follow: ['Follow', 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 9a3 3 0 100 6 3 3 0 000-6z']};
const CAMT = {broadcast: {rx: 52, rz: 0, s: 1, ty: 0}, tactical: {rx: 0, rz: 0, s: .86, ty: 0}, goal: {rx: 66, rz: 0, s: 1.25, ty: 60}, follow: {rx: 56, rz: -28, s: 1.6, ty: 40}};
const callLabel = c => G[c][0];
const nf = n => n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);


const SYMWIN = 600;   // a play symbol stays on the player for 10 match minutes
const symBadge = (id, at) => { const x = POSTS.filter(c => c.pid === id && c.call !== 'yellow' && c.call !== 'red' && c.t <= at && at - c.t <= SYMWIN).sort((a, b) => b.t - a.t)[0];
  return x ? `<i class="sym" title="${callLabel(x.call)}">${G[x.call][1].replace(/width="22" height="22"/, 'width="11" height="11"')}</i>` : ''; };
const cardBadge = id => { const k = CARDS[id] || FANCARD[id]; return k ? `<i class="card ${CARDS[id] ? '' : 'fan'}" title="${CARDS[id] ? 'Official card' : 'Card called by fans'}" style="background:${k === 'red' ? '#e11d48' : '#facc15'}"></i>` : ''; };
function place(p, side) {   // starting slot -> percent position on the 2D pitch; the away side plays the other way
  const [fx, z] = FORM[p.slot] || [0, 0]; let x = 50 + z / 68 * 100, y = 50 - fx * .95;
  return side === 'away' ? {x: 100 - x, y: 100 - y} : {x, y};
}
const hex = c => /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#64748b';
function apply(d) {
  const f = d.fixture; Object.assign(FX, {st: f.st, hs: f.hs, as: f.as, home: f.home, away: f.away, open: d.rules.open, closes: d.rules.closes_ts});
  ME.id = d.me.id; ME.admin = d.me.is_admin; SKEW = d.server_ts - Date.now() / 1000; NOW = d.t;
  Object.keys(CLUBS).forEach(k => delete CLUBS[k]);
  [f.home, f.away].forEach(k => CLUBS[k] = {name: esc(d.clubs[k].name), short: esc(d.clubs[k].short), color: hex(d.clubs[k].color)});
  PL.length = 0; d.players.forEach(p => PL.push({id: String(p.id), club: p.club, no: p.no, name: esc(p.name), pos: esc(p.pos), bench: !!p.bench, ...place(p, p.club === f.home ? 'home' : 'away')}));
  OFFICIAL.length = 0; Object.keys(CARDS).forEach(k => delete CARDS[k]);
  const src = d.tl && d.tl.length ? d.tl : d.events.map(e => ({minute: e.minute, extra: 0, kind: e.type, detail: '', club: (P(e.player_id) || {}).club, player_id: e.player_id, player: '', assist: '', off: ''}));
  src.forEach(e => { const p = e.player_id != null ? P(e.player_id) : null, club = e.club || (p && p.club) || f.home;
    OFFICIAL.push({i: OFFICIAL.length, m: e.minute, x: e.extra || 0, s: 0, t: (e.minute + (e.extra || 0)) * 60, type: e.kind, d: e.detail, pid: p ? p.id : null, name: p ? p.name : esc(e.player), assist: esc(e.assist), off: esc(e.off), club,
      cr: e.detail === 'Own goal' ? (club === f.home ? f.away : f.home) : club});
    if (p && e.kind === 'red') CARDS[p.id] = 'red'; else if (p && e.kind === 'yellow' && !CARDS[p.id]) CARDS[p.id] = 'yellow'; });
  const ini = n => esc(n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase());
  const mapCall = c => { const n = c.agree + c.disagree;
    return {id: c.id, who: esc(c.who), ini: ini(c.who), t: c.t, pid: String(c.pid), call: c.call, text: esc(c.text), live: c.live, likes: c.likes, agree: n ? Math.round(c.agree / n * 100) : 50, votes: n, mine: c.mine,
      hid: !!c.hid, comments: (c.comments || []).map(m => ({id: m.id, who: esc(m.who), ini: ini(m.who), text: esc(m.text), at: m.at}))}; };
  POSTS = d.calls.filter(c => P(c.pid)).map(mapCall); REMOVED = (d.removed || []).filter(c => P(c.pid)).map(mapCall);
  Object.keys(FANCARD).forEach(k => delete FANCARD[k]);
  POSTS.forEach(x => { if (x.call === 'red') FANCARD[x.pid] = 'red'; else if (x.call === 'yellow' && !FANCARD[x.pid]) FANCARD[x.pid] = 'yellow'; });
  LIKED.clear(); POSTS.forEach(x => x.mine.includes('like') && LIKED.add(x.id));
  ACT = Array(91).fill(0); POSTS.forEach(x => ACT[Math.min(90, Math.floor(x.t / 60))]++); PEAK = Math.max(3, Math.ceil(Math.max(...ACT) * .7));
  const v = d.video; Object.assign(MATCH, v ? {on: true, yt: v.yt, k1: v.k1, k2: v.k2 ?? v.k1 + 3600, lead: v.lead} : {on: false});
  const r = d.review, rp = r && r.player_id != null && P(r.player_id);
  REVIEW = r ? {id: r.id, q: `${r.minute}' · Referee gave ${DEC[r.decision] || 'a decision'}${rp ? ` on #${rp.no} ${rp.name}` : ''}`, yes: r.yes, no: r.no, mine: r.mine} : null;
}
async function refresh() { apply(await api(`/api/fixtures/${FID}/remote`)); }
const fanScore = id => { let g = 0, b = 0; POSTS.filter(x => x.pid === id).forEach(x => { if (GOOD.has(x.call)) g += x.likes + 1; else if (BAD.has(x.call)) b += x.likes + 1; }); return g + b ? (5 + 5 * g / (g + b)).toFixed(1) : '–'; };
const callsOn = id => POSTS.filter(x => x.pid === id).length;
const agreePct = id => { const v = POSTS.filter(x => x.pid === id && x.votes); return v.length ? Math.round(v.reduce((a, x) => a + x.agree, 0) / v.length) + '%' : '–'; };
const vsw = cur => `<span class="vsw mi" role="group" aria-label="Match view"><a class="${cur === 'remote' ? 'on' : ''}" href="/match/${FID}">Remote</a><a class="${cur === '3d' ? 'on' : ''}" href="/match/${FID}/3d">3D</a></span>`;
const callsShort = () => FX.st === 'live' ? 'Live · calls open' : FX.st === 'ns' ? 'Not started' : FX.open ? 'Calls open' : 'Read-only';
const postT = S => FX.st === 'live' ? NOW : S.tlT;
function callsNote() {
  if (FX.st === 'ns') return 'Calls open when the match starts';
  if (FX.st === 'live') return 'Live · calls open';
  if (!FX.open) return 'Read-only · calls are closed';
  if (FX.closes) { const s = Math.max(0, FX.closes - (Date.now() / 1000 + SKEW)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return `Calls open · ${h ? h + 'h ' : ''}${m}m left`; }
  return 'Calls open';
}

function pitchHTML(S) {
  const at = FX.st === 'live' ? NOW : S.tlT;
  const L = (s) => `<i class="ln" style="${s}"></i>`;
  return `<div class="plane">${L('inset:0;border-radius:4px')}${L('left:0;right:0;top:50%;height:0;border-width:2px 0 0')}${L('left:50%;top:50%;width:76px;height:76px;margin:-38px;border-radius:50%')}
    ${L('left:22%;right:22%;top:0;height:16%;border-top:0')}${L('left:36%;right:36%;top:0;height:6%;border-top:0')}${L('left:22%;right:22%;bottom:0;height:16%;border-bottom:0')}${L('left:36%;right:36%;bottom:0;height:6%;border-bottom:0')}
    ${L('left:50%;top:16%;width:40px;height:20px;margin-left:-20px;border-radius:0 0 40px 40px;border-top:0;transform:translateY(-1px)')}${L('left:50%;bottom:16%;width:40px;height:20px;margin-left:-20px;border-radius:40px 40px 0 0;border-bottom:0')}
    ${PL.filter(p => !p.bench).map(p => `<div class="tok" data-pid="${p.id}" style="left:${p.x}%;top:${p.y}%"><span class="nm">#${p.no} ${p.name}</span><div class="disc" style="background:${CLUBS[p.club].color}">${p.no}${cardBadge(p.id)}${symBadge(p.id, at)}</div><i class="stem"></i></div>`).join('')}
    <i class="ball" style="left:58%;top:47%"></i></div>`;
}
function setCam(root, cam) {
  const t = CAMT[cam], plane = $('.plane', root); if (!plane) return;
  plane.style.transform = `translateY(${t.ty}px) rotateX(${t.rx}deg) rotateZ(${t.rz}deg) scale(${t.s})`;
  const back = `rotateZ(${-t.rz}deg) rotateX(${-t.rx}deg) scale(${1 / Math.sqrt(t.s)})`;
  $$('.tok,.ball', plane).forEach(el => el.style.transform = back);
  $$('.cam', root).forEach(b => b.classList.toggle('on', b.dataset.cam === cam));
}
function camsHTML(cls) { return `<div class="${cls} mi">${Object.entries(CAMS).map(([k, [l, d]]) => `<button class="cam" data-cam="${k}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="${d}"/></svg>${l}</button>`).join('')}</div>`; }
function reviewHTML(extra = '') {
  if (!REVIEW) return '';
  const tot = REVIEW.yes + REVIEW.no, y = tot ? Math.round(REVIEW.yes / tot * 100) : 50;
  return `<div class="review mi ${extra}"><div class="eyebrow" style="color:#e11d48">● Referee review</div><div class="t">${REVIEW.q}</div>
    <div class="vbtns"><button data-rv="yes" class="${REVIEW.mine === 'yes' ? 'on' : ''}">Agree</button><button data-rv="no" class="${REVIEW.mine === 'no' ? 'on' : ''}">Disagree</button></div>
    <div class="vbar"><i style="width:${y}%;background:var(--or)"></i><i style="width:${100 - y}%;background:#94a3b8"></i></div><div class="pc"><span>${y}% agree</span><span>${nf(tot)} fans</span></div></div>`;
}
function remoteHTML(S) {
  const p = P(S.sel); if (!p) return '';
  const mine = POSTS.filter(x => x.pid === p.id && !x.ad), by = {}; mine.forEach(x => by[x.call] = (by[x.call] || 0) + 1);
  const crowd = by;
  return `<div class="grab"></div><div class="who"><span class="av" style="background:${CLUBS[p.club].color}">${p.no}</span><div><b>${p.name}</b><small>${CLUBS[p.club].name} · ${p.pos} · <button class="linkbtn" data-open-player="${p.id}">As fans saw it ›</button></small></div><button class="x" data-close>✕</button></div>
    <div class="crowd">${Object.entries(crowd).map(([k, n]) => `<span>${nf(n)} ${callLabel(k).toLowerCase()}</span>`).join('')}</div>
    <div class="keys">${CALL_ORDER.map(c => `<button class="key ${S.call === c ? 'on' : ''}" data-call="${c}"><span class="gl">${G[c][1]}</span>${G[c][0]}</button>`).join('')}</div>
    <div class="post-row"><input placeholder="Why? (optional)" data-why value="${esc(S.why || '')}"><button class="btn-or" data-post ${S.call ? '' : 'disabled'}>Post at ${fmt(postT(S))}</button></div>${FX.st === 'live' ? '' : '<div class="mini" style="border:0;padding:6px 0 0">Stamped at the moment chosen on the timeline. Change it there.</div>'}`;
}
function ago(at) { const t = Math.max(0, Math.round(Date.now() / 1000 + SKEW - at)); return t < 60 ? 'just now' : t < 3600 ? Math.floor(t / 60) + 'm' : t < 86400 ? Math.floor(t / 3600) + 'h' : Math.floor(t / 86400) + 'd'; }
function postHTML(x, hot, S, mode = 'feed') {
  const p = P(x.pid), c = CLUBS[p.club], open = !!S.open[x.id];
  const thread = open ? `<div class="cmts">${x.comments.map(m => `<div class="cm"><span class="pa sm" style="background:${AV[m.id % AV.length]}">${m.ini}</span><div><b>${m.who}</b><small>${ago(m.at)}</small><p>${m.text}</p></div></div>`).join('') || '<p class="cm-none">No comments yet. Start the conversation.</p>'}
    <div class="cm-new"><input data-cin="${x.id}" maxlength="280" placeholder="Add a comment" value="${esc(S.cdraft[x.id] || '')}"><button class="btn-or" data-csend="${x.id}">Post</button></div></div>` : '';
  const keep = mode === 'hidden' ? `<button class="act" data-hideme="${x.id}" data-on="0">Unhide</button>` : mode === 'removed' ? `<button class="act" data-restore="${x.id}">Restore</button>`
    : `<button class="act" data-hideme="${x.id}" data-on="1">Hide</button>${ME.admin ? `<button class="act" data-remove="${x.id}" title="Remove for everyone">Remove</button>` : ''}`;
  return `<div class="post mi ${hot ? 'hot' : ''}" data-post-id="${x.id}" data-t="${x.t}"><div class="ph"><span class="pa" style="background:${AV[x.id % AV.length]}">${x.ini}</span><div><b>${x.who}</b><small>${x.live ? 'Called live' : 'Review call'}</small></div><button class="tchip" data-jump="${x.t}">${fmt(x.t)}</button></div>
    <div class="callrow"><span class="badge">${G[x.call][1].replace('class="cardg" style="', 'class="cardg" style="width:9px;height:12px;').replace(/width="22" height="22"/, 'width="13" height="13"').replace(/stroke="#13233a"/g, 'stroke="#fff"')} ${callLabel(x.call)}</span><span class="on-p"><i style="background:${c.color}">${p.no}</i>${p.name} · ${c.short}</span>${MATCH.on ? `<button class="watch" data-play="p${x.id}"><svg width="11" height="11" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>Watch</button>` : ''}</div>
    <p>${x.text}</p>
    <div class="acts"><button class="act ${LIKED.has(x.id) ? 'on' : ''}" data-like="${x.id}">${ICON.heart}${nf(x.likes)}</button><button class="act ${open ? 'on' : ''}" data-comments="${x.id}" title="Comments">${ICON.chat}${x.comments.length}</button><button class="act ${x.mine.includes('agree') ? 'on' : ''}" data-react="agree" data-cid="${x.id}" title="Agree">✓</button><button class="act bad ${x.mine.includes('disagree') ? 'on' : ''}" data-react="disagree" data-cid="${x.id}" title="Disagree">✕</button>${keep}
      <div class="agree"><div class="vbar"><i style="width:${x.agree}%;background:#14a874"></i><i style="width:${100 - x.agree}%;background:#e11d48"></i></div><small>${x.votes ? `${x.agree}% agree · ${100 - x.agree}% disagree` : 'No votes yet'}</small></div></div>${thread}</div>`;
}
function trackHTML(head) {
  return `<div class="track" data-track><i class="rail"></i><i class="played" style="width:${NOW / 5400 * 100}%"></i><i class="ht" style="left:50%"></i>
    ${OFFICIAL.filter(e => ['goal', 'yellow', 'red'].includes(e.type)).map(e => e.type === 'goal' ? `<i class="ev goal" style="left:${Math.min(100, e.t / 5400 * 100)}%">⚽</i>` : `<i class="ev" style="left:${Math.min(100, e.t / 5400 * 100)}%;background:${e.type === 'red' ? '#e11d48' : '#facc15'}"></i>`).join('')}
    <i class="head" data-t="${fmt(head)}" style="left:${head / 5400 * 100}%"></i></div>`;
}
function feedHTML(S) {
  const mine = POSTS.filter(x => !x.hid), mode = S.filter === 'hidden' ? 'hidden' : S.filter === 'removed' ? 'removed' : 'feed';
  const base = mode === 'hidden' ? POSTS.filter(x => x.hid) : mode === 'removed' ? REMOVED : mine;
  const posts = base.filter(x => mode !== 'feed' || S.filter === 'all' || (S.filter === 'cards' && ['yellow', 'red'].includes(x.call)) || (S.filter === 'great' && ['great', 'keypass', 'goal', 'save'].includes(x.call)) || (S.filter === 'disputed' && x.agree < 65)).slice().sort((a, b) => a.t - b.t);
  const tabs = [['all', 'All calls'], ['cards', 'Cards'], ['great', 'Great plays'], ['disputed', 'Disputed'], ['hidden', `Hidden (${POSTS.length - mine.length})`]].concat(ME.admin ? [['removed', `Removed (${REMOVED.length})`]] : []);
  const empty = mode === 'hidden' ? 'Nothing hidden. Posts you hide are kept here so you can bring them back.' : mode === 'removed' ? 'Nothing removed.' : FX.st === 'live' ? 'Live · new calls appear at the bottom' : posts.length ? 'End of the calls' : 'No calls on this match yet.';
  return `<div class="mt mi"><div class="mt-row"><span>${CLUBS[FX.home].short} ${FX.hs}–${FX.as} ${CLUBS[FX.away].short}</span><b data-mt-label>${fmt(S.feedT)}</b><span>${mine.length} calls</span></div>${trackHTML(S.feedT)}</div>
    <div class="chips">${tabs.map(([k, l]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}</div>
    ${posts.map(x => postHTML(x, x.id === S.hot, S, mode)).join('')}<p style="text-align:center;color:var(--mut);font-size:11px;margin:4px 0 0">${posts.length && mode !== 'feed' ? '' : empty}</p>`;
}
function clusterHTML(S) {
  const items = S.cluster.map(k => ({k, pl: playInfo(k)})).sort((a, b) => a.pl.t - b.pl.t);
  return `<div class="grab"></div><div class="who"><span class="av3">${TL3D.icon('cluster', '', items.length)}</span><div><b>${items.length} events close together</b><small>${fmt(items[0].pl.t)} to ${fmt(items[items.length - 1].pl.t)}</small></div><button class="x" data-close>✕</button></div>
    <div class="cl-list">${items.map(({k, pl}) => { const p = pl.pid ? P(pl.pid) : null;
      return `<button class="cl-row" data-evrow="${k}"><span class="cl-ic">${pl.ev ? TL3D.icon(pl.ev.type, pl.ev.d) : `<span class="cl-n" style="background:${CLUBS[p.club].color}">${p.no}</span>`}</span><span class="cl-t"><b>${pl.title}</b><small>${pl.ev ? (pl.ev.name || '') : `${pl.who} · #${p.no} ${p.name}`}</small></span><em>${pl.ev ? evClock(pl.ev) : fmt(pl.t)}</em></button>`; }).join('')}</div>
    <button class="btn-or" style="width:100%" data-clzoom="${items[0].pl.t},${items[items.length - 1].pl.t}">Zoom in on these</button>`;
}
function playHTML(S) {
  if (S.cluster) return clusterHTML(S);
  const pl = S.play; if (!pl) return '';
  const e = pl.ev, p = pl.pid ? P(pl.pid) : null, c = CLUBS[(p && p.club) || (e && e.club) || FX.home], m = Math.floor(pl.t / 60);
  const near = POSTS.filter(x => !x.ad && Math.abs(x.t - pl.t) <= 90).sort((a, b) => b.likes - a.likes);
  const tally = near.reduce((o, x) => (o[x.call] = (o[x.call] || 0) + x.likes, o), {});
  const watch = MATCH.on
    ? `<a class="yt" href="${ytURL(pl.t)}" target="_blank" rel="noopener"><span class="ytp"><svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg></span><div><b>Watch this play</b><small>Opens YouTube at ${hms(ytAt(pl.t))}, starting ${MATCH.lead}s before the ${e ? evClock(e) : fmt(pl.t)} moment</small></div><span class="go">↗</span></a><div class="yturl">${ytURL(pl.t).replace('https://www.', '')}</div>`
    : `<div class="yt off"><div><b>No video for this match</b><small>Replays are linked after full time, when a match video is available.</small></div></div>`;
  const nm = e ? e.name : p ? p.name : '';
  const info = e ? `${e.type === 'sub' ? `<div class="mini" style="border:0;padding:0"><b>On</b> ${e.name} · <b>Off</b> ${e.off}</div>` : `${e.assist ? `<div class="mini" style="border:0;padding:0"><b>Assist</b> · ${e.assist}</div>` : ''}${e.d && e.type !== 'var' && !/^(Normal goal|Yellow card|Red card)$/.test(e.d) ? `<div class="mini" style="border:0;padding:0">${e.d}${e.d === 'Own goal' ? '. Counts for ' + CLUBS[e.cr].name : ''}</div>` : ''}`}` : '';
  const fans = e ? POSTS.filter(x => officialFor(x) === e) : [];
  const ofc = pl.fc ? officialFor(pl.fc) : null;
  const verdict = e ? (fans.length ? `<div class="vrd ok">✓ ${fans.length} fan call${fans.length > 1 ? 's' : ''} matched this${(() => { const l = Math.max(...fans.map(x => e.t - x.t)); return l > 0 ? `. First one ${l}s before the record` : ''; })()}</div>` : `<div class="vrd ob">No fan calls near this moment</div>`)
    : ofc ? `<div class="vrd ok">✓ Confirmed by the official record</div><div class="mini" style="border:0;padding:0">${TL3D.LABEL(ofc.type, ofc.d)} · ${evClock(ofc)}. Fans called it ${Math.abs(ofc.t - pl.t)}s ${ofc.t >= pl.t ? 'before' : 'after'} the record.</div>`
    : MATCHK[pl.kind] ? `<div class="vrd ng">✕ Not given. No matching official event</div>` : `<div class="vrd ob">Fan observation. The match record has no event for this</div>`;
  return `<div class="grab"></div><div class="who">${e ? `<span class="av3">${TL3D.icon(e.type, e.d)}</span>` : `<span class="av" style="background:${c.color}">${p.no}</span>`}<div><b>${pl.title}${nm ? ' · ' + (p && e ? '#' + p.no + ' ' : '') + nm : ''}</b><small>${c.name} · ${e ? evClock(e) : fmt(pl.t)}</small></div><button class="x" data-close>✕</button></div>
    ${pl.text ? `<div class="mini" style="border:0;padding:0"><b>${pl.who}</b> · ${pl.text}</div>` : ''}${info}
    ${watch}${verdict}
    ${Object.keys(tally).length ? `<div class="crowd">${Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `<span>${callLabel(k)} · ${nf(n)}</span>`).join('')}</div>` : ''}
    ${near.length ? `<button class="btn-or" style="width:100%" data-to-feed="${pl.t}">See what fans said in the feed</button>` : ''}`;
}
function zoomChipsHTML(S) {
  return `<div class="chips zc" data-zchips><button class="chip zb2" data-zoomby="1.6" aria-label="Zoom out" title="Zoom out">−</button><button class="chip zb2" data-zoomby="0.6" aria-label="Zoom in" title="Zoom in">+</button>${TL3D.presets(NOW / 60, TMAX()).map(([k, l, z]) => `<button class="chip ${S.zk === k ? 'on' : ''}" data-zoom="${k}" data-z="${z.join(',')}">${l}</button>`).join('')}</div>`;
}
function tlPanel(S) {
  const pre = TL3D.presets(NOW / 60, TMAX()).find(q => q[0] === S.zk); if (pre) S.zoom = pre[2];   // presets follow the data (stoppage time, live minute)
  const [a, b] = S.zoom, span = b - a, X = m => ((m - a) / span * 100), inR = m => m >= a - .001 && m <= b + .001, cur = S.tlT / 60;
  const lane = (label, key, inner) => `<div class="lane" ${key ? `data-lane="${key}"` : ''}><span class="lane-l">${label}</span>${inner}</div>`;
  const offi = OFFICIAL.filter(e => inR(e.t / 60)).map(e => `<span class="mk off" data-ev="o${e.i}" data-tm="${e.t}" style="left:${X(e.t / 60)}%" title="${TL3D.LABEL(e.type, e.d)} ${evClock(e)}">${TL3D.icon(e.type, e.d)}</span>`).join('');
  const mins = []; for (let m = Math.ceil(a); m < b; m++) mins.push(m);
  const max = Math.max(1, ...ACT);
  const bars = `<div class="bars">${mins.map(m => `<i data-tm="${m * 60 + 30}" class="${Math.floor(cur) === m ? 'sel' : (ACT[m] || 0) >= PEAK ? 'pk' : ''}" style="height:${(ACT[m] || 0) / max * 100}%" title="${m}' · ${ACT[m] || 0} calls"></i>`).join('')}</div>`;
  const club = k => OFFICIAL.filter(e => e.type === 'goal' && e.cr === k && inR(e.t / 60)).map(e => `<span class="mk num" data-ev="o${e.i}" data-tm="${e.t}" style="left:${X(e.t / 60)}%;background:${CLUBS[k].color}">${e.pid ? P(e.pid).no : ''}</span>`).join('')
    + POSTS.filter(x => !x.ad && P(x.pid).club === k && inR(x.t / 60) && x.call !== 'goal').map(x => `<span class="mk num" data-ev="p${x.id}" data-tm="${x.t}" style="left:${X(x.t / 60)}%;background:${CLUBS[k].color};opacity:.75;width:16px;height:16px;font-size:8px">${P(x.pid).no}</span>`).join('');
  const step = span > 45 ? 15 : span > 20 ? 5 : span > 8 ? 1 : span > 3 ? .5 : span > 1.2 ? .25 : 1 / 6, ticks = [];
  for (let n = Math.ceil(a / step - 1e-6); n * step <= b + 1e-6; n++) { const m = n * step; ticks.push(`<span style="left:${X(m)}%">${Number.isInteger(m) ? m + "'" : fmt(Math.round(m * 60))}</span>`); }
  return `<div class="tl3d"><div class="tlpanel"><div class="lanes" data-lanes>
      ${lane('Official', 'off', offi)}${lane('Fan calls', '', bars)}${lane(CLUBS[FX.home].short, 'h', club(FX.home))}${lane(CLUBS[FX.away].short, 'a', club(FX.away))}
      ${inR(cur) ? `<i class="cursor" data-t="${fmt(S.tlT)}" style="left:${X(cur)}%"></i>` : ''}${inR(NOW / 60) && FX.st === 'live' ? `<i class="nowline" style="left:${X(NOW / 60)}%"></i>` : ''}
    </div><div class="ticks">${ticks.join('')}</div>
    <input type="range" class="scrub" min="${Math.round(a * 60)}" max="${Math.round(b * 60)}" step="${span < 3 ? 1 : 5}" value="${Math.min(b * 60, Math.max(a * 60, S.tlT))}" data-scrub>
    <div class="navrow"><button class="chip" data-step="-60">‹ 1'</button><button class="chip" data-prev>‹ Event</button><button class="chip" data-next>Event ›</button><button class="chip" data-step="60">1' ›</button><span class="zr">${fmt(Math.round(a * 60))}–${fmt(Math.round(b * 60))}</span><button class="chip" data-now style="margin-left:auto;color:var(--or)">Live</button></div>
    </div></div>`;
}
function clusterAll(root, S) {   /* events closer than a thumb-width at this zoom collapse into one numbered marker; zooming in pulls them apart */
  const [a, b] = S.zoom;
  root.querySelectorAll('.lane[data-lane]').forEach(lane => {
    const w = lane.getBoundingClientRect().width; if (!w) return;
    TL3D.cluster([...lane.querySelectorAll('.mk[data-tm]')].map(el => ({el, t: +el.dataset.tm / 60})), w, a, b, 26).filter(g => g.length > 1).forEach(g => {
      g.forEach(x => x.el.style.display = 'none'); const t = g.reduce((n, x) => n + x.t, 0) / g.length;
      lane.insertAdjacentHTML('beforeend', `<span class="mk cl" data-cl="${g.map(x => x.el.dataset.ev).join(',')}" data-tm="${Math.round(t * 60)}" style="left:${(t - a) / (b - a) * 100}%" title="${g.length} events close together">${TL3D.icon('cluster', '', g.length)}</span>`); });
  });
}
function tlHTML(S, part = 'all') {
  const cur = S.tlT / 60, m = Math.floor(cur);
  const near = POSTS.filter(x => !x.ad && Math.abs(x.t - S.tlT) <= 90).sort((p, q) => q.likes - p.likes);
  const off = OFFICIAL.find(e => Math.abs(e.t - S.tlT) <= 60);
  const tally = near.reduce((o, x) => (o[x.call] = (o[x.call] || 0) + x.likes, o), {});
  const top = Object.entries(tally).sort((p, q) => q[1] - p[1]);
  const hdr = `<div class="hdr"><h2>Match timeline</h2>${FX.st === 'live' ? `<span class="live">LIVE ${fmt(NOW)}</span>` : FX.st === 'ft' ? '<span class="live off">FULL TIME</span>' : ''}</div>`;
  const detail = `<div class="mo mi"><div class="eyebrow">At ${fmt(S.tlT)} · ${m}'</div>
      <h3>${off ? TL3D.LABEL(off.type, off.d) + (off.name ? ' · ' + (off.pid ? '#' + P(off.pid).no + ' ' : '') + off.name : '') : `${nf(ACT[m] || 0)} fan calls this minute`}</h3>
      ${top.length ? `<div class="split">${top.slice(0, 4).map(([k, n], i) => `<span class="${i === 0 ? 'top' : ''}">${callLabel(k)} · ${nf(n)}</span>`).join('')}</div>` : '<p style="margin:0;color:var(--mut);font-size:12px">No posts near this moment yet. Move along the timeline or tap a marker.</p>'}
      ${near.slice(0, 2).map(x => `<div class="mini"><b>${x.who}</b> · ${fmt(x.t)} · ${callLabel(x.call)} on #${P(x.pid).no}<br>${x.text}</div>`).join('')}
      ${near.length ? `<button class="btn-or" style="margin-top:10px;width:100%" data-to-feed="${near[0].t}">See these posts in the feed</button>` : ''}</div>`;
  return part === 'strip' ? zoomChipsHTML(S) + tlPanel(S) : part === 'detail' ? hdr.replace('Match timeline', 'This moment') + detail : hdr + zoomChipsHTML(S) + tlPanel(S) + detail;
}

function playersHTML(S) {
  const q = (S.q || '').trim().toLowerCase();
  const list = PL.filter(p => p.club === S.pclub && (!q || String(p.no) === q || p.name.toLowerCase().includes(q)));
  return `<div class="hdr"><h2>Players</h2>${FX.st === 'live' ? '<span class="live">LIVE</span>' : ''}</div>
    <div class="search">${ICON.search}<input placeholder="Search a name or shirt number" data-q value="${esc(S.q || '')}"></div>
    <div class="chips">${Object.entries(CLUBS).map(([k, c]) => `<button class="chip ${S.pclub === k ? 'on' : ''}" data-pclub="${k}">${c.name}</button>`).join('')}</div>
    ${list.map(p => `<div class="prow mi" data-open-player="${p.id}"><span class="tk" style="background:${CLUBS[p.club].color}">${p.no}</span><div><b>${p.name}</b><small>${p.pos} · ${callsOn(p.id)} fan calls</small></div><div class="fs"><b>${fanScore(p.id)}</b><small style="color:var(--or)">FAN SCORE</small></div></div>`).join('') || '<p class="sub" style="color:var(--mut)">No player matches that.</p>'}`;
}
function playerHTML(S) {
  const p = P(S.player), c = CLUBS[p.club], posts = POSTS.filter(x => x.pid === p.id);
  const marks = posts.map(x => `<i class="ev" style="left:${x.t / 5400 * 100}%;background:${c.color};border-radius:50%;width:12px;height:12px;margin-left:-6px;top:7px"></i>`).join('');
  return `<div class="hero mi"><button class="back" data-back>${ICON.back}</button><div class="eyebrow">As the fans saw it · ${CLUBS[FX.home].short} vs ${CLUBS[FX.away].short}</div>
      <div class="big" style="background:${c.color}">${p.no}</div><h3>${p.name}</h3><small style="color:var(--mut);font-weight:700">${c.name} · ${p.pos}</small></div>
    <div class="tiles">${[[fanScore(p.id), 'FAN SCORE', 1], [posts.length, 'CALLS ON HIM'], [agreePct(p.id), 'FANS AGREE'], [posts.filter(x => x.call === 'great').length, 'GREAT PLAYS'], [posts.filter(x => x.call === 'keypass').length, 'KEY PASSES'], [posts.filter(x => x.call === 'foul').length, 'FOULS CALLED']].map(([v, l, o]) => `<div class="tile mi"><b${o ? ' style="color:var(--or)"' : ''}>${v}</b><small>${l}</small></div>`).join('')}</div>
    <div class="mt mi" style="position:static"><div class="mt-row"><span>WHEN FANS NOTICED HIM</span><b>${posts.length} top moments</b></div><div class="track"><i class="rail"></i><i class="played" style="width:${NOW / 5400 * 100}%"></i><i class="ht" style="left:50%"></i>${marks}</div></div>
    ${posts.map(x => postHTML(x, false, S)).join('') || '<div class="mo mi"><p style="margin:0;color:var(--mut)">No posts about him yet. Be the first to make a call.</p></div>'}
    ${FX.open ? `<button class="btn-or" style="width:100%;padding:13px" data-call-on="${p.id}">Make a call on #${p.no}</button>` : ''}`;
}

/* ---------- one working app, used for each phone and for the desktop ---------- */
function makeApp(root, init, desk = false) {
  const S = Object.assign({tab: 'live', sel: null, call: null, why: '', cam: 'broadcast', filter: 'all', feedT: 0, hot: null, tlT: 0, zoom: [0, 90], zk: 'full', pclub: '', q: '', player: '', open: {}, cdraft: {}, dtab: 'feed', drawer: false, play: null}, init);
  const toast = t => { const el = $('.toast', root); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); };
  const act = fn => fn().catch(err => toast(err.message));
  const mbar = (menu = true) => { const h = CLUBS[FX.home], a = CLUBS[FX.away], live = FX.st === 'live';
    return `<div class="mbar mi">${menu ? `<button class="menu-btn" data-drawer>${ICON.menu}</button>` : ''}<div class="score"><span class="crest" style="background:${h.color}">${h.short}</span><span class="n">${FX.hs}–${FX.as}</span><span class="crest" style="background:${a.color}">${a.short}</span></div><div class="clock"><span class="live ${live ? '' : 'off'}">${live ? 'LIVE' : FX.st === 'ft' ? 'FULL TIME' : 'NOT STARTED'}</span><b data-clock>${fmt(NOW)}</b></div></div>`; };

  function renderMobile() {
    const live = S.tab === 'live';
    root.innerHTML = `<div class="status"><a class="st-b" href="/app" title="All matches">LIGI</a>${vsw('remote')}<span>${callsShort()}</span></div>${mbar()}
      ${live ? `<div class="stage">${pitchHTML(S)}</div>${camsHTML('cams')}${S.sel ? '' : reviewHTML() + `<div class="hint mi"><span class="dot"></span>${FX.open ? 'Tap a player to make a call' : callsNote()}</div>`}` : `<div class="scr" data-scr>${S.tab === 'feed' ? feedHTML(S) : S.tab === 'tl' ? tlHTML(S) : S.tab === 'players' ? playersHTML(S) : playerHTML(S)}</div>`}
      <div class="sheet mi ${live && S.sel ? 'on' : ''}">${live ? remoteHTML(S) : ''}</div>
      <div class="sheet mi ${S.play || S.cluster ? 'on' : ''}">${playHTML(S)}</div>
      <nav class="nav mi"><button class="nb ${S.tab === 'feed' ? 'on' : ''}" data-tab="feed">${ICON.feed}Feed</button><button class="nb ${S.tab === 'tl' ? 'on' : ''}" data-tab="tl">${ICON.tl}Timeline</button>
        <button class="nb-live ${live ? 'on' : ''}" data-tab="live">${ICON.pitch}<small>LIVE</small></button>
        <button class="nb ${['players', 'player'].includes(S.tab) ? 'on' : ''}" data-tab="players">${ICON.ppl}Players</button><a class="nb" href="/app" title="All matches">${ICON.cal}Matches</a></nav>
      <div class="scrim ${S.drawer ? 'on' : ''}" data-drawer></div>
      <div class="drawer mi ${S.drawer ? 'on' : ''}"><div class="dh"><span class="logo">L<i></i></span><div><b style="color:var(--ink)">LIGI</b><br><small style="color:var(--mut)">Make the call</small></div></div>
        <a class="di" href="/app">${ICON.cal}All matches</a><a class="di" href="/map">${ICON.map}League map</a><a class="di" href="/match/${FID}/3d">${ICON.pitch}3D match centre</a>${ME.admin ? `<a class="di" href="/admin">${ICON.gear}Admin</a>` : ''}<button class="di" data-logout>${ICON.back}Sign out</button>
        <p style="margin-top:auto;font-size:10.5px;color:var(--mut);line-height:1.4">${callsNote()}</p></div>
      <div class="toast"></div>`;
    after();
  }
  function renderDesk() {
    root.innerHTML = `<nav class="d-side mi"><button class="d-live" data-tab="live">${ICON.pitch}LIVE</button><span class="sb-sep"></span>
        ${[['feed', ICON.feed], ['tl', ICON.tl], ['players', ICON.ppl], 0, ['/map', ICON.map, 'League map'], ['/app', ICON.cal, 'All matches']].map(i => !i ? '<span class="sb-sep"></span>' : i[0][0] === '/' ? `<a class="sb" href="${i[0]}" title="${i[2]}" aria-label="${i[2]}">${i[1]}</a>` : `<button class="sb ${S.dtab === i[0] ? 'on' : ''}" data-dtab="${i[0]}">${i[1]}</button>`).join('')}</nav>
      <div class="d-top">${mbar(false)}<div class="d-vsw">${vsw('remote')}</div></div>
      <div class="d-stage">${pitchHTML(S)}</div>${camsHTML('d-cams')}
      ${S.sel ? '' : reviewHTML('d-review') + `<div class="hint mi d-hint"><span class="dot"></span>${FX.open ? 'Click a player to make a call' : callsNote()}</div>`}
      <div class="d-remote mi ${S.sel ? 'on' : ''}">${remoteHTML(S)}</div>
      <div class="d-remote mi ${S.play || S.cluster ? 'on' : ''}">${playHTML(S)}</div>
      <div class="d-tl" data-dtl>${dtlHTML()}</div>
      <aside class="d-right mi"><div class="tabs">${[['feed', 'Feed'], ['tl', 'Moment'], ['players', 'Players'], ['player', 'Player']].map(([k, l]) => `<button class="${S.dtab === k ? 'on' : ''}" data-dtab="${k}">${l}</button>`).join('')}</div>
        <div class="body" data-scr>${S.dtab === 'feed' ? feedHTML(S) : S.dtab === 'tl' ? tlHTML(S, 'detail') : S.dtab === 'players' ? playersHTML(S) : playerHTML(S)}</div></aside>
      <div class="toast"></div>`;
    after();
  }
  function dtlHTML() {   // the 3D timeline strip under the pitch on desktop
    return tlHTML(S, 'strip').replace('class="tlpanel"', 'class="tlpanel" style="transform:rotateX(18deg);padding:10px 14px 8px"').replace('<div class="chips">', '<div class="chips" style="padding:0 0 6px">');
  }
  const render = () => desk ? renderDesk() : renderMobile();
  let tlRaf = 0, drag = null; const pin = new Map();
  const refreshTL = () => { cancelAnimationFrame(tlRaf); tlRaf = requestAnimationFrame(() => { const el = $('.tl3d', root); if (!el) return render(); el.outerHTML = tlPanel(S); const z = $('[data-zchips]', root); if (z) z.outerHTML = zoomChipsHTML(S); clusterAll(root, S); }); };
  root.addEventListener('pointerdown', e => { const el = e.target.closest('[data-lanes]'); if (!el || e.target.closest('.mk')) return; pin.set(e.pointerId, e.clientX); drag = {x: e.clientX, z: S.zoom.slice(), w: el.getBoundingClientRect().width, moved: false, d0: 0}; });
  root.addEventListener('pointermove', e => { if (!drag || !pin.has(e.pointerId)) return; pin.set(e.pointerId, e.clientX);
    if (pin.size === 2) { const [x1, x2] = [...pin.values()], d = Math.abs(x1 - x2); if (!drag.d0) drag.d0 = d; if (drag.d0 > 20 && d > 20) { const sp = drag.z[1] - drag.z[0], c = (drag.z[0] + drag.z[1]) / 2, ns = sp * drag.d0 / d; S.zoom = TL3D.clamp([c - ns / 2, c + ns / 2], TMAX()); S.zk = 'custom'; drag.moved = true; refreshTL(); } return; }
    const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true;
    if (drag.moved) { const sp = drag.z[1] - drag.z[0], dm = -dx / drag.w * sp; S.zoom = TL3D.clamp([drag.z[0] + dm, drag.z[1] + dm], TMAX()); S.zk = 'custom'; refreshTL(); } });
  const endDrag = e => { pin.delete(e.pointerId); if (drag && !pin.size) { if (drag.moved) S._noClick = Date.now(); drag = null; } };
  root.addEventListener('pointerup', endDrag); root.addEventListener('pointercancel', endDrag);
  root.addEventListener('wheel', e => { const el = e.target.closest('[data-lanes]'); if (!el) return; e.preventDefault(); const r = el.getBoundingClientRect(), [a, b] = S.zoom, c = a + (e.clientX - r.left) / r.width * (b - a);
    S.zoom = TL3D.zoomBy(S.zoom, e.deltaY > 0 ? 1.25 : .8, c, TMAX()); S.zk = 'custom'; refreshTL(); }, {passive: false});
  root.addEventListener('keydown', e => { if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.matches('input,textarea,select')) { const b = $(e.key === 'ArrowRight' ? '[data-next]' : '[data-prev]', root); if (b) { e.preventDefault(); b.click(); } } });
  function after() {
    clusterAll(root, S);
    setCam(root, S.cam);
    if (S.sel) $(`.tok[data-pid="${S.sel}"]`, root)?.classList.add('sel');
    const scr = $('[data-scr]', root);
    if (scr && (desk ? S.dtab === 'feed' : S.tab === 'feed')) {
      const hot = $(`[data-post-id="${S.hot}"]`, scr); if (S._y != null) { scr.scrollTop = S._y; S._y = null; } else if (hot) scr.scrollTop = hot.offsetTop - 120;
      scr.onscroll = () => {   // the timeline follows the feed as you scroll
        const posts = $$('.post', scr), top = scr.scrollTop + 130; let cur = posts[0];
        for (const p of posts) if (p.offsetTop <= top) cur = p;
        if (!cur) return; const t = +cur.dataset.t; S.feedT = t;
        const head = $('.mt .head', scr); head.style.left = t / 5400 * 100 + '%'; head.dataset.t = fmt(t); $('[data-mt-label]', scr).textContent = fmt(t);
        $$('.post', scr).forEach(p => p.classList.toggle('hot', p === cur)); S.hot = isNaN(+cur.dataset.postId) ? cur.dataset.postId : +cur.dataset.postId;
      };
    }
  }
  root.addEventListener('click', e => {
    const t = e.target, q = s => t.closest(s);
    if (q('[data-cl]')) { const el = q('[data-cl]'); S.cluster = el.dataset.cl.split(','); S.play = null; S.sel = null; S.tlT = Math.round(+el.dataset.tm); return render(); }
    if (q('[data-evrow]')) { S.cluster = null; S.play = playInfo(q('[data-evrow]').dataset.evrow); S.tlT = S.play.t; return render(); }
    if (q('[data-clzoom]')) { const [t0, t1] = q('[data-clzoom]').dataset.clzoom.split(',').map(Number), mid = (t0 + t1) / 120, half = Math.max(.3, (t1 - t0) / 120 * 1.5 + .15); S.zoom = TL3D.clamp([mid - half, mid + half], TMAX()); S.zk = 'custom'; S.cluster = null; S.tlT = Math.round((t0 + t1) / 2); return render(); }
    if (q('[data-zoomby]')) { const [a0, b0] = S.zoom, c = S.tlT / 60 >= a0 && S.tlT / 60 <= b0 ? S.tlT / 60 : (a0 + b0) / 2; S.zoom = TL3D.zoomBy(S.zoom, +q('[data-zoomby]').dataset.zoomby, c, TMAX()); S.zk = 'custom'; return refreshTL(); }
    if (q('.mk[data-ev]')) { const pl = playInfo(q('.mk[data-ev]').dataset.ev); S.play = pl; S.sel = null; S.tlT = pl.t; S.hot = S.hot; return render(); }
    if (q('[data-play]')) { S.play = playInfo(q('[data-play]').dataset.play); S.sel = null; return render(); }
    if (q('[data-logout]')) { const f = document.createElement('form'); f.method = 'post'; f.action = '/logout'; f.innerHTML = `<input name="csrf" value="${CSRF}">`; document.body.appendChild(f); return f.submit(); }
    if (q('[data-drawer]')) { S.drawer = !S.drawer; return render(); }
    if (q('button.di') && S.drawer) { S.drawer = false; S.tab = 'live'; return render(); }
    if (q('[data-tab]')) { S.play = S.cluster = null; S.tab = q('[data-tab]').dataset.tab; if (desk && S.tab === 'live') S.sel = null; S.drawer = false; return render(); }
    if (q('[data-dtab]')) { S.dtab = q('[data-dtab]').dataset.dtab; return render(); }
    if (q('.tok') && !FX.open) return toast('Calls are closed for this match. You can still read, vote and watch the video.');
    if (q('.tok')) { S.play = S.cluster = null; S.sel = q('.tok').dataset.pid; S.call = null; S.why = ''; if (S.cam === 'tactical') {} return render(); }
    if (q('[data-cam]')) { S.cam = q('[data-cam]').dataset.cam; return setCam(root, S.cam); }
    if (q('[data-close]')) { S.play = S.cluster = null; S.sel = null; S.call = null; return render(); }
    if (q('[data-call]')) { S.call = q('[data-call]').dataset.call; S.why = $('[data-why]', root)?.value || ''; return render(); }
    if (q('[data-post]')) {
      const why = $('[data-why]', root).value.trim(), pid = S.sel, call = S.call;
      return act(async () => { const r = await api(`/api/fixtures/${FID}/calls`, {player_id: +pid, call, text: why, t: FX.st === 'live' ? undefined : S.tlT}); await refresh();
        toast(`Posted · ${callLabel(call)} on #${P(pid).no} at ${fmt(r.t)}`); S.call = null; S.why = ''; S.sel = null; S.hot = r.id; S.feedT = r.t; render(); });
    }
    if (q('[data-rv]')) { const v = q('[data-rv]').dataset.rv; return act(async () => { await api(`/api/decisions/${REVIEW.id}/vote`, {choice: v}); await refresh(); toast('Your verdict is in'); render(); }); }
    if (q('[data-like]') || q('[data-react]')) { const b = q('[data-like]') || q('[data-react]'); return act(async () => { await api(`/api/calls/${b.dataset.like || b.dataset.cid}/react`, {kind: b.dataset.like ? 'like' : b.dataset.react}); await refresh(); S._y = $('[data-scr]', root)?.scrollTop ?? null; render(); }); }
    if (q('[data-comments]')) { const id = q('[data-comments]').dataset.comments; keepScroll(); S.open[id] = !S.open[id]; return render(); }
    if (q('[data-csend]')) { const id = q('[data-csend]').dataset.csend, text = ($(`[data-cin="${id}"]`, root)?.value || '').trim(); if (!text) return;
      return act(async () => { await api(`/api/calls/${id}/comments`, {text}); S.cdraft[id] = ''; S.open[id] = true; await refresh(); keepScroll(); render(); }); }
    if (q('[data-hideme]')) { const b = q('[data-hideme]'), on = b.dataset.on === '1'; return act(async () => { await api(`/api/calls/${b.dataset.hideme}/hide-me`, {on}); await refresh(); keepScroll(); render(); toast(on ? 'Hidden. Find it under Hidden.' : 'Back in your feed'); }); }
    if (q('[data-remove]') || q('[data-restore]')) { const b = q('[data-remove]') || q('[data-restore]'), rm = !!b.dataset.remove; return act(async () => { await api(`/api/calls/${b.dataset.remove || b.dataset.restore}/${rm ? 'hide' : 'restore'}`, {}); await refresh(); keepScroll(); render(); toast(rm ? 'Removed for everyone. Admins find it under Removed.' : 'Restored'); }); }
    if (q('[data-filter]')) { S.filter = q('[data-filter]').dataset.filter; return render(); }
    if (q('[data-jump]')) { S.play = S.cluster = null; S.tlT = +q('[data-jump]').dataset.jump; S.zk = 'full'; S.zoom = [0, 90]; if (desk) S.dtab = 'tl'; else S.tab = 'tl'; return render(); }
    if (q('[data-to-feed]')) { S.play = S.cluster = null; S.feedT = +q('[data-to-feed]').dataset.toFeed; const p = POSTS.filter(x => !x.ad).sort((a, b) => Math.abs(a.t - S.feedT) - Math.abs(b.t - S.feedT))[0]; if (p) S.hot = p.id; S.filter = 'all'; if (desk) S.dtab = 'feed'; else S.tab = 'feed'; return render(); }
    if (q('[data-zoom]')) { const b = q('[data-zoom]'); S.zk = b.dataset.zoom; S.zoom = b.dataset.z.split(',').map(Number); if (S.tlT / 60 < S.zoom[0] || S.tlT / 60 > S.zoom[1]) S.tlT = Math.round((S.zoom[0] + S.zoom[1]) / 2 * 60); return render(); }
    if (q('[data-tm]')) { S.tlT = +q('[data-tm]').dataset.tm; if (desk) S.dtab = 'tl'; return render(); }
    if ((q('[data-lanes]') && Date.now() - (S._noClick || 0) < 300)) return;
       if (q('[data-lanes]') || q('[data-track]')) { const el = q('[data-lanes]') || q('[data-track]'), r = el.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      if (q('[data-track]')) { S.tlT = Math.round(f * 5400); if (desk) S.dtab = 'tl'; else S.tab = 'tl'; } else S.tlT = Math.round((S.zoom[0] + f * (S.zoom[1] - S.zoom[0])) * 60); return render(); }
    if (q('[data-step]')) { S.tlT = Math.max(0, Math.min(NOW, S.tlT + +q('[data-step]').dataset.step)); return render(); }
    if (q('[data-prev]') || q('[data-next]')) { const ts = [...OFFICIAL.map(e => e.t), ...POSTS.filter(x => !x.ad).map(x => x.t)].sort((a, b) => a - b);
      S.tlT = q('[data-next]') ? (ts.find(x => x > S.tlT + 1) ?? S.tlT) : ([...ts].reverse().find(x => x < S.tlT - 1) ?? S.tlT); if (S.tlT / 60 < S.zoom[0] || S.tlT / 60 > S.zoom[1]) { const sp = S.zoom[1] - S.zoom[0], c = S.tlT / 60; S.zoom = TL3D.clamp([c - sp / 2, c + sp / 2], TMAX()); S.zk = 'custom'; } return render(); }
    if (q('[data-now]')) { S.tlT = Math.floor(NOW / 60) * 60 + 30; return render(); }
    if (q('[data-pclub]')) { S.pclub = q('[data-pclub]').dataset.pclub; return render(); }
    if (q('[data-open-player]')) { S.player = q('[data-open-player]').dataset.openPlayer; if (desk) S.dtab = 'player'; else { S.tab = 'player'; S.sel = null; } return render(); }
    if (q('[data-back]')) { if (desk) S.dtab = 'players'; else S.tab = 'players'; return render(); }
    if (q('[data-call-on]')) { S.sel = q('[data-call-on]').dataset.callOn; S.tab = 'live'; S.call = null; return render(); }
  });
  const keepScroll = () => { S._y = $('[data-scr]', root)?.scrollTop ?? null; };
  root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-cin]')) { e.preventDefault(); $(`[data-csend="${e.target.dataset.cin}"]`, root).click(); } });
  root.addEventListener('input', e => {
    if (e.target.matches('[data-cin]')) S.cdraft[e.target.dataset.cin] = e.target.value;
    if (e.target.matches('[data-scrub]')) { S.tlT = +e.target.value; const v = e.target; render(); const n = $('[data-scrub]', root); n && n.focus(); }
    if (e.target.matches('[data-q]')) { S.q = e.target.value; render(); const n = $('[data-q]', root); n.focus(); n.setSelectionRange(S.q.length, S.q.length); }
    if (e.target.matches('[data-why]')) S.why = e.target.value;
  });
  render();
  return {S, render};
}


/* ---------- boot: load the match, mount the phone or desktop layout, keep the clock and calls fresh ---------- */
const WIDE = matchMedia('(min-width: 900px) and (min-aspect-ratio: 5/4)');   // desktop layout on any landscape window; it scales to fit
let app = null, DESK = false;
function mount() {
  const prev = app && app.S, fresh = $('#app').cloneNode(false); $('#app').replaceWith(fresh);   // a fresh element drops the old listeners
  DESK = WIDE.matches; fresh.classList.toggle('desk', DESK); fit();
  const first = OFFICIAL[0] ? OFFICIAL[0].t : 0, t = FX.st === 'live' ? NOW : first;
  app = makeApp(fresh, Object.assign({tab: FX.st === 'live' ? 'live' : 'feed', tlT: t, feedT: t, pclub: FX.home, player: PL[0] ? PL[0].id : ''}, prev || {}), DESK);
}
function fit() {   // desktop = the preview's 1344x784 design, scaled to the window and stretched to fill it
  if (!DESK) return; const a = $('#app'), z = Math.max(.6, Math.min(innerWidth / 1344, innerHeight / 784, 2));
  a.style.setProperty('--z', z); a.style.width = innerWidth / z + 'px'; a.style.height = innerHeight / z + 'px';
}
function rerender() { const sc = $('[data-scr]'); app.S._y = sc ? sc.scrollTop : null; app.render(); }
addEventListener('resize', () => { if (!app) return; if (WIDE.matches !== DESK) mount(); else fit(); });
setInterval(() => { if (FX.st !== 'live') return; NOW = Math.min(5400, NOW + 1);
  $$('[data-clock]').forEach(el => el.textContent = fmt(NOW)); $$('[data-post]').forEach(b => b.textContent = 'Post at ' + fmt(NOW)); }, 1000);
setInterval(async () => { if (!app || document.hidden || document.activeElement?.matches?.('input')) return; try { await refresh(); rerender(); } catch (e) { /* keep the last view */ } }, 8000);
refresh().then(mount).catch(err => { $('#app').innerHTML = `<p style="padding:40px;font-weight:700;color:#13233a">${esc(err.message)}</p>`; });