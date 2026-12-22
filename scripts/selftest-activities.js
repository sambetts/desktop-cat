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
      Object.assign(one, blank, { x, y, state, dur: 60, ...extra }); transit.delete(one);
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

const checks = { touch: checkTouch, purr: checkPurr };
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
