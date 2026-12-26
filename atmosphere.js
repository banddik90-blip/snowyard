import * as T from './assets/three.js';

export function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// One continuous sphere, with a single projection of the painted valley at the front.
// The other directions only sample a band of foothills below the moon and sun.
export function skyline(scene, grain) {
  const maps = Yard.backgrounds.map((name) => {
    const t = new T.TextureLoader().load('assets/' + name + '.webp');
    t.colorSpace = T.SRGBColorSpace;
    return t;
  });
  const u = {
    dusk: { value: maps[0] },
    morning: { value: maps[1] },
    polar: { value: maps[2] },
    grain: { value: grain },
    mixTime: { value: new T.Vector3(1, 0, 0) },
    clock: { value: 0 },
    skyStyle: { value: 0 },
    glint: { value: 1 },
    beams: { value: 0.45 },
    topColor: { value: new T.Color() },
    horizon: { value: new T.Color() },
    haze: { value: new T.Color() },
    mist: { value: 0 },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(130, 48, 24),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
      fragmentShader: `
      uniform sampler2D dusk,morning,polar,grain;
      uniform vec3 mixTime,topColor,horizon,haze;
      uniform float clock,skyStyle,glint,beams,mist;
      varying vec3 dir;
      float cloud(vec2 p) { return texture2D(grain,p/256.).r; }
      vec3 painting(vec2 p){
        vec2 drift=vec2(.009*sin(clock*.41+p.y*17.),.008*sin(clock*.3+p.x*24.));
        return mixTime.x*texture2D(dusk,p).rgb + mixTime.y*texture2D(morning,p).rgb +
          mixTime.z*texture2D(polar,p+drift*smoothstep(.66,.79,p.y)).rgb;
      }
      float stars(vec2 p,float seed){
        vec2 id=floor(p);
        vec3 s=texture2D(grain,(id+.5)*.00390625,-8.).rgb;
        vec2 q=abs(fract(p)-.15-.7*s.gb);
        float b=length(q);
        float sharp=exp(-b*b*520.)+.55*exp(-b*22.);
        float star=.48*exp(-min(q.x,q.y)*125.-max(q.x,q.y)*10.);
        float a=smoothstep(.81,1.,s.r);
        return (sharp+star*a)*a*(.79+.41*glint*sin(seed+clock*(1.+s.b*2.)+s.g*73.));
      }
      void main(){
        vec3 d=normalize(dir);
        float h=d.y, t=.544+1.94*h;
        vec2 e=d.xz;
        float day=mixTime.y, aur=mixTime.z, eve=mixTime.x;
        vec3 c=mix(horizon,topColor,smoothstep(.04,.275,h));
        c*=1.-.72*smoothstep(.27,.90,h);
        vec2 wind=e*5.2+vec2(h*7.,clock*.016);
        float fluff=.59*cloud(wind)+.28*cloud(wind*2.7)+.13*cloud(wind*8.);
        c+=mix(vec3(.085,.044,.13),vec3(.69,.45,.24),day)*smoothstep(.42,.85,fluff)
          *(1.-smoothstep(.16,.42,h));
        // Hills run around the horizon on a closed curve. Neither side includes buildings.
        float ridge=.50+.5*sin(dot(e,vec2(12.,9.))+2.7*sin(dot(e,vec2(5.,-4.))));
        float uv=.244+.319*ridge;
        float ht=t+.045*sin(dot(e,vec2(8.,4.)))+.016*sin(dot(e,vec2(13.,-12.)));
        vec3 hills=painting(vec2(uv,clamp(ht,.48,.705)));
        float mountain=1.-smoothstep(.642,.705,ht);
        float front=0.;
        if(skyStyle<.5){
          float x=.437+.54*d.x;
          front=smoothstep(.106,.182,x)*(1.-smoothstep(.646,.69,x))*
            smoothstep(.3,.72,-d.z)*(1.-smoothstep(.928,1.056,t));
          c=mix(c,hills,mountain);
          vec3 original=painting(vec2(clamp(x,.104,.69),clamp(t,.478,.998)));
          c=mix(c,original,front);
        } else {
          c=mix(c,hills*.55+horizon*.14,mountain*.88);
        }
        // Curving semi-transparent curtains. Coordinates are functions of the
        // direction vector rather than longitude, also across the back seam.
        float night=skyStyle<.5 ? 1.-day : (skyStyle>2.5?1.:.28);
        if(aur>.001 && h>.034){
          float f=dot(e,vec2(3.2,2.1));
          float a=.123+.039*sin(f+clock*.12)+.018*sin(dot(e,vec2(11.,-7.))+clock*.22);
          float strands=cloud(e*165.+clock*.34);
          float y=h-a-.01*cloud(e*29.+clock*.16);
          float y2=h-a-.067+.029*sin(e.x*9.+clock*.24);
          float ribbon=exp(-abs(y)*18.)*smoothstep(-.018,.004,y);
          float silk=exp(-abs(y2)*20.)*smoothstep(-.013,.003,y2);
          c+=aur*(1.-.63*front)*(.25+.7*strands)*
            (vec3(.016,.86,.54)*ribbon+vec3(.32,.23,.84)*silk);
        }
        if(night>.001 && h>.04){
          vec2 plane=e/(1.+h);
          float lights=stars(plane*32.,4.)+.58*stars(plane*56.+.27,8.);
          c+=vec3(.91,.93,1.)*lights*night*glint*smoothstep(.047,.105,h);
          float m=mod(clock+20.,27.);
          if(glint>.5 && m<1.38){
            float i=floor((clock+20.)/27.);
            vec2 axis=vec2(cos(i*2.37),sin(i*2.37));
            vec2 head=axis*(.31-m*.37)+vec2(axis.y,-axis.x);
            vec2 delta=vec2(dot(e-head,axis),h-.207+m*.074);
            float tail=length(vec2(delta.y-delta.x*.20,min(0.,delta.x)));
            c+=night*vec3(.72,.86,1.)*smoothstep(.4,.8,dot(e,vec2(axis.y,-axis.x)))*
              exp(-tail*810.-abs(delta.x)*23.)*smoothstep(0.,.17,m)*(1.-smoothstep(.90,1.38,m))*2.;
          }
        }
        if(day>.001 && skyStyle<.5){
          vec2 sun=vec2(d.x+.408,h-.166);
          float r=length(sun);
          float a=atan(sun.y,sun.x);
          float ray=.5+.3*cos(a*13.+clock*.062)+.2*sin(a*23.+clock*.13);
          c+=day*beams*vec3(1.,.75,.41)*smoothstep(.6,.81,-d.z)*
            (exp(-r*3.5)*ray*ray+exp(-r*30.));
        }
        c=mix(c,haze,(.14+.79*mist)*(1.-smoothstep(-.04,.115,h)));
        c=mix(c,haze,1.-smoothstep(-.075,-.01,h));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }
    `,
    })
  );
  sky.renderOrder = 5;
  scene.add(sky);
  const tops = [0x102481, 0x0878e8, 0x021337, 0x143470, 0x784c8e, 0x020b24].map((x) => new T.Color(x));
  const lows = [0xffb5c3, 0xb7e6ff, 0x04718b, 0x95d4ff, 0xffbd9c, 0x274686].map((x) => new T.Color(x));
  function tick(cam, time, s, w) {
    sky.position.copy(cam.position);
    u.mixTime.value.copy(w);
    u.clock.value = time;
    u.skyStyle.value = s.sky;
    u.glint.value = s.twinkle ?? 1;
    u.beams.value = (s.rays ?? 45) / 100;
    u.haze.value.copy(scene.fog.color);
    u.mist.value = s.fog / 100;
    if (s.sky) {
      u.topColor.value.copy(tops[2 + s.sky]);
      u.horizon.value.copy(lows[2 + s.sky]);
    } else {
      blendColor(u.topColor.value, tops, w);
      blendColor(u.horizon.value, lows, w);
    }
  }
  return tick;
}

export function blendColor(target, [a, b, c], w) {
  return target.setRGB(
    a.r * w.x + b.r * w.y + c.r * w.z,
    a.g * w.x + b.g * w.y + c.g * w.z,
    a.b * w.x + b.b * w.y + c.b * w.z
  );
}

export function grainMap() {
  const rand = seeded(74);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d'),
    pixels = ctx.createImageData(256, 256);
  for (let i = 0; i < pixels.data.length; i++) pixels.data[i] = i % 4 === 3 ? 255 : Math.floor(rand() * 256);
  ctx.putImageData(pixels, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function iceMap() {
  const c = document.createElement('canvas'),
    rand = seeded(851);
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = 'black';
  g.fillRect(0, 0, 1024, 1024);
  g.lineCap = 'round';
  function crack(x, y, a, n, thick) {
    for (let i = 0; i < n; i++) {
      const len = (12 + rand() * 53) * thick;
      a += (rand() - 0.5) * 0.81;
      const dx = Math.cos(a) * len,
        dy = Math.sin(a) * len;
      g.beginPath();
      for (const u of [-1024, 0, 1024])
        for (const v of [-1024, 0, 1024]) {
          g.moveTo(x + u, y + v);
          g.lineTo(x + u + dx, y + v + dy);
        }
      g.strokeStyle = 'rgba(255,255,255,' + (0.22 + 0.64 * rand()) + ')';
      g.lineWidth = thick * (1.9 - i / n);
      g.stroke();
      x += dx;
      y += dy;
      if (thick > 0.8 && rand() < 0.36) crack(x, y, a + (rand() < 0.5 ? 1 : -1) * 0.86, 3 + rand() * 5, 0.64);
    }
  }
  for (let j = 0; j < 13; j++) {
    const x = rand() * 1024,
      y = rand() * 1024;
    for (let i = 0; i < 3; i++) crack(x, y, rand() + 2.1 * i, 4 + rand() * 7, 1.08);
  }
  for (let i = 0; i < 1090; i++) {
    g.fillStyle = 'rgba(255,255,255,' + rand() * 0.63 + ')';
    g.beginPath();
    g.arc(rand() * 1024, rand() * 1024, 0.6 + rand() ** 3 * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function snowSurface(grain) {
  const u = {
    grain: { value: grain },
    fissure: { value: iceMap() },
    kind: { value: 0 },
    lamp: { value: new T.Vector3() },
    shade: { value: new T.Color() },
    wet: { value: 0 },
  };
  const material = new T.MeshStandardMaterial({ roughness: 0.72, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader =
      'varying vec3 yardPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n yardPos=position;');
    shader.fragmentShader =
      `
      varying vec3 yardPos;
      uniform sampler2D grain,fissure;
      uniform float kind,wet;
      uniform vec3 lamp,shade;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 p=yardPos.xz;
      vec2 q=vec2(p.x+p.y*.34,p.y-p.x*.34);
      vec3 large=texture2D(grain,q*.006).rgb-.5;
      vec3 small=texture2D(grain,q*.054).rgb-.5;
      vec3 flake=texture2D(grain,p*.37).rgb-.5;
      float shell=1.-step(.4,abs(kind-2.));
      float frost=1.-step(.4,abs(kind-1.));
      float striation=texture2D(grain,q*vec2(.014,.19)+.003*large.xy).r-.5;
      float drift=dot(vec3(large.x,small.y,flake.z),vec3(.11,.12,.17));
      drift+=shell*(.25*striation+.12*large.z)+frost*(.24*small.r+.22*flake.g);
      float vein=0.;
      if(wet>.5){
        vec2 uv=q*.089+large.xy*.0024;
        vein=texture2D(fissure,uv).r+texture2D(fissure,uv*.62+.29).r*.52;
        drift+=.28*large.y+.18*striation-.16;
      }
      diffuseColor.rgb*=shade*(1.+drift);
      vec2 local=p-lamp.xy;
      local=vec2(dot(local,vec2(.868,.497)),dot(local,vec2(-.497,.868)));
      float base=length(max(abs(local)-vec2(2.42,1.92),0.));
      diffuseColor.rgb*=1.-lamp.z*.42*exp(-base*base*.76);
    `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec2 grit=(flake.xy*.075+small.yz*.041+large.zx*.057)*(1.+frost*.75-wet*.59);
      normal=normalize(normal+mat3(viewMatrix)*vec3(grit.x,0.,grit.y));
    `
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float rim=1.-saturate(dot(normal,normalize(vViewPosition)));
      vec2 ray=vec2(abs(local.x)-1.37,local.y-2.79);
      float spill=exp(-dot(ray*vec2(.73,.41),ray*vec2(.73,.41)));
      spill+=.48*exp(-dot(vec2(abs(local.x)-2.84,local.y*.64),vec2(abs(local.x)-2.84,local.y*.64)));
      outgoingLight+=vec3(1.,.452,.092)*spill*lamp.z*(.7+wet*.28);
      outgoingLight+=vec3(.35,.68,.99)*(rim*rim*.104+wet*.24*vein)+vec3(.63,.9,1.)*vein*.42;
      #include <opaque_fragment>
    `
        );
  };
  return { material, u };
}

export function sparkles(scene) {
  const count = 2200;
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const geo = new T.BufferGeometry().setAttribute('position', pos);
  const u = { clock: { value: 0 }, pixel: { value: 1 }, glint: { value: 1 } };
  const stars = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      uniform float clock,pixel,glint;
      varying float flash;
      void main(){
        float phase=fract(dot(position.xz,vec2(7.23,9.34)));
        float pulse=.5+.5*sin(clock*(1.45+phase*1.7)+phase*321.+dot(cameraPosition.xz,vec2(.22,-.12)));
        flash=mix(.14,pow(pulse,19.),glint);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=pixel*clamp((16.+flash*69.)/max(-mv.z,3.),2.,14.);
      }
    `,
      fragmentShader: `
      varying float flash;
      void main(){
        vec2 a=abs(gl_PointCoord-.5)*2.;
        float glow=exp(-dot(a,a)*9.);
        float spike=exp(-min(a.x,a.y)*17.-max(a.x,a.y)*2.)*flash;
        gl_FragColor=vec4(.8,.95,1.,min(1.,glow*(.37+flash)+spike));
      }
    `,
    })
  );
  scene.add(stars);
  return { stars, pos, u };
}
// A ring of irregular, layered spruces. All the treetops share one indexed mesh.
// The low pass in the south keeps the painted valley visible at the home camera.
export function treeline(parent) {
  const pos = [],
    rgb = [],
    id = [],
    rand = seeded(491),
    tau = Math.PI * 2;
  const fir = [0x123a58, 0x125467, 0x174869, 0x234364].map((v) => new T.Color(v));
  const cap = [0xe9f7ff, 0xbfdaff, 0x9abbee, 0xd4eaff].map((v) => new T.Color(v));
  for (let j = 0; j < 196; j++) {
    const layer = j < 114;
    const a = layer ? (tau * (j + rand())) / 114 : (tau * (j - 114 + rand())) / 82;
    const dist = (layer ? 39 : 28) + rand() * 6;
    const x = Math.sin(a) * dist,
      z = Math.cos(a) * dist;
    const pass = T.MathUtils.smoothstep(Math.hypot(Math.sin(a), 1 + Math.cos(a)), 0.28, 0.93);
    const h = (layer ? 6 : 3) + rand() * (layer ? 10 : 6);
    const height = h * (0.146 + 0.854 * pass) * (0.82 + 0.18 * Math.cos(17 * a));
    const r = height * (0.13 + 0.134 * rand());
    const tiers = 4 + Math.floor(rand() * 4);
    const snow = cap[Math.floor(rand() * 4)],
      green = fir[Math.floor(rand() * 4)];
    const tilt = (rand() - 0.5) * 0.11;
    const n = layer ? 10 : 16;
    for (let i = 0; i < tiers; i++) {
      const radius = r * (1 - i / (tiers + 1));
      const y = height * (0.063 + (0.8 * i) / tiers) - 0.54;
      const crown = height * (i === tiers - 1 ? 0.137 + 0.8 / tiers : 1.75 / tiers);
      const rotation = rand() * tau;
      const start = pos.length / 3;
      for (let k = 0; k < n; k++) {
        const angle = rotation + (tau * (k + (rand() - 0.5) * 0.33)) / n;
        const spread = k % 2 ? 0.58 + rand() * 0.21 : 0.83 + rand() * 0.27;
        const dx = Math.cos(angle) * radius * spread,
          dz = Math.sin(angle) * radius * spread;
        const drop = (1 - spread) * 0.27;
        const shade = 0.68 + 0.16 * Math.cos(angle + 1.3) + rand() * 0.13;
        function ring(rad, dy, color, f) {
          pos.push(x + y * tilt + dx * rad, y + crown * dy, z + dz * rad);
          rgb.push(color.r * f, color.g * f, color.b * f);
        }
        ring(0.87, drop - 0.075, green, 0.48);
        ring(1, drop, green, shade);
        ring(0.89, drop + 0.089, snow, shade * 0.68);
        ring(0.67, 0.34 + drop * 0.52, snow, shade);
        ring(0.025, 1, snow, 0.93);
        for (let l = 0; l < 4; l++) {
          const b = start + 5 * k + l,
            c = start + 5 * ((k + 1) % n) + l;
          id.push(b, b + 1, c, c, b + 1, c + 1);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(rgb), 3));
  geo.setIndex(id);
  const trees = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }));
  parent.add(trees);
  return trees;
}
