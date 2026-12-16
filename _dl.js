/* 下载 35 件作品的 240px 缩略图 */
const https = require("https");
const fs = require("fs");
const path = require("path");

const FILES = {
  w01: "File:Fan Kuan - Travelers Among Mountains and Streams - Google Art Project.jpg",
  w02: "File:The Great Wave off Kanagawa.jpg",
  w03: "File:Girl with a Pearl Earring.jpg",
  w04: "File:1c Wang Ximeng. A Thousand Li of Rivers and Mountains. (51,3x1191,5cm)1113. (section) Palace museum, Beijing.jpg",
  w05: "File:The Fighting Temeraire, JMW Turner, National Gallery.jpg",
  w06: "File:La vision après le sermon (Paul Gauguin).jpg",
  w07: "File:倪瓒 渔庄秋霁图轴.jpg",
  w08: "File:Pieter Bruegel the Elder, Hunters in the Snow (Winter).jpg",
  w09: "File:Albrecht Dürer - Hare, 1502 - Google Art Project.jpg",
  w10: "File:La nascita di Venere (Botticelli).jpg",
  w11: "File:Las Meninas 01.jpg",
  w12: "File:Liang Kai - Immortal in Splashed Ink.jpg",
  w13: "File:Claude Monet, Impression, soleil levant, 1872.jpg",
  w14: "File:Leonardo da Vinci (1452-1519) - The Last Supper (1495-1498).jpg",
  w15: "File:Gu Hongzhong's Night Revels 1 edit.jpg",
  w16: "File:The Nightwatch by Rembrandt - Rijksmuseum.jpg",
  w17: "File:The School of Athens by Raphael (Vatican).jpg",
  w18: "File:Hiroshige, Sudden shower over Shin-Ōhashi bridge and Atake, 1857.jpg",
  w19: "File:寒江独钓图.jpg",
  w20: 'File:Book cover "Point and Line to Plane" - 1926 - Wassily Kandisky.jpg',
  w21: "File:Kazimir Malewich, Black Square (1915).jpg",
  w22: "File:Hasegawa Tohaku, Pine Trees - low resolution.jpg",
  w23: "File:Mont Sainte-Victoire Philadelphia.JPG",
  w24: "File:Pommes et oranges, par Paul Cézanne, musée d'Orsay.jpg",
  w25: "File:Vincent van Gogh - The Bedroom - 1926.417 - Art Institute of Chicago.jpg",
  w26: "File:Kazimir Malevich, 1915, Black Suprematic Square, oil on linen canvas, 79.5 x 79.5 cm, Tretyakov Gallery, Moscow.jpg",
  w27: "File:A Sunday Afternoon on the Island of La Grande Jatte.jpg",
  w28: "File:Piet Mondriaan, 1930 - Mondrian Composition II in Red, Blue, and Yellow.jpg",
  w29: "File:Red Fuji southern wind clear morning.jpg",
  w30: "File:Vincent Van Gogh - Wheatfield with Crows.jpg",
  w31: "File:Zhao Meng Fu Elegant Rocks and Sparse Trees.jpg",
  w32: "File:J.M.W. Turner – Snow Storm - Steam-Boat off a Harbour's Mouth.jpg",
  w33: "File:Guo Xi - Early Spring (large).jpg",
  w34: "File:Irises screen 2.jpg",
  w35: "File:Anban Album Bird Bada shanren.jpg"
};

function get(url, binary) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": "constraint-tool/1.0 (local educational build)" } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
        return get(r.headers.location, binary).then(resolve, reject);
      }
      const chunks = [];
      r.on("data", (c) => chunks.push(c));
      r.on("end", () => resolve({ status: r.statusCode, body: binary ? Buffer.concat(chunks) : Buffer.concat(chunks).toString("utf8") }));
    }).on("error", reject);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const dir = path.join(__dirname, "_img");
  fs.mkdirSync(dir, { recursive: true });
  const manifest = {};
  let ok = 0, bad = 0;
  const todo = process.argv[2] ? process.argv[2].split(",") : Object.keys(FILES);
  for (const id of todo) {
    const title = FILES[id];
    const api = "https://commons.wikimedia.org/w/api.php?action=query&titles=" +
      encodeURIComponent(title) + "&prop=imageinfo&iiprop=url|mime&iiurlwidth=240&format=json";
    let thumb = "", mime = "";
    for (let a = 1; a <= 6; a++) {
      try {
        const r = await get(api, false);
        const j = JSON.parse(r.body);
        const p = Object.values(j.query.pages)[0];
        const ii = p && p.imageinfo && p.imageinfo[0];
        if (ii && ii.thumburl) { thumb = ii.thumburl; mime = ii.mime; break; }
        throw new Error("无缩略图");
      } catch (e) {
        if (a === 6) { console.log("FAIL " + id + " " + e.message); }
        await sleep(4000 * a);
      }
    }
    if (!thumb) { bad++; continue; }
    try {
      const img = await get(thumb, true);
      const ext = /png/.test(mime) ? "png" : "jpg";
      const fp = path.join(dir, id + "." + ext);
      fs.writeFileSync(fp, img.body);
      manifest[id] = { file: title, ext: ext, bytes: img.body.length };
      ok++;
      console.log("OK   " + id + "  " + img.body.length + " 字节  " + title.slice(0, 60));
    } catch (e) { bad++; console.log("FAIL " + id + " 下载失败 " + e.message); }
    await sleep(2500);
  }
  fs.writeFileSync("_manifest.json", JSON.stringify(manifest, null, 2));
  const total = Object.values(manifest).reduce((s, m) => s + m.bytes, 0);
  console.log("\n成功 " + ok + " / 失败 " + bad + " / 总字节 " + total);
})();
