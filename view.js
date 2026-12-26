import { playfield } from './playfield.js';
import { starlight } from './stars.js';
import * as T from './assets/three.js';
import { model } from './sculpt.js';
import { landscape, spot } from './land.js';
const { clamp } = Yard,
  rad = Math.PI / 180;
const point = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

function particles(world) {
  const count = 2400,
    g = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(count * 3), 3);
  g.setAttribute('position', pos);
  for (let i = 0; i < count; i++)
    pos.setXYZ(i, Math.random() * 32 - 16, Math.random() * 13, Math.random() * 26 - 13);
  const mat = new T.PointsMaterial({
    color: 0xffffff,
    map: spot,
    size: 0.151,
    opacity: 0.94,
    depthWrite: false,
    transparent: true,
  });
  const mesh = new T.Points(g, mat);
  mesh.frustumCulled = false;
  world.add(mesh);
  const dust = new T.Points(
    g.clone(),
    new T.PointsMaterial({
      color: 0xf7fbff,
      map: spot,
      size: 0.25,
      opacity: 0.16,
      depthWrite: false,
      transparent: true,
    })
  );
  world.add(dust);
  dust.frustumCulled = false;
  return function (s, dt, t, quality) {
    const wind = s.wind * 0.031 + s.gust * 0.009 * Math.cos(t * 1.72),
      n = Math.floor([0, 1070, 1780, 2400][s.weather] * (quality === 0 ? 0.52 : 1));
    g.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i) + dt * (wind + (s.weather === 3 ? 2.16 : 0) + Math.sin(i + t) * 0.36),
        y = pos.getY(i) - dt * (0.51 + (i % 31) * 0.025);
      pos.setXYZ(i, ((x + 48) % 32) - 16, y < 0 ? 13 : y, pos.getZ(i));
    }
    pos.needsUpdate = true;
    const a = dust.geometry.attributes.position;
    dust.geometry.setDrawRange(0, s.powder * 3);
    for (let j = 0; j < s.powder * 3; j++) {
      const x = ((a.getX(j) + dt * (wind + 0.6) + 48) % 32) - 16,
        z = a.getZ(j);
      a.setXYZ(j, x, Space.ground(s, x, z) + 0.13 + 0.078 * Math.sin(t * 2 + j), z);
    }
    a.needsUpdate = true;
  };
}
function floorDisc(c, r, opacity) {
  const m = new T.Mesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI * 0.5),
    new T.MeshBasicMaterial({
      color: c,
      map: spot,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  m.scale.set(r, 1, r);
  return m;
}
function makeActor(q) {
  const base = new T.Group(),
    { p, animate, release } = model(q);
  base.rotation.order = 'YXZ';
  base.add(p);
  const shadow = floorDisc(0x294377, 1, 0.48);
  const lamp = q.type === 6 || q.type === 4;
  const halo = lamp
    ? new T.Sprite(
        new T.SpriteMaterial({
          map: spot,
          blending: T.AdditiveBlending,
          color: 0xffae33,
          transparent: true,
          opacity: 0.53,
          depthWrite: false,
        })
      )
    : null;
  if (halo) {
    halo.position.set(0, q.type === 6 ? 2.21 : 3.26, 0);
    halo.scale.setScalar(q.type === 6 ? 2.1 : 1.04);
    base.add(halo);
  }
  const pool = lamp ? floorDisc(0xffbe5b, 3.8, 0.29) : null;
  if (pool) pool.material.blending = T.AdditiveBlending;
  return { base, shadow, halo, pool, animate, release, lowest: 0, stamp: null };
}
function anchor(actor, q) {
  const key = [q.sx, q.sy, q.sz, q.pitch, q.roll].join();
  if (key === actor.stamp) return;
  actor.stamp = key;
  const a = actor.base;
  a.scale.set(q.sx * 0.01, q.sy * 0.01, q.sz * 0.01);
  a.rotation.set(q.pitch * rad, q.yaw * rad, q.roll * rad, 'YXZ');
  actor.animate?.(0, 0, 0);
  a.position.set(0, 0, 0);
  a.updateMatrixWorld(true);
  let bottom = Infinity;
  a.traverse((m) => {
    if (!m.isMesh) return;
    const v = m.geometry.attributes.position.array,
      e = m.matrixWorld.elements;
    for (let i = 0; i < v.length; i += 3)
      bottom = Math.min(bottom, v[i] * e[1] + v[i + 1] * e[5] + v[i + 2] * e[9] + e[13]);
  });
  actor.lowest = bottom;
}
function settle(m, s, x, z, y, pad) {
  const d = 0.025,
    ax = (Space.ground(s, x + d, z) - Space.ground(s, x - d, z)) / (2 * d),
    az = (Space.ground(s, x, z + d) - Space.ground(s, x, z - d)) / (2 * d);
  m.position.set(x, y + pad, z);
  m.quaternion.setFromUnitVectors(point(0, 1, 0), point(-ax, 1, -az).normalize());
}
export function createView(canvas, events) {
  const mobile = UI.touch();
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: mobile ? 'default' : 'high-performance',
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const world = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.045, 178);
  const land = landscape(world, renderer),
    snow = particles(world);
  const orbit = new T.OrbitControls(cam, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.15;
  orbit.maxPolarAngle = Math.PI * 0.478;
  orbit.minPolarAngle = 0.001;
  orbit.minDistance = 1.15;
  orbit.maxDistance = 30;
  orbit.screenSpacePanning = false;
  orbit.zoomSpeed = 1.22;
  const economical = mobile && (navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4);
  let quality = Number(localStorageSafe('yard:quality', economical ? 0 : 1)),
    fps = Number(localStorageSafe('yard:fps', mobile ? 30 : 60));
  if (![0, 1, 2].includes(quality)) quality = 1;
  if (![30, 60, 144, 0].includes(fps)) fps = 60;
  if (new URLSearchParams(location.search).has('safe')) {
    quality = 0;
    fps = 30;
  }
  function localStorageSafe(k, def) {
    try {
      return localStorage.getItem(k) ?? def;
    } catch {
      return def;
    }
  }
  let general = false,
    starterView = false;
  const panel = document.querySelector('#editor');
  function frameEditor() {
    const compact = document.documentElement.classList.contains('compact');
    if (!compact || panel.hidden || panel.classList.contains('folded')) {
      if (cam.view?.enabled) cam.clearViewOffset();
      return;
    }
    const rect = panel.getBoundingClientRect();
    const sheet = rect.width > innerWidth * 0.7;
    const dx = sheet ? 0 : (rect.left > innerWidth / 3 ? 1 : -1) * rect.width * 0.42;
    cam.setViewOffset(innerWidth, innerHeight, dx, sheet ? rect.height * 0.43 : 0, innerWidth, innerHeight);
  }
  new ResizeObserver(frameEditor).observe(panel);
  function resize() {
    if (cam.view?.enabled) cam.clearViewOffset();
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    const limit = mobile
      ? Math.sqrt([700000, 1250000, 2400000][quality] / (innerWidth * innerHeight))
      : Infinity;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio * [0.68, 1, 1.3][quality], [0.87, 1.45, 2][quality], limit)
    );
    renderer.setSize(innerWidth, innerHeight, false);
    if (renderer.shadowMap.enabled !== quality > 0) {
      renderer.shadowMap.enabled = quality > 0;
      world.traverse((o) => {
        if (o.material) o.material.needsUpdate = true;
      });
    }
    if (general) reset(starterView);
    frameEditor();
  }
  resize();
  window.addEventListener('resize', () => {
    cancelGesture();
    resize();
  });
  const ray = new T.Raycaster(),
    actors = [],
    cursor = new T.Vector2();
  const outline = new T.Mesh(
    new T.RingGeometry(0.947, 1, 72).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffbf32, depthWrite: false, transparent: true, opacity: 0.97 })
  );
  outline.visible = false;
  world.add(outline);
  const proxy = new T.Object3D();
  proxy.rotation.order = 'YXZ';
  world.add(proxy);
  const gizmo = new T.TransformControls(cam, canvas);
  gizmo.setSize(0.79);
  world.add(gizmo.getHelper());
  gizmo.setRotationSnap(rad);
  gizmo.setScaleSnap(0.01);
  gizmo.setTranslationSnap(0.01);
  let s,
    motion,
    index = -1,
    mode = 'direct',
    tool = 'pick',
    hover = -1,
    down = null,
    dragged = false,
    watch = false,
    cinema = 0,
    focus = -1,
    focusClock = 0;
  let time = 0,
    last = 0,
    paused = false,
    boxOrigin,
    paintRadius = 0.62,
    thrown;
  const trackGeo = new T.CircleGeometry(0.071, 10).rotateX(-Math.PI / 2);
  const footprints = new T.InstancedMesh(
    trackGeo,
    new T.MeshBasicMaterial({ color: 0x5075ad, transparent: true, opacity: 0.27, depthWrite: false }),
    180
  );
  let footprint = 0;
  footprints.frustumCulled = false;
  world.add(footprints);
  footprints.count = 0;
  const brush = new T.Mesh(
    new T.RingGeometry(0.971, 1, 60).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x2974ec, depthTest: false, transparent: true })
  );
  brush.renderOrder = 10;
  brush.visible = false;
  world.add(brush);
  const under = (t) => Space.ground(s, t.x, t.z);

  const toys = playfield(world),
    marks = [];
  let bait = false,
    snapping = false,
    mouse = null,
    frames = 0,
    stampTime = 0;
  const stars = starlight(world, cam, recall);
  function clearGame() {
    stars.stop();
    bait = false;
    toys.clear();
    motion?.react?.('clear', 0, 0);
    thrown = null;
    missile.visible = false;
  }
  function drawMarks() {
    footprints.visible = !!s.trails;
    if (!s.trails) return;
    let count = 0;
    for (const mark of marks) {
      // Snow already deposited stays in the print when the weather clears.
      mark.cover += (time - mark.last) / [54, 28, 14, 5][s.weather];
      mark.last = time;
      const u = mark.cover;
      if (u >= 1) continue;
      const k = Math.sqrt(1 - u);
      mark.t.scale.set(mark.x * k, 1, mark.z * k);
      mark.t.updateMatrix();
      footprints.setMatrixAt(count++, mark.t.matrix);
    }
    footprints.count = count;
    footprints.instanceMatrix.needsUpdate = true;
  }
  function remember() {
    return [...cam.position.toArray(), ...orbit.target.toArray()].map((v) => Math.round(v * 10000) / 10000);
  }
  function recall(values) {
    general = false;
    cameraMode(0);
    orbit.enableDamping = false;
    orbit.update();
    orbit.enableDamping = true;
    cam.position.fromArray(values);
    orbit.target.fromArray(values, 3);
    orbit.maxDistance = Math.max(orbit.maxDistance, cam.position.distanceTo(orbit.target));
    orbit.update();
  }
  function overhead(on) {
    snapping = on;
    toys.arrange(s, on && !watch);
    if (on) {
      const distance =
        (Math.max(s.depth * 1.12, (s.width * 1.12) / cam.aspect) * 0.5) / Math.tan(cam.fov * rad * 0.5);
      orbit.maxDistance = Math.max(orbit.maxDistance, distance + 2);
      recall([0, distance + 0.35, 0.01, 0, 0.35, 0]);
    }
  }
  function attention(i, pose) {
    if (!mouse || down || !Space.isResident(s.items[i].type)) return 0;
    const pt = screen(i),
      dx = mouse.x - pt.x,
      dy = mouse.y - pt.y;
    const near = clamp(1 - Math.hypot(dx, dy) / 295, 0, 1);
    const angle = Math.atan2(cam.position.x - pose.x * 0.01, cam.position.z - pose.z * 0.01) - pose.yaw * rad;
    if (Math.cos(angle) < -0.25) return 0;
    return near * clamp(Math.sin(angle) * 1.1 + dx / 85, -1, 1);
  }
  canvas.addEventListener('pointerleave', () => {
    mouse = null;
    brush.visible = false;
  });
  canvas.addEventListener('pointermove', (ev) => {
    mouse = { x: ev.clientX, y: ev.clientY };
  });

  function reset(starter = false) {
    general = true;
    starterView = starter;
    // Leave room on either side for the snowman to walk between the touch controls.
    const overview = Math.max(s.depth * 0.35 + 8.8, (s.width * 0.91 * 1.72) / Math.min(2.1, cam.aspect));
    const dist = starter && mobile && cam.aspect < 1 ? Math.max(17, 9.2 / cam.aspect) : overview;
    orbit.target.set(0, 1.3, 0);
    cam.position.set(0, 1.3 + dist * 0.105, dist);
    orbit.maxDistance = Math.max(24, overview * 1.76);
    orbit.minDistance = 1.01;
    orbit.update();
    focus = -1;
  }
  function removeSupport(a) {
    if (!a.support) return;
    a.support.removeFromParent();
    a.support.geometry.dispose();
    a.support.material.dispose();
    a.support = null;
  }
  function prepareSupport(a, i, q) {
    const kind = Space.support(s, i);
    if (kind !== a.kind) {
      removeSupport(a);
      a.kind = kind;
      if (kind === 'cord' || kind === 'drift') {
        const g =
          kind === 'cord'
            ? new T.CylinderGeometry(0.008, 0.008, 1, 7)
            : new T.CylinderGeometry(0.87, 1.3, 1, 26);
        const m = new T.MeshStandardMaterial({
          color: kind === 'cord' ? 0xe59928 : 0xd9eaff,
          roughness: 0.72,
        });
        a.support = new T.Mesh(g, m);
        a.support.receiveShadow = true;
        world.add(a.support);
      }
    }
    if (a.support) {
      const x = q.x / 100,
        z = q.z / 100,
        y = Space.ground(s, x, z) + q.lift / 100;
      if (kind === 'cord') {
        const length = s.height - y;
        a.support.position.set(x, y + length * 0.5, z);
        a.support.scale.y = length;
      } else {
        const r = Space.radius(q) + 0.09;
        a.support.position.set(x, y - q.lift / 200 - 0.085, z);
        a.support.scale.set(r, q.lift / 100 + 0.17, r);
      }
    }
  }
  function clean(a) {
    removeSupport(a);
    a.release();
    a.base.removeFromParent();
    for (const obj of [a.shadow, a.pool, a.halo])
      if (obj) {
        obj.removeFromParent();
        obj.material.dispose();
        if (!obj.isSprite) obj.geometry.dispose();
      }
  }
  let footprintTerrain;
  function update(data, resetCam = false) {
    const snapshot =
      !resetCam && motion && s === data
        ? actors.map((a, i) => {
            const q = data.items[i];
            if (!q || a.home !== [q.x, q.z, q.type, q.walk, q.yaw].join()) return null;
            return motion.poses[i];
          })
        : [];
    s = data;
    land.apply(s);
    while (actors.length > s.items.length) clean(actors.pop());
    s.items.forEach((q, i) => {
      const identity = [q.type, q.color, q.wool, q.hat, q.face, q.arm, q.flip, q.extra].join();
      if (actors[i]?.id !== identity) {
        if (actors[i]) clean(actors[i]);
        const a = makeActor(q);
        actors[i] = a;
        a.id = identity;
        a.base.userData.actor = i;
        world.add(a.base, a.shadow);
        if (a.pool) world.add(a.pool);
      }
      anchor(actors[i], q);
      actors[i].home = [q.x, q.z, q.type, q.walk, q.yaw].join();
      prepareSupport(actors[i], i, q);
    });
    motion = Space.walkers(s, snapshot);
    const terrain = [s.width, s.depth, s.landX, s.landZ, s.relief, s.trails, s.ground].join();
    if (resetCam || !snapshot.length || terrain !== footprintTerrain) {
      footprintTerrain = terrain;
      footprint = 0;
      marks.length = 0;
      footprints.count = 0;
    }
    if (resetCam) {
      clearGame();
    }
    toys.arrange(s, snapping && !watch);
    if (resetCam) reset();
    pose(0);
    if (index >= s.items.length) select(-1);
    if (!gizmo.dragging) syncGizmo();
  }
  function pose(dt) {
    motion.tick(dt, index);
    footprints.visible = !!s.trails;
    actors.forEach((a, i) => {
      const q = s.items[i],
        p = motion.poses[i],
        x = p.x * 0.01,
        z = p.z * 0.01;
      const floor = Space.ground(s, x, z),
        bottom = floor + p.lift * 0.01;
      a.base.position.set(x, bottom - a.lowest - 0.006, z);
      a.base.rotation.y = p.yaw * rad;
      const gaze = attention(i, p);
      p.look = paused ? gaze : T.MathUtils.lerp(p.look || 0, gaze, 1 - Math.exp(-dt * 12));
      p.toss = thrown?.source === i ? clamp((time - thrown.start) / 0.53, 0, 1) : 0;
      a.animate?.(
        time + i * 5.7,
        p.walking,
        p.phase,
        p,
        clamp((s.wind + s.gust * Math.sin(time * 1.72) * 0.32) / 100, -1, 1)
      );
      const r = Space.radius(q);
      a.shadow.scale.set(r * 3.25, 1, r * 2.15);
      a.shadow.material.opacity = 0.54 / (1 + p.lift * 0.026);
      settle(a.shadow, s, x, z, floor, 0.009);
      if (a.halo) {
        a.halo.material.opacity = s.glow * 0.01;
        a.pool.material.opacity = s.glow * 0.005;
        settle(a.pool, s, x, z, floor, 0.012);
      }
      if (index === i) {
        outline.scale.setScalar(Math.max(r * 1.34, 0.32));
        outline.visible = true;
        settle(outline, s, x, z, floor, 0.019);
      }
      const step = Math.floor(p.phase / Math.PI);
      if (s.trails && p.walking > 0.28 && a.step !== step) {
        const t = new T.Object3D(),
          delta = (step % 2 ? 1 : -1) * q.sx * 0.0019;
        t.position.set(x + Math.cos(p.yaw * rad) * delta, 0, z - Math.sin(p.yaw * rad) * delta);
        settle(t, s, t.position.x, t.position.z, under(t.position), 0.009);
        t.rotateY(p.yaw * rad);
        t.scale.set(q.sx * 0.01, 1, q.sz * 0.021);
        t.updateMatrix();
        marks[footprint++ % 180] = { t, last: time, cover: 0, x: t.scale.x, z: t.scale.z };
      }
      a.step = step;
    });
    drawMarks();
  }
  function syncGizmo() {
    if (index < 0 || mode === 'direct' || watch || UI.touch()) {
      gizmo.detach();
      return;
    }
    const a = actors[index].base,
      q = s.items[index];
    proxy.position.copy(a.position);
    proxy.position.y += Space.bounds(q).h * 0.42;
    proxy.scale.copy(a.scale);
    proxy.rotation.copy(a.rotation);
    gizmo.setMode(mode);
    gizmo.setSpace(mode === 'scale' ? 'local' : 'world');
    gizmo.showY = mode !== 'translate' || !Space.onFoot(q.type);
    gizmo.attach(proxy);
  }
  function select(i, action = 'direct') {
    if (i !== index && s?.items[index]?.type === 3 && motion.poses[index])
      motion.poses[index].wait = 0;
    index = i;
    mode = action;
    outline.visible = i >= 0;
    syncGizmo();
  }
  gizmo.addEventListener('dragging-changed', (ev) => {
    orbit.enabled = !ev.value;
  });
  gizmo.addEventListener('mouseDown', () => {
    if (index < 0) return;
    boxOrigin = { at: proxy.position.clone(), q: { ...s.items[index] } };
    events.begin();
  });
  gizmo.addEventListener('objectChange', () => {
    if (!boxOrigin || index < 0) return;
    const p = proxy.position,
      rot = proxy.rotation,
      scale = proxy.scale,
      { q, at } = boxOrigin;
    const changes =
      mode === 'translate'
        ? { x: q.x + (p.x - at.x) * 100, z: q.z + (p.z - at.z) * 100, lift: q.lift + (p.y - at.y) * 100 }
        : mode === 'rotate'
          ? { yaw: rot.y / rad, pitch: rot.x / rad, roll: rot.z / rad }
          : { sx: scale.x * 100, sy: scale.y * 100, sz: scale.z * 100 };
    events.modify(index, changes, false);
  });
  gizmo.addEventListener('mouseUp', () => {
    boxOrigin = null;
    events.commit();
    requestAnimationFrame(syncGizmo);
  });
  function pick(e) {
    cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(cursor, cam);
    const floor = ray.intersectObject(land.floor, false)[0]?.point;
    const hits = ray.intersectObjects(
      actors.map((a) => a.base),
      true
    );
    const hit = hits.find((h) => h.object.isMesh);
    let a = hit?.object;
    while (a && a.userData.actor === undefined) a = a.parent;
    return { id: a?.userData.actor ?? -1, floor, hit: hit?.point };
  }
  const rootPos = (i) => actors[i].base.position.clone();
  function center(i) {
    const p = rootPos(i);
    p.y += Space.bounds(s.items[i]).h * 0.5;
    return p;
  }
  // Prefer a nearby angle with a clear view of the face and scarf.
  function portrait(i) {
    const target = center(i),
      h = Space.bounds(s.items[i]).h;
    const dist = Math.max(1.76, h * 2.27);
    const yaw = motion.poses[i].yaw * rad;
    let best,
      score = Infinity;
    for (const dy of [0.18, 0.47, 0.86]) {
      for (const da of [0, 0.45, -0.45, 0.84, -0.84, 1.26, -1.26, 1.8, -1.8]) {
        const theta = yaw + da;
        const dir = point(Math.sin(theta), dy, Math.cos(theta)).normalize();
        let cost = Math.abs(da) * 0.67 + dy;
        if (cost >= score) continue;
        for (let j = 0; j < actors.length; j++) {
          if (i === j) continue;
          const relative = center(j).sub(target);
          const along = relative.dot(dir);
          if (along < 0.05 || along > dist + 0.35) continue;
          const o = s.items[j],
            r = Space.radius(o) * (o.type === 0 ? 1.54 : 1) + h * 0.18;
          relative.addScaledVector(dir, -along);
          const across = Math.hypot(relative.x, relative.z);
          if (across < r && Math.abs(relative.y) < Space.bounds(o).h * 0.51 + h * 0.23)
            cost += 2 + 3 * (1 - across / r);
        }
        if (cost < score) {
          score = cost;
          best = dir;
        }
      }
    }
    return best;
  }
  let nextPortrait = 0,
    portraitDir;
  function followPortrait(i) {
    if (!portraitDir || time >= nextPortrait) {
      portraitDir = portrait(i);
      nextPortrait = time + 0.55;
    }
    return portraitDir;
  }
  function focusOn(i) {
    general = false;
    if (!actors[i]) return;
    const d = portrait(i);
    orbit.target.copy(center(i));
    cam.position.copy(orbit.target).addScaledVector(d, Math.max(1.76, Space.bounds(s.items[i]).h * 2.27));
    orbit.update();
  }
  function screen(i) {
    const p = center(i).project(cam);
    return { x: ((1 + p.x) * innerWidth) / 2, y: ((1 - p.y) * innerHeight) / 2 };
  }
  function stamp(e, h) {
    if (!h.floor) return;
    if (down.prev && down.prev.distanceTo(h.floor) < paintRadius * 0.66) return;
    down.prev = h.floor.clone();
    const onTop = e.shiftKey || (e.pointerType !== 'mouse' && tool === 'place');
    events.paint(tool, h.floor, h.id, paintRadius, onTop ? h.hit : null);
  }
  // OrbitControls and TransformControls both listen on this canvas. A touch
  // sequence has exactly one owner until the last pointer leaves.
  const fingers = new Map();
  let multi = false;
  function cameraGesture(dx, dy, ratio) {
    general = false;
    if (cinema) cameraMode(0);
    const offset = cam.position.clone().sub(orbit.target);
    if (ratio === undefined) {
      const yaw = Math.atan2(offset.x, offset.z) - (dx * 5) / innerHeight;
      const polar = clamp(
        Math.acos(offset.y / offset.length()) - (dy * 5) / innerHeight,
        orbit.minPolarAngle,
        orbit.maxPolarAngle
      );
      offset.setFromSphericalCoords(offset.length(), polar, yaw);
    } else {
      const step = (2 * offset.length() * Math.tan((cam.fov * rad) / 2)) / innerHeight;
      const right = point(offset.z, 0, -offset.x).normalize();
      const forward = point(right.z, 0, -right.x);
      orbit.target.addScaledVector(right, -dx * step).addScaledVector(forward, dy * step);
      offset.multiplyScalar(ratio);
      if (Math.abs(1 - ratio) > 0.003) events.zoom();
    }
    cam.position.copy(orbit.target).add(offset);
    orbit.update();
  }
  function abortEdit() {
    if (down && !watch && (tool !== 'pick' || (down.start && dragged))) events.rollback();
    down = null;
    dragged = false;
    orbit.enabled = true;
  }
  function touchEvent(e) {
    if (e.pointerType === 'mouse') return;
    e.stopImmediatePropagation();
    const id = e.pointerId,
      prev = fingers.get(id);
    const point = { x: e.clientX, y: e.clientY };
    if (e.type === 'pointerdown') {
      if (gizmo.dragging || (down && !fingers.size)) return;
      canvas.setPointerCapture(id);
      fingers.set(id, point);
      if (fingers.size > 1) {
        multi = true;
        abortEdit();
        return;
      }
      const hit = pick(e);
      down = { ...hit, ...point, pointerId: id, alt: mode === 'rotate' && hit.id === index };
      if (!watch && tool === 'pick' && hit.id >= 0) down.start = { ...s.items[hit.id] };
      dragged = false;
      mouse = null;
      brush.visible = false;
      return;
    }
    if (!prev) return;
    if (e.type === 'pointermove') {
      fingers.set(id, point);
      const dx = point.x - prev.x,
        dy = point.y - prev.y;
      if (multi) {
        if (fingers.size === 2) {
          const other = [...fingers.values()].find((p) => p !== point);
          const distance = (p) => Math.max(12, Math.hypot(p.x - other.x, p.y - other.y));
          cameraGesture(dx / 2, dy / 2, distance(prev) / distance(point));
        }
      } else if (down) {
        if (!dragged && Math.hypot(point.x - down.x, point.y - down.y) < 7) return;
        if (watch || (!down.start && tool === 'pick')) {
          dragged = true;
          cameraGesture(dx, dy);
        } else {
          if (!dragged && tool !== 'pick') events.begin();
          move(e);
        }
      }
      return;
    }
    fingers.delete(id);
    if (e.type !== 'pointerup') abortEdit();
    else if (!multi && down) {
      if (!dragged && !watch && tool !== 'pick') {
        events.begin();
        stamp(e, down);
      }
      if (dragged && !down.start && tool === 'pick') events.orbit();
      release(e);
    }
    if (!fingers.size) multi = false;
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, touchEvent, true);
  // A second finger can land on a panel, or the first may be scrolling it.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse') return;
      if (e.target !== canvas && fingers.size) {
        multi = true;
        abortEdit();
        e.preventDefault();
        e.stopPropagation();
      } else if (e.target === canvas && !e.isPrimary && !fingers.size) {
        e.stopPropagation();
      }
    },
    true
  );
  window.addEventListener('blur', cancelGesture);
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (fingers.size || e.button !== 0 || gizmo.axis !== null || gizmo.dragging) return;
      const h = pick(e);
      down = { ...h, x: e.clientX, y: e.clientY, alt: e.altKey, pointerId: e.pointerId };
      dragged = false;
      if (!watch && (tool !== 'pick' || h.id >= 0)) {
        orbit.enabled = false;
        canvas.setPointerCapture(e.pointerId);
        if (tool !== 'pick') {
          events.begin();
          stamp(e, h);
        } else down.start = { ...s.items[h.id] };
      }
    },
    true
  );
  canvas.addEventListener('pointermove', move);
  function move(e) {
    if (gizmo.dragging || (down && down.pointerId !== e.pointerId)) return;
    if (!down) {
      const h = pick(e);
      hover = h.id;
      brush.material.color.set(tool === 'erase' ? 0xe42f51 : 0x2974ec);
      canvas.style.cursor = hover >= 0 ? 'pointer' : tool === 'pick' ? 'grab' : 'crosshair';
      brush.visible = tool !== 'pick' && !!h.floor;
      if (brush.visible) {
        brush.scale.setScalar(paintRadius);
        brush.position.copy(h.floor);
        brush.position.y += 0.016;
      }
      return;
    }
    if (!dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return;
    if (!dragged && !watch && down.start) {
      if (e.pointerType === 'mouse') events.choose(down.id, true);
      events.begin();
    }
    dragged = true;
    if (watch) {
      if (cinema) cameraMode(0);
      return;
    }
    const h = pick(e);
    if (tool !== 'pick') stamp(e, h);
    else if (down.start) {
      const q = down.start;
      const diff = down.floor && h.floor ? h.floor.clone().sub(down.floor) : null;
      if (!down.alt && !diff) {
        if (e.pointerType === 'mouse') return;
        // A finger can grab the hat above the horizon, outside the finite ground mesh.
        const right = point().setFromMatrixColumn(cam.matrixWorld, 0);
        const step = (cam.position.distanceTo(center(down.id)) * 0.65) / innerHeight;
        const delta = right
          .clone()
          .multiplyScalar(e.clientX - down.x)
          .addScaledVector(point(-right.z, 0, right.x), e.clientY - down.y)
          .multiplyScalar(step);
        events.modify(down.id, { x: q.x + delta.x * 100, z: q.z + delta.z * 100 }, false);
        return;
      }
      events.modify(
        down.id,
        down.alt
          ? { yaw: q.yaw + (e.clientX - down.x) * 0.77 }
          : { x: q.x + diff.x * 100, z: q.z + diff.z * 100 },
        false
      );
    }
  }
  function cancelGesture() {
    if (fingers.size) {
      abortEdit();
      for (const id of fingers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      fingers.clear();
      multi = false;
    }
    const pointer = down?.pointerId;
    down = null;
    boxOrigin = null;
    dragged = false;
    gizmo.dragging = false;
    gizmo.axis = null;
    orbit.enabled = true;
    if (pointer != null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
  }
  function release(e) {
    if (!down || down.pointerId !== e.pointerId) return;
    const h = down;
    down = null;
    orbit.enabled = true;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (!watch && (tool !== 'pick' || (h.start && dragged))) {
      events.commit();
      if (h.start && dragged) {
        if (e.pointerType !== 'mouse') events.choose(h.id, true);
        events.inspect();
      }
    } else if (!dragged && e.type === 'pointerup') {
      if (watch) {
        if (stars.catchAt(e, time)) return;
        if (bait && h.floor) {
          motion.react('treat', h.floor.x * 100, h.floor.z * 100);
          toys.entice(h.floor, time);
          events.carrot();
          bait = false;
          events.bait(false);
        } else if (!bait && h.id >= 0) throwBall(h.id);
      } else events.choose(h.id, false);
    }
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('dblclick', (e) => {
    const h = pick(e);
    if (h.id >= 0 && !watch && tool === 'pick') focusOn(h.id);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  orbit.addEventListener('start', () => {
    general = false;
    if (cinema && !down) cameraMode(0);
  });
  let passage = null;
  function changeHero(id) {
    const from = orbit.target.clone();
    const distance = id < 0 ? 0 : from.distanceTo(center(id));
    passage =
      distance > 2.25 && focus >= 0
        ? { from, elapsed: 0, distance, range: cam.position.distanceTo(from) }
        : null;
    focus = id;
    nextPortrait = 0;
  }
  function cameraMode(v, hero = -1) {
    if (v) general = false;
    cinema = v === 3 && !actors[hero] ? 0 : v;
    changeHero(cinema === 3 ? hero : -1);
    focusClock = 0;
    events.camera(cinema);
  }
  const missile = new T.Mesh(
    new T.SphereGeometry(0.094, 16, 12),
    new T.MeshStandardMaterial({ color: 0xfaffff })
  );
  missile.visible = false;
  missile.castShadow = true;
  world.add(missile);

  function throwBall(i) {
    if (s.items[i]?.type !== 0 || thrown) return;
    const ids = s.items.map((q, j) => (q.type === 0 && j !== i ? j : -1)).filter((j) => j >= 0);
    const target = ids[Math.floor(Math.random() * ids.length)] ?? i;
    thrown = { start: time, source: i, i: target };
  }
  function play() {
    if (thrown && actors[thrown.source] && actors[thrown.i]) {
      const { source, i, start } = thrown;
      const t = clamp((time - start - 0.26) / 0.83, 0, 1);
      if (!thrown.from || t === 0) {
        const arm = actors[source].base.getObjectByName('arm1');
        const high = s.items[source].arm === 2;
        thrown.from = arm ? arm.localToWorld(point(0.535, high ? 0.52 : 0.255, 0.12)) : center(source);
      }
      missile.visible = true;
      missile.position.lerpVectors(thrown.from, center(i), t);
      missile.position.y += 6.7 * t * (1 - t);
      if (t >= 1) {
        toys.burst(missile.position, time);
        motion.react('scare', missile.position.x * 100, missile.position.z * 100);
        thrown = null;
        missile.visible = false;
      }
    }
    toys.step(time);
    stars.tick(time);
  }

  function track(i, dt) {
    const dest = center(i);
    const dir = followPortrait(i);
    const offset = cam.position.clone().sub(orbit.target);
    const angle = Math.atan2(offset.x, offset.z);
    const diff = Math.atan2(dir.x, dir.z) - angle;
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
    const ease = 1 - Math.exp(-dt * 3);
    const theta = angle + clamp(turn * ease, -1.7 * dt, 1.7 * dt);
    const q = s.items[i], height = Space.bounds(q).h;
    const bird = q.type === 3 && q.walk;
    const close = Math.max(2.61, height * 2.31, bird ? 2.65 * (q.sx / 100) / Math.min(cam.aspect, 1) : 0);
    let range = T.MathUtils.lerp(offset.length(), close, ease);
    if (passage) {
      // Ease out before traversing a long gap, so at least one subject remains in frame.
      const k = Math.min(1, (passage.elapsed += dt) / 1.52);
      const pan = T.MathUtils.smoothstep(k, 0.16, 0.84);
      const wide = Math.max(
        close,
        passage.range,
        (passage.distance * 0.67 + height * 0.48) / Math.tan(cam.fov * rad * 0.5) / Math.min(cam.aspect, 1.42)
      );
      const pull = k < 0.5 ? T.MathUtils.smoothstep(k, 0, 0.46) : 1 - T.MathUtils.smoothstep(k, 0.54, 1);
      range = T.MathUtils.lerp(T.MathUtils.lerp(passage.range, close, pan), wide, pull);
      orbit.maxDistance = Math.max(orbit.maxDistance, range);
      orbit.target.lerpVectors(passage.from, dest, pan);
      if (k === 1) passage = null;
    } else orbit.target.lerp(dest, bird ? 1 - Math.exp(-dt * 10) : ease);
    const y = T.MathUtils.lerp(offset.normalize().y, dir.y, ease);
    const plane = Math.sqrt(Math.max(0, 1 - y * y));
    cam.position
      .set(Math.sin(theta) * plane, y, Math.cos(theta) * plane)
      .multiplyScalar(range)
      .add(orbit.target);
  }
  function animate(now) {
    if (!s || document.hidden) return;
    const delta = now - last;
    if (delta < 1000 / (fps || 500) - 1) return;
    last = now;
    const dt = Math.min(0.09, delta * 0.001),
      step = paused ? 0 : dt;
    time += step;
    pose(step);
    orbit.autoRotate = cinema === 1 && !paused;
    orbit.autoRotateSpeed = 0.66;
    if (cinema === 2 || cinema === 3) {
      focusClock -= step;
      if (cinema === 2 && (focusClock < 0 || focus < 0)) {
        const ids = actors.map((a, i) => (Space.isResident(s.items[i].type) ? i : -1)).filter((i) => i >= 0);
        if (!ids.length) cameraMode(1);
        else changeHero(ids[(ids.indexOf(focus) + 1) % ids.length]);
        focusClock = 9;
      }
      if (focus >= 0 && actors[focus]) track(focus, dt);
    }
    orbit.target.x = clamp(orbit.target.x, -s.width * 0.5, s.width * 0.5);
    orbit.target.z = clamp(orbit.target.z, -s.depth * 0.5, s.depth * 0.5);
    orbit.target.y = clamp(orbit.target.y, 0.18, s.height);
    orbit.update(dt);
    cam.position.y = Math.max(cam.position.y, under(cam.position) + 0.29);
    play();
    land.tick(cam, time);
    snow(s, step, time, quality);
    renderer.render(world, cam);
    if (!stampTime) stampTime = now;
    frames++;
    if (now - stampTime >= 650) {
      events.stats(Math.round((1000 * frames) / (now - stampTime)), renderer.info.render.triangles);
      frames = 0;
      stampTime = now;
    }
  }
  renderer.setAnimationLoop(animate);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    frames = stampTime = 0;
    renderer.setAnimationLoop(document.hidden ? null : animate);
  });
  function shot(type = 'image/png', size = 0) {
    const old = [outline.visible, gizmo.getHelper().visible, brush.visible, toys.grid.visible];
    outline.visible = gizmo.getHelper().visible = brush.visible = toys.grid.visible = false;
    frameEditor();
    renderer.render(world, cam);
    const output = document.createElement('canvas');
    output.width = size || canvas.width;
    output.height = Math.round((output.width * canvas.height) / canvas.width);
    output.getContext('2d').drawImage(canvas, 0, 0, output.width, output.height);
    [outline.visible, gizmo.getHelper().visible, brush.visible, toys.grid.visible] = old;
    return output.toDataURL(type, 0.93);
  }
  return {
    update,
    cancelGesture,
    select,
    screen,
    focusOn,
    reset,
    shot,
    cameraMode,
    hunt(find) {
      cameraMode(0);
      stars.start(s, time, find);
    },
    hint() {
      stars.hintAt(time);
    },
    remember,
    recall,
    overhead,
    trait(i) {
      return motion.poses[i]?.trait || '';
    },
    bait() {
      bait = !bait;
      events.bait(bait);
      return bait;
    },
    watch(on) {
      clearGame();
      events.bait(false);
      toys.grid.visible = snapping && !on;
      watch = on;
      select(-1);
      cameraMode(0);
      brush.visible = false;
      tool = 'pick';
    },
    paint(t, r = 0.62) {
      tool = t;
      paintRadius = r;
      brush.visible = false;
    },
    pause(v) {
      paused = v;
    },
    settings() {
      return { quality, fps, triangles: renderer.info.render.triangles };
    },
    performance(q, f) {
      quality = q;
      fps = f;
      resize();
      try {
        localStorage.setItem('yard:quality', q);
        localStorage.setItem('yard:fps', f);
      } catch {}
    },
    aim() {
      return orbit.target.clone();
    },
    scrollZoom(amount) {
      general = false;
      const d = cam.position.clone().sub(orbit.target);
      cam.position.copy(orbit.target).addScaledVector(d, amount);
      orbit.update();
    },
  };
}
