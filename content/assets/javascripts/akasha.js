/* Akasha site enhancements — no dependencies, ~2 KB. */
(function () {
  "use strict";

  function openSearch() {
    var input = document.querySelector(".md-search__input");
    if (!input) return;

    var rect = input.getBoundingClientRect();
    var visible = rect.width > 0 && rect.height > 0;

    if (!visible) {
      var label = document.querySelector('label[for="__search"]');
      if (label) label.click();
    }

    window.setTimeout(function () {
      input.focus();
      if (input.select) input.select();
    }, 150);
  }

  document.addEventListener("click", function (event) {
    var trigger = event.target.closest("[data-ak-search]");
    if (!trigger) return;
    event.preventDefault();
    openSearch();
  });

  document.addEventListener("keydown", function (event) {
    var target = event.target;
    var tag = (target.tagName || "").toLowerCase();
    var typing = tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;

    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
      return;
    }

    if (typing || event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === "/") {
      event.preventDefault();
      openSearch();
    }
  });

  function enhanceImages() {
    document.querySelectorAll(".md-typeset img:not([loading])").forEach(function (img) {
      img.loading = "lazy";
      img.decoding = "async";
    });
  }

  var progress = null;

  function updateProgress() {
    if (!progress || progress.hidden) return;
    var doc = document.documentElement;
    var max = doc.scrollHeight - doc.clientHeight;
    var ratio = max > 0 ? doc.scrollTop / max : 0;
    progress.style.transform = "scaleX(" + Math.min(1, Math.max(0, ratio)) + ")";
  }

  function ensureProgress() {
    if (document.querySelector(".ak-home")) {
      if (progress) progress.hidden = true;
      return;
    }

    if (!progress) {
      progress = document.createElement("div");
      progress.className = "ak-progress";
      progress.setAttribute("aria-hidden", "true");
      document.body.appendChild(progress);
    }

    progress.hidden = false;
    updateProgress();
  }

  function init() {
    enhanceImages();
    ensureProgress();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress, { passive: true });
})();
