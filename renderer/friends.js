// A second cat, if you choose one in settings, and what two cats get up to: they touch noses, wash each other's ears, box,
// chase each other about, share a bowl and sleep in a heap.
const mate = (c = cat) => cats.find((o) => o !== c);
let inFront = null; // which cat is drawn over the other, where they overlap
const frontFirst = () => (cats[1] && inFront === cats[1] ? [cats[1], cats[0]] : [...cats]);
const facingCat = (o) => { if (Math.abs(o.x - cat.x) > 1) cat.dir = o.x > cat.x ? 1 : -1; };

// ---- coming and going ----
// `gap` px to one side of a cat, on its own floor, or as far from it as a narrow screen allows.
function alongside(c, gap, side = 1) {
  const f = surfaceAt(c.x, c.y), left = f.x0 + catArt.padding, right = f.x1 - catArt.padding;
  return { x: [c.x + side * gap, c.x - side * gap].find((x) => x >= left && x <= right) ?? standOn(f, c.x - left > right - c.x ? left : right), y: f.y };
}
function placeCats(point) {
  game = null;
  as(cats[0], () => placeCat(point));
  if (cats[1]) as(cats[1], () => placeCat(alongside(cats[0], 62 * catArt.scale)));
}
function keepFriend(s) {
  const coat = s.friend && catCoats.all(s.customCats).find((c) => c.id === s.friend);
  if (!coat) {
    const gone = cats[1];
    if (!gone) return;
    endGame();
    as(gone, () => { dropGrip(); if (cat.gift) dropGift(); setState('sit', 1); });
    if (reminder?.who === gone) reminder = null;
    cats.length = 1; cat = cats[0];
    return;
  }
  if (!cats[1]) { // drops in, next to the first
    cats.push(newCat());
    as(cats[1], () => {
      const spot = alongside(cats[0], 75 * catArt.scale), f = surfaceAt(spot.x, spot.y);
      placeCat({ x: spot.x, y: Math.max(Math.min(f.y, (f.top ?? 0) + catArt.height), f.y - 60 * catArt.scale) });
      if (cat.y < f.y) { jump(0); cat.ignoreWin = true; }
    });
    sociableIn = 0;
  }
  cats[1].coat = catArt.paint(coat); if (inFront !== cats[1]) inFront = cats[0];
}

// ---- together ----
// What the two are doing together, if anything. It lasts as long as both are doing their part: pick one up, stroke it or
// roll it a ball, and that's the end of that.
let game = null, sociableIn = 5, crowded = 0;
const PARTS = { visit: ['visit', 'climb'], greet: ['greet'], groom: ['groom', 'groomed'], spar: ['spar'], tag: ['tag', 'flee', 'jump'] };
const IDLE = new Set(['sit', 'loaf', 'lick', 'smug', 'stretch', 'walk', 'investigate']);
const free = (c) => IDLE.has(c.state) && !c.air && c.vy === 0 && !c.inBox && !c.onWindow && !c.gift && reminder?.who !== c;
const sleepy = () => isNight() || env.idle >= 20;
function endGame(dur = rand(2, 5)) {
  if (!game) return;
  const { kind, lead, other } = game;
  game = null; sociableIn = rand(20, 60);
  for (const c of [lead, other]) if (c.state !== 'climb' && c.state !== 'jump' && PARTS[kind].includes(c.state)) as(c, () => setState('sit', dur));
}
// Off to see the other one? Called when a cat is wondering what to do next.
function sociable() {
  const other = mate();
  if (!other || game || sociableIn > 0 || cat.air || cat.onWindow || cat.inBox || !free(other) || !canReach(other)) return false;
  if (Math.random() >= [0.12, 0.2, 0.35, 0.4, 0.4][interest()] * (surfaceAt(cat.x, cat.y) === surfaceAt(other.x, other.y) ? 1 : 0.5)) return false;
  game = { kind: 'visit', lead: cat, other, left: 30 };
  setState('visit', Infinity);
  return true;
}
function begin(kind, seconds, parts = [kind, kind]) {
  Object.assign(game, { kind, left: seconds, floor: surfaceAt(game.lead.x, game.lead.y) });
  [game.lead, game.other].forEach((c, i) => as(c, () => { setState(parts[i], Infinity); cat.vx = 0; cat.leapt = false; facingCat(mate()); }));
}
// What comes next, once they've done enough of one thing.
function nextGame() {
  const lively = !sleepy() && interest() > 1 && !reducedMotion.matches, wide = game.floor && game.floor.x1 - game.floor.x0 > 150 * catArt.scale + catArt.padding * 2, r = Math.random();
  if (game.kind === 'greet') return lively && wide && r < 0.4 ? begin('tag', rand(9, 14), ['flee', 'tag']) : lively && r < 0.65 ? begin('spar', rand(3, 5)) : begin('groom', rand(5, 9), ['groom', 'groomed']);
  if (game.kind === 'spar' && wide && r < 0.5) return begin('tag', rand(9, 14), ['flee', 'tag']);
  const { kind, other } = game;
  if (kind === 'tag' && [game.lead, game.other].some((c) => c.air)) return; // when they've both landed
  endGame();
  if (kind === 'groom' && sleepy() && interest() < 4) as(other, () => nap(rand(30, 60))); // and so to bed
  else if (kind === 'tag') as(other, () => setState('lick', rand(3, 5)));
}
function socialise(dt) {
  if (cats.length < 2) { game = null; return; }
  sociableIn = Math.max(0, sociableIn - dt);
  if (game) {
    const { kind, lead, other } = game, parts = PARTS[kind];
    const over = !parts.includes(lead.state) || (kind === 'visit' ? !free(other) : !parts.includes(other.state)) || (interest() > 0 && (toyOf('laser') || toyOf('food') || toyOf('yarn')));
    if (over) endGame(0.3); else if ((game.left -= dt) <= 0) { if (kind === 'visit') endGame(); else nextGame(); }
    return;
  }
  elbowRoom(dt);
}
// Two cats who have ended up in the same place without meaning to: one gets up and sits somewhere else.
function elbowRoom(dt) {
  const [a, b] = cats, s = catArt.scale, still = (c) => !c.air && !c.vx && !c.inBox && (IDLE.has(c.state) || ['sleep', 'remind', 'settle'].includes(c.state));
  crowded = still(a) && still(b) && Math.abs(a.y - b.y) < 3 && Math.abs(a.x - b.x) < 36 * s ? crowded + dt : Math.min(0, crowded + dt);
  if (crowded < 0.8) return;
  const mover = [a, b].filter((c) => IDLE.has(c.state) && reminder?.who !== c).sort((p, q) => p.stateTime - q.stateTime)[0];
  crowded = -3;
  if (!mover) return;
  as(mover, () => {
    const o = mate(), side = cat.x === o.x ? (cats[0] === cat ? -1 : 1) : Math.sign(cat.x - o.x);
    const x = cat.onWindow ? [side, -side].map((d) => o.x + d * 52 * s).find(onWinRange) : alongside(o, 52 * s, side).x;
    if (x !== undefined && Math.abs(x - o.x) > Math.abs(cat.x - o.x) + 4 * s) { setState('budge', 8); cat.goal = { x, y: cat.y }; }
  });
}
behaviours.budge = () => { if (moveToward(cat.goal.x, 3)) setState('sit', rand(3, 7)); };

// Steps up to within `units` of the other cat. True once it's there, and facing it.
function closeTo(o, units) {
  const s = catArt.scale, off = o.x + (cat.x < o.x || (cat.x === o.x && cat === cats[0]) ? -1 : 1) * units * s - cat.x;
  if (Math.abs(off) > 2) { cat.vx = Math.max(-40 * s, Math.min(40 * s, off * 7)); if (Math.abs(off) > 4 * s) cat.dir = off > 0 ? 1 : -1; return false; }
  cat.vx = 0; facingCat(o);
  return true;
}
const NOSES = 49, EARS = 24, PAWS = 28; // how far apart they stand to touch noses, wash an ear, and box
behaviours.visit = (dt) => {
  const o = mate(), s = catArt.scale;
  if (!o || game?.lead !== cat) return setState('sit', 2);
  cat.daring = true;
  if (surfaceAt(cat.x, cat.y) === surfaceAt(o.x, o.y) && Math.abs(o.x - cat.x) < 120 * s) as(o, () => { // it has been seen coming
    if (cat.state !== 'sit') setState('sit', 12);
    cat.dur = Math.max(cat.dur, cat.stateTime + 3); facingCat(mate());
  });
  const x = beside(o, NOSES * s);
  if (x === null) return void setState('sit', 2);
  if (arrive(x, o.y, dt) && !o.vx) begin('greet', rand(1.8, 2.6));
};
behaviours.greet = () => { if (mate()) closeTo(mate(), NOSES); };
behaviours.groom = () => { if (mate()) closeTo(mate(), EARS); };
behaviours.groomed = () => { cat.vx = 0; };
behaviours.spar = (dt) => { // rearing up and boxing, paws flying, each in turn
  const o = mate(), s = catArt.scale;
  cat.flinch = Math.max(0, (cat.flinch || 0) - dt * 4);
  if (!o || !closeTo(o, PAWS) && game?.lead === cat) return;
  const cycle = 0.86, phase = (cat.stateTime + (game?.lead === cat ? 0 : cycle / 2)) % cycle;
  // Up beside its head, out at the other's nose, and down again.
  const [x, y] = phase < 0.18 ? [13, -28] : phase < 0.32 ? [21, -21] : [9, -1], from = cat.paw || { x: cat.dir * 9 * s, y: -s }, near = 1 - Math.exp(-dt * 26);
  cat.paw = { x: from.x + (cat.dir * x * s - from.x) * near, y: from.y + (y * s - from.y) * near };
  if (phase > 0.24 && phase < 0.32) o.flinch = 1;
};
// Tag: one runs, the other runs after it, and when it's caught they swap. A cornered cat jumps clean over the other,
// but the same trick doesn't work twice.
behaviours.flee = () => {
  const o = mate(), s = catArt.scale, f = game?.floor;
  cat.dur = Infinity;
  if (!o || !f || cat.air) return;
  if (cat.stateTime < 0.05) cat.dir = cat.x >= o.x ? 1 : -1;
  const ahead = cat.dir > 0 ? f.x1 - catArt.padding - cat.x : cat.x - f.x0 - catArt.padding, gap = Math.abs(o.x - cat.x), towards = (o.x - cat.x) * cat.dir > 0;
  if (ahead > 14 * s && !(towards && gap < 60 * s)) { cat.vx = cat.dir * speed() * 2; return; }
  cat.vx = 0; facingCat(o);
  if (gap > 62 * s || o.air || cat.leapt) return; // wait for it...
  cat.leapt = true;
  const vy = Math.sqrt(2 * G * 40 * s), over = Math.min(gap + 55 * s, (cat.dir > 0 ? f.x1 - cat.x : cat.x - f.x0) - catArt.padding);
  jump(-vy, cat.dir * over / (2 * vy / G), 'flee'); cat.ignoreWin = true;
};
behaviours.tag = () => {
  const o = mate(), s = catArt.scale;
  cat.dur = Infinity;
  if (!o || cat.air) return;
  if (cat.stateTime < 0.55 || o.air) { cat.vx = 0; facingCat(o); return; } // "you're it"
  facingCat(o); cat.vx = cat.dir * speed() * 2.3;
  if (Math.abs(o.x - cat.x) > 24 * s) return;
  setState('flee', Infinity); cat.swat = 0.4; cat.leapt = o.leapt = false; as(o, () => setState('tag', Infinity));
};

// A sleepy cat would rather sleep next to another one.
function snuggle(dur) {
  const o = mate();
  if (!o || !['sleep', 'settle'].includes(o.state) || o.inBox || o.onWindow || cat.onWindow || cat.inBox || !canReach(o)) return false;
  const x = beside(o, SNUG * catArt.scale);
  if (x === null || Math.abs(x - cat.x) < 4) return false;
  setState('snuggle', 40); cat.napFor = dur;
  // They lie the same way round, so one has its head on the other's back. That one has to be in front.
  inFront = (x - o.x) * lying(o) > 0 ? o : cat;
  return true;
}
const SNUG = 22;
// Which way a cat will be facing once it has finished turning round and round.
const lying = (c) => (c.state === 'settle' && (3 - (c.turns || 0)) % 2 ? -c.dir : c.dir);
behaviours.snuggle = (dt) => {
  const o = mate(), x = o && ['sleep', 'settle'].includes(o.state) ? beside(o, SNUG * catArt.scale) : null;
  if (x === null) return setState('sit', 2);
  cat.daring = true;
  if (!arrive(x, o.y, dt)) return;
  const dur = cat.napFor; cat.vx = 0; cat.dir = -lying(o); // three turns from now it'll be the other way
  setState('settle', 3.3); cat.napFor = dur; cat.turns = 0;
};
