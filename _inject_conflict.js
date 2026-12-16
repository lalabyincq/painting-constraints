/* 把 src/conflicts.json 注入 index-v0.html 的 CONFLICT 标记（幂等可重跑） */
const fs = require("fs");
const path = require("path");
const dir = __dirname;
const cf = JSON.parse(fs.readFileSync(path.join(dir, "src", "conflicts.json"), "utf8"));
const slim = { g: cf.groups.map((x) => x.items), s: cf.stars.map((x) => ({ one: x.one, vs: x.vs })) };
const payload = JSON.stringify(slim);
const html = path.join(dir, "index-v0.html");
let h = fs.readFileSync(html, "utf8");

if (!/\/\*CONFLICT_START\*\//.test(h)) {
  const anchor = "/*BANS_END*/";
  if (h.indexOf(anchor) < 0) { console.error("未找到 BANS_END 锚点"); process.exit(1); }
  h = h.replace(anchor, anchor + "\n/*CONFLICT_START*//*CONFLICT_END*/");
}
h = h.replace(/\/\*CONFLICT_START\*\/[\s\S]*?\/\*CONFLICT_END\*\//,
  "/*CONFLICT_START*/var CF = " + payload + ";\n/*CONFLICT_END*/");
fs.writeFileSync(html, h);
console.log("冲突组 " + slim.g.length + " + 星型 " + slim.s.length + "，涉及 " +
  new Set(slim.g.flat().concat(slim.s.flatMap((x) => [x.one].concat(x.vs)))).size + " 条禁令，" +
  (payload.length / 1024).toFixed(1) + " KB");
