import * as T from './assets/three.js';
import { spot } from './land.js';
import { today } from './post.js';

const key = 'snowyard:stars:1';
let memory;
export function night() {
  let prev;
  try {
    prev = JSON.parse(localStorage.getItem(key));
  } catch {}
  const day = today();
  const progress = (v) => (v?.day === day && Number.isInteger(v.mask) ? v.mask & 7 : 0);
  const mask = progress(prev) | progress(memory);
  return { day, mask, won: prev?.won === true || memory?.won === true || mask === 7 };
}

// A folded ten-point outline with separate front and back faces catches light as it turns.
function starMesh() {
  const coords = [],
    colors = [];
  const point = (i) => {
    const a = Math.PI * 0.5 + (i * Math.PI) / 5,
      r = i % 2 ? 0.48 : 1;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  for (let i = 0; i < 10; i++)
    for (const z of [-0.38, 0.38]) {
      coords.push(0, 0, z, ...point(z > 0 ? i : i + 1), ...point(z > 0 ? i + 1 : i));
      colors.push(1, 1, 0.75, 1, i % 2 ? 0.31 : 0.72, 0.02, 1, i % 2 ? 0.64 : 0.97, 0.11);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(coords), 3));
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(colors), 3));
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }));
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: spot,
      color: 0xffe59b,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  );
  halo.scale.setScalar(4.5);
  mesh.add(halo);
  return mesh;
}
function fireworks(world) {
  const count = 630;
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3),
    colors = new T.BufferAttribute(new Float32Array(count * 3), 3);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', colors);
  const dots = new T.Points(
    geo,
    new T.PointsMaterial({
      map: spot,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      size: 0.24,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  );
  world.add(dots);
  dots.frustumCulled = false;
  dots.visible = false;
  const palette = [0xffbf56, 0xff6497, 0x86fcff, 0xffeb89, 0xb193ff].map((c) => new T.Color(c));
  return (elapsed, s) => {
    dots.visible = elapsed >= 0 && elapsed < 14;
    if (!dots.visible) return;
    for (let i = 0; i < count; i++) {
      const group = Math.floor(i / 210),
        n = i % 210;
      const age = elapsed - group * 0.86,
        round = Math.floor(age / 2.58),
        t = age - round * 2.58;
      if (age < 0 || round >= 4) {
        colors.setXYZ(i, 0, 0, 0);
        continue;
      }
      const angle = n * 2.39996 + round,
        lat = 1 - (2 * (n + 0.5)) / 210;
      const dist = (1 - Math.exp(-1.7 * t)) * (1.15 + 0.83 * ((n % 7) / 6));
      const radius = Math.sqrt(1 - lat * lat) * dist;
      const x = (group - 1) * Math.min(s.width * 0.24, 3.8) + Math.sin(round * 3 + group);
      const y = 4.05 + 0.43 * Math.cos(round * 5 + group * 2);
      pos.setXYZ(
        i,
        x + Math.cos(angle) * radius,
        y + lat * dist - 0.39 * t * t,
        -2.6 + Math.sin(angle) * radius
      );
      const color = palette[(round * 3 + group) % palette.length];
      const envelope = Math.max(0, 1 - t / 2.28) * (1.36 + 0.56 * Math.sin(20 * t + n));
      colors.setXYZ(i, color.r * envelope, color.g * envelope, color.b * envelope);
    }
    pos.needsUpdate = colors.needsUpdate = true;
  };
}
export function starlight(world, cam, recall) {
  const mesh = starMesh();
  const stars = [mesh, mesh.clone(), mesh.clone()];
  for (const star of stars) {
    star.visible = false;
    world.add(star);
  }
  const burst = fireworks(world),
    panel = document.querySelector('#hunt');
  const status = panel.querySelector('span'),
    hint = panel.querySelector('[data-hint]');
  let started = -20,
    active = false,
    hunting = false,
    state,
    scene,
    clock = 0;
  function locate(star) {
    const p = star.position.clone().project(cam);
    return { x: ((1 + p.x) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2, z: p.z };
  }
  function stop() {
    started = -20;
    active = hunting = false;
    panel.hidden = true;
    hint.onkeydown = null;
    burst(-1);
    stars.forEach((star) => (star.visible = false));
  }
  function statusLine() {
    const left = stars.filter((star) => star.visible).length;
    status.textContent = left
      ? (UI.touch() ? 'Касайся звёзд · ' : 'Собери звёзды мышью · ') + (3 - left) + ' из 3'
      : 'Все три звезды твои! Салют открыт ✦';
    hint.hidden = !left;
  }
  function start(s, time, find) {
    stop();
    scene = s;
    state = night();
    active = true;
    hunting = find && state.mask !== 7;
    panel.hidden = false;
    const distance = Math.max(12, Math.min(16, 18 / cam.aspect));
    recall([0, 2.1, distance, 0, hunting ? 1.57 : 2.55, 0]);
    if (!hunting) {
      started = time;
      status.textContent = 'Праздничный салют';
      hint.hidden = true;
      return;
    }
    const obstacles = s.items.map((q) => {
      const x = q.x / 100,
        z = q.z / 100;
      const base = Space.ground(s, x, z) + q.lift / 100;
      const bounds = Space.bounds(q);
      return { x, z, base, top: base + bounds.h, rx: bounds.x + 0.38, rz: bounds.z + 0.38 };
    });
    const span = Math.min(3.9, s.width * 0.31, distance * cam.aspect * 0.19);
    stars.forEach((star, i) => {
      const x = (i - 1) * span + Math.sin(state.day * 3.51 + 4 * i) * 0.71;
      const origin = 1.2 + Math.cos(state.day * 2.14 + i * 4) * 1.58;
      const offset = ((state.day * 2 + i) % 3) * 0.65;
      // Try open patches at different depths before floating over a crowded yard.
      let best = Infinity;
      for (const depth of [origin, 2.95, 1.9, 0.8, -0.4, -1.7, -2.8]) {
        const z = depth;
        let y = Math.max(0.56, Space.ground(s, x, z) + 0.71) + offset;
        const column = obstacles
          .filter((o) => Math.abs(o.x - x) < o.rx && Math.abs(o.z - z) < o.rz)
          .sort((a, b) => a.base - b.base);
        for (const o of column) if (y + 0.49 > o.base && y - 0.49 < o.top) y = o.top + 0.5;
        if (y < best) {
          best = y;
          star.position.set(x, y, z);
        }
        if (y < 3.6) break;
      }
      star.userData.height = best;
      star.userData.held = false;
      star.visible = !(state.mask & (1 << i));
    });
    statusLine();
  }
  function tick(time) {
    if (!active) return;
    clock = time;
    burst(time - started, scene);
    stars.forEach((star, i) => {
      if (!star.visible) return;
      if (!star.userData.held) star.position.y = star.userData.height + 0.13 * Math.cos(i + time * 2.6);
      star.quaternion.copy(cam.quaternion);
      star.rotateY(0.65 * Math.sin(i + time * 2));
      star.rotateZ(0.18 * Math.sin(i + time * 1.7));
      star.scale.setScalar(Math.max(0.2, star.position.distanceTo(cam.position) * 0.021));
    });
  }
  function collect(i, time) {
    if (!stars[i]?.visible) return;
    const current = night();
    if (current.day !== state.day) {
      start(scene, time, true);
      return;
    }
    hint.onkeydown = null;
    current.mask |= 1 << i;
    current.won ||= current.mask === 7;
    memory = current;
    let saved = true;
    try {
      localStorage.setItem(key, JSON.stringify(current));
    } catch {
      saved = false;
    }
    stars.forEach((star, n) => (star.visible = !(current.mask & (1 << n))));
    if (current.mask === 7) {
      hunting = false;
      started = time;
      recall([0, 2.1, 13, 0, 2.55, 0]);
    }
    statusLine();
    if (!saved) status.textContent += ' · Только до закрытия страницы';
  }
  function catchAt(e, time) {
    if (!active) return false;
    const i = stars.findIndex((star) => {
      if (!star.visible) return false;
      const p = locate(star);
      return (
        Math.abs(p.z) < 1 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < Math.max(31, innerHeight * 0.044)
      );
    });
    if (i >= 0) collect(i, time);
    return true;
  }
  function hintAt() {
    const i = stars.findIndex((star) => star.visible);
    if (i < 0) return;
    // At close range the bobbing star could leave the fingertip between hint and tap.
    stars[i].userData.held = UI.touch();
    const { x, y, z } = stars[i].position;
    recall([x, y + 0.6, z + 3, x, y, z]);
    cam.updateMatrixWorld();
    status.textContent = UI.touch() ? 'Вот она! Коснись звезды' : 'Вот она! Нажми на звезду или Enter';
    hint.focus();
    hint.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        hint.onkeydown = null;
        collect(i, clock);
      }
    };
  }
  return {
    stop,
    start,
    tick,
    catchAt,
    hintAt,
    get active() {
      return active;
    },
  };
}
