/* LIGI tl3d.js: 3D-style timeline icons, close-event clustering and zoom helpers, shared by the remote and the 3D match centre. */
window.TL3D = (() => {
  const LABEL = (k, d = '') => k === 'goal' ? (d === 'Penalty' ? 'Penalty goal' : d === 'Own goal' ? 'Own goal' : 'Goal') : k === 'yellow' ? 'Yellow card'
    : k === 'red' ? (/second/i.test(d) ? 'Red card · second yellow' : 'Red card') : k === 'sub' ? 'Substitution' : k === 'miss' ? 'Penalty missed' : k === 'var' ? 'VAR · ' + (d || 'check') : k;
  const icon = (k, d = '', n = 0) => k === 'cluster' ? `<span class="i3 cl"><span class="face">${n}</span></span>`
    : k === 'goal' ? `<span class="i3 goal${d === 'Own goal' ? ' og' : ''}"><span class="face"></span>${d === 'Penalty' ? '<b>P</b>' : d === 'Own goal' ? '<b>OG</b>' : ''}</span>`
    : k === 'miss' ? '<span class="i3 goal miss"><span class="face"></span><b>×</b></span>'
    : k === 'yellow' || k === 'red' ? `<span class="i3 crd ${k}"><span class="face"></span></span>`
    : k === 'sub' ? '<span class="i3 sub"><span class="face">⇄</span></span>'
    : k === 'var' ? `<span class="i3 var${/cancel|disallow/i.test(d) ? ' x' : ''}"><span class="face">VAR</span></span>` : '';
  /* items [{t, ...}] in minutes -> groups of items closer than `gap` pixels at this zoom */
  const cluster = (items, w, a, b, gap = 26) => { const px = w / Math.max(.01, b - a), out = [];
    items.slice().sort((p, q) => p.t - q.t).forEach(it => { const g = out[out.length - 1]; if (g && (it.t - g[0].t) * px < gap) g.push(it); else out.push([it]); }); return out; };
  const presets = (nowMin, maxMin = 90) => [['full', 'Full match', [0, maxMin]], ['h1', '1st half', [0, 45]], ['h2', '2nd half', [45, maxMin]], ['q1', 'Q1', [0, 22.5]], ['q2', 'Q2', [22.5, 45]],
    ['q3', 'Q3', [45, 67.5]], ['q4', 'Q4', [67.5, maxMin]], ['last', "Last 10'", [Math.max(0, nowMin - 10), Math.max(nowMin, 10)]]];
  const clamp = ([a, b], max) => { const span = Math.max(.4, Math.min(b - a, max)); a = Math.max(0, Math.min(a, max - span)); return [a, a + span]; };
  const zoomBy = ([a, b], f, c, max) => clamp([c - (c - a) * f, c + (b - c) * f], max);
  return {LABEL, icon, cluster, presets, clamp, zoomBy};
})();
