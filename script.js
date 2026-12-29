(function () {
  "use strict";

  // Easing curves inspired by the Arduino ServoEasing library
  // (https://github.com/ArminJo/ServoEasing), normalized to the range 0 to 1.
  const ServoEasing = {
    easeInOutQuadratic(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    },
    easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    },
    easeInOutQuartic(t) {
      return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
    },
    easeInOutSine(t) {
      return -(Math.cos(Math.PI * t) - 1) / 2;
    },
    easeOutBack(t) {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    easeOutElastic(t) {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1;
    },
    easeOutBounce(t) {
      const n = 7.5625;
      const d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
      return n * (t -= 2.625 / d) * t + 0.984375;
    }
  };

  const root = document.documentElement;
  if (!window.requestAnimationFrame || !("IntersectionObserver" in window) || !window.matchMedia) return;

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = window.matchMedia("(max-width: 560px)");
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const isRTL = (el) => {
    const version = el && el.closest ? el.closest(".version") : null;
    return (version ? version.dir : root.dir) === "rtl";
  };

  const presets = {
    card:    { x: 14, y: 24, rotate: 1.4,  duration: 720, ease: ServoEasing.easeInOutCubic },
    header:  { x: 12, y: 6,  rotate: 1.8,  duration: 640, ease: ServoEasing.easeOutBack },
    item:    { x: 10, y: 10, rotate: 0.8,  duration: 540, ease: ServoEasing.easeInOutQuadratic },
    detail:  { x: 10, y: 12, rotate: 1,    duration: 600, ease: ServoEasing.easeInOutSine },
    feature: { x: 12, y: 16, rotate: 1.2,  duration: 680, ease: ServoEasing.easeInOutQuartic },
    hero:    { x: 0,  y: 14, rotate: 0.7,  duration: 760, ease: ServoEasing.easeInOutCubic },
    action:  { x: 0,  y: 10, rotate: 0,    duration: 900, ease: ServoEasing.easeOutBack },
    footer:  { x: 0,  y: 8,  rotate: 0,    duration: 600, ease: ServoEasing.easeInOutSine }
  };

  const entries = new Map();
  let observer = null;

  function register(el, kind) {
    if (!el || entries.has(el)) return;
    entries.set(el, { el, kind, preset: presets[kind], state: "pending", frame: 0 });
  }

  document.querySelectorAll(".version").forEach((version) => {
    register(version.querySelector(".hero h1"), "hero");
    register(version.querySelector(".hero .tagline"), "header");
    register(version.querySelector(".hero .contact"), "detail");
    register(version.querySelector(".hero .button"), "action");
    version.querySelectorAll("main section").forEach((section) => {
      register(section, "card");
      section.querySelectorAll("h2").forEach((el) => register(el, "header"));
      section.querySelectorAll(".featured").forEach((el) => register(el, "feature"));
      section.querySelectorAll(".entry-head, .skill, .education, .s-project > h3, .s-project > p, .s-summary > p, .s-languages > p")
        .forEach((el) => register(el, "detail"));
      section.querySelectorAll(".bullets > li").forEach((el) => register(el, "item"));
    });
    register(version.querySelector("footer"), "footer");
  });

  function render(entry, progress) {
    const p = entry.preset;
    const eased = p.ease(progress);
    const remaining = 1 - eased;
    const direction = isRTL(entry.el) ? -1 : 1;
    const scale = mobile.matches ? 0.65 : 1;
    const x = -direction * p.x * remaining * scale;
    const y = p.y * remaining * scale;
    const angle = -direction * p.rotate * remaining * scale;
    entry.el.style.opacity = String(clamp(ServoEasing.easeInOutSine(clamp(progress * 1.6))));
    entry.el.style.transform = "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0) rotate(" + angle.toFixed(3) + "deg)";
    entry.el.style.transformOrigin = direction === 1 ? "left 100%" : "right 100%";
  }

  function finish(entry) {
    if (entry.frame) cancelAnimationFrame(entry.frame);
    entry.frame = 0;
    entry.state = "done";
    entry.el.dataset.servo = "done";
    entry.el.style.removeProperty("opacity");
    entry.el.style.removeProperty("transform");
    entry.el.style.removeProperty("transform-origin");
    if (observer) observer.unobserve(entry.el);
  }

  function reveal(entry, delay) {
    if (entry.state !== "pending") return;
    if (motion.matches) {
      finish(entry);
      return;
    }
    entry.state = "running";
    entry.el.dataset.servo = "running";
    if (observer) observer.unobserve(entry.el);
    const start = performance.now();
    function tick(now) {
      const elapsed = now - start - delay;
      if (elapsed < 0) {
        entry.frame = requestAnimationFrame(tick);
        return;
      }
      const progress = clamp(elapsed / entry.preset.duration);
      if (progress >= 1) {
        entry.frame = 0;
        finish(entry);
      } else {
        render(entry, progress);
        entry.frame = requestAnimationFrame(tick);
      }
    }
    entry.frame = requestAnimationFrame(tick);
  }

  function revealBatch(list) {
    const depths = new Map();
    list.forEach((entry) => {
      const parent = entry.el.closest("section, .hero");
      if (!depths.has(parent)) depths.set(parent, 0);
    });
    const cards = list.filter((entry) => entry.kind === "card");
    list.forEach((entry) => {
      const parent = entry.el.closest("section, .hero");
      const index = depths.get(parent);
      depths.set(parent, index + 1);
      let delay = 0;
      if (entry.kind === "card") {
        delay = Math.min(cards.indexOf(entry), 4) * 90;
      } else {
        const card = entries.get(parent);
        const cardIndex = cards.indexOf(card);
        delay = 90 + Math.min(index, 7) * 55 + Math.max(0, Math.min(cardIndex, 4)) * 90;
        if (!card) delay = Math.min(index, 6) * 90;
      }
      reveal(entry, delay);
    });
  }

  // Eased indicators follow scroll progress in either reading direction.
  const bar = document.createElement("div");
  bar.className = "servo-progress";
  bar.setAttribute("aria-hidden", "true");
  const fill = document.createElement("div");
  fill.className = "servo-progress-fill";
  bar.appendChild(fill);

  const SVG = "http://www.w3.org/2000/svg";
  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG, name);
    Object.keys(attrs).forEach((key) => el.setAttribute(key, attrs[key]));
    return el;
  }
  function point(angle, radius) {
    const radians = angle * Math.PI / 180;
    return [32 + radius * Math.sin(radians), 32 - radius * Math.cos(radians)];
  }
  const needles = [];
  function makeDial() {
    const svg = svgEl("svg", { viewBox: "0 0 64 64", class: "servo-dial", "aria-hidden": "true", focusable: "false" });
    const start = point(-120, 24);
    const end = point(120, 24);
    svg.appendChild(svgEl("path", {
      d: "M" + start.join(" ") + " A24 24 0 1 1 " + end.join(" "),
      fill: "none", stroke: "#c5d5e7", "stroke-width": "2", "stroke-linecap": "round"
    }));
    for (let i = 0; i <= 6; i++) {
      const angle = -120 + i * 40;
      const a = point(angle, 17);
      const b = point(angle, 20);
      svg.appendChild(svgEl("line", {
        x1: a[0].toFixed(2), y1: a[1].toFixed(2), x2: b[0].toFixed(2), y2: b[1].toFixed(2),
        stroke: "#7694b5", "stroke-width": "1.5", "stroke-linecap": "round"
      }));
    }
    const needle = svgEl("g", {});
    needle.appendChild(svgEl("path", { d: "M30.4 33 L32 13 L33.6 33 Z", fill: "#004C97" }));
    svg.appendChild(needle);
    svg.appendChild(svgEl("circle", { cx: "32", cy: "32", r: "4", fill: "#fff", stroke: "#004C97", "stroke-width": "2" }));
    needles.push(needle);
    return svg;
  }

  function maxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  function scrollProgress() {
    const max = maxScroll();
    return max > 0 ? clamp(window.scrollY / max) : 0;
  }

  let shown = 0;
  let target = 0;
  let indicatorFrame = 0;

  function drawIndicators(value) {
    shown = value;
    const rtl = root.dir === "rtl";
    fill.style.transform = "scaleX(" + value.toFixed(4) + ")";
    const angle = (-120 + 240 * value) * (rtl ? -1 : 1);
    needles.forEach((needle) => needle.setAttribute("transform", "rotate(" + angle.toFixed(2) + " 32 32)"));
  }

  function updateIndicators(immediate) {
    target = scrollProgress();
    if (immediate || motion.matches) {
      if (indicatorFrame) cancelAnimationFrame(indicatorFrame);
      indicatorFrame = 0;
      drawIndicators(target);
      return;
    }
    if (indicatorFrame || Math.abs(target - shown) < 0.00001) return;
    let from = shown;
    let to = target;
    let start = performance.now();
    function tick(now) {
      const t = clamp((now - start) / 240);
      drawIndicators(from + (to - from) * ServoEasing.easeInOutSine(t));
      if (t < 1) {
        indicatorFrame = requestAnimationFrame(tick);
      } else if (Math.abs(target - shown) > 0.00001) {
        from = shown;
        to = target;
        start = now;
        indicatorFrame = requestAnimationFrame(tick);
      } else {
        indicatorFrame = 0;
      }
    }
    indicatorFrame = requestAnimationFrame(tick);
  }

  // Custom servo-style navigation sweep.
  let scrollFrame = 0;
  function cancelScroll() {
    if (scrollFrame) cancelAnimationFrame(scrollFrame);
    scrollFrame = 0;
  }
  function jump(y) {
    window.scrollTo({ top: y, left: 0, behavior: "instant" });
  }
  function destination(el) {
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    // Use layout offsets so an animated transform cannot shift the destination.
    let top = 0;
    let node = el;
    while (node) {
      top += node.offsetTop;
      const parent = node.offsetParent;
      if (parent) top += parent.clientTop;
      node = parent;
    }
    return Math.min(maxScroll(), Math.max(0, top - margin));
  }
  let navigationFocus = false;
  function focusTarget(el) {
    if (!el.hasAttribute("tabindex")) {
      el.setAttribute("tabindex", "-1");
      el.classList.add("servo-focus-target");
    }
    navigationFocus = true;
    try { el.focus({ preventScroll: true }); }
    finally { navigationFocus = false; }
  }

  document.querySelectorAll(".top nav a[href^='#']").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const hash = link.getAttribute("href");
      const el = document.getElementById(hash.slice(1));
      if (!el) return;
      event.preventDefault();
      cancelScroll();
      try {
        if (window.location.hash !== hash) history.pushState(null, "", hash);
      } catch (_) {}
      focusTarget(el);

      const from = window.scrollY;
      const distance = destination(el) - from;
      if (motion.matches || Math.abs(distance) < 1) {
        jump(destination(el));
        return;
      }
      const duration = Math.min(1100, 380 + Math.abs(distance) * 0.22);
      const start = performance.now();
      function tick(now) {
        const t = clamp((now - start) / duration);
        const to = destination(el);
        jump(from + (to - from) * ServoEasing.easeInOutCubic(t));
        scrollFrame = t < 1 ? requestAnimationFrame(tick) : 0;
      }
      scrollFrame = requestAnimationFrame(tick);
    });
  });

  ["wheel", "touchstart"].forEach((name) => window.addEventListener(name, cancelScroll, { passive: true }));
  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " ", "Escape"].includes(event.key)) cancelScroll();
  });
  window.addEventListener("popstate", cancelScroll);

  function showAll() {
    entries.forEach(finish);
  }

  function applyMotionPreference() {
    if (motion.matches) {
      cancelScroll();
      if (observer) observer.disconnect();
      showAll();
      root.classList.remove("servo-motion");
    } else {
      root.classList.add("servo-motion");
      entries.forEach((entry) => {
        if (entry.state === "pending") {
          entry.el.dataset.servo = "pending";
          render(entry, 0);
          observer.observe(entry.el);
        }
      });
    }
    updateIndicators(true);
  }

  try {
    observer = new IntersectionObserver((records) => {
      const visible = [];
      records.forEach((record) => {
        const entry = entries.get(record.target);
        if (record.isIntersecting && entry && entry.state === "pending" && !record.target.closest("[hidden]")) {
          visible.push(entry);
        }
      });
      // Keep DOM order so staggered delays follow the reading order.
      visible.sort((a, b) => a.el === b.el ? 0 : (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      if (visible.length) revealBatch(visible);
    }, { threshold: 0, rootMargin: "0px 0px -4% 0px" });

    document.body.appendChild(bar);
    document.querySelectorAll(".hero").forEach((hero) => {
      const holder = document.createElement("div");
      holder.className = "servo-dial-holder";
      holder.setAttribute("aria-hidden", "true");
      holder.appendChild(makeDial());
      hero.appendChild(holder);
    });
    root.classList.add("servo-enabled");
    applyMotionPreference();
  } catch (error) {
    if (observer) observer.disconnect();
    showAll();
    root.classList.remove("servo-motion", "servo-enabled");
    return;
  }

  function revealPassed() {
    entries.forEach((entry) => {
      if (entry.state !== "pending" || entry.el.closest("[hidden]")) return;
      const rect = entry.el.getBoundingClientRect();
      if (rect.bottom < 0) finish(entry);
      else if (maxScroll() - window.scrollY <= 1 && window.scrollY > 0 && rect.top < window.innerHeight) reveal(entry, 0);
    });
  }

  window.addEventListener("scroll", () => {
    updateIndicators(false);
    revealPassed();
  }, { passive: true });
  window.addEventListener("resize", () => updateIndicators(false));
  window.addEventListener("load", () => updateIndicators(false));

  document.addEventListener("focusin", (event) => {
    if (navigationFocus) return;
    entries.forEach((entry) => {
      if (entry.state !== "done" && entry.el.contains(event.target)) finish(entry);
    });
  });

  window.addEventListener("beforeprint", () => {
    cancelScroll();
    showAll();
    if (observer) observer.disconnect();
  });

  if (window.MutationObserver) {
    new MutationObserver(() => {
      cancelScroll();
      entries.forEach((entry) => {
        if (entry.state === "running") finish(entry);
        else if (entry.state === "pending") render(entry, 0);
      });
      updateIndicators(true);
    }).observe(root, { attributes: true, attributeFilter: ["dir", "lang"] });
  }

  if (window.ResizeObserver) {
    new ResizeObserver(() => updateIndicators(false)).observe(document.body);
  }

  if (motion.addEventListener) motion.addEventListener("change", applyMotionPreference);
  else if (motion.addListener) motion.addListener(applyMotionPreference);
})();
