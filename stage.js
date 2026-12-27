// The stage: renderer, camera, light, saved settings and shared state. Loaded before the models, sky and game.
const $ = i => document.getElementById(i), cv = $('board'), tags = $('tags'), tx = tags.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('orbit-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('orbit-' + k, JSON.stringify(v)) } catch {} } };
let clock = 0, bloom = true, quality = 2;
const lite = Math.min(innerWidth, innerHeight) < 500, tablet = !lite && matchMedia('(pointer: coarse)').matches;      // a phone: everything is small on it, so it gets fewer and simpler rocks instead of a coarse picture
const PUFF = lite || tablet ? 6 : 10;      // how many layers of a puff of smoke are worked out

const onGPU = !!THREE.WebGPURenderer;    // set by the loader in index.html
const gl = onGPU ? new THREE.WebGPURenderer({ canvas: cv, antialias: false, alpha: false }) : new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
gl.shadowMap.enabled = true; gl.shadowMap.type = onGPU ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
gl.toneMapping = onGPU ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1; if (onGPU) gl.outputColorSpace = THREE.LinearSRGBColorSpace;   // the last film pass does both on WebGPU
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .1, 600);
scene.background = new THREE.Color('#020306');
const fill = new THREE.HemisphereLight('#8fb4ff', '#2a1a14', .35), sun = new THREE.DirectionalLight('#fff0dc', 4.6);
sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 50 });
const back = new THREE.DirectionalLight('#5f8cff', 1.1); back.position.set(12, 3, -14);   // cool rim light from behind
scene.add(fill, sun, back);
if (onGPU) gl.onDeviceLost = e => {   // a tablet can stop the graphics while the game is in the background: start again with WebGPU, and use WebGL only if they stop twice within a minute
  const now = Date.now(), worked = window.gfxOK; let last = 0; window.gfxOK = false;
  try { last = +sessionStorage.getItem('orbit-lost') || 0; sessionStorage.setItem('orbit-lost', now); } catch { last = now; }
  store.set('gfxlost', new Date(now).toISOString() + ' ' + e.message);
  const again = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', again); if (worked && now - last > 6e4) location.reload(); else window.gfxFail(e.message); };
  document.addEventListener('visibilitychange', again); again();
};
window.stageReady = Promise.resolve(onGPU && gl.init()).then(() => {
  if (onGPU) { if (!gl.backend.isWebGPUBackend) throw new Error('no WebGPU backend'); gl.backend.device.addEventListener('uncapturederror', e => window.gfxFail(e.error.message)); }
    // a small lit room, seen only as reflections on metal
  const room = new THREE.Scene(), lamp = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); room.add(m); };
  room.background = new THREE.Color('#05070c'); lamp('#fff0dc', 16, -9, 6, 4, .5, 5, 5); lamp('#7fa8ff', 5, 9, 3, -7, .5, 7, 6); lamp('#ff8a4a', 2, 0, -9, -3, 9, .5, 9); lamp('#ffffff', 4, 2, 9, 5, 6, .5, 1);
  const pm = new THREE.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .03).texture; pm.dispose();
});
