/* 钢笔研究数据探针（O12–O15，2026-12-17）。
   只读 src/pool-full.json 与 src/media-v2.json，输出研究文档所引数字，便于复核：
   node _research_pen.js */
const fs = require("fs");
const path = require("path");
const dir = __dirname;
const pool = JSON.parse(fs.readFileSync(path.join(dir, "src/pool-full.json"), "utf8"));
const media = JSON.parse(fs.readFileSync(path.join(dir, "src/media-v2.json"), "utf8"));
const dims = Object.keys(pool);
const M = {};
media.forEach((m) => (M[m.key] = m));
const fits = (mk, it) => mk === "any" || (it.m || []).every((c) => M[mk].caps[c]);
const all = dims.flatMap((d) => pool[d].map((it) => ({ dim: d, ...it })));
const count = (mk, dim) => (dim ? pool[dim] : all).filter((it) => fits(mk, it)).length;

console.log("TOTAL", all.length, "| dims", dims.length);
console.log("\n== 三支笔 + 铅笔可用数 ==");
for (const k of ["pen", "ballpoint", "tech-pen", "pencil", "any"]) console.log(" ", k.padEnd(10), count(k));
const pens = ["pen", "tech-pen", "ballpoint"];
const inter = all.filter((it) => pens.every((k) => fits(k, it))).length;
const union = all.filter((it) => pens.some((k) => fits(k, it))).length;
console.log(" 三笔并集", union, "| 交集", inter, "| 并集=钢笔?", union === count("pen"));

console.log("\n== per-dim ==");
console.log("dim".padEnd(10) + ["pen", "tech-pen", "ballpoint", "pencil", "any"].map((k) => k.padStart(10)).join(""));
for (const d of dims) console.log(d.padEnd(10) + ["pen", "tech-pen", "ballpoint", "pencil", "any"].map((k) => String(count(k, d)).padStart(10)).join(""));

console.log("\n== O12 钢笔可用、他笔不可用 ==");
for (const it of all.filter((it) => fits("pen", it) && !fits("tech-pen", it))) console.log(" ", it.dim, "|", it.v, "| m:", (it.m || []).join(","));

console.log("\n== O12 钢笔池里带画材/纸张/工具自要求的 material 条目 ==");
for (const it of all.filter((it) => it.dim === "material" && fits("pen", it))) console.log(" ", it.v, "| m:", (it.m || []).join(","));

console.log("\n== O12 钢笔池里含时长词的条目 ==");
const reT = /分钟|秒钟|秒|小时|干透/;
for (const it of all.filter((it) => fits("pen", it) && reT.test(it.v + " " + (it.n || "") + " " + (it.p || "")))) console.log(" ", it.dim.padEnd(9), "|", it.v, "| n:", (it.n || "").slice(0, 30));

console.log("\n== O13 现有条目提及 线型/排线/交叉/轮廓线 ==");
const reL = /排线|线型|交叉|平行线|轮廓线|线条|勾线/;
for (const it of all.filter((it) => reL.test(it.v + " " + (it.n || "") + " " + (it.p || "")))) console.log(" ", it.dim.padEnd(9), "|", it.v, "| m:", (it.m || []).join(","));

console.log("\n== O15 fill 相关条目（平涂/涂满/笔缝/实底/涂匀） ==");
const reF = /平涂|涂满|笔缝|无缝|实底|涂匀|涂实/;
for (const it of all.filter((it) => reF.test(it.v + " " + (it.n || "") + " " + (it.p || "")))) console.log(" ", fits("pen", it) ? "pen" : "EXCL", it.dim.padEnd(9), "|", it.v, "| m:", (it.m || []).join(","), "| n:", (it.n || "").slice(0, 46));

console.log("\n== O15 若给 3 条平涂类加 m:fill（fill 记为钢笔/针管/圆珠/铅笔均无），各笔池变化 ==");
const fillItems = new Set(["背景必须单色平涂", "两处细节必须合并成一块平涂", "必须有一块被完全涂满"]);
for (const k of ["pen", "tech-pen", "ballpoint", "pencil"]) {
  const before = count(k);
  const after = all.filter((it) => fits(k, it) && !fillItems.has(it.v)).length;
  console.log(" ", k.padEnd(10), before, "->", after);
}
