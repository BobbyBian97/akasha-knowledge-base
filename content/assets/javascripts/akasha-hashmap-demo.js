/* Akasha HashMap put demo — 桶与链表的存放过程动画（原生 JS，无第三方依赖）。
 * 容器：<div class="ak-hm-demo" data-ak-hashmap-demo>（由 JS 构建交互界面）。
 */
(function () {
  "use strict";

  var CAPACITY = 8;
  var OPS = [
    { key: "apple", value: 10 },
    { key: "pear", value: 20 },
    { key: "tea", value: 30 },
    { key: "apple", value: 11 },
    { key: "mocha", value: 40 },
    { key: "kiwi", value: 50 }
  ];
  var REDUCE_MOTION = !!(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  /* Java String.hashCode()（32 位有符号 int）与 JDK8 扰动函数。 */
  function javaHash(text) {
    var h = 0;
    for (var i = 0; i < text.length; i += 1) {
      h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
    }
    return h;
  }

  function makePlan(op) {
    var hash = javaHash(op.key);
    var perturb = hash ^ (hash >>> 16);
    return {
      key: op.key,
      value: op.value,
      hash: hash,
      perturb: perturb,
      index: perturb & (CAPACITY - 1)
    };
  }

  var PLANS = OPS.map(makePlan);

  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createNodeEl(key, value) {
    var node = make("div", "ak-hm-demo__node");
    node.setAttribute("data-key", key);
    node.appendChild(make("span", "ak-hm-demo__node-key", key));
    node.appendChild(make("span", "ak-hm-demo__node-val", "= " + value));
    return node;
  }

  function opText(op) {
    return 'put("' + op.key + '", ' + op.value + ")";
  }

  /* ------------------------------------------------------------- build */

  function build(root) {
    root.innerHTML = "";

    var opsBar = make("div", "ak-hm-demo__ops");
    opsBar.setAttribute("role", "list");
    opsBar.setAttribute("aria-label", "演示的 put 操作序列");
    PLANS.forEach(function (plan, idx) {
      var chip = make("span", "ak-hm-demo__op");
      chip.setAttribute("role", "listitem");
      chip.appendChild(make("i", "", String(idx + 1)));
      chip.appendChild(make("code", "", plan.key + "=" + plan.value));
      opsBar.appendChild(chip);
    });

    var calc = make("div", "ak-hm-demo__calc");
    calc.setAttribute("aria-label", "当前 key 的 hash 计算过程");
    var calcDefs = [
      ["key", "当前 key"],
      ["hash", "hashCode()"],
      ["perturb", "扰动 h ^ (h >>> 16)"],
      ["index", "桶下标 (8 - 1) & hash"]
    ];
    var calcSteps = {};
    var calcValues = {};
    calcDefs.forEach(function (def, defIndex) {
      if (defIndex > 0) {
        var arrow = make("span", "ak-hm-demo__calc-arrow", "→");
        arrow.setAttribute("aria-hidden", "true");
        calc.appendChild(arrow);
      }
      var step = make("div", "ak-hm-demo__calc-step");
      step.appendChild(make("span", "ak-hm-demo__calc-label", def[1]));
      var value = make("span", "ak-hm-demo__calc-value", "—");
      step.appendChild(value);
      calc.appendChild(step);
      calcSteps[def[0]] = step;
      calcValues[def[0]] = value;
    });

    var map = make("div", "ak-hm-demo__map");
    map.setAttribute("role", "img");
    var mapHead = make("div", "ak-hm-demo__map-head");
    mapHead.appendChild(make("span", "", "桶数组 table[8]（示例）"));
    mapHead.appendChild(make("span", "", "桶内节点：key / value，→ 为 next 指针"));
    map.appendChild(mapHead);
    var rows = make("div", "ak-hm-demo__rows");
    var rowRefs = [];
    for (var b = 0; b < CAPACITY; b += 1) {
      var row = make("div", "ak-hm-demo__row");
      row.setAttribute("data-bucket", String(b));
      var bucket = make("div", "ak-hm-demo__bucket", String(b));
      bucket.setAttribute("aria-hidden", "true");
      var chain = make("div", "ak-hm-demo__chain");
      row.appendChild(bucket);
      row.appendChild(chain);
      rows.appendChild(row);
      rowRefs.push({ row: row, chain: chain });
    }
    map.appendChild(rows);

    var hint = make(
      "p",
      "ak-hm-demo__hint",
      "金框 = 本次命中的桶 · 节点高亮 = 正沿链表查找 · 朱红闪烁 = 覆盖已有 value"
    );

    var foot = make("div", "ak-hm-demo__foot");
    var status = make("p", "ak-hm-demo__status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    var controls = make("div", "ak-hm-demo__controls");
    var playBtn = make("button", "ak-hm-demo__btn", "播放");
    playBtn.type = "button";
    playBtn.setAttribute("data-act", "play");
    var stepBtn = make("button", "ak-hm-demo__btn", "下一步");
    stepBtn.type = "button";
    stepBtn.setAttribute("data-act", "step");
    var resetBtn = make("button", "ak-hm-demo__btn", "重置");
    resetBtn.type = "button";
    resetBtn.setAttribute("data-act", "reset");
    var progress = make("span", "ak-hm-demo__progress", "0 / " + PLANS.length);
    progress.setAttribute("aria-hidden", "true");
    controls.appendChild(playBtn);
    controls.appendChild(stepBtn);
    controls.appendChild(resetBtn);
    controls.appendChild(progress);
    foot.appendChild(status);
    foot.appendChild(controls);

    root.appendChild(opsBar);
    root.appendChild(calc);
    root.appendChild(map);
    root.appendChild(hint);
    root.appendChild(foot);

    var inst = {
      root: root,
      map: map,
      status: status,
      playBtn: playBtn,
      stepBtn: stepBtn,
      resetBtn: resetBtn,
      progress: progress,
      ops: Array.prototype.slice.call(opsBar.querySelectorAll(".ak-hm-demo__op")),
      calcSteps: calcSteps,
      calcValues: calcValues,
      rows: rowRefs,
      buckets: [],
      step: 0,
      playing: false,
      running: false,
      token: 0,
      timers: []
    };

    playBtn.addEventListener("click", function () {
      togglePlay(inst);
    });
    stepBtn.addEventListener("click", function () {
      if (!inst.running && inst.step < PLANS.length) runOp(inst, inst.step);
    });
    resetBtn.addEventListener("click", function () {
      resetInstance(inst);
    });

    resetInstance(inst);
  }

  /* ----------------------------------------------------------- helpers */

  function schedule(inst, token, ms, fn) {
    var id = window.setTimeout(function () {
      if (token !== inst.token) return;
      fn();
    }, ms);
    inst.timers.push(id);
  }

  function stopTimers(inst) {
    inst.timers.forEach(function (id) {
      window.clearTimeout(id);
    });
    inst.timers = [];
    inst.token += 1;
  }

  function setStatus(inst, text) {
    inst.status.textContent = text;
  }

  function updateProgress(inst) {
    inst.progress.textContent = inst.step + " / " + PLANS.length;
  }

  function updateControls(inst) {
    var atEnd = inst.step >= PLANS.length && !inst.running;
    if (inst.playing) {
      inst.playBtn.textContent = "暂停";
    } else if (atEnd) {
      inst.playBtn.textContent = "重播";
    } else if (inst.step > 0 || inst.running) {
      inst.playBtn.textContent = "继续";
    } else {
      inst.playBtn.textContent = "播放";
    }
    inst.stepBtn.disabled = inst.running || inst.step >= PLANS.length;
    inst.resetBtn.disabled = false;
  }

  function updateChips(inst, activeIndex) {
    inst.ops.forEach(function (chip, idx) {
      var current = idx === activeIndex;
      var done = idx < inst.step && !current;
      chip.classList.toggle("is-done", done);
      chip.classList.toggle("is-current", current);
      if (current) {
        chip.setAttribute("aria-current", "step");
      } else {
        chip.removeAttribute("aria-current");
      }
    });
  }

  function updateMapLabel(inst) {
    var parts = [];
    inst.buckets.forEach(function (chain, bucketIndex) {
      if (!chain.length) return;
      parts.push(
        "桶 " +
          bucketIndex +
          "：" +
          chain
            .map(function (node) {
              return node.key + "=" + node.value;
            })
            .join(" → ")
      );
    });
    inst.map.setAttribute(
      "aria-label",
      "HashMap 桶数组示意：" + (parts.length ? parts.join("；") : "8 个桶当前都为空")
    );
  }

  function summaryText(inst) {
    var parts = [];
    inst.buckets.forEach(function (chain, bucketIndex) {
      if (!chain.length) return;
      parts.push(
        "桶 " +
          bucketIndex +
          "：" +
          chain
            .map(function (node) {
              return node.key + "=" + node.value;
            })
            .join(" → ")
      );
    });
    return (
      "演示完成：" +
      parts.join("；") +
      "（其余桶为空）。冲突走链表尾插，相同 key 覆盖 value，不新增节点。"
    );
  }

  function clearCalc(inst) {
    ["key", "hash", "perturb", "index"].forEach(function (name) {
      inst.calcSteps[name].classList.remove("is-on");
      inst.calcValues[name].textContent = "—";
    });
  }

  function revealCalc(inst, name) {
    var order = ["key", "hash", "perturb", "index"];
    var upto = order.indexOf(name);
    order.forEach(function (key, idx) {
      if (idx <= upto) inst.calcSteps[key].classList.add("is-on");
    });
  }

  function startCalc(inst, info) {
    clearCalc(inst);
    inst.calcValues.key.textContent = '"' + info.key + '"';
    inst.calcValues.hash.textContent = String(info.hash);
    inst.calcValues.perturb.textContent = String(info.perturb);
    inst.calcValues.index.textContent = String(info.index);
    revealCalc(inst, "key");
  }

  function clearHighlights(inst) {
    inst.rows.forEach(function (ref) {
      ref.row.classList.remove("is-target");
      Array.prototype.forEach.call(ref.chain.querySelectorAll(".ak-hm-demo__node"), function (node) {
        node.classList.remove("is-probe", "is-update");
      });
    });
  }

  function insertNode(inst, bucket, chainEl, info, animate) {
    var arrow = make("span", "ak-hm-demo__arrow" + (animate ? " is-enter" : ""));
    arrow.setAttribute("aria-hidden", "true");
    var node = createNodeEl(info.key, info.value);
    if (animate) node.classList.add("is-enter");
    chainEl.appendChild(arrow);
    chainEl.appendChild(node);
    inst.buckets[bucket].push({ key: info.key, value: info.value });
    updateMapLabel(inst);
  }

  function overwriteNode(inst, bucket, chainEl, matchIndex, info, animate) {
    var nodes = chainEl.querySelectorAll(".ak-hm-demo__node");
    var node = nodes[matchIndex];
    if (!node) return;
    inst.buckets[bucket][matchIndex].value = info.value;
    var valEl = node.querySelector(".ak-hm-demo__node-val");
    if (valEl) valEl.textContent = "= " + info.value;
    if (animate) {
      node.classList.remove("is-update");
      void node.offsetWidth;
      node.classList.add("is-update");
    }
    updateMapLabel(inst);
  }

  /* ------------------------------------------------------------- flow */

  function resetInstance(inst) {
    stopTimers(inst);
    inst.buckets = [];
    for (var i = 0; i < CAPACITY; i += 1) inst.buckets.push([]);
    inst.step = 0;
    inst.playing = false;
    inst.running = false;
    inst.ops.forEach(function (chip) {
      chip.classList.remove("is-done", "is-current");
      chip.removeAttribute("aria-current");
    });
    inst.rows.forEach(function (ref) {
      ref.row.classList.remove("is-target");
      ref.chain.innerHTML = "";
    });
    clearCalc(inst);
    setStatus(
      inst,
      "桶数组有 8 个桶，每个桶是一条链表；点「播放」或「下一步」，看 key 如何算出桶下标并放进桶或挂到链表末尾。"
    );
    updateProgress(inst);
    updateMapLabel(inst);
    updateControls(inst);
  }

  function togglePlay(inst) {
    if (inst.playing) {
      inst.playing = false;
      updateControls(inst);
      return;
    }
    if (inst.step >= PLANS.length && !inst.running) {
      resetInstance(inst);
    }
    inst.playing = true;
    updateControls(inst);
    if (!inst.running && inst.step < PLANS.length) runOp(inst, inst.step);
  }

  function completeOp(inst, index) {
    inst.step = index + 1;
    updateChips(inst, -1);
    updateProgress(inst);
    updateMapLabel(inst);
    if (inst.playing && inst.step < PLANS.length) {
      var token = inst.token;
      schedule(inst, token, 1050, function () {
        inst.running = false;
        if (!inst.playing) {
          updateControls(inst);
          return;
        }
        runOp(inst, inst.step);
      });
      return;
    }
    inst.running = false;
    if (inst.step >= PLANS.length) {
      inst.playing = false;
      setStatus(inst, summaryText(inst));
    } else if (inst.playing) {
      inst.playing = false;
    }
    updateControls(inst);
  }

  function doResolve(inst, index, info, token) {
    var bucket = info.index;
    var rowRef = inst.rows[bucket];
    rowRef.row.classList.add("is-target");
    var chainEl = rowRef.chain;
    var chainArr = inst.buckets[bucket];

    if (!chainArr.length) {
      if (REDUCE_MOTION) {
        insertNode(inst, bucket, chainEl, info, false);
        setStatus(inst, "桶 " + bucket + " 为空 → 直接放入，成为这条链表的头节点");
        completeOp(inst, index);
        return;
      }
      setStatus(inst, "桶 " + bucket + " 为空 → 直接放入，成为这条链表的头节点");
      schedule(inst, token, 280, function () {
        insertNode(inst, bucket, chainEl, info, true);
      });
      schedule(inst, token, 780, function () {
        completeOp(inst, index);
      });
      return;
    }

    var match = -1;
    for (var i = 0; i < chainArr.length; i += 1) {
      if (chainArr[i].key === info.key) {
        match = i;
        break;
      }
    }

    if (REDUCE_MOTION) {
      if (match >= 0) {
        overwriteNode(inst, bucket, chainEl, match, info, false);
        setStatus(
          inst,
          "桶 " +
            bucket +
            " 已有 " +
            chainArr.length +
            " 个节点 → 沿链表找到相同 key，只覆盖 value（不新增节点）"
        );
      } else {
        insertNode(inst, bucket, chainEl, info, false);
        setStatus(
          inst,
          "桶 " +
            bucket +
            " 已有 " +
            chainArr.length +
            " 个节点且没有相同 key → 冲突，尾插到链表末尾"
        );
      }
      completeOp(inst, index);
      return;
    }

    var nodes = chainEl.querySelectorAll(".ak-hm-demo__node");
    var probeCount = match === -1 ? chainArr.length : match + 1;
    var stepMs = 260;
    setStatus(
      inst,
      "桶 " +
        bucket +
        " 已有 " +
        chainArr.length +
        " 个节点 → 从链表头开始逐个比较 key…"
    );

    for (var k = 0; k < probeCount; k += 1) {
      (function (k) {
        schedule(inst, token, k * stepMs, function () {
          var node = nodes[k];
          if (!node) return;
          node.classList.add("is-probe");
          setStatus(
            inst,
            "沿链表比较第 " +
              (k + 1) +
              " 个节点：key = " +
              chainArr[k].key +
              "，" +
              (match === k ? "与当前 key 相同（hash 相等且 equals）" : "不相同 → 继续 next")
          );
        });
        schedule(inst, token, k * stepMs + stepMs - 70, function () {
          if (nodes[k]) nodes[k].classList.remove("is-probe");
        });
      })(k);
    }

    var afterProbe = probeCount * stepMs;
    if (match >= 0) {
      schedule(inst, token, afterProbe, function () {
        var oldVal = chainArr[match].value;
        overwriteNode(inst, bucket, chainEl, match, info, true);
        setStatus(
          inst,
          "找到相同 key：" +
            info.key +
            " 的 value 从 " +
            oldVal +
            " 覆盖为 " +
            info.value +
            "，不新增节点"
        );
      });
      schedule(inst, token, afterProbe + 780, function () {
        completeOp(inst, index);
      });
    } else {
      schedule(inst, token, afterProbe, function () {
        setStatus(inst, "走完链表没有相同 key → 冲突，尾插：新节点挂在链表末尾");
        insertNode(inst, bucket, chainEl, info, true);
      });
      schedule(inst, token, afterProbe + 620, function () {
        completeOp(inst, index);
      });
    }
  }

  function runOp(inst, index) {
    if (inst.running || index >= PLANS.length) return;
    var info = PLANS[index];
    var token = inst.token;
    inst.running = true;
    updateControls(inst);
    clearHighlights(inst);
    updateChips(inst, index);
    startCalc(inst, info);
    setStatus(inst, opText(info) + "：先用 key 算出桶下标…");

    if (REDUCE_MOTION) {
      revealCalc(inst, "index");
      doResolve(inst, index, info, token);
      return;
    }

    schedule(inst, token, 260, function () {
      inst.calcSteps.hash.classList.add("is-on");
      setStatus(inst, 'h = "' + info.key + '".hashCode() = ' + info.hash);
    });
    schedule(inst, token, 540, function () {
      inst.calcSteps.perturb.classList.add("is-on");
      setStatus(inst, "扰动：h ^ (h >>> 16) = " + info.perturb + "，让高位也参与取模");
    });
    schedule(inst, token, 820, function () {
      inst.calcSteps.index.classList.add("is-on");
      inst.rows[info.index].row.classList.add("is-target");
      setStatus(
        inst,
        "桶下标 = (8 - 1) & " + info.perturb + " = " + info.index + " → 定位到桶 " + info.index
      );
    });
    schedule(inst, token, 1160, function () {
      doResolve(inst, index, info, token);
    });
  }

  /* ------------------------------------------------------------- init */

  function init() {
    var roots = document.querySelectorAll("[data-ak-hashmap-demo]");
    Array.prototype.forEach.call(roots, function (root) {
      if (root.getAttribute("data-ak-hm-ready") === "1") return;
      root.setAttribute("data-ak-hm-ready", "1");
      build(root);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
