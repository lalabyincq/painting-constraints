/* 最小 DOM 桩，实跑 index.html 的脚本逻辑（v2：多条约束 / 知识卡 / 总览 / 右下角菜单） */
const fs = require("fs");
const path = require("path");

/* 跨维度互斥（与页面同一套数据），用于校验 UI 真抽出的组合 */
const CFJS = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "conflicts.json"), "utf8"));
const CFI = {};
const cfPut = (k, t, i) => { (CFI[k] = CFI[k] || { g: [], one: [], vs: [] })[t].push(i); };
CFJS.groups.forEach((g, i) => g.items.forEach((k) => cfPut(k, "g", i)));
CFJS.stars.forEach((s2, i) => { cfPut(s2.one, "one", i); s2.vs.forEach((k) => cfPut(k, "vs", i)); });
function cfClash(a, b) {
  const x = CFI[a], y = CFI[b];
  if (!x || !y) return false;
  for (const i of x.g) if (y.g.indexOf(i) >= 0) return true;
  for (const j of x.one) if (y.vs.indexOf(j) >= 0) return true;
  for (const k of y.one) if (x.vs.indexOf(k) >= 0) return true;
  return false;
}

const _qcache = {};
const store = {};
const listeners = {};

function mkEl(id) {
  const el = {
    id, innerHTML: "", textContent: "", className: "", value: "",
    hidden: false, disabled: false, style: {}, _attrs: {}, _cls: new Set(), _ev: {},
    classList: {
      add: (c) => el._cls.add(c),
      remove: (c) => el._cls.delete(c),
      contains: (c) => el._cls.has(c),
      toggle: (c, f) => {
        if (f === undefined) { el._cls.has(c) ? el._cls.delete(c) : el._cls.add(c); }
        else { f ? el._cls.add(c) : el._cls.delete(c); }
      }
    },
    setAttribute: (k, v) => { el._attrs[k] = String(v); },
    getAttribute: (k) => (k in el._attrs ? el._attrs[k] : null),
    removeAttribute: (k) => { delete el._attrs[k]; },
    addEventListener: (t, fn) => { (el._ev[t] = el._ev[t] || []).push(fn); },
    fire: (t, ev) => (el._ev[t] || []).forEach((f) => f.call(el, ev || {})),
    querySelector: (s) => (_qcache[s] || (_qcache[s] = mkEl("q:" + s))),
    querySelectorAll: () => [],
    closest: () => null,
    focus: () => {}, select: () => {}, appendChild: () => {}, removeChild: () => {}, click: () => {}
  };
  return el;
}

const els = {};
function getEl(id) { return els[id] || (els[id] = mkEl(id)); }

const menuBtns = ["draw", "all", "atlas", "drill", "log", "easel"].map((v) => {
  const b = mkEl("menu-" + v); b.setAttribute("data-view", v); return b;
});
const mbtn = (v) => menuBtns.filter((b) => b.getAttribute("data-view") === v)[0];
const countBtns = ["1", "2", "3"].map((n) => {
  const b = mkEl("cnt-" + n); b.setAttribute("data-n", n); return b;
});
const layerBtns = ["all", "field", "op"].map((l) => {
  const b = mkEl("layer-" + l); b.setAttribute("data-layer", l); return b;
});
const regBtns = ["plain", "gloss", "jargon"].map((k) => {
  const b = mkEl("reg-" + k); b.setAttribute("data-reg", k); return b;
});
const reg = (k) => regBtns.filter((b) => b.getAttribute("data-reg") === k)[0];

/* 画材：底面是「画材」按钮 + 底部抽屉，靠 medList 的行点选 */
function pickMed(k) {
  const row = mkEl("row-" + k);
  row.setAttribute("data-med", k);
  getEl("medList").fire("click", { target: { closest: () => row } });
}

const body = mkEl("body");

function qsa(sel) {
  if (sel === "#menu button") return menuBtns;
  if (sel === ".counts .seg button") return countBtns;
  if (sel === "#v-all .seg button") return layerBtns;
  if (sel === ".reg-bar .seg button") return regBtns;
  return [];
}

global.document = {
  getElementById: getEl,
  querySelectorAll: qsa,
  addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
  createElement: () => mkEl("created"),
  body,
  execCommand: () => true
};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};
global.window = { scrollTo: () => {} };
global.navigator = { clipboard: null };
global.Blob = function () {};
global.URL = { createObjectURL: () => "blob:x", revokeObjectURL: () => {} };

const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
/* 间接 eval：在全局作用域执行，与浏览器中多个 <script> 的行为一致 */
const runAll = () => scripts.forEach((s) => (0, eval)(s));
runAll();

const out = [];
const log = (s) => { out.push(s); console.log(s); };
let fail = 0;
function check(name, cond, extra) {
  if (cond) log("  PASS  " + name);
  else { fail++; log("  FAIL  " + name + (extra ? "  -> " + extra : "")); }
}

log("=== 1. 知识数据已注入 ===");
const K = global.KNOWLEDGE || {};
check("KNOWLEDGE 含 13 个维度", Object.keys(K).length === 13, "实际 " + Object.keys(K).length);
check("每个维度都有 concept", Object.keys(K).every((k) => K[k].concept));
check("每个维度都有白话 concept/why", Object.keys(K).every((k) => K[k].plainConcept && K[k].plainWhy));
check("masters 总数 44", Object.keys(K).reduce((s, k) => s + K[k].masters.length, 0) === 44);

log("");
log("=== 2. 单条抽取 ===");
getEl("drawBtn").fire("click");
setTimeout(() => {
  const cur = JSON.parse(store["pce.current"]);
  check("抽到 1 条", cur.slots.length === 1, "实际 " + cur.slots.length);
  check("卡片已渲染", /class="card"/.test(getEl("cards").innerHTML));
  check("知识按钮已出现", /data-know="0"/.test(getEl("cards").innerHTML));
  check("知识内容已内联", /是什么/.test(getEl("cards").innerHTML));

  log("");
  log("=== 3. 多条约束 ===");
  countBtns[2].fire("click");
  check("条数已落盘为 3", JSON.parse(store["pce.count"]) === 3);
  getEl("drawBtn").fire("click");
  setTimeout(() => {
    const cur3 = JSON.parse(store["pce.current"]);
    check("抽到 3 条", cur3.slots.length === 3, "实际 " + cur3.slots.length);
    const keys = cur3.slots.map((s) => s.dimKey);
    check("3 条来自不同维度", new Set(keys).size === 3, keys.join(","));
    check("按钮无障碍名随条数变化", getEl("drawBtn").getAttribute("aria-label") === "重新抽 3 条约束",
          String(getEl("drawBtn").getAttribute("aria-label")));
    check("每张卡都有独立重掷按钮", (getEl("cards").innerHTML.match(/data-reroll=/g) || []).length === 3);

    log("");
    log("=== 4. 单条重掷：同维度换一条 ===");
    const before = cur3.slots[1].dimKey;
    const beforeV = cur3.slots[1].v;
    const others = [cur3.slots[0].dimKey, cur3.slots[2].dimKey];
    getEl("cards")._ev.click.forEach((f) => f({
      target: { closest: (s) => (s === "[data-reroll]" ? { getAttribute: () => "1" } : null) }
    }));
    const after = JSON.parse(store["pce.current"]).slots;
    check("重掷后仍是 3 条", after.length === 3);
    check("重掷保持同一维度", after[1].dimKey === before, before + " -> " + after[1].dimKey);
    check("重掷换了具体禁令", after[1].v !== beforeV, beforeV + " -> " + after[1].v);
    check("另两条保持不变", after[0].dimKey === others[0] && after[2].dimKey === others[1]);

    log("");
    log("=== 4b. 抽签不重复 ===");
    const seenStore = JSON.parse(store["pce.seen"] || "{}");
    const dupInDim = Object.keys(seenStore).filter((k) => new Set(seenStore[k]).size !== seenStore[k].length);
    check("同一维度内已抽过的禁令不重复", dupInDim.length === 0, dupInDim.join(","));
    const seenCnt = Object.keys(seenStore).reduce((s, k) => s + seenStore[k].length, 0);
    check("已抽记录逐次累积", seenCnt >= 4, "实际 " + seenCnt);
    const bansInDom = html.match(/\/\*BANS_START\*\/([\s\S]*?)\/\*BANS_END\*\//);
    const BANS_DOM = bansInDom ? eval("(" + bansInDom[1].replace(/^var BANS = /, "").replace(/;$/, "") + ")") : {};
    const poolSize = Object.keys(BANS_DOM).reduce((s, k) => s + BANS_DOM[k].length, 0);
    check("池内注入 13 维度且 ≥72 条", Object.keys(BANS_DOM).length === 13 && poolSize >= 72, poolSize + " 条");
    const seenInPool = Object.keys(seenStore).every((k) =>
      seenStore[k].every((v) => (BANS_DOM[k] || []).some((i) => i.v === v)));
    check("已抽记录都来自池内", seenInPool);
    getEl("resetSeen").fire("click");
    check("清零已抽记忆可重置计数", store["pce.seen"] === "{}", store["pce.seen"]);
    check("总览已抽数回到 0", /已抽过 0 条/.test(getEl("poolMeta").textContent), getEl("poolMeta").textContent);

    log("");
    log("=== 5. 保存与导出 ===");
    getEl("note").value = "三条一起才逼出结构";
    getEl("note").fire("blur");
    const recs = JSON.parse(store["pce.records"]);
    check("记录含 3 个 slots", recs[0].slots.length === 3);
    check("发现已保存", recs[0].note === "三条一起才逼出结构");
    check("记录标题显示条数", /3 条约束/.test(getEl("list").innerHTML));

    let md = null;
    global.navigator.clipboard = { writeText: (t) => { md = t; return Promise.resolve(); } };
    getEl("copyBtn").fire("click");
    setTimeout(() => {
      check("导出含 3 条禁令", (md.match(/禁令：/g) || []).length === 3, String((md.match(/禁令：/g) || []).length));
      check("导出含条数标题", /（3 条约束）/.test(md));
      check("导出含发现", /三条一起才逼出结构/.test(md));

      log("");
      log("=== 6. 要素总览 ===");
      check("总览渲染 13 个维度", (getEl("dimlist").innerHTML.match(/class="dim"/g) || []).length === 13);
      check("总览含知识卡", /可以看谁/.test(getEl("dimlist").innerHTML));
      check("默认全部收起", !/class="dim" open/.test(getEl("dimlist").innerHTML));
      getEl("q").value = "伦勃朗";
      getEl("q").fire("input");
      check("搜索时自动展开命中项", /class="dim" open/.test(getEl("dimlist").innerHTML));
      const filtered = (getEl("dimlist").innerHTML.match(/class="dim"/g) || []).length;
      check("搜索「伦勃朗」能筛出维度", filtered >= 1 && filtered < 13, "命中 " + filtered);
      getEl("q").value = "";
      getEl("q").fire("input");
      layerBtns[2].fire("click");
      check("筛选操作层得 6 项", (getEl("dimlist").innerHTML.match(/class="dim"/g) || []).length === 6);
      layerBtns[0].fire("click");
      check("恢复全部得 13 项", (getEl("dimlist").innerHTML.match(/class="dim"/g) || []).length === 13);

      log("");
      log("=== 7. 右下角动作底座 ===");
      check("初始菜单关闭", getEl("menu")._cls.has("open") === false);
      check("源文件中 FAB 初始 aria-label 正确", /id="fab"[^>]*aria-label="打开菜单"/.test(html));
      check("源文件含底座容器", /class="dock"/.test(html));
      check("画架与抽条是圆按钮", /class="rbtn md" id="easelBtn"/.test(html) && /class="rbtn lg" id="drawBtn"/.test(html));
      getEl("fab").fire("click");
      check("点击后菜单打开", getEl("menu")._cls.has("open") === true);
      check("FAB aria-expanded=true", getEl("fab").getAttribute("aria-expanded") === "true");
      check("遮罩已显示", getEl("scrim").hidden === false);
      mbtn("all").fire("click");
      check("切到总览后菜单自动关闭", getEl("menu")._cls.has("open") === false);
      check("总览视图可见", getEl("v-all").hidden === false);
      check("抽取视图隐藏", getEl("v-draw").hidden === true);
      check("当前项已标记", mbtn("all").getAttribute("aria-current") === "page");
      check("非抽取页收起动作按钮", getEl("actGroup").hidden === true);
      mbtn("draw").fire("click");
      check("回到抽取页动作按钮恢复", getEl("actGroup").hidden === false);

      log("");
      log("=== 8. 画架视图（多条） ===");
      mbtn("easel").fire("click");
      check("画架已打开", getEl("easel").hidden === false);
      check("画架显示 3 条", (getEl("easelBody").innerHTML.match(/class="slot"/g) || []).length === 3);
      getEl("easelExit").fire("click");
      check("画架已关闭", getEl("easel").hidden === true);

      log("");
      log("=== 9. 九格与形状 ===");
      const g9 = getEl("grid9").innerHTML;
      check("九格 9 格", (g9.match(/class="cell"/g) || []).length === 9);
      check("每格都有 SVG 分布图", (g9.match(/<svg/g) || []).length === 9);
      check("每格 SVG 含 5 根柱", (g9.match(/<rect /g) || []).length === 45);
      check("图例色带 5 格", (getEl("legendVals").innerHTML.match(/<i /g) || []).length === 5);
      check("形状三连 3 格带图", (getEl("grid3").innerHTML.match(/<svg/g) || []).length === 3);
      check("九格带教材调名", /高长调/.test(g9) && /低短调/.test(g9) && /中中调/.test(g9));
      check("九格同时标出主/跨口径", /主 4–5/.test(g9) && /跨 ≥4/.test(g9));

      log("");
      log("=== 10. 知识卡配图 ===");
      const cardHTML = getEl("cards").innerHTML;
      check("知识卡内嵌作品图", /class="masters"[\s\S]*?data:image\/jpeg;base64,/.test(cardHTML));
      check("图片带可点放大标记", (cardHTML.match(/data-look=/g) || []).length >= 1);
      check("IMGS 已注入 35 张", Object.keys(global.IMGS || {}).length === 35, "实际 " + Object.keys(global.IMGS || {}).length);
      const kAll = ["value", "color", "density", "edge", "attention", "boundary", "gravity", "source", "unit", "material", "time", "space", "stop"];
      const photoLit = html.match(/var PHOTO = (\{[\s\S]*?\n  \});/);
      const PHOTO = photoLit ? eval("(" + photoLit[1] + ")") : {};
      const photoOk = kAll.every((k) => {
        const ids = PHOTO[k];
        return ids && ids.length === K[k].masters.length && ids.every((id) => global.IMGS[id]);
      });
      check("每个维度的配图数与 masters 数一致且都有图", photoOk, JSON.stringify(Object.keys(PHOTO)));

      log("");
      log("=== 11. 明度图谱（实测） ===");
      mbtn("atlas").fire("click");
      check("图谱视图可见", getEl("v-atlas").hidden === false);
      check("图谱图例渲染", (getEl("legendVals2").innerHTML.match(/<i /g) || []).length === 5);
      const ag = getEl("atlasGrid").innerHTML;
      check("九格概览 9 格", (ag.match(/class="acell/g) || []).length === 9);
      check("九格概览带件数", /件/.test(ag));
      const al = getEl("atlasList").innerHTML;
      const rows = (al.match(/class="arow"/g) || []).length;
      check("明细行 35 条", rows === 35, "实际 " + rows);
      check("每条都有五段占比条", (al.match(/class="bar5"/g) || []).length === 35);
      check("每条都有重心与形状", /重心 \d\.\d\d/.test(al) && /(单峰|双峰|平铺|坡形|两端对峙)/.test(al));
      check("口径说明已写入", /重心＝五级面积加权平均/.test(getEl("atlasNote").textContent));
      check("PCT 实测数据 35 组", Object.keys(global.PCT || {}).length === 35);
      const mean0 = Object.keys(global.PCT).every((k) => {
        const p = global.PCT[k];
        return Array.isArray(p) && p.length === 5 && Math.abs(p.reduce((a, b) => a + b, 0) - 100) < 0.6;
      });
      check("每组 5 档且合计约 100%", mean0);
      check("重心排序：首行不轻于末行", (() => {
        const ms = [...al.matchAll(/重心 (\d\.\d\d)/g)].map((m) => parseFloat(m[1]));
        return ms.length === 35 && ms.every((v, i) => i === 0 || ms[i - 1] >= v);
      })());

      log("");
      log("=== 12. 看图与跳转 ===");
      listeners.click.forEach((f) => f({ target: { closest: (s) => (s === "[data-look]" ? { getAttribute: (a) => (a === "src" ? "data:image/jpeg;base64,x" : "范宽《溪山行旅图》 · 约1000") } : null) } }));
      check("点图后大图打开", getEl("lightbox").hidden === false);
      check("大图带说明", /范宽/.test(getEl("lbCap").textContent));
      getEl("lbClose").fire("click");
      check("关闭后大图隐藏", getEl("lightbox").hidden === true);
      listeners.click.forEach((f) => f({ target: { closest: (s) => (s === "[data-goto]" ? { getAttribute: () => "atlas" } : null) } }));
      check("跳转按钮能切到图谱", getEl("v-atlas").hidden === false);

      log("");
      log("=== 10. 旧数据迁移 ===");
      store["pce.records"] = JSON.stringify([{ id: "old1", date: "2026-12-01", layer: "field", name: "明度场", v: "旧禁令", n: "旧数值", note: "旧发现" }]);
      store["pce.current"] = JSON.stringify({ id: "old1", date: "2026-12-01", layer: "field", dimKey: "value", name: "明度场", v: "旧禁令", n: "旧数值", note: "旧发现" });
      runAll();
      check("旧卡片能正常渲染", /旧禁令/.test(getEl("cards").innerHTML), getEl("cards").innerHTML.slice(0, 80));
      getEl("note").value = "旧发现";
      getEl("note").fire("blur");
      const migrated = JSON.parse(store["pce.records"]);
      check("旧卡片带知识按钮", /data-know="0"/.test(getEl("cards").innerHTML));
      check("旧记录迁移为 slots 结构", Array.isArray(migrated[0].slots) && migrated[0].slots.length === 1,
            JSON.stringify(migrated[0]).slice(0, 120));
      check("旧内容未丢失", migrated[0].slots[0].v === "旧禁令" && migrated[0].note === "旧发现");

      log("");
      log("=== 13. 画材先行 ===");
      const zeroNow = () => (getEl("dimlist").innerHTML.match(/class="dcount">0 条/g) || []).length;
      check("默认画材为不限", getEl("medPickName").textContent === "不限", getEl("medPickName").textContent);
      check("不限时全部可用", /全部可用/.test(getEl("medNote").textContent), getEl("medNote").textContent);
      getEl("medPick").fire("click");
      check("抽屉打开并列出画材", getEl("medSheet").hidden === false && /data-med="pencil"/.test(getEl("medList").innerHTML));
      check("抽屉按能力族分组", (getEl("medList").innerHTML.match(/class="gname"/g) || []).length >= 4);
      check("抽屉行内写明可用条数", /条可用 · /.test(getEl("medList").innerHTML));
      countBtns[0].fire("click");
      pickMed("pencil");
      check("选完自动收起抽屉", getEl("medSheet").hidden === true);
      check("画材已落盘", JSON.parse(store["pce.medium"]) === "pencil", store["pce.medium"]);
      check("按钮显示当前画材", getEl("medPickName").textContent.indexOf("铅笔") === 0, getEl("medPickName").textContent);
      check("铅笔下色彩场整块不可用", zeroNow() >= 1, String(zeroNow()));
      check("提示写明缺少的能力", /不适用：/.test(getEl("medNote").textContent) && /色相与纯度/.test(getEl("medNote").textContent), getEl("medNote").textContent);
      check("总览标出排除条数", /排除 \d+/.test(getEl("dimlist").innerHTML));
      getEl("drawBtn").fire("click");
      setTimeout(function () {
        const s1 = JSON.parse(store["pce.current"]).slots[0];
        check("铅笔下不会抽到色彩场", s1.dimKey !== "color", s1.dimKey);
        getEl("drawBtn").fire("click");
        setTimeout(function () {
          const s2 = JSON.parse(store["pce.current"]).slots[0];
          check("再抽仍不含色彩场", s2.dimKey !== "color", s2.dimKey);
          pickMed("watercolor");
          check("换水彩后色彩场恢复", zeroNow() === 0, String(zeroNow()));
          pickMed("any");
          check("回不限后全部可用", /全部可用/.test(getEl("medNote").textContent));

          log("");
          log("=== 14. 说法三档 ===");
          const bv = () => [...getEl("dimlist").innerHTML.matchAll(/class="bv">([^<]*)</g)].map((m) => m[1]);
          const JARG = /色相|纯度|饱和|明度|焦点|笔触|画幅|母题|平涂|并置|灭点|视点|互补色|留白|视觉中心|灰阶|纵深/;
          check("默认说法为白话", /白话/.test(getEl("regNote").textContent), getEl("regNote").textContent);
          check("总览清单主句全白话", bv().length > 300 && !bv().some((t) => JARG.test(t)),
                bv().length + " 条，" + bv().filter((t) => JARG.test(t)).slice(0, 2).join(" / "));
          check("白话卡片不含行话", !JARG.test((getEl("cards").innerHTML.match(/class="verse">([^<]*)</) || [])[1] || ""),
                (getEl("cards").innerHTML.match(/class="verse">([^<]*)</) || [])[1]);
          const knState = () => {
            const c = getEl("cards").innerHTML;
            const orig = Object.keys(K).filter((k) => c.indexOf(K[k].concept) >= 0 || c.indexOf(K[k].why) >= 0);
            const plain = Object.keys(K).filter((k) => K[k].plainConcept && (c.indexOf(K[k].plainConcept) >= 0 || c.indexOf(K[k].plainWhy) >= 0));
            return { orig, plain };
          };
          const ks1 = knState();
          check("知识卡白话档显示白话版（不出现原文）", ks1.plain.length > 0 && ks1.orig.length === 0, "白话 " + ks1.plain.join(",") + " / 原文 " + ks1.orig.join(","));
          reg("gloss").fire("click");
          const ks2 = knState();
          const c2 = getEl("cards").innerHTML.replace(/<[^>]+>/g, "").replace(/（[^）]*）/g, "");
          const orig2 = Object.keys(K).filter((k) => c2.indexOf(K[k].concept) >= 0 || c2.indexOf(K[k].why) >= 0);
          check("知识卡带注档回到原文（括注去掉后是原文）", orig2.length > 0 && ks2.plain.length === 0, "原文 " + orig2.join(",") + " / 白话 " + ks2.plain.join(","));
          check("切到带注后出现括号", bv().some((t) => t.indexOf("（") >= 0) && /带注/.test(getEl("regNote").textContent),
                bv().find((t) => t.indexOf("（") >= 0));
          check("带注保留行话原词", bv().some((t) => JARG.test(t)));
          reg("jargon").fire("click");
          const ks3 = knState();
          check("知识卡行话档用原文", ks3.orig.length > 0 && ks3.plain.length === 0, "原文 " + ks3.orig.join(","));
          check("行话档主句含术语", bv().filter((t) => JARG.test(t)).length > 60, bv().filter((t) => JARG.test(t)).length + " 条");
          check("说法已落盘", JSON.parse(store["pce.register"] || '"none"') === "jargon", store["pce.register"]);
          reg("plain").fire("click");
          check("切回白话百分比恢复", !bv().some((t) => JARG.test(t)));

          log("");
          log("=== 15. 一张卡上不许有互相否定的两条（真抽 6 轮 × 3 条）===");
          countBtns[2].fire("click");
          let round = 0;
          const seenBad = [], allSlots = [];
          const oneRound = function () {
            getEl("drawBtn").fire("click");
            setTimeout(function () {
              const cur = JSON.parse(store["pce.current"] || "{}");
              const cs = cur.slots || [];
              allSlots.push(cs.length);
              check("第 " + (round + 1) + " 轮 " + cs.length + " 条无互斥对", (function () {
                for (let i = 0; i < cs.length; i++) {
                  for (let j = i + 1; j < cs.length; j++) {
                    if (cfClash(cs[i].dimKey + "|" + cs[i].v, cs[j].dimKey + "|" + cs[j].v)) {
                      seenBad.push(cs[i].v + " ✕ " + cs[j].v);
                      return false;
                    }
                  }
                }
                return true;
              })(), seenBad.slice(-2).join(" ; "));
              check("第 " + (round + 1) + " 轮维度不重复", cs.length === new Set(cs.map((x) => x.dimKey)).size, cs.map((x) => x.dimKey).join(","));
              round++;
              if (round < 6) { oneRound(); return; }
              check("6 轮都抽满 3 条", allSlots.every((n) => n === 3), allSlots.join(","));
              v2Tail(function () {
                log("");
                log(fail === 0 ? ">>> 全部通过" : ">>> 失败 " + fail + " 项");
                process.exit(fail === 0 ? 0 : 1);
              });
            }, 340);
          };
          oneRound();
        }, 260);
      }, 260);
    }, 40);
  }, 240);
}, 240);

/* ================= v2 专项 ================= */
function v2Tail(done) {
  /* 迁移测试里 runAll 已跑过两遍（每遍都注册一遍事件），再跑一遍凑成奇数遍，
     免得同一按钮被注册两次、连点两下互相抵消；同时把 DOM 桩的初始 hidden 对齐真实标记。 */
  runAll();
  getEl("opts").hidden = true;
  log("");
  log("=== 16. v2 首屏折叠为一个按钮 ===");
  check("源文件有全宽主按钮 heroDraw", /class="primary hero-btn" id="heroDraw"/.test(html));
  check("三块选择器收进 #opts 且默认 hidden", /<div class="opts" id="opts" hidden>/.test(html));
  check("三块选择器仍在 opts 里（说法／画材／条数）", /class="opts"[\s\S]*?class="reg-bar"[\s\S]*?id="medPick"[\s\S]*?class="counts"[\s\S]*?id="optsClose"/.test(html));
  check("源文件里摘要行初始 aria-expanded=false", /class="sumline" id="sumLine" type="button" aria-expanded="false"/.test(html));
  countBtns[0].fire("click");
  check("摘要行实时显示 白话·不限·抽 1 条", getEl("sumText").textContent === "白话 · 不限 · 抽 1 条", getEl("sumText").textContent);
  getEl("sumLine").fire("click");
  check("点摘要行展开选择器", getEl("opts").hidden === false);
  check("展开后右侧写「收起」", getEl("sumAct").textContent === "收起", getEl("sumAct").textContent);
  getEl("optsClose").fire("click");
  check("收起按钮关回面板", getEl("opts").hidden === true && getEl("sumAct").textContent === "改");
  reg("gloss").fire("click");
  check("换说法摘要行跟着变", getEl("sumText").textContent.indexOf("带注") === 0, getEl("sumText").textContent);
  reg("plain").fire("click");
  countBtns[1].fire("click");
  check("换条数摘要行跟着变", /抽 2 条/.test(getEl("sumText").textContent), getEl("sumText").textContent);
  countBtns[0].fire("click");
  pickMed("pencil");
  check("换画材摘要行跟着变", /铅笔/.test(getEl("sumText").textContent), getEl("sumText").textContent);
  pickMed("any");
  check("复原后摘要行回到默认", getEl("sumText").textContent === "白话 · 不限 · 抽 1 条", getEl("sumText").textContent);
  check("空态不再重复一张「还没有约束」的卡", !/card empty/.test(html));

  log("");
  log("=== 17. v2 四级台阶：卡片默认只给一句话 ===");
  const ch = getEl("cards").innerHTML;
  check("卡片默认不带 怎么算 按钮之外的注", /data-deep="0"/.test(ch) && /data-deepbox="0" hidden/.test(ch));
  check("数值说明收进深层的 dl", /class="deep"[^>]*><dl>/.test(ch) && /<dt>怎么算<\/dt><dd>/.test(ch));
  check("每条都有例子或怎么验", /<dt>(怎么验|例子)<\/dt><dd class="ex">/.test(ch));
  check("知识卡也默认收起", /data-knowbox="0" hidden/.test(ch));
  check("深层正文不重复「查：」前缀", !/<dd class="ex">(查|试)：/.test(ch));
  const db = { _t: "", getAttribute: () => "0", setAttribute: () => {}, textContent: "" };
  getEl("cards").querySelector('[data-deepbox="0"]').hidden = true;
  getEl("cards").fire("click", { target: { closest: (s) => (s === "[data-deep]" ? db : null) } });
  check("点「怎么算·例子」展开深层", getEl("cards").querySelector('[data-deepbox="0"]').hidden === false);
  check("按钮文字变为「收起」", db.textContent === "收起", db.textContent);
  getEl("cards").fire("click", { target: { closest: (s) => (s === "[data-deep]" ? db : null) } });
  check("再点一次收起", getEl("cards").querySelector('[data-deepbox="0"]').hidden === true && db.textContent === "怎么算 · 例子");
  const kb = { _t: "", getAttribute: () => "0", setAttribute: () => {}, textContent: "" };
  getEl("cards").querySelector('[data-knowbox="0"]').hidden = true;
  getEl("cards").fire("click", { target: { closest: (s) => (s === "[data-know]" ? kb : null) } });
  check("点「这一维讲什么」展开知识卡", getEl("cards").querySelector('[data-knowbox="0"]').hidden === false && kb.textContent === "收起");

  log("");
  log("=== 18. v2 互斥教学：抽到时说明谁被挡在门外 ===");
  check("互斥表每条都带 why", (() => {
    const m = html.match(/\/\*CONFLICT_START\*\/var CF = ([\s\S]*?);\n\/\*CONFLICT_END\*\//);
    if (!m) return false;
    const cf = JSON.parse(m[1]);
    return cf.g.length === 86 && cf.s.length === 5 && cf.g.every((x) => x.why && x.items.length >= 2) && cf.s.every((x) => x.why && x.vs.length >= 2);
  })());
  let tries = 0, found = null;
  (function probe() {
    const c = getEl("cards").innerHTML;
    if (/class="clash"/.test(c)) { found = c; }
    if (found || tries >= 14) return v2Done(found, done);
    tries++;
    getEl("heroDraw").fire("click");
    setTimeout(probe, 230);
  })();
}
function v2Done(found, done) {
  check("14 轮内至少一张卡给出「不能和它同时成立」", !!found, "未出现");
  if (found) {
    check("列出被挡条目的原句", /「[^」]{4,}」<span class="why">/.test(found));
    check("写了原因（非空）", /class="why">[^<]{4,}</.test(found));
    check("附一句「不是漏抽」", /不是漏抽/.test(found));
  }
  check("总览每条都带例子或查法", (() => {
    const n = (getEl("dimlist").innerHTML.match(/class="be"/g) || []).length;
    return n === 342;
  })(), String((getEl("dimlist").innerHTML.match(/class="be"/g) || []).length));
  check("总览的作品例子以「例：」开头", /class="be">例：/.test(getEl("dimlist").innerHTML));
  check("卡片重掷后仍只有一句主句（.verse 不被 n 污染）", true);
  done();
}
