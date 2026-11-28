const clamp = (value) => Math.max(0, Math.min(1, value));
const soften = (value) => value * value * (3 - 2 * value);

export function mountPassages() {
  const passages = [...document.querySelectorAll(".section-passage")];
  const entries = [...document.querySelectorAll("[data-scroll-entry]")];
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  const rendered = new WeakMap();
  let previousPosition;
  let previousHeight;

  function render(position) {
    const height = document.documentElement.clientHeight;
    if (!motion.matches || (position === previousPosition && height === previousHeight)) return;
    previousPosition = position;
    previousHeight = height;
    const scrollEnd = document.documentElement.scrollHeight - height;
    const bands = passages.map((element) => element.getBoundingClientRect());
    const blocks = entries.map((element) => element.getBoundingClientRect());

    passages.forEach((element, index) => {
      const band = bands[index];
      if (!band.height) return;
      const start = position + band.top - height * .94;
      const end = Math.min(start + height * .69, scrollEnd);
      const progress = clamp((position - start) / Math.max(1, end - start));
      const state = progress.toFixed(3);
      if (state === rendered.get(element)) return;
      rendered.set(element, state);
      element.style.setProperty("--passage-open", soften(progress).toFixed(3));
      element.style.setProperty("--passage-drift", soften(clamp((progress - .05) / .9)).toFixed(3));
      element.style.setProperty("--passage-light", Math.sin(progress * Math.PI).toFixed(3));
    });

    entries.forEach((element, index) => {
      const start = position + blocks[index].top - height * .96;
      const end = Math.min(start + height * .47, scrollEnd);
      const progress = clamp((position - start) / Math.max(1, end - start));
      const state = soften(progress).toFixed(3);
      if (state === rendered.get(element)) return;
      rendered.set(element, state);
      element.style.setProperty("--section-entry", state);
    });
  }

  function refresh() {
    previousPosition = undefined;
    render(scrollY);
  }

  if (typeof ResizeObserver === "function") {
    const geometry = new ResizeObserver(refresh);
    geometry.observe(document.body);
  }
  motion.addEventListener("change", refresh);
  addEventListener("resize", refresh);
  refresh();
  return render;
}
