/* Home hero: cross-fading image shapes + swipeable, shuffling work tile. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SV = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
  var ICON_PAUSE = SV + '<path d="M8 5v14M16 5v14"/></svg>';
  var ICON_PLAY = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>';

  /* ---------- Cross-fading shapes (slots 1 and 2) ---------- */
  document.querySelectorAll('[data-fade]').forEach(function (box) {
    var slides = Array.prototype.slice.call(box.querySelectorAll('.slide'));
    if (slides.length < 2 || reduce) return;
    var every = parseInt(box.dataset.fade, 10) || 5600;
    var delay = parseInt(box.dataset.delay, 10) || 0;
    var i = 0, timer = null;
    function show(n) {
      slides[i].classList.remove('on');
      i = n % slides.length;
      var s = slides[i];
      s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
    }
    function start() { if (!timer) timer = setInterval(function () { show(i + 1); }, every); }
    function stop() { clearInterval(timer); timer = null; }
    var wait = setTimeout(function () {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { en[0].isIntersecting ? start() : stop(); }, { threshold: 0.2 }).observe(box);
      } else start();
    }, delay);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    void wait;
  });

  /* ---------- Work tile (slot 3) ---------- */
  var tile = document.querySelector('[data-tile]');
  if (!tile) return;
  var stage = tile.querySelector('.tl-stage');
  var items = Array.prototype.slice.call(stage.querySelectorAll('.tl'));
  var n = items.length, cur = 0, dx = 0, dragging = false, startX = 0, startT = 0, paused = reduce, timer = null;
  var INTERVAL = 4600;
  var capEl = tile.querySelector('.tl-cap [data-cap]'), tagEl = tile.querySelector('.tl-cap [data-tag]'), cntEl = tile.querySelector('[data-count]');
  var bar = tile.querySelector('.tl-bar span'), pauseBtn = tile.querySelector('[data-pause]');

  function pad(x) { return (x < 10 ? '0' : '') + x; }
  function layout() {
    items.forEach(function (el, i) {
      var off = (i - cur + n) % n, base;
      if (off === 0) base = 0; else if (off === 1) base = 100; else if (off === n - 1) base = -100; else base = 100;
      el.style.setProperty('--x', base + '%');
      el.classList.toggle('on', off === 0);
      el.classList.toggle('near', off === 1 || off === n - 1);
      el.style.zIndex = off === 0 ? 3 : (off === 1 || off === n - 1 ? 2 : 1);
    });
    capEl.textContent = items[cur].dataset.cap;
    tagEl.textContent = items[cur].dataset.tag;
    cntEl.textContent = pad(cur + 1) + ' / ' + pad(n);
    restartBar();
  }
  function restartBar() {
    bar.style.animation = 'none'; void bar.offsetWidth;
    if (!paused) bar.style.animation = 'tlbar ' + INTERVAL + 'ms linear forwards';
  }
  function go(d) { cur = (cur + d + n) % n; stage.style.setProperty('--dx', '0px'); layout(); schedule(); }
  function schedule() {
    clearTimeout(timer);
    if (!paused) timer = setTimeout(function () { go(1); }, INTERVAL);
  }
  function shuffle() {
    for (var i = n - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = items[i]; items[i] = items[j]; items[j] = t; }
    items.forEach(function (el) { stage.appendChild(el); });
    tile.classList.remove('shuffled'); void tile.offsetWidth; tile.classList.add('shuffled');
    cur = 0; layout(); schedule();
  }
  tile.querySelector('[data-next]').addEventListener('click', function () { go(1); });
  tile.querySelector('[data-prev]').addEventListener('click', function () { go(-1); });
  tile.querySelector('[data-shuffle]').addEventListener('click', shuffle);
  pauseBtn.addEventListener('click', function () {
    paused = !paused;
    pauseBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    pauseBtn.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    restartBar(); schedule();
  });

  /* swipe / drag */
  stage.addEventListener('pointerdown', function (e) {
    dragging = true; startX = e.clientX; startT = Date.now(); dx = 0;
    stage.classList.add('drag'); stage.setPointerCapture(e.pointerId); clearTimeout(timer);
  });
  stage.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    dx = e.clientX - startX; stage.style.setProperty('--dx', dx + 'px');
  });
  function end() {
    if (!dragging) return; dragging = false; stage.classList.remove('drag');
    var w = stage.clientWidth, fast = Date.now() - startT < 300 && Math.abs(dx) > 28;
    if (Math.abs(dx) > w * 0.2 || fast) go(dx < 0 ? 1 : -1);
    else { stage.style.setProperty('--dx', '0px'); schedule(); }
    dx = 0;
  }
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  tile.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
  });
  tile.tabIndex = 0;

  /* run only while visible */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { schedule(); restartBar(); } else { clearTimeout(timer); }
    }, { threshold: 0.2 }).observe(tile);
  }
  /* start from a random picture so every visit feels fresh */
  cur = Math.floor(Math.random() * n);
  layout(); schedule();
})();
