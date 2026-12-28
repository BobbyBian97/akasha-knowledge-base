/* Akasha UI enhancements — map page sticky domain nav sync. */
(function () {
  "use strict";

  function initMapNav() {
    var nav = document.querySelector("[data-ak-mapnav]");
    if (!nav) return;
    var chips = Array.prototype.slice.call(nav.querySelectorAll(".ak-mapnav__chip"));
    var sections = chips
      .map(function (chip) {
        var id = (chip.getAttribute("href") || "").replace(/^#/, "");
        return id ? document.getElementById(id) : null;
      })
      .filter(Boolean);
    if (!sections.length) return;

    var lastId = null;

    function scrollChipIntoView(chip) {
      if (nav.scrollWidth <= nav.clientWidth) return;
      var left = chip.offsetLeft - 16;
      var right = chip.offsetLeft + chip.offsetWidth + 16;
      if (left < nav.scrollLeft) {
        nav.scrollTo({ left: left, behavior: "auto" });
      } else if (right > nav.scrollLeft + nav.clientWidth) {
        nav.scrollTo({ left: right - nav.clientWidth, behavior: "auto" });
      }
    }

    function setActive(id) {
      lastId = id;
      chips.forEach(function (chip) {
        var active = chip.getAttribute("href") === "#" + id;
        chip.classList.toggle("is-active", active);
        if (active) {
          chip.setAttribute("aria-current", "true");
          scrollChipIntoView(chip);
        } else {
          chip.removeAttribute("aria-current");
        }
      });
    }

    function headerOffset() {
      var header = document.querySelector(".md-header");
      var tabs = document.querySelector(".md-tabs");
      return (
        (header ? header.offsetHeight : 0) +
        (tabs && tabs.offsetParent !== null ? tabs.offsetHeight : 0) +
        nav.offsetHeight +
        12
      );
    }

    function updateFromScroll() {
      var line = window.scrollY + headerOffset() + 14;
      var current = sections[0].id;
      for (var i = 0; i < sections.length; i += 1) {
        var top = sections[i].getBoundingClientRect().top + window.scrollY;
        if (top <= line) current = sections[i].id;
      }
      if (current !== lastId) setActive(current);
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function (event) {
        var id = (chip.getAttribute("href") || "").replace(/^#/, "");
        var target = document.getElementById(id);
        if (!target) return;
        event.preventDefault();
        var y = target.getBoundingClientRect().top + window.scrollY - headerOffset();
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", "#" + id);
        }
        setActive(id);
      });
    });

    var ticking = false;
    window.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          updateFromScroll();
        });
      },
      { passive: true }
    );
    window.addEventListener("resize", updateFromScroll);

    /* Initial state: honour the URL hash (domain, topic or node anchor). */
    var initial = (window.location.hash || "").replace(/^#/, "");
    var initialSection = null;
    if (initial) {
      var targetEl = document.getElementById(initial);
      for (var i = 0; i < sections.length; i += 1) {
        if (sections[i].id === initial || (targetEl && sections[i].contains(targetEl))) {
          initialSection = sections[i].id;
          break;
        }
      }
    }
    if (initialSection) {
      setActive(initialSection);
    } else {
      setActive(sections[0].id);
    }
  }

  function init() {
    initMapNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
