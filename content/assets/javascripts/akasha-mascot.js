/* Akasha mascot — pointer-following decorative character, no dependencies. */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var contrastQuery = window.matchMedia("(prefers-contrast: more)");
  var fineQuery = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
  var wideQuery = window.matchMedia("(min-width: 60em)");

  var INTERACTIVE =
    "a, button, summary, label, .ak-card, .ak-domain, .md-nav__link, .md-tabs__link, .ak-mapnav__chip";
  var IDLE_MS = 6000;
  var NEAR_PX = 230;
  var NOD_COOLDOWN_MS = 900;
  var WIND_SPEED = 1.1;
  var WIND_COOLDOWN_MS = 1400;
  var WIND_RANGE_PX = 240;
  var COMBO_WINDOW_MS = 1500;
  var COMBO_CLICKS = 3;

  var STAR = "M0 -5 Q1 -1 5 0 Q1 1 0 5 Q-1 1 -5 0 Q-1 -1 0 -5 Z";
  var STAR_SM = "M0 -4.5 Q0.9 -0.9 4.5 0 Q0.9 0.9 0 4.5 Q-0.9 0.9 -4.5 0 Q-0.9 -0.9 0 -4.5 Z";

  var SVG = [
    '<svg class="ak-mascot__svg" viewBox="0 0 120 164" role="presentation" aria-hidden="true" focusable="false">',
    "<defs>",
    '  <linearGradient id="ak-mascot-robe-fill" x1="0" y1="0" x2="0" y2="1">',
    '    <stop offset="0" class="ak-mascot__grad-robe-hi"></stop>',
    '    <stop offset="0.55" class="ak-mascot__grad-robe-mid"></stop>',
    '    <stop offset="1" class="ak-mascot__grad-robe-low"></stop>',
    "  </linearGradient>",
    '  <linearGradient id="ak-mascot-cape-fill" x1="0" y1="0" x2="0" y2="1">',
    '    <stop offset="0" class="ak-mascot__grad-cape-hi"></stop>',
    '    <stop offset="1" class="ak-mascot__grad-cape-low"></stop>',
    "  </linearGradient>",
    '  <linearGradient id="ak-mascot-cap-fill" x1="0" y1="0" x2="0" y2="1">',
    '    <stop offset="0" class="ak-mascot__grad-cap-hi"></stop>',
    '    <stop offset="1" class="ak-mascot__grad-cap-low"></stop>',
    "  </linearGradient>",
    '  <radialGradient id="ak-mascot-lantern-halo" cx="0.5" cy="0.5" r="0.5">',
    '    <stop offset="0" class="ak-mascot__grad-halo-in"></stop>',
    '    <stop offset="1" class="ak-mascot__grad-halo-out"></stop>',
    "  </radialGradient>",
    "</defs>",
    '<ellipse class="ak-mascot__glow" cx="60" cy="92" rx="54" ry="64"></ellipse>',
    '<g class="ak-mascot__floaters">',
    '  <g transform="translate(14 50)"><path class="ak-mascot__float-star" d="' + STAR + '"></path></g>',
    '  <g transform="translate(106 64)"><path class="ak-mascot__float-star" d="' + STAR_SM + '"></path></g>',
    '  <g transform="translate(103 122)"><path class="ak-mascot__float-star" d="' + STAR_SM + '"></path></g>',
    "</g>",
    '<ellipse class="ak-mascot__shadow" cx="60" cy="159" rx="27" ry="4.2"></ellipse>',
    '<g class="ak-mascot__body">',
    '  <path class="ak-mascot__cape" d="M41 94 Q24 104 16 134 Q24 140 32 134 Q40 138 48 131 L60 140 L72 131 Q80 138 88 134 Q96 140 104 134 Q96 104 79 94 Z"></path>',
    '  <path class="ak-mascot__cape-trim" d="M17 133 Q24 139 32 133 Q40 137 48 130 M72 130 Q80 137 88 133 Q96 139 103 133"></path>',
    '  <g class="ak-mascot__boots">',
    '    <path class="ak-mascot__boot" d="M43 143 L43 151 Q39 152 38 154 Q37.5 156.5 41 156.5 L51 156.5 Q53.5 156.5 53.5 154 L53.5 143 Z"></path>',
    '    <path class="ak-mascot__boot" d="M66.5 143 L66.5 154 Q66.5 156.5 69 156.5 L79 156.5 Q82.5 156.5 82 154 Q81 152 77 151 L77 143 Z"></path>',
    "  </g>",
    '  <path class="ak-mascot__robe" d="M42 95 Q60 86 78 95 L92 137 Q60 150 28 137 Z"></path>',
    '  <path class="ak-mascot__trim ak-mascot__trim--hem" d="M30 134 Q60 146.5 90 134"></path>',
    '  <g class="ak-mascot__embro">',
    '    <polyline points="36,119 43,127 51,123 57,131"></polyline>',
    '    <circle cx="36" cy="119" r="1.15"></circle><circle cx="43" cy="127" r="1.15"></circle><circle cx="51" cy="123" r="1.15"></circle><circle cx="57" cy="131" r="1.15"></circle>',
    '    <polyline points="84,118 78,126 70,123 64,130"></polyline>',
    '    <circle cx="84" cy="118" r="1.15"></circle><circle cx="78" cy="126" r="1.15"></circle><circle cx="70" cy="123" r="1.15"></circle><circle cx="64" cy="130" r="1.15"></circle>',
    "  </g>",
    '  <path class="ak-mascot__inner" d="M52 93 Q60 99 68 93 L60 105 Z"></path>',
    '  <path class="ak-mascot__trim ak-mascot__trim--collar" d="M51 93 L60 106 L69 93"></path>',
    '  <path class="ak-mascot__trim ak-mascot__trim--sash" d="M60 106 L60 146"></path>',
    '  <path class="ak-mascot__star" d="M0 -5.5 Q1.1 -1.1 5.5 0 Q1.1 1.1 0 5.5 Q-1.1 1.1 -5.5 0 Q-1.1 -1.1 0 -5.5 Z" transform="translate(60 122)"></path>',
    '  <g class="ak-mascot__arm ak-mascot__arm--left">',
    '    <path class="ak-mascot__sleeve" d="M43 97 Q29 101 22 112 Q24 120 32 117 Q37 108 47 104 Z"></path>',
    '    <circle class="ak-mascot__hand" cx="25" cy="117" r="4.4"></circle>',
    '    <g class="ak-mascot__lantern-group">',
    '      <line class="ak-mascot__lantern-cord" x1="25" y1="121" x2="24" y2="129"></line>',
    '      <circle class="ak-mascot__lantern-halo" cx="24" cy="138" r="11" fill="url(#ak-mascot-lantern-halo)"></circle>',
    '      <path class="ak-mascot__lantern-body" d="M24 128.5 L30.5 132 L32.5 140 L24 146.5 L15.5 140 L17.5 132 Z"></path>',
    '      <circle class="ak-mascot__lantern-core" cx="24" cy="138" r="3.4"></circle>',
    '      <line class="ak-mascot__lantern-tassel" x1="24" y1="146.5" x2="24" y2="152"></line>',
    '      <circle class="ak-mascot__lantern-bead" cx="24" cy="153" r="1.6"></circle>',
    "    </g>",
    "  </g>",
    '  <g class="ak-mascot__arm ak-mascot__arm--right">',
    '    <path class="ak-mascot__sleeve" d="M77 97 Q92 101 98 115 Q96 122 89 119 Q84 109 74 104 Z"></path>',
    '    <circle class="ak-mascot__hand" cx="98" cy="118" r="4.4"></circle>',
    "  </g>",
    '  <g class="ak-mascot__head">',
    '    <circle class="ak-mascot__hair" cx="60" cy="62" r="32"></circle>',
    '    <circle class="ak-mascot__face" cx="60" cy="65" r="28.5"></circle>',
    '    <path class="ak-mascot__hair" d="M33 62 Q31 74 36 82 Q38 72 38 62 Z"></path>',
    '    <path class="ak-mascot__hair" d="M87 62 Q89 74 84 82 Q82 72 82 62 Z"></path>',
    '    <ellipse class="ak-mascot__blush" cx="41" cy="79" rx="5.2" ry="2.8"></ellipse>',
    '    <ellipse class="ak-mascot__blush" cx="79" cy="79" rx="5.2" ry="2.8"></ellipse>',
    '    <g class="ak-mascot__eyes">',
    '      <g class="ak-mascot__eye">',
    '        <ellipse class="ak-mascot__sclera" cx="49.5" cy="67" rx="6.2" ry="7.2"></ellipse>',
    '        <g class="ak-mascot__pupils">',
    '          <circle class="ak-mascot__pupil" cx="49.5" cy="68" r="3.3"></circle>',
    '          <circle class="ak-mascot__glint" cx="50.9" cy="66.4" r="1.1"></circle>',
    '          <circle class="ak-mascot__glint" cx="47.9" cy="70.3" r="0.6" opacity="0.7"></circle>',
    "        </g>",
    "      </g>",
    '      <g class="ak-mascot__eye">',
    '        <ellipse class="ak-mascot__sclera" cx="70.5" cy="67" rx="6.2" ry="7.2"></ellipse>',
    '        <g class="ak-mascot__pupils">',
    '          <circle class="ak-mascot__pupil" cx="70.5" cy="68" r="3.3"></circle>',
    '          <circle class="ak-mascot__glint" cx="71.9" cy="66.4" r="1.1"></circle>',
    '          <circle class="ak-mascot__glint" cx="68.9" cy="70.3" r="0.6" opacity="0.7"></circle>',
    "        </g>",
    "      </g>",
    "    </g>",
    '    <g class="ak-mascot__eye-happy">',
    '      <path d="M43.5 68 Q49.5 60.5 55.5 68"></path>',
    '      <path d="M64.5 68 Q70.5 60.5 76.5 68"></path>',
    "    </g>",
    '    <g class="ak-mascot__eye-closed">',
    '      <path d="M43.5 67 Q49.5 71 55.5 67"></path>',
    '      <path d="M64.5 67 Q70.5 71 76.5 67"></path>',
    "    </g>",
    '    <g class="ak-mascot__star-eyes">',
    '      <path class="ak-mascot__star-eye" d="M0 -7 Q1.3 -1.3 7 0 Q1.3 1.3 0 7 Q-1.3 1.3 -7 0 Q-1.3 -1.3 0 -7 Z" transform="translate(49.5 67)"></path>',
    '      <path class="ak-mascot__star-eye" d="M0 -7 Q1.3 -1.3 7 0 Q1.3 1.3 0 7 Q-1.3 1.3 -7 0 Q-1.3 -1.3 0 -7 Z" transform="translate(70.5 67)"></path>',
    "    </g>",
    '    <g class="ak-mascot__brows">',
    '      <path class="ak-mascot__brow" d="M42 56.5 Q49 53.8 55.5 56"></path>',
    '      <path class="ak-mascot__brow" d="M64.5 56 Q71 53.8 78 56.5"></path>',
    "    </g>",
    '    <path class="ak-mascot__mouth ak-mascot__mouth--smile" d="M53.5 81 Q60 86.5 66.5 81"></path>',
    '    <ellipse class="ak-mascot__mouth ak-mascot__mouth--o" cx="60" cy="82.6" rx="3" ry="3.8"></ellipse>',
    '    <path class="ak-mascot__mouth ak-mascot__mouth--happy" d="M52.5 81 Q60 78.5 67.5 81 Q66.5 90.5 60 90.5 Q53.5 90.5 52.5 81 Z"></path>',
    '    <path class="ak-mascot__hair" d="M32 64 Q31 34 60 31 Q89 34 88 64 Q85 50 73 46 Q68 54 60 51 Q51 55 45 47 Q36 50 32 64 Z"></path>',
    '    <g class="ak-mascot__cap">',
    '      <rect class="ak-mascot__cap-band" x="41" y="28" width="38" height="8.5" rx="4"></rect>',
    '      <polygon class="ak-mascot__cap-top" points="60,10 96,22 60,34 24,22"></polygon>',
    '      <polyline class="ak-mascot__cap-edge" points="24,22 60,34 96,22"></polyline>',
    '      <path class="ak-mascot__star" d="' + STAR_SM + '" transform="translate(60 22)"></path>',
    '      <g class="ak-mascot__tassel-group">',
    '        <line class="ak-mascot__tassel" x1="93" y1="23" x2="100" y2="48"></line>',
    '        <circle class="ak-mascot__tassel-bead" cx="100" cy="50" r="3"></circle>',
    "      </g>",
    "    </g>",
    '    <g class="ak-mascot__zzz">',
    '      <text x="92" y="36">z</text>',
    '      <text x="100" y="26">z</text>',
    "    </g>",
    "  </g>",
    "</g>",
    '<g class="ak-mascot__sparkles">',
    '  <g transform="translate(18 48)"><path class="ak-mascot__sparkle" d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6 Z"></path></g>',
    '  <g transform="translate(103 36)"><path class="ak-mascot__sparkle" d="' + STAR + '"></path></g>',
    '  <g transform="translate(17 100)"><path class="ak-mascot__sparkle" d="' + STAR + '"></path></g>',
    '  <g transform="translate(104 96)"><path class="ak-mascot__sparkle" d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6 Z"></path></g>',
    '  <g transform="translate(60 5)"><path class="ak-mascot__sparkle" d="' + STAR_SM + '"></path></g>',
    "</g>",
    '<g class="ak-mascot__confetti">',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:-46px;--ak-cy:-54px" d="' + STAR + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:48px;--ak-cy:-48px" d="' + STAR + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:-58px;--ak-cy:-8px" d="' + STAR_SM + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:60px;--ak-cy:-4px" d="' + STAR_SM + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:-40px;--ak-cy:48px" d="' + STAR_SM + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:44px;--ak-cy:50px" d="' + STAR + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:-22px;--ak-cy:-72px" d="' + STAR_SM + '"></path></g>',
    '  <g transform="translate(60 92)"><path class="ak-mascot__confetti-star" style="--ak-cx:26px;--ak-cy:-74px" d="' + STAR_SM + '"></path></g>',
    "</g>",
    "</svg>"
  ].join("");

  var root = null;
  var state = {
    pointerX: 0,
    pointerY: 0,
    lx: 0,
    ly: 0,
    sway: 0,
    swayVel: 0,
    tassel: 0,
    tasselVel: 0,
    gust: 0,
    scrollTilt: 0,
    lastScrollY: null,
    lastFrame: 0,
    raf: null,
    idleTimer: null,
    lastNod: 0,
    lastWind: 0,
    lastPointer: null,
    clicks: [],
    timers: {}
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function motionAllowed() {
    return !reduceQuery.matches && !contrastQuery.matches;
  }

  function active() {
    return motionAllowed() && fineQuery.matches && wideQuery.matches;
  }

  function setLook(x, y) {
    root.style.setProperty("--ak-look-x", x.toFixed(3));
    root.style.setProperty("--ak-look-y", y.toFixed(3));
  }

  function setPhysicsVars() {
    root.style.setProperty("--ak-sway", state.sway.toFixed(2));
    root.style.setProperty("--ak-tassel", state.tassel.toFixed(2));
    root.style.setProperty("--ak-scroll-tilt", state.scrollTilt.toFixed(2));
  }

  function resetMotionValues() {
    state.lx = 0;
    state.ly = 0;
    state.sway = 0;
    state.swayVel = 0;
    state.tassel = 0;
    state.tasselVel = 0;
    state.gust = 0;
    state.scrollTilt = 0;
    state.lastScrollY = window.scrollY || window.pageYOffset || 0;
    state.lastFrame = 0;
    if (root) {
      setLook(0, 0);
      setPhysicsVars();
    }
  }

  function clearState() {
    root.classList.remove(
      "is-idle",
      "is-near",
      "is-hop",
      "is-wave",
      "is-happy",
      "is-nod",
      "is-spin",
      "is-celebrate",
      "is-blown"
    );
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = null;
    if (state.idleTimer) clearTimeout(state.idleTimer);
    state.idleTimer = null;
    state.clicks = [];
    state.lastPointer = null;
    resetMotionValues();
  }

  function pulse(className, duration) {
    if (!root || !motionAllowed()) return;
    root.classList.remove(className);
    void root.getBoundingClientRect();
    root.classList.add(className);
    if (state.timers[className]) clearTimeout(state.timers[className]);
    state.timers[className] = setTimeout(function () {
      root.classList.remove(className);
      state.timers[className] = null;
    }, duration + 40);
  }

  function ensureTick() {
    if (!state.raf && active() && root) state.raf = requestAnimationFrame(tick);
  }

  function goIdle() {
    if (!root || !active()) return;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = null;
    root.classList.remove("is-near");
    resetMotionValues();
    root.classList.add("is-idle");
  }

  function armIdle() {
    if (state.idleTimer) clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(goIdle, IDLE_MS);
  }

  function tick(now) {
    state.raf = null;
    if (!active() || !root) return;

    var rect = root.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height * 0.46;
    var dx = state.pointerX - cx;
    var dy = state.pointerY - cy;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var tx = clamp(dx / 320, -1, 1);
    var ty = clamp(dy / 320, -1, 1);

    var dt = state.lastFrame ? clamp((now - state.lastFrame) / 16.6667, 0.5, 2.5) : 1;
    state.lastFrame = now;

    var prevLx = state.lx;
    state.lx += (tx - state.lx) * 0.16;
    state.ly += (ty - state.ly) * 0.16;
    var lookVelX = state.lx - prevLx;
    setLook(state.lx, state.ly);
    root.classList.toggle("is-near", dist < NEAR_PX);

    /* gust / scroll decay */
    state.gust *= Math.pow(0.9, dt);
    state.scrollTilt *= Math.pow(0.88, dt);
    if (Math.abs(state.gust) < 0.04) state.gust = 0;
    if (Math.abs(state.scrollTilt) < 0.03) state.scrollTilt = 0;

    /* secondary motion: cape sway + cap tassel spring */
    var targetSway = clamp(-lookVelX * 64, -7, 7) + state.scrollTilt * 0.9 + state.gust * 0.5;
    var targetTassel = clamp(-lookVelX * 190, -22, 22) + state.scrollTilt * 1.6 + state.gust * 1.6;

    state.swayVel += (targetSway - state.sway) * 0.16 * dt;
    state.swayVel *= Math.pow(0.8, dt);
    state.sway += state.swayVel * dt;
    state.sway = clamp(state.sway, -12, 12);

    state.tasselVel += (targetTassel - state.tassel) * 0.2 * dt;
    state.tasselVel *= Math.pow(0.78, dt);
    state.tassel += state.tasselVel * dt;
    state.tassel = clamp(state.tassel, -36, 36);

    setPhysicsVars();

    var movingLook = Math.abs(tx - state.lx) > 0.01 || Math.abs(ty - state.ly) > 0.01;
    var movingPhysics =
      Math.abs(state.sway) > 0.04 ||
      Math.abs(state.swayVel) > 0.02 ||
      Math.abs(state.tassel) > 0.06 ||
      Math.abs(state.tasselVel) > 0.03 ||
      Math.abs(state.scrollTilt) > 0.04 ||
      Math.abs(state.gust) > 0.05;

    if (movingLook || movingPhysics) {
      state.raf = requestAnimationFrame(tick);
    } else {
      state.lastFrame = 0;
    }
  }

  function onMove(event) {
    if (!active()) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;

    var now = performance.now();
    var x = event.clientX;
    var y = event.clientY;

    if (state.lastPointer) {
      var mdx = x - state.lastPointer.x;
      var mdy = y - state.lastPointer.y;
      var mdt = Math.max(1, now - state.lastPointer.t);
      var mdist = Math.sqrt(mdx * mdx + mdy * mdy);
      var speed = mdist / mdt;
      if (speed > WIND_SPEED && mdist > 12 && now - state.lastWind > WIND_COOLDOWN_MS) {
        var rect = root.getBoundingClientRect();
        var inRange =
          x > rect.left - WIND_RANGE_PX &&
          x < rect.right + WIND_RANGE_PX &&
          y > rect.top - WIND_RANGE_PX &&
          y < rect.bottom + WIND_RANGE_PX;
        if (inRange) {
          state.lastWind = now;
          var dir = mdx >= 0 ? 1 : -1;
          state.gust = dir * (7 + Math.random() * 3);
          state.tasselVel += dir * 1.5;
          state.swayVel += dir * 0.32;
          pulse("is-blown", 480);
          ensureTick();
        }
      }
    }
    state.lastPointer = { x: x, y: y, t: now };

    state.pointerX = x;
    state.pointerY = y;
    root.classList.remove("is-idle");
    armIdle();
    ensureTick();
  }

  function onScroll() {
    if (!active()) return;
    var y = window.scrollY || window.pageYOffset || 0;
    if (state.lastScrollY === null) {
      state.lastScrollY = y;
      return;
    }
    var delta = y - state.lastScrollY;
    if (delta === 0) return;
    state.lastScrollY = y;
    state.scrollTilt = clamp(state.scrollTilt + clamp(delta * 0.35, -5, 5), -7, 7);
    root.classList.remove("is-idle");
    armIdle();
    ensureTick();
  }

  function onInteractiveOver(event) {
    if (!active() || root.classList.contains("is-idle")) return;
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-ak-mascot]")) return;
    if (!target.closest(INTERACTIVE)) return;
    var now = Date.now();
    if (now - state.lastNod < NOD_COOLDOWN_MS) return;
    state.lastNod = now;
    pulse("is-nod", 520);
  }

  function onPointerDown(event) {
    if (!active()) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    root.classList.remove("is-idle");
    armIdle();

    var rect = root.getBoundingClientRect();
    var hit =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (hit) {
      var now = Date.now();
      state.clicks = state.clicks.filter(function (t) {
        return now - t <= COMBO_WINDOW_MS;
      });
      state.clicks.push(now);
      if (state.clicks.length >= COMBO_CLICKS) {
        state.clicks = [];
        root.classList.remove("is-spin");
        pulse("is-celebrate", 1500);
      } else {
        root.classList.remove("is-celebrate");
        pulse("is-spin", 760);
      }
    } else {
      pulse("is-hop", 560);
      pulse("is-wave", 640);
      pulse("is-happy", 700);
    }
  }

  function syncPreferences() {
    if (!root) return;
    var enabled = motionAllowed();
    root.classList.toggle("is-static", !enabled);
    if (!enabled || !active()) {
      clearState();
      root.classList.toggle("is-static", !enabled);
    }
  }

  function create() {
    root = document.createElement("div");
    root.className = "ak-mascot";
    root.setAttribute("data-ak-mascot", "");
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = SVG;
    document.body.appendChild(root);

    state.pointerX = window.innerWidth - 90;
    state.pointerY = window.innerHeight - 90;
    state.lastScrollY = window.scrollY || window.pageYOffset || 0;
    setPhysicsVars();

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerover", onInteractiveOver, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.documentElement.addEventListener("mouseleave", goIdle);
    window.addEventListener("blur", goIdle);

    syncPreferences();
  }

  function init() {
    if (document.querySelector("[data-ak-mascot]")) return;
    create();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener("change", syncPreferences);
    contrastQuery.addEventListener("change", syncPreferences);
    fineQuery.addEventListener("change", syncPreferences);
    wideQuery.addEventListener("change", syncPreferences);
  } else {
    reduceQuery.addListener(syncPreferences);
    contrastQuery.addListener(syncPreferences);
    fineQuery.addListener(syncPreferences);
    wideQuery.addListener(syncPreferences);
  }
})();
