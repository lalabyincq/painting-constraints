/* 把「查：」自测句合进 src/v2/examples.json（替换原来的「试：」占位句） */
const fs = require("fs");
const path = require("path");
const dir = __dirname;
const pool = JSON.parse(fs.readFileSync(path.join(dir, "src", "pool-full.json"), "utf8"));
const ex = JSON.parse(fs.readFileSync(path.join(dir, "src", "v2", "examples.json"), "utf8"));
const checks = JSON.parse(fs.readFileSync(path.join(dir, "src", "v2", "checks.json"), "utf8"));
let replaced = 0, miss = [], extra = [], over = [];
Object.keys(pool).forEach((d) => pool[d].forEach((it) => {
  const cur = ex[d][it.v];
  if (/^试：/.test(cur)) {
    const c = (checks[d] || {})[it.v];
    if (!c) { miss.push(d + "|" + it.v); return; }
    if (c.length > 24) over.push(c.length + " " + c);
    ex[d][it.v] = c; replaced++;
  }
}));
Object.keys(checks).forEach((d) => Object.keys(checks[d]).forEach((v) => {
  if (!ex[d] || ex[d][v] === undefined) extra.push(d + "|" + v);
}));
fs.writeFileSync(path.join(dir, "src", "v2", "examples.json"), JSON.stringify(ex, null, 2) + "\n");
console.log("替换", replaced, "缺", miss.length, "多余", extra.length, "超长", over.length);
if (miss.length) console.log("缺:", miss.slice(0, 10));
if (extra.length) console.log("多:", extra.slice(0, 10));
if (over.length) console.log("长:", over.slice(0, 10));
