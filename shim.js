// 서버(/api) 대신 함께 올린 파일로 답한다. 적은 것은 이 브라우저에만 저장한다.
const real = fetch.bind(window), KEY = "연금포털공개_자료", files = new Map();
const file = (n, fresh) => { if (fresh) files.delete(n); if (!files.has(n)) files.set(n, real("./data/" + n + ".json" + (fresh ? "?t=" + Date.now() : ""), fresh ? { cache: "no-store" } : undefined).then(r => { if (!r.ok) throw Error(n); return r.json(); }).catch(e => { files.delete(n); throw e; })); return files.get(n); };      // [카리나 2027-01-01] 업데이트 버튼은 최신 스냅샷을 다시 불러온다
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
// [카리나 2027-01-01] 사용자 지시로 실제 포트 비중만 bobos포트 기본 저장 조합으로 공개 (금액·총액 없음)
const BOBOS = { "saved/bobosport": { name: "bobos포트", at: "2027-01-01", from: "bobos 실제 포트 비중", first: [{c:"395270",w:26.5},{c:"0162Z0",w:24.8},{c:"442580",w:20.9},{c:"0181B0",w:11.6},{c:"426030",w:4.1},{c:"0225V0",w:4.0}], parts: [{c:"395270",w:26.5},{c:"0162Z0",w:24.8},{c:"442580",w:20.9},{c:"0181B0",w:11.6},{c:"426030",w:4.1},{c:"0225V0",w:4.0}] } };
const mine = () => { try { const m = JSON.parse(localStorage.getItem(KEY)) || {}; return { ...BOBOS, ...m }; } catch { return { ...BOBOS }; } };
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
window.fetch = async (u, how = {}) => {
  const url = new URL(u, location.href), path = url.pathname, fresh = url.searchParams.get("force") === "1"; if (fresh) files.clear();
  if (u === "/assets.json") return real("./assets.json");
  if (!String(u).startsWith("/api/")) return real(u, how);
  if (path === "/api/start") return reply({ ...await file("start", fresh), today: today() });
  if (path === "/api/live" || path === "/api/flows") return reply(await file(path.slice(5), fresh));
  if (path === "/api/progress") return reply({ done: 0, total: 0, state: "" });
  if (path === "/api/mine") {
    if (how.method !== "POST") return reply(mine());
    const next = Object.fromEntries(Object.entries({ ...mine(), ...JSON.parse(how.body) }).filter(([, v]) => v !== null));
    localStorage.setItem(KEY, JSON.stringify(next)); return reply(next);
  }
  if (path === "/api/history") {
    const code = url.searchParams.get("code"), exact = (await file("history"))[code]; if (exact) return reply(exact);
    const flows = await file("flows", fresh), row = flows.etf[code]; if (!row) return reply({ error: "이 ETF의 과거 자료가 없습니다" }, 404);
    const base = Date.parse(flows.from);
    return reply({ code, days: row[1].map((_, i) => new Date(base + (row[0] + i) * 6048e5).toISOString().slice(0, 10)), value: row[1], paid: [] });
  }
  return reply({ error: "없는 주소입니다" }, 404);
};
