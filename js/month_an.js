/* «Итоги месяца»: расчёт показателей магазина или региона, «за счёт чего», выводы и план действий. */
(function (G) {
  "use strict";
  const KPI = (G.KPI = G.KPI || {});
  const M_ = () => KPI.month;
  const isn = (v) => typeof v === "number" && isFinite(v);
  const fmt = (v, d = 1, s = false) => KPI.analysis.fmt(v, d, s);
  const div = (a, b) => (isn(a) && isn(b) && b !== 0 ? a / b : null);
  const pct = (a, b) => (isn(a) && isn(b) && b > 0 ? (a / b - 1) * 100 : null);
  const pp = (a, b) => (isn(a) && isn(b) ? a - b : null);
  // компактные рубли для текста: 1,43 млн ₽, 735 тыс ₽
  function rubS(v, signed) {
    if (!isn(v)) return "—";
    const a = Math.abs(v), sg = v < 0 ? "−" : signed && v > 0 ? "+" : "";
    if (a >= 1e9) return `${sg}${fmt(a / 1e9, 2)} млрд ₽`;
    if (a >= 1e6) return `${sg}${fmt(a / 1e6, a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2)} млн ₽`;
    if (a >= 1e3) return `${sg}${fmt(a / 1e3, 0)} тыс ₽`;
    return `${sg}${fmt(a, 0)} ₽`;
  }
  const pctS = (v, d = 1) => (isn(v) ? `${fmt(v, d, true)}%` : "—");
  const ppS = (v, d = 1) => (isn(v) ? `${fmt(v, d, true)} п.п.` : "—");

  // ---------------------------------------------------------------- историческая справка: суммы за период
  const HB = { rev: "Оборот", traffic: "Трафик", checks: "Кол-во чеков", items: "Кол-во товаров", acc: "Оборот Акс", srv: "Оборот услуги",
    credit: "Оборот Кредита", pickup: "Оборот PickUP", b2b: "Оборот B2B", sellers: "Кол-во продавцов с чеками" };
  const HP = { plan: ["Вып. плана оборот", "rev"], planAcc: ["Вып. плана акс", "acc"], planSrv: ["Вып. плана услуги", "srv"] };
  function histPeriod(M, codes, y, months) {
    const o = { n: 0 }; Object.keys(HB).forEach((k) => (o[k] = 0)); o.plan = 0; o.planAcc = 0; o.planSrv = 0; o.dig = 0; o.digBase = 0;
    const has = {};
    if (!M.hist) return null;
    for (const c of codes) {
      const st = M.hist.stores[c]; const Y = st && st.y[y]; if (!Y) continue;
      let any = false;
      for (const m of months) {
        for (const [k, nm] of Object.entries(HB)) { const a = Y[nm]; if (a && isn(a[m])) { o[k] += a[m]; has[k] = true; if (k === "rev" && a[m] !== 0) any = true; } }
        for (const [k, [nm, base]] of Object.entries(HP)) {
          const a = Y[nm], b = Y[HB[base]];
          if (a && b && isn(a[m]) && a[m] > 0 && isn(b[m])) { o[k] += b[m] / (a[m] / 100); o[k + "Base"] = (o[k + "Base"] || 0) + b[m]; has[k] = true; }
        }
        const d = Y["Доля Digital"], r = Y["Оборот"];
        if (d && r && isn(d[m]) && isn(r[m])) { o.dig += (d[m] / 100) * r[m]; o.digBase += r[m]; has.dig = true; }
      }
      if (any) o.n++;
    }
    if (!o.n) return null;
    const d = (k) => (has[k] ? o[k] : null);
    const R = { n: o.n, rev: d("rev"), traffic: d("traffic"), checks: d("checks"), items: d("items"), acc: d("acc"), srv: d("srv"), credit: d("credit"),
      pickup: d("pickup"), b2b: d("b2b"), sellers: months.length === 1 ? d("sellers") : null };
    R.conv = div(R.checks, R.traffic); if (R.conv != null) R.conv *= 100;
    R.avg = div(R.rev, R.checks); R.price = div(R.rev, R.items); R.upt = div(R.items, R.checks);
    const sh = (a) => { const x = div(a, R.rev); return x == null ? null : x * 100; };
    R.accSh = sh(R.acc); R.srvSh = sh(R.srv); R.creditSh = sh(R.credit); R.pickupSh = sh(R.pickup); R.b2bSh = sh(R.b2b);
    R.planPct = has.plan ? div(o.planBase, o.plan) * 100 : null;
    R.accPlanPct = has.planAcc ? div(o.planAccBase, o.planAcc) * 100 : null;
    R.srvPlanPct = has.planSrv ? div(o.planSrvBase, o.planSrv) * 100 : null;
    R.dig = has.dig ? div(o.dig, o.digBase) * 100 : null;
    R.planRub = has.plan ? o.plan : null;
    return R;
  }
  const KPI_ROWS = [  // [ключ, название, тип: sum|avg|pct, знаков]
    ["rev", "Оборот", "sum", 0], ["traffic", "Трафик", "sum", 0], ["checks", "Чеки", "sum", 0], ["conv", "Конверсия", "pct", 1],
    ["eff", "Эффективность", "eff", 1], ["avg", "Средний чек", "avg", 0], ["price", "Средняя цена", "avg", 0], ["upt", "Штук в чеке", "avg", 2],
    ["acc", "Оборот аксессуаров", "sum", 0], ["accSh", "Доля аксессуаров", "pct", 1], ["srv", "Оборот услуг", "sum", 0], ["srvSh", "Доля услуг", "pct", 1],
    ["creditSh", "Доля кредита", "pct", 1], ["pickupSh", "Доля PickUp (интернет)", "pct", 1], ["b2bSh", "Доля B2B", "pct", 1], ["dig", "Доля Digital", "pct", 1],
  ];
  function deltaOf(type, k, a, b) {
    if (!a || !b) return null;
    if (type === "eff") { const r = pct(a.rev, b.rev), t = pct(a.traffic, b.traffic); return r != null && t != null ? r - t : null; }
    if (type === "pct") return pp(a[k], b[k]);
    return pct(a[k], b[k]);
  }
  // разложение изменения оборота: трафик × конверсия × средний чек (и чек = цена × штуки в чеке), в рублях
  function decompose(a, b) {
    if (!a || !b || !(a.rev > 0) || !(b.rev > 0) || !(a.traffic > 0) || !(b.traffic > 0) || !(a.checks > 0) || !(b.checks > 0)) return null;
    const dR = a.rev - b.rev, L = Math.log(a.rev / b.rev);
    const parts = { traffic: Math.log(a.traffic / b.traffic), conv: Math.log(a.conv / b.conv), price: Math.log(a.price / b.price), upt: Math.log(a.upt / b.upt) };
    const out = { dR };
    if (Math.abs(L) < 1e-9) { Object.keys(parts).forEach((k) => (out[k] = 0)); return out; }
    Object.entries(parts).forEach(([k, v]) => (out[k] = (v / L) * dR));
    out.avg = out.price + out.upt;
    return out;
  }

  // магазин работал полный месяц: оборот не меньше четверти от его обычного месячного (медиана за 12 месяцев до этого)
  function fullMonth(M, code, y, m) {
    const st = M.hist && M.hist.stores[code]; if (!st) return false;
    const get = (yy, mm) => { const a = st.y[yy] && st.y[yy]["Оборот"]; return a && isn(a[mm]) ? a[mm] : null; };
    const v = get(y, m); if (!(v > 0)) return false;
    const hist = [];
    for (let k = 1; k <= 12; k++) { let mm = m - k, yy = y; while (mm < 0) { mm += 12; yy--; } const x = get(yy, mm); if (x > 0) hist.push(x); }
    if (hist.length < 3) return false;           // новый магазин — не сравниваем
    hist.sort((a, b) => a - b);
    return v >= hist[Math.floor(hist.length / 2)] * 0.25;
  }

  // ---------------------------------------------------------------- анализ выбранного объекта
  function analyze(M, sel, norms) {
    norms = Object.assign({}, KPI.analysis.DEFAULT_NORMS, norms || {});
    const MM = M_();
    const codes = MM.codesFor(M, sel);
    const Y = M.Y, Mo = M.Mo, pm = (Mo + 11) % 12, pY = Mo === 0 ? Y - 1 : Y;
    const mName = MM.MONTHS[Mo], prevName = MM.MONTHS[pm];
    // регион для сравнения — только сопоставимые магазины (LfL): полный месяц в этом году, в прошлом году и в прошлом месяце
    const lflOnly = (cs) => (M.hist ? cs.filter((c) => fullMonth(M, c, Y, Mo) && fullMonth(M, c, Y - 1, Mo) && fullMonth(M, c, pY, pm)) : cs);
    const benchOf = (level, name) => { const all = MM.codesFor(M, { level, name }), l = lflOnly(all); return { level, name, codes: l.length ? l : all, lfl: l.length > 0, total: all.length }; };
    const res = { type: "month", level: sel.level, sel, code: sel.level === "store" ? sel.code : sel.name, M, Y, Mo, norms, codes,
      monthLabel: `${mName[0].toUpperCase() + mName.slice(1)} ${Y}`, prevLabel: prevName, pyLabel: `${mName} ${Y - 1}`, notes: [] };
    if (sel.level === "store") {
      const a = MM.attrs(M, sel.code); res.attrs = a;
      res.name = `Магазин ${sel.code}`; res.sub = [a.city, a.asm ? `ASM ${a.asm}` : "", a.dsm].filter(Boolean).join(" · ");
      res.bench = a.asm ? benchOf("asm", a.asm) : null;
    } else if (sel.level === "group") {
      res.code = codes.length <= 4 ? codes.join("_") : `${codes.slice(0, 3).join("_")}_i_dr`;
      res.name = codes.length <= 4 ? `Магазины ${codes.join(", ")}` : `Магазины ${codes.slice(0, 3).join(", ")} и ещё ${codes.length - 3}`;
      const asms = [...new Set(codes.map((c) => MM.attrs(M, c).asm).filter(Boolean))], dsms = [...new Set(codes.map((c) => MM.attrs(M, c).dsm).filter(Boolean))];
      res.sub = `выбрано магазинов: ${codes.length}${asms.length ? " · " + asms.join(", ") : ""}`;
      res.bench = asms.length === 1 ? benchOf("asm", asms[0]) : dsms.length === 1 ? benchOf("dsm", dsms[0]) : null;
    } else {
      res.name = sel.name; res.sub = sel.level === "asm" ? `ASM · магазинов ${codes.length}` : sel.level === "dsm" ? `Дивизион · магазинов ${codes.length}` : `магазинов ${codes.length}`;
      const d = codes.length ? MM.attrs(M, codes[0]).dsm : "";
      res.bench = sel.level === "asm" && d ? benchOf("dsm", d) : null;
    }
    const ytdM = []; for (let m = 0; m <= Mo; m++) ytdM.push(m);
    // ---- KPI из справки
    if (M.hist) {
      const P = { cur: histPeriod(M, codes, Y, [Mo]), prev: histPeriod(M, codes, pY, [pm]), py: histPeriod(M, codes, Y - 1, [Mo]),
        ytd: histPeriod(M, codes, Y, ytdM), ytdPy: histPeriod(M, codes, Y - 1, ytdM) };
      // LfL: магазины с оборотом и в этом, и в прошлом году
      const lfl = codes.filter((c) => fullMonth(M, c, Y, Mo) && fullMonth(M, c, Y - 1, Mo));
      P.lflCur = lfl.length ? histPeriod(M, lfl, Y, [Mo]) : null; P.lflPy = lfl.length ? histPeriod(M, lfl, Y - 1, [Mo]) : null;
      res.lflN = lfl.length; res.P = P;
      res.kpi = KPI_ROWS.map(([k, label, type, d]) => {
        const cur = type === "eff" ? null : P.cur ? P.cur[k] : null;
        return { k, label, type, d, cur, ytd: type === "eff" ? null : P.ytd ? P.ytd[k] : null,
          dPrev: deltaOf(type, k, P.cur, P.prev), dPy: deltaOf(type, k, P.cur, P.py), dLfl: deltaOf(type, k, P.lflCur, P.lflPy), dYtd: deltaOf(type, k, P.ytd, P.ytdPy) };
      }).filter((r) => r.cur != null || r.dPy != null || r.dPrev != null);
      res.decPy = decompose(P.cur, P.py); res.decPrev = decompose(P.cur, P.prev);
      // факторы оборота — просто данные: этот год, прошлый год, изменение
      res.factors = P.cur && P.py ? [["traffic", "Трафик", 0, "", "pct"], ["conv", "Конверсия", 1, "%", "pp"], ["checks", "Чеки", 0, "", "pct"], ["avg", "Средний чек", 0, " ₽", "pct"],
        ["price", "Средняя цена", 0, " ₽", "pct"], ["upt", "Штук в чеке", 2, "", "pct"]].map(([k, label, d, u, t]) => ({ k, label, d, u, t, cur: P.cur[k], py: P.py[k], prev: P.prev ? P.prev[k] : null,
        dPy: t === "pp" ? pp(P.cur[k], P.py[k]) : pct(P.cur[k], P.py[k]), dPrev: P.prev ? (t === "pp" ? pp(P.cur[k], P.prev[k]) : pct(P.cur[k], P.prev[k])) : null })) : null;
      // помесячная динамика оборота: этот и прошлый год
      res.series = [Y - 1, Y].map((yy) => ({ year: yy, rev: Array.from({ length: 12 }, (_, m) => { const p = histPeriod(M, codes, yy, [m]); return p ? p.rev : null; }),
        conv: Array.from({ length: 12 }, (_, m) => { const p = histPeriod(M, codes, yy, [m]); return p ? p.conv : null; }) }));
      if (res.bench) { const b = histPeriod(M, res.bench.codes, Y, [Mo]); res.benchCur = b; res.benchPy = histPeriod(M, res.bench.codes, Y - 1, [Mo]); }
    } else res.notes.push("Нет исторической справки — оборот, трафик, конверсия и чек не рассчитаны.");
    // ---- гросс-маржа
    if (M.g && (M.g.month || M.g.prev || M.g.ytd)) {
      const g = {};
      for (const k of ["month", "prev", "ytd"]) {
        const G2 = M.g[k]; if (!G2) continue;
        let rev = 0, gm = 0, n = 0;
        for (const c of codes) { const v = G2.stores[c]; if (v) { rev += v.rev; gm += v.gm; n++; } }
        if (n) g[k] = { rev, gm, pct: rev ? (gm / rev) * 100 : null, n };
      }
      if (g.month) {
        g.dPrevGm = g.prev ? pct(g.month.gm, g.prev.gm) : null; g.dPrevPct = g.prev ? pp(g.month.pct, g.prev.pct) : null;
        g.dYtdPct = g.ytd ? pp(g.month.pct, g.ytd.pct) : null;
        // изменение гросса к прошлому месяцу: из-за оборота и из-за маржинальности
        if (g.prev && isn(g.prev.pct)) { g.dGm = g.month.gm - g.prev.gm; g.effRev = (g.month.rev - g.prev.rev) * g.prev.pct / 100; g.effPct = g.month.rev * (g.month.pct - g.prev.pct) / 100; }
      }
      if (res.bench && M.g.month) {
        let rev = 0, gm = 0; for (const c of res.bench.codes) { const v = M.g.month.stores[c]; if (v) { rev += v.rev; gm += v.gm; } }
        g.benchPct = rev ? (gm / rev) * 100 : null;
      }
      if (Object.keys(g).length) res.gross = g;
    }
    if (M.ggroup) {
      const A = {};
      for (const c of codes) for (const x of M.ggroup.stores[c] || []) { const o = A[x.id] || (A[x.id] = { id: x.id, name: x.name, rev: 0, gm: 0 }); o.rev += x.rev; o.gm += x.gm; }
      const L = Object.values(A).map((o) => ({ ...o, pct: o.rev > 0 ? (o.gm / o.rev) * 100 : null }));
      const tot = L.reduce((a, o) => a + o.gm, 0);
      // доля в гроссе магазина: от гросса за месяц (файл по магазинам), иначе от суммы по группам
      const base = res.gross && res.gross.month && res.gross.month.gm > 0 ? res.gross.month.gm : tot > 0 ? tot : null;
      L.forEach((o) => (o.share = base ? (o.gm / base) * 100 : null));
      if (L.length) res.ggroups = { top: [...L].sort((a, b) => b.gm - a.gm).slice(0, 10), anti: [...L].sort((a, b) => a.gm - b.gm).slice(0, 10),
        neg: L.filter((o) => o.gm < 0).sort((a, b) => a.gm - b.gm).slice(0, 10), all: Object.fromEntries(L.map((o) => [o.id, o.pct])), list: L, total: tot, negSum: L.filter((o) => o.gm < 0).reduce((a, o) => a + o.gm, 0) };
    }
    // ---- подкатегории: топ-15 роста и падения к прошлому месяцу
    if (M.cat) {
      const A = {};
      for (const c of codes) for (const x of M.cat.stores[c] || []) {
        const o = A[x.id] || (A[x.id] = { id: x.id, name: x.name, rev: [0, 0, 0], qty: [0, 0, 0], checks: [0, 0, 0] });
        for (let k = 0; k < 3; k++) { o.rev[k] += x.rev[k]; o.qty[k] += x.qty[k]; o.checks[k] += x.checks[k]; }
      }
      const tot = Object.values(A).reduce((a, o) => a + o.rev[2], 0);
      const L = Object.values(A).filter((o) => o.rev[1] || o.rev[2]).map((o) => {
        const pr = (k) => (o.qty[k] > 0 ? o.rev[k] / o.qty[k] : null), ch = (k) => (o.checks[k] > 0 ? o.rev[k] / o.checks[k] : null);
        return { id: o.id, name: o.name, rev: o.rev[2], revPrev: o.rev[1], revYtd: o.rev[0], d: o.rev[2] - o.rev[1], dPct: pct(o.rev[2], o.rev[1]),
          qty: o.qty[2], qtyPrev: o.qty[1], dQty: pct(o.qty[2], o.qty[1]), price: pr(2), dPrice: pct(pr(2), pr(1)), chk: ch(2), dChk: pct(ch(2), ch(1)), share: tot ? (o.rev[2] / tot) * 100 : null };
      });
      res.cats = { top: L.filter((o) => o.d > 0).sort((a, b) => b.d - a.d).slice(0, 15), anti: L.filter((o) => o.d < 0).sort((a, b) => a.d - b.d).slice(0, 15), total: tot,
        totalPrev: Object.values(A).reduce((a, o) => a + o.rev[1], 0), n: L.length, list: L };
    }
    // ---- аксессуары (отчётный месяц, к прошлому году)
    // аксессуары и ЧДУ из «KPI месяц» — если нет отчётов по аксессуарам и сервисам
    const accKpi = (cs) => {
      const K = M.kpi; if (!K || !cs.length) return null;
      const c = histPeriod(M, cs, Y, [Mo]), p = histPeriod(M, cs, Y - 1, [Mo]), q = histPeriod(M, cs, pY, [pm]);
      if (!c || !isn(c.acc) || !isn(c.rev) || c.rev <= 0) return null;
      const sh = (x) => (x && isn(x.acc) && isn(x.rev) && x.rev > 0 ? (x.acc / x.rev) * 100 : null);
      const rows = cs.map((k) => K.stores[k]).filter(Boolean);
      let att = null, dAtt = null, dPrevAtt = null;
      if (cs.length === 1 && rows[0]) { att = rows[0].att; dAtt = rows[0].attYoy; dPrevAtt = rows[0].attPrev; }
      else { const w = rows.filter((x) => isn(x.att) && isn(x.checks)); const W = w.reduce((a, x) => a + x.checks, 0); if (W) att = w.reduce((a, x) => a + x.att * x.checks, 0) / W; }
      const t = { acc: c.acc, rev: c.rev, sh: sh(c), shPY: sh(p), dSh: pp(sh(c), sh(p)), yoy: pct(c.acc, p && p.acc), d: pp(c.acc, p && p.acc), accPY: p ? p.acc : null,
        dPrev: pct(c.acc, q && q.acc), dPrevSh: pp(sh(c), sh(q)), att: isn(att) ? att : null, dAtt, dPrevAtt };
      return { t, eco: [] };
    };
    const chduKpi = (cs) => {
      const K = M.kpi; if (!K || !cs.length) return null;
      const c = histPeriod(M, cs, Y, [Mo]), q = histPeriod(M, cs, pY, [pm]);
      const rows = cs.map((k) => ({ x: K.stores[k], r: M.hist.stores[k] && M.hist.stores[k].y[Y] && M.hist.stores[k].y[Y]["Оборот"] ? M.hist.stores[k].y[Y]["Оборот"][Mo] : 0 })).filter((z) => z.x && isn(z.x.chdu));
      if (!rows.length) return null;
      const W = rows.reduce((a, z) => a + (z.r || 0), 0);
      const avg = (f) => (W ? rows.reduce((a, z) => a + (f(z.x) || 0) * (z.r || 0), 0) / W : null);
      const single = cs.length === 1 && rows.length === 1 ? rows[0].x : null;
      const chdu = single ? single.chdu : avg((x) => x.chdu);
      return { types: [], ext: [], srv: c && isn(c.srv) ? c.srv : 0, rev: c && isn(c.rev) ? c.rev : 0, goodsQty: 0, chdu, net: 0,
        chduPrev: single ? (single.chdu - (single.chduPrev || 0)) : null, dPrevChdu: single ? single.chduPrev : null, dChduYoy: single ? single.chduYoy : null };
    };
    const accAgg = (cs, m = Mo) => {
      if (!M.acc) return null;
      const E = {}, T = {};
      for (const c of cs) { const st = M.acc.stores[c]; const mm = st && st.m[m]; if (!mm) continue;
        for (const [eco, o] of Object.entries(mm)) { const e = E[eco] || (E[eco] = {}); for (const [k, v] of Object.entries(o)) { e[k] = (e[k] || 0) + v; T[k] = (T[k] || 0) + v; } } }
      if (!Object.keys(T).length) return null;
      const der = (o, name) => ({ name, acc: o.acc || 0, rev: o.rev || 0, accPY: o.accPY || 0, revPY: o.revPY || 0, sh: o.rev ? ((o.acc || 0) / o.rev) * 100 : null,
        shPY: o.revPY ? ((o.accPY || 0) / o.revPY) * 100 : null, yoy: pct(o.acc, o.accPY), d: (o.acc || 0) - (o.accPY || 0),
        att: o.chkGoodsR ? ((o.chkAccR || 0) / o.chkGoodsR) * 100 : null, attPY: o.chkGoodsPYR ? ((o.chkAccPYR || 0) / o.chkGoodsPYR) * 100 : null,
        plan: o.planAcc ? ((o.acc || 0) / o.planAcc) * 100 : null, price: o.accQty ? o.acc / o.accQty : null });
      const t = der(T, "Всего");
      t.dSh = pp(t.sh, t.shPY); t.dAtt = pp(t.att, t.attPY);
      const eco = Object.entries(E).map(([n, o]) => { const x = der(o, n); x.dSh = pp(x.sh, x.shPY); x.dAtt = pp(x.att, x.attPY); return x; }).filter((x) => x.rev || x.acc).sort((a, b) => b.acc - a.acc);
      return { t, eco };
    };
    res.acc = accAgg(codes) || accKpi(codes);
    // к прошлому месяцу (тот же файл, предыдущий месяц; для января — нет)
    // прошлый месяц берём, только если он в файле полный (иначе сравнение бессмысленно)
    const fullPrev = (src) => src && (src.cover[pm] == null || src.cover[pm] >= (M.dimPrev || 28) * 0.9);
    const accP = Mo > 0 && res.acc && fullPrev(M.acc) ? accAgg(codes, pm) : null;
    if (accP) { const t = res.acc.t, q = accP.t; t.accPrev = q.acc; t.dPrev = pct(t.acc, q.acc); t.dPrevSh = pp(t.sh, q.sh); t.dPrevAtt = pp(t.att, q.att);
      res.acc.eco.forEach((e) => { const o = accP.eco.find((x) => x.name === e.name); e.dPrevRub = o ? e.acc - o.acc : null; }); }
    if (res.acc && res.bench) res.accBench = accAgg(res.bench.codes) || accKpi(res.bench.codes);
    if (M.acc && M.acc.cover[Mo] != null && M.acc.cover[Mo] < M.dim * 0.9) res.notes.push(`В отчёте по аксессуарам за ${MM.MONTHS[Mo]} не все дни (${M.acc.cover[Mo]} из ${M.dim}).`);
    // ---- сервисы по категориям
    const srvAgg = (cs, m) => {
      if (!M.srvCat) return null;
      const E = {}, T = {};
      for (const c of cs) { const st = M.srvCat.stores[c]; const mm = st && st.m[m]; if (!mm) continue;
        for (const [eco, o] of Object.entries(mm)) { const e = E[eco] || (E[eco] = {}); for (const [k, v] of Object.entries(o)) { e[k] = (e[k] || 0) + v; T[k] = (T[k] || 0) + v; } } }
      if (!Object.keys(T).length) return null;
      const der = (o, name) => ({ name, srv: o.srv || 0, rev: o.rev || 0, srvPY: o.srvPY || 0, revPY: o.revPY || 0, sh: o.rev ? ((o.srv || 0) / o.rev) * 100 : null,
        shPY: o.revPY ? ((o.srvPY || 0) / o.revPY) * 100 : null, yoy: pct(o.srv, o.srvPY), d: (o.srv || 0) - (o.srvPY || 0),
        plan: o.planSrv ? ((o.srv || 0) / o.planSrv) * 100 : null, pen: o.goodsQty ? ((o.srvQty || 0) / o.goodsQty) * 100 : null, price: o.srvQty ? o.srv / o.srvQty : null });
      const t = der(T, "Всего"); t.dSh = pp(t.sh, t.shPY);
      const eco = Object.entries(E).map(([n, o]) => { const x = der(o, n); x.dSh = pp(x.sh, x.shPY); return x; }).filter((x) => x.rev || x.srv || x.srvPY).sort((a, b) => b.srv - a.srv);
      return { t, eco };
    };
    // услуги без отчёта по сервисам: доля, год и месяц — из исторической справки (оборот услуг и оборот общий)
    const srvFromHist = (cs) => {
      if (!M.hist) return null;
      const c = histPeriod(M, cs, Y, [Mo]), p = histPeriod(M, cs, Y - 1, [Mo]), q = histPeriod(M, cs, pY, [pm]);
      if (!c || !isn(c.srv) || !isn(c.rev) || c.rev <= 0) return null;
      const sh = (x) => (x && isn(x.srv) && isn(x.rev) && x.rev > 0 ? (x.srv / x.rev) * 100 : null);
      const t = { srv: c.srv, sh: sh(c), dSh: pp(sh(c), sh(p)), yoy: pct(c.srv, p && p.srv), d: pp(c.srv, p && p.srv), srvPY: p ? p.srv : null,
        srvPrev: q ? q.srv : null, dPrev: pct(c.srv, q && q.srv), dPrevSh: pp(sh(c), sh(q)) };
      return { t, eco: [] };
    };
    res.srv = srvAgg(codes, Mo) || srvFromHist(codes);
    const srvP = Mo > 0 && res.srv && fullPrev(M.srvCat) ? srvAgg(codes, pm) : null;
    if (srvP) { const t = res.srv.t, q = srvP.t; t.srvPrev = q.srv; t.dPrev = pct(t.srv, q.srv); t.dPrevSh = pp(t.sh, q.sh);
      res.srv.eco.forEach((e) => { const o = srvP.eco.find((x) => x.name === e.name); e.dPrevRub = o ? e.srv - o.srv : null; }); }
    if (res.srv && res.bench) res.srvBench = srvAgg(res.bench.codes, Mo) || srvFromHist(res.bench.codes);
    if (M.srvCat && M.srvCat.cover[Mo] != null && M.srvCat.cover[Mo] < M.dim * 0.9) res.notes.push(`В отчёте по сервисам за ${MM.MONTHS[Mo]} не все дни (${M.srvCat.cover[Mo]} из ${M.dim}).`);
    // ---- виды сервисов
    const typeAgg = (cs, m) => {
      if (!M.srvType) return null;
      const T = {};
      for (const c of cs) { const o = M.srvType.stores[c] && M.srvType.stores[c][m]; if (!o) continue; for (const [k, v] of Object.entries(o)) T[k] = (T[k] || 0) + v; }
      if (!Object.keys(T).length) return null;
      const types = MM.SRVT.filter(([k]) => M.srvType.has[k]).map(([k, name]) => ({ k, name, rub: T[k] || 0, qty: T[k + "Q"] || 0,
        sh: T.srv ? ((T[k] || 0) / T.srv) * 100 : null, pen: T.goodsQty ? ((T[k + "Q"] || 0) / T.goodsQty) * 100 : null, price: T[k + "Q"] > 0 ? T[k] / T[k + "Q"] : null }));
      const ext = ["ext2", "ext3", "ext5"].map((k, i) => ({ name: ["2 года", "3 года", "5 лет"][i], rub: T[k] || 0, qty: T[k + "q"] || 0 }));
      return { types, ext, srv: T.srv || 0, rev: T.rev || 0, goodsQty: T.goodsQty || 0, chdu: T.netBase ? ((T.net || 0) / T.netBase) * 100 : null, net: T.net || 0 };
    };
    res.types = typeAgg(codes, Mo) || chduKpi(codes);
    // изменения к прошлому месяцу и году (аттач, ЧДУ), которых нет в основном расчёте, — из «KPI месяц»
    if (M.kpi) {
      const hRev = (c) => { const st = M.hist && M.hist.stores[c]; const a = st && st.y[Y] && st.y[Y]["Оборот"]; return a && isn(a[Mo]) ? a[Mo] : 0; };
      const kpiVal = (cs, f) => {
        const rs = cs.map((c) => ({ x: M.kpi.stores[c], w: hRev(c) })).filter((z) => z.x && isn(z.x[f]));
        if (!rs.length) return null;
        if (cs.length === 1) return rs[0].x[f];
        const W = rs.reduce((a, z) => a + z.w, 0);
        return W ? rs.reduce((a, z) => a + z.x[f] * z.w, 0) / W : null;
      };
      if (res.acc && res.acc.t) { const t = res.acc.t; if (!isn(t.dPrevAtt)) t.dPrevAtt = kpiVal(codes, "attPrev"); if (!isn(t.dAtt)) t.dAtt = kpiVal(codes, "attYoy"); if (!isn(t.att)) t.att = kpiVal(codes, "att"); }
      if (res.types) { const t = res.types; if (!isn(t.dPrevChdu)) t.dPrevChdu = kpiVal(codes, "chduPrev"); if (!isn(t.chdu)) t.chdu = kpiVal(codes, "chdu"); }
    }
    const typP = Mo > 0 && res.types && fullPrev(M.srvType) ? typeAgg(codes, pm) : null;
    if (typP) { res.types.chduPrev = typP.chdu; res.types.dPrevChdu = pp(res.types.chdu, typP.chdu);
      res.types.types.forEach((t) => { const o = typP.types.find((x) => x.k === t.k); t.dPrevRub = o ? t.rub - o.rub : null; }); }
    if (res.types && res.bench) {
      res.typesBench = typeAgg(res.bench.codes, Mo) || chduKpi(res.bench.codes);
      if (res.typesBench) for (const t of res.types.types) {
        const b = res.typesBench.types.find((x) => x.k === t.k);
        t.benchPen = b ? b.pen : null;
        if (b && isn(b.pen) && isn(t.pen) && b.pen > t.pen && res.types.goodsQty > 0) t.potential = ((b.pen - t.pen) / 100) * res.types.goodsQty * (t.price || b.price || 0);
      }
    }
    // изменение аксессуаров и услуг к прошлому месяцу — из исторической справки (октябрь против сентября)
    if (res.P && res.P.cur && res.P.prev) {
      const c = res.P.cur, q = res.P.prev;
      if (res.acc) { const t = res.acc.t; if (isn(c.acc) && isn(q.acc)) t.dPrev = pct(c.acc, q.acc); if (isn(c.accSh) && isn(q.accSh)) t.dPrevSh = pp(c.accSh, q.accSh); }
      if (res.srv) { const t = res.srv.t; if (isn(c.srv) && isn(q.srv)) t.dPrev = pct(c.srv, q.srv); if (isn(c.srvSh) && isn(q.srvSh)) t.dPrevSh = pp(c.srvSh, q.srvSh); }
    }
    // ---- полнота данных по магазинам выбора
    if (sel.level !== "store" && codes.length) {
      const cov = [["Гросс-маржа", M.g && (M.g.month || M.g.ytd) ? (c) => !!((M.g.month && M.g.month.stores[c]) || (M.g.ytd && M.g.ytd.stores[c])) : null],
        ["Категории", M.cat ? (c) => !!M.cat.stores[c] : null], ["Аксессуары", M.acc ? (c) => !!M.acc.stores[c] : null], ["Сервисы", M.srvCat ? (c) => !!M.srvCat.stores[c] : null]];
      for (const [nm, f] of cov) {
        if (!f) continue;
        const k = codes.filter(f).length;
        if (k && k < codes.length) res.notes.push(`${nm}: данные есть по ${k} из ${codes.length} магазинов — итоги по этому блоку только по ним.`);
        else if (!k) res.notes.push(`${nm}: в загруженном файле нет магазинов этого региона.`);
      }
    }
    // ---- магазины региона
    if (sel.level !== "store") res.stores = storeRows(M, codes, Y, Mo, pY, pm);
    // ---- выводы и действия
    insights(res);
    return res;
  }

  function storeRows(M, codes, Y, Mo, pY, pm) {
    return codes.map((c) => {
      const a = M_().attrs(M, c);
      const cur = histPeriod(M, [c], Y, [Mo]), py = histPeriod(M, [c], Y - 1, [Mo]), prev = histPeriod(M, [c], pY, [pm]);
      const g = M.g && M.g.month && M.g.month.stores[c];
      const tt = M.srvType && M.srvType.stores[c] && M.srvType.stores[c][Mo];
      const part = !fullMonth(M, c, Y, Mo) ? "неполный месяц" : !fullMonth(M, c, Y - 1, Mo) ? "новый" : "";
      return { code: c, part, city: a.city, asm: a.asm, rev: cur ? cur.rev : g ? g.rev : null, dPy: cur && py ? pct(cur.rev, py.rev) : null, dPrev: cur && prev ? pct(cur.rev, prev.rev) : null,
        conv: cur ? cur.conv : null, dConv: cur && py ? pp(cur.conv, py.conv) : null, eff: cur && py ? deltaOf("eff", "", cur, py) : null,
        avg: cur ? cur.avg : null, dAvg: cur && py ? pct(cur.avg, py.avg) : null, plan: cur ? cur.planPct : null,
        gmPct: g && g.rev ? (g.gm / g.rev) * 100 : null, gm: g ? g.gm : null, accSh: cur ? cur.accSh : null, srvSh: cur ? cur.srvSh : null,
        chdu: tt && tt.netBase ? (tt.net / tt.netBase) * 100 : null };
    }).filter((r) => r.rev != null).sort((a, b) => (b.rev || 0) - (a.rev || 0));
  }

  // ---------------------------------------------------------------- выводы
  function insights(res) {
    const good = [], bad = [], act = [];
    const fix = (t) => t.replace(/\.\.$/, ".").replace(/п\.п\.\)\./g, "п.п.).");
    const G_ = (area, text) => good.push({ area, text: fix(text) }), B = (area, text) => bad.push({ area, text: fix(text) });
    const A = (prio, area, what, why) => act.push({ prio, area, what, why });
    const who = res.level === "store" ? "магазин" : "регион";
    const P = res.P || {}, cur = P.cur, py = P.py, prev = P.prev;
    const row = (k) => (res.kpi || []).find((r) => r.k === k) || {};
    const MM = M_(), pmName = MM.MONTHS_GEN[(res.Mo + 11) % 12];
    if (cur) {
      const r = row("rev");
      const dd = [["к " + pmName.replace(/я$/, "ю").replace(/а$/, "у"), r.dPrev], ["к прошлому году", r.dPy], ["LfL", res.level !== "store" ? r.dLfl : null], ["с начала года", r.dYtd]].filter((x) => isn(x[1]));
      const neg = dd.filter((x) => x[1] < 0);
      const txt = dd.map((x) => `${x[0]} ${pctS(x[1])}`).join(", ");
      if (neg.length) B("Оборот", `Оборот ${rubS(cur.rev)}: ${txt}.`); else if (dd.length) G_("Оборот", `Оборот ${rubS(cur.rev)} растёт: ${txt}.`);
      // за счёт чего (к прошлому году)
      const dec = res.decPy;
      if (dec && py) {
        const parts = [["трафик", dec.traffic], ["конверсия", dec.conv], ["средняя цена", dec.price], ["штуки в чеке", dec.upt]].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
        const F = {}; (res.factors || []).forEach((f) => (F[f.k] = f));
        const fs = (k, n) => (F[k] && isn(F[k].dPy) ? `${n} ${F[k].t === "pp" ? ppS(F[k].dPy) : pctS(F[k].dPy)}` : null);
        const s = [fs("traffic", "трафик"), fs("conv", "конверсия"), fs("price", "средняя цена"), fs("upt", "штуки в чеке")].filter(Boolean).join(", ");
        (dec.dR < 0 ? B : G_)("За счёт чего", `Оборот к прошлому году ${pctS(pct(cur.rev, py.rev))}: ${s}.`);
        const worst = parts.filter((p) => p[1] < 0)[0];
        if (dec.dR < 0 && worst) {
          const W = { "трафик": ["Трафик", "Вернуть поток: локальная реклама, акции выходного дня, работа с ТЦ, проверить график и витрину"],
            "конверсия": ["Конверсия", "Поднять конверсию: выход продавцов к каждому покупателю, разбор отказов, наличие ходовых моделей, кредит как инструмент закрытия сделки"],
            "средняя цена": ["Средняя цена", "Поднять среднюю цену: смещение в средний и премиальный сегмент, демонстрация старших моделей, трейд-ин"],
            "штуки в чеке": ["Штуки в чеке", "Поднять штуки в чеке: комплексная продажа (товар + аксессуар + услуга) в каждом чеке, допродажа на кассе"] }[worst[0]];
          const fk = { "трафик": "traffic", "конверсия": "conv", "средняя цена": "price", "штуки в чеке": "upt" }[worst[0]], ff = F[fk];
          A("Высокий", W[0], W[1] + ".", ff ? `${worst[0][0].toUpperCase() + worst[0].slice(1)}: было ${fmt(ff.py, ff.d)}${ff.u}, стало ${fmt(ff.cur, ff.d)}${ff.u} (${ff.t === "pp" ? ppS(ff.dPy) : pctS(ff.dPy)} к прошлому году).` : "Главный фактор падения оборота.");
        }
      }
      const cv = row("conv"), ef = row("eff");
      if (isn(cv.dPy) && cv.dPy < 0) B("Конверсия", `Конверсия ${fmt(cur.conv, 1)}% упала к прошлому году на ${fmt(-cv.dPy, 1)} п.п.${isn(cv.dPrev) ? ` (к прошлому месяцу ${ppS(cv.dPrev)})` : ""}.`);
      else if (isn(cv.dPy)) G_("Конверсия", `Конверсия ${fmt(cur.conv, 1)}%, к прошлому году ${ppS(cv.dPy)}.`);
      if (isn(ef.dPy) && ef.dPy < 0) { B("Эффективность", `Эффективность ${ppS(ef.dPy)} к прошлому году: оборот падает быстрее трафика — теряем на каждом посетителе.`);
        A("Высокий", "Эффективность", "Разобрать работу с посетителем: встреча в зале, выявление потребности, презентация, закрытие. Ежедневные пятиминутки по конверсии и чеку.", `Эффективность ${ppS(ef.dPy)}.`); }
      else if (isn(ef.dPy)) G_("Эффективность", `Эффективность ${ppS(ef.dPy)} к прошлому году.`);
      const av = row("avg");
      if (isn(av.dPy) && av.dPy < -2 && dec) B("Средний чек", `Средний чек ${fmt(cur.avg, 0)} ₽ (${pctS(av.dPy)} к прошлому году): ${Math.abs(dec.price) > Math.abs(dec.upt) ? "в основном из-за средней цены" : "в основном из-за штук в чеке"} (цена ${pctS(row("price").dPy)}, штуки в чеке ${pctS(row("upt").dPy)}).`);
      const pl = row("planPct");
      if (isn(cur.srvSh) && cur.srvSh < res.norms.srv_share_min) B("Услуги", `Доля услуг ${fmt(cur.srvSh, 1)}% — ниже нормы ${fmt(res.norms.srv_share_min, 1)}%.`);
      if (res.benchCur && isn(res.benchCur.conv) && isn(cur.conv) && (res.level === "store" || res.level === "group")) {
        const d = cur.conv - res.benchCur.conv;
        if (d < -1) B("Сравнение с регионом", `Конверсия на ${fmt(-d, 1)} п.п. ниже, чем в среднем по ${res.bench.name} (${fmt(res.benchCur.conv, 1)}%).`);
        else if (d > 1) G_("Сравнение с регионом", `Конверсия на ${fmt(d, 1)} п.п. выше, чем в среднем по ${res.bench.name}.`);
      }
    }
    // гросс
    const g = res.gross;
    if (g && g.month) {
      const t = `Гросс-маржа ${rubS(g.month.gm)} (${fmt(g.month.pct, 1)}% оборота)`;
      if ((isn(g.dPrevPct) && g.dPrevPct < -0.3) || (isn(g.dPrevGm) && g.dPrevGm < 0 && !(isn(g.dPrevPct) && g.dPrevPct > 0.3))) { B("Гросс-маржа", `${t}: маржинальность ${ppS(g.dPrevPct)} к прошлому месяцу${isn(g.dPrevGm) ? `, в рублях ${pctS(g.dPrevGm)}` : ""}.`);
        if (isn(g.dPrevPct) && g.dPrevPct < -0.3) A("Средний", "Гросс-маржа", "Проверить скидки и продажи ниже рекомендованной цены, сместить продажи в маржинальные категории и аксессуары, услуги.", `Маржинальность ${ppS(g.dPrevPct)} к прошлому месяцу.`); }
      else G_("Гросс-маржа", `${t}${isn(g.dPrevGm) ? `, к прошлому месяцу ${pctS(g.dPrevGm)}` : ""}${isn(g.dPrevPct) ? `, маржинальность ${ppS(g.dPrevPct)}` : ""}.`);
      if (isn(g.benchPct) && (res.level === "store" || res.level === "group") && g.month.pct < g.benchPct - 1) B("Гросс-маржа", `Маржинальность на ${fmt(g.benchPct - g.month.pct, 1)} п.п. ниже средней по ${res.bench.name} (${fmt(g.benchPct, 1)}%).`);
    }
    if (g && g.month && isn(g.effRev)) {
      const t = `Гросс к прошлому месяцу ${rubS(g.dGm, true)}: из-за оборота ${rubS(g.effRev, true)}, из-за маржинальности ${rubS(g.effPct, true)}.`;
      (g.dGm >= 0 ? G_ : B)("Влияние на гросс", t);
    }
    if (res.ggroups) {
      const top = res.ggroups.top.slice(0, 3).filter((x) => x.gm > 0);
      if (top.length) G_("Гросс по группам", "Больше всего гросса дают: " + top.map((x) => `${x.name} ${rubS(x.gm)} (${fmt(x.share, 0)}% гросса, маржа ${fmt(x.pct, 1)}%)`).join("; ") + ".");
      if (res.ggroups.neg.length) B("Гросс по группам", `Продажи в минус: ${res.ggroups.neg.slice(0, 3).map((x) => `${x.name} (${rubS(x.gm)})`).join(", ")}; всего отрицательная маржа ${rubS(res.ggroups.negSum)}.`);
    }
    // категории
    if (res.cats) {
      const c = res.cats;
      if (c.anti.length) {
        const n = c.anti.slice(0, 3).map((x) => `${x.name} ${rubS(x.d, true)}${isn(x.dQty) && isn(x.dPrice) ? ` (штуки ${pctS(x.dQty, 0)}, цена ${pctS(x.dPrice, 0)})` : ""}`).join("; ");
        B("Категории", `Сильнее всего упали к прошлому месяцу: ${n}.`);
        const x = c.anti[0];
        A("Высокий", "Категории", `Разобрать падение «${x.name}»: наличие и выкладка ходовых моделей, цены против конкурентов, акции, обучение продавцов по категории.`, `«${x.name}» ${rubS(x.d, true)} к прошлому месяцу.`);
      }
      if (c.top.length) G_("Категории", "Больше всего выросли: " + c.top.slice(0, 3).map((x) => `${x.name} ${rubS(x.d, true)}`).join("; ") + ".");
    }
    // аксессуары
    if (res.acc) {
      const t = res.acc.t;
      const s = `Доля аксессуаров ${fmt(t.sh, 1)}%${isn(t.dSh) ? ` (${ppS(t.dSh)} к прошлому году)` : ""}, оборот АКС ${rubS(t.acc)}${isn(t.yoy) ? ` (${pctS(t.yoy)})` : ""}`;
      ((isn(t.dSh) && t.dSh < 0) ? B : G_)("Аксессуары", s + (isn(t.att) ? `, аттач ${fmt(t.att, 1)}%${isn(t.dAtt) ? ` (${ppS(t.dAtt)})` : ""}` : "") + ".");
      const dn = res.acc.eco.filter((e) => e.d < 0).sort((a, b) => a.d - b.d);
      if (dn.length && t.d < 0) {
        B("Аксессуары", "Аксессуары падают за счёт: " + dn.slice(0, 3).map((e) => `${e.name} ${rubS(e.d, true)}`).join(", ") + ".");
        A("Средний", "Аксессуары", `Комплексная продажа в «${dn[0].name}»: аксессуар к каждому основному товару, выкладка у товара, мотивация на аттач.`, `«${dn[0].name}» ${rubS(dn[0].d, true)} по аксессуарам к прошлому году.`);
      }
      const bn = res.accBench && res.accBench.t;
      if (bn && isn(bn.sh) && isn(t.sh) && (res.level === "store" || res.level === "group") && t.sh < bn.sh - 0.5) B("Аксессуары", `Доля аксессуаров на ${fmt(bn.sh - t.sh, 1)} п.п. ниже средней по ${res.bench.name} (${fmt(bn.sh, 1)}%).`);
    }
    // сервисы
    if (res.srv) {
      const t = res.srv.t;
      const s = `Услуги ${rubS(t.srv)}, доля ${fmt(t.sh, 1)}%${isn(t.dSh) ? ` (${ppS(t.dSh)} к прошлому году)` : ""}`;
      ((isn(t.dSh) && t.dSh < 0) ? B : G_)("Услуги", s + ".");
      const up = res.srv.eco.filter((e) => e.d > 0).sort((a, b) => b.d - a.d), dn = res.srv.eco.filter((e) => e.d < 0).sort((a, b) => a.d - b.d);
      if (up.length) G_("Услуги", "Растут за счёт: " + up.slice(0, 3).map((e) => `${e.name} ${rubS(e.d, true)}`).join(", ") + " (к прошлому году).");
      if (dn.length) { B("Услуги", "Падают за счёт: " + dn.slice(0, 3).map((e) => `${e.name} ${rubS(e.d, true)}`).join(", ") + " (к прошлому году).");
        A("Высокий", "Услуги", `Вернуть услуги в «${dn[0].name}»: предлагать установку, расширенную гарантию и страховку к каждому товару категории, разбор отказов.`, `«${dn[0].name}» ${rubS(dn[0].d, true)} по услугам к прошлому году.`); }
    }
    if (res.types) {
      if (isn(res.types.chdu)) (res.types.chdu >= res.norms.chdu_min ? G_ : B)("Услуги", `Чистая доля услуг (без Е-ком и B2B) ${fmt(res.types.chdu, 1)}% (норма ${fmt(res.norms.chdu_min, 0)}%).`);
      const pot = res.types.types.filter((t) => t.potential > 0).sort((a, b) => b.potential - a.potential);
      if (pot.length) {
        B("Виды услуг", "Проникновение ниже среднего по " + res.bench.name + ": " + pot.slice(0, 3).map((t) => `${t.name} ${fmt(t.pen, 1)}% против ${fmt(t.benchPen, 1)}%`).join("; ") + ".");
        A("Средний", "Виды услуг", `Подтянуть «${pot[0].name}» до уровня ${res.bench.name}: скрипт предложения, цель на смену, ежедневный контроль проникновения.`, `Потенциал около ${rubS(pot[0].potential)} в месяц.`);
      }
    }
    // регион: отстающие магазины
    if (res.stores && res.stores.length > 1) {
      const part = res.stores.filter((s) => s.part === "неполный месяц");
      if (part.length) res.notes.push(`Неполный месяц (закрытие или пауза): ${part.map((s) => s.code).join(", ")} — в выводах по падению не учитываются.`);
      const neg = res.stores.filter((s) => !s.part && isn(s.dPy) && s.dPy < 0).sort((a, b) => a.dPy - b.dPy);
      if (neg.length) {
        B("Магазины", `Оборот к прошлому году падает в ${neg.length} из ${res.stores.filter((s) => !s.part).length} сопоставимых магазинов. Сильнее всего: ` + neg.slice(0, 5).map((s) => `${s.code} (${pctS(s.dPy, 0)})`).join(", ") + ".");
        A("Высокий", "Магазины", `Провести разбор с директорами ${neg.slice(0, 5).map((s) => s.code).join(", ")}: причины падения, план на месяц по трафику, конверсии и чеку.`, `Падение оборота к прошлому году до ${pctS(neg[0].dPy, 0)}.`);
      }
      const effNeg = res.stores.filter((s) => isn(s.eff) && s.eff < 0).length;
      if (effNeg) B("Магазины", `Отрицательная эффективность в ${effNeg} из ${res.stores.length} магазинов.`);
      const growth = res.stores.filter((s) => !s.part && isn(s.dPy) && s.dPy > 0).sort((a, b) => b.dPy - a.dPy);
      if (growth.length) G_("Магазины", "Лидеры роста к прошлому году: " + growth.slice(0, 5).map((s) => `${s.code} (${pctS(s.dPy, 0)})`).join(", ") + ".");
    }
    A("Низкий", "Контроль", "Загрузить выгрузки за следующий месяц и сравнить с этим отчётом: сработали ли меры.", "Нужно проверить динамику.");
    const PR = { "Высокий": 0, "Средний": 1, "Низкий": 2 };
    act.sort((a, b) => PR[a.prio] - PR[b.prio]);
    res.good = good; res.bad = bad; res.actions = act;
    res.blocks = blocks(res);
  }

  // выводы по блокам: оборот, конверсия, гросс, аксессуары, услуги, категории.
  // tone: good / bad / mix — по знакам главных изменений
  function blocks(res) {
    const out = [], MM = M_();
    const toM = "к " + MM.MONTHS_GEN[(res.Mo + 11) % 12].replace(/я$/, "ю").replace(/а$/, "у");
    const tone = (vals) => { const v = vals.filter(isn); if (!v.length) return "mix"; const p = v.filter((x) => x >= 0).length; return p === v.length ? "good" : p === 0 ? "bad" : "mix"; };
    const join = (a) => a.filter(Boolean).join(", ");
    const P = res.P || {}, cur = P.cur, row = (k) => (res.kpi || []).find((r) => r.k === k) || {};
    if (cur) {
      const r = row("rev"), F = {}; (res.factors || []).forEach((f) => (F[f.k] = f));
      const up = [], dn = [];
      for (const [k, n] of [["traffic", "трафик"], ["conv", "конверсия"], ["price", "средняя цена"], ["upt", "штуки в чеке"]]) {
        const f = F[k]; if (!f || !isn(f.dPy)) continue; (f.dPy >= 0 ? up : dn).push(`${n} ${f.t === "pp" ? ppS(f.dPy) : pctS(f.dPy)}`);
      }
      const bc = res.benchCur, bp = res.benchPy, rg = res.bench ? res.bench.name : "";
      const rgRev = bc && bp && isn(bc.rev) && isn(bp.rev) ? ` Регион ${rg}: ${pctS(pct(bc.rev, bp.rev))} к году.` : "";
      out.push({ area: "Оборот", tone: tone([r.dPy, r.dPrev]), rg: rgRev, text: `${rubS(cur.rev)}: ${join([isn(r.dPy) && `${pctS(r.dPy)} к прошлому году`, isn(r.dPrev) && `${pctS(r.dPrev)} ${toM}`, isn(r.dYtd) && `с начала года ${pctS(r.dYtd)}`])}.` +
        (up.length ? ` Помогли: ${up.join(", ")}.` : "") + (dn.length ? ` Тянули вниз: ${dn.join(", ")}.` : "") + rgRev });
      const cv = row("conv"), ef = row("eff");
      if (isn(cur.conv)) out.push({ area: "Конверсия и эффективность", tone: tone([cv.dPy, ef.dPy]),
        text: `Конверсия ${fmt(cur.conv, 1)}% (${join([isn(cv.dPy) && `${ppS(cv.dPy)} к году`, isn(cv.dPrev) && `${ppS(cv.dPrev)} ${toM}`])})` +
          (isn(ef.dPy) ? `; эффективность ${fmt(ef.dPy, 1, true)}% к году — ${ef.dPy < 0 ? "оборот падает быстрее трафика, теряем на каждом посетителе" : "оборот растёт быстрее трафика"}` : "") + "." +
          (bc && isn(bc.conv) ? ` В регионе конверсия ${fmt(bc.conv, 1)}% — у магазина ${cur.conv >= bc.conv ? "выше" : "ниже"} на ${fmt(Math.abs(cur.conv - bc.conv), 1)} п.п.` : "") });
    }
    const g = res.gross;
    if (g && g.month) {
      let t = `${rubS(g.month.gm)}, ${fmt(g.month.pct, 1)}% оборота` + (isn(g.dPrevGm) ? `: ${pctS(g.dPrevGm)} ${toM}` : "") + (isn(g.dPrevPct) ? `, маржинальность ${ppS(g.dPrevPct)}` : "") + ".";
      if (res.ggroups) {
        const top = res.ggroups.top.slice(0, 3).filter((x) => x.gm > 0);
        if (top.length) t += ` Больше всего дают: ${top.map((x) => `${x.name} ${rubS(x.gm)}`).join(", ")}.`;
        if (res.ggroups.neg.length) t += ` В минус: ${res.ggroups.neg.slice(0, 3).map((x) => `${x.name} ${rubS(x.gm)}`).join(", ")}.`;
      }
      if (isn(g.benchPct)) t += ` В регионе маржинальность ${fmt(g.benchPct, 1)}% — у магазина ${g.month.pct >= g.benchPct ? "выше" : "ниже"} на ${fmt(Math.abs(g.month.pct - g.benchPct), 1)} п.п.`;
      out.push({ area: "Гросс-маржа", tone: tone([g.dPrevGm, isn(g.dPrevPct) && Math.abs(g.dPrevPct) >= 0.3 ? g.dPrevPct : null]), text: t });
    }
    const ecoTxt = (eco, key, lbl) => {
      const up = eco.filter((e) => isn(e[key]) && e[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 2), dn = eco.filter((e) => isn(e[key]) && e[key] < 0).sort((a, b) => a[key] - b[key]).slice(0, 2);
      return (dn.length ? ` Упали ${lbl}: ${dn.map((e) => `${e.name} ${rubS(e[key], true)}`).join(", ")}.` : "") + (up.length ? ` Выросли: ${up.map((e) => `${e.name} ${rubS(e[key], true)}`).join(", ")}.` : "");
    };
    if (res.acc) {
      const t = res.acc.t;
      out.push({ area: "Аксессуары", tone: tone([t.yoy, t.dSh, t.dAtt]),
        text: `${rubS(t.acc)} (${join([isn(t.yoy) && `${pctS(t.yoy)} к году`, isn(t.dPrev) && `${pctS(t.dPrev)} ${toM}`]) || "—"}), доля ${fmt(t.sh, 1)}%${isn(t.dSh) ? ` (${ppS(t.dSh)} к году)` : ""}` +
          (isn(t.att) ? `, аттач ${fmt(t.att, 1)}%${isn(t.dAtt) ? ` (${ppS(t.dAtt)})` : ""}` : "") + "." +
          (res.accBench && isn(res.accBench.t.sh) ? ` В регионе доля ${fmt(res.accBench.t.sh, 1)}%${isn(res.accBench.t.att) ? `, аттач ${fmt(res.accBench.t.att, 1)}%` : ""}.` : "") + ecoTxt(res.acc.eco, "d", "к году") });
    }
    if (res.srv || res.types) {
      const t = res.srv ? res.srv.t : null, ty = res.types, ch = ty && isn(ty.chdu) ? ty.chdu : null, nm = res.norms.chdu_min;
      let s = t ? `${rubS(t.srv)} (${join([isn(t.yoy) && `${pctS(t.yoy)} к году`, isn(t.dPrev) && `${pctS(t.dPrev)} ${toM}`]) || "—"}), доля ${fmt(t.sh, 1)}%${isn(t.dSh) ? ` (${ppS(t.dSh)} к году)` : ""}` : "";
      if (isn(ch)) { const c1 = Math.round(ch * 10) / 10; s += `${s ? ", " : ""}ЧДУ ${fmt(ch, 1)}% — ${c1 > nm ? "выше нормы" : c1 === nm ? "на уровне нормы" : "ниже нормы"} ${fmt(nm, 0)}%`; }
      s += ".";
      const sb = res.srvBench && res.srvBench.t, tb = res.typesBench;
      if ((sb && isn(sb.sh)) || (tb && isn(tb.chdu))) s += ` В регионе ${join([sb && isn(sb.sh) && `доля ${fmt(sb.sh, 1)}%`, tb && isn(tb.chdu) && `ЧДУ ${fmt(tb.chdu, 1)}%`])}.`;
      if (res.srv) s += ecoTxt(res.srv.eco, "d", "к году");
      if (ty) { const L = ty.types.filter((x) => isn(x.dPrevRub) && x.dPrevRub !== 0).sort((a, b) => a.dPrevRub - b.dPrevRub);
        const dn = L.filter((x) => x.dPrevRub < 0).slice(0, 2), up = L.filter((x) => x.dPrevRub > 0).reverse().slice(0, 2);
        if (dn.length || up.length) s += ` По видам ${toM}: ${join([...dn, ...up].map((x) => `${x.name} ${rubS(x.dPrevRub, true)}`))}.`; }
      out.push({ area: "Услуги", tone: tone([t && t.yoy, t && t.dSh, isn(ch) ? Math.round(ch * 10) / 10 - nm : null]), text: s });
    }
    if (res.cats && (res.cats.top.length || res.cats.anti.length)) {
      const c = res.cats;
      out.push({ area: "Категории", tone: tone([c.total - c.totalPrev]),
        text: (c.top.length ? `Выросли ${toM}: ${c.top.slice(0, 3).map((x) => `${x.name} ${rubS(x.d, true)}`).join(", ")}.` : "") +
          (c.anti.length ? ` Упали: ${c.anti.slice(0, 3).map((x) => `${x.name} ${rubS(x.d, true)}`).join(", ")}.` : "") });
    }
    out.forEach((b) => (b.text = b.text.replace(/п\.п\.\./g, "п.п.").replace(/\s+/g, " ").trim()));
    return out;
  }

  // итоги региона (ASM) магазина — для колонки «Регион»; считаются один раз на загрузку
  function regionOf(r) {
    if (!r || !r.M || !r.bench || r.bench.level !== "asm") return null;
    const C = r.M._regCache || (r.M._regCache = {});
    if (!C[r.bench.name]) {
      const x = analyze(r.M, { level: "group", codes: r.bench.codes }, r.norms);
      x.isRegion = true; x.code = `Регион ${r.bench.name}`; x.attrs = { city: r.bench.lfl ? `LfL: ${r.bench.codes.length} из ${r.bench.total} магазинов` : `магазинов: ${r.bench.codes.length}` };
      C[r.bench.name] = x;
    }
    return C[r.bench.name];
  }
  // рейтинг магазинов региона (LfL + свои): гросс-маржа и доля услуг за отчётный месяц
  function rating(r, own) {
    if (!r || !r.M || !r.bench) return null;
    const M = r.M, codes = [...new Set(r.bench.codes.concat(own || []))];
    const gm = [], srv = [], acc = [];
    for (const c of codes) {
      const g = M.g && M.g.month && M.g.month.stores[c]; if (g && g.rev > 0) gm.push([c, (g.gm / g.rev) * 100]);
      const h = histPeriod(M, [c], r.Y, [r.Mo]);
      if (h && isn(h.srvSh)) srv.push([c, h.srvSh]);
      if (h && isn(h.accSh)) acc.push([c, h.accSh]);
    }
    const so = (a) => a.sort((x, y) => y[1] - x[1]);
    return { gm: so(gm), srv: so(srv), acc: so(acc), region: r.bench.name, lfl: r.bench.lfl };
  }
  // несколько магазинов: каждый считается отдельно, без суммирования
  function analyzeMulti(M, codes, norms) {
    const list = codes.map((c) => analyze(M, { level: "store", code: c }, norms));
    const MM = M_(), mName = MM.MONTHS[M.Mo];
    return { type: "monthMulti", level: "multi", sel: { level: "multi", codes }, list, M, Y: M.Y, Mo: M.Mo, norms: list[0] ? list[0].norms : norms,
      code: codes.length <= 4 ? codes.join("_") : `${codes.slice(0, 3).join("_")}_i_dr`,
      name: codes.length <= 4 ? `Магазины ${codes.join(", ")}` : `Магазины ${codes.slice(0, 3).join(", ")} и ещё ${codes.length - 3}`,
      sub: `магазинов: ${codes.length} · результаты каждого магазина отдельно`, monthLabel: `${mName[0].toUpperCase() + mName.slice(1)} ${M.Y}`, prevLabel: MM.MONTHS[(M.Mo + 11) % 12] };
  }
  // строки показателей для вида «магазины рядом»: [название, (res) => {v: текст, d: [[подпись, изменение, единица]]}]
  function multiRows(kind) {
    const row = (r, k) => (r.kpi || []).find((x) => x.k === k);
    const kp = (k, f) => (r) => { const x = row(r, k); if (!x || (x.cur == null && x.type !== "eff")) return null;
      return { v: f(x), d: x.type === "eff" ? [["к прошл. мес.", x.dPrev, " п.п."], ["с начала года", x.dYtd, " п.п."]] : [["к прошл. мес.", x.dPrev, x.type === "pct" ? " п.п." : "%"], ["к прошл. году", x.dPy, x.type === "pct" ? " п.п." : "%"]] }; };
    const money = (v) => rubS(v);
    if (kind === "kpi") return [
      ["Оборот", kp("rev", (x) => money(x.cur))], ["Трафик", kp("traffic", (x) => fmt(x.cur, 0))], ["Конверсия", kp("conv", (x) => `${fmt(x.cur, 1)}%`)],
      ["Эффективность", kp("eff", (x) => (isn(x.dPy) ? `${fmt(x.dPy, 1, true)}%` : "—"))], ["Средний чек", kp("avg", (x) => `${fmt(x.cur, 0)} ₽`)],
      ["Средняя цена", kp("price", (x) => `${fmt(x.cur, 0)} ₽`)], ["Штук в чеке", kp("upt", (x) => fmt(x.cur, 2))]];
    if (kind === "mix") return [
      ["Гросс-маржа", (r) => (r.gross && r.gross.month ? { v: `${fmt(r.gross.month.pct, 1)}% · ${rubS(r.gross.month.gm)}`, d: [["к прошл. мес.", r.gross.dPrevPct, " п.п."], ["гросс, ₽", r.gross.dPrevGm, "%"]] } : null)],
      ["Оборот аксессуаров", (r) => (r.acc ? { v: rubS(r.acc.t.acc), one: 1, d: [["к году", r.acc.t.yoy, "%"], ["к мес.", r.acc.t.dPrev, "%"]] } : null)],
      ["Доля аксессуаров", (r) => (r.acc ? { v: `${fmt(r.acc.t.sh, 1)}%`, one: 1, d: [["к году", r.acc.t.dSh, " п.п."], ["к мес.", r.acc.t.dPrevSh, " п.п."]] } : kp("accSh", (x) => `${fmt(x.cur, 1)}%`)(r))],
      ["Аттач (розница)", (r) => (r.acc && isn(r.acc.t.att) ? { v: `${fmt(r.acc.t.att, 1)}%`, one: 1, d: [["к году", r.acc.t.dAtt, " п.п."], ["к мес.", r.acc.t.dPrevAtt, " п.п."]] } : null)],
      ["Оборот услуг", (r) => (r.srv ? { v: rubS(r.srv.t.srv), one: 1, d: [["к году", r.srv.t.yoy, "%"], ["к мес.", r.srv.t.dPrev, "%"]] } : null)],
      ["Доля услуг", (r) => (r.srv ? { v: `${fmt(r.srv.t.sh, 1)}%`, one: 1, d: [["к году", r.srv.t.dSh, " п.п."], ["к мес.", r.srv.t.dPrevSh, " п.п."]] } : kp("srvSh", (x) => `${fmt(x.cur, 1)}%`)(r))],
      ["ЧДУ", (r) => (r.types && isn(r.types.chdu) ? { v: `${fmt(r.types.chdu, 1)}%`, one: 1, d: [[`к норме ${fmt(r.norms.chdu_min, 0)}%`, r.types.chdu - r.norms.chdu_min, " п.п."], ["к мес.", r.types.dPrevChdu, " п.п."]] } : null)]];
    if (kind === "main") {
      const pm = (r) => M_().MONTHS_PREP[(r.Mo + 11) % 12];
      const F = (k) => (r) => { const f = (r.factors || []).find((x) => x.k === k); if (!f) return null;
        return { v: `${fmt(f.cur, f.d)}${f.u}`, sub: `прошлый год ${fmt(f.py, f.d)}${f.u}` + (isn(f.prev) ? ` · в ${pm(r)} ${fmt(f.prev, f.d)}${f.u}` : ""), one: 1,
          d: [["к году", f.dPy, f.t === "pp" ? " п.п." : "%"], ["к мес.", f.dPrev, f.t === "pp" ? " п.п." : "%"]] }; };
      return [
        ["Оборот", (r) => { const x = row(r, "rev"), P = r.P || {}; if (!x || x.cur == null) return null;
          return { v: rubS(x.cur), sub: [P.py && `прошлый год ${rubS(P.py.rev)}`, P.prev && `в ${pm(r)} ${rubS(P.prev.rev)}`].filter(Boolean).join(" · "), one: 1, d: [["к году", x.dPy, "%"], ["к мес.", x.dPrev, "%"]] }; }],
        ["Трафик", F("traffic")], ["Конверсия", F("conv")],
        ["Эффективность", (r) => { const x = row(r, "eff"); if (!x || !isn(x.dPy)) return null;
          return { v: `${fmt(x.dPy, 1, true)}%`, one: 1, d: [["к мес.", x.dPrev, " п.п."], ["с начала года", x.dYtd, " п.п."]] }; }],
        ["Чеки", F("checks")], ["Средний чек", F("avg")], ["Средняя цена", F("price")], ["Штук в чеке", F("upt")]];
    }
    if (kind === "fac") return ["traffic", "conv", "checks", "avg", "price", "upt"].map((k) => [null, (r) => { const f = (r.factors || []).find((x) => x.k === k); if (!f) return null;
      const pm = M_().MONTHS_PREP[(r.Mo + 11) % 12];
      return { v: `${fmt(f.cur, f.d)}${f.u}`, sub: `прошлый год ${fmt(f.py, f.d)}${f.u}` + (isn(f.prev) ? ` · в ${pm} ${fmt(f.prev, f.d)}${f.u}` : ""), one: 1,
        d: [["к году", f.dPy, f.t === "pp" ? " п.п." : "%"], ["к мес.", f.dPrev, f.t === "pp" ? " п.п." : "%"]] }; }, k])
      .map(([, f, k]) => [{ traffic: "Трафик", conv: "Конверсия", checks: "Чеки", avg: "Средний чек", price: "Средняя цена", upt: "Штук в чеке" }[k], f]);
    if (kind === "gross") return [
      ["Гросс за месяц", (r) => (r.gross && r.gross.month ? { v: rubS(r.gross.month.gm), sub: `${fmt(r.gross.month.pct, 1)}% оборота`, d: [["гросс к прошл. мес.", r.gross.dPrevGm, "%"]] } : null)],
      ["Прошлый месяц", (r) => (r.gross && r.gross.prev ? { v: rubS(r.gross.prev.gm), sub: `${fmt(r.gross.prev.pct, 1)}% оборота`, d: [] } : null)],
      ["С начала года", (r) => (r.gross && r.gross.ytd ? { v: rubS(r.gross.ytd.gm), sub: `${fmt(r.gross.ytd.pct, 1)}% оборота`, d: [] } : null)]];
    if (kind === "dec") return [["Трафик", "traffic"], ["Конверсия", "conv"], ["Средняя цена", "price"], ["Штуки в чеке", "upt"], ["Итого", "dR"]].map(([l, k]) =>
      [l, (r) => (r.decPy ? { v: rubS(r.decPy[k], true), sign: r.decPy[k], d: [] } : null)]);
    return [];
  }

  KPI.monthAn = { analyze, analyzeMulti, multiRows, regionOf, rating, histPeriod, rubS, pctS, ppS, KPI_ROWS };
})(typeof globalThis !== "undefined" ? globalThis : this);
