/* 把 DIMS 拆成「维度元数据」+ 可注入的禁令池 BANS */
const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "index-v0.html");
let h = fs.readFileSync(file, "utf8");

if (/var BANS = /.test(h)) { console.log("已经拆分过，跳过"); process.exit(0); }

const re = /  var DIMS = (\[[\s\S]*?\n  \]);/;
const m = h.match(re);
if (!m) { console.log("未匹配 DIMS 块"); process.exit(1); }
const DIMS = eval("(" + m[1] + ")");
if (DIMS.length !== 13) { console.log("维度数异常 " + DIMS.length); process.exit(1); }

const meta = DIMS.map((d) =>
  '    { key: "' + d.key + '", layer: "' + d.layer + '", name: "' + d.name + '", items: [] }'
).join(",\n");

const block = "  var DIMS = [\n" + meta + "\n  ];\n\n" +
  "  /* 禁令池：由 _build_pool.js 注入，13 个维度 */\n" +
  "  var BANS = /*BANS_START*/{}/*BANS_END*/;\n" +
  "  DIMS.forEach(function (d) {\n" +
  "    var b = BANS[d.key];\n" +
  "    if (b && b.length) d.items = b;\n" +
  "  });";

h = h.replace(re, block);
fs.writeFileSync(file, h);

const total = DIMS.reduce((s, d) => s + d.items.length, 0);
console.log("DIMS 已拆成 " + DIMS.length + " 条元数据；原池 " + total + " 条已存入 src/pool-v0.json");
