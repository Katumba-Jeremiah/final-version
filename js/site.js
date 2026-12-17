/* Pinnacle site layer: editable content (data/site.json), live contact form,
   gallery filter + lightbox, auto-playing clips, services sub-navigation. */
(function () {
  'use strict';

  var DEFAULTS = {
    phone: '+256 780 692 311',
    whatsapp: '+256 758 539 758',
    email: 'pinnacleagribusiness@gmail.com',
    addressHQ: 'Bbuto, Namanve, Kampala, Uganda',
    addressJuba: 'Gudele 1, Juba, South Sudan',
    hours: '7 days a week, 8:00 AM to 6:00 PM',
    instagramHandle: 'pinnacle_agrib_co_ltd',
    instagramUrl: 'https://www.instagram.com/pinnacle_agrib_co_ltd/',
    xHandle: '@pinnacle_agrib_co_ltd',
    xUrl: 'https://x.com/pinnacle_agrib_co_ltd',
    facebookName: 'Pinnacle Agri-Business Co. Ltd',
    facebookUrl: 'https://www.facebook.com/search/top?q=Pinnacle%20Agri-Business%20Co.%20Ltd',
    formEndpoint: 'https://formsubmit.co/ajax/pinnacleagribusiness@gmail.com',
    analytics: { code: '' },
    web3formsKey: '',
    banner: { enabled: false, text: '', link: '', linkLabel: '' }
  };
  var cfg = JSON.parse(JSON.stringify(DEFAULTS));
  window.PINNACLE_SITE = cfg;
  window.PINNACLE_SERVER = false;
  window.PINNACLE_SERVER_READY = fetch('api/ping.php', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { window.PINNACLE_SERVER = !!(j && j.ok === true); return window.PINNACLE_SERVER; }).catch(function () { return false; });
  var readyResolve; window.PINNACLE_READY = new Promise(function (r) { readyResolve = r; });

  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }
  function linkFor(kind, v) {
    if (kind === 'tel') return 'tel:+' + digits(v);
    if (kind === 'wa') return 'https://wa.me/' + digits(v);
    if (kind === 'mail') return 'mailto:' + v;
    return v;
  }

  function bind() {
    document.querySelectorAll('[data-site]').forEach(function (el) {
      var v = cfg[el.dataset.site];
      if (typeof v === 'string' && v) el.textContent = v;
    });
    document.querySelectorAll('[data-link]').forEach(function (el) {
      var v = cfg[el.dataset.link];
      if (typeof v === 'string' && v) el.setAttribute('href', linkFor(el.dataset.kind, v));
    });
    var map = document.querySelector('[data-map]');
    if (map && cfg.addressHQ) {
      map.src = 'https://www.google.com/maps?q=' + encodeURIComponent(cfg.addressHQ) + '&output=embed';
    }
    document.querySelectorAll('[data-map-link]').forEach(function (a) {
      a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(cfg.addressHQ);
    });
    Leaf.update(cfg.banner);
  }

  /* ---------- Announcement leaf: floats across the screen ---------- */
  var Leaf = (function () {
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var root, pill, timer, flights = 0, last = '', side = 0, off = false;
    try { off = sessionStorage.getItem('pinnacle-leaf-off') === '1'; } catch (e) {}
    var MAX_FLIGHTS = 2, GAP = 28000;

    function fit(txt) {
      var box = txt.parentNode, size = parseFloat(getComputedStyle(txt).fontSize) || 22, g = 0;
      while ((txt.scrollHeight > box.clientHeight + 1 || txt.scrollWidth > box.clientWidth + 1) && size > 11 && g++ < 30) {
        size -= 1; txt.style.fontSize = size + 'px';
      }
    }
    function build(b) {
      var kind = side % 2 ? 'b' : 'a';  /* a: stem right, flies right to left. b: stem left, flies left to right */
      var el = document.createElement(b.link ? 'a' : 'div');
      el.className = 'leaf-fly leaf-' + kind;
      el.setAttribute('role', 'note');
      el.setAttribute('aria-label', 'Announcement: ' + b.text);
      if (b.link) { el.href = b.link; }
      el.innerHTML = '<span class="leaf-bob"><img class="leaf-img" src="assets/images/leaf/leaf-' + kind + '.webp" alt="" draggable="false"/>' +
        '<span class="leaf-txt"><span class="leaf-t"></span>' + (b.link ? '<span class="leaf-go"></span>' : '') + '</span></span>';
      el.querySelector('.leaf-t').textContent = b.text;
      if (b.link) el.querySelector('.leaf-go').textContent = (b.linkLabel || 'Learn more') + ' \u2192';
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'leaf-x'; x.setAttribute('aria-label', 'Dismiss announcement'); x.innerHTML = '&times;';
      x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); dismiss(); });
      el.appendChild(x);
      return el;
    }
    function dismiss() {
      off = true; try { sessionStorage.setItem('pinnacle-leaf-off', '1'); } catch (e) {}
      clearTimeout(timer); if (root) root.remove(); if (pill) pill.remove(); root = pill = null;
    }
    function flyOnce(b) {
      if (root) root.remove();
      var el = root = build(b);
      el.style.top = (16 + Math.random() * 38).toFixed(1) + '%';
      el.classList.add(side % 2 ? 'ltr' : 'rtl');
      document.body.appendChild(el);
      var tt = el.querySelector('.leaf-t'); fit(tt);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { tt.style.fontSize = ''; fit(tt); });
      el.addEventListener('animationend', function (e) {
        if (e.target !== el) return;
        el.remove(); if (root === el) root = null; side++;
        flights++;
        if (flights >= MAX_FLIGHTS) showPill(b); else timer = setTimeout(function () { flyOnce(b); }, GAP);
      });
      if (pill) pill.style.display = 'none';
    }
    function showPill(b) {
      if (pill) pill.remove();
      pill = document.createElement('button');
      pill.type = 'button'; pill.className = 'leaf-pill';
      pill.innerHTML = '<img src="assets/images/leaf/leaf-a.webp" alt="" aria-hidden="true"/><span>News</span>';
      pill.setAttribute('aria-label', 'Show announcement');
      pill.addEventListener('click', function () { flights = 0; pill.style.display = 'none'; flyOnce(b); });
      document.body.appendChild(pill);
    }
    function showStatic(b) {
      if (root) root.remove();
      var el = root = build(b); el.classList.add('static');
      document.body.appendChild(el); fit(el.querySelector('.leaf-t'));
    }
    function update(b) {
      var key = JSON.stringify(b || {});
      if (key === last) return; last = key;
      clearTimeout(timer); if (root) root.remove(); if (pill) pill.remove(); root = pill = null; flights = 0;
      if (!b || !b.enabled || !b.text || off) return;
      if (reduce) { showStatic(b); return; }
      timer = setTimeout(function () { flyOnce(b); }, 2500);
    }
    return { update: update };
  })();

  /* ---------- Editable page text (data/content.json) and extra gallery items (data/gallery.json) ---------- */
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  /* mini markup: *emphasis*  **strong**  and line breaks */
  function toHtml(t) {
    return esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\r?\n/g, '<br/>');
  }
  function toMarkup(el) {
    var out = '';
    el.childNodes.forEach(function (n) {
      if (n.nodeType === 3) out += n.nodeValue;
      else if (n.nodeName === 'BR') out += '\n';
      else if (n.nodeName === 'EM' || n.nodeName === 'I') out += '*' + toMarkup(n) + '*';
      else if (n.nodeName === 'STRONG' || n.nodeName === 'B') out += '**' + toMarkup(n) + '**';
      else out += n.textContent;
    });
    return out;
  }
  window.PinnacleContent = { toHtml: toHtml, toMarkup: toMarkup };

  function applyContent(map) {
    if (!map) return;
    document.querySelectorAll('[data-ek]').forEach(function (el) {
      var v = map[el.dataset.ek];
      if (typeof v === 'string' && v.length) el.innerHTML = toHtml(v);
    });
  }
  function applyGallery(list) {
    var wrap = document.querySelector('.gal-wrap');
    if (!wrap || !Array.isArray(list) || !list.length) return;
    list.slice().reverse().forEach(function (g) {
      if (!g || !g.src || wrap.querySelector('[data-extra="' + g.src + '"]')) return;
      var fig = document.createElement('figure');
      fig.className = 'gal-item is-visible'; fig.dataset.cat = g.cat || 'coffee'; fig.dataset.extra = g.src;
      var media;
      if (g.type === 'video') {
        fig.style.cursor = 'default';
        media = document.createElement('video');
        media.muted = true; media.loop = true; media.playsInline = true; media.preload = 'metadata'; media.setAttribute('data-clip', '1');
        if (g.poster) media.poster = g.poster;
        var src = document.createElement('source'); src.src = g.src; src.type = 'video/mp4'; media.appendChild(src);
      } else {
        media = document.createElement('img'); media.src = g.src; media.alt = g.caption || ''; media.loading = 'lazy';
      }
      fig.appendChild(media);
      var cap = document.createElement('figcaption'); cap.textContent = g.caption || '';
      var sm = document.createElement('small'); sm.textContent = g.tag || ''; cap.appendChild(sm); fig.appendChild(cap);
      wrap.insertBefore(fig, wrap.firstChild);
    });
    if (window.PinnacleGalleryRefresh) window.PinnacleGalleryRefresh();
  }

  function merge(target, src) {
    Object.keys(src || {}).forEach(function (k) {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) {
        target[k] = merge(target[k] || {}, src[k]);
      } else if (src[k] !== '' && src[k] !== null && src[k] !== undefined) {
        target[k] = src[k];
      } else if (typeof src[k] === 'string') {
        target[k] = src[k];
      }
    });
    return target;
  }

  function loadConfig() {
    var q = new URLSearchParams(location.search);
    if (q.get('preview') === '1') { try { sessionStorage.setItem('pinnacle-preview', '1'); } catch (e) {} }
    if (q.get('preview') === '0') { try { sessionStorage.removeItem('pinnacle-preview'); } catch (e) {} }
    var previewing = false;
    try { previewing = sessionStorage.getItem('pinnacle-preview') === '1'; } catch (e) {}
    function getJson(u, d) { return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : d; }).catch(function () { return d; }); }
    return Promise.all([getJson('data/site.json', {}), getJson('data/content.json', {}), getJson('data/gallery.json', [])])
      .then(function (res) {
        var remote = res[0], content = res[1], gallery = res[2];
        merge(cfg, remote);
        if (previewing) {
          try {
            var draft = JSON.parse(localStorage.getItem('pinnacle-site-draft') || 'null');
            if (draft) merge(cfg, draft);
            var cd = JSON.parse(localStorage.getItem('pinnacle-content-draft') || 'null');
            if (cd) content = Object.assign({}, content, cd);
            var gd = JSON.parse(localStorage.getItem('pinnacle-gallery-draft') || 'null');
            if (Array.isArray(gd)) gallery = gd;
          } catch (e) {}
          var tag = document.createElement('div');
          tag.className = 'site-banner';
          tag.style.background = '#b9713a';
          tag.innerHTML = 'Admin preview of unsaved changes. <a href="?preview=0">Exit preview</a>';
          document.body.insertBefore(tag, document.body.firstChild);
        }
        bind();
        applyContent(content);
        applyGallery(gallery);
        return cfg;
      });
  }

  /* ---------- Contact form (real submission, no email app) ---------- */
  function initForm() {
    var form = document.getElementById('contactForm');
    if (!form) return;
    var status = form.querySelector('.form-status');
    var btn = form.querySelector('.contact-submit');

    function setStatus(kind, msg) {
      status.className = 'form-status ' + kind;
      status.textContent = msg;
    }
    function validate() {
      var ok = true;
      form.querySelectorAll('[required]').forEach(function (inp) {
        var field = inp.closest('.field');
        var valid = inp.value.trim() !== '' && (inp.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inp.value.trim()));
        if (field) field.classList.toggle('invalid', !valid);
        if (!valid) ok = false;
      });
      return ok;
    }
    form.addEventListener('input', function (e) {
      var f = e.target.closest('.field');
      if (f) f.classList.remove('invalid');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'form-status';
      if (form.querySelector('[name="_honey"]').value) return; /* bot */
      if (!validate()) { setStatus('bad', 'Please complete the highlighted fields.'); return; }

      var last = 0;
      try { last = Number(localStorage.getItem('pinnacle-last-enquiry') || 0); } catch (err) {}
      if (Date.now() - last < 45000) { setStatus('bad', 'Your last message was just sent. Please wait a moment before sending another.'); return; }

      var data = {
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        phone: form.phone.value.trim() || 'Not provided',
        interested_in: form.service.value || 'General enquiry',
        subject: form.subject.value.trim(),
        message: form.message.value.trim(),
        _subject: 'Website enquiry: ' + form.subject.value.trim(),
        _template: 'table',
        _captcha: 'false'
      };

      btn.disabled = true;
      form.classList.add('is-sending');
      var label = btn.querySelector('.lbl');
      var original = label.textContent;
      label.textContent = 'Sending';

      data._honey = form.querySelector('[name="_honey"]').value;
      var JSONH = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
      window.PINNACLE_SERVER_READY.then(function (on) {
        if (on) return fetch('api/contact.php', { method: 'POST', headers: JSONH, body: JSON.stringify(data) });
        if (cfg.web3formsKey) {
          var w = { access_key: cfg.web3formsKey, from_name: data.name, replyto: data.email, subject: data._subject, name: data.name, email: data.email, phone: data.phone, interested_in: data.interested_in, message: data.message };
          return fetch('https://api.web3forms.com/submit', { method: 'POST', headers: JSONH, body: JSON.stringify(w) });
        }
        return fetch(cfg.formEndpoint, { method: 'POST', headers: JSONH, body: JSON.stringify(data) });
      })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
        .then(function (res) {
          var success = res.ok && (res.body.success === true || res.body.success === 'true' || res.body.success === undefined);
          if (!success) throw new Error(res.body.message || 'Submission failed');
          form.reset();
          try { localStorage.setItem('pinnacle-last-enquiry', String(Date.now())); } catch (err) {}
          if (window.PinnacleTrack) window.PinnacleTrack.event('message-sent');
          setStatus('ok', 'Thank you. Your message has been sent and the Pinnacle team will reply shortly.');
        })
        .catch(function (err) {
          if (window.console) console.warn('Contact form error:', err && err.message);
          var text = 'We could not send your message right now. Please try again in a moment, or send it on WhatsApp instead.';
          if (location.protocol === 'file:') text = 'This page is open from a file on your computer, and browsers do not allow forms to send from there. Open the website from its web address and try again.';
          status.className = 'form-status bad';
          status.textContent = text + ' ';
          if (location.protocol !== 'file:') {
            var wa = document.createElement('a');
            wa.href = 'https://wa.me/' + digits(cfg.whatsapp) + '?text=' + encodeURIComponent('Hello Pinnacle, I am ' + data.name + '. ' + data.subject + '. ' + data.message);
            wa.target = '_blank'; wa.rel = 'noopener'; wa.className = 'form-wa'; wa.textContent = 'Send on WhatsApp';
            status.appendChild(wa);
          }
        })
        .then(function () {
          btn.disabled = false;
          form.classList.remove('is-sending');
          label.textContent = original;
        });
    });
  }

  /* ---------- Gallery filter + lightbox ---------- */
  function initGallery() {
    var chips = document.querySelectorAll('[data-gal-filter]');
    if (!chips.length && !document.querySelector('.gal-wrap')) return;
    var current = 'all';
    function apply() {
      document.querySelectorAll('.gal-item').forEach(function (it) { it.classList.toggle('hide', current !== 'all' && it.dataset.cat !== current); });
    }
    window.PinnacleGalleryRefresh = function () { apply(); if (window.PinnacleVideosRefresh) window.PinnacleVideosRefresh(); };
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active'); current = chip.dataset.galFilter; apply();
      });
    });
    var box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = '<button type="button" aria-label="Close">&times;</button><img alt=""/>';
    document.body.appendChild(box);
    var big = box.querySelector('img');
    function close() { box.classList.remove('open'); big.removeAttribute('src'); }
    box.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var wrap = document.querySelector('.gal-wrap');
    if (wrap) wrap.addEventListener('click', function (e) {
      var it = e.target.closest('.gal-item'); if (!it) return;
      var img = it.querySelector('img'); if (!img) return;
      big.src = img.currentSrc || img.src; big.alt = img.alt; box.classList.add('open');
    });
  }

  /* ---------- Clips play only while visible ---------- */
  function initVideos() {
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;
    var seen = new WeakSet();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { var p = en.target.play(); if (p && p.catch) p.catch(function () {}); }
        else en.target.pause();
      });
    }, { threshold: 0.35 });
    function scan() { document.querySelectorAll('video[data-clip]').forEach(function (v) { if (seen.has(v)) return; seen.add(v); v.muted = true; v.addEventListener('playing', function () { v.classList.add('playing'); }); io.observe(v); }); }
    window.PinnacleVideosRefresh = scan; scan();
  }

  /* ---------- Services sub-navigation highlight ---------- */
  function initSvcNav() {
    var links = document.querySelectorAll('.svc-nav a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { var id = a.getAttribute('href').slice(1); var s = document.getElementById(id); if (s) map[id] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          links.forEach(function (l) { l.classList.remove('on'); });
          var a = map[en.target.id]; if (a) { a.classList.add('on'); a.scrollIntoView({ inline: 'center', block: 'nearest' }); }
        }
      });
    }, { rootMargin: '-35% 0px -55% 0px' });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  }

  /* ---------- Back to top ---------- */
  function initToTop() {
    if (document.querySelector('.adm-app')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'to-top'; b.setAttribute('aria-label', 'Back to top');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    document.body.appendChild(b);
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });
    function tick() { b.classList.toggle('show', window.scrollY > 600); }
    window.addEventListener('scroll', tick, { passive: true }); tick();
  }

  /* ---------- Cross-fading image stacks ---------- */
  function initFades() {
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelectorAll('[data-fade]').forEach(function (box) {
      var slides = Array.prototype.slice.call(box.querySelectorAll('.slide'));
      if (slides.length < 2 || reduce) return;
      var every = parseInt(box.dataset.fade, 10) || 4000, delay = parseInt(box.dataset.delay, 10) || 0, i = 0, timer = null;
      function show(n) {
        slides[i].classList.remove('on'); i = n % slides.length;
        var el = slides[i]; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      }
      function start() { if (!timer) timer = setInterval(function () { show(i + 1); }, every); }
      function stop() { clearInterval(timer); timer = null; }
      setTimeout(function () {
        if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { en[0].isIntersecting ? start() : stop(); }, { threshold: 0.2 }).observe(box);
        else start();
      }, delay);
    });
  }

  /* ---------- Team cards: expand full profile ---------- */
  function initTeam() {
    document.querySelectorAll('[data-tm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var more = btn.parentNode.querySelector('.tm-more'), open = !more.classList.contains('open');
        more.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        btn.firstChild.nodeValue = open ? 'Hide full profile ' : 'Read full profile ';
      });
    });
  }

  /* ---------- Consultation tabs (auto-rotate until the visitor takes over) ---------- */
  function initTabs() {
    var root = document.querySelector('[data-tabs]'); if (!root) return;
    var btns = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]')), panels = Array.prototype.slice.call(root.querySelectorAll('.ctab-panel'));
    var cur = 0, timer = null, manual = false, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function select(n) {
      cur = (n + btns.length) % btns.length;
      btns.forEach(function (b, k) { b.setAttribute('aria-selected', k === cur ? 'true' : 'false'); b.tabIndex = k === cur ? 0 : -1; });
      panels.forEach(function (p, k) { p.classList.toggle('on', k === cur); });
    }
    function auto() { if (timer || manual || reduce) return; timer = setInterval(function () { select(cur + 1); }, 6500); }
    function stop() { clearInterval(timer); timer = null; }
    btns.forEach(function (b, k) {
      b.addEventListener('click', function () { manual = true; stop(); select(k); });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { manual = true; stop(); select(cur + 1); btns[cur].focus(); e.preventDefault(); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { manual = true; stop(); select(cur - 1); btns[cur].focus(); e.preventDefault(); }
      });
    });
    select(0);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { en[0].isIntersecting ? auto() : stop(); }, { threshold: 0.3 }).observe(root);
  }

  /* ---------- Services: story cards and collapsible gallery ---------- */
  function initWork() {
    var col = document.getElementById('galCollapse'), more = document.getElementById('galMore');
    if (!col || !more) return;
    function setOpen(o) { col.classList.toggle('open', o); more.setAttribute('aria-expanded', o ? 'true' : 'false'); more.textContent = o ? 'Show fewer photos' : 'Show all photos'; }
    more.addEventListener('click', function () { setOpen(!col.classList.contains('open')); });
    document.querySelectorAll('[data-gal-filter]').forEach(function (c) { c.addEventListener('click', function () { if (c.dataset.galFilter !== 'all') setOpen(true); }); });
    document.querySelectorAll('[data-go]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var chip = document.querySelector('[data-gal-filter="' + a.dataset.go + '"]'); if (chip) chip.click();
        setOpen(true);
        var t = document.getElementById('all-photos'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ---------- About: map follows the selected country ---------- */
  function initOps() {
    var frame = document.querySelector('[data-ops-map]'); if (!frame) return;
    var btns = document.querySelectorAll('.fp[data-q]');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
        frame.src = 'https://www.google.com/maps?q=' + encodeURIComponent(b.dataset.q) + '&z=6&output=embed';
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initOps(); initFades(); initTeam(); initTabs(); initWork(); initToTop(); initForm(); initGallery(); initVideos(); initSvcNav();
    loadConfig().then(function (c) { readyResolve(c); });
  });
})();
