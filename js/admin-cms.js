/* Pinnacle admin: edit pages, replace pictures and videos, manage the gallery,
   and publish everything to GitHub (which hosts the site). */
(function () {
  'use strict';
  var A = window.PinnacleAdmin, $ = A.$, $$ = A.$$;
  var PAGES = { index: 'Home', services: 'Services', about: 'About', team: 'Team', contact: 'Contact' };
  var MAX_VIDEO = 25 * 1024 * 1024;
  var queue = {};            /* path -> {path, kind:'text'|'blob', data, label, url} */
  var contentMap = {}, remoteContent = {}, gallery = [], remoteGallery = [];
  var media = {};            /* path -> entry */

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function slug(s) { return String(s || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'item'; }
  function kb(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }
  function getJson(u, d) { return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : d; }).catch(function () { return d; }); }

  /* ---------------- queue ---------------- */
  function enqueue(path, kind, data, label) {
    if (queue[path] && queue[path].url) URL.revokeObjectURL(queue[path].url);
    queue[path] = { path: path, kind: kind, data: data, label: label || path, url: kind === 'blob' ? URL.createObjectURL(data) : null };
    renderQueue(); return queue[path];
  }
  function dequeue(path) { if (queue[path] && queue[path].url) URL.revokeObjectURL(queue[path].url); delete queue[path]; renderQueue(); }
  function renderQueue() {
    var keys = Object.keys(queue), badge = $('#pendCount');
    badge.textContent = keys.length; badge.style.display = keys.length ? 'inline-block' : 'none';
    var box = $('#pubList');
    if (!keys.length) { box.innerHTML = '<p class="chart-empty">Nothing is waiting. Make a change in Edit pages, Pictures and videos, Gallery or Contact and leaf.</p>'; return; }
    box.innerHTML = keys.map(function (k) {
      var q = queue[k], size = q.kind === 'blob' ? kb(q.data.size) : kb(new Blob([q.data]).size);
      var th = q.kind === 'blob' && /^image\//.test(q.data.type) ? '<img src="' + q.url + '" alt=""/>' : '<span class="pub-ic">' + (q.kind === 'blob' ? '&#9654;' : '{ }') + '</span>';
      return '<div class="pub-row">' + th + '<div><strong>' + esc(q.label) + '</strong><small>' + esc(q.path) + ' &middot; ' + size + '</small></div>' +
        '<button type="button" class="btn btn-outline" data-dl="' + esc(k) + '">Download</button><button type="button" class="btn btn-outline" data-rm="' + esc(k) + '">Remove</button></div>';
    }).join('');
  }
  $('#pubList').addEventListener('click', function (e) {
    var rm = e.target.closest('[data-rm]'), dl = e.target.closest('[data-dl]');
    if (rm) { var p = rm.dataset.rm; dequeue(p); if (p === 'data/gallery.json') { gallery = remoteGallery.slice(); renderGallery(); } }
    if (dl) {
      var q = queue[dl.dataset.dl], a = document.createElement('a');
      a.href = q.kind === 'blob' ? q.url : URL.createObjectURL(new Blob([q.data], { type: 'application/json' }));
      a.download = q.path.split('/').pop(); document.body.appendChild(a); a.click(); a.remove();
    }
  });
  $('#pubClear').addEventListener('click', function () {
    if (!Object.keys(queue).length || !confirm('Discard every unpublished change?')) return;
    Object.keys(queue).forEach(function (k) { dequeue(k); });
    localStorage.removeItem('pinnacle-content-draft'); localStorage.removeItem('pinnacle-site-draft');
    contentMap = Object.assign({}, remoteContent); gallery = remoteGallery.slice(); renderGallery(); loadPage();
    A.say($('#pubMsg'), 'ok', 'All unpublished changes discarded.');
  });

  /* ---------------- GitHub ---------------- */
  function ghCfg() { try { return JSON.parse(localStorage.getItem('pinnacle-gh') || '{}'); } catch (e) { return {}; } }
  function ghToken() { return localStorage.getItem('pinnacle-gh-token') || sessionStorage.getItem('pinnacle-gh-token') || ''; }
  function gh(path, opt) {
    var c = ghCfg(); opt = opt || {};
    return fetch('https://api.github.com' + path, {
      method: opt.method || 'GET',
      headers: { 'Accept': 'application/vnd.github+json', 'Authorization': 'Bearer ' + ghToken(), 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
      body: opt.body ? JSON.stringify(opt.body) : undefined
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || r.status); e.status = r.status; throw e; } return j; }); });
  }
  function toB64(q) {
    if (q.kind === 'text') return Promise.resolve(btoa(unescape(encodeURIComponent(q.data))));
    return new Promise(function (res, rej) { var f = new FileReader(); f.onload = function () { res(String(f.result).split(',')[1]); }; f.onerror = rej; f.readAsDataURL(q.data); });
  }
  function putFile(q, b64) {
    var c = ghCfg(), url = '/repos/' + c.owner + '/' + c.repo + '/contents/' + q.path.split('/').map(encodeURIComponent).join('/');
    function attempt() {
      return gh(url + '?ref=' + encodeURIComponent(c.branch || 'main')).then(function (j) { return j.sha; }, function (e) { if (e.status === 404) return null; throw e; })
        .then(function (sha) { return gh(url, { method: 'PUT', body: { message: 'Admin panel: update ' + q.path, content: b64, branch: c.branch || 'main', sha: sha || undefined } }); });
    }
    return attempt().catch(function (e) { if (e.status === 409 || e.status === 422) return attempt(); throw e; });
  }
  function explain(e) {
    if (e.status === 401) return 'The GitHub token was not accepted.';
    if (e.status === 403) return 'The token does not have permission to write to this repository (it needs Contents: Read and write).';
    if (e.status === 404) return 'Repository, branch or token access not found. Check Settings.';
    return e.message || 'Unknown error';
  }
  /* ---------------- where to publish ---------------- */
  function mode() {
    if (A.server.on) return 'server';
    var c = ghCfg(); if (c.owner && c.repo && ghToken()) return 'github';
    return 'manual';
  }
  function refreshMode() {
    var m = mode(), el = $('#pubMode');
    el.textContent = { server: 'Publishing to: your server', github: 'Publishing to: GitHub (temporary)', manual: 'No live connection: use the update package' }[m];
    el.className = 'st-pill ' + (m === 'manual' ? 'demo' : 'live');
    $('#pubAll').style.display = m === 'manual' ? 'none' : '';
  }
  function serverSave(q) {
    if (q.kind === 'text') return A.post('api/save.php', { path: q.path, content: q.data });
    var fd = new FormData(); fd.append('path', q.path); fd.append('file', q.data, q.path.split('/').pop());
    return fetch('api/upload.php', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF': A.server.csrf }, body: fd })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.ok === false) throw new Error(j.error || ('Error ' + r.status)); return j; }); });
  }
  $('#pubAll').addEventListener('click', function () {
    var msg = $('#pubMsg'), log = $('#pubLog'), m = mode(), keys = Object.keys(queue);
    if (!keys.length) { A.say(msg, 'bad', 'Nothing to publish.'); return; }
    log.style.display = 'block'; log.textContent = ''; A.say(msg, '', 'Publishing...');
    var btn = $('#pubAll'); btn.disabled = true;
    var i = 0, failed = 0;
    (function next() {
      if (i >= keys.length) {
        btn.disabled = false;
        if (!failed) {
          localStorage.removeItem('pinnacle-content-draft'); localStorage.removeItem('pinnacle-site-draft'); sessionStorage.removeItem('pinnacle-preview');
          A.say(msg, 'ok', m === 'server' ? 'Published. Your website is updated now.' : 'Published. The live website updates in about a minute.');
        } else A.say(msg, 'bad', failed + ' file(s) failed. They stay in the list so you can try again.');
        return;
      }
      var q = queue[keys[i++]];
      log.textContent += 'Uploading ' + q.path + ' ... ';
      var job = m === 'server' ? serverSave(q) : toB64(q).then(function (b) { return putFile(q, b); });
      job.then(function () { log.textContent += 'done\n'; dequeue(q.path); })
        .catch(function (e) { failed++; log.textContent += 'FAILED: ' + (m === 'server' ? e.message : explain(e)) + '\n'; }).then(next);
    })();
  });

  /* ---------------- update package (.zip) for any host ---------------- */
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, now = new Date();
    var dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    files.forEach(function (f) {
      var nm = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true);
      h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, nm, f.data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true);
      c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, nm.length, true);
      c.setUint32(42, offset, true);
      central.push(c.buffer, nm); offset += 30 + nm.length + size;
    });
    var cd = central.reduce(function (s, b) { return s + b.byteLength; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cd, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [e.buffer]), { type: 'application/zip' });
  }
  $('#pubZip').addEventListener('click', function () {
    var keys = Object.keys(queue), msg = $('#pubMsg'), enc = new TextEncoder();
    if (!keys.length) { A.say(msg, 'bad', 'Nothing to package yet.'); return; }
    Promise.all(keys.map(function (k) {
      var q = queue[k];
      return (q.kind === 'text' ? Promise.resolve(enc.encode(q.data)) : q.data.arrayBuffer().then(function (b) { return new Uint8Array(b); })).then(function (d) { return { name: q.path, data: d }; });
    })).then(function (files) {
      files.push({ name: 'READ-ME.txt', data: enc.encode('Pinnacle update package\r\n\r\nUpload the files in this zip to your website, keeping the same folders (for example data/content.json goes in the data folder). Replace files when asked.\r\n') });
      var d = new Date(), stamp = d.toISOString().slice(0, 16).replace(/[-:T]/g, '');
      var a = document.createElement('a'); a.href = URL.createObjectURL(zipStore(files)); a.download = 'pinnacle-update-' + stamp + '.zip'; document.body.appendChild(a); a.click(); a.remove();
      A.say(msg, 'ok', 'Package downloaded. Unzip it and upload the files to your hosting, keeping the folders.');
    });
  });

  /* ---------------- server check ---------------- */
  function serverCheck() {
    var el = $('#srvStatus'), rep = $('#srvReport');
    fetch('api/ping.php', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      .then(function (j) {
        if (!j || j.ok !== true) { el.textContent = 'Not detected (normal on GitHub Pages)'; el.className = 'st-pill demo'; rep.style.display = 'none'; return; }
        var c = j.checks || {}, yn = function (v) { return v ? 'yes' : 'NO'; };
        el.textContent = 'Connected'; el.className = 'st-pill live'; rep.style.display = 'block';
        rep.textContent = 'PHP version: ' + j.php + '\nSecure connection (https): ' + yn(location.protocol === 'https:') + '\nCan save settings (api/data): ' + yn(c.dataFolderWritable) +
          '\nCan save page edits (data): ' + yn(c.siteDataWritable) + '\nCan upload pictures (assets): ' + yn(c.assetsWritable) + '\nFile type check (fileinfo): ' + yn(c.fileinfo) +
          '\nEmail sending (mail): ' + yn(c.mail) + '\nUpload limit: ' + c.uploadLimit + '  Post limit: ' + c.postLimit;
      });
  }
  $('#srvCheck').addEventListener('click', serverCheck);

  /* ---------------- inbox (server mode) ---------------- */
  function loadInbox() {
    if (!A.server.on) return;
    $('#inboxBox').style.display = 'block'; $('#fsNote').style.display = 'none';
    fetch('api/messages.php', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      var box = $('#inbox'), list = j.messages || [];
      $('#inboxBox h3').textContent = 'Inbox (' + list.length + ')';
      if (!list.length) { box.innerHTML = '<p class="chart-empty">No messages yet. Messages sent from the contact form appear here and are also emailed to you.</p>'; return; }
      box.innerHTML = list.map(function (m) {
        return '<div class="msg' + (m.read ? '' : ' unread') + '"><div class="msg-h"><strong>' + esc(m.subject) + '</strong><small>' + esc(new Date(m.time).toLocaleString()) + '</small></div>' +
          '<div class="msg-m">' + esc(m.name) + ' &middot; <a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a>' + (m.phone ? ' &middot; ' + esc(m.phone) : '') + (m.topic ? ' &middot; ' + esc(m.topic) : '') + '</div>' +
          '<p class="msg-b">' + esc(m.message).replace(/\n/g, '<br/>') + '</p><div class="msg-a"><a class="btn btn-outline" href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent('Re: ' + m.subject) + '">Reply</a>' +
          (m.read ? '' : '<button type="button" class="btn btn-outline" data-act="read" data-id="' + esc(m.id) + '">Mark read</button>') + '<button type="button" class="btn btn-outline" data-act="delete" data-id="' + esc(m.id) + '">Delete</button></div></div>';
      }).join('');
    }).catch(function () {});
  }
  $('#inbox').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'delete' && !confirm('Delete this message?')) return;
    A.post('api/messages.php', { action: b.dataset.act, id: b.dataset.id }).then(loadInbox).catch(function (err) { alert(err.message); });
  });
  $$('.adm-side .tab[data-tab="enquiries"]').forEach(function (t) { t.addEventListener('click', loadInbox); });

  /* ---------------- settings ---------------- */
  function loadSettings() {
    var c = ghCfg(), m = A.getModel();
    $('#ghOwner').value = c.owner || ''; $('#ghRepo').value = c.repo || ''; $('#ghBranch').value = c.branch || 'main';
    $('#ghToken').value = ghToken(); $('#gcToken').value = localStorage.getItem('pinnacle-gc-token') || sessionStorage.getItem('pinnacle-gc-token') || '';
    $('#gcCode').value = (m.analytics && m.analytics.code) || '';
    $('#ghRemember').checked = !!(localStorage.getItem('pinnacle-gh-token') || localStorage.getItem('pinnacle-gc-token'));
  }
  $('#setSave').addEventListener('click', function () {
    var remember = $('#ghRemember').checked, store = remember ? localStorage : sessionStorage, other = remember ? sessionStorage : localStorage;
    localStorage.setItem('pinnacle-gh', JSON.stringify({ owner: $('#ghOwner').value.trim(), repo: $('#ghRepo').value.trim(), branch: $('#ghBranch').value.trim() || 'main' }));
    ['gh', 'gc'].forEach(function (k) {
      var v = $(k === 'gh' ? '#ghToken' : '#gcToken').value.trim(); other.removeItem('pinnacle-' + k + '-token');
      if (v) store.setItem('pinnacle-' + k + '-token', v); else store.removeItem('pinnacle-' + k + '-token');
    });
    var m = A.getModel(), code = $('#gcCode').value.trim().toLowerCase();
    if (code && !/^[a-z0-9-]+$/.test(code)) { A.say($('#setMsg'), 'bad', 'The GoatCounter code can only contain letters, numbers and dashes.'); return; }
    if (code !== ((m.analytics && m.analytics.code) || '')) {
      m.analytics = { code: code };
      localStorage.setItem('pinnacle-site-draft', JSON.stringify(A.readForm()));
      enqueue('data/site.json', 'text', JSON.stringify(A.readForm(), null, 2) + '\n', 'Site settings (statistics code)');
    }
    if (code) $('#stOpen').href = 'https://' + code + '.goatcounter.com/';
    refreshMode(); A.say($('#setMsg'), 'ok', 'Settings saved on this browser.' + (code ? ' Publish the queued site settings so visitor tracking starts.' : ''));
  });
  $('#ghTest').addEventListener('click', function () {
    $('#setSave').click(); var c = ghCfg(), out = $('#setMsg');
    if (!c.owner || !c.repo) { A.say(out, 'bad', 'Enter the GitHub username and repository name first.'); return; }
    A.say(out, '', 'Testing...');
    gh('/repos/' + c.owner + '/' + c.repo).then(function (j) {
      A.say(out, j.permissions && j.permissions.push ? 'ok' : 'bad', j.permissions && j.permissions.push ? 'Connected to ' + j.full_name + '. Publishing is allowed.' : 'Connected to ' + j.full_name + ' but this token cannot write. Give it Contents: Read and write.');
    }).catch(function (e) { A.say(out, 'bad', explain(e)); });
  });

  /* ---------------- edit pages ---------------- */
  var pageCache = {};
  function fetchPage(p) {
    if (pageCache[p]) return Promise.resolve(pageCache[p]);
    return fetch(p + '.html', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) { return (pageCache[p] = new DOMParser().parseFromString(t, 'text/html')); });
  }
  function typeName(el) { return { H1: 'Page title', H2: 'Heading', H3: 'Subheading', H4: 'Subheading', LI: 'List item', FIGCAPTION: 'Caption', BLOCKQUOTE: 'Quote' }[el.tagName] || 'Paragraph'; }
  function sectionLabel(el) {
    var s = el.closest('section, .team-featured, .cta-band, header');
    if (!s) return 'Page';
    var h = s.querySelector('h1, h2, h3'); var t = h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    return t ? t.slice(0, 54) : (s.className || 'Section').split(' ')[0];
  }
  function persistContent() {
    localStorage.setItem('pinnacle-content-draft', JSON.stringify(contentMap));
    enqueue('data/content.json', 'text', JSON.stringify(contentMap, null, 2) + '\n', 'Page text edits');
  }
  function loadPage() {
    var p = $('#pgSelect').value, box = $('#pgList'); box.innerHTML = '<p class="chart-empty">Loading...</p>';
    fetchPage(p).then(function (doc) {
      var last = '', html = '', q = $('#pgSearch').value.trim().toLowerCase();
      doc.querySelectorAll('[data-ek]').forEach(function (el) {
        var key = el.dataset.ek, orig = window.PinnacleContent.toMarkup(el).replace(/[ \t]+\n/g, '\n').trim();
        var val = contentMap[key] != null ? contentMap[key] : orig;
        if (q && (val + ' ' + orig).toLowerCase().indexOf(q) < 0) return;
        var sec = sectionLabel(el);
        if (sec !== last) { html += '<h4 class="pg-sec">' + esc(sec) + '</h4>'; last = sec; }
        var rows = Math.min(7, Math.max(1, Math.ceil(val.length / 72) + (val.split('\n').length - 1)));
        html += '<div class="pg-field' + (contentMap[key] != null && contentMap[key] !== orig ? ' changed' : '') + '"><label>' + typeName(el) + '</label><textarea data-key="' + esc(key) + '" data-orig="' + esc(orig) + '" rows="' + rows + '">' + esc(val) + '</textarea><button type="button" class="pg-reset" data-reset="' + esc(key) + '">Reset</button></div>';
      });
      box.innerHTML = html || '<p class="chart-empty">No editable text found.</p>';
    });
  }
  $('#pgList').addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset.key) return;
    var key = t.dataset.key, orig = t.dataset.orig;
    if (t.value === orig && remoteContent[key] == null) delete contentMap[key]; else contentMap[key] = t.value;
    t.closest('.pg-field').classList.toggle('changed', t.value !== orig); persistContent();
  });
  $('#pgList').addEventListener('click', function (e) {
    var r = e.target.closest('[data-reset]'); if (!r) return;
    var ta = r.parentNode.querySelector('textarea'); ta.value = ta.dataset.orig; ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#pgSelect').addEventListener('change', loadPage);
  $('#pgSearch').addEventListener('input', loadPage);
  $('#pgPreview').addEventListener('click', function () { window.open($('#pgSelect').value + '.html?preview=1', '_blank'); });

  /* ---------------- image / video helpers ---------------- */
  function convertImage(file, path, curW, curH) {
    var ext = (path.split('.').pop() || 'webp').toLowerCase();
    var type = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }[ext] || 'image/webp';
    var maxSide = Math.min(2000, Math.max(1000, Math.max(curW || 0, curH || 0) || 1600));
    return createImageBitmap(file).then(function (bmp) {
      var s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s);
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d');
      if (type === 'image/jpeg') { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
      cx.drawImage(bmp, 0, 0, w, h);
      return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error('Could not convert this picture')); }, type, 0.84); });
    });
  }
  function posterFrom(file) {
    return new Promise(function (res, rej) {
      var v = document.createElement('video'), u = URL.createObjectURL(file);
      v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = u;
      v.addEventListener('error', function () { URL.revokeObjectURL(u); rej(new Error('Could not read this video')); });
      v.addEventListener('loadeddata', function () { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); });
      v.addEventListener('seeked', function () {
        var s = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement('canvas');
        cv.width = Math.round(v.videoWidth * s); cv.height = Math.round(v.videoHeight * s);
        cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
        cv.toBlob(function (b) { res(b); }, 'image/jpeg', 0.8);
      }, { once: true });
    });
  }
  function isVideo(f) { return f.type === 'video/mp4' || /\.mp4$/i.test(f.name); }

  /* ---------------- media library ---------------- */
  function scanMedia() {
    media = {};
    var grid = $('#mdGrid'); grid.innerHTML = '<p class="chart-empty">Loading...</p>';
    function add(path, type, page, extra) {
      if (!path || /^(data:|https?:|\/\/)/.test(path)) return;
      var e = media[path] || (media[path] = { path: path, type: type, pages: {}, poster: null });
      e.pages[PAGES[page] || page] = 1; if (extra && extra.poster) e.poster = extra.poster;
    }
    return Promise.all(Object.keys(PAGES).map(function (p) { return fetchPage(p).then(function (doc) {
      doc.querySelectorAll('img[src]').forEach(function (i) { if (!i.closest('.lightbox')) add(i.getAttribute('src'), 'image', p); });
      doc.querySelectorAll('video').forEach(function (v) { var s = v.querySelector('source'); if (s) add(s.getAttribute('src'), 'video', p, { poster: v.getAttribute('poster') }); if (v.getAttribute('poster')) add(v.getAttribute('poster'), 'image', p); });
    }); })).then(function () {
      add('assets/images/hero/hero-coffee-picking-bg.webp', 'image', 'index');
      return getJson('data/gallery.json', []);
    }).then(function (g) {
      g.forEach(function (it) { add(it.src, it.type === 'video' ? 'video' : 'image', 'services', { poster: it.poster }); });
      renderMedia();
    });
  }
  function renderMedia() {
    var q = $('#mdSearch').value.trim().toLowerCase(), grid = $('#mdGrid'), html = '';
    Object.keys(media).sort().forEach(function (k) {
      var e = media[k], pg = Object.keys(e.pages).join(', ');
      if (q && (k + ' ' + pg).toLowerCase().indexOf(q) < 0) return;
      var queued = queue[k], src = queued && queued.url ? queued.url : k;
      var th = e.type === 'video' ? '<video src="' + src + '" muted preload="metadata" ' + (e.poster ? 'poster="' + e.poster + '"' : '') + '></video>' : '<img src="' + src + '" alt="" loading="lazy"/>';
      html += '<div class="md-card' + (queued ? ' queued' : '') + '"><div class="md-th">' + th + (queued ? '<span class="md-q">Ready to publish</span>' : '') + '</div><div class="md-info"><strong title="' + esc(k) + '">' + esc(k.split('/').pop()) + '</strong><small>' + esc(pg) + '</small><button type="button" class="btn btn-outline" data-rep="' + esc(k) + '">Replace</button></div></div>';
    });
    grid.innerHTML = html || '<p class="chart-empty">Nothing found.</p>';
  }
  var picker = document.createElement('input'); picker.type = 'file'; picker.style.display = 'none'; document.body.appendChild(picker);
  var target = null;
  $('#mdGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-rep]'); if (!b) return;
    target = media[b.dataset.rep]; picker.accept = target.type === 'video' ? 'video/mp4' : 'image/*'; picker.value = ''; picker.click();
  });
  picker.addEventListener('change', function () {
    var f = picker.files[0]; if (!f || !target) return; var e = target;
    var card = $('#mdGrid').querySelector('[data-rep="' + e.path.replace(/"/g, '\\"') + '"]');
    if (e.type === 'video') {
      if (!isVideo(f)) { alert('Please choose an MP4 video.'); return; }
      if (f.size > MAX_VIDEO) { alert('This video is ' + kb(f.size) + '. Please compress it under 25 MB.'); return; }
      enqueue(e.path, 'blob', f, 'Replace video: ' + e.path.split('/').pop());
      if (e.poster) posterFrom(f).then(function (b) { enqueue(e.poster, 'blob', b, 'New video thumbnail'); }).catch(function () {});
      renderMedia(); return;
    }
    var probe = new Image(); probe.onload = function () {
      convertImage(f, e.path, probe.naturalWidth, probe.naturalHeight).then(function (b) { enqueue(e.path, 'blob', b, 'Replace picture: ' + e.path.split('/').pop()); renderMedia(); })
        .catch(function (err) { alert(err.message); });
    };
    probe.onerror = function () { convertImage(f, e.path, 1600, 1600).then(function (b) { enqueue(e.path, 'blob', b, 'Replace picture: ' + e.path.split('/').pop()); renderMedia(); }).catch(function (err) { alert(err.message); }); };
    probe.src = e.path; void card;
  });
  $('#mdSearch').addEventListener('input', renderMedia);
  $('#mdScan').addEventListener('click', function () { Object.keys(pageCache).forEach(function (k) { delete pageCache[k]; }); scanMedia(); });

  /* ---------------- gallery manager ---------------- */
  var CATS = { coffee: 'Coffee', nursery: 'Nurseries', field: 'Crops and livestock', people: 'Training and events' };
  function renderGallery() {
    var box = $('#gList');
    if (!gallery.length) { box.innerHTML = '<p class="chart-empty">No extra items yet.</p>'; return; }
    box.innerHTML = gallery.map(function (g, i) {
      var q = queue[g.src], src = q && q.url ? q.url : g.src, pq = g.poster && queue[g.poster] ? queue[g.poster].url : g.poster;
      var th = g.type === 'video' ? '<video src="' + src + '" muted preload="metadata" poster="' + (pq || '') + '"></video>' : '<img src="' + src + '" alt=""/>';
      return '<div class="md-card' + (q ? ' queued' : '') + '"><div class="md-th">' + th + (q ? '<span class="md-q">Ready to publish</span>' : '') + '</div><div class="md-info"><strong>' + esc(g.caption || 'Untitled') + '</strong><small>' + esc(g.tag || '') + '</small><button type="button" class="btn btn-outline" data-grm="' + i + '">Remove</button></div></div>';
    }).join('');
  }
  function saveGallery() { enqueue('data/gallery.json', 'text', JSON.stringify(gallery, null, 2) + '\n', 'Gallery list'); }
  $('#gAdd').addEventListener('click', function () {
    var f = $('#gFile').files[0], cap = $('#gCap').value.trim(), cat = $('#gCat').value, msg = $('#gMsg');
    if (!f) { A.say(msg, 'bad', 'Choose a picture or video first.'); return; }
    if (!cap) { A.say(msg, 'bad', 'Add a short caption.'); return; }
    var id = slug(cap) + '-' + Date.now().toString(36);
    A.say(msg, '', 'Preparing...');
    if (isVideo(f)) {
      if (f.size > MAX_VIDEO) { A.say(msg, 'bad', 'This video is ' + kb(f.size) + '. Please compress it under 25 MB.'); return; }
      var vp = 'assets/video/uploads/' + id + '.mp4', pp = 'assets/video/uploads/' + id + '-poster.jpg';
      posterFrom(f).then(function (pb) {
        enqueue(vp, 'blob', f, 'Gallery video: ' + cap); enqueue(pp, 'blob', pb, 'Gallery video thumbnail');
        gallery.unshift({ type: 'video', src: vp, poster: pp, caption: cap, tag: CATS[cat], cat: cat }); saveGallery(); renderGallery();
        A.say(msg, 'ok', 'Added. Press Publish to put it on the website.'); $('#gFile').value = ''; $('#gCap').value = '';
      }).catch(function (e) { A.say(msg, 'bad', e.message); });
    } else if (/^image\//.test(f.type)) {
      var ip = 'assets/images/uploads/' + id + '.webp';
      convertImage(f, ip, 1600, 1600).then(function (b) {
        enqueue(ip, 'blob', b, 'Gallery picture: ' + cap);
        gallery.unshift({ type: 'image', src: ip, caption: cap, tag: CATS[cat], cat: cat }); saveGallery(); renderGallery();
        A.say(msg, 'ok', 'Added. Press Publish to put it on the website.'); $('#gFile').value = ''; $('#gCap').value = '';
      }).catch(function (e) { A.say(msg, 'bad', e.message); });
    } else A.say(msg, 'bad', 'Please choose a picture or an MP4 video.');
  });
  $('#gList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-grm]'); if (!b) return;
    var g = gallery.splice(parseInt(b.dataset.grm, 10), 1)[0];
    if (queue[g.src]) dequeue(g.src); if (g.poster && queue[g.poster]) dequeue(g.poster);
    saveGallery(); renderGallery();
  });

  /* ---------------- hook: queue site.json from the contact tab ---------------- */
  var acts = $('#p-content .adm-actions');
  if (acts) {
    var qb = document.createElement('button'); qb.type = 'button'; qb.className = 'btn btn-green'; qb.textContent = 'Add to Publish list';
    qb.addEventListener('click', function () {
      var m = A.readForm(); localStorage.setItem('pinnacle-site-draft', JSON.stringify(m));
      enqueue('data/site.json', 'text', JSON.stringify(m, null, 2) + '\n', 'Contact details and announcement leaf');
      A.say($('#contentMsg'), 'ok', 'Added. Open Publish to put it on the website.');
    });
    acts.insertBefore(qb, acts.children[1]);
  }

  /* ---------------- start ---------------- */
  document.addEventListener('admin-enter', function () {
    var drafts = null; try { drafts = JSON.parse(localStorage.getItem('pinnacle-content-draft') || 'null'); } catch (e) {}
    Promise.all([getJson('data/content.json', {}), getJson('data/gallery.json', [])]).then(function (r) {
      remoteContent = r[0] || {}; remoteGallery = Array.isArray(r[1]) ? r[1] : []; gallery = remoteGallery.slice();
      contentMap = Object.assign({}, remoteContent, drafts || {});
      if (drafts && Object.keys(drafts).length) enqueue('data/content.json', 'text', JSON.stringify(contentMap, null, 2) + '\n', 'Page text edits');
      renderGallery(); renderQueue(); loadSettings(); loadPage(); refreshMode(); serverCheck(); loadInbox();
    });
  });
  $$('.adm-side .tab[data-tab="media"]').forEach(function (t) { t.addEventListener('click', function () { if (!Object.keys(media).length) scanMedia(); }); });
  renderQueue();
})();
