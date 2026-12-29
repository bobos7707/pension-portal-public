// 개별 ETF 조합 계산을 화면과 따로 돌린다. 계산은 pool.js에 있다.
import * as P from "./pool.js";
let M;
onmessage = ({ data: { id, job, args } }) => {
  try { postMessage({ id, value: job === "load" ? (M = P.load(...args)).list.length : P[job](M, ...args) }); }
  catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
