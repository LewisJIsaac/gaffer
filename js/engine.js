/* Gaffer - game engine. Pure logic, no DOM.
   Works in the browser (window.GafferEngine) and in Node (module.exports). */
(function (root) {
  'use strict';
  const E = {};

  /* ---------------- random ---------------- */
  let seedState = (Date.now() ^ 0x5bd1e995) >>> 0;
  function rand() {
    seedState = (seedState + 0x6D2B79F5) >>> 0;
    let t = seedState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  E.seed = n => { seedState = (n >>> 0) || 1; };
  E.rand = rand;
  const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const r1 = x => Math.round(x * 10) / 10;
  function gauss() {
    let u = 0;
    while (u === 0) u = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  }
  function wpick(items, wf) {
    if (!items.length) return null;
    let tot = 0;
    const ws = items.map(it => { const w = Math.max(0, wf(it) || 0); tot += w; return w; });
    if (tot <= 0) return null;
    let r = rand() * tot;
    for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  E.clamp = clamp; E.pick = pick; E.ri = ri;

  /* ---------------- dates (integer day numbers, UTC) ---------------- */
  const DAY = 864e5;
  const dnum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / DAY);
  function dparts(n) {
    const t = new Date(n * DAY);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), wd: t.getUTCDay() };
  }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  E.dnum = dnum; E.dparts = dparts;
  E.fmtDate = (n, style) => {
    const p = dparts(n);
    if (style === 'short') return p.d + ' ' + MONTHS[p.m - 1].slice(0, 3);
    if (style === 'long') return WDAYS[p.wd] + ' ' + p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y;
    if (style === 'day') return WDAYS[p.wd].slice(0, 3) + ' ' + p.d + ' ' + MONTHS[p.m - 1].slice(0, 3);
    return p.d + ' ' + MONTHS[p.m - 1].slice(0, 3) + ' ' + p.y;
  };
  E.monthName = m => MONTHS[m - 1];
  E.ageOn = (p, day) => Math.floor((day - p.dob) / 365.25);
  E.age = (st, p) => E.ageOn(p, st.day);
  E.seasonLabel = y => y + '/' + String((y + 1) % 100).padStart(2, '0');

  /* ---------------- money (stored in GBP thousands) ---------------- */
  const GBP = '£';
  E.money = k => {
    const neg = k < 0; k = Math.abs(k);
    let s;
    if (k >= 1000) { const m = k / 1000; s = m >= 100 ? Math.round(m) + 'm' : (Math.round(m * 10) / 10).toFixed(1) + 'm'; }
    else s = Math.round(k) + 'k';
    return (neg ? '-' : '') + GBP + s;
  };
  E.wageStr = k => E.money(k) + '/wk';

  /* ---------------- positions, formations, roles ---------------- */
  const POS = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];
  const POS_NAME = { GK: 'Goalkeeper', CB: 'Centre-back', LB: 'Left-back', RB: 'Right-back', DM: 'Defensive midfielder', CM: 'Central midfielder', AM: 'Attacking midfielder', LW: 'Left winger', RW: 'Right winger', ST: 'Striker' };
  const GROUP = { GK: 'GK', CB: 'DEF', LB: 'DEF', RB: 'DEF', DM: 'MID', CM: 'MID', AM: 'MID', LW: 'ATT', RW: 'ATT', ST: 'ATT' };
  const POS_ORDER = { GK: 0, RB: 1, CB: 2, LB: 3, DM: 4, CM: 5, AM: 6, RW: 7, LW: 8, ST: 9 };
  E.POS = POS; E.POS_NAME = POS_NAME; E.GROUP = GROUP; E.POS_ORDER = POS_ORDER;

  // [role, x (0 left .. 100 right), y (0 own goal .. 100 opposition goal)]
  const FORMATIONS = {
    '4-3-3': [['GK', 50, 6], ['LB', 14, 27], ['CB', 37, 21], ['CB', 63, 21], ['RB', 86, 27], ['CM', 30, 50], ['DM', 50, 41], ['CM', 70, 50], ['LW', 17, 76], ['ST', 50, 84], ['RW', 83, 76]],
    '4-2-3-1': [['GK', 50, 6], ['LB', 14, 27], ['CB', 37, 21], ['CB', 63, 21], ['RB', 86, 27], ['DM', 37, 43], ['DM', 63, 43], ['LW', 16, 67], ['AM', 50, 64], ['RW', 84, 67], ['ST', 50, 85]],
    '4-4-2': [['GK', 50, 6], ['LB', 14, 27], ['CB', 37, 21], ['CB', 63, 21], ['RB', 86, 27], ['LM', 14, 55], ['CM', 38, 50], ['CM', 62, 50], ['RM', 86, 55], ['ST', 38, 82], ['ST', 62, 82]],
    '4-1-4-1': [['GK', 50, 6], ['LB', 14, 27], ['CB', 37, 21], ['CB', 63, 21], ['RB', 86, 27], ['DM', 50, 40], ['LM', 14, 61], ['CM', 36, 57], ['CM', 64, 57], ['RM', 86, 61], ['ST', 50, 85]],
    '3-5-2': [['GK', 50, 6], ['CB', 27, 22], ['CB', 50, 19], ['CB', 73, 22], ['LWB', 10, 51], ['CM', 33, 53], ['DM', 50, 42], ['CM', 67, 53], ['RWB', 90, 51], ['ST', 39, 82], ['ST', 61, 82]],
    '3-4-3': [['GK', 50, 6], ['CB', 27, 22], ['CB', 50, 19], ['CB', 73, 22], ['LWB', 11, 50], ['CM', 38, 47], ['CM', 62, 47], ['RWB', 89, 50], ['LW', 19, 77], ['ST', 50, 85], ['RW', 81, 77]],
    '5-3-2': [['GK', 50, 6], ['LWB', 9, 34], ['CB', 30, 21], ['CB', 50, 18], ['CB', 70, 21], ['RWB', 91, 34], ['CM', 30, 53], ['CM', 50, 47], ['CM', 70, 53], ['ST', 39, 81], ['ST', 61, 81]]
  };
  E.FORMATIONS = FORMATIONS;
  E.FORMATION_LIST = Object.keys(FORMATIONS);

  // How much each role contributes to attack (a), control (m) and defence (d)
  const ROLE_W = {
    GK: { a: 0, m: 0.05, d: 0 },
    CB: { a: 0.05, m: 0.12, d: 1 },
    LB: { a: 0.25, m: 0.3, d: 0.75 }, RB: { a: 0.25, m: 0.3, d: 0.75 },
    LWB: { a: 0.4, m: 0.35, d: 0.55 }, RWB: { a: 0.4, m: 0.35, d: 0.55 },
    DM: { a: 0.1, m: 0.85, d: 0.55 },
    CM: { a: 0.35, m: 1, d: 0.3 },
    AM: { a: 0.8, m: 0.7, d: 0.05 },
    LM: { a: 0.55, m: 0.6, d: 0.25 }, RM: { a: 0.55, m: 0.6, d: 0.25 },
    LW: { a: 1, m: 0.35, d: 0.08 }, RW: { a: 1, m: 0.35, d: 0.08 },
    ST: { a: 1.2, m: 0.12, d: 0.03 }
  };
  const BASE_W = (() => {
    const b = { a: 0, m: 0, d: 0 }; const fs = Object.values(FORMATIONS);
    for (const f of fs) for (const s of f) { const w = ROLE_W[s[0]]; b.a += w.a; b.m += w.m; b.d += w.d; }
    b.a /= fs.length; b.m /= fs.length; b.d /= fs.length;
    return b;
  })();

  // Fraction of a player's ability available in each role, by natural position
  const FIT = {
    GK: { GK: 1 },
    CB: { CB: 1, DM: 0.9, LB: 0.87, RB: 0.87, CM: 0.8 },
    LB: { LB: 1, RB: 0.9, LW: 0.84, CB: 0.86, DM: 0.8, CM: 0.78, RW: 0.76 },
    RB: { RB: 1, LB: 0.9, RW: 0.84, CB: 0.86, DM: 0.8, CM: 0.78, LW: 0.76 },
    LWB: { LB: 0.97, LW: 0.9, RB: 0.88, RW: 0.84, CM: 0.8, CB: 0.8, DM: 0.8 },
    RWB: { RB: 0.97, RW: 0.9, LB: 0.88, LW: 0.84, CM: 0.8, CB: 0.8, DM: 0.8 },
    DM: { DM: 1, CM: 0.95, CB: 0.88, AM: 0.82, LB: 0.8, RB: 0.8 },
    CM: { CM: 1, DM: 0.94, AM: 0.94, LW: 0.84, RW: 0.84, LB: 0.78, RB: 0.78, ST: 0.78, CB: 0.78 },
    AM: { AM: 1, CM: 0.92, LW: 0.92, RW: 0.92, ST: 0.9, DM: 0.8 },
    LM: { LW: 0.97, RW: 0.9, AM: 0.9, CM: 0.88, LB: 0.86, RB: 0.8, ST: 0.82, DM: 0.8 },
    RM: { RW: 0.97, LW: 0.9, AM: 0.9, CM: 0.88, RB: 0.86, LB: 0.8, ST: 0.82, DM: 0.8 },
    LW: { LW: 1, RW: 0.93, AM: 0.9, ST: 0.88, CM: 0.8, LB: 0.78, RB: 0.74 },
    RW: { RW: 1, LW: 0.93, AM: 0.9, ST: 0.88, CM: 0.8, RB: 0.78, LB: 0.74 },
    ST: { ST: 1, AM: 0.87, LW: 0.88, RW: 0.88, CM: 0.72 }
  };
  function posFit(pos, role) {
    const v = FIT[role][pos];
    if (v != null) return v;
    return role === 'GK' || pos === 'GK' ? 0.3 : 0.65;
  }
  function roleFit(p, role) {
    let f = posFit(p.pos, role);
    if (p.alt) for (const a of p.alt) { const g = posFit(a, role) * 0.97; if (g > f) f = g; }
    return f;
  }
  E.roleFit = roleFit;
  function eff(p, role, fitness) {
    const f = fitness == null ? p.fit : fitness;
    return p.ovr * roleFit(p, role) * (0.8 + 0.002 * f) * (0.97 + 0.0006 * p.mor);
  }
  E.eff = eff;

  const MENT = {
    bus: { label: 'Park the bus', a: -5, d: 4, tempo: 0.86 },
    def: { label: 'Defensive', a: -2.5, d: 2, tempo: 0.93 },
    bal: { label: 'Balanced', a: 0, d: 0, tempo: 1 },
    att: { label: 'Attacking', a: 2.5, d: -2, tempo: 1.06 },
    allout: { label: 'All-out attack', a: 5, d: -4.5, tempo: 1.12 }
  };
  const PRESS = {
    low: { label: 'Low block', m: -2, d: 1.5, drain: 0.85 },
    mid: { label: 'Mid block', m: 0, d: 0, drain: 1 },
    high: { label: 'High press', m: 2, d: -1, drain: 1.3 }
  };
  E.MENT = MENT; E.PRESS = PRESS;

  /* ---------------- value and wages ---------------- */
  E.value = (st, p) => {
    const age = E.age(st, p);
    let e = p.ovr;
    if (age <= 23) e = p.ovr + (p.pot - p.ovr) * (age <= 20 ? 0.6 : 0.45);
    let v = 20000 * Math.exp(0.14 * (e - 75));
    const af = age <= 27 ? 1 : [0.92, 0.82, 0.7, 0.58, 0.45, 0.34][age - 28] || 0.22;
    const pf = { GK: 0.6, CB: 0.9, LB: 0.85, RB: 0.85, DM: 0.92, CM: 0.95, AM: 1.05, LW: 1.05, RW: 1.05, ST: 1.1 }[p.pos];
    v *= af * pf;
    if (v >= 10000) v = Math.round(v / 500) * 500;
    else if (v >= 1000) v = Math.round(v / 100) * 100;
    else v = Math.max(50, Math.round(v / 25) * 25);
    return v;
  };
  E.wage = (st, p) => {
    const age = E.age(st, p);
    let w = 60 * Math.exp(0.13 * (p.ovr - 75));
    if (age <= 19) w *= 0.45; else if (age <= 21) w *= 0.7; else if (age <= 22) w *= 0.85;
    return Math.max(2, Math.round(w));
  };
  E.wageBill = (st, club) => club.players.reduce((s, id) => s + (st.players[id].wage || 0), 0);

  /* ---------------- names ---------------- */
  const PARTICLES = new Set(['van', 'von', 'de', 'der', 'den', 'da', 'das', 'dos', 'do', 'di', 'del', 'della', 'le', 'la', 'ter', 'ten', 'mac', 'st.', 'el', 'al', 'ben', 'bin']);
  E.shortName = name => {
    const parts = name.split(' ');
    if (parts.length === 1) return name;
    let i = parts.length - 1;
    while (i > 1 && PARTICLES.has(parts[i - 1].toLowerCase())) i--;
    if (i === 1 && PARTICLES.has(parts[0].toLowerCase())) i = 0;
    return parts.slice(i).join(' ');
  };
  E.fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').toLowerCase();

  /* ---------------- team selection ---------------- */
  const avail = p => p.inj <= 0 && p.sus <= 0;
  E.avail = avail;
  const selScore = (p, role, fatigue) => p.ovr * roleFit(p, role) * (fatigue ? 0.75 + 0.0025 * p.fit : 1);

  function pickXI(st, club, formation, opts) {
    opts = opts || {};
    const slots = FORMATIONS[formation];
    const fatigue = opts.fatigue !== false;
    const pool = (opts.pool || club.players.map(id => st.players[id]).filter(avail));
    const assign = new Array(slots.length).fill(null);
    const used = new Set();
    const open = new Set(slots.map((s, i) => i));
    while (open.size) {
      let best = null, bs = -1;
      for (const i of open) {
        const role = slots[i][0];
        for (const p of pool) {
          if (used.has(p.id)) continue;
          const sc = selScore(p, role, fatigue);
          if (sc > bs) { bs = sc; best = [i, p.id]; }
        }
      }
      if (!best) break;
      assign[best[0]] = best[1]; used.add(best[1]); open.delete(best[0]);
    }
    for (let pass = 0; pass < 4; pass++) {
      let improved = false;
      for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
        const a = assign[i], b = assign[j];
        if (!a || !b) continue;
        const pa = st.players[a], pb = st.players[b];
        const cur = selScore(pa, slots[i][0], fatigue) + selScore(pb, slots[j][0], fatigue);
        const sw = selScore(pb, slots[i][0], fatigue) + selScore(pa, slots[j][0], fatigue);
        if (sw > cur + 0.01) { assign[i] = b; assign[j] = a; improved = true; }
      }
      for (let i = 0; i < slots.length; i++) {
        for (const p of pool) {
          if (used.has(p.id)) continue;
          const cur = assign[i] ? selScore(st.players[assign[i]], slots[i][0], fatigue) : -1;
          if (selScore(p, slots[i][0], fatigue) > cur + 0.01) {
            if (assign[i]) used.delete(assign[i]);
            assign[i] = p.id; used.add(p.id); improved = true;
          }
        }
      }
      if (!improved) break;
    }
    return assign;
  }
  E.pickXI = pickXI;

  function pickBench(st, club, xi, n) {
    n = n || 9;
    const used = new Set(xi);
    const pool = club.players.map(id => st.players[id]).filter(p => avail(p) && !used.has(p.id));
    const bench = [];
    const gk = pool.filter(p => p.pos === 'GK').sort((a, b) => b.ovr - a.ovr)[0];
    if (gk) bench.push(gk.id);
    const rest = pool.filter(p => p.pos !== 'GK').sort((a, b) => b.ovr * (0.75 + 0.0025 * b.fit) - a.ovr * (0.75 + 0.0025 * a.fit));
    for (const g of ['DEF', 'MID', 'ATT']) {
      const c = rest.find(p => GROUP[p.pos] === g && !bench.includes(p.id));
      if (c && bench.length < n) bench.push(c.id);
    }
    for (const p of rest) { if (bench.length >= n) break; if (!bench.includes(p.id)) bench.push(p.id); }
    return bench;
  }
  E.pickBench = pickBench;

  // Strength of a set of players in a formation (used in matches and for previews)
  function strengthOf(st, on, fitMap, ment, press) {
    let A = 0, M = 0, D = 0, wa = 0, wm = 0, wd = 0, gk = 35, missing = 0;
    for (const s of on) {
      if (!s.pid) { missing++; continue; }
      const p = st.players[s.pid];
      const e = eff(p, s.role, fitMap ? fitMap[s.pid] : p.fit);
      if (s.role === 'GK') { gk = e; continue; }
      const w = ROLE_W[s.role];
      A += w.a * e; wa += w.a; M += w.m * e; wm += w.m; D += w.d * e; wd += w.d;
    }
    const k = 14;
    let a = (wa ? A / wa : 40) + k * Math.log(Math.max(wa, 0.2) / BASE_W.a);
    let m = (wm ? M / wm : 40) + k * Math.log(Math.max(wm, 0.2) / BASE_W.m);
    let d = (wd ? D / wd : 40) + k * Math.log(Math.max(wd, 0.2) / BASE_W.d);
    a -= 3 * missing; m -= 3 * missing; d -= 3 * missing;
    const mt = MENT[ment || 'bal'], pr = PRESS[press || 'mid'];
    a += mt.a; d += mt.d + pr.d; m += pr.m;
    return { a, m, d, gk, tempo: mt.tempo };
  }
  E.strengthOf = strengthOf;

  // Club's best-case rating (average effective rating of best XI, no fatigue)
  function clubPower(st, club) {
    const xi = pickXI(st, club, club.formation, { fatigue: false, pool: club.players.map(id => st.players[id]) });
    const slots = FORMATIONS[club.formation];
    let s = 0, n = 0;
    xi.forEach((id, i) => { if (id) { s += st.players[id].ovr * roleFit(st.players[id], slots[i][0]); n++; } });
    return n ? s / 11 : 50;
  }
  E.clubPower = clubPower;
  function currentPower(st, club) {
    const xi = pickXI(st, club, club.formation, { fatigue: true });
    const slots = FORMATIONS[club.formation];
    let s = 0;
    xi.forEach((id, i) => { if (id) s += st.players[id].ovr * roleFit(st.players[id], slots[i][0]); });
    return s / 11;
  }
  E.currentPower = currentPower;

  function chooseFormation(st, club) {
    let best = club.formation || '4-3-3', bs = -1e9;
    const pool = club.players.map(id => st.players[id]).filter(avail);
    for (const f of E.FORMATION_LIST) {
      const xi = pickXI(st, club, f, { fatigue: false, pool });
      const on = FORMATIONS[f].map((s, i) => ({ role: s[0], pid: xi[i] }));
      const sg = strengthOf(st, on, null, 'bal', 'mid');
      const sc = sg.a + sg.m * 0.9 + sg.d + sg.gk * 0.3 + (club.pref === f ? 1.2 : 0);
      if (sc > bs) { bs = sc; best = f; }
    }
    return best;
  }
  E.chooseFormation = chooseFormation;

  // Make sure a user XI is valid for the next match (fills gaps with best available)
  E.repairUserXI = function (st, club) {
    const slots = FORMATIONS[club.formation];
    let xi = (club.xi || []).slice(0, slots.length);
    while (xi.length < slots.length) xi.push(null);
    const seen = new Set();
    xi = xi.map(id => {
      if (!id || seen.has(id)) return null;
      const p = st.players[id];
      if (!p || p.club !== club.id || !avail(p)) return null;
      seen.add(id); return id;
    });
    const changed = [];
    if (xi.some(x => !x)) {
      const pool = club.players.map(id => st.players[id]).filter(p => avail(p) && !seen.has(p.id));
      for (let i = 0; i < slots.length; i++) {
        if (xi[i]) continue;
        let best = null, bs = -1;
        for (const p of pool) { if (seen.has(p.id)) continue; const sc = selScore(p, slots[i][0], true); if (sc > bs) { bs = sc; best = p; } }
        if (best) { xi[i] = best.id; seen.add(best.id); changed.push(best.id); }
      }
    }
    club.xi = xi;
    let bench = (club.bench || []).filter(id => { const p = st.players[id]; return p && p.club === club.id && avail(p) && !seen.has(id); });
    bench = Array.from(new Set(bench)).slice(0, 9);
    if (bench.length < 9) {
      const extra = pickBench(st, club, xi.concat(bench), 9 - bench.length + 9).filter(id => !bench.includes(id));
      for (const id of extra) { if (bench.length >= 9) break; bench.push(id); }
    }
    club.bench = bench;
    return changed;
  };
  E.autoPickUser = function (st, club) {
    club.xi = pickXI(st, club, club.formation, { fatigue: true });
    club.bench = pickBench(st, club, club.xi);
  };

  /* ---------------- match engine ---------------- */
  const SHOTS = [
    { k: 'long', w: 50, lo: 0.02, hi: 0.06 },
    { k: 'edge', w: 22, lo: 0.04, hi: 0.1 },
    { k: 'box', w: 22, lo: 0.08, hi: 0.22 },
    { k: 'header', w: 14, lo: 0.05, hi: 0.2 },
    { k: 'big', w: 10, lo: 0.3, hi: 0.62 },
    { k: 'pen', w: 1.5, lo: 0.78, hi: 0.78 }
  ];
  const MEAN_XG = SHOTS.reduce((s, t) => s + t.w * (t.lo + t.hi) / 2, 0) / SHOTS.reduce((s, t) => s + t.w, 0);
  const SHOOT_W = { GK: 0, CB: 0.08, LB: 0.08, RB: 0.08, LWB: 0.13, RWB: 0.13, DM: 0.12, CM: 0.26, AM: 0.58, LM: 0.4, RM: 0.4, LW: 0.62, RW: 0.62, ST: 0.85 };
  const HEAD_W = { GK: 0, CB: 0.5, LB: 0.05, RB: 0.05, LWB: 0.08, RWB: 0.08, DM: 0.15, CM: 0.2, AM: 0.2, LM: 0.15, RM: 0.15, LW: 0.25, RW: 0.25, ST: 1 };
  const ASSIST_W = { GK: 0.02, CB: 0.12, LB: 0.45, RB: 0.45, LWB: 0.55, RWB: 0.55, DM: 0.3, CM: 0.6, AM: 1, LM: 0.75, RM: 0.75, LW: 0.9, RW: 0.9, ST: 0.45 };
  const FOUL_W = { GK: 0.05, CB: 1.2, LB: 1, RB: 1, LWB: 1, RWB: 1, DM: 1.4, CM: 1, AM: 0.6, LM: 0.8, RM: 0.8, LW: 0.6, RW: 0.6, ST: 0.7 };
  const BASE_L = 1.27, HOME = 1.1, AWAY = 0.92;
  const DEF_ROLES = new Set(['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB']);

  const INJURIES = [
    { w: 30, lo: 3, hi: 9, names: ['knock', 'dead leg', 'ankle knock', 'tight hamstring', 'back spasms', 'illness'] },
    { w: 34, lo: 10, hi: 24, names: ['hamstring strain', 'calf strain', 'groin strain', 'thigh strain', 'ankle sprain', 'concussion protocol'] },
    { w: 24, lo: 25, hi: 60, names: ['hamstring tear', 'ankle ligament damage', 'knee ligament sprain', 'fractured foot', 'shoulder dislocation'] },
    { w: 9, lo: 61, hi: 120, names: ['broken metatarsal', 'MCL tear', 'fractured ankle', 'thigh tear'] },
    { w: 3, lo: 150, hi: 270, names: ['ruptured ACL', 'Achilles rupture'] }
  ];
  function rollInjury() {
    const b = wpick(INJURIES, x => x.w);
    return { days: ri(b.lo, b.hi), name: pick(b.names) };
  }

  const other = k => (k === 'h' ? 'a' : 'h');
  const newPR = (from, role) => ({ from, to: null, role, g: 0, a: 0, sv: 0, yc: 0, rc: 0, og: 0, sh: 0, sot: 0, r: 0, inj: 0, injName: '' });

  function makeSide(st, club, isUser, opp) {
    let formation = club.formation, xi, bench, ment, press;
    if (isUser) {
      E.repairUserXI(st, club);
      xi = club.xi.slice(); bench = club.bench.slice();
      ment = club.ment || 'bal'; press = club.press || 'mid';
    } else {
      xi = pickXI(st, club, formation);
      bench = pickBench(st, club, xi);
      const diff = clubPower(st, club) - clubPower(st, opp);
      ment = diff < -6 ? 'def' : diff > 7 ? 'att' : 'bal';
      press = club.press || 'mid';
    }
    const slots = FORMATIONS[formation];
    const on = slots.map((s, i) => ({ role: s[0], x: s[1], y: s[2], pid: xi[i] || null }));
    const fit = {}, pr = {};
    for (const id of xi.concat(bench)) if (id) fit[id] = st.players[id].fit;
    for (const s of on) if (s.pid) pr[s.pid] = newPR(0, s.role);
    const plan = [ri(56, 64), ri(64, 74), ri(70, 80), ri(78, 86)].sort((a, b) => a - b).slice(0, ri(3, 4));
    return { club: club.id, user: isUser, formation, ment, baseMent: ment, press, on, bench, off: [], subs: 0, goals: 0, plan,
      s: { sh: 0, sot: 0, xg: 0, cor: 0, fl: 0, yc: 0, rc: 0, off: 0, sv: 0 }, fit, pr };
  }

  E.createMatch = function (st, fx) {
    const hc = st.clubs[fx.h], ac = st.clubs[fx.a];
    const m = {
      fx: fx.id, day: fx.day, h: makeSide(st, hc, fx.h === st.userClub, ac), a: makeSide(st, ac, fx.a === st.userClub, hc),
      add1: ri(1, 4), add2: ri(3, 7), t: 0, ti: 0, min: 0, extra: 0, label: '', phase: 'pre',
      events: [], goals: [], pt: [0, 0], ball: 50, autoUser: false,
      luck: [Math.exp(gauss() * 0.13), Math.exp(gauss() * 0.13)]
    };
    m.ticks1 = 45 + m.add1; m.ticks2 = 45 + m.add2;
    return m;
  };

  function rates(st, m) {
    const h = strengthOf(st, m.h.on, m.h.fit, m.h.ment, m.h.press);
    const a = strengthOf(st, m.a.on, m.a.fit, m.a.ment, m.a.press);
    const tempo = h.tempo * a.tempo;
    const lh = BASE_L * Math.exp((h.a - a.d) / 26 + (h.m - a.m) / 55) * HOME * tempo * m.luck[0];
    const la = BASE_L * Math.exp((a.a - h.d) / 26 + (a.m - h.m) / 55) * AWAY * tempo * m.luck[1];
    const poss = clamp(50 + (h.m - a.m) * 1.6, 26, 74);
    return { lh, la, poss, h, a };
  }
  E.previewRates = function (st, m) { return rates(st, m); };

  function pushEv(m, k, type, data, text) {
    const e = Object.assign({ ti: m.ti, t: m.t, half: m.phase === 'second' || m.phase === 'ft' ? 2 : 1, min: m.min, label: m.label, k, type, text: text || '' }, data || {});
    m.events.push(e);
    return e;
  }
  function pickOn(st, S, wf) {
    return wpick(S.on.filter(s => s.pid), wf);
  }
  const sn = (st, id) => { const p = st.players[id]; return p.short || E.shortName(p.name); };
  const cname = (st, S) => st.clubs[S.club].short || st.clubs[S.club].name;

  /* commentary */
  const T = {
    goal: {
      long: ['{p} lets fly from 30 yards and it flies in!', 'What a strike from {p}! Unstoppable from distance.', '{p} catches it sweetly from range and {gk} is beaten.'],
      edge: ['{p} curls one into the far corner from the edge of the box.', '{p} finds the bottom corner from the edge of the area.', 'Space opens up for {p}, who drills it low past {gk}.'],
      box: ['{p} turns in the box and fires home.', '{p} finishes coolly after {a} picks him out.', 'A scramble in the six-yard box and {p} pokes it in.', '{p} smashes it into the roof of the net.'],
      header: ['{p} rises highest to head home {a}\'s cross.', 'Bullet header from {p}!', '{p} glances a header beyond {gk}.'],
      big: ['{p} is clean through and slots it past {gk}.', '{a} splits the defence and {p} makes no mistake.', '{p} rounds {gk} and rolls it in.', 'Lovely move, finished off by {p} from close range.'],
      pen: ['{p} sends {gk} the wrong way from the spot.', '{p} smashes the penalty down the middle.', 'Cool as you like from {p} from twelve yards.']
    },
    save: ['Good save from {gk} to deny {p}.', '{gk} gets down well to keep out {p}\'s effort.', 'Big stop! {gk} tips {p}\'s shot over.', '{p} forces a smart save from {gk}.', '{gk} stands tall and blocks from {p}.'],
    bigsave: ['What a save! {gk} somehow keeps out {p} from point-blank range.', '{p} should score but {gk} pulls off a stunning stop.'],
    pensave: ['Penalty saved! {gk} guesses right and keeps out {p}.'],
    penmiss: ['{p} blazes the penalty over the bar!'],
    miss: ['{p} drags it wide.', '{p} shoots over from distance.', '{p} snatches at it and it goes wide.', 'Hopeful effort from {p}, well off target.', '{p} heads over from the corner.'],
    bigmiss: ['{p} somehow misses from six yards!', 'Huge chance! {p} fires wide with only {gk} to beat.', '{p} skies it from close range. He will not believe that.'],
    block: ['{p}\'s shot is charged down by {d}.', '{d} throws himself in front of {p}\'s strike.', 'Blocked! {d} gets in the way of {p}.'],
    post: ['Off the post! {p} so close.', '{p} rattles the crossbar!', 'Woodwork again. {p} cannot believe it.'],
    yellow: ['Yellow card for {p} after a late challenge on {v}.', '{p} goes into the book for a cynical foul on {v}.', '{p} is booked for dissent.', 'Booking for {p}, who clips {v} on the break.'],
    red: ['RED CARD! {p} is sent off for a reckless lunge on {v}.', 'Straight red for {p}! Dangerous challenge on {v}.'],
    red2: ['Second yellow for {p}, and he is off!'],
    injury: ['{p} is down and needs treatment. It does not look good.', '{p} pulls up clutching his leg.'],
    var: ['{p} thinks he has scored, but VAR rules it out for offside.', 'Goal by {p} disallowed after a VAR check for a foul in the build-up.'],
    corner: ['Corner to {t}.', '{t} win a corner.'],
    offside: ['{p} is flagged offside.', 'Offside against {p}.'],
    flavour: ['{t} keep the ball patiently at the back.', '{t} are pinning their opponents back.', 'Neat interplay from {t} down the left.', '{t} probe down the right.', 'Free kick to {t} in a promising area, but the delivery is overhit.', 'A spell of {t} pressure.', 'The crowd are getting behind {t}.']
  };
  function fill(tpl, o) { return tpl.replace(/\{(\w+)\}/g, (_, k) => (o[k] != null ? o[k] : '')); }

  function gkOf(S) { return S.on.find(s => s.role === 'GK' && s.pid) || null; }
  function penTaker(st, S) {
    let best = null, bs = -1;
    for (const s of S.on) {
      if (!s.pid || s.role === 'GK') continue;
      const p = st.players[s.pid];
      const sc = p.ovr + ({ ST: 6, AM: 5, LW: 4, RW: 4, CM: 2 }[p.pos] || 0);
      if (sc > bs) { bs = sc; best = s; }
    }
    return best;
  }

  function shot(st, m, k, out) {
    const S = m[k], O = m[other(k)];
    const typ = wpick(SHOTS, t => t.w);
    const W = typ.k === 'header' ? HEAD_W : SHOOT_W;
    const sl = typ.k === 'pen' ? penTaker(st, S) : pickOn(st, S, s => W[s.role] * Math.pow(eff(st.players[s.pid], s.role, S.fit[s.pid]) / 75, 3));
    if (!sl) return;
    const sp = st.players[sl.pid];
    const xg = typ.lo + rand() * (typ.hi - typ.lo);
    const g = gkOf(O);
    const gkE = g ? eff(st.players[g.pid], 'GK', O.fit[g.pid]) : 45;
    const fin = Math.exp((eff(sp, sl.role, S.fit[sp.id]) - 80) / 70);
    const gkf = Math.exp((78 - gkE) / 45);
    const pGoal = clamp(xg * fin * gkf, 0.01, 0.92);
    const gkName = g ? sn(st, g.pid) : 'the keeper';
    const prS = S.pr[sp.id];
    S.s.sh++; S.s.xg += xg; prS.sh++;
    m.ball = k === 'h' ? 92 : 8;
    if (rand() < pGoal) {
      if (typ.k !== 'pen' && rand() < 0.035) {
        out.push(pushEv(m, k, 'var', { pid: sp.id }, fill(pick(T.var), { p: sn(st, sp.id) })));
        return;
      }
      S.s.sot++; prS.sot++;
      S.goals++;
      const pA = { long: 0.45, edge: 0.6, box: 0.8, header: 0.92, big: 0.85, pen: 0 }[typ.k];
      let as = null;
      if (rand() < pA) as = pickOn(st, S, s => (s.pid !== sp.id ? ASSIST_W[s.role] * Math.pow(eff(st.players[s.pid], s.role, S.fit[s.pid]) / 75, 2) : 0));
      prS.g++; prS.r += typ.k === 'pen' ? 0.8 : 1.1;
      if (as) { S.pr[as.pid].a++; S.pr[as.pid].r += 0.7; }
      m.goals.push({ k, ti: m.ti });
      m.ball = k === 'h' ? 100 : 0;
      const txt = fill(pick(T.goal[typ.k]), { p: sn(st, sp.id), a: as ? sn(st, as.pid) : 'a team-mate', gk: gkName });
      out.push(pushEv(m, k, 'goal', { pid: sp.id, aid: as ? as.pid : null, kind: typ.k }, txt));
      return;
    }
    const r = rand();
    const onT = typ.k === 'long' ? 0.32 : typ.k === 'big' || typ.k === 'pen' ? 0.55 : 0.42;
    if (r < onT) {
      S.s.sot++; prS.sot++; O.s.sv++; prS.r += 0.05;
      if (g) { O.pr[g.pid].sv++; O.pr[g.pid].r += typ.k === 'big' || typ.k === 'pen' ? 0.45 : 0.22; }
      const pool = typ.k === 'pen' ? T.pensave : typ.k === 'big' ? T.bigsave : T.save;
      out.push(pushEv(m, k, 'save', { pid: sp.id, gid: g ? g.pid : null, kind: typ.k }, fill(pick(pool), { p: sn(st, sp.id), gk: gkName })));
      if (typ.k !== 'pen' && rand() < 0.35) S.s.cor++;
    } else if (r < onT + 0.03) {
      prS.r += 0.05;
      out.push(pushEv(m, k, 'post', { pid: sp.id }, fill(pick(T.post), { p: sn(st, sp.id) })));
    } else if (r < onT + 0.25 && typ.k !== 'pen') {
      const d = pickOn(st, O, s => (DEF_ROLES.has(s.role) && s.role !== 'GK' ? 1 : s.role === 'DM' ? 0.6 : 0.15));
      if (d) O.pr[d.pid].r += 0.08;
      if (rand() < 0.45) S.s.cor++;
      out.push(pushEv(m, k, 'block', { pid: sp.id }, fill(pick(T.block), { p: sn(st, sp.id), d: d ? sn(st, d.pid) : 'a defender' })));
    } else {
      const big = typ.k === 'big' || typ.k === 'pen';
      if (big) prS.r -= 0.35;
      const pool = typ.k === 'pen' ? T.penmiss : big ? T.bigmiss : T.miss;
      out.push(pushEv(m, k, 'miss', { pid: sp.id, kind: typ.k }, fill(pick(pool), { p: sn(st, sp.id), gk: gkName })));
    }
  }

  function sendOff(st, m, k, sl, out, second) {
    const S = m[k];
    const pid = sl.pid;
    S.pr[pid].rc = 1; S.pr[pid].r -= 1.6; S.pr[pid].to = m.ti; S.pr[pid].straight = !second;
    S.s.rc++;
    sl.pid = null;
    S.off.push(pid);
    if (sl.role === 'GK') {
      const benchGK = S.bench.map(id => st.players[id]).find(p => p.pos === 'GK');
      if (benchGK && S.subs < 5) {
        const sac = S.on.filter(s => s.pid && s.role !== 'GK').sort((x, y) => ROLE_W[y.role].a - ROLE_W[x.role].a)[0];
        if (sac) {
          const outId = sac.pid;
          S.pr[outId].to = m.ti; S.off.push(outId); sac.pid = null;
          sl.pid = benchGK.id; S.bench = S.bench.filter(id => id !== benchGK.id);
          S.pr[benchGK.id] = newPR(m.ti, 'GK'); S.subs++;
          out.push(pushEv(m, k, 'sub', { pid: benchGK.id, oid: outId }, sn(st, benchGK.id) + ' comes on in goal, ' + sn(st, outId) + ' is sacrificed.'));
        }
      }
    }
  }

  function foul(st, m, k, out) {
    const S = m[k], O = m[other(k)];
    S.s.fl++;
    const f = pickOn(st, S, s => FOUL_W[s.role] * (S.pr[s.pid].yc ? 0.35 : 1));
    if (!f) return;
    const v = pickOn(st, O, s => (s.role === 'GK' ? 0 : 1));
    const vName = v ? sn(st, v.pid) : 'an opponent';
    const r = rand();
    const pr = S.pr[f.pid];
    if (r < 0.0025) {
      out.push(pushEv(m, k, 'red', { pid: f.pid }, fill(pick(T.red), { p: sn(st, f.pid), v: vName })));
      sendOff(st, m, k, f, out, false);
    } else if (r < 0.153) {
      if (pr.yc && rand() < 0.5) {
        pr.yc = 2; S.s.yc++;
        out.push(pushEv(m, k, 'red', { pid: f.pid, second: true }, fill(pick(T.red2), { p: sn(st, f.pid) })));
        sendOff(st, m, k, f, out, true);
      } else if (!pr.yc) {
        pr.yc = 1; pr.r -= 0.2; S.s.yc++;
        out.push(pushEv(m, k, 'yellow', { pid: f.pid }, fill(pick(T.yellow), { p: sn(st, f.pid), v: vName })));
      }
    }
  }

  function bestBenchFor(st, S, role) {
    let best = null, bs = -1;
    for (const id of S.bench) {
      const p = st.players[id];
      if (role !== 'GK' && p.pos === 'GK') continue;
      const sc = eff(p, role, S.fit[id]);
      if (sc > bs) { bs = sc; best = id; }
    }
    return best;
  }

  function doSub(st, m, k, sl, inId, out, why) {
    const S = m[k];
    const outId = sl.pid;
    S.pr[outId].to = m.ti;
    S.off.push(outId);
    sl.pid = inId;
    S.bench = S.bench.filter(id => id !== inId);
    if (S.fit[inId] == null) S.fit[inId] = st.players[inId].fit;
    S.pr[inId] = newPR(m.ti, sl.role);
    S.subs++;
    const txt = why === 'inj' ? sn(st, inId) + ' replaces the injured ' + sn(st, outId) + '.' : 'Substitution for ' + cname(st, S) + ': ' + sn(st, inId) + ' on, ' + sn(st, outId) + ' off.';
    out.push(pushEv(m, k, 'sub', { pid: inId, oid: outId }, txt));
  }
  E.userSub = function (st, m, k, slotIndex, inId) {
    const S = m[k];
    const sl = S.on[slotIndex];
    if (!sl || !sl.pid || S.subs >= 5 || !S.bench.includes(inId)) return null;
    const out = [];
    doSub(st, m, k, sl, inId, out);
    return out;
  };
  E.changeShape = function (st, m, k, formation) {
    const S = m[k];
    const players = S.on.filter(s => s.pid).map(s => st.players[s.pid]);
    const fake = { players: players.map(p => p.id) };
    const xi = pickXI(st, fake, formation, { fatigue: false, pool: players });
    const slots = FORMATIONS[formation];
    S.on = slots.map((s, i) => ({ role: s[0], x: s[1], y: s[2], pid: xi[i] || null }));
    for (const s of S.on) if (s.pid) S.pr[s.pid].role = s.role;
    S.formation = formation;
  };

  function injuryEvent(st, m, k, out) {
    const S = m[k];
    const sl = pickOn(st, S, s => (s.role === 'GK' ? 0.3 : 1 + Math.max(0, 80 - S.fit[s.pid]) / 10));
    if (!sl) return;
    const inj = rollInjury();
    const pr = S.pr[sl.pid];
    pr.inj = inj.days; pr.injName = inj.name;
    out.push(pushEv(m, k, 'injury', { pid: sl.pid }, fill(pick(T.injury), { p: sn(st, sl.pid) })));
    const inId = S.subs < 5 ? bestBenchFor(st, S, sl.role) : null;
    if (inId) doSub(st, m, k, sl, inId, out, 'inj');
    else {
      pr.to = m.ti; S.off.push(sl.pid); sl.pid = null;
      out.push(pushEv(m, k, 'info', {}, cname(st, S) + ' have no substitutes left and must play on with ten.'));
    }
  }

  function drain(st, m, k) {
    const S = m[k];
    const pd = PRESS[S.press].drain;
    for (const s of S.on) {
      if (!s.pid) continue;
      const age = E.ageOn(st.players[s.pid], m.day);
      const af = age >= 32 ? 1.2 : age >= 30 ? 1.1 : age <= 21 ? 0.9 : 1;
      S.fit[s.pid] = Math.max(15, S.fit[s.pid] - 0.27 * pd * af * (s.role === 'GK' ? 0.35 : 1));
    }
  }

  function aiManage(st, m, k, out) {
    const S = m[k];
    if (S.user && !m.autoUser) return;
    if (m.phase !== 'second') return;
    const O = m[other(k)];
    const diff = S.goals - O.goals;
    const minute = m.min;
    if (!S.user && minute >= 55 && minute % 5 === 0 && m.extra === 0) {
      let ment = S.baseMent;
      if (diff < 0) ment = minute >= 80 ? 'allout' : 'att';
      else if (diff === 1 && minute >= 75) ment = 'def';
      else if (diff >= 2) ment = 'bal';
      if (ment !== S.ment) {
        S.ment = ment;
        if (ment === 'allout' || ment === 'att') out.push(pushEv(m, k, 'info', {}, cname(st, S) + ' throw more bodies forward.'));
        else if (ment === 'def') out.push(pushEv(m, k, 'info', {}, cname(st, S) + ' drop deeper to protect the lead.'));
      }
    }
    if (S.subs < 5 && S.bench.length && S.plan.length && minute >= S.plan[0]) {
      S.plan.shift();
      let best = null, gain = 0.6;
      for (const sl of S.on) {
        if (!sl.pid || sl.role === 'GK') continue;
        const cur = eff(st.players[sl.pid], sl.role, S.fit[sl.pid]);
        const inId = bestBenchFor(st, S, sl.role);
        if (!inId) continue;
        let g = eff(st.players[inId], sl.role, S.fit[inId]) - cur;
        if (diff < 0 && ROLE_W[sl.role].a >= 0.8) g += 1.5;
        if (S.pr[sl.pid].yc) g += 1;
        if (g > gain) { gain = g; best = [sl, inId]; }
      }
      if (best) doSub(st, m, k, best[0], best[1], out);
    }
  }

  E.step = function (st, m) {
    const out = [];
    if (m.phase === 'ft') return out;
    if (m.phase === 'pre') { m.phase = 'first'; m.t = 0; m.min = 0; m.label = "0'"; out.push(pushEv(m, null, 'ko', {}, 'Kick-off at ' + st.clubs[st.fixtures[m.fx].h].stadium + '.')); }
    else if (m.phase === 'ht') { m.phase = 'second'; m.t = 0; out.push(pushEv(m, null, 'ko', {}, 'The second half is under way.')); }
    m.t++; m.ti++;
    const half = m.phase === 'first' ? 1 : 2;
    const limit = half === 1 ? m.ticks1 : m.ticks2;
    const base = half === 1 ? 0 : 45;
    m.min = base + Math.min(m.t, 45);
    m.extra = Math.max(0, m.t - 45);
    m.label = m.extra ? (base + 45) + '+' + m.extra : String(m.min);
    if (m.t === 45) { const ad = half === 1 ? m.add1 : m.add2; out.push(pushEv(m, null, 'info', {}, 'The fourth official signals ' + ad + (ad === 1 ? ' minute' : ' minutes') + ' of added time.')); }
    minute(st, m, out);
    if (m.t >= limit) {
      if (half === 1) { m.phase = 'ht'; out.push(pushEv(m, null, 'ht', {}, 'Half-time: ' + st.clubs[m.h.club].short + ' ' + m.h.goals + '-' + m.a.goals + ' ' + st.clubs[m.a.club].short + '.')); }
      else { m.phase = 'ft'; finalize(st, m); out.push(pushEv(m, null, 'ft', {}, 'Full-time: ' + st.clubs[m.h.club].name + ' ' + m.h.goals + '-' + m.a.goals + ' ' + st.clubs[m.a.club].name + '.')); }
    }
    return out;
  };

  function minute(st, m, out) {
    const L = rates(st, m);
    m.pt[0] += L.poss; m.pt[1] += 100 - L.poss;
    m.lam = [L.lh, L.la];
    const hPoss = rand() * 100 < L.poss;
    const order = rand() < 0.5 ? ['h', 'a'] : ['a', 'h'];
    for (const k of order) {
      const lam = k === 'h' ? L.lh : L.la;
      if (rand() < lam / (MEAN_XG * 95)) shot(st, m, k, out);
    }
    for (const k of order) if (rand() < 0.115) foul(st, m, k, out);
    for (const k of order) if (rand() < 0.022) { m[k].s.off++; if (rand() < 0.3) { const s = pickOn(st, m[k], x => (ROLE_W[x.role].a > 0.5 ? 1 : 0)); if (s) out.push(pushEv(m, k, 'offside', { pid: s.pid }, fill(pick(T.offside), { p: sn(st, s.pid) }))); } }
    for (const k of order) if (rand() < 0.0012) injuryEvent(st, m, k, out);
    drain(st, m, 'h'); drain(st, m, 'a');
    aiManage(st, m, 'h', out); aiManage(st, m, 'a', out);
    if (!out.length) {
      const k = hPoss ? 'h' : 'a';
      m.ball = clamp((k === 'h' ? 60 : 40) + gauss() * 14, 12, 88);
      if (rand() < 0.08) out.push(pushEv(m, k, 'flavour', {}, fill(pick(T.flavour), { t: st.clubs[m[k].club].name })));
    }
  }

  function finalize(st, m) {
    const ratings = [];
    for (const k of ['h', 'a']) {
      const S = m[k], O = m[other(k)];
      const res = Math.sign(S.goals - O.goals);
      for (const id in S.pr) {
        const r = S.pr[id];
        const p = st.players[id];
        const to = r.to == null ? m.ti : r.to;
        r.mins = Math.max(1, Math.round((to - r.from) * 90 / (m.ticks1 + m.ticks2)));
        const conceded = m.goals.filter(g => g.k !== k && g.ti > r.from && g.ti <= to).length;
        let v = 6.35 + (p.ovr - 76) / 35 + gauss() * 0.32 + res * 0.3 + r.r;
        if (DEF_ROLES.has(r.role)) {
          v -= conceded * (r.role === 'GK' ? 0.3 : 0.2);
          if (conceded === 0 && r.mins >= 60) v += r.role === 'GK' ? 0.6 : 0.45;
        } else if (r.role === 'DM') {
          v -= conceded * 0.1;
          if (conceded === 0 && r.mins >= 60) v += 0.25;
        }
        if (r.mins < 25) v = 6.3 + (v - 6.3) * 0.5;
        r.rating = r1(clamp(v, 3.5, 10));
        r.cs = DEF_ROLES.has(r.role) && r.mins >= 60 && O.goals === 0 ? 1 : 0;
        ratings.push([k, id, r.rating]);
      }
    }
    ratings.sort((x, y) => y[2] - x[2]);
    m.motm = ratings.length ? ratings[0][1] : null;
    m.possH = m.pt[0] + m.pt[1] > 0 ? Math.round(100 * m.pt[0] / (m.pt[0] + m.pt[1])) : 50;
  }

  E.simulate = function (st, m) {
    m.autoUser = true;
    let guard = 0;
    while (m.phase !== 'ft' && guard++ < 400) E.step(st, m);
    return m;
  };

  /* ---------------- applying results ---------------- */
  function newSeasonStats() { return { ap: 0, mn: 0, g: 0, a: 0, cs: 0, yc: 0, rc: 0, rs: 0, rn: 0, motm: 0 }; }
  E.newSeasonStats = newSeasonStats;

  E.applyMatch = function (st, m) {
    const fx = st.fixtures[m.fx];
    fx.hg = m.h.goals; fx.ag = m.a.goals; fx.done = true;
    const keep = m.events.filter(e => e.type === 'goal' || e.type === 'red' || (e.type === 'miss' && e.kind === 'pen') || (e.type === 'save' && e.kind === 'pen'));
    fx.rep = {
      ev: keep.map(e => [e.label, e.k, e.type === 'goal' ? (e.kind === 'pen' ? 'pen' : 'g') : e.type === 'red' ? 'r' : 'pm', e.pid, e.aid || 0]),
      s: [m.h.s, m.a.s], poss: m.possH, motm: m.motm,
      r: { h: Object.keys(m.h.pr).map(id => [+id, m.h.pr[id].rating, m.h.pr[id].role]), a: Object.keys(m.a.pr).map(id => [+id, m.a.pr[id].rating, m.a.pr[id].role]) }
    };
    for (const k of ['h', 'a']) {
      const S = m[k], O = m[other(k)];
      const club = st.clubs[S.club];
      const res = Math.sign(S.goals - O.goals);
      for (const id of club.players) { const p = st.players[id]; if (p.sus > 0) p.sus--; }
      const avgXI = clubPower(st, club);
      for (const id of club.players) {
        const p = st.players[id];
        const r = S.pr[id];
        if (r) {
          const s = p.s;
          s.ap++; s.mn += r.mins; s.g += r.g; s.a += r.a; s.cs += r.cs; s.rs += r.rating; s.rn++;
          if (r.yc) { s.yc++; if (s.yc % 5 === 0 && r.yc === 1) p.sus += 1; }
          if (r.rc) { s.rc++; p.sus += r.straight ? 3 : 1; }
          if (+id === +m.motm) s.motm++;
          p.form.push(r.rating); if (p.form.length > 5) p.form.shift();
          p.fit = Math.round(S.fit[id]);
          if (r.inj) {
            p.inj = r.inj; p.injName = r.injName;
            if (p.club === st.userClub) msg(st, { from: 'Head physio', subj: p.name + ' injured', body: p.name + ' picked up a ' + r.injName + ' against ' + st.clubs[O.club].name + ' and is expected to be out for ' + durationText(r.inj) + '.', kind: 'injury' });
          }
          p.mor = clamp(p.mor + res * 4 + (r.rating >= 8 ? 3 : r.rating <= 5.5 ? -3 : 0) + (65 - p.mor) * 0.04, 5, 100);
          if (r.rc && p.club === st.userClub) msg(st, { from: 'Assistant manager', subj: p.name + ' suspended', body: p.name + ' was sent off and will miss the next ' + (r.straight ? '3 matches' : 'match') + '.', kind: 'info' });
          else if (r.yc === 1 && p.s.yc % 5 === 0 && p.club === st.userClub) msg(st, { from: 'Assistant manager', subj: p.name + ' suspended', body: p.name + ' picked up his ' + p.s.yc + 'th booking of the season and will serve a one-match ban.', kind: 'info' });
        } else if (avail(p)) {
          const expects = p.ovr >= avgXI - 1.5;
          p.mor = clamp(p.mor + (expects ? -2 : 0) + res + (65 - p.mor) * 0.04, 5, 100);
          if (p.club === st.userClub && expects && p.mor < 30 && !p.moaned) {
            p.moaned = true;
            msg(st, { from: p.name, subj: 'Playing time', body: 'Gaffer, I am not happy sitting in the stands. I came here to play football. If nothing changes I will have to think about my future.', kind: 'player', stop: true });
          }
        }
      }
      if (S.user) {
        const mgr = st.manager;
        mgr.p++; if (res > 0) mgr.w++; else if (res < 0) mgr.l++; else mgr.d++;
        boardAfterMatch(st, S, O, res);
      }
    }
  };

  function boardAfterMatch(st, S, O, res) {
    const myP = clubPower(st, st.clubs[S.club]), opP = clubPower(st, st.clubs[O.club]);
    const home = st.fixtures.find(f => f.h === S.club && f.a === O.club && f.done && f.season === st.season) ? 0.35 : -0.35;
    const x = (myP - opP) / 6 + home;
    const pw = 1 / (1 + Math.exp(-x * 1.1)) * 0.78;
    const pl = 1 / (1 + Math.exp(x * 1.1)) * 0.78;
    const expPts = 3 * pw + (1 - pw - pl);
    const pts = res > 0 ? 3 : res === 0 ? 1 : 0;
    st.board.conf = clamp(st.board.conf + (pts - expPts) * 2.4, 0, 100);
  }

  function durationText(days) {
    if (days < 10) return 'a few days';
    if (days < 21) return Math.round(days / 7) + ' to ' + (Math.round(days / 7) + 1) + ' weeks';
    if (days < 70) return 'around ' + Math.round(days / 7) + ' weeks';
    return 'around ' + Math.round(days / 30) + ' months';
  }
  E.durationText = durationText;

  /* ---------------- messages ---------------- */
  function msg(st, o) {
    st.inbox.unshift(Object.assign({ id: st.nextMsg++, day: st.day, read: false, kind: 'info', stop: false }, o));
    if (st.inbox.length > 160) st.inbox.length = 160;
  }
  E.msg = msg;

  /* ---------------- fixtures and table ---------------- */
  function seasonDates(y) {
    let d = dnum(y, 8, 16);
    while (dparts(d).wd !== 6) d++;
    const skip = new Set([2, 7, 12, 20, 31]);
    const out = [];
    for (let w = 0; w < 40; w++) {
      if (!skip.has(w)) out.push(d + w * 7);
      if (w === 18 || w === 25 || w === 34) out.push(d + w * 7 + 4);
    }
    out.sort((a, b) => a - b);
    const res = out.slice(0, 38);
    res[37] += 1;
    return res;
  }
  E.seasonDates = seasonDates;

  function genFixtures(st) {
    const ids = shuffle(st.league.slice());
    const n = ids.length;
    const rounds = [];
    const arr = ids.slice();
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        const t1 = arr[i], t2 = arr[n - 1 - i];
        const flip = i === 0 ? r % 2 === 1 : (r + i) % 2 === 1;
        pairs.push(flip ? [t2, t1] : [t1, t2]);
      }
      rounds.push(pairs);
      arr.splice(1, 0, arr.pop());
    }
    const all = rounds.concat(rounds.map(r => r.map(([h, a]) => [a, h])));
    const dates = seasonDates(st.season);
    st.fixtures = [];
    all.forEach((pairs, ri2) => {
      for (const [h, a] of pairs) st.fixtures.push({ id: st.fixtures.length, season: st.season, r: ri2 + 1, day: dates[ri2], h, a, hg: null, ag: null, done: false });
    });
  }

  E.table = function (st) {
    const rows = {};
    for (const id of st.league) rows[id] = { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] };
    const done = st.fixtures.filter(f => f.done).sort((a, b) => a.day - b.day);
    for (const f of done) {
      const H = rows[f.h], A = rows[f.a];
      if (!H || !A) continue;
      H.p++; A.p++; H.gf += f.hg; H.ga += f.ag; A.gf += f.ag; A.ga += f.hg;
      if (f.hg > f.ag) { H.w++; A.l++; H.pts += 3; H.form.push('W'); A.form.push('L'); }
      else if (f.hg < f.ag) { A.w++; H.l++; A.pts += 3; H.form.push('L'); A.form.push('W'); }
      else { H.d++; A.d++; H.pts++; A.pts++; H.form.push('D'); A.form.push('D'); }
    }
    const list = Object.values(rows);
    for (const r of list) { r.gd = r.gf - r.ga; r.form = r.form.slice(-5); }
    list.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || st.clubs[a.id].name.localeCompare(st.clubs[b.id].name));
    list.forEach((r, i) => { r.pos = i + 1; });
    return list;
  };
  E.position = (st, id) => { const t = E.table(st); const r = t.find(x => x.id === id); return r ? r.pos : 0; };

  /* ---------------- expectations ---------------- */
  const TARGETS = {
    title: { label: 'Win the league', pos: 1 },
    top4: { label: 'Finish in the top four', pos: 4 },
    europe: { label: 'Qualify for Europe (top seven)', pos: 7 },
    tophalf: { label: 'Finish in the top half', pos: 10 },
    midtable: { label: 'Finish in the top fifteen', pos: 15 },
    survive: { label: 'Avoid relegation', pos: 17 }
  };
  E.TARGETS = TARGETS;
  function setExpectations(st) {
    const ranked = st.league.slice().sort((a, b) => (clubPower(st, st.clubs[b]) + st.clubs[b].rep * 0.08) - (clubPower(st, st.clubs[a]) + st.clubs[a].rep * 0.08));
    ranked.forEach((id, i) => {
      st.clubs[id].expect = i < 2 ? 'title' : i < 5 ? 'top4' : i < 8 ? 'europe' : i < 11 ? 'tophalf' : i < 15 ? 'midtable' : 'survive';
      st.clubs[id].rank = i + 1;
    });
  }

  /* ---------------- name generator (youth and generated squads) ---------------- */
  const FIRST = ['Jack', 'Harry', 'Oliver', 'Charlie', 'Alfie', 'Freddie', 'Leo', 'Archie', 'Theo', 'Kai', 'Jayden', 'Reuben', 'Tyrese', 'Ezra', 'Callum', 'Mason', 'Ethan', 'Louie', 'Rio', 'Tommy', 'Max', 'Finley', 'Josh', 'Rhys', 'Kieran', 'Jamal', 'Ollie', 'Zach', 'Ronnie', 'Danny', 'Sam', 'Ben', 'Joe', 'Luca', 'Nathan', 'Elijah', 'Isaac', 'Kofi', 'Dylan', 'Jaden', 'Toby', 'Lewis', 'Rory', 'Sean', 'Aaron', 'Corey', 'Jude', 'Marley', 'Kayden', 'Malachi'];
  const LAST = ['Walker', 'Thompson', 'Ellis', 'Okafor', 'Mensah', 'Hughes', 'Barnes', 'Clarke', 'Robinson', 'Adeyemi', 'Fletcher', 'Doherty', 'Ward', 'Bennett', 'Asante', 'Kerr', 'Holloway', 'Turner', 'Carter', 'Price', 'Morgan', 'Simms', 'Lowe', 'Baptiste', 'Quinn', 'Hayes', 'Nwosu', 'Gallagher', 'Reid', 'Shaw', 'Pearce', 'Fofana', 'Hart', 'Dixon', 'Osei', 'Begovic', 'Lennon', 'Mitchell', 'Brennan', 'Ashworth', 'Cole', 'Boateng', 'Patterson', 'Kamara', 'Yates', 'Whitfield', 'Odukoya', 'Harding', 'Grant', 'McCarthy'];
  const YOUTH_NAT = [['ENG', 70], ['IRL', 5], ['SCO', 4], ['WAL', 4], ['NIR', 2], ['FRA', 3], ['NGA', 3], ['GHA', 3], ['POR', 2], ['NED', 2], ['JAM', 2]];
  function genName(st) {
    for (let i = 0; i < 20; i++) {
      const n = pick(FIRST) + ' ' + pick(LAST);
      if (!st.names || !st.names[n]) { if (st.names) st.names[n] = 1; return n; }
    }
    return pick(FIRST) + ' ' + pick(LAST);
  }
  function addPlayer(st, o, clubId) {
    const id = st.nextPid++;
    const p = Object.assign({ id, alt: [], fit: 100, mor: 70, inj: 0, injName: '', sus: 0, listed: false, form: [], s: newSeasonStats(), hist: [], car: { ap: 0, g: 0, a: 0 }, club: clubId, num: null }, o);
    p.wage = E.wage(st, p);
    st.players[id] = p;
    if (clubId && st.clubs[clubId]) st.clubs[clubId].players.push(id);
    return p;
  }
  function genPlayer(st, clubId, pos, ovr, age, youth) {
    const nat = wpick(YOUTH_NAT, x => x[1])[0];
    const dob = st.day - Math.round((age + rand()) * 365.25);
    const pot = clamp(Math.round(ovr + (age <= 18 ? ri(6, 22) : age <= 21 ? ri(3, 14) : age <= 24 ? ri(0, 6) : 0)), ovr, 90);
    const alts = { CB: ['DM'], LB: ['LW'], RB: ['RW'], DM: ['CM'], CM: ['DM', 'AM'], AM: ['CM'], LW: ['RW'], RW: ['LW'], ST: ['AM'], GK: [] }[pos];
    return addPlayer(st, { name: genName(st), pos, alt: rand() < 0.5 ? alts.slice(0, 1) : [], dob, nat, ovr: Math.round(ovr), pot, gen: true, youth: !!youth }, clubId);
  }
  function genSquad(st, clubId, level) {
    const shape = ['GK', 'GK', 'GK', 'CB', 'CB', 'CB', 'CB', 'LB', 'LB', 'RB', 'RB', 'DM', 'DM', 'CM', 'CM', 'CM', 'AM', 'AM', 'LW', 'RW', 'LW', 'RW', 'ST', 'ST', 'ST'];
    shape.forEach((pos, i) => {
      const starter = i === 0 || [3, 4, 7, 9, 11, 13, 14, 16, 18, 19, 22].includes(i);
      const ovr = clamp(level + (starter ? ri(-2, 3) : ri(-8, -2)) + (pos === 'GK' && i > 0 ? -3 : 0), 48, 88);
      genPlayer(st, clubId, pos, ovr, ri(19, 32), false);
    });
  }

  /* ---------------- new game ---------------- */
  const POOL_CLUBS = [
    ['Leicester City', 'LEI', '#003090', '#FDBE11', 'King Power Stadium', 32259, 70],
    ['Southampton', 'SOU', '#D71920', '#FFFFFF', "St Mary's Stadium", 32384, 69],
    ['Middlesbrough', 'MID', '#E11B22', '#FFFFFF', 'Riverside Stadium', 34742, 68],
    ['Norwich City', 'NOR', '#FFF200', '#00A650', 'Carrow Road', 27359, 66],
    ['Sheffield United', 'SHU', '#EE2737', '#FFFFFF', 'Bramall Lane', 32050, 67],
    ['West Bromwich Albion', 'WBA', '#122F67', '#FFFFFF', 'The Hawthorns', 26850, 66],
    ['Watford', 'WAT', '#FBEE23', '#ED2127', 'Vicarage Road', 22200, 65],
    ['Stoke City', 'STK', '#E03A3E', '#FFFFFF', 'bet365 Stadium', 30089, 64],
    ['Millwall', 'MLW', '#001D5E', '#FFFFFF', 'The Den', 20146, 63],
    ['Bristol City', 'BRC', '#E21A23', '#FFFFFF', 'Ashton Gate', 27000, 64],
    ['Derby County', 'DER', '#FFFFFF', '#000000', 'Pride Park', 33597, 64],
    ['Swansea City', 'SWA', '#FFFFFF', '#121212', 'Swansea.com Stadium', 21088, 63],
    ['Blackburn Rovers', 'BLB', '#009EE0', '#FFFFFF', 'Ewood Park', 31367, 63],
    ['Wrexham', 'WRE', '#D2001E', '#FFFFFF', 'Racecourse Ground', 12600, 64]
  ];

  E.newGame = function (D, clubSlug, managerName) {
    const st = {
      v: 1, season: D.season, day: dnum(D.season, 8, 1), userClub: null, phase: 'season',
      manager: { name: managerName || 'The Gaffer', p: 0, w: 0, d: 0, l: 0, trophies: [], clubs: [] },
      clubs: {}, players: {}, nextPid: 1, nextMsg: 1, names: {},
      league: [], pool: [], overseas: [], fixtures: [], inbox: [], offers: [], deals: [], history: [],
      board: { conf: 65 }, lastMonth: 8, asOf: D.asOf, aiDeals: 0, created: Date.now()
    };
    const addClub = (c, tier) => {
      const id = c.slug;
      st.clubs[id] = { id, name: c.club, short: c.short, stadium: c.stadium || '', capacity: c.capacity || 0, colours: c.colours || ['#888888', '#ffffff'],
        rep: c.rep || 70, tier, country: c.country || 'ENG', players: [], formation: c.pref || '4-3-3', pref: c.pref || null, press: c.press || 'mid', ment: 'bal', budget: (c.budget || 10) * 1000, gen: !!c.gen };
      for (const r of c.players || []) {
        const dob = r.dob ? Math.round(Date.parse(r.dob + 'T00:00:00Z') / DAY) : dnum(2026, 12, 8) - Math.round((r.age + 0.5) * 365.25);
        const p = addPlayer(st, { name: r.name, short: r.short || null, pos: r.pos, alt: (r.alt || []).filter(a => a !== r.pos && POS.includes(a)), dob, nat: r.nat || '', ovr: r.ovr, pot: Math.max(r.ovr, r.pot || r.ovr), num: r.num || null, loan: !!r.loan }, id);
        if (r.inj) { p.inj = r.inj * 7; p.injName = 'long-term injury'; }
        st.names[p.name] = 1;
      }
      fixNumbers(st, st.clubs[id]);
      return id;
    };
    for (const c of D.league) st.league.push(addClub(c, 'pl'));
    for (const c of D.championship || []) st.pool.push(addClub(c, 'ch'));
    for (const c of POOL_CLUBS) {
      const slug = c[0].toLowerCase().replace(/[^a-z]+/g, '-');
      if (st.clubs[slug]) continue;
      st.pool.push(addClub({ slug, club: c[0], short: c[1], colours: [c[2], c[3]], stadium: c[4], capacity: c[5], rep: c[6], budget: 8, gen: true }, 'ch'));
    }
    for (const c of D.overseas || []) st.overseas.push(addClub(c, 'os'));
    for (const id of Object.keys(st.clubs)) {
      const club = st.clubs[id];
      if (club.tier === 'os') continue;
      if (club.gen && !club.players.length) continue;
      club.formation = chooseFormation(st, club);
    }
    for (const id of st.league) {
      const club = st.clubs[id];
      club.wageBudget = Math.round(E.wageBill(st, club) * 1.12);
    }
    genFixtures(st);
    setExpectations(st);
    if (clubSlug) E.takeJob(st, clubSlug, true);
    return st;
  };

  function fixNumbers(st, club) {
    const used = new Set();
    for (const id of club.players) { const p = st.players[id]; if (p.num && !used.has(p.num)) used.add(p.num); else p.num = null; }
    let n = 2;
    for (const id of club.players) { const p = st.players[id]; if (!p.num) { while (used.has(n)) n++; p.num = n; used.add(n); } }
  }

  E.takeJob = function (st, clubId, first) {
    const club = st.clubs[clubId];
    st.userClub = clubId;
    st.board = { conf: first ? 65 : 60 };
    st.phase = 'season';
    st.manager.clubs.push({ club: clubId, from: st.day });
    club.formation = club.formation || '4-3-3';
    club.ment = 'bal'; club.press = club.press || 'mid';
    E.autoPickUser(st, club);
    const t = TARGETS[club.expect];
    msg(st, { from: 'Chairman', subj: 'Welcome to ' + club.name, kind: 'board', body:
      'Welcome to ' + club.name + '. The board are delighted to have you.\n\nOur target for the ' + E.seasonLabel(st.season) + ' season: ' + t.label.toLowerCase() + '.\n\nYou have a transfer budget of ' + E.money(club.budget) + ' and a wage budget of ' + E.wageStr(club.wageBudget) + ' (current bill ' + E.wageStr(E.wageBill(st, club)) + '). Spend it wisely.' });
    msg(st, { from: 'Assistant manager', subj: 'Squad assessment', kind: 'assistant', body: squadReport(st, club) });
    if (E.windowOpen(st)) msg(st, { from: 'Head of recruitment', subj: 'Transfer window', kind: 'info', body: 'The transfer window is open until ' + E.fmtDate(windowEnd(st)) + '. Use the Transfers tab to find targets across the Premier League, the Championship and Europe.' });
  };

  function squadReport(st, club) {
    const slots = FORMATIONS[club.formation];
    const xi = pickXI(st, club, club.formation, { fatigue: false });
    const rows = xi.map((id, i) => ({ id, role: slots[i][0], e: id ? st.players[id].ovr * roleFit(st.players[id], slots[i][0]) : 0 }));
    const weakest = rows.filter(r => r.role !== 'GK').sort((a, b) => a.e - b.e)[0];
    const star = club.players.map(id => st.players[id]).sort((a, b) => b.ovr - a.ovr)[0];
    const young = club.players.map(id => st.players[id]).filter(p => E.age(st, p) <= 21).sort((a, b) => b.pot - a.pot)[0];
    let s = 'I have run the rule over the squad. Our best XI in a ' + club.formation + ' rates ' + clubPower(st, club).toFixed(1) + ', which ranks ' + ordinal(club.rank) + ' in the league.\n\n';
    s += 'Star man: ' + star.name + ' (' + star.ovr + ').';
    if (young) s += ' One to watch: ' + young.name + ', ' + E.age(st, young) + ', who could reach ' + young.pot + '.';
    if (weakest && weakest.id) s += '\n\nOur weakest starting role is ' + weakest.role + ' (' + st.players[weakest.id].name + ', ' + Math.round(weakest.e) + '). That is where I would strengthen first.';
    const injured = club.players.map(id => st.players[id]).filter(p => p.inj > 0);
    if (injured.length) s += '\n\nInjured: ' + injured.map(p => p.name + ' (' + durationText(p.inj) + ')').join(', ') + '.';
    return s;
  }
  function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  E.ordinal = ordinal;

  /* ---------------- transfer windows ---------------- */
  E.windowOpen = st => { const p = dparts(st.day); return p.m === 7 || p.m === 8 || (p.m === 9 && p.d === 1) || p.m === 1 || (p.m === 2 && p.d === 1); };
  function windowEnd(st) { const p = dparts(st.day); return p.m >= 6 && p.m <= 9 ? dnum(p.y, 9, 1) : dnum(p.m >= 10 ? p.y + 1 : p.y, 2, 1); }
  E.windowEnd = windowEnd;
  E.nextWindow = st => { const p = dparts(st.day); return p.m >= 9 ? dnum(p.y + 1, 1, 1) : dnum(p.y, 7, 1); };

  function sellerFactor(st, seller, p) {
    if (seller.tier === 'os') {
      const top = seller.players.map(id => st.players[id]).sort((a, b) => b.ovr - a.ovr);
      const rank = top.indexOf(p);
      return rank < 3 ? 1.55 : 1.3;
    }
    const xi = pickXI(st, seller, seller.formation, { fatigue: false, pool: seller.players.map(id => st.players[id]) });
    if (p.listed) return 0.85;
    if (xi.includes(p.id)) {
      const best = seller.players.map(id => st.players[id]).sort((a, b) => b.ovr - a.ovr).slice(0, 3);
      return best.includes(p) ? 1.6 : 1.35;
    }
    return seller.players.length > 26 ? 0.95 : 1.12;
  }
  E.askingPrice = function (st, p) {
    const seller = st.clubs[p.club];
    let f = sellerFactor(st, seller, p);
    if (seller.tier === 'ch') f *= 0.9;
    let v = E.value(st, p) * f;
    v = v >= 10000 ? Math.round(v / 500) * 500 : Math.round(v / 100) * 100;
    return Math.max(100, v);
  };
  E.wageDemand = function (st, p, buyer) {
    const from = st.clubs[p.club];
    const gap = Math.max(0, (from.rep || 70) - buyer.rep);
    const cur = p.wage || E.wage(st, p);
    const base = Math.max(cur, E.wage(st, p));
    return Math.round(base * (1.12 + gap / 25));
  };
  E.untouchable = function (st, p) {
    const c = st.clubs[p.club];
    if (c.tier === 'os' && c.rep >= 92 && p.ovr >= 88) return true;
    return c.tier === 'pl' && c.rep >= 88 && p.ovr >= 88 && E.age(st, p) <= 29;
  };
  E.wouldJoin = function (st, p, buyer) {
    const from = st.clubs[p.club];
    if (p.ovr >= 84 && buyer.rep < 76) return false;
    if (p.ovr >= 80 && buyer.rep < (from.rep || 70) - 18) return false;
    return true;
  };

  // User bids for a player. Returns {ok, stage, text, ask, wage}
  E.bid = function (st, pid, fee, wage) {
    const p = st.players[pid];
    const buyer = st.clubs[st.userClub];
    const seller = st.clubs[p.club];
    const res = { ok: false, stage: 'club', text: '' };
    if (!E.windowOpen(st)) { res.text = 'The transfer window is closed. It reopens on ' + E.fmtDate(E.nextWindow(st)) + '.'; return res; }
    if (p.club === buyer.id) { res.text = 'He is already your player.'; return res; }
    if (fee > buyer.budget) { res.text = 'That is more than your transfer budget of ' + E.money(buyer.budget) + '.'; return res; }
    if (buyer.players.length >= 32) { res.text = 'Your squad is full (32 players). Sell someone first.'; return res; }
    const key = 'n' + pid;
    st.neg = st.neg || {};
    const n = st.neg[key] || { tries: 0, day: st.day };
    if (n.day !== st.day) { n.tries = 0; n.day = st.day; }
    n.tries++;
    st.neg[key] = n;
    if (n.tries > 4) { res.text = seller.name + ' are tired of the haggling and will not talk again today.'; return res; }
    if (E.untouchable(st, p) && fee < E.value(st, p) * 2) { res.text = seller.name + ' have no intention of selling ' + p.name + '. Only a world-record style offer would test their resolve.'; res.ask = Math.round(E.value(st, p) * 2 / 500) * 500; return res; }
    const ask = E.askingPrice(st, p);
    if (seller.tier !== 'os' && seller.players.length <= 20) { res.text = seller.name + ' cannot sell: their squad is already too thin.'; return res; }
    if (fee < ask) {
      res.ask = ask;
      res.text = fee < ask * 0.8 ? seller.name + ' reject the offer out of hand. They value ' + E.shortName(p.name) + ' at around ' + E.money(ask) + '.' : seller.name + ' reject the bid but would accept ' + E.money(ask) + '.';
      return res;
    }
    res.stage = 'player';
    if (!E.wouldJoin(st, p, buyer)) { res.text = seller.name + ' accept the fee, but ' + p.name + ' does not want to join a club of your stature.'; return res; }
    const want = E.wageDemand(st, p, buyer);
    res.wage = want;
    if (wage < want) { res.text = 'Fee agreed. ' + E.shortName(p.name) + '\'s agent says he wants ' + E.wageStr(want) + '.'; return res; }
    if (E.wageBill(st, buyer) + wage > buyer.wageBudget) { res.text = 'The board will not sanction ' + E.wageStr(wage) + ': it would take you over the wage budget of ' + E.wageStr(buyer.wageBudget) + '.'; return res; }
    completeTransfer(st, p, buyer, fee, wage);
    res.ok = true;
    res.text = p.name + ' signs for ' + buyer.name + ' for ' + E.money(fee) + ' on ' + E.wageStr(wage) + '.';
    return res;
  };

  function completeTransfer(st, p, buyer, fee, wage) {
    const seller = st.clubs[p.club];
    seller.players = seller.players.filter(id => id !== p.id);
    if (seller.tier !== 'os') seller.budget += fee;
    buyer.budget -= fee;
    buyer.players.push(p.id);
    p.club = buyer.id; p.listed = false; p.wage = wage || E.wage(st, p); p.mor = 80; p.moaned = false; p.loan = false;
    p.joined = st.day;
    const used = new Set(buyer.players.filter(id => id !== p.id).map(id => st.players[id].num));
    if (!p.num || used.has(p.num)) { let n = 2; while (used.has(n)) n++; p.num = n; }
    if (seller.xi) { seller.xi = seller.xi.map(id => (id === p.id ? null : id)); seller.bench = (seller.bench || []).filter(id => id !== p.id); }
    st.deals.unshift({ day: st.day, pid: p.id, name: p.name, from: seller.id, to: buyer.id, fee });
    if (st.deals.length > 120) st.deals.length = 120;
    if (seller.id === st.userClub || buyer.id === st.userClub) st.offers = st.offers.filter(o => o.pid !== p.id);
    if (buyer.id !== st.userClub && seller.tier !== 'os' && buyer.tier !== 'os') buyer.formation = chooseFormation(st, buyer);
    if (seller.id !== st.userClub && seller.tier !== 'os' && seller.players.length) seller.formation = chooseFormation(st, seller);
  }
  E.completeTransfer = completeTransfer;

  E.respondOffer = function (st, offerId, action, counter) {
    const o = st.offers.find(x => x.id === offerId);
    if (!o) return { text: 'That offer has expired.' };
    const p = st.players[o.pid];
    const buyer = st.clubs[o.club];
    const m = st.inbox.find(x => x.offer === o.id);
    const close = t => { st.offers = st.offers.filter(x => x.id !== o.id); if (m) { m.done = t; m.read = true; } };
    if (!E.windowOpen(st) || p.club !== st.userClub) { close('Expired'); return { text: 'The window has closed on this deal.' }; }
    if (action === 'accept') {
      completeTransfer(st, p, buyer, o.fee, null);
      close('Accepted: ' + E.money(o.fee));
      return { ok: true, text: p.name + ' has joined ' + buyer.name + ' for ' + E.money(o.fee) + '.' };
    }
    if (action === 'reject') {
      close('Rejected');
      if (buyer.rep > st.clubs[st.userClub].rep + 4 && !p.listed) { p.mor = clamp(p.mor - 12, 5, 100); return { text: 'Offer rejected. ' + p.name + ' is unhappy to miss out on a move to ' + buyer.name + '.' }; }
      return { text: 'Offer rejected.' };
    }
    if (action === 'counter') {
      if (counter <= o.max) {
        completeTransfer(st, p, buyer, counter, null);
        close('Accepted at ' + E.money(counter));
        return { ok: true, text: buyer.name + ' agree to pay ' + E.money(counter) + '. ' + p.name + ' has left the club.' };
      }
      if (rand() < 0.5 || counter > o.max * 1.3) { close('They walked away'); return { text: buyer.name + ' have walked away from the deal.' }; }
      o.fee = Math.round(((o.fee + o.max) / 2) / 100) * 100;
      if (m) m.body = offerBody(st, o);
      return { text: buyer.name + ' improve their offer to ' + E.money(o.fee) + '.', improved: true };
    }
    return { text: '' };
  };

  function offerBody(st, o) {
    const p = st.players[o.pid];
    return st.clubs[o.club].name + ' have made an offer of ' + E.money(o.fee) + ' for ' + p.name + ' (valued at ' + E.money(E.value(st, p)) + ').\n\nYou can accept, reject or ask for more. The offer stands until ' + E.fmtDate(o.until) + '.';
  }

  /* ---------------- daily simulation ---------------- */
  function needRole(st, club) {
    const slots = FORMATIONS[club.formation];
    const xi = pickXI(st, club, club.formation, { fatigue: false, pool: club.players.map(id => st.players[id]) });
    let worst = null, we = 999;
    xi.forEach((id, i) => {
      const e = id ? st.players[id].ovr * roleFit(st.players[id], slots[i][0]) : 0;
      if (e < we) { we = e; worst = slots[i][0]; }
    });
    const gks = club.players.filter(id => st.players[id].pos === 'GK').length;
    if (gks < 2) return { role: 'GK', level: 0 };
    return { role: worst, level: we };
  }
  const ROLE_TO_POS = { GK: ['GK'], CB: ['CB'], LB: ['LB'], RB: ['RB'], LWB: ['LB', 'LW'], RWB: ['RB', 'RW'], DM: ['DM', 'CM'], CM: ['CM', 'DM', 'AM'], AM: ['AM', 'CM'], LM: ['LW', 'AM'], RM: ['RW', 'AM'], LW: ['LW', 'RW'], RW: ['RW', 'LW'], ST: ['ST'] };

  function aiTransfer(st) {
    const buyers = st.league.filter(id => id !== st.userClub).map(id => st.clubs[id]).filter(c => c.budget > 3000);
    const buyer = wpick(buyers, c => c.budget);
    if (!buyer) return;
    const need = needRole(st, buyer);
    const posList = ROLE_TO_POS[need.role] || ['CM'];
    const cands = [];
    for (const cid of st.league.concat(st.pool, st.overseas)) {
      if (cid === buyer.id || cid === st.userClub) continue;
      const c = st.clubs[cid];
      if (c.tier === 'pl' && c.rep > buyer.rep + 3) continue;
      if (c.tier !== 'os' && c.players.length <= 21) continue;
      for (const id of c.players) {
        const p = st.players[id];
        if (!posList.includes(p.pos) || p.ovr < need.level + 2 || E.age(st, p) > 31 || p.inj > 30) continue;
        if (p.joined && st.day - p.joined < 150) continue;
        if (E.untouchable(st, p) || !E.wouldJoin(st, p, buyer)) continue;
        const fee = E.askingPrice(st, p);
        if (fee > buyer.budget) continue;
        cands.push({ p, fee });
      }
    }
    if (!cands.length) return;
    cands.sort((x, y) => (y.p.ovr - y.fee / 25000) - (x.p.ovr - x.fee / 25000));
    const c = cands[Math.min(cands.length - 1, Math.floor(rand() * Math.min(3, cands.length)))];
    const fromName = st.clubs[c.p.club].name;
    completeTransfer(st, c.p, buyer, c.fee, E.wageDemand(st, c.p, buyer));
    st.aiDeals++;
    msg(st, { from: 'Transfer news', subj: c.p.name + ' joins ' + buyer.name, kind: 'news', body: buyer.name + ' have signed ' + c.p.name + ' (' + c.p.pos + ', ' + c.p.ovr + ') from ' + fromName + ' for ' + E.money(c.fee) + '.' });
    if (buyer.players.length > 30) aiOffload(st, buyer);
    const sellerClub = st.clubs[st.deals[0].from];
    if (sellerClub.tier !== 'os' && sellerClub.id !== st.userClub) ensureSquad(st, sellerClub);
  }
  function aiOffload(st, club) {
    while (club.players.length > 28) {
      const xi = new Set(pickXI(st, club, club.formation, { fatigue: false, pool: club.players.map(id => st.players[id]) }));
      const spare = club.players.map(id => st.players[id]).filter(p => !xi.has(p.id) && p.pos !== 'GK' && !(p.joined && st.day - p.joined < 150)).sort((a, b) => a.ovr - b.ovr)[0];
      if (!spare) break;
      const dest = st.clubs[pick(st.pool)];
      const fee = Math.round(E.value(st, spare) * 0.6 / 100) * 100;
      completeTransfer(st, spare, dest, fee, null);
      st.deals[0].quiet = true;
    }
  }
  function ensureSquad(st, club) {
    const gks = club.players.filter(id => st.players[id].pos === 'GK').length;
    const level = Math.round(clubPower(st, club)) - 6;
    if (gks < 2) genPlayer(st, club.id, 'GK', level - 3, ri(24, 33), false);
    while (club.players.length < 20) genPlayer(st, club.id, pick(['CB', 'CM', 'ST', 'LB', 'RB', 'LW', 'RW', 'DM']), level - 2, ri(22, 31), false);
  }

  function aiBidsForUser(st) {
    const club = st.clubs[st.userClub];
    if (st.offers.length >= 3) return;
    for (const id of club.players) {
      const p = st.players[id];
      if (st.offers.some(o => o.pid === id)) continue;
      const val = E.value(st, p);
      const chance = p.listed ? 0.12 : p.ovr >= 80 ? 0.006 : 0.0015;
      if (rand() >= chance) continue;
      const buyers = st.league.concat(st.overseas).filter(cid => cid !== club.id).map(cid => st.clubs[cid]).filter(c => (c.tier === 'os' || c.budget >= val * 0.8) && c.rep >= p.ovr - 12);
      const b = pick(buyers);
      if (!b) continue;
      const fee = Math.round(val * (p.listed ? 0.72 + rand() * 0.25 : 0.95 + rand() * 0.3) / 100) * 100;
      const max = Math.round(val * (p.listed ? 1.0 : 1.3 + rand() * 0.25) / 100) * 100;
      const o = { id: st.nextMsg + 1000, pid: id, club: b.id, fee, max: Math.max(max, fee), until: Math.min(st.day + 5, windowEnd(st)) };
      st.offers.push(o);
      msg(st, { from: b.name, subj: 'Offer for ' + p.name, kind: 'offer', offer: o.id, stop: true, body: offerBody(st, o) });
      if (st.offers.length >= 3) break;
    }
  }

  function daily(st) {
    const p0 = dparts(st.day);
    for (const id in st.players) {
      const p = st.players[id];
      const c = st.clubs[p.club];
      if (!c || c.tier === 'os') continue;
      if (p.inj > 0) {
        p.inj--;
        if (p.inj === 0) { p.injName = ''; p.fit = Math.min(p.fit, 80); if (p.club === st.userClub) msg(st, { from: 'Head physio', subj: p.name + ' back in training', kind: 'injury', body: p.name + ' has recovered and is available for selection, though he is short of match fitness.' }); }
      } else {
        const age = E.ageOn(p, st.day);
        p.fit = Math.min(100, p.fit + (age <= 23 ? 7 : age >= 31 ? 5 : 6));
        if (c.tier === 'pl' && rand() < 0.001) {
          const inj = rollInjury(); inj.days = Math.min(inj.days, 60);
          p.inj = inj.days; p.injName = inj.name;
          if (p.club === st.userClub) msg(st, { from: 'Head physio', subj: p.name + ' injured in training', kind: 'injury', body: p.name + ' suffered a ' + inj.name + ' in training and will be out for ' + durationText(inj.days) + '.' });
        }
      }
    }
    // offers expire
    for (const o of st.offers.slice()) if (st.day > o.until || !E.windowOpen(st)) {
      st.offers = st.offers.filter(x => x !== o);
      const m = st.inbox.find(x => x.offer === o.id); if (m && !m.done) m.done = 'Expired';
    }
    if (E.windowOpen(st)) {
      if (rand() < (p0.m === 1 ? 0.18 : 0.3)) aiTransfer(st);
      aiBidsForUser(st);
    }
    // window messages
    if ((p0.m === 9 && p0.d === 1) || (p0.m === 2 && p0.d === 1)) msg(st, { from: 'Head of recruitment', subj: 'Deadline day', kind: 'info', body: 'It is deadline day. The window shuts tonight, so any business needs to be done today.' });
    if ((p0.m === 9 && p0.d === 2) || (p0.m === 2 && p0.d === 2)) msg(st, { from: 'Head of recruitment', subj: 'Window closed', kind: 'info', body: 'The transfer window has closed. The next one opens on ' + E.fmtDate(E.nextWindow(st)) + '.' });
    if (p0.m === 1 && p0.d === 1) {
      msg(st, { from: 'Head of recruitment', subj: 'January window open', kind: 'info', body: 'The January transfer window is open until 1 February. Your budget is ' + E.money(st.clubs[st.userClub].budget) + '.' });
      develop(st, 0.5);
    }
    if (p0.m !== st.lastMonth) { monthly(st, st.lastMonth); st.lastMonth = p0.m; }
  }

  function monthly(st, prevMonth) {
    const p0 = dparts(st.day);
    const y = prevMonth > p0.m ? p0.y - 1 : p0.y;
    const from = dnum(y, prevMonth, 1), to = st.day - 1;
    const fx = st.fixtures.filter(f => f.done && f.day >= from && f.day <= to);
    if (fx.length >= 20) {
      const pts = {};
      for (const f of fx) {
        pts[f.h] = pts[f.h] || [0, 0]; pts[f.a] = pts[f.a] || [0, 0];
        const hp = f.hg > f.ag ? 3 : f.hg === f.ag ? 1 : 0, ap = f.ag > f.hg ? 3 : f.hg === f.ag ? 1 : 0;
        pts[f.h][0] += hp; pts[f.a][0] += ap; pts[f.h][1] += f.hg - f.ag; pts[f.a][1] += f.ag - f.hg;
      }
      const best = Object.keys(pts).sort((a, b) => pts[b][0] - pts[a][0] || pts[b][1] - pts[a][1])[0];
      const ratings = {};
      for (const f of fx) for (const side of ['h', 'a']) for (const [id, r] of f.rep.r[side]) { ratings[id] = ratings[id] || [0, 0]; ratings[id][0] += r; ratings[id][1]++; }
      const potm = Object.keys(ratings).filter(id => ratings[id][1] >= 3 && st.players[id]).sort((a, b) => ratings[b][0] / ratings[b][1] - ratings[a][0] / ratings[a][1])[0];
      const mName = E.monthName(prevMonth);
      if (best === st.userClub) {
        st.manager.trophies.push({ season: st.season, t: 'Manager of the Month (' + mName + ')', minor: true });
        st.board.conf = clamp(st.board.conf + 4, 0, 100);
        msg(st, { from: 'League office', subj: 'Manager of the Month', kind: 'award', stop: true, body: 'Congratulations. You have been named Manager of the Month for ' + mName + ' after taking ' + pts[best][0] + ' points.' });
      } else {
        msg(st, { from: 'League office', subj: mName + ' awards', kind: 'news', body: 'Manager of the Month: ' + st.clubs[best].name + ' (' + pts[best][0] + ' points).' + (potm ? '\nPlayer of the Month: ' + st.players[potm].name + ' (' + st.clubs[st.players[potm].club].name + '), average rating ' + (ratings[potm][0] / ratings[potm][1]).toFixed(2) + '.' : '') });
      }
      if (potm && st.players[potm].club === st.userClub) msg(st, { from: 'League office', subj: 'Player of the Month', kind: 'award', body: st.players[potm].name + ' is the Player of the Month for ' + mName + ', averaging ' + (ratings[potm][0] / ratings[potm][1]).toFixed(2) + '.' });
    }
    const played = st.fixtures.filter(f => f.done && (f.h === st.userClub || f.a === st.userClub)).length;
    if (played >= 8 && st.phase === 'season') {
      const pos = E.position(st, st.userClub);
      const target = TARGETS[st.clubs[st.userClub].expect].pos;
      const d = pos <= target ? 3 : pos <= target + 3 ? -2 : -6;
      st.board.conf = clamp(st.board.conf + d, 0, 100);
      if (st.board.conf < 30 && !st.board.warned) {
        st.board.warned = true;
        msg(st, { from: 'Chairman', subj: 'A word of warning', kind: 'board', stop: true, body: 'The board are concerned. We sit ' + ordinal(pos) + ' and the target is ' + TARGETS[st.clubs[st.userClub].expect].label.toLowerCase() + '. Results must improve quickly.' });
      }
      if (st.board.conf >= 40) st.board.warned = false;
    }
    for (const id of st.league) if (id !== st.userClub) st.clubs[id].formation = chooseFormation(st, st.clubs[id]);
  }

  function develop(st, factor) {
    for (const id in st.players) {
      const p = st.players[id];
      const c = st.clubs[p.club];
      if (!c) continue;
      const age = E.age(st, p);
      let base;
      if (age <= 19) base = 4; else if (age <= 21) base = 3; else if (age <= 23) base = 2; else if (age <= 26) base = 0.8;
      else if (age <= 29) base = 0; else if (age <= 31) base = -1.1; else if (age <= 33) base = -2.3; else base = -3.8;
      let d;
      if (base > 0) {
        const play = 0.55 + 0.75 * Math.min(1, p.s.mn / (1500 * factor));
        d = Math.min(p.pot - p.ovr, base * (0.5 + rand()) * play * factor);
      } else if (base < 0) d = base * (0.5 + rand()) * factor;
      else d = (rand() - 0.5) * factor;
      const before = p.ovr;
      p.ovr = clamp(Math.round(p.ovr + d), 35, 95);
      if (p.ovr > p.pot) p.pot = p.ovr;
      if (age >= 29) p.pot = p.ovr;
      if (p.club === st.userClub && p.ovr - before >= 3) msg(st, { from: 'Head coach', subj: p.name + ' is flying', kind: 'assistant', body: p.name + ' has improved markedly in training and is now rated ' + p.ovr + '.' });
    }
  }

  /* ---------------- advancing time ---------------- */
  E.todaysUserFixture = st => st.fixtures.find(f => f.day === st.day && !f.done && (f.h === st.userClub || f.a === st.userClub)) || null;
  E.nextUserFixture = st => st.fixtures.filter(f => !f.done && (f.h === st.userClub || f.a === st.userClub)).sort((a, b) => a.day - b.day)[0] || null;
  E.seasonDone = st => st.fixtures.length > 0 && st.fixtures.every(f => f.done);

  // Advance until the next user match day or an important message. Returns a reason.
  E.advance = function (st) {
    if (st.phase !== 'season') return 'phase';
    if (E.seasonDone(st)) return 'season-end';
    if (E.todaysUserFixture(st)) return 'match';
    const before = st.nextMsg;
    for (let i = 0; i < 400; i++) {
      st.day++;
      daily(st);
      if (st.board.conf <= 8 && st.manager.p >= 10) { sack(st); return 'sacked'; }
      if (E.todaysUserFixture(st)) return 'match';
      const fresh = st.inbox.filter(m => m.id >= before && m.stop);
      if (fresh.length) return 'message';
      // AI-only match days (should not happen in a full league, but keep safe)
      const fx = st.fixtures.filter(f => f.day === st.day && !f.done);
      if (fx.length) { for (const f of fx) { const m = E.createMatch(st, f); E.simulate(st, m); E.applyMatch(st, m); } }
    }
    return 'idle';
  };

  // Play every other fixture of the day (user match already applied)
  E.otherMatches = function (st) {
    return st.fixtures.filter(f => f.day === st.day && !f.done && f.h !== st.userClub && f.a !== st.userClub).map(f => { const m = E.createMatch(st, f); E.simulate(st, m); return m; });
  };
  E.afterMatchDay = function (st) {
    if (st.board.conf <= 8 && st.manager.p >= 10) { sack(st); return 'sacked'; }
    if (E.seasonDone(st)) { endSeason(st); return 'season-end'; }
    return 'ok';
  };

  function sack(st) {
    const club = st.clubs[st.userClub];
    st.phase = 'sacked';
    st.manager.clubs[st.manager.clubs.length - 1].to = st.day;
    st.jobOffers = jobOffers(st, club.id);
    msg(st, { from: 'Chairman', subj: 'You have been dismissed', kind: 'board', stop: true, body: 'The board have decided to relieve you of your duties at ' + club.name + '. We thank you for your efforts and wish you well.' });
  }
  function jobOffers(st, exclude) {
    const cands = st.league.filter(id => id !== exclude).sort(() => rand() - 0.5).sort((a, b) => st.clubs[a].rep - st.clubs[b].rep);
    return cands.slice(0, 8).sort(() => rand() - 0.5).slice(0, 3);
  }

  /* ---------------- season end ---------------- */
  function endSeason(st) {
    const table = E.table(st);
    const user = st.clubs[st.userClub];
    const pos = table.find(r => r.id === user.id).pos;
    const target = TARGETS[user.expect];
    const champ = table[0].id;
    const relegated = table.slice(-3).map(r => r.id);
    const all = st.league.flatMap(id => st.clubs[id].players).map(id => st.players[id]);
    const avg = p => (p.s.rn ? p.s.rs / p.s.rn : 0);
    const best = (arr, f) => arr.slice().sort((a, b) => f(b) - f(a))[0];
    const awards = {
      boot: best(all, p => p.s.g * 100 + p.s.a),
      assists: best(all, p => p.s.a * 100 + p.s.g),
      glove: best(all.filter(p => p.pos === 'GK'), p => p.s.cs * 100 - p.s.ap),
      potsy: best(all.filter(p => p.s.ap >= 25), avg),
      young: best(all.filter(p => p.s.ap >= 15 && E.age(st, p) <= 21), avg)
    };
    let verdict, delta;
    if (relegated.includes(user.id)) { verdict = 'Relegated. The board have dismissed you.'; delta = -100; }
    else if (pos <= target.pos - 3) { verdict = 'Outstanding. You smashed the target of ' + target.label.toLowerCase() + '.'; delta = 25; }
    else if (pos <= target.pos) { verdict = 'Target met: ' + target.label.toLowerCase() + '.'; delta = 12; }
    else if (pos <= target.pos + 2) { verdict = 'Disappointing. The target was ' + target.label.toLowerCase() + '.'; delta = -12; }
    else { verdict = 'Unacceptable. The target was ' + target.label.toLowerCase() + '.'; delta = -30; }
    st.board.conf = clamp(st.board.conf + delta, 0, 100);
    const sacked = relegated.includes(user.id) || st.board.conf < 15;
    if (champ === user.id) st.manager.trophies.push({ season: st.season, t: 'League champions' });
    const summary = {
      season: st.season, champ, runner: table[1].id, relegated, userClub: user.id, pos, target: user.expect, verdict, sacked, conf: st.board.conf,
      awards: Object.fromEntries(Object.entries(awards).filter(([, p]) => p).map(([k, p]) => [k, { pid: p.id, name: p.name, club: p.club, g: p.s.g, a: p.s.a, cs: p.s.cs, avg: Math.round(avg(p) * 100) / 100 }])),
      table: table.map(r => [r.id, r.pts, r.gd])
    };
    st.history.unshift({ season: st.season, champ, user: user.id, pos, pts: table.find(r => r.id === user.id).pts, top: summary.awards.boot ? summary.awards.boot.name : '' });
    st.lastSeason = summary;
    st.phase = 'end';
  }

  E.startNextSeason = function (st) {
    const S = st.lastSeason;
    const table = S.table;
    // archive stats
    for (const id in st.players) {
      const p = st.players[id];
      if (p.s.ap) p.hist.unshift({ season: st.season, club: p.club, ap: p.s.ap, g: p.s.g, a: p.s.a, avg: p.s.rn ? Math.round(p.s.rs / p.s.rn * 100) / 100 : 0 });
      if (p.hist.length > 12) p.hist.length = 12;
      p.car.ap += p.s.ap; p.car.g += p.s.g; p.car.a += p.s.a;
      p.s = newSeasonStats(); p.form = []; p.sus = 0; p.moaned = false;
      p.fit = 100;
    }
    // reputation and budgets by finish
    table.forEach(([id], i) => {
      const c = st.clubs[id];
      const pos = i + 1;
      c.rep = clamp(c.rep + (pos === 1 ? 2 : pos <= 4 ? 1 : pos <= 8 ? 0.3 : pos >= 18 ? -2 : pos >= 15 ? -0.5 : 0), 55, 96);
      const base = 12000 + Math.pow(Math.max(0, c.rep - 60), 2) * 85;
      c.budget = Math.round((c.budget * 0.4 + base * (pos === 1 ? 1.25 : pos <= 4 ? 1.15 : pos <= 7 ? 1.05 : pos >= 17 ? 0.85 : 1)) / 500) * 500;
    });
    // promotion and relegation
    const promoted = [];
    const poolClubs = st.pool.slice();
    for (let i = 0; i < 3 && poolClubs.length; i++) {
      const c = wpick(poolClubs.map(id => st.clubs[id]), x => Math.pow(Math.max(1, x.rep - 55), 2));
      promoted.push(c.id);
      poolClubs.splice(poolClubs.indexOf(c.id), 1);
    }
    for (const id of S.relegated) { st.league = st.league.filter(x => x !== id); st.pool.push(id); st.clubs[id].tier = 'ch'; st.clubs[id].budget = Math.round(st.clubs[id].budget * 0.6); }
    for (const id of promoted) {
      st.pool = st.pool.filter(x => x !== id);
      st.league.push(id);
      const c = st.clubs[id];
      c.tier = 'pl';
      if (c.players.length < 20) genSquad(st, id, 71 + ri(0, 3));
      if (c.players.length > 30) aiOffload(st, c);
      c.budget = Math.max(c.budget, 25000 + ri(0, 15) * 1000);
      c.formation = chooseFormation(st, c);
      fixNumbers(st, c);
    }
    // retirements and youth intake
    for (const id of st.league.concat(st.pool)) {
      const c = st.clubs[id];
      if (!c.players.length) continue;
      for (const pid of c.players.slice()) {
        const p = st.players[pid];
        const age = E.age(st, p);
        if ((age >= 36 && rand() < 0.6) || (age >= 34 && p.ovr < 68 && rand() < 0.5) || age >= 39) {
          c.players = c.players.filter(x => x !== pid);
          p.club = null; p.retired = st.season;
          if (id === st.userClub) msg(st, { from: 'Club secretary', subj: p.name + ' retires', kind: 'info', body: p.name + ' has announced his retirement at the age of ' + age + '. Thank you for the memories.' });
        }
      }
      if (st.league.includes(id)) {
        const n = ri(2, 3);
        const names = [];
        for (let i = 0; i < n; i++) {
          const pos = pick(['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST']);
          const wonder = rand() < 0.08;
          const p = genPlayer(st, id, pos, ri(50, 61) + (wonder ? 5 : 0), ri(16, 17), true);
          if (wonder) p.pot = ri(84, 90);
          names.push(p.name + ' (' + p.pos + ', potential ' + p.pot + ')');
        }
        if (id === st.userClub) msg(st, { from: 'Academy director', subj: 'Youth intake', kind: 'info', body: 'This year\'s academy graduates have joined the first-team squad: ' + names.join(', ') + '.' });
        ensureSquad(st, c);
        if (c.players.length > 30 && id !== st.userClub) aiOffload(st, c);
      }
      fixNumbers(st, c);
    }
    st.season += 1;
    st.day = dnum(st.season, 7, 1);
    st.lastMonth = 7;
    develop(st, 1);
    for (const id in st.players) { const p = st.players[id]; if (p.club && st.clubs[p.club].tier !== 'os') p.wage = Math.max(p.wage, Math.round(E.wage(st, p) * 0.9)); }
    for (const id of st.league) {
      const c = st.clubs[id];
      c.formation = id === st.userClub ? c.formation : chooseFormation(st, c);
      c.wageBudget = Math.max(Math.round(E.wageBill(st, c) * 1.1), c.wageBudget || 0);
    }
    genFixtures(st);
    setExpectations(st);
    st.offers = []; st.neg = {};
    if (S.sacked) {
      st.phase = 'sacked';
      st.jobOffers = jobOffers(st, S.userClub);
      st.manager.clubs[st.manager.clubs.length - 1].to = st.day;
    } else {
      st.phase = 'season';
      const c = st.clubs[st.userClub];
      E.repairUserXI(st, c);
      msg(st, { from: 'Chairman', subj: 'The ' + E.seasonLabel(st.season) + ' season', kind: 'board', body: 'A new season begins. Our target: ' + TARGETS[c.expect].label.toLowerCase() + '.\n\nTransfer budget: ' + E.money(c.budget) + '. Wage budget: ' + E.wageStr(c.wageBudget) + '.\n\nPromoted: ' + promoted.map(id => st.clubs[id].name).join(', ') + '.' });
    }
  };

  E.acceptJob = function (st, clubId) {
    st.jobOffers = null;
    E.takeJob(st, clubId, false);
  };

  /* ---------------- search ---------------- */
  E.searchPlayers = function (st, f) {
    const out = [];
    const tiers = f.tier === 'all' ? ['pl', 'ch', 'os'] : [f.tier];
    const q = f.q ? E.fold(f.q) : '';
    for (const id in st.players) {
      const p = st.players[id];
      if (!p.club || p.club === st.userClub) continue;
      const c = st.clubs[p.club];
      if (!tiers.includes(c.tier)) continue;
      if (c.tier === 'ch' && !st.pool.includes(c.id)) continue;
      if (f.pos && f.pos !== 'ALL' && p.pos !== f.pos && !(p.alt || []).includes(f.pos)) continue;
      const age = E.age(st, p);
      if (f.maxAge && age > f.maxAge) continue;
      if (f.minOvr && Math.max(p.ovr, f.byPot ? p.pot : 0) < f.minOvr) continue;
      if (q && !E.fold(p.name).includes(q) && !E.fold(c.name).includes(q)) continue;
      const val = E.value(st, p);
      if (f.maxFee && val > f.maxFee) continue;
      out.push(p);
    }
    out.sort((a, b) => (f.sort === 'value' ? E.value(st, b) - E.value(st, a) : f.sort === 'pot' ? b.pot - a.pot || b.ovr - a.ovr : f.sort === 'age' ? E.age(st, a) - E.age(st, b) : b.ovr - a.ovr || b.pot - a.pot));
    return out;
  };

  E.release = function (st, pid) {
    const p = st.players[pid];
    const club = st.clubs[p.club];
    const cost = Math.round(p.wage * 20);
    if (club.budget < cost) return { text: 'You cannot afford the ' + E.money(cost) + ' pay-off.' };
    club.budget -= cost;
    club.players = club.players.filter(id => id !== pid);
    club.xi = (club.xi || []).map(id => (id === pid ? null : id));
    club.bench = (club.bench || []).filter(id => id !== pid);
    const dest = st.clubs[pick(st.pool)];
    dest.players.push(pid); p.club = dest.id; p.listed = false;
    return { ok: true, text: p.name + ' has been released (pay-off ' + E.money(cost) + ') and joins ' + dest.name + '.' };
  };

  E.squadNeeds = needRole;

  if (typeof module !== 'undefined' && module.exports) module.exports = E;
  else root.GafferEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);
