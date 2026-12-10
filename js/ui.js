/* Gaffer - interface. Renders every screen and drives live matches. */
(function () {
  'use strict';
  const E = window.GafferEngine;
  const D = window.GAFFER_DATA;
  const app = document.getElementById('app');
  const modalEl = document.getElementById('modal');
  const toastEl = document.getElementById('toast');
  const KEY = 'gaffer-save-v1';
  const VERSION = '1.2'; // keep in step with the ?v= on the files in index.html
  const SPEEDS = [{ l: 'Slow', ms: 950 }, { l: 'Normal', ms: 430 }, { l: 'Fast', ms: 140 }];
  let st = null, view = 'home', live = null, preview = null, storageOK = true;
  const ui = { sort: 'pos', dir: 1, sel: null, tf: { pos: 'ALL', tier: 'all', maxAge: 0, minOvr: 0, maxFee: 0, q: '', sort: 'ovr' }, msg: null, round: null, stat: 'g', speed: 1, modal: null, subOut: null, subIn: null };

  /* ---------------- helpers ---------------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = k => E.money(k);
  const wage = k => E.wageStr(k);
  const club = id => st.clubs[id];
  const myClub = () => st.clubs[st.userClub];
  const pl = id => st.players[id];
  const sname = p => p.short || E.shortName(p.name);
  const age = p => E.age(st, p);
  const avgR = p => (p.s.rn ? p.s.rs / p.s.rn : 0);
  const rc = v => (v >= 85 ? 'r5' : v >= 80 ? 'r4' : v >= 75 ? 'r3' : v >= 69 ? 'r2' : 'r1');
  const rat = v => '<span class="rt ' + rc(v) + '">' + v + '</span>';
  const moraleWord = m => (m >= 85 ? 'Superb' : m >= 65 ? 'Good' : m >= 45 ? 'Okay' : m >= 25 ? 'Low' : 'Very low');
  const moraleCls = m => (m >= 65 ? 'good' : m >= 45 ? 'ok' : 'bad');
  const fitBar = f => '<span class="fit" title="Condition ' + Math.round(f) + '%"><i class="' + (f >= 88 ? 'hi' : f >= 72 ? 'md' : 'lo') + '" style="width:' + Math.round(f) + '%"></i></span>';
  const chevron = '<svg class="chev" viewBox="0 0 10 16" aria-hidden="true"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function hexRgb(h) {
    h = String(h || '#888888').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lum(h) {
    const c = hexRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  const inkOn = h => (lum(h) > 0.36 ? '#111111' : '#ffffff');
  const FONT = 'Archivo,Arial,sans-serif';
  function hsl(h) {
    let [r, g, b] = hexRgb(h).map(v => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let H = 0, S = 0; const L = (mx + mn) / 2;
    if (mx !== mn) {
      const d = mx - mn;
      S = L > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      H /= 6;
    }
    return [H, S, L];
  }
  function hslHex(H, S, L) {
    const f = n => { const k = (n + H * 12) % 12; const a = S * Math.min(L, 1 - L); const c = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  }
  // band: the club colour printed as a full-width field; spot: the same colour dark enough to mark white paper
  function themeFor(cols) {
    let band = cols[0] || '#111111';
    if (lum(band) > 0.8) band = cols[1] && lum(cols[1]) <= 0.8 ? cols[1] : '#111111';
    let spot = band;
    if (lum(spot) > 0.45) { const [H, S] = hsl(spot); spot = hslHex(H, S, 0.36); }
    return { band, bandInk: inkOn(band), spot, spotInk: inkOn(spot) };
  }
  const themeVars = cols => { const t = themeFor(cols); return '--c:' + t.band + ';--ci:' + t.bandInk; };
  function dist(a, b) { const x = hexRgb(a), y = hexRgb(b); return Math.sqrt((x[0] - y[0]) * (x[0] - y[0]) + (x[1] - y[1]) * (x[1] - y[1]) + (x[2] - y[2]) * (x[2] - y[2])); }
  function kits(h, a) {
    const hk = club(h).colours, ak = club(a).colours;
    let away = ak[0];
    if (dist(hk[0], away) < 120) away = dist(hk[0], ak[1]) >= 120 ? ak[1] : lum(hk[0]) > 0.36 ? '#1c1c1c' : '#f3f3f3';
    return [hk[0], away];
  }
  function hashStr(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  function badge(c, size) {
    const p = c.colours[0], s = c.colours[1] || '#ffffff';
    const pat = hashStr(c.id) % 5;
    const shapes = ['', '<rect x="12" y="0" width="8" height="40" fill="' + s + '"/>', '<path d="M0 25 16 14 32 25 32 31 16 20 0 31Z" fill="' + s + '"/>', '<rect x="16" y="0" width="16" height="40" fill="' + s + '"/>', '<path d="M0 7 7 0 32 27 32 38Z" fill="' + s + '"/>'];
    const shield = 'M2 2h28v16c0 9-6 15-14 18C8 33 2 27 2 18Z';
    const id = 'b' + c.id.replace(/[^a-z0-9]/g, '');
    return '<svg class="badge" viewBox="0 0 32 38" width="' + size + '" height="' + Math.round(size * 38 / 32) + '" aria-hidden="true"><defs><clipPath id="' + id + '"><path d="' + shield + '"/></clipPath></defs><g clip-path="url(#' + id + ')"><rect width="32" height="38" fill="' + p + '"/>' + shapes[pat] + '</g><path d="' + shield + '" fill="none" stroke="#111" stroke-width="1.4"/><text x="16" y="21.5" text-anchor="middle" font-family="' + FONT + '" style="font-stretch:75%" font-weight="800" font-size="10" fill="' + inkOn(p) + '" stroke="' + p + '" stroke-width="2.2" paint-order="stroke">' + esc(c.short) + '</text></svg>';
  }
  function shirt(colours, num) {
    const p = colours[0], s = colours[1] || '#fff';
    return '<svg class="shirt" viewBox="0 0 40 40" aria-hidden="true"><path d="M13 3 8 5 1 12 6 19 10 16 10 37 30 37 30 16 34 19 39 12 32 5 27 3C25 7 15 7 13 3Z" fill="' + p + '"/><path d="M20 6.4C23 6.4 26 5.4 27 3L32 5 39 12 34 19 30 16 30 37 20 37Z" fill="#000" opacity=".09"/><path d="M1.9 13.3 5.6 18.2M38.1 13.3 34.4 18.2" stroke="' + s + '" stroke-width="2.6"/><path d="M13 3C15 7 25 7 27 3" fill="none" stroke="' + s + '" stroke-width="2.4"/><path d="M13 3 8 5 1 12 6 19 10 16 10 37 30 37 30 16 34 19 39 12 32 5 27 3C25 7 15 7 13 3Z" fill="none" stroke="#111" stroke-width=".9" stroke-linejoin="round"/><text x="20" y="29.5" text-anchor="middle" font-family="' + FONT + '" font-weight="800" font-size="13" fill="' + inkOn(p) + '">' + (num || '') + '</text></svg>';
  }
  const crest = (id, size) => badge(club(id), size || 22);
  const clubLink = (id, size) => '<span class="cl">' + crest(id, size) + '<span>' + esc(club(id).name) + '</span></span>';

  function pitchLines(horizontal) {
    const g = '<g fill="none" stroke="currentColor" stroke-width=".35"><rect x="1" y="1" width="66" height="86"/><line x1="1" y1="44" x2="67" y2="44"/><circle cx="34" cy="44" r="8"/><rect x="13.84" y="1" width="40.32" height="14"/><rect x="24.84" y="1" width="18.32" height="4.6"/><rect x="13.84" y="73" width="40.32" height="14"/><rect x="24.84" y="82.4" width="18.32" height="4.6"/><path d="M27.53 15A8 8 0 0 0 40.47 15"/><path d="M27.53 73A8 8 0 0 1 40.47 73"/><rect x="30.3" y="-.6" width="7.4" height="1.6"/><rect x="30.3" y="87" width="7.4" height="1.6"/></g><g fill="currentColor"><circle cx="34" cy="44" r=".55"/><circle cx="34" cy="10.3" r=".45"/><circle cx="34" cy="77.7" r=".45"/></g>';
    return horizontal
      ? '<svg class="lines" viewBox="0 0 88 68" preserveAspectRatio="none" aria-hidden="true"><g transform="translate(0 68) rotate(-90)">' + g + '</g></svg>'
      : '<svg class="lines" viewBox="0 0 68 88" preserveAspectRatio="none" aria-hidden="true">' + g + '</svg>';
  }

  function toast(t) {
    toastEl.textContent = t;
    toastEl.hidden = false;
    clearTimeout(toast.h);
    toast.h = setTimeout(() => { toastEl.hidden = true; }, 3400);
  }

  /* ---------------- storage ---------------- */
  function save() {
    if (!st) return;
    try { localStorage.setItem(KEY, JSON.stringify(st)); storageOK = true; } catch (e) { storageOK = false; }
  }
  function loadSave() {
    try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { storageOK = false; return null; }
  }
  function applyTheme() {
    const root = document.documentElement.style;
    const keys = ['--band', '--band-ink', '--spot', '--spot-ink'];
    if (!st) { keys.forEach(k => root.removeProperty(k)); return; }
    const t = themeFor(myClub().colours);
    [t.band, t.bandInk, t.spot, t.spotInk].forEach((v, i) => root.setProperty(keys[i], v));
  }

  /* ---------------- start screen ---------------- */
  function vStart() {
    if (!preview) preview = E.newGame(D, null, '');
    const saved = loadSave();
    const ps = preview;
    const clubs = ps.league.map(id => ps.clubs[id]).sort((a, b) => a.rank - b.rank);
    return '<main class="start">' +
      '<header class="s-head"><div><h1 class="logo">Gaffer</h1><p class="lede">Run a Premier League club with the real squads of 8 December 2026. Pick the team, set the tactics, play the matches live and work the transfer market.</p></div>' +
      '<div class="s-side"><label class="lbl" for="mgr">Manager name</label><input id="mgr" class="inp" maxlength="28" placeholder="The Gaffer" autocomplete="off" value="' + esc(ui.mgr || '') + '">' +
      (saved && saved.clubs ? '<div class="resume"><button class="btn primary" data-act="resume">Continue career</button><span class="small">' + esc(saved.manager.name) + ' at ' + esc(saved.clubs[saved.userClub].name) + ', ' + E.fmtDate(saved.day) + '</span></div>' : '') +
      '<button class="btn ghost" data-act="import">Load a save code</button></div></header>' +
      '<section class="panel"><div class="ph"><h2>Pick a shirt</h2><span class="mute small">Strongest squad first. The number is the star player\'s.</span></div><div class="kitroom">' + clubs.map(c => kitTile(ps, c, 'pick', 'Board: ' + lowerFirst(E.TARGETS[c.expect].label))).join('') + '</div>' +
      '<p class="fine">Squads come from public sources as of 8 December 2026 and may contain errors. Ratings, values and wages are the game\'s own estimates. Clubs promoted in later seasons use generated players. Version ' + VERSION + '.</p></section></main>';
  }
  const lowerFirst = s => s.charAt(0).toLowerCase() + s.slice(1);
  function kitTile(ps, c, act, line) {
    const star = c.players.map(id => ps.players[id]).sort((a, b) => b.ovr - a.ovr)[0];
    return '<button class="kit" data-act="' + act + '" data-id="' + c.id + '" style="' + themeVars(c.colours) + '">' +
      '<span class="kit-shirt">' + shirt(c.colours, star ? star.num : '') + '</span><span class="kit-name">' + esc(c.name) + '</span><span class="kit-line">' + esc(line) + '</span>' +
      '<span class="kit-rows"><span>Squad</span><b>' + E.clubPower(ps, c).toFixed(1) + '</b><span>Budget</span><b>' + money(c.budget) + '</b>' + (star ? '<span>Star</span><b>' + esc(star.short || E.shortName(star.name)) + ', ' + star.ovr + '</b>' : '') + '</span></button>';
  }

  /* ---------------- frame ---------------- */
  const TABS = [['home', 'Home'], ['squad', 'Squad'], ['tactics', 'Tactics'], ['fixtures', 'Fixtures'], ['table', 'Table'], ['transfers', 'Transfers'], ['inbox', 'Inbox'], ['stats', 'Stats'], ['club', 'Club']];
  function header() {
    const c = myClub();
    const played = st.fixtures.some(f => f.done);
    const pos = played ? E.position(st, c.id) : 0;
    const unread = st.inbox.filter(m => !m.read).length;
    const today = E.todaysUserFixture(st);
    const label = st.phase === 'end' ? 'Season review' : st.phase === 'sacked' ? 'Job offers' : today ? 'Match day' : 'Continue';
    return '<header class="top"><div class="clubband"><div class="bar">' +
      '<div class="me">' + badge(c, 40) + '<div><div class="club-name">' + esc(c.name) + '</div><div class="sub">' + E.seasonLabel(st.season) + (pos ? ', ' + E.ordinal(pos) + ' in the table' : ', pre-season') + '</div></div></div>' +
      '<div class="when"><div class="date">' + E.fmtDate(st.day, 'long') + '</div><div class="sub">' + (E.windowOpen(st) ? 'Transfer window open until ' + E.fmtDate(E.windowEnd(st), 'short') : 'Transfer window shut') + '</div></div>' +
      '<button class="go" data-act="continue">' + label + chevron + '</button></div></div>' +
      '<div class="tabrow"><nav class="tabs" aria-label="Sections">' + TABS.map(([k, l]) => '<button class="tab' + (view === k ? ' on' : '') + '" data-act="nav" data-v="' + k + '">' + l + (k === 'inbox' && unread ? '<span class="pill">' + unread + '</span>' : '') + '</button>').join('') + '</nav></div></header>';
  }

  function render() {
    applyTheme();
    if (!st) { app.innerHTML = vStart(); return; }
    if (live) { app.innerHTML = vLive(); updateLive([]); return; }
    let body;
    if (st.phase === 'end') body = vSeason();
    else if (st.phase === 'sacked') body = vJobs();
    else {
      const V = { home: vHome, squad: vSquad, tactics: vTactics, fixtures: vFixtures, table: vTable, transfers: vTransfers, inbox: vInbox, stats: vStats, club: vClub, matchday: vMatchday }[view] || vHome;
      body = V();
    }
    app.innerHTML = header() + '<main class="main">' + body + '</main>';
  }

  /* ---------------- shared panels ---------------- */
  function onPitch(cl, xi) {
    return E.FORMATIONS[cl.formation].map((s, i) => ({ role: s[0], x: s[1], y: s[2], pid: xi[i] || null }));
  }
  function strengthBars(sa, sb, names) {
    const row = (l, a, b) => {
      const pa = Math.round(a), pb = Math.round(b);
      const w = v => Math.max(4, Math.min(100, (v - 60) * 3.4));
      return '<div class="sb"><span class="sb-v">' + pa + '</span><span class="sb-bar l"><i style="width:' + w(a) + '%"></i></span><span class="sb-l">' + l + '</span><span class="sb-bar r"><i style="width:' + w(b) + '%"></i></span><span class="sb-v">' + pb + '</span></div>';
    };
    return '<div class="sbars">' + (names ? '<div class="sb sb-h"><span></span><span>' + esc(names[0]) + '</span><span></span><span>' + esc(names[1]) + '</span><span></span></div>' : '') + row('Attack', sa.a, sb.a) + row('Midfield', sa.m, sb.m) + row('Defence', sa.d, sb.d) + row('Keeper', sa.gk, sb.gk) + '</div>';
  }
  function myStrength() {
    const c = myClub();
    E.repairUserXI(st, c);
    return E.strengthOf(st, onPitch(c, c.xi), null, c.ment, c.press);
  }
  function oppStrength(id) {
    const c = club(id);
    const xi = E.pickXI(st, c, c.formation);
    return { s: E.strengthOf(st, onPitch(c, xi), null, 'bal', c.press), xi };
  }
  function formChips(id, n) {
    const t = E.table(st).find(r => r.id === id);
    return '<span class="chips">' + (t ? t.form.slice(-(n || 5)) : []).map(r => '<i class="ch ' + r + '">' + r + '</i>').join('') + '</span>';
  }
  function resultFor(f, id) {
    const mine = f.h === id ? f.hg : f.ag, theirs = f.h === id ? f.ag : f.hg;
    return mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
  }

  function pitchView(interactive) {
    const c = myClub();
    E.repairUserXI(st, c);
    const toks = onPitch(c, c.xi).map((s, i) => {
      if (!s.pid) return '<button class="tok empty" data-act="slot" data-i="' + i + '" style="left:' + s.x + '%;top:' + (98.9 - s.y * 0.978) + '%"><span class="tn">' + s.role + '</span></button>';
      const p = pl(s.pid);
      const f = E.roleFit(p, s.role);
      const e = Math.round(p.ovr * f);
      const sel = ui.sel && ui.sel.kind === 'slot' && ui.sel.i === i;
      const warn = p.inj > 0 || p.sus > 0 ? '<span class="tw" title="Unavailable">!</span>' : p.fit < 75 ? '<span class="tw tired" title="Tired">' + Math.round(p.fit) + '</span>' : '';
      return '<button class="tok' + (sel ? ' sel' : '') + '" ' + (interactive ? 'data-act="slot" data-i="' + i + '"' : 'data-act="nav" data-v="tactics"') + ' style="left:' + s.x + '%;top:' + (98.9 - s.y * 0.978) + '%" aria-label="' + esc(s.role + ': ' + p.name + ', ' + e) + '">' + shirt(c.colours, p.num) + warn + '<span class="tn">' + esc(sname(p)) + '</span><span class="te ' + (f >= 0.97 ? 'g' : f >= 0.86 ? 'a' : 'b') + '">' + s.role + ' ' + e + '</span></button>';
    }).join('');
    return '<div class="pitch v">' + pitchLines(false) + toks + '</div>';
  }

  /* ---------------- home ---------------- */
  function vHome() {
    const c = myClub();
    const nf = E.nextUserFixture(st);
    return '<div class="cols home"><div class="col-main">' + nextCard(nf) + '<section class="panel"><div class="ph"><h2>Your starting XI</h2><button class="btn small" data-act="nav" data-v="tactics">Edit team</button></div><div class="pitch-box">' + pitchView(false) + '</div><p class="mute small">' + c.formation + ', ' + E.MENT[c.ment].label.toLowerCase() + ', ' + E.PRESS[c.press].label.toLowerCase() + '.</p></section></div>' +
      '<div class="col-side">' + miniTable() + formPanel() + boardPanel() + newsPanel() + '</div></div>';
  }
  function nextCard(f) {
    if (!f) return '<section class="panel next"><h2>Season complete</h2><p>No fixtures left. Press Continue for the season review.</p></section>';
    const home = f.h === st.userClub;
    const opp = home ? f.a : f.h;
    const ms = myStrength(), os = oppStrength(opp).s;
    const today = f.day === st.day;
    const t = E.table(st);
    const op = st.fixtures.some(x => x.done) ? t.find(r => r.id === opp) : null;
    const sideHtml = id => '<div class="vs-side">' + badge(club(id), 64) + '<div class="vs-name">' + esc(club(id).name) + '</div><div class="mute small">' + (st.fixtures.some(x => x.done) ? E.ordinal(t.find(r => r.id === id).pos) + ', ' + t.find(r => r.id === id).pts + ' pts' : 'Squad ' + E.clubPower(st, club(id)).toFixed(1)) + '</div>' + formChips(id) + '</div>';
    const H = f.h, A = f.a;
    const sH = H === st.userClub ? ms : os, sA = A === st.userClub ? ms : os;
    return '<section class="panel next"><div class="ph"><h2>' + (today ? 'Match day' : 'Next match') + '</h2><span class="mute">Matchweek ' + f.r + ', ' + E.fmtDate(f.day, 'day') + '</span></div>' +
      '<div class="vs">' + sideHtml(H) + '<div class="vs-mid"><span class="vs-v">v</span><span class="mute small">' + esc(club(H).stadium) + '</span></div>' + sideHtml(A) + '</div>' +
      strengthBars(sH, sA) +
      '<div class="row-btns">' + (today ? '<button class="btn primary" data-act="continue">Go to match day</button>' : '<button class="btn" data-act="nav" data-v="tactics">Team and tactics</button><button class="btn primary" data-act="continue">Continue' + chevron + '</button>') + '</div>' +
      (op ? '<p class="mute small">' + esc(club(opp).name) + ' have scored ' + op.gf + ' and conceded ' + op.ga + ' in ' + op.p + ' games.</p>' : '') + '</section>';
  }
  function miniTable() {
    const t = E.table(st);
    const me = t.findIndex(r => r.id === st.userClub);
    let a = Math.max(0, me - 3); const b = Math.min(t.length, a + 7); a = Math.max(0, b - 7);
    return '<section class="panel"><div class="ph"><h2>League</h2><button class="btn small" data-act="nav" data-v="table">Full table</button></div><table class="tbl compact"><thead><tr><th class="n">#</th><th>Club</th><th class="n">P</th><th class="n">GD</th><th class="n">Pts</th></tr></thead><tbody>' +
      t.slice(a, b).map(r => '<tr class="' + (r.id === st.userClub ? 'mine' : '') + '"><td class="n">' + r.pos + '</td><td>' + clubLink(r.id, 18) + '</td><td class="n">' + r.p + '</td><td class="n">' + (r.gd > 0 ? '+' : '') + r.gd + '</td><td class="n b">' + r.pts + '</td></tr>').join('') + '</tbody></table></section>';
  }
  function formPanel() {
    const res = st.fixtures.filter(f => f.done && (f.h === st.userClub || f.a === st.userClub)).sort((x, y) => y.day - x.day).slice(0, 5);
    if (!res.length) return '';
    return '<section class="panel"><div class="ph"><h2>Recent results</h2><button class="btn small" data-act="nav" data-v="fixtures">Fixtures</button></div><ul class="results">' + res.map(f => {
      const r = resultFor(f, st.userClub), opp = f.h === st.userClub ? f.a : f.h;
      return '<li><button class="res" data-act="report" data-id="' + f.id + '"><i class="ch ' + r + '">' + r + '</i><span>' + (f.h === st.userClub ? 'v ' : 'at ') + esc(club(opp).name) + '</span><b>' + f.hg + '-' + f.ag + '</b></button></li>';
    }).join('') + '</ul></section>';
  }
  function confWord(v) { return v >= 70 ? 'Secure' : v >= 45 ? 'Stable' : v >= 25 ? 'Uneasy' : 'Under threat'; }
  function boardPanel() {
    const c = myClub(), v = Math.round(st.board.conf);
    return '<section class="panel"><div class="ph"><h2>Board</h2><span class="conf ' + (v >= 45 ? 'good' : v >= 25 ? 'ok' : 'bad') + '">' + confWord(v) + '</span></div><div class="meter"><i style="width:' + v + '%"></i></div><p class="small">Target: ' + esc(E.TARGETS[c.expect].label) + '.</p></section>';
  }
  function newsPanel() {
    const ms = st.inbox.slice(0, 4);
    return '<section class="panel"><div class="ph"><h2>Inbox</h2><button class="btn small" data-act="nav" data-v="inbox">All messages</button></div><ul class="news">' + ms.map(m => '<li><button data-act="openmsg" data-id="' + m.id + '" class="' + (m.read ? '' : 'unread') + '"><b>' + esc(m.subj) + '</b><span class="mute small">' + esc(m.from) + ', ' + E.fmtDate(m.day, 'short') + '</span></button></li>').join('') + '</ul></section>';
  }

  /* ---------------- squad ---------------- */
  const SQ_COLS = [
    ['num', 'No.', p => p.num, p => p.num, 'n'],
    ['name', 'Name', p => p.name, p => '<button class="pn" data-act="player" data-id="' + p.id + '">' + esc(p.name) + '</button>', 'name'],
    ['pos', 'Pos', p => E.POS_ORDER[p.pos] * 100 - p.ovr, p => p.pos + (p.alt && p.alt.length ? '<span class="alt">' + p.alt.join(' ') + '</span>' : ''), ''],
    ['age', 'Age', p => age(p), p => age(p), 'n'],
    ['nat', 'Nat', p => p.nat, p => esc(p.nat), ''],
    ['ovr', 'Rtg', p => -p.ovr, p => rat(p.ovr), 'n'],
    ['pot', 'Pot', p => -p.pot, p => '<span class="mute">' + p.pot + '</span>', 'n'],
    ['fit', 'Cond', p => -p.fit, p => fitBar(p.fit), ''],
    ['mor', 'Morale', p => -p.mor, p => '<span class="mor ' + moraleCls(p.mor) + '">' + moraleWord(p.mor) + '</span>', ''],
    ['ap', 'Apps', p => -p.s.ap, p => p.s.ap, 'n'],
    ['g', 'Gls', p => -p.s.g, p => p.s.g, 'n'],
    ['a', 'Ast', p => -p.s.a, p => p.s.a, 'n'],
    ['avg', 'Avg', p => -avgR(p), p => (p.s.rn ? avgR(p).toFixed(2) : '-'), 'n'],
    ['val', 'Value', p => -E.value(st, p), p => money(E.value(st, p)), 'n'],
    ['wage', 'Wage', p => -p.wage, p => wage(p.wage), 'n'],
    ['st', 'Status', p => (p.inj ? 0 : p.sus ? 1 : p.listed ? 2 : 3), p => status(p), '']
  ];
  function status(p) {
    const o = [];
    if (p.inj > 0) o.push('<span class="tag inj" title="' + esc(p.injName) + '">Injured, ' + (p.inj > 13 ? Math.round(p.inj / 7) + ' wk' : p.inj + ' d') + '</span>');
    if (p.sus > 0) o.push('<span class="tag sus">Banned ' + p.sus + '</span>');
    if (p.listed) o.push('<span class="tag lst">Listed</span>');
    if (p.loan) o.push('<span class="tag">On loan</span>');
    const c = myClub();
    if (c.xi && c.xi.includes(p.id)) o.push('<span class="tag xi">XI</span>');
    else if (c.bench && c.bench.includes(p.id)) o.push('<span class="tag">Sub</span>');
    return o.join(' ');
  }
  function vSquad() {
    const c = myClub();
    const col = SQ_COLS.find(x => x[0] === ui.sort) || SQ_COLS[2];
    const ps = c.players.map(pl).sort((a, b) => { const x = col[2](a), y = col[2](b); return (x < y ? -1 : x > y ? 1 : 0) * ui.dir; });
    const bill = E.wageBill(st, c);
    return '<section class="panel"><div class="ph"><h2>Squad</h2><span class="mute">' + ps.length + ' players, average age ' + (ps.reduce((s, p) => s + age(p), 0) / ps.length).toFixed(1) + ', wage bill ' + wage(bill) + '</span></div>' +
      '<div class="scroll"><table class="tbl squad"><thead><tr>' + SQ_COLS.map(x => '<th class="' + x[4] + '"><button data-act="sort" data-k="' + x[0] + '" class="' + (ui.sort === x[0] ? 'on' : '') + '">' + x[1] + '</button></th>').join('') + '</tr></thead><tbody>' +
      ps.map(p => '<tr>' + SQ_COLS.map(x => '<td class="' + x[4] + '">' + x[3](p) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><p class="mute small">Select a name for details, transfer listing or release. Select a column heading to sort.</p></section>';
  }

  /* ---------------- tactics ---------------- */
  function vTactics() {
    const c = myClub();
    E.repairUserXI(st, c);
    const s = E.strengthOf(st, onPitch(c, c.xi), null, c.ment, c.press);
    const avgXI = c.xi.reduce((t, id, i) => t + (id ? pl(id).ovr * E.roleFit(pl(id), E.FORMATIONS[c.formation][i][0]) : 0), 0) / 11;
    const inSel = id => ui.sel && ui.sel.kind === 'p' && ui.sel.id === id;
    const row = (p, where) => '<li class="' + (inSel(p.id) ? 'sel' : '') + '"><button class="prow" data-act="pp" data-id="' + p.id + '"><span class="pos">' + p.pos + '</span><span class="nm">' + esc(p.name) + '</span>' + rat(p.ovr) + fitBar(p.fit) + (p.inj > 0 ? '<span class="tag inj">Inj</span>' : p.sus > 0 ? '<span class="tag sus">Ban</span>' : '') + '</button>' +
      (where === 'bench' ? '<button class="mini" data-act="unbench" data-id="' + p.id + '" aria-label="Remove ' + esc(p.name) + ' from the bench">Drop</button>' : '<button class="mini" data-act="tobench" data-id="' + p.id + '"' + (c.bench.length >= 9 || p.inj > 0 || p.sus > 0 ? ' disabled' : '') + ' aria-label="Add ' + esc(p.name) + ' to the bench">Bench</button>') + '</li>';
    const reserves = c.players.filter(id => !c.xi.includes(id) && !c.bench.includes(id)).map(pl).sort((a, b) => E.POS_ORDER[a.pos] - E.POS_ORDER[b.pos] || b.ovr - a.ovr);
    const seg = (act, opts, cur) => '<div class="seg">' + opts.map(([k, l]) => '<button data-act="' + act + '" data-k="' + k + '" class="' + (cur === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    return '<div class="cols tac"><section class="panel"><div class="ph"><h2>Starting XI</h2><span class="mute">Rated ' + avgXI.toFixed(1) + '</span></div><p class="mute small">Select a player, then another player on the pitch or in the lists, to swap them.</p><div class="pitch-box">' + pitchView(true) + '</div></section>' +
      '<div class="col-side"><section class="panel"><h2>Formation</h2><div class="seg wrap">' + E.FORMATION_LIST.map(f => '<button data-act="form" data-k="' + f + '" class="' + (c.formation === f ? 'on' : '') + '">' + f + '</button>').join('') + '</div>' +
      '<h3>Mentality</h3>' + seg('ment', Object.keys(E.MENT).map(k => [k, E.MENT[k].label]), c.ment) +
      '<h3>Pressing</h3>' + seg('press', Object.keys(E.PRESS).map(k => [k, E.PRESS[k].label]), c.press) +
      '<p class="mute small">' + tacticNote(c) + '</p></section>' +
      '<section class="panel"><div class="ph"><h2>Team strength</h2><button class="btn small" data-act="autopick">Pick best XI</button></div>' + strengthBars(s, { a: 75, m: 75, d: 75, gk: 75 }, ['You', 'League average']) + '</section>' +
      '<section class="panel"><h2>Bench <span class="mute">' + c.bench.length + ' of 9</span></h2><ul class="plist">' + c.bench.map(id => row(pl(id), 'bench')).join('') + '</ul><h2>Reserves</h2><ul class="plist">' + reserves.map(p => row(p, 'res')).join('') + '</ul></section></div></div>';
  }
  function tacticNote(c) {
    const m = { bus: 'Everyone behind the ball. Few chances at either end.', def: 'Sit deeper and protect the goal.', bal: 'No extra risk either way.', att: 'Push numbers forward and accept more risk at the back.', allout: 'Chase goals at all costs. Expect to concede chances.' }[c.ment];
    const p = { low: 'A low block saves energy but hands the opponent the ball.', mid: 'A mid block is the steady default.', high: 'A high press wins the ball back but tires legs faster.' }[c.press];
    return m + ' ' + p;
  }
  function placeInSlot(c, id, i) {
    const cur = c.xi[i];
    const j = c.xi.indexOf(id);
    if (j >= 0) { c.xi[j] = cur; c.xi[i] = id; return; }
    const b = c.bench.indexOf(id);
    if (b >= 0) { if (cur) c.bench[b] = cur; else c.bench.splice(b, 1); }
    c.xi[i] = id;
  }

  /* ---------------- fixtures and table ---------------- */
  function vFixtures() {
    const mine = st.fixtures.filter(f => f.h === st.userClub || f.a === st.userClub).sort((a, b) => a.day - b.day);
    const next = E.nextUserFixture(st);
    const r = ui.round || (next ? next.r : 38);
    const rf = st.fixtures.filter(f => f.r === r);
    return '<div class="cols"><section class="panel"><div class="ph"><h2>Your fixtures</h2><span class="mute">' + E.seasonLabel(st.season) + '</span></div><ul class="fx">' + mine.map(f => {
      const home = f.h === st.userClub, opp = home ? f.a : f.h;
      const res = f.done ? resultFor(f, st.userClub) : '';
      return '<li class="' + (next && f.id === next.id ? 'next' : '') + '"><span class="fx-d">' + E.fmtDate(f.day, 'day') + '</span><span class="fx-ha">' + (home ? 'H' : 'A') + '</span><span class="fx-o">' + clubLink(opp, 20) + '</span>' +
        (f.done ? '<button class="fx-r" data-act="report" data-id="' + f.id + '"><i class="ch ' + res + '">' + res + '</i>' + (home ? f.hg + '-' + f.ag : f.ag + '-' + f.hg) + '</button>' : '<span class="fx-r mute">MW ' + f.r + '</span>') + '</li>';
    }).join('') + '</ul></section>' +
      '<section class="panel"><div class="ph"><h2>Matchweek ' + r + '</h2><span class="pager"><button class="btn small" data-act="round" data-k="' + Math.max(1, r - 1) + '" aria-label="Previous matchweek">Prev</button><button class="btn small" data-act="round" data-k="' + Math.min(38, r + 1) + '" aria-label="Next matchweek">Next</button></span></div><p class="mute small">' + E.fmtDate(rf[0].day, 'long') + '</p><ul class="round">' + rf.map(f =>
        '<li class="' + (f.h === st.userClub || f.a === st.userClub ? 'mine' : '') + '"><span class="rh">' + esc(club(f.h).name) + crest(f.h, 18) + '</span>' + (f.done ? '<button class="sc" data-act="report" data-id="' + f.id + '">' + f.hg + '-' + f.ag + '</button>' : '<span class="sc mute">v</span>') + '<span class="ra">' + crest(f.a, 18) + esc(club(f.a).name) + '</span></li>').join('') + '</ul></section></div>';
  }
  function vTable() {
    const t = E.table(st);
    const zone = p => (p === 4 || p === 17 ? 'cut' : p === 6 || p === 7 ? 'cut-d' : '');
    return '<section class="panel"><div class="ph"><h2>Premier League ' + E.seasonLabel(st.season) + '</h2></div><div class="scroll"><table class="tbl league"><thead><tr><th class="n">#</th><th>Club</th><th class="n">P</th><th class="n">W</th><th class="n">D</th><th class="n">L</th><th class="n">GF</th><th class="n">GA</th><th class="n">GD</th><th class="n">Pts</th><th>Form</th></tr></thead><tbody>' +
      t.map(r => '<tr class="' + zone(r.pos) + (r.id === st.userClub ? ' mine' : '') + '"><td class="n">' + r.pos + '</td><td>' + clubLink(r.id, 20) + '</td><td class="n">' + r.p + '</td><td class="n">' + r.w + '</td><td class="n">' + r.d + '</td><td class="n">' + r.l + '</td><td class="n">' + r.gf + '</td><td class="n">' + r.ga + '</td><td class="n">' + (r.gd > 0 ? '+' : '') + r.gd + '</td><td class="n b">' + r.pts + '</td><td>' + r.form.map(x => '<i class="ch ' + x + '">' + x + '</i>').join('') + '</td></tr>').join('') +
      '</tbody></table></div><p class="fine">The rules under 4th, 6th and 7th mark the Champions League, Europa League and Conference League places. The bottom three go down.</p></section>';
  }

  /* ---------------- transfers ---------------- */
  function vTransfers() {
    const c = myClub();
    const f = ui.tf;
    const res = E.searchPlayers(st, f);
    const open = E.windowOpen(st);
    const sel = (id, opts, cur, lab) => '<label class="fl"><span>' + lab + '</span><select id="' + id + '" data-f="' + id + '">' + opts.map(([v, l]) => '<option value="' + v + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>';
    const listed = c.players.map(pl).filter(p => p.listed);
    const bill = E.wageBill(st, c);
    return '<div class="cols tr"><section class="panel"><div class="ph"><h2>Find players</h2><span class="mute">' + (res.length > 80 ? 'Top 80 of ' + res.length : res.length + ' found') + '</span></div>' +
      '<div class="filters">' +
      '<label class="fl grow"><span>Name or club</span><input id="q" data-f="q" class="inp" value="' + esc(f.q) + '" placeholder="Search" autocomplete="off"></label>' +
      sel('pos', [['ALL', 'Any']].concat(E.POS.map(p => [p, p])), f.pos, 'Position') +
      sel('tier', [['all', 'All'], ['pl', 'Premier League'], ['os', 'Europe']], f.tier, 'League') +
      sel('maxAge', [[0, 'Any'], [21, '21 or under'], [23, '23 or under'], [26, '26 or under'], [29, '29 or under']], f.maxAge, 'Age') +
      sel('minOvr', [[0, 'Any'], [70, '70+'], [75, '75+'], [80, '80+'], [85, '85+']], f.minOvr, 'Rating') +
      sel('maxFee', [[0, 'Any'], [5000, 'Up to 5m'], [15000, 'Up to 15m'], [30000, 'Up to 30m'], [60000, 'Up to 60m'], [100000, 'Up to 100m']], f.maxFee, 'Value') +
      sel('sort', [['ovr', 'Rating'], ['pot', 'Potential'], ['value', 'Value'], ['age', 'Youngest']], f.sort, 'Sort') + '</div>' +
      '<div class="scroll"><table class="tbl market"><thead><tr><th>Player</th><th>Pos</th><th class="n">Age</th><th class="n">Rtg</th><th class="n">Pot</th><th class="n">Value</th><th class="n">Wage</th><th></th></tr></thead><tbody>' +
      res.slice(0, 80).map(p => '<tr><td><button class="pn" data-act="player" data-id="' + p.id + '">' + esc(p.name) + '</button><span class="cl small">' + crest(p.club, 14) + esc(club(p.club).name) + '</span></td><td>' + p.pos + '</td><td class="n">' + age(p) + '</td><td class="n">' + rat(p.ovr) + '</td><td class="n mute">' + p.pot + '</td><td class="n">' + money(E.value(st, p)) + '</td><td class="n">' + wage(p.wage) + '</td><td><button class="btn small" data-act="offer" data-id="' + p.id + '"' + (open ? '' : ' disabled') + '>Offer</button></td></tr>').join('') +
      '</tbody></table></div></section>' +
      '<div class="col-side"><section class="panel"><h2>Finances</h2><div class="kv"><span>Transfer budget</span><b>' + money(c.budget) + '</b><span>Wage bill</span><b>' + wage(bill) + '</b><span>Wage budget</span><b>' + wage(c.wageBudget) + '</b></div><div class="meter thin"><i style="width:' + Math.min(100, bill / c.wageBudget * 100) + '%"></i></div>' +
      '<p class="small ' + (open ? '' : 'mute') + '">' + (open ? 'The window is open until ' + E.fmtDate(E.windowEnd(st)) + '.' : 'The window is shut. It reopens on ' + E.fmtDate(E.nextWindow(st)) + '.') + '</p></section>' +
      '<section class="panel"><h2>Your transfer list</h2>' + (listed.length ? '<ul class="plist">' + listed.map(p => '<li><button class="prow" data-act="player" data-id="' + p.id + '"><span class="pos">' + p.pos + '</span><span class="nm">' + esc(p.name) + '</span><span class="mute small">' + money(E.value(st, p)) + '</span></button></li>').join('') + '</ul>' : '<p class="mute small">No one listed. List a player from his profile and clubs will make offers while the window is open.</p>') + '</section>' +
      '<section class="panel"><h2>Latest deals</h2><ul class="deals">' + (st.deals.filter(d => !d.quiet).slice(0, 10).map(d => '<li><b>' + esc(d.name) + '</b><span class="small">' + esc(club(d.from).name) + ' to ' + esc(club(d.to).name) + ', ' + money(d.fee) + '</span></li>').join('') || '<li class="mute small">No deals yet.</li>') + '</ul></section></div></div>';
  }

  /* ---------------- inbox ---------------- */
  function vInbox() {
    const sel = st.inbox.find(m => m.id === ui.msg) || st.inbox[0];
    if (sel && !sel.read) sel.read = true;
    return '<div class="cols inbox"><section class="panel list"><h2>Inbox</h2><ul class="msgs">' + st.inbox.map(m => '<li><button data-act="msg" data-id="' + m.id + '" class="' + (sel && m.id === sel.id ? 'on ' : '') + (m.read ? '' : 'unread') + '"><span class="k k-' + m.kind + '"></span><b>' + esc(m.subj) + '</b><span class="mute small">' + esc(m.from) + ', ' + E.fmtDate(m.day, 'short') + '</span></button></li>').join('') + '</ul></section>' +
      '<section class="panel read">' + (sel ? msgBody(sel) : '<p class="mute">No messages.</p>') + '</section></div>';
  }
  function msgBody(m) {
    let actions = '';
    if (m.kind === 'offer') {
      const o = st.offers.find(x => x.id === m.offer);
      if (o && !m.done) actions = '<div class="offer-box"><div class="row-btns"><button class="btn primary" data-act="offeracc" data-id="' + o.id + '">Accept ' + money(o.fee) + '</button><button class="btn" data-act="offerrej" data-id="' + o.id + '">Reject</button></div><label class="fl"><span>Ask for (GBP m)</span><input id="counter" class="inp" type="number" min="0" step="0.5" value="' + (Math.round(o.fee * 1.25 / 500) * 0.5).toFixed(1) + '"></label><button class="btn" data-act="offerctr" data-id="' + o.id + '">Ask for more</button></div>';
      else actions = '<p class="tag">' + esc(m.done || 'Closed') + '</p>';
    }
    return '<div class="ph"><h2>' + esc(m.subj) + '</h2></div><p class="mute small">From ' + esc(m.from) + ', ' + E.fmtDate(m.day, 'long') + '</p>' + String(m.body).split('\n\n').map(x => '<p>' + esc(x).replace(/\n/g, '<br>') + '</p>').join('') + actions;
  }

  /* ---------------- stats ---------------- */
  function vStats() {
    const all = st.league.flatMap(id => club(id).players).map(pl).filter(p => p.s.ap);
    const tabs = [['g', 'Goals', p => p.s.g, p => p.s.g], ['a', 'Assists', p => p.s.a, p => p.s.a], ['avg', 'Average rating', p => (p.s.ap >= 5 ? avgR(p) : 0), p => avgR(p).toFixed(2)], ['cs', 'Clean sheets', p => (p.pos === 'GK' ? p.s.cs : 0), p => p.s.cs], ['motm', 'Player of the match', p => p.s.motm, p => p.s.motm], ['yc', 'Yellow cards', p => p.s.yc + p.s.rc * 3, p => p.s.yc + (p.s.rc ? ' + ' + p.s.rc + ' red' : '')]];
    const t = tabs.find(x => x[0] === ui.stat) || tabs[0];
    const list = all.filter(p => t[2](p) > 0).sort((a, b) => t[2](b) - t[2](a) || b.s.ap - a.s.ap).slice(0, 25);
    return '<section class="panel"><div class="ph"><h2>League leaders</h2></div><div class="seg wrap">' + tabs.map(x => '<button data-act="stat" data-k="' + x[0] + '" class="' + (ui.stat === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      (list.length ? '<div class="scroll"><table class="tbl"><thead><tr><th class="n">#</th><th>Player</th><th>Club</th><th class="n">Apps</th><th class="n">' + t[1] + '</th></tr></thead><tbody>' + list.map((p, i) => '<tr class="' + (p.club === st.userClub ? 'mine' : '') + '"><td class="n">' + (i + 1) + '</td><td><button class="pn" data-act="player" data-id="' + p.id + '">' + esc(p.name) + '</button></td><td>' + clubLink(p.club, 18) + '</td><td class="n">' + p.s.ap + '</td><td class="n b">' + t[3](p) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="mute">No matches played yet.</p>') + '</section>';
  }

  /* ---------------- club ---------------- */
  function vClub() {
    const c = myClub(), m = st.manager;
    const v = Math.round(st.board.conf);
    const pct = m.p ? Math.round(m.w / m.p * 100) : 0;
    return '<div class="cols"><div class="col-main">' +
      '<section class="panel"><div class="ph"><h2>' + esc(c.name) + '</h2>' + badge(c, 44) + '</div><div class="kv"><span>Ground</span><b>' + esc(c.stadium) + (c.capacity ? ' (' + c.capacity.toLocaleString('en-GB') + ')' : '') + '</b><span>Reputation</span><b>' + Math.round(c.rep) + ' of 100</b><span>Board target</span><b>' + esc(E.TARGETS[c.expect].label) + '</b><span>Board confidence</span><b>' + confWord(v) + ' (' + v + ')</b><span>Transfer budget</span><b>' + money(c.budget) + '</b><span>Wages</span><b>' + wage(E.wageBill(st, c)) + ' of ' + wage(c.wageBudget) + '</b></div></section>' +
      '<section class="panel"><h2>Manager</h2><div class="kv"><span>Name</span><b>' + esc(m.name) + '</b><span>Record</span><b>P' + m.p + ' W' + m.w + ' D' + m.d + ' L' + m.l + ' (' + pct + '% wins)</b><span>Clubs</span><b>' + m.clubs.map(x => esc(club(x.club).name)).join(', ') + '</b></div>' +
      '<h3>Honours</h3>' + (m.trophies.length ? '<ul class="honours">' + m.trophies.map(t => '<li class="' + (t.minor ? 'minor' : '') + '">' + esc(t.t) + ', ' + E.seasonLabel(t.season) + '</li>').join('') + '</ul>' : '<p class="mute small">None yet.</p>') + '</section>' +
      (st.history.length ? '<section class="panel"><h2>History</h2><table class="tbl"><thead><tr><th>Season</th><th>Your club</th><th class="n">Pos</th><th class="n">Pts</th><th>Champions</th><th>Top scorer</th></tr></thead><tbody>' + st.history.map(h => '<tr><td>' + E.seasonLabel(h.season) + '</td><td>' + esc(club(h.user).name) + '</td><td class="n">' + h.pos + '</td><td class="n">' + h.pts + '</td><td>' + esc(club(h.champ).name) + '</td><td>' + esc(h.top) + '</td></tr>').join('') + '</tbody></table></section>' : '') +
      '</div><div class="col-side"><section class="panel"><h2>Save</h2><p class="small">' + (storageOK ? 'Your career saves in this browser after every action.' : 'This browser view cannot keep saves. Copy a save code to keep your progress.') + '</p><div class="row-btns"><button class="btn" data-act="export">Copy save code</button><button class="btn" data-act="import">Load save code</button></div><div class="row-btns"><button class="btn danger" data-act="newgame">Start a new career</button></div><p class="fine">Gaffer version ' + VERSION + '</p></section></div></div>';
  }

  /* ---------------- match day ---------------- */
  function vMatchday() {
    const f = E.todaysUserFixture(st);
    if (!f) { view = 'home'; return vHome(); }
    const c = myClub();
    const changed = E.repairUserXI(st, c);
    const opp = f.h === st.userClub ? f.a : f.h;
    const o = oppStrength(opp);
    const ms = E.strengthOf(st, onPitch(c, c.xi), null, c.ment, c.press);
    const sH = f.h === st.userClub ? ms : o.s, sA = f.h === st.userClub ? o.s : ms;
    const oc = club(opp);
    const oxi = o.xi.map(pl).filter(Boolean);
    const danger = oxi.slice().sort((a, b) => b.ovr - a.ovr)[0];
    const tired = c.xi.map(pl).filter(p => p && p.fit < 78);
    const lineup = (ids, cl, formation) => '<ol class="lineup">' + ids.map((id, i) => { const p = pl(id); if (!p) return ''; const role = E.FORMATIONS[formation][i][0]; return '<li><span class="pos">' + role + '</span><span class="nm">' + esc(p.name) + '</span>' + rat(Math.round(p.ovr * E.roleFit(p, role))) + '</li>'; }).join('') + '</ol>';
    let tip;
    const diff = (ms.a + ms.m + ms.d) - (o.s.a + o.s.m + o.s.d);
    if (diff > 9) tip = 'We are clear favourites. A positive approach should take the game to them.';
    else if (diff < -9) tip = 'They are stronger on paper. Keeping it tight and hitting them on the break could frustrate them.';
    else tip = 'This one looks evenly matched. Small details will decide it.';
    tip += ' Watch out for ' + danger.name + ' (' + danger.ovr + ').';
    if (tired.length) tip += ' ' + tired.map(p => sname(p)).join(', ') + (tired.length > 1 ? ' are' : ' is') + ' short of fitness.';
    return '<section class="panel next"><div class="ph"><h2>Match day</h2><span class="mute">Matchweek ' + f.r + ', ' + esc(club(f.h).stadium) + '</span></div>' +
      '<div class="vs"><div class="vs-side">' + badge(club(f.h), 72) + '<div class="vs-name">' + esc(club(f.h).name) + '</div>' + formChips(f.h) + '</div><div class="vs-mid"><span class="vs-v">v</span></div><div class="vs-side">' + badge(club(f.a), 72) + '<div class="vs-name">' + esc(club(f.a).name) + '</div>' + formChips(f.a) + '</div></div>' +
      strengthBars(sH, sA) + '<p class="tip"><b>Assistant manager.</b> ' + esc(tip) + '</p>' +
      (changed.length ? '<p class="warn">Changes forced by injuries or suspensions: ' + changed.map(id => esc(pl(id).name)).join(', ') + ' come into the side.</p>' : '') +
      '<div class="row-btns center"><button class="btn primary big" data-act="kickoff">Kick off</button><button class="btn" data-act="instant">Instant result</button><button class="btn" data-act="nav" data-v="tactics">Change team</button></div></section>' +
      '<div class="cols two"><section class="panel"><h2>' + esc(c.name) + ' <span class="mute">' + c.formation + '</span></h2>' + lineup(c.xi, c, c.formation) + '</section><section class="panel"><h2>' + esc(oc.name) + ' <span class="mute">' + oc.formation + ', expected</span></h2>' + lineup(o.xi, oc, oc.formation) + '</section></div>';
  }

  /* ---------------- live match ---------------- */
  function startMatch(instant) {
    const fx = E.todaysUserFixture(st);
    if (!fx) return;
    const m = E.createMatch(st, fx);
    const others = E.otherMatches(st);
    live = { m, others, fx, k: fx.h === st.userClub ? 'h' : 'a', timer: null, paused: false, feed: [], last: {} };
    if (instant) { E.simulate(st, m); endMatch(); return; }
    render();
    schedule(600);
  }
  function schedule(ms) { clearTimeout(live.timer); live.timer = setTimeout(tick, ms == null ? SPEEDS[ui.speed].ms : ms); }
  function tick() {
    if (!live || live.paused || live.m.phase === 'ft' || live.m.phase === 'ht') return;
    const evs = E.step(st, live.m);
    updateLive(evs);
    if (live.m.phase === 'ht' || live.m.phase === 'ft') { updateControls(); return; }
    schedule(SPEEDS[ui.speed].ms * (evs.some(e => e.type === 'goal') ? 4 : 1));
  }
  function skipToEnd() {
    const m = live.m;
    m.autoUser = true;
    let evs = [], g = 0;
    while (m.phase !== 'ft' && g++ < 400) { if (m.phase === 'ht') m.phase = 'ht'; evs = evs.concat(E.step(st, m)); }
    updateLive(evs, true);
    updateControls();
  }
  function endMatch() {
    clearTimeout(live.timer);
    const { m, others, fx } = live;
    E.applyMatch(st, m);
    for (const o of others) E.applyMatch(st, o);
    E.afterMatchDay(st);
    live = null;
    view = 'home';
    save();
    render();
    openReport(fx.id, true);
  }
  function vLive() {
    const { m, fx } = live;
    const [kh, ka] = kits(fx.h, fx.a);
    live.kits = [kh, ka];
    const dots = s => s.on.map((x, i) => '<i class="pd ' + (s === m.h ? 'h' : 'a') + '" id="pd-' + (s === m.h ? 'h' : 'a') + i + '" style="background:' + (s === m.h ? kh : ka) + ';border-color:' + inkOn(s === m.h ? kh : ka) + '"></i>').join('');
    return '<div class="live"><header class="score"><div class="score-in"><div class="sc-side">' + badge(club(fx.h), 44) + '<span class="sc-n">' + esc(club(fx.h).name) + '</span></div><div class="sc-mid"><div class="sc-g"><span id="gh">0</span><span class="dash">-</span><span id="ga">0</span></div><div id="clock" class="clock">0\'</div></div><div class="sc-side r"><span class="sc-n">' + esc(club(fx.a).name) + '</span>' + badge(club(fx.a), 44) + '</div></div></header>' +
      '<div class="live-body"><div class="live-grid"><div class="live-main"><div class="pitch h" id="lp">' + pitchLines(true) + dots(m.h) + dots(m.a) + '<i class="ball" id="ball"></i><div class="flash" id="flash" hidden></div></div>' +
      '<div class="ctrl" id="ctrl"></div><section class="panel"><h2>Match stats</h2><div id="stats"></div></section></div>' +
      '<div class="live-side"><section class="panel feedp"><h2>Commentary</h2><ol class="feed" id="feed"></ol></section><section class="panel"><h2>Around the grounds</h2><ul class="grounds" id="grounds"></ul></section></div></div></div></div>';
  }
  function iconFor(e) {
    if (e.type === 'goal') return '<i class="ic goal"></i>';
    if (e.type === 'yellow') return '<i class="ic yc"></i>';
    if (e.type === 'red') return '<i class="ic rcd"></i>';
    if (e.type === 'sub') return '<i class="ic sub"></i>';
    if (e.type === 'injury') return '<i class="ic inj"></i>';
    if (e.type === 'var') return '<i class="ic var"></i>';
    return '<i class="ic"></i>';
  }
  function updateLive(evs, bulk) {
    if (!live) return;
    const { m, fx } = live;
    const $ = id => document.getElementById(id);
    if (!$('gh')) return;
    $('gh').textContent = m.h.goals; $('ga').textContent = m.a.goals;
    $('clock').textContent = m.phase === 'ht' ? 'Half-time' : m.phase === 'ft' ? 'Full-time' : m.phase === 'pre' ? 'Kick-off' : m.label + '\'';
    const feed = $('feed');
    const show = bulk ? evs.filter(e => ['goal', 'red', 'ht', 'ft', 'var', 'injury'].includes(e.type)) : evs;
    for (const e of show) {
      const li = document.createElement('li');
      li.className = 'ev ' + e.type + (e.k ? ' t' + e.k : '');
      if (e.k) { const kc = live.kits[e.k === 'h' ? 0 : 1]; li.style.setProperty('--tc', kc); li.style.setProperty('--tci', inkOn(kc)); }
      li.innerHTML = '<span class="ev-m">' + (e.type === 'ko' || e.type === 'ht' || e.type === 'ft' ? '' : esc(e.label) + '\'') + '</span>' + iconFor(e) + '<span class="ev-t">' + (e.type === 'goal' ? '<b>Goal, ' + esc(club(m[e.k].club).name) + '.</b> ' : '') + esc(e.text) + '</span>';
      feed.insertBefore(li, feed.firstChild);
    }
    while (feed.children.length > 120) feed.removeChild(feed.lastChild);
    // players and ball
    const pos = (s, i, side) => {
      const x = s.on[i];
      const y = x.y, lat = x.x;
      const shift = (m.ball - 50) * 0.45 * (y / 100);
      const left = side === 'h' ? 4 + y * 0.6 + shift : 100 - (4 + y * 0.6 - shift);
      const top = side === 'h' ? lat : 100 - lat;
      return [Math.max(3, Math.min(97, left)), Math.max(5, Math.min(95, top))];
    };
    for (const side of ['h', 'a']) {
      const S = m[side];
      S.on.forEach((x, i) => {
        const el = $('pd-' + side + i);
        if (!el) return;
        if (!x.pid) { el.style.opacity = '0'; return; }
        el.style.opacity = '1';
        const [l, t] = pos(S, i, side);
        el.style.left = l + '%'; el.style.top = t + '%';
      });
    }
    const ball = $('ball');
    if (ball) {
      if (!live.by || evs.length) live.by = 25 + Math.random() * 50;
      ball.style.left = Math.max(2, Math.min(98, m.ball)) + '%';
      ball.style.top = (m.phase === 'ht' || m.phase === 'ft' || m.phase === 'pre' ? 50 : live.by) + '%';
    }
    const goal = evs.filter(e => e.type === 'goal').pop();
    if (goal && !bulk) {
      const fl = $('flash');
      const col = live.kits[goal.k === 'h' ? 0 : 1];
      fl.style.setProperty('--fc', col);
      fl.style.color = inkOn(col);
      fl.innerHTML = '<b>Goal</b><span>' + esc(pl(goal.pid).name) + '</span>';
      fl.hidden = false;
      clearTimeout(live.flashT);
      live.flashT = setTimeout(() => { if ($('flash')) $('flash').hidden = true; }, 2600);
    }
    // stats
    const pt = m.pt[0] + m.pt[1];
    const possH = pt ? Math.round(m.pt[0] / pt * 100) : 50;
    const row = (l, a, b, fmt) => { const t = (+a) + (+b); const pa = t ? (+a) / t * 100 : 50; return '<div class="st"><span class="n">' + (fmt ? fmt(a) : a) + '</span><span class="st-l">' + l + '</span><span class="n">' + (fmt ? fmt(b) : b) + '</span><span class="st-bar"><i style="width:' + pa + '%;background:' + live.kits[0] + '"></i><i style="width:' + (100 - pa) + '%;background:' + live.kits[1] + '"></i></span></div>'; };
    $('stats').innerHTML = row('Possession', possH, 100 - possH, v => v + '%') + row('Shots', m.h.s.sh, m.a.s.sh) + row('On target', m.h.s.sot, m.a.s.sot) + row('Expected goals', m.h.s.xg, m.a.s.xg, v => (+v).toFixed(2)) + row('Corners', m.h.s.cor, m.a.s.cor) + row('Fouls', m.h.s.fl, m.a.s.fl) + row('Yellow cards', m.h.s.yc, m.a.s.yc) + row('Red cards', m.h.s.rc, m.a.s.rc);
    // other grounds
    const vis = e => {
      if (m.phase === 'ft') return true;
      if (m.phase === 'ht') return e.half === 1;
      const H = m.phase === 'second' ? 2 : 1;
      return e.half < H || (e.half === H && e.t <= m.t);
    };
    $('grounds').innerHTML = live.others.map(o => {
      const gs = o.events.filter(e => e.type === 'goal' && vis(e));
      const h = gs.filter(e => e.k === 'h').length, a = gs.length - h;
      const key = st.fixtures[o.fx].id;
      const changed = live.last[key] != null && live.last[key] !== h + ':' + a;
      live.last[key] = h + ':' + a;
      const lastG = gs[gs.length - 1];
      return '<li class="' + (changed ? 'pulse' : '') + '"><span class="gh">' + esc(club(o.h.club).short) + '</span><b>' + h + '-' + a + '</b><span class="ga">' + esc(club(o.a.club).short) + '</span><span class="mute small">' + (lastG ? esc(sname(pl(lastG.pid))) + ' ' + esc(lastG.label) + '\'' : '') + '</span></li>';
    }).join('');
    if (!document.getElementById('ctrl').children.length) updateControls();
  }
  function updateControls() {
    const el = document.getElementById('ctrl');
    if (!el || !live) return;
    const m = live.m;
    const S = m[live.k];
    let main;
    if (m.phase === 'ft') main = '<button class="btn primary big" data-act="endmatch">Match report' + chevron + '</button>';
    else if (m.phase === 'ht') main = '<button class="btn primary big" data-act="resume2">Start second half</button><button class="btn" data-act="mtac">Tactics and subs</button>';
    else main = '<button class="btn" data-act="pause">' + (live.paused ? 'Resume' : 'Pause') + '</button><button class="btn" data-act="mtac">Tactics and subs</button><button class="btn ghost" data-act="skip">Skip to full-time</button>';
    el.innerHTML = '<div class="row-btns">' + main + '</div>' + (m.phase !== 'ft' ? '<div class="seg speed" role="group" aria-label="Match speed">' + SPEEDS.map((s, i) => '<button data-act="speed" data-k="' + i + '" class="' + (ui.speed === i ? 'on' : '') + '">' + s.l + '</button>').join('') + '</div>' : '') + '<p class="mute small">Subs used ' + S.subs + ' of 5. ' + E.MENT[S.ment].label + ', ' + E.PRESS[S.press].label.toLowerCase() + '.</p>';
  }

  function liveTacticsModal() {
    const m = live.m, S = m[live.k];
    const seg = (act, opts, cur) => '<div class="seg wrap">' + opts.map(([k, l]) => '<button data-act="' + act + '" data-k="' + k + '" class="' + (cur === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    const onRows = S.on.map((x, i) => {
      if (!x.pid) return '';
      const p = pl(x.pid);
      const e = Math.round(E.eff(p, x.role, S.fit[x.pid]));
      return '<li class="' + (ui.subOut === i ? 'sel' : '') + '"><button class="prow" data-act="subout" data-k="' + i + '"><span class="pos">' + x.role + '</span><span class="nm">' + esc(p.name) + (S.pr[x.pid] && S.pr[x.pid].yc ? ' <i class="ic yc"></i>' : '') + '</span>' + rat(e) + fitBar(S.fit[x.pid]) + '</button></li>';
    }).join('');
    const benchRows = S.bench.map(id => { const p = pl(id); return '<li class="' + (ui.subIn === id ? 'sel' : '') + '"><button class="prow" data-act="subin" data-k="' + id + '"><span class="pos">' + p.pos + '</span><span class="nm">' + esc(p.name) + '</span>' + rat(p.ovr) + fitBar(S.fit[id] != null ? S.fit[id] : p.fit) + '</button></li>'; }).join('');
    return '<div class="mh"><h2>Tactics and subs</h2><button class="x" data-act="close" aria-label="Close">Close</button></div>' +
      '<h3>Mentality</h3>' + seg('mment', Object.keys(E.MENT).map(k => [k, E.MENT[k].label]), S.ment) +
      '<h3>Pressing</h3>' + seg('mpress', Object.keys(E.PRESS).map(k => [k, E.PRESS[k].label]), S.press) +
      '<h3>Shape</h3>' + seg('mform', E.FORMATION_LIST.map(f => [f, f]), S.formation) +
      '<h3>Substitutions <span class="mute">' + S.subs + ' of 5 used</span></h3><div class="cols two subs"><div><p class="mute small">Coming off</p><ul class="plist">' + onRows + '</ul></div><div><p class="mute small">Going on</p><ul class="plist">' + (benchRows || '<li class="mute small">Bench empty.</li>') + '</ul></div></div>' +
      '<div class="row-btns"><button class="btn primary" data-act="dosub"' + (ui.subOut == null || ui.subIn == null || S.subs >= 5 ? ' disabled' : '') + '>Make substitution</button><button class="btn" data-act="close">Back to the match</button></div>';
  }

  /* ---------------- reports, players, offers ---------------- */
  function openReport(fid, fresh) { ui.modal = { kind: 'report', fid, fresh }; renderModal(); }
  function reportHtml(fid, fresh) {
    const f = st.fixtures[fid];
    if (!f || !f.rep) return '<p>No report.</p>';
    const R = f.rep;
    const scorers = k => R.ev.filter(e => e[1] === k && (e[2] === 'g' || e[2] === 'pen')).map(e => esc(sname(pl(e[3]))) + ' ' + e[0] + '\'' + (e[2] === 'pen' ? ' (pen)' : '')).join(', ') || '<span class="mute">None</span>';
    const reds = R.ev.filter(e => e[2] === 'r').map(e => esc(sname(pl(e[3]))) + ' ' + e[0] + '\'');
    const motm = R.motm ? pl(R.motm) : null;
    const k = f.h === st.userClub ? 'h' : f.a === st.userClub ? 'a' : 'h';
    const rows = R.r[k].slice().sort((a, b) => b[1] - a[1]).map(([id, r, role]) => '<li><span class="pos">' + role + '</span><span class="nm">' + esc(pl(id).name) + (+id === +R.motm ? ' <span class="tag xi">Player of the match</span>' : '') + '</span><b class="mr ' + (r >= 7.5 ? 'hi' : r >= 6.5 ? 'md' : 'lo') + '">' + r.toFixed(1) + '</b></li>').join('');
    const s = R.s;
    const others = fresh ? st.fixtures.filter(x => x.day === f.day && x.id !== f.id) : [];
    return '<div class="mh"><h2>Match report</h2><button class="x" data-act="close">Close</button></div>' +
      '<div class="rep-score"><div>' + badge(club(f.h), 48) + '<b>' + esc(club(f.h).name) + '</b><span class="small">' + scorers('h') + '</span></div><div class="rep-g">' + f.hg + '-' + f.ag + '</div><div>' + badge(club(f.a), 48) + '<b>' + esc(club(f.a).name) + '</b><span class="small">' + scorers('a') + '</span></div></div>' +
      (reds.length ? '<p class="small">Sent off: ' + reds.join(', ') + '</p>' : '') +
      (motm ? '<p class="small">Player of the match: <b>' + esc(motm.name) + '</b> (' + esc(club(motm.club) ? club(motm.club).name : '') + ')</p>' : '') +
      '<table class="tbl compact rep-st"><tbody><tr><td class="n">' + R.poss + '%</td><td>Possession</td><td class="n">' + (100 - R.poss) + '%</td></tr><tr><td class="n">' + s[0].sh + '</td><td>Shots</td><td class="n">' + s[1].sh + '</td></tr><tr><td class="n">' + s[0].sot + '</td><td>On target</td><td class="n">' + s[1].sot + '</td></tr><tr><td class="n">' + s[0].xg.toFixed(2) + '</td><td>Expected goals</td><td class="n">' + s[1].xg.toFixed(2) + '</td></tr></tbody></table>' +
      '<h3>' + esc(club(k === 'h' ? f.h : f.a).name) + ' ratings</h3><ul class="ratings">' + rows + '</ul>' +
      (others.length ? '<h3>Elsewhere</h3><ul class="round">' + others.map(x => '<li><span class="rh">' + esc(club(x.h).name) + '</span><span class="sc">' + (x.done ? x.hg + '-' + x.ag : 'v') + '</span><span class="ra">' + esc(club(x.a).name) + '</span></li>').join('') + '</ul>' : '') +
      '<div class="row-btns"><button class="btn primary" data-act="close">Continue</button></div>';
  }

  function playerHtml(id) {
    const p = pl(id);
    if (!p || !p.club) return '<p>Player not found.</p>';
    const c = club(p.club);
    const mine = p.club === st.userClub;
    const val = E.value(st, p);
    const hist = p.hist.slice(0, 6);
    let actions;
    if (mine) {
      actions = '<button class="btn" data-act="list" data-id="' + p.id + '">' + (p.listed ? 'Remove from transfer list' : 'Add to transfer list') + '</button><button class="btn danger" data-act="release" data-id="' + p.id + '">Release</button>';
    } else {
      const ask = E.untouchable(st, p) ? 'Not for sale' : 'Asking price about ' + money(E.askingPrice(st, p));
      actions = '<span class="mute small">' + ask + '</span><button class="btn primary" data-act="offer" data-id="' + p.id + '"' + (E.windowOpen(st) ? '' : ' disabled') + '>Make an offer</button>';
    }
    return '<div class="mh"><h2>' + esc(p.name) + '</h2><button class="x" data-act="close">Close</button></div>' +
      '<div class="pcard" style="' + themeVars(c.colours) + '"><div class="pc-shirt">' + shirt(c.colours, p.num) + '</div><div class="pc-main"><div class="pc-ovr">' + rat(p.ovr) + '<span class="mute small">potential ' + p.pot + '</span></div><div>' + esc(E.POS_NAME[p.pos]) + (p.alt && p.alt.length ? ', also ' + p.alt.join(', ') : '') + '</div><div class="mute small">' + clubLink(p.club, 16) + '</div></div></div>' +
      '<div class="kv"><span>Age</span><b>' + age(p) + '</b><span>Nation</span><b>' + esc(p.nat) + '</b><span>Value</span><b>' + money(val) + '</b><span>Wage</span><b>' + wage(p.wage) + '</b>' +
      (c.tier !== 'os' ? '<span>Condition</span><b>' + Math.round(p.fit) + '%</b><span>Morale</span><b>' + moraleWord(p.mor) + '</b>' : '') + '</div>' +
      (status(p) ? '<p>' + status(p) + (p.inj > 0 ? ' <span class="small">' + esc(p.injName) + '</span>' : '') + '</p>' : '') +
      (p.s.ap ? '<h3>This season</h3><div class="kv"><span>Apps</span><b>' + p.s.ap + '</b><span>Goals</span><b>' + p.s.g + '</b><span>Assists</span><b>' + p.s.a + '</b><span>Average rating</span><b>' + avgR(p).toFixed(2) + '</b>' + (p.pos === 'GK' ? '<span>Clean sheets</span><b>' + p.s.cs + '</b>' : '') + '</div>' : '') +
      (p.form.length ? '<p class="small">Last ' + p.form.length + ': ' + p.form.map(r => '<b class="mr ' + (r >= 7.5 ? 'hi' : r >= 6.5 ? 'md' : 'lo') + '">' + r.toFixed(1) + '</b>').join(' ') + '</p>' : '') +
      (hist.length ? '<h3>Career in the game</h3><table class="tbl compact"><thead><tr><th>Season</th><th>Club</th><th class="n">Apps</th><th class="n">Gls</th><th class="n">Ast</th><th class="n">Avg</th></tr></thead><tbody>' + hist.map(h => '<tr><td>' + E.seasonLabel(h.season) + '</td><td>' + esc(club(h.club) ? club(h.club).name : '') + '</td><td class="n">' + h.ap + '</td><td class="n">' + h.g + '</td><td class="n">' + h.a + '</td><td class="n">' + h.avg.toFixed(2) + '</td></tr>').join('') + '</tbody></table>' : '') +
      '<div class="row-btns">' + actions + '</div>';
  }

  function offerHtml(id, res) {
    const p = pl(id);
    const c = myClub();
    const o = ui.modal;
    if (o.fee == null) o.fee = Math.round(E.value(st, p) / 500) * 0.5;
    if (o.wage == null) o.wage = Math.round(p.wage * 1.1);
    return '<div class="mh"><h2>Offer for ' + esc(p.name) + '</h2><button class="x" data-act="close">Close</button></div>' +
      '<p>' + esc(club(p.club).name) + ', ' + p.pos + ', age ' + age(p) + ', rated ' + p.ovr + ' (potential ' + p.pot + '). Valued at ' + money(E.value(st, p)) + ', currently on ' + wage(p.wage) + '.</p>' +
      '<div class="kv"><span>Your budget</span><b>' + money(c.budget) + '</b><span>Wage room</span><b>' + wage(Math.max(0, c.wageBudget - E.wageBill(st, c))) + '</b></div>' +
      '<div class="offer-form"><label class="fl"><span>Fee (GBP m)</span><input id="ofee" class="inp" type="number" min="0" step="0.5" value="' + o.fee + '"></label><label class="fl"><span>Wage (GBP k a week)</span><input id="owage" class="inp" type="number" min="1" step="1" value="' + o.wage + '"></label></div>' +
      (res ? '<p class="resp ' + (res.ok ? 'ok' : '') + '">' + esc(res.text) + '</p>' : '') +
      '<div class="row-btns">' + (res && res.ok ? '<button class="btn primary" data-act="close">Done</button>' : '<button class="btn primary" data-act="sendoffer" data-id="' + id + '">Submit offer</button>' +
        (res && res.ask ? '<button class="btn" data-act="matchask" data-id="' + id + '">Offer ' + money(res.ask) + '</button>' : '') +
        (res && res.wage ? '<button class="btn" data-act="matchwage" data-id="' + id + '">Offer ' + wage(res.wage) + '</button>' : '')) + '</div>';
  }

  /* ---------------- season review and jobs ---------------- */
  function vSeason() {
    const S = st.lastSeason;
    if (!S) return '<p>No summary.</p>';
    const aw = S.awards;
    const awRow = (l, a, extra) => (a ? '<li><span>' + l + '</span><b>' + esc(a.name) + '</b><span class="mute small">' + esc(club(a.club).name) + ', ' + extra(a) + '</span></li>' : '');
    return '<section class="champ" style="' + themeVars(club(S.champ).colours) + '">' + badge(club(S.champ), 96) + '<div><p>' + E.seasonLabel(S.season) + ' champions</p><h1>' + esc(club(S.champ).name) + '</h1><p>Runners-up: ' + esc(club(S.runner).name) + '. Relegated: ' + S.relegated.map(id => esc(club(id).name)).join(', ') + '.</p></div></div></section>' +
      '<div class="cols"><section class="panel"><h2>Your season</h2><p class="big-n">' + E.ordinal(S.pos) + '</p><p>' + esc(S.verdict) + '</p><div class="meter"><i style="width:' + Math.round(S.conf) + '%"></i></div><p class="small">Board confidence: ' + confWord(S.conf) + '.</p>' +
      '<div class="row-btns">' + (S.sacked ? '<button class="btn primary" data-act="nextseason">See job offers</button>' : '<button class="btn primary big" data-act="nextseason">Start ' + E.seasonLabel(S.season + 1) + chevron + '</button>') + '</div></section>' +
      '<section class="panel"><h2>Awards</h2><ul class="awards">' + awRow('Golden Boot', aw.boot, a => a.g + ' goals') + awRow('Playmaker', aw.assists, a => a.a + ' assists') + awRow('Golden Glove', aw.glove, a => a.cs + ' clean sheets') + awRow('Player of the Season', aw.potsy, a => 'average ' + a.avg.toFixed(2)) + awRow('Young Player', aw.young, a => 'average ' + a.avg.toFixed(2)) + '</ul></section></div>' +
      '<section class="panel"><h2>Final table</h2><div class="scroll"><table class="tbl compact"><tbody>' + S.table.map((r, i) => '<tr class="' + (r[0] === S.userClub ? 'mine' : '') + '"><td class="n">' + (i + 1) + '</td><td>' + clubLink(r[0], 18) + '</td><td class="n">' + (r[2] > 0 ? '+' : '') + r[2] + '</td><td class="n b">' + r[1] + '</td></tr>').join('') + '</tbody></table></div></section>';
  }
  function vJobs() {
    const offers = st.jobOffers || [];
    return '<section class="panel"><h1>Between jobs</h1><p>You are out of work. These clubs want to talk. Pick a shirt to take the job.</p><div class="kitroom jobs">' + offers.map(id => {
      const c = club(id);
      return kitTile(st, c, 'takejob', E.ordinal(E.position(st, id) || c.rank) + ' in the table. Board: ' + lowerFirst(E.TARGETS[c.expect].label));
    }).join('') + '</div><div class="row-btns"><button class="btn danger" data-act="newgame">Start a new career instead</button></div></section>';
  }

  /* ---------------- modal ---------------- */
  function renderModal(res) {
    const m = ui.modal;
    if (!m) { modalEl.hidden = true; modalEl.innerHTML = ''; return; }
    let html = '';
    if (m.kind === 'report') html = reportHtml(m.fid, m.fresh);
    else if (m.kind === 'player') html = playerHtml(m.id);
    else if (m.kind === 'offer') html = offerHtml(m.id, res || m.res);
    else if (m.kind === 'mtac') html = liveTacticsModal();
    else if (m.kind === 'confirm') html = '<div class="mh"><h2>' + esc(m.title) + '</h2></div><p>' + esc(m.text) + '</p><div class="row-btns"><button class="btn danger" data-act="confirm">' + esc(m.ok) + '</button><button class="btn" data-act="close">Cancel</button></div>';
    else if (m.kind === 'code') html = '<div class="mh"><h2>' + (m.mode === 'export' ? 'Save code' : 'Load a save code') + '</h2><button class="x" data-act="close">Close</button></div><p class="small">' + (m.mode === 'export' ? (m.copied ? 'Copied to your clipboard. ' : '') + 'Keep this text somewhere safe. Paste it back in later to restore this career.' : 'Paste a save code below.') + '</p><textarea id="code" class="code" rows="8"' + (m.mode === 'export' ? ' readonly' : '') + '>' + (m.mode === 'export' ? esc(JSON.stringify(st)) : '') + '</textarea>' + (m.err ? '<p class="warn">' + esc(m.err) + '</p>' : '') + '<div class="row-btns">' + (m.mode === 'import' ? '<button class="btn primary" data-act="doimport">Load career</button>' : '') + '<button class="btn" data-act="close">Close</button></div>';
    modalEl.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    modalEl.hidden = false;
  }
  function closeModal() {
    const wasTac = ui.modal && ui.modal.kind === 'mtac';
    ui.modal = null; ui.subOut = null; ui.subIn = null;
    renderModal();
    if (wasTac && live) { if (live.m.phase === 'first' || live.m.phase === 'second' || live.m.phase === 'pre') { live.paused = false; schedule(300); } updateControls(); }
  }

  /* ---------------- actions ---------------- */
  function doContinue() {
    if (st.phase === 'end' || st.phase === 'sacked') { render(); return; }
    if (E.todaysUserFixture(st)) { view = 'matchday'; render(); return; }
    const r = E.advance(st);
    save();
    if (r === 'match') view = 'matchday';
    else if (r === 'message') { const m = st.inbox.find(x => x.stop && !x.read); view = 'inbox'; ui.msg = m ? m.id : null; }
    render();
    window.scrollTo(0, 0);
  }

  const A = {
    pick(d) {
      const inp = document.getElementById('mgr');
      const name = (inp && inp.value.trim()) || 'The Gaffer';
      st = E.newGame(D, d.id, name);
      preview = null; view = 'home'; ui.msg = null;
      save(); render(); window.scrollTo(0, 0);
    },
    resume() { st = loadSave(); view = 'home'; render(); },
    continue: doContinue,
    nav(d) { view = d.v; ui.sel = null; render(); window.scrollTo(0, 0); },
    sort(d) { if (ui.sort === d.k) ui.dir = -ui.dir; else { ui.sort = d.k; ui.dir = 1; } render(); },
    player(d) { ui.modal = { kind: 'player', id: +d.id }; renderModal(); },
    slot(d) {
      const c = myClub(), i = +d.i;
      if (!ui.sel) ui.sel = { kind: 'slot', i };
      else if (ui.sel.kind === 'slot') {
        if (ui.sel.i !== i) { const t = c.xi[i]; c.xi[i] = c.xi[ui.sel.i]; c.xi[ui.sel.i] = t; }
        ui.sel = null;
      } else { placeInSlot(c, ui.sel.id, i); ui.sel = null; }
      save(); render();
    },
    pp(d) {
      const c = myClub(), id = +d.id;
      if (ui.sel && ui.sel.kind === 'slot') { placeInSlot(c, id, ui.sel.i); ui.sel = null; }
      else if (ui.sel && ui.sel.kind === 'p' && ui.sel.id !== id) {
        const a = ui.sel.id, ba = c.bench.indexOf(a), bb = c.bench.indexOf(id);
        if (ba >= 0 && bb < 0) c.bench[ba] = id; else if (bb >= 0 && ba < 0) c.bench[bb] = a;
        ui.sel = null;
      } else ui.sel = ui.sel && ui.sel.id === id ? null : { kind: 'p', id };
      save(); render();
    },
    tobench(d) { const c = myClub(); if (c.bench.length < 9) c.bench.push(+d.id); save(); render(); },
    unbench(d) { const c = myClub(); c.bench = c.bench.filter(x => x !== +d.id); save(); render(); },
    form(d) {
      const c = myClub();
      const pool = c.xi.filter(Boolean).map(pl);
      c.formation = d.k;
      c.xi = E.pickXI(st, c, d.k, { pool, fatigue: false });
      save(); render();
    },
    ment(d) { myClub().ment = d.k; save(); render(); },
    press(d) { myClub().press = d.k; save(); render(); },
    autopick() { E.autoPickUser(st, myClub()); ui.sel = null; save(); render(); toast('Best available XI selected.'); },
    round(d) { ui.round = +d.k; render(); },
    report(d) { openReport(+d.id, false); },
    msg(d) { ui.msg = +d.id; render(); },
    openmsg(d) { ui.msg = +d.id; view = 'inbox'; render(); },
    stat(d) { ui.stat = d.k; render(); },
    offer(d) { ui.modal = { kind: 'offer', id: +d.id }; renderModal(); },
    sendoffer(d) {
      const fee = Math.round(parseFloat(document.getElementById('ofee').value || '0') * 1000);
      const w = Math.round(parseFloat(document.getElementById('owage').value || '0'));
      ui.modal.fee = fee / 1000; ui.modal.wage = w;
      const res = E.bid(st, +d.id, fee, w);
      ui.modal.res = res;
      if (res.ok) { save(); render(); toast(res.text); }
      renderModal(res);
    },
    matchask(d) { ui.modal.fee = ui.modal.res.ask / 1000; renderModal(); },
    matchwage(d) { ui.modal.wage = ui.modal.res.wage; renderModal(); },
    list(d) { const p = pl(+d.id); p.listed = !p.listed; save(); render(); renderModal(); toast(p.listed ? p.name + ' is on the transfer list.' : p.name + ' is off the transfer list.'); },
    release(d) { const p = pl(+d.id); ui.modal = { kind: 'confirm', title: 'Release ' + p.name + '?', text: 'His contract will be paid off at a cost of ' + money(Math.round(p.wage * 20)) + ' from your transfer budget. This cannot be undone.', ok: 'Release him', then: () => { const r = E.release(st, p.id); toast(r.text); save(); render(); } }; renderModal(); },
    confirm() { const f = ui.modal.then; ui.modal = null; renderModal(); f && f(); },
    close: closeModal,
    offeracc(d) { const r = E.respondOffer(st, +d.id, 'accept'); toast(r.text); save(); render(); },
    offerrej(d) { const r = E.respondOffer(st, +d.id, 'reject'); toast(r.text); save(); render(); },
    offerctr(d) { const v = Math.round(parseFloat(document.getElementById('counter').value || '0') * 1000); const r = E.respondOffer(st, +d.id, 'counter', v); toast(r.text); save(); render(); },
    kickoff() { startMatch(false); },
    instant() { startMatch(true); },
    pause() { live.paused = !live.paused; if (!live.paused) schedule(200); updateControls(); },
    resume2() {
      // the tick loop stands still at half-time, so kick off the second half here
      live.paused = false;
      if (live.m.phase === 'ht') updateLive(E.step(st, live.m));
      schedule(300); updateControls();
    },
    speed(d) { ui.speed = +d.k; updateControls(); },
    skip() { live.paused = true; clearTimeout(live.timer); skipToEnd(); },
    endmatch() { endMatch(); },
    mtac() { if (live.m.phase !== 'ht') live.paused = true; clearTimeout(live.timer); ui.modal = { kind: 'mtac' }; ui.subOut = null; ui.subIn = null; renderModal(); updateControls(); },
    mment(d) { live.m[live.k].ment = d.k; renderModal(); },
    mpress(d) { live.m[live.k].press = d.k; renderModal(); },
    mform(d) { E.changeShape(st, live.m, live.k, d.k); ui.subOut = null; renderModal(); },
    subout(d) { ui.subOut = +d.k; renderModal(); },
    subin(d) { ui.subIn = +d.k; renderModal(); },
    dosub() {
      const evs = E.userSub(st, live.m, live.k, ui.subOut, ui.subIn);
      ui.subOut = null; ui.subIn = null;
      if (evs) updateLive(evs);
      renderModal();
    },
    nextseason() { E.startNextSeason(st); view = 'home'; save(); render(); window.scrollTo(0, 0); },
    takejob(d) { E.acceptJob(st, d.id); view = 'home'; save(); render(); toast('Welcome to ' + club(d.id).name + '.'); },
    newgame() { ui.modal = { kind: 'confirm', title: 'Start a new career?', text: 'Your current career will be overwritten. Copy a save code first if you want to keep it.', ok: 'Start again', then: () => { st = null; live = null; try { localStorage.removeItem(KEY); } catch (e) { /* storage unavailable */ } view = 'home'; render(); } }; renderModal(); },
    export() {
      ui.modal = { kind: 'code', mode: 'export' };
      try { navigator.clipboard.writeText(JSON.stringify(st)).then(() => { if (ui.modal && ui.modal.kind === 'code') { ui.modal.copied = true; renderModal(); } }).catch(() => {}); } catch (e) { /* clipboard refused */ }
      renderModal();
    },
    import() { ui.modal = { kind: 'code', mode: 'import' }; renderModal(); },
    doimport() {
      try {
        const s = JSON.parse(document.getElementById('code').value);
        if (!s || s.v !== 1 || !s.clubs || !s.players) throw new Error('bad');
        st = s; live = null; ui.modal = null; renderModal(); view = 'home'; save(); render(); toast('Career loaded.');
      } catch (e) { ui.modal.err = 'That does not look like a Gaffer save code.'; renderModal(); }
    }
  };

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]');
    if (!t) { if (e.target === modalEl && ui.modal && ui.modal.kind !== 'mtac') closeModal(); return; }
    if (t.disabled) return;
    const f = A[t.dataset.act];
    if (f) { e.preventDefault(); f(t.dataset, t); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset && t.dataset.f && st) {
      const k = t.dataset.f;
      ui.tf[k] = k === 'q' || k === 'pos' || k === 'tier' || k === 'sort' ? t.value : +t.value;
      render();
    }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q' && st) {
      ui.tf.q = t.value;
      clearTimeout(ui.qT);
      ui.qT = setTimeout(() => { render(); const q = document.getElementById('q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250);
    }
    if (t.id === 'mgr') ui.mgr = t.value;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.modal) closeModal();
    if (e.key === ' ' && live && !ui.modal && document.activeElement === document.body) { e.preventDefault(); A.pause(); }
  });

  /* ---------------- boot ---------------- */
  function start(data) {
    if (data && data.st && data.st.v === 1) st = data.st;
    else { const s = loadSave(); if (s && s.v === 1 && s.clubs) st = s; }
    // Developer hook: index.html#demo-<club-slug> starts a quick career for screenshots
    const h = location.hash.slice(1);
    const demo = h.indexOf('demo-') === 0 ? h.slice(5).split('--') : null;
    if (!st && demo && D.league.some(c => c.slug === demo[0])) {
      st = E.newGame(D, demo[0], 'Demo Manager');
      for (let i = 0; i < 40 && st.fixtures.filter(f => f.done).length < 40; i++) {
        const r = E.advance(st);
        if (r === 'match') { const fx = E.todaysUserFixture(st); const m = E.createMatch(st, fx); E.simulate(st, m); const o = E.otherMatches(st); E.applyMatch(st, m); o.forEach(x => E.applyMatch(st, x)); E.afterMatchDay(st); }
      }
      E.advance(st);
      if (demo[1]) view = demo[1] === 'live' ? 'matchday' : demo[1];
      if (demo[1] === 'live') { ui.speed = 2; render(); startMatch(false); return; }
      if (demo[1] === 'report') { render(); startMatch(true); return; }
      if (demo[1] === 'season') {
        for (let i = 0; i < 3000 && st.phase === 'season'; i++) {
          const r = E.advance(st);
          if (r === 'match') { const fx = E.todaysUserFixture(st); const m = E.createMatch(st, fx); E.simulate(st, m); const o = E.otherMatches(st); E.applyMatch(st, m); o.forEach(x => E.applyMatch(st, x)); E.afterMatchDay(st); }
          else if (r !== 'message') break;
        }
        view = 'home';
      }
      if (demo[1] === 'player') { render(); A.player({ id: myClub().players[3] }); return; }
      if (demo[1] === 'offer') { render(); A.offer({ id: club('chelsea').players[2] }); return; }
    }
    render();
  }
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ st }));
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
  else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
  window.addEventListener('error', ev => { const d = document.getElementById('err'); if (d) d.textContent += ev.message + ' @' + (ev.filename || '').split('/').pop() + ':' + ev.lineno + '\n'; });
})();
