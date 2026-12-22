// Keeping you company: reminding you to take a break, if you've asked it to, and bringing you presents.

// ---- breaks ----
// Time at the computer is added up by the clock, so it still counts while the overlay is too busy to draw. Three minutes
// without touching anything (or with the computer asleep) is a break. When one is due the cat comes and sits facing you on
// whichever screen the cursor is, and shows you how a good stretch is done until you take the hint.
const BREAK = 180, SNOOZE = 600, NAG = 60; // seconds that make a break, before asking again, and of asking each time
let working = 0, clocked = Date.now(), reminder = null;
const HINTS = ['Time for a stretch?', 'Fancy a little break?', 'Stretch your legs?'];
function clockIn() {
  const now = Date.now(), gap = (now - clocked) / 1000; clocked = now;
  if (!settings.breakMinutes || env.idle >= BREAK || gap >= BREAK || gap < 0) working = 0; else working += gap;
}
const busy = (c) => c.air || c.vy !== 0 || ['held', 'petted', 'belly', 'climb', 'eat', 'ready', 'jump', 'nosed'].includes(c.state);
const nearest = (all, to) => all.reduce((a, b) => (Math.hypot(b.x - to.x, b.y - to.y) < Math.hypot(a.x - to.x, a.y - to.y) ? b : a));
function endReminder(rested) {
  if (!reminder) return;
  working = rested ? 0 : Math.max(0, settings.breakMinutes * 60 - SNOOZE);
  reminder.over = true; reminder.who.toYou = 0; // its bubble fades away
}
function remindYou(dt) {
  clockIn();
  const r = reminder;
  if (r) {
    r.shown = Math.max(0, Math.min(1, r.shown + (['remind', 'stretch'].includes(r.who.state) && !r.over ? dt : -dt) / 0.25));
    if (r.over) { if (!r.shown) reminder = null; return; }
    if (r.shown) r.left -= dt;
    if (!settings.breakMinutes || env.idle >= 45) endReminder(true);
    else if (!['toYou', 'remind', 'stretch', 'climb'].includes(r.who.state) && !r.who.air) endReminder(['held', 'petted', 'belly'].includes(r.who.state)); // "yes, all right"
    else if (r.left <= 0) { endReminder(false); if (['remind', 'stretch'].includes(r.who.state)) as(r.who, () => setState('sit', rand(2, 4))); }
    return;
  }
  if (!settings.breakMinutes || working < settings.breakMinutes * 60 || env.idle > 20) return;
  const who = nearest(cats, env.cursor.x >= 0 ? env.cursor : cats[0]);
  if (busy(who)) return;
  as(who, () => {
    if (cat.inBox) return hopOut();
    reminder = { who, text: HINTS[Math.floor(Math.random() * HINTS.length)], left: NAG, shown: 0 };
    setState('toYou', 40);
  });
}
// Where the cat stands to be near you: on the floor under the cursor, a little to one side.
function besideYou() {
  const c = env.cursor.x >= 0 ? env.cursor : cat, f = surfaceAt(c.x, c.y), side = cat.x < c.x ? -1 : 1;
  return { x: standOn(f, c.x + side * 45 * catArt.scale / 3), y: f.y };
}
behaviours.toYou = (dt) => {
  const w = winTop(), c = env.cursor;
  // On top of the window you're working in it's in the best seat already.
  if (cat.onWindow && w && surfaceAt(cat.x, cat.y) === surfaceAt(c.x, c.y)) { cat.vx = 0; return setState('remind', Infinity); }
  const goal = cat.goal = cat.stateTime < 0.1 || !cat.goal || surfaceAt(cat.goal.x, cat.goal.y) !== surfaceAt(c.x, c.y) ? besideYou() : cat.goal;
  cat.daring = true;
  if (!canReach(goal) || arrive(goal.x, goal.y, dt)) { cat.vx = 0; if (!cat.air) setState('remind', Infinity); }
};
behaviours.remind = (dt) => {
  cat.vx = 0; cat.toYou = 1;
  if (cat.stateTime > 5) { cat.toYou = 0; setState('stretch', 2.4); }
};

// ---- presents ----
// Now and then the cat finds a toy mouse, carries it to you by the scruff, drops it by the cursor and looks pleased with
// itself. It is more likely to if you've just made a fuss of it.
let giftIn = rand(1200, 3600); // seconds until it next thinks of it
const grateful = () => { giftIn = Math.min(giftIn, rand(40, 120)); };
function giftTime(dt) {
  if (interest() > 1 && env.idle < 60 && !isNight()) giftIn -= dt;
  for (const c of cats) if (c.gift) c.gift.age += dt;
  for (const c of cats) if (c.gift && !['find', 'bring', 'give'].includes(c.state) && c.climb?.then !== 'bring') as(c, () => dropGift());
}
const bringing = () => giftIn <= 0 && env.cursor.x >= 0 && !toyOf('mouse') && !cats.some((c) => c.gift) && !cat.onWindow && canReach(besideYou());
function dropGift() {
  const m = catArt.nose(cat), s = catArt.scale;
  toys.push({ kind: 'mouse', look: cat.gift.look, x: m.x, y: Math.min(floorAt(cat.x, cat.y), m.y + 4 * s), dir: cat.dir, vx: 0, vy: 0, life: 45 });
  cat.gift = null;
}
function mouseStep(m, dt) {
  const prev = m.y, half = 8 * catArt.scale;
  m.life -= dt; if (m.life <= 0) m.dead = true;
  m.vy += G * dt; m.y += m.vy * dt;
  const f = surfaceAt(m.x, prev);
  if (m.y >= f.y) { m.y = f.y; m.vy = m.vy > 160 ? m.vy * -0.3 : 0; }
  m.x = Math.max(f.x0 + half, Math.min(f.x1 - half, m.x));
}
behaviours.find = () => { // what's this down here?
  cat.vx = 0;
  if (cat.stateTime > 1.2 && !cat.gift) cat.gift = { look: Math.floor(rand(0, props.MICE.length)), age: 0 };
  if (cat.stateTime > 1.9) { giftIn = rand(1500, 4500); setState('bring', 40); }
};
behaviours.bring = (dt) => {
  if (!cat.gift) return setState('sit', 2);
  const goal = cat.goal && cat.stateTime > 0.1 && env.cursor.x >= 0 && surfaceAt(cat.goal.x, cat.goal.y) === surfaceAt(env.cursor.x, env.cursor.y) && Math.abs(cat.goal.x - env.cursor.x) < 260 * catArt.scale / 3 ? cat.goal : besideYou();
  cat.goal = goal; cat.daring = true;
  if (!canReach(goal) || arrive(goal.x, goal.y, dt)) { if (env.cursor.x >= 0) cat.dir = env.cursor.x >= cat.x ? 1 : -1; if (!cat.air) setState('give', 1.1); }
};
behaviours.give = () => {
  cat.vx = 0;
  if (cat.gift && cat.stateTime > 0.45) dropGift();
  if (cat.stateTime > 1) { setState('smug', rand(4, 6)); cat.toYou = 0.55; }
};
