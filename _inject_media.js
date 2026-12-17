/* 把 src/media-v2.json（26 种画材 × 10 项能力，2026-12-17 起含 fill）注入 index-v0.html 的 MEDIA 块。
   注意：index-v0.html 已冻结（v1 留档仍 9 项），重注入只对 v2 生成器 _build_v2.js 有意义。 */
const fs = require("fs");
const path = require("path");

const root = __dirname;
const media = JSON.parse(fs.readFileSync(path.join(root, "src/media-v2.json"), "utf8"));
const CAP_KEYS = ["hue", "mix", "opaque", "glaze", "wet", "press", "erase", "white", "liquid", "fill"];

const bad = [];
media.forEach((m) => {
  if (!m.key || !m.name) bad.push("缺 key/name");
  Object.keys(m.caps).forEach((k) => { if (!CAP_KEYS.includes(k)) bad.push(m.key + " 未知能力 " + k); });
  Object.keys(CAP_KEYS).forEach((k) => {
    if (typeof m.caps[CAP_KEYS[k]] !== "boolean") bad.push(m.key + " caps." + CAP_KEYS[k] + " 非布尔");
  });
});
const keys = media.map((m) => m.key);
const dupKey = keys.filter((k, i) => keys.indexOf(k) !== i);
if (dupKey.length) bad.push("重复 key: " + dupKey.join(","));
if (bad.length) { console.error("数据不合规：\n" + bad.join("\n")); process.exit(1); }

function row(m) {
  const caps = CAP_KEYS.filter((k) => m.caps[k]);
  return "    { key: " + JSON.stringify(m.key) +
    ", name: " + JSON.stringify(m.name) +
    ", group: " + JSON.stringify(m.group) +
    ", note: " + JSON.stringify(m.note || "") +
    ", caps: [" + caps.map((c) => JSON.stringify(c)).join(", ") + "] }";
}

const lines = [];
lines.push("  /*MEDIA_DATA_START*/");
lines.push('  var ANY = { key: "any", name: "不限", group: "", note: "不挑画材：13 个维度全部参与抽取", caps: ALL_CAPS.slice() };');
lines.push("  var MEDIA = [");
lines.push("    ANY,");
lines.push(media.map(row).join(",\n"));
lines.push("  ];");
lines.push("  /*MEDIA_DATA_END*/");

const block = lines.join("\n");
const file = path.join(root, "index-v0.html");
let html = fs.readFileSync(file, "utf8");
const re = /\/\*MEDIA_DATA_START\*\/[\s\S]*?\/\*MEDIA_DATA_END\*\//;
if (re.test(html)) {
  html = html.replace(re, block);
} else {
  // 首次注入：用旧的手写 MEDIA 数组替换掉
  const old = /  var MEDIA = \[\n[\s\S]*?\n  \];/;
  if (!old.test(html)) { console.error("找不到旧 MEDIA 数组，无法注入"); process.exit(1); }
  html = html.replace(old, block);
}
fs.writeFileSync(file, html);
const total = media.length;
console.log("注入完成：MEDIA = 不限 + " + total + " 种画材（" + CAP_KEYS.length + " 项能力）");
const groups = [];
media.forEach((m) => { if (!groups.includes(m.group)) groups.push(m.group); });
console.log("分组：" + groups.map((g) => g + " " + media.filter((m) => m.group === g).length).join(" / "));
