/* 把 35 张缩略图与实测分布注入 index-v0.html */
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "_img", "s");
const files = fs.readdirSync(dir).filter((f) => /\.jpg$/i.test(f)).sort();
const IMGS = {};
for (const f of files) {
  const id = f.replace(/\.jpg$/i, "");
  IMGS[id] = "data:image/jpeg;base64," + fs.readFileSync(path.join(dir, f)).toString("base64");
}
const hist = JSON.parse(fs.readFileSync(path.join(__dirname, "_hist2.json"), "utf8"));
const PCT = {};
Object.keys(hist).forEach((k) => { PCT[k] = hist[k].pct; });

let h = fs.readFileSync(path.join(__dirname, "index-v0.html"), "utf8");
const before = h.length;

const reImg = /\/\*IMGS_START\*\/[\s\S]*?\/\*IMGS_END\*\//;
const rePct = /\/\*PCT_START\*\/[\s\S]*?\/\*PCT_END\*\//;
if (!reImg.test(h) || !rePct.test(h)) { console.log("未找到注入标记"); process.exit(1); }

h = h.replace(reImg, "/*IMGS_START*/var IMGS = " + JSON.stringify(IMGS) + "/*IMGS_END*/");
h = h.replace(rePct, "/*PCT_START*/var PCT = " + JSON.stringify(PCT) + "/*PCT_END*/");

fs.writeFileSync(path.join(__dirname, "index-v0.html"), h);
const after = fs.statSync(path.join(__dirname, "index-v0.html")).size;
console.log("图 " + Object.keys(IMGS).length + " 张，分布 " + Object.keys(PCT).length + " 组");
console.log("注入前 " + before + " 字节 → 注入后 " + after + " 字节（" + (after / 1024 / 1024).toFixed(2) + " MB）");
