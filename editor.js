// Съёмный редактор уровня: подключается только при ?editor=1
export default function (api) {
  const { THREE, scene, camera, dom, level } = api;
  const TYPES = { wall: ['Стена', 3, 3, .5], box: ['Ящик', 1.2, 1.2, 1.2], heavyBox: ['Тяж. ящик', 1.2, 1.2, 1.2], fence: ['Забор', .12, 2.4, 3.6], rope: ['Верёвка', .1, 5.9, .1], mesh: ['Сетка', .16, 3.5, 3.5], vent: ['Вентиляция', 1.2, 1.12, 1.2], pit: ['Яма', 3, 6, 4] };
  const file = `level${api.number}.js`;
  let type = 'box', sel = null, camX = level.spawn.x + 6, testing = false, down = null;
  const snap = v => Math.round(v * 2) / 2;
  const mark = new THREE.BoxHelper(new THREE.Object3D(), 0xffd34a);
  const grid = new THREE.GridHelper(120, 240, 0x3b5368, 0x22303d);
  grid.position.set(60, .02, 0); grid.scale.z = .05;
  scene.add(grid, mark);
  const css = document.createElement('style');
  css.textContent = `.ed{position:absolute;left:6px;right:60px;z-index:7;display:flex;flex-wrap:wrap;align-items:flex-end;gap:3px;pointer-events:none}
.ed>*{pointer-events:auto}
.ed button{flex:0 0 auto;min-width:30px;min-height:26px;padding:2px 6px;border:1px solid #2c3d4d;border-radius:6px;background:#101a24ee;color:#cfd8e0;font:11px sans-serif;white-space:nowrap}
.ed button.on{background:#315170}
.ed.ed-row{flex-wrap:nowrap;overflow-x:auto;white-space:nowrap;scrollbar-width:none}
.ed.ed-row,.ed.ed-row>*{touch-action:pan-x pan-y}
.ed.min>:not(.fold){display:none}
.ed-size{flex:0 1 135px;display:grid;grid-template-columns:24px 1fr 24px;column-gap:2px;align-items:center;padding:1px 2px;border-radius:6px;background:#101a24ee;color:#cfd8e0;font:10px sans-serif}
.ed .ed-size button{min-width:0;width:24px;padding:0}
.ed-size span{grid-column:1/-1;text-align:center;line-height:12px}
.ed-size input{width:100%;min-width:0;height:22px;margin:0;touch-action:none}`;
  document.head.append(css);
  const stage = document.getElementById('stage');
  const bar = pos => { const d = document.createElement('div'); d.className = 'ed'; d.style.cssText = pos; stage.append(d); return d; };
  const top = bar('top:6px'), tools = bar('bottom:calc(6px + env(safe-area-inset-bottom,0px))'), mode = bar('top:38px');
  top.classList.add('ed-row'); mode.classList.add('ed-row');
  const btn = (parent, text, fn) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => fn(b); parent.append(b); return b; };
  const obj = () => level.objects.find(o => o.id === sel);
  const title = document.createElement('span');
  title.textContent = 'Редактор v3';
  title.style.cssText = 'flex:0 0 auto;align-self:center;padding:4px 6px;border-radius:6px;background:#ffd34a;color:#101a24;font:bold 11px sans-serif';
  top.append(title);
  const typeButtons = Object.entries(TYPES).map(([k, v]) => btn(top, v[0], () => { type = k; sel = null; refresh(); }));
  function refresh() {
    typeButtons.forEach((b, i) => b.classList.toggle('on', Object.keys(TYPES)[i] === type));
    tools.style.display = sel && !testing ? 'flex' : 'none';
    sizes.forEach(sync => sync());
    mode.style.top = `${testing ? 100 : top.offsetHeight + 10}px`;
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
  const size = (k, v) => change(o => { o[k] = k === 'plankAngle' ? Math.max(-180, Math.min(180, round(v))) : Math.max(.25, round(v)); });
  const value = (o, k) => o[k] ?? (k === 'plankLength' ? o.w + .9 : 0);
  btn(tools, '▾', b => { b.textContent = tools.classList.toggle('min') ? '▸' : '▾'; }).className = 'fold';
  [['X−', 'x', -.5], ['X+', 'x', .5], ['Z−', 'z', -.5], ['Z+', 'z', .5], ['Y−', 'y', -.5], ['Y+', 'y', .5]].forEach(([t, k, v]) => btn(tools, t, () => move(k, v)));
  for (const a of [45, 90]) btn(tools, `⟳${a}°`, () => change(o => { o.rotY = (o.rotY + a) % 360; }));
  btn(tools, 'Удалить', () => { level.objects = level.objects.filter(o => o.id !== sel); sel = null; api.rebuild(); refresh(); });
  const sizes = [['Ширина (w)', 'w', 20], ['Высота (h)', 'h', 12], ['Длина (d)', 'd', 12], ['Длина досок', 'plankLength', 20], ['Угол досок°', 'plankAngle', 180, -180, 5]].map(([name, k, max, min = .25, step = .25]) => {
    const row = document.createElement('div'), label = document.createElement('span'), range = document.createElement('input');
    row.className = 'ed-size';
    Object.assign(range, { type: 'range', min, max, step });
    range.setAttribute('aria-label', name);
    range.oninput = () => size(k, +range.value);
    row.append(label); tools.append(row);
    btn(row, '−', () => size(k, value(obj(), k) - step));
    row.append(range);
    btn(row, '+', () => size(k, value(obj(), k) + step));
    return () => { const o = obj(); if (!o) return; row.style.display = k.startsWith('plank') && o.type !== 'pit' ? 'none' : ''; const v = value(o, k); label.textContent = `${name}: ${round(v)}`; range.max = Math.max(max, v); range.value = v; };
  });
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
  const onFloor = () => ray.ray.intersectPlane(floor, new THREE.Vector3());
  // точка на стене под пальцем: куда врезать вентиляцию
  const wallSpot = h => {
    const hit = ray.intersectObjects(scene.children.filter(c => level.objects.some(o => o.id === c.userData.id && o.type === 'wall')), true)[0];
    if (!hit) return null;
    let g = hit.object; while (g.userData.id === undefined) g = g.parent;
    const o = level.objects.find(q => q.id === g.userData.id), a = (o.rotY || 0) * Math.PI / 180;
    return { x: o.x, y: Math.max(0, snap(hit.point.y - h / 2)), z: snap(hit.point.z), w: round(Math.abs(o.w * Math.cos(a)) + Math.abs(o.d * Math.sin(a)) + .2) };
  };
  const stop = () => { clearTimeout(hold); down = null; };
  dom.addEventListener('pointerdown', e => {
    if (testing) return; const [x, y] = local(e); down = { x, y, cam: camX, drag: false, obj: null }; dom.setPointerCapture(e.pointerId);
    local2(e); const h = pick(); clearTimeout(hold);
    if (h) hold = setTimeout(() => { if (down && !down.drag) { down.obj = level.objects.find(o => o.id === h.userData.id); sel = h.userData.id; local2(e); const p = onFloor(); down.off = p && down.obj ? [down.obj.x - p.x, (down.obj.z || 0) - p.z] : [0, 0]; refresh(); } }, 250);
  });
  dom.addEventListener('pointermove', e => {
    if (!down) return;
    const [x, y] = local(e), dx = x - down.x;
    if (down.obj) {
      local2(e); const spot = down.obj.type === 'vent' && wallSpot(down.obj.h), p = onFloor();
      if (spot) Object.assign(down.obj, spot);
      else if (p) { down.obj.x = snap(p.x + down.off[0]); if (down.obj.type !== 'rope') down.obj.z = Math.max(-2.5, Math.min(1.5, snap(p.z + down.off[1]))); }
      else return;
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
    const spot = type === 'vent' && wallSpot(TYPES.vent[2]);
    if (hit && !spot) sel = hit.userData.id;
    else {
      const p = spot || onFloor();
      if (!p) return;
      const [, w, h, d] = TYPES[type], rope = type === 'rope';
      sel = Math.max(0, ...level.objects.map(o => o.id)) + 1;
      level.objects.push({ id: sel, type, x: snap(p.x), y: rope ? 7.5 : 0, z: rope ? 0 : Math.max(-2.5, Math.min(1.5, snap(p.z))), rotY: 0, w, h, d, ...(type === 'pit' && { plankLength: w + .9, plankAngle: 0 }), ...spot });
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
