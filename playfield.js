import * as T from './assets/three.js';
import { spot } from './land.js';

// Transient effects deliberately have no references in the saved document.
export function playfield(world) {
  const gridGeometry = new T.PlaneGeometry(1, 1, 112, 88).rotateX(-Math.PI / 2);
  const grid = new T.Mesh(
    gridGeometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 lawn;
    void main(){lawn=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 lawn;
    float line(vec2 u){
      vec2 d=abs(fract(u-.5)-.5)/max(fwidth(u),vec2(.0001));
      return 1.-smoothstep(.1,1.,min(d.x,d.y));
    }
    void main(){
      float alpha=(.24*line(lawn*4.)+.24*line(lawn))*(1.-smoothstep(.09,.24,length(fwidth(lawn))));
      gl_FragColor=vec4(.11,.29,.57,alpha);
    }`,
    })
  );
  let layout = '';
  grid.visible = false;
  const treat = new T.Group();
  function cone(top, bottom, height, color, x, y, z) {
    const c = new T.Mesh(
      new T.CylinderGeometry(top, bottom, height, 12),
      new T.MeshStandardMaterial({ color, roughness: 0.7 })
    );
    c.position.set(x, y, z);
    c.castShadow = true;
    treat.add(c);
    return c;
  }
  cone(0.119, 0.017, 0.49, 0xff6911, 0, 0.225, 0);
  for (let i = -1; i <= 1; i++) cone(0.055, 0.016, 0.28, 0x65b838, i * 0.054, 0.57, 0).rotation.z = -i * 0.44;
  const ring = new T.Mesh(
    new T.RingGeometry(0.36, 0.39, 56).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xf58f2c, transparent: true })
  );
  const dustGeometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(48 * 3), 3);
  dustGeometry.setAttribute('position', positions);
  const dust = new T.Points(
    dustGeometry,
    new T.PointsMaterial({ color: 0xffffff, size: 0.137, map: spot, transparent: true, depthWrite: false })
  );
  dust.frustumCulled = false;
  world.add(grid, treat, ring, dust);
  let expire = 0,
    born = -1;
  function clear() {
    expire = 0;
    born = -1;
    treat.visible = ring.visible = dust.visible = false;
  }
  clear();
  return {
    grid,
    clear,
    arrange(s, on) {
      grid.visible = on;
      if (!on) return;
      const key = [s.width, s.depth, s.relief, s.landX, s.landZ].join();
      if (layout === key) return;
      layout = key;
      const pos = gridGeometry.attributes.position,
        uv = gridGeometry.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = (uv.getX(i) - 0.5) * s.width,
          z = (0.5 - uv.getY(i)) * s.depth;
        pos.setXYZ(i, x, Space.ground(s, x, z) + 0.013, z);
      }
      pos.needsUpdate = true;
      gridGeometry.computeBoundingSphere();
    },
    entice(at, time) {
      expire = time + 12;
      treat.position.copy(at);
      treat.rotation.z = 0.35;
      ring.position.copy(at);
      ring.position.y += 0.028;
      ring.visible = treat.visible = true;
    },
    burst(at, time) {
      dust.visible = true;
      dust.position.copy(at);
      born = time;
    },
    step(time) {
      if (expire > 0) {
        ring.visible = treat.visible = time < expire;
        ring.scale.setScalar(1 + ((expire - time) % 1) * 0.52);
        ring.material.opacity = 1 - ((expire - time) % 1) * 0.72;
        if (!treat.visible) expire = 0;
      }
      if (!dust.visible) return;
      const t = (time - born) / 0.7;
      if (t >= 1) {
        dust.visible = false;
        return;
      }
      for (let i = 0; i < 48; i++) {
        const a = i * 2.4,
          r = t * (0.35 + (i % 7) * 0.15);
        positions.setXYZ(i, Math.sin(a) * r, t * (0.11 + (i % 11) * 0.151 - 2 * t), Math.cos(a) * r);
      }
      positions.needsUpdate = true;
      dust.material.opacity = 1 - t * t;
    },
  };
}
