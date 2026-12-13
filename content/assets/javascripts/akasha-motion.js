/* Akasha motion layer — scroll reveals, parallax, magnetic controls, cursor. */
(function () {
  "use strict";

  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var fineQuery = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
  var contrastQuery = window.matchMedia("(prefers-contrast: more)");

  function motionAllowed() {
    return !reduceQuery.matches && !contrastQuery.matches;
  }

  function pointerAllowed() {
    return motionAllowed() && fineQuery.matches;
  }

  /* ----------------------------------------------------------------------
     Scroll reveal
     ---------------------------------------------------------------------- */

  var revealObserver = null;

  function setupReveal() {
    if (!motionAllowed() || !("IntersectionObserver" in window) || revealObserver) return;

    var groups = [
      { selector: ".ak-section__head", step: 0 },
      { selector: ".ak-card", step: 70 },
      { selector: ".ak-domain", step: 45 }
    ];
    var candidates = [];

    groups.forEach(function (group) {
      var nodes = Array.prototype.slice.call(document.querySelectorAll(group.selector));
      nodes.forEach(function (node, index) {
        if (node.classList.contains("ak-reveal")) return;
        var rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92) return;
        candidates.push({ node: node, delay: Math.min(index * group.step, 280) });
      });
    });

    if (!candidates.length) return;

    var observer;
    try {
      observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
      );
    } catch (error) {
      return;
    }

    revealObserver = observer;

    candidates.forEach(function (candidate) {
      candidate.node.style.setProperty("--ak-delay", candidate.delay + "ms");
      candidate.node.classList.add("ak-reveal");
      observer.observe(candidate.node);
    });
  }

  /* ----------------------------------------------------------------------
     Hero chart parallax
     ---------------------------------------------------------------------- */

  var parallaxBound = false;

  function setupParallax() {
    if (parallaxBound || !pointerAllowed()) return;
    var hero = document.querySelector(".ak-hero");
    var art = hero && hero.querySelector(".ak-hero__art img");
    if (!hero || !art) return;
    parallaxBound = true;

    var targetX = 0;
    var targetY = 0;
    var currentX = 0;
    var currentY = 0;
    var raf = null;

    function tick() {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      art.style.setProperty("--ak-px", currentX.toFixed(3));
      art.style.setProperty("--ak-py", currentY.toFixed(3));
      raf =
        Math.abs(targetX - currentX) > 0.002 || Math.abs(targetY - currentY) > 0.002
          ? requestAnimationFrame(tick)
          : null;
    }

    hero.addEventListener(
      "pointermove",
      function (event) {
        if (!pointerAllowed()) return;
        var rect = hero.getBoundingClientRect();
        targetX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
        targetY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
        if (!raf) raf = requestAnimationFrame(tick);
      },
      { passive: true }
    );

    hero.addEventListener("pointerleave", function () {
      targetX = 0;
      targetY = 0;
      if (!raf) raf = requestAnimationFrame(tick);
    });
  }

  /* ----------------------------------------------------------------------
     Magnetic buttons and card sheen
     ---------------------------------------------------------------------- */

  var magnetsBound = false;

  function setupMagnets() {
    if (magnetsBound || !pointerAllowed()) return;
    magnetsBound = true;

    document.querySelectorAll(".ak-btn").forEach(function (button) {
      button.addEventListener(
        "pointermove",
        function (event) {
          if (!pointerAllowed()) return;
          var rect = button.getBoundingClientRect();
          var x = (event.clientX - rect.left - rect.width / 2) * 0.08;
          var y = (event.clientY - rect.top - rect.height / 2) * 0.12;
          button.style.setProperty("--ak-mx", Math.max(-4, Math.min(4, x)).toFixed(1) + "px");
          button.style.setProperty("--ak-my", Math.max(-3, Math.min(3, y)).toFixed(1) + "px");
        },
        { passive: true }
      );

      button.addEventListener("pointerleave", function () {
        button.style.setProperty("--ak-mx", "0px");
        button.style.setProperty("--ak-my", "0px");
      });
    });
  }

  var sheenBound = false;

  function setupCardSheen() {
    if (sheenBound || !pointerAllowed()) return;
    sheenBound = true;

    document.querySelectorAll(".ak-card").forEach(function (card) {
      var raf = null;
      var x = 0;
      var y = 0;

      function apply() {
        card.style.setProperty("--ak-mx", x + "px");
        card.style.setProperty("--ak-my", y + "px");
        raf = null;
      }

      card.addEventListener(
        "pointermove",
        function (event) {
          if (!pointerAllowed()) return;
          var rect = card.getBoundingClientRect();
          x = event.clientX - rect.left;
          y = event.clientY - rect.top;
          if (!raf) raf = requestAnimationFrame(apply);
        },
        { passive: true }
      );
    });
  }

  /* ----------------------------------------------------------------------
     Celestial cursor
     ---------------------------------------------------------------------- */

  var cursor = null;

  function destroyCursor() {
    if (!cursor) return;
    cursor.cancel();
    cursor.dot.remove();
    cursor.ring.remove();
    document.documentElement.classList.remove("ak-cursor-ready");
    document.removeEventListener("pointermove", cursor.onMove);
    document.removeEventListener("pointerdown", cursor.onDown);
    document.removeEventListener("pointerup", cursor.onUp);
    document.documentElement.removeEventListener("mouseleave", cursor.onLeave);
    window.removeEventListener("blur", cursor.onLeave);
    cursor = null;
  }

  function setupCursor() {
    if (cursor || !pointerAllowed()) return;

    var supportsTranslate = "translate" in document.documentElement.style;

    function position(element, x, y) {
      if (supportsTranslate) {
        element.style.translate = x + "px " + y + "px";
      } else {
        element.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      }
    }

    var dot = document.createElement("div");
    var ring = document.createElement("div");
    dot.className = "ak-cursor";
    ring.className = "ak-cursor-ring";
    dot.setAttribute("aria-hidden", "true");
    ring.setAttribute("aria-hidden", "true");
    document.body.appendChild(dot);
    document.body.appendChild(ring);

    var state = {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      rx: window.innerWidth / 2,
      ry: window.innerHeight / 2,
      raf: null
    };

    var HOVER =
      "a, button, summary, label, [role='button'], .ak-card, .ak-domain, .md-nav__link, .md-tabs__link";
    var TEXT = "input, textarea, select, [contenteditable]";

    function onMove(event) {
      if (!pointerAllowed()) return;
      if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") return;

      state.x = event.clientX;
      state.y = event.clientY;
      position(dot, state.x, state.y);
      dot.classList.add("is-visible");
      ring.classList.add("is-visible");
      /* Hide the native cursor only once the custom one is actually tracking. */
      document.documentElement.classList.add("ak-cursor-ready");

      var target = event.target;
      var isText = !!(target.closest && target.closest(TEXT));
      var isHover = !isText && !!(target.closest && target.closest(HOVER));
      ring.classList.toggle("is-text", isText);
      dot.classList.toggle("is-text", isText);
      ring.classList.toggle("is-hover", isHover);

      if (!state.raf) state.raf = requestAnimationFrame(tick);
    }

    function tick() {
      state.rx += (state.x - state.rx) * 0.18;
      state.ry += (state.y - state.ry) * 0.18;
      position(ring, state.rx, state.ry);
      state.raf =
        Math.abs(state.x - state.rx) > 0.1 || Math.abs(state.y - state.ry) > 0.1
          ? requestAnimationFrame(tick)
          : null;
    }

    function onDown() {
      ring.classList.add("is-down");
      dot.classList.add("is-down");
    }

    function onUp() {
      ring.classList.remove("is-down");
      dot.classList.remove("is-down");
    }

    function onLeave() {
      dot.classList.remove("is-visible");
      ring.classList.remove("is-visible");
    }

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerup", onUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    window.addEventListener("blur", onLeave);

    cursor = {
      dot: dot,
      ring: ring,
      onMove: onMove,
      onDown: onDown,
      onUp: onUp,
      onLeave: onLeave,
      cancel: function () {
        if (state.raf) cancelAnimationFrame(state.raf);
        state.raf = null;
      }
    };
  }

  /* ----------------------------------------------------------------------
     Preferences and boot
     ---------------------------------------------------------------------- */

  function revealEverything() {
    document.querySelectorAll(".ak-reveal").forEach(function (node) {
      node.classList.add("is-visible");
    });
  }

  function syncPreferences() {
    if (!motionAllowed()) {
      revealEverything();
    } else {
      setupReveal();
    }

    if (!pointerAllowed()) {
      destroyCursor();
    } else {
      setupCursor();
      setupParallax();
      setupMagnets();
      setupCardSheen();
    }
  }

  function init() {
    setupReveal();
    setupParallax();
    setupMagnets();
    setupCardSheen();
    setupCursor();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  window.addEventListener("load", setupReveal, { once: true });

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener("change", syncPreferences);
    fineQuery.addEventListener("change", syncPreferences);
    contrastQuery.addEventListener("change", syncPreferences);
  } else {
    reduceQuery.addListener(syncPreferences);
    fineQuery.addListener(syncPreferences);
    contrastQuery.addListener(syncPreferences);
  }
})();
