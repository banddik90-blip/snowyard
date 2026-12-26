const Space = (() => {
  const old = typeof module === 'undefined' ? Yard : require('./model.js');
  const { clamp } = old;
  const world = {
    width: [10, 28, 14],
    depth: [8, 22, 10],
    height: [6, 16, 8],
    bg: [0, 2, 0],
    weather: [0, 3, 1],
    ground: [0, 6, 0],
    landX: [0, 4, 0],
    landZ: [0, 5, 0],
    relief: [0, 100, 38],
    sky: [0, 3, 0],
    light: [0, 4, 2],
    tint: [0, 5, 0],
    fog: [0, 100, 22],
    wind: [-100, 100, 12],
    gust: [0, 100, 27],
    sparkle: [0, 100, 56],
    frost: [0, 100, 0],
    trails: [0, 1, 1],
    glow: [0, 100, 70],
    powder: [0, 100, 25],
    shimmer: [0, 100, 65],
    speed: [10, 180, 85],
  };
  const properties = {
    type: [0, 10, 0],
    x: [-1400, 1400, 0],
    z: [-1100, 1100, 0],
    lift: [0, 1300, 0],
    sx: [35, 220, 100],
    sy: [35, 220, 100],
    sz: [35, 220, 100],
    yaw: [-180, 180, 0],
    pitch: [-85, 85, 0],
    roll: [-85, 85, 0],
    color: [0, 6, 0],
    wool: [0, 6, 0],
    hat: [0, 5, 0],
    face: [0, 3, 0],
    arm: [0, 3, 0],
    flip: [0, 1, 0],
    walk: [0, 4, 0],
  };
  const defaults = (schema) => Object.fromEntries(Object.entries(schema).map(([k, v]) => [k, v[2]]));
  const matches = (value, schema) =>
    !!value &&
    Object.entries(schema).every(
      ([k, [lo, hi]]) => Number.isInteger(value[k]) && value[k] >= lo && value[k] <= hi
    );
  function count(s) {
    return s.items.filter((q) => q?.type < 4).length;
  }
  function hasRoom(s, type) {
    const n = count(s);
    return type < 4 ? n < 300 : s.items.length - n < 100;
  }
  const valid = (s) =>
    !!s &&
    s.version === 2 &&
    typeof s.name === 'string' &&
    s.name.trim().length &&
    Array.from(s.name).length <= 32 &&
    matches(s, world) &&
    Array.isArray(s.items) &&
    s.items.length <= 400 &&
    count(s) <= 300 &&
    s.items.length - count(s) <= 100 &&
    s.items.every((q) => matches(q, properties));
  function convert(q) {
    const { type, color, wool, hat, face, arm, flip, size } = q;
    return {
      ...defaults(properties),
      type,
      color,
      wool,
      hat,
      face,
      arm,
      flip,
      sx: size,
      sy: size,
      sz: size,
      x: Math.round((q.x - 500) * 1.31),
      z: Math.round((q.y - 540) * 0.81),
      walk: type === 0 ? 1 : 0,
    };
  }
  function upgrade(s) {
    if (valid(s)) return s;
    if (!old.valid(s) || s.version !== undefined) return null;
    return {
      version: 2,
      name: s.name,
      ...defaults(world),
      bg: s.bg,
      weather: s.weather,
      items: s.items.map(convert),
    };
  }
  function fresh(empty = false) {
    const s = upgrade(old.fresh(empty));
    if (!empty) {
      [
        [-483, -191, 6],
        [-410, -65, 15],
        [-486, -35, -16],
        [-274, 18, 16],
        [0, 135, -9],
        [287, -36, -23],
        [402, 138, -30],
        [-155, 229, 0],
      ].forEach(([x, z, yaw], i) => Object.assign(s.items[i], { x, z, yaw }));
    }
    return s;
  }
  // Ordered, fixed-width schema. Never reorder fields or change widths in a v2 link.
  function pack(s) {
    if (!valid(s)) throw Error('Повреждён двор');
    const label = new TextEncoder().encode(s.name),
      bytes = [label.length, ...label, s.items.length >> 8, s.items.length & 255];
    function write(schema, o) {
      for (const [k, [a, b]] of Object.entries(schema)) {
        const value = o[k] - a;
        if (b - a > 255) bytes.push(value >> 8);
        bytes.push(value & 255);
      }
    }
    write(world, s);
    for (const q of s.items) write(properties, q);
    return (
      '#v2-' +
      btoa(String.fromCharCode(...bytes))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '')
    );
  }
  function unpack(hash) {
    if (hash.startsWith('#v1-')) return upgrade(old.unpack(hash));
    if (!/^#v2-[A-Za-z0-9_-]{20,12000}$/.test(hash)) return null;
    try {
      const buf = Uint8Array.from(atob(hash.slice(4).replaceAll('-', '+').replaceAll('_', '/')), (c) =>
        c.charCodeAt(0)
      );
      let i = 1 + buf[0];
      const name = new TextDecoder('utf-8', { fatal: true }).decode(buf.slice(1, i)),
        count = buf[i++] * 256 + buf[i++];
      if (count > 400) return null;
      function read(schema) {
        const o = {};
        for (const [k, [a, b]] of Object.entries(schema))
          o[k] = a + (b - a > 255 ? buf[i++] * 256 : 0) + buf[i++];
        return o;
      }
      const s = {
        name,
        version: 2,
        ...read(world),
        items: Array.from({ length: count }, () => read(properties)),
      };
      return i === buf.length && valid(s) ? s : null;
    } catch {
      return null;
    }
  }
  const api = { count, hasRoom, world, properties, valid, convert, upgrade, fresh, pack, unpack };
  const rad = Math.PI / 180;
  const sizes = [
    [1.24, 2.44, 0.78],
    [0.4, 1.31, 0.45],
    [0.42, 1.16, 0.41],
    [0.36, 0.52, 0.45],
    [1.09, 3.54, 1.09],
    [0.43, 0.83, 0.43],
    [0.37, 2.74, 0.37],
    [0.94, 0.57, 0.53],
    [0.43, 0.52, 0.42],
    [0.4, 1.61, 0.14],
    [1.09, 3.54, 1.09],
  ];
  function ground(s, x, z) {
    const u = clamp((x * 2) / s.width, -1, 1),
      v = clamp((z * 2) / s.depth, -1, 1);
    function profile(t, n) {
      return [0, t, -t, t * t, 1 - t * t, Math.sin(t * 5) * 0.49][n];
    }
    return (profile(u, s.landX) + profile(v, s.landZ)) * s.relief * 0.007;
  }
  const wrap = (y) => ((((y + 180) % 360) + 360) % 360) - 180;
  function bounds(q) {
    const [a, b, c] = sizes[q.type],
      sx = q.sx * 0.01,
      sz = q.sz * 0.01,
      h = b * q.sy * 0.01;
    const ax = a * sx,
      az = c * sz;
    const x = ax + Math.abs(Math.sin(q.roll * rad)) * h,
      z = az + Math.abs(Math.sin(q.pitch * rad)) * h;
    const si = Math.abs(Math.sin(q.yaw * rad)),
      co = Math.abs(Math.cos(q.yaw * rad));
    return {
      x: x * co + z * si,
      z: x * si + z * co,
      h: h + ax * Math.abs(Math.sin(q.roll * rad)) + az * Math.abs(Math.sin(q.pitch * rad)),
    };
  }
  function fit(s, obj) {
    const q = { ...obj };
    q.yaw = wrap(q.yaw);
    for (const [key, [a, b]] of Object.entries(properties)) q[key] = clamp(Math.round(q[key]), a, b);
    if (q.type < 3) {
      q.lift = 0;
      q.pitch = clamp(q.pitch, -15, 15);
      q.roll = clamp(q.roll, -15, 15);
    } else {
      q.walk = 0;
      if ([4, 6, 7, 8, 10].includes(q.type)) q.lift = Math.min(q.lift, 120);
    }
    const limit = s.height - 1.42;
    for (let j = 0; j < 3; j++) {
      const b = bounds(q);
      const f = Math.min(1, (s.width * 0.5 - 0.05) / b.x, (s.depth * 0.5 - 0.05) / b.z, limit / b.h);
      if (f >= 1) break;
      for (const k of ['sx', 'sy', 'sz']) q[k] = Math.max(35, Math.floor(q[k] * f));
    }
    const b = bounds(q),
      x = Math.max(0, Math.floor(s.width * 50 - b.x * 100)),
      z = Math.max(0, Math.floor(s.depth * 50 - b.z * 100));
    q.x = clamp(q.x, -x, x);
    q.z = clamp(q.z, -z, z);
    q.lift = clamp(
      q.lift,
      0,
      Math.max(0, Math.floor((s.height - b.h - ground(s, q.x / 100, q.z / 100)) * 100))
    );
    return q;
  }
  function radius(q) {
    const r = [0.68, 0.37, 0.38, 0.24, 0.89, 0.45, 0.17, 0.73, 0.38, 0.15, 0.89][q.type];
    return r * Math.max(q.sx, q.sz) * 0.01;
  }
  function conflict(q, other) {
    if (Math.abs(q.x - other.x) > 438 || Math.abs(q.z - other.z) > 438) return false;
    if (
      (q.lift || other.lift) &&
      (q.lift / 100 >= other.lift / 100 + bounds(other).h || other.lift / 100 >= q.lift / 100 + bounds(q).h)
    )
      return false;
    return Math.hypot(q.x - other.x, q.z - other.z) < (radius(q) + radius(other)) * 100;
  }
  function place(s, proposal, skip = -1, near = false) {
    const q = fit(s, proposal);
    const clear = (p) => !s.items.some((o, j) => j !== skip && conflict(p, o));
    if (clear(q)) return q;
    if (near) return null;
    // Outward spiral finds free ground without displacing existing pieces.
    for (let i = 1; i < 960; i++) {
      const a = 2.39996 * i,
        r = Math.sqrt(i) * Math.max(s.width, s.depth) * 3.9;
      const p = fit(s, { ...q, x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r });
      if (clear(p)) return p;
    }
    return null;
  }
  function arrange(s) {
    const items = s.items;
    s.items = [];
    for (const q of items) s.items.push(place(s, q) || fit(s, q));
    return s;
  }
  function support(s, i) {
    const q = s.items[i];
    if (!q.lift) return 'ground';
    if (q.type === 3) return 'fly';
    const base = q.lift / 100 + ground(s, q.x / 100, q.z / 100);
    if (
      s.items.some(
        (o, j) =>
          j !== i &&
          o.type >= 4 &&
          Math.hypot(o.x - q.x, o.z - q.z) < radius(o) * 100 &&
          Math.abs(base - o.lift / 100 - ground(s, o.x / 100, o.z / 100) - bounds(o).h) < 0.1
      )
    )
      return 'object';
    return [5, 9].includes(q.type) ? 'cord' : 'drift';
  }
  Object.assign(api, { bounds, ground, wrap, fit, place, arrange, conflict, radius, support });
  function walkers(s, snapshot = []) {
    let seed = 42731;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const poses = s.items.map((q, i) => ({
      x: q.x,
      z: q.z,
      yaw: q.yaw,
      phase: 0,
      walking: 0,
      goal: null,
      wait: i === 3 ? 0.85 : 2.5 + rand() * 3.8,
    }));
    const dynamic = s.items.map((q, i) => {
      const prev = snapshot[i];
      if (prev && q.walk && !s.items.some((o, j) => j !== i && conflict({ ...q, x: prev.x, z: prev.z }, o)))
        Object.assign(poses[i], prev);
      return { ...q, x: poses[i].x, z: poses[i].z };
    });
    function tick(dt, selected = -1) {
      const step = Math.min(0.09, dt) * s.speed * 0.01;
      for (const [i, p] of poses.entries()) {
        const q = s.items[i];
        if (i === selected || !q.walk || !step) {
          p.walking = 0;
          continue;
        }
        const angle = Math.PI / 180;
        function turn(deg) {
          const delta = wrap(deg - p.yaw);
          p.yaw = wrap(p.yaw + clamp(delta, -step * 128, step * 128));
          return Math.abs(delta) < 28;
        }
        if (p.wait > 0) {
          p.wait -= step;
          p.walking = Math.max(0, p.walking - step * 6);
          turn(q.yaw);
          continue;
        }
        if (!p.goal) {
          const a = rand() * Math.PI * 2;
          const radius = (0.57 + rand() * 0.41) * q.walk * 120;
          const reach = Math.ceil(
            Math.hypot(...sizes[q.type].filter((_, j) => j !== 1)) * Math.max(q.sx, q.sz)
          );
          const lx = Math.max(0, s.width * 50 - reach),
            lz = Math.max(0, s.depth * 50 - reach);
          p.goal = {
            x: clamp(q.x + Math.sin(a) * radius, -lx, lx),
            z: clamp(q.z + Math.cos(a) * radius, -lz, lz),
          };
          if (Math.hypot(p.goal.x - q.x, p.goal.z - q.z) > q.walk * 120) {
            p.goal = null;
            p.wait = 2;
            continue;
          }
        }
        const dx = p.goal.x - p.x,
          dz = p.goal.z - p.z,
          dist = Math.hypot(dx, dz);
        if (dist < 2) {
          p.wait = 2 + rand() * 4;
          p.goal = null;
          continue;
        }
        if (!turn(Math.atan2(dx, dz) / angle)) {
          p.walking = 0.12;
          continue;
        }
        const length = Math.min(dist, step * 45);
        const n = { ...q, x: p.x + (length * dx) / dist, z: p.z + (length * dz) / dist };
        if (
          dynamic.some((o, j) => j !== i && conflict(n, o)) ||
          s.items.some((o, j) => j !== i && conflict(n, o))
        ) {
          p.goal = null;
          p.wait = 0.9 + rand();
          p.walking = 0;
          continue;
        }
        p.x = n.x;
        p.z = n.z;
        dynamic[i] = n;
        p.phase += (length * 0.113) / Math.max(0.5, q.sz * 0.01);
        p.walking = Math.min(1, p.walking + step * 7);
      }
    }
    return { poses, tick };
  }
  api.walkers = walkers;
  return api;
})();
if (typeof module !== 'undefined') module.exports = Space;
