// The WebGPU path. Loaded only when the browser has WebGPU: the same scene, with shaders in WGSL
// and particles that the graphics card moves itself, pulled by the gravity of planets and black holes.
const GPU = (() => {
  const L = THREE.TSL, { uniform, texture, sampler, wgslFn, wgsl, varying, Fn, If, instanceIndex, instancedArray, vec3, vec4, float } = L;
  const NOISE = wgsl(`
fn ss(a:f32,b:f32,x:f32)->f32{let t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
fn h3(q:vec3f)->f32{let p=fract(q*.3183+.1)*17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
fn ns(x:vec3f)->f32{let i=floor(x);var f=fract(x);f=f*f*(3.-2.*f);let o=vec2f(1.,0.);return mix(mix(mix(h3(i),h3(i+o.xyy),f.x),mix(h3(i+o.yxy),h3(i+o.xxy),f.x),f.y),mix(mix(h3(i+o.yyx),h3(i+o.xyx),f.x),mix(h3(i+o.yxx),h3(i+o.xxx),f.x),f.y),f.z);}
fn fbm(q:vec3f)->f32{var p=q;var a=.5;var s=0.;for(var i=0;i<6;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
fn pit(p:vec3f)->f32{let i=floor(p);let f=fract(p);var m=9.;for(var x=-1;x<2;x++){for(var y=-1;y<2;y++){for(var z=-1;z<2;z++){let g=vec3f(f32(x),f32(y),f32(z));let q=i+g;let o=g+vec3f(h3(q),h3(q+31.7),h3(q+77.1))-f;m=min(m,length(o)/(.45+.5*h3(q+5.3)));}}}let k=(m-.62)*9.;return ss(0.,.55,m)+.45*exp(-k*k);}
fn sq(x:f32)->f32{return x*x;}
fn jolt3(x:f32,v:f32,l:f32,s:f32,t:f32)->f32{let e=sin(x*3.1416);let y=((ns(vec3f(x*l*2.2,floor(t*16.)*7.3,s))-.5)*1.3+(ns(vec3f(x*l*7.,floor(t*24.)*3.1,s+9.))-.5)*.5)*e;return .02/(abs(v-y)+.012);}
fn dirOf(u:vec2f)->vec3f{let a=u.x*6.28318;let b=(u.y-.5)*3.14159;return vec3f(cos(a)*cos(b),sin(b),sin(a)*cos(b));}`);
  // the surface recipes are short GLSL statements; this rewrites them as WGSL
  const cut = (s, c) => { const out = []; let n = 0, w = ''; for (const q of s) { if (q === '(') n++; if (q === ')') n--; if (q === c && !n) { out.push(w); w = ''; } else w += q; } if (w.trim()) out.push(w); return out; };
  const G = s => cut(s, ';').map(q => { const m = q.match(/^\s*(float|vec[234])\s+(\w+\s*=[^]*)$/); return m ? cut(m[2], ',').map(v => 'var ' + v.trim()).join(';') : q; }).join(';\n').replace(/\bvec([234])\(/g, 'vec$1f(').replace(/\bsmoothstep\(/g, 'ss(').replace(/\batan\(/g, 'atan2(') + ';';
  const CODE = {                         // body of each fragment shader; arguments are listed by shader() below
    globe: `let Gn=normalize(n);let V=normalize(eye-w);let k=textureSample(data,data_s,vUv);
      let px=vec2f(1./1536.,0.);let cl=max(length(tu),.08);let tx=tu/max(length(tu),.001);
      let hu=textureSample(data,data_s,vUv+px.xy).b-textureSample(data,data_s,vUv-px.xy).b;let hv=textureSample(data,data_s,vUv+px.yx).b-textureSample(data,data_s,vUv-px.yx).b;
      let cu=vUv+vec2f(drift,0.);let c=textureSample(cloud,cloud_s,cu).r;let sh=textureSample(cloud,cloud_s,cu+vec2f(-.0035,.0025)).r;let base=textureSample(map,map_s,vUv).rgb;let hot=textureSample(fire,fire_s,vUv).rgb;
      let N=normalize(Gn-bump*2.2*(hu*tx/cl+hv*.5*cross(Gn,tx)));let g=dot(Gn,S);let day=ss(-.1,.3,g);var lit=max(dot(N,S),0.)*ss(-.05,.12,g);
      let P=(w-C)/K;let t=-dot(P,ringN)/dot(S,ringN);let rr=(length(P+S*t)-19.)/12.;let shade=textureSampleLevel(ring,ring_s,vec2f(rr,.5),0.).a;if(ringOn>.5&&t>0.&&rr>0.&&rr<1.){lit*=1.-.8*shade;}
      var col=base*(lit*2.3*(1.-.6*sh)+.006);col+=k.r*(1.-c)*vec3f(1.,.86,.65)*pow(max(dot(reflect(-S,N),V),0.),38.)*1.5*day;col=mix(col,vec3f(1.,.98,.95)*(lit*1.75+.006),c);
      col+=k.g*(1.-c*.8)*vec3f(1.,.55,.2)*2.4*(1.-ss(-.12,.12,g));col+=hot*1.7;
      let e=1.-max(dot(Gn,V),0.);col+=rim*(pow(e,3.)*1.5+e*.12)*day;col+=vec3f(1.,.35,.1)*length(rim)*.3*exp(-g*g*60.)*e;return vec4f(col,1.);`,
    haze: `let Gn=normalize(n);let e=-dot(Gn,normalize(eye-w));let k=pow(clamp(e*3.1,0.,1.),2.6);return vec4f(tone*k*1.6*ss(-.25,.45,dot(Gn,S)),1.);`,
    halo: `let k=textureSample(map,map_s,vUv);let P=(w-C)/K;let a=dot(P,S);let o=length(P-S*a);let e=.6+max(-a,0.)*.13;let m=mix(1.,mix(.17,1.,ss(14.4-e,14.6+e,o)),1.-ss(-3.,0.,a));return vec4f(k.rgb*m*1.15,k.a);`,
    view: `return textureSampleLevel(t,t_s,suv,0.);`,
    line: `let d=vUv.x*len;let b=fract(vUv.y);let f=fract(d*.16-time*.13+b*37.);let dash=ss(0.,.8,f)*(1.-ss(.86,1.,f))*step(1.,vUv.y);var hit=0.;if(spot.w>0.){hit=(1.-ss(spot.w-.06,spot.w+.06,distance(o,spot.xyz)))*step(1.,vUv.y);}var k=col*(.5+dash*1.1)*pw;k=mix(k,(col*.4+vec3f(.35,.6,.9))*(.7+dash*1.3)*(.25+.75*pw),hit);return vec4f(k*b*ss(0.,.06,vUv.x)*(1.-ss(.97,1.,vUv.x)),1.);`,
    grid: `let r=length(o.xz);let a=atan2(o.z,o.x)/6.28318*24.;let p=vec2f(r*.5,a);let f=abs(fract(p-.5)-.5)/fwidth(p);let q=(1.-min(f,vec2f(1.)))*vec2f(.5,.35*step(2.,r));return vec4f(vec3f(.22,.42,.7)*max(q.x,q.y)*.32*(1.-ss(5.,16.,r)),1.);`,
    glare: `var x=vUv.x; var v=vUv.y*2.-1.; var s=info.y; var g=info.z; var pw=info.w; var b=0.; var hot=0.; var u=vec2f(x*2.-1.,v); var r=length(u); var a=atan2(u.y,u.x);       if(info.x<.5){ var n=ns(vec3f(x*5.-time*13.,v*2.5,s)); var w=mix(.34,.13,x)*(.8+.5*n); var d=v/w; b=exp(-d*d)*pow(1.-x,1.5)*(.6+.8*n); var m=pow(.5+.5*cos(x*34.-.6),6.)*exp(-x*3.4); hot=exp(-v*v*90.)*(exp(-x*5.)*1.2+m*.9); b+=exp(-dot(vec2f(x*7.,v*1.6),vec2f(x*7.,v*1.6)))*.35; b*=ss(0.,.03,x)+.4; }       else if(info.x<1.5){ var n=ns(vec3f(x*g*3.-time*26.,v*3.,s)); var q=x*g*4.-time*30.; var h=v-.42*sin(q); var h2=v+.42*sin(q+.7); hot=exp(-v*v*170.)*1.5; b=exp(-v*v*7.)*.3*(.4+1.2*n)+exp(-h*h*160.)*.55*n+exp(-h2*h2*160.)*.55*(1.-n)+exp(-v*v*40.)*.5; var p=pow(.5+.5*sin(x*g*2.2-time*38.),12.); hot+=p*exp(-v*v*60.)*.9; var e=(1.-ss(.75,1.,abs(v)))*ss(0.,.02,x); b*=e; hot*=e; }       else if(info.x<2.5){ var c=jolt3(x,v,g,s,time); var d=jolt3(x,v,g,s+31.,time*.8)*.35; b=(c+d)*.8; hot=pow(c,2.)*.35; var e=sq(1.-min(abs(v),1.))*ss(0.,.04,x)*(1.-ss(.96,1.,x))*(.55+.45*step(.35,h3(vec3f(floor(time*21.),s,1.)))); b*=e; hot*=e; }       else if(info.x<3.5){ var w=.05+.3*pow(x,2.2)*(1.-ss(.86,1.,x)*.85); var d=v/w; b=exp(-d*d)*pow(x,1.7)*(.75+.5*ns(vec3f(x*9.+time*20.,v*4.,s))); hot=exp(-d*d*5.)*ss(.45,.82,x)*(1.-ss(.84,.97,x))*1.6; b+=exp(-dot(vec2f((x-.86)*3.4,v*1.7),vec2f((x-.86)*3.4,v*1.7))*3.)*.3*(1.-ss(.6,1.,abs(v))); b*=1.-ss(.84,.99,x); }       else if(info.x<4.5){ var n=ns(vec3f(cos(a)*3.,sin(a)*3.,s)); var k=pow(n,3.)*1.6+.16; var f=1.-g; b=exp(-r/(k*(.35+.9*g))*2.2)*f*f*1.6; hot=exp(-r*r*30.)*f*2.; b*=1.-ss(.6,1.,r); b*=.7; hot*=.7; }       else if(info.x<5.5){ var n=ns(vec3f(cos(a)*7.,sin(a)*7.,s)); var sp=.25+n*.95; var fr=sp*(1.-pow(1.-g,2.4)); var k=pow(ns(vec3f(cos(a)*31.,sin(a)*31.,s+3.)),7.)*8.; b=k*exp(-sq((r-fr)/(.04+.1*(1.-g))))*(1.-g)*1.5; hot=exp(-r*r*(70.+g*120.))*pow(1.-g,3.)*1.5+k*exp(-sq((r-fr)/.05))*(1.-g)*.7; var e=1.-ss(.8,1.,r); b*=e; hot*=e; }       else if(info.x<6.5){ var f=(1.-g)*(1.-g); b=(exp(-v*v*500.)*exp(-abs(u.x)*3.2)+exp(-v*v*60.)*exp(-u.x*u.x*30.)*.5)*f*(1.-abs(u.x)); hot=exp(-v*v*1600.)*exp(-abs(u.x)*7.)*f; }       else if(info.x<7.5){ var o7=1.-pow(1.-g,2.4); var R7=.22+.62*o7; var z7=1./(.45+.75*o7); var n7=ns(vec3f(u*3.*z7,s+g*1.3))*.5+ns(vec3f(vec2f(u.x*.8-u.y*.6,u.x*.6+u.y*.8)*8.*z7,s+4.-g))*.35+ns(vec3f(vec2f(u.x*.45+u.y*.89,u.y*.45-u.x*.89)*17.*z7,s+9.+g))*.15; b=ss(0.,1.,n7*1.7-.25-r/R7*.6)*exp(-r*r*2.2)*pow(1.-g,1.6)*.34; for(var i=0;i<26;i++){ var q=f32(i); var h1=h3(vec3f(q+1.,s*.37,1.3)); var h2=h3(vec3f(q+7.,s*.53,4.1)); var h4=h3(vec3f(q+3.,s*.71,8.7)); var w7=6.2832*h1; var t7=w7+(h4-.5)*(1.2+7.*g); var c7=vec2f(cos(w7),sin(w7))*(.12+.88*h2)*o7*.86; var d7=vec2f(cos(t7),sin(t7)); var z=u-c7; z=vec2f(dot(z,d7),d7.x*z.y-d7.y*z.x); var l7=(.02+.11*h4*h4*h4)*(.3+.7*abs(cos(g*(4.+9.*h2)+h1*6.))); var e7=abs(z.x+z.y*.5)/l7+abs(z.y)/(l7*(.09+.1*h1)+.003); var f7=(1.-ss(.7,1.,e7))*(1.-ss(.55,1.,g+h1*.25)); b+=f7*select(.16,.55,z.y>0.); hot+=f7*select(.02,.2,z.y>0.)*(.4+h2); } var e=1.-ss(.85,1.,r); b*=e; hot*=e; }       else { var f=1.-g; var e=.1+.75*(1.-pow(f,3.)); var n=ns(vec3f(cos(a)*4.,sin(a)*4.,s+time*2.)); var d=(r-e)/(.03+.1*g); var k=pow(ns(vec3f(cos(a)*15.,sin(a)*15.,s)),4.)*3.; b=exp(-d*d)*(.35+n)*f+k*exp(-r*3.)*f*f*1.3; hot=exp(-r*r*90.)*f*f*1.2; b*=(1.-ss(.8,1.,r))*.6; } return vec4f((hue*b+mix(hue,vec3f(max(hue.r,max(hue.g,hue.b))),.8)*hot)*pw,1.);`,
    fire: `let u=vUv*2.-1.;let r=length(u);let age=info.y;if(r>=1.){discard;}
      if(info.w>.5&&info.w<1.5){let e=.12+.8*(1.-pow(1.-age,2.6));let a=atan2(u.y,u.x);let n=ns(vec3f(cos(a)*5.,sin(a)*5.,info.x))*.6+ns(vec3f(cos(a)*17.,sin(a)*17.,info.x+age))*.4;let d=(r-e)/(.014+.03*age);let b=exp(-d*d)+step(r,e)*exp((r-e)*9.)*.1*n;let c=mix(mix(vec3f(1.,.42,.12),vec3f(.2,.55,1.),info.z),vec3f(1.),exp(-d*d)*.6);return vec4f(c*b*(.4+n*1.3)*pow(1.-age,1.6)*2.6,0.);}
      if(info.w<.5){let pick=select(floor(fract(info.x*7.13)*2.),2.,info.z>.5);let turn=info.x*2.7;let cs=cos(turn);let sn=sin(turn);let at=min(age,.999)*31.;let f0=floor(at);var v=vec2f(cs*u.x-sn*u.y,sn*u.x+cs*u.y);if(fract(info.x*3.7)>.5){v.x=-v.x;}v=clamp(v*.5+.5,vec2f(.004),vec2f(.996));let f1=min(f0+1.,31.);
        let A=textureSampleLevel(sheet,sheet_s,(vec2f(f0%8.,floor(f0/8.)+pick*4.)+v)/vec2f(8.,12.),0.).rgb;let B=textureSampleLevel(sheet,sheet_s,(vec2f(f1%8.,floor(f1/8.)+pick*4.)+v)/vec2f(8.,12.),0.).rgb;let c=mix(A,B,at-f0);let m=max(c.r,max(c.g,c.b));var l=pow(c,vec3f(2.2));
        if(info.z>.5){l=select(l*1.5,vec3f(dot(l,vec3f(.3,.5,.2)))*vec3f(.62,1.1,1.75)*1.7,info.z<1.5);}return vec4f(l*(.75+1.5*m*m*m*m*exp(-age*5.)),select(ss(.2,.95,m)*.85,ss(.03,.5,m)*.9,info.z>.5));}
      let R=.3+.5*(1.-pow(1.-age,3.));let top=sqrt(max(0.,1.-r*r));var T=1.;var C=vec3f(0.);
      for(var i=0;i<${PUFF};i++){let q=vec3f(u,top*(.92-f32(i)*${(2 / PUFF).toFixed(4)}));let l=length(q);if(T<.03){break;}if(l>R*1.47){continue;}let o=q/max(l,.01);let s=q*(2.6/R)-o*age*1.6+info.x;let n=ns(s)*.55+ns(s*2.3+4.)*.29+ns(s*5.1+9.)*.16;
        let d=clamp((R*(.42+1.05*n)-l)*7.,0.,1.)*(1.-ss(.2,1.,age+(1.-n)*.35-.12))*${(3 / PUFF).toFixed(4)};if(d<.01){continue;}
        let t=clamp(.55-age*2.6+(n-.5)*1.2-l/R*.3,0.,1.6);var hot=mix(vec3f(.9,.09,.01),vec3f(1.,.42,.08),ss(.15,.6,t))*t*t*3.2+vec3f(1.,.8,.5)*ss(.75,1.5,t)*5.;hot=mix(hot,vec3f(.15,.55,1.)*t*t*3.+vec3f(.7,.9,1.)*ss(.7,1.4,t)*5.,info.z);
        hot+=vec3f(.05,.042,.04)*(.5+.8*max(0.,dot(o,normalize(vec3f(-.6,.7,.5)))));C+=T*d*.5*hot;T*=1.-d*.5;}
      return vec4f(C,1.-T);`,
    dome: `let e=1.-abs(dot(normalize(n),normalize(eye-w)));return vec4f(col*(pow(e,7.)*.8+pow(e,2.)*.07+.012),1.);`,
    bright: `var c=vec3f(0.);for(var i=-1;i<2;i+=2){for(var j=-1;j<2;j+=2){c+=min(textureSampleLevel(t,t_s,suv+vec2f(f32(i),f32(j))*px,0.).rgb,vec3f(14.));}}c*=.25;let m=max(c.r,max(c.g,c.b));return vec4f(c*max(0.,m-cut)/max(m,.001),1.);`,
    blur: `var c=textureSampleLevel(t,t_s,suv,0.).rgb*.227;c+=(textureSampleLevel(t,t_s,suv+px*1.385,0.).rgb+textureSampleLevel(t,t_s,suv-px*1.385,0.).rgb)*.316;c+=(textureSampleLevel(t,t_s,suv+px*3.231,0.).rgb+textureSampleLevel(t,t_s,suv-px*3.231,0.).rgb)*.0703;return vec4f(c,1.);`,
    lens: `let v=suv-.5;let r=dot(v,v);var bend=vec2f(0.);let W=array<vec4f,3>(w0,w1,w2);for(var i=0;i<3;i++){let q=(suv-W[i].xy)*vec2f(asp,1.);let l=length(q);let d=(l-W[i].z)/(.012+W[i].z*.16);bend-=q/max(l,.001)*exp(-d*d)*W[i].w/vec2f(asp,1.);}let at=suv+bend;let o=v*r*.0045+bend*.05;var k=vec3f(textureSample(t,t_s,at+o).r,textureSample(t,t_s,at).g,textureSample(t,t_s,at-o).b);let dp=1.2/vec2f(textureDimensions(deep));var m=0.;for(var i=-1;i<2;i++){for(var j=-1;j<2;j++){m+=ss(.22,.8,abs(textureSampleLevel(deep,deep_s,suv+vec2f(f32(i),f32(j))*dp,0.).r*100.-focus)/focus);}}k=mix(k,textureSample(blurred,blurred_s,suv).rgb,dof*m/9.);
      k+=textureSample(a,a_s,suv).rgb*.22+textureSample(b,b_s,suv).rgb*.26+textureSample(c,c_s,suv).rgb*.26+textureSample(d,d_s,suv).rgb*.24+textureSample(e,e_s,suv).rgb*.2+textureSample(s,s_s,suv).rgb*vec3f(.35,.55,1.)*.22;
      if(rays.z>.001){var g=vec3f(0.);let st=(rays.xy-suv)/18.;var p2=suv;var f=1.;for(var i=0;i<16;i++){p2+=st;g+=textureSampleLevel(c,c_s,p2,0.).rgb*f;f*=.93;}k+=g*vec3f(1.,.8,.58)*rays.z*exp(-dot((rays.xy-suv)*vec2f(asp,1.),(rays.xy-suv)*vec2f(asp,1.))*2.6);}
      let y=dot(k,vec3f(.3,.59,.11));k=max(vec3f(0.),mix(vec3f(y),k,1.14))*mix(vec3f(.84,1.02,1.2),vec3f(1.05,1.,.94),ss(0.,.5,y));k*=1.-r*.95;
      k/=.6;k=vec3f(dot(k,vec3f(.59719,.35458,.04823)),dot(k,vec3f(.076,.90834,.01566)),dot(k,vec3f(.0284,.13383,.83777)));k=(k*(k+.0245786)-.000090537)/(k*(.983729*k+.432951)+.238081);
      k=clamp(vec3f(dot(k,vec3f(1.60475,-.53108,-.07367)),dot(k,vec3f(-.10208,1.10813,-.00605)),dot(k,vec3f(-.00327,-.07276,1.07602))),vec3f(0.),vec3f(1.));
      k=select(1.055*pow(k,vec3f(.41666))-.055,k*12.92,k<=vec3f(.0031308));
      var p=fract((frag+fract(time)*91.)*vec2f(.12334,.45621));p+=dot(p,p+45.32);return vec4f(k+(fract(p.x*p.y)-.5)*.022,1.);`,
    ray: `var v=normalize(w-eye);var p=(eye-C)/RS;let b=dot(p,v);let far=REACH;let q=b*b-dot(p,p)+far*far;if(q<0.){discard;}p+=v*max(0.,-b-sqrt(max(q,0.)));
      let X=normalize(cross(N,vec3f(.3,.1,.9)));let Y=cross(N,X);let miss=length(cross(p,v));let h2=miss*miss;var thru=1.;var c=vec3f(0.);var fell=false;p+=v*.05*h3(vec3f(frag,1.));
      for(var i=0;i<180;i++){let R=length(p);if(R<1.02){fell=true;break;}if(R>far+.5&&dot(p,v)>0.){break;}
        var dt=clamp(.08*(R-.7),.025,1.2);let s0=dot(p,N);dt=min(dt,max(.05,abs(s0)*.6+.05));v+=-1.5*h2*p/(R*R*R*R*R)*dt;let z=p+v*dt;let s1=dot(z,N);
        if(s0*s1<0.){let e=mix(p,z,s0/(s0-s1));let r=length(e);if(r>2.6&&r<12.){
          let a=atan2(dot(e,Y),dot(e,X));let T=26.;let t1=time-floor(time/T)*T;let t2=(time+T*.5)-floor((time+T*.5)/T)*T;let m=abs(t1/T*2.-1.);
          var n=mix(gas(a,r,t1),gas(a+2.,r,t2),m);n=pow(clamp(n*1.75,0.,1.6),2.4);let edge=ss(2.6,3.15,r)*pow(1.-ss(3.2,12.,r),1.5);let beta=sqrt(.5/(r-1.));
          let g=sqrt(max(.02,1.-1.5/r))/(1.-beta*dot(normalize(cross(N,e)),-normalize(v)));let hot=pow(3./r,.7)*g*.95;c+=thru*heat(hot)*edge*(.12+n)*pow(g,3.)*2.6;thru*=1.-clamp(edge*(.35+n*.6),0.,.94);}}
        p=z;}
      if(!fell){let d=normalize(v);var k=textureSampleLevel(sky,sky_s,vec2f(fract(atan2(d.z,-d.x)/6.28318),asin(clamp(d.y,-1.,1.))/3.14159+.5),0.).rgb*.3;let qq=d*70.;let i=floor(qq);let f=fract(qq)-.5;let h=h3(i);
        if(h>.93){let o=(vec3f(h3(i+3.1),h3(i+5.7),h3(i+9.2))-.5)*.6;k+=mix(vec3f(1.,.75,.5),vec3f(.7,.85,1.),h3(i+1.3))*(1.-ss(0.,.13,length(f-o)))*pow(h3(i+7.7),3.)*3.;}c+=thru*k;}
      return vec4f(min(c,vec3f(14.)),1.-ss(far*.72,far*.98,miss));`,
  };
  const RAYLIB = wgsl(`fn heat(t:f32)->vec3f{return mix(mix(vec3f(.55,.07,.01),vec3f(1.,.42,.1),ss(.15,.5,t)),mix(vec3f(1.,.8,.5),vec3f(.85,.92,1.),ss(.95,1.7,t)),ss(.45,1.,t));}
fn gas(a:f32,r:f32,t:f32)->f32{let s=a-t*2.6/pow(r,1.5);return fbm(vec3f(cos(s)*1.7,sin(s)*1.7,r*2.6))*.62+fbm(vec3f(cos(s)*4.5,sin(s)*4.5,r*7.))*.38;}`, [NOISE]);
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const turn = q => varying(L.modelWorldMatrix.mul(vec4(q, 0)).xyz), GIVEN = {   // values every shader may ask for
    vUv: ['vec2f', () => L.uv()], suv: ['vec2f', () => L.screenUV], frag: ['vec2f', () => L.screenCoordinate.xy], w: ['vec3f', () => L.positionWorld], o: ['vec3f', () => L.positionGeometry], eye: ['vec3f', () => L.cameraPosition],
    info: ['vec4f', () => varying(L.attribute('info', 'vec4'))], hue: ['vec3f', () => varying(L.attribute('hue', 'vec3'))], n: ['vec3f', () => turn(L.normalGeometry)], tu: ['vec3f', () => turn(vec3(L.normalGeometry.z, 0, L.normalGeometry.x.negate()))] };
  const has = (body, k) => new RegExp('\\b' + k + '\\b').test(body);
  const own = t => { if (t.image?.width !== 1) return t; const c = t.clone(); c.minFilter = c.magFilter = THREE.LinearFilter; c.needsUpdate = true; return c; };   // empty slots must not share one texture
  function build(name, body, p, libs, given) {
    const args = {}, sig = [], u = p.uniforms || {};
    for (const k in u) {                 // the caller's { value } boxes become live uniforms with the same shape
      const v = u[k].value; if (!u[k].isNode) u[k] = v === null || v?.isTexture ? texture(own(v || blank)) : uniform(v?.isColor ? v : v);
      if (!has(body, k)) continue;
      if (u[k].isTextureNode) { sig.push(`${k}:texture_2d<f32>`, `${k}_s:sampler`); args[k] = u[k]; args[k + '_s'] = sampler(u[k]); } else { const q = u[k].value; sig.push(`${k}:${typeof q === 'number' ? 'f32' : q.isVector2 ? 'vec2f' : q.isVector4 ? 'vec4f' : 'vec3f'}`); args[k] = u[k]; }
    }
    for (const k in GIVEN) if (!u[k] && has(body, k) && !new RegExp('\\b(let|var) ' + k + '=').test(body) && (given || GIVEN)[k]) { sig.push(`${k}:${GIVEN[k][0]}`); args[k] = GIVEN[k][1](); }
    const m = new THREE.NodeMaterial(); for (const k in p) if (!/uniforms|Shader/.test(k)) m[k] = p[k];
    m.fragmentNode = wgslFn(`fn ${name}_f(${sig.join(', ')}) -> vec4f { ${body} }`, libs)(args); m.uniforms = u; return m;
  }
  const quad = new THREE.QuadMesh();

  // ---------- Points of light: camera-facing squares, because WebGPU draws bare points one pixel wide ----------
  const eyeM = L.cameraProjectionMatrix.mul(L.cameraViewMatrix), res = uniform(new THREE.Vector2(1, 1)), px = uniform(1), card = new THREE.PlaneGeometry(2, 2);
  function cards(n, vertex, color, order) {
    const m = new THREE.NodeMaterial(); Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.vertexNode = vertex; m.fragmentNode = color;
    const o = new THREE.Mesh(card, m); o.count = n; o.frustumCulled = false; o.renderOrder = order; return o;
  }
  function stars(p, col, size, soft) {
    const n = p.length / 3, wide = a => { const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o.set(a.slice(i * 3, i * 3 + 3), i * 4); return o; }, P = instancedArray(wide(p), 'vec4').toAttribute(), C = varying(instancedArray(wide(col), 'vec4').toAttribute().xyz), c = eyeM.mul(vec4(P.xyz, 1)), d = L.uv().sub(.5).length().mul(2).oneMinus().max(0);
    return cards(n, vec4(c.xy.add(L.positionGeometry.xy.mul(size).div(res).mul(c.w)), c.zw), vec4(C.mul(soft ? d.pow(7).mul(1.4).add(d.pow(2.5).mul(.12)) : d.mul(2).min(1)), 1), -8);
  }

  // ---------- Particles ----------
  const few = Math.min(innerWidth, innerHeight) < 500, N = few ? 16000 : tablet ? 56000 : Math.min(innerWidth, innerHeight) > 600 ? 160000 : 60000, SPAWN = few ? 1500 : 3000, COPIES = few ? 2 : tablet ? 3 : 4;      // a phone or tablet: every spark costs drawing time also when it is out, so there are fewer
  const P = instancedArray(N, 'vec4'), Q = instancedArray(N, 'vec4'), C = instancedArray(N, 'vec4');            // place + time left, speed + lifetime, colour + size
  const nP = instancedArray(new Float32Array(SPAWN * 4), 'vec4'), nQ = instancedArray(new Float32Array(SPAWN * 4), 'vec4'), nC = instancedArray(new Float32Array(SPAWN * 4), 'vec4');
  const head = uniform(0, 'uint'), count = uniform(0, 'uint'), salt = uniform(0), dt = uniform(0), time = uniform(0), pulls = [uniform(new THREE.Vector4()), uniform(new THREE.Vector4())];
  const spawn = Fn(() => {
    If(instanceIndex.lessThan(count.mul(COPIES)), () => {
      const s = instanceIndex.div(COPIES), k = instanceIndex.mod(COPIES), at = head.add(instanceIndex).mod(N), q = nQ.element(s).toVar(), r = n => L.hash(instanceIndex.add(n * 7919).toFloat().add(salt)).toVar(), a = r(1), b = r(2), c = r(3), e = r(4), wild = k.greaterThan(0).select(float(1), float(0));
      const v = q.xyz.mul(float(1).add(e.sub(.45).mul(1.1).mul(wild))).add(vec3(a, b, c).sub(.5).mul(q.xyz.length().mul(.75).add(.12)).mul(wild)), life = q.w.mul(float(1).add(e.sub(.4).mul(wild)));
      P.element(at).assign(vec4(nP.element(s).xyz.add(v.mul(b.mul(.02))), life)); Q.element(at).assign(vec4(v, life)); C.element(at).assign(vec4(nC.element(s).xyz.mul(.5), nC.element(s).w.mul(.72)));
    });
  })().compute(SPAWN * COPIES);
  const move = Fn(() => {
    const p = P.element(instanceIndex), q = Q.element(instanceIndex);
    If(p.w.greaterThan(0), () => {
      const v = q.xyz.mul(dt.mul(-1.7).exp()).toVar();
      for (const b of pulls) { const d = b.xyz.sub(p.xyz).toVar(), l = d.length().toVar(); v.addAssign(d.mul(b.w).mul(dt).div(l.mul(l).mul(l).add(.25))); }
      const w1 = p.xyz.mul(2.3).add(time.mul(.6)).toVar(), w2 = p.xyz.mul(5.7).sub(time.mul(.9)).toVar();   // swirls, like smoke in still air
      v.addAssign(vec3(w1.z.sin().add(w1.y.cos()), w1.x.sin().add(w1.z.cos()), w1.y.sin().add(w1.x.cos())).mul(1.1).add(vec3(w2.z.sin().add(w2.y.cos()), w2.x.sin().add(w2.z.cos()), w2.y.sin().add(w2.x.cos())).mul(.9)).mul(dt));
      q.assign(vec4(v, q.w)); p.assign(vec4(p.xyz.add(v.mul(dt)), p.w.sub(dt)));
    });
  })().compute(N);
  const place = wgslFn(`fn dotAt(p:vec4f, q:vec4f, size:f32, c:vec2f, m:mat4x4f, res:vec2f, px:f32) -> vec4f {
    if (p.w <= 0.) { return vec4f(2., 2., 2., 1.); }
    let f = p.w / q.w; let a = m * vec4f(p.xyz, 1.); if (a.w < .05) { return vec4f(2., 2., 2., 1.); }
    let b = m * vec4f(p.xyz - q.xyz * .03, 1.); var along = (a.xy / a.w - b.xy / max(b.w, .05)) * res * .5; let l = min(length(along), 60.); if (l > .01) { along = normalize(along); } else { along = vec2f(1., 0.); }
    let r = clamp(size * (.55 + .45 * f) * px / a.w * .5, .7, 60.); let s = along * c.x * (r + l * .5) + vec2f(-along.y, along.x) * c.y * r - along * l * .5;
    return vec4f(a.xy + s / res * 2. * a.w, a.z, a.w); }`);
  const tint = wgslFn(`fn dotTint(p:vec4f, q:vec4f, c:vec4f) -> vec3f { let f = clamp(p.w / q.w, 0., 1.); return mix(c.rgb, vec3f(1., .9, .75) * max(c.r, max(c.g, c.b)), pow(f, 6.) * .8) * f * f; }`);
  const tip = uniform(0, 'uint'), mine = tip.add(N - 1).sub(instanceIndex).mod(N), live = [P, Q, C].map(b => L.storage(b.value, 'vec4', N).toReadOnly().element(mine));      // the newest spark comes first, so only as many are drawn as can still be alight
  const pa = live[0], qa = live[1], ca = live[2], d1 = L.uv().sub(.5).length().mul(2).oneMinus().max(0);
  const sparks = cards(N, place({ p: pa, q: qa, size: ca.w, c: L.positionGeometry.xy, m: eyeM, res, px }), vec4(varying(tint({ p: pa, q: qa, c: ca })).mul(d1.mul(d1).mul(.6).add(d1.pow(6).mul(2))), 1), 5);
  // a disc of fine dust circling the main body, faster the closer it is
  const DUST = few ? 3000 : tablet ? 9000 : N / 4, hub = uniform(new THREE.Vector4()), glow = uniform(new THREE.Color());
  const h = n => L.hash(instanceIndex.add(n * 7919)), rad = h(1).pow(1.4).mul(9).add(hub.w), ang = h(2).mul(6.28318).add(time.mul(1.5).div(rad.pow(1.5))), at = vec4(hub.xyz.add(vec3(ang.cos().mul(rad), h(3).add(h(4)).sub(1).mul(rad.mul(.045)), ang.sin().mul(rad))), 1), dc = eyeM.mul(at);
  const disc = cards(DUST, vec4(dc.xy.add(L.positionGeometry.xy.mul(h(5).pow(6).mul(2.2).add(1)).div(res).mul(dc.w)), dc.zw), vec4(varying(glow.mul(h(6).pow(4).mul(.4).add(.03)).mul(rad.sub(hub.w).mul(1.2).min(1))).mul(d1.mul(2).min(1)), 1), 3);
  let n = 0, start = 0, age = 0, longest = 0, lit3 = 0; const waves = [];      // waves: how many sparks came with each picture, and when the last of them goes out
  const A = [nP, nQ, nC].map(b => b.value.array);
  return {
    shader: (name, p) => build(name, CODE[name], p, [NOISE, RAYLIB]),
    cook: (body, i) => build('cook' + i, `let vUv=suv;let d=dirOf(vUv);var c=vec3f(0.);${G(body)} return vec4f(c,1.);`, { depthTest: false, depthWrite: false }, [NOISE], { suv: 1 }),
    blit(mat, target) { quad.material = mat; gl.setRenderTarget(target); quad.render(gl); gl.setRenderTarget(null); },
    lit(m, kind, S, cold) {                    // the same surfaces as SKIN in kit.js; lamp-coloured parts give off light and stay clean
      const { vec2, texture, mix, smoothstep, dot, cross, dFdx, dFdy, positionView: at, faceDirection } = L, mark = L.attribute('glow', 'float'), lamp = mark.max(0), solar = mark.negate().max(0), paint = mark.abs().oneMinus(), own = L.attribute('color', 'vec3'), obj = L.varying(L.positionGeometry), [A, B] = S.maps;
      const w0 = L.varying(L.normalGeometry).normalize().abs().add(.001).pow(vec3(kind === 'hull' ? 10 : 4)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar(), p = obj.mul(S.size);
      const slopeAt = (p, w) => { const x = texture(A, p.zy).rgb.toVar(), y = texture(A, p.xz).rgb.toVar(), z = texture(A, p.xy).rgb.toVar(), a = x.xy.mul(2).sub(1), b = y.xy.mul(2).sub(1), c = z.xy.mul(2).sub(1); return vec4(b.x.mul(w.y).add(c.x.mul(w.z)), a.y.mul(w.x).add(c.y.mul(w.z)), a.x.mul(w.x).add(b.y.mul(w.y)), x.z.mul(w.x).add(y.z.mul(w.y)).add(z.z.mul(w.z))); };
      const toneAt = (p, w) => texture(B, p.zy).rgb.mul(w.x).add(texture(B, p.xz).rgb.mul(w.y)).add(texture(B, p.xy).rgb.mul(w.z));
      let slope = slopeAt(p, w).toVar(), tone = toneAt(p, w).toVar();
      if (S.fine) { const s2 = slopeAt(p.yzx.mul(S.fine).add(.37), w.yzx).toVar(); slope = vec4(slope.xyz.add(s2.zxy.mul(.55)), slope.w.mul(mix(1, s2.w, .6))).toVar(); tone = vec3(tone.r.mul(mix(1, toneAt(p.mul(.23).add(.61), w).r.mul(2), .8)), tone.gb).toVar(); }
      const seen = uniform(0).onRenderUpdate(() => S.in.value); slope = mix(vec4(0, 0, 0, 1), slope, seen).toVar(); tone = mix(vec3(.5, S.rough, 0), tone, seen).toVar();      // plain until the maps have arrived
      const open = mix(1, slope.w, paint), rough = float(m.roughness); let col, facing = dot(L.normalViewGeometry.normalize(), L.positionViewDirection).clamp(0, 1).toVar(), glowing = mix(own, vec3(1), facing.pow(5).mul(.5)).mul(lamp).mul(facing.mul(facing).mul(3.2).add(.5)), base = vec3(m.emissive.r, m.emissive.g, m.emissive.b).mul(m.emissiveIntensity);
      if (kind === 'hull') {
        const win = smoothstep(.88, .97, tone.b).mul(paint).toVar(), worn = smoothstep(.1, .75, tone.b).mul(paint).mul(win.oneMinus()).toVar(), dull = mix(own, vec3(dot(own, vec3(.3, .59, .11))), paint.mul(.26));
        col = mix(dull.mul(mix(1, tone.r.mul(2), paint)), vec3(.42, .41, .4), worn.mul(.85)).mul(win.mul(.9).oneMinus());
        const cq = obj.zy.mul(vec2(14, 11)), ce = cq.fract().sub(.5).abs(), cf = L.fwidth(cq), wire = smoothstep(cf.x.oneMinus().sub(.53), cf.x.add(.47), ce.x).max(smoothstep(cf.y.oneMinus().sub(.54), cf.y.add(.46), ce.y)), cell = dot(cq.floor(), vec2(12.99, 78.23)).sin().mul(43758.5).fract();
        col = mix(col, mix(vec3(.012, .022, .06).mul(cell.mul(.7).add(.7)), vec3(.3, .32, .36), wire.mul(.7)), solar);
        m.roughnessNode = mix(rough, tone.g.mul(1.02).sub(worn.mul(.16)).clamp(.16, 1), paint).mul(solar.oneMinus()).add(solar.mul(.2)); m.metalnessNode = mix(float(m.metalness), .95, worn); glowing = glowing.add(vec3(1, .72, .36).mul(win).mul(2.2));
        if (cold) {                      // the same frost as RIME in kit.js
          const ice = uniform(1).onObjectUpdate(f => f.object?.ice ?? 1), iceAt = (t, p) => texture(t, p.zy).rgb.mul(w.x).add(texture(t, p.xz).rgb.mul(w.y)).add(texture(t, p.xy).rgb.mul(w.z)), iq = obj.mul(1.9).add(.13), ia = iceAt(cold[0], iq).toVar(), ib = iceAt(cold[1], iq).toVar(), ic = iceAt(cold[1], obj.mul(.8).add(.4)), upward = L.varying(L.normalGeometry).normalize().y.mul(.5).add(.5).toVar();
          const rime = smoothstep(0, .5, ice.mul(1.02).sub(1).add(ic.r.mul(.75).add(upward.mul(.3)).add(ib.b.mul(.2)).clamp(0, 1))).mul(smoothstep(0, .15, ice)).toVar();
          col = mix(col.mul(mix(vec3(1), vec3(.5, .72, .95), ice)), mix(vec3(.2, .46, .66).mul(ib.r.mul(2).pow(1.3)), vec3(.86, .94, 1), ib.b.mul(.8).add(upward.mul(.35)).clamp(0, 1)), rime.mul(.92)); slope = mix(slope, vec4(ia.mul(2).sub(1).mul(1.3), slope.w), rime.mul(.8)).toVar();
          m.roughnessNode = mix(m.roughnessNode, ib.g.mul(.8).clamp(.12, .6), rime); m.metalnessNode = m.metalnessNode.mul(rime.oneMinus()); glowing = glowing.mul(ice.mul(.85).oneMinus()).add(vec3(.1, .34, .62).mul(ice).mul(facing.oneMinus().pow(2.5).mul(.75).add(.12)));
        }
      } else if (kind === 'rock') { col = own.mul(tone.r.mul(2).pow(1.35)); col = mix(col, col.mul(vec3(1.12, .97, .84)), tone.b); m.roughnessNode = tone.g.mul(1.02).clamp(.4, 1); }
      else { col = mix(own.mul(tone.r.mul(2).pow(1.5)).mul(.8), vec3(.8, .9, .97), tone.b.mul(.75)); m.roughnessNode = tone.g.clamp(.06, 1); base = base.mul(mix(tone.r.mul(2.2), .35, tone.b)); }
      m.vertexColors = false; m.colorNode = col.mul(mix(1, slope.w, paint.mul(.55))); m.emissiveNode = glowing.add(base); m.aoNode = open;
      const n = L.normalViewGeometry.mul(faceDirection).normalize().toVar(), px = dFdx(at).toVar(), py = dFdy(at).toVar(), ox = dFdx(obj).toVar(), oy = dFdy(obj).toVar(), grow = dot(px, px).add(dot(py, py)).sqrt().div(dot(ox, ox).add(dot(oy, oy)).sqrt().max(1e-7));
      const r1 = cross(py, n).toVar(), r2 = cross(n, px).toVar(), det = dot(px, r1).mul(faceDirection).toVar();   // tilts the normal by the slope of the map
      m.normalNode = det.abs().mul(n).sub(r1.mul(dot(slope.xyz, ox)).add(r2.mul(dot(slope.xyz, oy))).mul(det.sign()).mul(grow).mul(S.bump).mul(paint)).normalize(); return m;
    },
    depth() { const m = new THREE.NodeMaterial(); m.fragmentNode = vec4(vec3(L.positionView.z.negate().div(100)), 1); return m; },
    stars, objects: [sparks, disc], COPIES,
    emit(x, y, z, vx, vy, vz, r, g2, b, life, size) { if (n >= SPAWN) return; if (life > longest) longest = life; const i = n++ * 4; A[0].set([x, y, z, 0], i); A[1].set([vx, vy, vz, life], i); A[2].set([r, g2, b, size], i); },
    system(m) { m.bodies.forEach((b, i) => pulls[i].value.set(b.x, b.y, b.z, m.sky === 'hole' ? 9 : b.r * 1.1)); if (m.bodies.length < 2) pulls[1].value.set(0, 0, 0, 0); const b = m.bodies[0]; hub.value.set(b.x, b.y, b.z, m.sky === 'giant' ? 3.2 : m.sky === 'hole' ? 3 : b.r + .5); glow.value.set(m.neon).lerp(new THREE.Color('#ffffff'), .45); },
    run(step, clock2, scale) {
      res.value.set(cv.width, cv.height); px.value = scale; time.value = clock2; dt.value = step; salt.value = Math.random() * 1000;
      if (n) { for (const b of [nP, nQ, nC]) b.value.needsUpdate = true; head.value = start; count.value = n; gl.compute(spawn); start = (start + n * COPIES) % N; waves.push([n * COPIES, age + longest * 1.62]); lit3 += n * COPIES; n = longest = 0; }
      age += step; while (waves.length && waves[0][1] < age) lit3 -= waves.shift()[0]; tip.value = start; sparks.count = Math.min(N, lit3); sparks.visible = lit3 > 0;
      if (step > 0 && lit3) gl.compute(move);
    },
  };
})();
