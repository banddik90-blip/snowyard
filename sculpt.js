import * as T from './assets/three.js';

const yarn = [0xed2338, 0x04afb2, 0x9b58e7, 0xff9f15, 0x246bf0, 0xff5293, 0x243050];
const milk = 0xfffaf0,
  frost = 0xeaf7ff,
  coal = 0x141830,
  wood = 0x743228,
  carrot = 0xff7110;
const TAU = 2 * Math.PI;
const v = (x, y, z) => new T.Vector3(x, y, z);
const templates = new Map();
const surfaces = {
  soft: new T.MeshStandardMaterial({ roughness: 0.72, vertexColors: true }),
  snow: new T.MeshStandardMaterial({ roughness: 0.51, vertexColors: true }),
  glass: new T.MeshStandardMaterial({ roughness: 0.19, metalness: 0.27, vertexColors: true }),
  gold: new T.MeshStandardMaterial({ roughness: 0.27, metalness: 0.55, vertexColors: true }),
  glow: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
export function highlights(amount) {
  surfaces.snow.roughness = 0.69 - 0.0044 * amount;
  surfaces.snow.envMapIntensity = 0.14 + 0.009 * amount;
  surfaces.glass.envMapIntensity = 0.42 + 0.011 * amount;
  surfaces.soft.envMapIntensity = 0.24;
}
surfaces.snow.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
   vec2 fleck = floor(vBumpMapUv * vec2(278.0,265.0));
   float crystal = fract(sin(dot(fleck,vec2(12.9898,78.233)))*43758.5453);
   float rim=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
   float shimmer=pow(max(0.0,dot(normal,normalize(vec3(-.69,.55,.7)))),4.0);
   outgoingLight += vec3(.34,.59,.9)*pow(rim,2.4)*.36;
   outgoingLight += vec3(.84,.93,1.)*step(.977,crystal)*(.12+shimmer)*.53;
   #include <opaque_fragment>
 `
  );
};
const noiseCanvas = document.createElement('canvas');
noiseCanvas.width = noiseCanvas.height = 128;
const brush = noiseCanvas.getContext('2d'),
  noise = brush.createImageData(128, 128);
for (let i = 0; i < noise.data.length; i += 4) {
  const b = Math.random() * 255;
  noise.data.set([b, b, b, 255], i);
}
brush.putImageData(noise, 0, 0);
const grain = new T.CanvasTexture(noiseCanvas);
grain.wrapS = grain.wrapT = T.RepeatWrapping;
grain.repeat.set(3, 2);
surfaces.snow.bumpMap = grain;
surfaces.snow.bumpScale = 0.0018;
surfaces.soft.bumpMap = grain;
surfaces.soft.bumpScale = 0.001;
function shared(k, make) {
  if (!templates.has(k)) templates.set(k, make());
  return templates.get(k);
}
export function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group();
  o.position.set(x, y, z);
  parent?.add(o);
  return o;
}
function part(p, geo, color, x, y, z, material = 'soft') {
  const m = new T.Mesh(geo, surfaces[material]);
  m.userData.paint = new T.Color(color);
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
export function ball(p, c, x, y, z, rx, ry = rx, rz = rx, mat = 'soft', steps = 16) {
  const a = part(
    p,
    shared('s' + steps, () => new T.SphereGeometry(1, steps, Math.ceil(steps * 0.68))),
    c,
    x,
    y,
    z,
    mat
  );
  a.scale.set(rx, ry, rz);
  return a;
}
export function block(p, c, x, y, z, w, h, d, r = 0, mat = 'soft') {
  const a = part(
    p,
    r
      ? shared([w, h, d, r].join(','), () => new T.RoundedBoxGeometry(w, h, d, 2, r))
      : shared('box', () => new T.BoxGeometry()),
    c,
    x,
    y,
    z,
    mat
  );
  if (!r) a.scale.set(w, h, d);
  return a;
}
export function cyl(p, c, x, y, z, rt, rb, h, mat = 'soft', n = 24) {
  const a = part(
    p,
    shared('c' + [rt / rb, n], () => new T.CylinderGeometry(rt / rb, 1, 1, n)),
    c,
    x,
    y,
    z,
    mat
  );
  a.scale.set(rb, h, rb);
  return a;
}
export function rod(p, c, a, b, r = 0.02, mat = 'soft', end = r) {
  const dir = v(...b).sub(v(...a)),
    mid = v(...a).lerp(v(...b), 0.5);
  const m = cyl(p, c, ...mid.toArray(), end, r, dir.length(), mat, 10);
  m.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize());
  return m;
}
function arc(p, c, points, r, mat = 'soft', closed = false) {
  const path = new T.CatmullRomCurve3(
    points.map((a) => v(...a)),
    closed
  );
  return part(p, new T.TubeGeometry(path, Math.max(14, points.length * 2), r, 8, closed), c, 0, 0, 0, mat);
}
function ring(p, c, y, r, w, mat = 'soft') {
  const a = part(
    p,
    shared('r' + [r, w], () => new T.TorusGeometry(r, w, 12, 44)),
    c,
    0,
    y,
    0,
    mat
  );
  a.rotation.x = Math.PI / 2;
  return a;
}
// Batch static geometry by material while keeping articulated parts independent.
export function bake(root, cast = true) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    bins = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.userData.paint) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const n = g.getAttribute('position').count,
      a = new Float32Array(n * 3);
    const c = o.userData.paint;
    for (let i = 0; i < n; i++) {
      a[3 * i] = c.r;
      a[3 * i + 1] = c.g;
      a[3 * i + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    if (!bins.has(o.material)) bins.set(o.material, []);
    bins.get(o.material).push(g);
  });
  root.clear();
  for (const [m, geos] of bins) {
    const merged = T.mergeGeometries(geos),
      mesh = new T.Mesh(merged, m);
    mesh.castShadow = cast && m !== surfaces.glow;
    mesh.receiveShadow = cast;
    root.add(mesh);
    for (const g of geos) g.dispose();
  }
  return root;
}
export function dispose(root) {
  root.traverse((o) => {
    if (o.isMesh) o.geometry.dispose();
  });
  root.removeFromParent();
}
function flake(p, x, y, z, r) {
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      b = Math.cos(a),
      d = Math.sin(a);
    rod(p, milk, [x, y, z], [x + r * b, y + r * d, z], r * 0.085);
    for (const s of [-1, 1])
      rod(
        p,
        milk,
        [x + 0.55 * r * b, y + 0.55 * r * d, z],
        [x + r * (b * 0.8 - d * s * 0.23), y + r * (d * 0.8 + b * s * 0.23), z],
        r * 0.058
      );
  }
}
function puff(p, x, y, z, r) {
  ball(p, milk, x, y, z, r, r, r, 'snow');
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      f = (i + 0.5) / 13 - 1,
      k = Math.sqrt(1 - f * f) * 0.84;
    ball(
      p,
      milk,
      x + Math.cos(a) * r * k,
      y + f * r * 0.84,
      z + Math.sin(a) * r * k,
      r * 0.31,
      r * 0.32,
      r * 0.31,
      'snow',
      7
    );
  }
}
function hat(p, q) {
  const c = yarn[q.wool],
    band = yarn[q.color],
    a = group(p);
  a.rotation.z = q.hat === 1 ? 0 : 0.092;
  if (q.hat === 0) {
    ball(a, c, 0, 0.26, 0, 0.48, 0.39, 0.45, 'soft', 36);
    cyl(a, c, 0, 0.237, 0, 0.47, 0.491, 0.145, 'soft', 40);
    ring(a, c, 0.185, 0.469, 0.036);
    ring(a, c, 0.3, 0.445, 0.034);
    for (let i = 0; i < 50; i++) {
      const o = group(a);
      o.rotation.y = (i * TAU) / 50;
      ball(o, c, 0, 0.237, 0.48, 0.03, 0.072, 0.022, 'soft', 9).rotation.x = -0.13;
      if (i % 2 === 0) ball(o, milk, 0, 0.388, 0.445, 0.021, 0.022, 0.015, 'soft', 8);
    }
    for (let i = 0; i < 12; i++) {
      const o = group(a);
      o.rotation.y = (i * TAU) / 12;
      rod(o, milk, [-0.088, 0.405, 0.421], [0, 0.49, 0.372], 0.017);
      rod(o, milk, [0.088, 0.405, 0.421], [0, 0.49, 0.372], 0.017);
    }
    ring(a, milk, 0.504, 0.352, 0.018).scale.y = 0.94;
    puff(a, -0.045, 0.72, 0, 0.141);
  } else if (q.hat === 1) {
    arc(
      a,
      c,
      [
        [-0.48, 0, 0],
        [-0.42, 0.34, 0],
        [0, 0.55, -0.03],
        [0.42, 0.34, 0],
        [0.48, 0, 0],
      ],
      0.04
    );
    for (const s of [-1, 1]) {
      ball(a, c, s * 0.482, 0, 0, 0.115, 0.189, 0.151, 'soft', 24);
      const star = group(a, s * 0.592, 0, 0);
      star.rotation.y = (s * Math.PI) / 2;
      flake(star, 0, 0, 0, 0.07);
    }
  } else if (q.hat === 2) {
    cyl(a, c, 0, 0.215, 0, 0.56, 0.57, 0.066, 'soft', 42);
    cyl(a, c, 0, 0.454, 0, 0.422, 0.343, 0.468, 'soft', 42);
    ring(a, c, 0.678, 0.41, 0.019);
    cyl(a, band, 0, 0.313, 0, 0.376, 0.36, 0.113, 'soft', 40);
    for (let i = 0; i < 3; i++)
      ball(
        a,
        0xeb1a30,
        0.225 + i * 0.05,
        0.32 + Math.sin(i * 3.7) * 0.043,
        0.31 - i * 0.036,
        0.055,
        0.055,
        0.055,
        'glass'
      );
    for (const s of [-1, 1]) ball(a, 0x0b7744, 0.308, 0.389, 0.24, 0.046, 0.128, 0.028).rotation.z = s * 0.74;
  } else if (q.hat === 3) {
    cyl(a, c, 0, 0.412, 0, 0.17, 0.475, 0.47, 'soft', 36);
    ball(a, c, -0.07, 0.62, 0, 0.241, 0.15, 0.181);
    const tip = cyl(a, c, -0.34, 0.539, 0, 0.031, 0.16, 0.42);
    tip.rotation.z = 2.2;
    puff(a, -0.494, 0.418, 0, 0.127);
    for (let i = 0; i < 30; i++)
      ball(
        a,
        milk,
        Math.cos((i * TAU) / 30) * 0.439,
        0.21,
        Math.sin((i * TAU) / 30) * 0.431,
        0.093,
        0.092,
        0.084,
        'snow',
        11
      );
  } else if (q.hat === 4) {
    cyl(a, c, 0, 0.423, 0, 0.311, 0.476, 0.423, 'glass', 38);
    ring(a, c, 0.216, 0.473, 0.029, 'glass');
    ring(a, c, 0.635, 0.301, 0.014, 'glass');
    arc(
      a,
      0x9ab8cd,
      [
        [-0.414, 0.435, 0],
        [-0.385, 0.24, 0.292],
        [0, 0.155, 0.52],
        [0.385, 0.24, 0.292],
        [0.414, 0.435, 0],
      ],
      0.014,
      'gold'
    );
    flake(a, 0, 0.42, 0.406, 0.077);
  }
}
function head(q) {
  const p = group(),
    blink = group();
  ball(p, frost, 0, 0, 0, 0.484, 0.46, 0.463, 'snow', 42);
  for (const s of [-1, 1]) {
    if (q.face === 1 || (q.face === 2 && s === 1))
      arc(
        p,
        coal,
        [
          [s * 0.116, 0.008, 0.454],
          [s * 0.17, 0.051, 0.435],
          [s * 0.226, 0.012, 0.405],
        ],
        0.016
      );
    else {
      const o = group(blink, 0.173 * s, 0, 0.431);
      o.rotation.y = s * 0.35;
      ball(o, coal, 0, 0, 0, 0.048, 0.067, 0.041, 'glass', 20);
      ball(o, milk, -0.011, 0.023, 0.036, 0.012, 0.014, 0.006, 'glow', 9);
    }
    const cheek = ball(p, 0xff99a5, 0.278 * s, -0.104, 0.363, 0.087, 0.045, 0.014, 'soft', 20);
    cheek.rotation.order = 'YXZ';
    cheek.rotation.y = 0.62 * s;
    cheek.rotation.x = 0.24;
  }
  const nose = group(p, 0, -0.061, 0.451);
  nose.rotation.z = -0.12;
  nose.rotation.y = 0.32;
  rod(nose, carrot, [0, 0, 0], [0, 0.023, 0.326], 0.08, 'soft', 0.014);
  ball(nose, carrot, 0, 0, 0.015, 0.083, 0.082, 0.046);
  ball(nose, 0xff971e, 0, 0.023, 0.326, 0.015);
  for (let i = 0; i < 3; i++)
    rod(
      nose,
      0xd35813,
      [-0.047 + i * 0.013, 0.052 - i * 0.008, 0.063 + i * 0.064],
      [-0.01, 0.07 - i * 0.01, 0.063 + i * 0.064],
      0.005
    );
  if (q.face === 1 || q.face === 3) {
    ball(p, coal, 0, -0.207, 0.414, q.face === 1 ? 0.108 : 0.038, 0.064, 0.019).rotation.x = 0.45;
    if (q.face === 1) ball(p, 0xff5264, 0, -0.23, 0.408, 0.069, 0.026, 0.008).rotation.x = 0.46;
  } else
    arc(
      p,
      coal,
      [
        [-0.137, -0.152, 0.427],
        [-0.084, -0.196, 0.419],
        [0.014, -0.21, 0.416],
        [0.109, -0.187, 0.416],
        [0.157, -0.142, 0.42],
      ],
      0.015,
      'glass'
    );
  hat(p, q);
  bake(p);
  bake(blink);
  p.add(blink);
  return { p, blink };
}
function arm(q, s) {
  const p = group(),
    c = yarn[q.color];
  const lift = q.arm === 2 && s === 1;
  const end = [0.448 * s, lift ? 0.386 : 0.151, 0.024];
  rod(p, wood, [0, 0, 0], [s * 0.257, 0.086, 0], 0.035, 'soft', 0.026);
  rod(p, wood, [s * 0.249, 0.083, 0], end, 0.028, 'soft', 0.019);
  if (q.arm === 1) {
    for (const a of [-1, 0, 1])
      rod(p, wood, end, [s * (0.568 + a * 0.064), 0.264 - a * 0.087, 0], 0.021, 'soft', 0.013);
  } else {
    const m = group(p, ...end);
    m.rotation.z = -s * (lift ? 0.43 : 1.04);
    ball(m, c, 0, 0.108, 0, 0.116, 0.143, 0.099, 'soft', 24);
    ball(m, c, -s * 0.098, 0.077, 0.022, 0.058, 0.081, 0.063).rotation.z = 0.39 * s;
    cyl(m, c, 0, -0.008, 0, 0.095, 0.105, 0.07);
    ring(m, milk, 0.013, 0.094, 0.009);
    flake(m, 0, 0.12, 0.099, 0.053);
  }
  return bake(p);
}
function snowman(q, root) {
  const body = group(),
    coat = yarn[q.color];
  ball(body, frost, 0, 0.659, 0, 0.647, 0.607, 0.614, 'snow', 44);
  for (let j = 0; j < 3; j++) {
    const y = 0.899 - j * 0.229;
    ball(body, coal, 0, y, Math.sqrt(1 - ((y - 0.659) / 0.607) ** 2) * 0.61, 0.053, 0.054, 0.04, 'glass', 18);
  }
  const scarf = group(body, 0, 1.148, 0);
  scarf.rotation.z = 0.049;
  ring(scarf, coat, -0.015, 0.415, 0.104);
  ring(scarf, coat, 0.063, 0.409, 0.083);
  for (let j = 0; j < 3; j++) {
    const a = group(scarf);
    a.rotation.y = 0.31 + j * 0.098;
    arc(
      a,
      milk,
      [
        [0, -0.09, 0.472],
        [0, -0.052, 0.512],
        [0, 0.041, 0.506],
        [0, 0.105, 0.483],
      ],
      0.011
    );
  }
  const tail = group(body, -0.278, 0.91, 0.493);
  tail.rotation.order = 'YXZ';
  tail.rotation.y = -0.44;
  tail.rotation.z = -0.2;
  tail.rotation.x = -0.409;
  block(tail, coat, 0, 0, 0, 0.21, 0.56, 0.092, 0.04);
  for (const y of [-0.203, -0.139]) block(tail, milk, 0, y, 0.003, 0.214, 0.031, 0.095, 0.014);
  for (let j = 0; j < 7; j++)
    rod(tail, coat, [j * 0.029 - 0.089, -0.24, 0.006], [j * 0.032 - 0.105, -0.34, 0.035], 0.012);
  flake(tail, 0, 0.029, 0.049, 0.072);
  const lower = group(body, -0.351, 0.984, 0.278);
  lower.rotation.z = -0.78;
  block(lower, coat, 0, 0, 0, 0.172, 0.434, 0.084, 0.028);
  bake(body);
  root.add(body);
  const face = head(q);
  body.add(face.p);
  face.p.position.y = 1.526;
  const hands = [],
    feet = [];
  for (const s of [-1, 1]) {
    const h = arm(q, s);
    h.position.set(0.49 * s, 0.777, 0.022);
    if (q.arm === 3) h.rotation.y = 1.74 * s;
    body.add(h);
    hands.push(h);
    const f = group(root, s * 0.248, 0.108, 0.103);
    ball(f, frost, 0, 0.024, 0, 0.208, 0.132, 0.276, 'snow', 22);
    bake(f);
    feet.push(f);
  }
  body.name = 'body';
  face.p.name = 'head';
  face.blink.name = 'eyes';
  for (const [i, h] of hands.entries()) h.name = 'arm' + i;
  for (const [i, f] of feet.entries()) f.name = 'foot' + i;
}
function animator(p, q) {
  const body = p.getObjectByName('body'),
    face = { p: p.getObjectByName('head'), blink: p.getObjectByName('eyes') };
  const hands = [0, 1].map((i) => p.getObjectByName('arm' + i)),
    feet = [0, 1].map((i) => p.getObjectByName('foot' + i));
  return (t, motion, phase) => {
    const swing = Math.sin(phase);
    body.position.y = motion * 0.063 * Math.abs(swing);
    body.rotation.z = motion * swing * 0.059;
    face.p.rotation.z = 0.045 * Math.sin(t * 1.6) + 0.041;
    face.p.rotation.y = 0.13 * Math.sin(t * 0.85);
    face.blink.scale.y = Math.max(0.08, Math.min(1, Math.abs(((t + 1.5) % 4.4) - 2.2) * 12));
    feet.forEach((f, i) => {
      const step = (i ? 1 : -1) * swing;
      f.position.z = 0.103 + motion * step * 0.17;
      f.position.y = 0.108 + motion * Math.max(0, Math.cos(phase) * (i ? 1 : -1)) * 0.098;
      if (q.arm !== 3)
        hands[i].rotation.z =
          0.082 * Math.sin(t * 1.5 + i) + (q.arm === 2 && i === 1 ? 0.25 * Math.sin(t * 4) : 0);
      hands[i].rotation.x = motion * step * 0.4;
    });
  };
}
function critter(q, p) {
  const c = yarn[q.color],
    rabbit = q.type === 1,
    bird = q.type === 3;
  if (bird) {
    ball(p, coal, 0, 0.26, 0, 0.252, 0.21, 0.293);
    ball(p, c, 0, 0.24, 0.086, 0.237, 0.184, 0.236);
    ball(p, coal, 0, 0.376, 0.143, 0.174, 0.155, 0.191);
    rod(p, carrot, [0, 0.351, 0.291], [0, 0.32, 0.443], 0.059, 'soft', 0.008);
    for (const s of [-1, 1]) {
      ball(p, coal, s * 0.228, 0.24, -0.042, 0.065, 0.152, 0.246).rotation.x = 0.67;
      ball(p, milk, s * 0.121, 0.403, 0.264, 0.021);
      rod(p, wood, [s * 0.09, 0.16, 0.03], [s * 0.09, 0.012, 0.075], 0.012);
      rod(p, wood, [s * 0.09, 0.012, 0.025], [s * 0.09, 0.012, 0.144], 0.012);
    }
    return;
  }
  const col = rabbit ? milk : coal;
  ball(p, col, 0, 0.437, 0, 0.354, 0.386, 0.333, 'soft', 24);
  ball(p, milk, 0, 0.421, 0.122, 0.292, 0.332, 0.246, 'snow', 20);
  ball(p, col, 0, 0.816, 0, 0.367, 0.321, 0.344, 'soft', 26);
  if (rabbit) ball(p, milk, 0, 0.42, -0.34, 0.116);
  for (const d of [-1, 1]) {
    ball(p, rabbit ? milk : carrot, d * 0.167, 0.082, 0.131, 0.163, 0.082, 0.228);
    ball(p, col, d * 0.32, 0.446, 0.016, 0.082, 0.196, 0.112).rotation.z = d * 0.34;
    if (rabbit) {
      const ear = group(p, 0.142 * d, 1.111, 0);
      ear.rotation.z = -d * 0.24;
      ball(ear, milk, 0, 0.079, 0, 0.083, 0.237, 0.081);
      ball(ear, 0xffafad, 0, 0.105, 0.041, 0.048, 0.161, 0.044);
    } else ball(p, milk, 0.118 * d, 0.802, 0.227, 0.157, 0.186, 0.121);
    ball(p, coal, 0.14 * d, 0.84, 0.325, 0.035, 0.044, 0.032, 'glass');
    ball(p, 0xff9aab, d * 0.199, 0.768, 0.277, 0.054, 0.03, 0.021).rotation.y = d * 0.61;
  }
  if (rabbit) {
    ball(p, 0x964041, 0, 0.761, 0.337, 0.043, 0.027, 0.02);
    arc(
      p,
      wood,
      [
        [-0.067, 0.724, 0.33],
        [0, 0.71, 0.328],
        [0.057, 0.726, 0.33],
      ],
      0.01
    );
  } else rod(p, carrot, [0, 0.762, 0.328], [0, 0.732, 0.469], 0.065, 'soft', 0.009);
  ring(p, c, 0.632, 0.299, 0.061);
  block(p, c, -0.206, 0.525, 0.289, 0.098, 0.254, 0.071, 0.022).rotation.z = -0.33;
}
export function pine(p, decorated = false, col = 0xc4242a, distant = false) {
  const h = 3.24;
  cyl(p, wood, 0, 0.45, 0, 0.123, 0.155, 0.91, 'soft', 9);
  for (let i = 0; i < 5; i++) {
    const r = 1.025 - i * 0.167,
      y = 0.96 + i * 0.456,
      height = 1.16 - i * 0.084;
    const cone = cyl(p, i % 2 ? 0x12566b : 0x0d4953, 0, y, 0, 0.02, r, height, 'soft', distant ? 9 : 24);
    const snow = cyl(p, frost, 0, y + 0.105, 0, 0.024, r * 0.964, height * 0.97, 'snow', distant ? 9 : 24);
    cone.rotation.y = snow.rotation.y = i;
    const branches = distant === 'far' ? 0 : distant ? 8 : 12;
    for (let j = 0; j < branches; j++) {
      const a = (j * TAU) / branches + i * 1.72;
      const b = group(p, 0, y - height * 0.36, 0);
      b.rotation.y = a;
      const droop = Math.sin(j * 2.7 + i) * 0.047;
      ball(
        b,
        0x0d525b,
        0,
        droop - 0.103,
        r * 0.791,
        r * (distant ? 0.414 : 0.301),
        0.182 * r,
        0.335 * r,
        'soft',
        distant ? 6 : 9
      ).rotation.x = 0.39;
      ball(
        b,
        frost,
        0,
        droop + 0.016,
        r * 0.74,
        r * (distant ? 0.435 : 0.316),
        0.195 * r,
        0.365 * r,
        'snow',
        distant ? 7 : 11
      ).rotation.x = 0.41;
      if (decorated) {
        const yr = 0.062 * Math.cos(j * 2.1);
        ball(b, j % 3 === 0 ? 0xffb400 : col, 0, yr - 0.143, r * 0.974, 0.068, 0.08, 0.068, 'glass', 9);
        ball(b, 0xffeb9b, r * 0.21, yr - 0.111, r * 0.95, 0.029, 0.029, 0.029, 'glow', 7);
      }
    }
  }
  if (decorated) {
    const outline = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10,
        r = i % 2 ? 0.135 : 0.276;
      outline[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
    }
    outline.closePath();
    part(
      p,
      new T.ExtrudeGeometry(outline, {
        depth: 0.077,
        bevelSize: 0.014,
        bevelThickness: 0.014,
        bevelSegments: 2,
      }),
      0xffb113,
      0,
      h,
      -0.04,
      'gold'
    );
    ball(p, 0xffed7d, 0, h, 0.055, 0.05, 0.05, 0.02, 'glow');
  }
}
function decoration(q, p) {
  const c = yarn[q.color];
  switch (q.type) {
    case 4:
    case 10:
      pine(p, q.type === 4, c);
      break;
    case 5:
      block(p, c, 0, 0.3, 0, 0.717, 0.6, 0.674, 0.031);
      block(p, c, 0, 0.572, 0, 0.765, 0.121, 0.726, 0.02);
      for (const a of [0, Math.PI * 0.5]) {
        const band = group(p);
        band.rotation.y = a;
        block(band, 0xffb11e, 0, 0.327, 0, 0.119, 0.649, 0.737, 0.009, 'gold');
        for (const s of [-1, 1])
          arc(
            band,
            0xffb11e,
            [
              [0, 0.656, 0],
              [0.165 * s, 0.687, 0],
              [0.21 * s, 0.764, 0],
              [0.145 * s, 0.81, 0],
              [0, 0.679, 0],
            ],
            0.035,
            'gold'
          );
      }
      break;
    case 6:
      cyl(p, coal, 0, 1.14, 0, 0.049, 0.078, 2.2, 'glass');
      cyl(p, coal, 0, 0.223, 0, 0.098, 0.159, 0.416, 'glass');
      for (const y of [0.041, 0.42, 1.91]) cyl(p, 0xffb841, 0, y, 0, 0.151, 0.151, 0.053, 'gold');
      cyl(p, coal, 0, 1.983, 0, 0.27, 0.12, 0.13, 'glass', 6);
      cyl(p, 0xffdd85, 0, 2.238, 0, 0.244, 0.191, 0.424, 'glow', 6);
      for (let i = 0; i < 6; i++) {
        const a = group(p);
        a.rotation.y = (i * TAU) / 6;
        rod(a, coal, [0, 2.018, 0.199], [0, 2.472, 0.259], 0.019, 'glass');
      }
      cyl(p, coal, 0, 2.523, 0, 0.032, 0.372, 0.226, 'glass', 6);
      cyl(p, frost, 0, 2.576, 0, 0.012, 0.341, 0.219, 'snow', 6);
      ball(p, coal, 0, 2.69, 0, 0.048);
      break;
    case 7:
      for (const s of [-1, 1]) {
        arc(
          p,
          0xca1628,
          [
            [-0.81, 0.046, 0.362 * s],
            [0.545, 0.046, 0.362 * s],
            [0.835, 0.165, 0.362 * s],
            [0.813, 0.314, 0.362 * s],
            [0.693, 0.315, 0.362 * s],
          ],
          0.04,
          'glass'
        );
        for (const d of [-1, 1])
          rod(p, wood, [d * 0.487, 0.05, 0.36 * s], [d * 0.465, 0.406, 0.36 * s], 0.049);
      }
      for (let i = 0; i < 5; i++) block(p, 0xcc6c35, 0, 0.412, (i - 2) * 0.185, 1.471, 0.088, 0.158, 0.019);
      break;
    case 8:
      for (const a of [
        [0.17, 0.169, 0.16],
        [-0.17, 0.169, 0.16],
        [0, 0.168, -0.14],
        [0, 0.415, 0.037],
      ])
        ball(p, frost, ...a, 0.17, 0.17, 0.17, 'snow', 22);
      break;
    case 9: {
      const curve = new T.CatmullRomCurve3([
        v(-0.19, 0, 0),
        v(-0.19, 1.25, 0),
        v(-0.137, 1.42, 0),
        v(0.028, 1.5, 0),
        v(0.214, 1.442, 0),
        v(0.27, 1.208, 0),
      ]);
      const geo = new T.TubeGeometry(curve, 84, 0.086, 16, false);
      part(p, milk, geo, 0, 0, 0);
      for (let j = 0; j < 12; j++) {
        const a = curve.getPointAt(j / 12),
          b = curve.getPointAt((j + 0.48) / 12);
        rod(p, 0xe71835, a.toArray(), b.toArray(), 0.091, 'glass');
      }
      break;
    }
  }
}
// One immutable set of geometries per outfit, independent joints per character.
const models = new Map();
export function model(q) {
  const key = [q.type, q.color, q.wool, q.hat, q.face, q.arm].join();
  let entry = models.get(key);
  if (!entry) {
    const base = group();
    if (!q.type) snowman(q, base);
    else {
      if (q.type < 4) critter(q, base);
      else decoration(q, base);
      bake(base);
    }
    entry = { base, refs: 0 };
    models.set(key, entry);
  }
  entry.refs++;
  const p = entry.base.clone();
  p.scale.x = q.flip ? -1 : 1;
  let animate;
  if (!q.type) animate = animator(p, q);
  else if (q.type < 3)
    animate = (t, swing, phase) => {
      p.position.y = Math.abs(Math.sin(phase)) * swing * 0.147;
      p.rotation.z = Math.sin(t * 1.81) * 0.018 + Math.sin(phase) * swing * 0.051;
    };
  return {
    p,
    animate,
    release() {
      p.removeFromParent();
      if (--entry.refs === 0) {
        dispose(entry.base);
        models.delete(key);
      }
    },
  };
}
