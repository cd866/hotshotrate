/* Black Ram Logistics - EIN stays masked until a fresh PIN reveal.
   A saved app PIN does not show the EIN. Reveal asks for the PIN again,
   checks that typed PIN with the relay, then hides after 15 seconds or
   when the page is left. Copy works only while the EIN is revealed.
   Save, Share, CSV, and print never include the EIN. Plain ASCII. */
(function () {
  'use strict';
  if (window.BlackRamEin) return;

  var RELAY = 'https://blackram-relay.sandlilypad.workers.dev';
  var MASK = '\u2022\u2022-\u2022\u2022\u2022\u2022\u2022\u2022\u2022';
  var HOLD_MS = 15000;
  var st = { ein: '', until: 0, timer: 0, busy: false, err: '' };

  function shown() {
    if (st.ein && Date.now() < st.until) return st.ein;
    return '';
  }
  function notify() {
    try { document.dispatchEvent(new CustomEvent('blackram:ein')); } catch (e) { /* ignore */ }
  }
  function hide() {
    if (st.timer) clearTimeout(st.timer);
    st.timer = 0;
    st.ein = '';
    st.until = 0;
    st.err = '';
    closePrompt();
    notify();
  }
  function armHide() {
    if (st.timer) clearTimeout(st.timer);
    st.timer = setTimeout(hide, HOLD_MS);
  }
  function closePrompt() {
    var box = document.getElementById('ein-prompt');
    if (box && box.parentNode) box.parentNode.removeChild(box);
  }
  function promptHtml() {
    return '<div id="ein-prompt" class="ein-prompt" role="dialog" aria-modal="true" aria-labelledby="ein-prompt-title">' +
      '<form class="ein-prompt-card" data-ein-form="1" autocomplete="off">' +
      '<b id="ein-prompt-title">Enter the PIN to reveal the EIN</b>' +
      '<p>The saved PIN is not reused. Type it again for this reveal.</p>' +
      (st.err ? '<p class="ein-prompt-err">' + st.err + '</p>' : '') +
      '<input type="password" inputmode="numeric" name="ein-pin" autocomplete="off" aria-label="App PIN" />' +
      '<div class="ein-prompt-actions"><button type="button" class="btn" data-ein-cancel="1">Cancel</button>' +
      '<button type="submit" class="btn primary">Reveal</button></div></form></div>';
  }
  function openPrompt() {
    closePrompt();
    st.err = '';
    var wrap = document.createElement('div');
    wrap.innerHTML = promptHtml();
    document.body.appendChild(wrap.firstChild);
    var input = document.querySelector('#ein-prompt input');
    if (input) {
      input.value = '';
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
    }
  }
  function verify(typed) {
    return fetch(RELAY + '/financials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: typed }),
      cache: 'no-store'
    }).then(function (resp) {
      return resp.json().catch(function () { return null; }).then(function (j) {
        if (!resp.ok || !j || !j.ok || !j.data || !j.data.company) return '';
        var ein = String(j.data.company.ein || '').trim();
        return /^\d{2}-\d{7}$/.test(ein) ? ein : '';
      });
    });
  }
  function reveal(typed) {
    typed = String(typed || '').trim();
    if (!typed || st.busy) return;
    st.busy = true;
    st.err = '';
    verify(typed).then(function (ein) {
      st.busy = false;
      if (!ein) {
        st.err = 'Wrong PIN. Try again.';
        openPrompt();
        return;
      }
      st.ein = ein;
      st.until = Date.now() + HOLD_MS;
      closePrompt();
      armHide();
      notify();
    }).catch(function () {
      st.busy = false;
      st.err = 'Could not check the PIN. Try again.';
      openPrompt();
    });
  }
  function copyText(btn) {
    var ein = shown();
    if (!ein) return;
    function done(ok) {
      if (!btn) return;
      btn.textContent = ok ? 'Copied' : 'Copy';
      setTimeout(function () { if (btn && btn.isConnected) btn.textContent = 'Copy'; }, 1200);
    }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = ein;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      ta.value = '';
      done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ein).then(function () { done(true); }, fallback);
    } else fallback();
  }
  function controlsHtml() {
    var open = !!shown();
    return '<button type="button" class="ein-reveal" data-ein-reveal="1" aria-label="Reveal EIN">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/></g></svg></button>' +
      '<button type="button" class="copy-btn" data-ein-copy="1"' + (open ? '' : ' disabled') + ' aria-label="Copy EIN">Copy</button>';
  }
  function displayText() {
    return shown() || MASK;
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-ein-reveal]')) { e.preventDefault(); openPrompt(); return; }
    if (t.closest('[data-ein-cancel]')) { e.preventDefault(); closePrompt(); return; }
    var copy = t.closest('[data-ein-copy]');
    if (copy) { e.preventDefault(); copyText(copy); }
  });
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || !form.getAttribute || form.getAttribute('data-ein-form') !== '1') return;
    e.preventDefault();
    var input = form.querySelector('input');
    reveal(input ? input.value : '');
    if (input) input.value = '';
  });
  document.addEventListener('blackram:tab', hide);
  window.addEventListener('pagehide', hide);
  window.addEventListener('beforeprint', hide);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) hide();
  });

  window.BlackRamEin = {
    mask: MASK,
    text: displayText,
    revealed: shown,
    hide: hide,
    controlsHtml: controlsHtml,
    copy: copyText
  };
})();
