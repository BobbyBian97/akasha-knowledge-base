/* Akasha image viewer — 参考 Element UI ImageViewer 的内容图片预览。
 * 纯原生 JS + CSS，无第三方依赖；对内容区（.md-content__inner）的所有图片生效。
 */
(function () {
  "use strict";

  var ZOOM_STEP = 1.25;
  var CONTENT_SELECTOR = ".md-content__inner";
  var TRANSITION_MS = 200;

  var ICONS = {
    close:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    zoomOut:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="7.5"/><path d="M20.5 20.5 15.9 15.9M7 10.5h7"/></svg>',
    zoomIn:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="7.5"/><path d="M20.5 20.5 15.9 15.9M7 10.5h7M10.5 7v7"/></svg>',
    rotateLeft:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    rotateRight:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    prev:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7"/></svg>',
    next:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7"/></svg>'
  };

  var state = {
    open: false,
    loaded: false,
    gallery: [],
    index: 0,
    lastFocus: null,
    scale: 1,
    rot: 0,
    tx: 0,
    ty: 0,
    mode: "contain",
    natW: 0,
    natH: 0,
    loadToken: 0,
    moved: false,
    downOnImage: false
  };

  var dom = null;
  var pointers = {};
  var gesture = null;
  var closeTimer = null;
  var scrollLock = null;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /* ---------------------------------------------------------------- DOM */

  function build() {
    var root = document.createElement("div");
    root.className = "ak-viewer";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "图片预览");
    root.hidden = true;
    root.innerHTML =
      '<div class="ak-viewer__canvas" data-ak-viewer-canvas>' +
        '<img class="ak-viewer__img" alt="" draggable="false">' +
        '<div class="ak-viewer__spinner" aria-hidden="true"></div>' +
        '<div class="ak-viewer__error" role="alert">图片加载失败</div>' +
      "</div>" +
      '<div class="ak-viewer__top">' +
        '<span class="ak-viewer__counter" aria-live="polite" hidden></span>' +
        '<button type="button" class="ak-viewer__icon-btn ak-viewer__close" data-ak-viewer-close aria-label="关闭预览" title="关闭（Esc）">' +
          ICONS.close +
        "</button>" +
      "</div>" +
      '<button type="button" class="ak-viewer__nav ak-viewer__nav--prev" data-ak-viewer-prev aria-label="上一张" title="上一张（←）" hidden>' +
        ICONS.prev +
      "</button>" +
      '<button type="button" class="ak-viewer__nav ak-viewer__nav--next" data-ak-viewer-next aria-label="下一张" title="下一张（→）" hidden>' +
        ICONS.next +
      "</button>" +
      '<div class="ak-viewer__actions" role="toolbar" aria-label="图片操作">' +
        '<button type="button" class="ak-viewer__icon-btn" data-ak-viewer-action="zoom-out" aria-label="缩小" title="缩小（−）">' +
          ICONS.zoomOut +
        "</button>" +
        '<button type="button" class="ak-viewer__icon-btn" data-ak-viewer-action="zoom-in" aria-label="放大" title="放大（+）">' +
          ICONS.zoomIn +
        "</button>" +
        '<span class="ak-viewer__divider" aria-hidden="true"></span>' +
        '<button type="button" class="ak-viewer__icon-btn" data-ak-viewer-action="toggle-mode" aria-label="切换到 1:1 原始尺寸" title="切换到 1:1 原始尺寸">' +
          '<span class="ak-viewer__ratio">1:1</span>' +
        "</button>" +
        '<span class="ak-viewer__divider" aria-hidden="true"></span>' +
        '<button type="button" class="ak-viewer__icon-btn" data-ak-viewer-action="rotate-left" aria-label="向左旋转" title="向左旋转">' +
          ICONS.rotateLeft +
        "</button>" +
        '<button type="button" class="ak-viewer__icon-btn" data-ak-viewer-action="rotate-right" aria-label="向右旋转" title="向右旋转">' +
          ICONS.rotateRight +
        "</button>" +
      "</div>";
    document.body.appendChild(root);

    dom = {
      root: root,
      canvas: root.querySelector("[data-ak-viewer-canvas]"),
      img: root.querySelector(".ak-viewer__img"),
      counter: root.querySelector(".ak-viewer__counter"),
      close: root.querySelector("[data-ak-viewer-close]"),
      prev: root.querySelector("[data-ak-viewer-prev]"),
      next: root.querySelector("[data-ak-viewer-next]"),
      modeBtn: root.querySelector('[data-ak-viewer-action="toggle-mode"]'),
      ratio: root.querySelector(".ak-viewer__ratio")
    };
    bindViewerEvents();
  }

  function bindViewerEvents() {
    dom.img.addEventListener("dragstart", function (event) {
      event.preventDefault();
    });
    dom.close.addEventListener("click", close);
    dom.prev.addEventListener("click", function () {
      step(-1);
    });
    dom.next.addEventListener("click", function () {
      step(1);
    });
    dom.root.addEventListener("click", function (event) {
      var btn = event.target.closest ? event.target.closest("[data-ak-viewer-action]") : null;
      if (btn) handleAction(btn.getAttribute("data-ak-viewer-action"));
    });
    dom.canvas.addEventListener("wheel", onWheel, { passive: false });
    dom.canvas.addEventListener("pointerdown", onPointerDown);
    dom.canvas.addEventListener("pointermove", onPointerMove);
    dom.canvas.addEventListener("pointerup", onPointerEnd);
    dom.canvas.addEventListener("pointercancel", onPointerEnd);
  }

  /* -------------------------------------------------------------- render */

  function rotatedFitSize() {
    var w = state.natW;
    var h = state.natH;
    if (state.rot % 180 !== 0) {
      var swap = w;
      w = h;
      h = swap;
    }
    return { w: w, h: h };
  }

  function fitScale() {
    if (!state.natW || !state.natH) return 1;
    var size = rotatedFitSize();
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var padX = vw < 600 ? 14 : 72;
    var padTop = vw < 600 ? 62 : 74;
    var padBottom = vw < 600 ? 88 : 112;
    var availW = Math.max(80, vw - padX * 2);
    var availH = Math.max(80, vh - padTop - padBottom);
    return Math.min(availW / size.w, availH / size.h);
  }

  function minScale() {
    return Math.min(fitScale() * 0.25, 0.08);
  }

  function maxScale() {
    return Math.max(8, fitScale() * 4);
  }

  function render() {
    if (!dom) return;
    dom.img.style.transform =
      "translate(-50%, -50%) translate3d(" +
      state.tx +
      "px, " +
      state.ty +
      "px, 0) rotate(" +
      state.rot +
      "deg) scale(" +
      state.scale +
      ")";
  }

  function applyScale(next, clientX, clientY) {
    if (!state.loaded || !state.natW) return;
    next = clamp(next, minScale(), maxScale());
    var ratio = next / state.scale;
    if (ratio === 1) return;
    var cx = window.innerWidth / 2;
    var cy = window.innerHeight / 2;
    var mx = clientX == null ? 0 : clientX - cx;
    var my = clientY == null ? 0 : clientY - cy;
    state.tx = mx - ratio * (mx - state.tx);
    state.ty = my - ratio * (my - state.ty);
    state.scale = next;
    render();
  }

  function zoomBy(factor, clientX, clientY) {
    applyScale(state.scale * factor, clientX, clientY);
  }

  function updateModeButton() {
    if (!dom || !dom.modeBtn) return;
    var contain = state.mode === "contain";
    if (dom.ratio) dom.ratio.textContent = contain ? "1:1" : "适应";
    var label = contain ? "切换到 1:1 原始尺寸" : "适应窗口";
    dom.modeBtn.setAttribute("aria-label", label);
    dom.modeBtn.setAttribute("title", label);
  }

  function setMode(mode) {
    if (!state.loaded) return;
    state.mode = mode === "original" ? "original" : "contain";
    state.tx = 0;
    state.ty = 0;
    state.scale = state.mode === "contain" ? fitScale() : 1;
    updateModeButton();
    render();
  }

  function rotate(delta) {
    if (!state.loaded) return;
    state.rot = ((state.rot + delta) % 360 + 360) % 360;
    state.tx = 0;
    state.ty = 0;
    state.scale = state.mode === "contain" ? fitScale() : 1;
    render();
  }

  function handleAction(action) {
    if (action === "zoom-in") zoomBy(ZOOM_STEP);
    else if (action === "zoom-out") zoomBy(1 / ZOOM_STEP);
    else if (action === "toggle-mode") setMode(state.mode === "contain" ? "original" : "contain");
    else if (action === "rotate-left") rotate(-90);
    else if (action === "rotate-right") rotate(90);
  }

  /* --------------------------------------------------------------- image */

  function handleLoad() {
    if (state.loaded) return;
    var w = dom.img.naturalWidth;
    var h = dom.img.naturalHeight;
    if (!w || !h) return;
    state.loaded = true;
    state.natW = w;
    state.natH = h;
    dom.img.style.width = w + "px";
    dom.img.style.height = h + "px";
    dom.root.classList.remove("is-loading", "has-error");
    state.rot = 0;
    state.tx = 0;
    state.ty = 0;
    state.mode = "contain";
    state.scale = fitScale();
    updateModeButton();
    render();
  }

  function handleError() {
    state.loaded = false;
    dom.root.classList.remove("is-loading");
    dom.root.classList.add("has-error");
  }

  function show(index) {
    var count = state.gallery.length;
    if (!count) return;
    state.index = ((index % count) + count) % count;
    var source = state.gallery[state.index];
    var src = source.currentSrc || source.src || source.getAttribute("src") || "";
    var alt = source.getAttribute("alt") || "";

    state.loaded = false;
    state.natW = 0;
    state.natH = 0;
    state.scale = 1;
    state.rot = 0;
    state.tx = 0;
    state.ty = 0;
    state.mode = "contain";
    state.moved = false;

    dom.img.style.width = "";
    dom.img.style.height = "";
    dom.img.style.transform = "translate(-50%, -50%)";
    dom.img.setAttribute("alt", alt);
    dom.root.classList.remove("has-error", "is-dragging");
    dom.root.classList.add("is-loading");

    dom.counter.hidden = count < 2;
    dom.counter.textContent = state.index + 1 + " / " + count;
    dom.prev.hidden = count < 2;
    dom.next.hidden = count < 2;
    updateModeButton();

    state.loadToken += 1;
    var token = state.loadToken;
    dom.img.onload = function () {
      if (token === state.loadToken) handleLoad();
    };
    dom.img.onerror = function () {
      if (token === state.loadToken) handleError();
    };
    if (!src) {
      handleError();
      return;
    }
    dom.img.src = src;
    if (dom.img.complete && dom.img.naturalWidth) handleLoad();
  }

  function step(delta) {
    var count = state.gallery.length;
    if (count < 2) return;
    show(state.index + delta);
  }

  /* ------------------------------------------------------------- keyboard */

  function focusables() {
    if (!dom) return [];
    return Array.prototype.slice.call(dom.root.querySelectorAll("button")).filter(function (btn) {
      return !btn.hidden && !btn.disabled && btn.offsetParent !== null;
    });
  }

  function trapFocus(event) {
    var items = focusables();
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (!dom.root.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function onKeydown(event) {
    if (!state.open) return;
    var key = event.key;
    if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (key === "Tab") {
      trapFocus(event);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (key === "+" || key === "=") {
      event.preventDefault();
      zoomBy(ZOOM_STEP);
    } else if (key === "-" || key === "_") {
      event.preventDefault();
      zoomBy(1 / ZOOM_STEP);
    } else if (key === "0") {
      event.preventDefault();
      setMode("contain");
    }
  }

  function onResize() {
    if (!state.open || !state.loaded) return;
    if (state.mode === "contain") {
      state.scale = fitScale();
      state.tx = 0;
      state.ty = 0;
    } else {
      state.scale = clamp(state.scale, minScale(), maxScale());
    }
    render();
  }

  /* ------------------------------------------------------------ wheel/pan */

  function onWheel(event) {
    if (!state.open || !state.loaded) return;
    event.preventDefault();
    var delta = event.deltaY;
    if (event.deltaMode === 1) delta *= 16;
    else if (event.deltaMode === 2) delta *= window.innerHeight;
    if (!delta) return;
    var factor = clamp(Math.exp(-delta * 0.0015), 0.5, 2);
    zoomBy(factor, event.clientX, event.clientY);
  }

  function pointerCount() {
    return Object.keys(pointers).length;
  }

  function pointerValues() {
    return Object.keys(pointers).map(function (id) {
      return pointers[id];
    });
  }

  function onPointerDown(event) {
    if (!state.open) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (event.target.closest && event.target.closest("button")) return;
    event.preventDefault();
    state.downOnImage = !!(event.target.closest && event.target.closest(".ak-viewer__img"));
    try {
      dom.canvas.setPointerCapture(event.pointerId);
    } catch (err) {
      /* older browsers: dragging still works while the pointer stays over the canvas */
    }
    pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    var count = pointerCount();
    if (count === 1) {
      state.moved = false;
      gesture = {
        type: "pan",
        startX: event.clientX,
        startY: event.clientY,
        tx: state.tx,
        ty: state.ty,
        onMask: !state.downOnImage
      };
      if (state.loaded) dom.root.classList.add("is-dragging");
    } else if (count === 2) {
      var pts = pointerValues();
      gesture = {
        type: "pinch",
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        mx: (pts[0].x + pts[1].x) / 2,
        my: (pts[0].y + pts[1].y) / 2,
        scale: state.scale,
        tx: state.tx,
        ty: state.ty
      };
      state.moved = true;
    }
  }

  function onPointerMove(event) {
    if (!pointers[event.pointerId]) return;
    pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
    if (!state.loaded || !gesture) return;
    var ids = Object.keys(pointers);
    if (gesture.type === "pinch" && ids.length >= 2) {
      var a = pointers[ids[0]];
      var b = pointers[ids[1]];
      var dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (!gesture.dist) return;
      var next = clamp(gesture.scale * (dist / gesture.dist), minScale(), maxScale());
      var cx = window.innerWidth / 2;
      var cy = window.innerHeight / 2;
      var m0x = gesture.mx - cx;
      var m0y = gesture.my - cy;
      var m1x = (a.x + b.x) / 2 - cx;
      var m1y = (a.y + b.y) / 2 - cy;
      var ratio = next / gesture.scale;
      state.scale = next;
      state.tx = m1x - ratio * (m0x - gesture.tx);
      state.ty = m1y - ratio * (m0y - gesture.ty);
      render();
    } else if (gesture.type === "pan") {
      var dx = event.clientX - gesture.startX;
      var dy = event.clientY - gesture.startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) state.moved = true;
      state.tx = gesture.tx + dx;
      state.ty = gesture.ty + dy;
      render();
    }
  }

  function onPointerEnd(event) {
    if (!pointers[event.pointerId]) return;
    var wasTap = gesture && gesture.type === "pan" && gesture.onMask && !state.moved && event.type === "pointerup";
    delete pointers[event.pointerId];
    var ids = Object.keys(pointers);
    if (!ids.length) {
      gesture = null;
      dom.root.classList.remove("is-dragging");
      if (wasTap) close();
    } else if (ids.length === 1) {
      var p = pointers[ids[0]];
      gesture = {
        type: "pan",
        startX: p.x,
        startY: p.y,
        tx: state.tx,
        ty: state.ty,
        onMask: false
      };
    } else if (ids.length >= 2) {
      var a = pointers[ids[0]];
      var b = pointers[ids[1]];
      gesture = {
        type: "pinch",
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        scale: state.scale,
        tx: state.tx,
        ty: state.ty
      };
    }
  }

  /* ---------------------------------------------------------- open/close */

  function lockScroll() {
    var docEl = document.documentElement;
    var scrollbar = window.innerWidth - docEl.clientWidth;
    scrollLock = { paddingRight: document.body.style.paddingRight };
    docEl.classList.add("ak-viewer-open");
    if (scrollbar > 0) document.body.style.paddingRight = scrollbar + "px";
  }

  function unlockScroll() {
    document.documentElement.classList.remove("ak-viewer-open");
    if (scrollLock) {
      document.body.style.paddingRight = scrollLock.paddingRight || "";
      scrollLock = null;
    }
  }

  function galleryFor(img) {
    var root = img.closest ? img.closest(CONTENT_SELECTOR) : null;
    var scope = root || document;
    var all = Array.prototype.slice.call(scope.querySelectorAll("img"));
    return all.filter(function (el) {
      if (el.closest && el.closest(".ak-viewer")) return false;
      return !!(el.currentSrc || el.src || el.getAttribute("src"));
    });
  }

  function open(img) {
    if (!dom) build();
    var gallery = galleryFor(img);
    var index = gallery.indexOf(img);
    if (index < 0) {
      gallery = [img];
      index = 0;
    }
    if (closeTimer) {
      window.clearTimeout(closeTimer);
      closeTimer = null;
    }
    state.gallery = gallery;
    state.index = index;
    state.lastFocus = document.activeElement;
    state.open = true;
    pointers = {};
    gesture = null;
    lockScroll();
    dom.root.hidden = false;
    /* force a reflow so the fade-in transition runs */
    void dom.root.offsetWidth;
    dom.root.classList.add("is-open");
    show(index);
    document.addEventListener("keydown", onKeydown, true);
    window.addEventListener("resize", onResize);
    try {
      dom.close.focus({ preventScroll: true });
    } catch (err) {
      dom.close.focus();
    }
  }

  function close() {
    if (!state.open || !dom) return;
    state.open = false;
    document.removeEventListener("keydown", onKeydown, true);
    window.removeEventListener("resize", onResize);
    dom.root.classList.remove("is-open", "is-dragging");
    unlockScroll();
    if (state.lastFocus && typeof state.lastFocus.focus === "function") {
      try {
        state.lastFocus.focus({ preventScroll: true });
      } catch (err) {
        state.lastFocus.focus();
      }
    }
    state.lastFocus = null;
    pointers = {};
    gesture = null;

    var finish = function () {
      if (state.open || !dom) return;
      closeTimer = null;
      state.loadToken += 1;
      dom.img.onload = null;
      dom.img.onerror = null;
      dom.img.removeAttribute("src");
      dom.root.hidden = true;
      dom.root.classList.remove("is-loading", "has-error");
    };
    var reduceMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      finish();
    } else {
      closeTimer = window.setTimeout(finish, TRANSITION_MS);
    }
  }

  /* ------------------------------------------------------- page bindings */

  function sameResource(href, img) {
    if (!href) return false;
    var link = document.createElement("a");
    link.href = href;
    var source = document.createElement("a");
    source.href = img.currentSrc || img.src || img.getAttribute("src") || "";
    if (link.protocol === "http:" || link.protocol === "https:" || link.protocol === "file:") {
      return link.href.split("#")[0] === source.href.split("#")[0];
    }
    return true;
  }

  function prepareImages() {
    var imgs = document.querySelectorAll(CONTENT_SELECTOR + " img");
    Array.prototype.forEach.call(imgs, function (img) {
      if (img.closest && img.closest(".ak-viewer")) return;
      img.classList.add("ak-zoomable");
      if (img.closest("a")) return;
      if (!img.hasAttribute("tabindex")) img.setAttribute("tabindex", "0");
      if (!img.hasAttribute("role")) img.setAttribute("role", "button");
      if (!img.getAttribute("alt") && !img.hasAttribute("aria-label")) {
        img.setAttribute("aria-label", "查看大图");
      }
    });
    document.documentElement.classList.add("ak-viewer-ready");
  }

  function isContentImage(img) {
    return !!(img && img.closest && img.closest(CONTENT_SELECTOR) && !img.closest(".ak-viewer"));
  }

  function onClick(event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var target = event.target;
    if (!target || !target.closest || target.closest(".ak-viewer")) return;
    var img = target.closest("img");
    var link = target.closest("a");
    if (!img && link) {
      img = link.querySelector("img");
    }
    if (!isContentImage(img)) return;
    if (link && !sameResource(link.getAttribute("href"), img)) return;
    event.preventDefault();
    open(img);
  }

  function onPageKeydown(event) {
    if (state.open) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    var target = event.target;
    if (!target || target.tagName !== "IMG") return;
    if (!isContentImage(target)) return;
    if (target.closest("a")) return;
    event.preventDefault();
    open(target);
  }

  function init() {
    prepareImages();
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onPageKeydown);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
