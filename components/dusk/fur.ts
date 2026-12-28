// Meshy's skin is smooth, so the coat is grown here: tens of thousands of short
// hairs rooted on the surface, coloured from the texture under them and combed the
// way a cat's lies. Also the whiskers. Everything is in the bind pose; the shader
// moves each root with the same bones as the skin.
import { BONES, restPoint, type Cat } from "./rig.ts";
import { clamp, cross, random, smooth, unit, type V3 } from "./stage.ts";

/** Bytes in one hair: 12 floats, then colour, bones and weights. */
export const HAIR_BYTES = 60;
export const MATERIAL = { fur: 0, scarf: 1, eye: 2, nose: 3, ear: 4 };

const distance = (a: V3, b: V3) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function normalOf(cat: Cat, i: number): V3 {
  let x = Math.max(-1, cat.normal[i * 2] / 127),
    y = Math.max(-1, cat.normal[i * 2 + 1] / 127);
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) {
    const fx = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1);
    y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1);
    x = fx;
  }
  return unit([x, y, z]);
}

/** How long and how thick the coat is here, and which way it lies. */
function coat(cat: Cat, p: V3, joint: string, material: number) {
  const eye = Math.min(distance(p, cat.eyes[0]), distance(p, cat.eyes[1]));
  if (material === MATERIAL.eye || material === MATERIAL.nose || eye < 0.036)
    return null;
  // A knitted scarf is a little woolly.
  if (material === MATERIAL.scarf)
    return { length: 0.009, density: 0.4, comb: [0.2, -0.4, -0.2] as V3 };
  if (joint.startsWith("tail")) {
    // Along the tail: from this bone towards the one further out.
    const j = cat.joint(joint),
      child = cat.parent.indexOf(j);
    const [from, to] = child >= 0 ? [j, child] : [cat.parent[j], j];
    const a = cat.bind[from],
      b = cat.bind[to];
    return {
      length: 0.044,
      density: 1,
      comb: unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]),
    };
  }
  const nose = distance(p, cat.nose);
  if (/head|jaw/.test(joint) || nose < 0.17) {
    const out = unit([
      p[0] - cat.nose[0],
      p[1] - cat.nose[1] - 0.04,
      p[2] - cat.nose[2],
    ]);
    const ear = material === MATERIAL.ear;
    return {
      length: ear
        ? 0.014
        : 0.007 + 0.017 * smooth(0.02, 0.17, nose) * smooth(0.035, 0.09, eye),
      density: ear ? 0.35 : 1.35,
      comb: out,
    };
  }
  if (/Lwr|Horselink|Foot|Toe/.test(joint)) {
    const paw = smooth(0.06, 0.2, p[1]);
    return {
      length: 0.012 + 0.014 * paw,
      density: 1.2,
      comb: [0, -1, 0.35 * (1 - paw) - 0.1] as V3,
    };
  }
  // The bib falls straight down; the rest runs back to the tail.
  const bib = smooth(0.4, 0.58, p[2]) * smooth(1.05, 0.85, p[1]);
  return {
    length: 0.027 + 0.016 * bib,
    density: 1,
    comb: unit([0, -0.35 - 0.65 * bib, -1 + bib]),
  };
}

/**
 * Grows `count` hairs. They come out in an order that any first part of them still
 * covers the whole cat, so a slow machine can simply draw fewer.
 */
export function* buildFur(
  cat: Cat,
  count: number,
  colourAt: (u: number, v: number) => V3,
  seed = 29,
) {
  const rand = random(seed);
  const triangles = cat.index.length / 3;
  const upto = new Float64Array(triangles);
  let total = 0;
  const corner = (t: number, k: number) => cat.index[t * 3 + k];
  const region = (i: number, p: V3) => {
    let best = 0;
    for (let k = 1; k < 4; k++)
      if (cat.weights[i * 4 + k] > cat.weights[i * 4 + best]) best = k;
    return coat(cat, p, cat.names[cat.joints[i * 4 + best]], cat.extra[i * 2]);
  };
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [0, 1, 2].map((k) => restPoint(cat, corner(t, k)));
    const here = region(corner(t, 0), a);
    if (here) {
      const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      total += (Math.hypot(...cross(u, v)) / 2) * here.density;
    }
    upto[t] = total;
    if (t % 2000 === 1999) yield;
  }
  const buffer = new ArrayBuffer(count * HAIR_BYTES);
  const floats = new Float32Array(buffer),
    bytes = new Uint8Array(buffer);
  // Stepping through by a stride that shares no factor with the count.
  let stride = Math.floor(count * 0.618);
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  while (gcd(stride, count) !== 1) stride++;
  // Neck fur is longer than the knit is thick; under and beside the scarf it lies
  // flattened, or white hairs poke through the wool.
  const cell = (x: number, y: number, z: number) =>
    Math.floor(x / 0.035) +
    101 * Math.floor(y / 0.035) +
    10201 * Math.floor(z / 0.035);
  const knit = new Set<number>();
  for (let i = 0; i < cat.position.length / 3; i++)
    if (cat.extra[i * 2] === MATERIAL.scarf) {
      const [x, y, z] = restPoint(cat, i);
      for (const dx of [-0.02, 0.02])
        for (const dy of [-0.02, 0.02])
          for (const dz of [-0.02, 0.02])
            knit.add(cell(x + dx, y + dy, z + dz));
    }
  let t = 0;
  // A root moves with the same blend of bones as the skin under it, or it lifts off
  // wherever the skin stretches.
  const pull = new Float64Array(BONES),
    bones: number[] = [];
  function bind(ids: number[], w: number[]) {
    bones.length = 0;
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 4; k++) {
        const bone = cat.joints[ids[j] * 4 + k],
          share = cat.weights[ids[j] * 4 + k] * w[j];
        if (!share) continue;
        if (!pull[bone]) bones.push(bone);
        pull[bone] += share;
      }
    bones.sort((a, b) => pull[b] - pull[a]);
    const top = [0, 1, 2, 3].map((k) => bones[k] ?? 0);
    const all = top.reduce(
      (s, b, k) => s + (k < bones.length ? pull[b] : 0),
      0,
    );
    const shares = top.map((b, k) =>
      k < bones.length ? Math.round((pull[b] / all) * 255) : 0,
    );
    shares[0] += 255 - shares[0] - shares[1] - shares[2] - shares[3];
    for (const bone of bones) pull[bone] = 0;
    return [...top, ...shares];
  }
  for (let i = 0; i < count; i++) {
    const want = ((i + rand()) / count) * total;
    while (upto[t] < want && t < triangles - 1) t++;
    const r1 = Math.sqrt(rand()),
      r2 = rand(),
      w = [1 - r1, r1 * (1 - r2), r1 * r2];
    const ids = [corner(t, 0), corner(t, 1), corner(t, 2)];
    const points = ids.map((id) => restPoint(cat, id));
    const normals = ids.map((id) => normalOf(cat, id));
    const mixed = (list: V3[]) =>
      [0, 1, 2].map(
        (c) => w[0] * list[0][c] + w[1] * list[1][c] + w[2] * list[2][c],
      ) as V3;
    const p = mixed(points),
      n = unit(mixed(normals));
    const main = ids[w.indexOf(Math.max(...w))];
    const here = region(main, p) ?? { length: 0, density: 0, comb: n };
    const c = here.comb;
    const up = c[0] * n[0] + c[1] * n[1] + c[2] * n[2];
    const comb = unit([c[0] - n[0] * up, c[1] - n[1] * up, c[2] - n[2] * up]);
    const flat =
      cat.extra[main * 2] !== MATERIAL.scarf && knit.has(cell(...p)) ? 0.3 : 1;
    const uv = [0, 1].map(
      (k) => ids.reduce((s, id, j) => s + cat.uv[id * 2 + k] * w[j], 0) / 65535,
    );
    // Nothing on a cat is one flat tone: the coat breaks into soft tufts, and the
    // scarf shows the ribs of its knit.
    const tone =
      cat.extra[main * 2] === MATERIAL.scarf
        ? 0.74 + 0.42 * Math.sin((p[1] + 0.7 * p[0] + 0.3 * p[2]) * 340) ** 2
        : 1 -
          0.07 *
            Math.max(0, Math.sin(p[0] * 71 + 2 * Math.sin(p[1] * 43))) *
            Math.max(0, Math.sin(p[2] * 37 + p[1] * 59));
    const colour = colourAt(uv[0], uv[1]).map((v) => v * tone);
    const ao = ids.reduce((s, id, j) => s + cat.extra[id * 2 + 1] * w[j], 0);
    const at = ((i * stride) % count) * (HAIR_BYTES / 4);
    floats.set(
      [
        ...p,
        here.length * flat * (0.72 + 0.56 * rand()),
        ...n,
        (cat.extra[main * 2] === MATERIAL.scarf ? 0.004 : 0.0036) *
          (0.8 + 0.4 * rand()),
        ...comb,
        rand(),
      ],
      at,
    );
    bytes.set(
      [...colour.map((v) => clamp(v) * 255), ao, ...bind(ids, w)],
      at * 4 + 48,
    );
    if (i % 2500 === 2499) yield;
  }
  return { data: buffer, count };
}

/**
 * Fine curved strands from the muzzle and over the eyes, as triangles: position,
 * direction along the strand, how far along (0 to 1) and which edge.
 */
export function buildWhiskers(cat: Cat, seed = 4) {
  const rand = random(seed);
  const across = unit([
    cat.eyes[1][0] - cat.eyes[0][0],
    0,
    cat.eyes[1][2] - cat.eyes[0][2],
  ]);
  const face = cat.face;
  const out: number[] = [];
  const add = (a: V3, b: V3, k: number): V3 => [
    a[0] + b[0] * k,
    a[1] + b[1] * k,
    a[2] + b[2] * k,
  ];
  function strand(root: V3, aim: V3, long: number, droop: number) {
    const dir = unit(aim),
      steps = 9;
    const at = (s: number) =>
      add(add(root, dir, long * s), [0, -1, 0], long * droop * s * s);
    for (let i = 0; i < steps; i++) {
      const a = i / steps,
        b = (i + 1) / steps;
      for (const [s, side] of [
        [a, -1],
        [a, 1],
        [b, 1],
        [a, -1],
        [b, 1],
        [b, -1],
      ]) {
        const tangent = unit(add(dir, [0, -1, 0], 2 * droop * s));
        out.push(...at(s), ...tangent, s, side);
      }
    }
  }
  for (const sign of [-1, 1]) {
    const pad = add(
      add(add(cat.nose, across, sign * 0.036), [0, 1, 0], -0.022),
      face,
      -0.012,
    );
    for (let i = 0; i < 7; i++) {
      const lift = -0.34 + i * 0.105 + (rand() - 0.5) * 0.06;
      strand(
        add(add(pad, [0, 1, 0], (i - 3) * 0.004), face, (rand() - 0.5) * 0.008),
        add(add(add([0, 0, 0], across, sign), face, 0.34), [0, 1, 0], lift),
        0.15 + 0.07 * rand() - Math.abs(i - 3.5) * 0.009,
        0.2 + 0.18 * rand(),
      );
    }
    const eye = sign < 0 ? cat.eyes[0] : cat.eyes[1];
    for (let i = 0; i < 3; i++)
      strand(
        add(
          add(add(eye, [0, 1, 0], 0.04), across, sign * (i - 1) * 0.012),
          face,
          0.004,
        ),
        add(
          add(add([0, 0.9, 0], face, 0.55), across, sign * (0.25 + i * 0.3)),
          face,
          0,
        ),
        0.06 + 0.035 * rand(),
        0.3,
      );
  }
  return new Float32Array(out);
}
