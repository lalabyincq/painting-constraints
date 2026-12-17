/* 静态审计：v1 未被改动 + v2 新入口 / 例子 / 互斥教学 / 研究层 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const dir = __dirname;
const rd = (p) => fs.readFileSync(path.join(dir, p), "utf8");

let pass = 0, fail = 0;
const bad = [];
function ck(name, cond, extra) {
  if (cond) { pass++; console.log("  ok   " + name); }
  else { fail++; bad.push(name); console.log("  FAIL " + name + (extra ? "  -> " + extra : "")); }
}

const v1 = rd("index-v0.html");
const h = rd("index.html");
const pool = JSON.parse(rd("src/pool-full.json"));
const ex = JSON.parse(rd("src/v2/examples.json"));

console.log("=== A. v1 原样保留 ===");
ck("index-v0.html md5 与生成 v2 时一致", crypto.createHash("md5").update(v1).digest("hex") === "87ddeaa1e46d3ab694f2954ab9f872ec");
ck("index-v0.html 不含 v2 的首屏按钮（没被覆盖）", v1.indexOf("heroDraw") < 0);
ck("index-v0.html 时间戳未被改（仍是 12-14 那一版）", fs.statSync(path.join(dir, "index-v0.html")).mtime < fs.statSync(path.join(dir, "index.html")).mtime);
ck("v1 池子文件未混入 e（v1 数据源仍干净）", !/"e":/.test(JSON.stringify(pool)));

console.log("=== B. v2 基本 ===");
ck("index.html 存在且 < 1.7MB", h.length < 1.7 * 1024 * 1024, (h.length / 1024).toFixed(0) + " KB");
ck("标题为「绘画约束抽取器」（D25 已定名）", /<title>绘画约束抽取器<\/title>/.test(h));
ck("顶栏为「绘画约束抽取器」", /<h1>绘画约束抽取器<\/h1>/.test(h));
const blocks = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
ck("4 个 script 块全部语法通过", blocks.length === 4 && blocks.every((s) => { try { new Function(s); return true; } catch (e) { return false; } }));
ck("应用脚本 90KB 以上（不是空脚本）", blocks[3].length > 90000, String(blocks[3].length));
const css = h.match(/<style>([\s\S]*?)<\/style>/)[1];
ck("CSS 花括号配平", (css.match(/\{/g) || []).length === (css.match(/\}/g) || []).length);
ck("无外链（无 http src / @import / fetch）", !/src="https?:/.test(h) && !/@import/.test(css) && !/\bfetch\s*\(/.test(blocks[3]));
ck("旧文案「点右下角」已清除", h.indexOf("点右下角") < 0);
ck("旧知识按钮文案「这条的知识」已清除", h.indexOf("这条的知识") < 0 && h.indexOf("收起知识") < 0);

console.log("=== C. 例子数据 e ===");
let tot = 0, art = 0, test = 0, over = 0, miss = 0, maxLen = 0;
Object.keys(pool).forEach((k) => pool[k].forEach((it) => {
  tot++;
  const e = (ex[k] || {})[it.v];
  if (!e) { miss++; return; }
  if (e.length > 24) over++;
  maxLen = Math.max(maxLen, e.length);
  if (/^查：/.test(e)) test++; else art++;
}));
ck("342 条全部有 e", tot === 342 && miss === 0, tot + " 条，缺 " + miss);
ck("每条 ≤ 24 字", over === 0 && maxLen <= 24, "最长 " + maxLen);
ck("作品例 84 条 / 查法 258 条", art === 84 && test === 258, art + " / " + test);
const bans = h.match(/\/\*BANS_START\*\/([\s\S]*?)\/\*BANS_END\*\//)[1];
const BANS = JSON.parse(bans);
let eb = 0, ebOver = 0, pb = 0;
Object.keys(BANS).forEach((k) => BANS[k].forEach((it) => {
  if (it.e) eb++;
  if (it.e && it.e.length > 24) ebOver++;
  if (it.p) pb++;
}));
ck("注入 v2 的 BANS 每条都带 e 与 p", eb === 342 && pb === 342 && ebOver === 0, eb + "/" + pb);
ck("e 未被写进 v1 的池子，仅存在于 v2 页面", pool.value[0].e === undefined && BANS.value[0].e !== undefined);

console.log("=== C2. 第 10 项能力 fill 与钢笔画 6 条（2026-12-17 批准） ===");
const media = JSON.parse(rd("src/media-v2.json"));
const CAPK = ["hue", "mix", "opaque", "glaze", "wet", "press", "erase", "white", "liquid", "fill"];
const capsM = h.match(/  var CAPS = \[([\s\S]*?)\];/);
ck("页面 CAPS 10 项且含 fill（无缝平涂）", (() => {
  if (!capsM) return false;
  const keys = [...capsM[1].matchAll(/key: "([a-z]+)"/g)].map((x) => x[1]);
  return keys.length === 10 && keys.join(",") === CAPK.join(",") && /key: "fill", name: "无缝平涂"/.test(h);
})());
ck("25 种画材 caps 与 src/media-v2.json 一致（fill：17 是 / 8 否；已删重复的「综合材料」）", (() => {
  let mBad = [], fY = 0, fN = 0;
  media.forEach((m) => {
    const re = new RegExp('\\{ key: "' + m.key + '", name: "[^"]*", group: "[^"]*", note: "[^"]*", caps: \\[([^\\]]*)\\] \\}');
    const mm = h.match(re);
    if (!mm) { mBad.push(m.key + ":无行"); return; }
    const have = [...mm[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1]).join(",");
    const want = CAPK.filter((c) => m.caps[c]).join(",");
    if (have !== want) mBad.push(m.key);
    if (m.caps.fill) fY++; else fN++;
  });
  return mBad.length === 0 && media.length === 25 && fY === 17 && fN === 8 && h.indexOf("综合材料") < 0 && !/key: "mixed-media"/.test(h);
})(), "媒体数 " + media.length);
ck("能力数文案按 CAPS.length 实时，不再写死「9 项能力全有」", h.indexOf("9 项能力全有") < 0 && /CAPS\.length \+ " 项能力全有"/.test(blocks[3]));
const FILL3 = [["gravity", "背景必须单色平涂"], ["stop", "两处细节必须合并成一块平涂"], ["stop", "必须有一块被完全涂满"]];
ck("依赖 fill 的 3 条都标了 m:[\"fill\"]", FILL3.every(([d, v]) => {
  const it = pool[d].filter((x) => x.v === v)[0];
  return it && (it.m || []).join(",") === "fill";
}));
const NEWPEN = [
  ["density", "暗部只许用加密线距压暗，不许涂成实黑"],
  ["time", "同一区域叠排线，相邻两层方向不得相同"],
  ["unit", "同一物体只用一种线型，相邻物体必须换线型"],
  ["unit", "全幅至少出现三种线型"],
  ["edge", "每个形只勾一半边，其余靠排线或留白交出"],
  ["material", "作画时纸不许转，只许换手腕或臂向"]
];
ck("钢笔画 6 条进通用池（342）且每条带 n/p/e", NEWPEN.every(([d, v]) => {
  const it = (BANS[d] || []).filter((x) => x.v === v)[0];
  return it && it.n && it.p && it.e && !(it.m || []).length;
}) && Object.keys(BANS).reduce((s, k) => s + BANS[k].length, 0) === 342);
ck("钢笔可用池 = 289（原 286 + 新 6 条 − fill 挡掉 3 条）", (() => {
  const penM = media.filter((m) => m.key === "pen")[0];
  let n = 0;
  Object.keys(BANS).forEach((k) => BANS[k].forEach((it) => { if ((it.m || []).every((c) => penM.caps[c])) n++; }));
  return n === 289 && !FILL3.some(([d, v]) => {
    const it = BANS[d].filter((x) => x.v === v)[0];
    return (it.m || []).every((c) => penM.caps[c]);
  });
})());
ck("冲突表补 4 组（86 组 + 5 星型），新组只引用池内条目", (() => {
  const src = JSON.parse(rd("src/conflicts.json"));
  const keysOf = (k) => (pool[k] || []).map((x) => x.v);
  return src.groups.length === 86 && src.stars.length === 5 &&
    src.groups.every((g) => g.items.length >= 2 && g.why && g.items.every((k) => { const i = k.indexOf("|"); return keysOf(k.slice(0, i)).indexOf(k.slice(i + 1)) >= 0; }));
})());
ck("页面术语表含线距/排线/线型（带注档可用）", /"线距":"相邻两条线隔开的空隙"/.test(h) && /"排线":"一排挨一排、朝同一方向的短线"/.test(h) && /"线型":"画线的方式/.test(h));

/* 知识卡白话重写（D27）：13 张卡都有 plainConcept / plainWhy，且不用术语表里的行话 */
const knM = h.match(/var KNOWLEDGE = \/\*KNOWLEDGE_START\*\/([\s\S]*?)\/\*KNOWLEDGE_END\*\//);
const knData = knM ? JSON.parse(knM[1]) : {};
const glData = JSON.parse(rd("src/glossary.json"));
const GL_TERMS = Object.keys(glData).filter((k) => k.charAt(0) !== "_");
const knBad = [];
Object.keys(knData).forEach((k) => {
  const x = knData[k];
  if (!x.plainConcept || !x.plainWhy) { knBad.push(k + ":缺白话"); return; }
  GL_TERMS.forEach((t) => {
    if (x.plainConcept.indexOf(t) >= 0) knBad.push(k + ".concept 含「" + t + "」");
    if (x.plainWhy.indexOf(t) >= 0) knBad.push(k + ".why 含「" + t + "」");
  });
});
ck("知识卡 13 张都有白话 concept/why，且不含术语表行话", Object.keys(knData).length === 13 && knBad.length === 0, knBad.slice(0, 3).join(" ; "));
ck("白话档读 plainConcept/plainWhy；带注仍 annotate 原文；行话原样", /k\.plainConcept \? k\.plainConcept : k\.concept/.test(blocks[3]) && /k\.plainWhy \? k\.plainWhy : k\.why/.test(blocks[3]) && /reg === "gloss" \? function \(s\) \{ return annotate\(s\); \}/.test(blocks[3]) && !/reg === "plain" \? function \(s\) \{ return annotate\(s, 6\); \}/.test(blocks[3]));
ck("知识卡原文保留（带注/行话档仍用 concept/why 原文）", /"concept":"黑白灰在画面上的分布结构/.test(knM[1]) && /"concept":"画从哪里来/.test(knM[1]));

console.log("=== D. v2 结构：首屏折叠 ===");
ck("全宽主按钮 heroDraw（primary hero-btn）", /<button class="primary hero-btn" id="heroDraw" type="button">抽一条<\/button>/.test(h));
ck("摘要行 sumLine 默认 aria-expanded=false 且指向 opts", /<button class="sumline" id="sumLine" type="button" aria-expanded="false" aria-controls="opts">/.test(h));
ck("#opts 默认 hidden", /<div class="opts" id="opts" hidden>/.test(h));
ck("opts 内含三块选择器与收起按钮", /class="opts"[\s\S]*?class="reg-bar"[\s\S]*?id="medPick"[\s\S]*?class="counts"[\s\S]*?id="optsClose"[\s\S]*?<div class="cards"/.test(h));
ck("主按钮在 .opts 之前（首屏顺序：按钮 → 摘要 → 卡片）", h.indexOf('id="heroDraw"') < h.indexOf('id="opts"') && h.indexOf('id="opts"') < h.indexOf('id="cards"'));
ck("initV2 绑定三个事件 + 摘要同步函数存在", /function initV2\(\)/.test(blocks[3]) && /function syncSum\(\)/.test(blocks[3]) && /addEventListener\("click", doDraw\)/.test(blocks[3]));
ck("首屏按钮可见时收起右下角圆按钮（IntersectionObserver + away 类）", /IntersectionObserver/.test(blocks[3]) && /classList\.toggle\("away"/.test(blocks[3]) && /\.rbtn\.away\s*\{/.test(css));
ck("小屏触控高度 ≥ 44px（hero-btn 52px / sumline 44px）", /\.hero-btn\s*\{[^}]*min-height:52px/.test(css) && /\.sumline\s*\{[^}]*min-height:var\(--tap-min\)/.test(css));

console.log("=== E. v2 结构：四级台阶 ===");
ck("卡片默认：只有 verse，无 note 直出（n 收进深层）", (() => {
  const m = blocks[3].match(/function cardHTML\(s, i, slots\) \{[\s\S]*?\n  \}\r?\n/);
  return !!m && /class="verse"/.test(m[0]) && !/esc\(s\.n\)/.test(m[0]) && !/esc\(it\.n\)/.test(m[0]);
})());
ck("deep 块默认 hidden，id=deep-i", /'<div class="deep" id="deep-' \+ i \+ '" data-deepbox="' \+ i \+ '" hidden>'/.test(blocks[3]));
ck("三个按钮：怎么算·例子 / 这一维讲什么 / 只换数值", /data-deep=/.test(blocks[3]) && /怎么算 · 例子/.test(blocks[3]) && /这一维讲什么/.test(blocks[3]) && /只换数值/.test(blocks[3]));
ck("深层按顺序给：怎么算(n) → 例子/怎么验(e) → 五档标尺 → 互斥", (() => {
  const s = blocks[3];
  const a = s.indexOf("<dt>怎么算</dt>"), b = s.indexOf("exTag(it.e)"), c = s.indexOf("if (/级|明度/.test(it.v) && reg !== \"jargon\") h += "), d = s.indexOf("blockedBy(s, slots");
  return a > 0 && b > a && c > b && d > c;
})());
ck("知识卡仍走原来的 knowHTML（带大师作品图）", /knowHTML\(s\.dimKey\)/.test(blocks[3]));
ck("deep / know-wrap 的 hidden 规则有样式兜底", /\.deep\[hidden\], \.know-wrap\[hidden\]\s*\{\s*display:none/.test(css));

console.log("=== F. 互斥变教学 ===");
const cfi = h.match(/\/\*CONFLICT_START\*\/var CF = ([\s\S]*?);\n\/\*CONFLICT_END\*\//);
ck("CF 带 why（86 组 + 5 星型）", (() => {
  if (!cfi) return false;
  const cf = JSON.parse(cfi[1]);
  return cf.g.length === 86 && cf.s.length === 5 && cf.g.every((x) => typeof x.why === "string" && x.why.length >= 4) && cf.s.every((x) => typeof x.why === "string" && x.why.length >= 4);
})());
ck("clashWhy 返回原因串，clashKey 复用", /function clashWhy\(a, b\)/.test(blocks[3]) && /function clashKey\(a, b\) \{ return !!clashWhy\(a, b\); \}/.test(blocks[3]));
ck("blockedBy 只看当前画材可用、且未被选中/未选维度", /function blockedBy\(slot, slots\)/.test(blocks[3]) && /poolOf\(d\)\.forEach/.test(blocks[3]));
ck("教学文案写明「不能和它同时成立」「不是漏抽」", /不能和它同时成立的/.test(blocks[3]) && /不是漏抽/.test(blocks[3]));
ck("CF 条数没缩水：与 src/conflicts.json 一致", (() => {
  const cf = JSON.parse(cfi[1]);
  const src = JSON.parse(rd("src/conflicts.json"));
  return cf.g.every((x, i) => x.items.join("|") === src.groups[i].items.join("|") && x.why === src.groups[i].why) &&
         cf.s.every((x, i) => x.one === src.stars[i].one && x.vs.join("|") === src.stars[i].vs.join("|"));
})());

console.log("=== G. 总览与一致性 ===");
ck("总览每条加例子行（.be）", /class="be"/.test(blocks[3]) && /例：/.test(blocks[3]));
ck("新 id 都在页面里（heroDraw/sumLine/sumAct/sumText/sumChev/opts/optsClose）", ["heroDraw", "sumLine", "sumAct", "sumText", "sumChev", "opts", "optsClose"].every((id) => h.indexOf('id="' + id + '"') >= 0));
ck("只有一个 $(\"cards\").addEventListener", blocks[3].split('$("cards").addEventListener').length - 1 === 1);
ck("只有一个 $(\"drawBtn\").addEventListener", blocks[3].split('$("drawBtn").addEventListener').length - 1 === 1);
ck("initV2 在 applySurface 之前调用", blocks[3].indexOf("initV2();") > 0 && blocks[3].indexOf("initV2();") < blocks[3].indexOf("  applySurface();\r\n  syncRegUI();"));

console.log("=== H. 研究层 research/ ===");
["research/README.md", "research/decisions.md", "research/examples.md", "research/glossary.md", "research/drafts/形的偏离.md"].forEach((f) => {
  ck("存在 " + f, fs.existsSync(path.join(dir, f)) && rd(f).length > 800);
});
const dec = rd("research/decisions.md");
ck("裁决单三区齐全", /## 一、已定/.test(dec) && /## 二、已否决/.test(dec) && /## 三、仍待定/.test(dec));
ck("已定 ≥ 20 条 / 已否决 ≥ 10 条 / 待定 6 条", (dec.match(/### D\d+/g) || []).length >= 20 && (dec.match(/### X\d+/g) || []).length >= 10 && (dec.match(/### O\d+/g) || []).length === 6,
  [(dec.match(/### D\d+/g) || []).length, (dec.match(/### X\d+/g) || []).length, (dec.match(/### O\d+/g) || []).length].join("/"));
ck("O01（形的偏离）/ O03（综合材料）/ O07（知识卡白话）/ O10（e 复核）/ O16（站名）均已移出待定", !/^### O(01|03|07|10|16) /m.test(dec));
const exm = rd("research/examples.md");
ck("例子库 ≥ 40 条编号且三种类型都有", (exm.match(/\| E\d+ \|/g) || []).length >= 40 && /论证/.test(exm) && /反例/.test(exm) && /边界/.test(exm), String((exm.match(/\| E\d+ \|/g) || []).length));
const dr = rd("research/drafts/形的偏离.md");
ck("形的偏离草稿：20 个候选 + 8 守恒量 + 卡点清单，并已标注否决（X12）", /20 个候选/.test(dr) && /守恒量/.test(dr) && /入库前还要做的事/.test(dr) && /未进池/.test(dr) && /已否决/.test(dr));
ck("五问写进 research/README.md", /入库五问/.test(rd("research/README.md")));

console.log("");
console.log(fail === 0 ? ">>> 审计全部通过（" + pass + " 项）" : ">>> 失败 " + fail + " 项：" + bad.join("；"));
process.exit(fail === 0 ? 0 : 1);
