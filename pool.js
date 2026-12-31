// 살 수 있는 ETF 전체에서 조합을 찾는 계산. 화면에서는 worker.js가, 시험에서는 test/pool.test.mjs가 부른다.
// 방법은 결과를 보기 전에 정했다(2026-12-25). 성적이 나쁘다고 고쳐 맞추지 않는다.
// - 지난 5년(고르는 날까지)의 주별 수익을 쓴다. 상장 전의 주는 같은 종류의 평균으로 채운다.
// - 기대 수익은 ETF의 과거 평균 1/4 + 같은 종류의 평균 3/4. 흔들림과 상관은 자료 그대로 쓴다.
// - 정한 하락 안에서 (기대 수익 - 흔들림의 제곱의 절반)이 가장 큰 조합을 하나씩 바꿔 가며 찾는다.
import { SPLIT } from "./calc.js";
const WINDOW = 260, TWIN = .97, COST = .001, UNIT = 20, DAY = 864e5;
const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0), median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length ? s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 : null; };
const random = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;

/** 달력의 주 번호와, 일별 흐름을 주마다 한 값으로 줄이기(pension.py의 weekly와 같은 방식) */
export const weekOf = (from, day) => Math.floor((new Date(day) - new Date(from)) / DAY / 7);
export function weekly({ days, value }, from, weeks) {
  const v = new Array(weeks).fill(null); for (let i = 0; i < days.length; i++) { const w = weekOf(from, days[i]); if (w >= 0 && w < weeks) v[w] ??= value[i]; }
  for (let w = 1; w < weeks; w++) v[w] ??= v[w - 1]; return v;
}

/** flows: /api/flows, info: {코드: {kind, risky, bond, cost, size, index, month}}, hot·mild: 매운맛과 순한맛의 일별 흐름 */
export function load(flows, info, hot, mild) {
  const list = Object.entries(flows.etf).filter(([c]) => info[c]).map(([code, [start, v]]) => ({ code, start, v, ...info[code] })), weeks = Math.max(...list.map(e => e.start + e.v.length));
  for (const e of list) { const v = new Float64Array(weeks), r = new Float64Array(weeks); for (let w = e.start; w < weeks; w++) { v[w] = e.v[w - e.start] ?? v[w - 1]; if (w > e.start) r[w] = v[w] / v[w - 1] - 1; } e.v = v; e.r = r; }
  const day = w => new Date(+new Date(flows.from) + w * 7 * DAY).toISOString().slice(0, 10);
  return { list, weeks, day, end: weeks - 1, cut: weekOf(flows.from, SPLIT), hot: weekly(hot, flows.from, weeks), mild: weekly(mild, flows.from, weeks), by: new Map(list.map(e => [e.code, e])), pools: new Map() };
}

/** a주부터 b주까지의 연수익과 최대 하락 */
export function perf(v, a, b) { let top = 0, low = 0; for (let w = a; w <= b; w++) { if (v[w] > top) top = v[w]; else if (v[w] / top - 1 < low) low = v[w] / top - 1; } return { gain: (v[b] / v[a]) ** (365.25 / 7 / (b - a)) - 1, drop: low }; }

/** a주 다음부터 b주까지, 둘 다 있는 주의 상관 */
export function corr(x, y, a, b) {
  const s = Math.max(x.start, y.start, a); let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
  for (let w = s + 1; w <= b; w++) { const p = x.r[w], q = y.r[w]; n++; sx += p; sy += q; xx += p * p; yy += q * q; xy += p * q; }
  const d = (xx - sx * sx / n) * (yy - sy * sy / n); return n > 20 && d > 0 ? (xy - sx * sy / n) / Math.sqrt(d) : 0;
}

const flat = s => (s || "").replace(/\s/g, "").toUpperCase(), price = e => e.cost > 0 ? e.cost : 99;
/** 같은 지수이거나 상관 0.97 이상인 것끼리 묶어 하나만 남긴다. 비용이 낮은 것, 0.02%p 안이면 큰 것 */
export function reps(list, a, b) {
  let now = list.map(e => ({ e, same: 1 })); const seen = new Map(), twin = (x, y) => { const k = x.code < y.code ? x.code + y.code : y.code + x.code; if (!seen.has(k)) seen.set(k, flat(x.index) && flat(x.index) === flat(y.index) || corr(x, y, a, b) >= TWIN); return seen.get(k); };
  for (;;) {
    const left = [...now].sort((x, y) => y.e.size - x.e.size), out = [];
    while (left.length) {
      const seed = left.shift(), group = [seed]; for (let i = left.length - 1; i >= 0; i--) { const o = left[i]; if (twin(o.e, seed.e)) group.push(...left.splice(i, 1)); }
      const low = Math.min(...group.map(g => price(g.e))), best = group.filter(g => price(g.e) <= low + .02 + 1e-9).reduce((p, g) => g.e.size > p.e.size ? g : p); out.push({ e: best.e, same: sum(group, g => g.same) });
    }
    if (out.length === now.length) return out; now = out;
  }
}

const wanted = (M, o) => M.list.filter(e => !o.off.includes(e.kind) && (!o.month || e.month) && e.size >= o.size);
/** cut주까지의 자료로 만든 후보: 채운 주별 수익, 당긴 기대 수익 */
export function pool(M, o, cut, need) {
  const key = JSON.stringify([o.off, o.month, o.size, o.max, need, cut]); if (M.pools.has(key)) return M.pools.get(key);
  const a = Math.max(0, cut - WINDOW), pass = wanted(M, o).filter(e => cut - e.start >= need), R = reps(pass, a, cut).sort((x, y) => x.e.code < y.e.code ? -1 : 1), T = cut - a, fill = {};
  const mean = L => { const out = new Float64Array(T); for (let t = 0; t < T; t++) { let s = 0, n = 0; for (const e of L) if (e.start < a + 1 + t) { s += e.r[a + 1 + t]; n++; } out[t] = n ? s / n : NaN; } return out; }, all = [false, true].map(k => mean(pass.filter(e => e.risky === k)));
  const items = R.map(({ e, same }) => {
    const row = new Float64Array(T), kind = fill[e.kind + e.risky] ||= mean(pass.filter(x => x.kind === e.kind && x.risky === e.risky)); let s = 0, n = 0;
    for (let t = 0; t < T; t++) { const w = a + 1 + t; if (w > e.start) { row[t] = e.r[w]; s += e.r[w]; n++; } else row[t] = Number.isNaN(kind[t]) ? all[+e.risky][t] || 0 : kind[t]; }
    const m = sum(row) / T; return { e, same, row, own: s / n * 52, vol: Math.sqrt(sum(row, x => (x - m) ** 2) / T * 52), cap: e.bond ? Math.max(8, o.max / 5) : o.max / 5 };
  });
  for (const x of items) { const L = items.filter(y => y.e.kind === x.e.kind && y.e.risky === x.e.risky); x.mu = x.own / 4 + sum(L, y => y.own) / L.length * .75; }
  const out = { items, T, a, cut, passed: pass.length }; if (M.pools.size > 40) M.pools.clear(); M.pools.set(key, out); return out;
}

/** 주마다 같은 비중으로 되돌린다고 본 값. 찾을 때만 쓴다 */
function judge(p, mu, limit) {
  let v = 1, top = 1, low = 1, s = 0, q = 0; for (let t = 0; t < p.length; t++) { const x = p[t]; s += x; q += x * x; v *= 1 + x; if (v > top) top = v; else if (v < low * top) low = v / top; }
  return mu - (q / p.length - (s / p.length) ** 2) * 26 - 20 * Math.max(0, 1 - low - limit);
}
const blend = (Q, W) => { const p = new Float64Array(Q.T); for (const [i, u] of W) { const r = Q.items[i].row; for (let t = 0; t < p.length; t++) p[t] += r[t] * u / UNIT; } return p; };

/** 조건(개수, 한 ETF 최대, 위험자산 상한)을 지키는 무작위 조합. [[후보 번호, 5% 단위 수]]. exact를 주면 위험자산 몫(5% 단위 수)을 똑같이 맞춘다 */
export function lucky(Q, o, rnd, exact) {
  const X = Q.items, n = X.length, room = exact ?? Math.floor(rnd() * (o.risk / 5 + 1)), W = []; let risky = 0; if (n < o.n) return null;
  while (W.length < o.n) { const i = Math.floor(rnd() * n); if (W.some(w => w[0] === i)) continue; W.push([i, 1]); if (X[i].e.risky && ++risky > room) return null; }
  let more = 0, rest = 0; for (const [i] of W) if (X[i].e.risky) more += X[i].cap - 1; else rest += X[i].cap - 1;      // 더 담을 수 있는 자리
  if (exact != null ? risky + more < room || o.n - risky + rest < UNIT - room : Math.min(more, room - risky) + rest < UNIT - o.n) return null;
  for (let u = o.n; u < UNIT;) { const w = W[Math.floor(rnd() * W.length)], x = X[w[0]]; if (w[1] >= x.cap || (x.e.risky ? risky >= room : exact != null && u - risky >= UNIT - exact)) continue; w[1]++; u++; if (x.e.risky) risky++; }
  return W;
}

/** 하나씩 옮기거나 바꿔 보며 더 나아지지 않을 때까지 찾는다 */
export function solve(Q, o, limit, mus, stats) {
  const X = Q.items, rnd = random(7), cap = o.risk / 5, starts = [], T = Q.T, MU = i => mus ? mus[i] : X[i].mu; for (let i = 0; i < 20000 && starts.length < 3; i++) { const W = lucky(Q, o, rnd); if (W) starts.push(W); }
  let best = null; const trial = new Float64Array(T);
  for (const W of starts) {
    let p = blend(Q, W), mu = sum(W, ([i, u]) => MU(i) * u) / UNIT, score = judge(p, mu, limit);
    for (let step = 0; step < 200; step++) {
      let top = score + 1e-7, act = null; const risky = sum(W, ([i, u]) => X[i].e.risky ? u : 0), held = new Set(W.map(w => w[0]));
      const test = (i, j, u, go) => { if (stats) stats.n++; if (risky + ((X[j].e.risky ? 1 : 0) - (X[i].e.risky ? 1 : 0)) * u > cap) return; const a = X[i].row, b = X[j].row, k = u / UNIT; for (let t = 0; t < T; t++) trial[t] = p[t] + (b[t] - a[t]) * k; const s = judge(trial, mu + (MU(j) - MU(i)) * k, limit); if (s > top) { top = s; act = go; } };
      W.forEach((w, x) => {
        for (let j = 0; j < X.length; j++) if (!held.has(j) && w[1] <= X[j].cap) test(w[0], j, w[1], () => { W[x] = [j, w[1]]; });
        if (w[1] > 1) W.forEach((z, y) => { if (y !== x && z[1] < X[z[0]].cap) test(w[0], z[0], 1, () => { w[1]--; z[1]++; }); });
      });
      if (!act) break; act(); score = top; p = blend(Q, W); mu = sum(W, ([i, u]) => MU(i) * u) / UNIT;
    }
    if (!best || score > best.score) best = { W, score };
  }
  return best?.W || null;
}

/** 분기마다 되돌리고 거래액의 0.1%를 뺀 실제 자료의 흐름. from주에 1 */
export function path(M, parts, from, to = M.end) {
  const v = new Array(M.weeks).fill(null), q = w => { const d = M.day(w); return d.slice(0, 4) + Math.floor((+d.slice(5, 7) - 1) / 3); }; let part = parts.map(x => x.w); v[from] = 1;
  for (let w = from + 1; w <= to; w++) {
    if (q(w) !== q(w - 1)) { const all = sum(part), cost = sum(part.map((x, i) => Math.abs(parts[i].w * all - x))) * COST; part = parts.map(x => x.w * (all - cost)); }
    part = part.map((x, i) => x * (1 + parts[i].e.r[w])); v[w] = sum(part);
  }
  return v;
}

/** 세 장의 하락 한도: 정한 것 / 매운맛과 순한맛의 가운데 / 순한맛만큼. 정한 것이 더 작으면 함께 줄인다 */
export function limits(M, o, cut) { const a = Math.max(cut - WINDOW, M.hot.findIndex(x => x != null)), h = -perf(M.hot, a, cut).drop, m = -perf(M.mild, a, cut).drop, d = -o.drop / 100; return [["gain", d], ["even", Math.min((h + m) / 2, d * .7)], ["calm", Math.min(m, d * .45)]]; }

const rowDrop = p => { let v = 1, top = 1, low = 0; for (const x of p) { v *= 1 + x; top = Math.max(top, v); low = Math.min(low, v / top - 1); } return -low; };
/** 하락이 한도 안인가. 넘는 순간 그만둔다 */
function within(Q, W, limit) { const R = W.map(([i]) => Q.items[i].row), U = W.map(([, u]) => u / UNIT), n = R.length; let v = 1, floor = 1 - limit; for (let t = 0; t < Q.T; t++) { let x = 0; for (let k = 0; k < n; k++) x += R[k][t] * U[k]; v *= 1 + x; if (v < floor) return false; if (v * (1 - limit) > floor) floor = v * (1 - limit); } return true; }
const partsOf = (Q, W) => W.map(([i, u]) => ({ e: Q.items[i].e, w: u / UNIT }));
function build(Q, o, limit) { const W = solve(Q, o, limit), p = W && blend(Q, W); return !W || rowDrop(p) > limit + 1e-4 ? null : { W, p }; }
/** 고른 것과 같은 조건, 같은 위험자산 몫의 무작위 조합. 200개가 모이지 않으면 모인 만큼. 위험자산을 덜 담은 무작위와 견주면 고른 것이 저절로 좋아 보이므로 몫을 같게 한다 */
function* crowd(Q, o, limit, W) {
  const rnd = random(11), many = [], share = sum(W, ([i, u]) => Q.items[i].e.risky ? u : 0);
  for (let i = 0; i < 150000 && many.length < 200; i++) { const L = lucky(Q, o, rnd, share); if (L && within(Q, L, limit)) many.push(partsOf(Q, L)); if (i % 2000 === 1999) yield; }
  return many;
}

/** 세 조합. 고를 때는 SPLIT까지의 자료만 쓴다 */
export function find(M, o) {
  const cut = M.cut, Q = pool(M, o, cut, Math.max(104, o.age * 52 - (M.end - cut))), cards = [], end = M.end, year = [[cut, end], [end - 104, end - 52], [end - 52, end]], look = v => year.map(([a, b]) => perf(v, a, b)); M.found = [];
  for (const [kind, limit] of Q.items.length < o.n ? [] : limits(M, o, cut)) {
    const r = build(Q, o, limit); if (!r) continue;
    const parts = partsOf(Q, r.W), from = Math.max(...parts.map(x => x.e.start), cut - WINDOW), v = path(M, parts, from), s = look(v); M.found.push({ kind, limit, Q, o, W: r.W, after: s[0].gain });
    const drop = rowDrop(r.p), mean = sum(r.W, ([i, u]) => Q.items[i].mu * u) / UNIT;
    const why = r.W.map(([i, u]) => {
      const x = Q.items[i], k = u / UNIT, rest = r.p.map((y, t) => (y - x.row[t] * k) / (1 - k)), wrap = y => ({ start: -1, r: y }), c = corr(wrap(rest), wrap(x.row), -1, Q.T - 1), saved = rowDrop(rest) - drop, tie = `나머지와 상관 ${c.toFixed(1)}`;
      return x.vol < .02 ? "거의 흔들리지 않아 하락을 줄임" : saved > .003 ? `${tie}라 하락을 줄임(없으면 ${(saved * 100).toFixed(1)}%p 더 하락)` : x.mu > mean ? `종류 평균까지 섞은 과거 수익이 조합 평균보다 높음, ${tie}` : `${tie}, 조건을 맞추는 몫`;
    });
    cards.push({ kind, limit, parts: parts.map((x, i) => ({ code: x.e.code, w: Math.round(x.w * 100), same: Q.items[r.W[i][0]].same, why: why[i] })).sort((x, y) => y.w - x.w), from: M.day(from), used: perf(v, from, cut), after: s[0], y2: s[1], y1: s[2], all: perf(v, from, end),
      hot: { used: perf(M.hot, from, cut), after: look(M.hot)[0], y2: look(M.hot)[1], y1: look(M.hot)[2], all: perf(M.hot, from, end) } });
  }
  return { cards, passed: Q.passed, left: Q.items.length, safe: Q.items.filter(x => !x.e.risky).length, day: M.day(end) };
}

/** [카리나 2027-01-01] 백테스트 최적 조합 추천: 조건 맞는 ETF 풀에서 앞 기간(최근 1년 반 전까지 5년) 실제 수익만으로
    비중 조합을 탐색해 고르고, 뒤 기간(최근 1년 반)은 고를 때 쓰지 않고 확인만 한다. 기대 수익을 종류 평균으로 당기지 않으므로
    find보다 과최적화에 약하다. 화면에 시험 횟수와 과최적화 경고를 함께 보여야 한다. */
export function optimizePool(M, o) {
  const end = M.end, split = end - 78, Q = pool(M, o, split, Math.max(104, o.age * 52 - (end - split))), cards = [], stats = { n: 0 };
  const mus = Q.items.map(x => sum(x.row) / Q.T * 52);
  for (const [kind, limit] of Q.items.length < o.n ? [] : limits(M, o, split)) {
    const W = solve(Q, o, limit, mus, stats), p = W && blend(Q, W);
    if (!W || rowDrop(p) > limit + 1e-4) continue;
    const parts = partsOf(Q, W), from = Math.max(...parts.map(x => x.e.start), Q.a), v = path(M, parts, from);
    cards.push({ kind, limit, parts: parts.map((x, i) => ({ code: x.e.code, w: Math.round(x.w * 100), same: Q.items[W[i][0]].same })).sort((x, y) => y.w - x.w),
      front: perf(v, from, split), back: perf(v, split, end), all: perf(v, from, end),
      hot: { front: perf(M.hot, from, split), back: perf(M.hot, split, end), all: perf(M.hot, from, end) } });
  }
  return { cards, passed: Q.passed, left: Q.items.length, tested: stats.n, fromDay: M.day(Q.a), splitDay: M.day(split), toDay: M.day(end) };
}

/** 바로 앞 find의 세 조합을 무작위와 견준다 */
function* luckSteps(M) {
  const { cut, end } = M, year = { after: [cut, end], y2: [end - 104, end - 52], y1: [end - 52, end] }, out = {};
  for (const { kind, limit, Q, o, W, after } of M.found) {
    const L = (yield* crowd(Q, o, limit, W)).map(x => { const v = path(M, x, cut); return Object.fromEntries(Object.entries(year).map(([k, [a, b]]) => [k, perf(v, a, b)])); });
    out[kind] = { n: L.length, rank: 1 + L.filter(l => l.after.gain > after).length, ...Object.fromEntries(Object.keys(year).map(k => [k, L.length ? { gain: median(L.map(l => l[k].gain)), drop: median(L.map(l => l[k].drop)) } : null])) }; yield;
  }
  return out;
}

/** 어느 해 말까지의 자료로 같은 방법으로 골라 다음 1년을 채점한다. 카드마다 {gain, luck, rank, n} */
function* trustSteps(M, o, year) {
  const cut = Math.floor((new Date(year + "-12-31") - new Date(M.day(0))) / DAY / 7), to = Math.min(cut + 52, M.end), Q = pool(M, o, cut, Math.max(104, (o.age - 2) * 52)), cards = {}, one = L => perf(path(M, L, cut, to), cut, to).gain;
  for (const [kind, limit] of Q.items.length < o.n ? [] : limits(M, o, cut)) {
    yield; const r = build(Q, o, limit), many = r ? yield* crowd(Q, o, limit, r.W) : []; if (!many.length) continue;
    const gain = one(partsOf(Q, r.W)), luck = many.map(one); cards[kind] = { gain, luck: median(luck), rank: 1 + luck.filter(x => x > gain).length, n: luck.length };
  }
  return { year, left: Q.items.length, cards };
}

/** 오래 걸리는 일은 조금씩 한다. 끝나지 않았으면 null을 돌려주고, 부르는 쪽이 next로 이어 간다. 그 사이에 다른 계산이 끼어들 수 있다 */
const go = (M, slot) => { const t = Date.now(); for (;;) { const s = M[slot].next(); if (s.done) return s.value; if (Date.now() - t > 80) return null; } };
export const luck = M => { M.slow = luckSteps(M); return go(M, "slow"); };
export const trust = (M, o, year) => { M.test = trustSteps(M, o, year); return go(M, "test"); };
export const more = (M, slot) => go(M, slot);

/** 지금 포트(주별 값)에 ETF를 하나씩 10% 더했을 때의 연수익과 최대 하락의 변화. 최근 5년, 자료가 짧으면 있는 만큼(short) */
export function addTen(M, o, base) {
  const b = weekly(base, M.day(0), M.weeks), end = M.end, first = Math.max(b.findIndex(x => x != null), end - WINDOW), L = reps(wanted(M, o).filter(e => end - Math.max(e.start, first) >= 26), Math.max(0, end - WINDOW), end), cache = new Map();
  return { from: M.day(first), rows: L.map(({ e, same }) => {
    const a = Math.max(first, e.start); if (!cache.has(a)) cache.set(a, perf(b, a, end)); const v = [1]; for (let w = a + 1; w <= end; w++) v.push(v.at(-1) * (1 + .9 * (b[w] / b[w - 1] - 1) + .1 * e.r[w])); const p = perf(v, 0, end - a), q = cache.get(a);
    return { code: e.code, same, gain: p.gain - q.gain, drop: p.drop - q.drop, short: e.start > first, from: M.day(a) };
  }) };
}

/** 조합의 ETF들을 대상으로 전략을 적용한 백테스트. 안전자산 몫은 고정, 위험자산 몫 안에서 분기(13주)마다 교체한다.
    strat: momentum 많이 오른 것 / inverse 적게 오른 것 / lowvol 조용한 것 / breakout 신고가 근처 / average 40주 평균선 / seasonal 계절 / calm 흔들림 줄이기 */
export function rotate(M, parts, strat) {
  const items = parts.map(p => ({ e: M.by.get(p.code), w: p.w / 100 })).filter(x => x.e);
  if (!items.length) return null;
  const risky = items.filter(x => x.e.risky), safe = items.filter(x => !x.e.risky);
  const riskW = sum(risky, x => x.w), safeW = sum(safe, x => x.w);
  const start = Math.max(...items.map(x => x.e.start)) + 52, end = M.end;
  if (end - start < 52) return null;
  const trail = (e, w, weeks) => e.v[w] / e.v[w - weeks] - 1;
  const vol = (e, w, weeks) => { const r = []; for (let t = w - weeks + 1; t <= w; t++) r.push(e.r[t]); const m = sum(r) / r.length; return Math.sqrt(sum(r, x => (x - m) ** 2) / r.length * 52); };
  const pick = w => {
    const out = new Map(safe.map(x => [x.e.code, x.w]));
    const put = (list, total) => { const base = sum(list, x => x.w) || 1; for (const x of list) out.set(x.e.code, (out.get(x.e.code) || 0) + total * x.w / base); };
    const park = total => { if (safe.length) put(safe, total); };
    if (!risky.length) return out;
    const half = Math.max(1, Math.ceil(risky.length / 2));
    if (strat === "momentum" || strat === "inverse" || strat === "lowvol") {
      const key = strat === "lowvol" ? x => vol(x.e, w, 26) : x => trail(x.e, w, 26);
      const sorted = [...risky].sort((a, b) => strat === "momentum" ? key(b) - key(a) : key(a) - key(b));
      put(sorted.slice(0, half), riskW);
    } else if (strat === "breakout") {
      const on = risky.filter(x => x.e.v[w] >= .95 * Math.max(...Array.from({ length: 52 }, (_, k) => x.e.v[w - k])));
      if (on.length) put(on, riskW); else park(riskW);
    } else if (strat === "average") {
      let parked = 0;
      for (const x of risky) { const mean = sum(Array.from({ length: 40 }, (_, k) => x.e.v[w - k])) / 40; if (x.e.v[w] > mean) out.set(x.e.code, x.w); else parked += x.w; }
      park(parked);
    } else if (strat === "seasonal") {
      const mon = +M.day(w).slice(5, 7);
      if (mon >= 11 || mon <= 4) put(risky, riskW); else park(riskW);
    } else if (strat === "calm") {
      const r = []; for (let t = w - 25; t <= w; t++) r.push(sum(items, x => x.w * x.e.r[t]));
      const m = sum(r) / r.length, sd = Math.sqrt(sum(r, x => (x - m) ** 2) / r.length * 52);
      const k = Math.min(1, .1 / (sd || 1));
      put(risky, riskW * k); park(riskW * (1 - k));
    } else put(risky, riskW);
    return out;
  };
  const value = new Float64Array(end + 1).fill(1);
  let hold = pick(start), prev = hold;
  for (let w = start + 1; w <= end; w++) {
    if ((w - start) % 13 === 0) { hold = pick(w - 1); const moved = sum(items, x => Math.abs((hold.get(x.e.code) || 0) - (prev.get(x.e.code) || 0))); value[w - 1] *= 1 - COST * moved; prev = hold; }
    value[w] = value[w - 1] * (1 + sum(items, x => (hold.get(x.e.code) || 0) * x.e.r[w]));
  }
  const now = [...pick(end).entries()].filter(([, w]) => w > .001).map(([code, w]) => ({ code, w: Math.round(w * 100) }));
  const from = Math.max(start, M.cut - WINDOW);
  return { used: perf(value, from, M.cut), after: perf(value, Math.max(start, M.cut), end), y2: perf(value, end - 104, end - 52), y1: perf(value, end - 52, end), all: perf(value, from, end), from: M.day(from), now };
}
