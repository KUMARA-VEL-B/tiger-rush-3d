// ---------- 3D view: Three.js r147 + Blender models. Game logic is shared with the 2D build; this only draws it. ----------
// World axes: tile (x, y) -> (x, 0, y). Models face +X, so rotation.y = -angle.
const R3 = (() => {
  const stage = document.getElementById('stage'), glc = document.createElement('canvas'); glc.id = 'g3'; stage.insertBefore(glc, cv);
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x14181b);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(27, MW / MH, .1, 300);
  // fit the whole map in view: step the camera back along a steep angle until every corner is on screen
  function fitCamera() { const tgt = new THREE.Vector3(W / 2, 0, H / 2 + .3), dir = new THREE.Vector3(0, Math.sin(1.05), Math.cos(1.05)), v = new THREE.Vector3();
    const pts = [[0, 0, 0], [W, 0, 0], [0, 0, H], [W, 0, H], [0, 1.4, H], [W, 1.4, H]];
    for (let d = 18; d < 120; d += .25) { camera.position.copy(tgt).addScaledVector(dir, d); camera.lookAt(tgt); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      if (pts.every(([x, y, z]) => { v.set(x, y, z).project(camera); return Math.abs(v.x) < .98 && Math.abs(v.y) < .97; })) return; } }
  const hemi = new THREE.HemisphereLight(0xfff2dc, 0x6b5a40, .75), sun = new THREE.DirectionalLight(0xffe2b0, .95);
  sun.position.set(2, 22, -4); sun.target.position.set(12, 0, 7.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 60 }); sun.shadow.bias = -.0008;
  const spot = new THREE.SpotLight(0xfff6d8, 0, 10, Math.PI / 4.6, .55, 1);
  scene.add(hemi, sun, sun.target, spot, spot.target);
  const ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), cDay = new THREE.Color(0xffe2b0), cNight = new THREE.Color(0x7d96c8);
  let lib = null, world = null, builtFor = null, gait = 0, face = 0, last = performance.now();
  const bin = Uint8Array.from(atob(window.TR_ASSETS), c => c.charCodeAt(0)).buffer;
  new THREE.GLTFLoader().parse(bin, '', g => { lib = g.scene; lib.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); }, e => console.error(e));
  const clone = n => { const o = lib.getObjectByName(n).clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); return o; };
  const flat = (col, op = 1) => new THREE.MeshBasicMaterial({ color: col, transparent: op < 1, opacity: op, depthWrite: op >= 1 });
  const ring = (r, w, col, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 64), flat(col, op)); m.rotation.x = -Math.PI / 2; return m; };
  function textSprite(txt, col) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = col; x.font = '700 48px Georgia'; x.textAlign = 'center'; x.fillText(txt, 32, 48);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.set(.7, .7, 1); return s; }

  // window texture for building sides: emissive at night
  const wc = document.createElement('canvas'); wc.width = wc.height = 64; const wx = wc.getContext('2d');
  wx.fillStyle = '#bf6a4e'; wx.fillRect(0, 0, 64, 64); wx.fillStyle = '#8f4a35'; wx.fillRect(0, 60, 64, 4);
  wx.fillStyle = '#3a2a1e'; wx.fillRect(10, 18, 16, 22); wx.fillRect(38, 18, 16, 22);
  const we = document.createElement('canvas'); we.width = we.height = 64; const wy = we.getContext('2d'); wy.fillStyle = '#000'; wy.fillRect(0, 0, 64, 64);
  wy.fillStyle = '#f3c76a'; wy.fillRect(10, 18, 16, 22); wy.fillRect(38, 18, 16, 22);
  const winTex = new THREE.CanvasTexture(wc), winEmit = new THREE.CanvasTexture(we);
  for (const t of [winTex, winEmit]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; }
  const sideMat = new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winEmit, emissive: 0xffffff, emissiveIntensity: 0, roughness: .9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xa9573f, roughness: .9 });

  // dynamic pieces (created once, reused every match)
  const dyn = new THREE.Group(); scene.add(dyn);
  const P = { tiger: null, drone: null, people: [], bars: [], sirens: [], sRings: [] };
  const stressRing = ring(.42, .07, 0x3aa6a0, .9), baitRing = ring(6, .06, 0x3aa6a0, .55), loudRing = ring(3.6, .06, 0xf0a63a, .8);
  const seen = new THREE.Group(); seen.add(ring(.35, .06, 0xf0a63a, .9)); const q = textSprite('?', '#f0a63a'); q.position.y = .6; seen.add(q);
  dyn.add(stressRing, baitRing, loudRing, seen);
  function makeDynamic() {
    P.tiger = clone('Tiger'); P.tiger.scale.setScalar(1.15); dyn.add(P.tiger);
    P.drone = clone('Drone'); dyn.add(P.drone);
    for (let i = 0; i < 14; i++) { const m = clone('Person'); m.traverse(o => { if (o.isMesh && o.material.name === 'shirt') { o.material = o.material.clone(); m.userData.shirt = o.material; } }); m.userData.res = 1; P.people.push(m); dyn.add(m); }
    for (let i = 0; i < 9; i++) { const m = clone('Barricade'); P.bars.push(m); dyn.add(m); }
    for (let i = 0; i < 3; i++) { const m = clone('Siren'), r = ring(1, .08, 0xd8452f, .8); P.sirens.push(m); P.sRings.push(r); dyn.add(m, r); }
  }

  function buildWorld() {
    if (world) scene.remove(world); world = new THREE.Group(); scene.add(world); builtFor = S;
    const tex = new THREE.CanvasTexture(S.mapImg); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, H / 2); ground.receiveShadow = true; world.add(ground);
    world.userData.lamps = []; world.userData.houses = [];
    const blds = [[], [], []], HB = [.6, .9, 1.25], m4 = new THREE.Matrix4();    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = S.gr[y][x], hsh = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      if (v === BLD) blds[hsh * 3 | 0].push([x, y]);
      if (v === PARK && hsh < .5) { const t = clone('Tree'); t.position.set(x + .3 + hsh * .4, 0, y + .5); t.scale.setScalar(.8 + hsh * .5); t.rotation.y = hsh * 6; world.add(t); }
      if (v === WATER) { const w = new THREE.Mesh(new THREE.BoxGeometry(1, .02, 1), new THREE.MeshStandardMaterial({ color: 0x5d8fa8, roughness: .15, metalness: .2, transparent: true, opacity: .85 })); w.position.set(x + .5, .01, y + .5); world.add(w); }
    }
    // buildings: one instanced mesh per height band (3 draw calls for ~200 buildings)
    blds.forEach((list, i) => { if (!list.length) return; const h = HB[i], geo = new THREE.BoxGeometry(.94, h, .94), uv = geo.attributes.uv;
      for (const f of [0, 1, 4, 5]) for (let k = 0; k < 4; k++) uv.setY(f * 4 + k, uv.getY(f * 4 + k) * (i + 1));
      const im = new THREE.InstancedMesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat], list.length); im.castShadow = im.receiveShadow = true;
      list.forEach(([x, y], j) => im.setMatrixAt(j, m4.makeTranslation(x + .5, h / 2, y + .5))); world.add(im); });
    for (const h of S.houses) { const m = clone('House'); m.position.set(h.x + .5, 0, h.y + .5); m.rotation.y = -Math.atan2(h.door.y - h.y, h.door.x - h.x); world.add(m);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.2, .9), flat(0x2f4858, .55)); lock.position.set(h.x + .5, .6, h.y + .5); world.add(lock);
      m.userData.house = h; world.userData.houses.push({ h, m, lock }); }
    for (const l of S.lamps) { const m = clone('Lamp'); m.position.set(l.x + .38, 0, l.y + .38); m.rotation.y = Math.PI * .75; world.add(m);
      const pl = new THREE.PointLight(0xf3c76a, 0, 3.2, 2); pl.position.set(l.x + .2, 1.6, l.y + .2); world.add(pl); world.userData.lamps.push(pl); }
    const [zx, zy, zw, zh, gx] = S.zoo, fm = new THREE.MeshStandardMaterial({ color: 0x3b3a2e, roughness: .6 });
    const fence = (x1, z1, x2, z2) => { const len = Math.hypot(x2 - x1, z2 - z1), f = new THREE.Mesh(new THREE.BoxGeometry(len, .55, .05), fm);
      f.position.set((x1 + x2) / 2, .28, (z1 + z2) / 2); f.rotation.y = -Math.atan2(z2 - z1, x2 - x1); f.castShadow = true; world.add(f); };
    for (let x = zx; x < zx + zw; x++) { if (x !== gx) fence(x + .05, zy + .05, x + .95, zy + .05); fence(x + .05, zy + zh - .05, x + .95, zy + zh - .05); }
    for (let y = zy; y < zy + zh; y++) { fence(zx + .05, y + .05, zx + .05, y + .95); fence(zx + zw - .05, y + .05, zx + zw - .05, y + .95); }
    const crate = clone('Crate'); crate.position.set(S.crate.x + .5, 0, S.crate.y + .5); world.add(crate);
  }

  function render() {
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    const r = glc.getBoundingClientRect(), pr = Math.min(devicePixelRatio || 1, 2);
    if (glc.width !== Math.round(r.width * pr) || glc.height !== Math.round(r.height * pr)) { renderer.setPixelRatio(pr); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; fitCamera(); }
    if (!lib || !S) { renderer.clear(); return; }
    if (!P.tiger) makeDynamic();
    if (S !== builtFor) buildWorld();
    const t = S.tiger, d = S.drone, night = S.dark, ts = now / 1000;
    // light: afternoon -> dusk -> night
    hemi.intensity = .75 - .6 * night; sun.intensity = .95 * (1 - .8 * night); sun.color.copy(cDay).lerp(cNight, night);
    sideMat.emissiveIntensity = night * 1.1;
    for (const pl of world.userData.lamps) pl.intensity = 2.2 * night;
    spot.intensity = d.dock ? 0 : .3 + 3.2 * night; spot.position.set(d.x, 2.3, d.y); spot.target.position.set(d.x, 0, d.y);
    // tiger: walk cycle from movement, smooth turning
    const vis = tigerVisible(), moving = !!t.to && t.wait <= 0;
    gait += dt * (moving ? (t.bolt > 0 ? 16 : 8) : 0);
    let da = ((-t.dir - face) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; face += da * Math.min(1, dt * 10);
    P.tiger.visible = vis; P.tiger.position.set(t.px, 0, t.py); P.tiger.rotation.y = face;
    for (const [n, k] of [['leg_FL', 1], ['leg_BR', 1], ['leg_FR', -1], ['leg_BL', -1]]) P.tiger.getObjectByName(n).rotation.z = moving ? Math.sin(gait) * .6 * k : 0;
    P.tiger.getObjectByName('tail').rotation.y = Math.sin(ts * 3) * .35; P.tiger.getObjectByName('head').rotation.y = moving ? 0 : Math.sin(ts * .8) * .3;
    if (t.bolt > 0) P.tiger.position.x += (Math.random() - .5) * .04;
    stressRing.visible = vis; stressRing.position.set(t.px, .03, t.py); stressRing.material.color.set(stressCol(t.stress));
    seen.visible = !vis; seen.position.set(S.seen.x, .03, S.seen.y);
    baitRing.visible = t.stress < 50; baitRing.position.set(S.crate.x + .5, .02, S.crate.y + .5); baitRing.scale.setScalar(S.fin30 ? 8 / 6 : 1);
    // drone
    P.drone.position.set(d.x, 1.9 + Math.sin(ts * 3) * .06, d.y);
    for (let i = 0; i < 4; i++) P.drone.getObjectByName('rotor' + i).rotation.y += dt * (d.dock ? 8 : 40);
    loudRing.visible = d.loud && !d.dock; loudRing.position.set(d.x, .04, d.y); loudRing.scale.setScalar(.85 + .15 * Math.sin(ts * 8));
    // residents
    P.people.forEach((m, i) => { const rr = S.res[i]; m.visible = !!rr; if (!rr) return;
      const px = m.position.x, pz = m.position.z; m.position.set(rr.x, Math.abs(Math.sin(ts * 9 + i)) * .04, rr.y);
      if (Math.hypot(rr.x - px, rr.y - pz) > .002) m.rotation.y = -Math.atan2(rr.y - pz, rr.x - px);
      m.userData.shirt.color.set(rr.state === 'flee' ? 0xc8412c : rr.state === 'alert' ? 0x3d7f8a : 0x24425f); m.userData.resRef = rr; });
    // barricades, sirens, locked houses
    const bars = [...S.bars]; P.bars.forEach((m, i) => { const k = bars[i]; m.visible = k !== undefined; if (k === undefined) return;
      const x = k % W, y = k / W | 0; m.position.set(x + .5, 0, y + .5); m.rotation.y = walkP(x - 1, y) || walkP(x + 1, y) ? 0 : Math.PI / 2; });
    P.sirens.forEach((m, i) => { const z = S.sirens[i], rg = P.sRings[i]; m.visible = rg.visible = !!z; if (!z) return;
      m.position.set(z.x + .5, 0, z.y + .5); rg.position.set(z.x + .5, .05, z.y + .5); rg.scale.setScalar(.3 + ((ts * 2) % 1) * 4.6);
      rg.material.color.set((ts * 4 | 0) % 2 ? 0xd8452f : 0x2f6ed8); });
    for (const o of world.userData.houses) o.lock.visible = o.h.lock > 0;
    renderer.render(scene, camera);
  }

  // screen point -> tile coords (people and houses first, then the ground)
  function pick(cx, cy) {
    const r = glc.getBoundingClientRect(); if (cy < r.top || !lib || !world) return null;
    ray.setFromCamera(new THREE.Vector2((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const hp = ray.intersectObjects(P.people.filter(m => m.visible), true)[0];
    if (hp) { let o = hp.object; while (o && !o.userData.res) o = o.parent; if (o && o.userData.resRef) return { x: o.userData.resRef.x, y: o.userData.resRef.y }; }
    const hh = ray.intersectObjects(world.userData.houses.map(o => o.m), true)[0];
    if (hh) { let o = hh.object; while (o && !o.userData.house) o = o.parent; if (o) return { x: o.userData.house.x + .5, y: o.userData.house.y + .5 }; }
    const p = new THREE.Vector3(); return ray.ray.intersectPlane(groundPlane, p) ? { x: p.x, y: p.z } : null;
  }
  return { render, pick, get ready() { return !!lib; }, get calls() { return renderer.info.render.calls; }, camera };
})();
