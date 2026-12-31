/* The last almond: the visitor opens it, by moving across it or, on a phone, by scrolling.
   Uses the pictures of the opening film; without them the closed almond stays as it is. */

const FILM_FRAMES = 54; // printed by source/pack.py
const visit = document.querySelector(".visit");
const canvas = visit.querySelector(".visit-film");
const pen = canvas.getContext("2d");
const size = innerWidth < 900 ? "-small" : "";
const frames = [];
let wanted = 0, shown = 0, byHand = false, running = false;

function draw() {
  shown += (wanted - shown) * .12;
  const position = Math.round(shown * (FILM_FRAMES - 1));
  const nearest = frames.reduce((best, frame, index) => (frame && Math.abs(index - position) < Math.abs(best - position) ? index : best), Infinity);
  if (frames[nearest]) {
    pen.drawImage(frames[nearest], 0, 0, canvas.width, canvas.height);
    canvas.classList.add("ready");
  }
  running = Math.abs(wanted - shown) > .002;
  if (running) requestAnimationFrame(draw);
}
function openTo(share) {
  wanted = Math.min(1, Math.max(0, share));
  if (!running) { running = true; requestAnimationFrame(draw); }
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches && location.protocol !== "file:") {
  new IntersectionObserver(async ([entry], watcher) => {
    if (!entry.isIntersecting) return;
    watcher.disconnect();
    // Every fourth picture first, so the almond can already move while the rest arrive.
    for (const from of [0, 2, 1, 3]) {
      await Promise.all(Array.from({ length: Math.ceil((FILM_FRAMES - from) / 4) }, async (_, step) => {
        const index = from + step * 4, picture = new Image();
        picture.src = `assets/film/${String(index + 1).padStart(2, "0")}${size}.webp?v=1`;
        await picture.decode().then(() => { frames[index] = picture; }, () => {});
      }));
      openTo(wanted);
    }
  }, { rootMargin: "100%" }).observe(visit);

  const towards = document.documentElement.dir === "rtl" ? 1 : -1; // away from the words
  visit.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    byHand = true;
    const across = event.clientX / innerWidth;
    openTo(1.25 - 1.500 * (towards > 0 ? across : 1 - across));
  });
  addEventListener("scroll", () => {
    const { top, height } = visit.getBoundingClientRect();
    if (top > innerHeight) byHand = false;
    if (!byHand) openTo((innerHeight - top) / height * 1.600 - .8);
  }, { passive: true });
}
