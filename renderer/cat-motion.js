// How the cat moves. Every pose is the same skeleton with different numbers, so any pose can blend into any other.
// Positions are in cat units (the cat is 38 tall and up to 56 long), from the feet, facing right, y pointing down.
const catMotion = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t), wave = (t) => Math.sin(t * TAU), fract = (v) => v - Math.floor(v);
  const hash = (n) => fract(Math.sin(n * 127.1 + 11.7) * 43758.5453);
  // 0 → 1 → 0 as t goes from a to b.
  const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((t - a) / (b - a) * Math.PI));

  // The space each kind of pose has to stay inside: standing, climbing (hugging a wall at x = 0), and dangling from a hand.
  const ROOM = { left: -28, right: 28, top: -38, bottom: 0 }, WALL = { left: -34, right: 0, top: -51, bottom: 0 }, HANG = { left: -28, right: 28, top: -38, bottom: 13 };
  const roomFor = (key) => (key === 'climb' ? WALL : key === 'held' ? HANG : ROOM);

  // p, m, c: pelvis, middle of the back and chest, each x, y and radius. h: head. fn/ff/hn/hf: front/hind paws, near and
  // far, each x, y and a (paw angle); hnk/hfk: hock angles. t0–t3: tail angles from root to tip, tl its length, tw its sway.
  // roll: how far the body has rolled over, belly towards you and then up. cross: how cross-eyed it is.
  const stand = {
    px: -9.2, py: -14.3, pr: 5.9, mx: -1.6, my: -14, mr: 5.5, cx: 6, cy: -14.7, cr: 6, hx: 13, hy: -24.4, tilt: 0,
    fnx: 6.4, fny: 0, fna: 0, ffx: 8.8, ffy: 0, ffa: 0, hnx: -11, hny: 0, hna: 0, hnk: -112, hfx: -8.4, hfy: 0, hfa: 0, hfk: -112,
    t0: -158, t1: -122, t2: -92, t3: -35, tl: 21, tw: 5, thigh: 5, yaw: 0.52, pitch: 0, lid: 0, pupil: 0.3, mouth: 0, tongue: 0,
    ear: 0, earL: 0, earR: 0, breath: 0, over: 0, wrap: 0, tuck: 0, smile: 0, brow: 0, give: 1.32, roll: 0, cross: 0,
  };
  const pose = (base, changes) => ({ ...base, ...changes });
  const sit = pose(stand, {
    px: -6, py: -7.6, pr: 6.9, mx: -3.9, my: -12.6, mr: 6.1, cx: 0.6, cy: -15, cr: 5.4, hx: 3.4, hy: -24.6,
    fnx: 4.8, ffx: 7.6, ffy: -0.3, hnx: -0.6, hnk: -172, hfx: 2.6, hfy: -0.4, hfk: -172,
    t0: -192, t1: -186, t2: -160, t3: -72, tl: 17.5, tw: 3, thigh: 5.5, yaw: 0.24,
  });
  const loaf = pose(stand, {
    px: -8.4, py: -6.6, pr: 6, mx: -1.6, my: -7.8, mr: 6.4, cx: 4.8, cy: -7.4, cr: 6.2, hx: 8.2, hy: -16.8,
    fnx: 9, ffx: 11.4, ffy: -0.3, hnx: -3.6, hnk: -176, hfx: -2, hfk: -176, t0: -215, t1: -320, t2: -358, t3: -372, tl: 20, tw: 2,
    thigh: 5, yaw: 0.3, lid: 0.42, wrap: 1, tuck: 1,
  });
  const sleep = pose(loaf, {
    px: -6.8, py: -7, pr: 6.6, mx: -0.6, my: -8.6, mr: 7.2, cx: 5.4, cy: -7, cr: 6.4, hx: 9.6, hy: -9, tilt: 9,
    fnx: 13, ffx: 15.4, t0: -240, t1: -338, t2: -361, t3: -374, tl: 23, tw: 0, yaw: 0.26, pitch: 0.16, lid: 1, smile: 1,
  });
  const eat = pose(stand, {
    px: -9.6, py: -12.4, pr: 6, mx: -2.6, my: -12.6, mr: 5.7, cx: 4.4, cy: -10, cr: 5.9, hx: 15.4, hy: -15, tilt: 7,
    fnx: 4.6, ffx: 7, hnx: -10.4, hfx: -7.8, t0: -192, t1: -180, t2: -150, t3: -70, tl: 15, tw: 9, yaw: 0.62, pitch: 0.42, lid: 0.97, smile: 1, ear: 0.12,
  });
  const stretch = pose(stand, {
    px: -11, py: -16.6, pr: 6, mx: -4, my: -12.2, mr: 5.3, cx: 4.2, cy: -7.8, cr: 5.6, hx: 11.6, hy: -14.4,
    fnx: 16.6, ffx: 19.4, ffy: -0.2, hnx: -12.4, hfx: -9.6, t0: -140, t1: -98, t2: -80, t3: -30, tl: 17, lid: 1, smile: 1, ear: 0.3,
  });
  const stalk = pose(stand, {
    px: -9, py: -9.4, pr: 5.6, mx: -1.6, my: -8, mr: 5.3, cx: 6, cy: -8, cr: 5.5, hx: 13.8, hy: -13.6,
    fnx: 7.6, ffx: 9.8, hnx: -9.4, hnk: -140, hfx: -7, hfk: -140, t0: -186, t1: -180, t2: -172, t3: -138, tl: 18, tw: 7,
    yaw: 0.56, pitch: -0.05, pupil: 1, ear: 0.18, brow: 1, lid: 0.2,
  });
  const ready = pose(stalk, { py: -11.6, my: -8.4, cy: -7.2, hx: 13.4, hy: -12.6, t0: -170, t1: -165, t2: -160, t3: -120 });
  const settle = pose(stand, { px: -8, py: -11.4, mx: -1.4, my: -11.4, cx: 5, cy: -11.6, hx: 11, hy: -20.6, lid: 0.3, t0: -178, t1: -160, t2: -140, t3: -90, tl: 18 });
  const knead = pose(loaf, { px: -8.2, py: -7.2, my: -8.8, cx: 4, cy: -9.6, cr: 5.8, hx: 7.4, hy: -18.8, fnx: 7.8, ffx: 11, tuck: 0, lid: 0.55, smile: 1 });
  const climb = pose(stand, {
    px: -9.6, py: -13.4, pr: 5.7, mx: -9.4, my: -20.6, mr: 5.3, cx: -8.8, cy: -27.6, cr: 5.6, hx: -12.2, hy: -37.4,
    fnx: -0.2, fny: -32, fna: -90, ffx: -0.2, ffy: -34, ffa: -90, hnx: -0.2, hny: -9, hna: -90, hnk: -200, hfx: -0.2, hfy: -7, hfa: -90, hfk: -200,
    t0: -245, t1: -232, t2: -205, t3: -150, tl: 14, give: 1.05, yaw: 0.2, pitch: -0.18, pupil: 0.6,
  });
  // Picked up by the scruff: long, limp and a little put out.
  const held = pose(stand, {
    px: -4.6, py: 0.4, pr: 5.9, mx: -4.6, my: -6.8, mr: 5.4, cx: -3, cy: -14.2, cr: 5.7, hx: 3.4, hy: -23.6,
    fnx: 7.4, fny: -8.6, fna: 24, ffx: 9.8, ffy: -9.8, ffa: 24, hnx: 1.2, hny: 12, hna: 24, hnk: -112, hfx: 4.2, hfy: 10.6, hfa: 24, hfk: -112,
    t0: 128, t1: 104, t2: 84, t3: 10, tl: 11.5, tw: 4, thigh: 5, yaw: 0.16, give: 1.12, ear: 0.2, pupil: 0.75,
  });
  // Flat out on its back for a belly rub, paws in the air.
  const belly = pose(stand, {
    px: -9.6, py: -6.9, pr: 6.3, mx: -2, my: -7, mr: 6.3, cx: 5.4, cy: -6.6, cr: 5.9, hx: 13.4, hy: -11.6, tilt: 74,
    fnx: 1.6, fny: -17.2, fna: 128, ffx: 5, ffy: -19, ffa: 128, hnx: -7.6, hny: -17.4, hna: 150, hnk: 40, hfx: -12.4, hfy: -16.4, hfa: 150, hfk: 40,
    t0: -188, t1: -186, t2: -176, t3: -140, tl: 14, tw: 6, thigh: 5, yaw: 0.06, pitch: 0.05, lid: 1, smile: 1, roll: 128,
  });
  // Having a sniff, nose out, ready to jump back.
  const sniff = pose(stand, { px: -10, py: -13.4, cx: 4.8, cy: -12.6, hx: 14.6, hy: -18.4, tilt: 4, hnx: -12, hfx: -9.4, t0: -176, t1: -158, t2: -140, t3: -88, tw: 6, yaw: 0.6, pitch: 0.16, pupil: 0.8, ear: -0.08 });
  // Nose right down to the floor: finding something, or putting it down.
  const nuzzle = pose(sniff, { cy: -11.6, hx: 15.6, hy: -13.6, pitch: 0.3, tilt: 8, yaw: 0.5 });
  // Two cats: touching noses, tails up; washing the other's ears; and having its own washed.
  const greet = pose(stand, { cx: 6.8, cy: -14.2, hx: 14.8, hy: -22.4, yaw: 0.72, pitch: 0.04, lid: 0.3, smile: 1, ear: -0.05, t2: -84, t3: -30 });
  const groom = pose(sit, { cx: 2.2, cy: -15.6, hx: 8.6, hy: -26.2, yaw: 0.62, pitch: 0.2, lid: 0.75, tilt: 6 });
  const groomed = pose(sit, { my: -12, cx: 1.6, cy: -13.6, hx: 5.6, hy: -20.4, yaw: 0.3, pitch: 0.24, tilt: 8, lid: 1, smile: 1, ear: 0.16 });
  // In a cardboard box, front paws hooked over the edge: sitting up, and ducked down with only its eyes and ears showing.
  const box = pose(stand, {
    px: -5.4, py: -7.6, pr: 6.2, mx: -3.4, my: -11.4, mr: 5.8, cx: 0.4, cy: -14, cr: 5.4, hx: 3, hy: -23.6, fnx: 5.4, fny: -12.4, fna: 10, ffx: 9.8, ffy: -12.8, ffa: 10,
    hnx: -1, hnk: -172, hfx: 2, hfk: -172, t0: -165, t1: -110, t2: -84, t3: -40, tl: 19, tw: 4, yaw: 0.2,
  });
  const duck = pose(box, { my: -8.4, cx: 0.8, cy: -8.6, hx: 3.6, hy: -17.4, fny: -4, ffy: -4, pitch: -0.06, t0: -165, t1: -120, t2: -95, t3: -60, tl: 14, pupil: 1, ear: 0.1 });
  const doze = pose(box, { cy: -13, hx: 5.4, hy: -19.4, tilt: 8, pitch: 0.18, lid: 1, smile: 1, ear: 0.08, tl: 13 });
  // Leaping: springing up, gathered at the top, and reaching for the ground.
  const rise = pose(stand, {
    px: -9.4, py: -12.6, mx: -2, my: -15.8, cx: 5.4, cy: -19, hx: 12.2, hy: -24.6, fnx: 14.4, fny: -11.4, fna: -28, ffx: 16.6, ffy: -13.6, ffa: -28,
    hnx: -17.2, hny: -3.6, hna: 52, hnk: -148, hfx: -15, hfy: -3, hfa: 48, hfk: -148, t0: -196, t1: -190, t2: -184, t3: -165, tl: 11.5, pupil: 0.7, ear: 0.25, yaw: 0.6,
  });
  const apex = pose(rise, {
    px: -8.6, py: -17, my: -18, cx: 5.8, cy: -17.4, hx: 13, hy: -24.6, fnx: 11.8, fny: -7, fna: 20, ffx: 14, ffy: -8, ffa: 20,
    hnx: -9.6, hny: -5.8, hna: 30, hnk: -165, hfx: -7, hfy: -6.6, hfa: 30, hfk: -165, t0: -175, t1: -160, t2: -150, t3: -120, tl: 15,
  });
  const drop = pose(apex, {
    px: -8.4, py: -20.4, my: -18.4, cx: 5.6, cy: -15, hx: 13.2, hy: -22.8, fnx: 11, fny: -1, fna: 14, ffx: 13.4, ffy: -2.2, ffa: 14,
    hnx: -13.4, hny: -8.6, hna: 40, hfx: -11, hfy: -9.4, hfa: 40, t0: -150, t1: -120, t2: -100, t3: -70, tl: 18, pitch: 0.16,
  });

  function mix(a, b, t) {
    const out = {};
    for (const k in b) out[k] = lerp(a[k], b[k], t);
    return out;
  }

  // ---- gaits ----
  // A walk (each paw in turn), a trot (diagonal pairs) and a gallop (hind paws, then front paws, the back flexing between).
  // gait runs 0–2 through them. A planted paw moves back exactly as fast as the cat moves on, so it never slides.
  const GAITS = [
    { stride: 23, duty: 0.62, lift: 3, near: [0, 0.25], far: [0.5, 0.75], bob: 0.35 },
    { stride: 33, duty: 0.46, lift: 4, near: [0, 0.5], far: [0.5, 1], bob: 0.8 },
    { stride: 62, duty: 0.26, lift: 5, near: [0, 0.46], far: [0.1, 0.56], bob: 1.8 },
  ];
  const gaitFor = (v) => (v < 30 ? 0 : v < 60 ? (v - 30) / 30 : v < 90 ? 1 : v < 130 ? 1 + (v - 90) / 40 : 2);
  function gaitAt(g) {
    const i = Math.min(1, Math.floor(g)), a = GAITS[i], b = GAITS[i + 1], t = g - i, of = (k) => lerp(a[k], b[k], t);
    return { stride: of('stride'), duty: of('duty'), lift: of('lift'), bob: of('bob'),
      near: a.near.map((v, j) => lerp(v, b.near[j], t)), far: a.far.map((v, j) => lerp(v, b.far[j], t)) };
  }
  // Where a paw is in its step: forward of (or behind) its shoulder, lifted, and how far its wrist is bent.
  function step(phase, { stride, duty, lift }) {
    const p = fract(phase), reach = stride * duty / 2;
    if (p < duty) return { x: lerp(reach, -reach, p / duty), y: 0, a: Math.max(0, p / duty - 0.8) * 130 };
    const s = (p - duty) / (1 - duty);
    return { x: lerp(-reach, reach, ease(s)), y: -lift * Math.sin(s * Math.PI) ** 0.8, a: lerp(62, -14, s) * Math.sin(Math.min(1, s * 1.15) * Math.PI) ** 0.5 };
  }
  function stride(p, phase, gait, creep) {
    const g = creep ? { stride: 15, duty: 0.72, lift: 1.8, bob: 0.15, near: [0, 0.25], far: [0.5, 0.75] } : gaitAt(gait);
    const run = creep ? 0 : clamp(gait - 1, 0, 1);
    for (const [name, offset, hind] of [['hn', g.near[0], 1], ['fn', g.near[1], 0], ['hf', g.far[0], 1], ['ff', g.far[1], 0]]) {
      const s = step(phase - offset, g);
      p[`${name}x`] += s.x + (hind ? 1 : -0.6); p[`${name}y`] = s.y; p[`${name}a`] = s.a;
      if (hind) p[`${name}k`] += clamp(-s.x * 2.6, -24, 24) + s.a * -0.25;
    }
    // The weight rolls from hip to shoulder, and the head stays level by nodding against it.
    const beat = wave(phase * 2 + 0.12) * (1 - run), leap = wave(phase + 0.02) * run;
    p.py += beat * g.bob - Math.abs(leap) * 1.2 + leap * 1.5;
    p.cy += -beat * g.bob - Math.abs(leap) * 1.2 - leap * 1.7;
    p.my += (leap < 0 ? 2.7 : 1) * leap; // the back arches as the legs gather, and flattens as they reach
    p.mx += leap * 0.6;
    p.hy += -beat * g.bob * 0.4 - leap * 0.9; p.hx += beat * 0.25 + run * 0.8 - leap * 0.5;
    p.tilt += wave(phase + 0.1) * (creep ? 1 : 2.2) * (1 - run);
    if (creep) return;
    const trot = clamp(gait, 0, 1);
    p.hy += trot * 0.7; p.t0 -= run * 22; p.t1 -= trot * 12 + run * 38; p.t2 -= trot * 14 + run * 58; p.t3 -= run * 88;
    p.tl -= run * 7; p.tw = lerp(5, 9, trot); p.ear += run * 0.45;
  }

  // ---- which pose ----
  function poseKey(cat) {
    if (cat.state === 'climb' || cat.state === 'held') return cat.state;
    if (cat.air || Math.abs(cat.vy) > 1) return 'air';
    if (cat.inBox && (cat.state === 'box' || cat.state === 'petted')) return 'box';
    if (['sniff', 'sleep', 'loaf', 'stretch', 'eat', 'stalk', 'ready', 'belly'].includes(cat.state)) return cat.state;
    if (cat.state === 'petted') return cat.low ? 'cosy' : 'petted';
    if (cat.state === 'creep') return 'stalk';
    if (cat.state === 'find' || cat.state === 'give') return 'nuzzle';
    if (cat.state === 'nosed') return 'nosed';
    if (Math.abs(cat.vx) > 1) return 'go';
    if (cat.state === 'greet' || cat.state === 'groom' || cat.state === 'groomed') return cat.state;
    if (cat.state === 'spar') return 'spar';
    if (cat.state === 'settle') return (cat.stateTime || 0) > 1.9 ? 'knead' : 'settle';
    if (cat.state === 'lick' || cat.state === 'bat') return cat.state;
    return 'sit';
  }
  const REST = { sit, loaf, sleep, eat, stretch, stalk, ready, settle, knead, climb, go: stand, lick: sit, bat: sit, spar: sit, held, belly, petted: sit, cosy: loaf, sniff, nuzzle, box, nosed: sit, greet, groom, groomed };
  const BLEND = { sniff: 0.3, nuzzle: 0.3, box: 0.3, held: 0.24, belly: 0.5, petted: 0.35, cosy: 0.35, air: 0.12, go: 0.22, sleep: 0.55, loaf: 0.45, stretch: 0.4, eat: 0.35, climb: 0.2, ready: 0.18, settle: 0.2, knead: 0.4 };

  // The pose for this moment. `still` (reduced motion) stops the clock and the footwork.
  function target(cat, scale, rig, still) {
    const key = poseKey(cat), t = still ? 0 : cat.t || 0, since = cat.stateTime || 0;
    const speed = Math.abs(key === 'climb' ? cat.vy : cat.vx) / scale, moving = speed > 0.3;
    const gait = rig ? rig.gait : gaitFor(speed);
    const phase = still ? 0.1 : rig ? rig.phase : t * speed / (key === 'climb' ? 20 : key === 'stalk' ? 15 : gaitAt(gait).stride);
    let p;
    if (key === 'air') {
      const v = clamp(cat.vy / scale / 150, -1, 1);
      p = v < 0 ? mix(apex, rise, -v) : mix(apex, drop, v);
    } else p = { ...REST[key] };

    const breathing = key === 'sleep' ? 0.24 : key === 'loaf' ? 0.32 : 0.4;
    p.breath = (0.5 - 0.5 * Math.cos(t * breathing * TAU)) * (key === 'sleep' ? 0.55 : 0.3);
    if (key === 'go') stride(p, phase, gait, false);
    if (key === 'stalk' && moving) stride(p, phase, 0, true);
    if (key === 'settle') stride(p, still ? 0 : since * 1.6, 0, true);
    if (key === 'climb') {
      const reach = wave(phase), other = wave(phase + 0.5);
      p.fny += reach * 4.4; p.ffy += other * 4.4; p.hny += other * 3.6; p.hfy += reach * 3.6;
      p.fnx -= Math.max(0, wave(phase + 0.25)) * 2.4; p.ffx -= Math.max(0, wave(phase + 0.75)) * 2.4;
      p.cx += reach * 0.4; p.px -= reach * 0.5; p.tilt += reach * 3;
    }

    const watching = !!cat.watch, hunting = key === 'stalk' || key === 'ready' || watching;
    // The tail speaks: a twitching tip on the hunt, a slow swish when smug, a lazy curl the rest of the time.
    const flick = (rate, size) => wave(t * rate) * size;
    if (hunting) { p.t3 += flick(2.6, 34); p.t2 += flick(2.6, 12) * wave(t * 0.7); p.tw = 3; p.pupil = 1; }
    else if (cat.state === 'smug') { p.t2 += flick(0.9, 16); p.t3 += flick(0.9, 40); }
    else if (key === 'loaf' || key === 'cosy' || key === 'sit' || key === 'lick' || key === 'eat') p.t3 += bump(fract(t / 5.3), 0.1, 0.42) * wave(t * 1.2) * 48;
    else if (key === 'go') { p.t2 += wave(phase - 0.15) * 9; p.t3 += wave(phase - 0.3) * 20; }

    if (key === 'nosed') {
      // Something on the end of its nose: stares at it, breathes in... and sneezes.
      const left = (cat.dur || 4) - since, inhale = ease(clamp((1 - left) / 0.45, 0, 1)) * (left > 0.5 ? 1 : 0), out = left <= 0.5 ? 1 - ease(clamp((0.5 - left) / 0.42, 0, 1)) : 0;
      p.cross = left > 0.55 ? 1 : 0; p.pupil = 0.75; p.yaw = 0.12; p.earL += 0.1; p.earR += 0.1;
      p.hy -= inhale * 1.2; p.hx -= inhale * 0.8; p.pitch -= inhale * 0.35; p.ear += inhale * 0.3 + out * 0.7; p.lid = Math.max(inhale * 0.75, out > 0.1 ? 1 : 0); p.mouth = inhale * 0.35 + out * 0.6;
      p.hy += out * 5.5; p.hx += out * 2.6; p.pitch += out * 0.45; p.cy += out * 1.4; p.t2 += out * 30; p.t3 += out * 40;
    } else if (key === 'box') {
      const low = cat.duck || 0, asleep = cat.mood === 'doze', fuss = cat.state === 'petted';
      if (asleep) p = { ...p, ...doze, breath: p.breath * 2 }; else if (low > 0.001) { const { breath } = p; p = { ...mix(p, duck, low), breath }; }
      if (low > 0.5) p.t3 += flick(2.4, 40);
      if (fuss) { p.lid = 1; p.smile = 1; p.pitch -= 0.1; p.tilt += still ? 0 : wave(t * 0.55) * 4; }
      if (!still && !asleep) p.hy += wave(t * 0.4) * 0.25;
    } else if (key === 'greet') {
      const nod = still ? 0 : wave(t * 0.7), touch = still ? 1 : Math.min(1, since * 2);
      p.hx += touch * 0.6 + nod * 0.25; p.hy += nod * 0.5; p.tilt += nod * 4; p.t3 += still ? 0 : wave(t * 0.9) * 16;
    } else if (key === 'groom') {
      // Long licks, up and back over the other's ears, with a pause for thought now and then.
      const n = fract(since * 1.5), busy = fract(since / 3.4) < 0.8 ? 1 : 0, lick = still ? 0.5 : busy * ease(1 - Math.abs(n * 2 - 1));
      p.hy += 1.6 - lick * 2.8; p.hx += lick * 0.7; p.pitch += 0.16 - lick * 0.36; p.tongue = still || busy ? 0.35 + lick * 0.65 : 0; p.mouth = p.tongue * 0.25; p.lid = busy ? 0.85 : 0.35;
    } else if (key === 'groomed') {
      const push = still ? 0 : wave(t * 1.5);
      p.hy += push * 0.35; p.tilt += push * 2.5; p.t3 += still ? 0 : wave(t * 0.5) * 14;
    } else if (key === 'nuzzle') {
      const root = still || cat.state === 'give' ? 0 : wave(t * 1.7);
      p.hx += root * 0.9; p.hy += Math.abs(root) * 0.5; p.tilt += root * 4;
    } else if (key === 'sniff') {
      const snuff = still ? 0 : Math.max(0, wave(t * 2.6)) * (fract(t / 1.6) < 0.7 ? 1 : 0), lean = still ? 0 : wave(t * 0.45);
      p.hx += lean * 1.1; p.hy += lean * 0.7 + snuff * 0.35; p.cx += lean * 0.4; p.pitch -= snuff * 0.07;
    } else if (key === 'ready') {
      const wiggle = still ? 0 : wave(t * 3.1);
      p.px += wiggle * 1.15; p.mx += wiggle * 0.4; p.hnx += Math.max(0, wiggle) * 0.8; p.hfx -= Math.max(0, -wiggle) * 0.8;
      p.hny = -Math.max(0, wiggle) * 0.9; p.hfy = -Math.max(0, -wiggle) * 0.9; p.t1 += wiggle * 8;
    } else if (key === 'knead') {
      const press = still ? 0.6 : wave(since * 1.35);
      p.fny = -Math.max(0, press) * 3; p.ffy = -Math.max(0, -press) * 3; p.fna = Math.max(0, press) * 26; p.ffa = Math.max(0, -press) * 26;
      p.cy += Math.abs(press) * 0.35; p.tilt += press * 2.4; p.hy += Math.abs(press) * 0.4;
    } else if (key === 'eat') {
      // Down for a mouthful, up a little to chew.
      const cycle = fract(t / 1.25), dip = bump(cycle, 0, 0.42), chew = cycle > 0.42 ? wave((cycle - 0.42) * 6.2) : 0;
      p.hy += dip * 2.3 - 0.6; p.hx += dip * 0.5; p.pitch += dip * 0.12; p.cy += dip * 0.4;
      p.mouth = Math.max(dip * 0.3, chew * 0.2); p.tongue = bump(cycle, 0.12, 0.34) * 0.8; p.tilt += chew * 1.2;
      p.ear += dip * 0.12;
    } else if (key === 'stretch') {
      const reach = still ? 1 : bump(clamp(since, 0.1, 1.95), 0, 2);
      p.cy += reach * 0.6; p.py -= reach * 0.9; p.fnx += reach * 1.6; p.ffx += reach * 1.6; p.t3 += reach * 20;
      p.mouth = bump(since, 0.35, 1.7); p.hy -= p.mouth * 0.8; p.pitch -= p.mouth * 0.2; p.ear += p.mouth * 0.4;
    } else if (key === 'petted' || key === 'cosy') {
      // Eyes shut, pushing its head up into the hand, until it has had about enough and its tail says so.
      const huff = cat.huff || 0, sway = still ? 0 : wave(t * 0.55), press = still ? 0 : wave(t * 1.1);
      p.lid = lerp(1, 0.45, huff); p.smile = 1 - huff; p.hy -= key === 'cosy' ? 0.6 : 0.9; p.pitch -= 0.12; p.tilt += sway * 4; p.hx += sway * 0.5; p.ear += 0.12 + huff * 0.6; p.brow = huff;
      if (key === 'petted') { p.t1 += 40; p.t2 += 62; p.t3 += 30 + sway * 16; p.tl += 1; p.fny = -Math.max(0, press) * 1.3 * (1 - huff); p.ffy -= Math.max(0, -press) * 1.3 * (1 - huff); }
      p.t3 += huff * flick(2.2, 46); p.t2 += huff * flick(2.2, 16);
    } else if (key === 'belly') {
      const paddle = still ? 0 : wave(t * 0.8), kick = still ? 0 : cat.kick || 0, beat = wave(t * 5.5);
      p.fny += paddle * 0.9; p.ffy -= paddle * 0.9; p.fna += paddle * 14; p.ffa -= paddle * 14; p.hnx += paddle * 0.6; p.hfx -= paddle * 0.6; p.tilt += wave(t * 0.4) * (still ? 0 : 5);
      p.t3 += (still ? 0 : wave(t * 0.6)) * 30;
      if (cat.kick > 0) { // got you! holds on with its front paws and kicks with the back ones
        p.fnx += 1.4; p.ffx += 2.4; p.fny += 1.2; p.fna -= 30; p.ffa -= 30; p.hnx += 4 + beat * 3.4 * kick; p.hfx += 5 - beat * 3.4 * kick; p.hny += beat * 1.6 * kick; p.hfy -= beat * 1.6 * kick;
        p.lid = 0.25; p.smile = 0; p.pupil = 1; p.ear = 0.7; p.brow = 1; p.mouth = 0.3; p.t3 += beat * 20;
      }
    } else if (key === 'held') {
      // Startled at first, then resigned to it. The body swings under the hand, and now and then the legs have a go at running.
      const swing = still ? 0 : cat.swing || 0, calm = ease(clamp((since - 1) / 1.2, 0, 1)) * (1 - clamp(Math.abs(cat.sway || 0) / 5, 0, 1)), run = still ? 0 : bump(fract(since / 6.5), 0.62, 0.84);
      const at = (y) => swing * (y + 25) * cat.dir; // how far each part swings, by how far below the hand it is
      for (const k of ['m', 'p', 'fn', 'ff', 'hn', 'hf']) p[`${k}x`] += at(p[`${k}y`]) * 0.8;
      p.hx += at(-23) * 0.5; p.tilt += swing * 12 * cat.dir; for (const k of ['t0', 't1', 't2']) p[k] -= swing * 22 * cat.dir;
      for (const [k, o] of [['fn', 0], ['ff', 0.5], ['hn', 0.5], ['hf', 0]]) { const s = wave(since * 2.2 + o) * run; p[`${k}x`] += s * 2.4; p[`${k}a`] += s * 24; }
      p.lid = Math.max(p.lid, calm * 0.42); p.pupil = lerp(1, 0.35, calm); p.ear = lerp(0.34, 0.1, calm); p.t3 += wave(t * 0.8) * (still ? 0 : 18);
    } else if (key === 'lick') wash(p, still ? 0.3 : since);
    else if (key === 'spar' && cat.flinch > 0 && !still) { p.hx -= 1.6 * cat.flinch; p.ear += 0.5 * cat.flinch; p.lid = Math.max(p.lid, 0.5 * cat.flinch); }
    if ((key === 'bat' || key === 'spar') && cat.paw) {
      // The paw reaches for its target (cat.paw, from the feet in screen pixels) as far as the leg allows.
      const sx = 4, sy = -11;
      let dx = cat.paw.x * cat.dir / scale - sx, dy = cat.paw.y / scale - sy;
      const length = Math.hypot(dx, dy), longest = 17;
      if (length > longest) { dx *= longest / length; dy *= longest / length; }
      p.fnx = clamp(sx + dx, 8, 23.4); p.fny = clamp(sy + dy, -31, -0.4) + 1.6;
      p.fna = p.fny < -14 ? -38 : p.fny < -4 ? -12 : 0;
      p.over = 1; p.pupil = 1; p.cx += 0.5; p.hx -= 0.6; p.ear = -0.05;
    }

    // A swipe at a ball or a cup: the paw goes back, then lashes out. It works in any pose, even mid-leap.
    if (cat.swat > 0 && key !== 'climb') {
      const s = 1 - clamp(cat.swat / 0.4, 0, 1), out = still ? 1 : s < 0.25 ? ease(s / 0.25) : 1 - ease((s - 0.25) / 0.75);
      const low = p.cy > -11;
      p.fnx = lerp(p.fnx, p.cx + (low ? 13 : 16), out); p.fny = lerp(p.fny, p.cy + (low ? 3 : 2) - wave(s * 0.5) * 3, out); p.fna = -18 * out; p.over = 1; p.pupil = 1;
    }
    if (cat.state === 'smug') { p.lid = 0.5; p.smile = 1; p.pitch -= 0.12; p.hy += 0.2; p.tilt += -3; }
    if (watching) { p.pitch -= 0.1; p.mouth = Math.max(p.mouth, (still ? 0 : Math.abs(wave(t * 4.4))) * 0.32); p.hx += still ? 0 : wave(t * 8.8) * 0.12; }

    attention(p, cat, key, scale, rig, t, still);
    if (rig && rig.impact > 0.01) { // landing: the legs soak it up
      const i = rig.impact;
      p.py += 3.4 * i; p.my += 3.8 * i; p.cy += 4 * i; p.hy += 4.6 * i; p.pr += 0.5 * i; p.mr += 0.4 * i; p.ear += 0.5 * i; p.fnx += 0.8 * i; p.hnx -= 0.8 * i;
    }
    return p;
  }

  // Washing: licks a paw a few times, then wipes it over an ear and down the cheek.
  function wash(p, t) {
    const cycle = fract(t / 4.2) * 4.2, licking = cycle < 2.2;
    p.over = 1; p.lid = 0.96; p.smile = 1; p.yaw = 0.18; p.hx = 2.4; p.hy = -23; p.pitch = 0.3;
    const mouth = { x: p.hx + 5, y: p.hy + 7.8 };
    if (licking) {
      const lap = Math.max(0, wave(cycle * 1.9));
      p.tongue = lap; p.mouth = lap * 0.3; p.fnx = mouth.x + 0.9; p.fny = mouth.y + 2.1 - lap * 0.8; p.fna = -66;
      p.hy += lap * 0.8; p.tilt = 7 + lap * 3;
    } else {
      const wipe = fract(cycle - 2.2), down = wipe < 0.6 ? ease(clamp(wipe / 0.45 - 0.33, 0, 1)) : 1 - ease((wipe - 0.6) / 0.4), fade = Math.min(1, (cycle - 2.2) * 6, (4.2 - cycle) * 6);
      p.fnx = lerp(mouth.x + 0.9, p.hx + lerp(6.2, 7.4, down), fade); p.fny = lerp(mouth.y + 2.1, p.hy + lerp(-4.4, 6, down), fade);
      p.fna = -66 - 20 * fade; p.tilt = 7 + fade * lerp(9, 2, down); p.earR = fade * (1 - down) * 0.7; p.pitch += 0.1 * fade;
    }
  }

  // Head, eyes and ears follow whatever has the cat's attention. The eyes lead and the head comes after them.
  const FACES = new Set(['box', 'sniff', 'greet', 'held', 'petted', 'cosy', 'sit', 'go', 'stalk', 'ready', 'loaf', 'climb', 'air', 'bat', 'spar', 'knead', 'settle']);
  function lookTarget(cat, scale) {
    if (!cat.look) return { x: 0, y: 0, on: 0 };
    const x = cat.look.x * cat.dir / scale, y = cat.look.y / scale + 24, d = Math.hypot(x, y, 26);
    return { x: x / d, y: y / d, on: 1 };
  }
  function attention(p, cat, key, scale, rig, t, still) {
    const look = rig ? rig.look : lookTarget(cat, scale);
    p.gazeX = look.x; p.gazeY = look.y;
    if (FACES.has(key)) {
      const free = key === 'sit' || (key === 'box' && !cat.mood?.startsWith('doze')) ? 1 : key === 'box' ? 0 : key === 'loaf' || key === 'knead' ? 0.6 : key === 'petted' || key === 'cosy' ? 0.7 : 0.4;
      p.yaw = lerp(p.yaw, clamp(look.x * 0.85, -0.62, 0.72), look.on * free);
      p.pitch += clamp(look.y * 0.5, -0.34, 0.26) * look.on * free;
      p.tilt += look.on * free * look.x * look.y * -7;
      if (key === 'sit' && !look.on) { // looking idly about
        const n = Math.floor(t / 3.7), glance = ease(clamp(fract(t / 3.7) * 7, 0, 1)), at = (i) => (hash(i) - 0.5) * 0.5;
        p.yaw += still || t < 3.7 ? 0 : lerp(at(n - 1), at(n), glance);
      }
    }
    if (still) return;
    // Quick blinks at odd moments, and an ear that turns towards nothing in particular.
    const beat = Math.floor(t / 3.1), into = t - beat * 3.1 - 0.4 - hash(beat) * 2.2;
    if (key !== 'bat' && key !== 'spar') p.lid = Math.max(p.lid, bump(into, 0, 0.17));
    const twitch = Math.floor(t / 4.3), when = t - twitch * 4.3 - 0.3 - hash(twitch + 50) * 3, turn = Math.max(0, bump(when, 0, 0.13), bump(when, 0.16, 0.3)) * 0.42;
    if (hash(twitch + 9) < 0.5) p.earL += turn; else p.earR += turn;
    // A slow blink (half closed, closed, half closed) is how cats say they trust you.
    if (cat.blink > 0) p.lid = Math.max(p.lid, ease(clamp(Math.min(cat.blink, 1.4 - cat.blink) * 3.2, 0, 1)));
  }

  // Keeps every joint far enough inside the room for the whole drawing to fit, even halfway between two poses.
  function fit(p, room) {
    const x = (v, m) => clamp(v, room.left + m, room.right - m), y = (v, up, down) => clamp(v, room.top + up, room.bottom - down);
    for (const [k, r] of [['p', 'pr'], ['m', 'mr'], ['c', 'cr']]) { p[`${k}x`] = x(p[`${k}x`], p[r] + 1.4); p[`${k}y`] = y(p[`${k}y`], p[r] + 1.4, p[r] + 0.6); }
    p.hx = x(p.hx, 10.2); p.hy = y(p.hy, 13.4, 9);
    const wall = room.right < 0.1;
    p.floor = room.bottom; // below its feet for a moment, as it hauls itself up over a ledge
    for (const k of ['fn', 'ff', 'hn', 'hf']) {
      p[`${k}x`] = clamp(p[`${k}x`], room.left + 4.2, room.right - (wall && p[`${k}a`] < -60 ? 0.1 : 4.2)); p[`${k}y`] = y(p[`${k}y`], 5, 0);
    }
    return p;
  }

  // The last pose as seen from where the cat is now. Stepping onto a wall or off the top of one, or being put down, moves its
  // origin, not its body. Any other sudden move is the cat being put back on a screen, where all of it has to be at once.
  function carried(prev, cat, scale, key) {
    const dx = (prev.x - cat.x) / scale * cat.dir, dy = (prev.y - cat.y) / scale, from = { ...prev.pose }, { left, right, top, bottom } = prev.room;
    if (((key === 'climb') === (prev.key === 'climb') && prev.key !== 'held') || Math.hypot(dx, dy) > 60) return { from, fromRoom: prev.room };
    for (const k of ['p', 'm', 'c', 'h', 'fn', 'ff', 'hn', 'hf']) { from[`${k}x`] += dx; from[`${k}y`] += dy; }
    return { from, fromRoom: { left: left + dx, right: right + dx, top: top + dy, bottom: bottom + dy } };
  }

  // ---- turning round ----
  // A cat turns on the spot, by way of facing you: the head goes first, then the chest, the rump and last the tail. Each
  // has its own heading, from 1 (right) through 0 (straight at you) to -1 (left), eased along by a spring that never overshoots.
  const HEADINGS = { front: 14, rear: 10.5, tail: 7.5 }, LOOKING = 17;
  function eased([x, v], to, rate, dt) {
    const off = x - to, push = (v + rate * off) * dt, fade = Math.exp(-rate * dt), next = to + (off + push) * fade, speed = (v - rate * push) * fade;
    return Math.abs(next - to) < 0.004 && Math.abs(speed) < 0.1 ? [to, 0] : [next, speed];
  }
  // A pose is drawn facing right or mirrored, so once the chest has swung past the middle the near legs are the far ones.
  function swapped(prev) {
    const pose = { ...prev.pose }, { left, right, top, bottom } = prev.room;
    for (const [a, b] of [['fn', 'ff'], ['hn', 'hf']]) for (const k of ['x', 'y', 'a']) { pose[a + k] = prev.pose[b + k]; pose[b + k] = prev.pose[a + k]; }
    [pose.hnk, pose.hfk] = [prev.pose.hfk, prev.pose.hnk];
    return { ...prev, pose, room: { left: -right, right: -left, top, bottom } };
  }
  const settled = (dir) => ({ front: [dir, 0], rear: [dir, 0], tail: [dir, 0], twist: [0, 0], side: dir });

  const TIMED = new Set(['lick', 'stretch', 'settle', 'knead']);
  // Moves the skeleton on by dt. The result is a new object each time, so a copy of a cat keeps the pose it was copied in.
  function animate(cat, dt, scale, still) {
    if (still) { cat.rig = null; return; }
    const prev = cat.rig, key = poseKey(cat), look = lookTarget(cat, scale);
    const speed = Math.abs(key === 'climb' ? cat.vy : cat.vx) / scale, wanted = gaitFor(speed);
    const near = (rate) => 1 - Math.exp(-dt * rate);
    const rig = prev ? { ...prev } : { phase: 0, gait: wanted, ...settled(cat.dir), look, impact: 0, mix: 1, from: null, fall: 0 };
    if (prev) {
      rig.gait = prev.key === 'go' ? lerp(prev.gait, wanted, near(7)) : wanted;
      const about = cat.dir !== prev.dir, from = about ? -prev.look.x : prev.look.x; // what it looks at stays where it was
      rig.look = { x: lerp(from, look.x, near(9)), y: lerp(prev.look.y, look.y, near(9)), on: lerp(prev.look.on, look.on, near(6)) };
      rig.impact = prev.impact * Math.exp(-dt * 9);
      if (prev.key === 'air' && key !== 'air') rig.impact = clamp(prev.fall / 170, 0, 1);
      let last = prev;
      if (key === 'climb') Object.assign(rig, settled(cat.dir));
      else {
        const heading = cat.dir * (1 - 0.8 * (cat.toYou || 0));
        for (const part in HEADINGS) { const [at, v] = eased(prev[part], heading, HEADINGS[part], dt); rig[part] = [clamp(at, -1, 1), v]; }
        rig.twist = eased(prev.twist, 0, LOOKING, dt);
        rig.side = rig.front[0] > 0 ? 1 : rig.front[0] < 0 ? -1 : prev.side;
        rig.phase += Math.abs(rig.front[0] - prev.front[0]) * 0.3; // its feet shuffle round under it
        if (rig.side !== prev.side) { last = swapped(prev); rig.phase += 0.5; }
      }
      // Even in the same pose, a swipe can be interrupted (often by the next one), a fall can turn into a jump, and the
      // moves that run on the behaviour's own clock can start again.
      const cut = (prev.swat > 0 && (cat.swat > prev.swat || (!cat.swat && prev.swat > dt * 1.5))) ||
        (key === 'air' && Math.abs(cat.vy - prev.vy) / scale > 100) || (TIMED.has(key) && cat.stateTime < prev.since);
      if (key !== prev.key || cut || last !== prev) {
        Object.assign(rig, carried(last, cat, scale, key));
        rig.over = key !== prev.key ? BLEND[key] || 0.28 : cut ? 0.12 : Math.max(0.12, prev.over * (1 - prev.mix) || 0); rig.mix = 0;
      }
      if (about && rig.from) rig.from = { ...rig.from, gazeX: -rig.from.gazeX };
      rig.mix = Math.min(1, rig.mix + dt / (rig.over || 0.28));
    }
    rig.phase += speed * dt / (key === 'climb' ? 20 : key === 'stalk' ? 15 : gaitAt(rig.gait).stride);
    rig.fall = key === 'air' ? Math.max(0, cat.vy / scale) : 0;
    Object.assign(rig, { key, dir: cat.dir, x: cat.x, y: cat.y, swat: cat.swat || 0, vy: cat.vy, since: cat.stateTime });
    const next = target(cat, scale, rig, false), room = roomFor(key), part = ease(rig.mix);
    const blending = rig.mix < 1 && rig.from;
    // The room blends along with the joints, so a body on its way from one place to the other is never cut off by either.
    rig.room = blending ? mix(rig.fromRoom, room, part) : room;
    rig.pose = fit(blending ? mix({ ...next, ...rig.from }, next, part) : next, rig.room);
    // The face carries on from where it was pointing, and swings round to where the new pose has it.
    if (prev && prev.dir !== cat.dir && key !== 'climb') rig.twist = [prev.pose.yaw * prev.dir + prev.twist[0] - rig.pose.yaw * cat.dir, prev.twist[1]];
    cat.rig = rig;
  }

  // What to draw: the animated skeleton if there is one for what the cat is doing now, or else the pose it is heading for.
  // `side` says whether it is mirrored; the headings, yaw and gaze are as seen in that mirror, so a heading of 1 is side on.
  function current(cat, scale, still) {
    const key = poseKey(cat), room = roomFor(key);
    if (!still && cat.rig && cat.rig.key === key) {
      const { room, pose, side, front, rear, tail, twist, dir } = cat.rig;
      return { key, room, pose, side, front: front[0] * side, rear: rear[0] * side, tail: tail[0] * side, yaw: (pose.yaw * dir + twist[0]) * side, gaze: pose.gazeX * dir * side };
    }
    const pose = fit(target(cat, scale, null, still), room);
    return { key, room, pose, side: cat.dir, front: 1, rear: 1, tail: 1, yaw: pose.yaw, gaze: pose.gazeX };
  }
  return { animate, current, clamp, lerp, ease, wave, fract, hash, bump, TAU, ROOM, WALL, HANG };
})();
