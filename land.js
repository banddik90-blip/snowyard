import * as T from './assets/three.js';
import { group, ball, block, cyl, rod, pine, bake, dispose, highlights } from './sculpt.js';
const TAU = Math.PI * 2;
const shades = [0xf1f6ff, 0xd5f3ff, 0xacc7e0, 0x89c4d8, 0xe5d6e0, 0xb6c4ee, 0xc0dfce];
const themes = [
  [0xadbfff, 0xffddb5, 0xaec9ff, 0xe3edff],
  [0xc5eaff, 0xffebc8, 0x9ddaff, 0xfffffb],
  [0x6294ba, 0xb4e3ff, 0x36ffda, 0xa0e8ff],
];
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
function skyline(scene) {
  const textures = Yard.backgrounds.map((name) => {
    const t = new T.TextureLoader().load('assets/' + name + '.webp');
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = T.MirroredRepeatWrapping;
    return t;
  });
  const material = new T.ShaderMaterial({
    uniforms: {
      image: { value: textures[0] },
      choice: { value: 0 },
      top: { value: new T.Color() },
      horizon: { value: new T.Color() },
    },
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D image;uniform float choice;
   uniform vec3 top,horizon;varying vec3 dir;
   void main(){
    vec3 n=normalize(dir);float u=atan(n.x,-n.z)/6.2831853;
    float h=asin(n.y);float t=.544+1.94*h;
    float coord=.177+.48*abs(fract(.27+4.*u)*2.-1.);
    vec3 c=texture2D(image,vec2(coord,min(t,1.))).rgb;
    float blend=smoothstep(.009,.026,u)+1.-smoothstep(-.074,-.04,u);
    float high=smoothstep(.579,.691,t);
    float tile=.42+.195*abs(fract(10.*u)*2.-1.);
    vec3 polar=texture2D(image,vec2(.53+6.46*u,min(t,1.))).rgb;
    vec3 outer=texture2D(image,vec2(tile,min(t,1.))).rgb;
    c=mix(c,mix(polar,outer,blend),high);
    c=mix(c,top,smoothstep(.88,1.09,t));
    if(choice>0.5)c=mix(horizon,top,smoothstep(-.1,.55,h));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(110, 72, 48), material);
  sky.renderOrder = -5;
  scene.add(sky);
  return {
    sky,
    apply(s) {
      const u = material.uniforms;
      u.image.value = textures[s.bg];
      u.choice.value = s.sky;
      u.top.value.set([[0x08124b, 0x258ae4, 0x031735][s.bg], 0x143470, 0x784c8e, 0x020b24][s.sky]);
      u.horizon.value.set([0xc3ceff, 0x94d8ff, 0xffbd9c, 0x19396a][s.sky]);
    },
  };
}
function forest(parent) {
  const p = group(parent);
  let r = 491;
  const random = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 74; i++) {
    const a = (TAU * (i + random())) / 74,
      h = 1 + random() * 1.8;
    if (a > 2.42 && a < 3.63) continue;
    const tree = group(p, (31 + random() * 6) * Math.sin(a), -0.31, (30 + random() * 7) * Math.cos(a));
    tree.scale.set(h * 0.81, h, h * 0.81);
    pine(tree, false, 0, 'far');
  }
  bake(p, false);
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
  return { house, spruce, lights, trees: p };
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
  const sky = skyline(scene);
  const hemi = new T.HemisphereLight(0xfffaff, 0xaec3ff, 1.58),
    sun = new T.DirectionalLight(0xffeff2, 2.22),
    rim = new T.DirectionalLight(0x9fd9ff, 2);
  sun.position.set(-6, 11, 6);
  rim.position.set(6, 5, -10);
  scene.add(hemi, sun, rim);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 44 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 3;
  const grove = group(scene),
    back = forest(grove);
  const floor = new T.Mesh(
    new T.PlaneGeometry(72, 72, 174, 174).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ roughness: 0.71, metalness: 0.032, vertexColors: true })
  );
  floor.receiveShadow = true;
  scene.add(floor);
  const pos = floor.geometry.attributes.position,
    tints = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  floor.geometry.setAttribute('color', tints);
  const sparklePos = new T.BufferAttribute(new Float32Array(2200 * 3), 3);
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute('position', sparklePos),
    new T.PointsMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
      size: 0.028,
      map: spot,
      blending: T.AdditiveBlending,
    })
  );
  scene.add(stars);
  const rails = group(scene);
  let state, signature;
  function apply(s) {
    state = s;
    sky.apply(s);
    const [fog, key, edge, ambient] = themes[s.bg];
    scene.fog = new T.FogExp2(fog, 0.004 + s.fog * 0.00059);
    highlights(s.shimmer);
    for (const light of back.lights) light.material.opacity = s.glow * 0.011;
    hemi.color.set(ambient);
    hemi.intensity = [1.57, 1.89, 1.38][s.bg] * (0.63 + s.light * 0.183);
    sun.color.set(s.tint ? [0, 0xffbb88, 0xffe6aa, 0xfcb6ee, 0x95e6ff, 0xbfbaff][s.tint] : key);
    sun.intensity = [2.12, 2.42, 1.58][s.bg] * (0.42 + s.light * 0.29);
    rim.color.set(edge);
    rim.intensity = 1 + s.shimmer * 0.022;
    floor.material.roughness = [0.71, 0.62, 0.9, 0.13, 0.61, 0.28, 0.84][s.ground];
    floor.material.metalness = [0.016, 0.031, 0.01, 0.16, 0.022, 0.12, 0.021][s.ground];
    const k = [s.landX, s.landZ, s.relief, s.ground, s.depth, s.width, s.bg].join();
    if (signature === k) return;
    signature = k;
    const color = new T.Color(shades[s.ground]);
    if (s.bg === 0) color.multiply(new T.Color(0xc5ceff));
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i),
        h = Space.ground(s, x, z);
      const f = T.MathUtils.smoothstep(
        Math.max(Math.abs(x) - s.width * 0.5, Math.abs(z) - s.depth * 0.5),
        0,
        5
      );
      const texture =
        Math.sin(x * 2 + Math.cos(z * 5)) * 0.026 +
        Math.sin(z * 1.87 + x * 0.8) * 0.026 +
        Math.random() * 0.031;
      const c = color.clone().multiplyScalar(0.92 + texture - 0.11 * f);
      tints.setXYZ(i, c.r, c.g, c.b);
      pos.setY(
        i,
        h * (1 - f) + f * (0.18 * Math.sin(x * 0.71 + z * 0.61) + Math.sin(z * 0.81) * 0.22 - 0.26)
      );
    }
    pos.needsUpdate = tints.needsUpdate = true;
    floor.geometry.computeVertexNormals();
    floor.geometry.computeBoundingSphere();
    for (let i = 0; i < sparklePos.count; i++) {
      const x = (Math.random() - 0.5) * s.width,
        z = (Math.random() - 0.5) * s.depth;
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
    back.house.position.set(s.width * 0.5 + 2.55, -0.17, -s.depth * 0.5 - 9.39);
    grove.scale.set(1, 1, 1);
    back.spruce.scale.set(Math.max(1, s.width / 13), 1, Math.max(1, s.depth / 11));
  }
  function tick(cam, time) {
    sky.sky.position.copy(cam.position);
    back.house.visible = cam.position.dot(back.house.position) < back.house.position.lengthSq() * 0.78;
    for (const tree of back.spruce.children) {
      const pos = tree.getWorldPosition(new T.Vector3());
      tree.visible = cam.position.dot(pos) < pos.lengthSq() * 0.82;
    }
    back.trees.scale.setScalar(Math.max(1, (cam.position.length() + 7) / 29));
    stars.geometry.setDrawRange(0, Math.floor(state.sparkle * 21));
    stars.material.opacity = 0.61 + 0.3 * Math.sin(time * 1.9);
    for (const b of rails.children) b.visible = cam.position.dot(b.position) < b.position.lengthSq();
  }
  return { floor, apply, tick };
}
