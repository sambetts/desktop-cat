// Things to play with that need more thought than a ball: a cardboard box to get into.
// Each entry in `behaviours` is what the cat does in that state; cat.js calls it every frame with the time step.

// ---- getting about ----
// Walks up to something on a floor, hopping down or climbing to get there. True once it is standing in the right place.
function arrive(x, y, dt) {
  if (cat.onWindow) { cat.onWindow = false; cat.ignoreWin = true; }
  return travel({ x, y }, Math.max(3, speed() * dt), dt) && !cat.air && cat.vy === 0 && surfaceAt(cat.x, cat.y) === surfaceAt(x, y);
}
// Somewhere on the cat's own screen to put a thing `half` px wide each side, not too far from it but not on top of it.
function spotNearby(half) {
  const f = surfaceAt(cat.x, cat.y), lo = Math.ceil(f.x0 + half), hi = Math.floor(f.x1 - half), away = rand(120, 380) * catArt.scale / 3, side = Math.random() < 0.5 ? -1 : 1;
  const x = [cat.x + side * away, cat.x - side * away].find((v) => v >= lo && v <= hi) ?? Math.max(lo, Math.min(hi, cat.x + side * away));
  return { x: Math.round(x), y: f.y };
}
const canReach = (t) => { const from = surfaceAt(cat.x, cat.y), to = surfaceAt(t.x, t.y); return from === to || !!nextHop(from, to, t.x); };
// After the screens change, things left lying about go back on a floor.
function settleToys() {
  for (const t of toys) if (t.kind === 'box') {
    const f = surfaceAt(t.x, t.y); t.x = Math.round(Math.max(f.x0 + catArt.padding, Math.min(f.x1 - catArt.padding, t.x))); t.y = f.y; t.vy = 0;
  }
}

// ---- the box ----
// It drops out of the sky. The cat gives it a sniff, then gets in, and from then on it is the cat's box: it peers over the
// edge, ducks down, springs out at anything that goes past, and as often as not falls asleep in there.
const boxRim = (b) => b.y - props.BOX.height * catArt.scale;
const boxed = (b) => cats.find((c) => c.inBox === b);
function toggleBox() {
  const b = toyOf('box');
  if (b) { // cleared away, from under the cat if need be
    toys = toys.filter((t) => t !== b);
    for (const c of cats) if (c.inBox === b) as(c, () => { cat.inBox = null; if (cat.state !== 'held') jump(-260 * Math.sqrt(catArt.scale / 3)); });
    return;
  }
  const spot = spotNearby(catArt.padding), f = surfaceAt(spot.x, spot.y);
  toys.push({ kind: 'box', ...spot, y: Math.max((f.top ?? 0) + 24 * catArt.scale, spot.y - 90 * catArt.scale), vy: 0, novel: true, land: 0, rustle: 0 });
}
function boxStep(b, dt) {
  const prev = b.y;
  if (b.vy || b.y !== floorAt(b.x, b.y)) {
    b.vy += G * dt; b.y += b.vy * dt;
    const fl = floorAt(b.x, prev);
    if (b.y >= fl) {
      b.y = fl; if (b.vy > 200) b.land = 0.3; b.vy = b.vy > 260 ? b.vy * -0.22 : 0;
      if (!b.vy && b.novel) for (const c of cats) if (['sit', 'loaf', 'lick', 'smug', 'walk'].includes(c.state)) c.dur = Math.min(c.dur, c.stateTime + rand(0.4, 1.2)); // what was that?
    }
  }
  b.land = Math.max(0, b.land - dt); b.rustle = Math.max(0, b.rustle - dt);
}
const boxFree = (b) => b && !b.vy && !boxed(b) && !cats.some((c) => c !== cat && c.leap?.into === b);
// Fancies getting in: always curious about a new one, and likes a box to sleep in.
function temptedByBox(sleepy = false) {
  const b = toyOf('box');
  if (!boxFree(b) || interest() === 0 || !canReach(b)) return false;
  return Math.random() < (b.novel ? (interest() > 1 ? 0.95 : 0.5) : sleepy ? 0.45 : 0.07 * interest());
}
behaviours.toBox = (dt) => {
  const b = toyOf('box');
  if (!boxFree(b)) return setState('sit', 2);
  cat.daring = true;
  if (arrive(beside(b, 27 * catArt.scale) ?? b.x, b.y, dt)) { cat.vx = 0; cat.dir = b.x >= cat.x ? 1 : -1; b.novel = false; setState('sniff', rand(1.4, 2.6)); cat.leap = { into: b }; }
};
// Has a good sniff at something, and then gets on with whatever it was going to do next.
behaviours.sniff = () => {
  cat.vx = 0;
  if (cat.stateTime < cat.dur) return;
  const b = cat.leap?.into;
  if (!b) return setState('sit', rand(2, 4));
  if (!boxFree(b) || Math.abs(b.x - cat.x) > 40 * catArt.scale) return setState('sit', 2);
  const vy = Math.sqrt(2 * G * (props.BOX.height + 13) * catArt.scale);
  setState('ready', rand(0.5, 1)); cat.leap = { vy, vx: (b.x - cat.x) / (2 * vy / G), into: b };
};
// In or out of a box is decided as the cat's feet pass the rim: that is when its front stops, or starts, hiding them.
function passRim(prevY) {
  const b = cat.inBox || toyOf('box'), s = catArt.scale;
  if (!b) return;
  const rim = boxRim(b);
  if (cat.inBox) { if (cat.y < rim && cat.vy < 0) cat.inBox = null; }
  else if (cat.vy > 0 && prevY <= rim && cat.y > rim && Math.abs(cat.x - b.x) < 12 * s && !b.vy && !boxed(b)) { cat.inBox = b; b.rustle = 0.5; }
}
function hopOut(vy = null) {
  const b = cat.inBox, to = beside(b, 27 * catArt.scale) ?? b.x, up = Math.sqrt(2 * G * (props.BOX.height + 12) * catArt.scale);
  if (Math.abs(to - cat.x) > 1) cat.dir = to >= cat.x ? 1 : -1;
  jump(-up, (to - cat.x) / (2 * up / G)); b.rustle = 0.4;
}
function getComfy() { setState('box', Infinity); Object.assign(cat, { mood: 'peek', moodFor: rand(2, 5), stay: rand(18, 45), duck: 0, vx: 0 }); }
behaviours.box = (dt) => {
  const b = cat.inBox;
  cat.vx = 0;
  if (!b || !toys.includes(b)) { cat.inBox = null; return setState('sit', 2); }
  cat.x = b.x;
  const asleep = cat.mood === 'doze', tired = (isNight() && interest() < 4) || env.idle >= 20;
  cat.stay -= dt; cat.moodFor -= dt;
  cat.duck += ((cat.mood === 'duck' ? 1 : 0) - cat.duck) * (1 - Math.exp(-dt * 9));
  if (interest() > 0 && (toyOf('laser') || toyOf('food'))) return hopOut();
  const prey = !asleep && interest() > 1 && cat.stateTime > 1 && toyOf('yarn');
  if (prey && surfaceAt(prey.x, prey.y) === surfaceAt(b.x, b.y) && Math.abs(prey.x - b.x) < 130 * catArt.scale / 3) { // surprise!
    if (cat.mood !== 'duck') { cat.mood = 'duck'; cat.moodFor = 0.9; } else if (cat.moodFor <= 0) { cat.dir = prey.x >= cat.x ? 1 : -1; b.rustle = 0.5; pounce(prey); }
    return;
  }
  if (cat.moodFor > 0) return;
  if (cat.stay <= 0 && asleep && !tired) return hopOut();
  if (cat.stay <= 0 && !asleep && !tired && Math.random() < 0.6) return hopOut();
  cat.mood = tired || cat.stay <= 0 ? 'doze' : cat.mood === 'peek' && Math.random() < 0.55 ? 'duck' : 'peek';
  cat.moodFor = cat.mood === 'doze' ? rand(25, 60) : rand(2, 6);
  if (cat.mood === 'peek' && Math.random() < 0.4) cat.dir *= -1;
  b.rustle = 0.35;
};
