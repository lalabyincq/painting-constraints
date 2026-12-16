(function () {
  var btn = document.getElementById("drawBtn");
  var i = 0, log = [];
  function report() {
    var seen = JSON.parse(localStorage.getItem("pce.seen") || "{}");
    var total = 0, dupDims = [];
    Object.keys(seen).forEach(function (k) {
      total += seen[k].length;
      if (new Set(seen[k]).size !== seen[k].length) dupDims.push(k);
    });
    var d = {}, p = {};
    log.forEach(function (s) {
      var t = s.split("|");
      var dim = (t[0].split("·")[1] || t[0]).trim();
      d[s] = (d[s] || 0) + 1;
      p[dim] = (p[dim] || 0) + 1;
    });
    var dupV = Object.keys(d).filter(function (k) { return d[k] > 1; });
    var out = {
      "连抽次数": log.length,
      "不同禁令": Object.keys(d).length,
      "重复禁令": dupV,
      "已抽记忆条数": total,
      "维度内重复": dupDims,
      "各维度分布": p
    };
    var pre = document.createElement("pre");
    pre.setAttribute("style", "position:fixed;inset:0;z-index:999;background:#fff;color:#000;font:13px monospace;padding:10px;white-space:pre-wrap;overflow:auto");
    pre.textContent = JSON.stringify(out, null, 1);
    document.body.appendChild(pre);
  }
  function step() {
    if (i++ >= 30) { report(); return; }
    btn.click();
    setTimeout(function () {
      var v = (document.querySelector(".card .verse") || {}).textContent || "";
      var tag = (document.querySelector(".card .tag") || {}).textContent || "";
      log.push(tag + "|" + v);
      setTimeout(step, 10);
    }, 220);
  }
  step();
})();
