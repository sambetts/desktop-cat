// Things to play with that need more thought than a ball: a cardboard box to get into, and a butterfly to chase.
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
  for (const t of toys) if (t.kind === 'box' || t.kind === 'mouse') {
    const f = surfaceAt(t.x, t.y); t.x = Math.round(Math.max(f.x0 + catArt.padding, Math.min(f.x1 - catArt.padding, t.x))); t.y = f.y; t.vy = 0;
  } else if (t.kind === 'butterfly') { t.rest = 0; t.goal = null; }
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

// ---- the butterfly ----
// Let out from the menu, and now and then it finds its own way in. It flits from place to place on any screen it can get to
// without crossing a gap, rests on floors and on top of the active window, and after a couple of minutes flutters off.
// Cats stalk it and leap at it, and hardly ever get near. A cat that sits still for long enough may find it on its nose.
const WING = 6; // half its size, in cat units
const flying = () => toys.find((t) => t.kind === 'butterfly' && !t.leaving);
const inTheOpen = (x, y, areas = env.floors.map(screenArea)) => { const m = WING * catArt.scale; return covered({ left: x - m, right: x + m, top: y - m, bottom: y + m }, areas); };
function releaseButterfly() {
  if (toyOf('butterfly')) return;
  const c = env.cursor.x >= 0 ? env.cursor : cat, f = surfaceAt(c.x, c.y), m = WING * catArt.scale, top = (f.top ?? 0) + m;
  toys.push({ kind: 'butterfly', x: rand(f.x0 + m, f.x1 - m), y: rand(top, Math.max(top, f.y - (f.y - top) * 0.6)), vx: 0, vy: 0, look: Math.floor(rand(0, props.WINGS.length)), life: rand(80, 130), age: 0, rest: 0, scare: 0, goal: null });
}
// Somewhere it can fly to in a straight line with a screen behind it all the way.
function nextPerch(b) {
  const u = catArt.scale / 3, m = WING * catArt.scale, here = surfaceAt(b.x, b.y), w = winTop(), areas = env.floors.map(screenArea);
  const within = (f, x, y, perch) => ({ x: Math.max(f.x0 + m, Math.min(f.x1 - m, x)), y: Math.max((f.top ?? 0) + m, Math.min(f.y - m, y)), perch });
  for (let tries = 0; tries < 10; tries++) {
    const f = Math.random() < 0.3 ? env.floors[Math.floor(Math.random() * env.floors.length)] : here, x = f === here ? b.x + rand(-420, 420) * u : rand(f.x0, f.x1), r = Math.random();
    const sitter = r < 0.22 && cats.find((c) => ['sit', 'loaf', 'sleep', 'smug'].includes(c.state) && !c.inBox && !c.air && c.stateTime > 1.5 && Math.abs(c.x - b.x) < 700 * u);
    const goal = sitter ? { ...catArt.nose(sitter), nose: sitter } : w && r < 0.5 ? within(surfaceAt(b.x, w.y - 1), rand(w.x + m, w.x + w.width - m), w.y - m * 0.55, 'window')
      : r < 0.72 ? { ...within(f, x, f.y, 'floor'), y: f.y - m * 0.55 } : within(f, x, f.y - rand(50, 330) * u, null);
    const far = Math.hypot(goal.x - b.x, goal.y - b.y), steps = Math.ceil(far / 12);
    if (goal.perch === 'window' && !(goal.x > w.x && goal.x < w.x + w.width && surfaceAt(goal.x, w.y - 1).y > w.y)) continue;
    if (far > 30 * u && Array.from({ length: steps }, (_, i) => (i + 0.5) / steps).every((k) => inTheOpen(b.x + (goal.x - b.x) * k, b.y - m * 0.45 + (goal.y - b.y) * k, areas))) return goal;
  }
  return within(here, b.x + rand(-300, 300) * u, here.y - rand(60, 300) * u, null); // a screen has no gaps in it
}
function startle(b, from) { b.scare = 0.9; b.rest = 0; b.goal = null; b.vy = -rand(260, 380) * catArt.scale / 3; b.vx = (b.x >= from.x ? 1 : -1) * rand(120, 260) * catArt.scale / 3; }
function butterflyStep(b, dt) {
  const u = catArt.scale / 3, w = winTop(), m = WING * catArt.scale;
  b.age += dt; b.life -= dt; b.scare = Math.max(0, b.scare - dt);
  if (b.life <= 0 && !b.leaving && !(b.rest > 0)) { b.leaving = 1.6; b.goal = null; }
  if (b.leaving) { b.leaving -= dt; if (b.leaving <= 0) b.dead = true; }
  const host = b.goal?.nose;
  if (b.rest > 0) { // sitting still, unless what it is sitting on goes away
    b.rest -= dt; b.vx = b.vy = 0;
    if (host) { if (host.state !== 'nosed') return startle(b, host); Object.assign(b, catArt.nose(host)); b.rest = Math.max(b.rest, dt); return; }
    if (b.goal?.perch === 'window' && !(w && Math.abs(w.y - m * 0.55 - b.y) < 2 && b.x > w.x && b.x < w.x + w.width)) b.rest = 0;
    if (b.rest <= 0) b.goal = null;
    return;
  }
  if (host) { if (['sit', 'loaf', 'sleep', 'smug'].includes(host.state)) Object.assign(b.goal, catArt.nose(host)); else b.goal = null; }
  if (!b.goal && !b.scare && !b.leaving) b.goal = nextPerch(b);
  const g = b.leaving ? { x: b.x + 40 * u, y: b.y - 200 * u } : b.goal, wobble = reducedMotion.matches ? 0 : 1;
  if (g) {
    const dx = g.x - b.x, dy = g.y - b.y, far = Math.hypot(dx, dy) || 1, pace = Math.min(115, 26 + far / u * 1.4) * u, flit = Math.min(1, far / (70 * u)) * wobble;
    const vx = dx / far * pace + Math.sin(b.age * 2.3) * 46 * u * flit, vy = dy / far * pace + (Math.sin(b.age * 5.1) * 58 + Math.sin(b.age * 1.7) * 34) * u * flit, near = 1 - Math.exp(-dt * 5);
    b.vx += (vx - b.vx) * near; b.vy += (vy - b.vy) * near;
    if (far < 5 * u && !b.leaving) {
      if (g.nose) as(g.nose, () => setState('nosed', rand(3.6, 5.5)));
      if (g.nose || g.perch) { b.x = g.x; b.y = g.y; b.rest = rand(3, 8); return; }
      b.goal = null;
    }
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (g?.nose) return;
  const crossing = g && surfaceAt(g.x, g.y) !== surfaceAt(b.x, b.y); // on its way past a taskbar to another screen
  if (!inTheOpen(b.x, crossing ? b.y : Math.min(b.y, floorAt(b.x, b.y) - m))) { // never off the edge of the screens
    const spots = env.floors.map((f) => ({ x: Math.max(f.x0 + m, Math.min(f.x1 - m, b.x)), y: Math.max((f.top ?? 0) + m, Math.min(f.y - m * 0.55, b.y)) }));
    const spot = spots.sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];
    if (spot.x !== b.x) b.vx *= -0.6; if (spot.y !== b.y) b.vy *= -0.6;
    Object.assign(b, spot);
  } else if (!crossing) b.y = Math.min(b.y, floorAt(b.x, b.y) - m * 0.55);
}
// Something flits in by itself every so often, when there's someone about and a cat who would care.
function visitors(dt) {
  if (interest() > 1 && env.idle < 60 && !isNight() && !reducedMotion.matches && !toys.length && Math.random() < dt / 2400) releaseButterfly();
}
const temptedByButterfly = () => !!flying() && Math.random() < [0, 0.12, 0.5, 0.8, 1][interest()];
const HOP = 300; // as high as a cat will leap at one, in pixels at the normal size

behaviours.flutter = (dt, u) => { // after that butterfly!
  const b = flying();
  if (!b) return setState('sit', rand(1, 3));
  const up = cat.y - b.y, gap = Math.abs(b.x - cat.x), ground = surfaceAt(b.x, b.y);
  if (cat.air) return;
  if (ground !== surfaceAt(cat.x, cat.y) && !cat.onWindow) return void travel({ x: b.x, y: ground.y }, 40 * u, dt);
  if (b.rest > 0 && b.goal?.perch === 'window' && !cat.onWindow && up > (HOP + 40) * u && cat.daring && winTop()) { // up the side of the window
    const route = cat.route ||= windowRoute(winTop());
    if (route) return approachClimb(route, 'flutter');
  }
  if (up > (HOP + 40) * u) { cat.watch = gap < 160 * u; moveToward(b.x, 70 * u); return; } // out of reach: chatters at it
  if (cat.onWindow && !onWinRange(cat.x + Math.sign(b.x - cat.x) * 24 * u)) { cat.vx = 0; cat.watch = true; return; }
  if (b.rest > 0 && up < 60 * u && gap > 70 * u && gap < 340 * u) return setState('creep', 9);
  if (gap < 95 * u && !b.scare) { cat.vx = 0; setState('ready', rand(0.25, 0.6)); cat.leap = { at: b }; return; }
  moveToward(b.x, 50 * u);
};
behaviours.creep = (dt, u) => { // it has settled: low and slow
  const b = flying();
  if (!b || !(b.rest > 0) || (cat.onWindow && !onWinRange(cat.x + cat.dir * 24 * u))) return setState('flutter', rand(3, 6));
  if (moveToward(b.x, 74 * u)) { setState('ready', rand(0.6, 1.2)); cat.leap = { at: b }; } else cat.vx *= 0.3;
};
// Leaps to where it is now. By the time the cat gets there it will be somewhere else.
function leapAt(b) {
  if (!toys.includes(b)) return setState('sit', 2);
  const u = catArt.scale / 3, vy = Math.sqrt(2 * G * Math.max(26 * u, Math.min(HOP * u, cat.y - b.y - 14 * catArt.scale))), dx = Math.max(-150 * u, Math.min(150 * u, b.x - cat.x));
  if (dx) cat.dir = dx > 0 ? 1 : -1;
  jump(-vy, dx / Math.max(0.35, vy / G) * 0.8, Math.random() < 0.7 ? 'flutter' : 'lick');
  cat.after = b;
}
// In mid-air: a swipe at it, which it dodges.
function snatch() {
  const b = cat.after, s = catArt.scale;
  if (!b || !toys.includes(b) || b.scare) return;
  const gap = Math.hypot(b.x - cat.x - cat.dir * 8 * s, b.y - cat.y + 14 * s);
  if (gap < 26 * s) { cat.swat = 0.4; startle(b, cat); }
}
// It has landed on the cat's nose. The cat goes cross-eyed, holds its breath, and sneezes.
behaviours.nosed = () => {
  cat.vx = 0;
  const b = toys.find((t) => t.kind === 'butterfly' && t.goal?.nose === cat);
  if (b && cat.stateTime > cat.dur - 0.5) startle(b, { x: cat.x - cat.dir });
  if (!b && cat.stateTime < cat.dur - 1) cat.stateTime = cat.dur - 1;
};
