/* lt-signin.js - LANDING-SPLIT-01 (2026-12-23), SIGNIN-ONE-01 (2026-12-24). The ONE copy of the start of LifeTold's Google sign-in.
   Loaded by the small landing page at / and by the app at /app/, so the Sign in button on either page starts exactly the
   same Google ID-token sign-in (GOOGLE-SIGNIN-01). Do not copy any of this into a page: the deployer fails the deploy if a
   page builds the Google address or the sign-in state itself.
   SIGNIN-ONE-01: this is now the ONLY way to sign in. The older Supabase redirect sign-in (Google screen naming
   lifetold.supabase.co) and its 24-hour switch (lt_gis_off_until) are retired. When this sign-in cannot start, the page says
   exactly why and what to do (message()), and the app logs it; nothing falls back to another sign-in. The app removes the
   leftovers of the retired sign-in on every load (_ltRetiredReturn), before its auth library starts.
   What start() does: makes a random value and a state, keeps them in localStorage lt_gis_pending in the format the app's
   return reader expects ({s: state, n: raw value, b: page to go back to, t: time}), and builds the Google address. Google gets
   the SHA-256 hash of the raw value as the nonce; Supabase later gets the raw value. Google always sends the person back to the
   site root (origin + '/'), the address registered with Google for each site, and the landing page passes that return on to
   /app/, where the app finishes it.
   No secret is in this file: a Google web client ID is public by design. */
(function () {
  'use strict';
  var PENDING_KEY = 'lt_gis_pending';
  var NOTES_KEY = 'lt_signin_notes';
  var GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
  function returnUrl() { return window.location.origin + '/'; }

  // Why this device cannot start the sign-in now: '' = it can, otherwise a code that message() explains.
  function cannotStart(clientId) {
    if (!clientId) return 'no_client_id';
    if (!(window.crypto && crypto.subtle && crypto.getRandomValues && window.TextEncoder && window.URLSearchParams)) return 'no_crypto';
    try { localStorage.setItem('lt_signin_probe', '1'); localStorage.removeItem('lt_signin_probe'); } catch (e) { return 'no_storage'; }
    if (navigator && navigator.onLine === false) return 'offline';
    return '';
  }

  // What to tell the person for each code. Plain text: the caller puts it in with textContent or escapes it.
  function message(code, detail) {
    var d = detail ? String(detail).replace(/[<>&"]/g, '').slice(0, 120) : '';
    switch (code) {
      case 'no_client_id': return 'Google sign-in is not set up for ' + window.location.hostname + '. Open lifetold.app to sign in.';
      case 'no_crypto': return 'This browser is too old for Google sign-in: it cannot do the security check that sign-in needs. Update your browser, or use a current Chrome, Safari, Edge or Firefox, and try again.';
      case 'no_storage': return 'This browser is blocking the site storage that sign-in needs (a private window or a strict privacy setting can do this). Allow site data for lifetold.app, or use a normal window, and try again.';
      case 'offline': return 'You are offline, so Google sign-in cannot start. Check your internet connection, then tap Sign in with Google again.';
      case 'file_missing': return 'Part of the sign-in did not load (a network problem or a browser extension can block it). Reload the page and tap Sign in with Google again.';
      case 'abandoned': return 'You came back from Google before the sign-in finished, so you are not signed in. Tap Sign in with Google to try again.';
      default: return 'Google sign-in could not start on this device' + (d ? ' (' + d + ')' : '') + '. Reload the page and try again. If it keeps happening, email hello@lifetold.app.';
    }
  }

  function rand(n) {
    var a = new Uint8Array(n), s = '';
    crypto.getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Resolves { url, back } when the sign-in can go to Google, or { skip: code, why: text } when it cannot (message(code) says why).
  // Rejects only on an unexpected error. It never navigates: the caller does, after its own logging.
  function start(clientId, back) {
    var why = cannotStart(clientId);
    if (why) return Promise.resolve({ skip: why, why: why });
    var raw = rand(32), state = rand(16);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)).then(function (dig) {
      var hashed = Array.prototype.map.call(new Uint8Array(dig), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
      var safeBack = (back && String(back).indexOf(window.location.origin + '/') === 0) ? String(back) : '';
      localStorage.setItem(PENDING_KEY, JSON.stringify({ s: state, n: raw, b: safeBack, t: Date.now() }));
      if (!localStorage.getItem(PENDING_KEY)) return { skip: 'no_storage', why: 'could not keep the sign-in state in this browser' };
      var q = new URLSearchParams({ client_id: clientId, redirect_uri: returnUrl(), response_type: 'id_token', scope: 'openid email profile', nonce: hashed, state: state });
      return { url: GOOGLE_AUTH + '?' + q.toString(), back: safeBack };
    });
  }

  // Back on a page with a sign-in started more than 3 s ago and no answer from Google (the back button, or a Google error page).
  // Returns the age in seconds and removes the pending state, or null when there is nothing to report (none, still on the way,
  // or an old leftover over 15 minutes, which is removed quietly).
  function takeAbandoned() {
    var p = null;
    try { p = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null'); } catch (e) { p = null; }
    if (!p || !p.t) return null;
    var age = Date.now() - p.t;
    if (age < 3000) return null;
    try { localStorage.removeItem(PENDING_KEY); } catch (e) {}
    if (age > 900000) return null;
    return Math.round(age / 1000);
  }

  // The landing page has no database connection, so it keeps a note of what happened; the app writes each note to the activity
  // log the next time it opens on this device (takeNotes). At most 10 notes, each under 200 characters.
  function note(code, detail) {
    try {
      var list = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]');
      if (!Array.isArray(list)) list = [];
      list.push({ c: String(code).slice(0, 40), d: String(detail || '').slice(0, 200), t: Date.now(), p: window.location.pathname });
      localStorage.setItem(NOTES_KEY, JSON.stringify(list.slice(-10)));
    } catch (e) { /* no storage: nothing can be kept */ }
  }
  function takeNotes() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]'); localStorage.removeItem(NOTES_KEY); } catch (e) { list = []; }
    return Array.isArray(list) ? list : [];
  }

  // Only for a page loaded before SIGNIN-ONE-01 that is still open, or answered from the service worker's copy, while this newer file
  // loads: that older app and landing ask offReason() before they start. '' lets them start this same sign-in. Nothing new calls it,
  // and it never reads or sets a switch. Remove it after 31 Jan 2027 (backlog SIGNIN-ONE-01).
  function olderPageReason(clientId) { var c = cannotStart(clientId); return c ? message(c) : ''; }

  window.LTSignIn = Object.freeze({ version: 2, pendingKey: PENDING_KEY, returnUrl: returnUrl, cannotStart: cannotStart, message: message,
    start: start, takeAbandoned: takeAbandoned, note: note, takeNotes: takeNotes, offReason: olderPageReason });
})();
