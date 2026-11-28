import { prepareMovie } from "./video.js";

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function ease(progress, from, to) {
  const t = clamp((progress - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export function mountContactFilm(backdrop) {
  const camera = backdrop.querySelector(".contact-film-camera");
  const video = backdrop.querySelector("video");
  if (!video.dataset.src) return;

  const stage = backdrop.closest(".contact-stage");
  const story = stage.closest(".contact-story");
  const team = stage.querySelector(".team");
  const contact = stage.querySelector(".visit");
  const stills = backdrop.querySelectorAll("img");
  const motion = matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 31.5rem)");
  const narrow = matchMedia("(max-width: 47rem)");
  const movie = prepareMovie(video, 24, (ready) => backdrop.classList.toggle("has-movie", ready));
  let origin = 0;
  let range = 1;
  let stageHeight = 0;
  let approach = 0;
  let openingDistance = 1;
  let playbackCurve = 1;
  let previousOffset;

  function mediaPath(element) {
    return (narrow.matches && element.dataset.mobile) || element.dataset.src;
  }

  function render(scrollPosition) {
    if (backdrop.hidden) return;

    const distance = scrollPosition - origin;
    if (!navigator.connection?.saveData && distance > -stageHeight * 1.8 && distance < range + stageHeight) {
      movie.setSource(mediaPath(video));
    }
    const offset = Math.max(-approach, Math.min(range + stageHeight, distance));
    if (offset === previousOffset) return;
    previousOffset = offset;

    const travel = offset + approach;
    const opening = clamp(travel / openingDistance);
    const frame = clamp(travel / (approach + range)) ** playbackCurve;
    const release = clamp((offset - range) / stageHeight);
    // Subtract the stage's normal travel so the film crosses the sticky point at the same speed.
    const viewportTop = approach * (1 - opening) ** 1.28;
    const settle = .04 * ease(opening, .28, .88) * (1 - ease(frame, .35, .95));
    // Let the footage lag behind the stage when it returns to normal scrolling.
    const exitGlide = .18 * release + .09 * (1 - Math.exp(-release * 9));
    const frameY = Math.max(0, viewportTop + Math.min(0, offset)) + stageHeight * (settle + exitGlide);
    const cameraY = -.062 * stageHeight * (1 - ease(opening, .1, .88));
    const cameraPush = ease(frame, .16, .35) * (1 - ease(frame, .43, .87));
    const teamEntry = ease(opening, .12, .54);
    const teamExit = ease(frame, .37, .57);
    const arrival = ease(frame, .65, .84);
    movie.render(frame);

    const properties = {
      "--contact-opening": ease(opening, .12, .97),
      "--contact-frame-y": frameY + "px",
      "--contact-tail-feather": (11 * ease(frame, .75, 1)) + "%",
      "--contact-camera-y": cameraY + "px",
      "--contact-film-impact": ease(frame, .14, .33),
      "--contact-film-ending": ease(frame, .53, .88),
      "--contact-dolly": 1 + .085 * cameraPush,
      "--contact-shade-alpha": 1 - ease(frame, .42, .76),
      "--contact-daylight": (100 * ease(frame, .60, .82)) + "%",
      "--contact-team-alpha": teamEntry * (1 - teamExit),
      "--contact-team-y": (2.1 * (1 - teamEntry) - 1.45 * teamExit) + "rem",
      "--contact-visit-alpha": arrival,
      "--contact-visit-y": (1.7 * (1 - arrival)) + "rem",
    };
    for (const [name, value] of Object.entries(properties)) stage.style.setProperty(name, value);
    team.inert = frame >= .515;
    contact.inert = frame < .78;
  }

  function measure() {
    if (backdrop.hidden) return;

    const inset = Number.parseFloat(getComputedStyle(stage).top) || 0;
    origin = story.getBoundingClientRect().top + scrollY - inset;
    stageHeight = stage.offsetHeight;
    range = Math.max(1, story.offsetHeight - stageHeight);
    approach = stageHeight * .8;
    openingDistance = approach + Math.min(stageHeight * .41, range * .52);
    // The drop is about to touch the water when the stage reaches the header.
    playbackCurve = Math.log(.13) / Math.log(approach / (approach + range));

    // Keep the drop fixed as the framing moves in at impact.
    const [width, height, impactX, impactY] = narrow.matches
      ? [448, 896, .50, .521]
      : [1280, 720, .518, .546];
    const cover = Math.max(camera.offsetWidth / width, camera.offsetHeight / height);
    const x = camera.offsetWidth / 2 + (impactX - .5) * width * cover;
    const y = camera.offsetHeight / 2 + (impactY - .5) * height * cover;
    stage.style.setProperty("--contact-camera-origin", x + "px " + y + "px");
    previousOffset = undefined;
    render(scrollY);
  }

  function disable() {
    backdrop.hidden = true;
    story.classList.remove("has-contact-film");
    stage.removeAttribute("style");
    movie.setSource("");
    team.inert = false;
    contact.inert = false;
  }

  function configure() {
    if (!motion.matches || !CSS.supports("mask-image", "linear-gradient(black, transparent)")) {
      disable();
      return;
    }

    story.classList.add("has-contact-film");
    const stageLimit = Number.parseFloat(getComputedStyle(stage).minBlockSize);
    if (stage.offsetHeight > stageLimit + 2) {
      disable();
      return;
    }

    backdrop.hidden = false;
    for (const still of stills) {
      const source = mediaPath(still);
      if (still.getAttribute("src") === source) continue;
      still.hidden = false;
      still.src = source;
    }
    measure();
  }

  function destination(hash) {
    if (hash === "#" + contact.id) return contact;
    if (hash === "#" + team.id) return team;
    if (hash === "#" + story.id) return story;
    return null;
  }

  function jump(target, focus) {
    measure();
    const offset = target === story ? -approach : target === contact ? range : 0;
    scrollTo({ top: origin + offset, behavior: "instant" });
    render(scrollY);
    if (focus && target !== story) target.focus({ preventScroll: true });
  }

  document.addEventListener("click", (event) => {
    if (backdrop.hidden || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const hash = event.target.closest('a[href^="#"]')?.getAttribute("href");
    const target = destination(hash);
    if (!target) return;

    event.preventDefault();
    if (location.hash !== hash) history.pushState(history.state, "", hash);
    jump(target, true);
  });

  function followHash() {
    const target = destination(location.hash);
    if (!target) return;
    if (backdrop.hidden) target.scrollIntoView({ behavior: "instant" });
    else jump(target, false);
  }

  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    observer.observe(stage);
  }
  addEventListener("resize", configure);
  addEventListener("hashchange", followHash);
  addEventListener("pageshow", measure);
  motion.addEventListener("change", configure);
  narrow.addEventListener("change", configure);
  configure();

  const initialHash = location.hash;
  if (destination(initialHash)) {
    const followInitialHash = () => requestAnimationFrame(() => {
      if (location.hash === initialHash) followHash();
    });
    if (document.readyState === "complete") followInitialHash();
    else addEventListener("load", followInitialHash, { once: true });
  }

  return render;
}

