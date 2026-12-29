// 그림. 값은 모두 calc.js와 서버에서 온다. 글자는 textContent로만 넣는다.
const NS = "http://www.w3.org/2000/svg";
export const sv = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const i in a) e.setAttribute(i, a[i]); e.append(...k); return e; };
const line = p => "M" + p.map(q => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L");
const seen = new WeakMap();
/** 너비가 바뀔 때마다 다시 그린다 */
function responsive(box, draw) {
  seen.get(box)?.disconnect(); let last = 0;
  const ro = new ResizeObserver(() => { const w = Math.round(box.clientWidth); if (w && w !== last) { last = w; draw(w); } });
  seen.set(box, ro); ro.observe(box);
}

/** 1년 흐름을 0~99로 줄인 작은 선 */
export function spark(text, up) {
  const v = text ? text.split(" ").map(Number) : [];
  if (v.length < 2) return sv("svg", { class: "spark", viewBox: "0 0 96 28", "aria-hidden": "true" });
  return sv("svg", { class: "spark " + (up ? "up" : "down"), viewBox: "0 0 96 28", "aria-hidden": "true" }, sv("path", { d: line(v.map((y, i) => [2 + i / (v.length - 1) * 92, 26 - y / 99 * 24])) }));
}

/** 첫 화면: 맛의 색면 위로 지나가는 앞으로의 범위. zones = [{name, from, to}] (0~1), labels = [좋은, 가운데, 나쁜] */
export function road(box, { bands, zones, years, labels, caption }) {
  responsive(box, W => {
    const H = box.clientHeight || 520, small = W < 760, top = small ? 56 : 104, foot = small ? 72 : 74, n = bands.length - 1, lo = Math.min(...bands.map(b => b[0])), hi = Math.max(...bands.map(b => b[4]));
    const x = i => i / n * W, y = v => top + (hi - v) / (hi - lo || 1) * (H - top - foot), at = q => bands.map((b, i) => [x(i), y(b[q])]), area = (a, b) => line(at(b)) + "L" + line([...at(a)].reverse()).slice(1) + "Z";
    const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": caption });
    for (const z of zones) s.append(sv("rect", { x: z.from * W, y: 0, width: (z.to - z.from) * W + 1, height: H, class: "zone " + z.cls }));
    const g = sv("g", { class: "draw" }, sv("path", { d: area(0, 4), class: "wide-band" }), sv("path", { d: area(1, 3), class: "mid-band" }), sv("path", { d: line(at(2)), class: "median" })); s.append(g);
    s.append(sv("line", { x1: 0, x2: W, y1: H - foot + 14, y2: H - foot + 14, class: "ground" }));
    years.forEach((t, i) => { if (small && i % 2 === 0 && i) return; const px = t.at * W; s.append(sv("text", { x: Math.min(px + 8, W - 8), y: H - foot + 34, class: "tick", "text-anchor": px > W - 60 ? "end" : "start" }, t.name)); if (i) s.append(sv("line", { x1: px, x2: px, y1: H - foot + 14, y2: H - foot + 22, class: "ground" })); });
    zones.forEach((z, i) => { const w = (z.to - z.from) * W; if (w > 44) s.append(sv("text", { x: z.from * W + (i ? 8 : small ? 16 : Math.max(24, (W - 1240) / 2)), y: H - 12, class: "zone-name" }, z.name)); });
    const place = [y(bands[n][4]), y(bands[n][2]), y(bands[n][0])]; for (const i of [1, 2]) place[i] = Math.max(place[i], place[i - 1] + (small ? 34 : 46));
    labels.forEach((l, i) => s.append(sv("text", { x: W - (small ? 14 : 24), y: place[i] - 10 + (i === 2 ? 14 : 0), "text-anchor": "end", class: i === 1 ? "end main" : "end" }, sv("tspan", { class: "k", ...(i === 1 ? { x: W - (small ? 14 : 24), dy: small ? -26 : -34 } : {}) }, l[0] + " "), sv("tspan", { class: "v", ...(i === 1 ? { x: W - (small ? 14 : 24), dy: small ? 26 : 34 } : {}) }, l[1]))));
    box.replaceChildren(s);
  });
}

/** 여러 선. series = [{name, color, days, value}], 시작을 0%로 맞춘다. times면 배수로 보여 준다 */
export function lines(box, series, { height = 340, times = false, names = true, ath = false, label = "수익률 그래프" } = {}) {
  responsive(box, W => {
    const H = W < 520 ? Math.min(height, 260) : height, right = names && W > 620 ? 168 : 60, L = 2, T = 14, B = 28;
    const S = series.map(s => ({ ...s, p: s.days.map((d, i) => [+new Date(d), times ? s.value[i] / s.value[0] : (s.value[i] / s.value[0] - 1) * 100, d]) }));
    const all = S.flatMap(s => s.p.map(q => q[1])), base = times ? 1 : 0, lo = Math.min(base, ...all), hi = Math.max(base, ...all), t0 = Math.min(...S.map(s => s.p[0][0])), t1 = Math.max(...S.map(s => s.p.at(-1)[0]));
    const x = t => L + (t - t0) / (t1 - t0 || 1) * (W - L - right), y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B), show = v => times ? `${v.toFixed(v < 10 ? 1 : 0)}배` : `${v > 0 ? "+" : ""}${v.toFixed(Math.abs(v) < 10 && v ? 1 : 0)}%`;
    const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": label, tabindex: 0 });
    const step = [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000].find(q => (hi - lo) / q <= 5) || 10000;
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) s.append(sv("line", { x1: L, x2: W - right, y1: y(v), y2: y(v), class: Math.abs(v - base) < 1e-9 ? "axis" : "grid" }), sv("text", { x: W - right + 8, y: y(v) + 4, class: "tick" + (names && W > 620 ? " hide" : "") }, show(+v.toFixed(4))));
    const day = t => { const d = new Date(t); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };
    s.append(sv("text", { x: L, y: H - 6, class: "tick" }, day(t0)), sv("text", { x: W - right, y: H - 6, class: "tick", "text-anchor": "end" }, day(t1)));
    for (const l of S) s.append(sv("path", { d: line(l.p.map(q => [x(q[0]), y(q[1])])), class: "series", stroke: l.color }));
    if (ath) for (const l of S) { const q = l.p.reduce((m, p) => p[1] > m[1] ? p : m); s.append(sv("circle", { cx: x(q[0]), cy: y(q[1]), r: 4, fill: "none", stroke: l.color, "stroke-width": 2 }), sv("text", { x: Math.min(Math.max(x(q[0]) - 8, 60), W - right - 8), y: Math.max(y(q[1]) - 8, 20), "text-anchor": "end", fill: l.color, "font-size": 22, "font-weight": 800 }, show(q[1]))); }
    if (names && W > 620) {      // 선 끝에 이름을 바로 붙이고, 겹치면 밀어낸다
      const e = S.map(l => ({ l, v: l.p.at(-1)[1], y: y(l.p.at(-1)[1]) })).sort((a, b) => a.y - b.y); e.forEach((q, i) => { if (i) q.y = Math.max(q.y, e[i - 1].y + 36); }); const over = e.at(-1).y + 20 - (H - B); if (over > 0) for (let i = e.length - 1; i >= 0; i--) e[i].y = Math.min(e[i].y - (i === e.length - 1 ? over : 0), (e[i + 1]?.y ?? Infinity) - 36);
      for (const q of e) s.append(sv("circle", { cx: W - right, cy: y(q.v), r: 4, fill: q.l.color }), sv("text", { x: W - right + 12, y: q.y, class: "end-value" }, show(q.v)), sv("text", { x: W - right + 12, y: q.y + 16, class: "end-name" }, q.l.name.length > 15 ? q.l.name.slice(0, 14) + "…" : q.l.name));
    }
    const hair = sv("line", { y1: T, y2: H - B, class: "hair", visibility: "hidden" }), dots = S.map(l => sv("circle", { r: 4, fill: l.color, class: "dot", visibility: "hidden" })), tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; s.append(hair, ...dots);
    const near = (l, t) => { const p = l.p; let a = 0, b = p.length - 1; while (b - a > 1) { const m = a + b >> 1; p[m][0] < t ? a = m : b = m; } return Math.abs(p[a][0] - t) < Math.abs(p[b][0] - t) ? p[a] : p[b]; };
    let cur = t1;
    const point = t => {
      cur = Math.min(t1, Math.max(t0, t)); const a = near(S[0], cur), px = x(a[0]); hair.setAttribute("x1", px); hair.setAttribute("x2", px); hair.setAttribute("visibility", "visible");
      const head = document.createElement("small"); head.textContent = a[2]; tip.replaceChildren(head);
      S.forEach((l, i) => { const q = near(l, a[0]), row = document.createElement("div"), key = document.createElement("i"), b = document.createElement("b"); key.style.background = l.color; b.textContent = show(q[1]); row.append(key, b, " " + l.name); tip.append(row); dots[i].setAttribute("cx", px); dots[i].setAttribute("cy", y(q[1])); dots[i].setAttribute("visibility", "visible"); });
      tip.hidden = false; const f = box.clientWidth / W; tip.style.left = Math.min(Math.max(0, px * f > box.clientWidth / 2 ? px * f - tip.offsetWidth - 14 : px * f + 14), box.clientWidth - tip.offsetWidth) + "px";
    };
    const off = () => { hair.setAttribute("visibility", "hidden"); dots.forEach(d => d.setAttribute("visibility", "hidden")); tip.hidden = true; };
    s.onpointermove = s.onpointerdown = e => { const r = s.getBoundingClientRect(); point(t0 + ((e.clientX - r.left) / r.width * W - L) / (W - L - right) * (t1 - t0)); };
    s.onpointerleave = s.onblur = off; s.onfocus = () => { if (s.matches(":focus-visible")) point(t1); };
    s.onkeydown = e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); point(cur + k * (t1 - t0) / 60); } };
    box.replaceChildren(s, tip);
  });
}
