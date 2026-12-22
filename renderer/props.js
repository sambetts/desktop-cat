// The cat's things: meals in a bowl, a yarn ball, a cup to knock over and a laser dot. All drawn from where they rest on the floor.
const props = (() => {
  const { clamp, lerp, ease, fract, hash, TAU } = catMotion;
  const mix = catCoats.mix, LINE = '#3a2c3a';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MENU = ['kibble', 'fish', 'salmon'];

  const path = (draw) => { const p = new Path2D(); draw(p); return p; };
  const oval = (x, y, rx, ry, turn = 0) => path((p) => p.ellipse(x, y, rx, ry, turn, 0, TAU));
  const fill = (ctx, p, style) => { ctx.fillStyle = style; ctx.fill(p); };
  const stroke = (ctx, p, style, width) => { ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke(p); };
  function blend(ctx, x0, y0, x1, y1, ...colours) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    colours.forEach((c, i) => g.addColorStop(i / (colours.length - 1), c));
    return g;
  }
  function glow(ctx, x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([at, c]) => g.addColorStop(at, c));
    return g;
  }
  function shadow(ctx, rx, strength = 0.4) {
    ctx.save(); ctx.translate(0, -0.6); ctx.scale(1, 0.1);
    ctx.fillStyle = glow(ctx, 0, 0, rx, [[0, `rgba(20,14,30,${strength})`], [0.65, `rgba(20,14,30,${strength * 0.7})`], [1, 'rgba(20,14,30,0)']]);
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore();
  }

  // ---- food ----
  // The bowl is drawn in cat units like the cat, and in two halves, so the cat's muzzle can dip in behind the front.
  const BOWL = { rim: 9.4, lip: 2, height: 7.2, foot: 6.8 };
  const bowlSide = path((p) => {
    const { rim, height, foot } = BOWL;
    p.moveTo(-rim, -height); p.bezierCurveTo(-rim + 0.1, -2.6, -foot - 0.9, -1.4, -foot, -0.6); p.quadraticCurveTo(0, 0.55, foot, -0.6);
    p.bezierCurveTo(foot + 0.9, -1.4, rim - 0.1, -2.6, rim, -height); p.ellipse(0, -height, rim, BOWL.lip, 0, 0, Math.PI); p.closePath();
  });
  const GLAZE = '#3f9fa0';

  function bowlBack(ctx) {
    const { rim, lip, height } = BOWL, mouth = oval(0, -height, rim, lip);
    stroke(ctx, bowlSide, LINE, 1); stroke(ctx, mouth, LINE, 1);
    fill(ctx, mouth, mix(GLAZE, '#ffffff', 0.35));
    fill(ctx, oval(0, -height + 0.12, rim - 0.85, lip - 0.45), blend(ctx, 0, -height - lip, 0, -height + lip, '#a9988a', '#f3e9da'));
  }
  function bowlFront(ctx) {
    const { rim, lip, height } = BOWL;
    // The side of the bowl below the near edge of its mouth.
    fill(ctx, bowlSide, blend(ctx, -rim, 0, rim, 0, mix(GLAZE, '#ffffff', 0.12), mix(GLAZE, '#ffffff', 0.28), GLAZE, mix(GLAZE, '#123a4a', 0.38)));
    ctx.save(); ctx.clip(bowlSide);
    ctx.fillStyle = blend(ctx, 0, -3.4, 0, 0, 'rgba(12,42,56,0)', 'rgba(12,42,56,0.42)'); ctx.fillRect(-11, -4, 22, 5);
    stroke(ctx, path((p) => p.ellipse(0, -height + 0.95, rim + 0.1, lip, 0, 0, Math.PI)), 'rgba(255,255,255,0.45)', 0.5);
    ctx.globalAlpha = 0.5; fill(ctx, oval(-6.3, -3.8, 0.55, 1.7, 0.22), '#ffffff'); ctx.globalAlpha = 1;
    ctx.translate(0.2, -2.55); // a paw print
    fill(ctx, path((p) => { p.ellipse(0, 0.35, 1.25, 0.95, 0, 0, TAU); for (const [x, y] of [[-1.5, -0.55], [-0.55, -1.25], [0.55, -1.25], [1.5, -0.55]]) { p.moveTo(x + 0.5, y); p.ellipse(x, y, 0.46, 0.58, x * 0.18, 0, TAU); } }), '#fbf1de');
    ctx.restore();
    // The rolled lip along the front.
    const edge = path((p) => { p.ellipse(0, -height, rim, lip, 0, 0, Math.PI); p.ellipse(0, -height, rim - 0.8, lip - 0.42, 0, Math.PI, 0, true); p.closePath(); });
    fill(ctx, edge, mix(GLAZE, '#ffffff', 0.45)); stroke(ctx, path((p) => p.ellipse(0, -height, rim, lip, 0, 0, Math.PI)), 'rgba(30,60,72,0.35)', 0.3);
    stroke(ctx, path((p) => { p.moveTo(-rim, -height); p.bezierCurveTo(-rim + 0.1, -2.6, -BOWL.foot - 0.9, -1.4, -BOWL.foot, -0.6); p.quadraticCurveTo(0, 0.55, BOWL.foot, -0.6); p.bezierCurveTo(BOWL.foot + 0.9, -1.4, rim - 0.1, -2.6, rim, -height); }), LINE, 0.55);
  }

  // Crunchy biscuits heaped in rows, back to front; the heap sinks as they go. Little fish, rings and stars.
  const BISCUITS = [];
  [[-1.1, 6.6, 8, 0], [-0.5, 7.4, 9, 0], [0.1, 7.6, 9, 0], [-0.9, 5.2, 7, 1], [-0.3, 5.7, 7, 1], [-0.7, 3.6, 5, 2], [-0.2, 3.4, 4, 2], [-0.5, 1.5, 3, 3]].forEach(([depth, reach, count, layer]) => {
    for (let i = 0; i < count; i++) {
      const n = BISCUITS.length, x = lerp(-reach, reach, count > 1 ? i / (count - 1) : 0.5) + (hash(n) - 0.5) * 0.9;
      BISCUITS.push({ x, y: depth - layer * 1.25 + (x / 8) ** 2 * 0.5 + (hash(n + 40) - 0.5) * 0.4, layer, turn: hash(n + 80) * TAU, kind: n % 3, tint: hash(n + 120), rank: layer + hash(n + 160) * 0.9 });
    }
  });
  const EATEN = [...BISCUITS].sort((a, b) => b.rank - a.rank);
  EATEN.forEach((b, i) => { b.order = i / EATEN.length; }); // the top of the heap goes first
  const shapes = [
    path((p) => { p.ellipse(0.12, 0, 1, 0.62, 0, 0, TAU); p.moveTo(-0.6, 0); p.lineTo(-1.45, -0.62); p.lineTo(-1.2, 0); p.lineTo(-1.45, 0.62); p.closePath(); }),
    path((p) => { p.ellipse(0, 0, 0.98, 0.86, 0, 0, TAU); }),
    path((p) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.68 : 1.16, a = i / 10 * TAU; if (i) p.lineTo(r * Math.cos(a), r * Math.sin(a)); else p.moveTo(r, 0); } p.closePath(); }),
  ];
  function biscuit(ctx, x, y, b) {
    const base = [mix('#c5793a', '#a75a2a', b.tint), mix('#8f4a2b', '#7a3b26', b.tint), mix('#e0a552', '#cf8a3c', b.tint)][b.kind];
    ctx.save(); ctx.translate(x, y); ctx.rotate(b.turn); ctx.lineJoin = 'round';
    stroke(ctx, shapes[b.kind], '#4b2a22', 0.62); fill(ctx, shapes[b.kind], base);
    ctx.rotate(-b.turn);
    fill(ctx, oval(0.1, 0.32, 0.72, 0.3), 'rgba(70,28,14,0.28)'); fill(ctx, oval(-0.2, -0.3, 0.48, 0.22, -0.3), 'rgba(255,226,170,0.62)');
    ctx.rotate(b.turn);
    if (b.kind === 1) fill(ctx, oval(0, 0, 0.26, 0.23), '#4b2a22'); else if (b.kind === 0) fill(ctx, oval(0.62, -0.12, 0.13, 0.13), '#4b2a22');
    ctx.restore();
  }
  function kibble(ctx, level, age) {
    for (const b of BISCUITS) {
      if (b.order < 1 - level) continue;
      // Poured in from above, each biscuit landing with a tiny bounce.
      const land = age - 0.12 - (1 - b.order) * 0.75, fall = clamp(-land / 0.3, 0, 1), hop = land > 0 && land < 0.18 ? Math.sin(land / 0.18 * Math.PI) * 0.8 : 0;
      if (fall >= 1) continue;
      ctx.globalAlpha = Math.min(1, (1 - fall) * 4);
      biscuit(ctx, b.x * (1 - fall * 0.5), -BOWL.height + b.y - fall * fall * 16 - hop, { ...b, turn: b.turn + fall * 5 });
    }
    ctx.globalAlpha = 1;
  }

  // Two whole sardines, heads and tails over the edge. The cat eats one, then the other, down to the bones.
  const fishBody = path((p) => { p.moveTo(8.6, 0.1); p.bezierCurveTo(6.4, -2.7, 0.5, -3, -5.6, -0.55); p.lineTo(-5.6, 0.65); p.bezierCurveTo(0, 2.6, 6.6, 2.4, 8.6, 0.1); p.closePath(); });
  const fishTail = path((p) => { p.moveTo(-5, 0); p.quadraticCurveTo(-7.4, -0.8, -9.2, -2.9); p.quadraticCurveTo(-8.4, -0.2, -9, 2.6); p.quadraticCurveTo(-7.2, 1, -5, 0.2); p.closePath(); });
  const fishFin = path((p) => { p.moveTo(2.2, -2.3); p.quadraticCurveTo(0.6, -4.1, -1.7, -3.7); p.quadraticCurveTo(-1.1, -2.5, -1.6, -1.7); p.closePath(); });
  function sardine(ctx, x, y, turn, left) {
    if (left <= 0.02) return bones(ctx, x, y, turn);
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.lineJoin = 'round';
    if (left < 0.98) bones(ctx, 0, 0, 0);
    // Bites work back from behind the head towards the tail, leaving a ragged edge.
    const bitten = path((p) => {
      if (left >= 0.98) { p.rect(-14, -12, 28, 24); return; }
      const cut = lerp(-5.2, 4.4, left);
      p.rect(5, -12, 9, 24); p.moveTo(-14, -12); p.lineTo(cut, -12); p.lineTo(cut, -3.2);
      for (const y of [-3.2, -1.4, 0.4]) p.quadraticCurveTo(cut - 1.7, y + 0.9, cut, y + 1.8);
      p.lineTo(cut, 12); p.lineTo(-14, 12); p.closePath();
    });
    ctx.save(); ctx.clip(bitten);
    for (const part of [fishTail, fishFin, fishBody]) stroke(ctx, part, LINE, 0.95);
    fill(ctx, fishTail, blend(ctx, -9, 0, -5, 0, '#41607c', '#6f93ab')); fill(ctx, fishFin, '#557a96');
    fill(ctx, fishBody, blend(ctx, 0, -2.6, 0, 2.2, '#33597a', '#5f8fb0', '#c9dbe2', '#f4f3ea'));
    ctx.save(); ctx.clip(fishBody);
    for (let i = 0; i < 6; i++) stroke(ctx, path((p) => { const sx = 3 - i * 1.5; p.moveTo(sx, -2.9); p.quadraticCurveTo(sx - 1, -1.9, sx - 0.3, -0.9); }), 'rgba(28,54,78,0.65)', 0.55);
    for (let i = 0; i < 14; i++) stroke(ctx, path((p) => p.arc(3.4 - (i % 7) * 1.35, 0.1 + Math.floor(i / 7) * 0.8, 0.52, 0.6, 2.5)), 'rgba(255,255,255,0.75)', 0.2);
    stroke(ctx, path((p) => { p.moveTo(6.6, -1.1); p.quadraticCurveTo(1, -2.4, -5, -0.4); }), 'rgba(255,255,255,0.5)', 0.4);
    ctx.restore();
    stroke(ctx, path((p) => { p.moveTo(5.1, -1.9); p.quadraticCurveTo(4.1, 0, 5, 1.6); }), 'rgba(38,52,74,0.8)', 0.4);
    stroke(ctx, path((p) => { p.moveTo(8.4, 0.35); p.quadraticCurveTo(7.6, 0.75, 7, 0.55); }), LINE, 0.35);
    fill(ctx, oval(6.55, -0.62, 0.72, 0.72), '#fbf6e2'); fill(ctx, oval(6.65, -0.58, 0.42, 0.42), '#1f2430'); fill(ctx, oval(6.5, -0.76, 0.15, 0.15), '#ffffff');
    ctx.restore(); ctx.restore();
  }
  function bones(ctx, x, y, turn) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.lineCap = ctx.lineJoin = 'round';
    const spine = path((p) => { p.moveTo(4.6, -0.1); p.quadraticCurveTo(0, -0.7, -6, 0); for (let i = 0; i < 5; i++) { const bx = 3 - i * 1.75, h = 1.7 - i * 0.2; p.moveTo(bx + 0.3, -0.35 - h); p.quadraticCurveTo(bx - 0.4, -0.3, bx + 0.3, -0.3 + h); } p.moveTo(-6, 0); p.lineTo(-8.4, -1.9); p.moveTo(-6, 0); p.lineTo(-8.4, 1.7); });
    const head = path((p) => { p.moveTo(8.4, 0.2); p.quadraticCurveTo(6.8, -2.1, 4.6, -1.7); p.quadraticCurveTo(4, 0, 4.7, 1.5); p.quadraticCurveTo(7, 1.7, 8.4, 0.2); p.closePath(); });
    stroke(ctx, spine, LINE, 1.25); stroke(ctx, head, LINE, 0.95); stroke(ctx, spine, '#fff7e4', 0.62); fill(ctx, head, blend(ctx, 0, -2, 0, 1.6, '#fffaf0', '#e6d8bf'));
    stroke(ctx, path((p) => { p.moveTo(6, -0.9); p.lineTo(6.9, -0.1); p.moveTo(6.9, -0.9); p.lineTo(6, -0.1); }), LINE, 0.34);
    ctx.restore();
  }
  function fishDinner(ctx, level, age) {
    const drop = (at) => { const t = clamp((age - at) / 0.32, 0, 1); return -(1 - t * t) * 18 - (t === 1 ? Math.max(0, Math.sin(clamp((age - at - 0.32) / 0.2, 0, 1) * Math.PI)) * 0.9 : 0); };
    if (age > 0.1) sardine(ctx, -0.6, -BOWL.height - 1.5 + drop(0.1), -0.13, clamp(level * 2 - 1, 0, 1));
    if (age > 0.3) sardine(ctx, 0.9, -BOWL.height - 0.1 + drop(0.3), 0.1, clamp(level * 2, 0, 1));
  }

  // Salmon in jelly: glossy flaked chunks piled up in gravy, still warm, with a sprig of cat grass on top.
  const CHUNKS = [[-5.2, -0.5, 2.3, 0], [-1.9, -0.9, 2.5, 0], [1.9, -0.8, 2.5, 0], [5.2, -0.4, 2.3, 0], [-3.6, 0.2, 2.4, 0], [0.2, 0.3, 2.5, 0], [3.8, 0.2, 2.3, 0], [-2.9, -2.2, 2.4, 1], [0.6, -2.5, 2.5, 1], [3.4, -1.9, 2.1, 1], [-0.6, -3.8, 2, 2]]
    .map(([x, y, r, layer], i, all) => ({ x, y, r, turn: (hash(i + 7) - 0.5) * 0.9, order: (all.length - 1 - i) / all.length }));
  function salmon(ctx, level, age, t) {
    const pour = ease(clamp(age / 0.7, 0, 1)), depth = Math.min(1, level * 1.6);
    if (level > 0.01) {
      const gravy = oval(0, -BOWL.height + 0.25 - depth * 0.35, (BOWL.rim - 1.1) * lerp(0.75, 1, depth) * pour, (BOWL.lip - 0.5) * pour + 0.05);
      fill(ctx, gravy, blend(ctx, 0, -BOWL.height - 1.6, 0, -BOWL.height + 1.8, '#7d3d25', '#b96a38'));
    }
    CHUNKS.forEach((c, i) => {
      const land = clamp((age - 0.25 - i * 0.05) / 0.25, 0, 1);
      if (land <= 0 || c.order < 1 - level) return;
      const squash = 1 + Math.sin(land * Math.PI) * 0.16;
      ctx.save(); ctx.translate(c.x, -BOWL.height + c.y - (1 - land * land) * 12); ctx.rotate(c.turn); ctx.scale(squash, 1 / squash); ctx.lineJoin = 'round';
      const s = c.r, chunk = path((p) => { p.moveTo(-s, 0.35 * s); p.quadraticCurveTo(-s * 1.02, -0.55 * s, -0.45 * s, -0.72 * s); p.quadraticCurveTo(0.35 * s, -0.9 * s, 0.88 * s, -0.42 * s); p.quadraticCurveTo(1.12 * s, 0.25 * s, 0.6 * s, 0.6 * s); p.quadraticCurveTo(-0.3 * s, 0.82 * s, -s, 0.35 * s); p.closePath(); });
      stroke(ctx, chunk, '#6b2f2a', 0.7); fill(ctx, chunk, blend(ctx, 0, -s * 0.8, 0, s * 0.7, '#ffb08f', '#f58a66', '#d9633f'));
      ctx.save(); ctx.clip(chunk);
      for (let k = -1; k <= 2; k++) stroke(ctx, path((p) => { p.moveTo((k * 0.55 - 0.35) * s, s); p.quadraticCurveTo((k * 0.55 + 0.05) * s, 0, (k * 0.55 - 0.45) * s, -s); }), 'rgba(255,232,214,0.85)', 0.34);
      fill(ctx, oval(-0.2 * s, -0.5 * s, 0.42 * s, 0.13 * s, -0.12), 'rgba(255,255,255,0.75)');
      ctx.restore(); ctx.restore();
    });
    if (level > 0.86 && age > 0.95) { // the garnish
      const grow = ease(clamp((age - 0.95) / 0.25, 0, 1));
      ctx.save(); ctx.translate(-0.4, -BOWL.height - 5); ctx.scale(grow, grow);
      for (const [turn, l] of [[-0.75, 2.2], [0.1, 2.9], [0.8, 2.1]]) { ctx.save(); ctx.rotate(turn); const leaf = path((p) => { p.moveTo(0, 0.4); p.quadraticCurveTo(-0.95, -l * 0.5, 0, -l); p.quadraticCurveTo(0.95, -l * 0.5, 0, 0.4); }); stroke(ctx, leaf, '#28492b', 0.6); fill(ctx, leaf, blend(ctx, 0, -l, 0, 0, '#9fd468', '#4f9a45')); ctx.restore(); }
      ctx.restore();
    }
    if (level > 0.12 && age > 0.8) for (let i = 0; i < 3; i++) { // steam
      const life = fract(t * 0.32 + i / 3), x = -3.6 + i * 3.6, y = -BOWL.height - 4.5 - life * 8;
      ctx.lineCap = 'round';
      stroke(ctx, path((p) => { p.moveTo(x + Math.sin(life * 5 + i) * 0.7, y); p.bezierCurveTo(x + 1.3, y - 1.4, x - 1.3, y - 2.6, x + Math.sin(life * 4 + i) * 0.9, y - 4); }), `rgba(255,255,255,${0.42 * Math.sin(life * Math.PI)})`, 0.85);
    }
  }

  // food: { x, y, food (helpings left, of 5), bite (0–1 through this helping), kind of meal, age, scale }.
  // `front` draws only the part of the bowl nearest the viewer, to go over a cat that is eating from it.
  function meal(ctx, b, scale, t, { front = false } = {}) {
    const still = reducedMotion.matches, age = still ? 9 : b.age ?? 9, now = still ? 0 : t, level = clamp((b.food - (b.bite || 0)) / 5, 0, 1);
    const pop = age < 0.28 ? 1 + Math.sin(age / 0.28 * Math.PI) * 0.14 : 1, rise = ease(clamp(age / 0.14, 0, 1)), fade = b.kind === 'bowl' ? clamp(b.life, 0, 1) : 1;
    ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); ctx.scale(scale / pop * lerp(0.5, 1, rise), scale * pop * lerp(0.5, 1, rise)); ctx.globalAlpha = fade;
    ctx.lineCap = ctx.lineJoin = 'round';
    if (front) { if (b.meal !== 'fish') bowlFront(ctx); }
    else {
      shadow(ctx, 11.5);
      bowlBack(ctx);
      if (b.meal === 'fish') { bowlFront(ctx); fishDinner(ctx, level, age); } else { (b.meal === 'salmon' ? salmon : kibble)(ctx, level, age, now); ctx.globalAlpha = fade; bowlFront(ctx); }
      if (b.kind === 'bowl' && !still) for (let i = 0; i < 3; i++) { // licked clean
        const life = clamp((3.2 - b.life) * 1.6 - i * 0.35, 0, 1), s = Math.sin(life * Math.PI) * 1.5, x = [-6.5, 7.6, 1.5][i], y = [-9, -8.4, -11][i];
        if (s > 0.02) fill(ctx, path((p) => { p.moveTo(x, y - s); p.quadraticCurveTo(x, y, x + s, y); p.quadraticCurveTo(x, y, x, y + s); p.quadraticCurveTo(x, y, x - s, y); p.quadraticCurveTo(x, y, x, y - s); }), '#fff4c2');
      }
    }
    ctx.restore();
  }
  // Crumbs flying up from the bowl as the cat munches.
  function crumbs(ctx, b, scale, t) {
    if (reducedMotion.matches) return;
    const colour = { fish: ['#c9dbe2', '#8fb2c6'], salmon: ['#f58a66', '#ffb08f'] }[b.meal] || ['#c5793a', '#e0a552'];
    ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); ctx.scale(scale, scale);
    for (let i = 0; i < 6; i++) {
      const beat = t / 1.25 - i * 0.045, n = Math.floor(beat) * 6 + i, life = (fract(beat) - 0.12) / 0.4;
      if (life <= 0 || life >= 1) continue;
      const side = hash(n) < 0.5 ? -1 : 1, x = side * (4 + life * (4 + 5 * hash(n + 3))), y = -BOWL.height - 1.5 - Math.sin(Math.min(1, life * 1.15) * Math.PI) * (2.5 + 3 * hash(n + 5)) + life * life * 4;
      ctx.globalAlpha = Math.min(1, (1 - life) * 3); const r = 0.35 + 0.35 * hash(n + 9);
      const crumb = oval(x, y, r, r * 0.8, life * 6); stroke(ctx, crumb, 'rgba(75,42,34,0.8)', 0.3); fill(ctx, crumb, colour[i % 2]);
    }
    ctx.restore();
  }

  // ---- toys ----
  function yarn(ctx, y, radius) {
    const r = radius, still = reducedMotion.matches, roll = still ? 0 : (y.roll || 0);
    ctx.save(); ctx.translate(y.x, y.y); ctx.lineCap = 'round';
    if (y.vy === 0) shadow(ctx, r * 1.1, 0.42);
    ctx.save(); ctx.lineJoin = 'round'; // the loose end trails behind along the floor
    const lift = y.vy === 0 ? 0 : 1, away = (y.lead ?? -1), thread = path((p) => { p.moveTo(away * r * 0.5, -r * 0.35); p.bezierCurveTo(away * r * 1.1, -1.4 - lift * 5, away * r * 1.15, -r * 0.75 - lift * 4, away * r * 1.5, -1.6 - lift * 2); });
    stroke(ctx, thread, '#8e1f35', 2.6); stroke(ctx, thread, '#e4566a', 1.4); ctx.restore();
    ctx.translate(0, -r);
    const ball = oval(0, 0, r - 0.8, r - 0.8);
    stroke(ctx, ball, '#6f1a30', 1.6); fill(ctx, ball, '#d9364f');
    ctx.save(); ctx.clip(ball); ctx.rotate(roll);
    for (const [turn, colour] of [[0.2, '#f27786'], [2.3, '#a8203a'], [4.3, '#ef6a7b']]) { // wound in bands, each a few strands wide
      ctx.save(); ctx.rotate(turn);
      for (let i = -2; i <= 2; i++) stroke(ctx, path((p) => p.ellipse(-r * 0.75, 0, r * (0.72 + i * 0.17), r * 1.15, 0, -1.25, 1.25)), i % 2 ? '#8e1f35' : colour, i % 2 ? 0.7 : 1.25);
      ctx.restore();
    }
    ctx.restore();
    fill(ctx, ball, glow(ctx, -r * 0.35, -r * 0.42, r * 1.7, [[0, 'rgba(255,235,230,0.5)'], [0.3, 'rgba(255,200,200,0.08)'], [0.62, 'rgba(70,0,30,0.08)'], [1, 'rgba(60,0,30,0.55)']]));
    ctx.restore();
  }
  // A Christmas bauble. It behaves just like the yarn ball, down to the rolling.
  function bauble(ctx, b, radius) {
    const r = radius, roll = reducedMotion.matches ? 0 : (b.roll || 0);
    ctx.save(); ctx.translate(b.x, b.y); ctx.lineCap = ctx.lineJoin = 'round';
    if (b.vy === 0) shadow(ctx, r * 1.1, 0.42);
    ctx.translate(0, -r); ctx.rotate(roll);
    const cap = path((p) => { p.moveTo(-r * 0.26, -r * 0.84); p.lineTo(-r * 0.22, -r * 1.12); p.lineTo(r * 0.22, -r * 1.12); p.lineTo(r * 0.26, -r * 0.84); p.closePath(); }), ring = path((p) => p.arc(0, -r * 1.24, r * 0.15, 0, TAU));
    stroke(ctx, ring, '#6b4a12', 2.6); stroke(ctx, ring, '#f5d36b', 1.2);
    stroke(ctx, cap, '#6b4a12', 1.6); fill(ctx, cap, blend(ctx, -r * 0.26, 0, r * 0.26, 0, '#fff0b0', '#e2b23c', '#a87718'));
    const ball = oval(0, 0, r - 0.8, r - 0.8);
    stroke(ctx, ball, '#0d3b2c', 1.6); fill(ctx, ball, '#1f8f63');
    ctx.save(); ctx.clip(ball);
    fill(ctx, path((p) => p.rect(-r, -r * 0.3, r * 2, r * 0.6)), '#d2263c');
    for (const y of [-r * 0.3, r * 0.3]) stroke(ctx, path((p) => { p.moveTo(-r, y); p.lineTo(r, y); }), '#f5d36b', r * 0.1);
    for (let i = -2; i <= 2; i++) fill(ctx, path((p) => { for (let k = 0; k < 10; k++) { const a = k * TAU / 10, l = r * (k % 2 ? 0.08 : 0.19); p[k ? 'lineTo' : 'moveTo'](i * r * 0.48 + Math.sin(a) * l, -Math.cos(a) * l); } p.closePath(); }), '#ffe9a3');
    ctx.restore(); ctx.rotate(-roll); // the light stays where it is
    fill(ctx, ball, glow(ctx, -r * 0.35, -r * 0.42, r * 1.7, [[0, 'rgba(255,255,255,0.5)'], [0.28, 'rgba(255,255,255,0.08)'], [0.62, 'rgba(0,30,30,0.08)'], [1, 'rgba(0,20,30,0.6)']]));
    ctx.save(); ctx.rotate(-0.7); fill(ctx, oval(0, -r * 0.62, r * 0.26, r * 0.13), 'rgba(255,255,255,0.85)'); ctx.restore();
    ctx.restore();
  }

  // A felt mouse with a string tail, lying at (x, y) or, with `swing`, hanging by its middle from (x, y).
  const MICE = [['#aab2c4', '#7f8799', '#454b5c'], ['#d9b48f', '#b58a62', '#5f432c'], ['#b9a5dc', '#8f79b8', '#4b3b6b']];
  const rump = path((p) => { p.moveTo(-3.7, -0.2); p.bezierCurveTo(-4.6, -3.9, -0.6, -4.9, 1.7, -3.2); p.quadraticCurveTo(3.4, -2.2, 4.9, -0.7); p.quadraticCurveTo(4.6, 0, 3.4, 0); p.lineTo(-3, 0); p.closePath(); });
  function mouse(ctx, m, scale) {
    const [main, shade, dark] = MICE[m.look], held = m.swing !== undefined, sway = held && !reducedMotion.matches ? Math.sin(m.swing * 7) : 0;
    ctx.save(); ctx.translate(m.x, m.y); ctx.scale(scale * m.dir, scale); ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha *= clamp(m.life, 0, 1);
    if (held) { const pop = clamp((m.age ?? 1) / 0.2, 0, 1); ctx.scale(pop, pop); ctx.rotate(0.12 + sway * 0.06); ctx.translate(-0.4, 2.4); } else if (!m.vy) shadow(ctx, 5.4, 0.42);
    const string = path((p) => { p.moveTo(-3.5, -1.2); if (held) p.bezierCurveTo(-5.4, -1.4, -6 + sway * 0.4, 1, -5.4 + sway, 3.6); else p.bezierCurveTo(-5.4, -0.2, -6, -2.6, -8, -0.6); });
    stroke(ctx, string, dark, 1.3); stroke(ctx, string, '#f2a0ab', 0.7);
    stroke(ctx, rump, dark, 1.1); fill(ctx, rump, blend(ctx, 0, -4.4, 0, 0, main, main, shade));
    stroke(ctx, path((p) => { p.moveTo(-2.6, -0.9); p.quadraticCurveTo(0.4, -1.6, 3.6, -0.8); }), dark, 0.22);
    for (const [x, y] of [[2.1, -3.2], [0.8, -3.5]]) { const ear = oval(x, y, 1.05, 1.25); stroke(ctx, ear, dark, 0.8); fill(ctx, ear, main); fill(ctx, oval(x + 0.1, y + 0.1, 0.58, 0.75), '#f2a0ab'); }
    fill(ctx, oval(3.1, -1.7, 0.42, 0.46), '#1d1826'); fill(ctx, oval(3.24, -1.86, 0.14, 0.14), '#ffffff'); fill(ctx, oval(4.8, -0.75, 0.42, 0.38), '#e77c8c');
    for (const y of [-1.4, -0.6]) stroke(ctx, path((p) => { p.moveTo(4, -0.9); p.lineTo(5.6, y - 0.4); }), dark, 0.18);
    ctx.restore();
  }

  // Something the cat has to say, in a bubble whose tail points at (x, y), kept inside the screen.
  function bubble(ctx, text, x, y, shown, area) {
    ctx.save(); ctx.font = '600 15px "Segoe UI", system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const w = Math.ceil(ctx.measureText(text).width) + 30, h = 36, tail = 11, gap = 8;
    const left = Math.max(area.x0 + gap, Math.min(area.x1 - gap - w, x - w / 2)), top = Math.max(area.top + gap, y - tail - h), tip = clamp(x, left + 22, left + w - 22), bottom = top + h;
    const pop = reducedMotion.matches ? 1 : 0.85 + 0.15 * shown;
    ctx.globalAlpha = shown; ctx.translate(tip, bottom + tail); ctx.scale(pop, pop); ctx.translate(-tip, -bottom - tail);
    const shape = path((p) => { p.roundRect(left, top, w, h, 14); }), point = path((p) => { p.moveTo(tip - 9, bottom - 1); p.quadraticCurveTo(tip - 2, bottom + 4, tip, bottom + tail); p.quadraticCurveTo(tip + 5, bottom + 4, tip + 9, bottom - 1); });
    ctx.shadowColor = 'rgba(20,14,30,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2; fill(ctx, shape, '#fffdf8'); ctx.shadowColor = 'transparent';
    stroke(ctx, shape, LINE, 2); stroke(ctx, point, LINE, 2); fill(ctx, shape, '#fffdf8'); fill(ctx, point, '#fffdf8');
    ctx.fillStyle = '#2b2233'; ctx.fillText(text, left + w / 2, top + h / 2 + 1); ctx.restore();
  }
  function cup(ctx, c) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.lineJoin = 'round';
    if (!c.falling) shadow(ctx, 12, 0.38);
    else { ctx.translate(0, -10); ctx.rotate(clamp(c.vy / 700, 0, 1) * 2.2); ctx.translate(0, 10); }
    const handle = path((p) => p.ellipse(9, -10.5, 4.6, 4.8, 0, -1.5, 1.6)), mug = path((p) => { p.moveTo(-9, -20); p.lineTo(-8.2, -3); p.quadraticCurveTo(-8, -0.6, -5.4, -0.6); p.lineTo(5.4, -0.6); p.quadraticCurveTo(8, -0.6, 8.2, -3); p.lineTo(9, -20); p.closePath(); });
    stroke(ctx, handle, LINE, 4.6); stroke(ctx, handle, '#e9e2d8', 2.4);
    stroke(ctx, mug, LINE, 2.2); fill(ctx, mug, blend(ctx, -9, 0, 9, 0, '#ffffff', '#f6f0e6', '#cfc4b8'));
    ctx.save(); ctx.clip(mug); ctx.fillStyle = '#e07a5f'; ctx.fillRect(-10, -9.5, 20, 3.2); ctx.fillStyle = '#7fb7be'; ctx.fillRect(-10, -5.6, 20, 1.6); ctx.fillStyle = 'rgba(60,40,50,0.12)'; ctx.fillRect(4.6, -20, 6, 20); ctx.restore();
    const top = oval(0, -20, 9, 2.4); stroke(ctx, top, LINE, 1.6); fill(ctx, top, '#fffdf8');
    if (!c.falling) fill(ctx, oval(0, -19.7, 7.2, 1.5), blend(ctx, -7, 0, 7, 0, '#5b3422', '#8a5636'));
    ctx.restore();
  }
  // A smashed cup: bits of china skitter out from a puddle of coffee and fade away.
  function smash(ctx, s) {
    const age = 3 - s.life, out = ease(clamp(age / 0.45, 0, 1));
    ctx.save(); ctx.translate(s.x, s.y); ctx.globalAlpha = clamp(s.life, 0, 1); ctx.lineJoin = 'round';
    fill(ctx, oval(0, -1.4, 22 * out, 1.5), '#6b3f29'); fill(ctx, oval(-5 * out, -1.8, 8 * out, 0.5), 'rgba(255,230,200,0.45)');
    for (let i = 0; i < 8; i++) {
      const way = (i - 3.5) / 3.5, h = 4.5 + hash(i) * 4, hop = Math.abs(Math.sin(Math.min(1, age / 0.45) * Math.PI)) * (8 + 12 * hash(i + 4));
      ctx.save(); ctx.translate(way * 27 * out, -h * 0.42 - hop); ctx.rotate(way * 1.2 + (1 - out) * 6 * way);
      const bit = path((p) => { p.moveTo(-h * 0.55, h * 0.4); p.lineTo(-h * 0.15, -h * 0.5); p.lineTo(h * 0.5, -h * 0.1); p.lineTo(h * 0.35, h * 0.4); p.closePath(); });
      stroke(ctx, bit, LINE, 1.6); fill(ctx, bit, i % 3 ? '#f6f0e6' : '#e07a5f'); ctx.restore();
    }
    ctx.restore();
  }
  // A cardboard box, in cat units like the bowl and in two halves, so the cat can sit inside with its paws over the edge.
  const BOX = { half: 17, height: 15 };
  function box(ctx, b, scale, { front = false } = {}) {
    const { half: w, height: h } = BOX, shape = (...points) => path((p) => { points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); });
    const still = reducedMotion.matches, squash = still ? 0 : Math.sin(clamp(b.land / 0.3, 0, 1) * Math.PI) * 0.07, shake = still || !b.rustle ? 0 : Math.sin(b.rustle * 46) * 0.022 * Math.min(1, b.rustle * 4);
    ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y)); ctx.scale(scale * (1 + squash), scale * (1 - squash)); ctx.transform(1, 0, shake, 1, 0, 0); ctx.lineCap = ctx.lineJoin = 'round';
    const draw = (p, style, width = 1) => { stroke(ctx, p, LINE, width); fill(ctx, p, style); };
    if (!front) {
      if (!b.vy) shadow(ctx, 24, 0.42);
      // Flaps folded back at the back and out to the sides, and the dark inside.
      draw(shape([-w + 2, -h - 2.6], [w - 2, -h - 2.6], [w - 4, -h - 8.2], [-w + 4, -h - 8.2]), blend(ctx, 0, -h - 8.2, 0, -h - 2.6, '#c99a63', '#a87643'));
      for (const side of [-1, 1]) draw(shape([side * w, -h], [side * (w - 2), -h - 2.6], [side * (w + 5), -h - 6], [side * (w + 7.6), -h - 3]), side < 0 ? '#dcb079' : '#c4925a');
      draw(shape([-w, -h], [-w + 2, -h - 2.6], [w - 2, -h - 2.6], [w, -h], [w, -2], [-w, -2]), blend(ctx, 0, -h - 2.6, 0, -4, '#7d5633', '#4f341f'));
    } else {
      const side = shape([-w, -h], [w, -h], [w - 0.5, -0.5], [-w + 0.5, -0.5]);
      draw(side, blend(ctx, -w, 0, w, 0, '#dfb47c', '#d3a467', '#bd8b52'));
      ctx.save(); ctx.clip(side);
      for (let i = 0; i < 16; i++) stroke(ctx, path((p) => { const x = -w + 1 + i * 2.2; p.moveTo(x, -h); p.lineTo(x, 0); }), 'rgba(120,76,36,0.09)', 0.5); // corrugations
      ctx.fillStyle = blend(ctx, 0, -5, 0, 0, 'rgba(84,48,20,0)', 'rgba(84,48,20,0.35)'); ctx.fillRect(-w, -5, w * 2, 5);
      ctx.fillStyle = 'rgba(255,240,205,0.42)'; ctx.fillRect(-3, -h, 6, h); // tape
      ctx.save(); ctx.translate(-10.4, -4.4); // a paw print, and this way up
      fill(ctx, path((p) => { p.ellipse(0, 0.5, 1.7, 1.3, 0, 0, TAU); for (const [x, y] of [[-2, -0.8], [-0.75, -1.7], [0.75, -1.7], [2, -0.8]]) { p.moveTo(x + 0.62, y); p.ellipse(x, y, 0.62, 0.78, x * 0.18, 0, TAU); } }), 'rgba(104,62,30,0.62)'); ctx.restore();
      for (const x of [8.6, 11.8]) stroke(ctx, path((p) => { p.moveTo(x, -2.6); p.lineTo(x, -6.4); p.moveTo(x - 1.1, -5.2); p.lineTo(x, -6.6); p.lineTo(x + 1.1, -5.2); }), 'rgba(104,62,30,0.62)', 0.7);
      ctx.restore();
      // The front flap hangs down over the edge.
      const flap = shape([-w, -h], [w, -h], [w - 2.4, -h + 4.8], [-w + 2.4, -h + 4.8]);
      ctx.save(); ctx.translate(0.3, 0.9); fill(ctx, flap, 'rgba(84,48,20,0.3)'); ctx.restore();
      draw(flap, blend(ctx, 0, -h, 0, -h + 4.8, '#edc994', '#d9ac72'), 0.7);
      stroke(ctx, path((p) => { p.moveTo(-w + 0.6, -h + 0.45); p.lineTo(w - 0.6, -h + 0.45); }), 'rgba(255,245,222,0.7)', 0.5);
    }
    ctx.restore();
  }
  // A butterfly, wings beating as it flies and opening and closing slowly when it rests. x and y are its middle.
  const WINGS = [['#f58a2c', '#ffc35c', '#3a2430'], ['#3f7fe0', '#8fd0ff', '#1c2a55'], ['#f2cf3b', '#fff3a6', '#6a4a22'], ['#d95f9e', '#ffc0dc', '#5a2148']];
  const upper = path((p) => { p.moveTo(0.3, -0.6); p.bezierCurveTo(1.2, -4.4, 4.6, -6, 5.4, -4.6); p.bezierCurveTo(6, -3.2, 4.2, 0.2, 0.4, 0.5); p.closePath(); });
  const lower = path((p) => { p.moveTo(0.3, 0.3); p.bezierCurveTo(2.6, 0.2, 4.4, 1.5, 3.9, 3.1); p.bezierCurveTo(3.3, 4.8, 1.2, 4, 0.3, 1.4); p.closePath(); });
  function butterfly(ctx, b, scale) {
    const [main, pale, dark] = WINGS[b.look], still = reducedMotion.matches, resting = b.rest > 0, beat = b.age * (b.scare ? 15 : 9);
    const open = still ? 0.8 : resting ? 0.58 + 0.38 * Math.sin(b.age * 2.4) : 0.6 + 0.4 * Math.cos(beat * TAU * 0.8), lift = resting || still ? 0 : -Math.cos(beat * TAU * 0.8) * 0.7;
    ctx.save(); ctx.translate(b.x, b.y + lift * scale); ctx.scale(scale * 0.86, scale * 0.86); ctx.rotate(resting ? 0.28 : clamp(b.vx / scale / 90, -0.5, 0.5));
    ctx.globalAlpha = Math.min(1, b.age * 2, (b.leaving ?? 1.6) / 1.2); ctx.lineCap = ctx.lineJoin = 'round';
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side * Math.max(0.14, open), 1);
      for (const wing of [lower, upper]) {
        stroke(ctx, wing, dark, 1.1); fill(ctx, wing, wing === upper ? blend(ctx, 0, -5, 3, 1, main, pale) : blend(ctx, 0, 0, 3, 4, pale, main));
        ctx.save(); ctx.clip(wing); stroke(ctx, wing, dark, 1.5);
        stroke(ctx, path((p) => { for (const [x, y] of wing === upper ? [[4.4, -4.4], [5, -2.4], [3.6, -0.4]] : [[3.6, 2], [2.4, 3.8]]) { p.moveTo(0.3, wing === upper ? -0.2 : 0.8); p.lineTo(x, y); } }), dark, 0.28);
        for (const [x, y, r] of wing === upper ? [[4.8, -4.1, 0.34], [5, -2.9, 0.28]] : [[3.3, 2.7, 0.3]]) fill(ctx, oval(x, y, r, r), '#fffaf0');
        ctx.restore();
      }
      ctx.restore();
    }
    for (const side of [-1, 1]) { stroke(ctx, path((p) => { p.moveTo(0, -1.9); p.quadraticCurveTo(side * 0.5, -3.4, side * 1.5, -4); }), dark, 0.26); fill(ctx, oval(side * 1.5, -4, 0.24, 0.24), dark); }
    fill(ctx, oval(0, 0.4, 0.55, 2.4), dark); fill(ctx, oval(0, -1.9, 0.62, 0.62), dark); fill(ctx, oval(-0.18, -0.4, 0.14, 0.9), 'rgba(255,255,255,0.35)');
    ctx.restore();
  }
  function laser(ctx, x, y, t) {
    const pulse = reducedMotion.matches ? 1 : 1 + Math.sin(t * 9) * 0.08, r = 17 * pulse;
    ctx.fillStyle = glow(ctx, x, y, r, [[0, 'rgba(255,255,255,1)'], [0.14, 'rgba(255,190,190,1)'], [0.3, 'rgba(255,24,40,0.95)'], [0.5, 'rgba(255,0,30,0.4)'], [1, 'rgba(255,0,30,0)']]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return { MENU, BOWL, BOX, WINGS, MICE, bauble, mouse, bubble, box, butterfly, meal, crumbs, yarn, cup, smash, laser };
})();
