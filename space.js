const Space = (() => {
  const old = typeof module === 'undefined' ? Yard : require('./model.js');
  const { clamp } = old;
  // Append new types after the fixed v1 table. All IDs still occupy one byte.
  const goose = old.types.length;
  const bauble = goose + 1;
  const flightRange = 3;
  const types = [...old.types, 'Гусь', 'Ёлочный шар'];
  const isResident = (type) => type === goose || (Number.isInteger(type) && type >= 0 && type < 4);
  const onFoot = (type) => isResident(type) && type !== 3;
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
    type: [0, types.length - 1, 0],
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
    return s.items.filter((q) => isResident(q?.type)).length;
  }
  function hasRoom(s, type) {
    const n = count(s);
    return isResident(type) ? n < 300 : s.items.length - n < 100;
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
      walk: type === 3 ? flightRange : type === goose ? 2 : type === 0 ? 1 : 0,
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
      items: s.items.map((q) => (q.type === 3 ? { ...convert(q), walk: 0 } : convert(q))),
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
  const api = {
    types,
    goose,
    bauble,
    flightRange,
    isResident,
    onFoot,
    count,
    hasRoom,
    world,
    properties,
    valid,
    convert,
    upgrade,
    fresh,
    pack,
    unpack,
  };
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
    [0.48, 1.66, 0.72],
    [0.42, 1.1, 0.42],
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
    if (onFoot(q.type)) {
      q.lift = 0;
      q.pitch = clamp(q.pitch, -15, 15);
      q.roll = clamp(q.roll, -15, 15);
    } else {
      if (!isResident(q.type)) q.walk = 0;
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
    const r = [0.68, 0.37, 0.38, 0.24, 0.89, 0.45, 0.17, 0.73, 0.38, 0.15, 0.89, 0.48, 0.41][q.type];
    return r * Math.max(q.sx, q.sz) * 0.01;
  }
  function bottom(s, q, x = q.x, z = q.z) {
    return q.lift + (s ? ground(s, x / 100, z / 100) * 100 : 0);
  }
  function conflict(q, other, s) {
    const distance = (radius(q) + radius(other)) * 100;
    if ((q.x - other.x) ** 2 + (q.z - other.z) ** 2 >= distance ** 2) return false;
    if (!q.lift && !other.lift) return true;
    const rise = bottom(s, q) - bottom(s, other);
    return rise < bounds(other).h * 100 && -rise < bounds(q).h * 100;
  }
  function place(s, proposal, skip = -1, near = false, step = 1) {
    function candidate(obj) {
      if (step === 1) return fit(s, obj);
      const fitted = fit(s, {
        ...obj,
        x: Math.round(obj.x / step) * step,
        z: Math.round(obj.z / step) * step,
      });
      // The boundary can fall between grid lines. Move inwards before checking height.
      fitted.x = Math.trunc(fitted.x / step) * step;
      fitted.z = Math.trunc(fitted.z / step) * step;
      return fit(s, fitted);
    }
    const q = candidate(proposal);
    const clear = (p) => !s.items.some((o, j) => j !== skip && conflict(p, o, s));
    if (clear(q)) return q;
    if (near) return null;
    // Outward spiral finds free ground without displacing existing pieces.
    for (let i = 1; i < 960; i++) {
      const a = 2.39996 * i,
        r = Math.sqrt(i) * Math.max(s.width, s.depth) * 3.9;
      const p = candidate({ ...q, x: q.x + Math.cos(a) * r, z: q.z + Math.sin(a) * r });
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
          !isResident(o.type) &&
          Math.hypot(o.x - q.x, o.z - q.z) < radius(o) * 100 &&
          Math.abs(base - o.lift / 100 - ground(s, o.x / 100, o.z / 100) - bounds(o).h) < 0.1
      )
    )
      return 'object';
    return [5, 9, bauble].includes(q.type) ? 'cord' : 'drift';
  }
  Object.assign(api, { bounds, ground, wrap, fit, place, arrange, conflict, radius, support });
  function walkers(s, snapshot = []) {
    // All distances here are in cm. Timers use the simulation clock, speed changes gait only.
    let time = 0,
      treat = null,
      seed = 42731;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const traits = [
      { name: 'смелый', pace: 1.1, fear: 1.45, rest: 1.3, curiosity: 180 },
      { name: 'спокойный', pace: 0.84, fear: 2, rest: 2.8, curiosity: 135 },
      { name: 'любопытный', pace: 1, fear: 1.75, rest: 1, curiosity: 275 },
    ];
    const poses = s.items.map((q, i) => ({
      x: q.x,
      z: q.z,
      lift: q.lift,
      yaw: q.yaw,
      phase: 0,
      walking: 0,
      goal: null,
      wait: rand() * 1.7,
      mood: 'idle',
      express: 0,
      trait: isResident(q.type) ? traits[i % 3].name : '',
    }));
    const bodies = s.items.map((q, i) => {
      const p = poses[i],
        trait = traits[i % 3];
      const reach = 120 * q.walk;
      const upright = bounds({ ...q, yaw: 0 });
      const extent = Math.ceil(Math.hypot(upright.x, upright.z) * 100);
      let lx = Math.max(0, s.width * 50 - extent),
        lz = Math.max(0, s.depth * 50 - extent);
      // A short leash may never reach the area where a full turn is possible.
      const narrow = Math.hypot(Math.max(0, Math.abs(q.x) - lx), Math.max(0, Math.abs(q.z) - lz)) >= reach;
      if (narrow) {
        const home = bounds(q);
        lx = Math.max(0, s.width * 50 - Math.ceil(home.x * 100));
        lz = Math.max(0, s.depth * 50 - Math.ceil(home.z * 100));
      }
      // Restore only feasible positions, accounting for edits to size, obstacles and neighbours.
      const prev = snapshot[i], flight = prev?.flight;
      const routeFits = !flight || (
        flight.home === q.lift && flight.lx <= lx && flight.lz <= lz &&
        prev.lift + ground(s, prev.x / 100, prev.z / 100) * 100 + upright.h * 100 <= s.height * 100
      );
      if (
        prev &&
        q.walk &&
        routeFits &&
        Math.hypot(prev.x - q.x, prev.z - q.z) <= reach &&
        Math.abs(prev.x) <= lx &&
        Math.abs(prev.z) <= lz &&
        !poses.some(
          (o, j) => j !== i && conflict(
            { ...q, x: prev.x, z: prev.z, lift: flight ? prev.lift : q.lift },
            { ...s.items[j], x: o.x, z: o.z, lift: o.lift },
            s
          )
        )
      ) {
        const { x, z, yaw, phase, walking, goal, wait } = prev;
        Object.assign(p, { x, z, yaw, phase, walking, goal, wait });
        if (flight) Object.assign(p, { lift: prev.lift, flight: { ...flight } });
      }
      return {
        p,
        q,
        i,
        trait,
        reach,
        narrow,
        lx,
        lz,
        r: radius(q) * 100,
        h: upright.h * 100,
        base: ground(s, p.x / 100, p.z / 100) * 100 + p.lift,
        speed: (q.type === goose ? 54 : [45, 68, 38, 0][q.type]) * trait.pace,
        bend: rand() * Math.PI * 2,
        vx: 0,
        vz: 0,
        alarm: 0,
        flee: 0,
        greet: 0,
        hello: 1 + rand() * 2,
        escape: 0,
        check: 0,
        lastX: p.x,
        lastZ: p.z,
      };
    });
    const residents = bodies.filter((b) => isResident(b.q.type));
    const moving = residents.some((b) => b.reach);
    function react(kind, x, z) {
      if (kind === 'clear') {
        treat = null;
        for (const b of residents) {
          b.alarm = b.greet = b.escape = 0;
          b.p.mood = b.p.walking ? 'walk' : 'idle';
          b.p.express = 0;
        }
        return;
      }
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      if (kind === 'treat') treat = { x, z, end: time + 12 };
      if (kind !== 'scare') return;
      for (const b of residents) {
        const dx = b.p.x - x,
          dz = b.p.z - z;
        if (dx * dx + dz * dz > (210 + b.r) ** 2) continue;
        b.flee = dx || dz ? Math.atan2(dx, dz) : (b.p.yaw + 135) * rad;
        b.alarm = time + b.trait.fear;
        b.greet = b.escape = b.check = b.p.wait = 0;
        b.p.goal = null;
        b.p.mood = 'scare';
        b.p.express = 1;
      }
    }

    // Rebuild a sparse grid each step. Scan only neighbours in sight or in reach of a
    // predicted collision. A short padding covers bodies crossing cells within this step.
    const grid = new Map(),
      near = [];
    const cell = (x) => Math.floor(x / 180);
    const largest = bodies.reduce((r, b) => Math.max(r, b.r), 0);
    function index() {
      for (const bucket of grid.values()) bucket.length = 0;
      for (const b of bodies) {
        const key = cell(b.p.x) + 64 * cell(b.p.z);
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(b);
      }
    }
    function neighbours(b) {
      const { x, z } = b.p;
      const sight = b.r + largest + 245;
      near.length = 0;
      let friend = null,
        gap = 220;
      for (let j = cell(z - sight); j <= cell(z + sight); j++) {
        for (let k = cell(x - sight); k <= cell(x + sight); k++) {
          const bucket = grid.get(k + 64 * j);
          if (!bucket) continue;
          for (const o of bucket) {
            if (o === b) continue;
            const dx = o.p.x - x,
              dz = o.p.z - z,
              d2 = dx * dx + dz * dz,
              r = b.r + o.r;
            if (d2 < (r + 172) ** 2) near.push(o);
            if (s.social !== 0 && onFoot(o.q.type) && d2 < (r + gap) ** 2) {
              friend = o;
              gap = Math.sqrt(d2) - r;
            }
          }
        }
      }
      return { friend, gap };
    }

    // Evaluate a fan of short swept paths, including the neighbours' current velocities.
    // Prefer continuing a turn over switching sides at each frame.
    const offsets = [0, 25, -25, 52, -52, 85, -85, 125, -125, 180];
    function fitsUnder(b, o, x, z) {
      return bottom(s, b.q, x, z) + b.h <= o.base;
    }
    function steer(b, aim, ahead) {
      const { p, q, reach, lx, lz } = b;
      let best = Infinity,
        heading = aim;
      for (const angle of offsets) {
        const a = aim + angle * rad,
          dx = Math.sin(a) * ahead,
          dz = Math.cos(a) * ahead;
        const x = p.x + dx,
          z = p.z + dz;
        let cost = Math.abs(angle) / 95 + 0.36 * (1 - Math.cos(a - p.yaw * rad));
        if (Math.abs(angle) / 95 >= best) break;
        if ((x - q.x) ** 2 + (z - q.z) ** 2 > reach ** 2 || Math.abs(x) > lx || Math.abs(z) > lz) cost += 3;
        for (const o of near) {
          const rx = o.p.x - p.x,
            rz = o.p.z - p.z,
            r = b.r + o.r;
          if (o.p.lift) {
            if (fitsUnder(b, o, x, z)) continue;
            // Seek the low side of the slope before trying to leave the footprint.
            if (rx * rx + rz * rz < r * r) cost += 5;
          }
          const vx = dx - 0.55 * o.vx,
            vz = dz - 0.55 * o.vz;
          const dot = rx * vx + rz * vz;
          if (dot <= 0) continue;
          const t = Math.min(1, dot / (vx * vx + vz * vz));
          const d2 = (rx - t * vx) ** 2 + (rz - t * vz) ** 2;
          const space = r + (isResident(o.q.type) ? 18 : 8);
          if (d2 < space * space) cost += (space - Math.sqrt(d2)) * (0.32 - 0.16 * t);
          if (cost >= best) break;
        }
        if (cost < best) {
          heading = a;
          best = cost;
        }
      }
      return heading;
    }
    // A hard swept check against live positions also protects selected and resting bodies.
    function advance(b, dx, dz) {
      const { p, q, reach, lx, lz } = b;
      const x = p.x + dx,
        z = p.z + dz;
      if (
        (x - q.x) ** 2 + (z - q.z) ** 2 > reach ** 2 ||
        Math.abs(x) > Math.max(lx, Math.abs(p.x)) ||
        Math.abs(z) > Math.max(lz, Math.abs(p.z))
      )
        return false;
      if (b.narrow) {
        const size = bounds({ ...q, yaw: p.yaw });
        if (Math.abs(x) + size.x * 100 > s.width * 50 || Math.abs(z) + size.z * 100 > s.depth * 50)
          return false;
      }
      for (const o of near) {
        const rx = o.p.x - p.x,
          rz = o.p.z - p.z;
        if (o.p.lift) {
          if (fitsUnder(b, o, x, z)) continue;
          // Even a step away from the centre may close the vertical gap on a slope.
          if ((rx - dx) ** 2 + (rz - dz) ** 2 < (b.r + o.r) ** 2) return false;
        }
        const dot = rx * dx + rz * dz;
        if (dot <= 0) continue;
        const t = Math.min(1, dot / (dx * dx + dz * dz));
        if ((rx - dx * t) ** 2 + (rz - dz * t) ** 2 < (b.r + o.r) ** 2) return false;
      }
      p.x = x;
      p.z = z;
      return true;
    }

    function turn(b, aim, limit) {
      const { p, q } = b;
      const delta = wrap(aim / rad - p.yaw);
      const yaw = wrap(p.yaw + clamp(delta, -limit, limit));
      const size = bounds({ ...q, yaw });
      if (Math.abs(p.x) + size.x * 100 <= s.width * 50 && Math.abs(p.z) + size.z * 100 <= s.depth * 50)
        p.yaw = yaw;
      return Math.abs(delta);
    }
    function wander(b) {
      const a = rand() * Math.PI * 2,
        r = (0.53 + rand() * 0.42) * b.reach;
      return {
        x: clamp(b.q.x + Math.sin(a) * r, -b.lx, b.lx),
        z: clamp(b.q.z + Math.cos(a) * r, -b.lz, b.lz),
      };
    }
    function move(b, dt, wind) {
      const { q, p, trait } = b;
      const { friend, gap } = neighbours(b);
      const scared = p.mood === 'scare',
        hungry = p.mood === 'treat';
      b.vx = b.vz = 0;
      p.walking = Math.max(0, p.walking - dt * 5);
      let aim,
        dist = 100;
      if (scared) {
        aim = b.flee;
      } else if (hungry) {
        const dx = treat.x - p.x,
          dz = treat.z - p.z;
        aim = Math.atan2(dx, dz);
        dist = Math.hypot(dx, dz) - b.r - 12;
        // Settle at the edge if the carrot is beyond this resident's walking range.
        const remaining = Math.hypot(treat.x - q.x, treat.z - q.z) - b.reach;
        dist = Math.min(dist, Math.hypot(dx, dz) - remaining);
        if (dist < 5) {
          turn(b, aim, dt * 180);
          b.check = 0;
          return;
        }
      } else {
        const facing = friend && Math.atan2(friend.p.x - p.x, friend.p.z - p.z);
        if (friend && gap < 83 && time >= b.hello) {
          b.greet = time + 1.15;
          b.hello = time + 9 + rand() * 7;
        }
        if (friend && b.greet > time) {
          p.mood = 'greet';
          p.express = Math.max(0, Math.sin(((b.greet - time) / 1.15) * Math.PI));
          turn(b, facing, dt * 165);
          b.check = 0;
          return;
        }
        if (p.wait > 0) {
          p.wait -= dt;
          b.check = 0;
          return;
        }
        if (!p.goal) p.goal = wander(b);
        const dx = p.goal.x - p.x,
          dz = p.goal.z - p.z;
        dist = Math.hypot(dx, dz);
        if (dist < 8) {
          p.wait = trait.rest * (0.6 + rand());
          p.goal = null;
          b.check = 0;
          return;
        }
        aim = Math.atan2(dx, dz) + Math.sin(time * 1.45 + b.bend) * Math.min(0.42, dist / 170);
        // Follow a neighbour for a few seconds, aiming slightly ahead to match its course.
        if (friend && friend.i < b.i && (time + b.bend) % 14 < 7 && gap > 30) {
          aim = Math.atan2(friend.p.x + friend.vx * 0.6 - p.x, friend.p.z + friend.vz * 0.6 - p.z);
          dist = gap - 22;
        }
        p.mood = 'walk';
      }
      // A stalled walker backs out of a pocket before trying a new route.
      b.check += dt;
      if (b.check >= 1.55) {
        if ((p.x - b.lastX) ** 2 + (p.z - b.lastZ) ** 2 < 9 && !scared) {
          b.escape = time + 1.7;
          b.exit = (p.yaw + 165) * rad;
          p.goal = null;
        }
        b.lastX = p.x;
        b.lastZ = p.z;
        b.check = 0;
      }
      if (time < b.escape) {
        aim = b.exit;
        dist = 100;
      }
      const pace = b.speed * s.speed * 0.01 * (scared ? 1.85 : hungry ? 1.18 : 1);
      const heading = steer(b, aim, Math.min(dist, 76, 35 + pace * 0.52));
      // Commit to reversing out of a cul-de-sac. Otherwise the goal becomes attractive
      // again as soon as the front wall slips out of the prediction horizon.
      if (!scared && time >= b.escape && Math.cos(heading - aim) < -0.5) {
        b.exit = heading;
        b.escape = time + clamp(0.9 + 125 / pace, 2.2, 4.5);
        b.check = 0;
      }
      // A valid home pose may be too close to the fence for a full turn.
      // Step inward before turning, without moving the saved home point.
      const insetX = clamp(p.x, -b.lx, b.lx) - p.x;
      const insetZ = clamp(p.z, -b.lz, b.lz) - p.z;
      const inset = Math.hypot(insetX, insetZ);
      const error = inset ? 0 : turn(b, heading, dt * (scared ? 335 : 145));
      if (!b.narrow && error > 80) return;
      const direction = b.narrow ? heading : p.yaw * rad;
      const dx = inset ? insetX / inset : Math.sin(direction),
        dz = inset ? insetZ / inset : Math.cos(direction);
      if (inset) dist = Math.min(dist, inset);
      const x = p.x * 0.01,
        z = p.z * 0.01;
      const rise = ground(s, x + dx * 0.5, z + dz * 0.5) - ground(s, x, z);
      const factor = clamp(1 - rise * 1.8 + wind * dx, 0.57, 1.25);
      const length = Math.min(dist, pace * factor * dt * (b.narrow ? 0.62 : Math.cos(error * rad)));
      let stepX = dx * length,
        stepZ = dz * length;
      if (!advance(b, stepX, stepZ)) {
        if (!inset) return;
        // A neighbour can block the inward step. Try both directions along the fence.
        const side = Math.sin(heading) * dz - Math.cos(heading) * dx >= 0 ? 1 : -1;
        stepX = dz * side * length;
        stepZ = -dx * side * length;
        if (!advance(b, stepX, stepZ)) {
          stepX = -stepX;
          stepZ = -stepZ;
          if (!advance(b, stepX, stepZ)) return;
        }
      }
      b.vx = stepX / dt;
      b.vz = stepZ / dt;
      p.phase += (length * 0.113) / Math.max(0.5, q.sz * 0.01);
      p.walking = Math.min(1, p.walking + dt * 12);
    }
    // Both control points lie inside the home radius. A weighted average traces a
    // loop back to the perch, slowing horizontally for takeoff and landing.
    function launch(b) {
      const { p, q, lx, lz, reach } = b;
      let aim;
      if (p.mood === 'scare') aim = b.flee;
      else if (p.mood === 'treat') aim = Math.atan2(treat.x - q.x, treat.z - q.z);
      else if (Math.abs(q.x) + reach > lx || Math.abs(q.z) + reach > lz)
        aim = Math.atan2(-q.x, -q.z) + (rand() - 0.5) * 0.65;
      else aim = p.yaw * rad + (rand() - 0.5) * 2;
      const side = rand() < 0.5 ? -0.65 : 0.65;
      function control(angle) {
        const x = clamp(q.x + reach * Math.sin(angle), -lx, lx) - q.x;
        const z = clamp(q.z + reach * Math.cos(angle), -lz, lz) - q.z;
        const scale = reach / Math.max(reach, Math.hypot(x, z));
        return { x: x * scale, z: z * scale };
      }
      return {
        home: q.lift,
        lx, lz,
        a: control(aim - side),
        b: control(aim + side),
        rise: 135 + 0.29 * reach + rand() * 45,
        duration: (2.1 + reach / 115) / b.trait.pace,
        t: 0, direction: 1, bank: 0, climb: 0, spread: 0, blocked: 0,
      };
    }

    function fly(b, dt) {
      const { p, q } = b;
      if (!p.flight) {
        if (p.wait > 0) {
          p.wait -= dt;
          return;
        }
        p.flight = launch(b);
      }
      const f = p.flight;
      const t = clamp(f.t + f.direction * dt * s.speed / (100 * f.duration), 0, 1);
      const u = t * t * (3 - 2 * t), arc = 4 * u * (1 - u);
      const x = q.x + arc * ((1 - u) * f.a.x + u * f.b.x);
      const z = q.z + arc * ((1 - u) * f.a.z + u * f.b.z);
      const dx = x - p.x, dz = z - p.z, yaw = p.yaw;
      // Outside the full-turn area only the saved orientation is guaranteed to fit.
      // Finish turning before crossing the boundary on the way back.
      const edge = b.narrow || Math.max(Math.abs(x), Math.abs(p.x)) > b.lx ||
        Math.max(Math.abs(z), Math.abs(p.z)) > b.lz;
      const error = turn(b, edge ? q.yaw * rad : Math.atan2(dx, dz), dt * 290);
      if (edge ? error > dt * 290 : error > 70) return;
      const floor = ground(s, x / 100, z / 100) * 100;
      const wave = 4 * t * (1 - t);
      const lift = Math.min(q.lift + f.rise * wave * wave * (3 - 2 * wave), s.height * 100 - b.h - floor);
      const base = floor + lift;
      neighbours(b);
      for (const o of near) {
        if ((o.p.x - x) ** 2 + (o.p.z - z) ** 2 >= (b.r + o.r) ** 2) continue;
        const low = o.q.type === 3 ? o.base : bottom(s, o.q, o.p.x, o.p.z);
        if (Math.min(base, b.base) >= low + o.h || Math.max(base, b.base) + b.h <= low) continue;
        // Hover for a passing neighbour. Retrace the clear path if it stays blocked.
        if ((f.blocked += dt) > 0.45) {
          f.direction *= -1;
          f.blocked = 0;
        }
        return;
      }
      f.blocked = 0;
      f.t = t;
      f.spread = Math.min(1, wave * 3);
      f.climb = clamp((base - b.base) / (dt * 230), -1, 1);
      f.bank += (clamp(wrap(p.yaw - yaw) / (dt * 180), -1, 1) - f.bank) * dt * 6;
      Object.assign(p, { x, z, lift });
      b.base = base;
      if (t === 1 || t === 0) {
        p.flight = null;
        p.wait = 0.85 + rand() * b.trait.rest;
      }
    }

    function tick(dt, selected = -1) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      for (let left = dt; left > 1e-9; left -= 0.06) {
        const step = Math.min(left, 0.06);
        time += step;
        if (treat && time + 1e-9 >= treat.end) treat = null;
        const wind = (s.wind + 0.29 * s.gust * Math.cos(time * 1.72)) * 0.0014;
        if (moving) index();
        for (const b of residents) {
          const { p, q } = b;
          if (selected === b.i) {
            b.vx = b.vz = p.walking = p.express = 0;
            p.mood = 'idle';
            continue;
          }
          if (b.alarm > time) {
            p.mood = 'scare';
            p.express = Math.min(1, ((b.alarm - time) / b.trait.fear) * 1.6);
          } else if (
            treat &&
            (treat.x - q.x) ** 2 + (treat.z - q.z) ** 2 <
              (b.reach + b.trait.curiosity + (q.type === 1 ? 110 : 0)) ** 2
          ) {
            p.mood = 'treat';
            p.express = Math.min(1, (treat.end - time) * 2);
          } else {
            p.mood = 'idle';
            p.express = 0;
          }
          if (b.reach && q.type === 3) fly(b, step);
          else if (b.reach && b.speed) move(b, step, wind);
        }
      }
    }
    return { poses, tick, react };
  }
  api.walkers = walkers;
  return api;
})();
if (typeof module !== 'undefined') module.exports = Space;
