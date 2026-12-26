// The small pictures on the build cards, taken from the real models: node tools/icons.js <address of the running game> <folder for the pictures>
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), fs = require('fs'), [, , URL, OUT] = process.argv;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 500, height: 400 } });
  p.on('pageerror', e => console.log(e.message)); await p.goto(URL); await p.waitForFunction(() => typeof boot === 'function' && typeof g === 'object', null, { timeout: 45000, polling: 300 });
  const pics = await p.evaluate(async () => {
    draw = () => {}; tick = () => {}; await stageReady; const S = new THREE.Scene(), out = {}; S.environment = scene.environment;
    const l = new THREE.DirectionalLight('#fff0dc', 5.5); l.position.set(5, 7, 6); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1 }); l.shadow.normalBias = .02; const k = new THREE.DirectionalLight('#6f9cff', 2.4); k.position.set(-6, 3, -7); S.add(l, k, new THREE.HemisphereLight('#a8c4ff', '#40302a', .9));
    const R = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); R.setSize(320, 346); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25; R.shadowMap.enabled = true; S.environment = null; const pm = new THREE.PMREMGenerator(R), room = new THREE.Scene(); room.background = new THREE.Color('#4a5568'); S.environment = pm.fromScene(room).texture;
    const c = new THREE.PerspectiveCamera(20, 320 / 346, .1, 50), box = new THREE.Box3(), mid = new THREE.Vector3(), size = new THREE.Vector3();
    for (const n of [...Object.keys(MODEL), 'platform']) {
      const o = n === 'platform' ? mesh(bake(DECK)) : makeTower(n, 1); o.rotation.y = -.7; S.add(o); o.updateMatrixWorld(true); box.setFromObject(o); box.getCenter(mid); box.getSize(size);
      c.position.copy(mid).add(new THREE.Vector3(0, .42, 1).multiplyScalar(Math.max(size.y * 1.08, size.x * 1.1) * 2.75)); c.lookAt(mid); R.render(S, c); R.render(S, c); out[n] = R.domElement.toDataURL('image/png'); S.remove(o);
    } return out;
  });
  for (const n in pics) fs.writeFileSync(`${OUT}/icon-${n}.png`, Buffer.from(pics[n].split(',')[1], 'base64')); console.log(Object.keys(pics).length, 'pictures'); await b.close();
})();
