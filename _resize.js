/* 把 _img3 的高清图缩到指定边长、重编码，注入 index-v0.html 的 IMGS 块。
   用法：node _resize.js 600 66        （边长、JPEG 质量）
        node _resize.js 600 66 --dry  （只算体积不注入） */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const MAGICK = "C:/Program Files/ImageMagick-7.1.2-Q16-HDRI/magick.exe";
const SIDE = parseInt(process.argv[2] || "600", 10);
const Q = parseInt(process.argv[3] || "66", 10);
const DRY = process.argv.includes("--dry");

const srcDir = path.join(__dirname, "_img3");
const outDir = path.join(__dirname, "_img4");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const files = fs.readdirSync(srcDir).filter((f) => /\.jpg$/i.test(f)).sort();
if (!files.length) { console.error("_img3 里没有图"); process.exit(1); }

let total = 0;
const dims = [];
for (const f of files) {
  const out = path.join(outDir, f);
  execFileSync(MAGICK, [
    path.join(srcDir, f),
    "-auto-orient",
    "-resize", SIDE + "x" + SIDE + ">",
    "-strip",
    "-interlace", "Plane",
    "-sampling-factor", "4:2:0",
    "-quality", String(Q),
    out
  ]);
  const b = fs.statSync(out).size;
  total += b;
  const wh = execFileSync(MAGICK, ["identify", "-format", "%wx%h", out]).toString();
  dims.push([f, b, wh]);
}

dims.sort((a, b) => b[1] - a[1]);
console.log("边长 " + SIDE + "px 质量 " + Q + "：" + files.length + " 张，合计 " + (total / 1024).toFixed(0) + "KB");
console.log("最大的 5 张：" + dims.slice(0, 5).map((d) => d[0] + " " + (d[1] / 1024).toFixed(0) + "KB " + d[2]).join(" | "));
console.log("尺寸：" + dims.map((d) => d[2]).join(" "));

if (DRY) process.exit(0);

const IMGS = {};
files.forEach((f) => {
  const id = f.replace(/\.jpg$/i, "");
  IMGS[id] = "data:image/jpeg;base64," + fs.readFileSync(path.join(outDir, f)).toString("base64");
});
const html = path.join(__dirname, "index-v0.html");
let h = fs.readFileSync(html, "utf8");
const re = /\/\*IMGS_START\*\/[\s\S]*?\/\*IMGS_END\*\//;
if (!re.test(h)) { console.error("未找到 IMGS 标记"); process.exit(1); }
h = h.replace(re, "/*IMGS_START*/var IMGS = " + JSON.stringify(IMGS) + "/*IMGS_END*/");
fs.writeFileSync(html, h);
console.log("已注入 " + Object.keys(IMGS).length + " 张；index-v0.html " + (fs.statSync(html).size / 1024).toFixed(0) + "KB");
