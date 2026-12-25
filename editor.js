// Съёмный редактор уровня: подключается только при ?editor=1
export default function (api) {
  const { THREE, scene, camera, dom, level } = api;
  const TYPES = { wall: ['Стена', 3, 3, .5], box: ['Ящик', 1.2, 1.2, 1.2], heavyBox: ['Тяж. ящик', 1.2, 1.2, 1.2], fence: ['Забор', .12, 2.4, 3.6], rope: ['Верёвка', .1, 5.9, .1] };
  const file = `level${api.number}.js`;
  let type = 'box', sel = null, camX = level.spawn.x + 6, testing = false, down = null;
  const snap = v => Math.round(v * 2) / 2;
  const mark = new THREE.BoxHelper(new THREE.Object3D(), 0xffd34a);
  const grid = new THREE.GridHelper(120, 240, 0x3b5368, 0x22303d);
  grid.position.set(60, .02, 0); grid.scale.z = .05;
  scene.add(grid, mark);
  const css = document.createElement('style');
  css.textContent = '.ed{position:absolute;left:6px;right:60px;z-index:7;display:flex;flex-wrap:wrap;gap:5px}.ed button{min-width:42px;min-height:40px;border:1px solid #2c3d4d;border-radius:8px;background:#101a24ee;color:#cfd8e0;font:13px sans-serif}.ed button.on{background:#315170}.ed-size{flex:1 1 210px;display:grid;grid-template-columns:42px 1fr 42px;gap:4px;align-items:center;padding:3px;border-radius:8px;background:#101a24ee;color:#cfd8e0;font:13px sans-serif}.ed-size span{grid-column:1/-1;text-align:center}.ed-size input{width:100%;min-width:0;height:40px;touch-action:none}';
  document.head.append(css);
  const stage = document.getElementById('stage');
  const bar = pos => { const d = document.createElement('div'); d.className = 'ed'; d.style.cssText = pos; stage.append(d); return d; };
  const top = bar('top:6px'), tools = bar('bottom:calc(6px + env(safe-area-inset-bottom,0px))'), mode = bar('top:100px');
  const btn = (parent, text, fn) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => fn(b); parent.append(b); return b; };
  const obj = () => level.objects.find(o => o.id === sel);
  const typeButtons = Object.entries(TYPES).map(([k, v]) => btn(top, v[0], () => { type = k; sel = null; refresh(); }));
  function refresh() {
    typeButtons.forEach((b, i) => b.classList.toggle('on', Object.keys(TYPES)[i] === type));
    tools.style.display = sel && !testing ? 'flex' : 'none';
    sizes.forEach(sync => sync());
    scene.updateMatrixWorld(true);
    const g = scene.children.find(c => c.userData.id === sel);
    mark.visible = !!g && !testing;
    if (g) mark.setFromObject(g);
  }
  function change(fn) {
    const o = obj(); if (!o) return;
    fn(o);
    if (o.type === 'rope') { o.z = 0; o.rotY = 0; }
    api.rebuild(); refresh();
  }
  const move = (k, v) => change(o => { o[k] = snap(o[k] + v); });
  const round = v => Math.round(v * 100) / 100;
  const size = (k, v) => change(o => { o[k] = Math.max(.25, round(v)); });
  [['X−', 'x', -.5], ['X+', 'x', .5], ['Z−', 'z', -.5], ['Z+', 'z', .5], ['Y−', 'y', -.5], ['Y+', 'y', .5]].forEach(([t, k, v]) => btn(tools, t, () => move(k, v)));
  for (const a of [45, 90]) btn(tools, `⟳${a}°`, () => change(o => { o.rotY = (o.rotY + a) % 360; }));
  const sizes = [['Ширина (w)', 'w', 20], ['Высота (h)', 'h', 12], ['Длина (d)', 'd', 12]].map(([name, k, max]) => {
    const row = document.createElement('div'), label = document.createElement('span'), range = document.createElement('input');
    row.className = 'ed-size';
    Object.assign(range, { type: 'range', min: .25, max, step: .25 });
    range.setAttribute('aria-label', name);
    range.oninput = () => size(k, +range.value);
    row.append(label); tools.append(row);
    btn(row, '−', () => size(k, obj()[k] - .25));
    row.append(range);
    btn(row, '+', () => size(k, obj()[k] + .25));
    return () => { const o = obj(); if (!o) return; label.textContent = `${name}: ${round(o[k])}`; range.max = Math.max(max, o[k]); range.value = o[k]; };
  });
  btn(tools, 'Удалить', () => { level.objects = level.objects.filter(o => o.id !== sel); sel = null; api.rebuild(); refresh(); });
  const code = () => 'export default ' + JSON.stringify(level, (k, v) => ['w', 'h', 'd'].includes(k) && typeof v === 'number' ? round(v) : v, 2) + ';\n';
  const toggle = x => {
    testing = !testing;
    if (testing) api.test(x); else api.edit(frame);
    grid.visible = !testing;
    top.style.display = testing ? 'none' : 'flex';
    for (const id of ['pad', 'gear']) document.getElementById(id).style.display = testing ? '' : 'none';
    modeBtn.textContent = testing ? 'Режим редактора' : 'Режим теста';
    hereBtn.hidden = testing;
    refresh();
  };
  const modeBtn = btn(mode, 'Режим теста', () => toggle());
  const hereBtn = btn(mode, 'Тест отсюда', () => toggle(snap(camX)));
  btn(mode, `Скопировать ${file}`, async b => {
    try { await navigator.clipboard.writeText(code()); b.textContent = 'Скопировано ✓'; }
    catch { prompt('Скопируйте код', code()); }
  });
  btn(mode, `Скачать ${file}`, () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([code()], { type: 'text/javascript' }));
    a.download = file; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  // в портретной ориентации игра повернута на 90°
  const local = e => matchMedia('(orientation:portrait) and (pointer:coarse)').matches ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const local2 = e => { const [x, y] = local(e); ray.setFromCamera({ x: x / dom.clientWidth * 2 - 1, y: 1 - y / dom.clientHeight * 2 }, camera); };
  const pick = () => { let h = ray.intersectObjects(scene.children.filter(c => c.userData.id !== undefined), true)[0]?.object; while (h && h.userData.id === undefined) h = h.parent; return h; };
  let hold = 0;
  const stop = () => { clearTimeout(hold); down = null; };
  dom.addEventListener('pointerdown', e => {
    if (testing) return; const [x, y] = local(e); down = { x, y, cam: camX, drag: false, obj: null }; dom.setPointerCapture(e.pointerId);
    local2(e); const h = pick(); clearTimeout(hold);
    if (h) hold = setTimeout(() => { if (down && !down.drag) { down.obj = level.objects.find(o => o.id === h.userData.id); sel = h.userData.id; refresh(); } }, 250);
  });
  dom.addEventListener('pointermove', e => {
    if (!down) return;
    const [x, y] = local(e), dx = x - down.x;
    if (down.obj) {
      local2(e); const p = ray.ray.intersectPlane(floor, new THREE.Vector3()); if (!p) return;
      down.obj.x = snap(p.x); if (down.obj.type !== 'rope') down.obj.z = Math.max(-2.5, Math.min(1.5, snap(p.z)));
      api.rebuild(); refresh(); return;
    }
    if (Math.hypot(dx, y - down.y) > 10) { down.drag = true; clearTimeout(hold); }
    if (down.drag) camX = Math.max(0, Math.min(114, down.cam - dx * .03));
  });
  dom.addEventListener('pointercancel', stop);
  dom.addEventListener('pointerup', e => {
    if (!down || testing) return;
    const tap = !down.drag && !down.obj; stop();
    if (!tap) return;
    const [x, y] = local(e);
    ray.setFromCamera({ x: x / dom.clientWidth * 2 - 1, y: 1 - y / dom.clientHeight * 2 }, camera);
    const mine = scene.children.filter(c => c.userData.id !== undefined);
    let hit = ray.intersectObjects(mine, true)[0]?.object;
    while (hit && hit.userData.id === undefined) hit = hit.parent;
    if (hit) sel = hit.userData.id;
    else {
      const p = ray.ray.intersectPlane(floor, new THREE.Vector3());
      if (!p) return;
      const [, w, h, d] = TYPES[type], rope = type === 'rope';
      sel = Math.max(0, ...level.objects.map(o => o.id)) + 1;
      level.objects.push({ id: sel, type, x: snap(p.x), y: rope ? 7.5 : 0, z: rope ? 0 : Math.max(-2.5, Math.min(1.5, snap(p.z))), rotY: 0, w, h, d });
      api.rebuild();
    }
    refresh();
  });
  function frame() {
    camera.position.set(camX, 6, 15);
    camera.lookAt(camX, 1.5, 0);
    api.focus(camX);
  }
  testing = true; toggle();
}
