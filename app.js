// 화면. 계산은 calc.js, 그림은 chart.js. 공개용 사본: 적은 것은 이 브라우저에만 저장한다.
import * as C from "./calc.js";
import { lines, road, spark, sv } from "./chart.js";

const KEY = "연금포털공개", $ = s => document.querySelector(s), main = $("#main"), dialog = $("#dialog");
const el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [a, v] of Object.entries(p)) if (v != null && (v !== false || a.startsWith("aria-"))) { if (a.startsWith("on") || ["value", "checked", "disabled", "hidden"].includes(a)) e[a] = v; else if (a === "style") Object.assign(e.style, v); else e.setAttribute(a, v === true && !a.startsWith("aria-") ? "" : v); } e.append(...k.flat(3).filter(x => x != null && x !== false).map(x => x.nodeType ? x : String(x))); return e; };
const ICON = { home: "M4 11 12 4l8 7v9h-5v-6H9v6H4z", plan: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6", etf: "M5 20V10M12 20V4M19 20v-7", comp: "M3 17l6-7 4 4 8-9M3 21h18", lab: "M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.4 2h11.2a1.5 1.5 0 0 0 1.4-2L14 9V3M7.5 15h9", proof: "M6 3h9l4 4v14H6zM9 12h7M9 16h5", find: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5", star: "M12 4l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6-5-2.9-5 2.9 1.2-5.6L4 9.8l5.6-.6z", x: "M6 6l12 12M18 6 6 18", plus: "M12 5v14M5 12h14", check: "M5 12.5 10 17l9-10" };
const icon = n => sv("svg", { class: "i", viewBox: "0 0 24 24", "aria-hidden": "true" }, sv("path", { d: ICON[n] }));
const btn = (text, onclick, cls = "", p = {}) => el("button", { type: "button", class: "btn " + cls, onclick, ...p }, text), link = (text, href, cls = "") => el("a", { class: "btn " + cls, href }, text), iconBtn = (n, label, onclick, p = {}) => el("button", { type: "button", class: "icon", "aria-label": label, title: label, onclick, ...p }, icon(n));
const num = x => Math.round(x).toLocaleString("ko-KR"), tone = x => +x > 0 ? "up" : +x < 0 ? "down" : "", move = (x, d = 1) => el("span", { class: tone(x) }, C.pct(x, d)), fee = e => +e.실부담 ? (+e.실부담).toFixed(2) + "%" : "–", big = x => +x >= 10000 ? (x / 10000).toFixed(1) + "조" : num(x) + "억", mdd = x => x == null ? "–" : C.pct(x * 100, 0), gain = x => x == null ? "–" : C.pct(x * 100);
const COLOR = { "미국500": "var(--k1)", "나스닥100": "var(--k2)", "코스피200": "var(--k3)", "금": "var(--k4)", "그 밖의 주식형": "var(--k5)", "채권": "var(--g1)", "단기채": "var(--g2)", "채권혼합": "var(--g3)", "TDF": "var(--g4)", "예금": "var(--g5)" };
const HEAT = { 매운맛: "c-hot", 중간맛: "c-mid", 순한맛: "c-mild" }, LINE = ["var(--k1)", "var(--k2)", "var(--k3)", "var(--k4)", "var(--k5)", "var(--g1)", "var(--g2)", "var(--g3)", "var(--g4)", "var(--g5)"];

let D, E = {}, LIVE = {}, liveAt = 0, first = true, S = { pick: "", choose: {}, custom: [], have: [], cash: {}, star: [], comp: [], done: {}, base: 1e8, manual: false, sample: false, saved: {}, range: "1년" }, seen = null;
try { const { _seen, ...old } = JSON.parse(localStorage.getItem(KEY)) || {}; S = Object.assign(S, old); seen = _seen || null; } catch { /* 저장된 값이 깨졌으면 처음부터 */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...S, _seen: seen })); } catch { /* PC의 파일에는 저장된다 */ } }, save = () => { store(); sync(); };
// ── PC의 파일과 맞추기 ── 한 번에 하나씩: 바꾼 항목만 보내고, 다른 기기에서 바꾼 항목을 받는다
let busy = false, again = false, late = false, lost = false;
const send = (data, how = "") => get("/api/mine" + how, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
const typing = () => { const a = document.activeElement; return dialog.open || a?.tagName === "TEXTAREA" || (a?.tagName === "INPUT" && a.type !== "checkbox" && document.hasFocus()); };
async function sync() {
  if (!seen) return; if (busy) { again = true; return; } busy = true; let fresh = "";
  try {
    do {
      again = false; const mine = C.changed(S, seen), has = Object.keys(mine), data = await (has.length ? send(mine, fresh) : get("/api/mine"));
      if (!data) { seen = {}; again = !fresh && Object.keys(C.changed(S, seen)).length > 0; fresh = "?new"; continue; }   // PC에 파일이 없다. 이 기기에 있는 것으로 새로 만든다
      if (typing()) { for (const k of has) seen[k] = JSON.stringify(mine[k]); }   // 적는 중이면 보내기만 하고 받는 것은 다음에
      else { for (const k of has) seen[k] = JSON.stringify(mine[k]); if (C.merge(S, seen, data)) late = true; }
    } while (again);
    if (lost) toast("다시 저장했습니다"); lost = false;
  } catch { if (!lost && Object.keys(C.changed(S, seen)).length) { lost = true; toast("저장하지 못했습니다"); } }
  busy = false; store(); if (late && D && !typing()) { late = false; if (route()[0] !== "lab" || route()[1] === "saved") render(); }
}
/** 이 기기를 처음 맞춘다. 양쪽에 다른 값이 있으면 어느 것을 쓸지 묻는다 */
async function meet() {
  if (seen) return sync(); let data; try { data = await get("/api/mine") || {}; } catch { return; }
  const join = () => { seen = {}; return sync(); }; if (!C.clash(S, data).length) return join();
  const say = x => [`가진 ETF ${x.have?.length || 0}개`, `직접 설계 ${x.custom?.length || 0}개`, x.pick === "직접" ? "직접 설계 사용 중" : x.pick || "일정대로"].join(", ");
  return () => open("어느 것을 쓸까요?", "이 기기와 PC에 서로 다른 자료가 있습니다. 고른 것이 모든 기기에 쓰입니다.", el("div", { class: "d-body" }, el("p", {}, el("b", {}, "PC에 저장된 것"), el("br"), say(data)), el("p", { class: "gap" }, el("b", {}, "이 기기에 있던 것"), el("br"), say(S)), el("div", { class: "btns gap" },
    btn("PC에 저장된 것 쓰기", async () => { try { localStorage.setItem(KEY + "_이전", JSON.stringify(S)); } catch { /* 남기지 못해도 이어 간다 */ } dialog.close(); for (const k in C.SHARED) S[k] = structuredClone(C.SHARED[k]); await join(); render(); }, "main"),
    btn("이 기기에 있던 것 쓰기", async () => { try { await whole(S); dialog.close(); toast("저장했습니다"); } catch (e) { toast(e.message); } }))));
}
/** 공유하는 항목을 통째로 바꾼다. 앞의 것은 PC에 남지 않는다 */
async function whole(from) {
  const shared = Object.fromEntries(Object.keys(C.SHARED).map(k => [k, from[k] ?? C.SHARED[k]])), all = { ...shared, ...Object.fromEntries(Object.entries(from.saved || {}).map(([id, o]) => ["saved/" + id, o])) };
  await send(all, "?whole"); Object.assign(S, structuredClone(shared)); S.saved = { ...S.saved, ...structuredClone(from.saved || {}) }; seen = { ...seen, ...Object.fromEntries(Object.entries(all).map(([k, v]) => [k, JSON.stringify(v)])) }; save();
}
const price = c => LIVE[c]?.[0] ?? +E[c]?.가격, today = c => LIVE[c]?.[1], flavor = () => S.pick || D.signal.plan, custom = () => S.pick === "직접", canBuy = e => e.DC가능 === "예", kind = e => e.묶음 === "그 밖의 주식형" ? "그 밖의 위험자산" : e.묶음, guess = e => e.DC한도 === "100%" && e.한도근거 !== "운용사 공식";
const get = async (u, how) => { const r = await fetch(u, how).catch(() => { throw Error("포털과 연결되지 않습니다. 새로고침해 주세요"); }), j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || "자료를 받지 못했습니다"); return j; };
const cache = new Map(), history = c => { if (!cache.has(c)) cache.set(c, get("/api/history?code=" + c).catch(e => { cache.delete(c); throw e; })); return cache.get(c); };
const day = s => { const d = new Date(s + "T00:00"); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${"일월화수목금토"[d.getDay()]}요일`; };
const sumWon = B => B.reduce((s, b) => s + b.won, 0);

let toastTimer;
function toast(text, undo) { const t = $("#toast"); t.replaceChildren(el("span", {}, text), ...(undo ? [el("button", { type: "button", onclick: () => { undo(); save(); t.classList.remove("on"); render(); } }, "되돌리기")] : [])); t.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), undo ? 6000 : 3000); }
function open(title, note, ...body) { dialog.replaceChildren(el("div", { class: "d-head" }, el("div", {}, el("h2", { id: "d-title" }, title), note && el("p", {}, note)), iconBtn("x", "닫기", () => dialog.close())), ...body); dialog.setAttribute("aria-labelledby", "d-title"); if (!dialog.open) dialog.showModal(); }
dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });

/** ETF 고르기 창. 고른 코드로 then을 부른다 */
function pick(title, note, list, then, { current, hint = "이름, 지수, 운용사, 코드", multi } = {}) {
  let cur = 0, shown = [];
  const picked = new Set(multi?.selected || []);
  const box = el("div", { class: "d-body", role: "listbox", "aria-label": title }), q = el("input", { type: "search", id: "pick-q", placeholder: hint, "aria-label": "ETF 검색", autocomplete: "off" });
  const doneBtn = multi && btn("", () => { dialog.close(); then([...picked]); }, "main");
  const syncDone = () => { if (doneBtn) { doneBtn.textContent = `${picked.size}개 선택 완료`; doneBtn.disabled = !picked.size; } };
  const choose = c => { if (!multi) { dialog.close(); then(c); return; } if (picked.has(c)) picked.delete(c); else if (picked.size >= (multi.max || 4)) { toast(`${multi.max || 4}개까지 고를 수 있습니다`); return; } else picked.add(c); syncDone(); draw(); };
  const draw = () => {
    shown = search(list, q.value).slice(0, 60); cur = Math.min(cur, Math.max(0, shown.length - 1));
    box.replaceChildren(...(shown.length ? shown.map((e, i) => el("button", { type: "button", role: "option", "aria-selected": i === cur, class: "opt" + (i === cur ? " cur" : ""), onclick: () => choose(e.코드) }, el("span", {}, multi && el("span", { class: "tag", style: { marginRight: "8px", ...(picked.has(e.코드) ? { background: "var(--ink)", color: "var(--bg)" } : {}) } }, picked.has(e.코드) ? "✓ 선택" : "선택"), el("b", {}, e.이름), e.코드 === current && el("span", { class: "tag", style: { marginLeft: "8px" } }, "지금 선택"), el("small", {}, [e.코드, e.운용사, `비용 ${fee(e)}`, `순자산 ${big(e.순자산억)}`].join(" · "), " ", ...[...traits(e).slice(0, 2), guess(e) && "한도 추정"].filter(Boolean).map(t => el("span", { class: "tag" }, t)))), el("span", { class: "r" }, num(price(e.코드)) + "원", el("small", {}, "1년 ", move(e.수익12개월))))) : [el("p", { class: "dim gap" }, "맞는 ETF가 없습니다. 띄어쓰기를 빼거나 운용사 이름으로 찾아보세요.")]));
  };
  q.oninput = () => { cur = 0; draw(); };
  q.onkeydown = e => { const k = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (k) { e.preventDefault(); cur = Math.min(shown.length - 1, Math.max(0, cur + k)); draw(); box.children[cur]?.scrollIntoView({ block: "nearest" }); } if (e.key === "Enter" && shown[cur]) { e.preventDefault(); choose(shown[cur].코드); } };
  open(title, note, el("div", { class: "d-find" }, q), box, multi && el("div", { class: "btns gap" }, doneBtn)); syncDone(); draw(); q.focus();
}
const search = (list, text) => { const w = text.toUpperCase().split(/\s+/).filter(Boolean); return w.length ? list.filter(e => w.every(x => e.찾기.includes(x))) : list; };
const openSearch = () => pick("ETF 검색", `${num(D.etf.length)}개에서 찾습니다. 위아래 화살표와 Enter로 고를 수 있습니다.`, D.etf, c => { location.hash = "#/etf/" + c; });
/** ETF의 성격. 이름만 보고 놓치기 쉬운 것 */
const traits = e => [/커버드콜|타겟위클리|타겟데일리/.test(e.이름) && "커버드콜", e.환헤지 === "Y" || /\(H\)|\(합성 H\)/.test(e.이름) ? "환헤지" : null, /액티브/.test(e.이름) && "액티브", /TR$|TR\(/.test(e.이름) && "분배금 재투자", e.월분배 === "Y" && "월분배", /합성/.test(e.이름) && "합성", /30년|20년|스트립|울트라/.test(e.이름) && e.묶음 === "채권" && "장기채"].filter(Boolean);

// ── 내 연금 ──
function home() {
  const own = C.book(S, E, price), have = sumWon(own), rest = have && S.manual ? Math.max(0, S.base - have) : 0, total = have + rest || S.base, B = rest ? [...own, { code: null, name: "아직 안 산 돈(예금)", cls: "예금", qty: 0, avg: 0, won: rest, risky: false }] : own, name = flavor(), T = C.targets(S, D, E, price, name), O = C.orders(B, T, total, price, E, custom()), before = B.reduce((s, b) => s + b.won * (b.code ? (today(b.code) || 0) / (100 + (today(b.code) || 0)) : 0), 0);
  return [hero(total, have, before, name, T), el("div", { class: "in" }, todo(B, T, O, total, have), holdings(own, have), signal())];
}
/** 받을 때까지 남은 달 */
const monthsLeft = () => { const [a, b] = [D.today, D.pension].map(s => s.split("-").map(Number)); return Math.max(3, (b[0] - a[0]) * 12 + b[1] - a[1]); };
function hero(total, have, change, name, T) {
  const text = [el("p", {}, have ? "내 연금" : S.manual ? "적은 총금액으로 계산했습니다" : "예시 금액으로 계산했습니다"), el("h1", {}, C.won(total)),
    el("p", { class: "day" }, have ? `오늘 ${change >= 0 ? "▲" : "▼"} ${C.won(Math.abs(change))} (${C.pct(change / (have - change) * 100, 2)})` : "가진 ETF를 넣으면 내 금액과 사고팔 수량이 나옵니다"),
    have && S.manual ? el("p", {}, el("small", { style: { color: "inherit" } }, total > have ? `가진 것 ${C.won(have)} + 아직 안 산 돈 ${C.won(total - have)}` : `적은 총금액 ${C.won(S.base)}보다 가진 것이 많아 가진 합계로 계산합니다`)) : null,
    el("div", { class: "btns" }, have ? link(custom() ? "비중 고치기" : `${name}${S.pick ? "" : ", 일정대로"}`, "#/plan", "main") : btn("가진 ETF 넣기", addHolding, "main"), have ? btn("ETF 추가", addHolding) : null, btn("총금액 바꾸기", askBase))];
  if (custom()) {
    const box = el("div", { class: "chart" }); track(T).then(b => lines(box, [{ name: "직접 설계", color: "var(--ink)", ...b.path }], { label: "직접 설계의 지난 흐름" })).catch(e => box.replaceChildren(el("p", { class: "dim" }, e.message)));
    return el("section", { class: "hero own" }, el("div", { class: "in" }, el("div", {}, text), el("div", {}, el("p", { class: "dim" }, "이 비중을 분기마다 되돌리며 들고 있었다면"), box)));
  }
  const from = new Date(D.today + "T00:00"), end = new Date(D.pension + "T00:00"), n = monthsLeft(), way = C.schedule(D.signal.steps, "매운맛", S.pick || null, from, n), f = C.fan(PROOF, way), last = f.bands.at(-1);
  const zones = []; way.forEach((k, i) => { const z = zones.at(-1); if (z?.name === k) z.to = (i + 1) / n; else zones.push({ name: k, cls: HEAT[k], from: i / n, to: (i + 1) / n }); });
  const years = [{ at: 0, name: "지금" }]; for (let y = from.getFullYear() + 1; y <= end.getFullYear(); y++) { const at = ((y - from.getFullYear()) * 12 - from.getMonth()) / n; if (at > .05 && at < .97) years.push({ at, name: String(y) }); }
  const box = el("div", { class: "road" }), caption = `지금 ${C.eok(total)}이 ${end.getFullYear()}년 말에 가운데 값으로 ${C.eok(last[2] * total)}, 나쁜 경우 ${C.eok(last[0] * total)}, 좋은 경우 ${C.eok(last[4] * total)}`;
  road(box, { bands: f.bands, zones, years, caption, labels: [["좋은 경우", C.eok(last[4] * total)], [`${end.getFullYear()}년 말`, C.eok(last[2] * total)], ["나쁜 경우", C.eok(last[0] * total)]] });
  return [el("section", { class: `hero ${HEAT[way[0]]}${first ? " first" : ""}` }, innerWidth <= 700 ? null : box, el("div", { class: "in" }, text), innerWidth <= 700 ? box : null),
    el("div", { class: "under" }, el("div", { class: "in" }, el("small", {}, `2000년 이후 ${(n / 12).toFixed(n % 12 ? 1 : 0)}년 구간 ${f.windows}개에 같은 일정을 대 본 범위입니다. 좋은 경우와 나쁜 경우는 100번 중 5번꼴이고, 겹치지 않는 구간은 ${f.apart}개뿐이라 앞날을 보장하지 않습니다. `, el("a", { href: "#/proof" }, "근거 보기"))))];
}
/** 고른 위험자산 한도(%). 100으로 풀어도 퇴직연금 계좌의 한도 70%는 그대로라 넘으면 알린다 */
const cap = () => S.limit === 100 ? 100 : 70;
const limitNote = (risky, more) => risky > C.LIMIT + .0005 && el("p", { class: "note" + (cap() === 70 ? " bad" : ""), style: { marginBottom: "16px" } }, `위험자산이 ${Math.round(risky * 100)}%입니다. ` + (cap() === 70 ? `DC 계좌는 70%까지만 살 수 있으니 ${Math.ceil((risky - C.LIMIT) * 100 - 1e-6)}% 이상을 안전자산으로 옮기세요. ` : "한도를 100%로 풀어 둔 계산입니다. 일반 계좌에서는 살 수 있지만, 퇴직연금(DC·IRP) 계좌에서는 70%를 넘는 주문이 거절됩니다. "), more);
/** 한도가 추정인 안전자산이 섞였을 때의 경고. T의 w는 비율 */
function unsureNote(T) {
  const u = C.unsure(T, E), most = C.riskOf.goal(T).risky + u, L = T.filter(t => C.unsure([t], E) > 0).map(t => E[t.code].이름), p = x => Math.round(x * 100) + "%";
  return cap() === 70 && u > .0005 && el("p", { class: "note" + (most > C.LIMIT + .0005 ? " bad" : ""), style: { marginBottom: "16px" } }, `${L.join(", ")}(합계 ${p(u)})는 안전자산으로 계산했지만 한도가 추정입니다. 추정이 틀리면 위험자산이 ${p(most)}${most > C.LIMIT + .0005 ? "라 70% 한도에 걸려 주문이 거절될 수 있습니다" : "이고, 그래도 70% 안입니다"}. 주문 전에 삼성증권 앱에서 확인하세요.`);
}
/** 2000년부터 가장 크게 빠졌을 때. 맛은 근거 화면의 값, 그 밖은 여섯 자산의 과거로 계산한다. items = [{cls, w, fall}] */
const deep = (items, plan) => plan ? Promise.resolve({ drop: D.proof.맛[plan].기간.전체[1] / 100 }) : assets().then(({ P }) => { const { w, guess } = C.sixths(items); return { ...C.deepest(P, w), guess }; });
const fell = x => `-${Math.round(Math.abs(x) * 100)}%`, month = s => `${s.slice(0, 4)}년 ${+s.slice(5, 7)}월`;
/** 과거 최대 하락이 손실 한도를 넘을 때의 경고 */
function deepNote(r, total, fix) {
  const over = -r.drop > C.LOSS + .0005, half = r.guess > .0005 && `이 가운데 ${Math.round(r.guess * 100)}%는 긴 과거 자료가 없어 미국500과 채권으로 대신 계산했습니다. 반도체처럼 한 업종만 담은 ETF는 이보다 더 크게 빠질 수 있습니다.`;
  return [over && el("p", { class: "note bad", style: { marginBottom: "16px" } }, `손실 한도 -${C.LOSS * 100}%를 넘은 적이 있는 비중입니다. ${r.from ? `${month(r.from)}부터 ${month(r.to)}까지 ` : ""}${fell(r.drop)} 빠졌고, 지금 금액이면 ${C.won(-r.drop * total)} 손실입니다. ${!r.from ? "" : r.back ? `원래 금액을 되찾은 것은 ${month(r.back)}입니다. ` : "아직 원래 금액을 되찾지 못했습니다. "}`, fix && el("a", { href: "#/plan" }, "비중 고치기")), half && el("p", { class: "note", style: { marginBottom: "16px" } }, half)].filter(Boolean);
}
/** 살 금액에 비해 거래가 너무 적은 ETF 경고. list = [{code, won}] */
function thinNote(list) {
  const L = C.thin(list, E); return L.length > 0 && el("p", { class: "note bad", style: { marginBottom: "16px" } }, `${L.map(x => `${E[x.code].이름}(하루 거래 ${C.won(E[x.code].하루거래억 * 1e8)}, 살 금액 ${C.won(x.won)})`).join(", ")}은 거래가 적어 한 번에 사면 비싸게 살 수 있습니다. 거래가 많은 ETF로 바꾸거나 여러 날에 나눠 사세요.`);
}
/** 자료가 오래됐을 때 주문 위에 보여 주는 경고 */
function oldNote() {
  const g = D.signal, age = Math.round((new Date(D.today) - new Date(D.table)) / 864e5), L = [g.stale && !custom() && `신호를 새로 받지 못해 ${day(g.stale)} 자료로 계산했습니다. 스윙 자산이 달라질 수 있으니 이 주문대로 바꾸지 말고 나중에 새로고침하세요.`, !liveAt && "지금 가격을 받지 못해 저장해 둔 값으로 계산했습니다. 주수가 다를 수 있습니다.", age > 10 && `ETF 목록과 한도가 ${age}일 전 자료입니다.`].filter(Boolean);
  return L.length > 0 && el("p", { class: "note bad", style: { marginBottom: "20px" } }, L.join(" "));
}
function todo(B, T, O, total, have) {
  const g = D.signal, left = Math.round((new Date(g.act) - new Date(D.today)) / 864e5), done = S.done[g.quarter] ||= [], when = day(g.act);
  const title = !have ? "목표대로 담으면 이렇게 됩니다" : g.state === "now" ? "이번 주에 이렇게 바꾸세요" : g.state === "preview" ? `${when}에 이렇게 바꿉니다` : "다음 분기까지 그대로 둡니다";
  const note = (g.stepped && !S.pick ? `이번에 ${g.plan}으로 낮춥니다. ` : "") + (g.state === "preview" ? "지금은 미리보기입니다. 분기가 끝난 뒤 확정되면 달라질 수 있습니다." : g.state === "now" ? "지난 분기 말 가격으로 확정됐습니다. 휴장일이면 다음 거래일에 하세요." : `${when}에 다시 맞춥니다. 아래는 오늘 맞춘다면 필요한 주문입니다.`);
  const row = o => { const id = o.side + (o.code || o.name); return el("label", { class: "order" }, el("input", { type: "checkbox", checked: done.includes(id), onchange: e => { S.done[g.quarter] = e.target.checked ? [...done, id] : done.filter(x => x !== id); save(); render(); } }), el("span", { class: "name" }, el("b", {}, o.name), el("small", {}, !o.code ? /예금/.test(o.name) ? "ETF 사는 데 쓰기" : "환매 신청" : o.all ? "모두 팔기" : o.side === "buy" && E[o.code].DC한도 === "100%" ? guess(E[o.code]) ? "안전자산, 한도는 추정이라 앱에서 확인" : "안전자산" : o.side === "buy" ? "위험자산" : "일부 팔기")), el("span", { class: "q" }, el("b", {}, o.qty ? num(o.qty) + "주" : C.won(o.won)), o.qty > 0 && el("small", {}, C.won(o.won)))); };
  const block = (t, list, n) => list.length > 0 && el("div", {}, el("p", { class: "group" }, el("span", {}, t), el("span", {}, C.won(sumWon(list)))), n && el("small", { style: { display: "block", margin: "-6px 0 10px" } }, n), list.map(row));
  const now = C.riskOf.now(B), goal = C.riskOf.goal(T), copy = () => navigator.clipboard.writeText([...O.sells.map(o => `팔기\t${o.name}\t${o.qty || ""}\t${num(o.won)}`), ...O.buys.map(o => `사기\t${o.name}\t${o.qty}\t${num(o.won)}`)].join("\n")).then(() => toast("주문표를 복사했습니다"), () => toast("복사하지 못했습니다"));
  const meter = (label, a, b, limit, words) => el("div", { class: "meter" + (Math.max(have ? a : 0, b) > limit + .0005 ? " over" : "") }, el("p", {}, label), el("p", { class: "v" }, el("b", {}, words(have ? a : b)), have > 0 && el("span", {}, `바꾼 뒤 ${words(b)}`)), el("div", { class: "track" }, el("i", { style: { width: Math.min(100, (have ? a : b) * 100) + "%" } }), el("u", { style: { left: limit * 100 + "%" } })), el("small", {}, `한도 ${words(limit)}`));
  const wait = el("div", { class: "meter" }, el("p", {}, "2000년부터 가장 크게 빠졌을 때"), el("small", {}, "계산하는 중입니다")), warn = el("div");
  Promise.all([have ? deep(B.map(b => ({ ...b, w: b.won }))) : { drop: 0 }, deep(T, custom() ? "" : flavor())]).then(([a, b]) => { wait.replaceWith(meter("2000년부터 가장 크게 빠졌을 때", -a.drop, -b.drop, C.LOSS, fell)); warn.replaceChildren(...deepNote(b, total, true)); }, e => wait.lastChild.replaceWith(el("small", {}, e.message)));
  const top = Math.max(.3, ...O.rows.map(r => Math.max(r.have, r.goal) / total));
  return el("section", { class: "sec two" }, el("div", {}, el("div", { class: "head" }, el("div", {}, el("h2", {}, title), el("p", {}, have ? note : "가진 ETF를 넣으면 파는 것까지 함께 계산합니다."), el("p", { class: "note" }, "왜 바꾸나요: 분기가 끝날 때마다 미국500·나스닥100·코스피200·금 중 최근 3·6·12개월 평균 수익률이 좋은 두 자산을 골라 스윙 몫을 옮기고, 전체 비중을 목표대로 되돌립니다. 잘 나가는 자산에 올라타면서 위험자산 70% 한도를 지키기 위해서입니다. 주문은 자동으로 나가지 않으니, 날짜가 되면 증권사에서 직접 팔고 사야 합니다.")), have > 0 && g.state !== "wait" && left > 0 && el("span", { class: "pill" }, `${left}일 남음`)),
    oldNote(), warn, thinNote(O.buys), unsureNote(T), limitNote(goal.risky, el("a", { href: "#/plan" }, "비중 고치기")),
    !O.sells.length && !O.buys.length ? el("p", { class: "note" }, "목표와 1% 안에서 맞습니다. 바꿀 것이 없습니다.") : [block(O.sells.some(o => o.code) ? "먼저 팔기" : "쓸 돈", O.sells), block(O.sells.length ? "그다음 사기" : "사기", O.buys, O.sells.some(o => o.code) && "판 돈은 2영업일 뒤에 들어옵니다."), el("div", { class: "btns gap" }, btn("주문표 복사", copy)), T.trimmed && el("p", { class: "gap" }, el("small", {}, "70% 한도에 걸려 주문이 막히지 않도록 위험자산은 69%까지만 채우고 1%는 단기채로 돌렸습니다."))]),
    el("div", {}, meter("위험자산", now.risky, goal.risky, cap() / 100, x => Math.round(x * 100) + "%"), meter("주식과 금이 모두 반토막 나면", now.half, goal.half, C.LOSS, x => "-" + Math.round(x * 100) + "%"), wait,
      el("div", { class: "bars" }, el("h3", {}, have ? "지금 비중과 목표" : "목표 비중"), el("small", {}, have ? "막대는 지금, 세로선은 목표입니다." : ""), O.rows.sort((a, b) => b.goal - a.goal || b.have - a.have).map(r => el("div", { class: "bar-row" }, el("span", {}, r.name), el("div", { class: "track" }, el("i", { style: { width: (have ? r.have : r.goal) / total / top * 100 + "%", background: COLOR[r.cls] } }), have > 0 && el("u", { style: { left: `calc(${r.goal / total / top * 100}% - 1px)` } })), el("span", {}, have > 0 ? `${Math.round(r.have / total * 100)}% → ` : "", el("b", {}, Math.round(r.goal / total * 100) + "%")))))));
}
function holdings(B, have) {
  if (!B.length && !S.have.length) return el("section", { class: "sec" }, el("div", { class: "head" }, el("h2", {}, "가진 ETF를 넣어 보세요")), el("div", { class: "empty" },
    el("button", { type: "button", onclick: addHolding }, el("b", {}, "검색해서 넣기"), el("small", {}, "이름을 찾고 수량을 적습니다.")), el("button", { type: "button", onclick: paste }, el("b", {}, "붙여넣기"), el("small", {}, "증권사 화면의 보유 목록을 복사해 붙이면 이름과 수량을 찾아 줍니다.")), el("button", { type: "button", onclick: sample }, el("b", {}, "예시로 둘러보기"), el("small", {}, "가상의 보유 목록으로 화면을 먼저 봅니다. 언제든 지울 수 있습니다."))));
  const edit = (h, k, label) => el("input", { type: "number", min: 0, step: "any", inputmode: "decimal", class: "qty", id: `${k}-${h.c}`, value: h[k] ?? "", "aria-label": `${E[h.c].이름} ${label}`, placeholder: k === "a" ? "선택" : "0", onchange: e => { h[k] = Math.max(0, +e.target.value || 0) || ""; save(); render(); } });
  // [카리나 2027-01-01] 가진 것 표 맨 아래 총금액 현황. 내 페이지는 개인 총액, 공개페이지는 방문자가 적은 값으로만 계산된다(개인 값은 코드에 없음)
  const heldRows = S.have.filter(h => E[h.c] && +h.q > 0), cashSum = Object.values(S.cash).reduce((s, v) => s + (+v || 0), 0);
  const complete = have > 0 && heldRows.every(h => +h.a > 0), cost = complete ? heldRows.reduce((s, h) => s + h.q * h.a, 0) + cashSum : 0;
  const pnl = complete ? have - cost : 0, rate = cost ? pnl / cost * 100 : 0;
  return el("section", { class: "sec" }, el("div", { class: "head" }, el("div", {}, el("h2", {}, "가진 것"), el("p", {}, S.sample ? "예시 자료입니다. 내 것을 넣으려면 먼저 지우세요." : "이 브라우저에만 저장되고 밖으로 보내지 않습니다.")), el("div", { class: "btns" }, S.sample && btn("예시 지우기", () => { Object.assign(S, { have: [], cash: {}, sample: false }); save(); render(); }, "main"), btn("ETF 추가", addHolding), btn("붙여넣기", paste))),
    el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", { class: "l" }, "이름"), el("th", { class: "m2" }, "1년 흐름"), el("th", { class: "m3" }, "현재가"), el("th", { class: "m1" }, "오늘"), el("th", {}, "수량"), el("th", { class: "m1" }, "평균 매입가"), el("th", {}, "평가금액"), el("th", { class: "m2" }, "비중"), el("th", {}, el("span", { class: "skip" }, "빼기")))), el("tbody", {},
      S.have.filter(h => E[h.c]).map(h => { const e = E[h.c], p = price(h.c), v = (+h.q || 0) * p; return el("tr", {}, el("td", { class: "name" }, el("a", { href: "#/etf/" + h.c }, e.이름), el("small", {}, kind(e))), el("td", { class: "m2" }, spark(e.흐름, +e.수익12개월 >= 0)), el("td", { class: "m3" }, num(p) + "원"), el("td", { class: "m1" }, move(today(h.c), 2)), el("td", {}, edit(h, "q", "수량")), el("td", { class: "m1" }, edit(h, "a", "평균 매입가")), el("td", {}, el("b", {}, C.won(v)), +h.a > 0 && el("small", {}, move((p / h.a - 1) * 100))), el("td", { class: "m2" }, have ? Math.round(v / have * 100) + "%" : "–"), el("td", {}, iconBtn("x", `${e.이름} 빼기`, () => { const old = [...S.have]; S.have = S.have.filter(x => x !== h); save(); render(); toast(`${e.이름}을 뺐습니다`, () => { S.have = old; }); }))); }),
      Object.entries(C.FUNDS).map(([k, t]) => el("tr", {}, el("td", { class: "name" }, el("b", { style: { fontWeight: 600 } }, t), el("small", {}, "ETF가 아닌 것은 금액만")), el("td", { class: "m2" }), el("td", { class: "m3" }), el("td", { class: "m1" }), el("td", {}, el("input", { type: "number", min: 0, inputmode: "numeric", class: "qty", id: "cash-" + k.replace(/\s/g, ""), value: S.cash[k] ? S.cash[k] / 1e4 : "", placeholder: "만원", "aria-label": t + " 금액(만원)", onchange: e => { S.cash[k] = Math.max(0, +e.target.value || 0) * 1e4; save(); render(); } })), el("td", { class: "m1" }), el("td", {}, S.cash[k] ? el("b", {}, C.won(S.cash[k])) : "–"), el("td", { class: "m2" }, S.cash[k] && have ? Math.round(S.cash[k] / have * 100) + "%" : ""), el("td", {}))), el("tr", { class: "total" }, el("td", { class: "name", colspan: 6 }, el("b", {}, "총합계"), el("small", {}, "가진 것 전부")), el("td", {}, el("b", {}, C.won(have)), complete ? el("small", { class: tone(pnl) }, `평가손익 ${pnl > 0 ? "+" : ""}${C.won(pnl)} · 수익률 ${C.pct(rate)}`) : el("small", {}, "평균 매입가를 모두 적으면 평가손익·수익률이 나옵니다")), el("td", { class: "m2" }, have ? "100%" : "–"), el("td", {}))))));
}
function signal() {
  const g = D.signal, R = Object.entries(g.scores).sort((a, b) => b[1][3] - a[1][3]), lo = Math.min(0, ...R.map(r => r[1][3])), hi = Math.max(0, ...R.map(r => r[1][3])), span = hi - lo || 1, x = v => (v - lo) / span * 100;
  return el("section", { class: "sec two" }, el("div", {}, el("h2", {}, `${g.state === "preview" ? "지금 계산으로는 다음 스윙이" : "이번 분기 스윙은"} ${g.swing[0]}과 ${g.swing[1]}`), el("p", { class: "lead" }, "네 자산의 3·6·12개월 수익률을 평균 내어 높은 두 개를 절반씩 담습니다. 모두 내렸어도 덜 내린 두 개를 고릅니다. 분기가 끝나기 전에는 미리보기라 순위가 바뀔 수 있습니다."), el("div", { class: "btns gap" }, link("이 규칙의 근거와 약점", "#/proof"))),
    el("div", {}, R.map(([a, v]) => el("div", { class: "rank" + (g.swing.includes(a) ? " on" : "") }, el("div", {}, el("b", {}, a), el("small", { style: { display: "block" } }, g.swing.includes(a) ? "담기" : "쉬기")), el("div", { class: "t", title: `3개월 ${gain(v[0])}, 6개월 ${gain(v[1])}, 12개월 ${gain(v[2])}` }, el("i", { style: { left: x(Math.min(0, v[3])) + "%", width: Math.abs(v[3]) / span * 100 + "%" } }), el("u", { style: { left: x(0) + "%" } })), el("b", {}, gain(v[3])))), el("small", {}, "막대에 마우스를 올리면 기간별 값이 나옵니다.")));
}
function askBase() { const close = () => dialog.close(); open("총금액", "가진 ETF보다 많이 적으면 나머지는 아직 안 산 돈으로 보고 살 주수를 계산합니다.", el("div", { class: "d-body" }, amountBox(close), el("div", { class: "btns gap" }, btn("이 금액으로 계산", () => { if (C.parseWon($("#dialog #amount").value) != null) close(); }, "main")))); $("#dialog #amount").select(); }
function addHolding() { pick("가진 ETF 추가", "DC 계좌에서 살 수 있는 것이 먼저 나옵니다.", [...D.etf].sort((a, b) => canBuy(b) - canBuy(a)), c => hold(c)); }
function hold(c) { if (S.sample) Object.assign(S, { have: [], cash: {}, sample: false }); if (!S.have.some(h => h.c === c)) S.have.push({ c, q: "" }); save(); if (location.hash !== "#/" && location.hash) location.hash = "#/"; else render(); requestAnimationFrame(() => { const i = document.getElementById("q-" + c); i?.scrollIntoView({ block: "center" }); i?.focus(); }); toast(`${E[c].이름}: 수량을 적어 주세요`); }
function paste() {
  const box = el("textarea", { id: "paste", rows: 7, "aria-label": "보유 목록 붙여넣기", placeholder: "TIGER 미국S&P500   5,000\nKODEX 200   600주" }), out = el("div", { class: "gap" }); let got = [];
  box.oninput = () => { got = C.parseHoldings(box.value, D.etf); out.replaceChildren(...(got.length ? [el("p", {}, el("b", {}, `${got.length}개를 찾았습니다. 수량이 맞는지 확인하세요.`)), ...got.map(g => el("div", { class: "order", style: { cursor: "default", gridTemplateColumns: "minmax(0,1fr) auto" } }, el("span", {}, E[g.c].이름), el("b", {}, num(g.q) + "주"))), el("div", { class: "btns gap" }, btn("이대로 넣기", () => { if (S.sample) Object.assign(S, { have: [], cash: {}, sample: false }); const old = [...S.have]; for (const g of got) { const h = S.have.find(x => x.c === g.c); if (h) h.q = g.q; else S.have.push(g); } save(); dialog.close(); render(); toast(`${got.length}개를 넣었습니다`, () => { S.have = old; }); }, "main"))] : box.value.trim() ? [el("p", { class: "dim" }, "ETF 이름과 수량을 찾지 못했습니다. 한 줄에 이름과 수량이 함께 있는지 보세요.")] : [])); };
  open("보유 목록 붙여넣기", "이름이나 코드 뒤에 처음 나오는 수를 수량으로 읽습니다.", el("div", { class: "d-body" }, box, out)); box.focus();
}
function sample() { Object.assign(S, { sample: true, have: [{ c: "360750", q: 3800, a: 21500 }, { c: "069500", q: 700 }, { c: "396500", q: 1600 }, { c: "114820", q: 550 }, { c: "488770", q: 260 }], cash: { "예금": 1e7 } }); S.have = S.have.filter(h => E[h.c]); save(); render(); }

// ── 총금액 나누기 ──
/** 나눌 총금액: 직접 적은 것, 가진 ETF의 합계, 예시 금액 순서. 내 연금은 가진 것을 뺀 나머지를 아직 안 산 돈으로 본다 */
const held = () => sumWon(C.book(S, E, price)), amount = () => S.manual ? S.base : held() || S.base;
function amountBox(after = () => {}) {
  const have = held(), now = amount(), say = el("small", { "aria-live": "polite", style: { display: "block", marginTop: "8px" } }), bad = "300000000이나 3억 5천만처럼 적어 주세요(1만원부터 1조원까지)";
  const show = v => { say.textContent = v == null ? bad : `${C.won(v)}. ${v !== now ? "Enter를 누르면 다시 계산합니다." : S.manual ? "직접 적은 금액입니다." : have ? "가진 ETF의 합계입니다. 다른 금액을 적으면 그 금액으로 나눕니다." : "예시 금액입니다. 내 금액을 적어 보세요."}`; };
  const i = el("input", { id: "amount", type: "text", inputmode: "numeric", autocomplete: "off", value: num(now), style: { textAlign: "right", fontWeight: 700 }, oninput: () => show(C.parseWon(i.value)), onchange: () => { const v = C.parseWon(i.value); if (v == null) return show(null); if (v === Math.round(now)) return; S.base = v; S.manual = true; save(); after(); render(); } }); show(now);
  return el("div", { style: { maxWidth: "420px" } }, el("label", {}, el("small", {}, "총금액(원)"), i), say, S.manual && have ? el("div", { class: "btns", style: { marginTop: "10px" } }, btn(`가진 ETF의 합계(${C.won(have)}) 쓰기`, () => { S.manual = false; save(); after(); render(); }, "small")) : null);
}
/** 총금액을 비중대로 나눈 결과와 계산 근거 */
function splitBox(T) {
  const total = Math.round(amount()), R = C.split(T, total, price), w = t => +(t.w * 100).toFixed(2) + "%", won = x => num(x) + "원", line = (...k) => el("small", { style: { display: "block" } }, ...k);
  return el("section", { class: "sec" }, el("h2", {}, "총금액을 비중대로 나누면"), el("div", { class: "gap" }, amountBox()), el("div", { class: "gap" }, R.rows.map(r => el("div", { class: "slot", style: { gridTemplateColumns: "12px minmax(0,1fr) auto" } }, el("i", { style: { background: COLOR[r.cls] } }),
    el("div", { class: "name" }, r.code ? el("a", { href: "#/etf/" + r.code }, E[r.code].이름) : el("b", {}, r.name), line(`${won(total)} × ${w(r)} = ${won(r.goal)}`), r.code && line(r.price > 0 ? `${won(r.goal)} ÷ ${won(r.price)} = ${(Math.floor(r.goal / r.price * 100) / 100).toLocaleString("ko-KR", { maximumFractionDigits: 2 })} → ${num(r.qty)}주` : "가격을 몰라 주수를 계산하지 못했습니다")),
    el("div", { style: { textAlign: "right", whiteSpace: "nowrap" } }, el("b", {}, r.code ? num(r.qty) + "주" : "현금"), line(won(r.code ? r.won : r.goal)))))),
    el("p", { class: "note" }, "위험자산은 DC 계좌에서 70%까지만 살 수 있습니다. 모두 반토막 나면은 주식과 금이 한꺼번에 절반이 되는 최악을 가정한 손실입니다. 비용은 매년 빠져나가는 몫이라 낮을수록 좋습니다."), el("div", { class: "facts" }, [["사는 금액 합계", won(R.spent)], ["남는 현금", won(R.cash)], ["위험자산", `${C.pct(R.risky * 100).replace("+", "")} (한도 ${cap()}%)`], ["총금액", won(total)]].map(([a, b]) => el("div", {}, el("small", {}, a), el("b", { style: { fontSize: "18px" } }, b)))),
    el("div", { class: "gap" }, limitNote(R.risky)),
    el("div", { class: "note gap" }, el("h3", {}, "계산 근거"), el("ul", {}, ["목표 금액 = 총금액 × 비중. 비중 합계가 100%를 넘으면 100%가 되게 줄이고, 모자라면 남은 몫을 현금으로 둡니다.", "주수 = 목표 금액 ÷ 가격. 한 주보다 작은 몫은 살 수 없어 버리고, 버린 돈은 남는 현금에 더합니다. 오른쪽 금액은 주수 × 가격입니다.",
      T.trimmed ? `위험자산이 한도 70%에 딱 걸리면 가격이 조금만 움직여도 주문이 막힐 수 있어, 위험자산을 ${Math.round(C.ROOM * 100)}%로 줄이고 그만큼 안전자산을 늘린 비중입니다.` : "",
      `가격은 ${liveAt ? new Date(liveAt * 1000).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }) + "에 받은 값" : "저장해 둔 마지막 값"}입니다. 주문할 때 가격이 다르면 주수도 달라집니다. 매매 수수료는 넣지 않았습니다.`, held() ? "처음부터 새로 살 때의 주수입니다. 이미 가진 ETF를 빼고 사고팔 주수는 내 연금 화면에 있습니다." : ""].filter(Boolean).map(x => el("li", {}, x)))));
}

// ── 포트 설계 ──
/** 목표대로 들고 분기마다 되돌렸다면 */
async function track(T) { const joined = [], P = await Promise.all(T.filter(t => t.code).map(async t => { const own = await history(t.code), old = C.elder(E[t.code], D.etf), long = old ? C.splice(own, await history(old)) : own; if (long !== own) joined.push([t.code, old, own.days[0]]); return { ...long, code: long === own ? t.code : old, w: t.w }; })); if (!P.length) throw Error("ETF를 하나 이상 넣어 주세요"); const path = C.backtest(P, T.filter(t => !t.code).reduce((s, t) => s + t.w, 0)), late = P.reduce((a, b) => a.days[0] > b.days[0] ? a : b); return { path, stats: C.stats(path.days, path.value), late: late.code, joined: joined.filter(j => j[2] > path.days[0]) }; }
function planPage() {
  const name = flavor(), T = C.targets(S, D, E, price, name), risky = p => Object.entries(D.plans[p]).filter(([k]) => D.risky.includes(k) || k === "스윙").reduce((s, [, v]) => s + v, 0);
  const card = (key, title, text, cls, rows) => el("button", { type: "button", role: "radio", "aria-checked": S.pick === key, class: "flavor " + cls, onclick: () => { if (key === "직접" && !S.custom.length) fromPlan(); S.pick = key; save(); render(); } }, el("strong", {}, title), el("span", { class: "chk" }, icon("check")), el("span", {}, text), rows && el("dl", {}, rows.map(([a, b]) => [el("dt", {}, a), el("dd", {}, b)])));
  const flav = (k, text) => { const p = D.proof.맛[k].기간.전체; return card(k, k, text, HEAT[k], [["위험자산", risky(k) + "%"], ["연수익", C.pct(p[0])], ["최대 하락", C.pct(p[1], 0)]]); };
  return el("div", { class: "in page" }, el("h1", {}, "포트 설계"), el("p", { class: "lead" }, "비중을 고르고, 그 비중을 어떤 ETF로 채울지 정합니다. 고른 대로 내 연금의 주문이 바뀝니다."),
    el("div", { class: "flavors", role: "radiogroup", "aria-label": "비중 고르기" }, card("", "일정대로", `지금은 ${D.signal.plan}. ${D.signal.steps.filter(s => s[0] > D.signal.quarter).map(s => `${s[0].slice(0, 4)}년 말 ${s[1]}`).join(", ") || "낮추는 일정을 모두 마쳤습니다"}`, "c-all", [["위험자산", risky(D.signal.plan) + "%"]]), flav("순한맛", "덜 흔들리게"), flav("중간맛", "가운데"), flav("매운맛", "한도까지"), card("직접", "직접 설계", "ETF와 비중을 마음대로", "c-own", S.custom.length ? [["담은 ETF", S.custom.length + "개"]] : null)),
    el("p", { class: "gap" }, el("small", {}, `연수익과 최대 하락은 2000년부터 ${D.proof.기준일}까지 스윙 규칙대로 했을 때의 과거 값입니다.`)),
    el("div", { class: "sets" }, el("div", { class: "set", style: { gridColumn: "1/-1" } }, el("small", {}, "위험자산 한도"), el("div", { class: "btns", role: "group", "aria-label": "위험자산 한도" }, [[70, "70% (퇴직연금)"], [100, "100% (제한 없음)"]].map(([v, t]) => btn(t, () => { S.limit = v; save(); render(); }, "small", { "aria-pressed": String(cap() === v) }))))),
    el("p", {}, el("small", {}, "직접 설계와 실험실, 조합 찾기에 적용됩니다. 일정대로와 세 가지 맛은 정해 둔 규칙(30·50·70%)이라 바뀌지 않습니다.")),
    el("section", { class: "sec two" }, custom() ? editor() : slots(T), summary(T)), splitBox(T));
}
function slots(T) {
  return el("div", {}, el("div", { class: "head" }, el("div", {}, el("h2", {}, "어떤 ETF로 채울까요"), el("p", {}, "같은 자산이라도 비용과 규모가 다릅니다. 눌러서 바꾸세요.")), btn("비중까지 직접 고치기", () => { fromPlan(); S.pick = "직접"; save(); render(); })),
    T.map(t => { const e = E[t.code], half = D.signal.swing.includes(t.key) ? D.plans[flavor()].스윙 / 2 : 0; return el("div", { class: "slot" }, el("i", { style: { background: COLOR[t.cls] } }), el("div", { class: "w" }, el("b", {}, Math.round(t.w * 1000) / 10 + "%"), el("small", {}, t.key)), el("div", { class: "name" }, el("a", { href: "#/etf/" + t.code }, e.이름), el("small", { style: { display: "block" } }, `비용 ${fee(e)} · 순자산 ${big(e.순자산억)} · 1년 `, move(e.수익12개월), half ? ` · 스윙 ${half}% 포함` : ""), t.why && el("small", { style: { display: "block" } }, t.why)), btn("바꾸기", () => chooseFor(t), "small")); }));
}
function chooseFor(t) {
  const same = t.cls === "채권" ? e => /국채3년|국고채3년/.test(e.이름) : t.cls === "단기채" ? e => e.DC한도 === "100%" : e => !traits(e).some(x => x === "액티브" || x === "환헤지"), list = D.etf.filter(e => canBuy(e) && e.묶음 === t.cls).sort((a, b) => same(b) - same(a) || (+b.하루거래억 >= 3) - (+a.하루거래억 >= 3) || (+b.순자산억 >= 100) - (+a.순자산억 >= 100) || (+a.실부담 || 9) - (+b.실부담 || 9));
  pick(`${t.key}에 담을 ETF`, t.cls === "채권" ? "검증에 쓴 3년 국채가 먼저 나옵니다. 장기채나 회사채를 고르면 더 크게 흔들립니다." : "규칙과 같은 종류, 하루 거래 3억·순자산 100억 이상, 비용이 낮은 순서입니다.", list, c => { const old = S.choose[t.key]; S.choose[t.key] = c; save(); render(); toast(`${t.key}: ${E[c].이름}`, () => { if (old) S.choose[t.key] = old; else delete S.choose[t.key]; }); }, { current: t.code });
}
function fromPlan() { const T = C.targets({ ...S, pick: "" }, D, E, price, custom() ? D.signal.plan : flavor()); S.custom = T.map(t => ({ c: t.code, w: Math.round(t.w * 100) })); const gap = 100 - S.custom.reduce((s, r) => s + r.w, 0); if (gap) S.custom.at(-1).w += gap; }
/** ETF와 비중을 고치는 화면. rows를 그 자리에서 고치고, 통째로 바꿀 때는 put을 부른다 */
function editor(rows = S.custom, put = L => { S.custom = L; }, own = true) {
  const total = Math.round(rows.reduce((s, r) => s + (+r.w || 0), 0) * 10) / 10, set = (r, w) => { r.w = Math.min(100, Math.max(0, Math.round(w * 10) / 10 || 0)); save(); render(); }; // [카리나 2027-01-01] 소수 첫째 자리 비중을 그대로 저장·표시한다
  return el("div", {}, el("div", { class: "head" }, el("div", {}, el("h2", {}, "ETF와 비중"), el("p", {}, total === 100 ? "합계 100%입니다." : total < 100 ? `합계 ${total}%입니다. 남은 ${Math.round((100 - total) * 10) / 10}%는 현금으로 계산합니다.` : `합계 ${total}%입니다. 100%가 되게 줄여서 계산합니다.`)), el("div", { class: "btns" }, btn("ETF 추가", () => pick("담을 ETF", "DC 계좌에서 살 수 있는 ETF입니다.", D.etf.filter(e => canBuy(e) && !rows.some(r => r.c === e.코드)), c => { rows.push({ c, w: Math.max(0, Math.min(10, 100 - total)) || 5 }); save(); render(); }), "main"))),
    rows.length ? rows.filter(r => E[r.c]).map(r => el("div", { class: "slot", style: { gridTemplateColumns: "12px minmax(0,1fr) auto" } }, el("i", { style: { background: COLOR[E[r.c].묶음] } }), el("div", { class: "name" }, el("a", { href: "#/etf/" + r.c }, E[r.c].이름), el("small", { style: { display: "block" } }, `${E[r.c].DC한도 === "100%" ? guess(E[r.c]) ? "안전자산(추정)" : "안전자산" : "위험자산"} · 비용 ${fee(E[r.c])}`)), el("div", { class: "step" }, btn("−", () => set(r, r.w - 5), "small", { "aria-label": `${E[r.c].이름} 5% 줄이기` }), el("input", { type: "number", id: "w-" + r.c, min: 0, max: 100, step: 0.1, value: r.w, "aria-label": `${E[r.c].이름} 비중(%)`, onchange: e => set(r, +e.target.value) }), btn("+", () => set(r, r.w + 5), "small", { "aria-label": `${E[r.c].이름} 5% 늘리기` }), iconBtn("x", `${E[r.c].이름} 빼기`, () => { const old = [...rows]; put(rows.filter(x => x !== r)); save(); render(); toast(`${E[r.c].이름}을 뺐습니다`, () => put(old)); })))) : el("p", { class: "note" }, "아직 담은 ETF가 없습니다. ETF를 추가해 비중을 정해 보세요."),
    el("div", { class: "btns gap" }, btn("고르게 나누기", () => { const n = rows.length; if (n) { rows.forEach((r, i) => { r.w = Math.floor(100 / n) + (i < 100 % n ? 1 : 0); }); save(); render(); } }, "small"), own && btn(`${D.signal.plan}에서 다시 시작`, () => { const old = S.custom; fromPlan(); save(); render(); toast("맛의 비중을 불러왔습니다", () => { S.custom = old; }); }, "small"), own && rows.length ? keepBtn(rows, "직접 설계", "직접 설계", "small") : null, own && Object.keys(S.saved).length ? btn("저장한 조합 보기", () => { location.hash = "#/lab/saved"; }, "small") : null),
    own && el("p", { class: "note gap" }, "직접 설계에는 스윙 신호와 낮추는 일정이 적용되지 않습니다. 분기마다 이 비중으로 되돌리는 주문만 나옵니다."));
}
function summary(T, own = custom()) {
  const r = C.riskOf.goal(T), cost = T.reduce((s, t) => s + t.w * (+E[t.code]?.실부담 || 0), 0), total = amount(), box = el("div", { class: "chart" }, el("p", { class: "dim" }, "지난 흐름을 계산하는 중입니다")), table = el("div"), low = el("b", {}, "–"), lost = el("b", {}, "–"), warn = el("div");
  deep(T, own ? "" : flavor()).then(x => { low.textContent = fell(x.drop); lost.textContent = C.won(-x.drop * total); warn.replaceChildren(...deepNote(x, total)); }, () => {});
  if (!own) assets().then(({ P }) => {
    const path = C.simulate(P, { plan: D.plans[flavor()] }); lines(box, [{ name: flavor(), color: "var(--ink)", ...path }], { height: 220, names: false, label: `${flavor()} 규칙의 지난 흐름` });
    table.replaceChildren(periods([[flavor(), C.stats(path.days, path.value)]]), el("p", {}, el("small", {}, `분기마다 두 자산을 새로 고르는 ${flavor()} 규칙을 ${path.days[0]}부터 그대로 따랐을 때입니다. 고른 ETF가 아니라 자산별 지수 자료로 계산했고 보수 연 0.3%와 거래비용을 뺐습니다. 받을 때가 가까워지면 낮추는 일정은 넣지 않았습니다. 과거 값이며 앞으로도 그렇다는 뜻은 아닙니다.`)));
  }).catch(e => box.replaceChildren(el("p", { class: "dim" }, e.message)));
  else track(T).then(({ path, stats: s, late, joined }) => {
    lines(box, [{ name: "이 포트", color: "var(--ink)", ...path }], { height: 220, names: false, label: "이 포트의 지난 흐름" });
    table.replaceChildren(periods([["이 포트", s]]), el("p", {}, el("small", {}, `지금 비중을 분기마다 되돌리며 들고 있었다면. ${E[late].이름} 자료가 시작되는 ${s.from}부터 계산했습니다. ${joined.map(([a, b]) => `${E[a].이름}의 상장 전은 ${E[b].이름}`).join(", ")}${joined.length ? "의 흐름으로 이었습니다." : ""}`)));
  }).catch(e => box.replaceChildren(el("p", { class: "dim" }, e.message)));
  return el("aside", { class: "sum" }, el("h2", {}, "이 포트의 성격"), el("div", { class: "stack", "aria-hidden": "true" }, T.map(t => el("i", { style: { flex: t.w, background: COLOR[t.cls] }, title: `${t.name} ${Math.round(t.w * 1000) / 10}%` }))),
    warn, thinNote(T.map(t => ({ code: t.code, won: t.w * total }))), unsureNote(T), limitNote(r.risky),
    el("div", { class: "facts" }, el("div", {}, el("small", {}, "위험자산"), el("b", {}, Math.round(r.risky * 1000) / 10 + "%")), el("div", {}, el("small", {}, "모두 반토막 나면"), el("b", {}, `-${Math.round(r.half * 100)}%`)), el("div", {}, el("small", {}, "비용(실부담)"), el("b", {}, cost.toFixed(2) + "%")), el("div", {}, el("small", {}, "한 해 비용"), el("b", {}, C.won(total * cost / 100))), el("div", {}, el("small", {}, "2000년부터 최대 하락"), low), el("div", {}, el("small", {}, "그때의 손실"), lost)), el("div", { class: "gap" }, box), table);
}
/** 기간별 성적표. rows = [[이름, stats]] */
function periods(rows) { const cell = s => s ? el("td", {}, el("b", {}, move(s.gain * 100)), el("small", {}, "하락 " + mdd(s.drop))) : el("td", {}, "–"); return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, ...["", "최근 1년", "그 전 1년", "더 이전 연평균", "전체 연평균"].slice(rows.length > 1 ? 0 : 1).map((t, i) => el("th", { class: i || rows.length < 2 ? "" : "l" }, t)))), el("tbody", {}, rows.map(([n, s, c]) => el("tr", {}, rows.length > 1 && el("td", { class: "name" }, c && el("i", { class: "key", style: { background: c } }), n), cell(s.y1), cell(s.y2), cell(s.old), cell(s.all)))))); }

// ── ETF 찾기 ──
const THEMES = [["전체", () => true], ["관심", e => S.star.includes(e.코드)], ["미국 대표지수", e => ["미국500", "나스닥100"].includes(e.묶음)], ["국내 대표지수", e => e.묶음 === "코스피200" || /코스피|코스닥150|KRX300/.test(e.이름)], ["반도체", e => /반도체/.test(e.이름)], ["AI·기술", e => /AI|테크|소프트웨어|로봇|빅테크|클라우드/.test(e.이름)], ["배당", e => /배당/.test(e.이름)], ["금·원자재", e => e.분류 === "원자재" || /금현물|골드/.test(e.이름)], ["리츠·인프라", e => e.분류 === "부동산" || /리츠|인프라/.test(e.이름)], ["미국 밖 해외", e => e.분류 === "해외주식" && /차이나|중국|인도|일본|니케이|TOPIX|베트남|유로|독일|신흥국|대만|홍콩|항셍|선진국|TSMC|멕시코|필리핀|인도네시아|라틴|사우디/i.test(e.이름)], ["채권", e => e.묶음 === "채권"], ["단기채·파킹", e => e.묶음 === "단기채"], ["채권혼합", e => e.묶음 === "채권혼합"], ["TDF", e => e.묶음 === "TDF"], ["커버드콜", e => traits(e).includes("커버드콜")]];
const F = { q: "", theme: "전체", key: "순자산억", up: false, dc: true, safe: false, call: false, small: false, shown: 40 };
const SORT = { 오늘: e => today(e.코드), 분배율: e => +e.분배율 || null, 실부담: e => +e.실부담 || null, 수익3개월: e => e.수익3개월, 수익12개월: e => e.수익12개월, 순자산억: e => e.순자산억 };
function explorer() {
  const box = el("div"), q = el("input", { type: "search", id: "q", value: F.q, placeholder: "이름, 지수, 운용사, 담은 종목으로 찾기", "aria-label": "ETF 검색", autocomplete: "off", oninput: e => { F.q = e.target.value; F.shown = 40; draw(); } });
  const toggle = (k, t) => btn(t, e => { F[k] = !F[k]; F.shown = 40; e.currentTarget.setAttribute("aria-pressed", F[k]); draw(); }, "small", { "aria-pressed": F[k] });
  const chips = el("div", { class: "chips", role: "group", "aria-label": "주제" }, THEMES.map(([t]) => btn(t, e => { F.theme = t; F.shown = 40; for (const b of chips.children) b.setAttribute("aria-pressed", b === e.currentTarget); draw(); }, "", { "aria-pressed": F.theme === t })));
  const th = (k, t, cls = "") => el("th", { class: cls, "aria-sort": F.key === k ? F.up ? "ascending" : "descending" : null }, el("button", { type: "button", onclick: () => { if (F.key === k) F.up = !F.up; else { F.key = k; F.up = k === "실부담"; } draw(); } }, t + (F.key === k ? F.up ? " ↑" : " ↓" : "")));
  function draw() {
    const theme = THEMES.find(t => t[0] === F.theme)[1], val = SORT[F.key], blank = v => v === "" || v == null || isNaN(v), L = search(D.etf, F.q).filter(e => (!F.dc || canBuy(e)) && (!F.safe || e.DC한도 === "100%") && (!F.call || !traits(e).includes("커버드콜")) && (!F.small || +e.순자산억 >= 100) && theme(e)).sort((a, b) => { const x = val(a), y = val(b); return blank(x) - blank(y) || (F.up ? x - y : y - x); });
    box.replaceChildren(el("p", { class: "dim", role: "status" }, `${num(L.length)}개`), L.length ? el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", { class: "l" }, "이름"), el("th", { class: "m2" }, "1년 흐름"), el("th", {}, "현재가"), th("오늘", "오늘", "m3"), th("수익3개월", "3개월", "m1"), th("수익12개월", "1년"), th("분배율", "분배율", "m1"), th("실부담", "비용", "m2"), th("순자산억", "순자산", "m1"), el("th", { class: "m2" }, "DC 한도"), el("th", { class: "m3" }, el("span", { class: "skip" }, "담기")))), el("tbody", {}, L.slice(0, F.shown).map(row)))) : el("p", { class: "note" }, F.theme === "관심" && !S.star.length ? "별표를 누른 ETF가 여기에 모입니다." : "조건에 맞는 ETF가 없습니다. 조건을 하나씩 풀어 보세요."), L.length > F.shown && el("div", { class: "btns gap" }, btn(`더 보기 (${num(L.length - F.shown)}개 남음)`, () => { F.shown += 60; draw(); })));
  }
  const row = e => { const c = e.코드, star = S.star.includes(c), on = S.comp.includes(c); return el("tr", { class: "go" }, el("td", { class: "name" }, el("a", { href: "#/etf/" + c }, e.이름), el("small", {}, [c, e.운용사, kind(e)].join(" · "))), el("td", { class: "m2" }, spark(e.흐름, +e.수익12개월 >= 0)), el("td", {}, num(price(c)), el("small", { class: "only3 " + tone(today(c)) }, C.pct(today(c), 2))), el("td", { class: "m3" }, move(today(c), 2)), el("td", { class: "m1" }, move(e.수익3개월)), el("td", {}, move(e.수익12개월)), el("td", { class: "m1" }, +e.분배율 ? (+e.분배율).toFixed(1) + "%" : "–"), el("td", { class: "m2" }, fee(e)), el("td", { class: "m1" }, big(e.순자산억)), el("td", { class: "m2" }, canBuy(e) ? e.DC한도 + (e.한도근거 === "운용사 공식" ? "" : "*") : "불가"), el("td", { class: "m3" }, iconBtn("star", star ? "관심에서 빼기" : "관심에 넣기", () => { S.star = star ? S.star.filter(x => x !== c) : [...S.star, c]; save(); draw(); }, { "aria-pressed": star }), btn("비교", () => { toggleComp(c); draw(); tray(); }, "small", { "aria-pressed": on }))); };
  draw(); explorer.draw = draw;
  return el("div", { class: "in page" }, el("h1", {}, "ETF 찾기"), el("p", { class: "lead" }, `DC 계좌에서 살 수 있는 ${num(D.etf.filter(canBuy).length)}개를 한곳에서 찾고 견줍니다. 한도 100%는 안전자산이라 전액 담을 수 있고, 70%는 위험자산이라 합쳐서 70%까지만 됩니다.`), el("div", { class: "searchbox" }, icon("find"), q), el("div", { class: "gap" }, chips), el("div", { class: "bar" }, toggle("dc", "DC에서 살 수 있는 것만"), toggle("safe", "안전자산만"), toggle("call", "커버드콜 빼기"), toggle("small", "순자산 100억 이상")), box, el("p", { class: "gap" }, el("small", {}, `수익률은 분배금을 넣은 값이고 ${D.table}에 계산했습니다. * 한도는 분류로 추정했으니 주문 전에 삼성증권에서 확인하세요.`)));
}
function toggleComp(c) { if (S.comp.includes(c)) S.comp = S.comp.filter(x => x !== c); else if (S.comp.length >= 10) { toast("열 개까지 비교할 수 있습니다"); return; } else S.comp.push(c); save(); nav(); }
function tray() { document.querySelector(".tray")?.remove(); if (route()[0] !== "etf" || !S.comp.length) return; main.append(el("div", { class: "tray" }, el("span", {}, `비교할 ETF ${S.comp.length}개`), btn("비우기", () => { S.comp = []; save(); nav(); tray(); explorer.draw?.(); if (route()[1]) render(); }, "small plain"), S.comp.length > 1 ? link("나란히 보기", "#/compare", "small") : el("span", { style: { opacity: .7 } }, "하나 더 고르세요"))); }

function detail(c) {
  const e = E[c]; if (!e) return el("div", { class: "in page" }, el("h1", {}, "없는 ETF입니다"), el("p", { class: "lead" }, "상장폐지됐거나 코드가 틀렸습니다."), el("div", { class: "btns gap" }, link("ETF 찾기", "#/etf", "main")));
  const box = el("div", { class: "chart" }, el("p", { class: "dim" }, "흐름을 불러오는 중입니다")), table = el("div", { class: "gap" }), paid = el("div"), t = traits(e), peers = e.묶음 === "그 밖의 주식형" ? D.etf.filter(x => x.지수 && x.지수 === e.지수 && canBuy(x)) : D.etf.filter(x => x.묶음 === e.묶음 && canBuy(x)), same = [...new Set([e, ...peers])].sort((a, b) => (+a.실부담 || 9) - (+b.실부담 || 9)), place = same.indexOf(e) + 1, held = S.have.find(h => h.c === c);
  history(c).then(h => { ranged(box, () => [{ name: e.이름, color: "var(--k1)", days: h.days, value: h.value }], false); table.replaceChildren(periods([["", C.stats(h.days, h.value)]])); if (h.paid.length) paid.replaceChildren(el("h3", { style: { marginTop: "32px" } }, `분배금, 한 해 ${(+e.분배율).toFixed(1)}%`), el("dl", { class: "kv gap" }, h.paid.slice(0, 5).map(([d, w]) => [el("dt", {}, d), el("dd", {}, num(w) + "원")]))); }).catch(x => box.replaceChildren(el("p", { class: "dim" }, x.message)));
  const warn = [!canBuy(e) && "퇴직연금 계좌에서는 살 수 없는 ETF입니다.", t.includes("커버드콜") && "커버드콜입니다. 분배금은 많지만 오를 때 덜 오릅니다. DC에서 살 수 있는 커버드콜 15개 가운데 13개가 상장 뒤 원래 지수보다 못했습니다.", +e.순자산억 < 100 && "순자산이 100억보다 작습니다. 50억 아래로 오래 머물면 상장폐지될 수 있습니다.", t.includes("장기채") && "만기가 긴 채권이라 안전자산이어도 주식만큼 흔들릴 수 있습니다.", e.수익12개월 === "" && "상장한 지 1년이 안 돼 지난 성적으로 판단하기 어렵습니다."].filter(Boolean);
  const holds = (e.담은것 || "").split("|").filter(Boolean).map(x => { const i = x.lastIndexOf(":"); return [x.slice(0, i), +x.slice(i + 1)]; });
  return el("div", { class: "in page" }, el("p", {}, el("a", { href: "#/etf", class: "dim" }, "ETF 찾기")), el("h1", { style: { fontSize: "clamp(26px,3.2vw,38px)", marginTop: "8px" } }, e.이름), el("div", { class: "tags gap" }, [c, e.운용사, kind(e), ...t].map(x => el("span", { class: "tag" }, x)), el("span", { class: "tag" + (canBuy(e) ? "" : " warn") }, canBuy(e) ? `DC ${e.DC한도}까지${guess(e) ? ", 추정" : ""}` : "DC 불가")),
    el("div", { class: "price" }, el("b", { "data-p": c }, num(price(c)) + "원"), el("span", { "data-d": c, class: tone(today(c)) }, "오늘 " + C.pct(today(c), 2))),
    el("div", { class: "btns gap" }, canBuy(e) && btn(held ? "수량 고치기" : "내 연금에 담기", () => hold(c), "main"), canBuy(e) && !["그 밖의 주식형", "채권혼합", "TDF"].includes(e.묶음) && btn(`${e.묶음} 몫으로 쓰기`, () => { S.choose[e.묶음] = c; save(); location.hash = "#/plan"; toast(`${e.묶음}: ${e.이름}`); }), canBuy(e) && btn("직접 설계에 넣기", () => { if (!S.custom.length) fromPlan(); if (!S.custom.some(r => r.c === c)) S.custom.push({ c, w: 5 }); S.pick = "직접"; save(); location.hash = "#/plan"; }), btn(S.comp.includes(c) ? "비교에서 빼기" : "비교에 넣기", () => { toggleComp(c); render(); }, "", { "aria-pressed": S.comp.includes(c) }), iconBtn("star", "관심", () => { S.star = S.star.includes(c) ? S.star.filter(x => x !== c) : [...S.star, c]; save(); render(); }, { "aria-pressed": S.star.includes(c) })),
    warn.map(w => el("p", { class: "note warn gap" }, w)),
    el("section", { class: "sec two" }, el("div", {}, el("h2", {}, "지난 흐름"), el("div", { class: "gap" }, box), table), el("div", {}, el("h2", {}, "한눈에"), el("p", { class: "note" }, "비용(실부담)은 매년 빠져나가는 몫, 순자산은 이 ETF에 모인 돈의 크기, DC 한도는 퇴직연금 계좌에서 담을 수 있는 최대 비중입니다. 한도 근거가 추정인 것은 주문 전에 증권사에서 확인하세요."), el("dl", { class: "kv gap" }, [["따라가는 지수", e.지수 || "–"], ["비용(실부담)", fee(e)], ["순자산", big(e.순자산억)], ["최근 하루 거래", big(e.하루거래억)], ["한 달 들어온 돈", (+e.한달유입억 > 0 ? "+" : "") + num(e.한달유입억) + "억"], ["실시간 순자산가치", LIVE[c]?.[2] ? num(LIVE[c][2]) + "원" : "–"], ["상장일", e.상장일], ["DC 한도", canBuy(e) ? `${e.DC한도} (${e.한도근거})` : "살 수 없음"]].map(([a, b]) => [el("dt", {}, a), el("dd", {}, b)])))),
    el("section", { class: "sec two" }, same.length > 1 ? el("div", {}, el("h2", {}, `같은 종류 ${same.length}개 중 비용은 ${place}번째로 낮습니다`), el("div", { class: "scroll gap" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", { class: "l" }, "이름"), el("th", {}, "비용"), el("th", {}, "1년"), el("th", { class: "m3" }, "순자산"))), el("tbody", {}, [...new Set([...same.slice(0, 7), e])].map(x => el("tr", {}, el("td", { class: "name" }, x === e ? el("b", {}, x.이름) : el("a", { href: "#/etf/" + x.코드 }, x.이름)), el("td", {}, fee(x)), el("td", {}, move(x.수익12개월)), el("td", { class: "m3" }, big(x.순자산억)))))))) : el("div", {}, el("h2", {}, "같은 지수를 따라가는 다른 ETF는 없습니다")),
      el("div", {}, holds.length > 0 && el("h2", {}, `많이 담은 ${holds.length}종목이 ${Math.round(holds.reduce((s, h) => s + h[1], 0))}%`), el("div", { class: "gap" }, holds.map(([n, w]) => el("div", { class: "hold" }, el("span", {}, n), el("b", { style: { textAlign: "right" } }, w.toFixed(1) + "%"), el("div", { class: "track" }, el("i", { style: { width: Math.min(100, w / Math.max(...holds.map(h => h[1])) * 100) + "%", background: "var(--k1)" } }))))), paid)));
}
const RANGES = { "1개월": 1 / 12, "3개월": .25, "1년": 1, "3년": 3, "전체": 99 };
function ranged(box, series, names) {
  const plot = el("div", { class: "chart" }), tabs = el("div", { class: "btns", style: { marginBottom: "14px", gap: "4px" }, role: "group", "aria-label": "기간" });
  const draw = () => { const L = series(), end = L.map(s => s.days.at(-1)).sort()[0], n = RANGES[S.range] || 1, d = new Date(end + "T00:00Z"); d.setUTCDate(d.getUTCDate() - Math.round(n * 365.25)); const from = [n === 99 ? "0" : d.toISOString().slice(0, 10), ...L.map(s => s.days[0])].sort().at(-1); lines(plot, L.map(s => { const i = Math.max(0, s.days.findLastIndex(x => x <= from)); return { ...s, days: s.days.slice(i), value: s.value.slice(i) }; }), { names, ath: names }); tabs.replaceChildren(...Object.keys(RANGES).map(r => btn(r, () => { S.range = r; save(); draw(); }, "small", { "aria-pressed": S.range === r }))); };
  box.replaceChildren(tabs, plot); draw();
}

// ── 비교 ──
function compare() {
  const L = S.comp.filter(c => E[c]), add = () => pick("비교할 ETF", "열 개까지 여러 개를 골라 한 번에 넣습니다.", D.etf, codes => { S.comp = codes.filter(c => E[c]).slice(0, 10); save(); nav(); render(); }, { multi: { selected: L, max: 10 } });
  const headTools = el("div", { class: "btns gap" }, L.length < 4 && btn("ETF 추가", add, "main"), L.length > 0 && btn("비우기", () => { S.comp = []; save(); render(); }));
  if (!L.length) { const set = (t, n, cs) => el("button", { type: "button", onclick: () => { S.comp = cs.filter(c => E[c]); save(); render(); } }, el("b", {}, t), el("small", {}, n)); return el("div", { class: "in page" }, el("h1", {}, "비교"), el("p", { class: "lead" }, "열 개까지 나란히 놓고 수익, 하락, 비용을 견줍니다."), headTools, el("div", { class: "empty", style: { marginTop: "36px" } }, set("같은 S&P500, 다른 운용사", "TIGER, KODEX, ACE의 비용과 성적 차이", ["360750", "379800", "360200"]), set("네 자산", "미국500, 나스닥100, 코스피200, 금", ["360750", "133690", "069500", "411060"]), set("지수와 커버드콜", "KODEX 200과 타겟위클리커버드콜", ["069500", "498400"]))); }
  const box = el("div", { class: "chart" }, el("p", { class: "dim" }, "흐름을 불러오는 중입니다")), table = el("div");
  Promise.all(L.map(history)).then(H => {
    const s = H.map((h, i) => ({ name: E[h.code].이름, color: LINE[i], days: h.days, value: h.value })), st = H.map(h => C.stats(h.days, h.value)); ranged(box, () => s, true);
    const best = (v, low) => { const n = v.map(x => x == null || x === "" || isNaN(x) ? null : +x), k = n.filter(x => x != null); return k.length > 1 && new Set(k).size > 1 ? n.map(x => x === (low ? Math.min(...k) : Math.max(...k))) : n.map(() => false); };
    const R = (t, v, show, low, word) => { const b = low == null ? v.map(() => false) : best(v, low); return el("tr", {}, el("td", { class: "l dim" }, t), v.map((x, i) => el("td", {}, b[i] ? el("b", {}, show(x), el("small", { class: "good" }, word || (low ? "가장 낮음" : "가장 높음"))) : show(x)))); };
    table.replaceChildren(el("div", { class: "scroll sec" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", {}), L.map((c, i) => el("th", { style: { whiteSpace: "normal", minWidth: "120px" } }, el("i", { class: "key", style: { background: LINE[i] } }), el("a", { href: "#/etf/" + c, style: { color: "var(--ink)", fontWeight: 700 } }, E[c].이름))))), el("tbody", {},
      R("최근 1년", st.map(x => x.y1?.gain), gain, false), R("그 전 1년", st.map(x => x.y2?.gain), gain, false), R("더 이전 연평균", st.map(x => x.old?.gain), gain), R("상장 뒤 연평균", st.map(x => x.all?.gain), gain), R("최근 1년 최대 하락", st.map(x => x.y1?.drop), mdd, false, "가장 덜 빠짐"), R("상장 뒤 최대 하락", st.map(x => x.drop), mdd), R("비용(실부담)", L.map(c => +E[c].실부담 || null), x => x ? x.toFixed(2) + "%" : "–", true), R("분배율", L.map(c => +E[c].분배율), x => x ? x.toFixed(1) + "%" : "–"), R("순자산", L.map(c => +E[c].순자산억), big, false, "가장 큼"), R("DC 한도", L.map(c => E[c]), e => canBuy(e) ? e.DC한도 : "불가"), R("상장일", L.map(c => E[c].상장일), x => x),
      el("tr", {}, el("td", {}), L.map(c => el("td", {}, btn("빼기", () => { toggleComp(c); render(); }, "small"))))))), el("small", {}, "상장일이 다르면 상장 뒤 숫자끼리는 견줄 수 없습니다. 1년보다 오래된 구간은 일주일에 하루 값으로 계산해서 실제 최대 하락은 조금 더 깊을 수 있습니다."));
  }).catch(e => box.replaceChildren(el("p", { class: "dim" }, e.message)));
  return el("div", { class: "in page" }, el("h1", {}, "비교"), el("p", { class: "lead" }, "분배금을 다시 투자한 수익입니다."), headTools, el("section", { class: "sec" }, el("div", { class: "legend" }, L.map((c, i) => el("span", {}, el("i", { class: "key", style: { background: LINE[i] } }), E[c].이름))), box, table));
}

// ── 전략 실험실 ── 여기서 고른 것(S.lab, S.tried)은 이 화면만 읽는다. 주문에는 쓰지 않는다
// [카리나 2027-01-01] 위험자산 몫 슬라이더는 포트 설계 한도(cap)와 무관하게 100%까지 계산한다(사용자 지시, 공개·내 페이지 공통). 주문 한도 안내는 슬라이더 아래 문구로 유지.
const TAIL = { 미국500: "360750", 나스닥100: "133690", 코스피200: "069500", 금: "411060", 채권: "114260", 단기채: "153130" };      // 파일 끝 이후를 잇는 ETF. 파일과 같은 자산이다
let assetsWait = null;
/** 자산별 과거 값. 처음 쓸 때 한 번만 받는다 */
const assets = () => assetsWait ||= (async () => {
  const file = await get("/assets.json").catch(() => { throw Error("과거 자료를 열지 못했습니다. 새로고침해 주세요."); }), tails = {};
  if (D.today > file.to) await Promise.all(Object.entries(TAIL).map(([a, c]) => history(c).then(h => { tails[a] = h; }, () => {})));
  return { P: C.panel(file, tails), cut: D.today > file.to && Object.keys(tails).length < 6 };
})().catch(e => { assetsWait = null; throw e; });
const LOOK = { 평균: [3, 6, 12], "3개월": [3], "6개월": [6], "12개월": [12] }, EVERY = { 매달: 1, 분기: 3, 반년: 6 };
const KIND = {      // [이름, 하는 일, 약점, 처음 값, 더 고를 수 있는 것]
  momentum: ["많이 오른 것 고르기", "미국500, 나스닥100, 코스피200, 금 가운데 최근에 많이 오른 것을 고릅니다.", "추세가 갑자기 꺾이면 늦게 갈아타고, 한두 자산에 몰립니다.", { n: 2, look: "평균", every: "분기", dodge: false }, ["n", "look", "dodge"]],
  fixed: ["고정 비중", "미국500, 나스닥100, 코스피200, 금을 똑같이 나눠 들고 비중만 되돌립니다.", "크게 내려도 피하지 않습니다. 비율을 따로 정하려면 포트 설계의 직접 설계를 쓰세요.", { every: "분기" }, []],
  average: ["10개월 평균선", "네 자산을 똑같이 나누고, 최근 10개월 평균보다 낮은 자산은 단기채로 옮깁니다.", "오르내림이 잦으면 비싸게 되사는 일이 반복되고, 오르는 장에서 뒤처집니다.", { every: "매달" }, []],
  dual: ["듀얼 모멘텀", "미국500과 코스피200 가운데 더 오른 하나만 담고, 미국500이 단기채보다 못하면 채권으로 옮깁니다.", "한 자산에 전부 담으므로 고른 것이 틀리면 하락이 큽니다.", { look: "12개월", every: "매달" }, ["look"]],
  inverse: ["적게 오른 것 고르기", "네 자산 가운데 최근에 적게 오른 것(많이 빠진 것)을 골라 담습니다. 싸졌을 때 사서 되오르기를 노립니다.", "빠지는 데는 이유가 있을 때가 많아, 더 빠지는 자산을 계속 붙들 수 있습니다.", { n: 2, look: "평균", every: "분기" }, ["n", "look"]],
  lowvol: ["조용한 자산 고르기", "최근 여섯 달 동안 흔들림이 가장 적었던 자산을 골라 담습니다.", "조용한 자산은 오를 때도 적게 오르고, 갑자기 흔들리기 시작하면 늦게 압니다.", { n: 2, every: "매달" }, ["n"]],
  breakout: ["신고가 근처만 담기", "최근 12개월 최고값의 95% 이상에 있는 자산만 똑같이 나눠 담고, 없으면 단기채로 피합니다.", "꼭지 근처에서 사게 되고, 오르내림이 잦으면 사고팔기를 반복합니다.", { every: "매달" }, []],
  seasonal: ["계절 따라가기", "11월부터 4월까지는 네 자산을 똑같이 담고, 5월부터 10월까지는 단기채로 피합니다.", "근거가 약한 규칙이라 해마다 결과가 크게 갈립니다.", { every: "매달" }, []],
  goldmix: ["금 절반 + 많이 오른 것", "위험자산의 절반은 금에 고정하고, 나머지 절반은 최근 많이 오른 두 자산에 나눕니다.", "금이 오래 쉬는 해에는 절반이 놀고, 나머지 절반은 한두 자산에 몰립니다.", { look: "평균", every: "분기", dodge: false }, ["look", "dodge"]],
  calm: ["흔들림에 맞춰 줄이기", "네 자산을 똑같이 나누고, 최근 여섯 달의 흔들림이 크면 위험자산을 줄입니다.", "조용하다가 갑자기 내리는 때는 막지 못하고, 되오를 때 적게 담고 있습니다.", { every: "매달" }, []],
};
const labTabs = at => el("div", { class: "btns gap" }, [["전략 바꿔 보기", ""], ["최적 조합 찾기", "/best"], ["조합 찾기: 개별 ETF까지", "/find"], ["지수로만", "/index"], [`저장한 조합 ${Object.keys(S.saved).length || ""}`, "/saved"]].map(([t, h]) => btn(t, () => { location.hash = "#/lab" + h; }, "", { "aria-pressed": String(h === at) })));
// [카리나 2027-01-01] 실험실 기준 포트 선택: 매운맛(지금 규칙) 또는 저장한 조합 중 하나를 기준으로 그래프·연수익 차이·표를 다시 계산한다(사용자 지시).
// 저장한 조합은 이 기기/PC 자료(S.saved)에서만 읽으므로 공개페이지에서는 방문자가 저장한 조합만 기준이 되고 개인 포트는 들어가지 않는다.
// 저장 조합은 여섯 자산 몫으로 바꿔(sixths) 2001년부터 계산한다. 긴 과거 자료가 없는 종목은 미국500·채권으로 대신한 몫(guess)을 화면에 밝힌다.
const baseInfo = () => { const o = S.saved[S.labBase]; if (!o) return { name: "지금 규칙(매운맛)", short: "지금 규칙", plan: D.plans["매운맛"], guess: 0, own: false }; const T = C.targets({ ...S, custom: o.parts }, D, E, price, "직접"), { w, guess } = C.sixths(T); return { name: `기준 포트: ${o.name}`, short: o.name, plan: Object.fromEntries(C.ASSETS.map((a, i) => [a, w[i] * 100])), guess, own: true, targets: T, id: S.labBase }; };
// [카리나 2027-01-01] 기준 포트를 고르면 전략 후보군도 그 포트 종목으로 바꾼다(사용자 지적: 기준은 내 포트인데 전략은 미국500 등을 담고 있었다).
// 종목별 실제 흐름을 받고, 상장 전은 calc.ownPanel이 같은 종류의 긴 자료로 대신 잇는다. 그 사실은 화면에 밝힌다. 공개페이지에서는 방문자가 저장한 조합만 기준이 된다.
let ownCache = null;
const ownPanel = async (P, base) => { const key = base.id + JSON.stringify(base.targets.map(x => [x.code, x.w])); if (ownCache?.key === key) return ownCache.panel;
  const histories = await Promise.all(base.targets.map(async x => { if (!x.code) return null; const own = await history(x.code), old = C.elder(E[x.code], D.etf); return old ? C.splice(own, await history(old)) : own; }));
  const panel = C.ownPanel(P, base.targets, histories); ownCache = { key, panel }; return panel; };
const baseRow = redraw => { if (S.labBase && !S.saved[S.labBase]) S.labBase = ""; const list = [["", "매운맛 (지금 규칙)"], ...Object.entries(S.saved).sort((a, b) => a[0] < b[0] ? 1 : -1).map(([id, o]) => [id, o.name])], b = baseInfo();
  return el("div", { class: "set base-set" }, el("small", {}, "기준 포트"), el("div", { class: "btns", role: "group", "aria-label": "기준 포트" }, list.map(([id, name]) => btn(name, e => { S.labBase = id; save(); const i = [...e.currentTarget.parentNode.children].indexOf(e.currentTarget); redraw(); document.querySelectorAll('[aria-label="기준 포트"] button')[i]?.focus({ preventScroll: true }); }, "small", { "aria-pressed": String((S.labBase || "") === id) }))),
    el("small", { class: "dim", style: { display: "block" } }, "기준을 바꾸면 그래프·연수익 차이·표가 그 포트 기준으로 다시 계산되고, 전략도 그 포트 종목들 가운데서 고릅니다. 저장한 조합은 비중을 그대로 들고 분기마다 되돌린 것으로 계산합니다." + (Object.keys(S.saved).length ? "" : " 포트 설계나 조합 찾기에서 조합을 저장하면 여기서 기준으로 고를 수 있습니다.") + (b.own ? " 종목이 상장하기 전 기간은 같은 종류의 긴 자료로 대신 계산했습니다. 실제 종목 흐름과는 다를 수 있습니다." : ""))); };
function lab() {
  if (route()[1] === "best") return bestPage(); if (route()[1] === "find") return poolPage(); if (route()[1] === "index") return finder(); if (route()[1] === "saved") return savedPage();
  const start = t => ({ type: t, ...KIND[t][3], risk: Math.min(100, S.lab?.risk ?? 70), from: S.lab?.from ?? 2001 }), ok = L => L && KIND[L.type] && EVERY[L.every] && L.risk >= 10 && L.risk <= 100 && (!KIND[L.type][4].includes("look") || LOOK[L.look]) && (!KIND[L.type][4].includes("n") || [1, 2, 3].includes(L.n));
  if (!ok(S.lab)) { S.lab = null; S.lab = start("momentum"); } if (!Array.isArray(S.tried)) S.tried = [];
  const plot = el("div", { class: "chart" }, el("p", { class: "dim" }, "과거 자료를 불러오는 중입니다")), verdict = el("div", { class: "note", "aria-live": "polite" }), table = el("div"), about = el("p", { class: "gap" }), sets = el("div"), legend = el("div", { class: "legend" }), until = el("small"), quick = el("p", { class: "note quick" });
  const change = o => { S.lab = o.type ? start(o.type) : { ...S.lab, ...o }; controls(); draw(); };
  const row = (name, key, list) => el("div", { class: "set" }, el("small", {}, name), el("div", { class: "btns", role: "group", "aria-label": name }, list.map(([t, v]) => btn(t, e => { const i = [...sets.querySelectorAll("button")].indexOf(e.currentTarget); change({ [key]: v }); sets.querySelectorAll("button")[i]?.focus({ preventScroll: true }); }, "small", { "aria-pressed": String((S.lab[key] ?? "") === v) }))));
  const share = el("b", {}), slide = el("input", { type: "range", min: 10, max: 100, step: 5, "aria-label": "위험자산 몫(%)", oninput: e => { S.lab.risk = +e.target.value; share.textContent = S.lab.risk + "%"; draw(); } });
  function controls() {
    const L = S.lab, has = k => KIND[L.type][4].includes(k); slide.value = L.risk; share.textContent = L.risk + "%";
    sets.replaceChildren(...[baseRow(() => { controls(); draw(); }), row("전략", "type", Object.entries(KIND).map(([k, v]) => [v[0], k])), has("n") && row("고르는 개수", "n", [1, 2, 3].map(n => [n + "개", n])), has("look") && row("보는 기간", "look", Object.keys(LOOK).map(k => [k === "평균" ? "3·6·12개월 평균" : k, k])), row(["fixed"].includes(L.type) ? "비중을 되돌리는 주기" : "교체 주기", "every", Object.keys(EVERY).map(k => [k, k])), has("dodge") && row("단기채보다 못하면 단기채로 피하기", "dodge", [["끄기", false], ["켜기", true]]), row("계산 기간", "from", [["전체(2001~)", 2001], ["2010부터", 2010], ["2015부터", 2015], ["2020부터", 2020], ["최근 5년", 2021], ["최근 3년", 2023]])].filter(Boolean));
    const b = baseInfo(), desc = b.own ? { momentum: `${b.short} 종목 가운데 최근에 많이 오른 것을 고릅니다.`, fixed: `${b.short} 비중 그대로 들고 분기마다 되돌립니다. 기준과 같아 차이가 없습니다.`, average: `${b.short} 위험 종목들을 똑같이 나누고, 최근 10개월 평균보다 낮은 종목은 현금으로 옮깁니다.`, dual: `${b.short} 위험 종목 가운데 더 오른 하나만 담고, 그 종목이 현금보다 못하면 현금으로 옮깁니다.`, inverse: `${b.short} 종목 가운데 최근에 적게 오른 것(많이 빠진 것)을 골라 담습니다.`, lowvol: `${b.short} 종목 가운데 최근 여섯 달 동안 흔들림이 가장 적었던 종목을 골라 담습니다.`, breakout: `${b.short} 종목 가운데 최근 12개월 최고값의 95% 이상에 있는 종목만 똑같이 나눠 담고, 없으면 현금으로 피합니다.`, seasonal: `11월부터 4월까지는 ${b.short} 위험 종목들을 똑같이 담고, 5월부터 10월까지는 현금으로 피합니다.`, goldmix: `위험자산의 절반은 기준 포트에서 가장 큰 종목(금이 있으면 금)에 고정하고, 나머지 절반은 최근 많이 오른 두 종목에 나눕니다.`, calm: `${b.short} 위험 종목들을 똑같이 나누고, 최근 여섯 달의 흔들림이 크면 위험자산을 줄입니다.` }[L.type] : KIND[L.type][1];
    about.replaceChildren(desc, " ", el("span", { class: "dim" }, `약점: ${KIND[L.type][2]}`));
  }
  let P, draw = () => {}, OP = null, opKey = "";
  const show = () => {
    const base = baseInfo();
    if (base.own && opKey !== base.id + JSON.stringify(base.targets.map(x => [x.code, x.w]))) { const key = base.id + JSON.stringify(base.targets.map(x => [x.code, x.w])); opKey = key; OP = null; plot.replaceChildren(el("p", { class: "dim" }, "기준 포트 종목의 과거 흐름을 불러오는 중입니다")); ownPanel(P, base).then(panel => { if (opKey === key) { OP = panel; show(); } }).catch(e => plot.replaceChildren(el("p", { class: "note warn" }, e.message))); return; }
    const Q = base.own ? OP : P, now = base.own ? C.simulate(Q, { planWeights: Q.baseWeights }) : C.simulate(P, { plan: base.plan });
    const L = S.lab, has = k => KIND[L.type][4].includes(k), rule = { type: L.type, every: EVERY[L.every], risk: L.risk / 100, ...(has("n") && { n: L.n }), ...(has("look") && { look: LOOK[L.look] }), ...(has("dodge") && { dodge: !!L.dodge }) }, id = Object.values(rule).join("/");
    if (!S.tried.includes(id)) S.tried.push(id); save();
    const cut = r => { const i = Math.max(0, r.days.findIndex(d => d >= `${L.from || 2001}-01-01`)), days = r.days.slice(i), value = r.value.slice(i).map(v => v / r.value[i]); let worst = null; for (let k = 261; k < value.length; k++) worst = Math.min(worst ?? Infinity, value[k] / value[k - 261] - 1); return { days, value, worst, turn: r.turn }; };
    const mine = cut(C.simulate(Q, rule)), nowC = cut(now), g = C.gap(mine, nowC), a = C.stats(nowC.days, nowC.value), b = C.stats(mine.days, mine.value), luck = g.low <= 0 && g.high >= 0, p = x => C.pct(x * 100).replace("%", "%p"), thin = r => { const keep = (_, i) => i % 5 === 0 || i === r.days.length - 1; return { days: r.days.filter(keep), value: r.value.filter(keep) }; };
    lines(plot, [{ name: base.name, color: "var(--ink)", ...thin(nowC) }, { name: "시험하는 것", color: "var(--k1)", ...thin(mine) }], { height: 320, times: true, ath: true, label: `${base.name}과 시험하는 전략의 성장` });
    legend.replaceChildren(...[[base.name, "var(--ink)"], ["시험하는 것", "var(--k1)"]].map(([t, c]) => el("span", {}, el("i", { class: "key", style: { background: c } }), t)));
    verdict.replaceChildren(el("h3", {}, luck ? "운일 수 있는 차이" : g.mid > 0 ? `과거에는 ${base.short}보다 나았습니다` : `과거에는 ${base.short}보다 못했습니다`), el("p", {}, `기준과의 연수익 차이는 ${p(g.mid)}이고, 90% 범위는 ${p(g.low)}에서 ${p(g.high)}입니다.${luck ? "" : " 앞으로도 그렇다는 뜻은 아닙니다."}`), el("p", {}, `지금까지 ${S.tried.length}가지를 시험했습니다. 여러 번 시험할수록 우연히 좋아 보이는 것이 나옵니다.`));
    quick.replaceChildren(el("b", {}, `연수익 ${gain(b.all.gain)}, 하락 ${mdd(b.drop)}`), el("small", { style: { display: "block" } }, `${base.name} ${gain(a.all.gain)}, ${mdd(a.drop)}. ${luck ? "운일 수 있는 차이" : "과거의 차이"}`));
    const cell = s => el("td", {}, el("b", {}, move(s.gain * 100)), el("small", {}, "하락 " + mdd(s.drop))), line = (t, x, y) => el("tr", {}, el("td", { class: "l" }, t), x, y), plain = x => el("td", {}, el("b", {}, x));
    const cw = C.currentWeights(Q, rule), names = base.own ? Q.names : C.ASSETS, apply = () => { const before = { custom: structuredClone(S.custom), pick: S.pick }, rows = names.map((a, i) => ({ c: base.own ? Q.codes[i] : D.buy[a], w: Math.round(cw[i] * 100) })).filter(r => r.c && E[r.c] && r.w > 0), gap = base.own ? 0 : 100 - rows.reduce((x, r) => x + r.w, 0); if (gap && rows.length) rows.sort((a, b) => b.w - a.w)[0].w += gap; S.custom = rows; S.pick = "직접"; save(); location.hash = "#/"; toast("이 전략을 직접 설계에 넣었습니다. 주문은 내 연금에서 확인하세요", () => { S.custom = before.custom; S.pick = before.pick; }); },
      held = el("div", { class: "note" }, el("p", {}, el("b", {}, "지금 이 전략이 담는 것: "), names.map((a, i) => cw[i] > .001 ? `${a} ${Math.round(cw[i] * 100)}%` : null).filter(Boolean).join(" · ")), base.own && el("p", {}, el("small", { class: "dim" }, `후보군은 ${base.short} 종목입니다. 실제 자료 시작: ${Q.names.map((n, i) => Q.actualFrom[i] ? `${n} ${Q.actualFrom[i]}` : null).filter(Boolean).join(" · ")}. 그 전은 같은 종류의 긴 자료로 대신 계산했습니다.`)), el("div", { class: "btns gap" }, btn("이 전략 바로 넣기", apply, "main"), el("small", { class: "dim" }, base.own ? "이 종목 비중 그대로 직접 설계에 넣고, 내 연금 주문이 이 비중으로 바뀝니다. 남는 몫은 현금입니다. 되돌리기가 있습니다." : "자산마다 기본 ETF로 바꿔 직접 설계에 넣고, 내 연금 주문이 이 비중으로 바뀝니다. 되돌리기가 있습니다.")));
    table.replaceChildren(held, el("table", { class: "vs" }, el("thead", {}, el("tr", {}, el("th", {}), el("th", {}, base.name), el("th", {}, "시험하는 것"))), el("tbody", {}, [["최근 1년", "y1"], ["그 전 1년", "y2"], ["그 이전 연평균", "old"], ["전체 연평균", "all"]].map(([t, k]) => line(t, cell(a[k]), cell(b[k]))), line("최악의 1년", plain(mdd(nowC.worst)), plain(mdd(mine.worst))), line("해마다 사고판 금액", plain(`계좌의 ${nowC.turn.toFixed(1)}배`), plain(`계좌의 ${mine.turn.toFixed(1)}배`)))));
  };
  controls();
  assets().then(x => { P = x.P; const now = C.simulate(P, { plan: baseInfo().plan }); until.textContent = `${now.days[0]}부터 ${now.days.at(-1)}까지의 값입니다.${x.cut ? " 최근 자료를 받지 못해 여기까지만 계산했습니다." : ""}`; draw = show; draw(); }).catch(e => { verdict.hidden = true; plot.replaceChildren(el("p", { class: "note warn" }, e.message)); });
  return el("div", { class: "in page" }, el("h1", {}, "전략 실험실"), el("p", { class: "lead" }, "고르는 방법을 바꾸면 2001년부터의 결과를 바로 다시 계산합니다. 여기서 무엇을 골라도 내 연금의 규칙과 주문은 바뀌지 않습니다. 과거에 좋았던 규칙이 앞으로도 좋다는 보장은 없고, 여러 번 시험할수록 우연히 좋아 보이는 규칙이 나옵니다."), labTabs(""),
    el("section", { class: "sec two lab" }, el("div", {}, sets, el("div", { class: "set" }, el("small", {}, "위험자산 몫 ", share), slide, el("small", { class: "dim", style: { display: "block" } }, "실험실 계산은 100%까지 됩니다. 퇴직연금(DC·IRP) 주문 한도는 70%입니다.")), about, quick), el("div", {}, verdict, legend, plot, el("div", { class: "gap" }, table))),
    el("section", { class: "sec" }, el("h2", {}, "이 계산의 약점"), el("ul", { class: "lead" }, ["네 자산은 그동안 많이 올랐다는 것을 알고 고른 것입니다. 모든 전략의 성적이 실제보다 좋아 보입니다.", "그 전 1년은 국내 주식이 크게 오른 특별한 해였습니다. 전체 숫자도 이 해의 영향을 받습니다.", "ETF가 없던 때는 지수와 해외 자료로 이었고, 2009년 전 채권은 연 3.5%, 2012년 전 단기채는 연 3%로 놓았습니다.", "달 말 값으로 정하고 다음 거래일 수익부터 적용합니다. 실제로는 하루 이틀 늦고 가격도 조금 다릅니다.", "보수 연 0.3%와 거래액의 0.1%를 뺐습니다. 과거 값이며 투자 권유가 아닙니다."].map(t => el("li", {}, t))), el("p", { class: "gap" }, until)));
}

// ── 조합 찾기 ── S.find는 이 화면만 읽는다. "직접 설계로 가져가기"를 눌러야 S.custom과 S.pick이 바뀐다
const CARD = { gain: ["수익 먼저", "하락 조건 안에서 연수익이 큰 쪽"], ratio: ["균형", "연수익을 최대 하락으로 나눈 값이 큰 쪽"], drop: ["하락 작게", "최대 하락이 작은 쪽"] }, FREE = { drop: "견딜 수 있는 최대 하락을 더 크게", risk: "위험자산 몫 상한을 더 높게", max: "한 자산 최대 비중을 더 높게", ban: "넣지 않을 자산을 줄이기", must: "꼭 넣을 자산을 줄이기" };
/** 여기서만 직접 설계와 주문이 바뀐다 */
// ── 저장한 조합 ── 하나 = { name, at 저장한 날, from 어디서, first 처음 비중, parts 지금 비중 }. 고치면 바로 저장된다
/** 이름이 겹치면 뒤에 번호를 붙인다 */
// [카리나 2027-01-01] 저장한 조합 이름 수정: 저장할 때 이름 입력, 목록·상세에서 이름 수정 가능(사용자 지시 "조합저장 이름수정가능하게").
const freeName = (name, except) => { const used = Object.entries(S.saved).filter(([id]) => id !== except).map(([, o]) => o.name); let n = 1, t = name; while (used.includes(t)) t = `${name} ${++n}`; return t; };
function nameDialog(title, note, value, done) {
  const input = el("input", { id: "combo-name", type: "text", maxlength: 40, value, "aria-label": "조합 이름", style: { width: "100%" }, onkeydown: e => { if (e.key === "Enter") { e.preventDefault(); ok(); } } });
  const ok = () => { const name = input.value.trim(); if (!name) { input.focus(); return toast("이름을 적어 주세요"); } dialog.close(); done(name); };
  open(title, note, el("div", { class: "d-body" }, el("label", {}, el("small", {}, "이름"), input), el("div", { class: "btns gap" }, btn("저장", ok, "main"), btn("그대로 두기", () => dialog.close()))));
  requestAnimationFrame(() => { input.focus(); input.select(); });
}
const renameSaved = id => { const o = S.saved[id]; if (!o) return; nameDialog("조합 이름 수정", "바꾼 이름은 PC와 휴대폰 모두에 저장됩니다.", o.name, name => { const old = o.name, next = freeName(name, id); if (next === old) return; o.name = next; save(); render(); toast(`"${next}"(으)로 이름을 바꿨습니다`, () => { if (S.saved[id]) S.saved[id].name = old; }); }); };
function keepParts(parts, name, from) { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6).padEnd(4, "0"), copy = () => parts.map(r => ({ c: r.c, w: r.w })); S.saved[id] = { name: freeName(name), at: D.today, from, first: copy(), parts: copy() }; save(); return id; }
function keepBtn(parts, name, from, cls = "") {
  const box = el("span", { style: { display: "contents" } }), draw = () => { const had = Object.entries(S.saved).find(([, o]) => C.sameParts(o.parts, parts)); box.replaceChildren(had ? btn("저장함, 보기", () => { location.hash = "#/lab/saved/" + had[0]; }, cls) : btn(from === "직접 설계" ? "이 설계 저장" : "이 조합 저장", () => nameDialog("조합 저장", "이름을 고쳐서 저장할 수 있습니다. 나중에 저장한 조합에서 다시 바꿀 수도 있습니다.", freeName(name), chosen => { const id = keepParts(parts, chosen, from); draw(); toast(`"${S.saved[id].name}"(으)로 저장했습니다`, () => { delete S.saved[id]; }); }), cls)); };
  draw(); return box;
}
const dropSaved = id => open(`"${S.saved[id].name}"을(를) 지울까요?`, "이 브라우저에서 지워집니다. 지금 쓰는 직접 설계는 바뀌지 않습니다.", el("div", { class: "d-body btns" }, btn("지우기", () => { const old = S.saved[id]; delete S.saved[id]; save(); dialog.close(); if (route()[2]) location.hash = "#/lab/saved"; else render(); toast(`"${old.name}"을(를) 지웠습니다`, () => { S.saved[id] = old; }); }, "main"), btn("그대로 두기", () => dialog.close())));
function savedPage() {
  const id = route()[2], o = S.saved[id], goal = L => C.targets({ ...S, custom: L }, D, E, price, "직접"), L = Object.entries(S.saved).sort((a, b) => a[0] < b[0] ? 1 : -1), total = amount();
  const top = (...k) => el("div", { class: "in page" }, el("h1", {}, "저장한 조합"), labTabs("/saved"), ...k), note = o => `${day(o.at)}에 저장, ${o.from}${C.sameParts(o.first, o.parts) ? "" : ", 고침"}`;
  if (o) return top(el("section", { class: "sec" }, el("div", { class: "head" }, el("label", { style: { flex: "1 1 260px" } }, el("small", {}, "이름"), el("input", { id: "saved-name", type: "text", maxlength: 40, value: o.name, "aria-label": "조합 이름", onchange: e => { const next = freeName(e.target.value.trim() || o.name, id); if (next !== o.name) { o.name = next; save(); toast(`"${next}"(으)로 이름을 바꿨습니다`); } render(); }, onkeydown: e => { if (e.key === "Enter") e.target.blur(); } })), el("div", { class: "btns" }, btn("직접 설계로 가져가기", () => take(o.parts.map(r => ({ ...r }))), "main"), btn("복사본 만들기", () => { location.hash = "#/lab/saved/" + keepParts(o.parts, o.name, o.from); toast("복사본입니다. 고쳐도 원래 것은 그대로입니다"); }), btn(S.labBase === id ? "실험실 기준임" : "실험실 기준으로 쓰기", () => { S.labBase = id; save(); location.hash = "#/lab"; }), btn("지우기", () => dropSaved(id)))),
      el("p", {}, el("small", {}, `${note(o)}. 고치면 바로 저장되고, 직접 설계로 가져가기 전에는 주문이 바뀌지 않습니다.`)), !C.sameParts(o.first, o.parts) && btn("처음 저장한 비중으로", () => { const old = o.parts; o.parts = o.first.map(r => ({ ...r })); save(); render(); toast("처음 비중으로 되돌렸습니다", () => { if (S.saved[id]) S.saved[id].parts = old; }); }, "small")),
    el("section", { class: "sec two" }, editor(o.parts, L => { if (S.saved[id]) S.saved[id].parts = L; }, false), summary(goal(o.parts), true)), splitBox(goal(o.parts)), el("p", {}, link("저장한 조합 모두 보기", "#/lab/saved")));
  if (!L.length) return top(el("div", { class: "note gap" }, el("h3", {}, "아직 저장한 조합이 없습니다"), el("p", {}, "조합 찾기의 결과나 포트 설계의 직접 설계에서 저장을 누르면 여기에 모입니다. 이 브라우저에 남고, 직접 지우기 전에는 없어지지 않습니다.")));
  return top(el("p", { class: "lead" }, "이름과 비중을 고칠 수 있습니다. 직접 지우기 전에는 없어지지 않습니다."), amountBox(), el("section", { class: "sec" }, el("div", { class: "cards" }, L.map(([id, o]) => {
    const body = el("tbody"), from = el("small", {}, "지난 흐름을 계산하는 중입니다"), T = goal(o.parts);
    track(T).then(({ stats: s }) => { body.replaceChildren(...[["최근 1년", s.y1], ["그 전 1년", s.y2], ["더 이전 연평균", s.old], ["전체 연평균", s.all]].map(([t, x]) => el("tr", {}, el("td", { class: "l" }, t), el("td", {}, x ? [el("b", {}, move(x.gain * 100)), el("small", {}, "하락 " + mdd(x.drop))] : "–")))); from.textContent = `${s.from}부터 지금 비중을 분기마다 되돌리며 들고 있었다면. 과거 계산이며 투자 권유가 아닙니다.`; }).catch(e => { from.textContent = e.message; });
    return el("section", {}, el("h2", {}, o.name), el("small", {}, note(o)), el("div", { class: "stack", "aria-hidden": "true" }, T.map(t => el("i", { style: { flex: t.w, background: COLOR[t.cls] } }))),
      el("div", { class: "parts" }, T.map(t => [el("b", {}, Math.round(t.w * 1000) / 10 + "%"), t.code ? el("a", { href: "#/etf/" + t.code }, t.name) : el("span", {}, t.name), el("span", {}, C.won(total * t.w))])), el("div", { class: "scroll gap" }, el("table", {}, body)), from,
      el("div", { class: "btns gap" }, btn("이름 수정", () => renameSaved(id)), btn("고치기", () => { location.hash = "#/lab/saved/" + id; }), btn("직접 설계로 가져가기", () => take(o.parts.map(r => ({ ...r })))), btn("지우기", () => dropSaved(id)))); }))));
}
function take(rows) { const old = [S.custom, S.pick]; S.custom = rows; S.pick = "직접"; save(); location.hash = "#/plan"; toast("직접 설계로 가져왔습니다. 주문도 이 비중으로 바뀝니다", () => { [S.custom, S.pick] = old; }); }
let gridCache = null;
// [카리나 2027-01-01] 최근 1년(2025~) 기간 추가, 기준 포트 영역 레이아웃 정리(설명문 전체 폭). 백테스트 최적 조합 찾기: 기준 포트 종목 비중을 5% 단위로 탐색, 앞 70%로 고르고 뒤 30%로 확인한다(과최적화 경고 포함).
function bestPage() {
  if (!S.best || ![2001,2015,2020,2021,2023,2025].includes(S.best.from)) S.best = { from: 2023, risk: 100, max: 60, drop: -50 };
  const out = el("div", { "aria-live": "polite" }, el("p", { class: "dim" }, "과거 자료를 불러오는 중입니다")), marks = [];
  let P, draw = () => {};
  const set = o => { Object.assign(S.best, o); save(); marks.forEach(([b, on]) => b.setAttribute("aria-pressed", String(on()))); draw(); };
  const group = (name, list) => el("div", { class: "set" }, el("small", {}, name), el("div", { class: "btns", role: "group", "aria-label": name }, list.map(([t, on, go]) => { const b = btn(t, () => set(go()), "small"); marks.push([b, on]); return b; })));
  const one = (name, key, L, show) => group(name, L.map(v => [show(v), () => S.best[key] === v, () => ({ [key]: v })]));
  const show = async () => {
    const base = baseInfo();
    out.replaceChildren(el("p", { class: "dim" }, "조합을 모두 계산하는 중입니다…"));
    await new Promise(r => setTimeout(r, 30));
    const Q = base.own ? await ownPanel(P, base) : P;
    const names = base.own ? Q.names : C.ASSETS, codes = base.own ? Q.codes : C.ASSETS.map(a => D.buy[a]);
    const risky = base.own ? Q.names.map((_, i) => Q.pick.includes(i)) : C.ASSETS.map((_, i) => i < 4);
    const R = C.optimize(Q, { from: `${S.best.from}-01-01`, risk: S.best.risk, max: S.best.max, drop: S.best.drop, risky });
    if (!Array.isArray(S.tried)) S.tried = [];
    const tid = "best/" + [base.short, S.best.from, S.best.risk, S.best.max, S.best.drop].join("/");
    if (!S.tried.includes(tid)) { S.tried.push(tid); save(); }
    if (!R.picks.length) { out.replaceChildren(el("div", { class: "note warn" }, el("h3", {}, "조건에 맞는 조합이 없습니다"), el("p", {}, "최대 하락 제한이나 한 종목 최대 비중을 풀어 보세요."))); return; }
    const basePath = base.own ? C.simulate(Q, { planWeights: Q.baseWeights }) : C.simulate(P, { plan: base.plan });
    const cell = x => el("td", {}, el("b", {}, move(x.gain * 100)), el("small", {}, "하락 " + mdd(x.drop)));
    const spans = path => [C.span(path, R.fromDay, R.splitDay), C.span(path, R.splitDay, R.toDay), C.span(path, R.fromDay, R.toDay)];
    const mine = spans(basePath), p = x => C.pct(x * 100).replace("%", "%p");
    out.replaceChildren(
      el("p", { class: "note warn" }, el("b", {}, "과최적화 경고: "), `${base.short} 종목 ${names.length}개 비중을 5% 단위로 ${num(R.tested)}개 조합을 시험했습니다. 앞 기간(${R.fromDay}~${R.splitDay})으로만 골랐고 뒤 기간(${R.splitDay}~${R.toDay})은 확인용입니다. 많이 시험할수록 우연히 좋아 보이는 조합이 나오며, 지금까지 실험실에서 ${S.tried.length}가지를 시험했습니다.` + (base.own ? " 상장 전 기간은 같은 종류의 긴 자료로 대신 계산했습니다. 실제 종목 흐름과는 다를 수 있습니다." : "")),
      el("div", { class: "cards gap" }, R.picks.map(r => {
        const path = C.simulate(Q, { planWeights: r.w }), s = spans(path), g = C.gap(path, basePath);
        const rows = names.map((nm, i) => ({ nm, c: codes[i], w: Math.round(r.w[i] * 100) })).filter(x => x.w > 0);
        return el("section", {}, el("h2", {}, CARD[r.kind][0] + " (최적 조합)"), el("small", {}, CARD[r.kind][1] + ". 상위 50개 평균에 가장 가까운 조합입니다."),
          el("div", { class: "parts gap" }, rows.map(x => [el("b", {}, x.w + "%"), el("span", {}, x.nm), el("span", {}, C.won(amount() * x.w / 100))])),
          el("table", { class: "vs gap" }, el("thead", {}, el("tr", {}, ["", base.name, "이 조합"].map(t => el("th", {}, t)))), el("tbody", {}, ["앞 기간(고른 기간)", "뒤 기간(확인용)", "전체"].map((t, i) => el("tr", {}, el("td", { class: "l" }, t), cell(mine[i]), cell(s[i]))))),
          el("p", { class: "gap" }, `기준과의 연수익 차이 ${p(g.mid)}, 90% 범위 ${p(g.low)}에서 ${p(g.high)}. ${g.low <= 0 && g.high >= 0 ? "운일 수 있는 차이입니다." : "과거의 차이이며 앞으로도 그렇다는 뜻은 아닙니다."}`),
          s[1].gain < mine[1].gain && el("p", { class: "note warn gap" }, "확인용 뒤 기간에는 기준보다 못했습니다. 과최적화일 수 있습니다."),
          el("div", { class: "btns gap" }, btn("직접 설계로 가져가기", () => take(rows.filter(x => x.c && E[x.c]).map(x => ({ c: x.c, w: x.w })))), keepBtn(rows.filter(x => x.c && E[x.c]).map(x => ({ c: x.c, w: x.w })), CARD[r.kind][0] + " 최적 조합", "최적 조합 찾기")));
      })));
  };
  const page = el("div", { class: "in page" }, el("h1", {}, "최적 조합 찾기 (백테스트)"), el("p", { class: "lead" }, "기준 포트 종목들의 비중 조합을 과거 자료로 모두 시험해 최적 조합을 찾습니다. 앞 기간으로 고르고 뒤 기간으로 확인합니다. 과거 계산이며 투자 권유가 아닙니다."), labTabs("/best"),
    el("div", { class: "sets" }, el("div", { style: { gridColumn: "1/-1" } }, baseRow(() => render())), one("계산 기간", "from", [2001, 2015, 2020, 2021, 2023, 2025], v => v === 2001 ? "전체(2001~)" : v === 2021 ? "최근 5년" : v === 2023 ? "최근 3년" : v === 2025 ? "최근 1년" : v + "부터"),
      one("위험자산 몫 상한", "risk", [70, 100], v => v + "%"), one("한 종목 최대 비중", "max", [10, 20, 30, 40, 50, 60, 80, 100], v => v === 100 ? "제한 없음" : v + "%"), // [카리나 2027-01-01] 한 종목 최대 비중 범위 확장 40/60/제한없음 -> 10~100 세분화
      one("앞 기간 최대 하락 제한", "drop", [-20, -35, -50], v => v + "%")),
    el("section", { class: "sec" }, out),
    el("section", { class: "sec" }, el("h2", {}, "이 계산의 약점"), el("ul", { class: "lead" }, ["조합을 수만 개 시험하면 우연히 좋아 보이는 조합이 반드시 나옵니다. 뒤 기간 성적이 앞 기간보다 크게 나쁘면 과최적화로 보세요.", "상장 전 기간은 같은 종류의 긴 자료로 대신 계산했습니다. 실제 종목 흐름과는 다를 수 있습니다.", "보수 연 0.3%를 뺐고 분기마다 비중을 되돌린 것으로 계산합니다. 과거 값이며 투자 권유가 아닙니다."].map(t => el("li", {}, t)))));
  marks.forEach(([b, on]) => b.setAttribute("aria-pressed", String(on())));
  assets().then(x => { P = x.P; draw = () => show().catch(e => out.replaceChildren(el("p", { class: "note warn" }, e.message))); draw(); }).catch(e => out.replaceChildren(el("p", { class: "note warn" }, e.message)));
  return page;
}

function finder() {
  const base = { drop: -20, risk: 70, max: 40, must: [], ban: [] }, DROP = [-10, -15, -20, -25, -35], RISK = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].filter(x => x <= cap()), MAX = [20, 30, 40, 50, 100], names = L => Array.isArray(L) && L.every(a => C.ASSETS.includes(a)), f = S.find;
  if (!(f && DROP.includes(f.drop) && RISK.includes(f.risk) && MAX.includes(f.max) && names(f.must) && names(f.ban))) S.find = base;
  const out = el("div", { "aria-live": "polite" }, el("p", { class: "dim" }, "과거 자료를 불러오는 중입니다")), marks = [];
  let P, draw = () => {};
  const set = o => { Object.assign(S.find, o); save(); mark(); draw(); }, mark = () => marks.forEach(([b, on]) => b.setAttribute("aria-pressed", String(on())));
  const group = (name, list) => el("div", { class: "set" }, el("small", {}, name), el("div", { class: "btns", role: "group", "aria-label": name }, list.map(([t, on, go]) => { const b = btn(t, () => set(go()), "small"); marks.push([b, on]); return b; })));
  const one = (name, key, L, show) => group(name, L.map(v => [show(v), () => S.find[key] === v, () => ({ [key]: v })])), many = (name, key, other) => group(name, C.ASSETS.map(a => [a, () => S.find[key].includes(a), () => S.find[key].includes(a) ? { [key]: S.find[key].filter(x => x !== a) } : { [key]: [...S.find[key], a], [other]: S.find[other].filter(x => x !== a) }]));
  const show = () => {
    const G = gridCache ||= C.grid(P), L = C.find(P, G, S.find), total = amount(), pick = C.choice(S, D, E, price), n = monthsLeft(), end = D.pension.slice(0, 4), p = x => C.pct(x * 100).replace("%", "%p");
    if (!L.length) { const free = C.loosen(P, G, S.find, cap()); out.replaceChildren(el("div", { class: "note" }, el("h3", {}, "조건에 맞는 조합이 없습니다"), el("p", {}, free.length ? "다음 가운데 하나만 풀어도 나옵니다." : "한 가지만 풀어서는 나오지 않습니다. 최대 하락과 한 자산 최대 비중을 함께 풀어 보세요."), el("ul", {}, free.map(k => el("li", {}, FREE[k]))))); return; }
    const base = baseInfo(), now = C.simulate(P, { plan: base.plan });
    const cell = s => el("td", {}, el("b", {}, move(s.gain * 100)), el("small", {}, "하락 " + mdd(s.drop))), spans = x => { const s = C.stats(x.days, x.value); return [C.span(x, C.START, C.SPLIT), s.y2, s.y1, s.all]; }, mine = spans(now);
    out.replaceChildren(el("div", { class: "cards" }, L.map(r => {
      const s = spans(r.path), g = C.gap(r.path, now), fan = C.fan({ x: C.monthly(r.path) }, Array(n).fill("x")), last = fan.bands.at(-1), W = C.ASSETS.filter(a => r.plan[a]), worse = Math.min(s[1].drop, s[2].drop) < S.find.drop / 100, same = L.find(x => x !== r && JSON.stringify(x.plan) === JSON.stringify(r.plan));
      return el("section", {}, el("h2", {}, CARD[r.kind][0]), el("small", {}, CARD[r.kind][1] + (same ? `. ${CARD[same.kind][0]}와 같은 조합입니다` : "")), el("div", { class: "stack", "aria-hidden": "true" }, W.map(a => el("i", { style: { flex: r.plan[a], background: COLOR[a] } }))),
        el("div", { class: "parts" }, W.map(a => [el("b", {}, r.plan[a] + "%"), el("span", {}, a, el("small", {}, E[pick(a)[0]].이름)), el("span", {}, C.won(total * r.plan[a] / 100))])),
        el("table", { class: "vs gap" }, el("thead", {}, el("tr", {}, ["", base.name, "이 조합"].map(t => el("th", {}, t)))), el("tbody", {}, ["고를 때 쓴 기간", "그 전 1년", "최근 1년", "전체"].map((t, i) => el("tr", {}, el("td", { class: "l" }, t), cell(mine[i]), cell(s[i]))))),
        worse && el("p", { class: "note warn gap" }, `고를 때 쓰지 않은 기간에는 정한 하락(${S.find.drop}%)보다 더 빠졌습니다.`),
        el("p", { class: "gap" }, `기준과의 연수익 차이 ${p(g.mid)}, 90% 범위 ${p(g.low)}에서 ${p(g.high)}. ${g.low <= 0 && g.high >= 0 ? "운일 수 있는 차이입니다." : "과거의 차이이며 앞으로도 그렇다는 뜻은 아닙니다."}`),
        el("dl", { class: "kv gap" }, [["나쁜 경우", 0], ["가운데", 2], ["좋은 경우", 4]].map(([t, i]) => [el("dt", {}, `${end}년 말 ${t}`), el("dd", {}, C.eok(last[i] * total))])),
        el("div", { class: "btns gap" }, btn("직접 설계로 가져가기", () => take(W.map(a => ({ c: pick(a)[0], w: r.plan[a] })))), keepBtn(W.map(a => ({ c: pick(a)[0], w: r.plan[a] })), CARD[r.kind][0] + " (지수)", "지수로만")));
    })), el("p", { class: "gap" }, el("small", {}, `금액은 ${S.manual ? "적은 금액" : held() ? "지금 가진 금액" : "예시 금액"} ${C.won(total)} 기준입니다. ETF는 직접 고른 것, 가진 것, 기본값 순서로 정했습니다. ${end}년 말 금액은 2001년 이후 ${(n / 12).toFixed(0)}년 구간들에 같은 조합을 대 본 것이고, 나쁜 경우와 좋은 경우는 100번 중 5번꼴입니다. 겹치지 않는 구간은 세 개 안팎뿐입니다.`)));
  };
  mark(); const page = el("div", { class: "in page" }, el("h1", {}, "조합 찾기: 지수로만"), el("p", { class: "lead" }, "여섯 자산을 5% 단위로 나눈 조합을 모두 계산해 조건에 맞는 조합을 보여 줍니다. 과거 계산으로 찾은 예시이며 투자 권유가 아닙니다."), labTabs("/index"), el("div", { class: "gap" }, amountBox()),
    el("div", { class: "sets" }, baseRow(() => render()), one("견딜 수 있는 최대 하락", "drop", DROP, v => v + "%"), one("위험자산 몫 상한", "risk", RISK, v => v + "%"), one("한 자산 최대 비중", "max", MAX, v => v === 100 ? "제한 없음" : v + "%"), many("꼭 넣을 자산(5% 이상)", "must", "ban"), many("넣지 않을 자산", "ban", "must")),
    el("section", { class: "sec" }, el("div", { class: "head" }, el("div", {}, el("h2", {}, "조건에 맞는 조합"), el("p", {}, "2024년 12월 24일까지의 자료로만 골랐습니다. 그 뒤 두 기간은 고를 때 쓰지 않은 확인용입니다."))), out),
    el("section", { class: "sec" }, el("h2", {}, "이 계산의 약점"), el("ul", { class: "lead" }, ["정한 최대 하락은 과거에 지켜진 값입니다. 앞으로는 더 빠질 수 있습니다.", "과거에 많이 오른 자산에 무게가 실립니다. 앞으로도 그 자산이 오른다는 보장은 없습니다.", "1등 하나는 우연에 약해 상위 50개의 평균에 가까운 조합을 씁니다. 그래도 조건을 여러 번 바꿀수록 우연히 좋아 보이는 것이 나옵니다.", "균형과 하락 작게는 채권과 단기채가 많아 서로 비슷하게 나오기 쉽습니다.", "2009년 전 채권은 연 3.5%, 2012년 전 단기채는 연 3%로 놓아, 그때의 흔들림이 빠져 있습니다."].map(t => el("li", {}, t)))));
  assets().then(x => { P = x.P; draw = show; draw(); }).catch(e => out.replaceChildren(el("p", { class: "note warn" }, e.message)));
  return page;
}

// ── 조합 찾기: 개별 ETF까지 ── 계산은 worker.js가 따로 한다. S.pool은 이 화면만 읽는다
const KINDS = ["커버드콜", "TDF", "채권혼합", "단기채·파킹", "채권", "금·원자재", "리츠·인프라", "반도체", "AI·기술", "배당", "미국 대표지수", "국내 대표지수", "미국 밖 해외", "그 밖의 국내", "그 밖의 해외"];
const kindOf = e => KINDS.find(k => THEMES.find(t => t[0] === k)?.[1](e)) || (/채권|금리/.test(e.분류) ? "채권" : e.분류 === "해외주식" ? "그 밖의 해외" : "그 밖의 국내");
let engineWait = null;
/** 주별 흐름을 일꾼에게 넘기고, 계산을 시키는 함수를 돌려준다 */
const engine = tell => engineWait ||= (async () => {
  const again = "과거 자료를 열지 못했습니다. 새로고침해 주세요."; let flows, state;
  for (;;) {
    [flows, state] = await Promise.all([get("/api/flows"), get("/api/progress")]).catch(() => { throw Error(again); }); const n = Object.keys(flows.etf).length;
    if (state.state !== "받는 중" || n > state.total * .9) { if (!n) throw Error("ETF 흐름을 아직 받지 못했습니다. 새로고침해 주세요."); break; }
    tell(`ETF 흐름을 받는 중입니다. ${num(state.total)}개 중 ${num(state.done)}개 받음`); await new Promise(r => setTimeout(r, 3000));
  }
  const { P } = await assets(), info = Object.fromEntries(D.etf.filter(canBuy).map(e => [e.코드, { kind: kindOf(e), risky: e.DC한도 !== "100%", bond: ["채권", "단기채"].includes(e.묶음), cost: +e.실부담, size: +e.순자산억, index: e.지수, month: e.월분배 === "Y" }]));
  const rule = k => { const { days, value } = C.simulate(P, { plan: D.plans[k] }); return { days, value }; }, w = new Worker("./worker.js", { type: "module" }), wait = new Map(); let id = 0;
  w.onmessage = ({ data }) => { const [ok, no] = wait.get(data.id); wait.delete(data.id); data.error ? no(Error(data.error)) : ok(data.value); }; w.onerror = () => { for (const [, no] of wait.values()) no(Error("계산하지 못했습니다")); wait.clear(); };
  const call = (job, ...args) => new Promise((ok, no) => { wait.set(++id, [ok, no]); w.postMessage({ id, job, args }); }), out = Object.entries(flows.out);
  await call("load", flows, info, rule("매운맛"), rule("순한맛"));
  return { call, rule, got: Object.keys(flows.etf).length, day: flows.day, half: state.state === "멈춤", out: Object.entries(Object.groupBy ? Object.groupBy(out, x => x[1]) : out.reduce((o, x) => ((o[x[1]] ||= []).push(x), o), {})).map(([k, v]) => `${k} ${v.length}개`) };
})().catch(e => { engineWait = null; throw e; });

const DECK = { gain: ["수익 먼저", d => `하락 ${d} 안에서 기대 수익이 큰 쪽`], even: ["균형", d => `매운맛과 순한맛의 중간쯤인 하락 ${d} 안에서`], calm: ["하락 작게", d => `순한맛만큼인 하락 ${d} 안에서`] };
function poolPage() {
  const PICK = { drop: [-10, -15, -20, -25, -35], risk: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].filter(x => x <= cap()), n: [4, 5, 6, 7, 8], max: [10, 15, 20, 30], age: [3, 5, 10], size: [100, 500, 1000, 5000] }, base = { off: [], month: false, age: 5, size: 500, n: 6, max: 20, risk: 70, drop: -20, strat: "none" }, s0 = S.pool;
  if (!(s0 && Object.entries(PICK).every(([k, L]) => L.includes(s0[k])) && typeof s0.month === "boolean" && ["none", "momentum", "inverse", "lowvol", "breakout", "average", "seasonal", "calm"].includes(s0.strat || "none") && Array.isArray(s0.off) && s0.off.every(k => KINDS.includes(k)))) S.pool = base;
  const note = t => el("p", { class: "dim" }, t), out = el("div", {}, note("ETF 흐름을 불러오는 중입니다")), count = el("p", { "aria-live": "polite" }), proofBox = el("div", { class: "gap" }), adds = el("div", {}, note("위의 계산이 끝나면 보여 줍니다")), bestBox = el("div", {}, note("위의 계산이 끝나면 보여 줍니다")), marks = [], p = x => C.pct(x * 100).replace("%", "%p"); let X = null, turn = 0, trusting = 0;
  const stratBoxes = [];
  const fillStrat = () => { const strat = S.pool.strat || "none"; for (const { c, box, rows } of stratBoxes) { if (strat === "none" || !X) { box.hidden = true; rows?.(null, null); continue; } box.hidden = false; box.replaceChildren("전략 적용 결과를 계산하는 중입니다"); X.call("rotate", c.parts, strat).then(r => { if ((S.pool.strat || "none") !== strat) return; rows?.(undefined, r); box.replaceChildren(el("b", {}, "전략 적용 시: "), r ? `전체 연 ${C.pct(r.all.gain * 100)} · 하락 ${mdd(r.all.drop)} / 고른 뒤 2년 연 ${C.pct(r.after.gain * 100)} · 하락 ${mdd(r.after.drop)} / 최근 1년 ${C.pct(r.y1.gain * 100)}` : "자료가 짧아 계산할 수 없습니다", r && el("small", { style: { display: "block" } }, `지금 담는 것: ${r.now.map(x => `${E[x.code].이름} ${x.w}%`).join(" · ")} (안전자산 몫 고정, 위험자산 몫 안에서 분기마다 교체, ${r.from}부터)`)); }).catch(() => box.replaceChildren("전략 적용 결과를 계산하지 못했습니다")); } };
  const mark = () => marks.forEach(([b, on]) => b.setAttribute("aria-pressed", String(on()))), set = o => { const onlyStrat = Object.keys(o).length === 1 && "strat" in o; S.pool = { ...S.pool, ...o }; save(); mark(); if (onlyStrat) fillStrat(); else draw(); };
  const group = (name, list, wide) => el("div", { class: "set", style: wide ? { gridColumn: "1/-1" } : {} }, el("small", {}, name), el("div", { class: "btns", role: "group", "aria-label": name }, list.map(([t, on, go]) => { const b = btn(t, () => set(go()), "small"); if (on) marks.push([b, on]); return b; })));
  const one = (name, key, show) => group(name, PICK[key].map(v => [show(v), () => S.pool[key] === v, () => ({ [key]: v })]));
  const cell = s => el("td", {}, s ? [el("b", {}, move(s.gain * 100)), el("small", {}, "하락 " + mdd(s.drop))] : "–");
  // [카리나 2027-01-01] 백테스트 검증 버튼을 눈에 띄게: 이름에 백테스트 명시 + 설명 추가
  const trust = el("div", { class: "note", style: { padding: "20px 22px", border: "2px solid var(--ink)", borderRadius: "14px" } },
    el("h3", { style: { fontSize: "19px", marginBottom: "8px" } }, "백테스트 검증 — 이 방법이 믿을 만한가"),
    el("p", { style: { marginBottom: "14px", lineHeight: "1.55" } }, "과거로 돌아가 해마다 그때까지의 자료만으로 같은 방법으로 조합을 고르고, 다음 1년 성적을 무작위 조합과 견줍니다. 우연히 좋아 보이는 조합인지, 방법 자체가 무작위보다 나은지 확인하는 백테스트입니다."),
    btn("백테스트로 검증하기", () => check(), "main"));

  /** 조금씩 나눠 하는 계산을 끝까지 부른다. 설정이 바뀌면 그만둔다 */
  async function slow(slot, still, ...job) { let r = await X.call(...job); while (!r && still()) r = await X.call("more", slot); return still() ? r : null; }
  async function draw() {
    if (!X) return; const me = ++turn, o = S.pool; proofBox.replaceChildren(); trusting++; stratBoxes.length = 0;
    try {
      const r = await X.call("find", o); if (me !== turn) return; let later = () => {};
      count.textContent = `살 수 있는 ETF ${num(X.got)}개 가운데 조건에 맞는 것이 ${r.passed}개, 같은 지수이거나 거의 똑같이 움직이는 것을 하나로 묶으면 ${r.left}개입니다.`;
      if (!r.cards.length) out.replaceChildren(el("div", { class: "note" }, el("h3", {}, "조건에 맞는 조합이 없습니다"), el("p", {}, r.left < o.n ? "후보가 모자랍니다. 종류를 더 켜거나 규모와 상장 기간을 낮춰 보세요." : r.safe * 40 < 100 - o.risk ? "위험자산이 아닌 후보가 모자랍니다. 채권이나 단기채를 켜 보세요." : "최대 하락을 더 크게 하거나 채권과 단기채를 켜 보세요.")));
      else { const slots = {}; out.replaceChildren(r.cards.length < 3 ? el("p", { class: "note", style: { marginBottom: "24px" } }, "하락이 더 작은 조합은 이 조건으로 찾지 못했습니다.") : "", el("div", { class: "cards" }, r.cards.map(c => card(c, slots, o)))); later = async () => { const L = await slow("slow", () => me === turn, "luck"); if (L) for (const k in L) slots[k]?.(L[k]); }; }
      fillStrat(); await best(me, o); if (me !== turn) return; await ten(me, o); if (me === turn) await later();
    } catch (e) { if (me === turn) out.replaceChildren(el("p", { class: "note warn" }, e.message)); }
  }
  // [카리나 2027-01-01] 백테스트 최적 조합 추천: 앞 기간 실제 수익만으로 고르고 뒤 기간으로 확인한다(과최적화 경고 포함)
  async function best(me, o) {
    try {
      const r = await X.call("optimizePool", o); if (me !== turn) return;
      if (!Array.isArray(S.tried)) S.tried = [];
      const tid = "poolbest/" + [o.drop, o.risk, o.n, o.max, o.age, o.size, o.month, o.off.join(",")].join("/");
      if (!S.tried.includes(tid)) { S.tried.push(tid); save(); }
      if (!r.cards.length) { bestBox.replaceChildren(el("p", { class: "note" }, "이 조건으로는 백테스트 최적 조합을 찾지 못했습니다. 최대 하락을 더 크게 하거나 종류를 더 켜 보세요.")); return; }
      const total = amount();
      bestBox.replaceChildren(
        el("p", { class: "note warn" }, el("b", {}, "과최적화 경고: "), `조건에 맞는 ETF ${r.left}개 가운데서 앞 기간(${r.fromDay}~${r.splitDay}) 실제 수익만으로 조합을 ${num(r.tested)}번 시험해 골랐습니다. 뒤 기간(${r.splitDay}~${r.toDay})은 고를 때 쓰지 않은 확인용입니다. 기대 수익을 종류 평균으로 당기지 않은 순수 백테스트라 위 조합보다 과최적화에 약합니다. 지금까지 실험실에서 ${S.tried.length}가지를 시험했습니다.`),
        el("div", { class: "cards gap" }, r.cards.map(c => {
          const limit = "-" + (c.limit * 100).toFixed(0) + "%", sec = el("section");
          sec.append(el("h2", {}, DECK[c.kind][0] + " (백테스트 최적)"), el("small", {}, DECK[c.kind][1](limit) + ". 앞 기간 수익이 가장 컸던 쪽입니다."),
            el("div", { class: "stack", "aria-hidden": "true" }, c.parts.map(x => el("i", { style: { flex: x.w, background: COLOR[E[x.code].묶음] } }))),
            el("div", { class: "parts" }, c.parts.map(x => { const e = E[x.code]; return [el("b", {}, x.w + "%"), el("span", {}, el("a", { href: "#/etf/" + x.code }, e.이름), el("small", {}, `${kindOf(e)} · ${e.DC한도 === "100%" ? "안전자산" : "위험자산"}${e.한도근거 === "운용사 공식" ? "" : "(추정)"}${x.same > 1 ? ` · 비슷한 ${x.same}개 중 비용과 규모로 고름` : ""}`)), el("span", {}, C.won(total * x.w / 100))]; })),
            el("div", { class: "scroll gap" }, el("table", { class: "vs" }, el("thead", {}, el("tr", {}, ["", "매운맛", "이 조합"].map(t => el("th", {}, t)))), el("tbody", {}, [["앞 기간(고른 기간)", "front"], ["뒤 기간(확인용)", "back"], ["전체", "all"]].map(([t, k]) => el("tr", {}, el("td", { class: "l" }, t), cell(c.hot[k]), cell(c[k])))))));
          if (c.back.gain < c.hot.back.gain) sec.append(el("p", { class: "note warn gap" }, "확인용 뒤 기간에는 매운맛보다 못했습니다. 과최적화일 수 있습니다."));
          if (c.back.drop < -c.limit) sec.append(el("p", { class: "note warn gap" }, `확인용 뒤 기간에는 정한 하락(${limit})보다 더 빠졌습니다.`));
          sec.append(el("div", { class: "btns gap" }, btn("직접 설계로 가져가기", () => take(c.parts.map(x => ({ c: x.code, w: x.w })))), keepBtn(c.parts.map(x => ({ c: x.code, w: x.w })), DECK[c.kind][0] + " 백테스트 최적", "조합 찾기")));
          return sec;
        })));
    } catch (e) { if (me === turn) bestBox.replaceChildren(el("p", { class: "note warn" }, e.message)); }
  }
  function card(c, slots, o) {
    const total = amount(), body = el("tbody"), rank = el("p", { class: "gap" }, "무작위 조합과 견주는 중입니다"), limit = "-" + (c.limit * 100).toFixed(0) + "%";
    let luckL = null, stratR = null;
    const rows = (L, R) => { if (L !== undefined) luckL = L; if (R !== undefined) stratR = R; body.replaceChildren(...[["고를 때 쓴 기간", "used"], ["그 전 1년", "y2"], ["최근 1년", "y1"], ["전체", "all"]].map(([t, k]) => el("tr", {}, el("td", { class: "l" }, t), cell(c.hot[k]), cell(luckL?.[k]), cell(stratR ? stratR[k] : c[k])))); }; rows();
    slots[c.kind] = L => { rows(L); rank.textContent = L.n < 20 ? "같은 조건의 무작위 조합이 거의 모이지 않아 견주지 못했습니다." : `고른 뒤 2년의 연수익은 ${C.pct(c.after.gain * 100)}이고, 같은 조건의 무작위 ${L.n}개와 함께 줄 세우면 ${L.n + 1}개 가운데 ${L.rank}등입니다(가운데 값 ${C.pct(L.after.gain * 100)}).${L.rank > L.n / 2 ? " 무작위보다 못했습니다." : L.rank > L.n / 20 ? " 운으로도 나올 수 있는 순위입니다." : ""}`; };
    return el("section", {}, el("h2", {}, DECK[c.kind][0]), el("small", {}, DECK[c.kind][1](limit)), el("div", { class: "stack", "aria-hidden": "true" }, c.parts.map(x => el("i", { style: { flex: x.w, background: COLOR[E[x.code].묶음] } }))),
      el("div", { class: "parts" }, c.parts.map(x => { const e = E[x.code]; return [el("b", {}, x.w + "%"), el("span", {}, el("a", { href: "#/etf/" + x.code }, e.이름), el("small", {}, `${kindOf(e)} · ${e.DC한도 === "100%" ? "안전자산" : "위험자산"}${e.한도근거 === "운용사 공식" ? "" : "(추정)"}${x.same > 1 ? ` · 비슷한 ${x.same}개 중 비용과 규모로 고름` : ""}`), el("small", {}, x.why)), el("span", {}, C.won(total * x.w / 100))]; })),
      (() => { const box = el("p", { class: "note gap" }); stratBoxes.push({ c, box, rows }); return box; })(),
      el("div", { class: "scroll gap" }, el("table", { class: "vs four" }, el("thead", {}, el("tr", {}, ["", "매운맛", "무작위", o.strat && o.strat !== "none" ? "이 조합(전략 적용)" : "이 조합"].map(t => el("th", {}, t)))), body)), el("small", {}, `고를 때 쓴 기간은 여섯 가운데 가장 늦게 상장한 것에 맞춰 ${c.from}부터입니다.`.replace("여섯", `${c.parts.length}개`)), rank,
      c.after.drop < -c.limit && el("p", { class: "note warn gap" }, `고를 때 쓰지 않은 2년에는 정한 하락(${limit})보다 더 빠졌습니다.`), el("div", { class: "btns gap" }, btn("직접 설계로 가져가기", () => take(c.parts.map(x => ({ c: x.code, w: x.w })))), keepBtn(c.parts.map(x => ({ c: x.code, w: x.w })), DECK[c.kind][0], "조합 찾기")));
  }
  async function check() {
    if (!X) return; const me = ++trusting, o = S.pool, rows = [], now = +D.today.slice(0, 4);
    for (let y = 2018; y < now; y++) { proofBox.replaceChildren(note(`${y}년 말로 돌아가 골라 보는 중입니다`)); const r = await slow("test", () => me === trusting, "trust", o, y).catch(() => null); if (me !== trusting) return; if (r) rows.push(r); }
    const kinds = Object.keys(DECK), sums = kinds.map(k => { const L = rows.map(r => r.cards[k]).filter(Boolean), won = L.filter(c => c.gain > c.luck).length, avg = L.reduce((s, c) => s + c.gain - c.luck, 0) / L.length; return { k, n: L.length, won, avg }; }).filter(s => s.n), clear = s => { let q = 0, c = 1; for (let i = s.n; i >= s.won; i--) { q += c; c = c * i / (s.n - i + 1); } return q / 2 ** s.n < .05; };
    if (!sums.length) return proofBox.replaceChildren(note("이 조건으로는 과거에 고를 후보가 모자랍니다."));
    proofBox.replaceChildren(el("div", { class: "note" }, el("h3", {}, sums.every(clear) ? "과거에는 무작위보다 나은 해가 많았습니다" : sums.some(clear) ? "무작위보다 나은지 분명하지 않습니다" : "무작위와 뚜렷한 차이가 없습니다"), sums.map(s => el("p", {}, `${DECK[s.k][0]}: ${s.n}해 중 ${s.won}해가 무작위의 가운데 값보다 나았고, 차이는 평균 ${p(s.avg)}`)), el("p", {}, "동전을 던져도 절반은 나옵니다. 몇 해뿐이라 이것만으로 믿을 수는 없습니다.")),
      el("div", { class: "scroll gap" }, el("table", { class: "vs four" }, el("thead", {}, el("tr", {}, ["채점한 해", ...kinds.map(k => DECK[k][0])].map(t => el("th", {}, t)))), el("tbody", {}, rows.map(r => el("tr", {}, el("td", { class: "l" }, String(r.year + 1)), kinds.map(k => { const c = r.cards[k]; return el("td", {}, c ? [el("b", {}, move(c.gain * 100)), el("small", {}, `무작위 ${C.pct(c.luck * 100)}`), el("small", {}, `${c.n + 1}개 중 ${c.rank}등`)] : "–"); })))))),
      el("p", { class: "gap" }, el("small", {}, "해마다 전해 말까지의 자료로 같은 방법으로 골라 다음 1년을 채점했습니다. 무작위는 위험자산 몫과 하락 조건을 똑같이 맞췄습니다. 없어진 ETF가 빠져 있고 규모와 비용은 지금 값이라, 성적이 실제보다 조금 좋아 보일 수 있습니다.")));
  }
  async function ten(me, o) {
    const B = C.book(S, E, price).filter(b => b.won > 0), total = sumWon(B); let path, name;
    try {
      if (B.some(b => b.code)) { path = (await track(B.map(b => ({ code: b.code, w: b.won / total })))).path; name = "지금 가진 포트"; } else if (custom() && S.custom.length) { path = (await track(C.targets(S, D, E, price, "직접"))).path; name = "직접 설계"; } else { const k = custom() ? "매운맛" : flavor(); path = X.rule(k); name = k; }
      const r = await X.call("addTen", o, { days: path.days, value: path.value }); if (me !== turn) return; let sort = "drop", shown = 15;
      const list = el("div"), tabs = el("div", { class: "btns", role: "group", "aria-label": "정렬" }), show = () => {
        const L = r.rows.filter(x => x.short === (sort === "short")).sort((a, b) => sort === "gain" ? b.gain - a.gain : b.drop - a.drop); tabs.replaceChildren(...[["drop", "하락이 줄어드는 순"], ["gain", "수익이 느는 순"], ["short", "자료 짧음"]].map(([k, t]) => btn(t, () => { sort = k; shown = 15; show(); }, "small", { "aria-pressed": String(sort === k) })));
        list.replaceChildren(el("div", { class: "adds gap" }, el("span", {}, `${L.length}개`), el("span", {}, "최대 하락"), el("span", {}, "연수익"), L.slice(0, shown).map(x => [el("span", {}, el("a", { href: "#/etf/" + x.code }, E[x.code].이름), el("small", {}, kindOf(E[x.code]) + (x.short ? ` · ${x.from}부터` : ""))), el("b", {}, move(x.drop * 100), "p"), el("b", {}, move(x.gain * 100), "p")])), L.length > shown ? btn("더 보기", () => { shown += 30; show(); }, "small") : "");
      };
      show(); adds.replaceChildren(el("p", { style: { marginBottom: "14px" } }, `${name}의 90%와 ETF 10%를 ${r.from}부터 함께 들고 있었다면 달라졌을 값입니다. 최대 하락의 +는 덜 빠졌다는 뜻입니다.`), tabs, list, el("p", { class: "gap" }, el("small", {}, "과거에 그랬다는 것이고, 많은 ETF를 늘어놓으면 우연히 좋아 보이는 것이 위로 옵니다. 자료가 짧은 것은 견주는 기간이 달라 따로 두었습니다. 넣기 전에 위험자산이 70%를 넘지 않는지 보세요. TDF 같은 펀드를 가졌다면 현금으로 보고 계산합니다.")));
    } catch (e) { if (me === turn) adds.replaceChildren(note(e.message)); }
  }
  mark(); const page = el("div", { class: "in page" }, el("h1", {}, "조합 찾기"), el("p", { class: "lead" }, "살 수 있는 ETF 전부에서 조건에 맞는 조합을 찾습니다. 과거 계산으로 찾은 예시이며 투자 권유가 아닙니다."), labTabs("/find"), el("div", { class: "gap" }, amountBox()),
    el("div", { class: "sets" }, one("견딜 수 있는 최대 하락", "drop", v => v + "%"), one("위험자산 몫 상한", "risk", v => v + "%"), one("ETF 개수", "n", v => v + "개"), one("한 ETF 최대 비중(채권과 단기채는 40%)", "max", v => v + "%"), one("최소 상장 기간", "age", v => v + "년"), one("최소 규모", "size", v => num(v) + "억"), group("분배금", [["전체", () => !S.pool.month, () => ({ month: false })], ["월분배만", () => S.pool.month, () => ({ month: true })]]),
      group("전략 적용 (조합 ETF끼리 교체)", [["고정 비중", () => (S.pool.strat || "none") === "none", () => ({ strat: "none" })], ["많이 오른 것", () => S.pool.strat === "momentum", () => ({ strat: "momentum" })], ["적게 오른 것", () => S.pool.strat === "inverse", () => ({ strat: "inverse" })], ["조용한 것", () => S.pool.strat === "lowvol", () => ({ strat: "lowvol" })], ["신고가 근처", () => S.pool.strat === "breakout", () => ({ strat: "breakout" })], ["40주 평균선", () => S.pool.strat === "average", () => ({ strat: "average" })], ["계절", () => S.pool.strat === "seasonal", () => ({ strat: "seasonal" })], ["흔들림 줄이기", () => S.pool.strat === "calm", () => ({ strat: "calm" })]], true),
      group("넣고 싶은 종류", [...KINDS.map(k => [k, () => !S.pool.off.includes(k), () => ({ off: S.pool.off.includes(k) ? S.pool.off.filter(x => x !== k) : [...S.pool.off, k] })]), ["모두 켜기", null, () => ({ off: [] })], ["모두 끄기", null, () => ({ off: [...KINDS] })]], true)),
    el("section", { class: "sec" }, el("div", { class: "head" }, el("div", {}, el("h2", {}, "조건에 맞는 조합"), el("p", {}, "2024년 12월 24일까지의 자료로만 골랐습니다. 그 뒤 두 해는 고를 때 쓰지 않은 채점용입니다."), count)), out, el("div", { class: "gap" }, trust, proofBox)),
    el("section", { class: "sec" }, el("div", { class: "head" }, el("div", {}, el("h2", {}, "백테스트 최적 조합 추천"), el("p", {}, "위 조건 그대로, 앞 기간 실제 수익만으로 고른 최적 조합입니다. 뒤 기간은 확인용입니다."))), bestBox),
    el("section", { class: "sec" }, el("div", { class: "head" }, el("h2", {}, "내 포트에 하나를 10% 더하면")), adds),
    el("section", { class: "sec" }, el("h2", {}, "고르는 방법과 약점"), el("ul", { class: "lead" }, ["과거 수익을 그대로 믿지 않으려고 ETF마다의 수익은 1/4만, 같은 종류의 평균을 3/4 씁니다. 그래도 과거에 오른 종류로 기웁니다.", "흔들림과 서로의 상관은 지난 5년 자료를 그대로 씁니다. 상장 전의 주는 같은 종류의 평균으로 채워서, 늦게 상장한 ETF의 흔들림이 실제보다 작게 나올 수 있습니다.", "일주일에 하루 값으로 계산해서 실제 최대 하락은 더 깊습니다.", "하나씩 바꿔 가며 찾으므로 가장 좋은 조합이라는 보장은 없습니다. 찾기를 시작하는 조합만 달라져도 해마다의 채점이 몇 해씩 바뀝니다.", "달러 채권은 채권이어도 환율만큼 흔들립니다. 안전자산이라는 말은 DC 한도의 구분일 뿐입니다.", "없어진 ETF는 자료에 없습니다. 한도가 (추정)인 것은 주문 전에 삼성증권 앱에서 확인하세요."].map(t => el("li", {}, t)))));
  engine(t => out.replaceChildren(note(t))).then(x => { X = x; page.append(el("p", { class: "gap" }, el("small", {}, `ETF 흐름은 ${x.day}에 받은 것입니다. ${x.half ? "받다가 멈춰서 받은 데까지만 계산했고, 다음에 켤 때 이어 받습니다. " : ""}${x.out.length ? `뺀 것: ${x.out.join(", ")}.` : ""}`))); draw(); }).catch(e => { out.replaceChildren(el("p", { class: "note warn" }, e.message)); adds.replaceChildren(); });
  return page;
}

// ── 근거 ──
function proof() {
  const P = D.proof, pp = x => C.pct(x * 100).replace("%", "%p"), box = el("div", { class: "chart" }), days = ["1999-12-31", ...P.달.map(m => { const [y, n] = m.split("-"); const d = new Date(Date.UTC(+y, +n, 0)).toISOString().slice(0, 10); return d < P.기준일 ? d : P.기준일; })], N = ["매운맛", "중간맛", "순한맛"], col = { 순한맛: "var(--f1)", 중간맛: "var(--f2)", 매운맛: "var(--f3)" };
  const S1 = N.map(k => { let v = 1; return { name: k, color: col[k], days, value: [1, ...P.맛[k].월.map(r => v *= 1 + r / 100)] }; }); lines(box, S1, { height: 420, times: true, label: "세 가지 맛의 2000년 이후 성장" });
  const cell = ([g, d]) => el("td", {}, el("b", {}, C.pct(g)), el("small", {}, "하락 " + C.pct(d, 0))), why = (level, title, text) => el("div", { class: "why" }, el("div", {}, el("span", { class: "tag" + (level === "약함" ? " warn" : "") }, "근거 " + level)), el("div", {}, el("h3", {}, title), el("p", {}, text))), no = (t, x) => el("div", { class: "why" }, el("div", {}, el("span", { class: "tag" }, "쓰지 않음")), el("div", {}, el("h3", {}, t), el("p", {}, x)));
  return el("div", { class: "in page" }, el("h1", {}, `2000년에 넣은 돈은 매운맛으로 ${S1[0].value.at(-1).toFixed(1)}배가 됐습니다`), el("p", { class: "lead" }, `대신 도중에 ${Math.abs(P.맛.매운맛.기간.전체[1]).toFixed(0)}% 빠진 적이 있습니다. 보수와 거래비용을 뺀 과거 값이고, 앞으로도 그렇다는 뜻은 아닙니다.`), el("div", { class: "note bad gap" }, el("h3", {}, "이 숫자를 기대수익으로 읽지 마세요"), el("ul", {}, [`매운맛의 연 ${P.맛.매운맛.기간.전체[0].toFixed(1)}%는 이미 많이 오른 네 자산을 알고 고른 뒤의 과거 값입니다. 앞으로 얻을 수익이 아닙니다.`, P.스윙 ? `스윙을 네 자산에 고르게 나눈 고정 비중과 견주면 연수익 차이는 ${pp(P.스윙.mid)}이고, 90% 범위는 ${pp(P.스윙.low)}에서 ${pp(P.스윙.high)}입니다. ${P.스윙.low <= 0 && P.스윙.high >= 0 ? "0이 들어 있어 스윙이 낫다고 할 수 없습니다." : "그래도 자산을 알고 고른 것이라 앞으로도 그렇다는 뜻은 아닙니다."}` : "스윙이 고정 비중보다 낫다는 것은 확인되지 않았습니다.", "미국500과 나스닥100은 많이 겹칩니다. 둘이 함께 뽑히면 위험자산 대부분이 미국 주식입니다.", "2009년 전의 채권과 2012년 전의 단기채는 실제 가격이 아니라 가정한 값이고, 호가 차이와 돈이 들어오는 이틀의 공백은 넣지 않았습니다."].map(x => el("li", {}, x)))), el("div", { style: { marginTop: "36px" } }, box),
    el("section", { class: "sec" }, el("div", { class: "head" }, el("div", {}, el("h2", {}, "기간을 나누어 본 성적"), el("p", {}, `연수익과 그 기간의 최대 하락. ${P.기준일}까지`))), el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, el("th", {}), ["최근 1년", "그 전 1년", "2년 전까지", "전체"].map(t => el("th", {}, t)))), el("tbody", {}, N.map(k => el("tr", {}, el("td", { class: "l" }, el("i", { class: "key", style: { background: col[k] } }), el("b", {}, k)), ["최근 1년", "그 전 1년", "2년 전까지", "전체"].map(t => cell(P.맛[k].기간[t]))))))), el("p", { class: "gap" }, el("small", {}, `포털을 열 때마다 하루에 한 번 최근 가격까지 다시 계산합니다. 2026년 12월 24일까지는 검증한 자료이고 그 뒤는 실제 ETF 가격입니다. ${P.cut || !P.스윙 ? "지금은 새 가격을 받지 못해 위 날짜까지만 계산했습니다. " : ""}2024년 말부터 1년은 국내 주식이 크게 오른 특별한 해였으니 앞날의 기준으로 삼지 마세요.`))),
    el("section", { class: "sec" }, el("h2", {}, "이 규칙을 쓰는 이유와 약점"), el("p", {}, el("small", {}, "아래 설명에 나오는 숫자는 2026년 12월 24일에 한 번 계산한 값이고 자동으로 바뀌지 않습니다.")), el("div", { class: "gap" }, why("강함", "위험자산을 30·50·70%로 묶기", "주식과 금이 모두 반토막 나도 손실이 15, 25, 35%에서 멈춥니다. 70%는 DC 계좌의 법 한도이기도 합니다."), why("강함", "미국, 한국, 금으로 나누기", "주식과 금은 거의 따로 움직였고 미국과 한국 주식의 상관은 0.40이었습니다. 다만 올해는 금도 함께 내렸습니다."), why("보통", "받을 때가 가까워지면 낮추기", "8년 뒤 가운데 값이 5.9억에서 5.4억으로 줄지만, 받기 직전 3년 고점보다 가장 많이 빠져 있던 경우가 -20%에서 -8%로 작아졌습니다. 겹치지 않는 8년은 세 번뿐입니다."), why("약함", "스윙으로 두 개 고르기", "네 개를 고르게 들 때보다 나았다는 증거가 뚜렷하지 않습니다. 맨 위에 최근까지의 차이와 범위가 있습니다. 우위는 없다고 보고 쓰는 것이 맞습니다."), why("약함", "미국에 무게를 두기", "미국이 오래 많이 오른 것을 알고 고른 구성입니다. 앞으로도 그렇다는 보장은 없습니다."))),
    el("section", { class: "sec" }, el("h2", {}, "시험해 보고 버린 것"), el("div", { class: "gap" }, no("전체 ETF에서 많이 오른 것 고르기", "2012년 말부터 살 수 있는 모든 ETF로 시험했습니다. 무작위로 고른 것과 차이가 없었고, 최근 1년에는 최대 53% 빠졌습니다."), no("커버드콜로 분배금 받기", "비교할 수 있는 15개 가운데 13개가 원래 지수보다 못했습니다."), no("신호가 나쁘면 단기채로 피하기", "피한 뒤 석 달의 수익이 피하지 않은 때와 거의 같았습니다."))));
}

// ── 틀 ──
const PAGES = [["", "내 연금", "home", home], ["plan", "포트 설계", "plan", planPage], ["etf", "ETF 찾기", "etf", explorer], ["compare", "비교", "comp", compare], ["lab", "실험실", "lab", lab], ["proof", "근거", "proof", proof]];
const route = () => location.hash.replace(/^#\/?/, "").split("/");
function nav() { const at = route()[0]; $("#nav").replaceChildren(...PAGES.map(([h, t, i]) => el("a", { href: "#/" + h, "aria-current": h === at ? "page" : null }, icon(i), el("span", {}, t + (h === "compare" && S.comp.length ? ` ${S.comp.length}` : ""))))); }
function render() {
  const [a, b] = route(), page = PAGES.find(p => p[0] === a) || PAGES[0], focus = document.activeElement?.id;
  main.replaceChildren(...[a === "etf" && b ? detail(b) : page[3]()].flat(2)); nav(); tray(); first = false;
  document.title = (a === "etf" && E[b] ? E[b].이름 : a ? page[1] : "나의 연금") + (a ? " | 나의 연금" : "");
  if (focus && !dialog.open) document.getElementById(focus)?.focus({ preventScroll: true });
}
function foot() {
  const file = el("input", { type: "file", accept: "application/json", hidden: true, onchange: async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(j.have) || !Array.isArray(j.custom)) throw 0; if (!seen) return toast("잠시 뒤에 다시 해 주세요"); const old = { ...S }; await whole(j); render(); toast("불러왔습니다", () => { S = old; }); } catch (e) { toast(e instanceof Error && !(e instanceof SyntaxError) ? `불러오지 않았습니다. ${e.message}` : "이 포털에서 내려받은 파일이 아닙니다"); } } });
  $("#foot").replaceChildren(el("div", { class: "in", style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px" } }, el("div", { style: { flex: "1", display: "grid", gap: "6px" } }, el("p", { id: "stamp" }), el("p", {}, "© 보보의 영역전개 ", el("a", { href: "https://t.me/bobo3000s", target: "_blank", rel: "noopener" }, "t.me/bobo3000s")), el("p", {}, "자료: FunETF, 각 운용사. 한도와 거래 가능 여부는 주문 전에 삼성증권 앱에서 확인하세요. 규칙대로 계산한 예시이며 투자 권유가 아닙니다. 판단과 책임은 본인에게 있습니다."), el("div", { class: "btns" }, btn("내 자료 내려받기", () => { const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" })), download: `나의연금_${D.today}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }), btn("불러오기", () => file.click()), btn("모두 지우기", () => open("저장한 것을 모두 지울까요?", "이 브라우저에서 가진 ETF, 직접 설계, 관심, 비교 목록이 사라집니다. 저장한 조합은 남습니다. 필요하면 먼저 내려받으세요.", el("div", { class: "d-body btns" }, btn("모두 지우기", async () => { try { await whole({}); } catch (e) { return toast(e.message); } localStorage.removeItem(KEY); location.hash = "#/"; location.reload(); }, "main"), btn("그대로 두기", () => dialog.close()))))), file), el("a", { href: "https://t.me/bobo3000s", target: "_blank", rel: "noopener", style: { flex: "none" } }, el("img", { src: "./qr-bobo3000s.png", alt: "보보의 영역전개 텔레그램 QR (@BOBO3000S)", width: 64, style: { height: "auto", display: "block", background: "#f5f5f3", borderRadius: "10px", padding: "6px" } }))));
  stamp();
}
// [카리나 2027-01-01] 하루 한 번 + 업데이트 버튼으로만 새로 받는다. 마지막 업데이트 시각을 헤더와 아래쪽에 함께 표시한다
const when = () => new Date(liveAt * 1000).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
function stamp(fail) { const s = $("#stamp"), u = $("#updated"); if (u) u.textContent = liveAt ? `마지막 업데이트 ${when()}` : ""; if (s) s.textContent = fail ? "지금 가격을 받지 못해 마지막 값을 보여 줍니다. 인터넷 연결을 확인하세요." : `가격 ${when()} 기준으로 고정한 값입니다. 업데이트 버튼을 누르면 최신 자료를 다시 불러옵니다. 지금 가격은 증권사 앱에서 확인하세요.`; }
let updating = false;
async function refreshData(force) {
  if (updating || !D) return; updating = true; const b = $("#update"), before = liveAt;
  if (b) { b.disabled = true; b.textContent = "업데이트 중…"; }
  try {
    const j = await get("/api/live" + (force ? "?force=1" : "")); LIVE = j.price; liveAt = j.time;
    await load(); cache.clear(); proofDay = ""; renewProof(); render(); stamp();
    if (force) toast(liveAt > before ? `업데이트했습니다. 가격 ${when()} 기준` : `최신 자료를 다시 불러왔습니다. 가격 ${when()} 기준`);
  } catch { stamp(true); if (force) toast("업데이트하지 못했습니다. 마지막 값을 보여 줍니다"); }
  updating = false; if (b) { b.disabled = false; b.textContent = "↻ 업데이트"; }
}
async function load() { D = await get("/api/start"); setProof(newProof || D.proof); E = {}; for (const e of D.etf) { E[e.코드] = e; e.찾기 = [e.이름, e.지수, e.운용사, e.코드, e.담은것, e.이름.replace(/\s/g, "")].join(" ").toUpperCase(); } }
let PROOF = {}, newProof = null, proofDay = "";
/** 근거 숫자를 최근 가격까지 다시 낸다. 하루에 한 번이고, 받지 못하면 근거.json의 값을 그대로 쓴다 */
function setProof(p) { D.proof = p; const part = +p.기준일.slice(8) < 20; PROOF = Object.fromEntries(Object.entries(p.맛).map(([k, v]) => [k, part ? v.월.slice(0, -1) : v.월])); }      // 막 시작한 달은 앞날 계산에 넣지 않는다
async function renewProof() {
  if (proofDay === D.today) return; proofDay = D.today; assetsWait = null;
  try {
    const { P, cut } = await assets(), hot = D.plans.매운맛, 스윙 = C.gap(C.simulate(P, { plan: hot }), C.simulate(P, { plan: C.noSwing(hot) })); newProof = { ...C.prove(P, D.plans, D.proof), 스윙, cut }; setProof(newProof);
    if (["", "plan", "proof"].includes(route()[0]) && !typing()) render();
  } catch { proofDay = ""; }
}
// [카리나 2027-01-01] 1분 자동 갱신 제거. 날짜가 바뀐 뒤 처음 볼 때 하루 한 번만 새로 받는다(1분 간격은 날짜 확인만)
function dailyTick() {
  if (document.hidden || !D || dialog.open || typing()) return;
  const dayKst = t => new Date(t + 9 * 36e5).toISOString().slice(0, 10);
  if (!liveAt || dayKst(liveAt * 1000) !== dayKst(Date.now()) || D.today !== dayKst(Date.now())) refreshData(false);
}
$("#update").onclick = () => refreshData(true);      // [카리나 2027-01-01] 업데이트 버튼
$("#find").append(icon("find"), el("span", {}, "ETF 검색"), el("kbd", {}, "/")); $("#find").onclick = () => D && openSearch(); $("#find").setAttribute("aria-label", "ETF 검색");
addEventListener("keydown", e => { if (D && !dialog.open && !["INPUT", "TEXTAREA"].includes(e.target.tagName) && (e.key === "/" || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)))) { e.preventDefault(); openSearch(); } });
addEventListener("hashchange", () => { if (!D) return; if (dialog.open) dialog.close(); render(); scrollTo(0, 0); main.focus({ preventScroll: true }); });
// 다른 창이나 다른 기기에서 바꾼 것을 받아 온다. 화면을 떠날 때는 적던 칸을 마쳐 저장되게 한다
addEventListener("storage", e => { if (e.key === KEY && e.newValue) sync(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) document.activeElement?.blur?.(); else sync(); });
setInterval(() => { if (!document.hidden) sync(); }, 5000);
let wide = innerWidth > 700; addEventListener("resize", () => { if (D && wide !== innerWidth > 700) { wide = !wide; render(); } });
nav();
try { await Promise.all([load(), get("/api/live").then(j => { LIVE = j.price; liveAt = j.time; }).catch(() => {})]); const ask = await meet(); render(); foot(); renewProof(); if (typeof ask === "function") ask(); if (!liveAt) stamp(true); setInterval(dailyTick, 60000); document.addEventListener("visibilitychange", dailyTick); }      // [카리나 2027-01-01] 하루 한 번만
catch (e) { main.replaceChildren(el("div", { class: "in page" }, el("h1", {}, "자료를 받지 못했습니다"), el("p", { class: "lead" }, "인터넷 연결을 확인하고 다시 눌러 주세요."), el("div", { class: "btns gap" }, btn("다시 받기", () => location.reload(), "main")))); console.error(e); }
