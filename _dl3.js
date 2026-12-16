/* 下载 35 件作品的高清缩略图（默认边长 900px），存 _img3/
   复用 _dl.js 里的 FILES 清单，避免手抄。 */
const https = require("https");
const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "_dl.js"), "utf8");
const m = src.match(/const FILES = \{[\s\S]*?\n\};/);
if (!m) { console.error("取不到 FILES"); process.exit(1); }
const FILES = eval("(" + m[0].replace(/^const FILES = /, "").replace(/;$/, "") + ")");

const WIDTH = parseInt(process.argv[2] || "900", 10);
const OUT = path.join(__dirname, "_img3");
fs.mkdirSync(OUT, { recursive: true });

function get(url, binary) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": "constraint-tool/1.0 (local educational build)" }, timeout: 20000 }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
        return get(r.headers.location, binary).then(resolve, reject);
      }
      const chunks = [];
      r.on("data", (c) => chunks.push(c));
      r.on("end", () => resolve({ status: r.statusCode, body: binary ? Buffer.concat(chunks) : Buffer.concat(chunks).toString("utf8") }));
    }).on("error", reject).on("timeout", function () { this.destroy(new Error("timeout")); });
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const todo = process.argv[3] ? process.argv[3].split(",") : Object.keys(FILES);
  let ok = 0, bad = 0, bytes = 0;
  for (const id of todo) {
    const title = FILES[id];
    const api = "https://commons.wikimedia.org/w/api.php?action=query&titles=" +
      encodeURIComponent(title) + "&prop=imageinfo&iiprop=url|mime&iiurlwidth=" + WIDTH + "&format=json";
    let thumb = null;
    for (let a = 1; a <= 5; a++) {
      try {
        const r = await get(api, false);
        const j = JSON.parse(r.body);
        const p = Object.values(j.query.pages)[0];
        const ii = p && p.imageinfo && p.imageinfo[0];
        if (ii && ii.thumburl) { thumb = ii.thumburl.split("?")[0]; break; }
        throw new Error("无缩略图");
      } catch (e) {
        if (a === 5) console.log("FAIL " + id + " " + e.message);
        await sleep(3000 * a);
      }
    }
    if (!thumb) { bad++; continue; }
    try {
      const img = await get(thumb, true);
      fs.writeFileSync(path.join(OUT, id + ".jpg"), img.body);
      bytes += img.body.length; ok++;
      console.log("OK   " + id + "  " + (img.body.length / 1024).toFixed(0) + "KB  " + thumb.split("/").pop().slice(0, 60));
    } catch (e) { bad++; console.log("FAIL " + id + " " + e.message); }
    await sleep(1200);
  }
  console.log("\n宽 " + WIDTH + "px：成功 " + ok + " / 失败 " + bad + " / 合计 " + (bytes / 1024 / 1024).toFixed(2) + "MB");
})();
