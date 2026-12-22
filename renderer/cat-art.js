// What the cat looks like: paints a pose from cat-motion.js in the colours of a coat from coats.js.
// Everything is drawn in cat units (see cat-motion.js) as smooth shapes, so it is crisp at any size and display scale.
const catArt = (() => {
  const { clamp, lerp, ease, wave, fract, hash, TAU, ROOM, HANG } = catMotion;
  const LINE = 0.5; // outline width
  const RAD = Math.PI / 180;

  // ---- shapes ----
  // All shapes wind the same way, so overlapping ones in one path fill as a single silhouette.
  function polygon(path, points) {
    let area = 0;
    points.forEach(([x, y], i) => { const [nx, ny] = points[(i + 1) % points.length]; area += x * ny - nx * y; });
    (area < 0 ? [...points].reverse() : points).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
  }
  function disc(path, x, y, rx, ry = rx, turn = 0) {
    path.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
    path.ellipse(x, y, rx, ry, turn, 0, TAU);
  }
  // A limb: a chain of [x, y, radius] as one smooth, round-ended shape, `grow` wider all round. It is a single outline
  // rather than a union of discs, because these are most of what gets drawn, every frame.
  function limb(points, grow = 0, path = new Path2D()) {
    const last = points.length - 1, along = []; // the direction from each point to the next
    for (let i = 0; i < last; i++) {
      const dx = points[i + 1][0] - points[i][0], dy = points[i + 1][1] - points[i][1];
      along.push(Math.hypot(dx, dy) > 0.01 ? Math.atan2(dy, dx) : along[i - 1] || 0);
    }
    const edge = (side) => { // one side of the limb: fanned round the outside of a bend, never folding back on the inside
      const out = [];
      points.forEach(([x, y, radius], i) => {
        const r = Math.max(0.05, radius + grow), from = along[Math.max(0, i - 1)], bend = Math.atan2(Math.sin(along[Math.min(last - 1, i)] - from), Math.cos(along[Math.min(last - 1, i)] - from));
        const steps = side * bend < -0.25 ? Math.ceil(-side * bend / 0.25) : 0;
        for (let k = 0; k <= steps; k++) {
          const a = from + bend * (steps ? k / steps : 0.5), q = [x - side * Math.sin(a) * r, y + side * Math.cos(a) * r], p = out.at(-1);
          if (!p || i === last || (q[0] - p[0]) * Math.cos(a) + (q[1] - p[1]) * Math.sin(a) > 0) out.push(q);
        }
      });
      return out;
    };
    const cap = (i, heading, from) => path.arc(points[i][0], points[i][1], Math.max(0.05, points[i][2] + grow), heading + from, heading + from + Math.PI);
    const near = edge(-1), far = edge(1).reverse();
    path.moveTo(...far.at(-1)); cap(0, along[0], Math.PI / 2);
    for (const q of near) path.lineTo(...q);
    cap(last, along[last - 1], -Math.PI / 2);
    for (const q of far) path.lineTo(...q);
    path.closePath();
    return path;
  }
  // Rounds off a chain of joints into a curve of `n` points.
  function curve(joints, n) {
    const out = [], last = joints.length - 1;
    for (let i = 0; i <= n; i++) {
      const s = i / n * last, k = Math.min(last - 1, Math.floor(s)), t = s - k;
      const [a, b, c, d] = [joints[Math.max(0, k - 1)], joints[k], joints[k + 1], joints[Math.min(last, k + 2)]];
      out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    return out;
  }

  // ---- colours ----
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const alpha = (c, a) => `rgba(${rgb(c).join(',')},${a})`;
  const luminance = (c) => rgb(c).reduce((sum, v, i) => sum + v / 255 * [0.3, 0.59, 0.11][i], 0);
  const mixed = (a, b, t) => catCoats.mix(a, b, t);
  function tones(c, calico) {
    const dark = luminance(c.fur) < 0.3;
    return {
      fur: c.fur, shade: c.shade, mark: c.markings, belly: c.belly, line: c.outline, nose: c.nose, whisker: c.whiskers,
      // Light catching the top of the coat. A dark coat needs more of it to show its shape.
      light: calico ? mixed(c.fur, '#ffffff', 0.5) : dark ? mixed(c.highlight, '#ffffff', 0.1) : mixed(c.fur, c.highlight, 0.8),
      deep: mixed(c.shade, c.outline, dark ? 0.35 : 0.22), crease: mixed(c.shade, c.outline, 0.4),
      bellyShade: mixed(c.belly, c.shade, 0.42), blush: mixed(c.fur, c.nose, 0.7), bands: Math.abs(luminance(c.markings) - luminance(c.fur)) < 0.05 ? 0.55 : 0.85,
    };
  }
  function paint(coat) {
    const p = coat.palette;
    // "Highlights & patches": a highlight clearly darker than the fur can't be a sheen, so it's a calico's patches.
    const calico = luminance(p.highlight) < luminance(p.fur) - 0.08;
    return {
      body: tones(p, calico), points: coat.points ? tones({ ...p, ...coat.points }, false) : null, patch: calico ? p.highlight : null,
      eyes: p.eyes, iris: mixed(p.eyes, '#ffffff', 0.45), rim: mixed(p.eyes, p.pupil, 0.5), pupil: p.pupil, glint: p.glint,
      mouth: mixed('#7a2f3a', p.outline, 0.25), tongue: mixed(p.nose, '#ff8a94', 0.5),
    };
  }
  const painted = new Map();
  function coatPaint(coat) {
    const key = JSON.stringify([coat.palette, coat.points]);
    let result = painted.get(key);
    if (result) painted.delete(key);
    else {
      result = paint(coat);
      if (painted.size >= 32) painted.delete(painted.keys().next().value);
    }
    painted.set(key, result);
    return result;
  }
  let current = coatPaint(catCoats.builtIn[0]), size = 3;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- painting helpers ----
  const fill = (ctx, path, style) => { ctx.fillStyle = style; ctx.fill(path); };
  function stroke(ctx, path, style, width) { ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke(path); }
  function gradient(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    return g;
  }
  function glow(ctx, x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    return g;
  }
  function inside(ctx, path, draw) { ctx.save(); ctx.clip(path); draw(); ctx.restore(); }
  function moved(path, x, y) { const p = new Path2D(); p.addPath(path, new DOMMatrix([1, 0, 0, 1, x, y])); return p; }

  // ---- turning round ----
  // The skeleton is posed side on, and turned here. Its joints get a depth (z, towards you when it is side on) and swing
  // round with it: the rump by the rear heading, the chest by the front one, and the middle of the body bends in between.
  // A joint u of the way along the body lands at at(x, y, z, u). cos and sin say how far side on or facing you that part is.
  const ahead = (heading) => (heading >= 1 ? [1, 0] : [Math.sin(heading * Math.PI / 2), Math.cos(heading * Math.PI / 2)]);
  function facing({ front, rear, tail }) {
    const part = (u) => ahead(clamp(lerp(rear, front, u), -1, 1)), ends = { front: ahead(front), rear: ahead(rear) };
    return {
      still: front >= 1 && rear >= 1 && tail >= 1, ...ends, part, head: ahead(clamp(front + (front - rear) * 0.6, -1, 1)), tail: (s) => ahead(lerp(rear, tail, s)),
      // Seen from a little above, so whatever is behind when it faces you stands a little higher.
      at(x, y, z, [cos, sin]) { return [x * cos - z * sin, y + Math.min(0, x - 9) * 0.1 * sin]; },
    };
  }

  // ---- the skeleton's limbs ----
  // The joint between a and b for bones of length l1 and l2. Bones give a little, so a limb never snaps straight or folds flat.
  function joint(a, b, l1, l2, side, give) {
    const d = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1])), k = clamp(l1 + l2, d * 1.012, d * give) / (l1 + l2);
    const p = l1 * k, q = l2 * k, x = (d * d + p * p - q * q) / (2 * d), h = Math.sqrt(Math.max(0, p * p - x * x)) * side;
    const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
    return [a[0] + ux * x - uy * h, a[1] + uy * x + ux * h];
  }
  const turned = (x, y, angle) => { const c = Math.cos(angle * RAD), s = Math.sin(angle * RAD); return [x * c - y * s, x * s + y * c]; };
  function paw(view, x, y, z, a, floor, heading) {
    const [cos, sin] = heading, [dx, dy] = turned(0.7, -1.75 - LINE, a);
    [x, y] = view.at(x, y, z, heading); a *= cos;
    const rx = lerp(2.75, 2.2, sin), ry = 1.75, reach = Math.hypot(rx * Math.sin(a * RAD), ry * Math.cos(a * RAD));
    return { x: x + dx * cos, y: Math.min(y + dy, floor - reach - LINE), a: a * RAD, rx, ry, cos, sin };
  }
  const grounded = (bones, floor) => bones.map(([x, y, r]) => [x, Math.min(y, floor - r - LINE), r]); // nothing sinks into the floor
  // Legs have width as well: z is how far out each joint is. A sitting cat's knees and hind paws splay further.
  const leg = (view, joints, z, heading, near) => joints.map(([x, y, r], i) => [...view.at(x, y, near ? z[i] : -z[i], heading), r]);
  function frontLeg(p, near, view) {
    const [fx, fy, fa] = near ? [p.fnx, p.fny, p.fna] : [p.ffx, p.ffy, p.ffa];
    const shoulder = [p.cx + (near ? -0.5 : 2), p.cy + 1.2], [wx, wy] = turned(-0.4, -3.4, fa), [tx, ty] = turned(0.5, -2.2, fa), wrist = [fx + wx, fy + wy];
    const elbow = joint(shoulder, wrist, 6, 5.4, 1, p.give), slim = lerp(lerp(1, 0.8, p.tuck), 0.76, near ? p.over : 0) * lerp(1, 0.72, view.front[1]);
    return { bones: grounded(leg(view, [[...shoulder, 3.5 * slim], [...elbow, 2.5 * slim], [...wrist, 1.8], [fx + tx, fy + ty, 1.7]], [3.4, 3.9, 3.3, 3.2], view.front, near), p.floor),
      paw: paw(view, fx, fy, near ? 3.2 : -3.2, fa, p.floor, view.front), front: true, near, floor: p.floor };
  }
  function hindLeg(p, near, view) {
    const [fx, fy, fa, k] = near ? [p.hnx, p.hny, p.hna, p.hnk] : [p.hfx, p.hfy, p.hfa, p.hfk];
    const hip = [p.px + (near ? 0 : 2), p.py + 0.6], a = (k + fa * 0.35) * RAD, [bx, by] = turned(-0.8, -2.3, fa), [tx, ty] = turned(1.2, -2.2, fa), heel = [fx + bx, fy + by];
    const hock = [heel[0] + 4.3 * Math.cos(a), Math.min(p.floor - 1.9, heel[1] + 4.3 * Math.sin(a))], knee = joint(hip, hock, 6.6, 6.2, -1, p.give);
    const splay = clamp((p.hnx - p.px) / 5, 0, 1), z = [3, 3.8 + splay, 3.5 + splay * 2.4, 3.5 + splay * 2.4, 3.5 + splay * 2.4];
    return { bones: grounded(leg(view, [[...hip, near ? p.thigh : p.thigh - 0.8], [...knee, near ? 3.3 : 2.7], [...hock, 1.75], [...heel, 1.75], [fx + tx, fy + ty, 1.65]], z, view.rear, near), p.floor),
      paw: paw(view, fx, fy, near ? z[3] : -z[3], fa, p.floor, view.rear), front: false, near, splay, floor: p.floor };
  }
  function legShape(leg, grow = 0) {
    const path = limb(grounded(curve(leg.bones, 12), leg.floor), grow);
    disc(path, leg.paw.x, leg.paw.y, leg.paw.rx + grow, leg.paw.ry + grow, leg.paw.a);
    return path;
  }
  function tailBones(p, t, room, view) {
    const n = 12, out = [], step = p.tl / n;
    // The root sits on the rump, behind and above the hips relative to the way the body lies.
    const along = Math.atan2(p.cy - p.py, p.cx - p.px);
    let x = p.px - Math.cos(along) * p.pr * 0.72 + Math.sin(along) * p.pr * 0.2, y = p.py - Math.sin(along) * p.pr * 0.72 - Math.cos(along) * p.pr * 0.2;
    if (p.wrap > 0.5) y = Math.max(y, p.py + 1.5);
    for (let i = 0; i <= n; i++) {
      const s = i / n, k = Math.min(2, Math.floor(s * 3)), angle = lerp(p[`t${k}`], p[`t${k + 1}`], ease(s * 3 - k)) + wave(t * 0.32 - s * 0.7) * p.tw * s;
      const r = 1.45 + 0.75 * Math.sin(Math.min(1, s * 1.12) * Math.PI) ** 0.7;
      x = clamp(x, room.left + r + LINE + 0.2, room.right - r - LINE - 0.2); y = clamp(y, room.top + r + LINE + 0.2, p.floor - r - LINE);
      out.push([x, y, r]);
      x += Math.cos(angle * RAD) * step; y += Math.sin(angle * RAD) * step;
    }
    const swung = view.still ? out : out.map(([x, y, r], i) => { const [tx, ty] = view.at(x, y, 0, view.tail(i / n)); return [tx, Math.max(ty, room.top + r + LINE + 0.2), r]; });
    return curve(swung, 24).map(([x, y, r]) => [x, Math.min(y, p.floor - r - LINE), r]);
  }

  // The torso as a coordinate system: u runs from rump (0) to chest (1), v from the spine (-1) to the belly (1).
  // On the flanks a point also has depth: `flank` 1 is the near side and -1 the far one. When the cat rolls over, its coat goes
  // round with it: whatever ends up on the far side waits at the edge, out of sight.
  function torso(p, view) {
    const kx = 2 * p.mx - (p.px + p.cx) / 2, ky = 2 * p.my - (p.py + p.cy) / 2, breath = p.breath;
    const radius = (u) => p.pr * (1 - u) * (1 - 2 * u) + 4 * (p.mr + breath) * u * (1 - u) + (p.cr + breath * 0.6) * u * (2 * u - 1);
    const spine = (u) => {
      const v = 1 - u, x = v * v * p.px + 2 * u * v * kx + u * u * p.cx, y = v * v * p.py + 2 * u * v * ky + u * u * p.cy - breath * 0.4;
      const tx = 2 * v * (kx - p.px) + 2 * u * (p.cx - kx), ty = 2 * v * (ky - p.py) + 2 * u * (p.cy - ky), d = Math.hypot(tx, ty) || 1;
      return { x, y, tx: tx / d, ty: ty / d };
    };
    const roll = p.roll * RAD;
    const rolled = (v, flank) => {
      const a = (flank < 0 ? Math.PI - Math.asin(clamp(v, -1, 1)) : Math.asin(clamp(v, -1, 1))) - roll;
      return Math.abs(a) > Math.PI / 2 ? [Math.sign(a) * 1.15, 0] : [Math.sin(a) * Math.max(1, Math.abs(v)), Math.cos(a)];
    };
    const at = (u, v, flank = 1, upright = false) => {
      let z = flank * Math.sqrt(Math.max(0, 1 - v * v)); if (roll && !upright) [v, z] = rolled(v, flank);
      const s = spine(u), r = radius(u), x = s.x - s.ty * r * v, y = s.y + s.tx * r * v;
      return view.still ? [x, y] : view.at(x, y, z * r, view.part(u));
    };
    const bones = Array.from({ length: 13 }, (_, i) => { const s = spine(i / 12); return [...view.at(s.x, s.y, 0, view.part(i / 12)), radius(i / 12)]; });
    const s = spine(0.96), nape = radius(0.96) * -0.12, neck = [[...view.at(s.x - s.ty * nape, s.y + s.tx * nape, 0, view.front), p.cr * 0.84], [...view.at(p.hx - 1.4, p.hy + 2.6, 0, view.head), 4.7]];
    return { at, spine, radius, bones, neck };
  }

  // ---- coat patterns ----
  // Short strokes of fur lying back along the body; the same hairs in the same places in every pose.
  const HAIRS = Array.from({ length: 46 }, (_, i) => ({ u: 0.04 + 0.92 * hash(i), v: -0.82 + 1.6 * hash(i + 100), l: 0.05 + 0.05 * hash(i + 200), light: hash(i + 300) < 0.5 }));
  function furStrokes(ctx, body, tone, flank) {
    for (const light of [true, false]) {
      const path = new Path2D();
      for (const h of HAIRS) if (h.light === light) {
        path.moveTo(...body.at(h.u, h.v, flank)); path.quadraticCurveTo(...body.at(h.u - h.l * 0.5, h.v + 0.02, flank), ...body.at(h.u - h.l, h.v + 0.1, flank));
      }
      stroke(ctx, path, light ? alpha(tone.light, 0.55) : alpha(tone.deep, 0.3), 0.32);
    }
  }
  const taper = (points, width) => points.map(([x, y], i) => [x, y, width * Math.sin((0.16 + 0.84 * (1 - i / (points.length - 1))) * Math.PI * 0.62)]);
  function blotch(path, x, y, r, seed) {
    disc(path, x, y, r, r * 0.82, seed);
    for (let i = 0; i < 4; i++) { const a = seed * 3 + i * 1.7; disc(path, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.5, r * (0.45 + 0.25 * hash(seed + i))); }
  }
  function bodyMarkings(ctx, body, c, flank) {
    if (c.patch) {
      const orange = new Path2D(), black = new Path2D();
      blotch(orange, ...body.at(0.2, -0.5, flank), 4.6, 1.1); blotch(black, ...body.at(0.66, -0.62, flank), 3.9, 2.4); blotch(black, ...body.at(-0.1, 0.3, flank), 2.6, 4.1);
      fill(ctx, orange, c.patch); fill(ctx, black, c.body.mark);
      return;
    }
    const stripes = new Path2D();
    [0.02, 0.18, 0.34, 0.5, 0.66, 0.82].forEach((u, i) => {
      const reach = [0.5, 0.1, 0.36, 0, 0.3, -0.12][i];
      limb(taper([0, 0.25, 0.5, 0.75, 1].map((k) => body.at(u - 0.055 * Math.sin(k * 2.4), lerp(-1.12, reach, k), flank)), 0.86), 0, stripes);
    });
    fill(ctx, stripes, alpha(c.body.mark, c.body.bands));
    const back = new Path2D(); // the dark line along a tabby's spine
    back.moveTo(...body.at(0, -0.97)); for (let u = 0.1; u <= 0.95; u += 0.1) back.lineTo(...body.at(u, -0.99));
    stroke(ctx, back, alpha(c.body.mark, c.body.bands * 0.8), 0.9);
  }

  // ---- parts of the cat ----
  // `far` is how much a leg is in the shade on the far side, from 0 to 1. bodyShape is what a leg in front of the body grows out of.
  function drawLeg(ctx, leg, c, far, bodyShape) {
    const tone = c.body, sock = c.points || c.body, path = legShape(leg), [hip, knee, ankle] = leg.bones, foot = leg.paw, { cos, sin } = foot;
    const top = mixed(tone.fur, tone.shade, 0.75 * far), low = c.points ? mixed(sock.fur, sock.shade, far) : top;
    // Colours change along the leg, whichever way it points: at 0 is the hip or shoulder, and long is the paw.
    const long = Math.max(1, Math.hypot(foot.x - hip[0], foot.y - hip[1])), ax = (foot.x - hip[0]) / long, ay = (foot.y - hip[1]) / long;
    const along = (from, to, stops) => gradient(ctx, hip[0] + ax * from, hip[1] + ay * from, hip[0] + ax * to, hip[1] + ay * to, stops);
    if (bodyShape) {
      // Where the leg lies over the body it shows as a soft crease that fades out towards the hip.
      inside(ctx, bodyShape, () => {
        const from = hip[2] * -0.3, to = Math.max(from + 2, (knee[0] - hip[0]) * ax + (knee[1] - hip[1]) * ay + 1.5);
        fill(ctx, moved(path, 0.5 * cos, 0.1), along(from, to, [[0, alpha(tone.crease, 0)], [1, alpha(tone.crease, 0.75)]]));
      });
    }
    // A near leg grows out of the body: its fur fades in over the hip or shoulder, so the coat underneath shows through.
    const blend = !!bodyShape, from = leg.front ? -0.5 : -3, to = Math.max(from + 4, long), at = Math.min(0.5, (leg.front ? 3 : 4.5) / (to - from));
    const coat = along(from, to, [[0, blend ? alpha(top, 0) : top], [at, top], [0.55, top], [0.8, low]]);
    fill(ctx, path, coat);
    inside(ctx, path, () => {
      // Shade down the back of the leg, fading in below the hip.
      fill(ctx, path, along(-2, 6, [[0, alpha(tone.shade, 0)], [1, c.points ? sock.shade : mixed(tone.shade, tone.deep, far)]]));
      fill(ctx, moved(path, 1.05 * cos, -0.3 - 0.4 * sin), coat);
      if (!c.patch && !c.points) { // bars across the leg, curving round it
        const bars = new Path2D(), bar = (a, b, k, width, reach) => {
          const x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k), r = lerp(a[2], b[2], k), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
          limb(taper([1.1, 0.6, 0.1, -reach].map((v) => [x - uy * r * v + ux * r * 0.34 * (1 - v * v), y + ux * r * v + uy * r * 0.34 * (1 - v * v)]), width), 0, bars);
        };
        if (leg.front) { bar(hip, knee, 0.75, 0.5, 0); bar(knee, ankle, 0.1, 0.5, 0.2); } else { bar(hip, knee, 0.1, 0.85, 0); bar(hip, knee, 0.5, 0.8, 0.2); bar(hip, knee, 0.95, 0.65, 0.1); }
        fill(ctx, bars, alpha(tone.mark, tone.bands * lerp(0.9, 0.6, far)));
      } else if (c.patch && leg.near && !leg.front && cos > 0.2) { const spot = new Path2D(); blotch(spot, hip[0] - 1, hip[1] - 1, 3.4, 5.2); fill(ctx, spot, c.patch); }
      // A white sock with a ragged top.
      const white = mixed(sock.belly, sock.shade, 0.25 * far), start = leg.front ? knee.map((v, i) => lerp(v, ankle[i], 0.62)) : ankle.map((v, i) => lerp(v, leg.bones[3][i], 0.3));
      const next = leg.bones[3], d = Math.hypot(next[0] - start[0], next[1] - start[1]) || 1, ux = (next[0] - start[0]) / d, uy = (next[1] - start[1]) / d, sockShape = new Path2D();
      limb([[...start.slice(0, 2), 2], [next[0], next[1], 2.4]], 0, sockShape); disc(sockShape, foot.x, foot.y, foot.rx + 0.4, foot.ry + 0.4, foot.a);
      for (const v of [-1.5, -0.3, 0.9]) polygon(sockShape, [[start[0] - uy * (v - 0.75) , start[1] + ux * (v - 0.75)], [start[0] - uy * (v + 0.4) - ux * 3.1, start[1] + ux * (v + 0.4) - uy * 3.1], [start[0] - uy * (v + 0.95), start[1] + ux * (v + 0.95)]]);
      fill(ctx, sockShape, white);
      ctx.save(); ctx.translate(foot.x, foot.y); ctx.rotate(foot.a);
      ctx.fillStyle = gradient(ctx, 0, -0.2, 0, foot.ry, [[0, alpha(sock.bellyShade, 0)], [1, alpha(sock.bellyShade, 0.9)]]); ctx.fillRect(-4, -2, 8, 4);
      const toes = new Path2D();
      for (const x of [0.55 * cos - 0.6 * sin, 1.6 * cos + 0.6 * sin]) { toes.moveTo(x, 0.2); toes.quadraticCurveTo(x + 0.22, 0.9, x + 0.05, 1.7); }
      stroke(ctx, toes, alpha(sock.crease, 0.75), 0.3);
      ctx.restore();
    });
  }

  function drawTail(ctx, p, bones, c) {
    const tone = c.points || c.body, path = limb(bones);
    fill(ctx, limb(bones, LINE), c.body.line);
    const [x0, y0] = bones[0], [x1, y1] = bones[8];
    fill(ctx, path, tone.shade);
    inside(ctx, path, () => {
      fill(ctx, moved(path, 0.5, -0.75), c.points ? gradient(ctx, x0, y0, x1, y1, [[0, mixed(c.body.fur, tone.fur, p.wrap)], [1, tone.fur]]) : tone.fur);
      const bands = new Path2D(), n = bones.length - 1;
      for (const at of c.patch ? [] : [0.2, 0.38, 0.56, 0.74]) {
        const i = Math.round(at * n), [x, y, r] = bones[i], [bx, by] = bones[i - 1], a = Math.atan2(y - by, x - bx);
        disc(bands, x, y, 0.72, r * 1.3, a);
      }
      if (!c.patch) limb(bones.slice(Math.round(n * 0.9)), 0.2, bands);
      fill(ctx, bands, alpha(tone.mark, tone.bands));
      if (c.patch) { fill(ctx, limb(bones.slice(0, 11), 0.2), c.patch); fill(ctx, limb(bones.slice(16), 0.2), c.body.mark); }
      if (p.wrap > 0.5) return;
      const shine = new Path2D();
      bones.forEach(([x, y, r], i) => (i ? shine.lineTo(x + 0.2, y - r * 0.55) : shine.moveTo(x, y - r * 0.55)));
      stroke(ctx, shine, alpha(tone.light, 0.6), 0.5);
    });
  }

  // Turned towards you, the round of the chest comes in front of the rest of the body, with its bib in the middle.
  function drawChest(ctx, p, body, c, view, [, y0, , y1]) {
    const tone = c.body, [cos, sin] = view.front, [x, y, r] = body.bones.at(-1), bx = x + r * 0.95 * cos, w = r * (0.2 + 0.42 * sin), h = r * 1.05;
    ctx.save(); ctx.globalAlpha *= ease(clamp((sin - 0.15) / 0.6, 0, 1));
    const front = new Path2D(); disc(front, x + r * 0.25 * cos, y, r * 1.02);
    fill(ctx, front, gradient(ctx, 0, y0, 0, y1, [[0, tone.fur], [0.5, tone.fur], [1, tone.shade]]));
    const bib = new Path2D(), points = [];
    for (let i = 0; i < 22; i++) { // ragged all the way round, the tufts pointing down
      const a = i / 22 * TAU, k = i % 2 ? 1 : 0.84; points.push([bx + Math.cos(a) * w * k, y + 0.8 + Math.sin(a) * h * k + (i % 2 ? 0.5 : 0)]);
    }
    polygon(bib, points); fill(ctx, bib, tone.belly);
    const tufts = new Path2D();
    for (const [u, v] of [[-0.45, 0.1], [0.4, 0], [-0.1, 0.45], [0.3, 0.6], [-0.4, 0.7]]) { const tx = bx + u * w, ty = y + 0.8 + v * h * 0.8; tufts.moveTo(tx - 0.7, ty - 0.5); tufts.quadraticCurveTo(tx - 0.1, ty + 0.1, tx, ty + 0.6); tufts.quadraticCurveTo(tx + 0.1, ty + 0.1, tx + 0.7, ty - 0.5); }
    stroke(ctx, tufts, alpha(tone.bellyShade, 0.8), 0.32);
    ctx.restore();
  }
  function drawBody(ctx, p, body, shape, c, view) {
    const tone = c.body, under = mixed(tone.shade, tone.deep, 0.3), top = Math.min(p.py - p.pr, p.cy - p.cr, p.my - p.mr), bottom = Math.max(p.py + p.pr, p.cy + p.cr, p.my + p.mr);
    fill(ctx, shape, gradient(ctx, 0, top, 0, bottom, [[0, mixed(tone.fur, tone.light, 0.65)], [0.34, tone.fur], [0.68, tone.fur], [1, tone.shade]]));
    inside(ctx, shape, () => {
      // Chest and belly, with a ragged edge where the fur changes colour.
      const bib = new Path2D();
      const over = Math.sin(clamp(p.roll, 0, 180) * RAD); // how much of the belly is on show
      limb([[...body.at(0.24, 0.98), 0.9 + over * 2.6], [...body.at(0.5, 0.92), 1.6 + over * 2.2], [...body.at(0.75, 0.95), 2 + over * 1.8], [...body.at(1, 1), 2.7 + over], [...body.at(1.12, 0.72), 2.6]], 0, bib);
      for (const flank of over > 0.02 ? [1, -1] : [1]) for (let i = over > 0.02 ? -4 : 0; i < 9; i++) {
        const u = 0.4 + i * 0.075, depth = lerp(0.62, 0.56, ease(clamp(i / 8, 0, 1)));
        polygon(bib, [body.at(u - 0.045, depth + 0.32, flank), body.at(u - 0.03, depth - 0.13, flank), body.at(u + 0.05, depth + 0.3, flank)]);
      }
      if (over > 0.02) { const us = [0.16, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05]; polygon(bib, [...us.map((u) => body.at(u, 0.72, 1)), ...us.reverse().map((u) => body.at(u, 0.72, -1))]); }
      fill(ctx, bib, tone.belly);
      const shine = new Path2D(); // light along the back
      for (let i = 0; i <= 10; i++) { const [x, y] = body.at(0.02 + i * 0.09, -0.74, 1, true); if (i) shine.lineTo(x, y); else shine.moveTo(x, y); }
      stroke(ctx, shine, alpha(tone.light, 0.5), 1.3);
      // The far flank only comes into sight as the cat faces you.
      const [, sin] = view.front, round = Math.max(clamp(sin * 4 - 3, 0, 1), over);
      for (const [flank, seen] of [[-1, round], [1, 1]]) if (seen > 0) {
        ctx.save(); ctx.globalAlpha *= seen; bodyMarkings(ctx, body, c, flank); furStrokes(ctx, body, tone, flank); ctx.restore();
      }
      if (sin > 0.15) drawChest(ctx, p, body, c, view, [0, lerp(top, bottom, 0.3), 0, bottom]);
      ctx.fillStyle = gradient(ctx, 0, lerp(top, bottom, 0.62), 0, bottom, [[0, alpha(tone.deep, 0)], [1, alpha(tone.deep, 0.42)]]); ctx.fillRect(-30, -52, 60, 53);
      ctx.fillStyle = glow(ctx, p.hx, p.hy + 4.4, 9.4, [[0, alpha(under, 0.75)], [0.62, alpha(under, 0.5)], [1, alpha(under, 0)]]); // the head's shadow
      ctx.fillRect(p.hx - 10, p.hy - 6, 20, 21);
    });
  }

  // The head is a ball that turns (yaw) and nods (pitch): features are points on it, so they slide round as it moves.
  function drawHead(ctx, p, c, t, room) {
    const tone = c.points || c.body, base = c.body, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), sp = Math.sin(p.pitch), cp = Math.cos(p.pitch);
    const at = (x, y, z) => { const zz = z * cy - x * sy; return [x * cy + z * sy, y * cp + zz * sp]; };
    const skin = (x, y) => at(x, y, 8.4 * Math.sqrt(Math.max(0.02, 1 - (x / 9.4) ** 2 - (y / 8.2) ** 2))); // a point on the front of the skull
    ctx.save(); ctx.translate(p.hx, p.hy); ctx.rotate(p.tilt * RAD);

    // Ears first; the skull covers their roots.
    for (const side of sy >= 0 ? [1, -1] : [-1, 1]) {
      const back = p.ear + (side < 0 ? p.earL : p.earR), root = [at(side * 1.9, -6.2, 0.4), at(side * 8.1, -1.6, -0.4)];
      const tip = at(side * (6.9 + 3.4 * back), -12.1 + 4.4 * Math.max(0, back) + Math.abs(back) * 0.4, -0.8 + back * 2);
      const ear = (k, grow = 0) => {
        const [a, b] = root, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1], s = (q) => [lerp(m[0], q[0], k + grow), lerp(m[1], q[1], k + grow)], [i, o, e] = [s(a), s(b), s(tip)], path = new Path2D();
        path.moveTo(...i); path.quadraticCurveTo(lerp(i[0], e[0], 0.55) - side * 0.35, lerp(i[1], e[1], 0.55) - 0.5, e[0] - side * 0.32, e[1] + 0.2);
        path.quadraticCurveTo(e[0] + side * 0.1, e[1] - 0.25, e[0] + side * 0.36, e[1] + 0.42);
        path.quadraticCurveTo(lerp(o[0], e[0], 0.5) + side * 0.95, lerp(o[1], e[1], 0.5) - 0.3, ...o); path.closePath();
        return path;
      };
      const outer = ear(1), inner = ear(0.66), furColour = c.patch ? (side * p.hand < 0 ? c.patch : c.body.mark) : tone.fur;
      ctx.lineJoin = 'round'; stroke(ctx, outer, base.line, LINE * 2);
      fill(ctx, outer, gradient(ctx, 0, tip[1], 0, -4, [[0, c.patch ? furColour : mixed(furColour, tone.mark, 0.35)], [0.5, furColour], [1, furColour]]));
      if (back < 0.75) {
        fill(ctx, inner, gradient(ctx, 0, tip[1] + 2, 0, -3, [[0, mixed(tone.nose, tone.fur, 0.18)], [1, mixed(tone.nose, tone.deep, 0.4)]]));
        const tuft = new Path2D(), [a, b] = root; // hair growing out of the ear
        for (let i = 0; i < 4; i++) { const x = lerp(a[0], b[0], 0.2 + i * 0.1), y = lerp(a[1], b[1], 0.2 + i * 0.1) + 0.6; tuft.moveTo(x, y); tuft.quadraticCurveTo(x + side * 0.7, y - 2, lerp(x, tip[0], 0.45) + side * 0.35 * i, lerp(y, tip[1], 0.5) + i * 0.5); }
        inside(ctx, outer, () => stroke(ctx, tuft, alpha(c.points ? base.belly : tone.belly, 0.85), 0.42));
      }
    }

    // Skull, cheeks, muzzle and chin as one silhouette, with tufts of fur at the cheeks.
    const shape = (grow = 0) => {
      const path = new Path2D(), m = at(0, 3.6, 6.4), j = at(0, 4.9, 3);
      disc(path, 0, -0.5, 8.7 + grow, 7.1 + grow); disc(path, sy * 1.2, 1.9, 8.35 + grow, 5.2 + grow);
      disc(path, m[0], m[1], 3.7 + grow, 3 + grow); disc(path, j[0], j[1], 4.6 + grow, 2.5 + grow);
      for (const side of [-1, 1]) for (const [y, out, drop] of [[2, 9.3, 1.5], [3.7, 8.6, 1.6]]) {
        const x = side * out + sy * 1.2, g = grow * 1.3;
        polygon(path, [[side * 4 + sy, y - 1.6 - g], [x + side * g, y + drop + g * 0.6], [side * 4 + sy, y + 1.9 + g]]);
      }
      return path;
    };
    const skull = shape();
    fill(ctx, shape(LINE), base.line);
    fill(ctx, skull, c.points ? mixed(base.fur, base.shade, 0.8) : tone.shade);
    inside(ctx, skull, () => {
      const lit = moved(skull, 0.2, -0.95);
      if (c.points) { // a Siamese mask: dark in the middle of the face, fading out to the pale coat
        const [mx, my] = at(0, 1.6, 6);
        fill(ctx, lit, glow(ctx, mx, my, 12, [[0, tone.fur], [0.45, tone.fur], [0.86, mixed(tone.fur, base.fur, 0.72)], [1, base.fur]]));
      } else fill(ctx, lit, gradient(ctx, 0, -8, 0, 8, [[0, mixed(tone.fur, tone.light, 0.7)], [0.36, tone.fur], [1, tone.fur]]));
      if (c.patch) {
        const orange = new Path2D(), black = new Path2D();
        blotch(orange, ...skin(-5 * p.hand, -4), 3.9, 1.3); blotch(black, ...skin(5.4 * p.hand, -4.2), 3.6, 2.2); // on the same sides whichever way it faces
        fill(ctx, orange, c.patch); fill(ctx, black, base.mark);
      }
      // The pale muzzle runs up between the eyes; the pads under the nose are its two puffs.
      const muzzle = new Path2D(), [nx, ny] = at(0, 2.9, 8), [bx, by] = at(0, -0.6, 8.4);
      limb([[bx, by, 0.55], [lerp(bx, nx, 0.5), lerp(by, ny, 0.45), 1.5]], 0, muzzle); disc(muzzle, nx, ny + 1.1, 4.4, 3.1);
      const [lx, ly] = at(-2.1, 3.7, 7.4), [rx, ry] = at(2.1, 3.7, 7.4); disc(muzzle, lx, ly, 2.9, 2.3); disc(muzzle, rx, ry, 2.9, 2.3); disc(muzzle, ...at(0, 6.4, 5.6), 3.2, 1.9);
      fill(ctx, muzzle, tone.belly);
      if (!c.patch) {
        const marks = new Path2D(); // the M on a tabby's forehead, and stripes along the cheeks
        for (const [x0, x1, y1, w] of [[0, 0, -3.5, 0.62], [-1.9, -1.5, -3, 0.62], [1.9, 1.5, -3, 0.62], [-4, -3.4, -4, 0.55], [4, 3.4, -4, 0.55]]) {
          limb(taper([0, 0.33, 0.66, 1].map((k) => skin(lerp(x0, x1, k), lerp(-7.6, y1, k))), w), 0, marks);
        }
        for (const side of [-1, 1]) for (const [y0, y1, reach] of [[0.6, 1.1, 6.7], [2.9, 2.5, 6.4]]) limb(taper([0, 0.33, 0.66, 1].map((k) => skin(side * lerp(9.2, reach, k), lerp(y0, y1, k))), 0.52), 0, marks);
        fill(ctx, marks, alpha(tone.mark, tone.bands));
      }
      const hair = new Path2D();
      for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, [x, y] = skin(side * (4.6 + 3.4 * hash(i + 60)), -5.6 + 10.4 * hash(i + 80)); hair.moveTo(x, y); hair.lineTo(x + side * 0.75, y + 0.75); }
      stroke(ctx, hair, alpha(tone.light, 0.5), 0.3);
      for (const side of [-1, 1]) { const [x, y] = skin(side * 5.6, 2.7); ctx.fillStyle = glow(ctx, x, y, 2.4, [[0, alpha(tone.blush, 0.55)], [1, alpha(tone.blush, 0)]]); ctx.fillRect(x - 3, y - 3, 6, 6); }
    });

    for (const side of [-1, 1]) drawEye(ctx, p, c, tone, at(side * 3.95, -0.1, 7.1), side, clamp(Math.cos(side * 0.44 + p.yaw), 0.34, 1));
    drawMouth(ctx, p, c, tone, at);

    // Whiskers spring from the muzzle pads. Their tips stay in the cat's box, wherever the head is.
    const whiskers = new Path2D(), sway = wave(t * 0.4) * 0.35, spread = 1 + p.brow * 0.12;
    const cosT = Math.cos(p.tilt * RAD), sinT = Math.sin(p.tilt * RAD);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const [x, y] = at(side * 3.1, 3.3 + i * 0.75, 7), [tx, ty] = at(side * (12.6 - i * 0.7) * spread, 1.4 + i * 2.3 + sway, 4.2);
      const gx = p.hx + tx * cosT - ty * sinT, gy = p.hy + tx * sinT + ty * cosT;
      const k = Math.min(1, ...[[gx, room.left + 0.4, room.right - 0.4, p.hx], [gy, room.top + 0.4, room.bottom - 0.4, p.hy]].map(([v, a, b, o]) => (v < a ? (a - o) / (v - o) : v > b ? (b - o) / (v - o) : 1)));
      whiskers.moveTo(x, y); whiskers.quadraticCurveTo(lerp(x, tx * k, 0.55), lerp(y, ty * k, 0.55) - 0.55, tx * k, ty * k);
    }
    ctx.lineCap = 'round'; stroke(ctx, whiskers, alpha(tone.whisker, 0.9), 0.27);
    ctx.restore();
  }

  function drawEye(ctx, p, c, tone, [x, y], side, width) {
    const line = c.body.line, w = 2.35 * width, h = 2.6, open = 1 - p.lid;
    ctx.save(); ctx.translate(x, y); ctx.rotate(side * 0.14); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (open < 0.14) { // shut: a contented curve, or a soft lash line in passing
      const up = p.smile > 0.5 ? -1.1 : 1, lash = new Path2D();
      lash.moveTo(-w, 0.7); lash.quadraticCurveTo(0, 0.7 + up * 1.7, w, 0.7);
      stroke(ctx, lash, line, 0.62); ctx.restore(); return;
    }
    const eye = new Path2D(); // almond: a rounded eye drawn out a little at the corners
    eye.moveTo(-w * 1.06, 0.35); eye.bezierCurveTo(-w * 0.86, -h * 1.12, w * 0.86, -h * 1.12, w * 1.06, 0.35); eye.bezierCurveTo(w * 0.8, h * 1.08, -w * 0.8, h * 1.08, -w * 1.06, 0.35); eye.closePath();
    stroke(ctx, eye, line, 0.95);
    fill(ctx, eye, c.rim);
    ctx.save(); ctx.clip(eye);
    const gx = lerp(p.gazeX * 0.62 * width + 0.12, -side * 0.95 * width, p.cross), gy = lerp(p.gazeY * 0.5, 0.75, p.cross);
    const iris = new Path2D(); disc(iris, gx * 0.5, gy * 0.5 + 0.1, w * 0.95, h * 0.88);
    fill(ctx, iris, gradient(ctx, 0, -h, 0, h, [[0, mixed(c.eyes, c.pupil, 0.25)], [0.45, c.eyes], [1, c.iris]]));
    const pupil = new Path2D(); disc(pupil, gx, gy, lerp(0.42, 1.58, p.pupil) * lerp(width, 1, 0.15), lerp(1.55, 1.72, p.pupil));
    fill(ctx, pupil, c.pupil);
    ctx.fillStyle = gradient(ctx, 0, -h, 0, -h * 0.1, [[0, alpha(c.pupil, 0.5)], [1, alpha(c.pupil, 0)]]); ctx.fillRect(-4, -4, 8, 4.5); // the lid's shadow
    const glint = new Path2D(); disc(glint, -0.62 * width * p.lit + gx * 0.4, -0.86, 0.66 * lerp(width, 1, 0.3), 0.7); fill(ctx, glint, c.glint);
    const spark = new Path2D(); disc(spark, 0.72 * width * p.lit + gx * 0.4, 0.85, 0.3); fill(ctx, spark, alpha(c.glint, 0.8));
    const down = lerp(-h * 1.15, h * 0.75, Math.max(p.lid, 0)); // the lid comes down as the eye closes
    if (p.lid > 0.02) {
      const lid = new Path2D(); const frown = -side * p.brow * 0.9;
      lid.moveTo(-4, -5); lid.lineTo(4, -5); lid.lineTo(4, down - 0.2 + frown); lid.quadraticCurveTo(0, down + 0.5, -4, down - 0.2 - frown); lid.closePath();
      fill(ctx, lid, c.patch ? tone.fur : mixed(tone.fur, tone.shade, 0.25)); stroke(ctx, lid, line, 0.6);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawMouth(ctx, p, c, tone, at) {
    const line = c.body.line, [nx, ny] = at(0, 2, 8.8), [mx, my] = at(0, 3.5, 8.5), wide = Math.max(0.55, Math.cos(p.yaw));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (p.mouth > 0.04) {
      const h = 3.6 * p.mouth, w = lerp(1.2, 2, p.mouth) * wide, open = new Path2D();
      open.moveTo(mx - w, my + 0.1); open.quadraticCurveTo(mx, my - 0.5, mx + w, my + 0.1); open.bezierCurveTo(mx + w * 0.95, my + h, mx + w * 0.4, my + h * 1.12, mx, my + h * 1.12);
      open.bezierCurveTo(mx - w * 0.4, my + h * 1.12, mx - w * 0.95, my + h, mx - w, my + 0.1); open.closePath();
      stroke(ctx, open, line, 0.6); fill(ctx, open, c.mouth);
      inside(ctx, open, () => {
        const tongue = new Path2D(); disc(tongue, mx, my + h * 1.05, w * 0.72, h * 0.55); fill(ctx, tongue, c.tongue);
        if (p.mouth > 0.5) { const fangs = new Path2D(); for (const s of [-1, 1]) polygon(fangs, [[mx + s * w * 0.72, my - 0.3], [mx + s * w * 0.34, my - 0.3], [mx + s * w * 0.5, my + 1]]); fill(ctx, fangs, '#fffdf5'); }
      });
    }
    if (p.tongue > 0.03) {
      const l = 1.9 * p.tongue, tip = new Path2D(); limb([[mx + 0.1, my + 0.5, 0.72], [mx + 0.25, my + 0.4 + l, 0.78]], 0, tip);
      stroke(ctx, tip, alpha(line, 0.7), 0.45); fill(ctx, tip, c.tongue);
      const groove = new Path2D(); groove.moveTo(mx + 0.12, my + 0.5); groove.lineTo(mx + 0.22, my + 0.2 + l); stroke(ctx, groove, alpha(c.mouth, 0.45), 0.22);
    }
    const lips = new Path2D(), up = p.smile > 0.5 ? 0.35 : 0; // a little ω
    lips.moveTo(nx, ny + 0.7); lips.lineTo(mx, my); lips.quadraticCurveTo(mx - 0.9 * wide, my + 1.15, mx - 2 * wide, my + 0.35 - up);
    lips.moveTo(mx, my); lips.quadraticCurveTo(mx + 0.9 * wide, my + 1.15, mx + 2 * wide, my + 0.35 - up);
    stroke(ctx, lips, alpha(line, 0.9), 0.42);
    const nose = new Path2D(), w = 1.15 * wide;
    nose.moveTo(nx - w, ny - 0.45); nose.quadraticCurveTo(nx, ny - 0.95, nx + w, ny - 0.45); nose.quadraticCurveTo(nx + w * 0.9, ny + 0.45, nx, ny + 0.85); nose.quadraticCurveTo(nx - w * 0.9, ny + 0.45, nx - w, ny - 0.45); nose.closePath();
    stroke(ctx, nose, alpha(line, 0.55), 0.4); fill(ctx, nose, gradient(ctx, 0, ny - 0.8, 0, ny + 0.9, [[0, mixed(tone.nose, '#ffffff', 0.25)], [1, mixed(tone.nose, line, 0.12)]]));
    const shine = new Path2D(); disc(shine, nx - w * 0.3, ny - 0.38, 0.32, 0.18); fill(ctx, shine, 'rgba(255,255,255,0.75)');
    const dots = new Path2D(); // where the whiskers grow
    for (const s of [-1, 1]) for (const [x, y] of [[1.7, 3.6], [2.6, 3.3], [2.5, 4.2]]) disc(dots, ...at(s * x, y, 7.8), 0.16);
    fill(ctx, dots, alpha(tone.crease, 0.6));
  }

  // ---- the whole cat ----
  // `extras` are the soft shadow and the Zs, which aren't part of the cat you can click on. `paws` draws only its front paws,
  // to go over something the rest of it is behind.
  function render(ctx, cat, c, scale, { extras = true, clip = true, paws = false } = {}) {
    const still = reducedMotion.matches, now = catMotion.current(cat, scale, still), { key, room, side, pose } = now, t = still ? 0 : cat.t || 0;
    const view = facing(now), [cos, sin] = view.front, rearSin = view.rear[1];
    const [hx, hy] = view.at(pose.hx, pose.hy, 0, view.head), p = { ...pose, hx, hy, yaw: now.yaw, gazeX: now.gaze, tilt: pose.tilt * cos, hand: side, lit: cos };
    ctx.save();
    ctx.translate(Math.round(cat.x), Math.round(cat.y)); ctx.scale(scale * side, scale);
    if (clip) { ctx.beginPath(); ctx.rect(room.left, room.top, room.right - room.left, room.bottom - room.top); ctx.clip(); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    const legs = { hf: hindLeg(pose, false, view), ff: frontLeg(pose, false, view), hn: hindLeg(pose, true, view), fn: frontLeg(pose, true, view) }, body = torso(pose, view), tail = tailBones(pose, t, room, view);
    if (paws) { const only = new Path2D(); for (const { paw: q } of [legs.fn, legs.ff]) if (q.y < -13.2) disc(only, q.x, q.y, q.rx + LINE, q.ry + LINE, q.a); ctx.clip(only); extras = false; }
    if (extras && key !== 'box' && key !== 'air' && key !== 'climb' && p.floor < 6) {
      ctx.save(); ctx.globalAlpha *= 1 - Math.max(0, p.floor) / 6; // no shadow while it hangs from a ledge
      for (const [x, r] of key === 'loaf' || key === 'sleep' || key === 'knead' ? [[-cos, lerp(17, 10, sin)]] : [[p.px * view.rear[0], 9], [(p.cx + 1) * cos, 8]]) {
        ctx.save(); ctx.translate(x, -0.75); ctx.scale(1, 0.085); ctx.fillStyle = glow(ctx, 0, 0, r, [[0, 'rgba(20,14,30,0.4)'], [0.6, 'rgba(20,14,30,0.26)'], [1, 'rgba(20,14,30,0)']]); ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
      }
      ctx.restore();
    }
    // Side on, the far legs are behind the body and in the shade, and the near ones in front of it. Facing you, both front
    // legs are in front and both hind legs behind (but a sitting cat's hind paws stick out in front).
    const raised = p.over > 0.5, turnedHind = rearSin > 0.6, dusk = 0.55 * rearSin ** 2;
    const shades = { hf: Math.max(view.rear[0], dusk, 0), hn: Math.min(1, dusk), ff: Math.max(cos, 0), fn: 0 };
    const front = ['hn', 'fn'].filter((k) => k !== 'fn' || !raised), behind = ['hf', 'ff'];
    if (turnedHind) { if (legs.hf.splay > 0.5) { behind.shift(); front.unshift('hf'); } else { front.shift(); behind.unshift('hn'); } }
    if (sin > 0.5) { behind.pop(); front.push('ff'); }
    if (p.wrap <= 0.5 && turnedHind) drawTail(ctx, p, tail, c);
    for (const k of behind) { fill(ctx, legShape(legs[k], LINE), c.body.line); drawLeg(ctx, legs[k], c, shades[k]); }
    if (p.wrap <= 0.5 && !turnedHind) drawTail(ctx, p, tail, c);
    const shape = limb(body.neck, 0, limb(body.bones)), outline = limb(body.neck, LINE, limb(body.bones, LINE));
    for (const k of front) outline.addPath(legShape(legs[k], LINE));
    fill(ctx, outline, c.body.line);
    if (!view.still) for (const k of front) fill(ctx, legShape(legs[k]), mixed(c.body.fur, c.body.shade, 0.3)); // shoulders and hips that stick out past the body
    drawBody(ctx, p, body, shape, c, view);
    for (const k of front) drawLeg(ctx, legs[k], c, shades[k], shape);
    if (p.wrap > 0.5) drawTail(ctx, p, tail, c);

    drawHead(ctx, p, c, t, room);
    if (raised) { // a paw in front of the face
      const [shoulder, elbow] = legs.fn.bones;
      fill(ctx, legShape(legs.fn, LINE), gradient(ctx, ...shoulder.slice(0, 2), ...elbow.slice(0, 2), [[0, alpha(c.body.line, 0)], [0.45, alpha(c.body.line, 0)], [0.9, c.body.line]]));
      drawLeg(ctx, legs.fn, c, 0);
    }
    if (extras && (key === 'sleep' || (key === 'box' && cat.mood === 'doze'))) drawZs(ctx, t, side, c);
    if (extras && (['petted', 'cosy', 'belly'].includes(key) || (key === 'box' && cat.state === 'petted')) && !(cat.huff > 0.3 || cat.kick > 0)) drawHearts(ctx, t, Math.min(1, (cat.stateTime ?? 1) * 2 + (key === 'belly')));
    ctx.restore();
  }
  // Zs drift up from a sleeping cat, growing and fading. They read the right way round whichever way it faces.
  function drawZs(ctx, t, side, c) {
    for (let i = 0; i < 3; i++) {
      const life = fract(t / 4.2 + i / 3), s = lerp(0.6, 1.35, life), x = 17.5 + life * 5 + wave(life * 1.5) * 0.9, y = -19 - life * 14.5;
      const z = new Path2D(); z.moveTo(-1.2, -1.4); z.lineTo(1.2, -1.4); z.lineTo(-1.2, 1.4); z.lineTo(1.2, 1.4);
      ctx.save(); ctx.translate(x, y); ctx.scale(side * s, s); ctx.rotate(-0.12); ctx.globalAlpha = Math.min(1, life * 5, (1 - life) * 2.2);
      stroke(ctx, z, '#362c40', 1.35); stroke(ctx, z, '#fff6dc', 0.7); ctx.restore();
    }
  }

  // Hearts float up from a cat that is enjoying a fuss.
  function drawHearts(ctx, t, shown) {
    const heart = new Path2D(); heart.moveTo(0, 1.5); heart.bezierCurveTo(-2.6, -0.3, -1.4, -2, 0, -0.8); heart.bezierCurveTo(1.4, -2, 2.6, -0.3, 0, 1.5); heart.closePath();
    for (let i = 0; i < 3; i++) {
      const life = fract(t / 2.6 + i / 3), s = lerp(0.5, 1.25, ease(life)), n = Math.floor(t / 2.6 + i / 3) * 3 + i;
      ctx.save(); ctx.translate((hash(n) < 0.5 ? -1 : 1) * (15 + 7 * hash(n + 5)) + wave(life * 1.3) * 1.2, -17 - life * 17); ctx.scale(s, s); ctx.rotate(wave(life + i * 0.3) * 0.2); ctx.globalAlpha = shown * Math.min(1, life * 5, (1 - life) * 2.2);
      stroke(ctx, heart, '#7d2340', 1.1); fill(ctx, heart, '#f2688a'); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-0.75, -0.65, 0.34, 0.24, -0.6, 0, TAU); ctx.fill(); ctx.restore();
    }
  }

  // The cat's screen rectangle; a climbing cat is narrower and taller, hugging its wall, and one that is picked up hangs lower.
  function box(cat, scale = size) {
    const x = Math.round(cat.x), y = Math.round(cat.y);
    if (cat.state === 'climb') {
      return { left: cat.dir > 0 ? x - 34 * scale : x, right: cat.dir > 0 ? x : x + 34 * scale, top: y - 51 * scale, bottom: y };
    }
    return { left: x - 28 * scale, right: x + 28 * scale, top: y - 38 * scale, bottom: cat.state === 'held' ? y + HANG.bottom * scale : y };
  }

  // Where the tip of its nose is on the screen.
  function nose(cat) {
    const now = catMotion.current(cat, size, reducedMotion.matches), p = now.pose, view = facing(now), [hx, hy] = view.at(p.hx, p.hy, 0, view.head), tilt = p.tilt * view.front[0] * RAD;
    const sy = Math.sin(now.yaw), cy = Math.cos(now.yaw), sp = Math.sin(p.pitch), cp = Math.cos(p.pitch), z = 9.4, x = z * sy, y = 1.4 * cp + z * cy * sp;
    return { x: Math.round(cat.x) + (hx + x * Math.cos(tilt) - y * Math.sin(tilt)) * size * now.side, y: Math.round(cat.y) + (hy + x * Math.sin(tilt) + y * Math.cos(tilt)) * size };
  }

  // Whether the cat is drawn at (x, y). Only that pixel is drawn, into a 1×1 canvas.
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const probeContext = probe.getContext('2d', { willReadFrequently: true });
  function hit(cat, x, y) {
    const b = box(cat), slack = cat.rig?.mix < 1 ? 60 * size : 0; // it can still be on its way into the box
    if (!(x >= b.left - slack && x < b.right + slack && y >= b.top - slack && y < b.bottom + slack)) return false;
    probeContext.setTransform(1, 0, 0, 1, 0, 0);
    probeContext.clearRect(0, 0, 1, 1);
    probeContext.setTransform(1, 0, 0, 1, -Math.floor(x), -Math.floor(y));
    render(probeContext, cat, cat.coat || current, size, { extras: false });
    return probeContext.getImageData(0, 0, 1, 1).data[3] > 127;
  }

  return {
    paint: coatPaint,
    draw: (ctx, cat, options) => render(ctx, cat, cat.coat || current, size, options),
    drawCoat: (ctx, cat, coat, scale = size, options) => render(ctx, cat, coatPaint(coat), scale, options),
    animate: (cat, dt) => catMotion.animate(cat, dt, size, reducedMotion.matches),
    setCoat: (coat) => { current = coatPaint(coat); },
    setScale: (scale) => { size = Math.max(1, Math.min(6, Math.round(scale) || 3)); },
    box,
    nose,
    hit,
    get scale() { return size; },
    get padding() { return -ROOM.left * size; },
    get height() { return -ROOM.top * size; },
    climbWidth: () => 34 * size,
    climbHeight: () => 51 * size,
  };
})();
