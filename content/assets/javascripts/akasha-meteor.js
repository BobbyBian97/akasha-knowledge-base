/* Akasha meteors — decorative pointer-move streaks, no dependencies. */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var contrastQuery = window.matchMedia("(prefers-contrast: more)");
  var fineQuery = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");

  var MAX_METEORS = 24;
  var MIN_DISTANCE = 8;
  var MIN_INTERVAL = 35;
  var MIN_LIFE = 400;
  var MAX_LIFE = 800;
  var MIN_TAIL = 16;
  var MAX_TAIL = 76;

  var PALETTE = {
    light: { tail: "167, 123, 45", core: "255, 248, 231" },
    dark: { tail: "224, 192, 122", core: "255, 243, 208" }
  };

  var canvas = null;
  var ctx = null;
  var width = 0;
  var height = 0;
  var meteors = [];
  var raf = null;
  var prev = null;
  var anchor = null;
  var lastSpawnAt = 0;

  function allowed() {
    return !reduceQuery.matches && !contrastQuery.matches && fineQuery.matches;
  }

  function scheme() {
    return document.body.getAttribute("data-md-color-scheme") === "slate" ? "dark" : "light";
  }

  function resize() {
    if (!canvas || !ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.className = "ak-meteor-canvas";
    canvas.setAttribute("data-ak-meteor", "");
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      canvas = null;
      return;
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    meteors = [];
    prev = null;
    anchor = null;
    if (ctx && canvas) ctx.clearRect(0, 0, width, height);
  }

  function spawn(x, y, ux, uy, speed) {
    var life = MIN_LIFE + Math.random() * (MAX_LIFE - MIN_LIFE);
    var tail = Math.max(MIN_TAIL, Math.min(MAX_TAIL, 14 + speed * 34 + Math.random() * 10));
    var jitter = (Math.random() - 0.5) * 5;
    meteors.push({
      x: x,
      y: y,
      ux: ux,
      uy: uy,
      px: -uy,
      py: ux,
      tail: tail,
      life: life,
      born: performance.now(),
      jitter: jitter,
      width: 1.1 + Math.random() * 0.8
    });
    if (meteors.length > MAX_METEORS) meteors.shift();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function drawMeteor(meteor, now) {
    var age = now - meteor.born;
    var progress = Math.min(1, age / meteor.life);
    var alpha = 1 - progress;
    alpha = alpha * alpha * (3 - 2 * alpha);
    if (alpha <= 0) return;

    var colors = PALETTE[scheme()];
    var hx = meteor.x + meteor.ux * progress * 10 + meteor.px * meteor.jitter * progress;
    var hy = meteor.y + meteor.uy * progress * 10 + meteor.py * meteor.jitter * progress;
    var tx = hx - meteor.ux * meteor.tail;
    var ty = hy - meteor.uy * meteor.tail;

    var gradient = ctx.createLinearGradient(hx, hy, tx, ty);
    gradient.addColorStop(0, "rgba(" + colors.core + ", " + (alpha * 0.95).toFixed(3) + ")");
    gradient.addColorStop(0.28, "rgba(" + colors.tail + ", " + (alpha * 0.75).toFixed(3) + ")");
    gradient.addColorStop(1, "rgba(" + colors.tail + ", 0)");

    ctx.strokeStyle = gradient;
    ctx.lineWidth = meteor.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    var glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, 4.5);
    glow.addColorStop(0, "rgba(" + colors.core + ", " + (alpha * 0.55).toFixed(3) + ")");
    glow.addColorStop(1, "rgba(" + colors.tail + ", 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function frame(now) {
    raf = null;
    if (!ctx || !allowed()) {
      stop();
      return;
    }
    ctx.clearRect(0, 0, width, height);

    var alive = [];
    for (var i = 0; i < meteors.length; i += 1) {
      var meteor = meteors[i];
      if (now - meteor.born < meteor.life) {
        drawMeteor(meteor, now);
        alive.push(meteor);
      }
    }
    meteors = alive;

    if (meteors.length) {
      raf = requestAnimationFrame(frame);
    }
  }

  function onMove(event) {
    if (!allowed()) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;

    ensureCanvas();
    if (!ctx) return;

    var now = performance.now();
    var x = event.clientX;
    var y = event.clientY;

    if (!prev) {
      prev = { x: x, y: y, t: now };
      anchor = { x: x, y: y };
      return;
    }
    if (!anchor) anchor = { x: x, y: y };

    var stepX = x - prev.x;
    var stepY = y - prev.y;
    var stepTime = Math.max(1, now - prev.t);
    var stepDist = Math.sqrt(stepX * stepX + stepY * stepY);
    prev = { x: x, y: y, t: now };

    var movedX = x - anchor.x;
    var movedY = y - anchor.y;
    var moved = Math.sqrt(movedX * movedX + movedY * movedY);
    if (moved < MIN_DISTANCE) return;

    /* 静止后重新起步：丢弃跨过停顿的位移，避免朝旧方向甩出长尾迹。 */
    if (stepDist < 0.5 && now - lastSpawnAt > 200) {
      anchor = { x: x, y: y };
      return;
    }
    if (now - lastSpawnAt < MIN_INTERVAL) return;

    var ux = movedX / moved;
    var uy = movedY / moved;
    if (stepDist > 0.5) {
      ux = stepX / stepDist;
      uy = stepY / stepDist;
    }

    var speed = stepDist / stepTime;
    spawn(x, y, ux, uy, speed);
    anchor = { x: x, y: y };
    lastSpawnAt = now;

    if (!raf) raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (!allowed()) {
      stop();
    } else {
      ensureCanvas();
    }
  }

  function init() {
    ensureCanvas();
    window.addEventListener("pointermove", onMove, { passive: true });
    sync();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener("change", sync);
    contrastQuery.addEventListener("change", sync);
    fineQuery.addEventListener("change", sync);
  } else {
    reduceQuery.addListener(sync);
    contrastQuery.addListener(sync);
    fineQuery.addListener(sync);
  }
})();
