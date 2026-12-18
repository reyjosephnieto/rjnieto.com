/* Original, decorative research geometry. No dependencies or external assets. */
(() => {
  "use strict";

  function initialise() {
    const body = document.body;
    // The shared include can run on pages with their own Quarto body classes.
    // Mathematical readers retain a static surface and create no canvas.
    if (!body || body.classList.contains("ds-lecture-notes") ||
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
    const turn = Math.PI * 2;
    let width = 0, height = 0, ratio = 1, mobile = false;
    let nodes, links, routes;
    let clock = 0, frames = 0, animation = 0, resizeJob = 0;
    let lastPaint = null, dirty = true, suspended = false;

    // A half-twist joins each side of the strip to the opposite side after
    // one circuit. The same curve positions the mesh and its travelling lights.
    function band(t, v) {
      const x = Math.cos(t), y = Math.sin(t);
      const twist = t / 2 + 1.12 + .31 * Math.sin(clock * .085);
      const radial = v * Math.cos(twist), depth = v * Math.sin(twist);
      const wave = Math.sin(3 * t + .16 + .32 * Math.sin(clock * .06));
      return {
        x: width * (.5 + (.40 + .079 * radial) * x + .012 * wave),
        y: height * (.529 + (.265 + .086 * radial) * y - .135 * x +
          .061 * wave + .128 * depth)
      };
    }

    // Choose the neighbours once so the connections stay stable as the strip moves.
    function makeGeometry() {
      const count = mobile ? 45 : Math.min(100, Math.max(80, Math.round(width / 14) + 18));
      const across = mobile ? 2 : 3;
      const around = mobile ? 12 : Math.floor((count - 31) / across);
      const paths = mobile ? 2 : 3, steps = mobile ? 4 : 5;
      nodes = []; links = []; routes = [];
      for (let i = 0; i < around; i++) {
        const next = j => i + 1 === around ? across - 1 - j : (i + 1) * across + j;
        for (let j = 0; j < across; j++) {
          const index = nodes.length;
          const t = turn * (i + .08 * Math.sin(i * 2.4)) / around;
          const v = 2 * j / (across - 1) - 1;
          nodes.push({ position: () => band(t, v), radius: v === 0 ? 1.75 : 2.75 });
          if (j + 1 < across) {
            links.push([index, index + 1]);
            if ((i + j) % 3 !== 0) links.push([index, next(j + 1)]);
          }
        }
      }

      // The lights follow each path across the centre in both directions.
      for (let i = 0; i < paths; i++) {
        const lane = 2 * i / (paths - 1) - 1;
        const start = Math.round(around * (.5 - lane * .105)) * across;
        const end = (Math.round(around * (.09 * lane + 1)) % around) * across + across - 1;
        const route = (f, points) => {
          const a = points[start], b = points[end];
          const bend = Math.sin(f * turn + lane * .8 + .22 * Math.sin(clock * .08));
          return {
            x: a.x + f * (b.x - a.x),
            y: a.y + f * (b.y - a.y) + height * .095 * bend * Math.sin(f * Math.PI)
          };
        };
        routes.push(route);
        for (let k = 1; k <= steps; k++) {
          const f = (k + .26 * Math.sin(i * 4 + k * 2)) / (steps + 1);
          nodes.push({ position: points => route(f, points), radius: 1.8 });
        }
      }

      // A few outlying vertices break up the regularity of the mesh.
      const satellites = count - nodes.length;
      for (let i = 0; i < satellites; i++) {
        const t = turn * (i + .47) / satellites;
        const radius = .445 + .035 * Math.sin(7 * t);
        const next = Math.floor(around * t / turn);
        const index = nodes.length;
        nodes.push({
          position: () => ({
            x: width * (.5 + radius * Math.cos(t + .018 * Math.sin(clock * .09 + i))),
            y: height * (.52 + .404 * Math.sin(t - .28) + .032 * Math.cos(5 * t + clock * .06))
          }),
          radius: 1.4 + .65 * Math.cos(4 * t)
        });
        links.push([index, next * across], [index, ((next + 1) % around) * across + across - 1]);
      }
      canvas.dataset.nodes = String(nodes.length);
      canvas.dataset.bridgePaths = String(paths);
      canvas.dataset.bridgeNodes = String(paths * steps);
    }

    function stroke(curve, steps, colour, weight) {
      context.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = curve(i / steps);
        if (i === 0) context.moveTo(p.x, p.y);
        else context.lineTo(p.x, p.y);
      }
      context.lineWidth = weight;
      context.strokeStyle = colour;
      context.stroke();
    }

    function dot(point, radius, colour, opacity) {
      context.beginPath();
      context.arc(point.x, point.y, radius * (mobile ? .78 : 1), 0, turn);
      context.fillStyle = colour;
      context.globalAlpha = opacity;
      context.fill();
      context.globalAlpha = 1;
    }

    function paint() {
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const points = [];
      for (const node of nodes) points.push(node.position(points));
      context.beginPath();
      for (const [a, b] of links) {
        context.moveTo(points[a].x, points[a].y);
        context.lineTo(points[b].x, points[b].y);
      }
      context.lineWidth = .8;
      context.strokeStyle = "rgba(119,180,204,.36)";
      context.stroke();

      const strands = mobile ? [-1, 0, 1] : [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1];
      for (const v of strands) {
        const outer = Math.abs(v) === 1;
        stroke(f => band(turn * f, v), 144,
          outer ? "rgba(111,191,198,.48)" : "rgba(117,180,208,.21)", outer ? 1.05 : .8);
      }
      routes.forEach((path, i) => {
        const route = f => path(f, points);
        stroke(route, 60, "rgba(113,178,198,.28)", .9);
        for (const direction of [-1, 1]) {
          const f = (clock * .018 + .14 + i * .32 + direction * .09) % 1;
          dot(route(direction > 0 ? f : 1 - f), 1.8, "#e9ce97", .8 * Math.sin(f * Math.PI));
        }
      });

      points.forEach((point, i) => {
        if (i % 13 === 2) {
          context.beginPath();
          context.arc(point.x, point.y, mobile ? 4 : 6, 0, turn);
          context.lineWidth = .8;
          context.strokeStyle = "rgba(144,208,217,.52)";
          context.stroke();
        }
        dot(point, nodes[i].radius, i % 4 ? "#9fcfe0" : "#67bdb7", .72);
      });
      // Two circuits follow the single continuous boundary of the Möbius band.
      const lights = mobile ? 4 : 8;
      for (let i = 0; i < lights; i++) {
        const t = turn * 2 * (i + .32) / lights + clock * .032;
        dot(band(t, 1), 2.2, "#f4d491", .82);
      }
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
      const interval = 1000 / (mobile ? 18 : 24);
      if (lastPaint === null) lastPaint = timestamp;
      else if (timestamp - lastPaint >= interval - .5) {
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
      if (nextWidth !== width || nextHeight !== height || Math.abs(nextRatio - ratio) > .001) {
        width = nextWidth; height = nextHeight; ratio = nextRatio; mobile = width < 700;
        canvas.width = Math.max(1, Math.floor(width * ratio));
        canvas.height = Math.max(1, Math.floor(height * ratio));
        backdrop.style.setProperty("--home-research-height", height + "px");
        makeGeometry();
        dirty = true;
      }
      reconcile();
    }

    function scheduleMeasure() {
      if (!resizeJob) resizeJob = window.requestAnimationFrame(measure);
    }

    measure();
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("orientationchange", scheduleMeasure, { passive: true });
    document.addEventListener("visibilitychange", reconcile);
    window.addEventListener("pagehide", () => { suspended = true; stop(); });
    window.addEventListener("pageshow", () => { suspended = false; scheduleMeasure(); });
    for (const query of [motion, hidden]) {
      if (query.addEventListener) query.addEventListener("change", reconcile);
      else query.addListener(reconcile);
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", scheduleMeasure, { passive: true });
    }
    if (window.ResizeObserver) new ResizeObserver(scheduleMeasure).observe(document.documentElement);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleMeasure);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialise, { once: true });
  } else initialise();
})();
