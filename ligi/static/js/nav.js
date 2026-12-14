/* LIGI nav.js: the shared menu, the map's "More" tray, and the dock + sheets on the 3D match centre and stadium pages. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body, small = () => matchMedia('(max-width:900px)').matches;

  /* the menu */
  const menu = $('#navsheet');
  if (menu) {
    const show = v => menu.classList.toggle('hidden', !v);
    document.addEventListener('click', e => { if (e.target.closest('[data-nav-open]')) show(true); else if (e.target.closest('[data-nav-close]')) show(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape') show(false); });
    $$('a.ns-i', menu).forEach(a => { if (a.pathname === location.pathname) a.classList.add('cur'); });
  }

  /* map: the phone bar shows four places and More; More opens the rest */
  const more = $('#sb-more');
  if (more) {
    const set = v => { body.classList.toggle('more-open', v); $('.sb-l', more).textContent = v ? 'Close' : 'More'; };
    more.addEventListener('click', () => set(!body.classList.contains('more-open')));
    document.addEventListener('click', e => { if (body.classList.contains('more-open') && !e.target.closest('#sidebar') && !e.target.closest('[data-nav-open]')) set(false); });
    $('#sidebar').addEventListener('click', e => { if (e.target.closest('.sb') && !e.target.closest('#sb-more')) set(false); });
    addEventListener('resize', () => { if (!small()) set(false); });
  }

  /* match centre and stadium: dock buttons open one sheet at a time */
  const dock = $$('.mc-dock [data-dock]');
  if (dock.length) {
    const panels = {cam: $('.mc-left'), call: $('.mc-right'), ref: $('.mc-right'), clips: $('.mc-right'), feed: $('.mc-right'), venue: $('.stadium-page .panel.left'), rooms: $('.stadium-page .panel.right')};
    let cur = null;
    const open = key => {
      cur = key; const p = key && panels[key];
      $$('.panel').forEach(x => x.classList.toggle('open', x === p));
      body.classList.toggle('sheet-open', !!p);
      dock.forEach(b => b.classList.toggle('on', b.dataset.dock === key));
      if (p && p.classList.contains('mc-right')) { const t = $(`.mc-right [data-tab="${key}"]`); if (t && !t.classList.contains('on')) t.click(); }
    };
    dock.forEach(b => b.addEventListener('click', () => open(cur === b.dataset.dock ? null : b.dataset.dock)));
    $$('[data-sheet-close]').forEach(b => b.addEventListener('click', () => open(null)));
    document.addEventListener('mc:call', () => small() && open('call'));
    addEventListener('resize', () => { if (!small()) open(null); });
    const rt = $('#r-title');                                    /* stadium: tapping a part opens its room details */
    if (rt) { let touched = false; addEventListener('pointerup', () => touched = true, {capture: true, once: true});
      new MutationObserver(() => { if (touched && small() && rt.textContent) open('rooms'); }).observe(rt, {childList: true, characterData: true, subtree: true}); }
  }
})();
