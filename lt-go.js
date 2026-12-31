/* lt-go.js - LANDING-SPLIT-01 (2026-12-23), SIGNIN-ONE-01 (2026-12-24). Loaded first, and not deferred, in the head of the small
   landing page at /. SIGNIN-ONE-01: a visit on www.lifetold.app goes to https://lifetold.app first, with the same path, query and
   hash (Google sign-in is registered for lifetold.app only; the app does the same hop for /app/ on www, from the same HOST_MOVES list,
   and the deployer checks that the two lists match). The app itself lives at /app/. Before anything shows, this sends a visit
   that belongs in the app straight on to /app/ with the same query and hash (location.replace, so the back button skips the
   landing page):
     - any query parameter that is not a marketing tag: ?share=, ?gift=, ?code= (a leftover of the retired older sign-in),
       ?page=delete-account, ?share_import=, ?source=twa (the Android app), and any future one;
     - a hash from a sign-in: #id_token=... or #error=... (the Google return), #access_token=..., #state=...;
     - anyone with a saved LifeTold sign-in on this device (the same test the app uses).
   In-page links of the landing page (#lt-plans, #lt-faq-share) and marketing tags (utm_*, gclid, fbclid, ...) stay here.
   It also sets the saved light or dark theme before the page paints. External file on purpose: the site CSP allows
   script files from the site ('self') but no inline script. The deployer checks these rules (LANDING-SPLIT-01).
   START-SCREEN-01 (2026-12-24): while it forwards, the landing page shows the Gethro start screen (#ltStart), and lt_go_t in
   sessionStorage keeps this page's start time for the app's app_start_timing row. */
(function () {
  'use strict';
  var d = document.documentElement;
  var HOST_MOVES = { 'www.lifetold.app': 'https://lifetold.app' };
  try {
    var mv = HOST_MOVES[window.location.hostname];
    if (mv) {
      d.className += ' lt-go';   // hidden while the browser moves to the main address
      window.location.replace(mv + (window.location.pathname || '/') + (window.location.search || '') + (window.location.hash || ''));
      window.LT_GO = true;
      return;
    }
  } catch (e) { /* carry on: the page still works on this address, except Google sign-in, which says so */ }
  try { d.setAttribute('data-theme', localStorage.getItem('life_theme') || 'light'); } catch (e) { d.setAttribute('data-theme', 'light'); }
  // LP0-09a (2026-12-30, developer: Group C "action all"): where this person first came from, kept once on this device and never
  // overwritten (key lt_first_source, the same shape the app writes), so the app's sign_up row can say it. Only that a share or
  // gift link was used is kept, never the token or code.
  try {
    if (!localStorage.getItem('lt_first_source')) {
      var fsp = new URLSearchParams(window.location.search || ''), fref = document.referrer || '', frh = '';
      try { frh = fref ? new URL(fref).hostname : ''; } catch (eR) { frh = ''; }
      if (frh === window.location.hostname) frh = '';
      var fcut = function (v) { return v ? String(v).replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40) : ''; };
      localStorage.setItem('lt_first_source', JSON.stringify({
        s: fcut(fsp.get('utm_source')), m: fcut(fsp.get('utm_medium')), c: fcut(fsp.get('utm_campaign')), ref: fcut(fsp.get('ref')), rh: fcut(frh),
        via: fsp.has('share') ? 'share' : (fsp.has('gift') ? 'gift' : 'none'),
        android: fsp.get('source') === 'twa' || /^android-app:\/\/app\.lifetold/.test(fref),
        d: new Date().toISOString().slice(0, 10)
      }));
    }
  } catch (eF) { /* no storage or an old browser: the app notes it on its own first visit, or the row says source unknown */ }
  var go = false;
  try {
    var l = window.location, q = l.search || '', h = l.hash || '';
    var MARKETING = /^(utm_[a-z0-9_]*|gclid|gbraid|wbraid|fbclid|msclkid|ttclid|mc_cid|mc_eid|ref|_ga|_gl)$/;
    if (q.length > 1) {
      var parts = q.slice(1).split('&');
      for (var i = 0; i < parts.length && !go; i++) {
        if (!parts[i]) continue;
        var k = parts[i].split('=')[0];
        try { k = decodeURIComponent(k.replace(/\+/g, ' ')); } catch (e) { /* keep it as it is */ }
        if (!MARKETING.test(k.toLowerCase())) go = true;
      }
    }
    if (!go && /[#&](id_token|access_token|error|state|code)=/.test(h)) go = true;
    if (!go) {
      try {
        var ks = Object.keys(localStorage);
        for (var j = 0; j < ks.length && !go; j++) {
          if (!/^sb-.+-auth-token$/.test(ks[j])) continue;
          var v = JSON.parse(localStorage.getItem(ks[j]) || 'null');
          if (v && (v.access_token || v.refresh_token)) go = true;
        }
      } catch (e) { /* no storage: stay on the landing page */ }
    }
    if (go) {
      d.className += ' lt-go';   // the landing page CSS hides the page while the app loads (only the start screen shows), so it never flashes
      // START-SCREEN-01: when this page started, so the app's app_start_timing row can count the hop too.
      try { sessionStorage.setItem('lt_go_t', String(Math.round(performance.timeOrigin || Date.now()))); } catch (e) { /* no storage: the app counts from its own start */ }
      l.replace('/app/' + q + h);
    }
  } catch (e) { /* any problem: show the landing page, whose buttons still work */ }
  window.LT_GO = go;
})();
