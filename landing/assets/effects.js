(function () {
  "use strict";

  var headings = "main h1, main section h2, main .post-body h2";
  var cards = ".landing-card, .calendar-promo, .landing-steps > li, " +
    ".post-card, .lead-main, .mini, .channel-tile";
  // Đoạn chữ ngắn bay lên cùng tiêu đề. Chữ trong thân bài viết không nằm ở đây.
  var texts = "main .hero-copy > :not(h1), main .landing-heading > p, " +
    "main .overview-copy li, main .story-copy > p, main .story-copy li";
  var pending = "data-dhv-pending";
  var entering = "data-dhv-entering";
  var waiting = [];
  var style;
  var observer;

  function stop() {
    // Removing the stylesheet restores visibility even after partial setup.
    if (style && style.parentNode) style.parentNode.removeChild(style);
    window.removeEventListener("scroll", settle);
    window.removeEventListener("resize", settle);
    window.removeEventListener("hashchange", onHashChange);
    document.removeEventListener("focusin", settle);
    document.removeEventListener("load", settle, true);
    if (observer) observer.disconnect();
  }

  function viewportHeight() {
    return document.documentElement.clientHeight;
  }

  function anchorTarget() {
    var id = window.location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch (error) { /* Use the literal ID. */ }
    return id ? document.getElementById(id) : null;
  }

  function containsAnchor(element, target) {
    return target && (target.contains(element) || element.contains(target));
  }

  function prepareHeading(heading) {
    var walker = document.createTreeWalker(heading, 4); // NodeFilter.SHOW_TEXT
    var nodes = [];
    var index = 0;

    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      if (!/\S/.test(node.nodeValue)) return;
      var fragment = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          fragment.appendChild(document.createTextNode(part));
          return;
        }
        var word = document.createElement("span");
        word.className = "dhv-effect-word";
        word.style.animationDelay = Math.min(index++, 14) * 70 + "ms";
        word.textContent = part;
        fragment.appendChild(word);
      });
      node.parentNode.replaceChild(fragment, node);
    });
  }

  function start(element, kind) {
    if (kind === "heading") prepareHeading(element);
    element.setAttribute(entering, kind);
  }

  function reveal(item, animate) {
    item.element.removeAttribute(pending);
    if (animate) start(item.element, item.kind);
    observer.unobserve(item.element);
    waiting.splice(waiting.indexOf(item), 1);
  }

  function settle(event) {
    try {
      var target = event.type === "hashchange" ? anchorTarget() : null;
      var height = viewportHeight();
      var atEnd = window.pageYOffset + height >= document.documentElement.scrollHeight - 2;
      for (var i = waiting.length - 1; i >= 0; i--) {
        var item = waiting[i];
        var element = item.element;
        var rect = element.getBoundingClientRect();
        if (rect.bottom <= 0 || containsAnchor(element, target) ||
            (target && rect.top < height) || element.contains(document.activeElement)) {
          reveal(item, false);
        } else if (rect.top < height * 0.9 || (atEnd && rect.top < height)) {
          reveal(item, true);
        }
      }
    } catch (error) {
      stop();
    }
  }

  function onHashChange(event) {
    try {
      Array.prototype.forEach.call(document.querySelectorAll("[" + entering + "]"), function (element) {
        element.removeAttribute(entering);
      });
      settle(event);
    } catch (error) {
      stop();
    }
  }

  try {
    if (!window.IntersectionObserver ||
        !window.matchMedia("screen and (prefers-reduced-motion: no-preference)").matches) return;

    style = document.createElement("style");
    style.textContent = [
      "@media screen and (prefers-reduced-motion: no-preference) {",
      "  [data-dhv-pending]:not(:focus-within) { opacity: 0; }",
      "  [data-dhv-entering='media'] { animation: dhv-enter 700ms ease backwards; }",
      "  [data-dhv-entering='text'] { animation: dhv-text 700ms ease backwards; }",
      "  [data-dhv-entering]:focus-within,",
      "  [data-dhv-entering]:focus-within .dhv-effect-word { animation: none; }",
      "  [data-dhv-entering='heading'] .dhv-effect-word {",
      "    display: inline-block; animation: dhv-word 800ms cubic-bezier(.22,1,.36,1) backwards;",
      "  }",
      "  @keyframes dhv-enter { from { opacity: 0; translate: 0 26px; } }",
      "  @keyframes dhv-text { from { opacity: 0; translate: 0 26px; } }",
      "  @keyframes dhv-word { from { opacity: 0; filter: blur(5px); translate: 0 .35em; } }",
      "  @media (hover: hover) {",
      "    main .landing-card { transition: transform 180ms ease-out; }",
      "    main .landing-card:hover { transform: translateY(-3px); }",
      "    main .landing-shot .screenshot-link { border-radius: 12px; }",
      "    main .calendar-frame .screenshot-link { border-radius: 26px; }",
      "    main .post-body figure:not(:focus-within),",
      "    main .landing-card:not(:focus-within), main .screenshot-link { overflow: clip; }",
      "    main .post-body figure img, main .landing-card img, main .screenshot-link img {",
      "      transition: transform 200ms ease-out;",
      "    }",
      "    main .landing-shot .screenshot-link:hover img,",
      "    main .calendar-frame .screenshot-link:hover img,",
      "    main .post-body figure:not(:focus-within):hover img,",
      "    main .landing-card:not(:focus-within):hover img { transform: scale(1.025); }",
      "  }",
      "}"
    ].join("\n");

    observer = new window.IntersectionObserver(function (entries) {
      try {
        entries.forEach(function (entry) {
          var item = waiting.filter(function (candidate) {
            return candidate.element === entry.target;
          })[0];
          if (!item) return;
          var rect = item.element.getBoundingClientRect();
          if (rect.bottom <= 0) reveal(item, false);
          else if (entry.isIntersecting) reveal(item, true);
        });
      } catch (error) {
        stop();
      }
    }, { rootMargin: "0px 0px -10% 0px" });

    var main = document.querySelector("main");
    if (!main) return;

    var target = anchorTarget();
    var height = viewportHeight();
    var parents = [];
    var siblingCounts = [];
    Array.prototype.forEach.call(main.querySelectorAll(headings + ", " + texts + ", " + cards + ", figure, img, .cover"), function (element) {
      var isHeading = element.matches(headings);
      var isText = element.matches(texts);
      var kind = isHeading ? "heading" : isText ? "text" : "media";
      // Reveal each visual once, using the outer card, figure or cover when present.
      if (!isHeading && element.parentElement.closest(cards + ", figure, .cover")) return;

      var rect = element.getBoundingClientRect();
      if (!rect.height || rect.bottom <= 0 || containsAnchor(element, target)) return;
      if (rect.top < height) {
        if (isText && !target) {
          var position = Array.prototype.indexOf.call(element.parentElement.children, element);
          element.style.animationDelay = 250 + Math.min(position, 4) * 110 + "ms";
        }
        if ((isHeading || isText) && !target) start(element, kind);
        return;
      }

      if (!isHeading) {
        var parentIndex = parents.indexOf(element.parentElement);
        if (parentIndex === -1) {
          parentIndex = parents.push(element.parentElement) - 1;
          siblingCounts[parentIndex] = 0;
        }
        var order = siblingCounts[parentIndex]++;
        element.style.animationDelay = Math.min(order, 4) * 90 + "ms";
      }
      element.setAttribute(pending, "");
      waiting.push({ element: element, kind: kind });
      observer.observe(element);
    });

    window.addEventListener("scroll", settle, { passive: true });
    window.addEventListener("resize", settle);
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("focusin", settle);
    document.addEventListener("load", settle, true); // ảnh tải xong làm bố cục dịch lên
    document.head.appendChild(style);
    settle({ type: "load" });
  } catch (error) {
    stop();
  }
})();
