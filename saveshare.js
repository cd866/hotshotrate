/* Black Ram Logistics - Save and Share toolbar (v333).
   One pill bar on each key report: Share, Save PNG, Export CSV, Print.
   PNG is drawn on HTML5 Canvas (no CDN). CSV is RFC-4180. Share uses
   navigator.share on a phone and Copy Summary on desktop.
   PIN-gated figures are included only when they are already on screen.
   Public repo files never hold VINs, account numbers, EIN, phones,
   emails, or street addresses. Plain ASCII. */
(function () {
  'use strict';

  var PIN_KEY = 'blackram_relay_pin_v1';
  var FIN_KEY = 'blackram_fin_session_v1';
  var toastTimer = 0;
  var printHost = null;

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ascii(v) {
    return String(v == null ? '' : v)
      .replace(/[\u2013\u2014\u2212]/g, '-')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
  }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function stampLabel() {
    return new Date().toLocaleString('en-US', {
      timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit'
    }) + ' CT';
  }
  function money0(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(Math.round(n)).toLocaleString('en-US');
    return (n <= -0.5 ? '-$' : '$') + a;
  }
  function money2(n) {
    if (n == null || !isFinite(n)) return '-';
    var a = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (n < -0.004 ? '-$' : '$') + a;
  }
  function pinOn() {
    try { return !!(localStorage.getItem(PIN_KEY) || localStorage.getItem('blackram_fresh_pull_code') || '').trim(); }
    catch (e) { return false; }
  }
  function finCache() {
    try { var c = sessionStorage.getItem(FIN_KEY); return c ? JSON.parse(c) : null; }
    catch (e) { return null; }
  }
  function feed() {
    var A = window.BlackRamApp || window.BlackRam;
    return (A && A.getFeed) ? A.getFeed() : null;
  }
  function textOf(el) {
    return el ? ascii(String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()) : '';
  }
  function scrubEin(text) {
    return String(text == null ? '' : text).replace(/\b\d{2}-\d{7}\b/g, 'EIN hidden');
  }
  function csvCell(v) {
    var s = scrubEin(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvBlob(rows) {
    var body = rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
    return new Blob([body], { type: 'text/csv;charset=utf-8' });
  }
  function downloadBlob(blob, filename) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { URL.revokeObjectURL(a.href); } catch (e) { /* ignore */ }
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 1500);
  }
  function fileName(slug, ext) {
    return 'black-ram-' + slug + '-' + todayIso() + '.' + ext;
  }
  function isPhoneShare() {
    if (!navigator.share) return false;
    try {
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    } catch (e) { /* ignore */ }
    return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
  }

  function toast(msg, bad) {
    css();
    var el = $('br-ss-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'br-ss-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.className = 'br-ss-toast' + (bad ? ' is-bad' : '');
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2800);
  }

  function css() {
    if ($('br-ss-css')) return;
    var s = document.createElement('style');
    s.id = 'br-ss-css';
    s.textContent = [
      '.ss-bar{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px;margin:0 0 10px}',
      '.ss-bar.ss-inline{margin:0}',
      '.ss-pill{min-height:44px;padding:0 12px;border-radius:999px;border:1px solid var(--c-line-strong,#3a3450);background:var(--c-surface-2,#1e1b26);color:var(--c-text-1,#f7f4ee);font:800 13px/1 var(--body,Archivo,system-ui,sans-serif);cursor:pointer;white-space:nowrap}',
      '@media(max-width:420px){.ss-pill{padding:0 10px;font-size:12px}}',
      '.ss-pill.ss-pri{background:var(--c-gold,#E4B23C);color:var(--c-gold-ink,#1a1408);border-color:transparent}',
      '.ss-pill:focus-visible{outline:2px solid var(--c-gold,#E4B23C);outline-offset:2px}',
      '.ac-top,.eq-top,.mt-top,.gal-head-row,.fin-ss-row,.rp-ss-row,.ac-ss-row{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;flex-wrap:wrap}',
      '.ss-bar.ss-inline{margin-left:auto}',
      '.br-ss-toast{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147482000;max-width:min(420px,calc(100vw - 24px));padding:12px 16px;border-radius:12px;background:#1a2e22;border:1px solid #3fb950;color:#F5F1E6;font:700 14px/1.3 Archivo,system-ui,sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.55)}',
      '@media(max-width:1023px){.br-ss-toast{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}',
      '.br-ss-toast.is-bad{background:#3a1d22;border-color:#e5534b}',
      '#br-ss-print{display:none}',
      '@media print{',
      'html.br-ss-print,html.br-ss-print body{background:#fff!important;color:#111!important}',
      'html.br-ss-print body>*:not(#br-ss-print){display:none!important}',
      'html.br-ss-print #br-ss-print{display:block!important;padding:24px 28px;color:#111;background:#fff;font:14px/1.45 Archivo,system-ui,sans-serif}',
      'html.br-ss-print #br-ss-print h1{margin:0 0 4px;font-size:22px;color:#111}',
      'html.br-ss-print #br-ss-print .ss-ph{margin:0 0 16px;color:#444;font-size:12px}',
      'html.br-ss-print #br-ss-print .ss-pk{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 16px}',
      'html.br-ss-print #br-ss-print .ss-pk div{border:1px solid #ccc;border-radius:8px;padding:8px 10px}',
      'html.br-ss-print #br-ss-print .ss-pk span{display:block;font-size:11px;color:#555;text-transform:uppercase;letter-spacing:.04em}',
      'html.br-ss-print #br-ss-print .ss-pk b{display:block;margin-top:2px;font-size:18px}',
      'html.br-ss-print #br-ss-print table{width:100%;border-collapse:collapse;margin:8px 0 16px;font-size:12px}',
      'html.br-ss-print #br-ss-print th,html.br-ss-print #br-ss-print td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left;vertical-align:top}',
      'html.br-ss-print #br-ss-print .ss-note{margin-top:18px;font-size:11px;color:#555}',
      'html.br-ss-print .ss-bar,html.br-ss-print button,html.br-ss-print nav,html.br-ss-print .tabbar{display:none!important}',
      '}'
    ].join('');
    document.head.appendChild(s);
  }

  function barHtml(id, csv) {
    return '<div class="ss-bar" data-ss="' + esc(id) + '" role="toolbar" aria-label="Save and share">' +
      '<button type="button" class="ss-pill ss-pri" data-ss-act="share">Share</button>' +
      '<button type="button" class="ss-pill" data-ss-act="png">Save PNG</button>' +
      (csv ? '<button type="button" class="ss-pill" data-ss-act="csv">Export CSV</button>' : '') +
      '<button type="button" class="ss-pill" data-ss-act="print">Print</button>' +
      '</div>';
  }

  function kpiFrom(nodes) {
    var out = [];
    Array.prototype.forEach.call(nodes || [], function (el) {
      var lab = el.querySelector('span, .ar-kpi-l, small');
      var val = el.querySelector('b, .ar-kpi-v');
      var label = textOf(lab) || textOf(el).split(' ')[0];
      var value = textOf(val) || textOf(el);
      if (label && value) out.push({ label: label, value: value });
    });
    return out;
  }

  function publicMonthSnap() {
    var f = feed();
    var A = window.BlackRamApp || window.BlackRam;
    if (!f || !A || !A.monthFigures || !A.latestMonth) return null;
    var month = A.latestMonth(f);
    if (!month) return null;
    var fig = A.monthFigures(month);
    return {
      month: month.month,
      kpis: [
        { label: 'Gross', value: money0(fig.gross) },
        { label: 'Net', value: money0(fig.net) },
        { label: 'Fuel', value: money0(fig.fuel) },
        { label: 'Loads', value: String((month.loads || []).length) }
      ],
      rows: (month.loads || []).map(function (l) {
        return [l.date || '', l.load_no || '', l.desc || '', l.lane || '', Number(l.gross || 0).toFixed(2), l.pay_status || '', l.status || ''];
      })
    };
  }

  function snapAccounting() {
    var root = $('acct-root');
    var unlocked = !!(root && root.querySelector('.ac-kpis'));
    if (!unlocked) {
      var pub = publicMonthSnap();
      return {
        id: 'accounting',
        title: 'Accounting',
        slug: 'accounting',
        unlocked: false,
        note: 'Accounting is locked. Public load figures only.',
        kpis: pub ? pub.kpis : [{ label: 'Status', value: 'Locked' }],
        lines: ['PIN-gated P&L, ledger, and cash invested vs returned stay hidden until unlock.'],
        csv: true,
        printSel: '#panel-acct'
      };
    }
    var kpis = kpiFrom(root.querySelectorAll('.ac-kpi'));
    var monthBtn = root.querySelector('.ac-chip.on');
    var lines = [];
    if (monthBtn) lines.push('Period: ' + textOf(monthBtn));
    var pl = root.querySelector('#ac-pl');
    if (pl) lines.push('P&L: ' + textOf(pl).slice(0, 280));
    return {
      id: 'accounting',
      title: 'Accounting',
      slug: 'accounting',
      unlocked: true,
      note: 'Figures match the unlocked Accounting screen.',
      kpis: kpis,
      lines: lines,
      csv: true,
      printSel: '#panel-acct'
    };
  }

  function snapFinance() {
    var root = $('fin-root');
    var unlocked = !!(root && root.querySelector('.fin-balance'));
    var incoming = $('fin-incoming');
    var dueHead = incoming ? textOf(incoming.querySelector('.pay-col.pay-due .td-h-row span')) : '';
    if (!unlocked) {
      return {
        id: 'finance',
        title: 'Finance',
        slug: 'finance',
        unlocked: false,
        note: 'Bank and cash projection are locked. Public load-pay figures only.',
        kpis: [
          { label: 'Loads due', value: dueHead || '$0.00' },
          { label: 'Bank', value: 'PIN locked' }
        ].concat((function () {
          var ar = incoming ? textOf(incoming.querySelector('.pay-col.pay-ar .td-h-row span')) : '';
          return ar ? [{ label: 'Accounts receivable', value: ar }] : [];
        })()),
        lines: ['Unlock Finance to include the bank balance, cash projection, and non-load receivables.'],
        csv: false,
        printSel: '#panel-fin'
      };
    }
    var d = finCache() || {};
    var acct = d.account || {};
    var proj = d.projection || {};
    var rangeBtn = root.querySelector('[data-fin-range][aria-pressed="true"]');
    var range = rangeBtn ? Number(rangeBtn.getAttribute('data-fin-range')) || 30 : 30;
    var low = range === 60 ? proj.low60 : proj.low30;
    var kpis = [
      { label: 'Available', value: textOf(root.querySelector('.fin-big')) || '-' },
      { label: 'Owed to us', value: textOf(root.querySelector('.fin-owed-link b')) || '-' },
      { label: 'Loads due', value: dueHead || '$0.00' },
      { label: 'Low in ' + range + 'd', value: low && low.balance != null ? money2(low.balance) : '-' }
    ];
    var ar = root.querySelector('#fin-ar');
    if (ar) {
      kpiFrom(ar.querySelectorAll('.ar-kpi')).forEach(function (k) { kpis.push(k); });
    }
    var claim = root.querySelector('#fin-ar-claim .td-h-row span') || document.querySelector('#fin-ar-claim .td-h-row span');
    if (claim) kpis.push({ label: 'Accounts receivable', value: textOf(claim) });
    var lines = ['Cash projection ' + range + ' days. No new loads counted.'];
    if (acct.bank || acct.name) lines.push('Account: ' + ascii([acct.bank, acct.name].filter(Boolean).join(' ')));
    return {
      id: 'finance',
      title: 'Finance',
      slug: 'finance',
      unlocked: true,
      note: 'Figures match the unlocked Finance screen. Account numbers are omitted.',
      kpis: kpis,
      lines: lines,
      csv: false,
      printSel: '#panel-fin'
    };
  }

  function snapEquity() {
    var root = $('eq-root');
    var M = window.BlackRamEquity && window.BlackRamEquity.model ? window.BlackRamEquity.model() : null;
    var kpis = root ? kpiFrom(root.querySelectorAll('.eq-kpi')) : [];
    if (!kpis.length && M && M.now) {
      kpis = [
        { label: 'Current Est. Value', value: money0(M.now.market) },
        { label: 'Current Amount Owed', value: money0(M.now.loan) },
        { label: M.now.equity >= 0 ? 'Current Equity' : 'Current Gap', value: money0(M.now.equity) }
      ];
    }
    var live = !!(M && M.live);
    return {
      id: 'equity',
      title: 'Value vs Loan',
      slug: 'value-vs-loan',
      unlocked: live,
      note: live ? 'Live principal, PIN unlocked. Market value is EST.' : 'Scheduled amortization EST. Market value is EST, not an appraisal.',
      kpis: kpis,
      lines: [
        M ? ('View: ' + ascii(M.label || 'Combined')) : 'Vehicle value vs loan balance',
        'EST vehicle depreciation overlaid on the 84-month payoff.'
      ],
      csv: false,
      printSel: '#panel-equity'
    };
  }

  function snapGallery() {
    var root = $('gallery-root');
    var kpis = [];
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll('.gal-kpis > div'), function (el) {
        kpis.push({ label: textOf(el.querySelector('span')), value: textOf(el.querySelector('b')) });
      });
    }
    var cards = root ? root.querySelectorAll('.gal-card') : [];
    var lines = [cards.length + ' delivered load' + (cards.length === 1 ? '' : 's') + ' on screen.'];
    var pinNet = false;
    Array.prototype.forEach.call(cards, function (card, i) {
      if (i > 7) return;
      var id = (card.getAttribute('data-gal') || '').trim();
      var gross = textOf(card.querySelectorAll('.gal-m b')[0]);
      var net = textOf(card.querySelectorAll('.gal-m b')[2]);
      if (net && net !== '-' && net !== '\u2014') pinNet = true;
      lines.push('Load ' + id + '  Gross ' + gross + (net && net !== '-' ? '  Net ' + net : ''));
    });
    if (cards.length > 8) lines.push('+' + (cards.length - 8) + ' more loads in the CSV.');
    return {
      id: 'gallery',
      title: 'Delivered Loads',
      slug: 'delivered-loads',
      unlocked: pinNet,
      note: pinNet ? 'Gross is public. Net EST matches the figures on screen.' : 'Gross is public. Net EST stays hidden until the PIN payload is on this phone.',
      kpis: kpis,
      lines: lines,
      csv: true,
      printSel: '#panel-gallery'
    };
  }

  function snapReports() {
    var root = $('reports-root');
    var kpis = [];
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll('.rp-sum > div'), function (el) {
        kpis.push({ label: textOf(el.querySelector('span')), value: textOf(el.querySelector('b')) });
      });
    }
    var month = root && root.querySelector('.month-btn[aria-pressed="true"]');
    return {
      id: 'reports',
      title: 'Gross vs Net',
      slug: 'gross-vs-net',
      unlocked: true,
      note: 'Public Reports figures from the load feed.',
      kpis: kpis,
      lines: [month ? ('Period: ' + textOf(month)) : 'Month summary'],
      csv: true,
      printSel: '#panel-reports'
    };
  }

  function snapMaint() {
    var root = $('mt-root');
    var kpis = [];
    if (root) {
      Array.prototype.forEach.call(root.querySelectorAll('.mt-tiles .mt-tile, .mt-tiles > *'), function (el) {
        var lab = textOf(el.querySelector('span, small')) || textOf(el).split('\n')[0];
        var val = textOf(el.querySelector('b'));
        if (lab && val) kpis.push({ label: lab, value: val });
      });
    }
    var spendOn = !!(root && root.querySelector('#mt-spend .mt-tile, #mt-spend b'));
    var next = root ? textOf(root.querySelector('.mt-next')) : '';
    var lines = [];
    if (next) lines.push(next);
    lines.push(spendOn ? 'Maintenance spend is unlocked on this phone.' : 'PM status is public. Spend totals stay behind the PIN.');
    return {
      id: 'maint',
      title: 'Maintenance / PM Status',
      slug: 'maintenance',
      unlocked: spendOn,
      note: spendOn ? 'PM status plus unlocked spend totals.' : 'Public PM status only.',
      kpis: kpis.slice(0, 6),
      lines: lines,
      csv: true,
      printSel: '#panel-maint'
    };
  }

  var SNAPS = {
    accounting: snapAccounting,
    finance: snapFinance,
    equity: snapEquity,
    gallery: snapGallery,
    reports: snapReports,
    maint: snapMaint
  };

  function snapshot(id) {
    var fn = SNAPS[id];
    return fn ? fn() : null;
  }

  function scrubVin(text) {
    return String(text || '')
      .replace(/\bVIN\b[:\s]*[A-HJ-NPR-Z0-9*]{11,17}/gi, 'VIN hidden')
      .replace(/\b[A-HJ-NPR-Z0-9]{17}\b/g, 'VIN hidden');
  }
  function summaryText(snap) {
    var lines = [
      'Black Ram Logistics',
      snap.title + ' | ' + stampLabel(),
      snap.note || ''
    ];
    (snap.kpis || []).forEach(function (k) {
      if (k.label && k.value) lines.push(k.label + ': ' + k.value);
    });
    (snap.lines || []).forEach(function (ln) { if (ln) lines.push(ln); });
    lines.push('Estimates marked EST. Not a quote and not tax advice.');
    return scrubEin(scrubVin(lines.filter(Boolean).join('\n')));
  }

  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    var words = String(text || '').split(/\s+/);
    var line = '';
    var n = 0;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lineH;
        n += 1;
        line = words[i];
        if (maxLines && n >= maxLines) return y;
      } else line = test;
    }
    if (line) { ctx.fillText(line, x, y); y += lineH; }
    return y;
  }

  function drawPng(snap) {
    var W = 1080, pad = 48;
    var kpis = snap.kpis || [];
    var extra = (snap.lines || []).length;
    var H = 280 + Math.ceil(Math.max(kpis.length, 1) / 2) * 120 + extra * 36 + 80;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0a0e';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#16141c';
    roundRect(ctx, 24, 24, W - 48, H - 48, 28);
    ctx.fill();
    ctx.fillStyle = '#E4B23C';
    ctx.fillRect(24, 24, W - 48, 8);
    ctx.fillStyle = '#E4B23C';
    ctx.font = '700 22px Archivo, system-ui, sans-serif';
    ctx.fillText('BLACK RAM LOGISTICS', pad, 78);
    ctx.fillStyle = '#f7f4ee';
    ctx.font = '800 40px Archivo, system-ui, sans-serif';
    ctx.fillText(ascii(snap.title), pad, 128);
    ctx.fillStyle = '#b9b3cc';
    ctx.font = '600 20px Archivo, system-ui, sans-serif';
    ctx.fillText(stampLabel(), pad, 162);
    var y = 196;
    var colW = (W - pad * 2 - 16) / 2;
    kpis.forEach(function (k, i) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = pad + col * (colW + 16);
      var yy = y + row * 120;
      ctx.fillStyle = '#1e1b26';
      roundRect(ctx, x, yy, colW, 104, 16);
      ctx.fill();
      ctx.fillStyle = '#b9b3cc';
      ctx.font = '700 16px Archivo, system-ui, sans-serif';
      ctx.fillText(ascii(k.label).toUpperCase(), x + 18, yy + 32);
      ctx.fillStyle = '#F2C94C';
      ctx.font = '800 32px Archivo, system-ui, sans-serif';
      ctx.fillText(ascii(k.value), x + 18, yy + 74);
    });
    y += Math.ceil(Math.max(kpis.length, 1) / 2) * 120 + 12;
    ctx.fillStyle = '#f7f4ee';
    ctx.font = '600 20px Archivo, system-ui, sans-serif';
    (snap.lines || []).forEach(function (ln) {
      y = wrapText(ctx, ascii(ln), pad, y, W - pad * 2, 28, 3);
    });
    ctx.fillStyle = '#8a84a3';
    ctx.font = '600 16px Archivo, system-ui, sans-serif';
    wrapText(ctx, ascii(snap.note || '') + ' Estimates marked EST. Not tax advice.', pad, H - 64, W - pad * 2, 22, 2);
    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function canvasBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('PNG failed')); }, 'image/png');
      else {
        try {
          var data = canvas.toDataURL('image/png');
          var bin = atob(data.split(',')[1]);
          var arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: 'image/png' }));
        } catch (e) { reject(e); }
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); resolve(); }
      catch (e) { reject(e); }
      ta.remove();
    });
  }

  function savePng(id) {
    var snap = snapshot(id);
    if (!snap) return Promise.reject(new Error('Report is not ready'));
    return canvasBlob(drawPng(snap)).then(function (blob) {
      downloadBlob(blob, fileName(snap.slug, 'png'));
      toast('Saved PNG');
      return blob;
    });
  }

  function shareSnap(id) {
    var snap = snapshot(id);
    if (!snap) { toast('Report is not ready', true); return Promise.resolve(); }
    var text = summaryText(snap);
    if (isPhoneShare()) {
      return canvasBlob(drawPng(snap)).then(function (blob) {
        var file = null;
        try { file = new File([blob], fileName(snap.slug, 'png'), { type: 'image/png' }); } catch (e) { file = null; }
        var payload = { title: 'Black Ram Logistics ' + snap.title, text: text };
        if (file && navigator.canShare) {
          try { if (navigator.canShare({ files: [file] })) payload.files = [file]; } catch (e2) { /* text only */ }
        }
        return navigator.share(payload).catch(function (err) {
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
          return copyText(text).then(function () { toast('Summary copied'); });
        });
      }).catch(function () {
        return navigator.share({ title: 'Black Ram Logistics ' + snap.title, text: text }).catch(function () {
          return copyText(text).then(function () { toast('Summary copied'); });
        });
      });
    }
    return copyText(text).then(function () { toast('Summary copied'); }).catch(function () {
      toast('Could not copy summary', true);
    });
  }

  function publicLoadsCsv() {
    var rows = [['date', 'load_no', 'description', 'lane', 'gross', 'pay_status', 'status']];
    var f = feed();
    if (!f) return rows;
    (f.months || []).forEach(function (m) {
      (m.loads || []).forEach(function (l) {
        rows.push([l.date || '', l.load_no || '', l.desc || '', l.lane || '', Number(l.gross || 0).toFixed(2), l.pay_status || '', l.status || '']);
      });
    });
    return rows;
  }

  function csvAccounting() {
    var snap = snapAccounting();
    if (snap.unlocked && window.BlackRamAccounting && window.BlackRamAccounting.exportCsv) {
      window.BlackRamAccounting.exportCsv();
      toast('CSV downloaded');
      return;
    }
    downloadBlob(csvBlob(publicLoadsCsv()), fileName('accounting', 'csv'));
    toast('CSV downloaded');
  }

  function csvGallery() {
    var rows = [['load', 'description', 'lane', 'gross', 'paid', 'net_est', 'status']];
    var root = $('gallery-root');
    var cards = root ? root.querySelectorAll('.gal-card') : [];
    Array.prototype.forEach.call(cards, function (card) {
      var cells = card.querySelectorAll('.gal-m b');
      rows.push([
        card.getAttribute('data-gal') || '',
        textOf(card.querySelector('.gal-title')),
        textOf(card.querySelector('.gal-lane')),
        textOf(cells[0]),
        textOf(cells[1]),
        textOf(cells[2]),
        textOf(card.querySelector('.gal-ot'))
      ]);
    });
    if (rows.length === 1) {
      publicLoadsCsv().forEach(function (r, i) { if (i) rows.push([r[1], r[2], r[3], r[4], '', '', r[6]]); });
    }
    downloadBlob(csvBlob(rows), fileName('delivered-loads', 'csv'));
    toast('CSV downloaded');
  }

  function csvReports() {
    var rows = [['date', 'load_no', 'description', 'lane', 'gross', 'pay_status', 'status']];
    var f = feed();
    var pressed = document.querySelector('#reports-root .month-btn[aria-pressed="true"]');
    var label = pressed ? textOf(pressed) : '';
    var all = /all time/i.test(label);
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (f) {
      (f.months || []).forEach(function (m) {
        var p = String(m.month || '').split('-');
        var monLbl = MON[Number(p[1]) - 1] + ' ' + p[0];
        if (!all && label && monLbl !== label) return;
        (m.loads || []).forEach(function (l) {
          rows.push([l.date || '', l.load_no || '', l.desc || '', l.lane || '', Number(l.gross || 0).toFixed(2), l.pay_status || '', l.status || '']);
        });
      });
    }
    downloadBlob(csvBlob(rows), fileName('gross-vs-net', 'csv'));
    toast('CSV downloaded');
  }

  function csvMaint() {
    var rows = [['item', 'unit', 'status', 'detail']];
    var api = window.BlackRamMaintenance;
    var list = api && api.rows ? api.rows() : [];
    if (list && list.length) {
      list.forEach(function (r) {
        var detail = [];
        if (r.remMi != null) detail.push(r.remMi + ' mi');
        if (r.dueDate) detail.push(r.dueDate);
        rows.push([r.item || '', r.fleet_short || r.unit || '', r.status || '', detail.join(' | ')]);
      });
    } else {
      var root = $('mt-root');
      var items = root ? root.querySelectorAll('.mt-due') : [];
      Array.prototype.forEach.call(items, function (el) {
        rows.push([
          textOf(el.querySelector('b')),
          textOf(el.querySelector('.mt-due-tag')),
          textOf(el.querySelector('.mt-pill, .mt-due-top span')),
          textOf(el.querySelector('.mt-due-l'))
        ]);
      });
    }
    downloadBlob(csvBlob(rows), fileName('maintenance', 'csv'));
    toast('CSV downloaded');
  }

  function exportCsv(id) {
    if (id === 'accounting') return csvAccounting();
    if (id === 'gallery') return csvGallery();
    if (id === 'reports') return csvReports();
    if (id === 'maint') return csvMaint();
    toast('CSV is for tabular reports', true);
  }

  function printRows(snap) {
    var html = '<div class="ss-pk">' + (snap.kpis || []).map(function (k) {
      return '<div><span>' + esc(k.label) + '</span><b>' + esc(scrubEin(scrubVin(k.value))) + '</b></div>';
    }).join('') + '</div>';
    if (snap.lines && snap.lines.length) {
      html += '<table><tbody>' + snap.lines.map(function (ln) {
        return '<tr><td>' + esc(scrubEin(scrubVin(ln))) + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
    return html;
  }

  function printSnap(id) {
    var snap = snapshot(id);
    if (!snap) { toast('Report is not ready', true); return; }
    css();
    if (printHost) printHost.remove();
    printHost = document.createElement('div');
    printHost.id = 'br-ss-print';
    printHost.innerHTML = '<h1>Black Ram Logistics</h1>' +
      '<p class="ss-ph">' + esc(snap.title) + ' | ' + esc(stampLabel()) + '</p>' +
      printRows(snap) +
      '<p class="ss-note">' + esc(snap.note || '') + ' Estimates marked EST. Not a quote and not tax advice.</p>';
    document.body.appendChild(printHost);
    document.documentElement.classList.add('br-ss-print');
    var done = function () {
      document.documentElement.classList.remove('br-ss-print');
      if (printHost) { printHost.remove(); printHost = null; }
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(function () { window.print(); }, 50);
    setTimeout(done, 60000);
  }

  function onAct(id, act) {
    if (act === 'share') shareSnap(id);
    else if (act === 'png') savePng(id).catch(function () { toast('Could not save PNG', true); });
    else if (act === 'csv') exportCsv(id);
    else if (act === 'print') printSnap(id);
  }

  function bindBar(bar) {
    if (!bar || bar.getAttribute('data-ss-bound') === '1') return;
    bar.setAttribute('data-ss-bound', '1');
    bar.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-ss-act]');
      if (!btn) return;
      ev.preventDefault();
      onAct(bar.getAttribute('data-ss'), btn.getAttribute('data-ss-act'));
    });
  }

  function place(host, id, csv, mode) {
    if (!host) return;
    var existing = host.querySelector(':scope > .ss-bar[data-ss="' + id + '"], .ss-bar[data-ss="' + id + '"]');
    if (existing) { bindBar(existing); return; }
    var wrap = document.createElement('div');
    wrap.innerHTML = barHtml(id, csv);
    var bar = wrap.firstChild;
    if (mode === 'top') {
      bar.classList.add('ss-inline');
      host.insertBefore(bar, host.firstChild);
    } else if (mode === 'head') {
      var head = (host.matches && host.matches('.ac-top, .eq-top, .mt-top, .gal-head-row, .rp-ss-row, .fin-ss-row, .ac-ss-row, .page-head'))
        ? host
        : host.querySelector('.ac-top, .eq-top, .mt-top, .gal-head-row, .rp-ss-row, .fin-ss-row, .ac-ss-row');
      if (head) {
        bar.classList.add('ss-inline');
        var acts = head.querySelector('.ac-acts, .mt-acts');
        if (acts) head.insertBefore(bar, acts);
        else head.appendChild(bar);
      } else host.appendChild(bar);
    } else {
      host.appendChild(bar);
    }
    bindBar(bar);
  }

  function ensureReportsChrome() {
    var panel = $('panel-reports');
    if (!panel) return;
    var head = panel.querySelector('.page-head');
    if (head && !head.querySelector('.ss-bar')) {
      head.classList.add('rp-ss-row');
      place(head, 'reports', true, 'head');
    }
  }

  function ensureFinanceChrome() {
    var panel = $('panel-fin');
    if (!panel) return;
    var head = panel.querySelector('.page-head');
    if (head && !head.querySelector('.ss-bar')) {
      head.classList.add('fin-ss-row');
      place(head, 'finance', false, 'head');
    }
  }

  function inject() {
    css();
    ensureReportsChrome();
    ensureFinanceChrome();
    var acct = $('acct-root');
    if (acct && acct.childNodes.length) {
      if (acct.querySelector('.ac-top')) place(acct, 'accounting', true, 'head');
      else {
        var acHead = acct.querySelector('.page-head');
        if (acHead) { acHead.classList.add('ac-ss-row'); place(acHead, 'accounting', true, 'head'); }
        else place(acct, 'accounting', true, 'top');
      }
    }
    var eq = $('eq-root');
    if (eq && eq.querySelector('.eq-top')) place(eq, 'equity', false, 'head');
    var gal = $('gallery-root');
    if (gal && gal.querySelector('.gal-head')) place(gal.querySelector('.gal-head') || gal, 'gallery', true, gal.querySelector('.gal-head-row') ? 'head' : 'top');
    var mt = $('mt-root');
    if (mt && mt.childNodes.length) place(mt, 'maint', true, mt.querySelector('.mt-top') ? 'head' : 'top');
    var rp = $('reports-root');
    if (rp && rp.querySelector('.rp-sum') && !$('panel-reports').querySelector('.ss-bar')) ensureReportsChrome();
  }

  var soonTimer = 0;
  function soon() {
    if (soonTimer) return;
    soonTimer = setTimeout(function () { soonTimer = 0; inject(); }, 30);
  }

  function observe(el) {
    if (!el || el.getAttribute('data-ss-obs') === '1') return;
    el.setAttribute('data-ss-obs', '1');
    new MutationObserver(soon).observe(el, { childList: true, subtree: true });
  }

  function init() {
    css();
    ['acct-root', 'fin-root', 'eq-root', 'gallery-root', 'reports-root', 'mt-root', 'panel-fin', 'panel-reports', 'panel-acct', 'panel-equity', 'panel-gallery', 'panel-maint'].forEach(function (id) {
      observe($(id));
    });
    document.addEventListener('blackram:tab', soon);
    document.addEventListener('blackram:financials', soon);
    inject();
  }

  window.BlackRamSaveShare = {
    snapshot: snapshot,
    summary: function (id) { var s = snapshot(id); return s ? summaryText(s) : ''; },
    inject: inject,
    savePng: savePng,
    share: shareSnap,
    csv: exportCsv,
    print: printSnap
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
