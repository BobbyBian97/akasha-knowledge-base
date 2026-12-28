/* Akasha meteors — layered pointer-move star streaks, no dependencies. */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var contrastQuery = window.matchMedia("(prefers-contrast: more)");
  var fineQuery = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");

  var MAX_TRAILS = 36;
  var MAX_EMBERS = 240;
  var MAX_RINGS = 6;
  var MIN_DISTANCE = 8;
  var MIN_INTERVAL = 28;
  var MIN_LIFE = 400;
  var MAX_LIFE = 900;
  var MIN_TAIL = 18;
  var MAX_TAIL = 96;
  var BIG_TAIL = 140;
  var BIG_CHANCE = 0.1;
  var SPLIT_SPEED = 2.2;
  var SPLIT_CHANCE = 0.35;
  var EMBER_MIN_LIFE = 500;
  var EMBER_MAX_LIFE = 1400;
  var BURST_EMBERS = 16;

  /* 金白三层次：象牙白 / 香槟金 / 暖琥珀；浅深色主题各一套。 */
  var PALETTE = {
    light: {
      head: "204, 162, 80",
      core: "255, 250, 234",
      ivory: "236, 204, 138",
      champagne: "182, 136, 50",
      amber: "124, 86, 28",
      spark: "255, 247, 226"
    },
    dark: {
      head: "255, 242, 204",
      core: "255, 255, 246",
      ivory: "255, 246, 222",
      champagne: "234, 196, 112",
      amber: "184, 132, 58",
      spark: "255, 238, 194"
    }
  };

  var canvas = null;
  var ctx = null;
  var width = 0;
  var height = 0;
  var trails = [];
  var embers = [];
  var rings = [];
  var raf = null;
  var prev = null;
  var anchor = null;
  var lastSpawnAt = 0;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function allowed() {
    return !reduceQuery.matches && !contrastQuery.matches && fineQuery.matches;
  }

  function scheme() {
    return document.body.getAttribute("data-md-color-scheme") === "slate" ? "dark" : "light";
  }

  function ensureRaf() {
    if (!raf && ctx && allowed() && !document.hidden) raf = requestAnimationFrame(frame);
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
    trails = [];
    embers = [];
    rings = [];
    prev = null;
    anchor = null;
    if (ctx && canvas) {
      ctx.clearRect(0, 0, width, height);
      canvas.dataset.akMeteorCount = "0";
      canvas.dataset.akEmberCount = "0";
    }
  }

  function pushEmber(ember) {
    if (embers.length >= MAX_EMBERS) embers.shift();
    embers.push(ember);
  }

  function spawnEmber(x, y, ux, uy, extras) {
    var now = performance.now();
    var sparkle = Math.random() < 0.32;
    var spread = 0.9;
    var backX = -ux;
    var backY = -uy;
    var ang = (Math.random() - 0.5) * spread;
    var c = Math.cos(ang);
    var s = Math.sin(ang);
    var dx = backX * c - backY * s;
    var dy = backX * s + backY * c;
    var speed = 0.018 + Math.random() * 0.065;
    var life = EMBER_MIN_LIFE + Math.random() * (EMBER_MAX_LIFE - EMBER_MIN_LIFE);
    if (extras && extras.big) {
      sparkle = Math.random() < 0.55;
      speed *= 1.4;
      life = Math.min(EMBER_MAX_LIFE, life * 1.15);
    }
    var toneRoll = Math.random();
    var tone = toneRoll < 0.4 ? "champagne" : toneRoll < 0.78 ? "amber" : "ivory";
    pushEmber({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 4,
      vx: dx * speed,
      vy: dy * speed,
      life: life,
      born: now,
      size: sparkle ? 1.5 + Math.random() * (extras && extras.big ? 2 : 1.4) : 0.7 + Math.random() * 1.1,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.004,
      star: sparkle,
      tone: tone
    });
  }

  function spawnTrail(x, y, ux, uy, speed, options) {
    if (trails.length >= MAX_TRAILS) return;
    var opts = options || {};
    var mini = !!opts.mini;
    var big = !mini && Math.random() < BIG_CHANCE;
    var baseTail = 18 + speed * 34 + Math.random() * 12;
    var tail = big
      ? clamp(baseTail * 1.5, 64, BIG_TAIL)
      : clamp(baseTail, MIN_TAIL, MAX_TAIL);
    if (mini) tail = Math.max(14, tail * 0.5);
    var life = big
      ? 680 + Math.random() * 220
      : mini
        ? 340 + Math.random() * 260
        : MIN_LIFE + Math.random() * (MAX_LIFE - MIN_LIFE);
    var now = performance.now();
    var trail = {
      x: x,
      y: y,
      ux: ux,
      uy: uy,
      px: -uy,
      py: ux,
      tail: tail,
      width: big ? 2.4 : mini ? 0.9 : 1.2 + Math.random() * 0.7,
      life: life,
      born: now,
      big: big,
      mini: mini,
      bend: (Math.random() - 0.5) * (big ? 24 : 10),
      advance: 8 + speed * 4,
      emberEvery: big ? 26 : 44,
      nextEmber: now + 12 + Math.random() * 30
    };
    trails.push(trail);
    if (trails.length > MAX_TRAILS) trails.shift();

    if (
      !opts.noSplit &&
      !mini &&
      trails.length <= MAX_TRAILS - 2 &&
      speed > SPLIT_SPEED &&
      Math.random() < SPLIT_CHANCE
    ) {
      var count = 1 + (Math.random() < 0.45 ? 1 : 0);
      for (var i = 0; i < count; i++) {
        var angle = (i === 0 ? 1 : -1) * (0.14 + Math.random() * 0.16);
        var c = Math.cos(angle);
        var s = Math.sin(angle);
        spawnTrail(
          x + (Math.random() - 0.5) * 6,
          y + (Math.random() - 0.5) * 6,
          ux * c - uy * s,
          ux * s + uy * c,
          speed * 0.85,
          { mini: true, noSplit: true }
        );
      }
    }
  }

  function burst(x, y) {
    if (!ctx || !allowed() || document.hidden) return;
    var now = performance.now();
    rings.push({ x: x, y: y, born: now, life: 560 });
    if (rings.length > MAX_RINGS) rings.shift();

    var tones = ["champagne", "amber", "ivory", "champagne"];
    for (var i = 0; i < BURST_EMBERS; i += 1) {
      var angle = (Math.PI * 2 * i) / BURST_EMBERS + (Math.random() - 0.5) * 0.35;
      var speed = 0.07 + Math.random() * 0.22;
      var sparkle = i % 3 === 0;
      pushEmber({
        x: x + Math.cos(angle) * 2,
        y: y + Math.sin(angle) * 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 460 + Math.random() * 680,
        born: now,
        size: sparkle ? 1.8 + Math.random() * 2 : 0.8 + Math.random() * 1.2,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.006,
        star: sparkle,
        tone: tones[i % tones.length]
      });
    }
    ensureRaf();
  }

  function drawStar(x, y, radius, rotation, fillRgb, alpha, coreRgb) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    var inner = radius * 0.28;
    ctx.beginPath();
    for (var i = 0; i < 8; i += 1) {
      var rad = i % 2 === 0 ? radius : inner;
      var a = (Math.PI / 4) * i;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(" + fillRgb + ", " + alpha.toFixed(3) + ")";
    ctx.fill();
    if (radius > 3) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(" + coreRgb + ", " + (alpha * 0.95).toFixed(3) + ")";
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTrail(trail, now, colors) {
    var progress = clamp((now - trail.born) / trail.life, 0, 1);
    var alpha = 1 - progress;
    alpha = alpha * alpha * (3 - 2 * alpha);

    var hx = trail.x + trail.ux * progress * trail.advance;
    var hy = trail.y + trail.uy * progress * trail.advance;
    var bendScale = 0.4 + progress * 0.6;
    var tx = hx - trail.ux * trail.tail + trail.px * trail.bend * bendScale;
    var ty = hy - trail.uy * trail.tail + trail.py * trail.bend * bendScale;
    var mx = (hx + tx) / 2;
    var my = (hy + ty) / 2;

    var glowR = trail.big ? 15 : trail.mini ? 5 : 9;
    var glow = ctx.createRadialGradient(hx, hy, 0, hx, hy, glowR);
    glow.addColorStop(0, "rgba(" + colors.core + ", " + (alpha * (trail.big ? 0.5 : 0.36)).toFixed(3) + ")");
    glow.addColorStop(0.45, "rgba(" + colors.champagne + ", " + (alpha * 0.22).toFixed(3) + ")");
    glow.addColorStop(1, "rgba(" + colors.champagne + ", 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hx, hy, glowR, 0, Math.PI * 2);
    ctx.fill();

    var gradient = ctx.createLinearGradient(hx, hy, tx, ty);
    gradient.addColorStop(0, "rgba(" + colors.ivory + ", " + (alpha * 0.96).toFixed(3) + ")");
    gradient.addColorStop(0.28, "rgba(" + colors.champagne + ", " + (alpha * 0.78).toFixed(3) + ")");
    gradient.addColorStop(0.66, "rgba(" + colors.amber + ", " + (alpha * 0.42).toFixed(3) + ")");
    gradient.addColorStop(1, "rgba(" + colors.amber + ", 0)");

    ctx.strokeStyle = gradient;
    ctx.lineWidth = trail.width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(mx, my, tx, ty);
    ctx.stroke();

    var coreGradient = ctx.createLinearGradient(hx, hy, mx, my);
    coreGradient.addColorStop(0, "rgba(" + colors.core + ", " + (alpha * 0.95).toFixed(3) + ")");
    coreGradient.addColorStop(1, "rgba(" + colors.core + ", 0)");
    ctx.strokeStyle = coreGradient;
    ctx.lineWidth = Math.max(0.6, trail.width * 0.42);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(mx, my);
    ctx.stroke();

    var angle = Math.atan2(trail.uy, trail.ux);
    var radius = trail.big ? 6.2 : trail.mini ? 2.7 : 3.6;
    drawStar(
      hx,
      hy,
      radius * (1 - progress * 0.35),
      angle + progress * (trail.big ? 3.2 : 1.4),
      colors.head,
      alpha,
      colors.core
    );
  }

  function drawEmber(ember, now, colors) {
    var age = now - ember.born;
    if (age >= ember.life) return false;
    var progress = age / ember.life;
    var alpha = Math.pow(1 - progress, 1.35);
    var x = ember.x + ember.vx * age;
    var y = ember.y + ember.vy * age + progress * progress * 4;
    var rgb = colors[ember.tone] || colors.champagne;
    if (ember.star) {
      drawStar(x, y, ember.size * (1 - progress * 0.4), ember.rot + ember.vr * age, rgb, alpha * 0.92, colors.core);
    } else {
      ctx.fillStyle = "rgba(" + rgb + ", " + (alpha * 0.78).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(x, y, ember.size * (1 - progress * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  function drawRing(ring, now, colors) {
    var age = now - ring.born;
    if (age >= ring.life) return false;
    var progress = age / ring.life;
    var alpha = 1 - progress;
    ctx.strokeStyle = "rgba(" + colors.champagne + ", " + (alpha * 0.6).toFixed(3) + ")";
    ctx.lineWidth = 1.4 * (1 - progress) + 0.4;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, 5 + progress * 26, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  function frame(now) {
    raf = null;
    if (!ctx) return;
    if (!allowed() || document.hidden) {
      stop();
      return;
    }
    ctx.clearRect(0, 0, width, height);
    var colors = PALETTE[scheme()];

    var aliveTrails = [];
    for (var i = 0; i < trails.length; i += 1) {
      var trail = trails[i];
      if (now - trail.born >= trail.life) continue;
      drawTrail(trail, now, colors);
      aliveTrails.push(trail);

      if (!trail.mini) {
        var guard = 0;
        while (now >= trail.nextEmber && now < trail.born + trail.life * 0.85 && guard < 4) {
          var progress = (now - trail.born) / trail.life;
          var hx = trail.x + trail.ux * progress * trail.advance;
          var hy = trail.y + trail.uy * progress * trail.advance;
          if (embers.length >= MAX_EMBERS) break;
          spawnEmber(hx, hy, trail.ux, trail.uy, { big: trail.big });
          trail.nextEmber += trail.emberEvery + Math.random() * 24;
          guard += 1;
        }
      }
    }
    trails = aliveTrails;

    var aliveEmbers = [];
    for (var j = 0; j < embers.length; j += 1) {
      if (drawEmber(embers[j], now, colors)) aliveEmbers.push(embers[j]);
    }
    embers = aliveEmbers;

    var aliveRings = [];
    for (var k = 0; k < rings.length; k += 1) {
      if (drawRing(rings[k], now, colors)) aliveRings.push(rings[k]);
    }
    rings = aliveRings;

    if (canvas) {
      canvas.dataset.akMeteorCount = String(trails.length);
      canvas.dataset.akEmberCount = String(embers.length);
    }

    if (trails.length || embers.length || rings.length) {
      raf = requestAnimationFrame(frame);
    }
  }

  function onMove(event) {
    if (!allowed() || document.hidden) return;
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
    spawnTrail(x, y, ux, uy, speed);
    anchor = { x: x, y: y };
    lastSpawnAt = now;
    ensureRaf();
  }

  function onPointerDown(event) {
    if (!allowed() || document.hidden) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    if (event.button !== undefined && event.button !== 0) return;
    ensureCanvas();
    if (!ctx) return;
    burst(event.clientX, event.clientY);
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
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else sync();
    });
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
