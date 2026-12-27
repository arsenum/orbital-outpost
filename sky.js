// Space: stars, Milky Way, planets and the black hole. Each map's sky is built when it is picked.
const star0 = o => { o.renderOrder = -8; return o; };
const QUAD = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flatScene = new T.Scene(); quad.frustumCulled = false; flatScene.add(quad);
function blit(mat, target) { if (onGPU) return GPU.blit(mat, target); quad.material = mat; gl.setRenderTarget(target); gl.render(flatScene, flatCam); gl.setRenderTarget(null); }
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const world = new T.Group(); scene.add(world); const starlight = new T.Vector3(-.82, .44, .36).normalize(), makeSky = {}, spin = [], cooked = []; let skyKind = "", sky3 = null; { // stars for every map, then one sky per map
  const NOISE = `varying vec2 vUv; float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);} float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;} float pit(vec3 p){vec3 i=floor(p),f=fract(p);float m=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(x,y,z),q=i+g;vec3 o=g+vec3(h3(q),h3(q+31.7),h3(q+77.1))-f;m=min(m,length(o)/(.45+.5*h3(q+5.3)));}return smoothstep(.0,.55,m)+.45*exp(-pow((m-.62)*9.,2.));} vec3 dirOf(vec2 u){float a=u.x*6.28318,b=(u.y-.5)*3.14159;return vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));}`;
  // textures worked out once on the graphics card, from smooth noise
  const fine = Math.min(screen.width, screen.height) > 700 ? 1 : 2;
  const cook = (w, h, body, small) => { if (w > 2048) { w /= fine; h /= fine; } const t = new T.WebGLRenderTarget(w, h, { type: small ? T.UnsignedByteType : T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); t.texture.anisotropy = 8; t.texture.wrapS = T.RepeatWrapping; cooked.push(t); blit(onGPU ? GPU.cook(body, cooked.length) : new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader: NOISE + 'void main(){vec3 d=dirOf(vUv);vec3 c=vec3(0.);' + body + 'gl_FragColor=vec4(c,1.);}' }), t); return t.texture; };
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, p = [], col = [], c = new T.Color();
  for (let i = 0; i < 7000; i++) { const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u); p.push(q * Math.cos(a) * 220, u * 220, q * Math.sin(a) * 220); c.set(['#ffffff', '#ffd9b8', '#bfd8ff'][i % 3]).multiplyScalar(.12 + rnd() ** 6 * 3.2); col.push(c.r, c.g, c.b); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  if (onGPU) world.add(GPU.stars(p, col, 1.5)); else world.add(star0(new T.Points(geo, new T.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, depthWrite: false }))));
  { const p2 = [], c2 = []; for (let i = 0; i < 150; i++) { const u = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - u * u); p2.push(q * Math.cos(a) * 215, u * 215, q * Math.sin(a) * 215); c.set(['#9fc2ff', '#ffffff', '#ffe2b8', '#ffb07a'][i % 4]).multiplyScalar(.6 + rnd() ** 3 * 3); c2.push(c.r, c.g, c.b); }
    const q2 = new T.BufferGeometry(); q2.setAttribute('position', new T.Float32BufferAttribute(p2, 3)); q2.setAttribute('color', new T.Float32BufferAttribute(c2, 3));
    if (onGPU) world.add(GPU.stars(p2, c2, 13, true)); else world.add(new T.Points(q2, new T.PointsMaterial({ size: 11, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: paint(64, 64, q => { const a = q.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, '#fff'); a.addColorStop(.12, 'rgba(255,255,255,.75)'); a.addColorStop(.35, 'rgba(255,255,255,.1)'); a.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = a; q.fillRect(0, 0, 64, 64); }) }))); }
  // the noise repeats in mirror image around the origin, so the dust is taken from a place away from it
  const dust = (a, b) => { const m = new T.Mesh(new T.SphereGeometry(260, 32, 20), new T.MeshBasicMaterial({ side: T.BackSide, depthWrite: false, map: cook(2048, 1024, `vec3 e=d+vec3(3.1,17.3,9.7);float n=fbm(e*2.2+fbm(e*3.)*1.6),m=fbm(e*4.+9.);c=vec3(.0045,.006,.011)+vec3(${a})*pow(smoothstep(.45,.95,n),2.)+vec3(${b})*pow(smoothstep(.42,.9,m*.6+n*.45),2.);
    float o=dot(d,vec3(.6,.48,-.64)), band=exp(-o*o*16.), core=exp(-o*o*90.), lane=smoothstep(.38,.62,fbm(e*vec3(5.)+n*2.)), speck=pow(ns(e*260.),14.)*2.2+pow(ns(e*420.),18.)*2.;
    c+=band*(.35+n)*vec3(.05,.047,.055)*(1.-lane*.75)+core*vec3(.13,.095,.065)*(1.-lane*.9)*(.5+m)+speck*(band*.07+.004)*vec3(.9,.93,1.)*(1.-lane*.6*band);`) })); m.renderOrder = -9; return m; };
  // planets have their own sunlight, so they show a day side, a dusk line and a night side
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const WORLD = 'varying vec2 vUv; varying vec3 n,w,tu; void main(){vUv=uv;n=normalize(mat3(modelMatrix)*normal);tu=mat3(modelMatrix)*vec3(normal.z,0.,-normal.x);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}';
  const globe = (R, map, o = {}) => {
    const m = new T.Mesh(new T.SphereGeometry(R, 96, 64), shader('globe', { vertexShader: WORLD, uniforms: { map: { value: map }, data: { value: o.data || blank }, cloud: { value: o.cloud || blank }, fire: { value: o.fire || blank }, S: { value: starlight }, bump: { value: o.bump || 0 }, rim: { value: new T.Vector3(...(o.rim || [0, 0, 0])) }, drift: { value: 0 }, C: { value: new T.Vector3() }, K: { value: 1 }, ringN: { value: new T.Vector3() }, ring: { value: o.ring || blank }, ringOn: { value: o.ring ? 1 : 0 } }, fragmentShader: `
      uniform sampler2D map,data,cloud,fire,ring; uniform vec3 S,rim,C,ringN; uniform float bump,drift,ringOn,K; varying vec2 vUv; varying vec3 n,w,tu;
      void main(){ vec3 G=normalize(n),N=G,V=normalize(cameraPosition-w); vec4 k=texture2D(data,vUv);
        vec2 px=vec2(1./1536.,0.); float cl=max(length(tu),.08); vec3 tx=tu/max(length(tu),.001);   // relief from the height channel
        float hu=texture2D(data,vUv+px.xy).b-texture2D(data,vUv-px.xy).b, hv=texture2D(data,vUv+px.yx).b-texture2D(data,vUv-px.yx).b;
        N=normalize(G-bump*2.2*(hu*tx/cl+hv*.5*cross(G,tx)));
        float g=dot(G,S), day=smoothstep(-.1,.3,g), lit=max(dot(N,S),0.)*smoothstep(-.05,.12,g);
        if(ringOn>.5){ vec3 P=(w-C)/K; float t=-dot(P,ringN)/dot(S,ringN); if(t>0.){ float r=(length(P+S*t)-19.)/12.; if(r>0.&&r<1.) lit*=1.-.8*texture2D(ring,vec2(r,.5)).a; } }
        vec2 cu=vUv+vec2(drift,0.); float c=texture2D(cloud,cu).r, sh=texture2D(cloud,cu+vec2(-.0035,.0025)).r;
        vec3 col=texture2D(map,vUv).rgb*(lit*2.3*(1.-.6*sh)+.006);
        col+=k.r*(1.-c)*vec3(1.,.86,.65)*pow(max(dot(reflect(-S,N),V),0.),38.)*1.5*day;
        col=mix(col,vec3(1.,.98,.95)*(lit*1.75+.006),c);
        col+=k.g*(1.-c*.8)*vec3(1.,.55,.2)*2.4*(1.-smoothstep(-.12,.12,g));
        col+=texture2D(fire,vUv).rgb*1.7;
        float e=1.-max(dot(G,V),0.); col+=rim*(pow(e,3.)*1.5+e*.12)*day; col+=vec3(1.,.35,.1)*length(rim)*.3*exp(-g*g*60.)*e;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); return m; };
  const haze = (R, rgb) => new T.Mesh(new T.SphereGeometry(R * 1.05, 96, 64), shader('haze', { transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { S: { value: starlight }, tone: { value: new T.Vector3(...rgb.split(',').map(Number)) } }, vertexShader: WORLD, fragmentShader: `uniform vec3 S; varying vec3 n,w; varying vec2 vUv; void main(){vec3 G=normalize(n);float e=-dot(G,normalize(cameraPosition-w)),k=pow(clamp(e*3.1,0.,1.),2.6);gl_FragColor=vec4(vec3(${rgb})*k*1.6*smoothstep(-.25,.45,dot(G,S)),1.);}` }));
  const place3 = (pos, rot, K, ...kids) => { const o = new T.Group(); o.add(...kids); o.scale.setScalar(K); for (const k of kids) if (k.material.uniforms?.K) { k.material.uniforms.K.value = K; k.material.uniforms.C.value.set(...pos); } o.position.set(...pos); o.rotation.set(...rot); return o; };
  const moonAt = (R, x, y, z) => { const m = globe(R, cook(512, 256, 'float f=fbm(d*5.),k=smoothstep(.5,.62,fbm(d*2.3+4.));c=mix(vec3(.42,.4,.37),vec3(.2,.19,.18),k)*(.55+f*.8);'), { bump: .7, data: cook(1024, 512, 'c=vec3(0.,0.,pit(d*5.)*.5+pit(d*11.)*.3+fbm(d*9.)*.25);', true) }); m.position.set(x, y, z); spin.push([m, .022]); return m; };

  makeSky.earth = () => {
    const form = 'float e=fbm(d*1.9+3.)+.3*(fbm(d*6.5)-.5), t=abs(d.y), h=fbm(d*9.+2.), dry=fbm(d*3.+20.), dirt=smoothstep(.505,.526,e), rise=smoothstep(.508,.62,e);';
    const land = globe(17, cook(4096, 2048, form + `
      vec3 sea=mix(vec3(.003,.018,.07),vec3(.01,.12,.2),smoothstep(.43,.51,e)); vec3 soil=mix(vec3(.02,.075,.015),vec3(.34,.23,.11),smoothstep(.44,.6,dry)*smoothstep(.75,.15,t)); soil=mix(soil,vec3(.16,.13,.1),smoothstep(.55,.72,h)); soil*=.55+h;
      c=mix(sea,soil,dirt); c=mix(c,vec3(.8,.86,.92),smoothstep(.84,.9,t+(h-.5)*.2));`), {
      bump: 1.1, rim: [.16, .42, 1], data: cook(4096, 2048, form + 'float town=pow(ns(d*95.),5.)*smoothstep(.5,.66,fbm(d*8.+40.))*3.+pow(ns(d*210.),7.)*smoothstep(.52,.62,fbm(d*8.+40.))*2.; c=vec3((1.-dirt)*step(t,.86),town*dirt*step(t,.8),rise*(.3+h*.85));', true),
      cloud: cook(4096, 2048, 'vec3 q=d*vec3(1.7,3.2,1.7); float a=fbm(q*1.5+vec3(fbm(q*2.1),fbm(q*2.1+9.),0.)*2.4), b=fbm(d*16.); c=vec3(smoothstep(.5,.78,a+(b-.5)*.22)*.96);', true) });
    spin.push([land, .028, .0042]); return [dust('.01,.02,.05', '.015,.02,.03'), place3([0, 0, 0], [-.3, 0, .38], .1, land), place3([0, 0, 0], [0, 0, 0], .1, haze(17, '.25,.55,1.')), moonAt(1.3, -9, 5, -17)];
  };
  makeSky.lava = () => {
    const crack = 'float w=fbm(d*3.)*1.4, r=1.-abs(2.*fbm(d*3.4+w)-1.), r2=1.-abs(2.*fbm(d*8.+w)-1.), hot=smoothstep(.4,.75,fbm(d*1.7+5.));';
    const ball3 = globe(16, cook(2048, 1024, crack + 'float f=fbm(d*14.); c=mix(vec3(.075,.05,.045),vec3(.2,.13,.11),f)*(.7+f);'), { bump: 1, rim: [.8, .16, .04], data: cook(2048, 1024, crack + 'c=vec3(0.,0.,fbm(d*14.)*.7-pow(r,8.)*.5+.5);', true), fire: cook(4096, 2048, crack + 'float k=pow(r,16.)*1.6+pow(r2,22.)*.7; k*=.25+hot*1.3; c=vec3(1.,.2,.025)*k+vec3(1.,.55,.15)*pow(k,3.)*.8+vec3(.35,.03,.0)*hot*.18;') });
    spin.push([ball3, .022]); return [dust('.16,.018,.012', '.05,.02,.035'), place3([-3, 0, 0], [.3, 0, -.3], .1, ball3, haze(16, '1.,.22,.06')), moonAt(.8, 3.6, .1, -.1)];
  };
  // The black hole follows each pixel's light ray backwards as gravity bends it (Schwarzschild metric, lengths in horizon radii).
  // It is drawn into a smaller picture first, because it is the most costly thing on screen.
  makeSky.hole = () => {
    const RS = .4, REACH = 16, spot = new T.Vector3(0, 0, 0), tilt = new T.Vector3(.16, .97, -.1).normalize(), up = new T.Vector3(0, 1, 0), back = dust('.05,.03,.015', '.02,.02,.05'); back.material.color.setScalar(.45);
    const u = { C: { value: spot.clone() }, N: { value: tilt.clone() }, time: { value: 0 }, sky: { value: back.material.map }, turn: { value: 0 }, RS: { value: RS }, REACH: { value: REACH } };
    const shell = new T.SphereGeometry(RS * REACH, 48, 32), at3 = 'varying vec3 w; void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}';
    const rays = new T.Mesh(shell, shader('ray', { uniforms: u, depthTest: false, depthWrite: false, vertexShader: at3, fragmentShader: NOISE.replace('varying vec2 vUv;', '') + `
      varying vec3 w; uniform vec3 C,N; uniform float time,turn; uniform sampler2D sky;
      vec3 heat(float t){ return mix(mix(vec3(.55,.07,.01),vec3(1.,.42,.1),smoothstep(.15,.5,t)),mix(vec3(1.,.8,.5),vec3(.85,.92,1.),smoothstep(.95,1.7,t)),smoothstep(.45,1.,t)); }
      float gas(float a,float r,float t){ float s=a-t*2.6/pow(r,1.5); return fbm(vec3(cos(s)*1.7,sin(s)*1.7,r*2.6))*.62+fbm(vec3(cos(s)*4.5,sin(s)*4.5,r*7.))*.38; }
      vec3 behind(vec3 d){ float c=cos(turn),z=sin(turn); d=vec3(d.x*c-d.z*z,d.y,d.x*z+d.z*c);
        vec3 k=textureLod(sky,vec2(fract(atan(d.z,-d.x)/6.28318),asin(clamp(d.y,-1.,1.))/3.14159+.5),0.).rgb*.3;
        vec3 q=d*70.,i=floor(q),f=fract(q)-.5; float h=h3(i); if(h>.93){ vec3 o=(vec3(h3(i+3.1),h3(i+5.7),h3(i+9.2))-.5)*.6; k+=mix(vec3(1.,.75,.5),vec3(.7,.85,1.),h3(i+1.3))*smoothstep(.13,.0,length(f-o))*pow(h3(i+7.7),3.)*3.; } return k; }
      void main(){
        vec3 v=normalize(w-cameraPosition), p=(cameraPosition-C)/${RS.toFixed(2)}; float b=dot(p,v), far=${REACH.toFixed(1)}, q=b*b-dot(p,p)+far*far; if(q<0.) discard; p+=v*max(0.,-b-sqrt(q));
        vec3 X=normalize(cross(N,vec3(.3,.1,.9))),Y=cross(N,X); float miss=length(cross(p,v)), h2=miss*miss, thru=1.; vec3 c=vec3(0.); bool fell=false;
        p+=v*.05*h3(vec3(gl_FragCoord.xy,1.));
        for(int i=0;i<180;i++){
          float R=length(p); if(R<1.02){fell=true;break;} if(R>far+.5&&dot(p,v)>0.) break;
          float dt=clamp(.08*(R-.7),.025,1.2); float s0=dot(p,N); dt=min(dt,max(.05,abs(s0)*.6+.05));
          v+=-1.5*h2*p/(R*R*R*R*R)*dt; vec3 z=p+v*dt; float s1=dot(z,N);
          if(s0*s1<0.){ vec3 e=mix(p,z,s0/(s0-s1)); float r=length(e);
            if(r>2.6&&r<12.){
              float a=atan(dot(e,Y),dot(e,X)), T=26., t1=mod(time,T), t2=mod(time+T*.5,T), m=abs(t1/T*2.-1.);
              float n=mix(gas(a,r,t1),gas(a+2.,r,t2),m); n=pow(clamp(n*1.75,0.,1.6),2.4);
              float edge=smoothstep(2.6,3.15,r)*pow(1.-smoothstep(3.2,12.,r),1.5), beta=sqrt(.5/(r-1.));
              float g=sqrt(max(.02,1.-1.5/r))/(1.-beta*dot(normalize(cross(N,e)),-normalize(v)));   // redshift and beaming: the side coming at you is brighter and whiter
              float hot=pow(3./r,.7)*g*.95; c+=thru*heat(hot)*edge*(.12+n)*pow(g,3.)*2.6; thru*=1.-clamp(edge*(.35+n*.6),0.,.94);
            } }
          p=z; }
        if(!fell) c+=thru*behind(normalize(v));
        gl_FragColor=vec4(min(c,vec3(14.)),1.-smoothstep(far*.72,far*.98,miss)); }` }));
    const lab = new T.Scene(); lab.add(rays); const shot3 = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }); cooked.push(shot3);
    const view3 = new T.Mesh(shell, shader('view', { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, uniforms: { t: { value: shot3.texture }, size: { value: new T.Vector2() } }, vertexShader: at3, fragmentShader: 'uniform sampler2D t; uniform vec2 size; void main(){gl_FragColor=texture2D(t,gl_FragCoord.xy/size);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); view3.position.copy(spot); view3.renderOrder = -7;
    const core = new T.Mesh(new T.SphereGeometry(RS * 2.3, 32, 20), new T.MeshBasicMaterial({ colorWrite: false })); core.renderOrder = -6;   // hides things that pass behind the shadow
    spin.push([{ tick() {
      const k = !bloom ? .35 : fine === 1 ? .7 : .55, W3 = Math.round(cv.width * k), H3 = Math.round(cv.height * k); if (shot3.width !== W3 || shot3.height !== H3) shot3.setSize(W3, H3);
      view3.material.uniforms.size.value.set(cv.width, cv.height); u.time.value = calm ? 0 : clock; rays.position.copy(u.C.value); gl.setRenderTarget(shot3); gl.render(lab, cam); gl.setRenderTarget(null);
    } }, 0]);
    return [back, view3, core, moonAt(.9, -12, 5, -16)];
  };
  makeSky.giant = () => {
  const planet = globe(15, cook(4096, 2048, `
    float w=fbm(d*3.)-.5, y=d.y+w*.09, b=fbm(vec3(d.x*.5,y*11.,d.z*.5)), f=fbm(vec3(d.x*4.,y*46.,d.z*4.)+w*3.), q=ns(vec3(2.,y*7.,1.));
    c=mix(vec3(.42,.1,.03),vec3(.86,.42,.16),smoothstep(.25,.7,b)); c=mix(c,vec3(.95,.72,.45),smoothstep(.52,.8,q)*.75); c*=.72+f*.6;
    vec2 e=(vUv-vec2(.62,.4))*vec2(9.,22.); float r=length(e+w*.7), a=atan(e.y,e.x); c=mix(c,mix(vec3(.55,.13,.05),vec3(.9,.45,.22),.5+.5*sin(r*13.+a*2.)),smoothstep(1.,.65,r)); c*=mix(.55,1.,smoothstep(1.,.55,abs(d.y)));`), { rim: [.5, .26, .12], ring: blank });
  const rg = new T.RingGeometry(19, 31, 96, 1), uv = rg.attributes.uv, rp = rg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.hypot(rp.getX(i), rp.getY(i)) - 19) / 12, .5);
  const grain = paint(1024, 4, q => { q.clearRect(0, 0, 1024, 4); let v = .5; for (let x = 0; x < 1024; x++) { v = Math.max(.08, Math.min(.95, v + (rnd() - .5) * .16)); const t = x / 1024, gapA = t > .6 && t < .66 ? .06 : 1, ends = Math.min(1, t * 9, (1 - t) * 6); q.fillStyle = `rgba(${235 - t * 50},${200 - t * 40},${165 - t * 10},${v * .9 * gapA * ends})`; q.fillRect(x, 0, 1, 4); } });
  const halo = new T.Mesh(rg, shader('halo', { side: T.DoubleSide, transparent: true, depthWrite: false, vertexShader: WORLD, uniforms: { map: { value: grain }, S: { value: starlight }, C: planet.material.uniforms.C, K: planet.material.uniforms.K }, fragmentShader: 'uniform sampler2D map; uniform vec3 S,C; uniform float K; varying vec2 vUv; varying vec3 n,w; void main(){vec4 k=texture2D(map,vUv);vec3 P=(w-C)/K;float a=dot(P,S),o=length(P-S*a),e=.6+max(-a,0.)*.13;k.rgb*=mix(1.,mix(.17,1.,smoothstep(14.4-e,14.6+e,o)),1.-smoothstep(-3.,0.,a));gl_FragColor=vec4(k.rgb*1.15,k.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); halo.rotation.x = -Math.PI / 2;
  const pose = [0, 0, 0], tip = new T.Euler(.35, 0, -.42); { const u = planet.material.uniforms; u.ring.value = grain; u.ringOn.value = 1; u.ringN.value.set(0, 1, 0).applyEuler(tip); } 
  spin.push([planet, .032]); return [dust('.12,.045,.02', '.012,.05,.07'), place3(pose, [.35, 0, -.42], .1, planet, haze(15, '1.,.5,.22'), halo), moonAt(1.1, 11, 4, -15)];
  };
}

skyKind = "";
function showSky(kind) {                 // holds one sky at a time and frees the last one's textures
  if (kind === skyKind) return;
  if (sky3) { world.remove(sky3); sky3.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  for (const t of cooked) t.dispose(); cooked.length = spin.length = 0;
  sky3 = new T.Group(); sky3.add(...makeSky[kind]()); world.add(sky3); skyKind = kind;
}
