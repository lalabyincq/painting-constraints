/* 用 ImageMagick 实测每张图的 5 级明度面积分布 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "_img", "s");
const files = fs.readdirSync(dir).filter((f) => /\.(jpg|jpeg|png)$/i.test(f)).sort();

const out = {};
for (const f of files) {
  const id = f.replace(/\.[^.]+$/, "");
  const raw = execFileSync("magick", [path.join(dir, f), "-colorspace", "Gray", "-depth", "8",
    "-format", "%c", "histogram:info:-"], { encoding: "utf8" });
  const counts = new Array(256).fill(0);
  raw.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*(\d+):\s*\((\d+)/);
    if (!m) return;
    counts[parseInt(m[2], 10)] = parseInt(m[1], 10);
  });
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) { console.log("SKIP " + id); continue; }
  // 5 级：0-50, 51-101, 102-152, 153-203, 204-255
  const bins = [0, 0, 0, 0, 0];
  for (let i = 0; i < 256; i++) bins[Math.min(4, Math.floor(i / 51))] += counts[i];
  const pct = bins.map((b) => +(b / total * 100).toFixed(1));
  let sum = 0;
  for (let i = 0; i < 5; i++) sum += (i + 1) * pct[i];
  const mean = +(sum / 100).toFixed(2);
  const used = pct.filter((p) => p >= 3).length;
  let lo = -1, hi = -1;
  for (let i = 0; i < 5; i++) { if (pct[i] >= 3) { if (lo < 0) lo = i; hi = i; } }
  let mode = 0;
  for (let i = 1; i < 5; i++) if (pct[i] > pct[mode]) mode = i;
  out[id] = { pct, mean, used, lo: lo + 1, hi: hi + 1, mode: mode + 1, px: total };
  console.log(id + "  " + JSON.stringify(pct) + "  重心 " + mean + "  用到 " + used + " 级  " + (lo + 1) + "→" + (hi + 1));
}
fs.writeFileSync(path.join(__dirname, "_hist2.json"), JSON.stringify(out, null, 1));
console.log("\n共 " + Object.keys(out).length + " 张");
