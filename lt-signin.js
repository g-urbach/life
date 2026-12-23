/* lt-signin.js - LANDING-SPLIT-01 (2026-12-23). The ONE copy of the start of LifeTold's Google sign-in.
   Loaded by the small landing page at / and by the app at /app/, so the Sign in button on either page
   starts exactly the same Google ID-token sign-in (GOOGLE-SIGNIN-01). Do not copy any of this into a page:
   the deployer fails the deploy if a page builds the Google address or the sign-in state itself.
   What it does: makes a random value and a state, keeps them in localStorage lt_gis_pending in the format
   the app's return reader expects ({s: state, n: raw value, b: page to go back to, t: time}), and builds the
   Google address. Google gets the SHA-256 hash of the raw value as the nonce; Supabase later gets the raw
   value. Google always sends the person back to the site root (origin + '/'), the address registered with
   Google for each site, and the landing page passes that return on to /app/, where the app finishes it.
   No secret is in this file: a Google web client ID is public by design. */
(function () {
  'use strict';
  var PENDING_KEY = 'lt_gis_pending';
  var OFF_KEY = 'lt_gis_off_until';
  var GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';

  function returnUrl() { return window.location.origin + '/'; }

  // Why this device cannot use this sign-in now ('' = it can). The caller then uses the older sign-in.
  function offReason(clientId) {
    if (!clientId) return 'no client id for ' + window.location.hostname;
    if (!(window.crypto && crypto.subtle && crypto.getRandomValues && window.TextEncoder && window.URLSearchParams)) return 'no crypto in this browser';
    var off = 0;
    try { off = +localStorage.getItem(OFF_KEY) || 0; } catch (e) { off = -1; }
    if (off < 0) return 'no storage in this browser';
    if (off > Date.now()) return 'turned off on this device until ' + new Date(off).toISOString();
    return '';
  }

  function rand(n) {
    var a = new Uint8Array(n), s = '';
    crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Resolves { url, back } when the sign-in can go to Google, or { skip: reason } when it cannot.
  // Rejects only on an unexpected error. It never navigates: the caller does, after its own logging.
  function start(clientId, back) {
    var why = offReason(clientId);
    if (why) return Promise.resolve({ skip: why });
    var raw = rand(32), state = rand(16);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)).then(function (dig) {
      var hashed = Array.prototype.map.call(new Uint8Array(dig), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
      var safeBack = (back && String(back).indexOf(window.location.origin + '/') === 0) ? String(back) : '';
      localStorage.setItem(PENDING_KEY, JSON.stringify({ s: state, n: raw, b: safeBack, t: Date.now() }));
      if (!localStorage.getItem(PENDING_KEY)) return { skip: 'could not keep the sign-in state in this browser' };
      var q = new URLSearchParams({ client_id: clientId, redirect_uri: returnUrl(), response_type: 'id_token', scope: 'openid email profile', nonce: hashed, state: state });
      return { url: GOOGLE_AUTH + '?' + q.toString(), back: safeBack };
    });
  }

  window.LTSignIn = Object.freeze({ version: 1, pendingKey: PENDING_KEY, offKey: OFF_KEY, returnUrl: returnUrl, offReason: offReason, start: start });
})();
