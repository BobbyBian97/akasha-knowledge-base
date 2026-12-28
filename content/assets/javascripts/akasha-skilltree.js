/* Akasha skill tree — renders the radial skill tree from java-skill-tree.json.
   Lighting is a purely visual entrance animation; it carries no progress state. */
(function () {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var CX = 500;
  var CY = 500;
  var ROOT_R = 58;
  var R_DOMAIN = 150;
  var R_TOPIC = 305;
  var R_LEAF = 448;

  function svgEl(name, attrs) {
    var node = document.createElementNS(SVG_NS, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    return node;
  }

  function div(className) {
    var node = document.createElement("div");
    if (className) node.className = className;
    return node;
  }

  function point(angle, radius) {
    return [CX + Math.cos(angle) * radius, CY + Math.sin(angle) * radius];
  }

  function fixed(n) {
    return n.toFixed(1);
  }

  function curve(p0, p1, p2, p3) {
    return (
      "M" + fixed(p0[0]) + " " + fixed(p0[1]) +
      " C" + fixed(p1[0]) + " " + fixed(p1[1]) +
      " " + fixed(p2[0]) + " " + fixed(p2[1]) +
      " " + fixed(p3[0]) + " " + fixed(p3[1])
    );
  }

  function motionAllowed() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var contrast = window.matchMedia && window.matchMedia("(prefers-contrast: more)").matches;
    return !reduce && !contrast;
  }

  function leafCount(domain) {
    return domain.topics.reduce(function (sum, topic) {
      return sum + topic.nodes.length;
    }, 0);
  }

  function nodeHref(node, mapUrl) {
    return node.note ? node.note : mapUrl + "#" + node.id;
  }

  function render(data, root, mapUrl) {
    var domains = data.domains;
    var domainById = {};
    domains.forEach(function (domain) {
      domainById[domain.id] = domain;
    });
    var totalLeaves = domains.reduce(function (sum, domain) {
      return sum + leafCount(domain);
    }, 0);

    var summary = root.closest("section") &&
      root.closest("section").querySelector("[data-ak-skilltree-summary]");
    if (summary) {
      summary.textContent = data.title + " · " + domains.length + " 域 · " + totalLeaves + " 知识点";
    }

    root.innerHTML = "";

    /* Focus bar (shown when a domain is selected) */
    var focusBar = div("ak-skilltree__focus");
    focusBar.setAttribute("role", "status");
    focusBar.hidden = true;
    var focusCopy = div("ak-skilltree__focus-copy");
    var focusKicker = document.createElement("span");
    focusKicker.className = "ak-skilltree__focus-kicker";
    focusKicker.textContent = "已聚焦能力域";
    var focusName = document.createElement("strong");
    focusName.className = "ak-skilltree__focus-name";
    var focusSummary = document.createElement("span");
    focusSummary.className = "ak-skilltree__focus-summary";
    var focusCount = document.createElement("span");
    focusCount.className = "ak-skilltree__focus-count";
    focusCopy.appendChild(focusKicker);
    focusCopy.appendChild(focusName);
    focusCopy.appendChild(focusSummary);
    focusCopy.appendChild(focusCount);
    var focusActions = div("ak-skilltree__focus-actions");
    var focusLink = document.createElement("a");
    focusLink.className = "ak-skilltree__focus-link";
    focusLink.textContent = "查看该域 →";
    var focusReset = document.createElement("button");
    focusReset.type = "button";
    focusReset.className = "ak-skilltree__focus-reset";
    focusReset.textContent = "显示全部";
    focusActions.appendChild(focusLink);
    focusActions.appendChild(focusReset);
    focusBar.appendChild(focusCopy);
    focusBar.appendChild(focusActions);
    root.appendChild(focusBar);

    var stage = div("ak-skilltree__stage");
    var svg = svgEl("svg", {
      viewBox: "0 0 1000 1000",
      class: "ak-skilltree__svg",
      role: "group",
      "aria-label": data.title + " 技能树"
    });
    var linksLayer = svgEl("g", { class: "ak-tree-links" });
    var nodesLayer = svgEl("g", { class: "ak-tree-nodes" });
    svg.appendChild(linksLayer);
    svg.appendChild(nodesLayer);
    stage.appendChild(svg);

    var seq = 0;
    var allEls = [];
    var rootEls = [];

    function addLink(d, cls, index, attrs) {
      var path = svgEl("path", {
        d: d,
        class: "ak-tree-link ak-tree-el " + cls,
        pathLength: "1",
        "aria-hidden": "true"
      });
      if (attrs) {
        Object.keys(attrs).forEach(function (key) {
          path.setAttribute(key, attrs[key]);
        });
      }
      path.style.setProperty("--ak-i", String(index));
      linksLayer.appendChild(path);
      allEls.push(path);
      return path;
    }

    function addNode(cls, href, aria, tip, index, attrs, extra) {
      var group = svgEl("g", { class: "ak-tree-node ak-tree-el " + cls });
      if (attrs) {
        Object.keys(attrs).forEach(function (key) {
          group.setAttribute(key, attrs[key]);
        });
      }
      group.style.setProperty("--ak-i", String(index));
      var link = svgEl("a", { href: href, "aria-label": aria, tabindex: "0" });
      link.setAttribute("data-tip-title", tip.title);
      link.setAttribute("data-tip-body", tip.body || "");
      link.setAttribute("data-tip-meta", tip.meta || "");
      if (attrs) {
        Object.keys(attrs).forEach(function (key) {
          if (key.indexOf("data-") === 0) link.setAttribute(key, attrs[key]);
        });
      }
      group.appendChild(link);
      nodesLayer.appendChild(group);
      allEls.push(group);
      if (extra) extra(link);
      return link;
    }

    /* Root node */
    var rootIndex = seq++;
    var rootLink = addNode(
      "ak-tree-node--root",
      mapUrl,
      data.title,
      { title: data.title, body: data.tagline || "", meta: "点击查看文字版地图" },
      rootIndex,
      { "data-kind": "root" },
      function (link) {
        link.appendChild(svgEl("circle", { cx: CX, cy: CY, r: ROOT_R, class: "ak-tree-disc" }));
        link.appendChild(svgEl("circle", { cx: CX, cy: CY, r: ROOT_R + 8, class: "ak-tree-ring" }));
        var parts = String(data.title).split(/\s+/);
        var line1 = data.title;
        var line2 = "";
        if (parts.length >= 3) {
          line1 = parts.slice(0, 2).join(" ");
          line2 = parts.slice(2).join(" ");
        } else if (parts.length === 2 && parts[0].length <= 6) {
          line1 = parts[0];
          line2 = parts[1];
        }
        var t1 = svgEl("text", { x: CX, y: line2 ? CY - 4 : CY + 7, class: "ak-tree-root-title" });
        t1.textContent = line1;
        link.appendChild(t1);
        if (line2) {
          var t2 = svgEl("text", { x: CX, y: CY + 20, class: "ak-tree-root-title" });
          t2.textContent = line2;
          link.appendChild(t2);
        }
      }
    );
    rootEls.push(rootLink.closest(".ak-tree-node"));

    /* Every domain gets at least MIN_DOMAIN_WEIGHT leaf-equivalents of arc, so a
       single-leaf domain still has room for its label beside larger neighbours. */
    var MIN_DOMAIN_WEIGHT = 8;
    var domainWeights = domains.map(function (domain) {
      return Math.max(leafCount(domain), MIN_DOMAIN_WEIGHT);
    });
    var totalWeight = domainWeights.reduce(function (sum, weight) {
      return sum + weight;
    }, 0);
    var angleCursor = -Math.PI / 2;

    domains.forEach(function (domain, domainIndex) {
      var domainLeaves = leafCount(domain);
      var sector = (Math.PI * 2 * domainWeights[domainIndex]) / totalWeight;
      var domainAngle = angleCursor + sector / 2;
      angleCursor += sector;

      var mainIndex = seq++;
      addLink(
        curve(
          point(domainAngle, ROOT_R + 6),
          point(domainAngle, 96),
          point(domainAngle, R_DOMAIN - 48),
          point(domainAngle, R_DOMAIN - 11)
        ),
        "ak-tree-link--root",
        mainIndex,
        { "data-domain": domain.id }
      );

      var px = point(domainAngle, R_DOMAIN);
      var rightSide = px[0] >= CX;
      addNode(
        "ak-tree-node--domain",
        mapUrl + "#domain-" + domain.id,
        domain.name,
        {
          title: domain.name,
          body: domain.summary,
          meta: domainLeaves + " 个知识点 · 点击聚焦该域"
        },
        mainIndex,
        { "data-domain": domain.id, "data-kind": "domain" },
        function (link) {
          link.appendChild(svgEl("circle", { cx: fixed(px[0]), cy: fixed(px[1]), r: 10, class: "ak-tree-dot" }));
          link.appendChild(svgEl("circle", { cx: fixed(px[0]), cy: fixed(px[1]), r: 15, class: "ak-tree-ring" }));
          var label = svgEl("text", {
            x: fixed(px[0] + (rightSide ? 15 : -15)),
            y: fixed(px[1] + 5),
            "text-anchor": rightSide ? "start" : "end"
          });
          label.textContent = domain.name;
          link.appendChild(label);
        }
      );

      var usable = sector * 0.92;
      var topicCursor = domainAngle - usable / 2;

      domain.topics.forEach(function (topic) {
        var topicLeaves = topic.nodes.length;
        var topicSector = (usable * topicLeaves) / domainLeaves;
        var topicAngle = topicCursor + topicSector / 2;
        var topicStart = topicCursor;
        topicCursor += topicSector;

        var topicIndex = seq++;
        addLink(
          curve(
            point(domainAngle, R_DOMAIN + 11),
            point(domainAngle, R_DOMAIN + 72),
            point(topicAngle, R_TOPIC - 72),
            point(topicAngle, R_TOPIC - 9)
          ),
          "ak-tree-link--topic",
          topicIndex,
          { "data-domain": domain.id, "data-topic": topic.id }
        );

        var tx = point(topicAngle, R_TOPIC);
        addNode(
          "ak-tree-node--topic",
          mapUrl + "#topic-" + topic.id,
          topic.name,
          { title: topic.name, body: "主题 · " + topicLeaves + " 个知识点", meta: "点击查看地图中的位置" },
          topicIndex,
          { "data-domain": domain.id, "data-topic": topic.id, "data-kind": "topic" },
          function (link) {
            link.appendChild(svgEl("circle", { cx: fixed(tx[0]), cy: fixed(tx[1]), r: 6, class: "ak-tree-dot" }));
            link.appendChild(svgEl("circle", { cx: fixed(tx[0]), cy: fixed(tx[1]), r: 11, class: "ak-tree-ring" }));
          }
        );

        topic.nodes.forEach(function (node, nodeIndex) {
          var leafAngle = topicStart + (topicSector * (nodeIndex + 0.5)) / topicLeaves;
          var leafIndex = seq++;
          var lp = point(leafAngle, R_LEAF);

          addLink(
            curve(
              point(topicAngle, R_TOPIC + 9),
              point(topicAngle, R_TOPIC + 62),
              point(leafAngle, R_LEAF - 62),
              point(leafAngle, R_LEAF - 7)
            ),
            "ak-tree-link--leaf",
            leafIndex,
            { "data-domain": domain.id, "data-topic": topic.id, "data-node": node.id }
          );

          addNode(
            "ak-tree-node--leaf",
            nodeHref(node, mapUrl),
            node.name + "：" + node.senior_bar,
            {
              title: node.name,
              body: node.senior_bar,
              meta: node.note ? "已发布笔记 · 点击打开" : "点击查看地图中的位置"
            },
            leafIndex,
            { "data-domain": domain.id, "data-topic": topic.id, "data-node": node.id, "data-kind": "leaf" },
            function (link) {
              link.appendChild(svgEl("circle", { cx: fixed(lp[0]), cy: fixed(lp[1]), r: 10, class: "ak-tree-hit" }));
              link.appendChild(svgEl("circle", { cx: fixed(lp[0]), cy: fixed(lp[1]), r: 4, class: "ak-tree-dot" }));
              link.appendChild(svgEl("circle", { cx: fixed(lp[0]), cy: fixed(lp[1]), r: 9, class: "ak-tree-ring" }));
            }
          );
        });
      });
    });

    /* Tooltip */
    var tip = div("ak-skilltree__tip");
    tip.setAttribute("role", "tooltip");
    var tipTitle = document.createElement("strong");
    var tipBody = document.createElement("span");
    tipBody.className = "ak-skilltree__tip-body";
    var tipMeta = document.createElement("span");
    tipMeta.className = "ak-skilltree__tip-meta";
    tip.appendChild(tipTitle);
    tip.appendChild(tipBody);
    tip.appendChild(tipMeta);
    stage.appendChild(tip);

    function showTip(link) {
      tipTitle.textContent = link.getAttribute("data-tip-title") || "";
      tipBody.textContent = link.getAttribute("data-tip-body") || "";
      tipMeta.textContent = link.getAttribute("data-tip-meta") || "";
      var host = link.closest(".ak-tree-node") || link;
      var anchor =
        host.querySelector(".ak-tree-dot") ||
        host.querySelector(".ak-tree-disc") ||
        host;
      var sr = stage.getBoundingClientRect();
      var ar = anchor.getBoundingClientRect();
      var x = ar.left - sr.left + ar.width / 2;
      var y = ar.top - sr.top + ar.height / 2;
      tip.classList.add("is-visible");
      var tw = tip.offsetWidth;
      var th = tip.offsetHeight;
      var left = x + 16;
      if (left + tw > sr.width - 8) left = x - tw - 16;
      if (left < 8) left = 8;
      var top = y - th - 14;
      if (top < 8) top = y + 16;
      if (top + th > sr.height - 8) top = Math.max(8, sr.height - th - 8);
      tip.style.left = fixed(left) + "px";
      tip.style.top = fixed(top) + "px";
    }

    function hideTip() {
      tip.classList.remove("is-visible");
    }

    function findLink(target) {
      return target && target.closest ? target.closest("a[data-tip-title]") : null;
    }

    /* Branch path highlight */
    var highlighted = [];

    function clearHighlight() {
      highlighted.forEach(function (node) {
        node.classList.remove("is-highlight");
      });
      highlighted = [];
      root.classList.remove("has-highlight");
    }

    function mark(node) {
      if (!node) return;
      node.classList.add("is-highlight");
      if (highlighted.indexOf(node) === -1) highlighted.push(node);
    }

    function highlightPath(link) {
      clearHighlight();
      var kind = link.getAttribute("data-kind");
      if (!kind) return;
      var domain = link.getAttribute("data-domain");
      var topic = link.getAttribute("data-topic");
      var node = link.getAttribute("data-node");

      rootEls.forEach(mark);
      if (kind === "root") {
        root.classList.add("has-highlight");
        return;
      }
      if (!domain) return;

      allEls.forEach(function (el) {
        if (el.getAttribute("data-domain") !== domain) return;
        var elTopic = el.getAttribute("data-topic");
        var elNode = el.getAttribute("data-node");
        if (kind === "domain") {
          if (!elTopic && !elNode) mark(el);
        } else if (kind === "topic") {
          if (!elTopic) {
            mark(el);
          } else if (elTopic === topic && !elNode) {
            mark(el);
          }
        } else if (kind === "leaf") {
          if (!elTopic) {
            mark(el);
          } else if (elTopic === topic && (!elNode || elNode === node)) {
            mark(el);
          }
        }
      });
      root.classList.add("has-highlight");
    }

    /* Focus mode: click a domain to isolate it */
    var focusedDomain = null;

    function applyFocus(domainId) {
      focusedDomain = domainId;
      if (!domainId) {
        root.removeAttribute("data-focus");
        allEls.forEach(function (el) {
          el.classList.remove("is-focus");
        });
        focusBar.hidden = true;
        return;
      }
      root.setAttribute("data-focus", domainId);
      rootEls.forEach(function (el) {
        el.classList.add("is-focus");
      });
      allEls.forEach(function (el) {
        if (el.getAttribute("data-domain") === domainId) {
          el.classList.add("is-focus");
        } else {
          el.classList.remove("is-focus");
        }
      });
      var domain = domainById[domainId];
      if (domain) {
        focusName.textContent = domain.name;
        focusSummary.textContent = domain.summary;
        focusCount.textContent = leafCount(domain) + " 个知识点";
        focusLink.href = mapUrl + "#domain-" + domain.id;
        focusBar.hidden = false;
      }
    }

    function toggleFocus(domainId) {
      applyFocus(focusedDomain === domainId ? null : domainId);
    }

    /* Replay entrance animation */
    function replay() {
      if (!motionAllowed()) return;
      root.classList.remove("is-lit");
      root.classList.add("is-animated");
      void root.offsetWidth;
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          root.classList.add("is-lit");
        });
      });
    }

    var replayButton = root.closest("section") &&
      root.closest("section").querySelector("[data-ak-skilltree-replay]");
    if (replayButton) {
      replayButton.hidden = !motionAllowed();
      replayButton.addEventListener("click", replay);
    }
    focusReset.addEventListener("click", function () {
      applyFocus(null);
    });

    stage.addEventListener("pointerover", function (event) {
      var link = findLink(event.target);
      if (!link) return;
      showTip(link);
      highlightPath(link);
    });
    stage.addEventListener("pointerout", function (event) {
      var link = findLink(event.target);
      if (!link) return;
      var next = event.relatedTarget;
      if (next && link.contains(next)) return;
      hideTip();
      clearHighlight();
    });
    stage.addEventListener("focusin", function (event) {
      var link = findLink(event.target);
      if (!link) return;
      showTip(link);
      highlightPath(link);
    });
    stage.addEventListener("focusout", function () {
      hideTip();
      clearHighlight();
    });
    stage.addEventListener("click", function (event) {
      var link = findLink(event.target);
      if (link) {
        var kind = link.getAttribute("data-kind");
        if (kind === "domain") {
          event.preventDefault();
          hideTip();
          clearHighlight();
          toggleFocus(link.getAttribute("data-domain"));
        }
        return;
      }
      if (focusedDomain) {
        applyFocus(null);
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        hideTip();
        clearHighlight();
        if (focusedDomain) applyFocus(null);
      }
    });

    /* Mobile vertical list */
    var mobile = div("ak-skilltree__mobile");
    var filterWrap = div("ak-skilltree__filter-wrap");
    var filterInput = document.createElement("input");
    filterInput.type = "search";
    filterInput.className = "ak-skilltree__filter";
    filterInput.placeholder = "筛选知识点名称、主题或域…";
    filterInput.setAttribute("aria-label", "筛选知识点");
    filterInput.autocomplete = "off";
    var filterCount = document.createElement("span");
    filterCount.className = "ak-skilltree__filter-count";
    filterCount.setAttribute("aria-live", "polite");
    filterWrap.appendChild(filterInput);
    filterWrap.appendChild(filterCount);
    mobile.appendChild(filterWrap);

    var filterItems = [];
    var emptyNote = document.createElement("p");
    emptyNote.className = "ak-skilltree__empty";
    emptyNote.textContent = "没有匹配的知识点。";
    emptyNote.hidden = true;

    domains.forEach(function (domain) {
      var details = document.createElement("details");
      details.setAttribute("data-domain", domain.id);
      details.setAttribute("data-domain-name", domain.name);
      var summaryEl = document.createElement("summary");
      var nameEl = document.createElement("span");
      nameEl.className = "ak-skilltree__m-name";
      nameEl.textContent = domain.name;
      summaryEl.appendChild(nameEl);
      var count = document.createElement("span");
      count.className = "ak-skilltree__m-count";
      count.textContent = leafCount(domain) + " 知识点";
      summaryEl.appendChild(count);
      details.appendChild(summaryEl);

      domain.topics.forEach(function (topic) {
        var head = document.createElement("h4");
        head.textContent = topic.name;
        details.appendChild(head);
        topic.nodes.forEach(function (node) {
          var item = div("ak-skilltree__m-node");
          item.setAttribute("data-search", node.name + " " + topic.name + " " + domain.name);
          var link = document.createElement("a");
          link.href = nodeHref(node, mapUrl);
          link.textContent = node.name;
          item.appendChild(link);
          var bar = document.createElement("p");
          bar.textContent = node.senior_bar;
          item.appendChild(bar);
          details.appendChild(item);
          filterItems.push({ el: item, details: details, topicHead: head });
        });
      });
      mobile.appendChild(details);
    });
    mobile.appendChild(emptyNote);
    var more = document.createElement("a");
    more.className = "ak-skilltree__mobile-more";
    more.href = mapUrl;
    more.textContent = "查看完整文字版地图 →";
    mobile.appendChild(more);

    filterInput.addEventListener("input", function () {
      var query = filterInput.value.trim().toLowerCase();
      if (!query) {
        filterItems.forEach(function (entry) {
          entry.el.hidden = false;
        });
        mobile.querySelectorAll("details").forEach(function (d) {
          d.hidden = false;
          d.open = false;
        });
        emptyNote.hidden = true;
        filterCount.textContent = "";
        return;
      }
      var matches = 0;
      filterItems.forEach(function (entry) {
        var hit = entry.el.getAttribute("data-search").toLowerCase().indexOf(query) !== -1;
        entry.el.hidden = !hit;
        if (hit) matches += 1;
      });
      mobile.querySelectorAll("details").forEach(function (d) {
        var visible = d.querySelectorAll(".ak-skilltree__m-node:not([hidden])").length > 0;
        d.hidden = !visible;
        d.open = visible;
      });
      emptyNote.hidden = matches > 0;
      filterCount.textContent = matches + " 个匹配";
    });

    root.appendChild(stage);
    root.appendChild(mobile);

    /* Light up once when scrolled into view. */
    if (motionAllowed() && "IntersectionObserver" in window) {
      root.classList.add("is-animated");
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            /* Let the hidden start state paint once so the transition can play. */
            requestAnimationFrame(function () {
              requestAnimationFrame(function () {
                root.classList.add("is-lit");
              });
            });
          });
        },
        { threshold: 0.2 }
      );
      observer.observe(stage);
    } else {
      root.classList.add("is-lit");
    }
  }

  function fail(root, mapUrl) {
    root.innerHTML = "";
    var p = document.createElement("p");
    p.className = "ak-skilltree__fallback";
    p.appendChild(document.createTextNode("技能树数据加载失败，"));
    var a = document.createElement("a");
    a.href = mapUrl;
    a.textContent = "查看文字版地图 →";
    p.appendChild(a);
    root.appendChild(p);
  }

  function init() {
    var root = document.querySelector("[data-ak-skilltree]");
    if (!root) return;
    var src = root.getAttribute("data-src");
    var mapUrl = root.getAttribute("data-map") || "";
    if (!src || !window.fetch) {
      fail(root, mapUrl);
      return;
    }
    fetch(src, { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.domains) || !data.domains.length) {
          throw new Error("invalid skill tree data");
        }
        render(data, root, mapUrl);
      })
      .catch(function () {
        fail(root, mapUrl);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
