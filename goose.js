// The box, scarf and cap travel with the bird. Wings, feet and head have their own pivots.
export function buildGoose(root, cloth, { group, ball, rod, arc, ring, block, cyl, bake, knit }) {
  const plumage = 0xfff9e9,
    ivory = 0xfffef9,
    shade = 0xdedbcf,
    bill = 0xff932d,
    web = 0xee8726;
  const ink = 0x291e28,
    gold = 0xffbc2c,
    red = 0xc40932,
    velvet = 0x960923;
  function joint(parent, name, x = 0, y = 0, z = 0) {
    const g = group(parent, x, y, z);
    g.name = name;
    return g;
  }
  const body = joint(root, 'body', 0, 0.47, -0.06);
  ball(body, plumage, 0, 0.026, -0.036, 0.326, 0.318, 0.476, 'soft', 28).rotation.x = 0.17;
  ball(body, ivory, 0, 0.052, 0.18, 0.27, 0.284, 0.272, 'soft', 24);
  for (let i = -2; i <= 2; i++) {
    const feather = ball(
      body,
      ivory,
      i * 0.039,
      0.17,
      -0.424,
      0.063,
      0.071,
      0.202 - 0.022 * Math.abs(i),
      'soft',
      12
    );
    feather.rotation.x = 0.45;
    feather.rotation.y = -i * 0.19;
  }
  // A continuous curved neck, with the head joint buried inside its upper end.
  arc(
    body,
    plumage,
    [
      [0, 0.106, 0.23],
      [0, 0.307, 0.277],
      [0, 0.406, 0.294],
    ],
    0.122
  );
  ball(body, plumage, 0, 0.23, 0.265, 0.166, 0.237, 0.146, 'soft', 22).rotation.x = 0.2;
  const scarf = group(body, 0, 0.38, 0.284);
  scarf.rotation.z = 0.092;
  for (let i = 0; i < 2; i++) knit(ring(scarf, cloth, i * 0.045, 0.148, 0.046), 37, 8);
  knit(ball(scarf, cloth, 0.06, 0, 0.166, 0.081, 0.069, 0.062), 12, 8);
  const tail = group(scarf, 0.07, -0.12, 0.176);
  tail.rotation.z = 0.35;
  tail.rotation.x = -0.19;
  knit(block(tail, cloth, 0, 0, 0, 0.103, 0.257, 0.038, 0.016), 5, 12);
  for (const y of [-0.076, -0.096]) block(tail, gold, 0, y, 0.018, 0.104, 0.01, 0.006, 0, 'gold');
  for (let i = -2; i <= 2; i++)
    rod(tail, cloth, [i * 0.02, -0.115, 0], [i * 0.022, -0.164 + 0.006 * (i % 2), 0.013], 0.009);
  // A lid slightly wider than the box, crossed gold ribbon and a tied bow.
  const parcel = group(body, 0, 0.462, -0.157);
  parcel.rotation.x = 0.058;
  block(parcel, red, 0, 0, 0, 0.374, 0.314, 0.345, 0.017, 'glass');
  block(parcel, velvet, 0, 0.106, 0, 0.388, 0.013, 0.356, 0.004);
  block(parcel, red, 0, 0.142, 0, 0.396, 0.062, 0.371, 0.008, 'glass');
  for (const d of [-1, 1]) {
    block(parcel, gold, 0, 0, d * 0.175, 0.052, 0.33, 0.011, 0.003, 'gold');
    block(parcel, gold, d * 0.19, 0, 0, 0.011, 0.33, 0.052, 0.003, 'gold');
    block(parcel, gold, 0, 0.14, d * 0.187, 0.056, 0.064, 0.008, 0, 'gold');
    block(parcel, gold, d * 0.2, 0.14, 0, 0.008, 0.064, 0.056, 0, 'gold');
  }
  block(parcel, gold, 0, 0.177, 0, 0.404, 0.012, 0.055, 0.003, 'gold');
  block(parcel, gold, 0, 0.178, 0, 0.055, 0.012, 0.382, 0.003, 'gold');
  for (let i = 0; i < 4; i++) {
    const loop = group(parcel, 0, 0.203, 0);
    loop.rotation.y = (i * Math.PI) / 2 + 0.32;
    const ribbon = arc(
      loop,
      gold,
      [
        [0.008, 0, 0],
        [0.086, 0.092, 0],
        [0.148, 0.069, 0],
        [0.119, 0.016, 0],
        [0.014, 0, 0],
      ],
      0.017,
      'gold'
    );
    ribbon.scale.z = 1.7;
    if (i % 2 === 0) rod(loop, gold, [0.025, 0.018, 0], [0.171, -0.02, 0.054], 0.021, 'gold', 0.009);
  }
  ball(parcel, 0xffd96a, 0, 0.232, 0, 0.047, 0.044, 0.049, 'gold');
  bake(body);
  for (const d of [-1, 1]) {
    const wing = joint(body, 'wing' + (d > 0 ? 1 : 0), d * 0.249, 0.128, 0.09);
    ball(wing, shade, d * 0.036, -0.024, -0.168, 0.068, 0.168, 0.298, 'soft', 18).rotation.x = 0.21;
    for (let j = 0; j < 5; j++) {
      const feather = ball(
        wing,
        j % 2 ? plumage : ivory,
        d * 0.075,
        -0.113 + j * 0.045,
        -0.181,
        0.052,
        0.058,
        0.222 - j * 0.011,
        'soft',
        16
      );
      feather.rotation.x = 0.43 - j * 0.116;
    }
    ball(wing, ivory, d * 0.081, 0.005, -0.042, 0.065, 0.139, 0.149, 'soft', 18);
    bake(wing);
    const foot = joint(root, 'foot' + (d > 0 ? 1 : 0), d * 0.133, 0.055, 0.017);
    rod(foot, web, [0, 0.016, -0.025], [0, 0.252, -0.06], 0.043, 'soft', 0.057);
    ball(foot, bill, 0, -0.013, 0.064, 0.103, 0.038, 0.143, 'soft', 16);
    for (let j = -1; j <= 1; j++) {
      const toe = ball(foot, web, 0.059 * j, 0, 0.088, 0.036, 0.034, 0.132 - (j ? 0.022 : 0), 'soft', 12);
      toe.rotation.y = 0.35 * j;
    }
    bake(foot);
  }
  const neck = joint(body, 'neck', 0, 0.406, 0.294);
  arc(
    neck,
    plumage,
    [
      [0, -0.045, -0.007],
      [0, 0.144, 0.029],
      [0, 0.278, 0.015],
      [0, 0.401, 0.05],
    ],
    0.122
  );
  bake(neck);
  const head = joint(neck, 'head', 0, 0.388, 0.046);
  ball(head, ivory, 0, 0.022, 0.03, 0.164, 0.174, 0.196, 'soft', 26);
  for (const d of [-1, 1]) {
    ball(head, ink, d * 0.123, 0.038, 0.143, 0.032, 0.038, 0.033, 'glass');
    ball(head, 0xffffff, d * 0.132, 0.051, 0.169, 0.009, 0.01, 0.009, 'glow', 9);
    ball(head, 0xffba98, d * 0.148, -0.016, 0.087, 0.009, 0.018, 0.034);
  }
  // The bill is broad at its base and rounded at the tip, with a separate lower jaw.
  const beak = group(head, 0, -0.028, 0.187);
  beak.rotation.x = 0.147;
  ball(beak, 0xcf5620, 0, -0.026, 0.094, 0.084, 0.027, 0.139, 'soft', 22);
  ball(beak, 0x762918, 0, -0.009, 0.112, 0.087, 0.01, 0.127);
  ball(beak, bill, 0, 0.013, 0.104, 0.09, 0.037, 0.14, 'soft', 22);
  ball(beak, bill, 0, 0.035, 0.02, 0.079, 0.052, 0.08);
  for (const d of [-1, 1]) ball(beak, 0x98431a, d * 0.052, 0.05, 0.058, 0.009, 0.005, 0.016);
  const cap = group(head, 0, 0.137, 0.005);
  cap.rotation.z = -0.143;
  knit(cyl(cap, cloth, 0, 0.072, 0, 0.069, 0.159, 0.178, 'soft', 24), 30, 10);
  ball(cap, cloth, 0.028, 0.147, 0, 0.087, 0.065, 0.08);
  rod(cap, cloth, [0.061, 0.158, 0], [0.208, 0.073, -0.03], 0.067, 'soft', 0.023);
  ring(cap, ivory, 0, 0.154, 0.038);
  for (let j = 0; j < 17; j++) {
    const a = (2 * Math.PI * j) / 17;
    ball(cap, plumage, 0.157 * Math.cos(a), 0, 0.154 * Math.sin(a), 0.04, 0.041, 0.039, 'soft', 10);
  }
  ball(cap, ivory, 0.214, 0.063, -0.03, 0.059);
  ball(cap, gold, 0.218, 0.019, -0.028, 0.032, 0.034, 0.032, 'gold');
  ring(cap, gold, 0.041, 0.144, 0.009, 'gold');
  bake(head);
}

export function animateGoose(p, { plant, stride }) {
  const at = (name) => p.getObjectByName(name);
  const body = at('body'),
    neck = at('neck'),
    head = at('head'),
    feet = [at('foot0'), at('foot1')],
    wings = [at('wing0'), at('wing1')];
  return (t, motion, phase, pose) => {
    const sway = Math.sin(phase) * motion,
      step = Math.sin(phase * 2) * motion;
    const interest = pose?.mood === 'treat' ? pose.express : 0;
    const flap = ['scare', 'greet'].includes(pose?.mood) ? pose.express : 0;
    body.position.y = 0.47 + 0.016 * motion * (1 - Math.cos(phase * 2)) + 0.006 * Math.sin(t * 2.7);
    body.rotation.z = 0.105 * sway;
    body.rotation.x = 0.026 * step + 0.169 * interest;
    neck.rotation.x = 0.037 * Math.sin(t * 2.7) + 0.096 * step + 0.3 * interest - 0.09 * flap;
    neck.rotation.z = -0.064 * sway;
    head.rotation.y =
      0.2 * Math.sin(t * 1.94) + 0.54 * (pose?.look || 0) * Math.sign(p.scale.x) - 0.09 * sway;
    head.rotation.x = 0.072 * step + 0.044 * Math.cos(t * 2.8) + 0.39 * interest - 0.18 * flap;
    head.rotation.z = -0.078 * sway + 0.058 * Math.sin(t * 1.2);
    for (let i = 0; i < 2; i++) {
      plant(feet[i], phase + i * Math.PI, motion, stride(p), 0.055, 0.017, 0.109);
      wings[i].rotation.z =
        (i ? 1 : -1) *
        (0.07 + 0.07 * motion + 0.035 * Math.sin(t * 3) + flap * (0.82 + 0.45 * Math.sin(16 * t)));
      wings[i].rotation.x = 0.079 * sway * (i ? 1 : -1);
    }
  };
}
