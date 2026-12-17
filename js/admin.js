/* Pinnacle admin panel: client-side sign in (PBKDF2), content editor,
   health checks and form test. Static-site friendly: no server required. */
(function () {
  'use strict';
  var CFG = window.PINNACLE_ADMIN;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var SESSION = 'pinnacle-admin-session';
  var LOCK = 'pinnacle-admin-lock';

  /* ---------- crypto helpers ---------- */
  function hexToBytes(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function bytesToHex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function derive(password, saltBytes, iterations) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: iterations }, k, 256); })
      .then(bytesToHex);
  }
  function safeEqual(a, b) { if (a.length !== b.length) return false; var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
  function verify(user, pass) {
    if (user.trim().toLowerCase() !== String(CFG.username).toLowerCase()) {
      /* still do the work so timing does not reveal which field was wrong */
      return derive(pass, hexToBytes(CFG.salt), CFG.iterations).then(function () { return false; });
    }
    return derive(pass, hexToBytes(CFG.salt), CFG.iterations).then(function (h) { return safeEqual(h, CFG.hash); });
  }

  /* ---------- session + lockout ---------- */
  function now() { return Date.now(); }
  function session() { try { var s = JSON.parse(sessionStorage.getItem(SESSION) || 'null'); return s && s.exp > now() ? s : null; } catch (e) { return null; } }
  function startSession() { sessionStorage.setItem(SESSION, JSON.stringify({ exp: now() + CFG.sessionMinutes * 60000 })); }
  function touch() { if (session()) startSession(); }
  function lockState() { try { return JSON.parse(localStorage.getItem(LOCK) || '{"n":0,"until":0}'); } catch (e) { return { n: 0, until: 0 }; } }

  /* ---------- optional server mode (when the api/ folder runs on the host) ---------- */
  var server = { on: false, setup: false, csrf: '', info: null };
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF': server.csrf }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || j.ok === false) { var e = new Error(j.error || ('Error ' + r.status)); e.status = r.status; throw e; }
        return j; }); });
  }
  var loginMsg = $('#loginMsg');
  function say(el, kind, text) { el.className = 'adm-msg ' + kind; el.textContent = text; }

  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (server.on) {
      say(loginMsg, '', 'Signing in...');
      post('api/login.php', { username: $('#u').value, password: $('#p').value }).then(function (j) {
        server.csrf = j.csrf; $('#p').value = ''; enter();
      }).catch(function (err) { say(loginMsg, 'bad', err.message); });
      return;
    }
    if (!window.crypto || !crypto.subtle) { say(loginMsg, 'bad', 'This browser cannot sign in securely. Open the site over https.'); return; }
    var st = lockState();
    if (st.until > now()) { say(loginMsg, 'bad', 'Too many attempts. Try again in ' + Math.ceil((st.until - now()) / 60000) + ' minute(s).'); return; }
    say(loginMsg, '', 'Checking...');
    verify($('#u').value, $('#p').value).then(function (ok) {
      if (ok) {
        localStorage.removeItem(LOCK);
        startSession();
        $('#p').value = '';
        enter();
      } else {
        st.n = (st.n || 0) + 1;
        if (st.n >= 5) { st.until = now() + 5 * 60000; st.n = 0; say(loginMsg, 'bad', 'Too many attempts. Locked for 5 minutes.'); }
        else say(loginMsg, 'bad', 'Incorrect username or password.');
        localStorage.setItem(LOCK, JSON.stringify(st));
      }
    });
  });

  function leave() {
    sessionStorage.removeItem(SESSION);
    if (server.on) { post('api/logout.php').catch(function () {}).then(function () { location.reload(); }); return; }
    location.reload();
  }
  $('#logout').addEventListener('click', leave);
  ['click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, touch); });
  setInterval(function () { if (!server.on && $('#app').classList.contains('on') && !session()) leave(); }, 15000);

  $('#themeBtn').addEventListener('click', function () {
    var r = document.documentElement; r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('pinnacle-theme', r.dataset.theme);
  });

  var setupForm = $('#setupForm');
  setupForm.addEventListener('submit', function (e) {
    e.preventDefault(); var m = $('#setupMsg'); say(m, '', 'Creating account...');
    post('api/setup.php', { token: $('#s-token').value.trim(), username: $('#s-user').value.trim(), password: $('#s-pass').value })
      .then(function (j) { server.csrf = j.csrf; server.setup = true; $('#s-pass').value = ''; enter(); })
      .catch(function (err) { say(m, 'bad', err.message); });
  });

  /* ---------- tabs ---------- */
  $$('.adm-side .tab[data-tab]').forEach(function (t) {
    t.addEventListener('click', function () {
      $$('.adm-side .tab[data-tab]').forEach(function (x) { x.classList.remove('on'); });
      t.classList.add('on');
      $$('.adm-panel').forEach(function (p) { p.classList.remove('on'); });
      $('#p-' + t.dataset.tab).classList.add('on');
      window.scrollTo(0, 0);
    });
  });

  /* ---------- content editor ---------- */
  var DEFAULTS = JSON.parse(JSON.stringify(window.PINNACLE_SITE));
  var model = JSON.parse(JSON.stringify(DEFAULTS));

  function loadModel() {
    return fetch('data/site.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
      .then(function (remote) {
        Object.keys(remote).forEach(function (k) {
          if (k === 'banner') Object.assign(model.banner, remote.banner); else model[k] = remote[k];
        });
        try { var d = JSON.parse(localStorage.getItem('pinnacle-site-draft') || 'null'); if (d) { Object.keys(d).forEach(function (k) { if (k === 'banner') Object.assign(model.banner, d.banner); else model[k] = d[k]; }); } } catch (e) {}
        fillForm();
        fillOverview();
      });
  }
  function fillForm() {
    $$('[data-k]').forEach(function (i) { i.value = model[i.dataset.k] || ''; });
    $('#b-enabled').checked = !!model.banner.enabled;
    $('#b-text').value = model.banner.text || '';
    $('#b-link').value = model.banner.link || '';
    $('#b-label').value = model.banner.linkLabel || '';
  }
  function readForm() {
    $$('[data-k]').forEach(function (i) { model[i.dataset.k] = i.value.trim(); });
    model.banner = { enabled: $('#b-enabled').checked, text: $('#b-text').value.trim(), link: $('#b-link').value.trim(), linkLabel: $('#b-label').value.trim() };
    return model;
  }
  function fillOverview() {
    $('#o-phone').textContent = model.phone;
    $('#o-wa').textContent = model.whatsapp;
    $('#o-mail').textContent = model.email;
    $('#o-banner').textContent = model.banner.enabled ? 'On' : 'Off';
  }
  $('#preview').addEventListener('click', function () {
    var m = readForm();
    localStorage.setItem('pinnacle-site-draft', JSON.stringify(m));
    fillOverview();
    window.open('index.html?preview=1', '_blank');
    say($('#contentMsg'), 'ok', 'Preview opened. It stays visible on this browser until you choose Exit preview.');
  });
  $('#download').addEventListener('click', function () {
    var m = readForm();
    localStorage.setItem('pinnacle-site-draft', JSON.stringify(m));
    var blob = new Blob([JSON.stringify(m, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'site.json'; document.body.appendChild(a); a.click(); a.remove();
    say($('#contentMsg'), 'ok', 'Downloaded. Replace data/site.json in your repository with this file and commit to publish.');
  });
  $('#resetDraft').addEventListener('click', function () {
    localStorage.removeItem('pinnacle-site-draft'); sessionStorage.removeItem('pinnacle-preview');
    model = JSON.parse(JSON.stringify(DEFAULTS));
    loadModel().then(function () { say($('#contentMsg'), 'ok', 'Unsaved changes discarded.'); });
  });

  /* ---------- health ---------- */
  function health() {
    var items = [['robots.txt', 'robots.txt'], ['sitemap.xml', 'sitemap.xml'], ['404.html', '404 page'], ['data/site.json', 'Site content file'], ['services.html', 'Services page'], ['contact.html', 'Contact page']];
    var box = $('#health'); box.innerHTML = '';
    items.forEach(function (it) {
      var row = document.createElement('div'); row.innerHTML = '<span>' + it[1] + '</span><b>Checking</b>'; box.appendChild(row);
      fetch(it[0], { cache: 'no-store' }).then(function (r) { var b = row.querySelector('b'); b.textContent = r.ok ? 'OK' : 'Missing'; b.className = r.ok ? 'ok' : 'bad'; })
        .catch(function () { var b = row.querySelector('b'); b.textContent = 'Not reachable'; b.className = 'bad'; });
    });
    fetch('sitemap.xml', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      if (/YOUR-USERNAME|YOUR-REPOSITORY|YOUR-DOMAIN/.test(t)) {
        var row = document.createElement('div'); row.innerHTML = '<span>Sitemap web address</span><b class="bad">Placeholder: set your live address</b>'; box.appendChild(row);
      }
    }).catch(function () {});
  }

  /* ---------- form test ---------- */
  $('#testForm').addEventListener('click', function () {
    var m = readForm(); var out = $('#testMsg'); say(out, '', 'Sending...');
    fetch(m.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ name: 'Admin test', email: m.email, phone: m.phone, interested_in: 'Test', subject: 'Test enquiry from admin panel', message: 'This is a test message sent from the Pinnacle admin panel.', _subject: 'Website enquiry: admin test', _template: 'table', _captcha: 'false' }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.success === false || j.success === 'false') throw new Error(j.message || 'failed'); say(out, 'ok', 'Sent. Check ' + m.email + ' (and spam) for the activation or test email.'); }); })
      .catch(function () { say(out, 'bad', 'The test could not be sent. Check the form endpoint and your connection.'); });
  });

  /* ---------- security ---------- */
  $('#genPw').addEventListener('click', function () {
    var out = $('#secMsg'), code = $('#secCode'), help = $('#secHelp');
    if (server.on) {
      var c1 = $('#cur').value, n1 = $('#np1').value, n2 = $('#np2').value, nu = $('#newUser').value.trim();
      if (n1.length < 12) { say(out, 'bad', 'Use at least 12 characters.'); return; }
      if (n1 !== n2) { say(out, 'bad', 'The new passwords do not match.'); return; }
      post('api/password.php', { current: c1, new: n1, username: nu }).then(function () {
        $('#cur').value = $('#np1').value = $('#np2').value = ''; say(out, 'ok', 'Password changed.');
      }).catch(function (err) { say(out, 'bad', err.message); });
      return;
    }
    var cur = $('#cur').value, p1 = $('#np1').value, p2 = $('#np2').value, nu = $('#newUser').value.trim() || CFG.username;
    code.style.display = 'none'; help.style.display = 'none';
    if (p1.length < 12) { say(out, 'bad', 'Use at least 12 characters.'); return; }
    if (p1 !== p2) { say(out, 'bad', 'The new passwords do not match.'); return; }
    verify(CFG.username, cur).then(function (ok) {
      if (!ok) { say(out, 'bad', 'Current password is incorrect.'); return; }
      var salt = crypto.getRandomValues(new Uint8Array(16));
      derive(p1, salt, CFG.iterations).then(function (h) {
        code.textContent = '/* Admin panel credentials (salted PBKDF2-SHA256 hash). */\nwindow.PINNACLE_ADMIN = {\n  username: "' + nu.replace(/"/g, '') + '",\n  salt: "' + bytesToHex(salt) + '",\n  hash: "' + h + '",\n  iterations: ' + CFG.iterations + ',\n  sessionMinutes: ' + CFG.sessionMinutes + '\n};\n';
        code.style.display = 'block'; help.style.display = 'block';
        say(out, 'ok', 'New credentials generated. Nothing changes until you publish this file.');
        $('#cur').value = $('#np1').value = $('#np2').value = '';
      });
    });
  });

  window.PinnacleAdmin = { server: server, post: post, $: $, $$: $$, say: say, getModel: function () { return model; }, readForm: readForm, fillOverview: fillOverview, loadModel: loadModel };

  /* ---------- enter ---------- */
  function enter() {
    $('#login').style.display = 'none';
    $('#app').classList.add('on');
    $('#who').textContent = 'Signed in as ' + CFG.username;
    loadModel().then(function () { document.dispatchEvent(new CustomEvent('admin-enter')); }); health();
  }
  fetch('api/ping.php', { cache: 'no-store', credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) {
      if (j && j.ok === true) {
        server.on = true; server.setup = !!j.setup; server.csrf = j.csrf || ''; server.info = j;
        if (!j.setup) { $('#loginForm').style.display = 'none'; setupForm.style.display = 'block'; }
        else if (j.authed) enter();
      } else if (session()) enter();
    });
})();
