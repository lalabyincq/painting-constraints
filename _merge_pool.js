/* 合并 pool-v0 + pool-v1-*.json → 校验去重 → 注入 index-v0.html 的 BANS 标记 */
const fs = require("fs");
const path = require("path");

const dir = __dirname;
const src = path.join(dir, "src");

const v0 = JSON.parse(fs.readFileSync(path.join(src, "pool-v0.json"), "utf8"));
const keys = Object.keys(v0);
const pool = {};
keys.forEach((k) => { pool[k] = v0[k].items.slice(); });

const norm = (s) => s.replace(/[\s，。、；：""''（）()「」【】,.;:!?]/g, "").toLowerCase();

let added = 0, dup = 0, tooLong = 0, bad = [];
const files = fs.readdirSync(src).filter((f) => /^pool-v1-[a-z]\.json$/.test(f));
files.forEach((f) => {
  const raw = fs.readFileSync(path.join(src, f), "utf8");
  let obj;
  try { obj = JSON.parse(raw); } catch (e) { bad.push(f + " JSON 解析失败: " + e.message); return; }
  Object.keys(obj).forEach((k) => {
    if (!pool[k]) { bad.push(f + " 出现未知维度 " + k); return; }
    const have = new Set(pool[k].map((i) => norm(i.v)));
    (obj[k].items || []).forEach((it) => {
      if (!it || !it.v || !it.n) { bad.push(f + " " + k + " 条目缺字段"); return; }
      const v = String(it.v).trim(), n = String(it.n).trim();
      if (v.length > 22) { tooLong++; bad.push(k + " 禁令超 22 字: " + v); }
      if (n.length > 40) { tooLong++; bad.push(k + " 说明超 40 字: " + n); }
      if (have.has(norm(v))) { dup++; return; }
      have.add(norm(v));
      pool[k].push({ v, n });
      added++;
    });
  });
  console.log(f + " 已合并");
});

/* 池内自查：条数、禁用词 */
const banned = /大师|极致|完美|高长调|高中调|高短调|中长调|中中调|中短调|低长调|低中调|低短调/;
keys.forEach((k) => {
  pool[k].forEach((i) => { if (banned.test(i.v) || banned.test(i.n)) bad.push(k + " 含禁用词: " + i.v); });
});

const total = keys.reduce((s, k) => s + pool[k].length, 0);
const per = {};
keys.forEach((k) => { per[k] = pool[k].length; });

/* 标注每条禁令依赖的媒材能力 */
const mr = require("./_medium_rules");
const tagged = mr.tag(pool);

/* 合并白话版（src/plain-*.json，按 v 对齐）；没有就跳过 */
const pr = require("./_plain").apply(pool);

fs.writeFileSync(path.join(src, "pool-full.json"), JSON.stringify(pool, null, 1));

/* 注入：BANS 只放 {维度: [{v,n}]} */
let h = fs.readFileSync(path.join(dir, "index-v0.html"), "utf8");
const re = /\/\*BANS_START\*\/[\s\S]*?\/\*BANS_END\*\//;
if (!re.test(h)) { console.log("未找到 BANS 标记"); process.exit(1); }
h = h.replace(re, "/*BANS_START*/" + JSON.stringify(pool) + "/*BANS_END*/");
fs.writeFileSync(path.join(dir, "index-v0.html"), h);

console.log("\n原有 " + keys.reduce((s, k) => s + v0[k].items.length, 0) +
            " 条 + 新增 " + added + " 条（去重丢弃 " + dup + " 条）");
console.log("每维度：");
keys.forEach((k) => console.log("  " + k.padEnd(10) + per[k]));
console.log("合计 " + total + " 条，其中 " + tagged + " 条带媒材依赖");
if (tooLong) console.log("字数超限 " + tooLong + " 处");
if (bad.length) { console.log("问题 " + bad.length + " 项："); bad.slice(0, 20).forEach((b) => console.log("  - " + b)); }
/* 重建时同步刷新跨维度互斥表（幂等） */
require("./_inject_conflict");

console.log("index-v0.html " + (fs.statSync(path.join(dir, "index-v0.html")).size / 1024).toFixed(0) + " KB");
