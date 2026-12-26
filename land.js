import { skyline, grainMap, snowSurface, sparkles, treeline, seeded, blendColor } from './atmosphere.js';
import * as T from './assets/three.js';
import { group, ball, block, pine, bake, dispose, highlights } from './sculpt.js';
const shades = [0xf1f6ff, 0xd5f3ff, 0xacc7e0, 0x82c4dc, 0xffc7dc, 0x87aef1, 0x9be5da];
const palette = (...values) => values.map((x) => new T.Color(x));
const fogColors = palette(0x9eb7f5, 0xb7e1ff, 0x548db1);
const keyColors = palette(0xffddb5, 0xffebc8, 0xb4e3ff);
const edgeColors = palette(0xaec9ff, 0x9ddaff, 0x36ffda);
const ambientColors = palette(0xe3edff, 0xfffffb, 0xa0e8ff);
const snowColors = palette(0xc5ceff, 0xfffbf7, 0xaedff5);
function softSpot() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const b = c.getContext('2d'),
    g = b.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'white');
  g.addColorStop(0.24, 'rgba(255,255,255,.66)');
  g.addColorStop(0.58, 'rgba(255,255,255,.19)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  b.fillStyle = g;
  b.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
export const spot = softSpot();
function cabin(p) {
  const wall = 0x9a4933,
    beam = 0x55233a,
    snow = 0xeff8ff,
    gold = 0xffd26d;
  block(p, wall, 0, 1.53, 0, 4.55, 3.06, 3.6);
  for (let i = 0; i < 12; i++) {
    block(p, i % 2 ? 0x8e452f : 0x9f4f32, 0, i * 0.254 + 0.131, 0, 4.72, 0.247, 3.74, 0.055);
    for (const s of [-1, 1]) block(p, beam, s * 2.15, i * 0.254 + 0.12, 0, 0.224, 0.255, 3.9);
  }
  for (let i = 0; i < 10; i++) block(p, wall, 0, 3.03 + i * 0.223, 0, 4.53 - i * 0.431, 0.23, 3.65);
  for (const d of [-1, 1]) {
    const panel = group(p, d * 1.393, 4.037, 0);
    panel.rotation.z = -d * 0.782;
    block(panel, beam, 0, 0, 0, 4.24, 0.32, 4.67);
    block(panel, snow, 0, 0.25, 0, 4.4, 0.46, 4.76, 0.18, 'snow');
    for (let i = 0; i < 12; i++) {
      const x = -1.87 + i * 0.344;
      ball(panel, snow, x, 0.23, 2.273, 0.354, 0.222 + 0.04 * Math.cos(i), 0.155, 'snow', 10);
      ball(panel, gold, x, -0.147, 2.355, 0.058, 0.058, 0.058, 'glow', 9);
    }
    for (const z of [-1, 1]) {
      const win = group(p, 2.389 * d, 1.69, z * 0.963);
      win.rotation.y = (d * Math.PI) / 2;
      block(win, gold, 0, 0, 0, 0.877, 1.21, 0.026, 0, 'glow');
      for (const x of [-0.47, 0, 0.47]) block(win, beam, x, 0, 0.035, 0.065, 1.36, 0.1);
      for (const y of [-0.63, 0, 0.63]) block(win, beam, 0, y, 0.048, 1.055, 0.066, 0.094);
    }
  }
  for (const [x, y, w, h] of [
    [-1.29, 1.62, 1.05, 1.28],
    [1.29, 1.62, 1.05, 1.28],
    [0, 3.602, 1.027, 1.01],
    [0, 1.217, 0.64, 1.726],
  ]) {
    block(p, beam, x, y, 1.902, w + 0.23, h + 0.23, 0.165);
    block(p, 0xffb548, x, y, 2.001, w, h, 0.064, 0, 'glow');
    block(p, gold, x, y, 2.04, w * 0.862, h * 0.854, 0.03, 0, 'glow');
    block(p, beam, x, y, 2.084, w, 0.065, 0.09);
    block(p, beam, x, y, 2.094, 0.056, h, 0.078);
    block(p, snow, x, y - h / 2 - 0.121, 2.019, w + 0.364, 0.158, 0.381, 0.064, 'snow');
  }
  block(p, beam, 1.245, 4.986, -0.716, 0.592, 2.35, 0.719);
  block(p, snow, 1.245, 6.163, -0.716, 0.773, 0.179, 0.938, 0.075, 'snow');
}
function forest(parent) {
  const p = treeline(parent);
  const house = group(parent, 8.17, -0.21, -10.93);
  house.rotation.y = -0.52;
  house.scale.setScalar(1.09);
  cabin(house);
  bake(house, false);
  const spruce = group(parent);
  for (const [x, z, h] of [
    [-8.8, -6.7, 1.78],
    [-10, -9, 2.21],
    [-7.36, -9.6, 1.24],
    [11, -6.5, 1.5],
    [-10, 9, 1.64],
    [8.6, 10.8, 1.97],
  ]) {
    const b = group(spruce, x, -0.12, z);
    b.scale.setScalar(h * 0.82);
    pine(b, false, 0, true);
    bake(b, false);
  }
  const lights = [];
  function halo(x, y, z, size, color) {
    const mat = new T.SpriteMaterial({
      map: spot,
      color,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const o = new T.Sprite(mat);
    house.add(o);
    o.position.set(x, y, z);
    o.scale.setScalar(size);
    lights.push(o);
  }
  for (const x of [-1.29, 1.29]) halo(x, 1.58, 2.24, 2.6, 0xff8420);
  halo(0, 3.59, 2.22, 2.4, 0xff9421);
  for (let j = 0; j <= 16; j++) halo((j - 8) * 0.349, 5.188 - Math.abs(j - 8) * 0.345, 2.48, 0.53, 0xff9736);
  for (const d of [-1, 1]) for (const z of [-0.963, 0.963]) halo(d * 2.52, 1.66, z, 2.1, 0xffa338);
  const smoke = [];
  for (let i = 0; i < 18; i++) {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: spot,
        color: 0xfff4ea,
        depthWrite: false,
        transparent: true,
      })
    );
    house.add(puff);
    smoke.push(puff);
  }
  return { house, spruce, lights, smoke, trees: p };
}
function rail(parent, length) {
  const p = group(parent);
  const count = Math.ceil(length / 1.82);
  for (let j = 0; j <= count; j++) {
    const x = length * (j / count - 0.5);
    block(p, 0x895044, x, 0.314, 0, 0.123, 0.79, 0.124);
    ball(p, 0xffffff, x, 0.712, 0, 0.107, 0.079, 0.102, 'snow', 8);
  }
  for (const y of [0.179, 0.505]) {
    block(p, 0x945437, 0, y, 0, length, 0.097, 0.083);
    block(p, 0xf5faff, 0, y + 0.061, 0, length, 0.046, 0.122);
  }
  return bake(p, false);
}
function environment() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d'),
    g = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [offset, color] of [
    [0, '#274f99'],
    [0.28, '#5d85bc'],
    [0.44, '#e1c4bb'],
    [0.5, '#132953'],
    [0.65, '#92ade3'],
    [1, '#335ba6'],
  ])
    g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (const x of [45, 133, 235, 278, 413]) {
    ctx.fillStyle = x === 133 ? '#ffd373' : '#ffffff';
    ctx.fillRect(x, 29, 25, 81);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
}
export function landscape(scene, renderer) {
  scene.environment = environment();
  scene.environmentIntensity = 0.38;
  const grain = grainMap();
  const sky = skyline(scene, grain);
  const snow = snowSurface(grain);
  scene.fog = new T.FogExp2(0x9eb7f5, 0.017);
  const hemi = new T.HemisphereLight(0xfffaff, 0xaec3ff, 1.58),
    sun = new T.DirectionalLight(0xffeff2, 2.22),
    rim = new T.DirectionalLight(0x9fd9ff, 2);
  sun.position.set(-6, 11, 6);
  rim.position.set(6, 5, -10);
  scene.add(hemi, sun, rim);
  sun.castShadow = true;
  const shadowSize = UI.touch() ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 44 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 3;
  const grove = group(scene),
    back = forest(grove);
  const floor = new T.Mesh(new T.PlaneGeometry(104, 104, 250, 250).rotateX(-Math.PI / 2), snow.material);
  floor.receiveShadow = true;
  scene.add(floor);
  const pos = floor.geometry.attributes.position,
    tints = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  floor.geometry.setAttribute('color', tints);
  const { stars, pos: sparklePos, u: twinkles } = sparkles(scene);
  const rails = group(scene);
  let state,
    signature,
    lastTime = 0,
    cycleStart = 0,
    cycling = false;
  const weights = new T.Vector3(),
    v = new T.Vector3();
  function lighting(s, time) {
    if (cycling) {
      const phase = (3 + s.bg - (((time - cycleStart) / 60) % 3)) % 3;
      const i = Math.floor(phase),
        t = T.MathUtils.smoothstep(phase - i, 0.1, 0.9);
      weights
        .set(0, 0, 0)
        .setComponent(i, 1 - t)
        .setComponent((i + 1) % 3, t);
    } else weights.set(0, 0, 0).setComponent(s.bg, 1);
    const { x, y, z } = weights;
    blendColor(scene.fog.color, fogColors, weights);
    scene.fog.density = 0.004 + s.fog * 0.00059;
    blendColor(hemi.color, ambientColors, weights);
    hemi.intensity = (1.57 * x + 1.89 * y + 1.38 * z) * (0.63 + s.light * 0.183);
    if (s.tint) sun.color.set([0, 0xffbb88, 0xffe6aa, 0xfcb6ee, 0x95e6ff, 0xbfbaff][s.tint]);
    else blendColor(sun.color, keyColors, weights);
    sun.intensity = (2.12 * x + 2.42 * y + 1.58 * z) * (0.42 + s.light * 0.29);
    blendColor(rim.color, edgeColors, weights);
    rim.intensity = 1 + s.shimmer * 0.022;
    blendColor(snow.u.shade.value, snowColors, weights);
  }
  function apply(s) {
    state = s;
    if (Boolean(s.cycle) !== cycling) {
      cycling = Boolean(s.cycle);
      cycleStart = lastTime;
    }
    lighting(s, lastTime);
    highlights(s.shimmer);
    snow.u.kind.value = s.ground;
    snow.u.wet.value = s.ground === 3 || s.ground === 5 ? 1 : 0;
    floor.material.color.set(shades[s.ground]);
    floor.material.envMapIntensity = 0.26 + snow.u.wet.value * 0.82;
    floor.material.roughness = [0.71, 0.62, 0.9, 0.13, 0.61, 0.28, 0.84][s.ground];
    floor.material.metalness = [0.016, 0.031, 0.01, 0.16, 0.022, 0.12, 0.021][s.ground];
    const k = [s.landX, s.landZ, s.relief, s.depth, s.width].join();
    if (signature === k) return;
    signature = k;
    const rand = seeded(415);
    // Concentrate the vertex grid in the playable area for accurate foot contact.
    function spacing(i) {
      const u = (i - 125) / 125;
      return u * (20 + 32 * u ** 6);
    }
    for (let i = 0; i < pos.count; i++) {
      const x = spacing(i % 251),
        z = spacing(Math.floor(i / 251));
      const d = Math.max(Math.abs(x) - s.width * 0.5, Math.abs(z) - s.depth * 0.5);
      const f = T.MathUtils.smoothstep(d, 0.45, 5);
      const wave =
        0.55 * Math.sin(x * 1.12 + z * 0.44) +
        0.3 * Math.sin(z * 1.6 - x * 0.6) +
        0.15 * Math.sin(z * 2.67 + x * 2.12);
      const bank = Math.exp(-((d - 2.42) ** 2) * 0.53) * (0.44 + 0.26 * wave);
      const outer = 0.38 * Math.sin(x * 0.71 + z * 0.61) + Math.sin(z * 0.81) * 0.24 - 0.24;
      const tint = 0.959 + 0.041 * wave - 0.15 * f + rand() * 0.023;
      tints.setXYZ(i, tint * (1 - f * 0.1), tint, tint + 0.082 * f);
      pos.setXYZ(
        i,
        x,
        Space.ground(s, x, z) * (1 - f) + f * outer + bank * T.MathUtils.smoothstep(d, 0.45, 1.86),
        z
      );
    }
    pos.needsUpdate = tints.needsUpdate = true;
    floor.geometry.computeVertexNormals();
    floor.geometry.computeBoundingSphere();
    for (let i = 0; i < sparklePos.count; i++) {
      const x = (rand() - 0.5) * s.width,
        z = (rand() - 0.5) * s.depth;
      sparklePos.setXYZ(i, x, Space.ground(s, x, z) + 0.011, z);
    }
    sparklePos.needsUpdate = true;
    stars.geometry.computeBoundingSphere();
    while (rails.children.length) dispose(rails.children[0]);
    for (const d of [-1, 1]) {
      const f = rail(rails, s.width + 0.55);
      f.position.z = d * (s.depth * 0.5 + 0.32);
      const b = rail(rails, s.depth + 0.55);
      b.position.x = d * (s.width * 0.5 + 0.32);
      b.rotation.y = Math.PI / 2;
    }
    for (const strip of rails.children) {
      strip.updateMatrix();
      for (const m of strip.children) {
        const att = m.geometry.attributes.position;
        for (let i = 0; i < att.count; i++) {
          const v = new T.Vector3().fromBufferAttribute(att, i).applyMatrix4(strip.matrix);
          att.setY(i, att.getY(i) + Space.ground(s, v.x, v.z));
        }
        att.needsUpdate = true;
        m.geometry.computeBoundingSphere();
      }
    }
    // The highest parts of the perimeter gain exposed stones with a snow cap.
    // These are scenery outside the editable boundary, rebuilt with the terrain.
    if (s.relief > 10 && (s.landX || s.landZ)) {
      const stones = group(rails);
      const points = [
        [1, 0],
        [-1, 0],
        [0, -1],
        [-0.46, 1],
        [1, 0.74],
        [-1, 0.74],
        [1, -0.74],
        [-1, -0.74],
        [-0.66, -1],
        [0.66, 1],
      ];
      for (const [u, w] of points) {
        const x = u * (s.width * 0.5 + 1.11),
          z = w * (s.depth * 0.5 + 1.11);
        const y = Space.ground(s, x, z);
        if (y < s.relief * 0.005) continue;
        for (let i = 0; i < 4; i++) {
          const a = i * 2.39,
            b = x + 0.44 * Math.sin(a),
            c = z + 0.44 * Math.cos(a);
          const r = 0.26 + rand() * 0.32;
          ball(stones, 0x596687, b, y + 0.06, c, r, 0.75 * r, r * 0.83, 'soft', 9);
          ball(stones, 0xf4f8ff, b, y + 0.49 * r + 0.06, c, r * 0.93, r * 0.43, r * 0.79, 'snow', 10);
        }
      }
      if (stones.children.length) bake(stones, false);
    }
    back.house.position.set(s.width * 0.5 + 2.55, -0.17, -s.depth * 0.5 - 9.39);
    grove.scale.set(1, 1, 1);
    back.spruce.scale.set(Math.max(1, s.width / 13), 1, Math.max(1, s.depth / 11));
  }
  function tick(cam, time) {
    lastTime = time;
    const s = state;
    if (cycling) lighting(s, time);
    sky(cam, time, s, weights);
    const eye = cam.position;
    back.house.visible = eye.dot(back.house.position) < back.house.position.lengthSq() * 0.78;
    for (const tree of back.spruce.children) {
      tree.getWorldPosition(v);
      tree.visible = eye.dot(v) < v.lengthSq() * 0.82;
    }
    back.trees.scale.setScalar(Math.max(1, (eye.length() + 5) / 27));
    stars.geometry.setDrawRange(0, Math.floor(s.sparkle * 21));
    twinkles.clock.value = time;
    twinkles.glint.value = s.twinkle ?? 1;
    twinkles.pixel.value = renderer.getPixelRatio();
    for (const b of rails.children)
      b.visible = b.position.lengthSq() === 0 || eye.dot(b.position) < b.position.lengthSq();
    const glow = s.glow * 0.01 * (1 - 0.42 * weights.y);
    const flicker = 0.95 + 0.047 * Math.sin(time * 2.1) + 0.031 * Math.sin(time * 3.71);
    for (let i = 0; i < back.lights.length; i++) {
      const bulb = i >= 3 && i < 20;
      back.lights[i].material.opacity =
        glow * (bulb ? 0.86 + 0.34 * Math.sin(time * 1.96 - i * 0.84) : flicker);
    }
    const hp = back.house.position;
    snow.u.lamp.value.set(hp.x, hp.z, back.house.visible ? glow * flicker : 0);
    for (let i = 0; i < back.smoke.length; i++) {
      const puff = back.smoke[i];
      const a = (i / back.smoke.length + time * 0.204) % 1;
      const drift = (s.wind * 0.047 + 0.37 * Math.sin(time * 0.67 - a * 3) * s.gust * 0.01) * a ** 1.54;
      const r = 0.46 + a * 1.86;
      puff.scale.set(r, r * 1.06, 1);
      puff.position.set(
        1.245 + drift * 0.869 + 0.24 * a * Math.sin(time * 1.1 + a * 8),
        6.29 + a * 3.94,
        -0.716 - drift * 0.497 + 0.139 * Math.sin(time + 0.5 * a) * a
      );
      puff.material.opacity = 0.275 * (1 - a) ** 1.17 * T.MathUtils.smoothstep(a, 0, 0.094);
    }
  }
  return { floor, apply, tick };
}
