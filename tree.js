// Grows a tree's branches from a seed (growTree), then builds them out of voxel blocks (voxelTree) or in a low-poly
// style (polyTree). Both styles use the same branches, so they make the same tree.
// There is no page or 3D engine code in here, so a game can use this file by itself. Metres, y up, trunk base at 0,0,0.
// tree.gd is the Godot version. Change both together, keeping the sums in the same order, or their trees won't match.

// How wide the crown is (0-1) from its bottom (u = 0) to its top (u = 1).
const CROWNS = {
  round: u => Math.sqrt(1 - 0.85 * (u < 0.45 ? 1 - u / 0.45 : (u - 0.45) / 0.55) ** 2),
  'wide top': u => (u < 0.75 ? lerp(0.3, 1, u / 0.75) : Math.sqrt(1 - 0.7 * ((u - 0.75) / 0.25) ** 2)),
  pointed: u => 1 - 0.85 * u,
};

// Blocks are too big for single leaves, so in voxel trees a leaf shape changes the whole clump: how angular it is, its
// height above and below its middle, and how ragged it is. Round leaves leave it as it is.
const CLUMP_SHAPES = {
  round: [0, 1, 1, 0.5],
  pointed: [0.6, 1.7, 1, 0.5],
  long: [0, 1, 2, 0.5],
  heart: [0.3, 0.9, 1.7, 0.4],
  maple: [0.2, 1, 1, 1],
};

// Low-poly leaves: the [across, along] points down one side, from the stem at 0, 0 to the tip at 0, 1. The other side is
// a mirror image.
const LEAF_SHAPES = {
  round: [[0.38, 0.22], [0.38, 0.76]],
  pointed: [[0.3, 0.4]],
  long: [[0.14, 0.42]],
  heart: [[0.28, -0.14], [0.5, 0.2]],
  maple: [[0.46, 0.08], [0.26, 0.32], [0.6, 0.6], [0.2, 0.64]],
};

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = v => Math.sqrt(dot(v, v)); // not Math.hypot, which can round differently from Godot
const unit = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// The same 0-1 number every time for the same four whole numbers.
const mix = (h, n) => { h = Math.imul(h ^ n, 3432918353); return (h << 13) | (h >>> 19); };
function hash(a, b, c, d) {
  let h = mix(mix(mix(mix(1779033703, a), b), c), d);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth random lumps (0-1).
function noise(x, y, z, seed) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), ease = t => t * t * (3 - 2 * t);
  const fx = ease(x - X), fy = ease(y - Y), fz = ease(z - Z);
  const row = (j, k) => lerp(hash(X, Y + j, Z + k, seed), hash(X + 1, Y + j, Z + k, seed), fx);
  return lerp(lerp(row(0, 0), row(1, 0), fy), lerp(row(0, 1), row(1, 1), fy), fz);
}

// The number settings, which a look gives as [lowest, highest]. Each one's random number comes from its place in this
// list, so only add new ones at the end, or every tree will change. The ones in STEPS only change by whole steps.
const RANGES = ['height', 'thickness', 'lean', 'twist', 'rough', 'branches', 'bare', 'width', 'roots', 'fullness', 'block', 'leafSize', 'leafThick', 'age'];
const STEPS = { branches: 1, block: 12.5 };

// Picks one tree's settings: each seed gets its own value from every range. makeMesh uses the result.
export function pickTree(look, seed) {
  const o = { ...look, seed };
  RANGES.forEach((key, i) => {
    const [low, high] = look[key], step = STEPS[key], r = hash(seed, i, 0, 1);
    o[key] = step ? low + Math.floor(r * (Math.floor((high - low) / step) + 1)) * step : lerp(low, high, r);
  });
  return o;
}

// Returns the full-grown tree: { branches: [{ id, level, pts: [{ p, r }], on, at }], clumps: [{ p, r, on }], leafScale }.
// It's where the wood and leaves go, with no blocks yet. A twig that grows from a branch is `on` that branch's id, `at`
// one of its points. A clump is at the end of the branch it's `on`. Level 0 is the trunk and roots, 1 the main branches, 2 the smaller ones. Each branch draws its random
// numbers by its own id, so adding one doesn't reshuffle the rest (a twig may just start from a new, nearer branch).
export function growTree(o) {
  const rnd = (id, k) => hash(o.seed, id, k, 0);
  const branches = [], clumps = [];
  const twist = o.twist / 100, spread = o.roots / 100;
  const base = o.height * o.bare / 100, top = o.height * 0.9, half = o.width / 2, r0 = o.thickness / 2;
  const puff = 0.19 * Math.min(o.width, (o.height - base) * 1.2); // the biggest usual leaf clump
  const puffAt = u => puff * lerp(0.5, 1, CROWNS[o.crown](u)); // clumps are smaller where the crown is narrow
  const leanDir = rnd(1, 0) * TAU, coilDir = rnd(1, 1) * TAU;

  // The trunk's middle and thickness, from the ground (t = 0) to its top (t = 1).
  const trunkAt = t => {
    const lean = o.lean / 100 * o.height * 0.4 * t ** 1.4, coil = twist * o.height * 0.07 * Math.min(1, t * 2.5), a = coilDir + t * 8;
    return [Math.cos(leanDir) * lean + Math.cos(a) * coil, t * top, Math.sin(leanDir) * lean + Math.sin(a) * coil];
  };
  const fork = base / top; // the trunk keeps its thickness up to the crown, then narrows
  const trunkR = t => r0 * (t < fork ? 1 - 0.08 * t / fork : lerp(0.92, 0.25, (t - fork) / (1 - fork))) + r0 * 0.4 * spread * Math.exp(-t * top / r0);

  // Where a clump goes on the outside of the crown, at height u (0-1) and angle a. The outline is a little uneven.
  const edge = (u, a) => {
    const y = lerp(base + puff * 0.9, o.height - puff * 0.85, u), c = trunkAt(Math.min(1, y / top));
    const uneven = lerp(0.8, 1.15, noise(Math.cos(a) * 1.5, u * 3, Math.sin(a) * 1.5, o.seed));
    const out = Math.max(0, half * CROWNS[o.crown](u) * uneven - puffAt(u) * 0.7);
    return [c[0] + Math.cos(a) * out, y, c[2] + Math.sin(a) * out];
  };

  // Grows a curved, slightly swaying branch that sets off towards `first` and ends in a clump of leaves.
  const starts = []; // where smaller branches can start: { p, r, d }, d being the way the wood runs there
  const grow = (id, level, from, to, first, r, u, on, at) => {
    const length = len(add(to, from, -1)), n = Math.max(3, Math.round(length / 0.25)), mid = add(from, first, length * 0.45);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, sway = length * lerp(0.15, 0.5, twist) * Math.sin(Math.PI * s);
      const p = [0, 1, 2].map(k => (1 - s) ** 2 * from[k] + 2 * s * (1 - s) * mid[k] + s * s * to[k] + (noise(s * 3, id, k, o.seed) - 0.5) * sway);
      pts.push({ p, r: r * lerp(1, 0.4, s) });
    }
    branches.push({ id, level, pts, on, at });
    clumps.push({ on: id, p: to, r: puffAt(u) * lerp(0.75, 1.2, rnd(id, 8)) });
    if (level === 1) pts.slice(1).forEach((q, i) => starts.push({ ...q, d: unit(add(q.p, pts[i].p, -1)), on: id, at: i + 1 }));
  };

  const trunk = [];
  for (let i = 0; i <= 24; i++) trunk.push({ p: trunkAt(i / 24), r: trunkR(i / 24) });
  branches.push({ id: 1, level: 0, pts: trunk });
  const end = trunk[24], tip = puffAt(1); // a clump round the trunk's end and one at the very top
  clumps.push({ on: 1, p: end.p, r: tip * 1.2 });
  grow(2, 2, end.p, [end.p[0], o.height - tip * 0.85, end.p[2]], [0, 1, 0], end.r, 1);
  for (const q of trunk) if (q.p[1] > base) starts.push({ ...q, d: [0, 1, 0] });

  for (let i = 0; spread && i < 5; i++) { // roots: down the side of the trunk, then out and into the ground
    const id = 20 + i, a = leanDir + TAU * (i + rnd(id, 0) * 0.6) / 5, length = r0 * lerp(1.5, 6, spread) * lerp(0.7, 1.2, rnd(id, 1));
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const s = k / 10, turn = a + (noise(s * 2, id, 0, o.seed) - 0.5) * 1.6 * s, out = r0 * 0.6 + length * s;
      pts.push({ p: [Math.cos(turn) * out, r0 * lerp(1, 2.4, spread) * (1 - s) ** 3 - r0 * 0.3 * s * s, Math.sin(turn) * out], r: r0 * lerp(0.6, 0.28, s) });
    }
    branches.push({ id, level: 0, pts });
  }

  // The steps 0.5698 and 0.7549 spread points evenly up and around the crown, and adding one leaves the others in place.
  for (let i = 1; i <= o.branches; i++) {
    const id = 100 + i, u = lerp(0.1, 0.85, (rnd(1, 2) + i * 0.5698) % 1), a = TAU * ((rnd(1, 3) + i * 0.7549) % 1), to = edge(u, a);
    const run = len([to[0], 0, to[2]]), y = clamp(to[1] - run * lerp(0.4, 0.9, rnd(id, 0)), base * 0.85, top * 0.9);
    const start = trunkAt(y / top), first = unit(add(unit(add(to, start, -1)), [Math.cos(a), lerp(0, 0.8, rnd(id, 1)), Math.sin(a)], 0.7));
    grow(id, 1, start, to, first, trunkR(y / top) * 0.6, u);
  }
  const twigs = half * (o.height - base) / puff ** 2 * lerp(0.5, 3, o.fullness / 100);
  for (let i = 1; i <= twigs; i++) {
    const id = 1000 + i, u = (rnd(2, 2) + i * 0.5698) % 1, a = TAU * ((rnd(2, 3) + i * 0.7549) % 1);
    if (rnd(id, 5) > CROWNS[o.crown](u) + 0.5 || rnd(id, 6) > 0.35 + u * 4) continue; // fewer where the crown is narrow, and low down so the branches show
    const to = edge(u, a); // it starts from wood that is near, but low enough for it to grow upward
    const cost = q => { const far = len(add(to, q.p, -1)); return far + Math.max(0, q.p[1] - to[1] + far * 0.4); };
    const q = starts.reduce((best, next) => (cost(next) < cost(best) ? next : best));
    grow(id, 2, q.p, to, unit(add(q.d, unit(add(to, q.p, -1)))), q.r * 0.6, u, q.on, q.at);
  }
  return { branches, clumps, leafScale: 1 };
}

// Turns a full-grown tree (age 70) into one of another age. Branches appear over time, then get longer and thicker, but
// always start from the same place, so it's still the same tree. After 70 the wood gets thicker and some leaves go.
function ageTree(tree, o) {
  if (o.age === 70) return tree; // exactly as it was
  const rnd = (id, k) => hash(o.seed, id, k, 0);
  const young = Math.min(1, o.age / 70), old = Math.max(0, (o.age - 70) / 30), top = tree.branches[0].pts.at(-1).p[1];
  const size = lerp(0.1, 1, young ** 1.2) + 0.06 * old, wide = size * lerp(0.5, 1, young) * (1 + 0.6 * old);
  const aged = new Map(); // the branches that have grown by now, by id
  for (const { id, level, pts, on, at } of tree.branches) {
    const parent = aged.get(on), first = pts[0].p;
    // When it starts growing, from 0 (seedling) to 1 (full-grown). Lower main branches come first, and twigs come last.
    const born = id <= 2 ? 0 : level === 0 ? 0.15 : level === 1 ? lerp(0.1, 0.4, first[1] / top) + rnd(id, 20) * 0.1 : Math.max(parent ? parent.born + 0.1 : 0, lerp(0.3, 0.75, rnd(id, 20)));
    const grown = id <= 2 ? 1 : clamp((young - born) / (1 - born), 0, 1);
    if (!grown || (on && !parent)) continue;
    const start = parent ? parent.pts[at].p : add([0, 0, 0], first, size), reach = size * Math.sqrt(grown);
    aged.set(id, { id, level, on, at, born, grown, pts: pts.map(({ p, r }) => ({ p: add(start, add(p, first, -1), reach), r: r * wide * lerp(0.6, 1, grown) })) });
  }
  // Young trees have fewer clumps, so each one is bigger for its size. In voxel, each is at least about a block wide.
  const least = o.style === 'voxel' && young < 1 ? o.block / 100 * 0.8 : 0;
  const clumps = tree.clumps.filter(({ on }) => aged.has(on) && rnd(on, 21) >= old * 0.55)
    .map(({ on, r }) => ({ on, p: aged.get(on).pts.at(-1).p, r: Math.max(least, r * size * lerp(1.6, 1, young) * lerp(0.5, 1, aged.get(on).grown)) }));
  return { branches: [...aged.values()], clumps, leafScale: lerp(0.35, 1, young) };
}

// Leaves the tree as it is, or makes it dead, a fallen log or a stump. Ends marked cutStart or cutEnd are flat and show
// the wood's rings.
function cutTree(tree, o) {
  const { branches } = tree, rnd = (id, k) => hash(o.seed, id, k, 0);
  if (o.state === 'alive') return tree;
  if (o.state === 'dead') { // no leaves, and some branches have broken off
    const left = new Map();
    for (const b of branches) {
      const parent = left.get(b.on);
      if ((b.level === 2 && rnd(b.id, 22) > 0.6) || (b.on && b.at >= parent.pts.length)) continue; // the second kind would float
      const share = b.level === 0 ? 1 : lerp(b.level === 1 ? 0.7 : 0.4, 1, rnd(b.id, 23));
      left.set(b.id, { ...b, pts: b.pts.slice(0, Math.max(2, Math.round(b.pts.length * share))) });
    }
    return { ...tree, clumps: [], branches: [...left.values()] };
  }
  const [trunk] = branches, top = trunk.pts.at(-1).p[1], cut = Math.min(trunk.pts[0].r * 1.9, top * 0.35); // above the roots
  const between = (low, high) => trunk.pts.flatMap(({ p, r }, i) => { // the part of the trunk between two heights
    const next = trunk.pts[i + 1], found = p[1] >= low && p[1] <= high ? [{ p, r }] : [];
    for (const y of [low, high]) {
      if (next && p[1] < y && next.p[1] > y) {
        const t = (y - p[1]) / (next.p[1] - p[1]);
        found.push({ p: add(p, add(next.p, p, -1), t), r: lerp(r, next.r, t) });
      }
    }
    return found;
  });
  if (o.state.endsWith('stump')) return { ...tree, clumps: [], branches: [{ ...trunk, pts: between(0, cut), cutEnd: true }, ...branches.filter(b => b.level === 0 && b !== trunk)] };

  // The log is the next part of the trunk, with short stubs where its branches were. It's turned to lie along x, with its
  // middle over 0,0,0 and its lowest part just in the ground.
  const end = lerp(cut, top, 0.65), log = between(cut, end), a = log[0].p, b = log.at(-1).p;
  const x = unit(add(b, a, -1)), z = unit(cross(x, [0, 0, 1])), y = cross(z, x), middle = add(a, add(b, a, -1), 0.5);
  const turned = pts => pts.map(({ p, r }) => { const v = add(p, middle, -1); return { p: [dot(v, x), dot(v, y), dot(v, z)], r }; });
  const laid = turned(log), drop = Math.min(...laid.map(({ p, r }) => p[1] - r * 0.9));
  const stubs = branches.filter(s => s.level === 1 && s.pts[0].p[1] > lerp(cut, end, 0.1) && s.pts[0].p[1] < lerp(cut, end, 0.85)) // not too near the cut ends
    .map(s => ({ ...s, pts: turned(s.pts.slice(0, Math.max(3, Math.round(s.pts.length * 0.3)))), cutEnd: true }))
    .filter(({ pts }) => pts.at(-1).p[1] > pts[0].p[1]); // none underneath
  const lower = s => ({ ...s, pts: s.pts.map(({ p, r }) => ({ p: [p[0], p[1] - drop, p[2]], r })) });
  return { ...tree, clumps: [], branches: [{ ...trunk, pts: laid, cutStart: true, cutEnd: true }, ...stubs].map(lower) };
}

// The flat cut ends of a branch: where each one is and which way it faces.
const cutsOf = ({ pts, cutStart, cutEnd }) => [cutStart && [pts[0], pts[1]], cutEnd && [pts.at(-1), pts.at(-2)]].filter(Boolean)
  .map(([end, inner]) => ({ p: end.p, n: unit(add(end.p, inner.p, -1)) }));

// Dark-to-light colours around one picked colour: shadows lean towards blue, highlights towards yellow. Returned as
// linear RGB, which is what 3D engines and .glb files expect.
function ramp(hex, n, darkest, lightest, shift) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), range = max - Math.min(r, g, b), sat = max && range / max;
  const hue = !range ? 0 : ((max === r ? (g - b) / range : max === g ? 2 + (b - r) / range : 4 + (r - g) / range) / 6 + 1) % 1;
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), k = t * 2 - 1, gap = (((k < 0 ? 0.62 : 0.16) - hue + 1.5) % 1) - 0.5; // the short way round
    const h = hue + clamp(gap, -shift, shift) * Math.abs(k), s = clamp(sat * lerp(1.12, 0.82, t), 0, 1);
    const v = clamp(max * (k < 0 ? lerp(1, darkest, -k) : lerp(1, lightest, k)), 0, 1);
    return [5, 3, 1].map(m => { const q = (m + h * 6 + 6) % 6; return (v - v * s * clamp(Math.min(q, 4 - q), 0, 1)) ** 2.2; });
  });
}

const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(n => {
  const u = [n[1], n[2], n[0]].map(Math.abs), w = cross(n, u).map(Math.abs), o = n.map(v => Math.max(v, 0));
  const quad = [o, add(o, u), add(add(o, u), w), add(o, w)];
  return { n, quad: dot(cross(u, w), n) > 0 ? quad : quad.reverse() }; // corners run anticlockwise seen from outside
});

// Mixes two hex colours: t = 0 is all a, and t = 1 is all b.
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');

// The colours for the bark, leaves and cut wood, dark to light. Dead bark is greyer. `light` (0-1) picks one.
const colorsFor = o => ({
  barks: ramp(o.state.startsWith('dead') ? blend(o.bark, '#948f88', 0.6) : o.bark, 7, 0.5, 1.4, 0.015),
  leaves: ramp(o.leaf, 9, 0.4, 1.55, 0.06),
  rings: ramp(blend(o.bark, '#e6c48f', 0.7), 3, 0.75, 1.1, 0),
});
const pickColor = (list, light) => list[Math.floor(clamp(light, 0, 0.999) * list.length)];

// Builds one tree from the settings that pickTree chose.
export function makeMesh(o) {
  const tree = cutTree(ageTree(growTree(o), o), o);
  return o.style === 'low-poly' ? polyTree(tree, o) : voxelTree(tree, o);
}

// Builds the blocks. Only faces that show are made, and each block has one colour.
// Returns { positions, normals, colors, index, blocks }: plain arrays that any engine can turn into a mesh.
export function voxelTree(tree, o) {
  const size = o.block / 100, rough = o.rough / 100, full = o.fullness / 100, twist = o.twist / 100;

  const [angular, up, down, ragged] = CLUMP_SHAPES[o.leafShape], thick = 1 + (o.leafThick - 30) / 100;
  const clumps = tree.clumps.map(({ p, r }) => ({ p, r: r * (1 + (o.leafSize - 50) / 120) }));
  const edge = 1 + ragged / 2, reachOf = clump => clump.r * edge * Math.max(1, 1.2 * up * thick, 1.2 * down * thick); // the furthest its leaves can go

  // One grid big enough for the whole tree, with an empty edge so a block's neighbours can always be looked up.
  const lo = [0, 0, 0], hi = [0, 0, 0];
  const cover = (p, r) => p.forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r); });
  for (const b of tree.branches) for (const q of b.pts) cover(q.p, q.r + size * 2);
  for (const c of clumps) cover(c.p, reachOf(c) + size);
  lo[1] = 0;
  const from = lo.map(v => Math.floor(v / size) - 1), dims = hi.map((v, i) => Math.floor(v / size) + 2 - from[i]);
  const step = [1, dims[0], dims[0] * dims[1]], cells = step[2] * dims[2];
  const at = (x, y, z) => x - from[0] + (y - from[1]) * step[1] + (z - from[2]) * step[2];
  const EMPTY = 0, WOOD = 1, LEAF = 2, TWIG = 3; // a twig is wood thinner than a block, so leaves may cover it
  const kind = new Uint8Array(cells), tone = new Float32Array(cells), depth = new Float32Array(cells).fill(9);

  // Calls fn for every block (above the ground) whose middle could be within `pad` of the line from a to b.
  const around = (a, b, pad, fn) => {
    const s = i => Math.floor((Math.min(a[i], b[i]) - pad) / size), e = i => Math.floor((Math.max(a[i], b[i]) + pad) / size);
    for (let z = s(2); z <= e(2); z++) for (let y = Math.max(0, s(1)); y <= e(1); y++) for (let x = s(0); x <= e(0); x++) {
      fn(at(x, y, z), [(x + 0.5) * size, (y + 0.5) * size, (z + 0.5) * size]);
    }
  };

  const ringAt = new Uint8Array(cells); // 1 or 2 on cut ends, for a light or dark ring
  for (const branch of tree.branches) {
    const { id, level, pts } = branch, cuts = cutsOf(branch);
    const spare = len(add(pts.at(-1).p, pts[0].p, -1)) < size * 2 ? size / 2 : 0; // so a piece shorter than a block or two doesn't vanish
    const isPast = p => cuts.some(cut => dot(add(p, cut.p, -1), cut.n) > spare); // past a flat cut
    const columns = Math.max(5, Math.round(TAU * pts[pts.length >> 1].r / size)); // bark lines around this branch
    let along = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], line = add(b.p, a.p, -1), length = len(line), dir = unit(line);
      const u = unit(cross(dir, level ? [0, 1, 0] : [1, 0, 0])), w = cross(dir, u), type = a.r < size * 0.6 ? TWIG : WOOD;

      // A thin line of blocks down the middle, one side-step at a time, so even the thinnest branch stays joined up.
      const cell = a.p.map(v => Math.floor(v / size));
      for (let k = 0, n = Math.ceil(length / size * 4); k <= n; k++) {
        const next = add(a.p, line, k / n).map(v => Math.floor(v / size));
        for (let axis = 0; axis < 3; axis++) {
          cell[axis] = next[axis];
          const c = at(...cell);
          if (cell[1] >= 0 && !kind[c] && !isPast(cell.map(v => (v + 0.5) * size))) { kind[c] = type; tone[c] = 0.5; depth[c] = 1; }
        }
      }

      around(a.p, b.p, Math.max(a.r, b.r) + size, (c, p) => {
        const v = add(p, a.p, -1), t = clamp(dot(v, line) / (length * length), 0, 1), off = add(v, line, -t), d = len(off);
        const r = lerp(a.r, b.r, t), s = along + length * t;
        if (d > r + 0.4 * rough * size) return; // too far out, even with the roughest bark
        if (isPast(p)) return;
        // Bark lines run along the branch, winding round it if the tree is twisted.
        const turn = Math.atan2(dot(off, w), dot(off, u)) / TAU + 1 + s * twist * 0.12, column = Math.floor(turn * columns) % columns;
        const bark = hash(o.seed, id, column, Math.floor(s / 1.3 + hash(o.seed, id, column, -1) * 4));
        if (d < r + (bark - 0.5) * rough * size * 0.8 && d / r < depth[c]) { if (kind[c] !== WOOD) kind[c] = type; tone[c] = bark; depth[c] = d / r; }
        if (kind[c] && d < r - size * 0.5 && cuts.some(cut => dot(add(p, cut.p, -1), cut.n) > -size)) ringAt[c] = 1 + Math.floor(d / size) % 2;
      });
      along += length;
    }
  }

  // Leaves: rounded clumps, the big ones flatter underneath. Where two meet near their outsides, a groove keeps them apart.
  const biggest = Math.max(...clumps.map(clump => clump.r));
  const near = new Float32Array(cells).fill(9), second = new Float32Array(cells).fill(9), owner = new Uint16Array(cells);
  clumps.forEach((clump, i) => around(clump.p, clump.p, reachOf(clump), (c, p) => {
    const v = add(p, clump.p, -1), big = clump.r / biggest, tall = (v[1] > 0 ? lerp(1.2, 0.8, big) * up : lerp(1.2, 0.5, big) * down) * thick;
    const y = v[1] / tall, plain = lerp(len([v[0], y, v[2]]), (Math.abs(v[0]) + Math.abs(y) + Math.abs(v[2])) * 0.85, angular) / clump.r;
    if (plain > edge) return; // too far out, even with the biggest lump
    const d = plain + (noise(p[0] * 1.6, p[1] * 1.6, p[2] * 1.6, o.seed) - 0.5) * ragged;
    if (d < near[c]) { second[c] = near[c]; near[c] = d; owner[c] = i; } else if (d < second[c]) second[c] = d;
  }));
  for (let c = 0; c < cells; c++) {
    if (kind[c] === WOOD || near[c] >= 1) continue;
    const r = clumps[owner[c]].r, groove = r < size * 3 ? 0 : Math.min(0.2, size / r * lerp(1.2, 0.5, full)); // none on tiny clumps
    if (near[c] < 0.6 || second[c] - near[c] > groove) kind[c] = LEAF;
  }

  // A young tree's clumps can be too small to reach any block's middle, so each one always fills the block it's in.
  if (o.age < 70) {
    clumps.forEach(({ p }, i) => {
      const c = at(...p.map(v => Math.floor(v / size)));
      if (kind[c] !== WOOD) { kind[c] = LEAF; owner[c] = i; }
    });
  }

  // Remove anything that isn't joined to the trunk, so nothing floats.
  const joined = new Uint8Array(cells), trunk = tree.branches[0].pts, todo = [at(...trunk[trunk.length >> 1].p.map(v => Math.floor(v / size)))];
  const moves = SIDES.map(({ n }) => dot(n, step));
  joined[todo[0]] = 1;
  while (todo.length) {
    const c = todo.pop();
    for (const m of moves) if (kind[c + m] && !joined[c + m]) { joined[c + m] = 1; todo.push(c + m); }
  }
  for (let c = 0; c < cells; c++) if (!joined[c]) kind[c] = EMPTY;

  // How much open sky each block sees nearby: tops and edges are light, undersides and grooves dark. There is no fixed
  // light side, because games turn trees at random and add their own sun.
  const reach = Math.max(2, Math.round(1.25 / size)), rays = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    if (x || y || z) rays.push({ d: [x, y, z], weight: 1 + 0.9 * y / len([x, y, z]) });
  }
  const total = rays.reduce((sum, ray) => sum + ray.weight, 0);
  const sky = (x, y, z) => rays.reduce((sum, { d, weight }) => {
    for (let k = 1; k <= reach; k++) {
      const X = x + d[0] * k - from[0], Y = y + d[1] * k - from[1], Z = z + d[2] * k - from[2];
      if (X < 0 || Y < 0 || Z < 0 || X >= dims[0] || Y >= dims[1] || Z >= dims[2]) break;
      if (kind[X + Y * step[1] + Z * step[2]]) return sum + weight * (k - 1) / reach;
    }
    return sum + weight;
  }, 0) / total;

  const { barks, leaves, rings } = colorsFor(o);
  const positions = [], normals = [], colors = [], index = [];
  let blocks = 0;
  for (let z = from[2] + 1; z < from[2] + dims[2] - 1; z++) for (let y = 0; y < from[1] + dims[1] - 1; y++) for (let x = from[0] + 1; x < from[0] + dims[0] - 1; x++) {
    const c = at(x, y, z), shown = kind[c] ? SIDES.filter((_, i) => !kind[c + moves[i]]) : [];
    if (!shown.length) continue;
    blocks++;
    const open = sky(x, y, z), speck = hash(x, y, z, o.seed) - 0.5;
    const list = kind[c] === LEAF ? leaves : barks;
    const light = kind[c] === LEAF
      ? 0.1 + open * 1.05 + (hash(o.seed, owner[c], 7, 7) - 0.5) * 0.14 + speck * 0.14
      : 0.32 + open * 0.4 + (tone[c] - 0.5) * lerp(0.1, 0.65, rough) + speck * lerp(0.03, 0.12, rough);
    const color = ringAt[c] ? pickColor(rings, (ringAt[c] === 1 ? 0.8 : 0.45) + speck * 0.2) : pickColor(list, light);
    for (const { n, quad } of shown) {
      const first = positions.length / 3;
      for (const q of quad) {
        positions.push((x + q[0]) * size, (y + q[1]) * size, (z + q[2]) * size);
        normals.push(...n);
        colors.push(...color);
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  return { positions, normals, colors, index, blocks };
}

// A ball of 80 triangles: an icosahedron with each side cut into four. Each corner is a direction from its middle.
const G = (1 + Math.sqrt(5)) / 2;
const CORNERS = [[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]].map(unit);
const BALL = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].flatMap(corners => {
  const [a, b, c] = corners.map(i => CORNERS[i]), ab = unit(add(a, b)), bc = unit(add(b, c)), ca = unit(add(c, a));
  return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]];
});

// Builds the low-poly version: branches with flat sides, and clumps covered in single leaves. Each triangle has one
// colour. Returns { positions, normals, colors, index, leaves }, like voxelTree, with the number of leaves at the end.
export function polyTree(tree, o) {
  const rough = o.rough / 100, full = o.fullness / 100, twist = o.twist / 100, { barks, leaves, rings } = colorsFor(o);
  const positions = [], normals = [], colors = [], index = [];
  const facing = (a, b, c) => unit(cross(add(b, a, -1), add(c, a, -1)));
  const face = (a, b, c, color) => { // corners run anticlockwise seen from outside
    const n = facing(a, b, c);
    for (const p of [a, b, c]) {
      index.push(index.length);
      positions.push(...p);
      normals.push(...n);
      colors.push(...color);
    }
  };

  // A flat cut end, from its middle out to the corners round its edge (anticlockwise seen from outside), in three rings.
  const cutFace = (middle, corners) => corners.forEach((corner, j) => {
    const at = (q, share) => add(middle, add(q, middle, -1), share), other = corners[(j + 1) % corners.length];
    face(middle, at(corner, 0.35), at(other, 0.35), pickColor(rings, 0.9));
    for (const [from, to, light] of [[0.35, 0.7, 0.1], [0.7, 1, 0.5]]) {
      face(at(corner, from), at(corner, to), at(other, to), pickColor(rings, light));
      face(at(corner, from), at(other, to), at(other, from), pickColor(rings, light));
    }
  });

  for (const { id, level, pts, cutStart, cutEnd } of tree.branches) {
    const last = pts.length - 1, root = level === 0 && id !== 1;
    const sides = id === 1 ? 9 : level === 2 ? 4 : 6, parts = Math.min(last, id === 1 ? 9 : root ? 8 : level === 2 ? 3 : 5);
    let u, ring, along = 0, before;
    for (let i = 0; i <= parts; i++) {
      const k = Math.round(i * last / parts), { p } = pts[k], r = pts[k].r * (root && !i ? 0.4 : 1); // roots start narrow, inside the trunk
      const dir = unit(add(pts[Math.min(k + 1, last)].p, pts[Math.max(k - 1, 0)].p, -1));
      u = u ? unit(add(u, dir, -dot(u, dir))) : unit(cross(dir, Math.abs(dir[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1])); // carried along, so the sides line up
      const w = cross(dir, u), next = [];
      if (before) along += len(add(p, before, -1));
      for (let j = 0; j < sides; j++) {
        const turn = TAU * (j / sides + along * twist * 0.12); // winds round if the tree is twisted, like the voxel bark
        const bumps = (hash(o.seed, id, j, 50) - 0.5) * 0.4 + (hash(o.seed, id, j, 60 + i) - 0.5) * 0.25;
        const out = Math.max(r, 0.03) * (1 + bumps * rough);
        next.push(add(add(p, u, Math.cos(turn) * out), w, Math.sin(turn) * out));
      }
      for (let j = 0; j < sides; j++) {
        const j2 = (j + 1) % sides;
        if (ring) {
          const bark = hash(o.seed, id, j, 80 + Math.floor(i / 2)), light = 0.5 + 0.15 * facing(ring[j], ring[j2], next[j2])[1] + (bark - 0.5) * lerp(0.1, 0.65, rough);
          face(ring[j], ring[j2], next[j2], pickColor(barks, light));
          face(ring[j], next[j2], next[j], pickColor(barks, light));
        }
        if (i === parts && !cutEnd) face(next[j], next[j2], add(p, dir, r), pickColor(barks, 0.5));
        if (root && !i) face(next[j2], next[j], add(p, dir, -r), pickColor(barks, 0.5));
      }
      if (i === parts && cutEnd) cutFace(p, next);
      if (!i && cutStart) cutFace(p, [...next].reverse());
      ring = next;
      before = p;
    }
  }

  const { clumps } = tree, heights = clumps.map(clump => clump.p[1]), low = Math.min(...heights), high = Math.max(...heights);
  const tallness = y => (y > 0 ? 0.85 : 0.6); // flatter underneath, like the voxel clumps
  const depth = (p, clump) => { // how far p is from a clump's middle: less than 1 is inside
    const v = add(p, clump.p, -1);
    return len([v[0], v[1] / tallness(v[1]), v[2]]) / clump.r;
  };
  const outline = [[0, 0], ...LEAF_SHAPES[o.leafShape], [0, 1], ...LEAF_SHAPES[o.leafShape].map(([x, y]) => [-x, y]).reverse()];
  const area = outline.reduce((sum, [x, y], k) => { const [x2, y2] = outline[(k + 1) % outline.length]; return sum + (x * y2 - x2 * y) / 2; }, 0);
  const cover = lerp(0.5, 1.2, full) * Math.sqrt(0.55 / area); // narrow leaves hide less, so there are more of them
  let leafCount = 0;
  clumps.forEach((clump, i) => {
    const near = clumps.filter((other, j) => j !== i && len(add(clump.p, other.p, -1)) < (clump.r + other.r) * 1.2);
    const turn = hash(o.seed, i, 0, 100) * TAU, shift = (hash(o.seed, i, 1, 100) - 0.5) * 0.14;
    const surface = d => {
      const q = add(clump.p, d, clump.r), r = clump.r * (1 + (noise(q[0] * 1.6, q[1] * 1.6, q[2] * 1.6, o.seed) - 0.5) * 0.4);
      return add(clump.p, [d[0], d[1] * tallness(d[1]), d[2]], r);
    };
    // Lighter on top, higher up, and away from the creases between clumps.
    const lightAt = (p, n) => 0.08 + 0.21 * (n[1] + 1) + 0.18 * (p[1] - low) / (high - low || 1) + 0.25 * clamp(Math.min(2, ...near.map(other => depth(p, other))) - 0.9, 0, 1) + shift;

    BALL.forEach((corners, j) => {
      const [a, b, c] = corners.map(([x, y, z]) => surface([x * Math.cos(turn) - z * Math.sin(turn), y, x * Math.sin(turn) + z * Math.cos(turn)]));
      if ([a, b, c].every(p => near.some(other => depth(p, other) < 0.85))) return; // hidden inside other clumps
      const middle = add(add(a, add(b, a, -1), 1 / 3), add(c, a, -1), 1 / 3);
      face(a, b, c, pickColor(leaves, lightAt(middle, facing(a, b, c)) - 0.12 + (hash(o.seed, i, j, 110) - 0.5) * 0.08));
    });

    const size = o.leafSize / 100 * tree.leafScale, count = Math.round(TAU * 2 * clump.r * clump.r / (size * size) * cover);
    for (let j = 0; j < count; j++) {
      const rnd = k => hash(o.seed, i, j, 120 + k);
      const y = 1 - 2 * (j + 0.5) / count, a = turn + j * 2.39996, flat = Math.sqrt(1 - y * y), d = [Math.cos(a) * flat, y, Math.sin(a) * flat]; // evenly spread
      const p = surface(d);
      if (near.some(other => depth(p, other) < 1)) continue;
      const n = unit([d[0], d[1] / tallness(d[1]), d[2]]);
      const hang = [(rnd(0) - 0.5) * 1.6, -1, (rnd(1) - 0.5) * 1.6], slope = unit(add(hang, n, -dot(hang, n))), lift = lerp(0.1, 0.5, rnd(2)) * (1 - 0.6 * Math.max(0, n[1]));
      const ahead = add(add([0, 0, 0], slope, Math.cos(lift)), n, Math.sin(lift)); // down the clump, with the tip sticking out a little (less on top)
      const side = unit(cross(ahead, n)), top = cross(side, ahead), length = size * lerp(0.8, 1.2, rnd(3));
      const stem = add(add(p, n, 0.12 * length), ahead, -0.3 * length); // just above the clump, so it doesn't cut into the leaf
      const at = ([x, l]) => add(add(stem, side, x * length), ahead, l * length), edges = outline.map(at), middle = at([0, 0.45]);
      const bulge = length * 0.25 * o.leafThick / 100, light = lightAt(p, top) + 0.05 + (rnd(4) - 0.5) * 0.16;
      edges.forEach((q, k) => {
        const q2 = edges[(k + 1) % edges.length];
        face(q, q2, add(middle, top, bulge), pickColor(leaves, light));
        face(q2, q, add(middle, top, -bulge), pickColor(leaves, light - 0.06));
      });
      leafCount++;
    }
  });
  return { positions, normals, colors, index, leaves: leafCount };
}
