/* Pinnacle admin: statistics dashboard (GoatCounter API) with lightweight SVG charts. */
(function () {
  'use strict';
  var A = window.PinnacleAdmin, $ = A.$;
  var COLORS = ['#00a66a', '#05443a', '#f97316', '#0ea5e9', '#84cc16', '#8b5cf6', '#64748b'];
  var state = { demo: false, data: null };

  function tokenGet() { return localStorage.getItem('pinnacle-gc-token') || sessionStorage.getItem('pinnacle-gc-token') || ''; }
  function code() { var m = A.getModel(); return (m.analytics && m.analytics.code) || ''; }
  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function say(kind, t) { A.say($('#stMsg'), kind, t); }

  /* ---------------- charts ---------------- */
  function empty(el, msg) { el.innerHTML = '<p class="chart-empty">' + (msg || 'No data yet') + '</p>'; }

  function lineChart(el, labels, values) {
    if (!values.length || !values.some(function (v) { return v > 0; })) return empty(el);
    var W = 760, H = 240, pl = 44, pr = 14, pt = 14, pb = 28, max = Math.max.apply(null, values) || 1;
    max = Math.ceil(max * 1.1);
    var x = function (i) { return pl + (values.length === 1 ? 0 : i * (W - pl - pr) / (values.length - 1)); };
    var y = function (v) { return pt + (H - pt - pb) * (1 - v / max); };
    var pts = values.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); });
    var area = 'M' + x(0) + ',' + y(0) + ' L' + pts.join(' L') + ' L' + x(values.length - 1) + ',' + y(0) + ' Z';
    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var gv = Math.round(max * g / 4), gy = y(gv);
      grid += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy + '" y2="' + gy + '" class="gl"/><text x="' + (pl - 8) + '" y="' + (gy + 4) + '" text-anchor="end" class="ax">' + fmt(gv) + '</text>';
    }
    var step = Math.max(1, Math.ceil(values.length / 8)), xl = '';
    labels.forEach(function (l, i) { if (i % step === 0) xl += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" class="ax">' + l.slice(5) + '</text>'; });
    var dots = values.map(function (v, i) { return '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.2" class="dot"><title>' + labels[i] + ': ' + fmt(v) + '</title></circle>'; }).join('');
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Visits per day"><defs><linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#00a66a" stop-opacity=".35"/><stop offset="1" stop-color="#00a66a" stop-opacity="0"/></linearGradient></defs>' +
      grid + '<path d="' + area + '" fill="url(#ag)"/><polyline points="' + pts.join(' ') + '" class="ln"/>' + dots + xl + '</svg>';
  }

  function colChart(el, labels, values, color) {
    if (!values.some(function (v) { return v > 0; })) return empty(el);
    var W = 420, H = 220, pl = 34, pb = 26, pt = 10, max = Math.max.apply(null, values) || 1, n = values.length, bw = (W - pl - 8) / n;
    var bars = values.map(function (v, i) {
      var h = (H - pt - pb) * v / max, bx = pl + i * bw + bw * 0.12;
      return '<rect x="' + bx + '" y="' + (H - pb - h) + '" width="' + bw * 0.76 + '" height="' + h + '" rx="3" fill="' + (color || '#00a66a') + '"><title>' + labels[i] + ': ' + fmt(v) + '</title></rect>';
    }).join('');
    var xl = '';
    labels.forEach(function (l, i) { if (i % 3 === 0) xl += '<text x="' + (pl + i * bw + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" class="ax">' + l + '</text>'; });
    var yl = '<text x="' + (pl - 6) + '" y="' + (pt + 8) + '" text-anchor="end" class="ax">' + fmt(max) + '</text><line x1="' + pl + '" x2="' + (W - 8) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '" class="gl"/>';
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img">' + yl + bars + xl + '</svg>';
  }

  function hbars(el, items, color) {
    items = items.filter(function (i) { return i.count > 0; }).slice(0, 7);
    if (!items.length) return empty(el);
    var max = items[0].count || 1;
    el.innerHTML = '<div class="hb">' + items.map(function (it, k) {
      return '<div class="hb-row"><span class="hb-l" title="' + esc(it.name) + '">' + esc(it.name) + '</span><span class="hb-t"><i style="width:' + Math.max(3, it.count / max * 100) + '%;background:' + (color || COLORS[k % COLORS.length]) + '"></i></span><b>' + fmt(it.count) + '</b></div>';
    }).join('') + '</div>';
  }

  function donut(el, items) {
    items = items.filter(function (i) { return i.count > 0; });
    var total = items.reduce(function (s, i) { return s + i.count; }, 0);
    if (!total) return empty(el);
    var R = 70, C = 2 * Math.PI * R, off = 0, segs = '';
    items.forEach(function (it, k) {
      var len = it.count / total * C;
      segs += '<circle r="' + R + '" cx="90" cy="90" fill="none" stroke="' + COLORS[k % COLORS.length] + '" stroke-width="26" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 90 90)"><title>' + esc(it.name) + ': ' + fmt(it.count) + '</title></circle>';
      off += len;
    });
    var legend = items.map(function (it, k) { return '<li><i style="background:' + COLORS[k % COLORS.length] + '"></i>' + esc(it.name) + ' <b>' + Math.round(it.count / total * 100) + '%</b></li>'; }).join('');
    el.innerHTML = '<div class="dn"><svg viewBox="0 0 180 180" role="img">' + segs + '<text x="90" y="86" text-anchor="middle" class="dn-n">' + fmt(total) + '</text><text x="90" y="104" text-anchor="middle" class="ax">visits</text></svg><ul>' + legend + '</ul></div>';
  }

  /* ---------------- demo data ---------------- */
  function demo(days) {
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var out = { days: [], hours: [], pages: [], events: {}, engaged: 0, devices: [], refs: [], countries: [], visits: 0 };
    var today = new Date();
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(today.getTime() - i * 86400000), wd = d.getDay();
      var base = 38 + (days - i) * 0.55 + (wd === 0 || wd === 6 ? -10 : 8);
      var v = Math.max(5, Math.round(base + rnd() * 22));
      out.days.push({ day: iso(d), views: v }); out.visits += v;
    }
    for (var h = 0; h < 24; h++) { var peak = Math.exp(-Math.pow(h - 8, 2) / 18) + 0.8 * Math.exp(-Math.pow(h - 13, 2) / 14) + 0.3 * Math.exp(-Math.pow(h - 18, 2) / 10); out.hours.push(Math.round(peak * out.visits / 7 * (0.85 + rnd() * 0.3))); }
    var split = [['/', .34], ['services.html', .26], ['about.html', .14], ['contact.html', .14], ['team.html', .12]];
    out.pages = split.map(function (p) { return { name: p[0] === '/' ? 'Home' : p[0].replace('.html', ''), count: Math.round(out.visits * 1.6 * p[1]) }; });
    var msg = Math.round(out.visits * 0.034);
    out.events = { 'message-sent': msg, whatsapp: Math.round(out.visits * 0.09), phone: Math.round(out.visits * 0.045), email: Math.round(out.visits * 0.02), instagram: Math.round(out.visits * 0.025), x: Math.round(out.visits * 0.008), facebook: Math.round(out.visits * 0.02), announcement: Math.round(out.visits * 0.03) };
    out.engaged = Math.round(out.visits * 96);
    out.devices = [{ name: 'Android', count: Math.round(out.visits * .52) }, { name: 'Windows', count: Math.round(out.visits * .22) }, { name: 'iOS', count: Math.round(out.visits * .14) }, { name: 'macOS', count: Math.round(out.visits * .07) }, { name: 'Other', count: Math.round(out.visits * .05) }];
    out.refs = [{ name: 'Direct', count: Math.round(out.visits * .38) }, { name: 'WhatsApp', count: Math.round(out.visits * .24) }, { name: 'Google', count: Math.round(out.visits * .2) }, { name: 'Instagram', count: Math.round(out.visits * .1) }, { name: 'Facebook', count: Math.round(out.visits * .08) }];
    out.countries = [{ name: 'Uganda', count: Math.round(out.visits * .62) }, { name: 'South Sudan', count: Math.round(out.visits * .2) }, { name: 'Kenya', count: Math.round(out.visits * .07) }, { name: 'Rwanda', count: Math.round(out.visits * .04) }, { name: 'United Kingdom', count: Math.round(out.visits * .03) }];
    return out;
  }

  /* ---------------- real data ---------------- */
  function api(path) {
    return fetch('https://' + code() + '.goatcounter.com/api/v0/' + path, { headers: { 'Authorization': 'Bearer ' + tokenGet(), 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('GoatCounter answered ' + r.status); return r.json(); });
  }
  function live(days) {
    var end = new Date(), start = new Date(end.getTime() - (days - 1) * 86400000);
    var q = 'start=' + iso(start) + 'T00:00:00Z&end=' + iso(end) + 'T23:59:59Z';
    return Promise.all([
      api('stats/total?' + q), api('stats/hits?limit=100&' + q),
      api('stats/toprefs?limit=8&' + q).catch(function () { return {}; }),
      api('stats/systems?limit=8&' + q).catch(function () { return {}; }),
      api('stats/locations?limit=8&' + q).catch(function () { return {}; })
    ]).then(function (r) {
      var t = r[0], h = r[1], out = { days: [], hours: new Array(24).fill(0), pages: [], events: {}, engaged: 0, devices: [], refs: [], countries: [], visits: 0 };
      (t.stats || []).forEach(function (d) {
        out.days.push({ day: d.day, views: d.daily || 0 }); out.visits += d.daily || 0;
        (d.hourly || []).forEach(function (v, i) { out.hours[i] += v || 0; });
      });
      (h.hits || []).forEach(function (hit) {
        var p = String(hit.path || '').replace(/^\//, '');
        if (hit.event || /^(click|event|engaged-time)\//.test(p)) {
          var m;
          if ((m = p.match(/^engaged-time\/(\d+)/))) out.engaged += (parseInt(m[1], 10) || 0) * (hit.count || 0);
          else if ((m = p.match(/^(?:click|event)\/(.+)/))) out.events[m[1]] = (out.events[m[1]] || 0) + (hit.count || 0);
        } else {
          out.pages.push({ name: p === '' ? 'Home' : p.replace('.html', ''), count: hit.count || 0 });
        }
      });
      var m2 = function (x) { return ((x && x.stats) || []).map(function (s) { return { name: s.name || s.id || 'Unknown', count: s.count || 0 }; }); };
      out.refs = m2(r[2]).map(function (s) { return { name: s.name || 'Direct', count: s.count }; });
      out.devices = m2(r[3]); out.countries = m2(r[4]);
      return out;
    });
  }

  /* ---------------- render ---------------- */
  function kpi(label, value, sub, color) {
    return '<div class="kpi" style="--kc:' + color + '"><small>' + label + '</small><strong>' + value + '</strong><span>' + (sub || '') + '</span></div>';
  }
  function render(d) {
    state.data = d;
    var e = d.events, hours = d.engaged / 3600, avg = d.visits ? d.engaged / d.visits : 0;
    var actions = (e['whatsapp'] || 0) + (e['phone'] || 0) + (e['email'] || 0);
    $('#kpis').innerHTML =
      kpi('Visits', fmt(d.visits), 'in this period', '#00a66a') +
      kpi('Messages sent', fmt(e['message-sent']), d.visits ? (100 * (e['message-sent'] || 0) / d.visits).toFixed(1) + '% of visits' : '', '#05443a') +
      kpi('WhatsApp clicks', fmt(e['whatsapp']), 'chat button and links', '#25d366') +
      kpi('Call and email clicks', fmt((e['phone'] || 0) + (e['email'] || 0)), actions + ' contact actions in all', '#0ea5e9') +
      kpi('Total time on site', hours.toFixed(1) + ' h', 'estimated active time', '#f97316') +
      kpi('Average visit', Math.floor(avg / 60) + 'm ' + Math.round(avg % 60) + 's', 'active time per visit', '#8b5cf6');
    lineChart($('#chDays'), d.days.map(function (x) { return x.day; }), d.days.map(function (x) { return x.views; }));
    colChart($('#chHours'), d.hours.map(function (_, i) { return (i < 10 ? '0' : '') + i; }), d.hours, '#05443a');
    hbars($('#chPages'), d.pages.sort(function (a, b) { return b.count - a.count; }));
    var labels = { 'message-sent': 'Messages sent', whatsapp: 'WhatsApp', phone: 'Phone', email: 'Email', instagram: 'Instagram', x: 'X', facebook: 'Facebook', announcement: 'Announcement leaf' };
    hbars($('#chActions'), Object.keys(labels).map(function (k) { return { name: labels[k], count: e[k] || 0 }; }).sort(function (a, b) { return b.count - a.count; }), '#f97316');
    donut($('#chDevices'), d.devices);
    hbars($('#chRefs'), d.refs, '#0ea5e9');
    hbars($('#chCountries'), d.countries, '#00a66a');
  }

  function mode(txt, cls) { var p = $('#stMode'); p.textContent = txt; p.className = 'st-pill ' + (cls || ''); }
  function load() {
    var days = parseInt($('#stRange').value, 10);
    if (state.demo) { $('#kpis').classList.remove('blur'); mode('Demo data', 'demo'); say('', 'Showing sample numbers so you can see the layout. They are not real.'); render(demo(days)); return; }
    if (!code() || !tokenGet()) {
      mode('Not connected', 'off'); say('bad', 'Add your GoatCounter site code and API token in Settings to see real statistics. Until then, use "View demo data" to preview the dashboard.');
      render(demo(days)); $('#kpis').classList.add('blur'); return;
    }
    $('#kpis').classList.remove('blur'); mode('Loading', ''); say('', 'Loading statistics...');
    live(days).then(function (d) { mode('Live', 'live'); say('ok', 'Updated ' + new Date().toLocaleTimeString() + '. Visits start counting from the day tracking was switched on.'); render(d); })
      .catch(function (err) { mode('Error', 'off'); say('bad', 'Could not load statistics (' + err.message + '). Check the site code and token in Settings. If it keeps failing, open GoatCounter directly with the button above.'); });
  }

  function csv() {
    if (!state.data) return;
    var rows = ['date,visits'].concat(state.data.days.map(function (d) { return d.day + ',' + d.views; }));
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); a.download = 'pinnacle-visits.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  document.addEventListener('admin-enter', function () {
    var c = code(); if (c) $('#stOpen').href = 'https://' + c + '.goatcounter.com/';
  });
  $('#stRefresh').addEventListener('click', function () { state.demo = false; load(); });
  $('#stRange').addEventListener('change', load);
  $('#stDemo').addEventListener('click', function () { state.demo = true; load(); });
  $('#stCsv').addEventListener('click', csv);
  A.$$('.adm-side .tab[data-tab="stats"]').forEach(function (t) { t.addEventListener('click', function () { if (!state.data) load(); }); });
  window.PinnacleStats = { reload: load };
})();
