// 화면과 무관한 계산. test/calc.test.mjs가 확인한다. 금액은 모두 원.
export const CLASSES = ["미국500", "나스닥100", "코스피200", "금", "그 밖의 주식형", "채권", "단기채", "채권혼합", "TDF", "예금"];
export const FUNDS = { "예금": "예금·현금", "TDF": "TDF 펀드", "그 밖의 주식형": "주식형 펀드" };     // ETF가 아닌 것은 금액만 적는다
export const LIMIT = 0.7, ROOM = 0.69;      // DC 위험자산 한도, 주문이 막히지 않게 실제로 채우는 몫
export const LOSS = .35;      // 사용자가 정한 손실 한도
const STOCK = { "미국500": 1, "나스닥100": 1, "코스피200": 1, "금": 1, "그 밖의 주식형": 1, "채권혼합": .5, "TDF": .8 };
/** 반토막 계산에 넣을 몫. 한도는 70%여도 채권이나 금리 ETF는 주식처럼 떨어진다고 보지 않는다 */
const fall = e => e.묶음 === "그 밖의 주식형" && /채권|금리/.test(e.분류 || "") ? 0 : STOCK[e.묶음] || 0;
const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0);

/** 맛의 비중에 스윙 두 자산을 더한 자산별 비중(0~1) */
export function mix(plan, swing) {
  const o = {};
  for (const [k, v] of Object.entries(plan)) if (k !== "스윙") o[k] = (o[k] || 0) + v / 100;
  for (const a of swing) o[a] = (o[a] || 0) + plan["스윙"] / 200;
  return o;
}

/** 가진 것 목록. price(code)는 지금 가격 */
export function book(S, E, price) {
  const etfs = S.have.filter(h => E[h.c]).map(h => ({ code: h.c, name: E[h.c].이름, cls: E[h.c].묶음, qty: +h.q || 0, avg: +h.a || 0, won: (+h.q || 0) * price(h.c), fall: fall(E[h.c]), risky: E[h.c].DC한도 !== "100%" }));
  const funds = Object.keys(FUNDS).filter(k => +S.cash[k] > 0).map(k => ({ code: null, name: FUNDS[k], cls: k, qty: 0, avg: 0, won: +S.cash[k], risky: k === "그 밖의 주식형" }));
  return [...etfs, ...funds];
}

/** 자산을 채울 ETF: 직접 고른 것, 이미 가진 것(가장 큰 것), 기본값 순서. [코드, 이유] */
export function choice(S, D, E, price) {
  const own = {};
  for (const h of S.have) if (E[h.c]) { const k = E[h.c].묶음; if (!own[k] || h.q * price(h.c) > own[k].v) own[k] = { c: h.c, v: h.q * price(h.c) }; }
  return k => [[S.choose[k], "직접 고른 ETF입니다"], [own[k]?.c, "이미 가지고 있는 ETF라 그대로 씁니다"], [D.buy[k], D.why?.[k] || ""]].find(([c]) => E[c]);
}

/** 목표: [{key, name, cls, code, w, risky}]. 직접 설계는 ETF마다, 맛은 자산 묶음마다 한 줄 */
export function targets(S, D, E, price, name) {
  if (name === "직접") {
    const rows = S.custom.filter(r => E[r.c] && r.w > 0), total = sum(rows, r => r.w), k = total > 100 ? total : 100;
    const out = rows.map(r => ({ key: r.c, name: E[r.c].이름, cls: E[r.c].묶음, code: r.c, w: r.w / k, fall: fall(E[r.c]), risky: E[r.c].DC한도 !== "100%" }));
    if (total < 100) out.push({ key: "예금", name: FUNDS["예금"], cls: "예금", code: null, w: 1 - total / 100, risky: false });
    return out;
  }
  const w = mix(D.plans[name], D.signal.swing), pick = choice(S, D, E, price);
  const out = CLASSES.filter(k => w[k]).map(k => { const [code, why] = pick(k); return { key: k, name: k, cls: k, code, why, w: w[k], risky: E[code].DC한도 !== "100%" }; });
  const risky = sum(out.filter(t => t.risky), t => t.w), safe = out.find(t => t.cls === "단기채" && !t.risky) || out.find(t => !t.risky);
  if (risky > ROOM && risky <= LIMIT + 1e-9 && safe) { for (const t of out) if (t.risky) t.w *= ROOM / risky; safe.w += risky - ROOM; out.trimmed = true; }
  return out;
}

/** 안전자산으로 계산했지만 한도가 추정인 몫. 추정이 틀리면 그만큼 위험자산이 늘어난다 */
export const unsure = (T, E) => sum(T.filter(t => t.code && !t.risky && E[t.code]?.한도근거 !== "운용사 공식"), t => t.w);
/** 살 금액이 하루 거래대금의 절반을 넘는 ETF. list = [{code, won}] */
export const thin = (list, E) => list.filter(x => x.code && E[x.code]?.하루거래억 !== undefined && E[x.code].하루거래억 !== "" && x.won > E[x.code].하루거래억 * 1e8 / 2);
/** 위험자산 비중과, 주식과 금이 모두 반토막 났을 때의 손실 비율 */
export const risk = items => { const t = sum(items, x => x.v) || 1; return { risky: sum(items, x => x.risky ? x.v : 0) / t, half: sum(items, x => (x.fall ?? STOCK[x.cls] ?? 0) * x.v) / t / 2 }; };
export const riskOf = {
  now: B => risk(B.map(b => ({ ...b, v: b.won }))),
  goal: T => risk(T.map(t => ({ ...t, v: t.w }))),
};

/** 지금에서 목표로 가는 주문. 차이가 전체의 1%보다 작으면 그대로 둔다 */
export function orders(B, T, total, price, E, custom) {
  const keyOf = b => custom ? b.code || b.cls : b.cls, keys = [...new Set([...T.map(t => t.key), ...B.map(keyOf)])], rows = [], sells = [], buys = [];
  for (const key of keys) {
    const t = T.find(x => x.key === key), own = B.filter(b => keyOf(b) === key), have = sum(own, b => b.won), goal = (t?.w || 0) * total, d = goal - have;
    const still = goal ? Math.abs(d) < total * .01 : have < total * .002;
    rows.push({ key, name: t?.name || own[0].name, cls: t?.cls || own[0].cls, code: t?.code || null, have, goal, d, still });
    if (still) continue;
    if (d < 0) {
      let left = -d;
      for (const b of [...own].sort((x, y) => (x.code === t?.code) - (y.code === t?.code) || y.won - x.won)) {      // 고르지 않은 ETF부터 판다
        if (left <= 0) break;
        if (!b.code) { const won = Math.min(b.won, left); sells.push({ side: "sell", code: null, name: b.name, qty: 0, won, all: won >= b.won }); left -= won; continue; }
        const p = price(b.code), qty = goal ? Math.min(b.qty, Math.round(left / p)) : b.qty;
        if (qty > 0) sells.push({ side: "sell", code: b.code, name: b.name, qty, won: qty * p, all: qty === b.qty });
        left -= qty * p;
      }
    } else if (t.code) {
      const p = price(t.code), qty = Math.floor(d / p);
      if (qty > 0) buys.push({ side: "buy", code: t.code, name: E[t.code].이름, qty, won: qty * p });
    }
  }
  buys.sort((a, b) => b.won - a.won);
  let over = B.length ? sum(buys, b => b.won) - sum(sells, s => s.won) : 0;      // 판 돈 안에서만 산다. 넘치면 큰 것부터 줄인다
  for (const b of buys) if (over > 0) { const p = price(b.code), cut = Math.min(b.qty, Math.ceil(over / p)); b.qty -= cut; b.won -= cut * p; over -= cut * p; }
  return { rows, sells: sells.sort((a, b) => b.won - a.won), buys: buys.filter(b => b.qty) };
}

/** 총금액을 비중대로 나눈다. 목표 금액 = 총금액 × 비중, 주수 = 목표 금액 ÷ 가격(소수점 버림), 남는 돈은 현금 */
export function split(T, total, price) {
  const rows = T.map(t => { const goal = Math.round(total * t.w); if (!t.code) return { ...t, goal, qty: 0, won: 0 }; const p = price(t.code), qty = p > 0 ? Math.floor(goal / p) : 0; return { ...t, goal, price: p, qty, won: qty * p }; });
  const spent = sum(rows, r => r.won); return { rows, spent, cash: total - spent, risky: sum(rows.filter(r => r.risky), r => r.won) / total };
}
/** 적은 금액을 원으로 읽는다: 300000000, 300,000,000원, 3억, 3억 5천만, 5000만. 못 읽으면 null */
export function parseWon(s) {
  const t = String(s).replace(/[\s,원]/g, ""), m = t.match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)(천)?만)?$/), v = /^\d+$/.test(t) ? +t : t && m ? Math.round((+m[1] || 0) * 1e8 + (+m[2] || 0) * (m[3] ? 1e7 : 1e4)) : 0;
  return v >= 1e4 && v <= 1e12 ? v : null;
}

/** 앞으로 n달 동안 달마다 쓰는 맛 */
export function schedule(steps, first, name, from, n) {
  return Array.from({ length: n }, (_, j) => {
    if (name) return name;
    const d = new Date(from.getFullYear(), from.getMonth() + 1 + j, 1), s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    return steps.filter(([day]) => s > day).at(-1)?.[1] || first;
  });
}

export const quantile = (sorted, q) => { const i = (sorted.length - 1) * q, a = Math.floor(i); return sorted[a] + ((sorted[a + 1] ?? sorted[a]) - sorted[a]) * (i - a); };

/** 과거의 모든 n달 구간에 일정을 그대로 대 보고, 달마다 배수의 분포를 낸다 */
export function fan(monthly, plan) {
  const n = plan.length, r = plan.map(k => monthly[k]), N = r[0].length - n + 1, out = [[1, 1, 1, 1, 1]], cum = new Array(N).fill(1);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < N; i++) cum[i] *= 1 + r[j][i + j] / 100;
    const s = [...cum].sort((a, b) => a - b); out.push([.05, .25, .5, .75, .95].map(q => quantile(s, q)));
  }
  return { bands: out, windows: N, lost: cum.filter(v => v < 1).length / N, apart: Math.floor(r[0].length / n) };
}

const before = (days, day) => { let lo = 0, hi = days.length; while (lo < hi) { const m = lo + hi >> 1; days[m] <= day ? lo = m + 1 : hi = m; } return lo - 1; };
export const yearsAgo = (day, n) => { const [y, m, d] = day.split("-"); return `${y - n}-${m}-${m === "02" && d === "29" ? "28" : d}`; };

/** 최근 1년, 그 전 1년, 그 이전, 전체의 수익률과 최대 하락. 자료가 없는 기간은 null */
export function stats(days, value) {
  const end = days.at(-1), i1 = before(days, yearsAgo(end, 1)), i2 = before(days, yearsAgo(end, 2)), n = days.length - 1;
  const drop = (a, b) => { let top = 0, low = 0; for (let i = a; i <= b; i++) { top = Math.max(top, value[i]); low = Math.min(low, value[i] / top - 1); } return low; };
  const yearly = (a, b) => { const y = (new Date(days[b]) - new Date(days[a])) / 31557600000; return y < .97 ? null : { gain: (value[b] / value[a]) ** (1 / y) - 1, drop: drop(a, b) }; };
  const near = (i, k) => i >= 0 ? i : new Date(days[0]) - new Date(yearsAgo(end, k)) < 5 * 864e5 ? 0 : -1, a1 = near(i1, 1), a2 = near(i2, 2);
  return { y1: a1 >= 0 ? { gain: value[n] / value[a1] - 1, drop: drop(a1, n) } : null, y2: a2 >= 0 ? { gain: value[a1] / value[a2] - 1, drop: drop(a2, a1) } : null,
    old: a2 > 0 ? yearly(0, a2) : null, all: yearly(0, n), drop: drop(0, n), from: days[0], to: end };
}

/** 상장 전 기간을 같은 지수를 따라가는 오래된 ETF의 흐름으로 잇는다 */
export function splice(own, old) {
  const cut = own.days[0], n = old.days.findLastIndex(d => d <= cut); if (n < 1) return own;
  const k = own.value[0] / old.value[n], m = old.days[n] === cut ? n : n + 1;
  return { ...own, days: [...old.days.slice(0, m), ...own.days], value: [...old.value.slice(0, m).map(v => v * k), ...own.value] };
}

/** 가장 오래된 같은 종류. 헤지·액티브·커버드콜처럼 다르게 움직이는 것은 뺀다 */
export function elder(e, etfs) {
  const plain = x => x.묶음 === "단기채" || !(x.환헤지 === "Y" || /\(H\)|\(합성 H\)|선물|액티브|커버드콜|위클리|데일리|레버리지|인버스/.test(x.이름)), kind = x => x.묶음 === "채권" ? /국채3년|국고채3년/.test(x.이름) : ["미국500", "나스닥100", "코스피200", "금", "단기채"].includes(x.묶음);
  if (!plain(e) || !kind(e)) return null;
  const first = etfs.filter(x => x.묶음 === e.묶음 && plain(x) && kind(x) && x.상장일).sort((a, b) => a.상장일 < b.상장일 ? -1 : 1)[0];
  return first && first.상장일 < e.상장일 ? first.코드 : null;
}

/** 여러 ETF를 비중대로 담고 분기마다 되돌렸을 때의 흐름. 바꿀 때마다 거래액의 0.1%를 뺀다. cash는 이자 없는 현금의 몫 */
export function backtest(parts, cash = 0) {
  const from = parts.map(p => p.days[0]).sort().at(-1);
  if (cash > 0) parts = [...parts, { days: [from], value: [1], w: cash }];
  const days = [...new Set(parts.flatMap(p => p.days))].filter(d => d >= from).sort(), k = sum(parts, p => p.w);
  const v = parts.map(p => { let i = 0; return days.map(d => { while (i + 1 < p.days.length && p.days[i + 1] <= d) i++; return p.value[i]; }); });
  let part = parts.map(p => p.w / k); const value = [1], q = d => d.slice(0, 4) + Math.floor((+d.slice(5, 7) - 1) / 3);
  for (let t = 1; t < days.length; t++) {
    if (q(days[t]) !== q(days[t - 1])) { const all = sum(part), goal = parts.map(p => p.w / k * all), cost = sum(goal.map((g, i) => Math.abs(g - part[i]))) * .001; part = goal.map(g => g * (1 - cost / all)); }
    part = part.map((x, i) => x * v[i][t] / v[i][t - 1]); value.push(sum(part));
  }
  return { days, value };
}

// ── 전략 실험실 ── 주문(targets, orders)은 아래 함수를 쓰지 않는다
export const ASSETS = ["미국500", "나스닥100", "코스피200", "금", "채권", "단기채"], START = "2001-03-31";      // START: 12개월 신호가 모두 있는 첫 분기 말
const FEE = .003 / 261, COST = .001, BOND = 4, CASH = 5;

/** 2000년부터의 평일 값(web/assets.json)에 그 뒤는 ETF의 흐름을 잇는다. tails = {자산: history()}. 하나라도 없으면 잇지 않는다 */
export function panel(file, tails = {}) {
  const T = ASSETS.map(a => tails[a]), ends = T.every(t => t?.days?.length && t.days[0] <= file.to) ? T.map(t => t.days.at(-1)).sort()[0] : "", to = ends > file.to ? ends : file.to, days = [], months = [];
  for (const d = new Date(file.from + "T00:00Z"); ; d.setUTCDate(d.getUTCDate() + 1)) { const s = d.toISOString().slice(0, 10); if (s > to) break; if (d.getUTCDay() % 6) days.push(s); }
  const value = ASSETS.map((a, j) => {
    const v = [...file.value[a]]; if (v.length === days.length) return v;
    const t = T[j], n = v.length, i0 = before(t.days, file.to), k = v[n - 1] / t.value[j < 2 ? i0 + 1 : i0];      // 미국 자산의 다음 날 기준가는 파일 끝 날의 미국 종가라서 이미 들어 있다
    for (let i = n; i < days.length; i++) v.push(k * t.value[before(t.days, days[i])]);
    return v;
  });
  for (let t = 1; t < days.length; t++) if (days[t].slice(0, 7) !== days[t - 1].slice(0, 7)) months.push(t - 1);      // 끝난 달의 마지막 평일
  return { days, value, months };
}

/** m번째 달 말의 신호로 정한 비중. rule = {plan} 또는 {type, n, look, every, dodge, risk}
 * [카리나 2027-01-01] P.pick이 있으면(기준 포트 종목 패널) 그 종목들 가운데서 고른다. 없으면 기존 네 자산 그대로다. */
function weigh(P, rule, m) { const { value: V, months: M } = P;
  const U = P.pick || [0, 1, 2, 3], B = P.bond ?? BOND, CS = P.cash ?? CASH, own = !!P.pick;
  const at = (a, k = 0) => V[a][M[m - k]], score = ks => m < Math.max(...ks) ? null : V.map((_, a) => sum(ks, k => at(a, 0) / at(a, k) - 1) / ks.length), { type, risk: R } = rule, w = V.map(() => 0);
  const safe = share => { if (P.safeWeights) P.safeWeights.forEach((x, a) => { w[a] += share * x; }); else w[B] += share; };
  const best = (n, share, ks, dodge) => { const s = score(ks); if (!s) { w[CS] += share; return; } for (const a of [...U].sort((a, b) => s[b] - s[a]).slice(0, Math.min(n, U.length))) w[dodge && s[a] < s[CS] ? CS : a] += share / Math.min(n, U.length); };
  if (rule.planWeights) return [...rule.planWeights];
  if (rule.plan) { ASSETS.forEach((a, i) => { w[i] = (rule.plan[a] || 0) / 100; }); if (rule.plan["스윙"]) best(2, rule.plan["스윙"] / 100, [3, 6, 12]); return w; }
  if (own && type === "fixed") return [...P.baseWeights];      // 기준 포트 비중 그대로 = 기준과 같음
  if (own) safe(1 - R); else w[B] = (1 - R) * (type === "fixed" || type === "dual" ? 1 : 2 / 3);
  if (type === "momentum") best(rule.n, R, rule.look, rule.dodge);
  else if (type === "inverse") { const sc = score(rule.look); if (!sc) w[CS] += R; else for (const a of [...U].sort((a, b) => sc[a] - sc[b]).slice(0, Math.min(rule.n, U.length))) w[a] += R / Math.min(rule.n, U.length); }
  else if (type === "lowvol") { const e = M[m], sd = U.map(a => { const r = []; for (let t = Math.max(1, e - 119); t <= e; t++) r.push(V[a][t] / V[a][t - 1] - 1); const mean = sum(r) / r.length; return Math.sqrt(sum(r, x => (x - mean) ** 2) / (r.length - 1)); }); [...U].sort((a, b) => sd[U.indexOf(a)] - sd[U.indexOf(b)]).slice(0, Math.min(rule.n, U.length)).forEach(a => { w[a] += R / Math.min(rule.n, U.length); }); }
  else if (type === "breakout") { const on = U.filter(a => m >= 11 && at(a) >= .95 * Math.max(...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => at(a, k)))); if (!on.length) w[CS] += R; else for (const a of on) w[a] += R / on.length; }
  else if (type === "seasonal") { const mon = +P.days[M[m]].slice(5, 7); if (mon >= 11 || mon <= 4) for (const a of U) w[a] += R / U.length; else w[CS] += R; }
  else if (type === "goldmix") { w[P.fixedHalf ?? 3] += R / 2; best(2, R / 2, rule.look, rule.dodge); }
  else if (type === "average") for (const a of U) w[m >= 9 && at(a) > sum([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], k => at(a, k)) / 10 ? a : CS] += R / U.length;
  else if (type === "dual") { const s = score(rule.look); if (own) { const a = s && [...U].sort((x, y) => s[y] - s[x])[0]; w[!s || s[a] <= s[CS] ? CS : a] += R; } else w[!s ? CS : s[0] <= s[CS] ? B : s[0] >= s[2] ? 0 : 2] += R; }
  else {
    let k = R;
    if (type === "calm") { const e = M[m], r = []; for (let t = Math.max(1, e - 119); t <= e; t++) r.push(sum(U, a => V[a][t] / V[a][t - 1] - 1) / U.length); const mean = sum(r) / r.length, sd = Math.sqrt(sum(r, x => (x - mean) ** 2) / (r.length - 1) * 261); k = Math.min(R, .1 / sd); }
    for (const a of U) w[a] += k / U.length;
  }
  w[CS] += 1 - sum(w); return w;
}

/** 지금(마지막 달 말 신호) 이 규칙이 담는 자산 비중. ASSETS 순서 */
export const currentWeights = (P, rule) => weigh(P, rule, P.months.length - 1);

/** 규칙대로 했을 때의 흐름. 달 말 값으로 정하고 다음 거래일의 수익부터 적용한다. 보수 연 0.3%, 거래액의 0.1%를 뺀다 */
export function simulate(P, rule) {
  const every = rule.every || 3, first = P.days.findIndex(d => d >= START), value = []; let part = P.pick ? P.value.map((_, a) => a === (P.cash ?? CASH) ? 1 : 0) : [0, 0, 0, 0, .3, .7], m = 0, turn = 0;      // [카리나 2027-01-01] 기준 포트 패널은 종목 수만큼
  for (let t = 1; t < P.days.length; t++) {
    if (P.months[m] === t - 1) {
      if (+P.days[t - 1].slice(5, 7) % every === 0) { const all = sum(part), w = weigh(P, rule, m), moved = sum(w.map((x, a) => Math.abs(x * all - part[a]))) / all; part = w.map(x => x * all * (1 - COST * moved)); if (t >= first) turn += moved; }
      m++;
    }
    part = part.map((x, a) => x * (P.value[a][t] / P.value[a][t - 1] - FEE)); if (t >= first) value.push(sum(part));
  }
  const days = P.days.slice(first); let worst = null; for (let i = 261; i < value.length; i++) worst = Math.min(worst ?? Infinity, value[i] / value[i - 261] - 1);
  return { days, value: value.map(v => v / value[0]), worst, turn: turn / ((new Date(days.at(-1)) - new Date(days[0])) / 31557600000) };
}

const YEAR = 31557600000, monthEnds = days => days.flatMap((d, i) => days[i + 1]?.slice(0, 7) === d.slice(0, 7) ? [] : [i]);
/** from부터 to까지의 연수익과 최대 하락 */
export function span({ days, value }, from, to) {
  const a = Math.max(0, before(days, from)), b = before(days, to); let top = 0, low = 0; for (let i = a; i <= b; i++) { top = Math.max(top, value[i]); low = Math.min(low, value[i] / top - 1); }
  return { gain: (value[b] / value[a]) ** (YEAR / (new Date(days[b]) - new Date(days[a]))) - 1, drop: low };
}
/** 목표나 가진 것을 여섯 자산의 몫(합 1)으로 바꾼다. 긴 과거 자료가 없는 종류는 비슷한 자산으로 대신하고 그 몫을 guess에 적는다 */
export function sixths(items) {
  const w = ASSETS.map(() => 0), all = sum(items, x => x.w) || 1; let guess = 0;
  for (const x of items) {
    const i = x.cls === "예금" ? CASH : ASSETS.indexOf(x.cls), k = x.w / all; if (i >= 0) { w[i] += k; continue; }
    const stock = x.fall ?? STOCK[x.cls] ?? 1; w[0] += k * stock; w[BOND] += k * (1 - stock); guess += k;
  }
  return { w, guess };
}
/** 고정 비중(ASSETS 순서)을 자료의 첫날부터 분기마다 되돌리며 들고 있었을 때 가장 크게 빠진 구간. back은 원래 금액을 되찾은 날(아직이면 null) */
export function deepest(P, w) {
  let part = [...w], all = 1, top = 1, peak = 0, m = 0, r = { drop: 0, from: P.days[0], to: P.days[0], back: P.days[0] }, high = 1;
  for (let t = 1; t < P.days.length; t++) {
    if (P.months[m] === t - 1) { if (+P.days[t - 1].slice(5, 7) % 3 === 0) { const moved = sum(w.map((x, a) => Math.abs(x * all - part[a]))) / all; part = w.map(x => x * all * (1 - COST * moved)); } m++; }
    part = part.map((x, a) => x * (P.value[a][t] / P.value[a][t - 1] - FEE)); all = sum(part);
    if (all >= top) { top = all; peak = t; }
    if (all / top - 1 < r.drop) { r = { drop: all / top - 1, from: P.days[peak], to: P.days[t], back: null }; high = top; }
    else if (!r.back && all >= high) r.back = P.days[t];
  }
  return r;
}
/** 달마다의 수익률(%). fan에 넣는다 */
export const monthly = ({ days, value }) => { const e = monthEnds(days); return e.slice(1).map((x, i) => (value[x] / value[e[i]] - 1) * 100); };

/** 근거 화면의 숫자를 자료의 끝날까지 다시 낸다. 신호를 낼 수 없는 2001년 4월까지는 근거.json의 달별 수익(old)을 쓰고 그 뒤는 simulate와 같다. 모양은 근거.json과 같다 */
export function prove(P, plans, old) {
  const last = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10), one = x => x && [x.gain, x.drop].map(v => Math.round(v * 1000) / 10), 맛 = {}; let 달;
  for (const k in plans) {
    const s = simulate(P, { plan: plans[k] }), e = monthEnds(s.days)[0], n = old.달.indexOf(s.days[e].slice(0, 7)) + 1, days = ["1999-12-31"], value = [1];
    for (let i = 0; i < n; i++) { days.push(last(old.달[i])); value.push(value.at(-1) * (1 + old.맛[k].월[i] / 100)); }
    const base = value.at(-1) / s.value[e]; for (let i = e + 1; i < s.days.length; i++) { days.push(s.days[i]); value.push(s.value[i] * base); }
    const t = stats(days, value); 달 = [...old.달.slice(0, n), ...monthEnds(s.days).slice(1).map(i => s.days[i].slice(0, 7))];
    맛[k] = { ...old.맛[k], 월: [...old.맛[k].월.slice(0, n), ...monthly(s)], 기간: { "2년 전까지": one(t.old), "그 전 1년": one(t.y2), "최근 1년": one(t.y1), "전체": one(t.all) } };
  }
  return { ...old, 기준일: P.days.at(-1), 달, 맛 };
}
/** 맛의 스윙 몫을 네 자산에 고르게 나눈 고정 비중 */
export const noSwing = plan => { const { 스윙 = 0, ...w } = plan; for (const a of ASSETS.slice(0, 4)) w[a] = (w[a] || 0) + 스윙 / 4; return w; };

/** [카리나 2027-01-01] 기준 포트 종목들로 실험실 패널을 만든다. items=[{name,code,w,risky,cls,fall}], histories는 items와 같은 순서(현금은 null).
 * 상장 전(자료 시작 전)은 같은 종류의 긴 자료(미국500·채권 등)로 대신 이어 붙이고 actualFrom에 실제 자료 시작일을 적는다. 화면에서 반드시 밝힌다. */
export function ownPanel(P, items, histories) {
  const list = items.map(x => ({ ...x })); if (!list.some(x => !x.code)) list.push({ name: "현금", code: null, w: 0, risky: false, cls: "예금" });
  const total = sum(list, x => x.w) || 1, baseWeights = list.map(x => x.w / total);
  const proxy = x => { const i = ASSETS.indexOf(x.cls); if (i >= 0) return P.value[i]; const s = x.fall ?? STOCK[x.cls] ?? 1, out = [1]; for (let t = 1; t < P.days.length; t++) out.push(out[t - 1] * (1 + s * (P.value[0][t] / P.value[0][t - 1] - 1) + (1 - s) * (P.value[BOND][t] / P.value[BOND][t - 1] - 1))); return out; };
  const actualFrom = [], value = list.map((x, j) => {
    const h = histories[j]; if (!x.code || !h?.days?.length) { actualFrom.push(null); return P.days.map(() => 1); }
    actualFrom.push(h.days[0]); const px = proxy(x), first = Math.max(0, before(P.days, h.days[0])), out = new Array(P.days.length); let i = 0;
    for (let t = first; t < P.days.length; t++) { while (i + 1 < h.days.length && h.days[i + 1] <= P.days[t]) i++; out[t] = h.value[i]; }
    for (let t = 0; t < first; t++) out[t] = out[first] * px[t] / px[first];
    return out;
  });
  const pick = list.flatMap((x, i) => x.code && x.risky ? [i] : []), safeIdx = list.flatMap((x, i) => !x.risky ? [i] : []), safeSum = sum(safeIdx, i => baseWeights[i]);
  const cash = list.findIndex(x => !x.code), gold = list.findIndex(x => x.cls === "금");
  return { days: P.days, months: P.months, value, names: list.map(x => x.name), codes: list.map(x => x.code), baseWeights, actualFrom,
    pick: pick.length ? pick : list.flatMap((x, i) => x.code ? [i] : []), cash, bond: cash,
    safeWeights: safeSum > 0 ? list.map((_, i) => safeIdx.includes(i) ? baseWeights[i] / safeSum : 0) : list.map((_, i) => i === cash ? 1 : 0),
    fixedHalf: gold >= 0 ? gold : baseWeights.indexOf(Math.max(...baseWeights)),
    proxyShare: list.reduce((s, x, i) => s + (actualFrom[i] && actualFrom[i] > START ? baseWeights[i] : 0), 0) };
}

// ── 조합 찾기 ──
export const SPLIT = "2024-12-24";      // 이날까지의 자료로만 고른다. 그 뒤는 고른 조합을 확인하는 데만 쓴다

/** 5% 단위 고정 비중 전부의 연수익과 최대 하락(SPLIT까지, 달 말 기준). 분기마다 되돌리고 비용은 simulate와 같다 */
export function grid(P) {
  const end = before(P.days, SPLIT), s = P.months.findLast(i => P.days[i] <= START), at = [...P.months.filter(i => i > s && i < end), end], N = at.length, G = new Float64Array(N * 6), turn = new Uint8Array(N), g = [1, 1, 1, 1, 1, 1];
  for (let i = 0, t = s + 1; i < N; i++) {
    for (; t <= at[i]; t++) for (let a = 0; a < 6; a++) g[a] *= P.value[a][t] / P.value[a][t - 1] - FEE;
    for (let a = 0; a < 6; a++) G[i * 6 + a] = g[a];
    if (at[i] < end && +P.days[at[i]].slice(5, 7) % 3 === 0) { turn[i] = 1; g.fill(1); }
  }
  const W = [], gain = [], drop = [], years = (new Date(P.days[end]) - new Date(P.days[s])) / YEAR;
  for (let r = 0; r <= 20; r++) for (let a = 0; a <= r; a++) for (let b = 0; a + b <= r; b++) for (let c = 0; a + b + c <= r; c++) for (let e = 0; e <= 20 - r; e++) {
    const w0 = a / 20, w1 = b / 20, w2 = c / 20, w3 = (r - a - b - c) / 20, w4 = e / 20, w5 = (20 - r - e) / 20; let v = 1, top = 1, low = 1;
    for (let i = 0, j = 0; i < N; i++, j += 6) {
      const p0 = w0 * G[j], p1 = w1 * G[j + 1], p2 = w2 * G[j + 2], p3 = w3 * G[j + 3], p4 = w4 * G[j + 4], p5 = w5 * G[j + 5], d = p0 + p1 + p2 + p3 + p4 + p5, x = v * d;
      if (x > top) top = x; else if (x < low * top) low = x / top;
      if (turn[i]) v = x - v * COST * (Math.abs(w0 * d - p0) + Math.abs(w1 * d - p1) + Math.abs(w2 * d - p2) + Math.abs(w3 * d - p3) + Math.abs(w4 * d - p4) + Math.abs(w5 * d - p5)); else if (i === N - 1) v = x;
    }
    W.push([a * 5, b * 5, c * 5, (r - a - b - c) * 5, e * 5, (20 - r - e) * 5]); gain.push(v ** (1 / years) - 1); drop.push(low - 1);
  }
  const order = f => W.map((_, i) => i).sort((i, j) => f(j) - f(i));
  return { W, gain, drop, order: { gain: order(i => gain[i]), ratio: order(i => gain[i] / Math.max(.005, -drop[i])), drop: order(i => drop[i]) } };
}

/** 조건에 맞는 조합 셋. o = {drop, risk, max, must, ban}(비중은 %, 자산은 이름). 상위 50개의 평균에 가장 가까우면서 조건을 지키는 5% 단위 조합을 고르고, 하락은 일별로 다시 확인한다 */
export function find(P, G, o) {
  const must = o.must.map(a => ASSETS.indexOf(a)), ban = o.ban.map(a => ASSETS.indexOf(a)), fits = G.W.map(w => w[0] + w[1] + w[2] + w[3] <= o.risk && w.every(x => x <= o.max) && must.every(a => w[a] >= 5) && ban.every(a => !w[a])), seen = new Map();
  const path = i => { if (!seen.has(i)) { const plan = Object.fromEntries(ASSETS.map((a, k) => [a, G.W[i][k]])), p = simulate(P, { plan }); seen.set(i, { plan, path: p, drop: span(p, START, SPLIT).drop }); } return seen.get(i); };
  const out = [];
  for (const kind of ["gain", "ratio", "drop"]) for (let lim = -o.drop / 100; lim > 0; lim -= .01) {      // 일별 하락이 더 깊으면 달 말 기준을 조금씩 조인다
    const L = G.order[kind].filter(i => fits[i] && G.drop[i] >= -lim), top = L.slice(0, 50); if (!top.length) break;
    const mean = ASSETS.map((_, a) => sum(top, i => G.W[i][a]) / top.length), far = i => G.W[i].reduce((s, x, a) => s + (x - mean[a]) ** 2, 0);
    const best = path(L.reduce((p, i) => far(i) < far(p) ? i : p)); if (best.drop >= o.drop / 100) { out.push({ kind, ...best }); break; }
  }
  return out;
}

/** 맞는 것이 없을 때, 하나만 풀어도 나오는 조건들 */
export const loosen = (P, G, o, most = 70) => Object.entries({ drop: { drop: -35 }, risk: { risk: most }, max: { max: 100 }, ban: { ban: [] }, must: { must: [] } }).filter(([k, v]) => JSON.stringify(o[k]) !== JSON.stringify(v[k]) && find(P, G, { ...o, ...v }).length).map(([k]) => k);

/** a와 b의 연수익 차이와, 12개월 묶음을 다시 뽑은 90% 범위. 씨앗을 고정해 같은 조합은 늘 같은 값이 나온다 */
export function gap(a, b, times = 4000) {
  const ends = monthEnds(a.days), x = ends.slice(1).map((e, i) => Math.log(a.value[e] / a.value[ends[i]] / (b.value[e] / b.value[ends[i]]))), N = x.length, sums = [0]; for (let i = 0; i < 2 * N; i++) sums.push(sums[i] + x[i % N]);
  let seed = 1; const pick = () => (seed = seed * 48271 % 2147483647) % N, full = Math.floor(N / 12), rest = N % 12, z = [];
  for (let i = 0; i < times; i++) { let s = 0; for (let j = 0; j < full; j++) { const p = pick(); s += sums[p + 12] - sums[p]; } const p = pick(); z.push((s + sums[p + rest] - sums[p]) / N * 12); }
  z.sort((p, q) => p - q); const y = (new Date(b.days.at(-1)) - new Date(b.days[0])) / 31557600000, base = b.value.at(-1) ** (1 / y), to = v => base * (Math.exp(v) - 1);
  return { mid: a.value.at(-1) ** (1 / y) - base, low: to(quantile(z, .05)), high: to(quantile(z, .95)) };
}

/** 증권사 화면에서 복사한 글에서 ETF와 수량을 찾는다: 이름이나 코드 뒤에 처음 나오는 수를 수량으로 본다 */
export function parseHoldings(text, etfs) {
  const flat = s => s.replace(/\s/g, "").toUpperCase(), names = etfs.map(e => [flat(e.이름), e.코드]).sort((a, b) => b[0].length - a[0].length), codes = new Set(etfs.map(e => e.코드)), found = new Map();
  let wait = null;
  for (const line of text.split(/\r?\n/)) {
    const L = flat(line); let code = null, rest = line;
    const hit = names.find(([n]) => L.includes(n));
    if (hit) { code = hit[1]; let need = L.indexOf(hit[0]) + hit[0].length, i = 0; while (need > 0 && i < line.length) if (!/\s/.test(line[i++])) need--; rest = line.slice(i); }
    else { const m = line.match(/(?<![\dA-Z])A?([0-9A-Z]{6})(?![\dA-Z])/i); if (m && codes.has(m[1].toUpperCase())) { code = m[1].toUpperCase(); rest = line.slice(m.index + m[0].length); } }
    if (code) wait = code;
    if (!wait) continue;
    const num = rest.replace(new RegExp(`A?${wait}`, "i"), "").match(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d.,]*%)|(?<![\d.,])\d+(?![\d.,]*%)/);
    if (num) { found.set(wait, (found.get(wait) || 0) + +num[0].replace(/,/g, "")); wait = null; }
  }
  return [...found].map(([c, q]) => ({ c, q }));
}

export const won = x => {
  const v = Math.round(Math.abs(x) / 1e4), a = Math.floor(v / 1e4), b = v % 1e4, s = x < 0 && v ? "-" : "";
  return s + (a ? `${a}억${b ? ` ${b.toLocaleString("ko-KR")}만` : ""}원` : v ? `${b.toLocaleString("ko-KR")}만원` : `${Math.round(Math.abs(x)).toLocaleString("ko-KR")}원`);
};
// ── 기기끼리 맞추기 ── 가진 종목과 설계는 PC의 파일 하나에 둔다. seen은 그 파일과 마지막으로 맞췄을 때의 값(글자)
export const SHARED = { pick: "", choose: {}, custom: [], have: [], cash: {}, star: [], comp: [], done: {}, base: 1e8, manual: false, sample: false, limit: 70 };
const text = JSON.stringify, NAMES = Object.keys(SHARED), BOX = "saved/", none = k => k in SHARED ? SHARED[k] : null, was = (seen, k) => seen[k] ?? text(none(k));
// 저장한 조합은 하나하나를 "saved/이름표"라는 항목으로 따로 다룬다. 두 기기에서 따로 저장해도 서로 지우지 않는다. 지운 것은 null
const read = (S, k) => (k in SHARED ? S[k] : S.saved?.[k.slice(BOX.length)]) ?? none(k), names = (S, ...L) => [...new Set([...NAMES, ...Object.keys(S.saved || {}).map(k => BOX + k), ...L.flatMap(Object.keys).filter(k => k.startsWith(BOX))])];
/** 마지막으로 맞춘 뒤 이 기기에서 바뀐 항목 */
export const changed = (S, seen) => Object.fromEntries(names(S, seen).filter(k => text(read(S, k)) !== was(seen, k)).map(k => [k, read(S, k)]));
/** 파일에서 온 값을 합친다. 이 기기에서 바뀐 항목은 그대로 두고(다음에 보낸다), 나머지만 받는다. 받은 것이 있으면 true */
export function merge(S, seen, data) {
  const mine = changed(S, seen); let got = false;
  for (const k of names(S, seen, data)) {
    const v = text(data[k] ?? none(k)), id = k.slice(BOX.length);
    if (!(k in mine) && v !== was(seen, k)) { got = true; if (k in SHARED) S[k] = JSON.parse(v); else if (v === "null") delete S.saved[id]; else (S.saved ||= {})[id] = JSON.parse(v); }
    seen[k] = v;
  }
  return got;
}
/** 담은 ETF와 비중이 같은가. 순서는 보지 않는다 */
export const sameParts = (a, b) => { const f = L => text(L.map(r => [r.c, r.w]).sort()); return f(a) === f(b); };
/** 처음 맞출 때 양쪽에 서로 다른 값이 있는 항목 */
export const clash = (S, data) => NAMES.filter(k => { const a = text(S[k] ?? SHARED[k]), b = text(data[k] ?? SHARED[k]), none = text(SHARED[k]); return a !== b && a !== none && b !== none; });

export const eok = x => `${(x / 1e8).toFixed(1)}억`;
export const pct = (x, d = 1) => { if (x == null || x === "" || isNaN(x)) return "–"; const v = +(+x).toFixed(d) || 0; return (v > 0 ? "+" : "") + v.toFixed(d) + "%"; };

// [카리나 2027-01-01] 백테스트 최적 조합 찾기: 기준 포트 종목들의 비중을 5% 단위로 모두 탐색한다.
// 앞 기간(전체의 70%)으로만 고르고 뒤 기간은 확인용으로 분리해 과최적화를 드러낸다.
// 상위 50개 평균에 가장 가까운 조합을 대표로 써서 1등 하나의 우연을 줄인다. P는 ownPanel 또는 기본 패널.
export function optimize(P, o = {}) {
  const n = P.value.length, from = o.from || START, step = o.step || 5, units = Math.round(100 / step);
  const risky = o.risky || (P.pick ? P.value.map((_, i) => P.pick.includes(i)) : ASSETS.map((_, i) => i < 4));
  const riskCap = (o.risk ?? 100) / 100, maxW = (o.max ?? 100) / 100, dropLim = o.drop == null ? -1 : o.drop / 100;
  const i0 = Math.max(0, before(P.days, from)), ends = P.months.filter(i => i > i0); if (ends.at(-1) < P.days.length - 1) ends.push(P.days.length - 1);      // [카리나 2027-01-01] 마지막 달도 포함
  if (ends.length < 24) return { tested: 0, picks: [], splitDay: null };
  const cutM = Math.floor(ends.length * .7), seg = ends.map((e, i) => P.value.map(v => v[e] / v[i ? ends[i - 1] : i0] - .003 / 12));
  const years = (new Date(P.days[ends[cutM - 1]]) - new Date(P.days[i0])) / YEAR;
  const evalW = w => { let v = 1, top = 1, low = 0; for (let m = 0; m < cutM; m++) { let r = 0; for (let a = 0; a < n; a++) if (w[a]) r += w[a] * seg[m][a]; v *= 1 + r; if (v > top) top = v; else low = Math.min(low, v / top - 1); } return { gain: v ** (1 / years) - 1, drop: low }; };
  const all = [], w = new Array(n).fill(0);
  (function gen(a, left) {
    if (a === n - 1) { w[a] = left / units; if (w[a] <= maxW + 1e-9 && sum(w.map((x, i) => risky[i] ? x : 0)) <= riskCap + 1e-9) { const s = evalW(w); if (s.drop >= dropLim) all.push({ w: [...w], ...s }); } return; }
    for (let u = 0; u <= Math.min(left, Math.floor(maxW * units + 1e-9)); u++) { w[a] = u / units; gen(a + 1, left - u); }
  })(0, units);
  const score = { gain: x => x.gain, ratio: x => x.gain / Math.max(.005, -x.drop), drop: x => x.drop + Math.min(0, x.gain) };
  const picks = ["gain", "ratio", "drop"].map(kind => {
    if (!all.length) return null;
    const top = [...all].sort((a, b) => score[kind](b) - score[kind](a)).slice(0, 50);
    const mean = w.map((_, a) => sum(top, x => x.w[a]) / top.length);
    const rep = top.reduce((p, x) => { const d = sum(x.w.map((v, a) => (v - mean[a]) ** 2)); return d < p.d ? { x, d } : p; }, { x: top[0], d: 1e9 }).x;
    return { kind, w: rep.w, front: { gain: rep.gain, drop: rep.drop }, best: top[0] };
  }).filter(Boolean);
  return { tested: all.length, picks, splitDay: P.days[ends[cutM - 1]], fromDay: P.days[i0], toDay: P.days[ends.at(-1)] };
}
