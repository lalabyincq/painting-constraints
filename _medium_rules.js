/* 媒材能力表 + 禁令依赖标注（与 _merge_pool.js 联动，注入 BANS 时带上 m 字段）

   判据只有一条：
     一条禁令的 m = 「缺了这项能力，这条要求在画面上做不出来」的能力。

   由此推出两条处理，这是旧版正则最常搞错的地方：
     · 要求型（必须出现 / 必须做出 / 只能使用）→ 标所需能力。
       「画完必须删掉三分之一」缺 erase 做不出来 → 标 erase。
     · 限制型（禁止 / 不得 / 最多 / 不许）再看它约束的是什么：
       约束「画面事实」→ 不标。缺能力者天然满足，标了反而把能画的人挡在外面。
         「禁止均匀分布」「禁止任何边缘与画框平行」任何画材都成立 → 不标。
       约束「是否在动用某项能力」→ 标。没有这项能力，这条指令就没有对象。
         「禁止擦除」「禁止调色」「禁止使用白色颜料」「笔压必须一致」
         「同一区域最多叠两层」「中途不得增加新颜色」
         —— 手里没有橡皮/调色盘/白颜料/压感的人，这几句不是约束，是空话。
   唯一反例：限制的对象正好是「有没有这项能力」本身，且缺能力即必然违规。
       「禁止使用黑与白」对纯黑单色笔 → color 整维按 DIM_DEFAULT 走 hue。

   旧版靠 RULES 正则猜，命中「颜色」就标 hue、「线宽」就标 press，
   既漏（「删掉三分之一」一个词都不命中）又过（「禁止擦除」被标 erase）。
   现在改为显式表：凡不在 NEEDS 也不在 DIM_DEFAULT 的，就是「任何画材都能做」。
*/

const CAPS = {
  hue: "色相与纯度",
  mix: "调色",
  opaque: "不透明覆盖",
  glaze: "透明叠色",
  wet: "湿接晕染",
  press: "笔压线宽",
  erase: "擦除",
  white: "白颜料",
  liquid: "有干燥过程",
  fill: "无缝平涂"
};

/* 每种画材具备哪几种能力。唯一数据源：src/media-v2.json（26 种，见 _inject_media.js 注入 index.html） */
const MEDIA = [
  { key: "any", name: "不限", caps: Object.keys(CAPS) }
].concat(
  require("./src/media-v2.json").map((m) => ({
    key: m.key,
    name: m.name,
    caps: Object.keys(CAPS).filter((k) => m.caps[k])
  }))
);

/* 维度默认依赖：色相这一维整块只对能出颜色的画材开放 */
const DIM_DEFAULT = {
  color: ["hue"]
};

/* 显式依赖表：key = 维度|禁令原文（逐字）。只写「要求型」，限制型一律不写 */
const NEEDS = {
  /* ── 疏密场：笔触大小变化靠压感 ── */
  "density|笔触必须随密度增大而变小": ["press"],
  "density|笔触必须由大到小依次排布": ["press"],
  /* 「每一笔的粗细必须相同」的对象是线宽。线宽固定不变的笔（针管笔、圆珠笔、金属笔尖）
     根本不存在"让粗细不同"这个选项，这条对它是空话；只有能靠压/角度改宽的笔才成立。 */
  "density|每一笔的粗细必须相同": ["press"],

  /* ── 注意力场：饱和度最高处需要能出颜色 ── */
  "attention|焦点的饱和度必须全幅最高": ["hue"],

  /* ── 平面重力场：纯度承担重量 ── */
  "gravity|纯度最高处必须承担全幅最重": ["hue"],

  /* ── 明度场：白颜料盖出最亮（与「靠留白给出」互斥的一组） ── */
  "value|最亮一级必须用白颜料盖出": ["white"],

  /* ── 材料边界：要动调色盘、要挤水、要用笔侧、要分颜色 ── */
  "material|调色盘上最多两处颜色": ["hue", "mix"],
  "material|笔必须挤干后再蘸色": ["mix", "wet"],
  "material|调色盘必须放在画的右侧": ["mix"],
  "material|禁止调色": ["mix"],
  "material|禁止使用白色颜料": ["white"],
  "material|中途不得增加新颜色": ["hue"],
  /* 「颜色不得超过 N 种」「只能黑白两色」的对象就是色相本身：
     单色媒材（铅笔、炭笔、针管笔、金属笔尖）没有"用几种颜色"这个选项，
     这条对它是自动成立的空话，抽到等于白占一格。 */
  "material|颜色不得超过 3 种": ["hue"],
  "material|只能使用黑白两色": ["hue"],
  "material|每笔含水量必须一致": ["wet"],
  "material|只许用笔的侧面": ["press"],
  "material|只允许两种颜色，且一深一浅": ["hue"],
  /* 「在颜料里加媒介剂」要两件事同时成立：颜料是能倒出来调、能稀释的液体（liquid），
     并且有容器可调（mix）。针管笔/圆珠笔/钢笔是封在笔里的墨水，介质根本不存在；
     手绘板无颜料；水毛笔只能出水；水粉/水彩/油画/丙烯/水墨/国画颜料才成立。 */
  "material|禁止在颜料里加媒介剂": ["liquid", "mix"],

  /* ── 手的时间：干叠、一次成型、趁湿、提笔出锋 ── */
  "time|禁止覆盖": ["glaze"],
  "time|必须一次成型": ["opaque"],
  "time|必须等上层干透再叠": ["liquid"],
  "time|必须趁湿接色": ["wet"],
  "time|每种颜色只许蘸一次": ["hue", "mix"],
  "time|每笔末端必须提笔出锋": ["press"],
  "time|全幅笔压必须一致": ["press"],
  "time|同一区域最多叠两层": ["glaze"],

  /* ── 第 10 项能力 fill（2026-12-17，D24）：要求「铺出无缝实底」，只有排线的笔做不到 ── */
  "gravity|背景必须单色平涂": ["fill"],
  "stop|两处细节必须合并成一块平涂": ["fill"],
  "stop|必须有一块被完全涂满": ["fill"],

  /* ── 停止与删除：真的要从画面上把已有的东西拿掉 ── */
  "stop|画完必须删掉三分之一": ["erase"],
  "stop|必须删掉面积最大的一块": ["erase"],
  "stop|必须删掉自己最满意的一处": ["erase"],
  "stop|必须删掉画面中最细的线": ["erase"],
  "stop|小于 1 平方厘米的单元全删": ["erase"],
  "stop|擦除必须只朝一个方向": ["erase"],
  "stop|禁止擦除": ["erase"],
  "stop|完成前必须整体罩一层薄色": ["glaze"]
};

/* 旧版误标、现在明确不标的 10 条（限制型，缺能力者天然满足，标了等于把能画的人也挡在外面）：
   unit|禁止使用色块            unit|禁止出现任何轮廓线
   material|禁止调色            material|禁止使用白色颜料
   material|颜色不得超过 3 种    material|只能使用黑白两色
   time|同一区域最多叠两层（已改标 glaze）
   现仅剩 4 条：unit|禁止使用色块、unit|禁止出现任何轮廓线、
                material|颜色不得超过 3 种、material|只能使用黑白两色
   —— 这 4 条约束的是画面事实，任何画材都成立。 */

function needsOf(dimKey, v) {
  const key = dimKey + "|" + v;
  if (Object.prototype.hasOwnProperty.call(NEEDS, key)) return NEEDS[key].slice();
  return (DIM_DEFAULT[dimKey] || []).slice();
}

function hasAll(medium, needs) {
  const caps = MEDIA.filter((m) => m.key === medium)[0].caps;
  return needs.every((n) => caps.indexOf(n) >= 0);
}

/* 给整池打标：空依赖就不写字段，省体积 */
function tag(pool) {
  let tagged = 0;
  Object.keys(pool).forEach((k) => {
    pool[k].forEach((item) => {
      const need = needsOf(k, item.v);
      if (need.length) { item.m = need; tagged++; } else { delete item.m; }
    });
  });
  return tagged;
}

/* 校验：NEEDS 里的 key 必须都能在池里落到条目上，防止改文案后静默失效 */
function verify(pool) {
  const miss = [];
  Object.keys(NEEDS).forEach((key) => {
    const i = key.indexOf("|");
    const dim = key.slice(0, i), v = key.slice(i + 1);
    if (!pool[dim] || !pool[dim].some((x) => x.v === v)) miss.push(key);
  });
  return miss;
}

module.exports = { CAPS, MEDIA, DIM_DEFAULT, NEEDS, needsOf, hasAll, tag, verify };
