// Smoke test: electron scripts/selftest.js
const assert = require('node:assert/strict');
const { app, BrowserWindow, Menu, Tray, screen, dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const activities = require('./selftest-activities.js');
const multiMonitor = process.argv.includes('--multi-monitor');
// --part=core, climbing, activities, company or friends runs just that much of it, so the parts can run side by side.
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7), runs = (name) => !part || part === name;
const mixedDpi = multiMonitor && process.platform === 'win32';
// Never read or overwrite the real user's settings and custom cats; start every run from defaults.
const userData = path.join(require('os').tmpdir(), `desktop-cat-selftest${part ? `-${part}` : ''}`);
fs.rmSync(path.join(userData, 'settings.json'), { force: true });
app.setPath('userData', userData);
const output = process.env.CAT_TEST_OUTPUT_DIR || app.getPath('temp');
fs.mkdirSync(output, { recursive: true });
let simulatedDisplays, simulatedCursor, trayMenu, simulatedActiveBounds;
if (mixedDpi) {
  try {
    const activeWin = require.resolve('active-win');
    require(activeWin);
    simulatedActiveBounds = { x: 200, y: 300, width: 900, height: 600 };
    require.cache[activeWin].exports = async () => ({ bounds: simulatedActiveBounds, owner: { processId: process.pid + 1, name: 'Selftest' }, title: 'Selftest' });
  } catch {}
}
if (multiMonitor) {
  app.whenReady().then(() => {
    const rect = ([x, y, width, height]) => ({ x, y, width, height });
    const display = (id, bounds, scaleFactor, physical = bounds, inset = 0) => ({
      id, bounds: rect(bounds), workArea: { ...rect(bounds), height: bounds[3] - inset }, scaleFactor, physical: rect(physical),
    });
    simulatedDisplays = mixedDpi ? [
      display(4, [711, -1080, 1920, 1080], 1, [1067, -1080, 1920, 1080]),
      display(2, [-1080, 0, 1080, 1920], 1),
      display(1, [0, 0, 2560, 1440], 1.5, [0, 0, 3840, 2160], 48),
      display(3, [2560, 0, 1080, 1920], 1, [3840, 0, 1080, 1920]),
    ] : [
      display(4, [450, -450, 800, 450], 1, undefined, 48), display(2, [-450, 0, 450, 800], 1, undefined, 48),
      display(1, [0, 0, 1600, 900], 1, undefined, 48), display(3, [1600, 0, 450, 800], 1, undefined, 48),
    ];
    simulatedCursor = mixedDpi ? { x: 1280, y: 696 } : { x: 800, y: 400 };
    screen.getAllDisplays = () => simulatedDisplays;
    screen.getPrimaryDisplay = () => simulatedDisplays.find((d) => d.id === 1);
    screen.getCursorScreenPoint = () => simulatedCursor;
    screen.getDisplayNearestPoint = (p) => simulatedDisplays.find(({ bounds: b }) =>
      p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height) || screen.getPrimaryDisplay();
    if (mixedDpi) {
      const overlap = (a, b) => Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
        Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
      const matching = (r, physical) => simulatedDisplays.reduce((a, b) => overlap(r, b[physical ? 'physical' : 'bounds']) > overlap(r, a[physical ? 'physical' : 'bounds']) ? b : a);
      screen.dipToScreenRect = (window, r) => {
        const d = window ? screen.getPrimaryDisplay() : matching(r, false);
        return {
          x: Math.round(d.physical.x + (r.x - d.bounds.x) * d.scaleFactor),
          y: Math.round(d.physical.y + (r.y - d.bounds.y) * d.scaleFactor),
          width: Math.round(r.width * d.scaleFactor), height: Math.round(r.height * d.scaleFactor),
        };
      };
      screen.screenToDipRect = (window, r) => {
        const d = window ? screen.getPrimaryDisplay() : matching(r, true);
        return {
          x: Math.round(d.bounds.x + (r.x - d.physical.x) / d.scaleFactor),
          y: Math.round(d.bounds.y + (r.y - d.physical.y) / d.scaleFactor),
          width: Math.round(r.width / d.scaleFactor), height: Math.round(r.height / d.scaleFactor),
        };
      };
      screen.dipToScreenPoint = (p) => {
        const d = screen.getDisplayNearestPoint(p);
        return {
          x: Math.round(d.physical.x + (p.x - d.bounds.x) * d.scaleFactor),
          y: Math.round(d.physical.y + (p.y - d.bounds.y) * d.scaleFactor),
        };
      };
    }
  });
}
app.whenReady().then(() => {
  const setContextMenu = Tray.prototype.setContextMenu;
  Tray.prototype.setContextMenu = function (menu) { trayMenu = menu; return setContextMenu.call(this, menu); };
});
let loginItems = 0;
app.setLoginItemSettings = () => { loginItems++; };
require('../main.js');

function checkSprites(scale = 3) {
  const s = scale, image = document.createElement('canvas');
  image.width = 72 * s; image.height = 54 * s;
  const pixels = image.getContext('2d', { willReadFrequently: true });
  const render = (overrides = {}, options) => {
    pixels.clearRect(0, 0, image.width, image.height);
    catArt.draw(pixels, { x: 36 * s, y: 50 * s, t: 0, state: 'sit', vx: 0, vy: 0, dir: 1, air: false, swat: 0, ...overrides }, options);
    return pixels.getImageData(0, 0, image.width, image.height).data;
  };
  const same = (a, b) => a.every((v, i) => v === b[i]);
  const right = render(), left = render({ dir: -1 });
  // Smooth edges may round differently either way round, but nothing may move or change colour.
  let unmirrored = 0;
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const a = (y * image.width + x) * 4, b = (y * image.width + image.width - 1 - x) * 4;
    if ([0, 1, 2].some((c) => Math.abs(right[a + c] * right[a + 3] - left[b + c] * left[b + 3]) > 48 * 255)) unmirrored++;
  }
  if (unmirrored > 4 * s) throw new Error(`Facing left must mirror the cat (${unmirrored} pixels differ)`);
  if (!same(right, render({ x: 36 * s + 0.25, y: 50 * s + 0.25 }))) throw new Error('Fractional movement must snap to whole pixels');
  if (same(render({ state: 'walk', vx: 60 }), render({ state: 'walk', vx: 60, t: 0.125 }))) throw new Error('Walking must animate');
  const climb = { state: 'climb', vy: -60, x: 53 * s, y: 52 * s };
  if (same(render(climb), render({ ...climb, t: 0.125 }))) throw new Error('Climbing must animate');

  const poses = [
    ['Sitting', {}], ['Walking', { state: 'walk', vx: 20 * s }], ['Next step', { state: 'walk', vx: 20 * s, t: 0.125 }],
    ['Jumping', { state: 'jump', air: true, vy: -200 }], ['Stretching', { state: 'stretch' }],
    ['Grooming', { state: 'lick' }], ['Sleeping', { state: 'sleep' }], ['Smug', { state: 'smug' }],
    ['Swatting', { swat: 0.4 }], ['Eating', { state: 'eat' }], ['Climbing', climb],
    ['Stalking', { state: 'stalk', vx: 10 * s }], ['Wiggling', { state: 'ready', t: 0.1 }], ['Loafing', { state: 'loaf' }],
    ['Kneading', { state: 'settle', stateTime: 2.2 }], ['Yawning', { state: 'stretch', stateTime: 1 }],
    ['Slow blink', { blink: 0.7 }], ['Chattering', { watch: true, t: 0.125, look: { x: 0, y: -400 } }],
    ['Watching', { look: { x: -200, y: -300 } }], ['Trotting', { state: 'walk', vx: 75 * s }], ['Galloping', { state: 'zoom', vx: 170 * s }],
    ['Landing', { state: 'jump', air: true, vy: 200 * s }], ['Turning round', { state: 'settle', stateTime: 0.2 }],
    ['Stroked', { state: 'petted' }], ['Had enough', { state: 'petted', huff: 1, low: true }], ['Belly rub', { state: 'belly' }], ['Bunny kicks', { state: 'belly', kick: 1 }],
    ['Sniffing', { state: 'sniff' }], ['Finding a present', { state: 'find' }], ['Touching noses', { state: 'greet' }], ['Washing', { state: 'groom', stateTime: 1 }], ['Being washed', { state: 'groomed' }], ['On its nose', { state: 'nosed', dur: 60, stateTime: 1 }], ['Picked up', { state: 'held', stateTime: 0.2, y: 40 * s }], ['Swinging', { state: 'held', stateTime: 4, swing: 0.4, y: 40 * s }],
    ['Batting', { state: 'bat', paw: { x: 20 * s, y: -10 * s } }], ['Paw raised', { state: 'bat', paw: { x: 18 * s, y: -26 * s } }],
  ];
  const atlas = document.createElement('canvas');
  atlas.width = image.width * 5; atlas.height = image.height * Math.ceil(poses.length / 5);
  const sheet = atlas.getContext('2d');
  const unique = new Set();
  for (const [i, [label, pose]] of poses.entries()) {
    const data = render(pose, { extras: false });
    let drawn = 0, solid = 0;
    for (let p = 3; p < data.length; p += 4) { if (data[p]) drawn++; if (data[p] === 255) solid++; }
    if (solid < 1000 * s * s / 9) throw new Error(`${label}: missing sprite`);
    const seen = new Uint8Array(image.width * image.height), pending = [data.findIndex((v, i) => i % 4 === 3 && v) >> 2];
    let connected = 0;
    while (pending.length) {
      const p = pending.pop();
      if (seen[p]) continue;
      seen[p] = 1; connected++;
      const x = p % image.width, y = Math.floor(p / image.width);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, next = ny * image.width + nx;
        if (nx >= 0 && nx < image.width && ny >= 0 && ny < image.height && !seen[next] && data[next * 4 + 3]) pending.push(next);
      }
    }
    if (connected !== drawn) throw new Error(`${label}: limbs must stay connected to the cat`);
    // The cat is clipped to the box used to keep it on screen. All the way through every pose it must fit without
    // the clip having anything to cut off (bar the faint edge of an outline).
    const at = { x: pose.x ?? 36 * s, y: pose.y ?? 50 * s }, box = catArt.box({ dir: 1, ...pose, ...at });
    for (let t = 0; t < 4.2; t += s === 3 ? 0.1 : 0.7) {
      const loose = render({ ...pose, t, stateTime: (pose.stateTime || 0) + (pose.state === 'lick' ? t : t % 1) }, { clip: false });
      for (let p = 3; p < loose.length; p += 4) {
        const x = (p >> 2) % image.width, y = Math.floor((p >> 2) / image.width);
        if (loose[p] > 100 && (x < box.left || x >= box.right || y < box.top || y >= box.bottom)) {
          throw new Error(`${label} at ${t.toFixed(1)}s: pixel (${x}, ${y}) is outside the box used to keep the cat on screen`);
        }
      }
    }
    render(pose);
    unique.add(image.toDataURL());
    const x = i % 5 * image.width, y = Math.floor(i / 5) * image.height;
    sheet.fillStyle = i % 2 ? '#202735' : '#f5eee1'; sheet.fillRect(x, y, image.width, image.height);
    sheet.fillStyle = i % 2 ? '#f5eee1' : '#362c40'; sheet.font = '13px sans-serif'; sheet.fillText(label, x + 12, y + 20);
    sheet.drawImage(image, x, y);
  }
  if (unique.size !== poses.length) throw new Error('Behaviour poses must be visually distinct');
  return { poses: poses.length, png: atlas.toDataURL('image/png').split(',')[1] };
}

// Moving like a cat: planted paws grip the floor, and no change of mind makes the cat jump from one pose to another.
function checkMotion() {
  const saved = { cat: { ...cat }, env, settings, toys }, s = catArt.scale, step = 1 / 60;
  const joints = ['p', 'c', 'h', 'fn', 'ff', 'hn', 'hf'];
  const pose = (extra) => Object.assign(cat, { x: 1500, y: 900, vx: 0, vy: 0, dir: 1, state: 'sit', stateTime: 0, dur: 1000, air: false, onWindow: false, ignoreWin: false, swat: 0,
    climb: null, pounce: null, leap: null, look: null, blink: 0, bat: null, paw: null, pace: 0, rig: null, ...extra });
  try {
    env = { ...env, cursor: { x: -1, y: -1 }, active: null, typing: false, idle: 0, hour: 12, width: 6000, height: 1000, floors: [{ id: 1, primary: true, x0: 0, x1: 6000, top: 0, y: 900 }] };
    toys = [];
    let planted = 0;
    for (const interest of [1, 3, 4]) {
      settings = { ...settings, interest, nightSleep: false };
      pose({ state: 'walk' });
      for (let i = 0; i < 90; i++) update(step); // up to speed
      const grip = {};
      for (let i = 0; i < 180; i++) {
        update(step);
        const p = cat.rig.pose;
        for (const paw of ['fn', 'ff', 'hn', 'hf']) {
          if (p[`${paw}y`] < -0.001) { delete grip[paw]; continue; }
          const x = cat.x + cat.dir * p[`${paw}x`] * s;
          grip[paw] ??= x;
          if (Math.abs(x - grip[paw]) > 0.4 * s) throw new Error(`A planted paw slid ${(Math.abs(x - grip[paw]) / s).toFixed(2)} units at interest ${interest}`);
          planted++;
        }
      }
    }
    // Any behaviour can follow any other, mid-blend, facing either way.
    const states = [{ state: 'walk', vx: 66 }, { state: 'sit' }, { state: 'zoom', vx: 500 }, { state: 'lick' }, { state: 'loaf' }, { state: 'jump', air: true, vy: -500 }, { state: 'sleep' }, { state: 'stretch' },
      { state: 'jump', air: true, vy: 500 }, { state: 'eat' }, { state: 'stalk', vx: 30 }, { state: 'ready' }, { state: 'settle' }, { state: 'settle', stateTime: 2 }, { state: 'smug' }, { state: 'sit', swat: 0.4 }, { state: 'petted' }, { state: 'belly' }, { state: 'held' }, { state: 'nosed', dur: 1.2 }, { state: 'sniff' }, { state: 'find' }, { state: 'greet' }, { state: 'groom' }, { state: 'groomed' }, { state: 'spar' }, { state: 'box', inBox: { x: 1500, y: 900 } },
      { state: 'bat', paw: { x: 20 * s, y: -10 * s } }, { state: 'sit', look: { x: -900, y: -500 } }];
    let seed = 11, blended = 0;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    pose({}); catArt.animate(cat, step);
    for (let change = 0; change < 160; change++) {
      const next = states[Math.floor(random() * states.length)], hold = 3 + Math.floor(random() * 30);
      pose({ ...next, vx: (next.vx || 0) * s / 3, vy: (next.vy || 0) * s / 3, t: cat.t, dir: random() < 0.5 ? -1 : 1, rig: cat.rig });
      for (let i = 0; i < hold; i++) {
        const { pose: last, side } = cat.rig, otherLeg = { fn: 'ff', ff: 'fn', hn: 'hf', hf: 'hn' };
        cat.t += step; cat.stateTime += step; cat.swat = Math.max(0, cat.swat - step);
        catArt.animate(cat, step);
        for (const [k, v] of Object.entries(cat.rig.pose)) if (!Number.isFinite(v)) throw new Error(`${cat.state}: ${k} is ${v}`);
        for (const j of joints) {
          const was = cat.rig.side === side ? j : otherLeg[j] || j; // half way round, the near legs become the far ones
          const moved = Math.hypot(cat.rig.pose[`${j}x`] - last[`${was}x`], cat.rig.pose[`${j}y`] - last[`${was}y`]);
          if (moved > 6.5) throw new Error(`Changing to ${cat.state}: joint ${j} jumped ${moved.toFixed(1)} units in one frame`);
        }
        for (const part of ['front', 'rear', 'tail']) if (Math.abs(cat.rig[part][0]) > 1) throw new Error('Turning round must not overshoot');
        blended++;
      }
    }
    return { planted, blended };
  } finally { Object.assign(cat, saved.cat); env = saved.env; settings = saved.settings; toys = saved.toys; }
}

// Runs a renderer check with the cat drawn at another size, restoring the size afterwards.
const atScale = (scale, check, ...args) => `(() => {
  const previous = catArt.scale;
  catArt.setScale(${scale});
  try { return (${check.toString()})(${args.map((a) => JSON.stringify(a)).join(', ')}); }
  catch (error) { return { error: error.message }; }
  finally { catArt.setScale(previous); }
})()`;

// Every meal goes down helping by helping, and each looks different.
function checkMeals() {
  const s = 3, w = 40 * s, h = 34 * s, image = document.createElement('canvas');
  image.width = w; image.height = h;
  const pixels = image.getContext('2d', { willReadFrequently: true }), atlas = document.createElement('canvas');
  atlas.width = w * 6; atlas.height = h * props.MENU.length;
  const sheet = atlas.getContext('2d'), unique = new Set();
  for (const [row, meal] of props.MENU.entries()) for (let food = 5; food >= 0; food--) {
    pixels.clearRect(0, 0, w, h);
    props.meal(pixels, { kind: food ? 'food' : 'bowl', life: 2, meal, food, bite: 0, age: 9, x: w / 2, y: h - 3 * s }, s, 0);
    unique.add(meal + image.toDataURL()); // an empty bowl is an empty bowl, whatever was in it
    const x = (5 - food) * w, y = row * h;
    sheet.fillStyle = (row + food) % 2 ? '#202735' : '#f5eee1'; sheet.fillRect(x, y, w, h); sheet.drawImage(image, x, y);
  }
  if (unique.size !== props.MENU.length * 6) throw new Error('Every helping must change what is left in the bowl');
  return { meals: props.MENU.length, png: atlas.toDataURL('image/png').split(',')[1] };
}

function checkSilence() {
  const saved = { cat: { ...cat }, env, settings, toys, random: Math.random, audio: window.AudioContext };
  let attempts = 0;
  window.AudioContext = class { constructor() { attempts++; throw new Error('Silent cat must never create audio'); } };
  const pose = (state, overrides = {}) => Object.assign(cat, {
    x: 300, y: floorAt(300), vx: 0, vy: 0, dir: 1, air: false, onWindow: false, swat: 0,
    state, stateTime: 0, dur: 20, ...overrides,
  });
  try {
    settings = { ...settings, sound: true, interest: 4, nightSleep: false };
    env = { ...env, cursor: { x: 300, y: floorAt(300) }, idle: 0, hour: 12, active: null };
    toys = []; Math.random = () => 0;
    pose('sit'); update(0);
    pose('sleep', { stateTime: 4 }); update(0);
    toys = [{ kind: 'laser', life: 20 }];
    pose('chase'); update(1 / 60);
    toys = [{ kind: 'yarn', x: 300, y: floorAt(300), vx: 0, vy: 0 }];
    pose('chase'); update(0);
    toys = [];
    env.active = { x: 200, y: floorAt(300) - 120, width: 400, height: 300 };
    pose('toWindow'); update(1 / 60);
    toys = [{ kind: 'cup', x: 330, y: env.active.y, vx: 0, vy: 0, falling: false }];
    pose('toCup', { onWindow: true, y: env.active.y }); update(0);
    return attempts;
  } finally {
    Object.assign(cat, saved.cat); env = saved.env; settings = saved.settings; toys = saved.toys;
    Math.random = saved.random; window.AudioContext = saved.audio;
  }
}

function checkEdges() {
  const saved = { cat: { ...cat }, env };
  try {
    env = { ...env, active: null };
    for (const dir of [-1, 1]) {
      const start = dir < 0 ? catArt.padding : env.width - catArt.padding;
      Object.assign(cat, { x: start, y: floorAt(start), state: 'walk', stateTime: 0, dur: 20, dir, vx: 0, vy: 0, air: false, onWindow: false });
      for (let i = 0; i < 3; i++) update(1 / 60);
      if (cat.dir !== -dir || (cat.x - start) * dir >= 0) throw new Error('Cat must turn and walk away from either desktop edge');
    }
    return true;
  } finally { Object.assign(cat, saved.cat); env = saved.env; }
}

function checkDisplayGeometry() {
  const saved = { cat: { ...cat }, env, toys, displayLayout, prevCursor, cursorSpeed };
  const floors = [
    { id: 4, x0: 900, x1: 1700, top: 0, y: 402 },
    { id: 2, x0: 0, x1: 450, top: 450, y: 1202 },
    { id: 1, primary: true, x0: 450, x1: 2050, top: 450, y: 1302 },
    { id: 3, x0: 2050, x1: 2500, top: 450, y: 1202 },
  ];
  try {
    toys = [];
    receiveEnvironment({ ...env, floors, width: 2500, height: 1350, active: null });
    if (cat.x !== 1250 || cat.y !== 1302) throw new Error('Cat must spawn on the primary display, not the leftmost monitor');
    for (const order of [floors, [...floors].reverse()]) {
      env = { ...env, floors: order };
      if (floorAt(1250, 1302) !== 1302 || floorAt(1250, 402) !== 402) throw new Error('Stacked monitor floors must use vertical position, not display order');
    }
    Object.assign(cat, { x: 2300, y: 300, state: 'sit', stateTime: 0, dur: 20, vx: 0, vy: 0 });
    update(0);
    if (cat.x !== 2300 || !floors.some((f) => cat.x - catArt.padding >= f.x0 && cat.x + catArt.padding <= f.x1 &&
      cat.y - catArt.height >= f.top && cat.y <= f.y)) throw new Error('Cat lost in a gap must move fully onto the nearest display');
    receiveEnvironment({ ...env, width: 1000, height: 748, floors: [{ id: 3, primary: true, x0: 0, x1: 1000, top: 0, y: 700 }] });
    if (cat.x !== 500 || cat.y !== 700 || cat.air || cat.onWindow) throw new Error('Cat must recover after disconnecting or rearranging displays');
    return true;
  } finally {
    Object.assign(cat, saved.cat); env = saved.env; toys = saved.toys;
    displayLayout = saved.displayLayout; prevCursor = saved.prevCursor; cursorSpeed = saved.cursorSpeed;
  }
}

function checkMonitorCrossings(projection) {
  const saved = { cat: { ...cat }, env, settings, toys };
  const floors = projection ? env.floors : [
    { id: 4, x0: 900, x1: 1700, top: 0, y: 402 },
    { id: 2, x0: 0, x1: 450, top: 450, y: 1002 },
    { id: 1, primary: true, x0: 450, x1: 2050, top: 450, y: 1302 },
    { id: 3, x0: 2050, x1: 2500, top: 450, y: 1002 },
  ];
  const image = document.createElement('canvas'), s = catArt.scale;
  image.width = 72 * s; image.height = 54 * s;
  const pixels = image.getContext('2d', { willReadFrequently: true });
  const areas = projection ? projection.areas : floors.map((f) => ({ x: f.x0, y: f.top, width: f.x1 - f.x0, height: f.y - f.top }));
  const scale = projection ? projection.scale : 1, origin = projection ? projection.origin : { x: 0, y: 0 };
  const primary = floors.find((f) => f.primary), snapshots = [];
  let frames = 0, checkedPixels = 0;
  const visible = (label) => {
    pixels.clearRect(0, 0, image.width, image.height);
    catArt.draw(pixels, { ...cat, x: 36 * s, y: 50 * s });
    const data = pixels.getImageData(0, 0, image.width, image.height).data;
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
      if (!data[(y * image.width + x) * 4 + 3]) continue;
      const gx = Math.round(cat.x) + x - 36 * s, gy = Math.round(cat.y) + y - 50 * s;
      for (let py = Math.floor(origin.y + gy * scale); py < Math.ceil(origin.y + (gy + 1) * scale); py++) {
        for (let px = Math.floor(origin.x + gx * scale); px < Math.ceil(origin.x + (gx + 1) * scale); px++) {
          if (!areas.some((a) => px >= a.x && px < a.x + a.width && py >= a.y && py < a.y + a.height)) {
            throw new Error(`${label}: cat pixel (${px}, ${py}) is outside every physical work area at position (${cat.x}, ${cat.y})`);
          }
          checkedPixels++;
        }
      }
    }
    frames++;
  };
  const pose = (x, y, dir, extra = {}) => Object.assign(cat, {
    x, y, dir, vx: 0, vy: 0, state: 'walk', stateTime: 0, dur: 20,
    air: false, onWindow: false, ignoreWin: false, swat: 0, ...extra,
  });
  try {
    env = { ...env, floors, width: projection ? env.width : 2500, height: projection ? env.height : 1350, active: null };
    settings = { ...settings, interest: 4 }; toys = [];
    for (const [id, outward] of [[2, -1], [3, 1]]) {
      const side = floors.find((f) => f.id === id), boundary = outward < 0 ? primary.x0 : primary.x1;
      for (const returning of [false, true]) {
        const dir = returning ? -outward : outward, distance = catArt.padding + 20;
        const start = boundary - dir * distance, end = boundary + dir * distance;
        const label = `${returning ? 'Returning from' : 'Entering'} monitor ${id}`;
        pose(start, returning ? side.y : primary.y, dir);
        let captured = false;
        for (let step = 0; (cat.x - end) * dir < 0; step++) {
          if (step > 100) throw new Error(`Cat failed to cross monitor ${id}`);
          const previousX = cat.x;
          update(0.025);
          if ((cat.x - previousX) * dir <= 0 || Math.abs(cat.x - previousX) > 6 * s / 3) throw new Error('Crossing must not teleport the cat home');
          visible(label);
          if (!captured && Math.abs(cat.x - boundary) < 4) {
            snapshots.push({ label: `${label}: boundary`, boundary, cat: { ...cat } }); captured = true;
          }
        }
        for (let step = 0; step < 20; step++) { update(0.025); visible(label); }
        snapshots.push({ label: `${label}: clear`, boundary, cat: { ...cat } });
      }
      for (const [label, y, expectedY, valid] of [
        ['Below floor', (side.y + primary.y) / 2, side.y, false],
        ['Valid perch', side.y - 152, side.y - 152, true],
        ['Head in gap', side.top + catArt.height / 2, Math.ceil(side.top) + catArt.height, false],
      ]) {
        const x = boundary + outward * (catArt.padding + 20);
        env.active = { x: 0, y, width: env.width, height: 300 };
        pose(x, y, outward, { state: 'sit', onWindow: true });
        update(0);
        if (cat.x !== x || cat.y !== expectedY || cat.onWindow !== valid) {
          throw new Error(`Monitor ${id}, ${label}: window perching must keep the entire cat on screen`);
        }
        visible(`${label} on monitor ${id}`);
        env.active = null;
      }
      const x = boundary + outward * (catArt.padding + 20), y = side.y - 152;
      env.active = { x: x - 120, y, width: 240, height: 300 };
      pose(x + 109, y, 1, { state: 'helpType', onWindow: true });
      const previousX = cat.x;
      for (let step = 0; step < 3; step++) { update(1 / 60); visible(`Pacing on monitor ${id}`); }
      if (cat.x >= previousX || cat.dir !== -1 || !cat.onWindow) throw new Error('Pacing must turn before walking off the window');
      env.active = null;
    }
    const atlas = document.createElement('canvas'), width = 560, height = Math.max(300, primary.y - Math.min(...floors.filter((f) => f.id === 2 || f.id === 3).map((f) => f.y)) + catArt.height + 72);
    atlas.width = width * 2; atlas.height = height * Math.ceil(snapshots.length / 2);
    const sheet = atlas.getContext('2d');
    for (const [i, snapshot] of snapshots.entries()) {
      const x = i % 2 * width, y = Math.floor(i / 2) * height, ox = snapshot.boundary - width / 2, oy = primary.y - height + 24;
      sheet.save(); sheet.beginPath(); sheet.rect(x, y, width, height); sheet.clip();
      sheet.fillStyle = '#542b38'; sheet.fillRect(x, y, width, height);
      for (const f of floors) {
        sheet.fillStyle = f.primary ? '#dde9f1' : '#f5eee1'; sheet.fillRect(x + f.x0 - ox, y + f.top - oy, f.x1 - f.x0, f.y - f.top);
      }
      catArt.draw(sheet, { ...snapshot.cat, x: x + snapshot.cat.x - ox, y: y + snapshot.cat.y - oy });
      sheet.fillStyle = '#202735'; sheet.fillRect(x, y, width, 28);
      sheet.fillStyle = '#ffffff'; sheet.font = '14px sans-serif'; sheet.fillText(snapshot.label, x + 12, y + 19);
      sheet.restore();
    }
    return { frames, checkedPixels, png: atlas.toDataURL('image/png').split(',')[1] };
  } finally { Object.assign(cat, saved.cat); env = saved.env; settings = saved.settings; toys = saved.toys; }
}

function checkCoats() {
  const coats = catCoats.builtIn, s = 3, w = 72 * s, h = 54 * s;
  const image = document.createElement('canvas');
  image.width = w; image.height = h;
  const pixels = image.getContext('2d', { willReadFrequently: true });
  const sitting = { x: 36 * s, y: 50 * s, t: 0, state: 'sit', vx: 0, vy: 0, dir: 1, air: false, swat: 0 };
  const shot = (coat, pose = {}) => {
    pixels.clearRect(0, 0, w, h);
    catArt.drawCoat(pixels, { ...sitting, ...pose }, coat, s);
    return image.toDataURL();
  };
  pixels.clearRect(0, 0, w, h);
  catArt.draw(pixels, sitting);
  if (image.toDataURL() !== shot(catCoats.find('tabby'))) throw new Error('The default cat must be the original ginger tabby');
  if (new Set(coats.map((c) => shot(c))).size !== coats.length) throw new Error('Every cat in the gallery must look different');
  // Smooth artwork must still be solid: no holes through the cat, whichever coat it wears.
  for (const coat of coats) {
    pixels.clearRect(0, 0, w, h); 
    catArt.drawCoat(pixels, sitting, coat, s, { extras: false });
    if (pixels.getImageData(36 * s - 6 * s, 50 * s - 8 * s, 1, 1).data[3] !== 255) throw new Error(`${coat.name} must be solid`);
  }
  const poses = [{}, { state: 'walk', vx: 60, t: 0.125 }, { state: 'climb', vy: -60, x: 53 * s, y: 52 * s }];
  const atlas = document.createElement('canvas'), label = 26;
  atlas.width = w * poses.length * 2; atlas.height = (h + label) * coats.length;
  const sheet = atlas.getContext('2d');
  for (const [row, coat] of coats.entries()) {
    const y = row * (h + label);
    sheet.fillStyle = '#ffffff'; sheet.fillRect(0, y, atlas.width, label);
    sheet.fillStyle = '#222222'; sheet.font = '14px sans-serif'; sheet.fillText(`${coat.name} — ${coat.description}`, 10, y + 18);
    for (const [i, pose] of [...poses, ...poses].entries()) {
      sheet.fillStyle = i < poses.length ? '#f5eee1' : '#202735';
      sheet.fillRect(i * w, y + label, w, h);
      shot(coat, pose);
      sheet.drawImage(image, i * w, y + label);
    }
  }
  return { coats: coats.length, png: atlas.toDataURL('image/png').split(',')[1] };
}

function checkClimbing(projection) {
  const saved = { cat: { ...cat }, env, settings, toys, random: Math.random, cursorSpeed };
  const s = catArt.scale, step = 0.025;
  const floors = projection ? env.floors : [
    { id: 1, primary: true, x0: 0, x1: 1600, top: 900, y: 2652, screen: { x0: 0, x1: 1600, top: 900, bottom: 2700 } },
    { id: 2, x0: 1100, x1: 2700, top: 0, y: 852, screen: { x0: 1100, x1: 2700, top: 0, bottom: 900 } },
  ];
  const lower = floors.find((f) => f.primary), upper = floors.reduce((a, b) => (b.y < a.y ? b : a));
  const rect = (a) => ({ x: a.x0, y: a.top, width: a.x1 - a.x0, height: (a.bottom ?? a.y) - a.top });
  const work = projection?.areas || floors.map(rect), screens = projection?.screens || floors.map((f) => rect(f.screen));
  const scale = projection ? projection.scale : 1, origin = projection ? projection.origin : { x: 0, y: 0 };
  const image = document.createElement('canvas'), pixels = image.getContext('2d', { willReadFrequently: true });
  const snapshots = [];
  let frames = 0, checkedPixels = 0, previousBox = null, transit = false;
  // Every opaque pixel must be on a screen: work areas when resting, whole screens while climbing or leaping, up to the
  // moment the cat has finished stepping off the wall. Unless it is on its way between two poses, it must also be in its box.
  const visible = (label) => {
    const blending = cat.rig?.mix < 1, slack = blending ? 60 * s : 0, box = catArt.box(cat);
    transit = cat.state === 'climb' || cat.air || (transit && blending);
    const areas = transit ? screens : work;
    for (const side of ['left', 'top']) box[side] -= slack;
    for (const side of ['right', 'bottom']) box[side] += slack;
    image.width = box.right - box.left + 2; image.height = box.bottom - box.top + 2;
    catArt.draw(pixels, { ...cat, x: Math.round(cat.x) - box.left + 1, y: Math.round(cat.y) - box.top + 1 });
    const data = pixels.getImageData(0, 0, image.width, image.height).data;
    let drawn = 0;
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
      if (!data[(y * image.width + x) * 4 + 3]) continue;
      drawn++;
      if (x === 0 || y === 0 || x === image.width - 1 || y === image.height - 1) throw new Error(`${label}: sprite spills out of its box while ${cat.state}`);
      const gx = box.left + x - 1, gy = box.top + y - 1;
      for (let py = Math.floor(origin.y + gy * scale); py < Math.ceil(origin.y + (gy + 1) * scale); py++) {
        for (let px = Math.floor(origin.x + gx * scale); px < Math.ceil(origin.x + (gx + 1) * scale); px++) {
          if (!areas.some((a) => px >= a.x && px < a.x + a.width && py >= a.y && py < a.y + a.height)) {
            throw new Error(`${label}: cat pixel (${px}, ${py}) is off screen while ${cat.state} at (${cat.x}, ${cat.y})`);
          }
          checkedPixels++;
        }
      }
    }
    if (drawn < 500 * s * s / 9) throw new Error(`${label}: cat disappeared while ${cat.state}`);
    if (transit && blending) { // stepping on to a wall or off it, nothing of the cat may be cut off on the way
      pixels.clearRect(0, 0, image.width, image.height);
      catArt.draw(pixels, { ...cat, x: Math.round(cat.x) - box.left + 1, y: Math.round(cat.y) - box.top + 1 }, { clip: false });
      const whole = pixels.getImageData(0, 0, image.width, image.height).data;
      let lost = 0;
      for (let p = 3; p < whole.length; p += 4) if (whole[p] > 100 && data[p] < 50) lost++;
      if (lost > 3 * s) throw new Error(`${label}: ${lost} pixels of the cat are cut off while ${cat.state}`);
    }
    if (previousBox && (box.left > previousBox.right + 1 || box.right < previousBox.left - 1 ||
      box.top > previousBox.bottom + 1 || box.bottom < previousBox.top - 1)) throw new Error(`${label}: cat teleported while ${cat.state}`);
    previousBox = box; frames++;
  };
  const pose = (x, y, state, extra = {}) => {
    Object.assign(cat, { x, y, vx: 0, vy: 0, dir: 1, state, stateTime: 0, dur: 60, air: false, onWindow: false, ignoreWin: false, swat: 0, climb: null, landThen: null,
      pounce: null, leap: null, blink: 0, calm: 0, look: null, bat: null, paw: null, batCool: 0, excite: 0, dribble: false, pace: 0, rig: null, ...extra });
    previousBox = null;
  };
  const run = (label, seconds, done, each = () => {}) => {
    const states = new Set();
    for (let t = 0; t < seconds; t += step) {
      update(step); states.add(cat.state); visible(label); each(t, states);
      for (const y of toys) y.idle = 0;
      if (done()) return states;
    }
    throw new Error(`${label}: gave up after ${seconds}s, ${cat.state} at (${Math.round(cat.x)}, ${Math.round(cat.y)}) having been ${[...states].join('/')}`);
  };
  const snap = (label) => snapshots.push({ label, cat: { ...cat }, toys: toys.map((t) => ({ ...t })), active: env.active && { ...env.active }, cursor: /cursor/.test(label) && { ...env.cursor } });
  try {
    env = { ...env, floors, width: projection ? env.width : 2700, height: projection ? env.height : 2700, active: null, typing: false, idle: 0, hour: 12 };
    settings = { ...settings, interest: 3, nightSleep: false };
    cursorSpeed = 0;
    const yarnX = Math.round((upper.x0 + upper.x1) / 2), start = lower.x0 + catArt.padding + 40;

    // A ball dropped onto the upper screen stays there, even with no taskbar between the screens.
    toys = [{ kind: 'yarn', x: yarnX, y: (upper.top ?? 0) + 100, vx: 0, vy: 0 }];
    for (let t = 0; t < 3; t += step) updateToys(step);
    if (toys[0].y !== upper.y) throw new Error(`A dropped ball must land on the screen it falls onto, not at y=${toys[0].y}`);

    // Not in the mood: watches the ball on the screen above, but does not climb or swat at thin air.
    Math.random = () => 0.99;
    toys = [{ kind: 'yarn', x: yarnX, y: upper.y, vx: 0, vy: 0 }];
    pose(start, lower.y, 'chase', { daring: false });
    const lazy = new Set();
    for (let t = 0; t < 12; t += step) { update(step); lazy.add(cat.state); visible('Not daring'); toys[0].idle = 0; }
    const waitX = Math.max(lower.x0 + catArt.padding, Math.min(lower.x1 - catArt.padding, yarnX));
    if (lazy.has('climb') || cat.y !== lower.y || toys[0].vx !== 0 || toys[0].x !== yarnX || Math.abs(cat.x - waitX) > 30) {
      throw new Error(`A cat that isn't feeling daring must wait below the ball without climbing or swatting (${cat.state} at ${cat.x}, ${cat.y})`);
    }
    if (!cat.watch || !cat.look || cat.look.y > -50 * s) throw new Error('A cat that cannot reach the ball must sit watching it, chattering');
    snap('Chattering at the ball');

    // ...but a very playful cat may work up the courage given time.
    settings = { ...settings, interest: 4 };
    Math.random = () => 0.001;
    pose(start, lower.y, 'chase', { daring: false });
    run('Working up the courage', 10, () => cat.state === 'climb');
    settings = { ...settings, interest: 3 };

    // Feeling playful: walks to where the screens meet, climbs up and goes after the ball.
    Math.random = () => 0.5;
    pose(start, lower.y, 'chase', { daring: true });
    snap('Wants the ball upstairs');
    let climbing = false;
    const up = run('Climbing to the ball', 40, () => cat.y === upper.y && (['stalk', 'ready', 'bat'].includes(cat.state) || (cat.state === 'chase' && Math.abs(cat.x - toys[0].x) <= 30)), () => {
      if (cat.state === 'climb' && !climbing) { climbing = true; snap('Starts climbing'); }
      if (cat.state === 'climb' && cat.y < (upper.y + lower.y) / 2 && snapshots.length < 4) snap('Climbing');
    });
    if (!up.has('climb')) throw new Error('A daring cat must climb to reach a ball on the screen above');
    snap('Got there');

    // Climbing back down to explore the screen below.
    pose(Math.round((upper.x0 + upper.x1) / 2), upper.y, 'explore', { daring: true, goal: { x: start, y: lower.y } });
    toys = [];
    const down = run('Climbing down', 40, () => cat.y === lower.y && cat.state === 'sit');
    if (!down.has('climb')) throw new Error('An exploring cat must climb down to the screen below');

    if (!projection) {
      // Up the side of a window too high to jump onto.
      const w = { x: 300, y: lower.top + catArt.height + 40, width: 500, height: 500 };
      if (lower.y - w.y < 650 * s / 3) throw new Error('Test window must be too high to jump onto');
      env.active = { ...w };
      pose(550, lower.y, 'toWindow', { daring: true });
      const perch = run('Climbing a window', 40, () => cat.onWindow && cat.state === 'sit', (t) => {
        if (cat.state === 'climb' && cat.y < lower.y - 300 && snapshots.length < 6) snap('Up a tall window');
      });
      if (!perch.has('climb') || perch.has('jump') || cat.y !== w.y) throw new Error('A daring cat must climb a window that is too tall to jump onto');
      snap('On top of the window');

      // The window moves mid-climb: the cat lets go and lands on its feet.
      pose(550, lower.y, 'toWindow', { daring: true });
      env.active = { ...w };
      let moved = false;
      const fall = run('Window moved', 40, () => moved && cat.state === 'sit' && cat.y === lower.y, (t) => {
        if (cat.state === 'climb' && cat.stateTime > 1 && !moved) { env.active = { ...w, x: w.x + 300 }; moved = true; }
      });
      if (!fall.has('jump')) throw new Error('A cat must fall safely when the window it is climbing moves away');
      env.active = null;
    }

    // ---- everyday cat things ----
    env.active = null;
    const u = s / 3, groundX = Math.round((lower.x0 + lower.x1) / 2), seen = (label) => snapshots.some((p) => p.label === label);

    // A ball at rest is prey: creep up low and slow, wiggle, then pounce and bat it away.
    Math.random = () => 0.5;
    toys = [{ kind: 'yarn', x: groundX + 250 * u, y: lower.y, vx: 0, vy: 0 }];
    pose(groundX, lower.y, 'chase');
    let creep = 0, lastX = cat.x;
    const hunt = run('Stalking', 20, () => cat.pounce && cat.pounce.hit, () => {
      if (cat.state === 'stalk') creep = Math.max(creep, Math.abs(cat.x - lastX) / step);
      lastX = cat.x;
      if (cat.state === 'stalk' && cat.stateTime > 1 && !seen('Stalking')) snap('Stalking');
      if (cat.state === 'ready' && cat.stateTime > 0.2 && !seen('Wiggle...')) snap('Wiggle...');
      if (cat.state === 'jump' && cat.stateTime > 0.12 && !seen('Pounce!')) snap('Pounce!');
    });
    if (!hunt.has('stalk') || !hunt.has('ready')) throw new Error('A cat must stalk and wiggle before pouncing on a ball');
    if (creep > speed() * 0.35) throw new Error(`A stalking cat must creep, not run (${Math.round(creep)} px/s)`);

    // The ball moves mid-pounce: a miss, then a quick wash as if that had been the plan all along.
    toys = [{ kind: 'yarn', x: groundX + 250 * u, y: lower.y, vx: 0, vy: 0 }];
    pose(groundX, lower.y, 'chase');
    let moved = false;
    run('Missed pounce', 20, () => moved && cat.state === 'lick', () => {
      if (cat.state === 'jump' && cat.pounce && !moved) { toys[0].x = groundX - 300 * u; moved = true; }
    });
    snap('I meant to do that');

    // A ball lying close by gets patted along: paw up, tap, follow it, tap again.
    toys = [{ kind: 'yarn', x: groundX + 60 * u, y: lower.y, vx: 0, vy: 0 }];
    pose(groundX, lower.y, 'chase');
    let pats = 0, previous = cat.state, rolled = 0, ballX = toys[0].x;
    const dribble = run('Dribbling', 30, () => pats >= 3 && cat.state === 'chase', () => {
      if (cat.state === 'bat' && previous !== 'bat') pats++;
      previous = cat.state; rolled += Math.abs(toys[0].x - ballX); ballX = toys[0].x;
      if (cat.state === 'bat' && cat.stateTime % BAT_CYCLE < 0.2 && cat.stateTime > 0.1 && !seen('Paw up...')) snap('Paw up...');
      if (cat.state === 'bat' && cat.bat?.struck === cat.bat?.swipes - 1 && !seen('Pat!')) snap('Pat!');
    });
    if (dribble.has('stalk') || dribble.has('jump')) throw new Error('A cat patting a ball along must keep patting it, not stalk or pounce');
    if (rolled < 200) throw new Error(`Patting must move the ball along (only ${Math.round(rolled)} px)`);

    // An excited, playful cat bats at a cursor wiggled within reach, and never moves it.
    const wiggle = (t) => { env.cursor = { x: groundX + (30 + (Math.floor(t / step) % 2) * 12) * u, y: lower.y - 50 * u }; cursorSpeed = 12 * u; };
    pose(groundX, lower.y, 'sit');
    toys = []; wiggle(0);
    Math.random = () => 0.001;
    let onTarget = false;
    const swipes = run('Batting at the cursor', 10, () => onTarget, (t) => {
      const phase = cat.stateTime % BAT_CYCLE;
      if (cat.state === 'bat' && cat.stateTime > BAT_CYCLE && phase >= 0.2 && phase < 0.34) {
        onTarget = !!cat.paw && Math.hypot(cat.paw.x - (env.cursor.x - cat.x), cat.paw.y - (env.cursor.y - cat.y)) < 1;
        if (!seen('Batting at the cursor')) snap('Batting at the cursor');
      }
      wiggle(t + step);
    });
    if (!swipes.has('bat')) throw new Error('An excited cat must swipe its paw at a cursor wiggled within reach');
    // An aloof cat can't be bothered.
    settings = { ...settings, interest: 1 };
    pose(groundX, lower.y, 'sit');
    const aloof = new Set();
    for (let t = 0; t < 10; t += step) { wiggle(t); update(step); aloof.add(cat.state); }
    if (aloof.has('bat')) throw new Error('An aloof cat must not bat at the cursor');
    settings = { ...settings, interest: 3 }; cursorSpeed = 0;

    // Dinner: walks up beside the bowl, eats every helping with its head over the food, then washes.
    const bowlAt = () => toys.find((t) => t.kind === 'food');
    toys = [serve({ kind: 'food', meal: 'fish', food: 5, bite: 0, age: 0 })];
    Object.assign(toys[0], { x: groundX + 200 * u, y: lower.y });
    pose(groundX, lower.y, 'sit', { dur: 0.1 });
    let mouthfuls = new Set(), eating = 0;
    const meal = run('Dinner', 40, () => cat.state === 'lick', () => {
      if (cat.state !== 'eat') return;
      eating += step;
      if (!bowlAt()) return;
      mouthfuls.add(bowlAt().food);
      if (Math.abs(Math.abs(bowlAt().x - cat.x) - 20 * s) > 6 * s || (bowlAt().x - cat.x) * cat.dir <= 0) throw new Error('A cat must stand beside its bowl, facing it, to eat');
      if (!seen('Dinner') && cat.stateTime > 0.8) snap('Dinner');
    });
    if (!meal.has('toBowl') || mouthfuls.size !== 5 || eating < 12) throw new Error(`A bowl must last five helpings, not ${mouthfuls.size} in ${eating.toFixed(1)}s`);
    if (bowlAt() || !toys.some((t) => t.kind === 'bowl')) throw new Error('An empty bowl must stay for a moment, but not be eaten from');
    for (let t = 0; t < 4; t += step) updateToys(step);
    if (toys.length) throw new Error('An empty bowl must be cleared away');
    // Dinner on the screen above is worth the climb, even for a cat that isn't feeling playful.
    toys = [{ kind: 'food', meal: 'kibble', food: 1, bite: 0, age: 0, x: yarnX, y: upper.y }];
    pose(start, lower.y, 'sit', { dur: 0.1 });
    if (!run('Dinner upstairs', 40, () => cat.state === 'eat').has('climb') || cat.y !== upper.y) throw new Error('A hungry cat must climb to its bowl');
    // A bowl left where there is no longer a screen is served again where the cat is.
    toys = [{ kind: 'food', meal: 'salmon', food: 1, bite: 0, age: 0, x: -5000, y: -5000 }];
    pose(groundX, lower.y, 'sit', { dur: 0.1 });
    run('Dinner again', 20, () => cat.state === 'eat');
    if (toys[0].y !== lower.y || toys[0].x < lower.x0 || toys[0].x > lower.x1) throw new Error('A bowl must be served on the screen the cat is on');

    // Settling down for a nap: turns round, kneads, sleeps, then wakes with a stretch and a yawn.
    toys = [];
    pose(groundX, lower.y, 'sit');
    nap(20);
    let turns = 0, facing = cat.dir;
    const settle = run('Settling down', 10, () => cat.state === 'sleep', () => {
      if (cat.dir !== facing) { turns++; facing = cat.dir; }
      if (cat.state === 'settle' && cat.stateTime > 2.3 && !seen('Kneading')) snap('Kneading');
    });
    if (!settle.has('settle') || turns < 3) throw new Error('A cat must turn round and knead before lying down');
    run('Waking up', 10, () => cat.state === 'stretch' && cat.stateTime > 0.8);
    snap('Yawning');

    // The zoomies: fast, with sudden turns and hops, without ever leaving the screens.
    let seed = 7;
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    pose(groundX, lower.y, 'zoom', { dur: 6 });
    let fastest = 0, previousX = cat.x;
    run('Zoomies', 7, () => cat.state !== 'zoom', () => {
      fastest = Math.max(fastest, Math.abs(cat.x - previousX) / step); previousX = cat.x;
      if (cat.air && !seen('Zoomies!')) snap('Zoomies!');
    });
    if (fastest < speed() * 2) throw new Error('The zoomies must be fast');

    // A cursor resting quietly near a sitting cat gets a slow blink.
    Math.random = () => 0.001;
    pose(groundX, lower.y, 'sit');
    env.cursor = { x: groundX + 120 * u, y: lower.y - 40 * u }; cursorSpeed = 0;
    run('Slow blink', 6, () => cat.blink > 0.4 && cat.blink < 1);
    snap('Slow blink');

    const crop = 360, atlas = document.createElement('canvas');
    atlas.width = crop * 3; atlas.height = crop * Math.ceil(snapshots.length / 3);
    const sheet = atlas.getContext('2d');
    for (const [i, shot] of snapshots.entries()) {
      const x = i % 3 * crop, y = Math.floor(i / 3) * crop, box = catArt.box(shot.cat);
      const ox = (box.left + box.right) / 2 - crop / 2, oy = (box.top + box.bottom) / 2 - crop / 2;
      sheet.save(); sheet.beginPath(); sheet.rect(x, y, crop, crop); sheet.clip();
      sheet.fillStyle = '#542b38'; sheet.fillRect(x, y, crop, crop);
      for (const f of floors) {
        sheet.fillStyle = '#3d4250'; sheet.fillRect(x + f.screen.x0 - ox, y + f.screen.top - oy, f.screen.x1 - f.screen.x0, f.screen.bottom - f.screen.top);
        sheet.fillStyle = f.primary ? '#dde9f1' : '#f5eee1'; sheet.fillRect(x + f.x0 - ox, y + f.top - oy, f.x1 - f.x0, f.y - f.top);
      }
      if (shot.active) { sheet.fillStyle = '#9fb7c9'; sheet.fillRect(x + shot.active.x - ox, y + shot.active.y - oy, shot.active.width, shot.active.height); }
      for (const t of shot.toys) {
        const at = { ...t, x: x + t.x - ox, y: y + t.y - oy };
        if (t.kind === 'yarn') props.yarn(sheet, at, YARN_RADIUS); else props.meal(sheet, at, s, shot.cat.t);
      }
      catArt.draw(sheet, { ...shot.cat, x: x + shot.cat.x - ox, y: y + shot.cat.y - oy });
      if (shot.cursor) { // an arrow pointer
        const cx = x + shot.cursor.x - ox, cy = y + shot.cursor.y - oy;
        sheet.beginPath(); sheet.moveTo(cx, cy); sheet.lineTo(cx, cy + 17); sheet.lineTo(cx + 4, cy + 13); sheet.lineTo(cx + 7, cy + 19);
        sheet.lineTo(cx + 9, cy + 18); sheet.lineTo(cx + 6, cy + 12); sheet.lineTo(cx + 12, cy + 12); sheet.closePath();
        sheet.fillStyle = '#ffffff'; sheet.fill(); sheet.strokeStyle = '#000000'; sheet.lineWidth = 1; sheet.stroke();
      }
      sheet.fillStyle = '#202735'; sheet.fillRect(x, y, crop, 26);
      sheet.fillStyle = '#ffffff'; sheet.font = '14px sans-serif'; sheet.fillText(shot.label, x + 10, y + 18);
      sheet.restore();
    }
    return { frames, checkedPixels, png: atlas.toDataURL('image/png').split(',')[1] };
  } finally {
    Object.assign(cat, saved.cat); env = saved.env; settings = saved.settings; toys = saved.toys; Math.random = saved.random; cursorSpeed = saved.cursorSpeed;
  }
}

// Shared cat files: what we write must read back the same, and anything else must be refused or tidied.
function checkCoatFiles() {
  const coats = require('../renderer/coats.js');
  const ids = coats.builtIn.map((c) => c.id);
  assert.ok(ids.length >= 6 && new Set(ids).size === ids.length && new Set(coats.builtIn.map((c) => c.name)).size === ids.length, 'Gallery needs at least six distinct cats');
  const luminance = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  assert.ok(coats.builtIn.some((c) => luminance(c.palette.fur) < 0.05 && luminance(c.palette.belly) < 0.05), 'Gallery must include a black cat');
  for (const cat of coats.builtIn) {
    const file = coats.toFile(cat);
    assert.equal(file.format, coats.FORMAT);
    assert.equal(file.id, undefined, 'Shared files must not carry local ids');
    assert.deepEqual(coats.parseText(JSON.stringify(file)), coats.normalize(cat), `${cat.name} must survive a round trip`);
  }
  const good = coats.toFile(coats.find('mochi'));
  for (const [label, text] of [
    ['text that is not JSON', 'meow'], ['an array', '[]'], ['another format', JSON.stringify({ ...good, format: 'something-else' })],
    ['a newer version', JSON.stringify({ ...good, version: coats.VERSION + 1 })], ['a broken version', JSON.stringify({ ...good, version: '1' })],
    ['a colour that is not a colour', JSON.stringify({ ...good, palette: { ...good.palette, fur: 'url(https://example.com)' } })],
    ['a name that is not text', JSON.stringify({ ...good, name: { toString: 1 } })],
  ]) assert.throws(() => coats.parseText(text), Error, `Must reject ${label}`);
  const tidy = coats.parse({ ...good, name: ` Mi\u0007lo${'o'.repeat(60)} `, description: '\u0000', palette: { fur: '#ABC' } });
  assert.equal(tidy.name, `Milo${'o'.repeat(36)}`, 'Names lose control characters and are capped at 40 characters');
  assert.equal(tidy.description, undefined);
  assert.equal(tidy.palette.fur, '#aabbcc');
  assert.equal(tidy.palette.outline, coats.find('tabby').palette.outline, 'Missing colours fall back to the original cat');
}

// The settings window: pick, resize, build, share, import, edit and delete cats, then the tray menus.
async function checkGallery(overlay, output) {
  const page = new BrowserWindow({ show: false, width: 560, height: 980, webPreferences: { preload: path.join(__dirname, '..', 'preload.js') } });
  const saved = { open: dialog.showOpenDialog, save: dialog.showSaveDialog };
  const js = (code) => page.webContents.executeJavaScript(code);
  const cat = (code) => overlay.webContents.executeJavaScript(code);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (label, check) => {
    for (const end = Date.now() + 4000; !(await check());) {
      if (Date.now() > end) throw new Error(`Gallery: timed out waiting for ${label}`);
      await sleep(25);
    }
  };
  const cards = () => js("document.querySelectorAll('#gallery .card').length");
  const click = (selector) => js(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const fill = (values) => js(`(() => { for (const [id, value] of Object.entries(${JSON.stringify(values)})) {
    const e = document.getElementById(id); e.value = value; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change'));
  } })()`);
  const screenshot = async (name) => {
    const image = await page.webContents.capturePage();
    if (!image.isEmpty()) fs.writeFileSync(path.join(output, name), image.toPNG());
  };
  const shows = (coat) => cat(`(() => {
    const c = document.createElement('canvas'); c.width = 216; c.height = 162;
    const p = c.getContext('2d'), pose = { x: 108, y: 150, t: 0, state: 'sit', vx: 0, vy: 0, dir: 1, air: false, swat: 0 };
    catArt.draw(p, pose); const shown = c.toDataURL();
    p.clearRect(0, 0, c.width, c.height); catArt.drawCoat(p, pose, catCoats.find(settings.coat, settings.customCats));
    return settings.coat === ${JSON.stringify(coat)} && shown === c.toDataURL();
  })()`);
  try {
    await page.loadFile(path.join(__dirname, '..', 'renderer', 'settings.html'));
    await waitFor('the gallery', async () => (await cards()) === 6);
    assert.equal(await js("document.getElementById('sound') === null"), true, 'No sound toggle should remain');
    assert.equal(await js("document.querySelector('input[name=coat]:checked').value"), 'tabby');
    assert.equal(new Set(await js("[...document.querySelectorAll('#gallery canvas')].map((c) => c.toDataURL())")).size, 6, 'Gallery previews must differ');
    assert.equal(await js("document.querySelectorAll('#gallery button').length"), 0, 'Built-in cats cannot be edited or deleted');

    await click('input[value=midnight]');
    await waitFor('the black cat on screen', () => shows('midnight'));
    await fill({ scale: 5 });
    await waitFor('a bigger cat', () => cat('catArt.scale === 5 && catArt.padding === 140'));
    assert.equal(await js("document.getElementById('scaleName').textContent"), 'Huge');
    await js("window.catApi.setSettings({ scale: 99, coat: 'nope', interest: 'x', breakMinutes: 7, nightSleep: 'yes', customCats: [{ id: 'custom-x' }], evil: 1 })");
    await sleep(150);
    const unchanged = await js('window.catApi.getSettings()');
    assert.deepEqual([unchanged.scale, unchanged.coat, unchanged.interest, unchanged.nightSleep, unchanged.breakMinutes, unchanged.customCats, unchanged.evil],
      [5, 'midnight', 2, true, 0, [], undefined], 'Invalid settings must be ignored');
    await fill({ friend: 'patches' });
    await waitFor('a second cat', () => cat('cats.length === 2 && settings.friend === "patches"'));
    await js("window.catApi.setSettings({ friend: 'nobody' })"); await sleep(100);
    assert.equal((await js('window.catApi.getSettings()')).friend, 'patches', 'A second cat nobody has heard of must be ignored');
    await fill({ friend: '' });
    await waitFor('one cat again', () => cat('cats.length === 1 && settings.friend === null'));
    await fill({ breakMinutes: 45 });
    await waitFor('break reminders', () => cat('settings.breakMinutes === 45'));
    await fill({ breakMinutes: 0 });
    await waitFor('no more break reminders', () => cat('settings.breakMinutes === 0'));

    await click('#build');
    assert.equal(await js("document.getElementById('builder').open"), true);
    await click('#save');
    assert.match(await js("document.getElementById('builderError').textContent"), /name/, 'A cat needs a name');
    await fill({ catName: 'Smokey', catDescription: 'Grey longhair', catAuthor: 'Selftest', 'colour-fur': '#777788', 'colour-eyes': '#e0a030' });
    await screenshot('cat-builder.png');
    await click('#save');
    await waitFor('the new cat', async () => (await cards()) === 7 && !(await js("document.getElementById('builder').open")));
    const built = (await js('window.catApi.getSettings()')).customCats[0];
    assert.match(built.id, /^custom-/);
    assert.deepEqual([built.name, built.description, built.author, built.palette.fur, built.palette.eyes], ['Smokey', 'Grey longhair', 'Selftest', '#777788', '#e0a030']);
    await waitFor('the new cat on screen', () => shows(built.id));
    assert.deepEqual(await js("[...document.querySelectorAll('#gallery .card:last-child button')].map((b) => b.getAttribute('aria-label'))"),
      ['Edit Smokey', 'Share Smokey', 'Delete Smokey']);

    const shared = path.join(output, 'Smokey.desktopcat.json');
    let saveOptions;
    dialog.showSaveDialog = async (...args) => { saveOptions = args.at(-1); return { canceled: false, filePath: shared }; };
    await click('#gallery .card:last-child button[aria-label^=Share]');
    await waitFor('the export', async () => (await js("document.getElementById('status').textContent")).startsWith('Saved Smokey to'));
    assert.match(saveOptions.defaultPath, /Smokey\.desktopcat\.json$/);
    const file = JSON.parse(fs.readFileSync(shared, 'utf8'));
    assert.deepEqual([file.format, file.version, file.name, file.author, file.id], ['desktop-cat.coat', 1, 'Smokey', 'Selftest', undefined]);

    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [shared] });
    await click('#import');
    await waitFor('the import', async () => (await js("document.getElementById('status').textContent")) === 'Welcome, Smokey!');
    const imported = (await js('window.catApi.getSettings()')).customCats;
    assert.equal(imported.length, 2);
    assert.notEqual(imported[1].id, built.id, 'An imported cat gets its own id');
    await waitFor('the imported cat on screen', () => shows(imported[1].id));
    const bad = path.join(output, 'not-a-cat.json');
    fs.writeFileSync(bad, JSON.stringify({ format: 'something-else' }));
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [bad] });
    await click('#import');
    await waitFor('the import error', () => js("document.getElementById('status').classList.contains('error')"));
    assert.match(await js("document.getElementById('status').textContent"), /^Couldn't import that cat: This is not a Desktop Cat file/);
    assert.equal(await cards(), 8);
    await screenshot('cat-settings.png');

    await click('#gallery .card:nth-child(7) button[aria-label^=Edit]');
    assert.equal(await js("document.getElementById('builderTitle').textContent"), 'Edit Smokey');
    await fill({ catName: 'Smokey Jr' });
    await click('#save');
    await waitFor('the rename', async () => (await js("document.querySelector('#gallery .card:nth-child(7) .name').textContent")) === 'Smokey Jr');
    const renamed = (await js('window.catApi.getSettings()')).customCats;
    assert.deepEqual(renamed.map((c) => c.id), imported.map((c) => c.id), 'Editing keeps the same cat');

    await js('window.confirm = () => true; 0');
    await click('#gallery .card:nth-child(8) button[aria-label^=Delete]');
    await waitFor('the deletion', async () => (await cards()) === 7);
    await waitFor('the edited cat to stay chosen', () => shows(built.id));

    const submenu = (label) => trayMenu.items.find((item) => item.label === label).submenu.items;
    assert.deepEqual(submenu('Cat').map((item) => item.label), [...require('../renderer/coats.js').builtIn.map((c) => c.name), 'Smokey Jr']);
    submenu('Cat').find((item) => item.label === 'Midnight').click();
    await waitFor('the tray to pick a cat', () => shows('midnight'));
    assert.equal(await js("document.querySelector('input[name=coat]:checked').value"), 'midnight', 'Open settings must follow the tray');
    submenu('Size').find((item) => item.label === 'Normal').click();
    await waitFor('the tray to resize the cat', () => cat('catArt.scale === 3'));
    assert.equal(submenu('Size').find((item) => item.checked).label, 'Normal');
    submenu('Cat').find((item) => item.label === 'Smokey Jr').click();
    await waitFor('the tray to pick a custom cat', () => shows(built.id));

    await js("window.confirm = () => false; document.querySelector('#gallery .card:nth-child(7) button[aria-label^=Delete]').click()");
    await sleep(100);
    assert.equal(await cards(), 7, 'Cancelling a delete keeps the cat');
    await js('window.confirm = () => true; 0');
    await click('#gallery .card:nth-child(7) button[aria-label^=Delete]');
    await waitFor('the last custom cat to go', async () => (await cards()) === 6);
    await waitFor('the original cat after deleting the chosen one', () => shows('tabby'));
    assert.equal(await js("document.querySelector('input[name=coat]:checked').value"), 'tabby');
  } finally {
    dialog.showOpenDialog = saved.open; dialog.showSaveDialog = saved.save;
    page.destroy();
  }
}

// The overlay lets clicks through except over the cat itself, which can be right-clicked for the menu.
async function checkCatMenu(overlay) {
  const js = (code) => overlay.webContents.executeJavaScript(code);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (what, check) => {
    for (const deadline = Date.now() + 3000; Date.now() < deadline; await sleep(20)) if (await check()) return;
    throw new Error(`Timed out waiting for ${what}`);
  };
  const ignoring = [], menus = [];
  const saved = { ignore: overlay.setIgnoreMouseEvents, popup: Menu.prototype.popup, cursor: screen.getCursorScreenPoint };
  overlay.setIgnoreMouseEvents = function (ignore, ...rest) { ignoring.push(ignore); return saved.ignore.call(this, ignore, ...rest); };
  Menu.prototype.popup = function () { menus.push(this); };
  // A cursor resting just above the primary screen's floor, where the sitting cat's front paws will be.
  const area = screen.getPrimaryDisplay().workArea;
  screen.getCursorScreenPoint = () => ({ x: Math.round(area.x + area.width / 2), y: area.y + area.height - 15 });
  const before = await js('({ interest: settings.interest })');
  try {
    await sleep(150);
    const spot = await js(`(() => {
      settings = { ...settings, interest: 0 }; toys = [];
      const p = env.cursor, cat0 = { x: Math.round(p.x), y: floorAt(p.x, p.y) };
      placeCat(cat0); cat.dur = 60;
      const box = catArt.box(cat);
      return { cursor: p, pixel: 1, onCat: catArt.hit(cat, p.x, p.y), corner: { x: box.left + 2, y: box.top + 2 }, cornerHit: catArt.hit(cat, box.left + 2, box.top + 2) };
    })()`);
    assert.ok(spot.onCat, 'The test cursor must be over the cat');
    assert.equal(spot.cornerHit, false, 'Transparent pixels around the cat are not the cat');
    await waitFor('the overlay to catch clicks over the cat', () => ignoring.at(-1) === false);

    const rightClick = ({ x, y }) => {
      for (const type of ['mouseDown', 'mouseUp']) overlay.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), button: 'right', clickCount: 1 });
    };
    rightClick(spot.cursor);
    await waitFor('the cat menu', () => menus.length === 1);
    const labels = menus[0].items.map((item) => item.label);
    assert.equal(labels[0], 'Cat', 'The cat menu needn\'t offer to bring the cat');
    for (const label of ['Second cat', 'Size', 'Interest level', 'Toss a yarn ball', 'Laser pointer (20s)', 'Put out or clear away the box', 'Let out a butterfly', 'Fill food bowl', 'Settings…', 'Quit']) {
      assert.ok(labels.includes(label), `The cat menu must include ${label}`);
    }
    const today = new Date(), christmas = today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6);
    assert.equal(labels.includes('Toss a bauble'), christmas, 'Baubles are for December and the first days of January');
    rightClick(spot.corner);
    await sleep(200);
    assert.equal(menus.length, 1, 'Right-clicking beside the cat must not open the menu');

    // Dragging the cat with the left button picks it up; the overlay keeps the mouse until it is let go, then lets go too.
    const mouse = (type, x, y, extra = {}) => {
      const area = screen.getPrimaryDisplay().workArea, start = { x: Math.round(area.x + area.width / 2), y: area.y + area.height - 15 }, zoom = spot.pixel;
      screen.getCursorScreenPoint = () => ({ x: Math.round(start.x + (x - spot.cursor.x) * zoom), y: Math.round(start.y + (y - spot.cursor.y) * zoom) });
      overlay.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y), ...extra });
    };
    const held = { button: 'left', modifiers: ['leftButtonDown'] }, { x: gx, y: gy } = spot.cursor;
    mouse('mouseDown', gx, gy, { button: 'left', clickCount: 1 });
    for (let i = 1; i <= 12; i++) { mouse('mouseMove', gx + i * 10, gy - i * 20, held); await sleep(16); }
    await waitFor('the cat to be picked up', () => js("cat.state === 'held'"));
    await sleep(250);
    const carried = await js('({ x: cat.x, y: cat.y, dir: cat.dir, s: catArt.scale })');
    assert.ok(Math.abs(carried.x - carried.dir * 2 * carried.s - (gx + 120)) < 4 && Math.abs(carried.y - 25 * carried.s - (gy - 240)) < 4, `The cat must hang from the pointer (${JSON.stringify(carried)})`);
    assert.equal(ignoring.at(-1), false, 'The overlay must keep hold of the mouse during a drag');
    mouse('mouseUp', gx + 120, gy - 240, { button: 'left', clickCount: 1 });
    await waitFor('the cat to land', () => js(`cat.state !== 'held' && !cat.air && cat.y === floorAt(cat.x) && !grip`));
    assert.equal(menus.length, 1, 'Dragging the cat must not open the menu');
    await waitFor('the overlay to go back to click-through', () => ignoring.at(-1) === true);
    console.log('PASS: right-click menu on the cat, picking it up with the mouse, click-through everywhere else');
  } finally {
    overlay.setIgnoreMouseEvents = saved.ignore; Menu.prototype.popup = saved.popup; screen.getCursorScreenPoint = saved.cursor;
    await js(`settings = { ...settings, interest: ${before.interest} }, 0`);
  }
}

// Turning round is a real turn, by way of facing you: the head and chest lead and the rump and tail follow. All the way
// round the cat stays in one piece and in its box, and the moment its mirror image takes over must not show.
function checkTurning() {
  const s = catArt.scale, step = 1 / 60, image = document.createElement('canvas'), W = image.width = 76 * s, H = image.height = 60 * s;
  const context = image.getContext('2d', { willReadFrequently: true });
  const shot = (cat) => { context.clearRect(0, 0, W, H); catArt.draw(context, cat, { extras: false, clip: false }); return context.getImageData(0, 0, W, H).data; };
  const states = { Walking: { state: 'walk', vx: 20 }, Trotting: { state: 'walk', vx: 70 }, Galloping: { state: 'zoom', vx: 170 }, Sitting: {}, Watching: { look: { x: -300, y: -100 } },
    Stalking: { state: 'stalk', vx: 12 }, Loafing: { state: 'loaf' }, Eating: { state: 'eat' }, Settling: { state: 'settle' }, Falling: { state: 'jump', air: true, vx: 60, vy: 40 },
    Wiggling: { state: 'ready' }, Batting: { state: 'bat', paw: { x: 18 * s, y: -20 * s } }, Grooming: { state: 'lick' } };
  const columns = 10, atlas = document.createElement('canvas'), sheet = atlas.getContext('2d');
  atlas.width = columns * W; atlas.height = Object.keys(states).length * H;
  let frames = 0;
  for (const [row, [label, extra]] of Object.entries(states).entries()) for (const dir of [1, -1]) {
    const cat = { x: 38 * s, y: 52 * s, t: 1, state: 'sit', vx: 0, vy: 0, dir, stateTime: 0, air: false, swat: 0, ...extra };
    cat.vx *= s * dir; cat.vy *= s;
    if (cat.paw) cat.paw = { ...cat.paw, x: cat.paw.x * dir };
    const tick = () => { cat.t += step; cat.stateTime += step; catArt.animate(cat, step); };
    for (let i = 0; i < 40; i++) tick();
    let last = shot(cat), side = cat.rig.side, middle = -1;
    cat.dir = -dir; cat.vx *= -1; cat.stateTime = 0;
    if (cat.paw) cat.paw = { ...cat.paw, x: -cat.paw.x };
    const box = catArt.box(cat), changes = [];
    for (let i = 0; i < 90; i++) {
      tick(); frames++;
      if (cat.rig.side !== side) {
        if (middle >= 0) throw new Error(`${label}: a turn must go straight round`);
        if (cat.rig.rear[0] * dir <= 0 || cat.rig.tail[0] * dir <= cat.rig.rear[0] * dir) throw new Error(`${label}: the chest must lead the turn, then the rump, then the tail`);
        middle = i; side = cat.rig.side;
      }
      if (i > 45) continue;
      const data = shot(cat), seen = new Uint8Array(W * H), pending = [];
      let changed = 0, drawn = 0, joined = 0;
      for (let p = 0; p < W * H; p++) {
        const a = data[p * 4 + 3], x = p % W, y = Math.floor(p / W);
        if (a) { drawn++; pending[0] = p; }
        if (a > 100 && (x < box.left || x >= box.right || y < box.top || y >= box.bottom)) throw new Error(`${label}: turning round, pixel (${x}, ${y}) is outside the box used to keep the cat on screen`);
        if (Math.abs(a - last[p * 4 + 3]) > 90 || (a > 90 && Math.abs(data[p * 4] - last[p * 4]) + Math.abs(data[p * 4 + 1] - last[p * 4 + 1]) > 120)) changed++;
      }
      while (pending.length) {
        const p = pending.pop();
        if (seen[p] || !data[p * 4 + 3]) continue;
        seen[p] = 1; joined++;
        for (const by of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) if (!seen[p + by]) pending.push(p + by);
      }
      if (joined !== drawn) throw new Error(`${label}: limbs must stay connected to the cat as it turns round`);
      changes.push(changed); last = data;
      if (dir > 0 && i % 3 === 0 && i / 3 < columns) {
        const x = i / 3 * W, y = row * H;
        sheet.fillStyle = (row + i / 3) % 2 ? '#202735' : '#f5eee1'; sheet.fillRect(x, y, W, H); catArt.draw(sheet, { ...cat, x: cat.x + x, y: cat.y + y });
        if (!i) { sheet.fillStyle = '#7a6f66'; sheet.font = '13px sans-serif'; sheet.fillText(label, x + 8, y + 16); }
      }
    }
    if (middle < 3) throw new Error(`${label}: the cat must take a moment to turn round`);
    if (changes[middle] > 1.4 * Math.max(changes[middle - 1], changes[middle + 1])) throw new Error(`${label}: the cat flips over half way round (${changes.slice(middle - 2, middle + 3)} pixels changed)`);
    if (['front', 'rear', 'tail'].some((part) => cat.rig[part][0] !== cat.dir)) throw new Error(`${label}: the cat must finish turning round`);
  }
  return { frames, png: atlas.toDataURL('image/png').split(',')[1] };
}

// What there is to do with the cat (see selftest-activities.js), and the cat sizes to check each at.
const ACTIVITIES = { touch: [3, 6], purr: [3], box: [3, 6], butterfly: [3, 6] }, COMPANY = { breaks: [3, 6], presents: [3, 6] }, FRIENDS = { friends: [3, 6] };
async function checkActivities(overlay, stage, all) {
  await overlay.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  const passed = [];
  for (const [name, sizes] of Object.entries(all)) {
    let frames = 0;
    // On made-up awkward screens at each size, and on the four-screen layout this test pretends to have.
    for (const [size, desktop] of [...sizes.map((size) => [size]), ...(multiMonitor ? [[sizes[0], true]] : [])]) {
      const label = `${name} at ${size}x${desktop ? ' on four screens' : ''}`;
      stage(label);
      const result = await overlay.webContents.executeJavaScript(activities.code(name, size, desktop));
      assert.equal(result.error, undefined, `${label}: ${result.error}`);
      frames += result.frames || 0;
      if (result.png) fs.writeFileSync(path.join(output, `cat-${name}${desktop ? '-desktop' : size === sizes[0] ? '' : `-${size}x`}.png`), Buffer.from(result.png, 'base64'));
    }
    passed.push(`${name}${frames ? ` (${frames} frames)` : ''}`);
  }
  console.log(`PASS: activities: ${passed.join(', ')}`);
}

// Where the pretend screens are in native pixels, for checking that what is drawn lands on them.
const physicalScreens = () => mixedDpi ? {
  origin: { x: -1080, y: -1080 }, scale: 1.5,
  areas: simulatedDisplays.map((d) => ({
    ...d.physical, height: d.physical.height - (d.bounds.height - d.workArea.height) * d.scaleFactor,
  })),
  screens: simulatedDisplays.map((d) => d.physical),
} : undefined;
async function checkClimbs(overlay, stage) {
  await overlay.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  const climbs = [];
  for (const size of [3, 6]) {
    stage(`climbing at ${size}x`);
    const climb = await overlay.webContents.executeJavaScript(atScale(size, checkClimbing));
    assert.equal(climb.error, undefined, `${size}x climbing: ${climb.error}`);
    climbs.push(climb);
  }
  if (multiMonitor) {
    // The real four-screen layout: up to the screen above the primary one and back, pixel by pixel.
    stage('climbing on four screens');
    const climb = await overlay.webContents.executeJavaScript(atScale(3, checkClimbing, physicalScreens() || { origin: { x: 0, y: 0 }, scale: 1 }));
    assert.equal(climb.error, undefined, `Desktop climbing: ${climb.error}`);
    climbs.push(climb);
  }
  fs.writeFileSync(path.join(output, 'cat-climbing.png'), Buffer.from(climbs[0].png, 'base64'));
  if (climbs[2]) fs.writeFileSync(path.join(output, 'cat-climbing-desktop.png'), Buffer.from(climbs[2].png, 'base64'));
  console.log(`PASS: climbing and leaping between stacked screens and up windows, chattering, stalking, pouncing, patting a ball along, batting at a wiggled cursor, meals, naps, zoomies and slow blinks, ${climbs.map((c) => `${c.frames} frames/${c.checkedPixels} pixels`).join(', ')}`);
}

app.whenReady().then(async () => {
  let stage = 'overlay startup';
  const timeout = setTimeout(() => { console.error(`Smoke test timed out during ${stage}`); app.exit(1); }, 240000);
  try {
    const overlay = BrowserWindow.getAllWindows().find((x) => x.isAlwaysOnTop());
    assert.ok(overlay, 'Desktop overlay must exist');
    overlay.webContents.setAudioMuted(true);
    if (overlay.webContents.isLoadingMainFrame()) {
      await new Promise((resolve) => overlay.webContents.once('did-finish-load', resolve));
    }
    const initial = await overlay.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const deadline = performance.now() + 2000;
      const check = () => {
        const home = env.floors.find(f => f.primary);
        if (home) return resolve({ x: cat.x, y: cat.y, home, width: innerWidth, height: innerHeight });
        if (performance.now() > deadline) return reject(new Error('Display geometry was not delivered to the renderer'));
        setTimeout(check, 20);
      };
      check();
    })`);
    assert.equal(initial.x, (initial.home.x0 + initial.home.x1) / 2, 'Cat must start on the primary monitor');
    assert.equal(initial.y, initial.home.y);
    if (multiMonitor) {
      const bounds = mixedDpi ? { x: -720, y: -720, width: 4000, height: 2160 } : { x: -450, y: -450, width: 2500, height: 1350 };
      assert.deepEqual(overlay.getBounds(), bounds, 'Overlay must cover the physical desktop without single-screen capping');
      assert.equal(initial.width, bounds.width);
      assert.equal(initial.height, bounds.height);
      if (mixedDpi) {
        const geometry = await overlay.webContents.executeJavaScript('({ floors: env.floors, cursor: env.cursor })');
        assert.deepEqual(geometry.floors.find((f) => f.id === 2), { id: 2, primary: false, top: 720, x0: 0, x1: 720, y: 2000, screen: { x0: 0, x1: 720, top: 720, bottom: 2000 } }, '100% side screen must use the 150% overlay coordinate space');
        assert.deepEqual(geometry.floors.find((f) => f.id === 3), { id: 3, primary: false, top: 720, x0: 3280, x1: 4000, y: 2000, screen: { x0: 3280, x1: 4000, top: 720, bottom: 2000 } });
        const primaryFloor = geometry.floors.find((f) => f.id === 1);
        assert.deepEqual(primaryFloor.screen, { x0: 720, x1: 3280, top: 720, bottom: 2160 }, 'Floors must include the whole screen, taskbar included, for climbing');
        assert.equal(primaryFloor.y, 2112);
        assert.deepEqual(geometry.cursor, { x: 2000, y: 1416 }, 'Cursor must take the same physical-coordinate path as displays');
      }
    }
    // Screens arriving while the page is still loading must not leave the cat stranded.
    const latest = await overlay.webContents.executeJavaScript('env');
    for (let i = 0; i < 4; i++) {
      const loaded = new Promise((resolve) => overlay.webContents.once('did-finish-load', resolve)), flood = setInterval(() => overlay.webContents.send('env', latest), 1);
      overlay.webContents.reload(); await loaded; clearInterval(flood);
      const placed = await overlay.webContents.executeJavaScript(`new Promise((resolve) => { const end = performance.now() + 2000, check = () => (env.floors.some((f) => f.primary) || performance.now() > end ? resolve(cat.x) : setTimeout(check, 20)); check(); })`);
      assert.equal(placed, initial.x, 'Cat must start on the primary monitor even if the screens arrive early');
    }
    overlay.webContents.debugger.attach('1.3');
    if (runs('activities')) await checkActivities(overlay, (label) => { stage = label; }, ACTIVITIES);
    if (runs('company')) await checkActivities(overlay, (label) => { stage = label; }, COMPANY);
    if (runs('friends')) await checkActivities(overlay, (label) => { stage = label; }, FRIENDS);
    if (runs('climbing')) await checkClimbs(overlay, (label) => { stage = label; });
    if (!runs('core')) return clearTimeout(timeout), app.exit(0);
    stage = 'sprite checks';
    await overlay.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    const sprites = await overlay.webContents.executeJavaScript(atScale(3, checkSprites, 3));
    assert.equal(sprites.error, undefined, sprites.error);
    for (const size of [1, 6]) {
      const other = await overlay.webContents.executeJavaScript(atScale(size, checkSprites, size));
      assert.equal(other.error, undefined, `${size}x sprites: ${other.error}`);
    }
    const gallery = await overlay.webContents.executeJavaScript(atScale(3, checkCoats));
    const meals = await overlay.webContents.executeJavaScript(atScale(3, checkMeals));
    assert.equal(meals.error, undefined, meals.error);
    const turning = await overlay.webContents.executeJavaScript(atScale(3, checkTurning));
    assert.equal(turning.error, undefined, turning.error);
    let motion;
    for (const size of [1, 3, 6]) {
      motion = await overlay.webContents.executeJavaScript(atScale(size, checkMotion));
      assert.equal(motion.error, undefined, `${size}x motion: ${motion.error}`);
    }
    assert.equal(gallery.error, undefined, gallery.error);
    await overlay.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.deepEqual(await overlay.webContents.executeJavaScript(`(() => {
      const c = document.createElement('canvas'); c.width = 216; c.height = 162;
      const p = c.getContext('2d'), base = { x: 108, y: 150, t: 0, state: 'walk', vx: 60, vy: 0, dir: 1, air: false, swat: 0 };
      const still = (pose) => {
        p.clearRect(0, 0, c.width, c.height); catArt.draw(p, pose); const first = c.toDataURL();
        p.clearRect(0, 0, c.width, c.height); catArt.draw(p, { ...pose, t: 0.125 });
        return first === c.toDataURL();
      };
      const shot = (pose) => { p.clearRect(0, 0, c.width, c.height); catArt.draw(p, pose); return c.toDataURL(); };
      const sitting = { ...base, state: 'sit', vx: 0 };
      // A cat batting at a cursor holds its paw out instead of swiping up and down.
      const saved = { cat: { ...cat }, env }, paws = new Set();
      try {
        env = { ...env, cursor: { x: cat.x + 40, y: cat.y - 40 } };
        Object.assign(cat, { state: 'bat', dir: 1, bat: { what: 'cursor', swipes: 3, struck: -1 } });
        for (let i = 0; i < 40; i++) { cat.stateTime = i * 0.025; batStep(); paws.add(JSON.stringify(cat.paw)); }
      } finally { Object.assign(cat, saved.cat); env = saved.env; }
      return [still(base), still({ ...base, state: 'climb', vx: 0, vy: -60, x: 159, y: 156 }), still({ ...base, state: 'ready', vx: 0 }), shot({ ...sitting, blink: 0.7 }) === shot(sitting), paws.size];
    })()`), [true, true, true, true, 1], 'Reduced motion must freeze decorative sprite animation, climbing, wiggling, blinking and batting included');
    // Behaviour checks and their snapshots run with full motion, whatever this PC's accessibility setting is.
    await overlay.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    stage = 'behaviour checks';
    assert.equal(await overlay.webContents.executeJavaScript(`(${checkSilence.toString()})()`), 0);
    assert.equal(await overlay.webContents.executeJavaScript(`(${checkEdges.toString()})()`), true);
    assert.equal(await overlay.webContents.executeJavaScript(`(${checkDisplayGeometry.toString()})()`), true);
    stage = 'side-screen replay';
    const crossing = await overlay.webContents.executeJavaScript(`(() => {
      try { return (${checkMonitorCrossings.toString()})(); } catch (error) { return { error: error.message }; }
    })()`);
    assert.equal(crossing.error, undefined, crossing.error);
    const bigCrossing = await overlay.webContents.executeJavaScript(atScale(6, checkMonitorCrossings));
    assert.equal(bigCrossing.error, undefined, `6x: ${bigCrossing.error}`);
    let physicalCrossing;
    const projection = physicalScreens();
    if (mixedDpi) {
      stage = 'mixed-DPI replay';
      physicalCrossing = await overlay.webContents.executeJavaScript(`(() => {
        try { return (${checkMonitorCrossings.toString()})(${JSON.stringify(projection)}); } catch (error) { return { error: error.message }; }
      })()`);
      assert.equal(physicalCrossing.error, undefined, physicalCrossing.error);
      assert.ok(physicalCrossing.frames > 200 && physicalCrossing.checkedPixels > 1000000, 'Mixed-DPI replay must inspect every opaque pixel through all four crossings');
    }

    await overlay.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [] });
    overlay.webContents.debugger.detach();

    stage = 'cat files';
    checkCoatFiles();

    stage = 'settings and toy IPC';
    await checkGallery(overlay, output);

    overlay.webContents.send('toy', 'yarn');
    overlay.webContents.send('toy', 'food');
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const state = await overlay.webContents.executeJavaScript('(()=>{const d=ctx.getImageData(0,0,canvas.width,canvas.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return {drawn:n,cat:{x:cat.x,y:cat.y,state:cat.state},toys:toys.map(t=>t.kind)}})()');
    assert.ok(state.drawn > 1000, 'Overlay must draw the cat');
    // One canvas pixel per device pixel, laid out at exactly the overlay's size, so drawing and mouse positions agree.
    const surface = await overlay.webContents.executeJavaScript(`(() => {
      const r = canvas.getBoundingClientRect(), m = ctx.getTransform();
      return { dpr: devicePixelRatio, inner: [innerWidth, innerHeight], env: [env.width, env.height], css: [r.x, r.y, r.width, r.height], backing: [canvas.width, canvas.height], scale: [m.a, m.d] };
    })()`);
    assert.deepEqual(surface.css, [0, 0, ...surface.env], 'The canvas must cover the overlay exactly');
    assert.deepEqual(surface.env, surface.inner);
    assert.deepEqual(surface.backing, surface.env.map((v) => Math.round(v * surface.dpr)), 'The canvas must match the device pixels');
    surface.scale.forEach((v, i) => assert.ok(Math.abs(v * surface.env[i] - surface.backing[i]) < 0.01, 'Drawing must stay in overlay coordinates'));
    assert.ok(state.toys.includes('yarn') && state.toys.includes('food'), 'Toy IPC must still work');
    assert.equal(overlay.webContents.isCurrentlyAudible(), false);
    if (simulatedActiveBounds) {
      const active = await overlay.webContents.executeJavaScript('env.active');
      for (const [key, expected] of Object.entries({ x: 1280 / 1.5, y: 920, width: 600, height: 400 })) {
        assert.ok(Math.abs(active[key] - expected) < 0.000001, `Native active-window ${key} must map directly into the overlay`);
      }
    }
    stage = 'overlay capture';
    fs.writeFileSync(path.join(output, 'cat-sprites.png'), Buffer.from(sprites.png, 'base64'));
    fs.writeFileSync(path.join(output, 'cat-gallery.png'), Buffer.from(gallery.png, 'base64'));
    fs.writeFileSync(path.join(output, 'cat-meals.png'), Buffer.from(meals.png, 'base64'));
    fs.writeFileSync(path.join(output, 'cat-turning.png'), Buffer.from(turning.png, 'base64'));
    fs.writeFileSync(path.join(output, 'cat-shot.png'), (await overlay.webContents.capturePage()).toPNG());
    fs.writeFileSync(path.join(output, 'cat-crossings.png'), Buffer.from((physicalCrossing || crossing).png, 'base64'));

    stage = 'start-up';
    assert.equal(loginItems, 0, 'Only the installed app may set itself to start at login');
    const { appId } = require('../package.json').build;
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8').includes(`const APP_ID = '${appId}'`), 'The app and its installer must agree on its ID');

    stage = 'right-click menu';
    await checkCatMenu(overlay);
    if (multiMonitor) {
      stage = 'summoning and display changes';
      const summon = trayMenu.items.find((item) => item.label === 'Bring cat here');
      assert.ok(summon, 'Tray must provide a way to find the cat');
      for (const id of [4, 2, 3, 1]) {
        const d = simulatedDisplays.find((d) => d.id === id), a = d.workArea;
        simulatedCursor = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
        if (id === 2 || id === 1) app.emit('second-instance', {}, [], ''); else summon.click(); // starting the app again fetches the cat too
        const actual = await overlay.webContents.executeJavaScript('new Promise(resolve => setTimeout(() => resolve({ x: cat.x, y: cat.y, cursor: env.cursor }), 120))');
        const b = overlay.getBounds();
        const expected = mixedDpi ? {
          x: (d.physical.x + d.physical.width / 2 + 1080) / 1.5,
          y: Math.floor((d.physical.y + a.height * d.scaleFactor + 1080) / 1.5),
        } : { x: a.x + a.width / 2 - b.x, y: a.y + a.height - b.y };
        assert.ok(Math.abs(actual.x - expected.x) < 0.000001 && actual.y === expected.y, `Summon must target display ${id}`);
        const cursorY = mixedDpi ? (d.physical.y + a.height / 2 * d.scaleFactor + 1080) / 1.5 : simulatedCursor.y - b.y;
        assert.ok(Math.abs(actual.cursor.x - expected.x) < 0.000001 && Math.abs(actual.cursor.y - cursorY) < 0.000001, `Cursor must align with the cat on display ${id}`);
      }
      if (mixedDpi) {
        const right = simulatedDisplays.find((d) => d.id === 3);
        right.scaleFactor = 2; right.physical = { x: 3840, y: 0, width: 2160, height: 3840 };
        screen.emit('display-metrics-changed', {}, right, ['scaleFactor']);
        await new Promise((resolve) => setTimeout(resolve, 120));
        assert.deepEqual(overlay.getBounds(), { x: -720, y: -720, width: 4720, height: 3280 }, 'A higher-DPI secondary screen must not be cropped by a DIP-only desktop union');
        simulatedCursor = { x: 3100, y: 960 }; summon.click();
        const position = await overlay.webContents.executeJavaScript('new Promise(resolve => setTimeout(() => resolve({ x: cat.x, y: cat.y }), 120))');
        assert.deepEqual(position, { x: 4000, y: 3280 }, 'Summon must reach the bottom of a higher-DPI secondary screen');
      }
      const removed = simulatedDisplays.find((d) => d.id === 2);
      simulatedDisplays = simulatedDisplays.filter((d) => d.id === 1);
      screen.emit('display-removed', {}, removed);
      const position = await overlay.webContents.executeJavaScript('new Promise(resolve => setTimeout(() => resolve({ x: cat.x, y: cat.y }), 120))');
      assert.deepEqual(overlay.getBounds(), mixedDpi ? { x: 0, y: 0, width: 2560, height: 1440 } : { x: 0, y: 0, width: 1600, height: 900 });
      assert.deepEqual(position, mixedDpi ? { x: 1280, y: 1392 } : { x: 800, y: 852 }, 'Cat must stay visible after monitor removal changes the desktop origin');
      console.log('PASS: four-screen physical overlay bounds, primary spawn, cursor and tray summoning on all screens, DPI changes, monitor removal');
    }
    console.log(`PASS: ${crossing.frames} fully visible side-screen crossing/perching frames (and ${bigCrossing.frames} at 6x)`);
    if (physicalCrossing) console.log(`PASS: ${physicalCrossing.frames} measured mixed-DPI crossing/perching frames, ${physicalCrossing.checkedPixels} physical pixels checked`);
    console.log(`PASS: ${sprites.poses} animated poses at 1x/3x/6x, ${motion.planted} planted-paw and ${motion.blended} blended and ${turning.frames} turning frames, ${meals.meals} meals, ${gallery.coats} distinct coats, cat files, gallery, builder, import/export, tray, mirroring, reduced motion, desktop edges, display geometry, silent behaviours, toy IPC`);
    console.log('state', JSON.stringify(state));
    console.log('captures', output);
    clearTimeout(timeout);
    app.exit(0);
  } catch (error) {
    console.error(error);
    clearTimeout(timeout);
    app.exit(1);
  }
});
