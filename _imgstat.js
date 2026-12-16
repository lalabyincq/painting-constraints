const fs = require("fs");
const h = fs.readFileSync("D:/绘画约束抽取器/index-v0.html", "utf8");
const i = h.indexOf("var IMGS = {");
const end = h.indexOf("/*IMGS_END*/");
const seg = h.slice(i + 11, end).trim().replace(/;$/, "");
const IMGS = JSON.parse(seg);

function jpegSize(buf) {
  let p = 2;
  while (p < buf.length) {
    if (buf[p] !== 0xff) { p++; continue; }
    const c = buf[p + 1];
    if (c >= 0xc0 && c <= 0xcf && c !== 0xc4 && c !== 0xc8 && c !== 0xcc) {
      return [buf.readUInt16BE(p + 7), buf.readUInt16BE(p + 5)];
    }
    p += 2 + buf.readUInt16BE(p + 2);
  }
  return null;
}

const keys = Object.keys(IMGS);
let total = 0;
const rows = keys.map((k) => {
  const b = Buffer.from(IMGS[k].split(",")[1], "base64");
  total += b.length;
  return [k, b.length, jpegSize(b)];
});
rows.forEach((r) => console.log(r[0], (r[1] / 1024).toFixed(1) + "KB", r[2] ? r[2].join("x") : "?"));
console.log("张数", keys.length, "合计", (total / 1024).toFixed(0) + "KB");
const widths = rows.map((r) => r[2] && r[2][0]).filter(Boolean);
console.log("宽度范围", Math.min(...widths), "-", Math.max(...widths));
