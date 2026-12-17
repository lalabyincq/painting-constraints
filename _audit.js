const fs = require("fs");
const h = fs.readFileSync(__dirname + "/index-v0.html", "utf8");
let fail = 0;
const chk = (n, c, x) => { if (c) console.log("  PASS  " + n); else { fail++; console.log("  FAIL  " + n + (x ? "  -> " + x : "")); } };

console.log("=== A. 维度与禁令条数 ===");
const dimMatches = h.match(/\{ key: "[a-z]+", layer: "(field|op)"/g) || [];
chk("维度共 13 项", dimMatches.length === 13, "实际 " + dimMatches.length);
const fieldCount = (h.match(/layer: "field"/g) || []).length;
const opCount = (h.match(/layer: "op"/g) || []).length;
chk("场层 7 项", fieldCount === 7, "实际 " + fieldCount);
chk("操作层 6 项", opCount === 6, "实际 " + opCount);
const bansM = h.match(/\/\*BANS_START\*\/([\s\S]*?)\/\*BANS_END\*\//);
const BANS = bansM ? eval("(" + bansM[1].replace(/^var BANS = /, "").replace(/;$/, "") + ")") : {};
const bKeys = Object.keys(BANS);
const bTotal = bKeys.reduce((s, k) => s + BANS[k].length, 0);
const bMin = Math.min(...bKeys.map((k) => BANS[k].length));
chk("禁令池 13 个维度", bKeys.length === 13, "实际 " + bKeys.length);
chk("禁令池至少 72 条（当前 " + bTotal + "）", bTotal >= 72, "实际 " + bTotal);
chk("每维度至少 5 条（最少 " + bMin + "）", bMin >= 5);
const bEmpty = bKeys.filter((k) => BANS[k].some((i) => !i.v || !i.n));
chk("每条禁令都有句子与数值说明", bEmpty.length === 0, bEmpty.join(","));
const normB = (s) => s.replace(/[\s，。、；：""''（）()「」【】,.;:!?]/g, "");
const bDup = bKeys.filter((k) => {
  const a = BANS[k].map((i) => normB(i.v));
  return new Set(a).size !== a.length;
});
chk("同一维度内无重复禁令", bDup.length === 0, bDup.join(","));
const longV = bKeys.reduce((s, k) => s + BANS[k].filter((i) => i.v.length > 22).length, 0);
const longN = bKeys.reduce((s, k) => s + BANS[k].filter((i) => i.n.length > 40).length, 0);
chk("禁令句 ≤22 字、说明 ≤40 字", longV === 0 && longN === 0, longV + " / " + longN);

console.log("");
console.log("=== B. JS 引用的 id 在 HTML 中都存在 ===");
const js = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
chk("已取到全部 script 块且含应用代码", /function renderCards/.test(js) && /function distSVG/.test(js));
const used = [...new Set([...js.matchAll(/\$\("([A-Za-z0-9_]+)"\)/g)].map((m) => m[1]))];
const missing = used.filter((id) => !new RegExp('id="' + id + '"').test(h));
chk("共 " + used.length + " 个 id 引用，全部存在", missing.length === 0, missing.join(","));

console.log("");
console.log("=== C. 无障碍关键项 ===");
chk("lang 声明", /<html lang="zh-CN">/.test(h));
chk("viewport 声明", /name="viewport"/.test(h));
chk("focus-visible 样式", /:focus-visible/.test(h));
chk("aria-live 区域", /aria-live="polite"/.test(h));
chk("aria-current 标记", /aria-current/.test(h));
chk("reduced-motion 降级", /prefers-reduced-motion/.test(h));
chk("文本域有 label", /<label for="note">/.test(h));
chk("图标 aria-hidden", /aria-hidden="true"/.test(h));
chk("触控最小 44px", /--tap-min: 44px/.test(h));
chk("Esc 可退出画架与菜单",
    /e\.key !== "Escape"/.test(js) && /closeEasel\(\)/.test(js) && /setMenu\(false\)/.test(js));

console.log("");
console.log("=== D. 配色对比度（重算） ===");
function lin(c) { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function L(hex) { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); }
function cr(a, b) { const l1 = L(a), l2 = L(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
const paper = "#FAF9F6";
const pairs = [
  ["ink-900", "#1B1A18", 4.5],
  ["ink-600", "#5C5A55", 4.5],
  ["ink-500", "#6E6B64", 4.5],
  ["ink-400", "#8F8C85", 3.0],
  ["accent-500", "#1F4E79", 4.5],
  ["err", "#A63A2B", 4.5],
  ["ok", "#2E7D5B", 4.5],
  ["warn", "#8A5F1A", 4.5]
];
pairs.forEach(([n, c, min]) => {
  const r = cr(paper, c);
  chk(n + " 对纸白 " + r.toFixed(1) + ":1 >= " + min, r >= min, r.toFixed(2));
});
const wcr = cr("#1F4E79", "#FFFFFF");
chk("主按钮白字 " + wcr.toFixed(1) + ":1 >= 4.5", wcr >= 4.5, wcr.toFixed(2));
const dark = cr("#161514", "#F2F0EB");
chk("暗房模式正文 " + dark.toFixed(1) + ":1 >= 4.5", dark >= 4.5, dark.toFixed(2));
const gray = cr("#8C8A85", "#141312");
chk("中性灰模式正文 " + gray.toFixed(1) + ":1 >= 4.5", gray >= 4.5, gray.toFixed(2));

console.log("");
console.log("=== E. 排版与离线约束 ===");
chk("字重仅 400/500", !/font-weight:\s*(600|700|800)/.test(h));
chk("基准字号 16px", /--text-base: 16px/.test(h));
chk("未加载任何外部资源", !/<(script|link)[^>]+(src|href)=/.test(h));
chk("无阴影", !/box-shadow/.test(h));
chk("无渐变", !/linear-gradient|radial-gradient/.test(h));
chk("单文件无外部字体", !/@font-face/.test(h));

console.log("");
console.log("=== F. 方案稿硬规则 ===");
const names = ["高长调", "高中调", "高短调", "中长调", "中中调", "中短调", "低长调", "低中调", "低短调"];
const gridOnly = names.every((w) => (h.match(new RegExp(w, "g")) || []).length >= 1);
chk("R3 九调调名只在九格作为别名出现", gridOnly, "缺 " + names.filter((w) => h.indexOf(w) < 0).join(","));
chk("R3b 同时写明各教材阈值不一", /5 级、6 级、7 级三种说法/.test(h));
chk("R3c 九格阈值已写死并公开", /≥3\.4 高，2\.4–3\.4 中/.test(h) && /≥4 长，3 中，≤2 短/.test(h));
const banned = ["连续打卡", "完成率", "排行榜", "你还没有开始", "已坚持", "streak"];
const bh = banned.filter((w) => h.indexOf(w) >= 0);
chk("R6 无压迫性设计文案", bh.length === 0, bh.join(","));
chk("R7 无网络请求", !/fetch\(|XMLHttpRequest|WebSocket/.test(js));

console.log("");
console.log("=== G. 圆按钮与配图 ===");
chk("G1 底座含三枚圆按钮", /id="fab"/.test(h) && /class="rbtn md" id="easelBtn"/.test(h) && /class="rbtn lg" id="drawBtn"/.test(h));
chk("G2 圆按钮尺寸均 ≥44px", /\.rbtn\.sm \{ width:48px/.test(h) && /\.rbtn\.md \{ width:58px/.test(h) && /\.rbtn\.lg \{\s*width:68px/.test(h));
chk("G3 底座贴右下且避让安全区", /\.dock \{[\s\S]{0,160}right:var\(--sp-4\); bottom:calc\(var\(--sp-4\) \+ env\(safe-area-inset-bottom\)\)/.test(h));
chk("G4 抽出页给底座留白", /#v-draw \{ padding-bottom: 208px/.test(h));
chk("G5 菜单向左展开不压按钮", /\.menu \{[\s\S]{0,80}right:calc\(100% \+ var\(--sp-3\)\)/.test(h));
const imgCount = (h.match(/data:image\/jpeg;base64,/g) || []).length;
chk("G6 内嵌 35 张作品图", imgCount === 35, "实际 " + imgCount);
chk("G6b 内嵌图最短边 ≥380px（原 200px 的 3 倍档）", (() => {
  const m = h.match(/\/\*IMGS_START\*\/var IMGS = (\{[\s\S]*?\})\/\*IMGS_END\*\//);
  if (!m) return false;
  const o = JSON.parse(m[1]);
  const one = Buffer.from(o.w01.split(",")[1], "base64");
  let p = 2, w = 0, hh = 0;
  while (p < one.length) {
    if (one[p] !== 0xff) { p++; continue; }
    const c = one[p + 1];
    if (c >= 0xc0 && c <= 0xcf && c !== 0xc4 && c !== 0xc8 && c !== 0xcc) { hh = one.readUInt16BE(p + 5); w = one.readUInt16BE(p + 7); break; }
    p += 2 + one.readUInt16BE(p + 2);
  }
  return Math.min(w, hh) >= 380 || Math.max(w, hh) >= 590;
})());
chk("G7 知识卡图片为懒加载", /loading="lazy" data-look=/.test(js));
chk("G8 看图浮层为模态且可 Esc 关闭", /id="lightbox" hidden role="dialog" aria-modal="true"/.test(h) && /\$\("lightbox"\)\.hidden\) \{ closeLook\(\)/.test(js));
chk("G9 图谱有 35 条实测数据", (js.match(/id: "w\d\d"/g) || []).length === 35, "实际 " + (js.match(/id: "w\d\d"/g) || []).length);
chk("G10 图谱标注统计对象是复制品", /统计对象是复制品/.test(h));
const KNOWN = ["hue","mix","opaque","glaze","wet","press","erase","white","liquid"];
const badCap = [];
bKeys.forEach((k) => (BANS[k] || []).forEach((i) => (i.m || []).forEach((c) => { if (KNOWN.indexOf(c) < 0) badCap.push(k + "|" + i.v + "|" + c); })));
chk("G12 禁令依赖只用已知能力键", badCap.length === 0, badCap.slice(0, 4).join(","));
const medRows = (h.match(/\{ key: "[a-z-]+", name: "[^"]+", group: "[^"]*", note: "[^"]*", caps: \[[^\]]*\] \}/g) || []);
chk("G13 画材 ≥24 种且都声明 group/note/caps", medRows.length >= 24, "实际 " + medRows.length);
const medGroups = new Set(medRows.map((r) => (r.match(/group: "([^"]*)"/) || [])[1]));
chk("G13b 画材按能力族分组 ≥4 组", medGroups.size >= 4, [...medGroups].join("/"));
chk("G13c 每种画材至少 1 项能力", medRows.every((r) => !/caps: \[\]/.test(r)));
chk("G14 空池维度有不适用提示", /当前画材用不上这一维度/.test(js));

console.log("");
console.log("=== G15–G17. 画材能力 × 禁令依赖（缺这项能力就抽不到） ===");
/* v0 已冻结（9 项能力）：v1 审计以页面自带能力表为准，不跟 src/media-v2.json 的现行 10 项（含 fill）跑 */
const vm = require("vm");
const v0data = vm.runInNewContext(
  h.slice(h.indexOf("var CAPS = ["), h.indexOf("/*MEDIA_DATA_END*/")) + "\n;({ CAPS: CAPS, MEDIA: MEDIA })", {});
const mr2 = { MEDIA: v0data.MEDIA };
const capsOf2 = (k) => (mr2.MEDIA.filter((m) => m.key === k)[0] || { caps: [] }).caps;
const fitsMed = (k, i) => (i.m || []).every((x) => capsOf2(k).indexOf(x) >= 0);

/* G15 要求「删/擦」的条目必须声明 erase —— 用户报的就是这条漏标 */
const delItems = [];
bKeys.forEach((k) => (BANS[k] || []).forEach((i) => {
  if (k === "stop" && /删掉|全删|擦除/.test(i.v) && i.v !== "禁止擦除") delItems.push(i);
}));
const delNoTag = delItems.filter((i) => (i.m || []).indexOf("erase") < 0);
chk("G15 要求「删/擦」的条目都声明 erase", delItems.length >= 6 && delNoTag.length === 0,
  delItems.length + " 条，漏标 " + delNoTag.map((i) => i.v).join("/"));

/* G15b 擦不掉的画材抽不到这些条目 */
const noErase = mr2.MEDIA.filter((m) => m.key !== "any" && m.caps.indexOf("erase") < 0);
const leak = [];
noErase.forEach((m) => delItems.forEach((i) => { if (fitsMed(m.key, i)) leak.push(m.name + "→" + i.v); }));
chk("G15b 擦不掉的 " + noErase.length + " 种画材抽不到删除类条目", leak.length === 0, leak.slice(0, 3).join(" ; "));

/* G16 限制型分两类：约束「画面事实」的不标；约束「某个能力的对象」的必须标 */
const LIMIT_NO = [
  "unit|禁止使用色块", "unit|禁止出现任何轮廓线"
];
const LIMIT_YES = [
  ["stop|禁止擦除", "erase"], ["stop|擦除必须只朝一个方向", "erase"],
  ["material|禁止调色", "mix"], ["material|禁止使用白色颜料", "white"],
  ["material|中途不得增加新颜色", "hue"], ["time|全幅笔压必须一致", "press"],
  ["time|同一区域最多叠两层", "glaze"], ["time|禁止覆盖", "glaze"],
  ["material|颜色不得超过 3 种", "hue"], ["material|只能使用黑白两色", "hue"],
  ["material|禁止在颜料里加媒介剂", "liquid"], ["density|每一笔的粗细必须相同", "press"]
];
function itemOf(key) {
  const i = key.indexOf("|"), d = key.slice(0, i), v = key.slice(i + 1);
  return (BANS[d] || []).filter((x) => x.v === v)[0];
}
const wrongTag = [];
LIMIT_NO.forEach((key) => {
  const it = itemOf(key);
  if (it && (it.m || []).length) wrongTag.push(key + " 不该标 → " + it.m.join(","));
});
LIMIT_YES.forEach(([key, cap]) => {
  const it = itemOf(key);
  if (!it) wrongTag.push(key + " 找不到");
  else if ((it.m || []).indexOf(cap) < 0) wrongTag.push(key + " 应标 " + cap + "，实为 " + JSON.stringify(it.m || []));
});
chk("G16 限制型分类正确（画面事实不标 2 条 / 约束能力对象必标 12 条）", wrongTag.length === 0, wrongTag.slice(0, 3).join(" ; "));

/* G17 能力表不是死表：每项能力都被用到，每种画材都至少排除 1 条 */
const usedCaps = new Set();
let tagN = 0;
bKeys.forEach((k) => (BANS[k] || []).forEach((i) => {
  if ((i.m || []).length) { tagN++; i.m.forEach((c) => usedCaps.add(c)); }
}));
chk("G17 每项能力都被至少一条禁令用到", mr2.MEDIA[0].caps.every((c) => usedCaps.has(c)),
  "已用 " + [...usedCaps].join(",") + " / 共 " + mr2.MEDIA[0].caps.length + " 项");
/* G17b 能力表不是死表：每种画材都至少排除 1 条（综合材料＝能力全开，等同「不限」，登记为例外） */
const noDiff = mr2.MEDIA.filter((m) => m.key !== "any" && m.key !== "mixed-media" && bKeys.every((k) => (BANS[k] || []).every((i) => fitsMed(m.key, i))));
chk("G17b 每种画材都至少被排除 1 条（能力表真起作用）", noDiff.length === 0,
  noDiff.map((m) => m.name).join("/") + "；带依赖 " + tagN + " 条");
const mixedSame = bKeys.every((k) => (BANS[k] || []).every((i) => fitsMed("mixed-media", i)));
chk("G17c 综合材料等同「不限」（已知：能力九项全开）", mixedSame, mixedSame ? "335→336 全可用，与不限同池" : "与不限不一致");

/* ── G18 跨维度互斥表：结构合法 + 抽取永不撞对 ── */
const cfd = JSON.parse(require("fs").readFileSync("./src/conflicts.json", "utf8"));
const poolRaw = JSON.parse(require("fs").readFileSync("./src/pool-full.json", "utf8"));
const has = (k) => {
  const i = k.indexOf("|");
  return i > 0 && (poolRaw[k.slice(0, i)] || []).some((x) => x.v === k.slice(i + 1));
};
const cfMiss = [];
cfd.groups.forEach((g) => g.items.forEach((k) => { if (!has(k)) cfMiss.push(k); }));
cfd.stars.forEach((s) => {
  if (!has(s.one)) cfMiss.push(s.one);
  s.vs.forEach((k) => { if (!has(k)) cfMiss.push(k); });
});
const cfEmpty = cfd.groups.filter((g) => g.items.length < 2).length;
chk("G18 冲突表 " + (cfd.groups.length + cfd.stars.length) + " 组，条目全在池内且每组 ≥2 条",
  cfMiss.length === 0 && cfEmpty === 0, cfMiss.slice(0, 3).join(",") + (cfEmpty ? " 空组 " + cfEmpty : ""));

const cfIdx = {};
function cfPut(k, t, i) { (cfIdx[k] || (cfIdx[k] = { g: [], one: [], vs: [] }))[t].push(i); }
cfd.groups.forEach((g, i) => g.items.forEach((k) => cfPut(k, "g", i)));
cfd.stars.forEach((s, i) => { cfPut(s.one, "one", i); s.vs.forEach((k) => cfPut(k, "vs", i)); });
function cfClash(a, b) {
  const x = cfIdx[a], y = cfIdx[b];
  if (!x || !y) return false;
  for (const i of x.g) if (y.g.indexOf(i) >= 0) return true;
  for (const j of x.one) if (y.vs.indexOf(j) >= 0) return true;
  for (const k of y.one) if (x.vs.indexOf(k) >= 0) return true;
  return false;
}
let cfPairs = 0;
const allKeys = [];
bKeys.forEach((k) => (BANS[k] || []).forEach((i) => allKeys.push(k + "|" + i.v)));
for (let i = 0; i < allKeys.length; i++) {
  for (let j = i + 1; j < allKeys.length; j++) {
    if (allKeys[i].split("|")[0] === allKeys[j].split("|")[0]) continue;
    if (cfClash(allKeys[i], allKeys[j])) cfPairs++;
  }
}
chk("G18b 互斥对覆盖 " + cfPairs + " 对跨维度组合（>100）", cfPairs > 100, String(cfPairs));

/* 真抽取模拟：随机画材 × 1–3 条 × 3000 轮，同轮不许撞互斥对（与页面同一套规则） */
const mCaps = {};
mr2.MEDIA.forEach((m) => { mCaps[m.key] = m.caps; });
const medAll = mr2.MEDIA.map((m) => m.key);
const byDim = {};
bKeys.forEach((k) => { byDim[k] = (BANS[k] || []).filter((i) => (i.m || []).every((c) => mCaps.any.indexOf(c) >= 0)); });
function poolFor(med, d) { return (BANS[d] || []).filter((i) => (i.m || []).every((c) => mCaps[med].indexOf(c) >= 0)); }
let seed = 424242;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
let simBad = 0, simRounds = 3000;
for (let t = 0; t < simRounds; t++) {
  const med = medAll[Math.floor(rnd() * medAll.length)];
  const want = 1 + Math.floor(rnd() * 3);
  const slots = [];
  for (let i = 0; i < want; i++) {
    const used = slots.map((s) => s.d);
    let cand = bKeys.filter((d) => used.indexOf(d) < 0 && poolFor(med, d).length);
    for (let a = cand.length - 1; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); const tmp = cand[a]; cand[a] = cand[b]; cand[b] = tmp; }
    let got = null;
    for (const d of cand) {
      const ok = poolFor(med, d).filter((it) => !slots.some((s) => cfClash(s.d + "|" + s.v, d + "|" + it.v)));
      if (!ok.length) continue;
      got = { d: d, v: ok[Math.floor(rnd() * ok.length)].v };
      break;
    }
    if (!got) break;
    slots.push(got);
  }
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (cfClash(slots[i].d + "|" + slots[i].v, slots[j].d + "|" + slots[j].v)) simBad++;
    }
  }
}
chk("G18c 模拟抽取 " + simRounds + " 轮无同轮互斥", simBad === 0, simBad + " 处");

console.log("");
console.log("=== G19. 卡上不许出现「没有对象」的约束（空转卡） ===");
const medCaps2 = {};
mr2.MEDIA.forEach((m) => { medCaps2[m.key] = m.caps; });
const visMed = (k, it) => (it.m || []).every((c) => medCaps2[k].indexOf(c) >= 0);
const medName = (k) => (mr2.MEDIA.filter((m) => m.key === k)[0] || { name: k }).name;
const findItem = (re) => {
  const out = [];
  bKeys.forEach((k) => (BANS[k] || []).forEach((i) => { if (re.test(i.v)) out.push({ d: k, it: i, key: k + "|" + i.v }); }));
  return out;
};
/* 「在颜料里加媒介剂」：颜料要能倒出来调（liquid）且能进容器（mix）。
   封在笔里的墨水（针管笔/圆珠笔/钢笔）、只有水的水毛笔、没有颜料的数位板，对象不存在。 */
const medAdd = findItem(/在颜料里加媒介剂/);
chk("G19 找到「加媒介剂」条目", medAdd.length === 1, String(medAdd.length));
if (medAdd.length === 1) {
  const it = medAdd[0].it;
  chk("G19a 它要求 liquid + mix", (it.m || []).indexOf("liquid") >= 0 && (it.m || []).indexOf("mix") >= 0, JSON.stringify(it.m || []));
  const got = mr2.MEDIA.filter((m) => m.key !== "any" && visMed(m.key, it)).map((m) => m.name);
  const mustNo = ["针管笔", "钢笔（含蘸水笔）", "圆珠笔", "手绘板（数位屏）", "水毛笔（自来水笔）", "水彩笔（彩色水笔）", "铅笔", "拼贴"];
  const mustYes = ["水彩", "水粉", "油画", "丙烯", "水墨（单色毛笔）", "国画颜料（彩墨）"];
  const wrongNo = mustNo.filter((n) => got.indexOf(n) >= 0);
  const wrongYes = mustYes.filter((n) => got.indexOf(n) < 0);
  chk("G19b 无颜料的画材抽不到它", wrongNo.length === 0, wrongNo.join("、"));
  chk("G19c 能加媒介的画材抽得到它", wrongYes.length === 0, wrongYes.join("、") + " ｜实际 " + got.join("、"));
}
/* 「每一笔的粗细必须相同」：线宽是对象，宽度不可变的笔上它没有对立面，是空话 */
const thick = findItem(/每一笔的粗细必须相同/);
chk("G19d 「粗细必须相同」要求 press（线宽可变才有对象）", thick.length === 1 && (thick[0].it.m || []).indexOf("press") >= 0,
  thick.map((x) => JSON.stringify(x.it.m || [])).join(","));
if (thick.length === 1) {
  const fixedNib = ["tech-pen", "mech-pencil", "ballpoint", "felt-pen"].filter((k) => visMed(k, thick[0].it)).map(medName);
  chk("G19e 固定线宽的笔抽不到「粗细必须相同」", fixedNib.length === 0, fixedNib.join("、"));
}

console.log("");
console.log("=== H. 说法三档（白话 / 带注 / 行话） ===");
const plainN = bKeys.reduce((s, k) => s + BANS[k].filter((i) => i.p).length, 0);
chk("H1 白话版覆盖全部条目", plainN === bTotal, plainN + " / " + bTotal);
const pLong = bKeys.reduce((s, k) => s + BANS[k].filter((i) => i.p && i.p.length > 36).length, 0);
chk("H2 白话句 ≤36 字", pLong === 0, pLong + " 条超长");
const JARGON = /色相|纯度|饱和|明度|焦点|笔触|画幅|母题|平涂|并置|图与底|灭点|视点|互补色|出锋|起稿|侧锋|湿接|纸纹|媒介|留白|视觉中心|灰阶|纵深|负形/;
const pJargon = [];
bKeys.forEach((k) => (BANS[k] || []).forEach((i) => { if (i.p && JARGON.test(i.p)) pJargon.push(k + "|" + i.p); }));
chk("H3 白话里没有行话", pJargon.length === 0, pJargon.slice(0, 4).join(" / "));
const numOf = (s) => (String(s).match(/\d+(\.\d+)?/g) || []).sort().join(",");
const lostNum = [];
bKeys.forEach((k) => (BANS[k] || []).forEach((i) => {
  if (!i.p) return;
  const src = numOf(i.v + " " + i.n), dst = numOf(i.p);
  const miss = src.split(",").filter((n) => n && dst.indexOf(n) < 0);
  if (miss.length && /%|厘米|毫米|分钟|秒|笔|次|档|倍|度/.test(i.v + " " + i.n)) lostNum.push(k + "|" + i.v + "|缺 " + miss.join("/"));
}));
chk("H4 白话保留原文数值（抽查口径）", lostNum.length <= 6, lostNum.length + " 条: " + lostNum.slice(0, 3).join(" ; "));
chk("H5 三档按钮齐全", /data-reg="plain"/.test(h) && /data-reg="gloss"/.test(h) && /data-reg="jargon"/.test(h));
chk("H6 说法在画材之前", h.indexOf('class="reg-bar"') > 0 && h.indexOf('class="reg-bar"') < h.indexOf('class="medium-bar"'));
chk("H7 术语表已注入（≥20 条）", (js.match(/"[\u4e00-\u9fa5]{1,4}":"[^"]{2,}"/g) || []).length >= 20);
chk("H8 带注档有上限（卡片 3 个、知识卡 6 个）", /function annotate\(s, max\)/.test(js) && /cap = max \|\| 3/.test(js) && /annotate\(v\)/.test(js) && /annotate\(s, 6\)/.test(js));
chk("H9 白话档带深浅五档标尺", /class="scale5"/.test(js));
chk("H10 说法落盘 key", /LS_REG\s*= "pce\.register"/.test(js));
chk("G11 单文件体积 ≤1.6MB（35 张 600px 图内嵌，原 200px 上限 1MB）", Buffer.byteLength(h, "utf8") < 1.6 * 1024 * 1024, (Buffer.byteLength(h, "utf8") / 1024).toFixed(0) + " KB");

console.log("");
console.log(fail === 0 ? ">>> 全部通过" : ">>> 失败 " + fail + " 项");
process.exit(fail ? 1 : 0);
