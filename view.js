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
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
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
  orbit.minPolarAngle = 0.045;
  orbit.minDistance = 1.15;
  orbit.maxDistance = 30;
  orbit.screenSpacePanning = false;
  orbit.zoomSpeed = 1.22;
  let quality = Number(localStorageSafe('yard:quality', 1)),
    fps = Number(localStorageSafe('yard:fps', 60));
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
  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio * [0.68, 1, 1.3][quality], [0.87, 1.45, 2][quality])
    );
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.shadowMap.enabled = quality > 0;
    world.traverse((o) => {
      if (o.material) o.material.needsUpdate = true;
    });
  }
  resize();
  window.addEventListener('resize', resize);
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
  function reset() {
    const dist = Math.max(s.depth * 0.35 + 8.8, (s.width * 0.91 * 1.72) / Math.min(2.1, cam.aspect));
    orbit.target.set(0, 1.3, 0);
    cam.position.set(0, 1.3 + dist * 0.105, dist);
    orbit.maxDistance = Math.max(24, dist * 1.76);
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
      const identity = [q.type, q.color, q.wool, q.hat, q.face, q.arm, q.flip].join();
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
    if (resetCam || !snapshot.length) {
      footprint = 0;
      footprints.count = 0;
    }
    if (resetCam) {
      thrown = null;
      missile.visible = false;
    }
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
        bottom = floor + q.lift * 0.01;
      a.base.position.set(x, bottom - a.lowest - 0.006, z);
      a.base.rotation.y = p.yaw * rad;
      a.animate?.(time + i * 5.7, p.walking, p.phase);
      const r = Space.radius(q);
      a.shadow.scale.set(r * 3.25, 1, r * 2.15);
      a.shadow.material.opacity = 0.54 / (1 + q.lift * 0.026);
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
        footprints.setMatrixAt(footprint++ % 180, t.matrix);
        footprints.count = Math.min(180, footprint);
        footprints.instanceMatrix.needsUpdate = true;
      }
      a.step = step;
    });
  }
  function syncGizmo() {
    if (index < 0 || mode === 'direct' || watch) {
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
    gizmo.showY = mode !== 'translate' || q.type >= 3;
    gizmo.attach(proxy);
  }
  function select(i, action = 'direct') {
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
  function focusOn(i) {
    if (!actors[i]) return;
    const d = cam.position.clone().sub(orbit.target).normalize();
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
    events.paint(tool, h.floor, h.id, paintRadius, e.shiftKey ? h.hit : null);
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || gizmo.axis !== null || gizmo.dragging) return;
      const h = pick(e);
      down = { ...h, x: e.clientX, y: e.clientY, alt: e.altKey };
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
  canvas.addEventListener('pointermove', (e) => {
    if (gizmo.dragging) return;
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
      events.choose(down.id, true);
      events.begin();
    }
    dragged = true;
    if (watch) return;
    const h = pick(e);
    if (tool !== 'pick') stamp(e, h);
    else if (down.start && down.floor && h.floor) {
      const q = down.start;
      const diff = h.floor.clone().sub(down.floor);
      events.modify(
        down.id,
        down.alt
          ? { yaw: q.yaw + (e.clientX - down.x) * 0.77 }
          : { x: q.x + diff.x * 100, z: q.z + diff.z * 100 },
        false
      );
    }
  });
  function release(e) {
    if (!down) return;
    const h = down;
    down = null;
    orbit.enabled = true;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (!watch && (tool !== 'pick' || (h.start && dragged))) events.commit();
    else if (!dragged && e.type === 'pointerup') {
      if (watch) {
        if (h.id >= 0) throwBall(h.id);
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
    if (cinema) cameraMode(0);
  });
  function cameraMode(v) {
    cinema = v;
    focus = -1;
    focusClock = 0;
    events.camera(v);
  }
  const missile = new T.Mesh(
    new T.SphereGeometry(0.094, 16, 12),
    new T.MeshStandardMaterial({ color: 0xfaffff })
  );
  missile.visible = false;
  missile.castShadow = true;
  world.add(missile);
  function throwBall(i) {
    if (s.items[i]?.type !== 0) return;
    const ids = s.items.map((q, j) => (q.type === 0 && j !== i ? j : -1)).filter((j) => j >= 0);
    const target = ids[Math.floor(Math.random() * ids.length)] ?? i;
    thrown = { start: time, from: center(i), i: target };
    missile.visible = true;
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
    orbit.autoRotate = cinema === 1;
    orbit.autoRotateSpeed = 0.66;
    if (cinema === 2) {
      focusClock -= dt;
      if (focusClock < 0) {
        const ids = actors.map((a, i) => (s.items[i].type < 3 ? i : -1)).filter((i) => i >= 0);
        if (!ids.length) cameraMode(1);
        else focus = ids[(ids.indexOf(focus) + 1) % ids.length];
        focusClock = 9;
      }
      if (focus >= 0 && actors[focus]) {
        const dest = center(focus),
          dir = point(Math.sin(time * 0.25) * 0.43, 0.21, 1).normalize();
        const ease = 1 - Math.exp(-dt * 2.1);
        orbit.target.lerp(dest, ease);
        cam.position.lerp(
          dest.clone().addScaledVector(dir, Math.max(2.61, Space.bounds(s.items[focus]).h * 2.3)),
          ease
        );
      }
    }
    orbit.target.x = clamp(orbit.target.x, -s.width * 0.5, s.width * 0.5);
    orbit.target.z = clamp(orbit.target.z, -s.depth * 0.5, s.depth * 0.5);
    orbit.target.y = clamp(orbit.target.y, 0.18, s.height);
    orbit.update(dt);
    cam.position.y = Math.max(cam.position.y, under(cam.position) + 0.29);
    if (thrown && actors[thrown.i]) {
      const t = clamp((time - thrown.start) / 0.8, 0, 1);
      missile.position.lerpVectors(thrown.from, center(thrown.i), t);
      missile.position.y += 6.7 * t * (1 - t);
      if (t >= 1) {
        thrown = null;
        missile.visible = false;
      }
    }
    land.tick(cam, time);
    snow(s, step, time, quality);
    renderer.render(world, cam);
  }
  renderer.setAnimationLoop(animate);
  function shot(type = 'image/png', size = 0) {
    const old = [outline.visible, gizmo.getHelper().visible, brush.visible];
    outline.visible = gizmo.getHelper().visible = brush.visible = false;
    renderer.render(world, cam);
    const output = document.createElement('canvas');
    output.width = size || canvas.width;
    output.height = Math.round((output.width * canvas.height) / canvas.width);
    output.getContext('2d').drawImage(canvas, 0, 0, output.width, output.height);
    [outline.visible, gizmo.getHelper().visible, brush.visible] = old;
    return output.toDataURL(type, 0.93);
  }
  return {
    update,
    select,
    screen,
    focusOn,
    reset,
    shot,
    cameraMode,
    watch(on) {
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
      const d = cam.position.clone().sub(orbit.target);
      cam.position.copy(orbit.target).addScaledVector(d, amount);
      orbit.update();
    },
  };
}
