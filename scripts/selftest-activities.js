// Checks for things to do with the cat, run inside the overlay by selftest.js. Each is given a `kit` (below) and is sent to the
// page as text, so it can only use the kit, its arguments and what the page itself defines.
const kit = (projection) => {
  const saved = { cats: cats.map((c) => ({ ...c })), env, settings, toys, random: Math.random, cursorSpeed, pointer, overCat, grip, hover: window.catApi };
  const s = catArt.scale, u = s / 3, step = 1 / 40;
  // Awkward screens: a taskbar on the main one, a shorter one to each side, one above that doesn't line up, and gaps between.
  const floor = (id, x0, x1, top, y, taskbar = 0) => ({ id, primary: id === 1, x0, x1, top, y, screen: { x0, x1, top, bottom: y + taskbar } });
  const floors = projection ? env.floors : [floor(1, 700, 2700, 1100, 2152, 48), floor(2, 0, 700, 1100, 1900), floor(3, 2700, 3400, 1100, 1900), floor(4, 1000, 2400, 0, 1052, 48)];
  env = { ...env, floors, width: projection ? env.width : 3400, height: projection ? env.height : 2200, cursor: { x: -1, y: -1 }, active: null, typing: false, idle: 0, hour: 12 };
  settings = { ...settings, interest: 3, nightSleep: false, purr: false };
  toys = []; pointer = null; overCat = null; grip = null; cursorSpeed = 0;
  cats.length = 1; cat = cats[0];
  let seed = 5;
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const home = floors.find((f) => f.primary), rect = (a) => ({ x0: a.x0, x1: a.x1, top: a.top ?? 0, bottom: a.bottom ?? a.y });
  const work = floors.map(rect), screens = floors.map((f) => rect(f.screen || f));
  const image = document.createElement('canvas'), pixels = image.getContext('2d', { willReadFrequently: true }), transit = new Map();
  const shots = [];
  const k = {
    s, u, step, floors, home, work, screens, frames: 0, checked: 0, middle: Math.round((home.x0 + home.x1) / 2),
    fail(message) { throw new Error(message); },
    pose(x, y, state, extra = {}, one = cat) {
      const blank = newCat(); for (const key in one) if (!(key in blank)) delete one[key];
      Object.assign(one, blank, { coat: one.coat, x, y, state, dur: 60, ...extra }); transit.delete(one);
    },
    // Moves the pretend pointer, as the overlay would hear of it.
    point(x, y) { pointer = { x, y, at: performance.now() + 1e6 }; cursorSpeed = Math.hypot(x - env.cursor.x, y - env.cursor.y); env.cursor = { x, y }; updateHover(); },
    press(type, x, y, buttons) { dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons })); pointer.at += 1e6; env.cursor = { x, y }; updateHover(); },
    // Every pixel of every cat must be on a screen: in a work area when resting, or anywhere on a screen while it is on the move
    // through the air, on a wall or in someone's hand, until it has settled.
    visible(label) {
      for (const one of cats) {
        const blending = one.rig?.mix < 1, moving = ['climb', 'held'].includes(one.state) || one.air || (transit.get(one) && blending), box = catArt.box(one), slack = blending ? 24 * s : 2;
        transit.set(one, moving);
        const areas = moving ? screens : work, left = box.left - slack, top = box.top - slack, w = image.width = box.right - box.left + slack * 2, h = image.height = box.bottom - box.top + slack * 2;
        catArt.draw(pixels, { ...one, x: Math.round(one.x) - left, y: Math.round(one.y) - top });
        const data = pixels.getImageData(0, 0, w, h).data;
        let drawn = 0;
        for (let i = 0; i < w * h; i++) {
          if (data[i * 4 + 3] < 8) continue;
          const x = left + i % w, y = top + Math.floor(i / w); drawn++;
          if (!areas.some((a) => x >= a.x0 && x < a.x1 && y >= a.top && y < a.bottom)) k.fail(`${label}: cat pixel (${x}, ${y}) is off screen while ${one.state} at (${Math.round(one.x)}, ${Math.round(one.y)})`);
        }
        if (drawn < 500 * s * s / 9) k.fail(`${label}: the cat disappeared while ${one.state}`);
        k.frames++; k.checked += drawn;
      }
    },
    run(label, seconds, done, each = () => {}) {
      const states = new Set();
      for (let t = 0; t < seconds; t += step) {
        each(t, states); update(step); states.add(cat.state); k.visible(label);
        if (done(states)) return states;
      }
      k.fail(`${label}: gave up after ${seconds}s, ${cat.state} at (${Math.round(cat.x)}, ${Math.round(cat.y)}) having been ${[...states].join('/')}`);
    },
    seen: (label) => shots.some((x) => x.label === label),
    // Keeps a picture of the whole scene round the cat, as the app draws it.
    snap(label, at = cat) {
      if (k.seen(label)) return;
      const w = 360, h = 300, c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'), ox = Math.round(at.x - w / 2), oy = Math.round(at.y - h + 60);
      x.fillStyle = '#542b38'; x.fillRect(0, 0, w, h);
      floors.forEach((f, i) => { x.fillStyle = '#3d4250'; x.fillRect(screens[i].x0 - ox, screens[i].top - oy, screens[i].x1 - screens[i].x0, screens[i].bottom - screens[i].top); x.fillStyle = f.primary ? '#dde9f1' : '#f5eee1'; x.fillRect(f.x0 - ox, work[i].top - oy, f.x1 - f.x0, f.y - work[i].top); });
      if (env.active) { x.fillStyle = '#9fb7c9'; x.fillRect(env.active.x - ox, env.active.y - oy, env.active.width, env.active.height); }
      x.save(); x.translate(-ox, -oy); scene(x, 0); x.restore();
      x.fillStyle = '#202735'; x.fillRect(0, 0, w, 24); x.fillStyle = '#ffffff'; x.font = '13px sans-serif'; x.fillText(label, 10, 17);
      shots.push({ label, c });
    },
    sheet() {
      const columns = 4, c = document.createElement('canvas'); c.width = 360 * columns; c.height = 300 * Math.ceil(shots.length / columns);
      shots.forEach((shot, i) => c.getContext('2d').drawImage(shot.c, i % columns * 360, Math.floor(i / columns) * 300));
      return shots.length ? c.toDataURL('image/png').split(',')[1] : null;
    },
    restore() {
      cats.length = 0; cats.push(...saved.cats); cat = cats[0]; ({ env, settings, toys, cursorSpeed, pointer, overCat, grip } = saved); Math.random = saved.random;
    },
  };
  return k;
};

// Stroking, belly rubs, the swat for overdoing it, and being picked up, carried between screens, thrown and dropped.
function checkTouch(k) {
  const { s, u, middle, home } = k, box = () => catArt.box(cat);
  const stroke = (t, x = 0) => { const lying = cat.state === 'belly'; k.point(cat.x + cat.dir * (lying ? 0 : 3) * s + x + Math.sin(t * 9) * 7 * s, cat.y - (lying ? 9 : 22) * s); };
  // A cursor on its way past isn't a stroke, and nor is one resting on the cat.
  k.pose(middle, home.y, 'sit');
  for (let t = 0; t < 0.3; t += k.step) { k.point(middle - 60 * s + t * 400 * s, home.y - 20 * s); update(k.step); }
  if (cat.state !== 'sit') k.fail('A cursor passing over the cat must not count as a stroke');
  for (let t = 0; t < 4; t += k.step) { k.point(cat.x, cat.y - 10 * s); update(k.step); if (cat.state === 'petted') k.fail('A cursor resting on the cat must not count as a stroke'); }

  k.pose(middle, home.y, 'sit');
  const fuss = k.run('Stroking', 12, () => cat.state === 'belly' && cat.stateTime > 1, (t) => { stroke(t); cat.patience = 14; if (cat.state === 'petted' && cat.stateTime > 1) k.snap('Stroked'); });
  if (!fuss.has('petted')) k.fail('A stroked cat must enjoy it before it rolls over');
  k.snap('Belly rub');
  // Leave it alone and it gets up again.
  env.cursor = { x: -1, y: -1 }; pointer = null; updateHover();
  k.run('Left alone', 5, () => cat.state === 'sit');
  if (!(cat.blink > 0)) k.fail('A cat says thank you with a slow blink');

  // Too much of a good thing: a warning, then a gentle swat, and it won't be stroked again for a while.
  k.pose(middle, home.y, 'loaf');
  let warned = false;
  const enough = k.run('Overdoing it', 25, () => cat.state === 'sit' && warned, (t, states) => {
    if (cat.state === 'petted' && cat.huff > 0.8) { warned = true; k.snap('Had enough'); }
    if (cat.state === 'bat' && !warned) k.fail('A cat must give fair warning before a swat');
    if (cat.state === 'bat' && cat.stateTime > 0.24) k.snap('Swat');
    stroke(t);
  });
  if (!enough.has('bat') || !cat.petCool) k.fail('A cat that has had enough must say so');
  k.pose(middle, home.y, 'sit');
  Object.assign(cat, { state: 'belly', bliss: 9, patience: 9.2, unstroked: 0, huff: 0 });
  let kicked = false;
  k.run('It was a trap', 6, () => kicked && cat.state === 'sit', (t) => { stroke(t); if (cat.kick > 0) { kicked = true; k.snap('It was a trap'); } });

  // A cat that ignores everything ignores this too, but can still be moved out of the way.
  settings = { ...settings, interest: 0 };
  k.pose(middle, home.y, 'sit');
  for (let t = 0; t < 3; t += k.step) { stroke(t); update(k.step); }
  if (cat.state === 'petted') k.fail('A cat set to ignore everything must not react to being stroked');

  // Picked up by dragging, not by a click.
  const grab = () => ({ x: Math.round(cat.x + cat.dir * 2 * s), y: Math.round(cat.y - 12 * s) });
  k.pose(middle, home.y, 'sit');
  let from = grab();
  k.press('pointerdown', from.x, from.y, 1); k.press('pointermove', from.x + 2, from.y, 1);
  if (cat.state === 'held') k.fail('A click must not pick the cat up');
  k.press('pointerup', from.x + 2, from.y, 0);
  if (cat.state !== 'sit' || grip) k.fail('A click must leave the cat where it is');
  // Then it goes wherever the pointer does, on to every screen and into every corner, always with all of it on show.
  k.press('pointerdown', from.x, from.y, 1);
  let at = from, last = { x: cat.x, y: cat.y }, highest = 0;
  const carry = (to, speed = 1400 * u) => {
    const far = Math.hypot(to.x - at.x, to.y - at.y), n = Math.max(1, Math.ceil(far / speed / k.step)), start = at;
    for (let i = 1; i <= n; i++) {
      at = { x: start.x + (to.x - start.x) * i / n, y: start.y + (to.y - start.y) * i / n };
      if (!k.screens.some((a) => at.x >= a.x0 && at.x < a.x1 && at.y >= a.top && at.y < a.bottom)) continue; // no cursor can be there
      k.press('pointermove', at.x, at.y, 1); update(k.step); k.visible('Carried');
      if (cat.state !== 'held') k.fail(`A cat being dragged must stay in hand, not ${cat.state}`);
      highest = Math.max(highest, Math.abs(cat.swing));
      last = { x: cat.x, y: cat.y };
    }
  };
  const above = k.floors.reduce((a, b) => (b.y < a.y ? b : a)), corners = (a) => [[a.x0 + 1, a.top + 1], [a.x1 - 2, a.top + 1], [a.x1 - 2, a.bottom - 2], [a.x0 + 1, a.bottom - 2]].map(([x, y]) => ({ x, y }));
  carry({ x: middle, y: home.y - 200 * u }); k.snap('Picked up');
  for (let i = 0; i < 40; i++) { k.press('pointermove', at.x, at.y, 1); update(k.step); }
  if (Math.abs(cat.x - at.x) > 4 * s || Math.abs(cat.y - at.y - 25 * s) > 2 * s) k.fail('The cat must hang from the pointer');
  k.snap('Resigned to it');
  for (const area of k.screens) for (const to of [{ x: (area.x0 + area.x1) / 2, y: (area.top + area.bottom) / 2 }, ...corners(area)]) carry(to);
  if (highest < 0.1) k.fail('A cat being carried must swing');
  // Let go above a floor it falls and lands on its feet; let go in front of a taskbar it hops back up on to it.
  for (const [label, x, y, floor] of [['Dropped', middle, home.y - 400 * u, home.y], ['Put down on the taskbar', middle, k.screens[k.floors.indexOf(home)].bottom - 4, home.y], ['Dropped upstairs', (above.x0 + above.x1) / 2, above.y - 90 * s, above.y]]) {
    k.pose(middle, home.y, 'sit'); from = at = grab();
    k.press('pointerdown', from.x, from.y, 1); carry({ x, y }, 6000 * u);
    for (let i = 0; i < 30; i++) { k.press('pointermove', at.x, at.y, 1); update(k.step); }
    k.press('pointerup', at.x, at.y, 0);
    if (grip || cat.state !== 'jump') k.fail(`${label}: letting go must let the cat go`);
    k.run(label, 4, () => !cat.air && ['sit', 'lick'].includes(cat.state) && !(cat.rig.mix < 1), () => { if (cat.air && cat.vy > 200) k.snap(label); });
    if (cat.y !== floor) k.fail(`${label}: the cat must land on the floor below (${cat.y}, not ${floor})`);
  }
  // On to a window; and a throw goes the way it was thrown, but not off the screens.
  env.active = { x: middle - 300, y: home.y - 260 * u, width: 600, height: 200 };
  k.pose(middle - 500, home.y, 'sit'); from = at = grab();
  k.press('pointerdown', from.x, from.y, 1); carry({ x: middle, y: home.y - 420 * u });
  for (let i = 0; i < 30; i++) { k.press('pointermove', at.x, at.y, 1); update(k.step); }
  k.press('pointerup', at.x, at.y, 0);
  k.run('Put on a window', 3, () => cat.onWindow && !cat.air); k.snap('Put on a window');
  if (cat.y !== env.active.y) k.fail('A cat let go above a window must land on it');
  env.active = null;
  for (const way of [-1, 1]) {
    k.pose(middle, home.y, 'sit'); from = at = grab();
    k.press('pointerdown', from.x, from.y, 1); carry({ x: middle - way * 200 * u, y: home.y - 300 * u }); carry({ x: middle + way * 200 * u, y: home.y - 330 * u }, 6000 * u);
    k.press('pointerup', at.x, at.y, 0);
    const start = cat.x;
    if (Math.hypot(cat.vx, cat.vy) > 720 * Math.sqrt(u)) k.fail('A cat must not be thrown hard');
    k.run('Thrown', 4, () => !cat.air && cat.state !== 'jump');
    if ((cat.x - start) * way < 30 * u) k.fail('A cat must go the way it was thrown');
  }
  // The button let go where the overlay couldn't see it, or the screens rearranged: nobody is left holding the cat.
  k.pose(middle, home.y, 'sit'); from = at = grab();
  k.press('pointerdown', from.x, from.y, 1); carry({ x: middle, y: home.y - 200 * u });
  k.press('pointermove', middle + 5, home.y - 200 * u, 0);
  if (!grip) k.fail('A single stray mouse move must not make you drop the cat');
  k.press('pointermove', middle + 6, home.y - 200 * u, 0);
  if (grip || cat.state === 'held') k.fail('A missed mouse-up must not leave the cat stuck to the pointer');
  k.pose(middle, home.y, 'sit'); from = at = grab();
  k.press('pointerdown', from.x, from.y, 1); carry({ x: middle, y: home.y - 200 * u });
  placeCat();
  if (grip || cat.state !== 'sit') k.fail('Moving the screens must put the cat down');
  return { frames: k.frames, checked: k.checked, png: k.sheet() };
}

// The cardboard box: sniffed, got into, slept in, sprung out of, and taken away again.
function checkBox(k) {
  const { s, u, middle, home } = k, box = () => toyOf('box'), put = (x, y) => { toys = [{ kind: 'box', x, y, vy: 0, land: 0, rustle: 0, novel: true }]; return toys[0]; };
  // Wherever the cat is, the box lands on that screen's floor, all of it in view.
  for (const f of k.floors) for (const x of [f.x0 + catArt.padding, (f.x0 + f.x1) / 2, f.x1 - catArt.padding]) {
    k.pose(x, f.y, 'sit'); toys = []; toggleBox();
    for (let t = 0; t < 2; t += k.step) updateToys(k.step);
    const b = box(), reach = 25 * s;
    if (b.y !== f.y || b.x - reach < f.x0 || b.x + reach > f.x1) k.fail(`The box must land on the cat's screen (${b.x}, ${b.y})`);
    if (f.x1 - f.x0 > 12 * catArt.padding && Math.abs(b.x - x) < 30 * u) k.fail('The box must not land on the cat');
  }
  // In it goes. Below the rim nothing of the cat may show outside the box or in front of it, but for its paws on the edge.
  const w = 90 * s, h = 60 * s, image = document.createElement('canvas'); image.width = w; image.height = h;
  const x = image.getContext('2d', { willReadFrequently: true });
  const shot = (all) => { const kept = [...cats], b = box(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); x.translate(w / 2 - b.x, h - 4 * s - b.y); if (!all) cats.length = 0; scene(x, 0); cats.push(...(all ? [] : kept)); return x.getImageData(0, 0, w, h).data; };
  const hidden = () => {
    const both = shot(true), alone = shot(false), from = h - 4 * s - (props.BOX.height - 4.2) * s;
    for (let i = Math.ceil(from) * w * 4; i < both.length; i += 4) if (Math.abs(both[i] - alone[i]) + Math.abs(both[i + 3] - alone[i + 3]) > 40) k.fail(`The box must hide the cat inside it (pixel ${i / 4 % w}, ${Math.floor(i / 4 / w)} while ${cat.state}/${cat.mood})`);
  };
  put(middle + 200 * u, home.y);
  k.pose(middle, home.y, 'sit', { dur: 0.1 });
  const moods = new Set();
  const into = k.run('Into the box', 30, () => moods.has('duck') && moods.has('doze') && cat.stateTime > 1, () => {
    env.idle = moods.has('duck') ? 25 : 0; // nobody about: it nods off
    if (cat.state === 'sniff') k.snap('What is it?');
    if (!cat.inBox || cat.air) return;
    moods.add(cat.mood); hidden();
    if (cat.x !== box().x && cat.state === 'box' && cat.stateTime > 0.5) k.fail('The cat must sit in the middle of its box');
    if (cat.stateTime > 1 && cat.moodFor < 1) k.snap(cat.mood === 'peek' ? 'If I fits' : 'Hiding');
  });
  for (const state of ['toBox', 'sniff', 'ready', 'jump', 'box']) if (!into.has(state)) k.fail(`The cat must ${state} on its way into the box, not just ${[...into].join('/')}`);
  k.run('Dozing', 3, () => cat.rig.pose.lid > 0.99 && cat.t % 4 > 3); k.snap('Fast asleep'); env.idle = 0;
  // Stroked in its box it stays put.
  const stroke = (t) => k.point(cat.x + 2 * s + Math.sin(t * 9) * 5 * s, cat.y - 26 * s);
  k.run('Stroked in the box', 8, () => cat.state === 'petted' && cat.stateTime > 1.5, stroke); hidden(); k.snap('A fuss in the box');
  pointer = null; env.cursor = { x: -1, y: -1 }; updateHover();
  k.run('Left in peace', 6, () => cat.state === 'box');
  // A ball rolling past gets ambushed.
  getComfy();
  toys.push({ kind: 'yarn', x: box().x + 150 * u, y: home.y - 60 * u, vx: -160 * u, vy: 0 });
  const pounced = k.run('Ambush', 8, () => !cat.inBox && cat.air, () => { const y = toyOf('yarn'); if (y) y.idle = 0; if (cat.duck > 0.8) k.snap('Something coming...'); });
  if (!pounced.has('box')) k.fail('The cat must wait in its box for the ball');
  k.run('Out it comes', 1, () => cat.vy > 0); k.snap('Surprise!');
  // Dinner gets it out too.
  toys = toys.filter((t) => t.kind === 'box'); k.pose(box().x, home.y, 'sit', { inBox: box() }); getComfy();
  toys.push({ kind: 'food', meal: 'kibble', food: 1, bite: 0, age: 0, x: middle - 300 * u, y: home.y });
  k.run('Called to dinner', 20, () => cat.state === 'eat' && !cat.inBox);
  // Taken away from under it.
  toys = []; put(middle, home.y); k.pose(middle, home.y, 'sit', { inBox: box() }); getComfy();
  toggleBox();
  if (box() || cat.inBox) k.fail('Clearing the box away must let the cat out');
  k.run('Where did it go?', 3, () => !cat.air && cat.y === home.y);
  // Lifted out of it, and dropped back in.
  put(middle, home.y); k.pose(middle, home.y, 'sit', { inBox: box() }); getComfy(); update(k.step);
  const head = { x: Math.round(cat.x + cat.dir * 3 * s), y: Math.round(cat.y - 24 * s) };
  k.press('pointerdown', head.x, head.y, 1);
  for (let i = 1; i <= 40; i++) { k.press('pointermove', head.x, head.y - i * 8 * u, 1); update(k.step); k.visible('Lifted out'); }
  if (cat.inBox) k.fail('A cat lifted out of the box must be out of it');
  for (let i = 0; i < 30; i++) { k.press('pointermove', Math.round(middle + cat.dir * -2 * s), head.y - 320 * u, 1); update(k.step); }
  k.press('pointerup', Math.round(middle + cat.dir * -2 * s), head.y - 320 * u, 0);
  k.run('Dropped in', 3, () => cat.state === 'box' && cat.inBox === box()); hidden(); k.snap('Dropped in');
  // A box on the screen above is worth the climb; and one left where there's no screen any more goes back on a floor.
  const above = k.floors.reduce((a, b) => (b.y < a.y ? b : a));
  put((above.x0 + above.x1) / 2, above.y); k.pose(middle, home.y, 'toBox');
  if (!k.run('Box upstairs', 60, () => cat.state === 'box').has('climb')) k.fail('A cat must climb to a box on the screen above');
  const b = box(); b.x = env.width + 5000; b.y = -900; settleToys();
  if (!k.floors.some((f) => b.y === f.y && b.x - 25 * s >= f.x0 && b.x + 25 * s <= f.x1)) k.fail('A box must not be lost when the screens change');
  placeCat(); if (cat.inBox) k.fail('A cat that has been moved is not in the box');
  return { frames: k.frames, checked: k.checked, png: k.sheet() };
}

// The butterfly: never off the screens, on its way between them or at rest, and never quite where the cat lands.
function checkButterfly(k) {
  const { s, u, middle, home, floors } = k, it = () => toyOf('butterfly'), within = (areas, b, m, dy = m) => covered({ left: b.x - m, right: b.x + m, top: b.y - m, bottom: b.y + dy }, areas);
  const works = floors.map(workArea), whole = floors.map(screenArea), m = 5.4 * 0.86 * s, been = new Set(), perches = new Set(), rolls = Math.random;
  let flown = 0, visits = 0, noses = 0;
  const window = { x: home.x0 + 500 * u, y: home.y - 420 * u, width: 700 * u, height: 420 * u };
  const watch = (b) => {
    if (!within(whole, b, m, 0.55 * 6 * s)) k.fail(`The butterfly must stay on the screens (${b.x}, ${b.y})`);
    if (b.rest > 0) { if (!within(works, b, m, 0.55 * 6 * s)) k.fail(`The butterfly must rest in a work area (${b.x}, ${b.y})`); if (b.goal.perch) perches.add(b.goal.perch); }
    been.add(surfaceAt(b.x, b.y).id); flown++;
  };
  // Many visits, starting on every screen, with a window to land on, and the window going away halfway through.
  k.pose(middle, home.y, 'sleep', { dur: Infinity });
  for (const f of floors) for (let i = 0; i < 6; i++) {
    env.active = i % 2 ? null : window; env.cursor = { x: (f.x0 + f.x1) / 2, y: f.y - 50 }; toys = []; releaseButterfly(); visits++;
    if (surfaceAt(it().x, it().y) !== f) k.fail('The butterfly must appear on the screen with the cursor');
    releaseButterfly(); if (toys.length !== 1) k.fail('One butterfly at a time');
    let t = 0;
    for (; it() && t < 200; t += k.step) { if (t > 60) env.active = null; watch(it()); if (i === 5 && t > 3 && t < 3.02) { it().x += 9000; settleToys(); } updateToys(k.step); } // and its screen being unplugged
    if (it()) k.fail('The butterfly must leave in the end');
  }
  env.active = null; env.cursor = { x: -1, y: -1 };
  if (been.size !== floors.length) k.fail(`The butterfly must get to every screen it can, not just ${[...been]}`);
  if (!perches.has('floor') || !perches.has('window')) k.fail(`The butterfly must land on floors and windows, not just ${[...perches]}`);
  // The cat is after it, and leaps, on every screen.
  const did = new Set(); let leaps = 0, caught = 0;
  settings.interest = 4;
  for (const f of floors) {
    k.pose((f.x0 + f.x1) / 2, f.y, 'sit', { dur: 0.2 }); toys = [{ kind: 'butterfly', x: cat.x + 120 * u, y: f.y - 90 * u, vx: 0, vy: 0, look: f.id % 4, life: 22, age: 0, rest: 0, scare: 0, goal: null }];
    let before = '';
    k.run('Chasing the butterfly', 45, () => !it(), () => {
      if (it()) watch(it());
      did.add(cat.state); if (cat.state === 'jump' && before !== 'jump' && cat.after) leaps++;
      before = cat.state;
      if (cat.state === 'creep' && cat.stateTime > 0.3) k.snap('Creeping up on it');
      if (cat.state === 'jump' && cat.after && cat.swat > 0.15) k.snap('So close!');
      if (cat.state === 'nosed') noses++;
    });
  }
  for (const state of ['flutter', 'creep', 'ready', 'jump']) if (!did.has(state)) k.fail(`The cat must ${state} after the butterfly, not just ${[...did].join('/')}`);
  if (leaps < 4) k.fail(`The cat must keep leaping at the butterfly, not ${leaps} times`);
  // It lands on the nose of a cat that sits still, which stares at it and sneezes. Both ways round, the nose is where it is drawn.
  settings.interest = 3;
  for (const dir of [1, -1]) {
    k.pose(middle, home.y, 'sit', { dir, dur: 60 }); toys = [{ kind: 'butterfly', x: middle + dir * 150 * u, y: home.y - 200 * u, vx: 0, vy: 0, look: 1, life: 60, age: 1, rest: 0, scare: 0, goal: null }];
    update(k.step); Object.assign(it(), { goal: { ...catArt.nose(cat), nose: cat } });
    k.run('On its nose', 15, () => cat.state === 'nosed' && cat.stateTime > 1.2); k.snap('Keep still...');
    const n = catArt.nose(cat); if (Math.hypot(it().x - n.x, it().y - n.y) > 1 || !catArt.hit(cat, n.x, n.y)) k.fail('The butterfly must sit on the nose');
    k.run('Sneeze', 8, () => cat.state === 'nosed' && cat.stateTime > cat.dur - 0.42); k.snap('ATCHOO!');
    k.run('Bless you', 3, () => cat.state === 'lick');
  }
  // Visits of its own accord: only by day, to someone who is there, with a cat who'd care.
  toys = []; Math.random = () => 0;
  for (const [change, set] of [[{ idle: 100 }, {}], [{}, { interest: 1 }], [{ hour: 23 }, { nightSleep: true }]]) {
    const was = [env, settings]; env = { ...env, ...change }; settings = { ...settings, ...set }; visitors(1); [env, settings] = was;
    if (it()) k.fail(`No butterfly may turn up with ${JSON.stringify({ ...change, ...set })}`);
  }
  visitors(1); if (!it()) k.fail('A butterfly must turn up by itself now and then');
  Math.random = rolls;
  return { frames: k.frames, checked: k.checked, flown, visits, leaps, png: k.sheet() };
}

// Break reminders: only if asked for, only when due, wherever you are, and taken back as soon as you take the hint.
function checkBreaks(k) {
  const { s, u, middle, home, floors } = k, quiet = Math.random;
  settings.breakMinutes = 0; settings.interest = 0; working = 0; reminder = null; clocked = Date.now();
  k.pose(middle, home.y, 'sit');
  // The clock: off, on, away from the desk, and asleep.
  const tick = (seconds) => { clocked -= seconds * 1000; clockIn(); };
  tick(100); if (working) k.fail('Time must not be counted unless reminders are on');
  settings.breakMinutes = 30;
  for (let i = 0; i < 10; i++) tick(100); if (Math.round(working) !== 1000) k.fail(`Time at the computer must add up, not come to ${working}`);
  tick(400); if (working) k.fail('A computer that has been asleep means a break');
  tick(100); env.idle = 200; tick(1); if (working) k.fail('Three minutes away is a break');
  env.idle = 0; working = 29 * 60;
  k.run('Not due yet', 2, () => cat.stateTime > 0 && cat.t > 1.9); if (reminder) k.fail('The cat must not ask before a break is due');
  // Every screen, even one it has to climb to, at any interest level. The whole bubble is on that screen, over the cat's head.
  const seen = { left: 0, top: 0 }, bubble = props.bubble;
  props.bubble = (x, text, bx, by, shown, area) => {
    bubble(x, text, bx, by, shown, area);
    const c = document.createElement('canvas'); c.width = area.x1 - area.x0 + 100; c.height = 460; const y = c.getContext('2d', { willReadFrequently: true }), oy = Math.max(area.top, by - 300) - 50;
    y.translate(50 - area.x0, -oy); bubble(y, text, bx, by, 1, area); const d = y.getImageData(0, 0, c.width, c.height).data;
    let drawn = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) { const px = (i >> 2) % c.width + area.x0 - 50, py = Math.floor((i >> 2) / c.width) + oy; drawn++; if (px < area.x0 || px >= area.x1 || py < area.top || py >= area.bottom) k.fail(`The bubble must stay on the screen (${px}, ${py})`); }
    if (drawn < 3000) k.fail('The bubble must say something'); seen.left++;
  };
  for (const [i, f] of floors.entries()) for (const x of [f.x0 + 20, f.x1 - 20]) {
    settings.interest = i % 2 ? 0 : 4; k.pose(middle, home.y, i % 2 ? 'sleep' : 'walk', { dur: 60 }); toys = []; reminder = null; working = 31 * 60;
    env.cursor = { x, y: f.y - 200 };
    k.run('Coming to remind you', 80, () => cat.state === 'remind' && cat.stateTime > 1.5 && reminder.shown === 1);
    if (surfaceAt(cat.x, cat.y) !== f) k.fail(`The cat must remind you on the screen you are using (${f.id}), not at ${cat.x}, ${cat.y}`);
    if (Math.abs(cat.rig.front[0]) > 0.3 || Math.abs(cat.rig.rear[0]) > 0.3) k.fail('The cat must turn to face you');
    k.snap(x < middle ? 'Time for a stretch?' : 'By the edge');
    scene(document.createElement('canvas').getContext('2d'), 0);
  }
  if (seen.left < floors.length * 2) k.fail('The bubble must be drawn');
  const shows = k.run('Like this', 12, () => cat.state === 'stretch' && cat.stateTime > 1.2, () => {}); k.snap('Like this');
  k.run('Still waiting', 6, () => cat.state === 'remind' && cat.stateTime > 1);
  // Ignored, it gives up and asks again in ten minutes; answered, it starts the clock again.
  const over = (label, seconds, expected) => { k.run(label, seconds, () => !reminder); if (Math.abs(working - expected) > 5) k.fail(`${label}: ${working}s on the clock, not ${expected}`); };
  over('Ignored', 70, 20 * 60);
  const again = () => { env.idle = 0; working = 31 * 60; settings.interest = 3; k.pose(middle, home.y, 'sit'); env.cursor = { x: middle + 40 * u, y: home.y - 300 }; k.run('Asking', 20, () => cat.state === 'remind' && cat.stateTime > 1); };
  again(); pat(); if (cat.state !== 'sit' || !(cat.blink > 0)) k.fail('A click on the cat must do as an answer'); over('Answered with a click', 2, 0);
  again(); k.run('Answered with a stroke', 6, () => cat.state === 'petted', (t) => k.point(cat.x + Math.sin(t * 9) * 7 * s, cat.y - 22 * s)); over('Stroked', 2, 0);
  pointer = null; env.cursor = { x: -1, y: -1 }; updateHover();
  again(); env.idle = 60; over('Gone for a stretch', 2, 0);
  again(); settings.breakMinutes = 0; over('Switched off', 2, 0); settings.breakMinutes = 30;
  // From on top of the window you're working in, and out of its box.
  settings.interest = 2; env.active = { x: middle - 400 * u, y: home.y - 300 * u, width: 800 * u, height: 300 * u }; working = 31 * 60; env.cursor = { x: middle, y: home.y - 100 };
  k.pose(middle, env.active.y, 'loaf', { onWindow: true }); k.run('From the window', 10, () => cat.state === 'remind' && cat.onWindow); reminder = null; env.active = null;
  toys = [{ kind: 'box', x: middle, y: home.y, vy: 0, land: 0, rustle: 0 }]; k.pose(middle, home.y, 'sit', { inBox: toys[0] }); getComfy(); working = 31 * 60;
  k.run('Out of the box to remind you', 12, () => cat.state === 'remind' && !cat.inBox);
  props.bubble = bubble; reminder = null; working = 0; settings.breakMinutes = 0; Math.random = quiet;
  return { frames: k.frames, checked: k.checked, png: k.sheet() };
}

// Presents: a toy mouse, carried to the cursor on whichever screen it is and left there. And the Christmas bauble.
function checkPresents(k) {
  const { s, u, middle, home, floors } = k, it = () => toyOf('mouse');
  settings.interest = 3; reminder = null;
  const whole = (m) => { const f = surfaceAt(m.x, m.y); return m.x - 7 * s >= f.x0 && m.x + 7 * s <= f.x1 && m.y - 5 * s >= f.top && m.y <= f.y; };
  for (const [i, f] of floors.entries()) for (const x of [f.x0 + 15, (f.x0 + f.x1) / 2]) {
    k.pose(middle, home.y, 'sit', { dur: 0.1 }); toys = []; giftIn = 0; env.cursor = { x, y: f.y - 150 };
    const did = k.run('Fetching a present', 90, () => it() && cat.state === 'smug' && cat.stateTime > 1, () => {
      if (cat.gift && cat.state === 'bring' && cat.stateTime > 0.8) k.snap('Look what I found');
      if (cat.gift && cat.state === 'find' && cat.gift.age > 0.3) k.snap('What have we here?');
    });
    for (const state of ['find', 'bring', 'give']) if (!did.has(state)) k.fail(`The cat must ${state} its present, not just ${[...did].join('/')}`);
    const m = it(); if (surfaceAt(m.x, m.y) !== f || m.y !== f.y || !whole(m) || cat.gift) k.fail(`The present must be left on the cursor's screen, all of it in view (${m.x}, ${m.y})`);
    if (Math.abs(m.x - x) > 130 * u && x > f.x0 + catArt.padding) k.fail(`The present must be left near the cursor, not ${Math.abs(m.x - x)} away`);
    if (giftIn < 600) k.fail('Presents must be a rare treat');
    k.snap('For you!');
  }
  for (let t = 0; t < 46; t += 0.25) updateToys(0.25); if (it()) k.fail('A present must be cleared away in the end');
  // Not to an empty chair, nor by an aloof cat, nor at night.
  for (const [change, set] of [[{ idle: 100 }, {}], [{}, { interest: 1 }], [{ hour: 23 }, { nightSleep: true }]]) {
    const was = [env, settings]; env = { ...env, ...change }; settings = { ...settings, ...set }; giftIn = 50; giftTime(10); [env, settings] = was;
    if (giftIn !== 50) k.fail(`No presents with ${JSON.stringify({ ...change, ...set })}`);
  }
  grateful(); if (giftIn > 120) k.fail('A cat that has been made a fuss of must want to say thank you');
  // Picked up with a present in its mouth, it drops it; and a present left on a screen that goes is moved to one that's there.
  k.pose(middle, home.y, 'bring', { gift: { look: 1, age: 1 } }); toys = []; env.cursor = { x: middle + 600 * u, y: home.y - 100 };
  for (let i = 0; i < 10; i++) update(k.step);
  setState('sit', 9); update(k.step); if (cat.gift || !it()) k.fail('A cat that gives up on its errand must drop the present');
  k.run('Dropped', 2, () => it().y === home.y && !it().vy);
  it().x = env.width + 4000; settleToys(); if (!whole(it())) k.fail('A present must not be lost when the screens change');
  k.pose(middle, home.y, 'bring', { gift: { look: 1, age: 1 } }); placeCat(); if (cat.gift) k.fail('A summoned cat leaves its present behind');
  // The bauble is a ball like any other, only shinier.
  toys = []; giftIn = Infinity; env.cursor = { x: middle, y: home.y - 100 }; settings.interest = 4;
  toss('bauble'); if (toys[0]?.look !== 'bauble' || toys[0].kind !== 'yarn') k.fail('A bauble must be tossed in like a ball');
  k.pose(middle - 200 * u, home.y, 'sit', { dur: 0.3 }); Object.assign(toys[0], { y: home.y - 200, vx: 0 }); let hit = false;
  k.run('Batting the bauble', 25, () => hit, () => { if (cat.swat > 0.1 && toys[0] && Math.hypot(toys[0].x - cat.x, toys[0].y - cat.y) < 90 * u) { hit = true; k.snap('Bauble!'); } });
  toys = []; giftIn = 1800;
  return { frames: k.frames, checked: k.checked, png: k.sheet() };
}

// Two cats: they come and go as asked, keep each other company, share, and don't sit on top of one another.
function checkFriends(k) {
  const { s, u, middle, home, floors } = k, [first] = cats, start = { ...settings }, quiet = Math.random;
  settings.scale = s;
  const invite = (id) => receiveSettings({ ...settings, friend: id });
  const both = (gap, state = 'sit', extra = {}) => { game = null; crowded = 0; toys = []; reminder = null; giftIn = Infinity; k.pose(middle - gap / 2, home.y, state, { dir: 1, ...extra }, cats[0]); k.pose(middle + gap / 2, home.y, state, { dir: -1, ...extra }, cats[1]); };
  invite('domino'); let second = cats[1];
  if (cats.length !== 2 || cat !== first || !second.coat || first.coat) k.fail('Choosing a second cat must bring one');
  k.run('Dropping in', 4, () => !second.air && second.y === floorAt(second.x, second.y));
  const coat = second.coat; invite('patches'); if (cats[1] !== second || second.coat === coat) k.fail('A different second cat must be the same cat in another coat');
  invite('domino');
  // Summoned anywhere, both are there, side by side.
  for (const f of floors) for (const x of [f.x0 + catArt.padding, (f.x0 + f.x1) / 2, f.x1 - catArt.padding]) {
    placeCats({ x, y: f.y }); k.visible('Summoned');
    if (cats.some((c) => surfaceAt(c.x, c.y) !== f || c.y !== f.y) || Math.abs(first.x - second.x) < 30 * s) k.fail(`Both cats must come when called (${first.x}, ${second.x})`);
  }
  // Each thing they do together, from saying hello to the end of it, with both in view all the way.
  settings.interest = 3;
  const did = new Set(), watch = () => { for (const c of cats) did.add(c.state); };
  for (const [kind, roll] of [['tag', 0.1], ['spar', 0.5], ['groom', 0.9]]) {
    both(500 * u, 'sit', { dur: 0.3 }); second.dur = 60; sociableIn = 0; Math.random = () => 0.05;
    k.run('Saying hello', 25, () => game?.kind === 'greet' && first.stateTime > 1 && !first.vx, watch);
    Math.random = quiet; k.snap('Hello!', { x: (first.x + second.x) / 2, y: home.y });
    const noses = cats.map((c) => catArt.nose(c)); if (Math.hypot(noses[0].x - noses[1].x, noses[0].y - noses[1].y) > 7 * s) k.fail(`They must touch noses, not stop ${Math.round(Math.hypot(noses[0].x - noses[1].x, noses[0].y - noses[1].y) / s)} units apart`);
    if (first.dir === second.dir) k.fail('Two cats saying hello must face each other');
    Math.random = () => roll; for (let t = 0; t < 3 && game?.kind === 'greet'; t += k.step) update(k.step); Math.random = quiet;
    if (game?.kind !== kind) k.fail(`They must go on to ${kind}, not ${game?.kind}`);
    let swaps = 0, was = first.state, leapt = 0; const paws = new Map();
    k.run(`Playing ${kind}`, 30, () => !game || game.kind !== kind, () => {
      watch(); if (kind === 'tag' && first.state !== was && ['tag', 'flee'].includes(first.state) && ['tag', 'flee'].includes(was)) swaps++; was = first.state;
      const centre = { x: (first.x + second.x) / 2, y: home.y };
      if (kind === 'tag' && game?.kind === kind) { if (first.air || second.air) { leapt++; if (Math.abs(first.x - second.x) < 20 * s) k.snap('Over the top', centre); } else if (first.vx && second.vx && first.stateTime > 0.8) k.snap('Tag', centre); }
      for (const c of cats) { const now = c.state === 'spar' && c.rig.key === 'spar' ? { x: c.rig.pose.fnx, y: c.rig.pose.fny } : null, last = paws.get(c); if (now && last && Math.hypot(now.x - last.x, now.y - last.y) > 17) k.fail('A boxing cat\'s paw must swing, not jump'); paws.set(c, now); }
      if (first.state === 'spar' && first.stateTime > 1 && first.rig.pose.fny < -18 && first.rig.mix === 1) k.snap('Boxing', centre);
      if (first.state === 'groom' && first.stateTime > 2) k.snap('Hold still', centre);
    });
    if (kind === 'tag' && !swaps) k.fail('Somebody must get caught');
    if (!game && cats.some((c) => ['greet', 'groom', 'groomed', 'spar', 'tag', 'flee'].includes(c.state))) k.fail(`Both must stop when ${kind} is over`);
  }
  for (const state of ['visit', 'greet', 'tag', 'flee', 'jump', 'spar', 'groom', 'groomed']) if (!did.has(state)) k.fail(`Two cats must ${state}, not just ${[...did].join('/')}`);
  // Cornered: over the top.
  both(120 * u); second.x = home.x1 - catArt.padding - 4; first.x = second.x - 300 * u; game = { kind: 'tag', lead: second, other: first, left: 9, floor: home }; as(second, () => setState('flee', Infinity)); as(first, () => setState('tag', Infinity));
  k.run('Cornered', 6, () => second.x < first.x && !second.air && second.y === home.y, () => { if (second.air && Math.abs(first.x - second.x) < 20 * s) k.snap('Over the top', { x: second.x, y: home.y }); });
  // Any of it stops at once for a hand, a toy, a change of screens, or one of them being sent home.
  const interrupt = (label, act) => { both(PAWS * s); game = { kind: 'spar', lead: first, other: second, left: 60, floor: home }; for (const c of cats) as(c, () => setState('spar', Infinity)); for (let i = 0; i < 20; i++) update(k.step); act(); for (let i = 0; i < 4; i++) update(k.step); if (game || cats.some((c) => c.state === 'spar')) k.fail(`${label} must stop the game`); };
  interrupt('Picking one up', () => { env.cursor = { x: second.x, y: second.y - 20 * s }; as(second, pickUp); }); as(second, putDown); env.cursor = { x: -1, y: -1 };
  interrupt('Dinner', () => toss('food')); interrupt('A new screen', () => placeCats());
  interrupt('Going home', () => invite(null)); if (cats.length !== 1 || cat !== first) k.fail('Choosing none must send the second cat home');
  invite('domino'); second = cats[1];
  // Dinner for two: one each side, and the food goes down steadily until it's gone.
  both(700 * u); first.dur = second.dur = 0.2; toss('food'); toyOf('food').x = middle + 60 * u; const bowl = toyOf('food');
  let level = 5, together = 0;
  k.run('Dinner for two', 40, () => !toyOf('food'), () => {
    const now = Math.max(0, bowl.food - bowl.bite); if (now > level + 1e-6 || now < level - 0.1) k.fail(`The food must go down steadily, not from ${level} to ${now}`); level = now;
    if (cats.every((c) => c.state === 'eat')) { together += k.step; if ((first.x < bowl.x) === (second.x < bowl.x)) k.fail('Two cats must eat from opposite sides'); if (together > 1.2) k.snap('Dinner for two', bowl); }
  });
  if (together < 2) k.fail('Two cats must eat together');
  // Two in the same place make room for each other.
  for (const x of [middle, home.x0 + catArt.padding, home.x1 - catArt.padding]) {
    both(0); first.x = second.x = x; settings.interest = 0;
    k.run('Making room', 10, () => Math.abs(first.x - second.x) > 40 * s);
  }
  // Off to see the other on the screen above; and a nap together, one's head on the other's back.
  settings.interest = 4; const above = floors.reduce((a, b) => (b.y < a.y ? b : a));
  both(500 * u); Object.assign(second, { x: (above.x0 + above.x1) / 2, y: above.y }); game = { kind: 'visit', lead: first, other: second, left: 60 }; as(first, () => setState('visit', Infinity));
  if (!k.run('Visiting upstairs', 60, () => game?.kind === 'greet', () => { if (game) game.left = 30; }).has('climb')) k.fail('A cat must climb to see its friend');
  settings.interest = 2; env.idle = 100;
  for (const [x, dir] of [[middle, 1], [middle, -1], [home.x0 + catArt.padding + 10, 1], [home.x1 - catArt.padding - 10, 1]]) {
    both(400 * u); Object.assign(second, { x, dir, state: 'sleep', dur: Infinity }); first.x = x + (x > middle ? -300 : 300) * u; as(first, () => nap(60));
    if (!k.run('A nap together', 25, () => first.state === 'sleep' && first.stateTime > 1.5, () => { second.state = 'sleep'; }).has('snuggle')) k.fail('A sleepy cat must join its friend');
    const gap = Math.abs(first.x - second.x) / s; if (gap < 15 || gap > 30 || first.dir !== second.dir) k.fail(`They must sleep in a heap the same way round, not ${gap} units apart`);
    const head = first.dir * (second.x - first.x) > 0 ? first : second; if (frontFirst()[0] !== head) k.fail('A head must rest on the other\'s back, not behind it');
    k.snap('Nap time', { x: (first.x + second.x) / 2, y: home.y });
  }
  env.idle = 0;
  // Left to themselves with everything to play with: always in view, and never in a heap for long unless they mean it.
  settings.interest = 4; both(300 * u); sociableIn = 0; let heap = 0, seconds = 0;
  for (let t = 0; t < 40; t += k.step) {
    if (Math.abs(t - 12) < k.step / 2) toss('yarn'); if (Math.abs(t - 22) < k.step / 2) { toys = []; toss('box'); } if (Math.abs(t - 30) < k.step / 2) toss('butterfly');
    update(k.step); k.visible('Two cats at large'); seconds += k.step;
    heap = first.y === second.y && !first.vx && !second.vx && !game && !first.inBox && !second.inBox && cats.every((c) => ['sit', 'loaf', 'lick', 'smug'].includes(c.state)) && Math.abs(first.x - second.x) < 25 * s ? heap + k.step : 0;
    if (heap > 5) k.fail('Two cats must not sit on top of each other');
  }
  // A click finds whichever is in front, and only that one is picked up.
  both(0); second.x = first.x + 20 * s; inFront = second; const n = catArt.nose(second); if (catAt(n.x, n.y) !== second) k.fail('The cat in front must be the one you touch');
  receiveSettings({ ...start, friend: null }); game = null; inFront = null;
  return { frames: k.frames, checked: k.checked, png: k.sheet() };
}

// The purr is silent unless it is turned on, only plays for a contented cat, and stops when the fuss does.
function checkPurr(k) {
  const audio = window.AudioContext, made = [];
  const param = () => ({ value: 0, setTargetAtTime(v) { this.value = v; } });
  window.AudioContext = class {
    constructor() { made.push(this); this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    createBuffer(channels, length) { return { copyToChannel: (data) => { this.data = data; this.length = length; } }; }
    createBufferSource() { return { connect: (to) => to, start: () => { this.started = true; } }; }
    createGain() { this.gain = param(); return { gain: this.gain, connect: () => this.destination }; }
    close() { this.state = 'closed'; } suspend() { this.state = 'suspended'; } resume() { this.state = 'running'; }
  };
  try {
    const fuss = () => { k.pose(k.middle, k.home.y, 'sit'); Object.assign(cat, { state: 'petted', bliss: 1, patience: 20, unstroked: 0, huff: 0 }); };
    fuss(); update(k.step);
    if (made.length) k.fail('The cat must be silent unless purring is turned on');
    settings = { ...settings, purr: true };
    k.pose(k.middle, k.home.y, 'sit'); update(k.step);
    if (made.length) k.fail('Only a contented cat purrs');
    fuss(); update(k.step);
    const [purring] = made;
    if (!purring?.started || !(purring.gain.value > 0.1)) k.fail('A stroked cat must purr');
    if (![...purring.data].every((v) => Math.abs(v) <= 1)) k.fail('The purr must not clip');
    k.pose(k.middle, k.home.y, 'sit');
    for (let t = 0; t < 3; t += k.step) { cat.state = 'sit'; cat.stateTime = 0; update(k.step); }
    if (purring.gain.value !== 0 || purring.state !== 'suspended' || made.length !== 1) k.fail('The purr must stop, and the sound device be let go, when the fuss is over');
    purr.off();
    if (purring.state !== 'closed') k.fail('Turning purring off must close the sound device');
    return {};
  } finally { purr.off(); window.AudioContext = audio; }
}

const checks = { friends: checkFriends, breaks: checkBreaks, presents: checkPresents, butterfly: checkButterfly, box: checkBox, touch: checkTouch, purr: checkPurr };
// The code that runs one of the checks in the page, with the cat at the given size.
const code = (name, scale, projection) => `(() => {
  const previous = catArt.scale;
  catArt.setScale(${scale});
  const k = (${kit.toString()})(${JSON.stringify(projection ?? null)});
  try { return (${checks[name].toString()})(k); }
  catch (error) { return { error: error.message || String(error) }; }
  finally { k.restore(); catArt.setScale(previous); }
})()`;
module.exports = { code };
