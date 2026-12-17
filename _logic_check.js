/* 冲突表校验 + 抽取模拟
   1) CF 里每个 key 都必须在池中
   2) 枚举全部跨维度 2 条组合，统计被冲突表覆盖的对数（并抽样打印）
   3) 模拟抽取 20 万轮（1–3 条，随机画材），断言同轮内无任何冲突对
   4) 报告：退化成「抽不满」的比例
*/
const fs = require("fs");
const path = require("path");
const dir = __dirname;

const pool = JSON.parse(fs.readFileSync(path.join(dir, "src", "pool-full.json"), "utf8"));
const media = JSON.parse(fs.readFileSync(path.join(dir, "src", "media-v2.json"), "utf8"));
const CF = JSON.parse(fs.readFileSync(path.join(dir, "src", "conflicts.json"), "utf8"));

const dims = Object.keys(pool);
const all = {};
dims.forEach((d) => pool[d].forEach((i) => { all[d + "|" + i.v] = { dim: d, v: i.v, n: i.n, m: i.m || [] }; }));

/* ── 1) 结构校验 ── */
const miss = [];
CF.groups.forEach((g) => g.items.forEach((k) => { if (!all[k]) miss.push("group:" + k); }));
CF.stars.forEach((s) => {
  if (!all[s.one]) miss.push("star.one:" + s.one);
  s.vs.forEach((k) => { if (!all[k]) miss.push("star.vs:" + k); });
});
console.log("[1] 冲突表 key 全部存在：" + (miss.length === 0 ? "OK" : "FAIL " + miss.join(", ")));

/* ── 2) 索引 + 冲突判定（与 index.html 同构） ── */
const CF_OF = {};
function put(k, t, i) { (CF_OF[k] || (CF_OF[k] = { g: [], one: [], vs: [] }))[t].push(i); }
CF.groups.forEach((g, i) => g.items.forEach((k) => put(k, "g", i)));
CF.stars.forEach((s, i) => { put(s.one, "one", i); s.vs.forEach((k) => put(k, "vs", i)); });
function clash(a, b) {
  const x = CF_OF[a], y = CF_OF[b];
  if (!x || !y) return false;
  for (const i of x.g) if (y.g.indexOf(i) >= 0) return true;
  for (const j of x.one) if (y.vs.indexOf(j) >= 0) return true;
  for (const k of y.one) if (x.vs.indexOf(k) >= 0) return true;
  return false;
}

/* 穷举跨维度对 */
let pairs = 0, hit = 0;
const samples = [];
const keys = Object.keys(all);
for (let i = 0; i < keys.length; i++) {
  for (let j = i + 1; j < keys.length; j++) {
    if (all[keys[i]].dim === all[keys[j]].dim) continue;
    pairs++;
    if (clash(keys[i], keys[j])) { hit++; if (samples.length < 6) samples.push(keys[i] + "  ✕  " + keys[j]); }
  }
}
console.log("[2] 跨维度组合 " + pairs.toLocaleString() + " 对，其中 " + hit.toLocaleString() +
  " 对被判为互斥（" + (hit / pairs * 100).toFixed(2) + "%）");
samples.forEach((s) => console.log("     " + s));

/* ── 3) 模拟抽取 ── */
const CAPS = ["hue", "mix", "opaque", "glaze", "wet", "press", "erase", "white", "liquid", "fill"];
function capsOf(k) {
  if (k === "any") return CAPS.slice();
  const m = media.filter((x) => x.key === k)[0];
  return CAPS.filter((c) => m.caps[c]);
}
function usable(k, d) {
  const c = capsOf(k);
  return pool[d].filter((i) => (i.m || []).every((x) => c.indexOf(x) >= 0));
}

let seed = 20261214;
function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
const rpick = (a) => a[Math.floor(rnd() * a.length)];

const medKeys = ["any"].concat(media.map((m) => m.key));
let rounds = 0, bad = 0, short = 0, terrors = 0;
const badEx = [], shortEx = [];
for (let t = 0; t < 200000; t++) {
  const med = rpick(medKeys);
  const want = rpick([1, 1, 2, 2, 3]);
  const slots = [];
  for (let i = 0; i < want; i++) {
    const usedKeys = slots.map((s) => s.dimKey);
    let cand = dims.filter((d) => usedKeys.indexOf(d) < 0 && usable(med, d).length);
    /* 洗牌后逐维找第一条不冲突的 */
    cand = cand.sort(() => rnd() - 0.5);
    let got = null;
    for (const d of cand) {
      const ok = usable(med, d).filter((it) => !slots.some((s) => clash(s.dimKey + "|" + s.v, d + "|" + it.v)));
      if (!ok.length) continue;
      const it = rpick(ok);
      got = { dimKey: d, v: it.v };
      break;
    }
    if (!got) break;
    slots.push(got);
  }
  rounds++;
  if (slots.length < want) { short++; if (shortEx.length < 3) shortEx.push(med + " 要" + want + " 得" + slots.length); }
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (clash(slots[i].dimKey + "|" + slots[i].v, slots[j].dimKey + "|" + slots[j].v)) {
        bad++; terrors++;
        if (badEx.length < 5) badEx.push(slots[i].dimKey + "|" + slots[i].v + " ✕ " + slots[j].dimKey + "|" + slots[j].v);
      }
    }
  }
}
console.log("[3] 模拟 " + rounds.toLocaleString() + " 轮，同轮出现互斥对：" + bad + (bad ? "  FAIL" : "  OK"));
badEx.forEach((x) => console.log("     " + x));
console.log("[4] 抽不满（某画材下维度不够或不都被冲突挡掉）：" + short + " 轮（" + (short / rounds * 100).toFixed(2) + "%）");
shortEx.forEach((x) => console.log("     " + x));

const okAll = miss.length === 0 && bad === 0;
console.log("\n" + (okAll ? ">>> 全部通过" : ">>> 有问题"));
process.exit(okAll ? 0 : 1);
