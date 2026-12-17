/* Pinnacle visitor statistics: privacy-friendly, cookie-free, sent to GoatCounter.
   Set the GoatCounter site code in Admin > Settings. With no code set, nothing is sent. */
(function () {
  'use strict';
  if (/\/admin\.html$/.test(location.pathname)) return;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  if (location.protocol === 'file:' || /^(localhost|127\.|192\.168\.)/.test(location.hostname)) return;
  try { if (sessionStorage.getItem('pinnacle-preview') === '1') return; } catch (e) {}

  var base = null;
  function send(path, title, isEvent) {
    if (!base) return;
    var q = '?p=' + encodeURIComponent(path) + '&t=' + encodeURIComponent(title || '') +
      '&r=' + encodeURIComponent(document.referrer || '') + '&s=' + [screen.width, screen.height, window.devicePixelRatio || 1].join(',') +
      (isEvent ? '&e=true' : '') + '&rnd=' + Math.random().toString(36).slice(2, 8);
    try { fetch(base + q, { mode: 'no-cors', keepalive: true, credentials: 'omit' }); }
    catch (e) { (new Image()).src = base + q; }
  }

  /* visible (active) time on page, reported when the visitor leaves */
  var visible = 0, since = document.hidden ? 0 : Date.now(), sentTime = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (since) { visible += Date.now() - since; since = 0; } reportTime(); }
    else since = Date.now();
  });
  function reportTime() {
    if (sentTime) return;
    var secs = Math.round((visible + (since ? Date.now() - since : 0)) / 1000);
    if (secs < 3) return;
    secs = Math.min(900, Math.round(secs / 15) * 15 || 15);
    sentTime = true; send('engaged-time/' + secs, 'Time on site', true);
    setTimeout(function () { sentTime = false; visible = 0; since = document.hidden ? 0 : Date.now(); }, 500);
  }
  window.addEventListener('pagehide', reportTime);

  function ev(name) { send('click/' + name, name, true); }
  window.PinnacleTrack = { event: function (name) { send('event/' + name, name, true); } };

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/wa\.me|whatsapp/i.test(h)) ev('whatsapp');
    else if (/^tel:/i.test(h)) ev('phone');
    else if (/^mailto:/i.test(h)) ev('email');
    else if (/instagram\.com/i.test(h)) ev('instagram');
    else if (/x\.com|twitter\.com/i.test(h)) ev('x');
    else if (/facebook\.com/i.test(h)) ev('facebook');
    else if (a.closest('.leaf-fly')) ev('announcement');
  }, true);

  (window.PINNACLE_READY || Promise.resolve(window.PINNACLE_SITE)).then(function (cfg) {
    var code = cfg && cfg.analytics && cfg.analytics.code;
    if (!code || !/^[a-z0-9-]+$/i.test(code)) return;
    base = 'https://' + code + '.goatcounter.com/count';
    send(location.pathname.replace(/\/index\.html$/, '/') || '/', document.title, false);
  });
})();
