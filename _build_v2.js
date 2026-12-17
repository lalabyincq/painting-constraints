/* 由 index-v0.html（v1 原版，只读）生成 index.html（v2 现行版）。
   不修改、不删除 index-v0.html；v2 的差异全部在本脚本里写明，可重跑。
   2026-12-17 起：原 index.html 改名 index-v0.html，原 index-v2.html 改名 index.html。 */
const fs = require("fs");
const path = require("path");
const dir = __dirname;

const V1 = path.join(dir, "index-v0.html");
const V2 = path.join(dir, "index.html");

let h = fs.readFileSync(V1, "utf8");
const origLen = h.length;
const pool = JSON.parse(fs.readFileSync(path.join(dir, "src", "pool-full.json"), "utf8"));
const examples = JSON.parse(fs.readFileSync(path.join(dir, "src", "v2", "examples.json"), "utf8"));
const cf = JSON.parse(fs.readFileSync(path.join(dir, "src", "conflicts.json"), "utf8"));

/* 每条禁令补一个 e（例子／自测） */
const enriched = {};
let eCount = 0;
Object.keys(pool).forEach((k) => {
  enriched[k] = pool[k].map((it) => {
    const e = (examples[k] || {})[it.v];
    if (!e) throw new Error("缺例子: " + k + "|" + it.v);
    eCount++;
    const o = { v: it.v, n: it.n, p: it.p };
    if (it.m && it.m.length) o.m = it.m;
    o.e = e;
    return o;
  });
});

const cfRich = {
  g: cf.groups.map((x) => ({ items: x.items, why: x.why })),
  s: cf.stars.map((x) => ({ one: x.one, vs: x.vs, why: x.why }))
};

function rep(src, oldS, newS, label) {
  const i = src.indexOf(oldS);
  if (i < 0) throw new Error("找不到锚点: " + label);
  if (src.indexOf(oldS, i + 1) >= 0) throw new Error("锚点不唯一: " + label);
  return src.slice(0, i) + newS + src.slice(i + oldS.length);
}

/* ---------- 1. 标题 ---------- */
h = rep(h, "<title>约束抽取器</title>", "<title>绘画约束抽取器</title>", "title");
h = rep(h, "<h1>约束抽取器</h1>", "<h1>绘画约束抽取器</h1>", "h1");
/* 站名：2026-12-17 吕羊拍板「绘画约束抽取器」（D25）。改名前须吕羊点头。 */

/* ---------- 2. CSS ---------- */
const CSS = `
/* ================= v2：首屏折叠 + 四级台阶 ================= */
.hero { display:grid; gap:var(--sp-2); margin-bottom:var(--sp-4); }
.hero-btn { width:100%; min-height:52px; font-size:var(--text-base); letter-spacing:.06em; }
.sumline {
  display:flex; align-items:center; justify-content:space-between; gap:var(--sp-2);
  width:100%; min-height:var(--tap-min); padding:0 var(--sp-1);
  font-size:13px; line-height:1.3; color:var(--fg3); text-align:left;
}
.sumline .sum-act { color:var(--fg2); white-space:nowrap; flex:none; display:inline-flex; align-items:center; gap:4px; }
.sumline:hover .sum-act { color:var(--fg); }
.opts {
  background:var(--surface); border:1px solid var(--line); border-radius:var(--r-lg);
  padding:var(--sp-4) var(--sp-4) var(--sp-2); margin-bottom:var(--sp-4);
}
.opts[hidden] { display:none; }
.opts-note { margin:0 0 var(--sp-4); font-size:var(--text-xs); line-height:var(--lh-xs); color:var(--fg3); }
.opts .seg { background:var(--bg); }
.opts .med-pick { background:var(--bg); }
.opts-close { display:block; width:100%; margin:0 0 var(--sp-2); }
.empty-hint { margin:0; padding:var(--sp-2) 2px 0; font-size:var(--text-xs); color:var(--fg3); text-align:center; }

.deep { border-top:1px solid var(--line); margin-top:var(--sp-1); padding-top:var(--sp-3); }
.deep[hidden], .know-wrap[hidden] { display:none; }
.deep dl { margin:0; display:grid; gap:var(--sp-3); }
.deep dt { font-size:var(--text-xs); color:var(--fg3); letter-spacing:.06em; margin:0; }
.deep dd { margin:var(--sp-1) 0 0; font-size:var(--text-sm); line-height:var(--lh-sm); color:var(--fg); }
.deep .ex { font-family:var(--font-verse); font-size:var(--text-base); line-height:var(--lh-base); }
.deep .clash { border-left:2px solid var(--line); padding-left:var(--sp-3); }
.deep .clash ul { list-style:none; margin:0; padding:0; display:grid; gap:var(--sp-2); }
.deep .clash li { font-family:var(--font-verse); font-size:var(--text-sm); line-height:var(--lh-sm); }
.deep .clash .why { display:block; font-family:var(--font-ui); font-size:var(--text-xs); line-height:var(--lh-xs); color:var(--fg3); margin-top:2px; }
.deep .clash-note { margin:var(--sp-2) 0 0; font-size:var(--text-xs); line-height:var(--lh-xs); color:var(--fg3); }
.deep .scale5 { margin-top:0; }
.bans .be { font-size:var(--text-xs); line-height:var(--lh-xs); color:var(--fg3); margin-top:2px; }
.rbtn.lg { transition: transform .12s ease-out, background .2s ease-out, opacity .2s ease-out; }
.rbtn.away { opacity:0; pointer-events:none; transform:scale(.9); }
`;
h = rep(h, "</style>\r\n</head>", CSS.replace(/\n/g, "\r\n") + "</style>\r\n</head>", "css");

/* ---------- 2b. 画材能力（10 项，含 fill）与术语表：以 src 为准重写页面数据块 ---------- */
const media = JSON.parse(fs.readFileSync(path.join(dir, "src", "media-v2.json"), "utf8"));
const glossary = JSON.parse(fs.readFileSync(path.join(dir, "src", "glossary.json"), "utf8"));
const CAP_NAMES = { hue: "色相与纯度", mix: "调色", opaque: "不透明覆盖", glaze: "透明叠色", wet: "湿接晕染", press: "笔压线宽", erase: "擦除", white: "白颜料", liquid: "干透再叠", fill: "无缝平涂" };
const CAP_ORDER = Object.keys(media[0].caps);
CAP_ORDER.forEach((k) => { if (!CAP_NAMES[k]) throw new Error("能力缺中文名: " + k); });

const capsStart = h.indexOf("  var CAPS = [");
const capsEnd = h.indexOf("  var ALL_CAPS = CAPS.map");
if (capsStart < 0 || capsEnd < 0 || capsEnd < capsStart) throw new Error("找不到 CAPS 块");
const NEWCAPS = "  var CAPS = [\r\n" + CAP_ORDER.map((k, i) =>
  '    { key: "' + k + '", name: "' + CAP_NAMES[k] + '" }' + (i < CAP_ORDER.length - 1 ? "," : "")).join("\r\n") + "\r\n  ];\r\n";
h = h.slice(0, capsStart) + NEWCAPS + h.slice(capsEnd);

const ms = h.indexOf("/*MEDIA_DATA_START*/"), me = h.indexOf("/*MEDIA_DATA_END*/");
if (ms < 0 || me < 0 || me < ms) throw new Error("找不到 MEDIA 块");
/* 由 src/media-v2.json 整块重建 MEDIA（2026-12-17 D26：删除重复的「综合材料」＝不限） */
const MEDIA_LINES = media.map((m) => {
  const list = CAP_ORDER.filter((k) => m.caps[k]).map((k) => '"' + k + '"').join(", ");
  return '    { key: ' + JSON.stringify(m.key) + ', name: ' + JSON.stringify(m.name) +
    ', group: ' + JSON.stringify(m.group) + ', note: ' + JSON.stringify(m.note) + ', caps: [' + list + '] }';
});
if (MEDIA_LINES.length !== 25) throw new Error("画材数应为 25（去掉综合材料）: " + MEDIA_LINES.length);
const NEWMEDIA = "/*MEDIA_DATA_START*/\r\n" +
  '  var ANY = { key: "any", name: "不限", group: "", note: "不挑画材：13 个维度全部参与抽取", caps: ALL_CAPS.slice() };\r\n' +
  "  var MEDIA = [\r\n    ANY,\r\n" + MEDIA_LINES.join(",\r\n") + "\r\n  ];\r\n  ";
h = h.slice(0, ms) + NEWMEDIA + h.slice(me);

const glRe = /\/\*GLOSSARY_START\*\/[\s\S]*?\/\*GLOSSARY_END\*\//;
if (!glRe.test(h)) throw new Error("找不到 GLOSSARY 段");
h = h.replace(glRe, () => "/*GLOSSARY_START*/var GLOSSARY = " + JSON.stringify(glossary) + ";/*GLOSSARY_END*/");

/* ---------- 2c. 知识卡 13 维：由 src 的 field + op 合并重写，带白话改写 ---------- */
const knowledge = Object.assign(
  {},
  JSON.parse(fs.readFileSync(path.join(dir, "src", "knowledge-field.json"), "utf8")),
  JSON.parse(fs.readFileSync(path.join(dir, "src", "knowledge-op.json"), "utf8"))
);
const knKeys = Object.keys(knowledge);
if (knKeys.length !== 13) throw new Error("知识卡应为 13 张: " + knKeys.length);
knKeys.forEach((k) => { if (!knowledge[k].plainConcept || !knowledge[k].plainWhy) throw new Error("知识卡缺白话: " + k); });
const knRe = /\/\*KNOWLEDGE_START\*\/[\s\S]*?\/\*KNOWLEDGE_END\*\//;
if (!knRe.test(h)) throw new Error("找不到 KNOWLEDGE 段");
h = h.replace(knRe, () => "/*KNOWLEDGE_START*/" + JSON.stringify(knowledge) + "/*KNOWLEDGE_END*/");

/* 知识卡三档：白话档直接读 plainConcept／plainWhy（不再靠括注）；带注档 annotate 原文；行话档原样 */
const KN_OLD = [
  '    var kn = reg === "jargon" ? function (s) { return s; }',
  '      : reg === "plain" ? function (s) { return annotate(s, 6); }',
  '      : function (s) { return annotate(s); };',
  '    h += "<div><dt>是什么</dt><dd>" + esc(kn(k.concept)) + "</dd></div>";',
  '    h += "<div><dt>为什么重要</dt><dd>" + esc(kn(k.why)) + "</dd></div>";'
].join("\r\n");
const KN_NEW = [
  '    var kn = reg === "jargon" ? function (s) { return s; }',
  '      : reg === "gloss" ? function (s) { return annotate(s); }',
  '      : function (s) { return s; };',
  '    var kc = reg === "plain" && k.plainConcept ? k.plainConcept : k.concept;',
  '    var kw = reg === "plain" && k.plainWhy ? k.plainWhy : k.why;',
  '    if (reg === "plain" && !k.plainConcept) kc = annotate(kc, 6);',
  '    if (reg === "plain" && !k.plainWhy) kw = annotate(kw, 6);',
  '    h += "<div><dt>是什么</dt><dd>" + esc(kn(kc)) + "</dd></div>";',
  '    h += "<div><dt>为什么重要</dt><dd>" + esc(kn(kw)) + "</dd></div>";'
].join("\r\n");
h = rep(h, KN_OLD, KN_NEW, "knowHTML-plain");

/* 能力数文案改为按 CAPS.length 实时（不再写死「9 项」） */
h = rep(h, 'if (m.key === "any") return "9 项能力全有";', 'if (m.key === "any") return CAPS.length + " 项能力全有";', "capsLine1");
h = rep(h, 'return miss.length ? "缺 " + miss.join("、") : "9 项能力全有";', 'return miss.length ? "缺 " + miss.join("、") : CAPS.length + " 项能力全有";', "capsLine2");

/* ---------- 3. 首屏控件折叠 ---------- */
const S = '      <div class="reg-bar">';
const E = '      <div class="cards" id="cards"';
const i0 = h.indexOf(S), i1 = h.indexOf(E);
if (i0 < 0 || i1 < 0 || i1 < i0) throw new Error("找不到控件区");
const bars = h.slice(i0, i1).replace(/\s+$/, "");
const NEWCTRL = [
  '      <div class="hero">',
  '        <button class="primary hero-btn" id="heroDraw" type="button">抽一条</button>',
  '        <button class="sumline" id="sumLine" type="button" aria-expanded="false" aria-controls="opts">',
  '          <span id="sumText">白话 · 不限 · 抽 1 条</span>',
  '          <span class="sum-act"><span id="sumAct">改</span><span id="sumChev" aria-hidden="true">▾</span></span>',
  '        </button>',
  '      </div>',
  '      <div class="opts" id="opts" hidden>',
  '        <p class="opts-note">不调也能抽——默认就是白话、不限画材、抽 1 条。</p>',
  bars,
  '        <button class="ghost opts-close" id="optsClose" type="button">收起</button>',
  '      </div>',
  '',
  ''
].join("\r\n");
h = h.slice(0, i0) + NEWCTRL + h.slice(i1);

/* ---------- 4. 数据：BANS 带 e；CF 带 why ---------- */
const bansRe = /\/\*BANS_START\*\/[\s\S]*?\/\*BANS_END\*\//;
if (!bansRe.test(h)) throw new Error("找不到 BANS 段");
h = h.replace(bansRe, () => "/*BANS_START*/" + JSON.stringify(enriched) + "/*BANS_END*/");

const cfRe = /\/\*CONFLICT_START\*\/[\s\S]*?\/\*CONFLICT_END\*\//;
if (!cfRe.test(h)) throw new Error("找不到 CONFLICT 段");
h = h.replace(cfRe, () => "/*CONFLICT_START*/var CF = " + JSON.stringify(cfRich) + ";\n/*CONFLICT_END*/");

/* ---------- 5. 约束卡：四级台阶 ---------- */
const oldCardStart = h.indexOf("  function cardHTML(s, i) {");
if (oldCardStart < 0) throw new Error("找不到 cardHTML");
const oldCardEnd = h.indexOf("\r\n  }\r\n\r\n  function renderCards()", oldCardStart);
if (oldCardEnd < 0) throw new Error("找不到 cardHTML 结尾");

const NEWCARD = `  function exTag(e) { return /^查：/.test(e) ? "怎么验" : "例子"; }
  /* 互斥原因里混着维度键（space/gravity…），展示前换成中文名，读起来是句子 */
  var WHY_CN = { value: "明度场", color: "色彩场", density: "疏密场", edge: "边缘场", attention: "注意力场", boundary: "边界场", gravity: "平面重力场", source: "来源", unit: "视觉单元", material: "材料边界", time: "手的时间", space: "空间", stop: "停止与删除" };
  function whyCN(w) {
    var s = String(w).replace(/\\b(value|color|density|edge|attention|boundary|gravity|source|unit|material|time|space|stop)\\b/g, function (k) { return WHY_CN[k]; });
    s = s.replace(/\\s+vs\\s+/g, " ↔ ");
    s = s.replace(/\\s+(?=[\\u3400-\\u9fff（「])/g, "").replace(/([\\u3400-\\u9fff）：，、；」])\\s+/g, "$1");
    return s;
  }
  function exText(e) { return String(e).replace(/^查：/, ""); }

  /* 逐条解析：怎么算（n）+ 例子（e）+ 明度标尺 + 挡掉了谁（互斥教学） */
  function deepInnerHTML(s, i, slots) {
    var it = itemOf(s);
    if (!it) return "";
    var h = "<dl>";
    h += "<div><dt>怎么算</dt><dd>" + esc(it.n) + "</dd></div>";
    if (it.e) {
      h += '<div><dt>' + exTag(it.e) + '</dt><dd class="ex">' + esc(exText(it.e)) + "</dd></div>";
    }
    if (/级|明度/.test(it.v) && reg !== "jargon") h += "<div><dt>深浅标尺</dt>" + scale5HTML() + "</div>";
    var bl = blockedBy(s, slots || []);
    if (bl.length) {
      h += '<div class="clash"><dt>不能和它同时成立的</dt><dd><ul>';
      bl.slice(0, 2).forEach(function (b) {
        h += "<li>「" + esc(b.v) + "」<span class=\\"why\\">" + esc(whyCN(b.w)) + "</span></li>";
      });
      h += "</ul><p class=\\"clash-note\\">所以这一轮抽不到它们，不是漏抽" +
        (bl.length > 2 ? "；同类的还有 " + (bl.length - 2) + " 条。" : "。") + "</p></dd></div>";
    }
    return h + "</dl>";
  }

  function cardHTML(s, i, slots) {
    var k = hasKnow(s.dimKey);
    return '<article class="card">' +
      '<div class="tag-row"><span class="dot" aria-hidden="true"></span>' +
      '<span class="tag">' + LAYER_NAME[s.layer] + " · " + esc(s.name) + "</span></div>" +
      '<p class="verse">' + esc(bansText(s)) + "</p>" +
      '<div class="card-foot">' +
      '<button class="mini" type="button" data-deep="' + i + '" aria-expanded="false" aria-controls="deep-' + i + '">怎么算 · 例子</button>' +
      (k ? '<button class="mini" type="button" data-know="' + i + '" aria-expanded="false">这一维讲什么</button>' : "") +
      '<button class="mini" type="button" data-reroll="' + i + '">只换数值</button>' +
      "</div>" +
      '<div class="deep" id="deep-' + i + '" data-deepbox="' + i + '" hidden>' + deepInnerHTML(s, i, slots) + "</div>" +
      '<div class="know-wrap" data-knowbox="' + i + '" hidden>' + knowHTML(s.dimKey) + "</div>" +
      "</article>";
  }`.replace(/\n/g, "\r\n");
h = h.slice(0, oldCardStart) + NEWCARD + h.slice(oldCardEnd + "\r\n  }".length);

/* 空态：去掉重复的"还没有约束"卡片，只留一行说明 */
const oldEmpty = `      box.innerHTML = '<div class="card empty"><p class="note">还没有约束。点右下角「抽一条」。</p>' +
        '<p class="note" style="margin-top:var(--sp-2);font-size:var(--text-xs);color:var(--fg3)">池内 ' +
        poolTotal() + " 条，同一维度抽完一轮才会重复。</p></div>";`.replace(/\n/g, "\r\n");
h = rep(h, oldEmpty, `      box.innerHTML = '<p class="empty-hint">池内 ' + poolTotal() + " 条，同一维度抽完一轮才会重复。</p>";`, "empty");

/* 两个 CTA 标签同步 */
h = rep(h, '$("drawBtn").textContent = "抽一条";\r\n      $("drawBtn").setAttribute',
  '$("drawBtn").textContent = "抽一条";\r\n      hBtn().textContent = "抽一条";\r\n      $("drawBtn").setAttribute', "label1");
h = rep(h, '$("drawBtn").textContent = "换一条";\r\n    $("drawBtn").setAttribute',
  '$("drawBtn").textContent = "换一条";\r\n    hBtn().textContent = "换一条";\r\n    $("drawBtn").setAttribute', "label2");

/* ---------- 6. 互斥表：带 why 的版本 + 挡掉了谁 ---------- */
const cfStart = h.indexOf("  var CF_OF = (function () {");
const cfEnd = h.indexOf("  function clashes(slots, dimKey, item) {");
if (cfStart < 0 || cfEnd < 0) throw new Error("找不到冲突函数");
const NEWCF = `  var CF_OF = (function () {
    var m = {};
    function put(k, t, i) {
      if (!m[k]) m[k] = { g: [], one: [], vs: [] };
      m[k][t].push(i);
    }
    CF.g.forEach(function (g, i) { g.items.forEach(function (k) { put(k, "g", i); }); });
    CF.s.forEach(function (s, i) { put(s.one, "one", i); s.vs.forEach(function (k) { put(k, "vs", i); }); });
    return m;
  })();
  /* 两条不能同轮成立时，返回原因（教学用）；能同轮则返回空串 */
  function clashWhy(a, b) {
    var x = CF_OF[a], y = CF_OF[b];
    if (!x || !y) return "";
    for (var i = 0; i < x.g.length; i++) if (y.g.indexOf(x.g[i]) >= 0) return CF.g[x.g[i]].why;
    for (var j = 0; j < x.one.length; j++) if (y.vs.indexOf(x.one[j]) >= 0) return CF.s[x.one[j]].why;
    for (var k = 0; k < y.one.length; k++) if (x.vs.indexOf(y.one[k]) >= 0) return CF.s[y.one[k]].why;
    return "";
  }
  function clashKey(a, b) { return !!clashWhy(a, b); }
  /* 这条进了池子之后，哪些条目被它挡在门外（当前画材可用、其他尚未选中的维度） */
  function blockedBy(slot, slots) {
    var out = [], k0 = slot.dimKey + "|" + slot.v;
    DIMS.forEach(function (d) {
      if (d.key === slot.dimKey) return;
      for (var u = 0; u < slots.length; u++) if (slots[u].dimKey === d.key) return;
      poolOf(d).forEach(function (it) {
        var k = d.key + "|" + it.v;
        if (slots.some(function (x) { return x.dimKey + "|" + x.v === k; })) return;
        var w = clashWhy(k0, k);
        if (w) out.push({ name: d.name, v: it.v, w: w });
      });
    });
    return out;
  }
`.replace(/\n/g, "\r\n");
h = h.slice(0, cfStart) + NEWCF + h.slice(cfEnd);

/* ---------- 7. 抽签按钮 / 卡片点击 ---------- */
const drawStart = h.indexOf('  $("drawBtn").addEventListener("click", function () {');
const drawEndMark = '  $("cards").addEventListener("click", function (e) {';
const drawEnd = h.indexOf(drawEndMark);
if (drawStart < 0 || drawEnd < 0) throw new Error("找不到抽签/卡片事件");
const oldCardsEnd = h.indexOf("\r\n\r\n  var medSheet", drawEnd);
if (oldCardsEnd < 0) throw new Error("找不到旧卡片事件结尾");
const NEWDRAW = `  function doDraw() {
    var cs = $("cards").querySelectorAll(".card");
    for (var i = 0; i < cs.length; i++) cs[i].classList.add("swap");
    $("drawBtn").disabled = true;
    hBtn().disabled = true;
    setTimeout(function () { drawAll(); $("drawBtn").disabled = false; hBtn().disabled = false; }, 180);
  }
  $("drawBtn").addEventListener("click", doDraw);

  $("cards").addEventListener("click", function (e) {
    var rb = e.target.closest("[data-reroll]");
    if (rb) { rerollSlot(parseInt(rb.getAttribute("data-reroll"), 10)); return; }
    var db = e.target.closest("[data-deep]");
    if (db) {
      var di = db.getAttribute("data-deep");
      var dbox = $("cards").querySelector('[data-deepbox="' + di + '"]');
      var dopen = dbox.hidden;
      dbox.hidden = !dopen;
      db.setAttribute("aria-expanded", String(dopen));
      db.textContent = dopen ? "收起" : "怎么算 · 例子";
      return;
    }
    var kb = e.target.closest("[data-know]");
    if (kb) {
      var i = kb.getAttribute("data-know");
      var box = $("cards").querySelector('[data-knowbox="' + i + '"]');
      var open = box.hidden;
      box.hidden = !open;
      kb.setAttribute("aria-expanded", String(open));
      kb.textContent = open ? "收起" : "这一维讲什么";
    }
  });

`.replace(/\n/g, "\r\n");
h = h.slice(0, drawStart) + NEWDRAW + h.slice(oldCardsEnd);

/* ---------- 8. 摘要行：随三块选择器同步 ---------- */
h = rep(h, '$("regNote").textContent = note;\r\n  }', '$("regNote").textContent = note;\r\n    syncSum();\r\n  }', "syncRegUI");
h = rep(h, 'if (medSheet && !medSheet.hidden) renderMedList();\r\n  }', 'if (medSheet && !medSheet.hidden) renderMedList();\r\n    syncSum();\r\n  }', "syncMediumUI");
h = rep(h, 'bs[i].setAttribute("aria-pressed", String(parseInt(bs[i].getAttribute("data-n"), 10) === count));\r\n    }\r\n  }',
  'bs[i].setAttribute("aria-pressed", String(parseInt(bs[i].getAttribute("data-n"), 10) === count));\r\n    }\r\n    syncSum();\r\n  }', "syncCountUI");

/* ---------- 9. 总览：每条加例子 ---------- */
h = rep(h, '\'</div><div class="bn">\' + esc(i.n) + "</div></li>";',
  '\'</div><div class="bn">\' + esc(i.n) + "</div>" +\n                (i.e ? \'<div class="be">\' + (/^查：/.test(i.e) ? esc(i.e) : "例：" + esc(i.e)) + "</div>" : "") + "</li>";', "renderAll");

/* ---------- 10. v2 初始化 ---------- */
const INIT = `  function hBtn() { return $("heroDraw"); }
  function syncSum() {
    var parts = [];
    REGS.forEach(function (r) { if (r.key === reg) parts.push(r.name); });
    parts.push(medOf(medium).name);
    parts.push("抽 " + count + " 条");
    var el = $("sumText");
    if (el) el.textContent = parts.join(" · ");
  }
  function setOpts(open) {
    $("opts").hidden = !open;
    $("sumLine").setAttribute("aria-expanded", String(open));
    $("sumAct").textContent = open ? "收起" : "改";
    $("sumChev").textContent = open ? "▴" : "▾";
  }
  function initV2() {
    $("heroDraw").addEventListener("click", doDraw);
    $("sumLine").addEventListener("click", function () { setOpts($("opts").hidden); });
    $("optsClose").addEventListener("click", function () { setOpts(false); });
    /* 首屏主按钮在视野里时，收起右下角同名的圆按钮，任何时刻只有一个「抽一条」 */
    if (window.IntersectionObserver) {
      try {
        new IntersectionObserver(function (es) {
          $("drawBtn").classList.toggle("away", !!es[0].isIntersecting);
        }, { threshold: 0.05 }).observe($("heroDraw"));
      } catch (e) { }
    }
  }
  initV2();

`.replace(/\n/g, "\r\n");
h = rep(h, "  applySurface();\r\n  syncRegUI();", INIT + "  applySurface();\r\n  syncRegUI();", "init");

fs.writeFileSync(V2, h);
console.log("index.html 已生成：" + (h.length / 1024).toFixed(0) + " KB（v0 " + (origLen / 1024).toFixed(0) + " KB）· 例子 " + eCount + " 条 · 能力 " + CAP_ORDER.length + " 项 · 互斥组 " + cfRich.g.length + " + 星型 " + cfRich.s.length);
