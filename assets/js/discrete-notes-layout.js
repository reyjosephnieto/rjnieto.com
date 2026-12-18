/* Reader footer placement and oversized inline expressions. */
(() => {
  "use strict";

  async function initialise() {
    if (!document.body.classList.contains("ds-lecture-notes")) return;
    const main = document.querySelector("#quarto-document-content");
    if (!main) return;

    const navigation = main.querySelector(".ds-chapter-navigation");
    if (navigation) main.appendChild(navigation);

    try { await window.MathJax?.startup?.promise; } catch (_) { /* Keep the text readable if typesetting fails. */ }
    await document.fonts.ready;
    const expressions = [...main.querySelectorAll("p .math.inline")]
      .filter(math => !math.closest(".ds-table"));
    let frame = 0;
    let width = main.getBoundingClientRect().width;

    function update() {
      frame = 0;
      for (const math of main.querySelectorAll(".ds-wide-expression")) {
        math.classList.remove("ds-wide-expression");
      }
      const wide = expressions.filter(math => {
        const width = math.closest("p").clientWidth;
        return [...math.getClientRects()].some(rect => rect.width > width + 1);
      });
      for (const math of wide) math.classList.add("ds-wide-expression");
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    update();
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(entries => {
        const nextWidth = entries[0].contentRect.width;
        if (Math.abs(nextWidth - width) > 0.5) {
          width = nextWidth;
          schedule();
        }
      });
      observer.observe(main);
    } else {
      window.addEventListener("resize", schedule, { passive: true });
    }
  }

  if (document.readyState === "complete") initialise();
  else window.addEventListener("load", initialise, { once: true });
})();
