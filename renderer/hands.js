// Hands on: stroking the cat, picking it up and putting it down, and right-clicking it for the menu.
// The overlay lets clicks through everywhere except over a cat. While the pointer is over one the overlay gets mouse
// events, so it can tell at once when the pointer leaves; the rest of the time it goes by the cursor position it is sent.
let pointer = null, overCat = null, grip = null; // grip: a cat with the mouse button down on it
const hand = () => (pointer && performance.now() - pointer.at < 100 ? pointer : env.cursor);
const catAt = (x, y) => frontFirst().find((c) => catArt.hit(c, x, y)) || null;

function updateHover() {
  const p = hand(), over = grip ? grip.cat : p.x >= 0 ? catAt(p.x, p.y) : null;
  if (!over !== !overCat) window.catApi.setCatHover(!!over);
  overCat = over;
}
addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (catAt(e.clientX, e.clientY)) window.catApi.showCatMenu();
});

// ---- picking the cat up ----
// Drag the cat and it dangles from the pointer by its scruff. Let go and it drops, or flies a little if it was swung, and
// lands on its feet: on the floor, or on top of a window.
const SCRUFF = { x: 2, y: 25 }, FLING = 700; // from the hand to the cat's feet (cat units), and the hardest throw (px/s)
function track(e) { pointer = { x: e.clientX, y: e.clientY, at: performance.now() }; }
addEventListener('pointerdown', (e) => {
  track(e);
  const over = e.button === 0 && !grip && catAt(e.clientX, e.clientY);
  if (over) grip = { cat: over, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (!grip) return track(e);
  // With no button down it was let go somewhere we couldn't see. (Chromium can make up a single move like that itself.)
  if (!(e.buttons & 1)) { if (grip.loose) { track(e); letGo(); } else grip.loose = true; return; }
  track(e); grip.loose = false;
  if (grip.cat.state !== 'held' && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 5) as(grip.cat, pickUp);
});
addEventListener('pointerup', (e) => { track(e); if (e.button === 0) letGo(); });
addEventListener('pointercancel', () => letGo());

function pickUp() {
  const p = hand(), s = catArt.scale;
  setState('held', Infinity);
  Object.assign(cat, { air: false, onWindow: false, ignoreWin: false, climb: null, vx: 0, vy: 0, swat: 0, swing: 0, sway: 0, fling: { x: 0, y: 0 },
    // It is drawn up into the hand, rather than jumping there.
    lift: { x: cat.x - (p.x + cat.dir * SCRUFF.x * s), y: cat.y - (p.y + SCRUFF.y * s) } });
}
function carryStep(dt) {
  if (!dt) return;
  const p = hand(), s = catArt.scale, was = { x: cat.x, y: cat.y }, up = Math.exp(-dt * 16);
  cat.lift = { x: cat.lift.x * up, y: cat.lift.y * up };
  if (p.x >= 0) { cat.x = p.x + cat.dir * SCRUFF.x * s + cat.lift.x; cat.y = p.y + SCRUFF.y * s + cat.lift.y; }
  keepCatVisible();
  if (cat.inBox && (cat.y + 13 * s < boxRim(cat.inBox) || Math.abs(cat.x - cat.inBox.x) > 19 * s)) cat.inBox = null; // lifted out
  const near = 1 - Math.exp(-dt * 14), v = { x: (cat.x - was.x) / dt, y: (cat.y - was.y) / dt }, last = cat.fling;
  cat.fling = { x: last.x + (v.x - last.x) * near, y: last.y + (v.y - last.y) * near };
  // It swings behind the hand like a pendulum: swing is the angle, and sway how fast that is changing.
  cat.sway += (-90 * cat.swing - 5 * cat.sway - (cat.fling.x - last.x) / dt / s * 0.028) * dt;
  cat.swing = Math.max(-0.42, Math.min(0.42, cat.swing + cat.sway * dt));
}
// In someone's hand the whole of it still has to be on a screen: the nearest place where it is.
function keepInHand() {
  const b = catArt.box(cat), l = cat.x - b.left, r = b.right - cat.x, t = cat.y - b.top, d = b.bottom - cat.y;
  const spots = env.floors.map(screenArea).filter((a) => a.x1 - a.x0 >= l + r && a.bottom - a.top >= t + d)
    .map((a) => ({ x: Math.max(Math.ceil(a.x0 + l), Math.min(Math.floor(a.x1 - r), cat.x)), y: Math.max(Math.ceil(a.top + t), Math.min(Math.floor(a.bottom - d), cat.y)) }));
  const spot = spots.sort((a, b) => Math.hypot(a.x - cat.x, a.y - cat.y) - Math.hypot(b.x - cat.x, b.y - cat.y))[0];
  if (spot) Object.assign(cat, spot);
}
function letGo() {
  const held = grip?.cat;
  grip = null;
  if (held) as(held, () => (cat.state === 'held' ? putDown() : pat()));
}
function putDown() {
  const u = Math.sqrt(catArt.scale / 3), fast = Math.hypot(cat.fling.x, cat.fling.y), k = fast > FLING * u ? FLING * u / fast : fast < 60 ? 0 : 1;
  const { x, y } = cat.fling;
  if (k && Math.abs(x) > 80) cat.dir = x > 0 ? 1 : -1;
  jump(y * k, x * k, Math.random() < 0.35 ? 'lick' : null); // sometimes it has to tidy itself up afterwards
}
// The cat has been moved, so whoever had hold of it hasn't any more.
function dropGrip() { if (grip?.cat === cat) grip = null; }

// ---- stroking ----
// Stroke the cat and it leans into the hand with its eyes shut; keep going and it may roll over for a belly rub. Go on too
// long and its ears go back and its tail lashes, and then you get a gentle swat, or your hand hugged and kicked.
const FUSSABLE = new Set(['box', 'remind', 'sit', 'loaf', 'lick', 'smug', 'stretch', 'sleep', 'walk', 'investigate', 'explore', 'settle']);
const enjoying = (c = cat) => c.state === 'petted' || c.state === 'belly';
function feelHand(dt) {
  const p = hand(), last = cat.hand, s = catArt.scale;
  cat.hand = p.x >= 0 ? { x: p.x, y: p.y } : null;
  cat.petCool = Math.max(0, (cat.petCool || 0) - dt);
  if (!dt) return;
  const b = catArt.box(cat), inBox = p.x >= b.left && p.x < b.right && p.y >= b.top && p.y < b.bottom;
  const touched = !!last && !!cat.hand && !grip && interest() > 0 && (overCat === cat || (enjoying() && inBox));
  const moved = touched ? Math.min(150, Math.hypot(p.x - last.x, p.y - last.y) / s / dt) : 0; // cat units a second
  cat.stroke = (cat.stroke || 0) + (moved - (cat.stroke || 0)) * (1 - Math.exp(-dt * 6)); // evened out: the cursor comes in jerks
  cat.stroked = touched && cat.stroke > 5;
  cat.fuss = Math.max(0, Math.min(1, (cat.fuss || 0) + (cat.stroked ? dt : -dt)));
  if (cat.fuss > 0.45 && !cat.petCool && !cat.air && FUSSABLE.has(cat.state)) {
    const low = cat.state === 'loaf' || cat.state === 'sleep' || cat.state === 'settle';
    setState('petted', Infinity);
    Object.assign(cat, { low, bliss: 0, unstroked: 0, huff: 0, kick: 0, patience: rand(9, 15) });
  }
}
function enjoyFuss(dt) {
  cat.vx = 0;
  if (cat.stroked) { cat.bliss += dt; cat.unstroked = 0; } else cat.unstroked += dt;
  cat.huff = Math.max(0, Math.min(1, (cat.bliss - cat.patience + 1.8) / 1)); // fair warning
  if (cat.unstroked < 1.6) return true;
  cat.blink = 1.4; // "thank you"
  if (cat.bliss > 4) grateful();
  setState(cat.low ? 'loaf' : 'sit', rand(4, 8));
  return false;
}
behaviours.petted = (dt) => {
  if (!enjoyFuss(dt)) return;
  if (cat.bliss > cat.patience) { cat.petCool = rand(6, 10); cat.huff = 0; startBat('cursor', 1); } // that's enough
  else if (!cat.low && !cat.inBox && cat.bliss > 3.5 && cat.bliss < cat.patience - 3 && Math.random() < 0.55 * dt) setState('belly', Infinity);
};
behaviours.belly = (dt) => {
  if (cat.kick > 0) {
    cat.vx = 0; cat.kick -= dt;
    if (cat.kick <= 0) { cat.kick = 0; cat.petCool = rand(6, 10); setState('sit', rand(3, 6)); }
  } else if (enjoyFuss(dt) && cat.bliss > cat.patience) cat.kick = 1.3; // it was a trap
};
// A click, rather than a drag: a pat on the head.
function pat() {
  if (reminder?.who === cat && !reminder.over) { endReminder(true); cat.blink = 1.4; return setState('sit', rand(4, 8)); }
  if (!interest() || cat.air) return;
  if (cat.state === 'sleep') setState('stretch', 2);
  else if (FUSSABLE.has(cat.state) && cat.blink <= 0) cat.blink = 1.4;
}

// How loudly a cat would purr, from 0 to 1: at a fuss, kneading its bed, or settled in your arms.
function contentment(c) {
  if (enjoying(c)) return c.unstroked < 1.2 && !c.kick ? 1 - c.huff : 0;
  if (c.state === 'settle') return c.stateTime > 2 ? 0.45 : 0;
  if (c.state === 'groomed') return 0.5;
  return c.state === 'held' && c.stateTime > 2 && Math.abs(c.sway) < 2 ? 0.45 : 0;
}
