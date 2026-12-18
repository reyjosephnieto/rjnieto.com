/* Original, decorative research geometry. No dependencies or external assets. */
(() => {
  "use strict";

  function initialise() {
    const body = document.body;
    // The shared include can run on pages with their own Quarto body classes.
    // Mathematical readers retain a static surface and create no canvas.
    const main = document.querySelector("main");
    if (!body || !main || body.classList.contains("ds-lecture-notes") ||
        document.querySelector(".home-research-backdrop")) return;
    const isHomepage = body.classList.contains("home-research-page");
    const canvas = document.createElement("canvas");
    let context;
    try { context = canvas.getContext("2d"); } catch (_) { return; }
    if (!context) return;
    body.classList.add("research-background-page");
    const backdrop = document.createElement("div");
    backdrop.className = "home-research-backdrop";
    backdrop.setAttribute("aria-hidden", "true");
    canvas.className = "home-research-canvas";
    canvas.setAttribute("aria-hidden", "true");
    canvas.tabIndex = -1;
    canvas.dataset.frames = "0";
    canvas.dataset.running = "false";
    canvas.dataset.profile = isHomepage ? "home" : "quiet";
    canvas.dataset.layout = "balanced";
    backdrop.appendChild(canvas);
    body.insertBefore(backdrop, body.firstChild);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const hidden = window.matchMedia("print, (forced-colors: active), (prefers-contrast: more)");
    const portrait = main.querySelector(".profile-photo");
    const turn = Math.PI * 2;
    let width = 0, height = 0, ratio = 1;
    let nodes = [], pairs = [], readingAreas = [], photo, reach, spacing, fieldHeight;
    let clock = 0, frames = 0, animation = 0, resizeJob = 0;
    let lastPaint = null, dirty = true, suspended = false;
    const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    const smooth = f => f * f * (3 - 2 * f);

    // Measure text once after layout. The portrait and margins leave space
    // for brighter communities, even where the columns stack on a phone.
    function measureReadingAreas() {
      const areas = [];
      const add = (rect, fixed = false) => {
        if (!rect || !rect.width || !rect.height) return;
        const offset = fixed ? 0 : window.scrollY;
        areas.push({ left: rect.left, right: rect.right, top: rect.top + offset,
          bottom: rect.bottom + offset, fixed });
      };
      if (isHomepage && portrait) {
        const rect = portrait.getBoundingClientRect();
        photo = { x: rect.left + rect.width / 2, y: rect.top + window.scrollY + rect.height / 2,
          r: rect.width / 2 };
        const title = document.querySelector("main h1");
        if (title) {
          const range = document.createRange();
          range.selectNodeContents(title);
          for (const rect of range.getClientRects()) add(rect);
        }
        for (const block of main.querySelectorAll(".home-intro-role, .home-intro-copy, :scope > p")) {
          add(block.getBoundingClientRect());
        }
      } else {
        add(main.getBoundingClientRect());
        add(document.querySelector("#quarto-margin-sidebar")?.getBoundingClientRect(), true);
      }
      readingAreas = areas;
    }

    function exposure(point, scroll) {
      const fade = clamp((width - 820) * .2, 40, 80);
      let distance = Infinity;
      for (const rect of readingAreas) {
        const y = point.y + (rect.fixed ? 0 : scroll);
        const dx = Math.max(0, rect.left - point.x, point.x - rect.right);
        const dy = Math.max(0, rect.top - y, y - rect.bottom);
        distance = Math.min(distance, dx * dx + dy * dy);
      }
      return smooth(clamp((Math.sqrt(distance) - point.r - 5) / fade, 0, 1));
    }

    function makeGeometry() {
      const stacked = window.matchMedia("(max-width: 768px)").matches;
      fieldHeight = height;
      let seed = 12951;
      function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      }
      spacing = clamp(Math.min(width * .185, height * .16), 63, 117);
      reach = spacing * 1.65;
      const scale = clamp(width / 1150, .68, 1.12);
      nodes = [];
      function vertex(x, y, r, colour) {
        const radius = r * scale;
        if (nodes.some(n => Math.hypot(n.cx - x, n.cy - y) < n.r + radius + spacing * .22)) return;
        const amplitude = spacing * (.14 + .17 * random()) * (r >= 12 ? .65 : 1);
        nodes.push({ cx: x, cy: y, r: radius, colour, amplitude,
          phase: turn * random(), speed: .18 + .23 * random() });
      }

      // Anchor a handful of prominent vertices first, then grow clusters of
      // different sizes and leave some gaps between them.
      const ice = "#c4e3ee", teal = "#60c7ca", gold = "#ebca8e", blue = "#83b4d4";
      const hubs = stacked ?
        [[.17,.18],[.78,.25],[.55,.40],[.15,.69],[.85,.80],[.37,.94]] :
        [[.084,.25],[.16,.48],[.055,.78],[.282,.907],[.48,.68],[.63,.87],
          [.847,.79],[.94,.515],[.866,.20],[.67,.117],[.46,.365],[.284,.15]];
      if (photo) {
        const top = photo.y - photo.r;
        if (stacked) {
          const gap = photo.x - photo.r;
          vertex(.42 * gap, top + 64, 17, ice);
          vertex(width - .55 * gap, top + 133, 19, teal);
          vertex(.64 * gap, top + 148, 10, gold);
          vertex(width - .3 * gap, top + 42, 9, ice);
        } else {
          vertex(photo.x + photo.r - 33, photo.y + photo.r + 70, 13, teal);
        }
      }
      hubs.forEach(([x, y], i) => vertex(width * x, height * y, 11 + random() * 6,
        [teal, ice, gold, blue, ice][i % 5]));
      for (const hub of nodes.slice()) {
        const n = 5 + Math.floor(random() * 6);
        for (let i = 0; i < n; i++) {
          const angle = (i + random()) * turn / n;
          const distance = spacing * (.44 + .82 * random());
          const x = hub.cx + distance * Math.cos(angle);
          const y = hub.cy + distance * Math.sin(angle);
          if (x < 2 || y < 0 || x > width - 2 || y > height) continue;
          vertex(x, y, 2 + 10 * random() ** 2, random() < .46 ? hub.colour : ice);
        }
      }
      const count = clamp(Math.round(width * height / (spacing * spacing) * 1.2), 38, 160);
      for (let i = 0; nodes.length < count && i < count * 5; i++) {
        vertex(random() * width, random() * height, 2 + random() ** 2 * 9,
          random() < .5 ? blue : ice);
      }
      if (isHomepage && stacked) {
        vertex(width - 26, 96, 12, teal);
        vertex(width - 75, 153, 6, gold);
        vertex(width - 14, 161, 5, ice);
      }
      // Only nearby vertices can meet, even at the limits of their orbits.
      pairs = [];
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          if (Math.hypot(a.cx - b.cx, a.cy - b.cy) < reach + spacing) pairs.push([a, b]);
        }
      }
      canvas.dataset.nodes = String(nodes.length);
    }

    function link(a, b, opacity) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= a.r + b.r) return;
      context.globalAlpha = opacity;
      context.beginPath();
      context.moveTo(a.x + dx * a.r / d, a.y + dy * a.r / d);
      context.lineTo(b.x - dx * b.r / d, b.y - dy * b.r / d);
      context.stroke();
    }

    function paint() {
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const scroll = window.scrollY;
      for (const p of nodes) {
        const t = p.speed * clock + p.phase;
        p.x = p.cx + p.amplitude * Math.cos(t);
        p.y = p.cy + p.amplitude * Math.sin(t * .77 + p.phase);
      }

      // Keep adjacent discs distinct without abruptly changing their paths.
      for (const [a, b] of pairs) {
        const dx = a.x - b.x, dy = a.y - b.y;
        const gap = a.r + b.r + 4, d2 = dx * dx + dy * dy;
        if (d2 >= gap * gap || !d2) continue;
        const push = (gap / Math.sqrt(d2) - 1) / 2;
        a.x += push * dx; a.y += push * dy;
        b.x -= push * dx; b.y -= push * dy;
      }

      context.lineWidth = .95;
      context.strokeStyle = "#abd6e6";
      const hub = photo && { x: photo.x, y: photo.y - scroll, r: photo.r };
      for (const p of nodes) {
        p.light = exposure(p, scroll);
        if (hub) {
          const gap = Math.hypot(p.x - hub.x, p.y - hub.y) - hub.r - p.r;
          p.light *= smooth(clamp((gap - 3) / 20, 0, 1));
          if (gap < spacing) link(p, hub, p.light * .4 * smooth(1 - Math.max(0, gap) / spacing));
        }
      }
      // Proximity links fade continuously as neighbours drift apart.
      for (const [a, b] of pairs) {
        const d2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
        if (d2 >= reach * reach) continue;
        const fade = smooth(1 - d2 / (reach * reach));
        link(a, b, (.078 + .37 * Math.min(a.light, b.light)) * fade);
      }
      for (const p of nodes) {
        context.globalAlpha = .095 + p.light * .80;
        context.fillStyle = p.colour;
        context.beginPath();
        context.arc(p.x, p.y, p.r, 0, turn);
        context.fill();
      }
      context.globalAlpha = 1;
      frames += 1; canvas.dataset.frames = String(frames);
      dirty = false; body.classList.add("home-research-ready");
    }

    function stop() {
      if (animation) window.cancelAnimationFrame(animation);
      animation = 0; lastPaint = null; canvas.dataset.running = "false";
      canvas.dataset.mode = motion.matches ? "reduced" : "animated";
    }

    function tick(timestamp) {
      animation = 0;
      if (document.hidden || hidden.matches || motion.matches || suspended) { stop(); return; }
      const interval = 1000 / (width < 700 ? 18 : 24);
      if (lastPaint === null) lastPaint = timestamp;
      if (dirty || timestamp - lastPaint >= interval - .5) {
        clock += (isHomepage ? 1 : .65) * Math.min(timestamp - lastPaint, 100) / 1000;
        lastPaint = timestamp; paint();
      }
      animation = window.requestAnimationFrame(tick);
    }

    function reconcile() {
      canvas.dataset.mode = motion.matches ? "reduced" : "animated";
      if (document.hidden || hidden.matches || suspended) { stop(); return; }
      if (dirty) paint();
      if (motion.matches) { stop(); return; }
      if (!animation) {
        lastPaint = null; canvas.dataset.running = "true";
        animation = window.requestAnimationFrame(tick);
      }
    }

    function measure() {
      resizeJob = 0;
      const nextWidth = Math.max(1, Math.round(document.documentElement.clientWidth || window.innerWidth));
      const nextHeight = Math.max(1, Math.round(window.innerHeight || document.documentElement.clientHeight));
      const nextRatio = Math.min(window.devicePixelRatio || 1, 1.6,
        Math.sqrt(3000000 / (nextWidth * nextHeight)));
      const widthChanged = nextWidth !== width;
      const resized = widthChanged || nextHeight !== height || Math.abs(nextRatio - ratio) > .001;
      if (resized) {
        width = nextWidth; height = nextHeight; ratio = nextRatio;
        canvas.width = Math.max(1, Math.floor(width * ratio));
        canvas.height = Math.max(1, Math.floor(height * ratio));
        backdrop.style.setProperty("--home-research-height", height + "px");
      }
      const oldPhoto = photo;
      measureReadingAreas();
      // Keep the same clusters while a phone's browser controls slide away.
      if (widthChanged || Math.abs(fieldHeight - height) > fieldHeight * .2 ||
          photo?.y !== oldPhoto?.y || photo?.x !== oldPhoto?.x) makeGeometry();
      dirty = true;
      reconcile();
    }

    function scheduleMeasure() {
      if (!resizeJob) resizeJob = window.requestAnimationFrame(measure);
    }

    measure();
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("orientationchange", scheduleMeasure, { passive: true });
    document.addEventListener("visibilitychange", reconcile);
    window.addEventListener("scroll", () => {
      if (isHomepage) {
        dirty = true;
        if (motion.matches) reconcile();
      }
    }, { passive: true });
    window.addEventListener("pagehide", () => { suspended = true; stop(); });
    window.addEventListener("pageshow", () => { suspended = false; scheduleMeasure(); });
    for (const query of [motion, hidden]) {
      if (query.addEventListener) query.addEventListener("change", reconcile);
      else query.addListener(reconcile);
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", scheduleMeasure, { passive: true });
    }
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(scheduleMeasure);
      observer.observe(document.documentElement);
      observer.observe(main);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleMeasure);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  } else initialise();
})();
