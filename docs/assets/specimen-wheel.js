const wheel = document.querySelector(".specimen-wheel");
const slides = [...wheel.children];
const control = document.querySelector("#wheel-motion");
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
let playing = !motion.matches;
let visible = true;
let previous = null;
let frame = 0;
let angle = 0;


function draw() {
  slides.forEach((slide, i) => {
    const phase = angle + i * 2 * Math.PI / slides.length;
    const side = Math.sin(phase);
    // Composite each mount as one surface so intersecting image edges never splice.
    slide.style.setProperty("--depth", Math.round((Math.cos(phase) + 1) * 10000));
    slide.style.setProperty("--x", side * .375);
    slide.style.setProperty("--z", Math.cos(phase) * .375);
    slide.style.setProperty("--yaw", `${side * 61}deg`);
  });
}
function tick(now) {
  if (previous !== null) angle += Math.min(now - previous, 80) * 2 * Math.PI / 90000;
  previous = now;
  draw();
  frame = requestAnimationFrame(tick);
}
function update() {
  cancelAnimationFrame(frame);
  previous = null;
  control.textContent = playing ? "Pause rotation" : "Play rotation";
  control.dataset.playing = String(playing);
  if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
}
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(wheel);
motion.addEventListener("change", () => { playing = !motion.matches; update(); });
document.addEventListener("visibilitychange", update);
control.addEventListener("click", () => { playing = !playing; update(); });
control.hidden = false;
update();
