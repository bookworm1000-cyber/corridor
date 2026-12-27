import * as T from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';

const $ = (s) => document.querySelector(s), RED = '#d3141c', BLUE = '#1760c4', H = 1.6, SOFT = [.08, .16], BACK = 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const canvas = $('#view'), svg = $('#map svg');

// ---- 場面 ----
let R;
try { R = new T.WebGLRenderer({ canvas, antialias: true }); } catch { $('#msg').textContent = 'この端末では3Dを表示できません'; throw new Error('WebGL'); }
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.NoToneMapping;
const S = new T.Scene(), C = new T.PerspectiveCamera(62, 1, .05, 60);
S.background = new T.Color('#f7f1e6'); S.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .3;
S.add(new T.HemisphereLight('#ffffff', '#ecd3ab', 1.05));
const sun = new T.DirectionalLight('#fff6e8', 1.3); sun.position.set(1, 9, 9); sun.target.position.set(4.5, 0, 4); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; S.add(sun, sun.target);
const wood = new T.TextureLoader().load('wood.jpg', () => draw()); wood.colorSpace = T.SRGBColorSpace; wood.wrapS = wood.wrapT = T.MirroredRepeatWrapping; wood.anisotropy = 8;
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .38, ...o });
const add = (g, m, x, y, z, shade = true) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); k.castShadow = shade; k.receiveShadow = true; S.add(k); return k; };
const tint = (g, c, su, sv, ou, ov) => {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), u = g.attributes.uv; c = new T.Color(c);
  for (let i = 0; i < n; i++) { a.set([c.r, c.g, c.b], i * 3); u.setXY(i, u.getX(i) * su + ou, u.getY(i) * sv + ov); }
  g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
};
{
  add(new T.BoxGeometry(9.3, .1, 9.3), mat('#4a2a12', { roughness: 1 }), 4.5, -.12, 4.5, false);
  const parts = [];
  for (let x = 0; x < 9; x++) for (let y = 0; y < 9; y++) {
    const c = new T.Color('#ffffff'); if (y === 0) c.lerp(new T.Color(RED), .38); if (y === 8) c.lerp(new T.Color(BLUE), .38);
    parts.push(tint(new RoundedBoxGeometry(.93, .12, .93, 2, .025), c, .34, .42, x * .37 + y * .13, y * .29 + x * .17).translate(x + .5, -.06, y + .5));
  }
  for (const [w, d, x, z] of [[11.4, 1.15, 4.5, -.62], [11.4, 1.15, 4.5, 9.62], [1.15, 9.04, -.62, 4.5], [1.15, 9.04, 9.62, 4.5]]) parts.push(tint(new RoundedBoxGeometry(w, .16, d, 2, .03), '#ffffff', w * .2, d * .35, x * .1, z * .1).translate(x, -.06, z));
  add(mergeGeometries(parts), mat('#ffffff', { map: wood, vertexColors: true, roughness: .75 }), 0, 0, 0, false);
  // 囲いは内向きの面だけ。端のマスで後ろのカメラが外に出ても、視界をふさがない
  const room = mat('#fff4e2', { map: wood, roughness: .8 });
  for (const [x, z, r, c] of [[4.5, -.04, 0, RED], [4.5, 9.04, Math.PI, BLUE], [-.04, 4.5, Math.PI / 2], [9.04, 4.5, -Math.PI / 2]]) {
    const g = new T.PlaneGeometry(9.08, 2.1), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3.2, u.getY(i) * .55);
    const k = add(g, room, x, .97, z, false); k.rotation.y = r;
    if (c) { const b = add(new T.PlaneGeometry(9.08, .2), mat(c), x, 1.68, z + (r ? -.01 : .01), false); b.rotation.y = r; }
  }
}
const pawnGeo = mergeGeometries([new T.LatheGeometry([[0, 0], [.3, 0], [.33, .04], [.33, .1], [.28, .15], [.2, .22], [.14, .36], [.115, .5], [.2, .53], [.2, .565], [.1, .59]].map((p) => new T.Vector2(...p)), 48), new T.SphereGeometry(.185, 40, 28).translate(0, .735, 0)]);
const pawns = [RED, BLUE].map((c) => add(pawnGeo, mat(c, { roughness: .25 }), 0, 0, 0));
const fade = (k, o) => { k.material.opacity = o; k.visible = o > .01; if (k.material.transparent !== o < 1) { k.material.transparent = o < 1; k.material.needsUpdate = true; } };
const wallGeo = [new RoundedBoxGeometry(1.996, 1, .17, 3, .012), new RoundedBoxGeometry(.17, 1, 1.996, 3, .012)];
const edgeGeo = [[1.996, .17], [.17, 1.996]].map(([w, d]) => new T.EdgesGeometry(new T.BoxGeometry(w, 1, d))), walls = new Map();
const ghost = [0, 1].map((v) => { const k = add(wallGeo[v], mat(RED, { transparent: true, opacity: .45, depthWrite: false }), 0, 0, 0, false); k.visible = false; return k; });
const cells = Array.from({ length: 81 }, (_, q) => { const k = new T.Mesh(new T.PlaneGeometry(.86, .86), new T.MeshBasicMaterial({ color: RED, transparent: true, opacity: .42, depthWrite: false })); k.rotation.x = -Math.PI / 2; k.position.set(q % 9 + .5, .012, (q / 9 | 0) + .5); k.visible = false; S.add(k); return k; });

// ---- 状態 ----
const KEEP = new URLSearchParams(location.search).has('map'); // ?map で、見たものが地図に残る前の形
let G, yaw = 0, aim = 0, last, seen, pick = null, busy = false, over = false, asking = true, round = 0, level = 1;
try { level = +(localStorage.getItem('view-level') ?? 1); } catch {}
const at = [[4.5, 8.5], [4.5, .5]], fwd = (a = yaw) => [Math.sin(a), -Math.cos(a)];
const watch = () => {
  if (over) { G.know[0] = [...G.ws]; seen = true; last = G.p[1]; return; }
  seen = G.look(0); if (seen) last = G.p[1]; else if (last !== null && G.sees(0, last)) last = null;
};
const say = (t, ms = 2600) => { const m = $('#msg'); m.textContent = t; m.classList.remove('off'); clearTimeout(say.t); if (ms) say.t = setTimeout(() => m.classList.add('off'), ms); };
const mine = () => !asking && !busy && !over && G.turn === 0;
const toward = (s) => { const [fx, fz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][(G.dir[0] + s) % 4], [mx, my] = mid(G.p[0]); return G.moves(0).find((q) => { const [x, y] = mid(q); return (x - mx) * fx + (y - my) * fz > .5 && Math.abs((x - mx) * fz) + Math.abs((y - my) * fx) < .1; }); };

// ---- 描画 ----
let dirty = true; const draw = () => { dirty = true; };
function size() {
  const w = innerWidth, h = innerHeight; R.setSize(w, h, false); C.aspect = w / h;
  C.fov = Math.max(62, Math.min(88, 2 * Math.atan(.45 / C.aspect) * 180 / Math.PI)); C.updateProjectionMatrix(); draw();
}
let before = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - before) / 1000); before = now; const k = calm ? 1 : 1 - Math.exp(-dt * 11);
  const turn = aim - yaw; if (Math.abs(turn) > .0005) { yaw = Math.abs(turn) < .004 ? aim : yaw + turn * k; paint(); dirty = true; }
  const [fx, fz] = fwd(), [mx, my] = at[0], shown = over || G.sees(0, G.p[1]);
  for (const i of [0, 1]) { const [x, y] = mid(G.p[i]), dx = x - at[i][0], dy = y - at[i][1]; if (Math.abs(dx) + Math.abs(dy) > .001) { if (i && !shown && !pawns[1].visible) at[1] = [x, y]; else { at[i][0] += dx * k; at[i][1] += dy * k; } dirty = true; } pawns[i].position.set(at[i][0], 0, at[i][1]); }
  const ex = at[1][0] - mx, ey = at[1][1] - my, near = shown && Math.hypot(ex, ey) < 2.2 && ex * fx + ey * fz > .92 * Math.hypot(ex, ey);
  for (const [i, o] of [[0, near ? .35 : 1], [1, shown ? 1 : 0]]) { const c = pawns[i].visible ? pawns[i].material.opacity : 0; if (Math.abs(c - o) > .004) { fade(pawns[i], Math.abs(c - o) < .02 ? o : c + (o - c) * k); dirty = true; } }
  for (const w of G.know[0]) if (!walls.has(w)) { const c = w.o ? BLUE : RED, m = add(wallGeo[w.v], mat(c, { emissive: w.o ? '#2a86ff' : '#ff2a30', emissiveIntensity: 0 }), w.x + 1, 0, w.y + 1), e = new T.LineSegments(edgeGeo[w.v], new T.LineBasicMaterial({ color: c, transparent: true })); m.add(e); m.userData = { h: .02, o: 1, e }; walls.set(w, m); dirty = true; }
  for (const [w, m] of walls) {
    const u = m.userData, to = (w.x + 1 - mx) * fx + (w.y + 1 - my) * fz < -.02 ? SOFT[w.o] : 1; // カメラと駒の間の壁は透かす
    if (u.h !== H) { u.h = H - u.h < .01 ? H : u.h + (H - u.h) * k; dirty = true; }
    if (u.o !== to) { u.o = Math.abs(u.o - to) < .01 ? to : u.o + (to - u.o) * k; dirty = true; }
    const see = u.o < 1; if (m.material.transparent !== see) { m.material.transparent = see; m.material.depthWrite = !see; m.material.needsUpdate = true; }
    m.material.opacity = u.o; m.material.emissiveIntensity = (1 - u.o) * .9; // 透かすと色が濁るので明るくする
    u.e.visible = see; u.e.material.opacity = (1 - u.o) * 1.1;
    m.scale.y = m.userData.h; m.position.y = m.userData.h / 2 - .08;
  }
  if (!dirty) return; dirty = false;
  const tall = C.aspect < .8 ? 1.1 : 1; C.position.set(mx - fx * BACK * tall, 1.62 * tall, my - fz * BACK * tall); C.lookAt(mx + fx * 2.6, .3, my + fz * 2.6); R.render(S, C);
}
const bar = (w, c, o = '') => w.v ? `<rect x="${w.x * 10 + 8.6}" y="${w.y * 10 + .6}" width="2.8" height="18.8" rx="1" fill="${c}" ${o}/>` : `<rect x="${w.x * 10 + .6}" y="${w.y * 10 + 8.6}" width="18.8" height="2.8" rx="1" fill="${c}" ${o}/>`;
function paint() {
  let h = ''; for (let q = 0; q < 81; q++) h += `<rect x="${q % 9 * 10 + .6}" y="${(q / 9 | 0) * 10 + .6}" width="8.8" height="8.8" rx="1" fill="${q < 9 ? '#f2a5a3' : q > 71 ? '#a3c4f0' : '#e8cfa4'}"/>`;
  for (const w of G.know[0]) if (KEEP || over || !w.o) h += bar(w, w.o ? BLUE : RED);
  if (KEEP) for (const w of G.bad[0].values()) h += bar(w, 'none', 'stroke="#2b1d12" stroke-width=".7" stroke-dasharray="1.6 1.2"');
  if (pick) h += bar(pick, pick.why ? '#8d8172' : RED, 'opacity=".55"');
  if (last !== null && (KEEP || over)) { const [x, y] = mid(last); h += `<circle cx="${x * 10}" cy="${y * 10}" r="3.3" ${seen ? 'fill="#1d46c8"' : 'fill="#1d46c84d" stroke="#1d46c8" stroke-width=".7" stroke-dasharray="1.6 1.2"'}/>`; }
  const [x, y] = mid(G.p[0]); h += `<path transform="translate(${x * 10} ${y * 10}) rotate(${yaw * 180 / Math.PI})" d="M0-5.200l4.300 8.800-4.300-2.100-4.300 2.100z" fill="#c4121f"/>`;
  svg.innerHTML = h;
  const my = mine(), mv = my ? G.moves(0) : []; cells.forEach((k, q) => { k.visible = mv.includes(q); });
  for (const v of [0, 1]) { ghost[v].visible = !!pick && !pick.why && pick.v === v; if (ghost[v].visible) { ghost[v].scale.y = H; ghost[v].position.set(pick.x + 1, H / 2 - .08, pick.y + 1); } }
  $('#sa span').textContent = G.left[0]; $('#sb span').textContent = G.left[1]; $('#sa').style.opacity = over || G.turn === 0 ? 1 : .45; $('#sb').style.opacity = over || G.turn === 1 ? 1 : .45;
  $('#go').disabled = !my || toward(0) === undefined; $('#bk').disabled = !my || toward(2) === undefined; $('#tl').disabled = $('#tr').disabled = !over && (!my || G.turned); draw();
}

// ---- 進行 ----
function finish() { over = true; window.se?.(G.win ? 'lose' : 'win'); pick = null; big(false); watch(); paint(); ask(G.win ? '青の勝ち' : '赤の勝ち'); $('#msg').classList.add('off'); }
const sound = (r) => window.se?.(r.hit ? 'hit' : r.wall ? 'wall' : 'move');
async function after(r) {
  const id = round; busy = true; pick = null; watch(); paint(); sound(r);
  if (r.hit) say(r.hit === 'clash' ? (KEEP ? '見えない壁に当たって、はじかれた' : 'もう壁があって、はじかれた') : '道を完全にふさぐので、はじかれた');
  if (G.win >= 0) { await wait(450); if (id === round) finish(); return; }
  await wait(r.hit ? 1500 : 750); if (id !== round) return;
  G.aim(1, level); const a = G.think(1, blocked, level), b = a.w ? G.wall(a.w) : G.move(a.q); if (b.hit === 'block') blocked.add(keyOf(b.w));
  watch(); busy = false; paint(); sound(b); say(b.hit ? '青の壁がはじかれた' : b.wall ? '青が壁を置いた' : '青が動いた', 1800);
  if (G.win >= 0) { busy = true; paint(); await wait(600); if (id === round) finish(); }
}
let blocked = new Set();
function go(q) { if (mine() && q !== undefined) { const r = G.move(q); if (r) after(r); } }
function put(w) { const r = G.wall(w); if (r) { big(false); after(r); } }
// 強さを選ぶと始まる。対局の途中で開いたときは、外を押すと戻る
function ask(title) {
  asking = true; pick = null; big(false); $('#end p').textContent = title; $('#end p').hidden = !title; $('#end').hidden = false;
  document.querySelectorAll('#end button').forEach((b) => b.classList.toggle('on', +b.value === level)); paint(); $('#end .on').focus({ preventScroll: true });
}
const back = () => { if (asking && !over && G.n) { asking = false; $('#end').hidden = true; paint(); } };
function start() {
  round++; asking = false; G = new Game(); blocked = new Set(); yaw = aim = 0; last = 4; seen = true; pick = null; busy = over = false; at[0] = [4.5, 8.5]; at[1] = [4.5, .5];
  for (const m of walls.values()) { S.remove(m); m.material.dispose(); m.userData.e.material.dispose(); } walls.clear(); $('#end').hidden = true; $('#msg').classList.add('off'); big(false); watch(); paint();
}
const face = (n) => {
  if (over) { G.dir[0] = (G.dir[0] + n + 4) % 4; } else if (!mine()) return; else if (!G.face(n)) { say('向きを変えられるのは、1番に1回だけ'); return; }
  aim += n * Math.PI / 2; watch(); paint(); window.se?.('turn');
};

// ---- 操作 ----
const ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
const cellAt = (e) => { const p = new T.Vector3(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), C); if (!ray.ray.intersectPlane(floor, p) || p.x < 0 || p.z < 0 || p.x >= 9 || p.z >= 9) return -1; return (p.z | 0) * 9 + (p.x | 0); };
canvas.addEventListener('pointermove', (e) => {
  const q = cellAt(e), on = q >= 0 && cells[q].visible; canvas.style.cursor = on ? 'pointer' : ''; cells.forEach((k, i) => { const o = on && i === q ? .7 : .42; if (k.material.opacity !== o) { k.material.opacity = o; draw(); } });
});
canvas.addEventListener('click', (e) => { if (asking) back(); else if (mine()) { const q = cellAt(e); if (q >= 0 && cells[q].visible) go(q); } });

const map = $('#map'), small = () => innerWidth < 760 || innerHeight < 480;
function big(on) { map.classList.toggle('big', on); $('#shade').hidden = !on; }
// 地図に出ていない壁とは比べない。忘れた壁に重ねると、はじかれる
const mineOnly = (w) => { if (!G.left[0]) return 'none'; const own = G.ws.filter((k) => !k.o); if (clash(own, w)) return 'clash'; return field(grid([...own, w]), 0)[G.p[0]] > 90 ? 'block' : ''; };
const groove = (e) => {
  const b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width * 92 - 1) / 10, y = ((e.clientY - b.top) / b.height * 92 - 1) / 10, c = (n) => Math.max(0, Math.min(7, n));
  const w = { v: +(Math.abs(x - Math.max(1, Math.min(8, Math.round(x)))) < Math.abs(y - Math.max(1, Math.min(8, Math.round(y))))), x: c(Math.round(x) - 1), y: c(Math.round(y) - 1) }; w.why = KEEP ? G.why(0, w, seen) : mineOnly(w); return w;
};
const same = (a, b) => a && b && a.v === b.v && a.x === b.x && a.y === b.y;
const refuse = (w) => say(w.why === 'none' ? '壁はもうありません' : w.why === 'block' ? '道を完全にふさぐので置けません' : 'ここには置けません');
map.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !mine() || (small() && !map.classList.contains('big'))) return; const w = groove(e); if (!same(w, pick)) { pick = w; paint(); } });
map.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && pick) { pick = null; paint(); } });
map.addEventListener('click', (e) => {
  if (over) return; if (small() && !map.classList.contains('big')) { big(true); return; }
  if (!mine()) return; const w = groove(e); if (w.why) { pick = w; paint(); refuse(w); return; }
  if (e.pointerType === 'mouse' || same(w, pick)) put(w); else { pick = w; paint(); }
});
$('#shade').addEventListener('click', () => { back(); big(false); pick = null; paint(); });
$('#tl').onclick = () => face(-1); $('#tr').onclick = () => face(1); $('#go').onclick = () => go(toward(0)); $('#bk').onclick = () => go(toward(2));
$('#reset').onclick = () => { if (!over) ask(''); };
document.querySelectorAll('#end button').forEach((b) => { b.onclick = () => { level = +b.value; try { localStorage.setItem('view-level', level); } catch {} start(); }; }); $('#help').onclick = () => $('#rule').showModal();
addEventListener('keydown', (e) => {
  if ($('#rule').open || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { $('#shade').click(); return; }
  const f = { ArrowLeft: () => face(-1), a: () => face(-1), ArrowRight: () => face(1), d: () => face(1), ArrowUp: () => go(toward(0)), w: () => go(toward(0)), ArrowDown: () => go(toward(2)), s: () => go(toward(2)) }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (f) { e.preventDefault(); if (!e.repeat) f(); }
});
addEventListener('resize', () => { size(); big(false); });
start(); size(); ask(''); requestAnimationFrame(frame);
