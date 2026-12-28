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

  var SVG = [
    '<svg class="ak-mascot__svg" viewBox="0 0 120 156" role="presentation" aria-hidden="true" focusable="false">',
    '<ellipse class="ak-mascot__glow" cx="60" cy="88" rx="54" ry="58"></ellipse>',
    '<ellipse class="ak-mascot__shadow" cx="60" cy="150" rx="24" ry="4"></ellipse>',
    '<g class="ak-mascot__body">',
    '  <path class="ak-mascot__robe" d="M42 95 Q60 86 78 95 L92 139 Q60 151 28 139 Z"></path>',
    '  <path class="ak-mascot__trim ak-mascot__trim--hem" d="M29.5 135 Q60 146.5 90.5 135"></path>',
    '  <path class="ak-mascot__trim ak-mascot__trim--collar" d="M51 93 L60 106 L69 93"></path>',
    '  <path class="ak-mascot__trim ak-mascot__trim--sash" d="M60 106 L60 146"></path>',
    '  <path class="ak-mascot__star" d="M0 -5 Q1 -1 5 0 Q1 1 0 5 Q-1 1 -5 0 Q-1 -1 0 -5 Z" transform="translate(60 122)"></path>',
    '  <g class="ak-mascot__arm ak-mascot__arm--left">',
    '    <path class="ak-mascot__sleeve" d="M43 97 Q28 101 22 115 Q24 122 31 119 Q36 109 46 104 Z"></path>',
    '    <circle class="ak-mascot__hand" cx="22" cy="118" r="4.2"></circle>',
    '  </g>',
    '  <g class="ak-mascot__arm ak-mascot__arm--right">',
    '    <path class="ak-mascot__sleeve" d="M77 97 Q92 101 98 115 Q96 122 89 119 Q84 109 74 104 Z"></path>',
    '    <circle class="ak-mascot__hand" cx="98" cy="118" r="4.2"></circle>',
    '  </g>',
    '  <g class="ak-mascot__head">',
    '    <circle class="ak-mascot__hair" cx="60" cy="62" r="32"></circle>',
    '    <circle class="ak-mascot__face" cx="60" cy="65" r="28.5"></circle>',
    '    <ellipse class="ak-mascot__blush" cx="41" cy="79" rx="5.2" ry="2.8"></ellipse>',
    '    <ellipse class="ak-mascot__blush" cx="79" cy="79" rx="5.2" ry="2.8"></ellipse>',
    '    <g class="ak-mascot__eyes">',
    '      <g class="ak-mascot__eye">',
    '        <ellipse class="ak-mascot__sclera" cx="49.5" cy="67" rx="6.2" ry="7.2"></ellipse>',
    '        <g class="ak-mascot__pupils">',
    '          <circle class="ak-mascot__pupil" cx="49.5" cy="68" r="3.3"></circle>',
    '          <circle class="ak-mascot__glint" cx="50.9" cy="66.4" r="1.1"></circle>',
    '        </g>',
    '      </g>',
    '      <g class="ak-mascot__eye">',
    '        <ellipse class="ak-mascot__sclera" cx="70.5" cy="67" rx="6.2" ry="7.2"></ellipse>',
    '        <g class="ak-mascot__pupils">',
    '          <circle class="ak-mascot__pupil" cx="70.5" cy="68" r="3.3"></circle>',
    '          <circle class="ak-mascot__glint" cx="71.9" cy="66.4" r="1.1"></circle>',
    '        </g>',
    '      </g>',
    '    </g>',
    '    <path class="ak-mascot__brow" d="M42 56.5 Q49 53.8 55.5 56"></path>',
    '    <path class="ak-mascot__brow" d="M64.5 56 Q71 53.8 78 56.5"></path>',
    '    <path class="ak-mascot__mouth ak-mascot__mouth--smile" d="M53.5 81 Q60 86.5 66.5 81"></path>',
    '    <ellipse class="ak-mascot__mouth ak-mascot__mouth--o" cx="60" cy="82.6" rx="3" ry="3.8"></ellipse>',
    '    <path class="ak-mascot__hair" d="M32 64 Q31 34 60 31 Q89 34 88 64 Q85 50 73 46 Q68 54 60 51 Q51 55 45 47 Q36 50 32 64 Z"></path>',
    '    <g class="ak-mascot__cap">',
    '      <rect class="ak-mascot__cap-band" x="41" y="28" width="38" height="8.5" rx="4"></rect>',
    '      <polygon class="ak-mascot__cap-top" points="60,10 96,22 60,34 24,22"></polygon>',
    '      <polyline class="ak-mascot__cap-edge" points="24,22 60,34 96,22"></polyline>',
    '      <path class="ak-mascot__star" d="M0 -4.5 Q0.9 -0.9 4.5 0 Q0.9 0.9 0 4.5 Q-0.9 0.9 -4.5 0 Q-0.9 -0.9 0 -4.5 Z" transform="translate(60 22)"></path>',
    '      <line class="ak-mascot__tassel" x1="93" y1="23" x2="100" y2="48"></line>',
    '      <circle class="ak-mascot__tassel-bead" cx="100" cy="50" r="3"></circle>',
    '    </g>',
    '    <g class="ak-mascot__zzz">',
    '      <text x="92" y="36">z</text>',
    '      <text x="100" y="26">z</text>',
    '    </g>',
    '  </g>',
    '</g>',
    '<g class="ak-mascot__sparkles">',
    '  <g transform="translate(18 48)"><path class="ak-mascot__sparkle" d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6 Z"></path></g>',
    '  <g transform="translate(103 36)"><path class="ak-mascot__sparkle" d="M0 -5 Q0.9 -0.9 5 0 Q0.9 0.9 0 5 Q-0.9 0.9 -5 0 Q-0.9 -0.9 0 -5 Z"></path></g>',
    '  <g transform="translate(17 100)"><path class="ak-mascot__sparkle" d="M0 -5 Q0.9 -0.9 5 0 Q0.9 0.9 0 5 Q-0.9 0.9 -5 0 Q-0.9 -0.9 0 -5 Z"></path></g>',
    '  <g transform="translate(104 96)"><path class="ak-mascot__sparkle" d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6 Z"></path></g>',
    '  <g transform="translate(60 5)"><path class="ak-mascot__sparkle" d="M0 -4.5 Q0.9 -0.9 4.5 0 Q0.9 0.9 0 4.5 Q-0.9 0.9 -4.5 0 Q-0.9 -0.9 0 -4.5 Z"></path></g>',
    '</g>',
    '</svg>'
  ].join("");

  var root = null;
  var state = {
    lx: 0,
    ly: 0,
    raf: null,
    idleTimer: null,
    lastNod: 0,
    timers: {}
  };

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

  function clearState() {
    root.classList.remove("is-idle", "is-near", "is-hop", "is-wave", "is-nod", "is-spin");
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = null;
    if (state.idleTimer) clearTimeout(state.idleTimer);
    state.idleTimer = null;
    state.lx = 0;
    state.ly = 0;
    setLook(0, 0);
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

  function goIdle() {
    if (!root || !active()) return;
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = null;
    root.classList.remove("is-near");
    setLook(0, 0);
    state.lx = 0;
    state.ly = 0;
    root.classList.add("is-idle");
  }

  function armIdle() {
    if (state.idleTimer) clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(goIdle, IDLE_MS);
  }

  function tick() {
    state.raf = null;
    if (!active() || !root) return;
    var rect = root.getBoundingClientRect();
    var cx = rect.left + rect.width / 2;
    var cy = rect.top + rect.height * 0.48;
    var dx = state.pointerX - cx;
    var dy = state.pointerY - cy;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var tx = Math.max(-1, Math.min(1, dx / 320));
    var ty = Math.max(-1, Math.min(1, dy / 320));

    state.lx += (tx - state.lx) * 0.16;
    state.ly += (ty - state.ly) * 0.16;
    setLook(state.lx, state.ly);
    root.classList.toggle("is-near", dist < NEAR_PX);

    if (Math.abs(tx - state.lx) > 0.01 || Math.abs(ty - state.ly) > 0.01) {
      state.raf = requestAnimationFrame(tick);
    }
  }

  function onMove(event) {
    if (!active()) return;
    if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    state.pointerX = event.clientX;
    state.pointerY = event.clientY;
    root.classList.remove("is-idle");
    armIdle();
    if (!state.raf) state.raf = requestAnimationFrame(tick);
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
      pulse("is-spin", 760);
    } else {
      pulse("is-hop", 560);
      pulse("is-wave", 640);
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

    state.pointerX = window.innerWidth - 80;
    state.pointerY = window.innerHeight - 80;

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerover", onInteractiveOver, { passive: true });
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
