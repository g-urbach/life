/* landing.js - LANDING-SPLIT-01 (2026-12-23). What the small landing page at / does, with no app code and no
   Supabase: the two sign-in buttons, the rotating example questions, the example story's Listen button, opening a
   question from a #lt-faq-... link, the footer year, contact address and version, and the Gift strip.
   Sign in starts the same Google sign-in as the app, through the one shared copy in /lt-signin.js, with the Google
   client ID the deployer copied from the app's ENV_CONFIG into <meta name="lt-google-client-ids">. When that
   sign-in cannot run on this device (no client ID for this address, turned off for 24 hours, old browser, or
   /lt-signin.js did not load), the button opens the app at /app/?signin=google, which starts the older sign-in.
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
  function olderSignIn() { window.location.assign('/app/?signin=google'); }
  function signIn() {
    if (busy) return;
    setBusy(true, 'Redirecting\u2026');
    var p = window.LTSignIn ? window.LTSignIn.start(clientId(), '') : Promise.resolve({ skip: 'lt-signin.js did not load' });
    p.then(function (st) {
      if (st && st.url) window.location.assign(st.url);
      else olderSignIn();
    }, olderSignIn);
  }
  on('landingTopSignIn', 'click', signIn);
  on('landingStartBtn', 'click', signIn);
  // Back from Google with the back button: the page comes back from the browser's cache, so make the buttons usable again.
  window.addEventListener('pageshow', function (ev) { if (ev && ev.persisted) setBusy(false); });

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
