/* landing.js - LANDING-SPLIT-01 (2026-12-23), SIGNIN-ONE-01 (2026-12-24). What the small landing page at / does, with no app
   code and no Supabase: the two sign-in buttons, the rotating example questions, the example story's Listen button, opening a
   question from a #lt-faq-... link, the footer year, contact address and version, and the Gift strip.
   Sign in starts the Google sign-in through the one shared copy in /lt-signin.js, with the Google client ID the deployer copied
   from the app's ENV_CONFIG into <meta name="lt-google-client-ids">. SIGNIN-ONE-01: there is no other sign-in to fall back to.
   When it cannot start, the person is told why: offline here on the page (with a note the app logs later), anything else by
   opening the app at /app/?signin_error=CODE, which shows the same words and writes the log row and the alert straight away.
   The page, its words and its look are built by the deployer from the app file, so change them in the app file. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function on(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }

  function clientId() {
    try {
      var m = document.querySelector('meta[name="lt-google-client-ids"]');
      var ids = JSON.parse((m && m.getAttribute('content')) || '{}');
      return ids[window.location.hostname] || '';
    } catch (e) { return ''; }
  }

  // ── Sign in (the top bar button and Get started) ──
  var top = $('landingTopSignIn'), startBtn = $('landingStartBtn'), startLabel = $('landingStartLabel');
  var topLabel = top ? top.innerHTML : '', startText = startLabel ? startLabel.textContent : '';
  var busy = false;
  function setBusy(b, text) {
    busy = b;
    if (top) { top.disabled = b; if (b) top.textContent = text; else top.innerHTML = topLabel; }
    if (startBtn) startBtn.disabled = b;
    if (startLabel) startLabel.textContent = b ? text : startText;
  }
  // SIGNIN-ONE-01: say what went wrong in the page's own message box (#landingAuthError, part of the landing markup).
  function showError(text) {
    var el = $('landingAuthError');
    if (!el) return;
    el.textContent = text;
    el.style.display = 'block';
    try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }
  function hideError() { var el = $('landingAuthError'); if (el) el.style.display = 'none'; }
  // The app shows the message, writes the log row and alerts the developer at once.
  function toApp(code) { window.location.assign('/app/?signin_error=' + encodeURIComponent(code)); }
  function cannotStart(code, why) {
    setBusy(false);
    if (code === 'offline' && window.LTSignIn) {   // the app cannot be opened offline either: tell them here and keep a note for the log
      window.LTSignIn.note('offline', 'landing page: ' + (why || 'navigator.onLine is false'));
      showError(window.LTSignIn.message('offline'));
      return;
    }
    toApp(code || 'start_failed');
  }
  function signIn() {
    if (busy) return;
    hideError();
    if (!window.LTSignIn) { toApp('file_missing'); return; }
    setBusy(true, 'Redirecting\u2026');
    window.LTSignIn.start(clientId(), '').then(function (st) {
      if (st && st.url) window.location.assign(st.url);
      else cannotStart(st && st.skip, st && st.why);
    }, function () { cannotStart('start_failed'); });
  }
  on('landingTopSignIn', 'click', signIn);
  on('landingStartBtn', 'click', signIn);
  // Back from Google with the back button: the page comes back from the browser's cache, so make the buttons usable again.
  // SIGNIN-ONE-01: also say that the sign-in did not finish, and keep a note so the app logs it.
  function checkAbandoned(where) {
    if (!window.LTSignIn || !window.LTSignIn.takeAbandoned) return;
    var age = window.LTSignIn.takeAbandoned();
    if (age === null) return;
    window.LTSignIn.note('abandoned', 'landing page (' + where + '): back without an answer from Google after ' + age + 's');
    showError(window.LTSignIn.message('abandoned'));
  }
  window.addEventListener('pageshow', function (ev) { if (ev && ev.persisted) { setBusy(false); checkAbandoned('back'); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { checkAbandoned('load'); });
  else checkAbandoned('load');

  // ── Gift strip: the gift flow lives in the app ──
  on('landingGiftStrip', 'click', function () { window.location.assign('/app/?open=gift'); });

  // ── Example questions: show the next one every 5 seconds (LANDING-01) ──
  var qs = document.querySelectorAll('.landing-q');
  if (qs.length > 1) {
    var idx = 0;
    for (var i = 0; i < qs.length; i++) if (qs[i].classList.contains('active')) idx = i;
    setInterval(function () {
      qs[idx].classList.remove('active');
      idx = (idx + 1) % qs.length;
      qs[idx].classList.add('active');
    }, 5000);
  }

  // ── A link to a question opens it as well as scrolling to it (GROK-FIX-01) ──
  function openFaq(id) { var d = id ? $(id) : null; if (d && d.tagName === 'DETAILS') d.open = true; }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#lt-faq-"]') : null;
    if (a) openFaq(a.getAttribute('href').slice(1));
  });
  if (/^#lt-faq-[\w-]+$/.test(window.location.hash)) openFaq(window.location.hash.slice(1));
  // GROK-FIX-02 UX-24: also when the address changes on an open page (a question address typed or pasted in, or Back)
  window.addEventListener('hashchange', function () {
    if (/^#lt-faq-[\w-]+$/.test(window.location.hash)) { var id = window.location.hash.slice(1); openFaq(id); var d = $(id); if (d && d.scrollIntoView) d.scrollIntoView(); }
  });

  // ── Footer ──
  var y = $('landingYear'); if (y) y.textContent = String(new Date().getFullYear());
  var c = $('landingContact'); if (c) { var m = 'hello' + '@' + 'lifetold.app'; c.href = 'mailto:' + m; c.textContent = m; }
  var v = $('landingVersion'), vm = document.querySelector('meta[name="lifetold-version"]');
  if (v && vm) v.textContent = vm.getAttribute('content') || '';

  // ── Listen to the example story: the saved recording /example-story.wav (LANDING-AUDIO-01) ──
  var sample = { ctx: null, buf: null, src: null, loading: false };
  on('landingSampleListen', 'click', function () {
    var btn = $('landingSampleListen');
    var idle = '\u25B6 Listen to this example';
    function say(t) { if (btn) btn.textContent = t; }
    if (sample.src) {   // playing: this tap is Stop
      try { sample.src.onended = null; sample.src.stop(); } catch (e) {}
      sample.src = null; say(idle); return;
    }
    if (sample.loading) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { if (btn) btn.disabled = true; say('This browser cannot play the example. Try Chrome or Safari.'); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (!sample.ctx) { try { sample.ctx = new AC(); } catch (e) { sample.ctx = null; } }
    var ctx = sample.ctx;
    if (!ctx) { say('Could not play the example on this device. Tap to try again.'); return; }
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    function play(buf) {
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.onended = function () { if (sample.src === src) { sample.src = null; say(idle); } };
      sample.src = src;
      src.start(0);
      say('\u25A0 Stop');
    }
    if (sample.buf) { play(sample.buf); return; }
    sample.loading = true;
    say('Loading\u2026');
    fetch('/example-story.wav').then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.arrayBuffer();
    }).then(function (ab) {
      return new Promise(function (resolve, reject) {
        var pr = ctx.decodeAudioData(ab, resolve, function (err) { reject(err || new Error('could not decode the recording')); });
        if (pr && typeof pr.then === 'function') pr.then(resolve, function (err) { reject(err || new Error('could not decode the recording')); });
      });
    }).then(function (buf) {
      sample.loading = false; sample.buf = buf; play(buf);
    }).catch(function () {
      sample.loading = false; say('Could not play the example. Tap to try again.');
    });
  });
})();
