// Light made by machines: engine plumes, plasma bolts, beams, lightning, muzzle fire, impacts, frost and arrival flashes.
// Everything is a flat strip turned towards the camera, drawn in one go; the shader draws what is burning inside it.
// The WebGPU version of the shader is `glare` in gpu.js. Keep the two the same.
const lum = (() => {
  const MAX = 1500, geo = new T.BufferGeometry(), F = {}, idx = new Uint16Array(MAX * 6);
  for (const [k, n] of [['position', 3], ['uv', 2], ['info', 4], ['hue', 3]]) geo.setAttribute(k, F[k] = new T.BufferAttribute(new Float32Array(MAX * 4 * n), n).setUsage(T.DynamicDrawUsage));
  for (let i = 0; i < MAX; i++) idx.set([0, 1, 2, 2, 1, 3].map(q => q + i * 4), i * 6); geo.setIndex(new T.BufferAttribute(idx, 1));
  const mat = shader('glare', { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time: { value: 0 } },
    vertexShader: 'attribute vec4 info; attribute vec3 hue; varying vec2 vUv; varying vec4 k4; varying vec3 tint; void main(){vUv=uv;k4=info;tint=hue;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vUv; varying vec4 k4; varying vec3 tint; uniform float time;
    float h3(vec3 q){vec3 p=fract(q*.3183+.1)*17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float sq(float x){return x*x;} float bolt(float x,float v,float l,float s,float t){float e=sin(x*3.1416);float y=((ns(vec3(x*l*2.2,floor(t*16.)*7.3,s))-.5)*1.3+(ns(vec3(x*l*7.,floor(t*24.)*3.1,s+9.))-.5)*.5)*e;return .02/(abs(v-y)+.012);}
    void main(){ float x=vUv.x, v=vUv.y*2.-1., s=k4.y, g=k4.z, pw=k4.w, b=0., hot=0.; vec2 u=vec2(x*2.-1.,v); float r=length(u), a=atan(u.y,u.x);
      if(k4.x<.5){ float n=ns(vec3(x*5.-time*13.,v*2.5,s)), w=mix(.34,.13,x)*(.8+.5*n); float d=v/w; b=exp(-d*d)*pow(1.-x,1.5)*(.6+.8*n); float m=pow(.5+.5*cos(x*34.-.6),6.)*exp(-x*3.4); hot=exp(-v*v*90.)*(exp(-x*5.)*1.2+m*.9); b+=exp(-dot(vec2(x*7.,v*1.6),vec2(x*7.,v*1.6)))*.35; b*=smoothstep(0.,.03,x)+.4; }
      else if(k4.x<1.5){ float n=ns(vec3(x*g*3.-time*26.,v*3.,s)), q=x*g*4.-time*30., h=v-.42*sin(q), h2=v+.42*sin(q+.7); hot=exp(-v*v*170.)*1.5; b=exp(-v*v*7.)*.3*(.4+1.2*n)+exp(-h*h*160.)*.55*n+exp(-h2*h2*160.)*.55*(1.-n)+exp(-v*v*40.)*.5; float p=pow(.5+.5*sin(x*g*2.2-time*38.),12.); hot+=p*exp(-v*v*60.)*.9; float e=(1.-smoothstep(.75,1.,abs(v)))*smoothstep(0.,.02,x); b*=e; hot*=e; }
      else if(k4.x<2.5){ float c=bolt(x,v,g,s,time), d=bolt(x,v,g,s+31.,time*.8)*.35; b=(c+d)*.8; hot=pow(c,2.)*.35; float e=sq(1.-min(abs(v),1.))*smoothstep(0.,.04,x)*(1.-smoothstep(.96,1.,x))*(.55+.45*step(.35,h3(vec3(floor(time*21.),s,1.)))); b*=e; hot*=e; }
      else if(k4.x<3.5){ float w=.05+.3*pow(x,2.2)*(1.-smoothstep(.86,1.,x)*.85), d=v/w; b=exp(-d*d)*pow(x,1.7)*(.75+.5*ns(vec3(x*9.+time*20.,v*4.,s))); hot=exp(-d*d*5.)*smoothstep(.45,.82,x)*(1.-smoothstep(.84,.97,x))*1.6; b+=exp(-dot(vec2((x-.86)*3.4,v*1.7),vec2((x-.86)*3.4,v*1.7))*3.)*.3*(1.-smoothstep(.6,1.,abs(v))); b*=1.-smoothstep(.84,.99,x); }
      else if(k4.x<4.5){ float n=ns(vec3(cos(a)*3.,sin(a)*3.,s)), k=pow(n,3.)*1.6+.16, f=1.-g; b=exp(-r/(k*(.35+.9*g))*2.2)*f*f*1.6; hot=exp(-r*r*30.)*f*2.; b*=1.-smoothstep(.6,1.,r); b*=.7; hot*=.7; }
      else if(k4.x<5.5){ float n=ns(vec3(cos(a)*7.,sin(a)*7.,s)), sp=.25+n*.95, fr=sp*(1.-pow(1.-g,2.4)), k=pow(ns(vec3(cos(a)*31.,sin(a)*31.,s+3.)),7.)*8.; b=k*exp(-sq((r-fr)/(.04+.1*(1.-g))))*(1.-g)*1.5; hot=exp(-r*r*(70.+g*120.))*pow(1.-g,3.)*1.5+k*exp(-sq((r-fr)/.05))*(1.-g)*.7; float e=1.-smoothstep(.8,1.,r); b*=e; hot*=e; }
      else if(k4.x<6.5){ float f=(1.-g)*(1.-g); b=(exp(-v*v*500.)*exp(-abs(u.x)*3.2)+exp(-v*v*60.)*exp(-u.x*u.x*30.)*.5)*f*(1.-abs(u.x)); hot=exp(-v*v*1600.)*exp(-abs(u.x)*7.)*f; }
      else if(k4.x<7.5){ float o7=1.-pow(1.-g,2.4), R7=.22+.62*o7, z7=1./(.45+.75*o7), n7=ns(vec3(u*3.*z7,s+g*1.3))*.5+ns(vec3(vec2(u.x*.8-u.y*.6,u.x*.6+u.y*.8)*8.*z7,s+4.-g))*.35+ns(vec3(vec2(u.x*.45+u.y*.89,u.y*.45-u.x*.89)*17.*z7,s+9.+g))*.15; b=smoothstep(0.,1.,n7*1.7-.25-r/R7*.6)*exp(-r*r*2.2)*pow(1.-g,1.6)*.34;
        for(int i=0;i<26;i++){ float q=float(i), h1=h3(vec3(q+1.,s*.37,1.3)), h2=h3(vec3(q+7.,s*.53,4.1)), h4=h3(vec3(q+3.,s*.71,8.7)), w7=6.2832*h1, t7=w7+(h4-.5)*(1.2+7.*g); vec2 c7=vec2(cos(w7),sin(w7))*(.12+.88*h2)*o7*.86, d7=vec2(cos(t7),sin(t7)), z=u-c7; z=vec2(dot(z,d7),d7.x*z.y-d7.y*z.x); float l7=(.02+.11*h4*h4*h4)*(.3+.7*abs(cos(g*(4.+9.*h2)+h1*6.))), e7=abs(z.x+z.y*.5)/l7+abs(z.y)/(l7*(.09+.1*h1)+.003), f7=(1.-smoothstep(.7,1.,e7))*(1.-smoothstep(.55,1.,g+h1*.25)); b+=f7*(z.y>0.?.55:.16); hot+=f7*(z.y>0.?.2:.02)*(.4+h2); }
        float e=1.-smoothstep(.85,1.,r); b*=e; hot*=e; }
      else { float f=1.-g, e=.1+.75*(1.-pow(f,3.)), n=ns(vec3(cos(a)*4.,sin(a)*4.,s+time*2.)), d=(r-e)/(.03+.1*g), k=pow(ns(vec3(cos(a)*15.,sin(a)*15.,s)),4.)*3.; b=exp(-d*d)*(.35+n)*f+k*exp(-r*3.)*f*f*1.3; hot=exp(-r*r*90.)*f*f*1.2; b*=(1.-smoothstep(.8,1.,r))*.6; }
      gl_FragColor=vec4((tint*b+mix(tint,vec3(max(tint.r,max(tint.g,tint.b))),.8)*hot)*pw,1.); }` });
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 4.8; scene.add(mesh);
  const P = F.position.array, U = F.uv.array, I = F.info.array, H = F.hue.array, d = new T.Vector3(), side = new T.Vector3(), RX = new T.Vector3(), RY = new T.Vector3(); let n = 0; const live = [];
  const quad = (kind, ax, ay, az, bx, by, bz, wx, wy, wz, c, s, g, pw) => { if (n >= MAX) return; const p = n * 12, u = n * 8, q = n * 16; P[p] = ax - wx; P[p + 1] = ay - wy; P[p + 2] = az - wz; P[p + 3] = ax + wx; P[p + 4] = ay + wy; P[p + 5] = az + wz; P[p + 6] = bx - wx; P[p + 7] = by - wy; P[p + 8] = bz - wz; P[p + 9] = bx + wx; P[p + 10] = by + wy; P[p + 11] = bz + wz;
    U[u] = U[u + 1] = U[u + 2] = 0; U[u + 3] = 1; U[u + 4] = 1; U[u + 5] = 0; U[u + 6] = U[u + 7] = 1; for (let i = 0; i < 4; i++) { I[q + i * 4] = kind; I[q + i * 4 + 1] = s; I[q + i * 4 + 2] = g; I[q + i * 4 + 3] = pw; H[p + i * 3] = c[0]; H[p + i * 3 + 1] = c[1]; H[p + i * 3 + 2] = c[2]; } n++; };
  const KIND = { plume: 0, beam: 1, arc: 2, bolt: 3, muzzle: 4, impact: 5, streak: 6, frost: 7, gate: 8 };
  const api = {
    // a strip from a to b, w wide on each side; g is its length for beams and arcs
    strip(kind, a, b, w, c, seed = 0, pw = 1, g = 0) { d.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = d.length(); if (l < 1e-4) return; side.set(cam.position.x - a.x, cam.position.y - a.y, cam.position.z - a.z).cross(d); const m = side.length(); if (m < 1e-6) return; side.multiplyScalar(w / m); quad(KIND[kind], a.x, a.y, a.z, b.x, b.y, b.z, side.x, side.y, side.z, c, seed, g || l, pw); },
    // a square facing the camera; age runs from 0 to 1
    spot(kind, o, r, c, seed = 0, age = 0, pw = 1, tallness = 1) { RX.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(r); RY.setFromMatrixColumn(cam.matrixWorld, 1).multiplyScalar(r * tallness); quad(KIND[kind], o.x - RX.x, o.y - RX.y, o.z - RX.z, o.x + RX.x, o.y + RX.y, o.z + RX.z, RY.x, RY.y, RY.z, c, seed, age, pw); },
    // something short-lived that runs by itself
    add(kind, o, r, life, c, pw = 1, tallness = 1) { if (calm || live.length > 220) return; live.push({ kind, x: o.x, y: o.y, z: o.z, r, life, t: 0, c, pw, tallness, seed: Math.random() * 40 }); },
    draw(run) { for (let i = live.length; i--;) { const q = live[i]; q.t += run; if (q.t >= q.life) { live.splice(i, 1); continue; } api.spot(q.kind, q, q.r, q.c, q.seed, q.t / q.life, q.pw, q.tallness); }
      mat.uniforms.time.value = calm ? 0 : clock % 500; for (const k in F) { const a = F[k]; a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * 4 * a.itemSize); a.needsUpdate = true; } } geo.setDrawRange(0, n * 6); mesh.visible = n > 0; api.count = n; n = 0; },
    clear() { live.length = 0; }, count: 0, live,
  };
  return api;
})();
// Where the engines sit on each ship, in the ship's own space: [back, up, side, size].
const ENGINES = {
  scout: [[-.205, .02, .1, .03], [-.205, .02, -.1, .03]], fighter: [[-.27, .005, .072, .034], [-.27, .005, -.072, .034]], tank: [[-.46, -.01, .36, .075], [-.46, -.01, -.36, .075], [-.38, 0, .05, .05], [-.38, 0, -.05, .05]], mini: [[-.135, 0, 0, .032]],
  carrier: [[-.59, 0, .31, .075], [-.59, 0, -.31, .075], [-.54, .03, .09, .055], [-.54, .03, -.09, .055]], boss: [[-.96, 0, .5, .09], [-.96, 0, -.5, .09], [-.97, .01, .3, .12], [-.97, .01, -.3, .12], [-.97, .01, .1, .12], [-.97, .01, -.1, .12]],
};
const FLAME = { scout: [.35, 2.2, 1.9], fighter: [3.2, 1.3, .35], tank: [3.2, 1.1, .25], mini: [3.4, 1.7, .6], carrier: [3.3, 1.5, .45], boss: [3.6, 1.1, .3], cold: [.5, 1.5, 3], ours: [.45, 1.3, 3.6], mend: [.4, 2.8, 1.2], mind: [3, .7, 2.5] };
const LP = new T.Vector3(), LQ = new T.Vector3();
function burn(m, list, c, long, seed, pw = 1) {          // engine plumes behind a ship whose place and heading are in the matrix m
  const e = m.elements, k = Math.hypot(e[0], e[1], e[2]); for (let i = 0; i < list.length; i++) { const [x, y, z, r] = list[i], l = r * long * 1.45 * (.9 + Math.sin(clock * 41 + seed * 7 + i * 2.4) * .1); lum.strip('plume', LP.set(x, y, z).applyMatrix4(m), LQ.set(x - l, y, z).applyMatrix4(m), r * k * 2.1, c, seed + i * 3.7, pw); }
}
