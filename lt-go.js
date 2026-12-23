/* lt-go.js - LANDING-SPLIT-01 (2026-12-23). Loaded first, and not deferred, in the head of the small landing page at /.
   The app itself lives at /app/. Before anything shows, this sends a visit that belongs in the app straight on to
   /app/ with the same query and hash (location.replace, so the back button skips the landing page):
     - any query parameter that is not a marketing tag: ?share=, ?gift=, ?code= (the older sign-in return),
       ?page=delete-account, ?share_import=, ?source=twa (the Android app), and any future one;
     - a hash from a sign-in: #id_token=... or #error=... (the Google return), #access_token=..., #state=...;
     - anyone with a saved LifeTold sign-in on this device (the same test the app uses).
   In-page links of the landing page (#lt-plans, #lt-faq-share) and marketing tags (utm_*, gclid, fbclid, ...) stay here.
   It also sets the saved light or dark theme before the page paints. External file on purpose: the site CSP allows
   script files from the site ('self') but no inline script. The deployer checks these rules (LANDING-SPLIT-01). */
(function () {
  'use strict';
  var d = document.documentElement;
  try { d.setAttribute('data-theme', localStorage.getItem('life_theme') || 'light'); } catch (e) { d.setAttribute('data-theme', 'light'); }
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
      d.className += ' lt-go';   // the landing page CSS hides the page while the app loads, so it never flashes
      l.replace('/app/' + q + h);
    }
  } catch (e) { /* any problem: show the landing page, whose buttons still work */ }
  window.LT_GO = go;
})();
