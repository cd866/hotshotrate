/* Black Ram Logistics - fold long reference cards (v171).
   Insurance, Maintenance and Accounting ran 11,000 to 19,000 px tall. Reference-heavy
   cards now start folded: the card header stays (title plus its short note) and a tap
   opens it. Charts and the numbers you act on stay open. A jump link or tile tap opens
   its card first. Open state is kept while the page is open. Display only. */
(function () {
  'use strict';
  var CFG = [
    { root: 'ins-root', card: '.in-card', head: '.in-h', fold: ['in-lease', 'in-cmp', 'in-tsteps', 'in-tire', 'in-theft', 'in-steps', 'in-docs'] },
    { root: 'panel-maint', card: '.mt-card', head: '.mt-h', fold: ['mt-log', 'mt-warr', 'mt-chk', 'mt-man'] },
    { root: 'panel-acct', card: '.ac-card', head: '.ac-h', fold: ['ac-driver', 'ac-rev', 'ac-exp', 'ac-ar', 'ac-bills', 'ac-bs'] },
    { root: 'panel-tax', card: '.dr-card', head: '.dr-h', fold: ['tx-rules', 'tx-docs', 'tx-qs', 'Sources', 'The LLC for tax'] },
    { root: 'panel-dot', card: '.dr-card', head: '.dr-h', fold: ['Sources'] },
    { root: 'panel-targets', card: '.tg-callouts', synth: 'Target Math in Words', fold: ['Target Math in Words'] }
  ];
  function keyOf(cfg, c, h) { return c.id || ((h.querySelector('h3,h2') || {}).textContent || '').trim(); }
  var opened = {}, busy = false, raf = 0;
  function apply(cfg) {
    var root = document.getElementById(cfg.root); if (!root) return;
    root.querySelectorAll(cfg.card).forEach(function (c) {
      var h = cfg.synth ? c.querySelector(':scope > .fold-synth') : c.querySelector(':scope > ' + cfg.head);
      if (!h && cfg.synth) {
        h = document.createElement('div'); h.className = 'fold-synth'; h.innerHTML = '<h3>' + cfg.synth + '</h3><span>Tap to read</span>';
        c.insertBefore(h, c.firstChild);
      }
      if (!h) return;
      var key = keyOf(cfg, c, h);
      if (!key || cfg.fold.indexOf(key) < 0) return;
      c.setAttribute('data-fold-key', cfg.root + ':' + key);
      if (!h.classList.contains('fold-h')) {
        h.classList.add('fold-h'); h.setAttribute('role', 'button'); h.setAttribute('tabindex', '0');
        c.classList.add('fold-card');
      }
      var open = !!opened[cfg.root + ':' + key] || !!(c.id && opened[c.id]);
      c.classList.toggle('fold-closed', !open);
      h.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  function run() { raf = 0; CFG.forEach(apply); }
  function schedule() { if (!raf) raf = requestAnimationFrame(run); }
  function setOpen(id, on) {
    var c = document.getElementById(id);
    if (!c || !c.classList.contains('fold-card')) return;
    opened[c.getAttribute('data-fold-key')] = on; run();
  }
  function toggle(h) {
    var c = h.closest('.fold-card'); if (!c) return;
    opened[c.getAttribute('data-fold-key')] = c.classList.contains('fold-closed'); run();
  }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var h = t.closest('.fold-h');
    if (h) { toggle(h); return; }
    var j = t.closest('[data-in-jump],[data-mt-jump],[data-ac-jump]');
    if (j) { var id = j.getAttribute('data-in-jump') || j.getAttribute('data-mt-jump') || j.getAttribute('data-ac-jump'); if (id) setOpen(id, true); }
  }, true);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('fold-h')) { e.preventDefault(); toggle(e.target); }
  });
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  window.BlackRamFold = { open: function (id) { setOpen(id, true); }, toggle: toggle };
  schedule();
})();
