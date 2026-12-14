/* LIGI map dashboard: GPS map of the league, NOTI sidebar, 3D stadiums on the map, 3D timeline.
   All data comes from /api/bootstrap and the player timeline API. */
(async () => {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSRF = document.querySelector('meta[name=csrf]').content;
const api = async (url, body) => {
  const r = await fetch(url, body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': CSRF}, body: JSON.stringify(body)});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong');
  return j;
};
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.add('hidden'), 2800); };

/* ---------------- data ---------------- */
let B;
try { B = await api('/api/bootstrap'); } catch (e) { toast(e.message); return; }
const ME = B.me, YEAR = B.year, TODAY = B.today, ADMIN = ME.role === 'admin', STAFF = ADMIN || ME.role === 'staff';
const D0 = Date.UTC(YEAR, 0, 1), DAY = 864e5, NDAYS = Math.round((Date.UTC(YEAR + 1, 0, 1) - D0) / DAY);
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], MONL = ['January','February','March','April','May','June','July','August','September','October','November','December'], WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const dOf = i => new Date(D0 + i * DAY), doy = (m, d) => Math.round((Date.UTC(YEAR, m, d) - D0) / DAY), dim = m => new Date(Date.UTC(YEAR, m + 1, 0)).getUTCDate();
const fmt = i => { const d = dOf(i); return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const isoOf = i => dOf(i).toISOString().slice(0, 10);
const CLUBS = B.clubs, SITES = B.sites, SITE = Object.fromEntries(SITES.map(s => [s.id, s]));
const PLAYERS = B.players, PL = Object.fromEntries(PLAYERS.map(p => [p.id, p]));
let FIX = B.fixtures, FXI = Object.fromEntries(FIX.map(f => [f.id, f]));
let ANN = B.ann, BK = B.bk;
const CL = Object.keys(CLUBS);
let VM = {}; try { VM = await api('/api/venues/models'); } catch (e) { VM = {}; }
const ACTIVE = new Set(Object.keys(VM).filter(id => VM[id] && VM[id].active && SITE[id]));
const builtinOnly = arr => arr.filter(f => !ACTIVE.has(f.properties.site));
const squad = c => PLAYERS.filter(p => p.club === c);
const fxName = f => `${CLUBS[f.home].sh} ${f.st === 'ns' ? 'v' : f.hs + '–' + f.as} ${CLUBS[f.away].sh}`;
const TYPEINFO = {hq: {ic: 'i-hq', c: '#13233a'}, stadium: {ic: 'i-stadium', c: '#f2711c'}, club: {ic: 'i-shield', c: '#475569'}, booking: {ic: 'i-pitch', c: '#14a874'}};
const ROLE_NAME = {fan: 'Fan', contributor: 'Contributor', player: 'Player', staff: 'Stadium staff', admin: 'Admin'};
$('#who').textContent = `${ME.name} · ${ROLE_NAME[ME.role]}`;

/* ---------------- 3D venue geometry (procedural stand-ins, metres → lng/lat) ---------------- */
const G = s => { const k = Math.cos(s.lat * Math.PI / 180), r = (s.bearing || 0) * Math.PI / 180, c = Math.cos(r), n = Math.sin(r); return (x, y) => [s.lng + (x * c - y * n) / (111320 * k), s.lat + (x * n + y * c) / 110540]; };
const ring = (f, pts) => [[...pts.map(p => f(p[0], p[1])), f(pts[0][0], pts[0][1])]];
const box = (f, x1, y1, x2, y2) => ring(f, [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
const P = (c, pr) => ({type: 'Feature', geometry: {type: 'Polygon', coordinates: c}, properties: pr});
const Ln = (f, pts, pr = {}) => ({type: 'Feature', geometry: {type: 'LineString', coordinates: pts.map(p => f(p[0], p[1]))}, properties: pr});
const el = (a, b, t) => [a * Math.cos(t), b * Math.sin(t)];
const seg = (f, a1, b1, a2, b2, t1, t2) => ring(f, [el(a1, b1, t1), el(a1, b1, t2), el(a2, b2, t2), el(a2, b2, t1)]);
const EXT = [], GROUND = [], LINES = [];
function markings(f, id) {
  const c = []; for (let k = 0; k <= 32; k++) c.push(el(9.15, 9.15, k / 32 * 2 * Math.PI));
  [[[-52.5,-34],[52.5,-34],[52.5,34],[-52.5,34],[-52.5,-34]],[[0,-34],[0,34]],c,
   [[-52.5,-20.16],[-36,-20.16],[-36,20.16],[-52.5,20.16]],[[52.5,-20.16],[36,-20.16],[36,20.16],[52.5,20.16]],
   [[-52.5,-9.16],[-47,-9.16],[-47,9.16],[-52.5,9.16]],[[52.5,-9.16],[47,-9.16],[47,9.16],[52.5,9.16]]].forEach(p => LINES.push(Ln(f, p, {site: id})));
}
function stripes(f, id) { for (let k = 0; k < 10; k++) { const x = -52.5 + k * 10.5; GROUND.push(P(box(f, x, -34, x + 10.5, 34), {site: id, part: 'pitch', color: k % 2 ? '#4aa552' : '#3f9748'})); } }
SITES.forEach(s => { const f = G(s); s.f = f; const id = s.id;
  if (s.type === 'stadium') { const k = .75 + (s.cap || 15000) / 120000, N = 48, o = []; for (let j = 0; j < N; j++) o.push(el(80, 59, j / N * 2 * Math.PI));
    GROUND.push(P(ring(f, o), {site: id, part: 'pitch', color: s.track ? '#b4583f' : '#3a8a42'})); stripes(f, id); markings(f, id);
    const a0 = 82, b0 = 61, a1 = a0 + 15 * k, b1 = b0 + 15 * k, a2 = a1 + 15 * k, b2 = b1 + 15 * k, S = 44;
    for (let j = 0; j < S; j++) { const t1 = j / S * 2 * Math.PI, t2 = (j + 1) / S * 2 * Math.PI, main = Math.sin((t1 + t2) / 2) < -.6, lo = 5 + 4 * k, hi = lo + 9 + 7 * k + (main ? 6 : 0);
      EXT.push(P(seg(f, a0, b0, a1, b1, t1, t2), {site: id, part: 'stands', color: '#e9edf2', h: lo, base: 0}));
      EXT.push(P(seg(f, a1, b1, a2, b2, t1, t2), {site: id, part: 'stands', color: j % 2 ? '#d3dae3' : '#c9d1dc', h: hi, base: 0}));
      if (main) EXT.push(P(seg(f, a1 - 8, b1 - 8, a2 + 3, b2 + 3, t1, t2), {site: id, part: 'stands', color: '#f2711c', h: hi + 3, base: hi + 1.6})); }
    const bx = a2 + 12;
    EXT.push(P(box(f, bx, -19, bx + 3, 19), {site: id, part: 'board', color: '#13233a', h: 34, base: 14}));
    [[-15, -13], [13, 15]].forEach(([y1, y2]) => EXT.push(P(box(f, bx + .5, y1, bx + 2.5, y2), {site: id, part: 'board', color: '#64748b', h: 14, base: 0})));
    const vy = -(b2 + 14);
    EXT.push(P(box(f, 18, vy - 12, 42, vy), {site: id, part: 'vault', color: '#14b8a6', h: 8, base: 0}));
    EXT.push(P(box(f, 20, vy - 10, 40, vy - 2), {site: id, part: 'vault', color: '#0f766e', h: 9, base: 8}));
    s.boardAt = f(bx + 1.5, 0);
  } else if (s.type === 'hq') {
    EXT.push(P(box(f, -26, -16, 26, 16), {site: id, part: 'hq', color: '#dfe4ea', h: 30, base: 0}));
    EXT.push(P(box(f, -27, -17, 27, 17), {site: id, part: 'hq', color: '#f2711c', h: 33, base: 30}));
    EXT.push(P(box(f, -40, -30, 40, -18), {site: id, part: 'hq', color: '#cbd5e1', h: 9, base: 0}));
  } else if (s.type === 'club') { const c = CLUBS[s.club]?.color || '#475569';
    EXT.push(P(box(f, -16, -11, 16, 11), {site: id, part: 'club', color: '#e5e9ef', h: 15, base: 0}));
    EXT.push(P(box(f, -17, -12, 17, 12), {site: id, part: 'club', color: c, h: 17, base: 15}));
  } else if (s.type === 'booking') { stripes(f, id); markings(f, id);
    EXT.push(P(box(f, -14, -46, 14, -38), {site: id, part: 'booking', color: '#e5e9ef', h: 6, base: 0})); }
});

/* ---------------- map (Original 3D) ---------------- */
const VIEW = {center: [35.3, -6.4], zoom: 5.6, pitch: 38, bearing: -10};
function scaleSize(v, f) { if (typeof v === 'number') return +(v * f).toFixed(2); if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.stops)) return {...v, stops: v.stops.map(([z, x]) => [z, typeof x === 'number' ? +(x * f).toFixed(2) : x])}; if (Array.isArray(v) && v[0] === 'interpolate') return [...v.slice(0, 3), ...v.slice(3).map((x, i) => (i % 2 === 1 && typeof x === 'number') ? +(x * f).toFixed(2) : x)]; if (Array.isArray(v) && v[0] === 'step') return [v[0], v[1], ...v.slice(2).map((x, i) => (i % 2 === 0 && typeof x === 'number') ? +(x * f).toFixed(2) : x)]; return v; }
function original3D(style) { style.layers.forEach(l => { if (l.type !== 'symbol' || !l.layout || l.layout['text-field'] === undefined) return; l.layout['text-size'] = scaleSize(l.layout['text-size'] ?? 12, 1.3); l.paint = l.paint || {}; l.paint['text-color'] = /water|ocean|sea|lake|river/.test(l.id) ? '#0b4f8a' : '#14213d'; l.paint['text-halo-color'] = 'rgba(255,255,255,0.95)'; l.paint['text-halo-width'] = 2; l.paint['text-halo-blur'] = .3; }); return style; }
const style = await fetch('https://tiles.openfreemap.org/styles/liberty').then(r => r.json()).then(original3D).catch(() => ({version: 8, sources: {}, layers: [{id: 'bg', type: 'background', paint: {'background-color': '#eef0ea'}}]}));
const map = new maplibregl.Map({container: 'map', style, ...VIEW, attributionControl: false, maxPitch: 85});
const fc = f => ({type: 'FeatureCollection', features: f});
map.on('load', () => {
  map.addSource('ground', {type: 'geojson', data: fc(builtinOnly(GROUND))});
  map.addSource('lines', {type: 'geojson', data: fc(builtinOnly(LINES))});
  map.addSource('ext', {type: 'geojson', data: fc(builtinOnly(EXT))});
  map.addSource('trail', {type: 'geojson', data: fc([])});
  map.addSource('arcs', {type: 'geojson', data: fc(arcs())});
  map.addLayer({id: 'ground', type: 'fill', source: 'ground', minzoom: 13, paint: {'fill-color': ['get', 'color']}});
  map.addLayer({id: 'lines', type: 'line', source: 'lines', minzoom: 14.5, paint: {'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 15, .8, 18, 2.6], 'line-opacity': .9}});
  map.addLayer({id: 'arcs', type: 'line', source: 'arcs', layout: {visibility: 'none'}, paint: {'line-color': ['get', 'color'], 'line-width': 2.5, 'line-dasharray': [2, 1.5], 'line-opacity': .85}});
  map.addLayer({id: 'trail', type: 'line', source: 'trail', filter: ['==', ['geometry-type'], 'LineString'], paint: {'line-color': '#f2711c', 'line-width': 3, 'line-opacity': .85}});
  map.addLayer({id: 'touch', type: 'circle', source: 'trail', filter: ['==', ['geometry-type'], 'Point'], paint: {'circle-radius': ['case', ['get', 'key'], 7, 4], 'circle-color': ['case', ['get', 'key'], '#ffffff', '#ffd2b0'], 'circle-stroke-color': '#f2711c', 'circle-stroke-width': 2, 'circle-pitch-alignment': 'map'}});
  map.addLayer({id: 'ext', type: 'fill-extrusion', source: 'ext', minzoom: 13, paint: {'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 1}});
  addPins();
  addVenueModels();
  map.on('click', e => { if (PLACE) return setPos(e.lngLat.lng, e.lngLat.lat, true);
    const f = map.queryRenderedFeatures(e.point, {layers: ['ext', 'ground']})[0]; if (f) return openPart(f.properties.site, f.properties.part);
    for (const id of ACTIVE) { const s = SITE[id], d = metres(e.lngLat, s); if (d < (VM[id].size_m || 100) / 2) return openSite(id); } });
  map.on('mousemove', e => { map.getCanvas().style.cursor = map.queryRenderedFeatures(e.point, {layers: ['ext', 'ground']}).length ? 'pointer' : ''; });
  const zc = () => { const z = map.getZoom(); document.body.dataset.z = z < 9.5 ? 'far' : z >= 15.2 ? 'near' : 'mid'; $('#mapread').textContent = `${Math.round(map.getPitch())}° · ${Math.round(((map.getBearing() + 540) % 360) - 180)}°`; };
  map.on('move', zc); zc();
  const h = location.hash.slice(1); if (SITE[h]) openSite(h);
});
/* uploaded venue models drawn at their GPS position, loaded only when zoomed in near them.
   Every map building that sits under an uploaded model or comes within CLEAR_M of its outline is removed completely;
   every other building stays. The map merges many houses into one feature,
   so those are split here: only the touching houses are dropped and the rest are redrawn unchanged. */
const metres = (a, s) => { const k = Math.cos(s.lat * Math.PI / 180); return Math.hypot((a.lng - s.lng) * 111320 * k, (a.lat - s.lat) * 110540); };
const toLL = (s, east, north) => [s.lng + east / (111320 * Math.cos(s.lat * Math.PI / 180)), s.lat + north / 110540];
const ITEMS = {};            // site id -> {id, obj, scene, hx, hz, hull, loading}
const CLEAR_M = 20;          // open ground kept around an uploaded model: any building closer than this to its outline is removed
let THREE = null, BLD_FILTER, BLD_SRC = null, maskKey = '';
function outline(id) {       // the model's outline on the ground in metres [east, north] around the venue
  const it = ITEMS[id], m = VM[id];
  let ring;
  if (it && it.hull && it.hull.length > 2) ring = it.hull;
  else {                     // model not loaded yet: its box, turned the same way as the model
    const hx = it && it.hx ? it.hx : (m.size_m || 100) / 2, hz = it && it.hz ? it.hz : (m.size_m || 100) / 2;
    const th = -(m.rot || 0) * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th);
    ring = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => [x * c + z * sn, -(-x * sn + z * c)]);
  }
  const bb = ring.reduce((b, [x, y]) => [Math.min(b[0], x - CLEAR_M), Math.min(b[1], y - CLEAR_M), Math.max(b[2], x + CLEAR_M), Math.max(b[3], y + CLEAR_M)], [1e9, 1e9, -1e9, -1e9]);
  return {s: SITE[id], out: ring, bb};
}
function modelHull(o) {      // convex hull of the placed model's vertices, seen from above, in metres [east, north]
  const pts = [], v = new THREE.Vector3(); let n = 0;
  o.traverse(m => { if (m.isMesh && m.geometry && m.geometry.attributes.position) n += m.geometry.attributes.position.count; });
  const step = Math.max(1, Math.floor(n / 40000));
  o.traverse(m => { if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return; const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pts.push([v.x, -v.z]); } });
  if (pts.length < 3) return null;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (q, a, b) => (a[0] - q[0]) * (b[1] - q[1]) - (a[1] - q[1]) * (b[0] - q[0]), lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
const inConvex = (p, poly) => { let sign = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (c !== 0) { if (sign && Math.sign(c) !== sign) return false; sign = Math.sign(c); } } return true; };
const inRing = (p, ring) => { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } return ins; };
const segX = (p1, p2, p3, p4) => { const d = (a, b, c) => (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]); const d1 = d(p3, p4, p1), d2 = d(p3, p4, p2), d3 = d(p1, p2, p3), d4 = d(p1, p2, p4); return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0)); };
const ptSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const segDist = (a, b, c, d) => segX(a, b, c, d) ? 0 : Math.min(ptSeg(a, c, d), ptSeg(b, c, d), ptSeg(c, a, b), ptSeg(d, a, b));
function touches(ringLL, o) {  // true if this building (ring of [lng,lat]) is under outline o or closer than CLEAR_M to it
  const kx = 111320 * Math.cos(o.s.lat * Math.PI / 180), ky = 110540, r = ringLL.map(([lng, lat]) => [(lng - o.s.lng) * kx, (lat - o.s.lat) * ky]);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < o.bb[0] || x0 > o.bb[2] || y1 < o.bb[1] || y0 > o.bb[3]) return false;
  if (r.some(p => inConvex(p, o.out))) return true;
  if (o.out.some(p => inRing(p, r))) return true;
  for (let i = 0; i < r.length - 1; i++) for (let j = 0; j < o.out.length; j++) if (segDist(r[i], r[i + 1], o.out[j], o.out[(j + 1) % o.out.length]) < CLEAR_M) return true;
  return false;
}
let maskQueued = false;
function maskBuildings() {
  if (maskQueued) return; maskQueued = true;
  requestAnimationFrame(() => { maskQueued = false;
    if (!map.getLayer('building-3d')) return;
    if (BLD_FILTER === undefined) {
      BLD_FILTER = map.getFilter('building-3d') || null;
      const base = map.getStyle().layers.find(l => l.id === 'building-3d');
      BLD_SRC = {source: base.source, layer: base['source-layer']};
      map.addSource('bld-kept', {type: 'geojson', data: {type: 'FeatureCollection', features: []}});
      map.addLayer({id: 'building-3d-kept', type: 'fill-extrusion', source: 'bld-kept', minzoom: base.minzoom || 14, paint: base.paint || {}, layout: {visibility: L.bld ? 'visible' : 'none'}}, 'building-3d');
    }
    const view = map.getBounds(), near = id => view.contains([SITE[id].lng, SITE[id].lat]) || metres(view.getCenter(), SITE[id]) < 3000;
    const outs = L.m3d && map.getZoom() >= 13 ? [...ACTIVE].filter(near).map(outline) : [];
    const touchedIds = new Set(), keep = [], seen = new Set();
    if (outs.length) {
      const feats = map.querySourceFeatures(BLD_SRC.source, {sourceLayer: BLD_SRC.layer});
      const parts = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
      const hit = poly => outs.some(o => touches(poly[0], o));
      for (const f of feats) if (f.id != null && parts(f).some(hit)) touchedIds.add(f.id);
      for (const f of feats) { if (!touchedIds.has(f.id)) continue;
        for (const poly of parts(f)) { const k = poly[0].length + ':' + poly[0][0].map(c => c.toFixed(6)).join(','); if (seen.has(k)) continue; seen.add(k);
          if (!hit(poly)) keep.push({type: 'Feature', properties: f.properties, geometry: {type: 'Polygon', coordinates: poly}}); } }
    }
    const key = [...touchedIds].sort().join(',') + '|' + keep.length;
    if (key === maskKey) return; maskKey = key;
    map.getSource('bld-kept').setData({type: 'FeatureCollection', features: keep});
    const away = touchedIds.size ? ['!', ['in', ['id'], ['literal', [...touchedIds]]]] : null;
    map.setFilter('building-3d', away ? (BLD_FILTER ? ['all', BLD_FILTER, away] : away) : BLD_FILTER); });
}
function fit(it) {           // scale to the saved size, turn, centre on the venue and stand it on the ground
  const o = it.obj, m = VM[it.id];
  o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3()), k = (m.size_m || 100) / (Math.max(sz.x, sz.z) || 1);
  it.hx = sz.x * k / 2; it.hz = sz.z * k / 2;
  o.scale.setScalar(k); o.rotation.y = -THREE.MathUtils.degToRad(m.rot || 0); o.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(o), c = b2.getCenter(new THREE.Vector3());
  o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y; o.updateMatrixWorld(true);
  it.hull = modelHull(o);
}
async function addVenueModels() {
  maskBuildings(); map.on('idle', maskBuildings);
  if (!ACTIVE.size) return;
  let GLTFLoader;
  try { THREE = await import('three'); ({GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js')); } catch (e) { console.warn('3D model layer unavailable', e); return; }
  [...ACTIVE].forEach(id => ITEMS[id] = {id, obj: null, scene: null, loading: false});
  map.addLayer({id: 'venue-models', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) { this.camera = new THREE.Camera(); this.renderer = new THREE.WebGLRenderer({canvas: m.getCanvas(), context: gl, antialias: true}); this.renderer.autoClear = false; },
    render(gl, args) { if (!L.m3d || map.getZoom() < 13) return; const bounds = map.getBounds();
      for (const it of Object.values(ITEMS)) { const s = SITE[it.id], m = VM[it.id];
        if (!bounds.contains([s.lng, s.lat]) && metres(bounds.getCenter(), s) > 3000) continue;
        if (!it.scene) { if (!it.loading) { it.loading = true; new GLTFLoader().load(m.url + '?v=' + m.uploaded_at, g => {
            const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#ffffff', '#8a9a7f', 2)); const sun = new THREE.DirectionalLight('#fff6e8', 1.6); sun.position.set(80, 200, 60); scene.add(sun);
            it.obj = g.scene; fit(it); scene.add(it.obj); it.scene = scene; maskBuildings(); map.triggerRepaint(); }, undefined, () => { it.loading = false; }); } continue; }
        const mc = maplibregl.MercatorCoordinate.fromLngLat([s.lng, s.lat], 0), k = mc.meterInMercatorCoordinateUnits();
        const l = new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new THREE.Vector3(k, -k, k)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
        this.camera.projectionMatrix = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix).multiply(l);
        this.renderer.resetState(); this.renderer.render(it.scene, this.camera); } }});
}

/* admin: place a venue exactly on the map (drag the pin or click the map, turn and resize an uploaded model) */
let PLACE = null;
function startPlacement(id) {
  const s = SITE[id], has = ACTIVE.has(id), m = VM[id];
  if (PLACE) cancelPlacement();
  closeDrawer(); clearPitch();
  PLACE = {id, lng: s.lng, lat: s.lat, size: m?.size_m, rot: m?.rot || 0};
  map.flyTo({center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 16.4), pitch: 50, duration: 1200});
  const pin = PINS[id]; pin.setDraggable(true); pin.getElement().classList.add('placing');
  PLACE.onDrag = () => { const p = pin.getLngLat(); setPos(p.lng, p.lat, false); }; pin.on('drag', PLACE.onDrag);
  $('#insp').innerHTML = `<div class="row" style="margin:0"><div class="eyebrow" style="margin:0">Adjust placement</div><button class="x" id="pl-x">✕</button></div>
    <h3 style="font:700 16px var(--display);color:var(--ink);margin:6px 0 2px">${esc(s.name)}</h3>
    <p class="sub">Drag the pin to the middle of the real ${s.type === 'stadium' ? 'stadium' : 'building'}, or click the map where it should go.${has ? ' Then turn and resize the model until it lines up with the streets.' : ''}</p>
    <div class="place-nudge"><span></span><button class="mc" data-nudge="0,2" aria-label="Move north">▲</button><span></span><button class="mc" data-nudge="-2,0" aria-label="Move west">◀</button><b id="pl-ll"></b><button class="mc" data-nudge="2,0" aria-label="Move east">▶</button><span></span><button class="mc" data-nudge="0,-2" aria-label="Move south">▼</button><span></span></div>
    ${has ? `<label>Turn <b id="pl-rot-v">${Math.round(PLACE.rot)}°</b></label><input type="range" class="pl-range" id="pl-rot" min="0" max="359" step="1" value="${Math.round(PLACE.rot)}">
      <label>Size, longest side <b id="pl-size-v">${Math.round(PLACE.size)} m</b></label><input type="range" class="pl-range" id="pl-size" min="20" max="600" step="1" value="${Math.round(PLACE.size)}">` : '<p class="sub">This venue shows its built-in model. It moves to the new spot when you save.</p>'}
    <div class="chips" style="margin-top:10px"><button class="chip primary" id="pl-save">Save placement</button><button class="chip" id="pl-cancel">Cancel</button></div>`;
  $('#insp').classList.remove('hidden'); readout();
  $('#pl-x').onclick = $('#pl-cancel').onclick = cancelPlacement;
  $('#pl-save').onclick = savePlacement;
  $('#insp').querySelectorAll('[data-nudge]').forEach(b => b.onclick = () => { const [e, n] = b.dataset.nudge.split(',').map(Number), p = toLL(SITE[id], e, n); setPos(p[0], p[1], true); });
  if (has) {
    $('#pl-rot').oninput = e => { VM[id].rot = +e.target.value; $('#pl-rot-v').textContent = e.target.value + '°'; refit(id); };
    $('#pl-size').oninput = e => { VM[id].size_m = +e.target.value; $('#pl-size-v').textContent = e.target.value + ' m'; refit(id); };
  }
  toast('Placement mode: drag the pin or click the map');
}
function readout() { if (!PLACE) return; const s = SITE[PLACE.id]; $('#pl-ll').textContent = `${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`; }
function setPos(lng, lat, movePin) { const s = SITE[PLACE.id]; s.lng = lng; s.lat = lat; if (movePin) PINS[PLACE.id].setLngLat([lng, lat]); readout(); if (ACTIVE.has(PLACE.id)) { maskBuildings(); map.triggerRepaint(); } }
function refit(id) { const it = ITEMS[id]; if (it && it.obj) fit(it); maskBuildings(); map.triggerRepaint(); }
function endPlacement() { if (!PLACE) return; const pin = PINS[PLACE.id]; pin.setDraggable(false); pin.getElement().classList.remove('placing'); pin.off('drag', PLACE.onDrag); $('#insp').classList.add('hidden'); PLACE = null; }
function cancelPlacement() { if (!PLACE) return; const {id, lng, lat, size, rot} = PLACE; setPos(lng, lat, true); if (VM[id]) { VM[id].size_m = size; VM[id].rot = rot; refit(id); } endPlacement(); toast('Placement unchanged'); }
async function savePlacement() { const {id} = PLACE, s = SITE[id];
  try { await api(`/api/sites/${id}/position`, {lat: s.lat, lng: s.lng});
    if (ACTIVE.has(id)) await api(`/api/venues/${id}/model/settings`, {size_m: VM[id].size_m, rot: VM[id].rot});
    toast('Placement saved'); location.hash = id; location.reload(); } catch (e) { toast(e.message); } }

function arcs() { const out = []; CL.forEach(c => { const nx = FIX.find(f => f.i >= TODAY && f.away === c && f.st !== 'ft'); if (!nx) return; const a = SITE[CLUBS[c].hq], b = SITE[nx.venue]; if (!a || !b) return; const pts = []; for (let t = 0; t <= 1.0001; t += .05) { const mx = (a.lng + b.lng) / 2, my = (a.lat + b.lat) / 2, dx = b.lng - a.lng, dy = b.lat - a.lat, cx = mx - dy * .25, cy = my + dx * .25; pts.push([(1 - t) ** 2 * a.lng + 2 * (1 - t) * t * cx + t * t * b.lng, (1 - t) ** 2 * a.lat + 2 * (1 - t) * t * cy + t * t * b.lat]); } out.push({type: 'Feature', geometry: {type: 'LineString', coordinates: pts}, properties: {color: CLUBS[c].color}}); }); return out; }
const PINS = {}, TAGS = {};
function addPins() {
  SITES.forEach(s => { const ti = TYPEINFO[s.type], c = s.type === 'club' ? CLUBS[s.club]?.color : ti.c, live = FIX.some(f => f.st === 'live' && f.venue === s.id);
    const e = document.createElement('div'); e.className = `pin ${s.type}${live ? ' live' : ''}`;
    e.innerHTML = `<div class="lbl">${esc(s.name)}${live ? ' <i>· LIVE</i>' : ''}</div><div class="hd" style="background:${live ? '#e11d48' : c}"><svg class="ic"><use href="#${ti.ic}"/></svg></div><div class="st"></div>`;
    e.addEventListener('click', ev => { ev.stopPropagation(); if (!PLACE) openSite(s.id); });
    PINS[s.id] = new maplibregl.Marker({element: e, anchor: 'bottom'}).setLngLat([s.lng, s.lat]).addTo(map);
    if (s.type === 'stadium') { const t = document.createElement('div'); t.className = 'board-tag'; t.addEventListener('click', ev => { ev.stopPropagation(); openPart(s.id, 'board'); }); TAGS[s.id] = new maplibregl.Marker({element: t, anchor: 'bottom', offset: [0, -70]}).setLngLat(s.boardAt).addTo(map); }
  }); refreshBoards();
}
function refreshBoards() { for (const id in TAGS) { const a = ANN.filter(x => x.scope === 'league' || x.scope === id).map(x => x.t); TAGS[id].getElement().innerHTML = `<b>STADIUM BOARD</b><span>${esc(a.join('   ●   '))}</span>`; } }
const fly = (s, o = {}) => map.flyTo({center: [s.lng, s.lat], zoom: o.zoom || 16.4, pitch: o.pitch ?? 60, bearing: (s.bearing || 0) + (o.rot ?? -28), duration: 2000, essential: true});

/* ---------------- drawer ---------------- */
function drawer(kick, title, html) { $('#d-kick').textContent = kick; $('#d-title').textContent = title; $('#d-body').innerHTML = html; $('#drawer').classList.remove('hidden'); document.body.classList.add('drawer-open'); }
function closeDrawer() { $('#drawer').classList.add('hidden'); document.body.classList.remove('drawer-open'); document.querySelectorAll('.sb').forEach(b => b.classList.remove('on', 'open')); }
$('#d-close').onclick = closeDrawer;
const item = (attrs, lead, title, sub, right = '') => `<button class="item" ${attrs}>${lead}<span class="grow"><b>${esc(title)}</b><small>${sub}</small></span>${right}</button>`;
const clubDot = c => `<span class="sw-dot" style="background:${CLUBS[c].color}"></span>`;
const pAv = p => `<span class="av" style="background:${p.club ? CLUBS[p.club].color : '#7c3aed'}">${esc(p.no ?? '')}</span>`;
const fxRow = f => item(`data-fx="${f.id}"`, `<span class="av" style="background:${f.st === 'live' ? '#e11d48' : '#13233a'}">${f.st === 'live' ? f.min + "'" : MON[dOf(f.i).getUTCMonth()]}</span>`, `${CLUBS[f.home].name} ${f.st === 'ns' ? 'v' : f.hs + ' – ' + f.as} ${CLUBS[f.away].name}`, `${esc(SITE[f.venue]?.name)} · ${fmt(f.i)}${f.cup ? ' · Cup' : ''}`, f.st === 'live' ? '<span class="pill live">LIVE</span>' : '');
const tog = (k, n, on) => `<button class="toggle${on ? ' on' : ''}" data-tog="${k}"><span class="name">${n}</span><span class="sw"></span></button>`;
const L = {pins: 1, m3d: 1, arcs: 0, bld: 1, lbl: 1};
function applyL() { const vis = (id, v) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'); ['ext', 'ground', 'lines', 'venue-models'].forEach(i => vis(i, L.m3d)); vis('arcs', L.arcs); map.getStyle().layers.forEach(l => { if (l.type === 'fill-extrusion' && l.id !== 'ext') vis(l.id, L.bld); if (l.type === 'symbol') vis(l.id, L.lbl); }); Object.values(PINS).forEach(m => m.getElement().style.display = L.pins ? '' : 'none'); maskBuildings(); }
function table() { const t = {}; CL.forEach(c => t[c] = {c, p: 0, gd: 0, pts: 0}); FIX.filter(f => f.st === 'ft' && f.i >= doy(7, 1) && !f.cup).forEach(f => { const h = t[f.home], a = t[f.away]; h.p++; a.p++; h.gd += f.hs - f.as; a.gd += f.as - f.hs; if (f.hs > f.as) h.pts += 3; else if (f.hs < f.as) a.pts += 3; else { h.pts++; a.pts++; } }); return Object.values(t).sort((a, b) => b.pts - a.pts || b.gd - a.gd); }
async function reload() { const b = await api('/api/bootstrap'); FIX = b.fixtures; FXI = Object.fromEntries(FIX.map(f => [f.id, f])); ANN = b.ann; BK = b.bk; B.cards = b.cards; refreshBoards(); badge(); }

const VIEWS = {
  live() { const Lv = FIX.filter(f => f.st === 'live'), N = FIX.filter(f => f.i > TODAY || (f.i === TODAY && f.st === 'ns')).slice(0, 4);
    drawer('Matchday live', 'Today across the league', `<div class="card"><div class="eyebrow">Being played now</div>${Lv.map(f => fxRow(f) + `<div class="chips" style="margin:2px 0 10px"><a class="btn primary" style="flex:1" href="/match/${f.id}">Open match</a><a class="btn" style="flex:1" href="/match/${f.id}/3d">3D view</a></div>`).join('') || '<p class="sub">No match is live right now.</p>'}
      <p class="sub" style="margin-top:6px">Open match to make calls, read the feed and watch the video. 3D view shows the stadium, the 3D clock, referee calls and clips.</p></div>
      <div class="card"><div class="eyebrow">Next up</div>${N.map(fxRow).join('') || '<p class="sub">Nothing scheduled.</p>'}</div>`); },
  hq() { fly(SITE.tff, {zoom: 16.6}); const T = table();
    drawer('League HQ', 'TFF headquarters', `<a class="btn primary wide" href="/stadium/tff"><svg class="ic"><use href="#i-enter"/></svg>Enter TFF headquarters in 3D</a>${ADMIN ? `<button class="btn wide" data-place="tff">Adjust placement on the map</button>` : ''}${ADMIN ? `<div class="card"><div class="eyebrow">Publish to stadium boards</div>
      <label>Announcement</label><textarea id="ann-t" rows="2" placeholder="e.g. Kick-off moved to 19:00 for Matchday 15"></textarea>
      <label>Show on</label><select id="ann-s"><option value="league">Every stadium board</option>${SITES.filter(s => s.type === 'stadium').map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <button class="btn primary wide" id="ann-go" style="margin-top:10px">Publish to the boards</button></div>
      <div class="card"><div class="eyebrow">Waiting for decisions</div>${item('data-tab-go="bookings"', `<span class="av" style="background:#c27a0e">${BK.filter(b => b.st === 'pending').length}</span>`, 'Stadium booking requests', 'Decided by each stadium manager, visible here')}
      ${item('data-admin="1"', '<span class="av" style="background:#7c3aed"><svg class="ic"><use href="#i-admin"/></svg></span>', 'Moderation and match control', 'Referee calls, crowd verdicts, users')}</div>` : ''}
      <div class="card"><div class="eyebrow">Latest from HQ</div>${ANN.slice(0, 4).map(a => `<p class="sub" style="color:var(--ink2);margin:6px 0"><b>${fmt(a.d)}</b> · ${esc(a.t)}</p>`).join('')}</div>
      <div class="card"><div class="eyebrow">League table · ${YEAR}/${String(YEAR + 1).slice(2)} so far</div><table class="tb"><tr><th>#</th><th>Club</th><th>P</th><th>GD</th><th>Pts</th></tr>${T.map((r, k) => `<tr><td>${k + 1}</td><td>${clubDot(r.c)} ${CLUBS[r.c].sh}</td><td>${r.p}</td><td>${r.gd > 0 ? '+' : ''}${r.gd}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table></div>`);
    $('#ann-go') && ($('#ann-go').onclick = async () => { const t = $('#ann-t').value.trim(); if (!t) return toast('Write the announcement first'); try { await api('/api/announcements', {body: t, scope: $('#ann-s').value}); await reload(); $('#ann-t').value = ''; toast('Published. Zoom into any stadium to see it on the board'); } catch (e) { toast(e.message); } }); },
  stadiums() { drawer('Stadiums', 'Venues and managers', SITES.filter(s => s.type === 'stadium').map(s => { const n = FIX.find(f => f.venue === s.id && (f.st === 'live' || f.i >= TODAY) && f.st !== 'ft'); return item(`data-site="${s.id}"`, `<span class="av" style="background:${n && n.st === 'live' ? '#e11d48' : '#f2711c'}"><svg class="ic"><use href="#i-stadium"/></svg></span>`, s.name, `${esc(s.city)} · Manager ${esc(s.manager)}<br>${n ? (n.st === 'live' ? 'LIVE now: ' : 'Next: ') + fxName(n) + ' · ' + fmt(n.i) : 'No fixture booked'}`); }).join('')); },
  clubs() { drawer('Club headquarters', 'Clubs', Object.entries(CLUBS).map(([k, c]) => item(`data-site="${c.hq}"`, `<span class="av" style="background:${c.color}">${c.sh}</span>`, c.name, `${esc(SITE[c.hq]?.city)} · ${squad(k).length} players · home: ${esc(SITE[c.home]?.name)}`)).join('')); },
  bookings() { const Bs = BK.map(b => `<div class="card" style="padding:10px 12px"><div class="row" style="margin:0"><b style="color:var(--ink)">${esc(b.who)}</b><span class="pill ${b.st === 'approved' ? 'ok' : b.st === 'declined' ? 'no' : 'wait'}">${b.st}</span></div>
      <div class="sub">${esc(b.what)} · ${esc(SITE[b.venue]?.name)} · ${fmt(b.when)}</div><div class="chips" style="margin-top:7px">${b.st === 'pending' && STAFF ? `<button class="chip primary" data-bk="${b.id}" data-st="approved">Approve</button><button class="chip" data-bk="${b.id}" data-st="declined">Decline</button>` : ''}<button class="chip" data-site="${b.venue}">See venue</button></div></div>`).join('');
    drawer('Bookings', 'Who plays where, and when', `<p class="sub" style="padding:0 4px">Each stadium manager decides who uses their venue. League HQ sees every decision.</p>
      <div class="card"><div class="eyebrow">Request a booking</div><label>Venue</label><select id="bk-v">${SITES.filter(s => s.type === 'stadium' || s.type === 'booking').map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <label>Date</label><input type="date" id="bk-d" value="${isoOf(Math.min(NDAYS - 1, TODAY + 1))}"><label>What for</label><input id="bk-p" placeholder="e.g. Training session"><button class="btn primary wide" id="bk-go" style="margin-top:10px">Send request</button></div>${Bs}`);
    $('#bk-go').onclick = async () => { try { await api('/api/bookings', {venue: $('#bk-v').value, day: $('#bk-d').value, purpose: $('#bk-p').value}); await reload(); VIEWS.bookings(); toast('Request sent to the stadium manager'); } catch (e) { toast(e.message); } }; },
  players() { drawer('Player registry', 'Find a player', `<input id="psearch" placeholder="Search by name, club or school"><div class="chips" id="pfilt" style="margin-top:8px">${['All', 'GK', 'DF', 'MF', 'FW', 'Prospects'].map((x, k) => `<button class="chip${k ? '' : ' on'}" data-pf="${x}">${x}</button>`).join('')}</div><div id="plist"></div>`); listPlayers(); },
  basemap() { drawer('Basemap', 'Places to go', `<div class="card"><div class="eyebrow">Map</div><div class="row"><span>Original 3D</span><span class="pill or">In use</span></div>${tog('bld', 'Basemap 3D buildings', L.bld)}${tog('lbl', 'Place names', L.lbl)}</div>
      <div class="card"><div class="eyebrow">Regions</div><div class="chips">${[['all', 'All Tanzania'], ['dar', 'Dar es Salaam'], ['mkwakwani', 'Tanga'], ['jamhuri', 'Dodoma'], ['kirumba', 'Mwanza'], ['amri', 'Arusha'], ['sokoine', 'Mbeya']].map(([k, n]) => `<button class="chip" data-go="${k}">${n}</button>`).join('')}</div></div>
      ${['hq', 'stadium', 'club', 'booking'].map(t => `<div class="card"><div class="eyebrow">${{hq: 'Headquarters', stadium: 'Stadiums', club: 'Club headquarters', booking: 'Training grounds'}[t]}</div>${SITES.filter(s => s.type === t).map(s => item(`data-site="${s.id}"`, '', s.name, esc(s.city) + ` · ${(+s.lat).toFixed(4)}, ${(+s.lng).toFixed(4)}`)).join('')}</div>`).join('')}`); },
  layers() { drawer('Layers', 'What the map shows', `<div class="card">${tog('pins', 'Venue pins', L.pins)}${tog('m3d', '3D stadiums and buildings', L.m3d)}${tog('arcs', 'Team travel to next away match', L.arcs)}${tog('bld', 'Basemap 3D buildings', L.bld)}${tog('lbl', 'Place names', L.lbl)}</div>
      <div class="card"><div class="eyebrow">Inside a stadium</div><p class="sub">Zoom in to a stadium and click its parts: the <b>pitch</b> for match activity, the <b>board</b> for announcements, the <b>teal building</b> for the data vault, the <b>stands</b> to follow along. Or press <b>Enter the stadium</b> to walk inside.</p></div>`); },
  timeline() { closeDrawer(); openTL({kind: 'league'}); setSb('timeline', 'open'); },
};
let pf = 'All', pTimer = null;
async function listPlayers() { const q = $('#psearch')?.value || ''; const pos = ['GK', 'DF', 'MF', 'FW'].includes(pf) ? pf : '';
  try { const r = await api(`/api/players?q=${encodeURIComponent(q)}&pos=${pos}${pf === 'Prospects' ? '&prospects=1' : ''}`);
    $('#plist').innerHTML = r.map(p => item(`data-player="${p.id}"`, pAv(p), p.name, p.prospect ? `${esc(p.school || 'Prospect')} · ${p.pos} · age ${p.age}` : `${esc(p.club_name)} · ${p.pos} · #${p.no} · age ${p.age}`)).join('') || '<p class="sub">No players match.</p>'; } catch (e) { toast(e.message); } }

/* site + 3D part views */
function openSite(id) { const s = SITE[id]; if (!s) return; clearPitch(); fly(s); setSb(null);
  if (s.type === 'hq') return VIEWS.hq();
  if (s.type === 'stadium') return stadiumView(s);
  if (s.type === 'club') return clubView(s);
  const Bs = BK.filter(b => b.venue === id);
  drawer('Training ground', s.name, `<a class="btn primary wide" href="/stadium/${s.id}"><svg class="ic"><use href="#i-enter"/></svg>Enter the training ground in 3D</a>${ADMIN ? `<button class="btn wide" data-place="${s.id}">Adjust placement on the map</button>` : ''}<div class="card"><div class="row"><span class="k">Where</span><span>${esc(s.city)}</span></div><div class="row"><span class="k">GPS</span><span>${(+s.lat).toFixed(4)}, ${(+s.lng).toFixed(4)}</span></div></div><div class="card"><div class="eyebrow">Bookings</div>${Bs.map(b => `<div class="row"><span>${esc(b.who)} · ${fmt(b.when)}</span><span class="pill ${b.st === 'approved' ? 'ok' : 'wait'}">${b.st}</span></div>`).join('') || '<p class="sub">No bookings yet.</p>'}</div>`); }
function stadiumView(s) { const H = FIX.filter(f => f.venue === s.id), n = H.find(f => f.st === 'live') || H.find(f => f.st === 'ns' && f.i >= TODAY), last = [...H].reverse().find(f => f.st === 'ft');
  drawer('Stadium · ' + s.city, s.name, `<a class="btn primary wide" href="/stadium/${s.id}"><svg class="ic"><use href="#i-enter"/></svg>Enter the stadium in 3D</a>
${ADMIN ? `<button class="btn wide" data-place="${s.id}">Adjust placement on the map</button>` : ''}
    <div class="card"><div class="row"><span class="k">Stadium manager</span><span>${esc(s.manager)}</span></div><div class="row"><span class="k">Capacity</span><span>${(s.cap || 0).toLocaleString()}</span></div><div class="row"><span class="k">GPS</span><span>${(+s.lat).toFixed(4)}, ${(+s.lng).toFixed(4)}</span></div></div>
    <div class="card"><div class="eyebrow">Parts of the stadium on the map</div><div class="chips"><button class="chip" data-part="pitch" data-s="${s.id}">Pitch</button><button class="chip" data-part="board" data-s="${s.id}">Board</button><button class="chip" data-part="vault" data-s="${s.id}">Data vault</button><button class="chip" data-part="stands" data-s="${s.id}">Stands</button></div></div>
    <div class="card"><div class="eyebrow">${n && n.st === 'live' ? 'Live now' : 'Next here'}</div>${n ? fxRow(n) : '<p class="sub">Nothing scheduled.</p>'}${n && n.st === 'live' ? `<div class="chips"><a class="btn primary" style="flex:1" href="/match/${n.id}">Open match</a><a class="btn" style="flex:1" href="/match/${n.id}/3d">3D view</a></div>` : ''}${last ? '<div class="eyebrow" style="margin-top:8px">Last result</div>' + fxRow(last) : ''}</div>`); }
function clubView(s) { const c = CLUBS[s.club], n = FIX.find(f => f.st !== 'ft' && f.i >= TODAY && (f.home === s.club || f.away === s.club));
  drawer('Club headquarters', c.name, `<a class="btn primary wide" href="/stadium/${s.id}"><svg class="ic"><use href="#i-enter"/></svg>Enter the club headquarters in 3D</a>${ADMIN ? `<button class="btn wide" data-place="${s.id}">Adjust placement on the map</button>` : ''}<div class="card"><div class="row"><span class="k">Home stadium</span><span>${esc(SITE[c.home]?.name)}</span></div><div class="row"><span class="k">Next match</span><span>${n ? fxName(n) + ' · ' + fmt(n.i) : 'None'}</span></div></div>
    <div class="card"><div class="eyebrow">Squad · pick a player to see their year</div>${squad(s.club).map(p => item(`data-player="${p.id}"`, pAv(p), p.name, `${p.pos} · age ${p.age}${p.nat ? ' · national team' : ''}`)).join('')}</div>`); }
async function openPart(id, part) { const s = SITE[id]; if (!s) return;
  if (['hq', 'club', 'booking'].includes(part)) return openSite(id);
  if (part === 'board') { const a = ANN.filter(x => x.scope === 'league' || x.scope === id);
    return drawer('Stadium board · ' + s.name, 'Announcements', a.map(x => `<div class="card" style="padding:10px 12px"><div class="row" style="margin:0"><span class="pill ${x.scope === 'league' ? 'or' : ''}">${x.scope === 'league' ? 'League HQ' : 'Stadium'}</span><small class="sub">${fmt(x.d)}</small></div><p style="margin-top:6px;font-weight:700;color:var(--ink)">${esc(x.t)}</p></div>`).join('') + (ADMIN ? `<button class="btn wide" data-tab-go="hq">Publish from League HQ</button>` : '')); }
  if (part === 'vault') { try { const r = await api(`/api/stadium/${id}/room/server`); const st = r.stats || {};
      return drawer('Data vault · ' + s.name, 'Everything played here', `<div class="stats3"><div class="stat"><b>${st.matches ?? 0}</b><span>matches</span></div><div class="stat"><b>${st.players ?? 0}</b><span>players</span></div><div class="stat"><b>${st.records ?? 0}</b><span>records</span></div></div><a class="btn wide" href="/stadium/${id}">Open the server room in 3D</a>`);
    } catch (e) { return drawer('Data vault · ' + s.name, 'Locked', `<div class="card" style="background:#13233a;color:#fff"><b>Admin only</b><p class="sub" style="color:#cbd5e1;margin-top:4px">${esc(e.message)}</p></div>`); } }
  if (part === 'stands') return drawer('Stands · ' + s.name, 'Fans following along', `<div class="stats3"><div class="stat"><b>${((s.cap || 0) * .71 | 0).toLocaleString()}</b><span>last crowd</span></div><div class="stat"><b>${(s.cap || 0).toLocaleString()}</b><span>capacity</span></div><div class="stat"><b>${FIX.filter(f => f.venue === id && f.st === 'ft').length}</b><span>games here</span></div></div>
    <div class="card"><p class="sub">Fans open this same 3D stadium on their own accounts: live positions, the board, stats and clips.</p><a class="btn primary wide" style="margin-top:8px" href="/stadium/${id}">Enter the stadium</a></div>`);
  const f = FIX.find(x => x.venue === id && x.st === 'live') || [...FIX].reverse().find(x => x.venue === id && x.st === 'ft');
  if (!f) return toast('No match has been played here yet');
  const lv = await showMatch(f); if (!lv) return;
  drawer('Pitch · ' + s.name, fxName(f), `<div class="card"><div class="row" style="margin:0"><b style="color:var(--ink)">${CLUBS[f.home].name}</b><span class="pill ${f.st === 'live' ? 'live' : ''}">${f.st === 'live' ? lv.minute + "'" : 'Full time'}</span><b style="color:var(--ink)">${CLUBS[f.away].name}</b></div><div style="text-align:center;font:700 30px var(--display);color:var(--ink);margin:6px 0">${lv.fixture.hs} – ${lv.fixture.as}</div>${f.st === 'live' ? `<div class="chips"><a class="btn primary" style="flex:1" href="/match/${f.id}">Open match</a><a class="btn" style="flex:1" href="/match/${f.id}/3d">3D view</a></div>` : ''}</div>
    ${['home', 'away'].map(side => `<div class="card"><div class="eyebrow">${CLUBS[f[side]].name} · on the pitch</div>${lv.lineups[side].filter(p => !p.bench).map(p => item(`data-player="${p.id}"`, pAv({club: f[side], no: p.no}), p.name, p.pos)).join('')}</div>`).join('')}`); }

/* players on the pitch */
let MK = [], liveTimer = null;
const rp = {t: null};
function clearPitch() { MK.forEach(m => m.remove()); MK = []; clearInterval(liveTimer); clearInterval(rp.t); rp.t = null; map.getSource('trail')?.setData(fc([])); if (!PLACE) $('#insp').classList.add('hidden'); }
const FORM = [[-47, 0], [-32, -24], [-34, -8], [-34, 8], [-32, 24], [-14, -16], [-16, 0], [-14, 16], [6, -22], [10, 0], [6, 22]];
async function showMatch(f) { clearPitch(); const s = SITE[f.venue]; fly(s, {zoom: 17, pitch: 62});
  let lv; try { lv = await api(`/api/fixtures/${f.id}/live`); } catch (e) { toast(e.message); return null; }
  const ball = document.createElement('div'); ball.className = 'ball'; const bm = new maplibregl.Marker({element: ball}).setLngLat(s.f(0, 0)).addTo(map); MK.push(bm);
  const pos = [];
  [['home', 1], ['away', -1]].forEach(([side, dir]) => lv.lineups[side].filter(p => !p.bench).forEach((p, k) => { const club = f[side], e = document.createElement('div'); e.className = 'pl'; e.style.background = CLUBS[club].color; e.textContent = p.no ?? ''; e.title = p.name;
    e.addEventListener('click', ev => { ev.stopPropagation(); playerPop({...p, club}, f, lv); }); const b = FORM[(p.slot ?? k) % 11]; const m = new maplibregl.Marker({element: e}).setLngLat(s.f(b[0] * dir * .92, b[1] * dir)).addTo(map); MK.push(m); pos.push({m, b, dir}); }));
  if (f.st === 'live') { let ph = 0; liveTimer = setInterval(() => { ph += .35; const sh = Math.sin(ph) * 14; pos.forEach(o => o.m.setLngLat(s.f(o.b[0] * o.dir * .92 + sh, o.b[1] * o.dir + Math.sin(ph + o.b[1]) * 3))); bm.setLngLat(s.f(sh * 1.6 + Math.cos(ph * 1.7) * 12, Math.sin(ph * 1.3) * 20)); }, 1000); }
  return lv; }
function playerPop(p, f, lv) { const goals = lv.events.filter(e => e.type === 'goal' && e.player_id === p.id).length, cards = lv.events.filter(e => e.type !== 'goal' && e.player_id === p.id);
  $('#insp').innerHTML = `<div class="row" style="margin:0"><div class="eyebrow" style="margin:0">${f.st === 'live' ? 'Live · ' + lv.minute + "'" : 'Played here'}</div><button class="x" data-close-insp>✕</button></div>
  <div class="tl-who" style="margin:8px 0">${pAv(p)}<div><b>${esc(p.name)}</b><small>${CLUBS[p.club].name} · ${p.pos}</small></div></div>
  <div class="stats3"><div class="stat"><b>${goals}</b><span>goals</span></div><div class="stat"><b>${cards.length}</b><span>cards</span></div><div class="stat"><b>${(lv.crowd[p.id]?.yellow || 0) + (lv.crowd[p.id]?.red || 0)}</b><span>crowd cards</span></div></div>
  <button class="btn primary wide" style="margin-top:10px" data-player="${p.id}">Open ${esc(p.name.split(' ')[0])}'s year</button>`; $('#insp').classList.remove('hidden'); }

/* ---------------- 3D timeline ---------------- */
const EC = {match: '#f2711c', bench: '#94a3b8', training: '#9aa9bb', injury: '#e11d48', medical: '#10b981', national: '#7c3aed', media: '#0ea5a4', contract: '#ca8a04', fixture: '#f2711c', announce: '#13233a', booking: '#0ea5a4', card: '#eab308'};
const LANES = {player: [['Matches', ['match', 'bench']], ['Training', ['training']], ['Medical', ['injury', 'medical']], ['National team', ['national']], ['Media & admin', ['media', 'contract']]],
  league: [['Fixtures', ['fixture']], ['Announcements', ['announce']], ['Bookings', ['booking']], ['Discipline', ['card']]]};
const LABEL = {match: 'Match', bench: 'On the bench', training: 'Training', injury: 'Injured / rehab', medical: 'Medical check', national: 'National team camp', media: 'Media duty', contract: 'Contract / admin', fixture: 'Fixtures', announce: 'HQ announcement', booking: 'Stadium booking', card: 'Cards shown'};
const TL = {ent: null, ev: [], lvl: 'year', m: null, day: null};
function leagueEvents() { const ev = [], byDay = {};
  FIX.forEach(f => (byDay[f.i] = byDay[f.i] || []).push(f));
  Object.entries(byDay).forEach(([i, fx]) => ev.push({i: +i, type: 'fixture', fxs: fx, n: fx.length, fut: +i > TODAY}));
  ANN.forEach(a => ev.push({i: a.d, type: 'announce', fut: a.d > TODAY, note: a.t}));
  BK.forEach(b => ev.push({i: b.when, type: 'booking', fut: b.when > TODAY, note: `${b.who}: ${b.what}`}));
  (B.cards || []).forEach(([i, n]) => ev.push({i, type: 'card', n}));
  return ev.filter(e => e.i >= 0 && e.i < NDAYS); }
async function openTL(ent) {
  let tl = null;
  if (ent.kind === 'player') { try { tl = await api(`/api/players/${ent.id}/timeline`); } catch (e) { return toast(e.message); } ent.p = tl.player; }
  TL.ent = ent; TL.ev = ent.kind === 'player' ? tl.events : leagueEvents(); TL.lvl = 'year'; TL.m = null; TL.day = null;
  const t = $('#tl'); t.classList.remove('hidden', 'min');
  const p = ent.p; $('#tl-who').innerHTML = ent.kind === 'player' ? `${pAv(p)}<div><b>${esc(p.name)}</b><small>${p.club ? esc(p.club_name) + ' · ' : esc(p.school || 'Prospect') + ' · '}${p.pos}${p.no ? ' · #' + p.no : ''}</small></div>` : `<span class="av" style="background:#13233a"><svg class="ic"><use href="#i-hq"/></svg></span><div><b>League ${YEAR}</b><small>Every fixture, booking and decision</small></div>`;
  const lanes = LANES[ent.kind === 'player' ? 'player' : 'league']; $('#tl-legend').innerHTML = lanes.map(l => `<span><i style="background:${EC[l[1][0]]}"></i>${l[0]}</span>`).join('');
  renderTL(); }
function renderTL() { const sc = $('#tl-scene');
  const cr = [['year', String(YEAR)]]; if (TL.m != null) cr.push(['month', MONL[TL.m]]); if (TL.day != null) cr.push(['day', fmt(TL.day)]);
  $('#tl-crumbs').innerHTML = cr.map((c, k) => `<button class="crumb${k === cr.length - 1 ? ' cur' : ''}" data-lvl="${c[0]}">${c[1]}</button>`).join('<i>›</i>');
  if (TL.lvl === 'year') year(sc); else month(sc); side(); }
function year(sc) { const lanes = LANES[TL.ent.kind === 'player' ? 'player' : 'league'], W = Math.max(480, sc.clientWidth - 270), LH = 48, H = lanes.length * LH, px = W / NDAYS;
  let h = `<div class="rb enter" style="width:${W}px;height:${H}px">`;
  for (let m = 0; m < 12; m++) { const s = doy(m, 1), n = dim(m), E = TL.ev.filter(e => e.i >= s && e.i < s + n), cnt = E.filter(e => e.type === 'match' || e.type === 'fixture').reduce((a, e) => a + (e.n || 1), 0);
    h += `<div class="seg${m % 2 ? ' alt' : ''}" data-m="${m}" style="left:${s * px}px;width:${n * px}px;height:${H}px">`;
    E.forEach(e => { const li = lanes.findIndex(l => l[1].includes(e.type)); if (li < 0) return; const x = (e.i - s + .5) * px, y = li * LH + LH / 2, c = EC[e.type];
      const tip = esc(fmt(e.i) + ' · ' + (e.fx ? fxName(e.fx) : e.fxs ? e.n + ' matches' : e.note || LABEL[e.type]) + (e.st ? ' · rating ' + e.st.rating : ''));
      if (['match', 'fixture', 'bench'].includes(e.type)) { const hh = e.type === 'fixture' ? 10 + e.n * 12 : e.st ? 14 + (e.st.rating - 5) * 13 : e.type === 'bench' ? 7 : 18; h += `<i class="peg${e.fut ? ' fut' : ''}" data-t="${tip}" style="left:${x}px;top:${y - hh}px;--h:${hh}px;--c:${c}"></i>`; }
      else h += `<i class="dt${e.fut ? ' fut' : ''}" data-t="${tip}" style="left:${x}px;top:${y}px;--c:${c}"></i>`; });
    h += `<div class="mlab">${MON[m]}<small>${cnt} ${TL.ent.kind === 'player' ? 'games' : 'fixtures'}</small></div></div>`; }
  lanes.forEach((l, k) => { h += `<div class="lane" style="top:${k * LH}px"></div><div class="lanelab" style="top:${k * LH}px;height:${LH}px">${l[0]}</div>`; });
  h += `<div class="today" style="left:${(TODAY + .5) * px}px;height:${H + 8}px"><span>Today</span></div></div><div class="tl-hint">Scroll up over a month, or click it, to open it. Solid = happened · outlined = planned.</div><div class="tip2 hidden" id="tip2"></div>`;
  sc.innerHTML = h; }
function month(sc) { const m = TL.m, n = dim(m), off = (new Date(Date.UTC(YEAR, m, 1)).getUTCDay() + 6) % 7, S = 58, GP = 10, player = TL.ent.kind === 'player';
  let h = `<div class="cal enter" style="width:${7 * (S + GP)}px;height:${Math.ceil((off + n) / 7) * (S + GP) + 24}px">`;
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((w, k) => h += `<div class="wd" style="left:${k * (S + GP)}px;top:0">${w}</div>`);
  const RANK = ['match', 'fixture', 'national', 'injury', 'bench', 'training', 'medical', 'media', 'contract', 'announce', 'booking', 'card'];
  for (let d = 1; d <= n; d++) { const i = doy(m, d), k = off + d - 1, E = TL.ev.filter(e => e.i === i).sort((a, b) => RANK.indexOf(a.type) - RANK.indexOf(b.type)), e = E[0];
    let c = '#eef2f6', hh = 3, tc = '#64748b', sc2 = '';
    if (e) { c = EC[e.type]; tc = '#fff'; hh = {match: e.st ? 16 + (e.st.rating - 5) * 16 : 14, fixture: 12 + e.n * 14, national: 22, injury: 10, bench: 8, training: 6 + (e.load || 60) / 14}[e.type] || 5;
      if (e.type === 'training') { c = '#cbd5e1'; tc = '#334155'; }
      if (e.fx && e.fx.st !== 'ns') { const hm = e.fx.home === TL.ent.p?.club; sc2 = `<span class="sc">v ${CLUBS[hm ? e.fx.away : e.fx.home].sh} ${hm ? e.fx.hs : e.fx.as}–${hm ? e.fx.as : e.fx.hs}</span>`; }
      if (e.type === 'fixture') sc2 = `<span class="sc">${e.n} match${e.n > 1 ? 'es' : ''}</span>`;
      if (e.fut) { hh = 4; tc = '#334155'; } }
    const sh = (c, a) => `color-mix(in srgb,${c} ${100 - a}%,#0b1526)`;
    h += `<div class="blk${e && e.fut ? ' fut' : ''}${TL.day === i ? ' sel' : ''}" data-i="${i}" data-t="${esc(fmt(i) + (E.length ? ' · ' + E.map(x => x.fx ? fxName(x.fx) : LABEL[x.type]).join(', ') : ' · rest'))}" style="left:${(k % 7) * (S + GP)}px;top:${24 + Math.floor(k / 7) * (S + GP)}px;--h:${hh}px;--c:${c};--c2:${sh(c, 22)};--c3:${sh(c, 38)};--tc:${tc}">
      <div class="fr"></div><div class="rt"></div><div class="tp"><span class="num">${d}</span>${sc2}<span class="mk">${E.slice(1, 4).map(x => `<i style="background:${EC[x.type]}"></i>`).join('')}</span></div></div>`; }
  h += `</div><div class="tl-hint">Block height = how big the day was${player ? ' (rating on match days, training load otherwise)' : ' (number of matches)'}. Click a day.</div><div class="tip2 hidden" id="tip2"></div>`;
  sc.innerHTML = h; }
function side() { const sd = $('#tl-side'), player = TL.ent.kind === 'player', p = TL.ent.p;
  if (TL.day == null) { const E = TL.m == null ? TL.ev : TL.ev.filter(e => dOf(e.i).getUTCMonth() === TL.m);
    if (player) { const M = E.filter(e => e.st), g = M.reduce((a, e) => a + e.st.goals, 0), as = M.reduce((a, e) => a + e.st.ast, 0), r = M.length ? (M.reduce((a, e) => a + +e.st.rating, 0) / M.length).toFixed(1) : '–';
      sd.innerHTML = `<div class="card"><div class="eyebrow">${TL.m == null ? YEAR + ' so far' : MONL[TL.m]}</div><div class="stats3"><div class="stat"><b>${M.length}</b><span>games</span></div><div class="stat"><b>${g}</b><span>goals</span></div><div class="stat"><b>${as}</b><span>assists</span></div><div class="stat"><b>${r}</b><span>avg rating</span></div><div class="stat"><b>${E.filter(e => e.type === 'training' && !e.fut).length}</b><span>sessions</span></div><div class="stat"><b>${E.filter(e => e.type === 'injury').length}</b><span>days injured</span></div></div></div>
        <div class="card"><div class="eyebrow">Best games</div>${[...M].sort((x, y) => y.st.rating - x.st.rating).slice(0, 4).map(e => item(`data-day="${e.i}"`, `<span class="av" style="background:#f2711c">${e.st.rating}</span>`, fxName(e.fx), `${fmt(e.i)} · ${esc(SITE[e.fx.venue]?.name)}`)).join('') || `<p class="sub">${p.prospect ? 'Prospects have no league games yet. Their school and academy events will appear here.' : 'No games in this period.'}</p>`}</div>`; }
    else { const F = E.filter(e => e.type === 'fixture'); sd.innerHTML = `<div class="card"><div class="eyebrow">${TL.m == null ? YEAR : MONL[TL.m]}</div><div class="stats3"><div class="stat"><b>${F.reduce((a, e) => a + e.n, 0)}</b><span>matches</span></div><div class="stat"><b>${E.filter(e => e.type === 'booking').length}</b><span>bookings</span></div><div class="stat"><b>${E.filter(e => e.type === 'card').reduce((a, e) => a + e.n, 0)}</b><span>cards</span></div></div></div>
      <div class="card"><div class="eyebrow">Live and next</div>${FIX.filter(f => f.st === 'live' || (f.i >= TODAY && f.st === 'ns')).slice(0, 5).map(fxRow).join('')}</div>`; }
    return; }
  const E = TL.ev.filter(e => e.i === TL.day);
  if (!E.length) { sd.innerHTML = `<div class="card"><div class="eyebrow">${fmt(TL.day)}</div><p class="sub">Rest day. Nothing recorded.</p></div>`; return; }
  sd.innerHTML = E.map(e => {
    if (e.type === 'fixture') return `<div class="card"><div class="eyebrow">${fmt(e.i)} · fixtures</div>${e.fxs.map(fxRow).join('')}</div>`;
    if (e.type === 'match' && e.st) { const s = e.st, f = e.fx, opp = CLUBS[f.home === p.club ? f.away : f.home], us = f.home === p.club ? f.hs : f.as, them = f.home === p.club ? f.as : f.hs, res = us > them ? ['W', 'ok'] : us < them ? ['L', 'no'] : ['D', 'wait'];
      return `<div class="card"><div class="row" style="margin:0"><div class="eyebrow" style="margin:0">${fmt(e.i)} · ${f.cup ? 'Cup' : 'League'}</div><span class="pill ${f.st === 'live' ? 'live' : res[1]}">${f.st === 'live' ? 'LIVE ' + f.min + "'" : res[0] + ' ' + us + '–' + them}</span></div>
        <h3 style="margin:6px 0 2px">v ${opp.name}</h3><div class="chips"><button class="chip" data-site="${f.venue}">${esc(SITE[f.venue]?.name)}</button>${f.st === 'live' ? `<a class="chip primary" href="/match/${f.id}">Match centre</a>` : ''}</div></div>
        <div class="stats3"><div class="stat"><b>${s.mins}'</b><span>minutes</span></div><div class="stat"><b>${s.goals}</b><span>goals</span></div><div class="stat"><b>${s.ast}</b><span>assists</span></div><div class="stat"><b>${s.rating ?? '–'}</b><span>rating</span></div><div class="stat"><b>${s.dist ?? '–'}</b><span>km</span></div><div class="stat"><b>${s.sprints ?? '–'}</b><span>sprints</span></div><div class="stat"><b>${s.passes ?? '–'}</b><span>passes</span></div><div class="stat"><b>${s.acc ?? '–'}%</b><span>pass acc.</span></div><div class="stat"><b>${s.tackles ?? '–'}</b><span>tackles</span></div></div>
        <div class="card"><div class="eyebrow">Where they played</div><div class="mini-pitch"><svg viewBox="-52.5 -34 105 68" preserveAspectRatio="none"><g fill="none" stroke="#fff" stroke-width=".5" opacity=".8"><rect x="-52.5" y="-34" width="105" height="68"/><path d="M0-34v68"/><circle r="9.15"/><rect x="-52.5" y="-20.16" width="16.5" height="40.3"/><rect x="36" y="-20.16" width="16.5" height="40.3"/></g>${s.touches.map(t => `<circle cx="${t.x}" cy="${-t.y}" r="${t.goal ? 2.6 : 1.5}" fill="${t.goal ? '#fff' : '#ffb27a'}" stroke="#f2711c" stroke-width=".5" opacity=".9"/>`).join('')}</svg></div>
          ${s.touches.length ? `<button class="btn primary wide" style="margin-top:9px" data-replay="${e.i}">Put ${esc(p.name.split(' ')[0])} on the pitch at ${esc(SITE[f.venue]?.name)}</button>` : ''}</div>`; }
    if (e.type === 'match') return `<div class="card"><div class="eyebrow">${fmt(e.i)} · planned</div><h3>${fxName(e.fx)}</h3><p class="sub">At ${esc(SITE[e.fx.venue]?.name)}. Stats appear here once it is played.</p><button class="chip" data-site="${e.fx.venue}">See the stadium</button></div>`;
    if (e.type === 'bench') return `<div class="card"><div class="eyebrow">${fmt(e.i)}</div><h3>Not in the starting XI · ${fxName(e.fx)}</h3></div>`;
    if (e.type === 'training') return `<div class="card"><div class="eyebrow">${fmt(e.i)} · training</div><div class="row"><span class="k">Load</span><span>${e.fut ? 'planned' : e.load + '%'}</span></div><div style="height:7px;border-radius:9px;background:rgba(15,23,42,.08);overflow:hidden"><i style="display:block;height:100%;width:${e.fut ? 0 : e.load}%;background:#f2711c"></i></div><div class="row"><span class="k">Where</span><span>${esc(SITE[CLUBS[p.club]?.hq]?.name)}</span></div></div>`;
    if (e.type === 'announce' || e.type === 'booking') return `<div class="card"><div class="eyebrow">${fmt(e.i)} · ${LABEL[e.type]}</div><p class="sub" style="color:var(--ink2)">${esc(e.note)}</p></div>`;
    if (e.type === 'card') return `<div class="card"><div class="eyebrow">${fmt(e.i)}</div><h3 style="margin:0">${e.n} card${e.n > 1 ? 's' : ''} shown</h3></div>`;
    return `<div class="card"><div class="eyebrow">${fmt(e.i)}</div><h3 style="margin:0">${LABEL[e.type]}</h3>${e.note ? `<p class="sub">${esc(e.note)}</p>` : ''}</div>`; }).join(''); }
function setLvl(l) { if (l === 'year') { TL.lvl = 'year'; TL.m = null; TL.day = null; } else if (l === 'month') { TL.lvl = 'month'; TL.day = null; } renderTL(); }
function openMonth(m) { TL.lvl = 'month'; TL.m = m; TL.day = null; renderTL(); }
function openDay(i) { TL.lvl = 'month'; TL.m = dOf(i).getUTCMonth(); TL.day = i; renderTL(); }
$('#tl-crumbs').onclick = e => { const b = e.target.closest('[data-lvl]'); if (b) setLvl(b.dataset.lvl); };
$('#tl-out').onclick = () => { if (TL.day != null) setLvl('month'); else if (TL.m != null) setLvl('year'); };
$('#tl-in').onclick = () => { if (TL.lvl === 'year') openMonth(dOf(TODAY).getUTCMonth()); else if (TL.day == null) { const e = TL.ev.find(e => dOf(e.i).getUTCMonth() === TL.m && (e.st || e.type === 'fixture')); if (e) openDay(e.i); } };
$('#tl-min').onclick = () => $('#tl').classList.toggle('min');
$('#tl-close').onclick = () => { $('#tl').classList.add('hidden'); setSb(null); };
const scn = $('#tl-scene'); let wl = 0;
scn.addEventListener('click', e => { const s = e.target.closest('.seg'), b = e.target.closest('.blk'); if (b) openDay(+b.dataset.i); else if (s) openMonth(+s.dataset.m); });
scn.addEventListener('wheel', e => { e.preventDefault(); const n = Date.now(); if (n - wl < 450) return; wl = n;
  if (e.deltaY < 0) { const s = e.target.closest('.seg'), b = e.target.closest('.blk'); if (TL.lvl === 'year') openMonth(s ? +s.dataset.m : dOf(TODAY).getUTCMonth()); else if (b) openDay(+b.dataset.i); }
  else $('#tl-out').onclick(); }, {passive: false});
scn.addEventListener('mousemove', e => { const t = e.target.closest('[data-t]'), tp = $('#tip2'); if (!tp) return; if (!t) { tp.classList.add('hidden'); return; } const r = scn.getBoundingClientRect(); tp.textContent = t.dataset.t; tp.style.left = (e.clientX - r.left + 14) + 'px'; tp.style.top = (e.clientY - r.top + 12) + 'px'; tp.classList.remove('hidden'); });

/* replay: put the player back on the pitch */
function replay(i) { const e = TL.ev.find(x => x.i === i && x.st), p = TL.ent.p, f = e.fx, s = SITE[f.venue], st = e.st; if (!st.touches.length) return; clearPitch(); $('#tl').classList.add('min'); fly(s, {zoom: 17.2, pitch: 64});
  const pts = st.touches.map(t => s.f(t.x, t.y)), feats = st.touches.map((t, j) => ({type: 'Feature', geometry: {type: 'Point', coordinates: pts[j]}, properties: {key: t.goal}}));
  const elm = document.createElement('div'); elm.className = 'runner'; elm.innerHTML = `<div class="pl" style="background:${CLUBS[p.club].color}">${esc(p.no)}</div><div class="lbl">${esc(p.name)}</div>`;
  const mk = new maplibregl.Marker({element: elm, anchor: 'top'}).setLngLat(pts[0]).addTo(map); MK.push(mk);
  let k = 0, play = true; const draw = () => { mk.setLngLat(pts[k]); map.getSource('trail').setData(fc([{type: 'Feature', geometry: {type: 'LineString', coordinates: k ? pts.slice(0, k + 1) : [pts[0], pts[0]]}, properties: {}}, ...feats]));
    $('#rp-min').textContent = st.touches[k].m + "'"; $('#rp-r').value = k; $('#rp-g').textContent = st.touches.slice(0, k + 1).filter(t => t.goal).length; $('#rp-t').textContent = k + 1; };
  $('#insp').innerHTML = `<div class="row" style="margin:0"><div class="eyebrow" style="margin:0">Replay on the pitch</div><button class="x" id="rp-x">✕</button></div>
   <div class="tl-who" style="margin:8px 0">${pAv(p)}<div><b>${esc(p.name)}</b><small>${fxName(f)} · ${fmt(i)}</small></div></div>
   <div class="stats3"><div class="stat"><b id="rp-min">0'</b><span>minute</span></div><div class="stat"><b id="rp-t">1</b><span>touches</span></div><div class="stat"><b id="rp-g">0</b><span>goals</span></div></div>
   <input type="range" id="rp-r" min="0" max="${pts.length - 1}" value="0" style="margin-top:10px;padding:0">
   <div class="chips" style="margin-top:8px"><button class="chip primary" id="rp-p">Pause</button><button class="chip" id="rp-back">Back to the timeline</button></div>`;
  $('#insp').classList.remove('hidden'); draw();
  rp.t = setInterval(() => { if (!play) return; k = (k + 1) % pts.length; draw(); }, 420);
  $('#rp-r').oninput = ev => { k = +ev.target.value; draw(); }; $('#rp-p').onclick = ev => { play = !play; ev.target.textContent = play ? 'Pause' : 'Play'; };
  $('#rp-back').onclick = () => { clearPitch(); $('#tl').classList.remove('min'); }; $('#rp-x').onclick = clearPitch; }

/* ---------------- sidebar + global clicks ---------------- */
function setSb(key, cls = 'on') { document.querySelectorAll('.sb').forEach(b => b.classList.remove('on', 'open')); if (key) { const b = document.querySelector(`[data-tab="${key}"],[data-panel="${key}"]`); b && b.classList.add(cls); } }
document.querySelectorAll('[data-tab],[data-panel]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.tab || b.dataset.panel;
  if (b.classList.contains('on') || b.classList.contains('open')) { closeDrawer(); if (k === 'timeline') $('#tl').classList.add('hidden'); return; }
  VIEWS[k](); if (k !== 'timeline') setSb(k, b.dataset.tab ? 'on' : 'open'); }));
document.addEventListener('click', async e => { const t = e.target.closest('[data-player],[data-site],[data-fx],[data-part],[data-day],[data-replay],[data-tog],[data-go],[data-bk],[data-pf],[data-tab-go],[data-admin],[data-close-insp],[data-place]'); if (!t) return; const d = t.dataset;
  if (d.place) return startPlacement(d.place);
  if (d.player) openTL({kind: 'player', id: +d.player});
  else if (d.closeInsp !== undefined) $('#insp').classList.add('hidden');
  else if (d.replay) replay(+d.replay);
  else if (d.day) openDay(+d.day);
  else if (d.site) openSite(d.site);
  else if (d.fx) { const f = FXI[d.fx]; if (!f) return; if (f.st === 'ns') openSite(f.venue); else openPart(f.venue, 'pitch'); }
  else if (d.part) openPart(d.s, d.part);
  else if (d.tog) { L[d.tog] = L[d.tog] ? 0 : 1; t.classList.toggle('on'); applyL(); }
  else if (d.go) { if (d.go === 'all') map.flyTo({...VIEW, duration: 1800}); else if (d.go === 'dar') map.flyTo({center: [39.26, -6.85], zoom: 11.6, pitch: 50, bearing: -15, duration: 1800}); else fly(SITE[d.go], {zoom: 14.5, pitch: 50}); }
  else if (d.bk) { try { await api(`/api/bookings/${d.bk}`, {status: d.st}); await reload(); VIEWS.bookings(); toast('Booking ' + d.st); } catch (err) { toast(err.message); } }
  else if (d.pf) { pf = d.pf; document.querySelectorAll('[data-pf]').forEach(c => c.classList.toggle('on', c === t)); listPlayers(); }
  else if (d.tabGo) { VIEWS[d.tabGo](); setSb(d.tabGo); }
  else if (d.admin) location.href = '/admin'; });
document.addEventListener('input', e => { if (e.target.id === 'psearch') { clearTimeout(pTimer); pTimer = setTimeout(listPlayers, 250); } });
const badge = () => { const n = BK.filter(b => b.st === 'pending').length; $('#sb-badge').textContent = n; $('#sb-badge').classList.toggle('hidden', !n); }; badge();
function openReg() {
  $('#modal-in').innerHTML = ADMIN ? `<div class="row" style="margin:0"><div><div class="eyebrow">Register</div><h2 style="font-family:var(--display);color:var(--ink)">Add a player</h2></div><button class="x" id="m-x">✕</button></div>
    <label>Full name</label><input id="r-name" placeholder="e.g. Baraka Mollel"><label>Club</label><select id="r-club"><option value="">No club yet (school or academy prospect)</option>${Object.entries(CLUBS).map(([k, c]) => `<option value="${k}">${esc(c.name)}</option>`).join('')}</select>
    <div class="coords"><div><label>Position</label><select id="r-pos"><option>GK</option><option>DF</option><option selected>MF</option><option>FW</option></select></div><div><label>Shirt</label><input id="r-no" type="number" min="1" max="99"></div></div>
    <div class="coords"><div><label>Age</label><input id="r-age" type="number" min="10" max="45"></div><div><label>School / academy</label><input id="r-school"></div></div>
    <button class="btn primary wide" id="m-go" style="margin-top:14px">Add to the registry</button>`
    : `<div class="row" style="margin:0"><div><div class="eyebrow">Register</div><h2 style="font-family:var(--display);color:var(--ink)">Admins add players</h2></div><button class="x" id="m-x">✕</button></div><p class="sub" style="margin-top:8px">Player registration goes through League HQ. You can request a stadium or pitch booking from the Bookings menu.</p>`;
  $('#modal').classList.remove('hidden');
  $('#m-x').onclick = () => $('#modal').classList.add('hidden');
  $('#m-go') && ($('#m-go').onclick = async () => { try { const r = await api('/api/players', {name: $('#r-name').value, club: $('#r-club').value, pos: $('#r-pos').value, no: $('#r-no').value, age: $('#r-age').value, school: $('#r-school').value}); $('#modal').classList.add('hidden'); toast('Player added'); openTL({kind: 'player', id: r.id}); } catch (err) { toast(err.message); } }); }
$('#sb-add').onclick = openReg;
let orb = null; $('#sb-orbit').onclick = e => { const b = e.currentTarget; if (orb) { cancelAnimationFrame(orb); orb = null; b.classList.remove('on'); return; } b.classList.add('on'); const st = () => { map.setBearing(map.getBearing() + .15); orb = requestAnimationFrame(st); }; st(); };
$('#sb-controls').onclick = e => { e.currentTarget.classList.toggle('open'); $('#mapctl').classList.toggle('hidden'); $('#mapread').classList.toggle('hidden'); };
$('#mapctl').onclick = e => { const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return; ({zin: () => map.zoomIn(), zout: () => map.zoomOut(), 'p+': () => map.easeTo({pitch: Math.min(85, map.getPitch() + 8), duration: 180}), 'p-': () => map.easeTo({pitch: Math.max(0, map.getPitch() - 8), duration: 180}), 'y-': () => map.easeTo({bearing: map.getBearing() - 12, duration: 180}), 'y+': () => map.easeTo({bearing: map.getBearing() + 12, duration: 180}), rst: () => map.easeTo({pitch: 0, bearing: 0, duration: 700})})[a](); };
$('#home-btn').onclick = () => { clearPitch(); map.flyTo({...VIEW, duration: 1800}); };
const tick = () => { const d = new Date(); $('#clock').textContent = `${d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})} · ${FIX.filter(f => f.st === 'live').length} live`; }; tick(); setInterval(tick, 15000);
setInterval(() => reload().catch(() => {}), 60000);
addEventListener('resize', () => { if (!$('#tl').classList.contains('hidden')) renderTL(); });
})();
