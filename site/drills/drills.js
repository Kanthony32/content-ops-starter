/* The Drill Index: ranked drills + workout builder. No dependencies. */
(function () {
  'use strict';
  var root = document.getElementById('dx'), app = document.getElementById('dx-app');
  if (!root || !app) return;
  var CATS = ['Shooting', 'Individual', 'Ball Handling', 'Finishing', 'Offense', 'Defense', 'Footwork', 'Passing', 'Team', 'Athleticism', 'Conditioning', 'Reference'];
  var FLOW = ['Athleticism', 'Individual', 'Footwork', 'Ball Handling', 'Passing', 'Finishing', 'Shooting', 'Offense', 'Defense', 'Team', 'Conditioning'];
  var LEVEL = { Beginner: 0, Intermediate: 1, Advanced: 2 }, OPEN = [58, 59], CLOSE = [60], KEY = 'ht-drills';
  var ALL = [], RANKED = [], GYM = [], byId = {}, notes = null;
  var st = { view: 'index', players: 0, q: '', cat: 'All', sort: 'rank', open: null, unlocked: false, session: [], name: '', gen: { minutes: 90, focus: [], bookends: true } };
  var undo = null, pending = null, lastFocus = null, clearArmed = false;

  /* ---- tiny DOM helper: text is always set as text, never HTML ---- */
  function h(tag, a) {
    var el = document.createElement(tag), k;
    for (k in a || {}) { var v = a[k]; if (v === null || v === undefined || v === false) continue; if (k === 'on') el.addEventListener('click', v); else if (k === 'cls') el.className = v; else el.setAttribute(k, v === true ? '' : v); }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) { if (c === null || c === undefined || c === false) return; if (Array.isArray(c)) c.forEach(function (x) { add(el, x); }); else el.appendChild(c.nodeType ? c : document.createTextNode(String(c))); }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var pl = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
  var group = function (n) { return n >= 10 ? '10+ players' : pl(n, 'player'); };
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ players: st.players, session: st.session, name: st.name, unlocked: st.unlocked, gen: st.gen })); } catch (e) {} }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (s.players >= 0 && s.players <= 10) st.players = s.players | 0;
      if (Array.isArray(s.session)) st.session = s.session.filter(function (x, i, a) { return byId[x] && a.indexOf(x) === i; });
      if (typeof s.name === 'string') st.name = s.name.slice(0, 120);
      st.unlocked = s.unlocked === true;
      if (s.gen) { if ([30, 45, 60, 90, 120].indexOf(s.gen.minutes) > -1) st.gen.minutes = s.gen.minutes; if (Array.isArray(s.gen.focus)) st.gen.focus = s.gen.focus.filter(function (c) { return FLOW.indexOf(c) > -1; }); st.gen.bookends = s.gen.bookends !== false; }
    } catch (e) {}
  }
  var toastT;
  function toast(m) { var t = $('.dx-toast', root); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 4200); }
  var fits = function (d) { return !st.players || d.minP <= st.players; };

  /* ---- builder rules ---- */
  function build(players, minutes, focus, bookends) {
    var left = minutes, open = [], close = [];
    if (bookends) [[58, open], [60, close], [59, open]].forEach(function (x) { var d = byId[x[0]]; if (d.timeMin <= left) { x[1].push(x[0]); left -= d.timeMin; } });
    open.sort(function (a, b) { return OPEN.indexOf(a) - OPEN.indexOf(b); });
    var val = function (d) { return (d.effectiveness + d.gameTransfer) / 2 + (players >= 2 && d.minP >= 2 ? 4 : 0); };
    var pool = RANKED.filter(function (d) { return d.category !== 'Reference' && d.timeMin > 0 && (!players || d.minP <= players); }).sort(function (a, b) { return val(b) - val(a) || a.rank - b.rank; });
    var got = [], subs = {}, per = {};
    var take = function (d) { got.push(d); subs[d.subcategory] = 1; per[d.category] = (per[d.category] || 0) + 1; left -= d.timeMin; };
    var ok = function (d) { return got.indexOf(d) < 0 && !subs[d.subcategory] && d.timeMin <= left; };
    if (focus.length) {
      for (var more = true; more && left > 0;) { more = false; focus.forEach(function (c) { for (var i = 0; i < pool.length; i++) if (pool[i].category === c && ok(pool[i])) { take(pool[i]); more = true; break; } }); }
    } else [2, 3].forEach(function (cap) { pool.forEach(function (d) { if (ok(d) && (per[d.category] || 0) < cap) take(d); }); });
    got.sort(function (a, b) { return FLOW.indexOf(a.category) - FLOW.indexOf(b.category) || a.rank - b.rank; });
    return { ids: open.concat(got.map(function (d) { return d.id; }), close), name: (players ? (players >= 10 ? '10+ players' : players === 1 ? 'Solo' : players + ' players') : 'Open gym') + ', ' + minutes + ' minutes, ' + (focus.length ? focus.join(' + ').toLowerCase() : 'balanced') };
  }
  window.HTDrills = { build: build };
  function stats() {
    var L = st.session.map(function (i) { return byId[i]; }), sum = function (k) { return L.reduce(function (t, d) { return t + (d[k] || 0); }, 0); };
    return { list: L, count: L.length, time: sum('timeMin'), makes: sum('makes'), need: L.reduce(function (m, d) { return Math.max(m, d.minP); }, 0), transfer: L.length ? Math.round(sum('gameTransfer') / L.length) : 0, cats: L.map(function (d) { return d.category; }).filter(function (c, i, a) { return a.indexOf(c) === i; }) };
  }
  function toggle(id) {
    var i = st.session.indexOf(id);
    if (i > -1) st.session.splice(i, 1);
    else { var c = st.session.findIndex(function (x) { return CLOSE.indexOf(x) > -1; }); if (c > -1 && CLOSE.indexOf(id) < 0) st.session.splice(c, 0, id); else st.session.push(id); toast('Added to your workout'); }
    undo = null; clearArmed = false;
  }

  /* ---- signup gate ---- */
  var gate = $('#dx-gate'), form = $('form', gate), err = $('.dx-err', gate);
  var COPY = {
    points: ['Unlock the full Drill Index', 'Free. Enter your email to unlock every drill’s coaching points and research notes, plus the workout builder. You’ll also get the HoopThink Briefing when it launches January 6.'],
    builder: ['Unlock the workout builder', 'Free. Enter your email to build workouts for your group and unlock every drill’s coaching points. You’ll also get the HoopThink Briefing when it launches January 6.'],
    add: ['Save drills to a workout', 'Free. Enter your email to build workouts and unlock every drill’s coaching points. You’ll also get the HoopThink Briefing when it launches January 6.']
  };
  function openGate(k, then) { pending = then || null; lastFocus = document.activeElement; $('#gate-h').textContent = COPY[k][0]; $('#gate-sub').textContent = COPY[k][1]; err.hidden = true; gate.hidden = false; document.body.classList.add('dx-lock'); form.email.focus(); }
  function closeGate() { gate.hidden = true; document.body.classList.remove('dx-lock'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
  function fail(m) { err.textContent = m; err.hidden = false; }
  $('.x', gate).addEventListener('click', closeGate);
  gate.addEventListener('mousedown', function (e) { if (e.target === gate) closeGate(); });
  document.addEventListener('keydown', function (e) {
    if (gate.hidden) return;
    if (e.key === 'Escape') return closeGate();
    if (e.key !== 'Tab') return;
    var f = [].filter.call(form.querySelectorAll('button,input:not([type=hidden]):not([tabindex="-1"]),select'), function (x) { return !x.disabled; }), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value.trim())) { fail('Enter a full email address, like you@example.com.'); form.email.focus(); return; }
    var b = $('.btn', form); b.disabled = true; b.textContent = 'Unlocking…'; err.hidden = true;
    fetch('/drills/', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() })
      .then(function (r) { if (!r.ok) throw 0; st.unlocked = true; return getNotes(); })
      .then(function () { var p = pending; pending = null; if (p && p.add && st.session.indexOf(p.add) < 0) toggle(p.add); if (p && p.view) go(p.view); save(); closeGate(); draw(); toast('Unlocked. You’re on the HoopThink Briefing list.'); })
      .catch(function () { fail(st.unlocked ? 'You’re signed up, but the notes didn’t load. Refresh the page.' : 'That didn’t go through. Check your connection and try again.'); save(); })
      .then(function () { b.disabled = false; b.textContent = 'Unlock the index'; });
  });
  function getNotes() { return notes ? Promise.resolve() : fetch(root.dataset.notes).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { notes = j; }); }
  function go(v) { st.view = v; try { history.replaceState(null, '', v === 'builder' ? '#builder' : location.pathname + location.search); } catch (e) {} }

  /* ---- drawing ---- */
  function chip(label, on, fn, k) { return h('button', { cls: 'dx-chip', type: 'button', 'aria-pressed': String(on), on: fn }, label, k === undefined ? null : h('span', { cls: 'k dx-num' }, k)); }
  function drill(d) {
    var gym = d.featured, inS = st.session.indexOf(d.id) > -1, open = st.open === d.id, time = d.timeMin ? d.timeMin + ' min' : '—';
    var cell = function (l, v) { return h('span', { cls: 'dx-cell' }, h('span', { cls: 'dx-lab' }, l), v); };
    var score = function (l, v) { var i = h('i', { cls: v >= 75 ? '' : 'lo' }); i.style.width = v + '%'; return h('span', { cls: 'dx-score' }, h('span', { cls: 'dx-lab' }, l), h('span', { cls: 'v' }, v), h('span', { cls: 'dx-bar' }, i)); };
    var det = null;
    if (open) {
      var n = st.unlocked && notes && notes[d.id];
      det = h('div', { cls: 'dx-detail', id: 'det-' + d.id }, h('div', {}, h('h4', {}, 'The drill'), h('p', {}, d.description), h('div', { cls: 'dx-facts2' }, h('span', {}, 'Age ', h('b', {}, d.ageLevel)), h('span', {}, 'Level ', h('b', {}, d.difficulty)), h('span', {}, 'Skill ', h('b', {}, d.subcategory)))),
        n ? h('div', {}, h('h4', {}, 'Coaching points'), h('ul', { cls: 'dx-kp' }, n[0].map(function (k) { return h('li', {}, k); })), h('p', { cls: 'dx-note' }, n[1]))
          : st.unlocked ? h('p', {}, 'Loading the coaching points…')
          : h('div', { cls: 'dx-lockbox' }, h('b', {}, d.nk + ' coaching points and the research note'), h('span', {}, 'Free with your email, along with the workout builder.'), h('button', { cls: 'dx-btn', type: 'button', on: function () { openGate('points'); } }, 'Unlock free')));
    }
    return h('article', { cls: 'dx-drill' + (d.rank <= 3 ? ' top' : ''), 'data-id': d.id }, h('div', { cls: 'dx-row' },
      h('button', { cls: 'dx-main', type: 'button', 'aria-expanded': String(open), 'aria-controls': open ? 'det-' + d.id : null, on: function () { st.open = open ? null : d.id; drawList(d.id); if (st.open && st.unlocked && !notes) getNotes().then(function () { drawList(); }).catch(function () { toast('The notes didn’t load. Refresh the page.'); }); } },
        h('span', { cls: 'dx-rank dx-num' }, gym ? 'FL' : '#' + d.rank), h('span', { cls: 'dx-name' }, h('span', { cls: 'nm' }, d.name), h('span', { cls: 'sub' }, d.category + ' · ' + d.subcategory)),
        h('span', { cls: 'dx-stats' }, gym ? [h('span', {}, h('span', { cls: 'dx-tier G' }, 'Our gym')), cell('Makes', d.makes), h('span', {}), cell('Time', time), cell('Players', d.players)]
          : [h('span', {}, h('span', { cls: 'dx-tier ' + d.tier }, d.tier + '-tier'), h('span', { cls: 'dx-lvl' }, d.difficulty)), score('Score', d.effectiveness), score('Transfer', d.gameTransfer), cell('Time', time), cell('Players', d.players)])),
      h('button', { cls: 'dx-add', type: 'button', 'aria-pressed': String(inS), 'aria-label': (inS ? 'Remove from workout: ' : 'Add to workout: ') + d.name, on: function () { if (!st.unlocked) return openGate('add', { add: d.id }); toggle(d.id); save(); drawTabs(); drawList(null, d.id); drawBar(); } }, inS ? '✓' : '+')), det);
  }
  var band, tabs, list, bar, body;
  function drawBand() {
    var n = RANKED.filter(fits).length, off = RANKED.length - n;
    band.replaceChildren(h('div', { cls: 'wrap' }, h('div', { cls: 'dx-band-head' }, h('div', {}, h('h2', {}, 'How many players do you have?'), h('p', { cls: 'dx-status', role: 'status' }, st.players ? [h('b', {}, group(st.players)), ' · ' + n + ' drills fit your group'] : 'Pick a number and the index narrows to drills your group can run.')), off ? h('p', { cls: 'dx-locked' }, h('b', { cls: 'dx-num' }, off), 'need more players') : null),
      h('div', { cls: 'dx-pcount', role: 'group', 'aria-label': 'Players at the workout' }, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (p) { var c = p ? RANKED.filter(function (d) { return d.minP <= p; }).length : RANKED.length; return h('button', { cls: 'dx-pbtn' + (p ? '' : ' any'), type: 'button', 'data-p': p, 'aria-pressed': String(st.players === p), 'aria-label': (p ? group(p) : 'Any number of players') + ', ' + c + ' drills', on: function () { st.players = p; save(); draw(); $('[data-p="' + p + '"]', band).focus(); } }, h('span', { cls: 'n' }, p ? (p >= 10 ? '10+' : p) : 'Any'), h('span', { cls: 'c' }, c)); }))));
  }
  function drawTabs() {
    var t = function (v, l, x) { return h('button', { cls: 'dx-tab', type: 'button', role: 'tab', id: 'tab-' + v, 'aria-selected': String(st.view === v), on: function () { go(v); draw(); $('#tab-' + v).focus(); } }, l, x); };
    tabs.replaceChildren(t('index', 'The index'), t('builder', 'Build a workout', st.session.length ? h('span', { cls: 'pill dx-num' }, st.session.length) : null));
  }
  function matches() {
    var q = st.q.trim().toLowerCase();
    var L = RANKED.filter(function (d) { return fits(d) && (!q || (d.name + ' ' + d.category + ' ' + d.subcategory + ' ' + (d.tags || []).join(' ') + ' ' + d.description).toLowerCase().indexOf(q) > -1); });
    var c = {}; L.forEach(function (d) { c[d.category] = (c[d.category] || 0) + 1; });
    var F = L.filter(function (d) { return st.cat === 'All' || d.category === st.cat; });
    if (st.sort === 'transfer') F.sort(function (a, b) { return b.gameTransfer - a.gameTransfer || a.rank - b.rank; });
    if (st.sort === 'time') F.sort(function (a, b) { return (a.timeMin || 999) - (b.timeMin || 999) || a.rank - b.rank; });
    if (st.sort === 'level') F.sort(function (a, b) { return LEVEL[a.difficulty] - LEVEL[b.difficulty] || a.rank - b.rank; });
    return { all: L.length, counts: c, list: F };
  }
  function drawList(focusMain, focusAdd) {
    if (st.view !== 'index') return;
    var m = matches(), gym = !st.q && (st.cat === 'All' || st.cat === 'Shooting' || st.cat === 'Finishing');
    var chips = h('div', { cls: 'dx-chips', role: 'group', 'aria-label': 'Skill' }, ['All'].concat(CATS).filter(function (c) { return c === 'All' || m.counts[c] || c === st.cat; }).map(function (c) { return chip(c, st.cat === c, function () { st.cat = c; drawList(); }, c === 'All' ? m.all : m.counts[c] || 0); }));
    var old = $('.dx-chips', list), x = old ? old.scrollLeft : 0;
    list.replaceChildren.apply(list, [chips,
      gym ? h('div', { cls: 'dx-gym' }, h('div', { cls: 'dx-gym-head' }, h('span', { cls: 'dx-label' }, 'From our gym'), h('h3', {}, 'The Florida system'), h('p', {}, 'Florida is the warm-up and the finisher Keil Moore’s Scholars Elite program runs at every workout: 95 makes before the session starts, and 20 straight swishes to end it. It sits outside the rankings because it’s ours.')), h('div', {}, GYM.filter(function (d) { return st.cat === 'All' || d.category === st.cat; }).map(drill))) : null,
      h('div', { cls: 'dx-results' }, h('span', { role: 'status' }, 'Showing ', h('b', { cls: 'dx-num' }, m.list.length), ' of ' + RANKED.length + ' ranked drills'), st.q || st.cat !== 'All' ? h('button', { cls: 'dx-link', type: 'button', on: function () { st.q = ''; st.cat = 'All'; $('.dx-input', body).value = ''; drawList(); } }, 'Clear filters') : null),
      h('div', { cls: 'dx-list' }, m.list.length ? [h('div', { cls: 'dx-lhead', 'aria-hidden': 'true' }, ['Rank', 'Drill', 'Tier', 'Score', 'Transfer', 'Time', 'Players'].map(function (t) { return h('span', {}, t); })), m.list.map(drill)] : h('p', { cls: 'dx-empty' }, 'No drills match.' + (st.players ? ' Try more players, or' : '') + ' clear a filter to widen the list.'))].filter(Boolean));
    chips.scrollLeft = x;
    var f = focusMain ? '.dx-main' : focusAdd ? '.dx-add' : null; if (f) { var b = $('[data-id="' + (focusMain || focusAdd) + '"] ' + f, list); if (b) b.focus({ preventScroll: true }); }
  }
  function drawIndex() {
    var q = h('input', { cls: 'dx-input', type: 'search', placeholder: 'Search drills, skills, tags', 'aria-label': 'Search drills', value: st.q }); q.addEventListener('input', function () { st.q = q.value; drawList(); });
    var s = h('select', { cls: 'dx-select', 'aria-label': 'Sort' }, [['rank', 'Sort: Rank'], ['transfer', 'Sort: Game transfer'], ['time', 'Sort: Shortest first'], ['level', 'Sort: Beginner first']].map(function (o) { return h('option', { value: o[0], selected: st.sort === o[0] }, o[1]); })); s.addEventListener('change', function () { st.sort = s.value; drawList(); });
    list = h('div'); body.replaceChildren(h('section', { cls: 'dx-view', 'aria-label': 'The index' }, h('div', { cls: 'dx-toolbar' }, h('div', { cls: 'dx-search' }, q), s), list)); drawList();
  }
  function planText() {
    var Q = stats();
    return [(st.name || 'My workout').toUpperCase(), (st.players ? group(st.players) + ' · ' : '') + pl(Q.count, 'drill') + ' · ' + Q.time + ' min' + (Q.makes ? ' · ' + Q.makes + ' makes' : ''), ''].concat(Q.list.reduce(function (a, d, i) { a.push((i + 1) + '. ' + d.name + ' (' + (d.timeMin || 0) + ' min, ' + d.players + ')'); var n = notes && notes[d.id]; if (n) a.push('   ' + n[0][0]); return a; }, []), ['', 'Built with The Drill Index · hoopthink.net/drills']).join('\n');
  }
  function copy(btn, box) {
    var text = planText(), ok = function () { btn.textContent = 'Copied'; toast('Copied. Paste it into a text, an email or your notes.'); setTimeout(function () { btn.textContent = 'Copy the workout'; }, 2000); };
    var manual = function () { var t = h('textarea', { readonly: true, 'aria-label': 'Workout plan' }); t.value = text; box.replaceChildren(h('span', { cls: 'dx-hint' }, 'Your browser blocked copying. The workout is selected below.'), t); box.hidden = false; t.focus(); t.select(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, manual); else manual();
  }
  function drawBuilder() {
    if (!st.unlocked) {
      body.replaceChildren(h('section', { cls: 'dx-view', 'aria-label': 'Build a workout' }, h('div', { cls: 'dx-card dx-lockpanel' }, h('span', { cls: 'dx-label' }, 'Free with your email'), h('h3', {}, 'Tell it your players and your time. It writes the workout.'), h('ul', {}, ['Builds a session from the highest-ranked drills your group can actually run', 'Pick your focus: shooting, finishing, defense, team play and more', 'Open with the Florida warm-up and close with the Swish Finisher', 'Copy the plan into a text, an email or your practice notes'].map(function (t) { return h('li', {}, t); })), h('div', {}, h('button', { cls: 'dx-btn', type: 'button', on: function () { openGate('builder', { view: 'builder' }); } }, 'Unlock the builder')))));
      return;
    }
    var Q = stats(), g = st.gen, redo = function () { save(); drawTabs(); drawBuilder(); };
    var ck = h('input', { type: 'checkbox', checked: g.bookends }); ck.addEventListener('change', function () { g.bookends = ck.checked; save(); });
    var nm = h('input', { cls: 'dx-sname', placeholder: 'Name this workout', 'aria-label': 'Workout name', maxlength: 120, value: st.name }); nm.addEventListener('input', function () { st.name = nm.value; save(); });
    var gen = h('aside', { cls: 'dx-card dx-gen' }, h('div', {}, h('h3', {}, 'Build it for me'), h('p', {}, 'Pick your time and what you’re working on. It fills the session with the best drills your group can run.')),
      h('div', { cls: 'dx-using' }, st.players ? ['Building for ', h('b', {}, group(st.players)), ', from the count above.'] : ['Players: ', h('b', {}, 'any'), '. Set your count above so it only picks drills your group can run.']),
      h('div', { cls: 'dx-grp' }, h('span', { cls: 'dx-label' }, 'Time available'), h('div', { cls: 'dx-seg' }, [30, 45, 60, 90, 120].map(function (m) { return chip(m + ' min', g.minutes === m, function () { g.minutes = m; redo(); }); }))),
      h('div', { cls: 'dx-grp' }, h('span', { cls: 'dx-label' }, 'Focus'), h('div', { cls: 'dx-seg' }, CATS.filter(function (c) { return c !== 'Reference'; }).map(function (c) { return chip(c, g.focus.indexOf(c) > -1, function () { var i = g.focus.indexOf(c); if (i > -1) g.focus.splice(i, 1); else g.focus.push(c); redo(); }); })), h('span', { cls: 'dx-hint' }, 'Leave all off for a balanced session.')),
      h('label', { cls: 'dx-check' }, ck, h('span', {}, 'Florida warm-up and finisher', h('small', {}, g.minutes < 45 ? 'At ' + g.minutes + ' minutes there is only room for the warm-up.' : 'Roll & Catch and the Mikan Complex up front, the Swish Finisher last. Uses 45 of your minutes.'))),
      h('div', { cls: 'dx-grp' }, h('button', { cls: 'dx-btn', type: 'button', id: 'dx-go', on: function () { undo = st.session.length ? { session: st.session.slice(), name: st.name } : null; var r = build(st.players, g.minutes, g.focus, g.bookends); st.session = r.ids; st.name = r.name; clearArmed = false; redo(); var s = $('.dx-sheet', body); if (innerWidth < 900) s.scrollIntoView({ block: 'start' }); toast('Workout built: ' + pl(r.ids.length, 'drill')); } }, 'Build the workout'), h('span', { cls: 'dx-hint' }, 'Replaces the current session.'),
        undo ? h('div', { cls: 'dx-undo' }, h('span', {}, 'Session replaced.'), h('button', { cls: 'dx-link', type: 'button', on: function () { st.session = undo.session; st.name = undo.name; undo = null; redo(); } }, 'Undo')) : null));
    var box = h('div', { cls: 'dx-fallback', hidden: true }), cp;
    var move = function (i, d) { var a = st.session, t = a[i]; a[i] = a[i + d]; a[i + d] = t; undo = null; redo(); };
    var sheet = h('div', { cls: 'dx-sheet' }, h('div', { cls: 'dx-sheet-head' }, h('span', { cls: 'dx-label' }, 'Your workout'), nm,
      h('div', { cls: 'dx-sstats' }, [['Drills', Q.count], ['Minutes', Q.time], ['Makes', Q.makes || '—'], ['Avg transfer', Q.transfer || '—'], ['Players needed', Q.need || '—']].map(function (x) { return h('div', { cls: 'dx-sstat' }, h('div', { cls: 'v' + (x[0] === 'Makes' ? ' hi' : '') }, x[1]), h('div', { cls: 'l' }, x[0])); })),
      Q.count ? h('div', { cls: 'dx-verdict ' + (!st.players ? 'info' : Q.need > st.players ? 'bad' : 'ok') }, !st.players ? 'This workout needs at least ' + pl(Q.need, 'player') + '. Set your count above to check it.' : Q.need > st.players ? 'Needs ' + Q.need + ' players and you have ' + st.players + '. Pull the flagged drills or add players.' : 'Every drill works with your ' + group(st.players) + '.') : null,
      Q.cats.length ? h('div', { cls: 'dx-cov' }, h('span', { cls: 'dx-label' }, 'Skills covered'), Q.cats.map(function (c) { return h('span', { cls: 'c' }, c); })) : null),
      Q.count ? h('ol', { cls: 'dx-slist' }, Q.list.map(function (d, i) { var over = st.players && d.minP > st.players; return h('li', { cls: 'dx-sitem' + (over ? ' over' : '') + (d.featured ? ' gym' : '') }, h('div', { cls: 'dx-mv' }, h('button', { type: 'button', disabled: i === 0, 'aria-label': 'Move up: ' + d.name, on: function () { move(i, -1); } }, '↑'), h('button', { type: 'button', disabled: i === Q.count - 1, 'aria-label': 'Move down: ' + d.name, on: function () { move(i, 1); } }, '↓')), h('span', { cls: 'dx-sidx dx-num' }, i + 1), h('div', { cls: 'dx-sbody' }, h('div', { cls: 'nm' }, d.name), h('div', { cls: 'dx-smeta' }, h('span', { cls: 'dx-tier ' + (d.featured ? 'G' : d.tier) }, d.featured ? 'Florida' : d.tier), h('span', {}, h('b', {}, d.timeMin || 0), ' min'), d.makes ? h('span', {}, h('b', {}, d.makes), ' makes') : null, h('span', {}, d.players), over ? h('span', { cls: 'need' }, 'Needs ' + d.minP) : null)), h('button', { cls: 'dx-rm', type: 'button', 'aria-label': 'Remove ' + d.name, on: function () { st.session.splice(i, 1); undo = null; redo(); } }, '×')); }))
        : h('div', { cls: 'dx-sempty' }, h('b', {}, 'No drills yet'), h('p', {}, 'Use Build it for me, or tap + on any drill in the index to put the workout together yourself.'), h('button', { cls: 'dx-btn ghost', type: 'button', on: function () { st.session = OPEN.concat(CLOSE); if (!st.name) st.name = 'Florida day'; redo(); } }, 'Start with the Florida warm-up')),
      Q.count ? h('div', { cls: 'dx-sactions' }, cp = h('button', { cls: 'dx-btn', type: 'button', on: function () { getNotes().catch(function () {}).then(function () { copy(cp, box); }); } }, 'Copy the workout'), h('button', { cls: 'dx-btn ghost', type: 'button', on: function () { if (!clearArmed) { clearArmed = true; return redo(); } undo = { session: st.session.slice(), name: st.name }; st.session = []; st.name = ''; clearArmed = false; redo(); } }, clearArmed ? 'Tap again to clear' : 'Clear')) : null, box);
    var y = scrollY, act = document.activeElement, tag = act && body.contains(act) ? [].indexOf.call(body.querySelectorAll('button,input'), act) : -1;
    body.replaceChildren(h('section', { cls: 'dx-view', 'aria-label': 'Build a workout' }, h('div', { cls: 'dx-builder' }, gen, sheet)));
    if (tag > -1) { var n = body.querySelectorAll('button,input')[tag]; if (n) n.focus({ preventScroll: true }); } scrollTo(0, y);
  }
  function drawBar() {
    var Q = stats(), on = Q.count && st.view === 'index' && st.unlocked; bar.hidden = !on; if (!on) return bar.replaceChildren();
    bar.replaceChildren(h('div', { cls: 'wrap' }, h('p', {}, h('b', { cls: 'dx-num' }, pl(Q.count, 'drill')), Q.time + ' min' + (Q.makes ? ' · ' + Q.makes + ' makes' : '')), h('button', { cls: 'dx-btn', type: 'button', on: function () { go('builder'); draw(); $('.dx-tabs', app).scrollIntoView({ block: 'start' }); } }, 'Open the workout')));
  }
  function draw() { drawBand(); drawTabs(); if (st.view === 'index') drawIndex(); else drawBuilder(); drawBar(); }

  fetch(root.dataset.drills).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
    ALL = j; RANKED = j.filter(function (d) { return !d.featured; }).sort(function (a, b) { return a.rank - b.rank; }); GYM = OPEN.concat(CLOSE).map(function (i) { return j.find(function (d) { return d.id === i; }); });
    j.forEach(function (d) { byId[d.id] = d; }); load(); if (location.hash === '#builder') st.view = 'builder';
    band = h('section', { cls: 'dx-band', 'aria-label': 'Players at the workout' }); tabs = h('div', { cls: 'dx-tabs', role: 'tablist', 'aria-label': 'Drill Index' }); body = h('div'); bar = h('div', { cls: 'dx-sbar' });
    app.replaceChildren(band, h('div', { cls: 'wrap' }, tabs, body), bar); draw();
    if (st.unlocked) getNotes().catch(function () {});
    window.addEventListener('hashchange', function () { var v = location.hash === '#builder' ? 'builder' : 'index'; if (v !== st.view) { st.view = v; draw(); } });
  }).catch(function () { /* the plain list in the page stays readable */ });
})();
