/* 把 src/plain-*.json（白话版）合并进池子：每条禁令新增 p 字段。
   按 v 原文对齐，不按索引，避免顺序变动错位。 */
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "src");

function loadPlain() {
  const files = fs.readdirSync(SRC).filter((f) => /^plain-[a-z]\.json$/.test(f)).sort();
  const map = {};
  files.forEach((f) => {
    let obj;
    try { obj = JSON.parse(fs.readFileSync(path.join(SRC, f), "utf8")); } catch (e) {
      throw new Error(f + " 解析失败：" + e.message);
    }
    Object.keys(obj).forEach((dim) => {
      map[dim] = map[dim] || {};
      Object.keys(obj[dim]).forEach((v) => { map[dim][v] = obj[dim][v]; });
    });
  });
  return { map, files };
}

/* 返回 {已覆盖条数, 缺失, 多余, 白话里残留的行话} */
function apply(pool) {
  const { map, files } = loadPlain();
  if (!files.length) return { at: 0, missing: [], extra: [], jargon: [], files };

  const banned = /色相|纯度|饱和|明度|焦点|笔触|画幅|母题|平涂|并置|图与底|灭点|视点|互补色|出锋|起稿|侧锋|湿接|纸纹|媒介|留白|视觉中心|灰阶|纵深|负边/;
  let at = 0;
  const missing = [], jargon = [];
  const seen = {};

  Object.keys(pool).forEach((dim) => {
    const dict = map[dim] || {};
    pool[dim].forEach((item) => {
      const p = dict[item.v];
      if (!p) { missing.push(dim + "｜" + item.v); return; }
      if (banned.test(p)) jargon.push(dim + "｜" + p);
      item.p = p;
      at++;
      seen[dim + "|" + item.v] = 1;
    });
  });

  const extra = [];
  Object.keys(map).forEach((dim) => {
    Object.keys(map[dim]).forEach((v) => {
      if (!seen[dim + "|" + v]) extra.push(dim + "｜" + v);
    });
  });

  return { at, missing, extra, jargon, files };
}

module.exports = { apply, loadPlain };

/* 直接运行：合并 → 写回 pool-full.json → 重新注入 index-v0.html（禁令池 + 术语表） */
if (require.main === module) {
  const file = path.join(__dirname, "src", "pool-full.json");
  const pool = JSON.parse(fs.readFileSync(file, "utf8"));
  const r = apply(pool);
  fs.writeFileSync(file, JSON.stringify(pool, null, 1));

  const glos = JSON.parse(fs.readFileSync(path.join(SRC, "glossary.json"), "utf8"));

  const html = path.join(__dirname, "index-v0.html");
  let h = fs.readFileSync(html, "utf8");
  const re = /\/\*BANS_START\*\/[\s\S]*?\/\*BANS_END\*\//;
  if (!re.test(h)) { console.error("未找到 BANS 标记"); process.exit(1); }
  h = h.replace(re, "/*BANS_START*/" + JSON.stringify(pool) + "/*BANS_END*/");

  const gre = /\/\*GLOSSARY_START\*\/[\s\S]*?\/\*GLOSSARY_END\*\//;
  if (!gre.test(h)) { console.error("未找到 GLOSSARY 标记"); process.exit(1); }
  h = h.replace(gre, "/*GLOSSARY_START*/var GLOSSARY = " + JSON.stringify(glos) + ";/*GLOSSARY_END*/");
  fs.writeFileSync(html, h);

  console.log("白话版合并：" + r.files.join(", "));
  console.log("术语表 " + Object.keys(glos).filter((k) => k.charAt(0) !== "_").length + " 条已注入");
  console.log("已覆盖 " + r.at + " 条；缺失 " + r.missing.length + " 条；多余 " + r.extra.length + " 条；残留行话 " + r.jargon.length + " 条");
  r.missing.slice(0, 8).forEach((x) => console.log("  缺失 " + x));
  r.extra.slice(0, 8).forEach((x) => console.log("  多余 " + x));
  r.jargon.slice(0, 8).forEach((x) => console.log("  行话 " + x));
  if (r.missing.length || r.extra.length) process.exitCode = 2;
}
