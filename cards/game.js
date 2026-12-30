const $ = (id) => document.getElementById(id), { X, Y } = RIM;
const ICON = {
  3: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8 12h8M12 8v8', 4: 'M4 4h16v16H4zM4 4l16 16M20 4L4 20', 5: 'M4 5l7 7-7 7M13 5l7 7-7 7',
  6: 'M12 3v5M12 16v5M2 12h19M16 7l5 5-5 5', 7: 'M5 9h14v6H5zM3 3l18 18', 8: 'M20 10a8 8 0 1 0-1 6M20 4v6h-6', 10: 'M2 8h12a3 3 0 1 0-3-3M2 12h16a3 3 0 1 1-3 3M2 16h7a2 2 0 1 1-2 2',
};
const CARD = {
  3: ['拡張', '好きな辺に1列か1行を足す'], 4: ['封鎖', '空きマスを1つ、通れなくする'], 5: ['疾走', '縦か横へ、2マスまで進む'],
  6: ['壁抜け', '壁を1枚払い、隣の壁を越える。ゴールには入れない'], 7: ['解体', '盤の壁を1枚取り除く'], 8: ['回転', '盤の壁を1枚、90度回す'], 10: ['突風', '相手を2マスまで押し戻す'],
};
// 札の色と、丸の中の絵の色
const TINT = { 3: ['#ffb400', '#b87200'], 4: ['#8a4bd0', '#6a2fb0'], 5: ['#ec1c24', '#cf1019'], 6: ['#ff7a1a', '#d95700'], 7: ['#e83e8c', '#c81f6e'], 8: ['#1fae4b', '#0f8536'], 10: ['#1a86f0', '#0c62c0'] };
const RED = { top: '#df1c20', front: '#b20607', side: '#c40d10', edge: '#f2494c' }, BLUE = { top: '#176cd6', front: '#0350a0', side: '#0a5cba', edge: '#4a93ea' }, DARK = { top: '#6d452b', front: '#432615', side: '#55331e', edge: '#8c5f40' };
// ?2 を付けて開くと、青も人が動かす
const TWO = new URLSearchParams(location.search).has('2');
let s, all, act, at, tap, used, rnd, timer, touch = false;

const size = () => [s.r - s.l + 1, s.b - s.t + 1];
const mat = () => GEO.board[size().join('x')].P;
function proj(x, y, z, P = mat()) { const d = P[8] * x + P[9] * y + P[10] * z + 1; return [(P[0] * x + P[1] * y + P[2] * z + P[3]) / d, (P[4] * x + P[5] * y + P[6] * z + P[7]) / d]; }
// 画面の点から、盤の面(高さ0.08)の位置を求める
function plane(e) {
  const b = $('board').getBoundingClientRect(), u = (e.clientX - b.left) * 390 / b.width, v = (e.clientY - b.top) * 844 / b.height, P = mat(), Z = 0.08;
  const a = P[0] - u * P[8], c = P[1] - u * P[9], m = u * (1 + P[10] * Z) - P[2] * Z - P[3], d = P[4] - v * P[8], f = P[5] - v * P[9], n = v * (1 + P[10] * Z) - P[6] * Z - P[7], k = a * f - c * d;
  return [(m * f - c * n) / k, (a * n - m * d) / k];
}
const cell = (q) => [X(q) - s.l, Y(q) - s.t];

// 直方体を、見える面だけの絵にする
function block(id, x, y, lx, ly, z0, z1, col, z, op = 1, cls = '') {
  const [w] = size(), x0 = x - lx / 2, x1 = x + lx / 2, y0 = y - ly / 2, y1 = y + ly / 2, F = [];
  const face = (pts, c) => F.push([pts.map((p) => proj(...p)), c]);
  if (x0 > w / 2) face([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], col.side);
  if (x1 < w / 2) face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], col.side);
  face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], col.front);
  face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col.top);
  return shape(id, F, z, op, cls, [[x0, y1, z1], [x1, y1, z1]].map((p) => proj(...p)), col.edge);
}
function shape(id, F, z, op, cls = '', line, edge) {
  const xs = F.flatMap((f) => f[0].map((p) => p[0])), ys = F.flatMap((f) => f[0].map((p) => p[1])), l = Math.min(...xs) - 2, t = Math.min(...ys) - 2, w = Math.max(...xs) - l + 2, h = Math.max(...ys) - t + 2;
  const n = (p) => (p[0] - l).toFixed(2) + ',' + (p[1] - t).toFixed(2);
  let html = F.map(([p, c]) => '<polygon points="' + p.map(n).join(' ') + '" fill="' + c + '" stroke="' + c + '" stroke-width=".7" stroke-linejoin="round"/>').join('');
  if (line) html += '<polyline points="' + line.map(n).join(' ') + '" fill="none" stroke="' + edge + '" stroke-width=".7" stroke-linecap="round"/>';
  return { id, html, x: l, y: t, w, h, z, op, cls };
}
const flat = (id, x0, y0, x1, y1, c, z, op) => shape(id, [[[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => proj(...p, 0.09)), c]], z, op);
function wallItem(id, a, col, op, cls, z) {
  const [x, y] = cell(a.q);
  return block(id, x + 1, y + 1, a.v ? 0.19 : 1.95, a.v ? 1.95 : 0.19, 0.08, 0.66, col, z === undefined ? y * 10 + (a.v ? 17 : 18) : z, op, cls);
}
function pawnItem(i) {
  const [w, h] = size(), [x, y] = cell(s.pos[i]), r = Math.round(y * 8 / (h - 1)), c = Math.round(x * 8 / (w - 1)), [ax, ay, X0, Y0, pw, ph] = GEO.pawn.rect['p' + r + c + i], O = GEO.board['9x9'].P;
  const o = proj(c + 0.5, r + 0.5, 0.08, O), n = proj(x + 0.5, y + 0.5, 0.08), wide = (a, b, P) => proj(a + 1, b + 0.5, 0.08, P)[0] - proj(a, b + 0.5, 0.08, P)[0], k = wide(x, y) / wide(c, r, O);
  return { id: 'p' + i, pawn: [-ax, -ay, k], x: n[0] + (X0 - o[0]) * k, y: n[1] + (Y0 - o[1]) * k, w: pw, h: ph, z: y * 10 + 14, op: 1, cls: 'pawn' };
}
// 手元の壁。置いた壁とぶつかる溝はなるべく空ける
function stock(i) {
  const [w, h] = size(), off = Math.floor((w - 9) / 2), row = i ? 0 : h - 2, n = s.stock[i];
  const hit = (k) => s.walls.some((a) => a.v && cell(a.q)[1] === row && cell(a.q)[0] === k + off - 1), ids = [...Array(10).keys()];
  return [...ids.filter((k) => !hit(k)), ...ids.filter(hit)].slice(0, n).map((k) => block('s' + i + k, k + off, i ? -0.375 - (hit(k) ? 0.43 : 0) : h + 0.375 + (hit(k) ? 0.43 : 0), 0.19, 1.95, 0.08, 0.32, i ? BLUE : RED, i ? 5 : 190));
}

const mine = () => s.win === -1 && (TWO || s.side === 0);
const options = () => (mine() ? all.filter((a) => (act ? a.k === act : a.k < 2)) : []);
function aim(e) {
  const [x, y] = plane(e), [w, h] = size(), opt = options();
  if (!opt.length || x < -2 || y < -2 || x > w + 2 || y > h + 2) return null;
  if (act === 3) { const d = [[y, 0], [w - x, 1], [h - y, 2], [x, 3]].sort((a, b) => a[0] - b[0])[0]; return opt.find((a) => a.q === d[1]) || null; }
  if (act === 7 || act === 8) {
    const far = (a) => { const [p, q] = cell(a.q), v = act === 8 ? !a.v : a.v, dx = Math.abs(x - p - 1), dy = Math.abs(y - q - 0.85); return (v ? Math.hypot(dx, Math.max(0, dy - 0.95)) : Math.hypot(Math.max(0, dx - 0.95), dy)) + 0.02 * (dx + dy); };
    const b = opt.map((a) => [far(a), a]).sort((p, q) => p[0] - q[0])[0]; return b[0] < 0.5 ? b[1] : null;
  }
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  const q = RIM.P(s.l + Math.floor(x), s.t + Math.floor(y)), go = opt.find((a) => a.k !== 1 && a.q === q);
  if (act) return go || null;
  const cl = (v, m) => Math.max(1, Math.min(m - 1, v)), gx = cl(Math.round(x), w), gy = cl(Math.round(y), h), dx = Math.abs(x - gx), dy = Math.abs(y - gy);
  if (go && Math.min(dx, dy) > 0.2) return go;
  if (!s.stock[s.side] || Math.min(dx, dy) > 0.5) return null;
  // 溝が交わる所では、今の向きを保ってちらつきを防ぐ
  const v = Math.abs(dx - dy) < 0.06 && at && at.k === 1 ? at.v : +(dx < dy), k = { k: 1, v, q: RIM.P(s.l + gx - 1, s.t + gy - 1) };
  return opt.find((a) => a.k === 1 && a.v === v && a.q === k.q) || { ...k, no: true };
}

function view() {
  const [w, h] = size(), I = [], opt = options(), sel = at && !at.no ? at : null;
  for (const a of s.walls) {
    const on = sel && (sel.k === 7 || sel.k === 8) && sel.q === a.q, may = act === 7 || (act === 8 && opt.some((o) => o.q === a.q));
    I.push(wallItem('w' + a.q + '-' + a.v, a, a.own ? BLUE : RED, on ? 0.25 : act >= 7 && act < 9 && !may ? 0.45 : 0.93, 'drop'));
  }
  for (const q of s.ban) { const [x, y] = cell(q); I.push(block('b' + q, x + 0.5, y + 0.5, 0.86, 0.86, 0.08, 0.34, DARK, y * 10 + 14, 1, 'drop')); }
  for (const i of [1, 0]) I.push(pawnItem(i), ...stock(i));
  for (const a of opt) if ([0, 5, 6, 10].includes(a.k)) {
    const [x, y] = cell(a.q), c = proj(x + 0.5, y + 0.5, 0.09), k = a === at ? 1.7 : 1, rx = (proj(x + 0.65, y + 0.5, 0.09)[0] - c[0]) * k, ry = (proj(x + 0.5, y + 0.65, 0.09)[1] - c[1]) * k;
    I.push({ id: 'd' + a.q, html: '<ellipse cx="' + rx + '" cy="' + ry + '" rx="' + rx + '" ry="' + ry + '" fill="' + ((act === 10) !== (s.side === 1) ? '#1d46c8' : '#d3141c') + '"/>', x: c[0] - rx, y: c[1] - ry, w: 2 * rx, h: 2 * ry, z: 3, op: 1, cls: '' });
  }
  if (act === 3) for (const a of opt) { const r = [[0, -1, w, 0], [w, 0, w + 1, h], [0, h, w, h + 1], [-1, 0, 0, h]][a.q]; I.push(flat('e' + a.q, ...r, s.side ? '#1d46c8' : '#d3141c', 195, a === at ? 0.62 : 0.2)); }
  if (at) {
    if (at.k === 1 || at.k === 8) I.push(wallItem('ghost', at, at.no ? { top: '#9a938b', front: '#77716a', side: '#857e77', edge: '#b5aea6' } : at.k === 8 && s.walls.find((a) => a.q === at.q).own || (at.k === 1 && s.side) ? BLUE : RED, at.no ? 0.5 : 0.72, '', cell(at.q)[1] * 10 + 19));
    if (at.k === 4) { const [x, y] = cell(at.q); I.push(block('ghost', x + 0.5, y + 0.5, 0.86, 0.86, 0.08, 0.34, DARK, y * 10 + 15, 0.62)); }
  }
  return I;
}
const els = new Map();
function draw() {
  const src = 'img/b' + size().join('x') + '.webp?v=82170227', base = $('base'); if (base.getAttribute('src') !== src) base.src = src;
  Object.assign(base.style, { top: GEO.y + 'px', width: '390px', height: GEO.h + 'px' });
  const seen = new Set();
  for (const k of view()) {
    seen.add(k.id); let el = els.get(k.id);
    if (!el) { if (k.pawn) el = document.createElement('div'); else el = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); el.setAttribute('class', k.cls); els.set(k.id, el); $('items').append(el); }
    Object.assign(el.style, { left: k.x + 'px', top: k.y + 'px', width: k.w + 'px', height: k.h + 'px', zIndex: k.z, opacity: k.op });
    if (k.pawn) Object.assign(el.style, { backgroundPosition: k.pawn[0] + 'px ' + k.pawn[1] + 'px', backgroundSize: GEO.pawn.size.map((v) => v + 'px').join(' '), transform: 'scale(' + k.pawn[2] + ')' });
    else if (el.dataset.h !== k.html) { el.innerHTML = k.html; el.dataset.h = k.html; }
  }
  for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }
  const over = s.win !== -1;
  for (const [id, i] of [['sa', 0], ['sb', 1]]) { $(id).querySelector('.n').textContent = s.stock[i]; $(id).style.opacity = over ? (s.win === i ? 1 : 0.4) : s.side === i ? 1 : 0.4; $(id).setAttribute('aria-label', '残りの壁 ' + s.stock[i] + '枚'); }
  $('board').style.cursor = at && !at.no ? 'pointer' : 'default';
  const n = s.deck.length, pile = $('pile'), edge = [...Array(n).keys()].map((i) => '0 ' + ((i + 1) * 0.8).toFixed(1) + 'px 0 ' + (i % 2 ? '#3b2415' : '#e9dcc6'));
  pile.classList.toggle('no', !canDraw()); pile.setAttribute('aria-disabled', !canDraw()); pile.setAttribute('aria-label', '山札 残り' + n + '枚'); pile.style.visibility = n ? '' : 'hidden'; $('left').textContent = n + '枚';
  pile.style.setProperty('--n', n); pile.style.boxShadow = [...edge, '0 ' + (n * 0.8 + 4).toFixed(1) + 'px 7px #46280050'].join();
  $('end').hidden = !over; if (over) say(s.win === 2 ? '引き分け' : s.win ? '青の勝ち' : '赤の勝ち');
}
const canDraw = () => mine() && all.some((a) => a.k === 2);
const say = (t) => { const w = !t && TWO && s.win === -1; $('msg').textContent = w ? (s.side ? '青の番' : '赤の番') : t || ''; $('msg').style.color = w ? (s.side ? '#1d46c8' : '#c4121f') : ''; };
function face(k, tag = 'div') {
  const b = document.createElement(tag); b.className = 'card'; b.style.setProperty('--q', TINT[k][0]); b.style.setProperty('--k', TINT[k][1]);
  b.innerHTML = '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[k] + '"/></svg></span>'; b.setAttribute('aria-label', CARD[k].join('。')); return b;
}
const tell = (k) => { $('msg').style.color = ''; $('msg').innerHTML = '<b>' + CARD[k][0] + '</b> ' + CARD[k][1]; };
function hands() {
  if (TWO) hand(1, $('cpu')); else $('cpu').replaceChildren(...s.hands[1].map((k) => { const b = face(k); b.onpointerenter = () => s.win === -1 && tell(k); b.onpointerleave = idle; return b; }));
  hand(0, $('me'));
  const u = used && face(used[0]); if (u) { u.style.outline = '2.5px solid ' + (used[1] ? '#1d46c8' : '#c4121f'); $('used').replaceChildren(u); } else $('used').replaceChildren();
}
function hand(i, box) {
  const turn = mine() && s.side === i; box.dataset.n = s.hands[i].length; let on = false;
  box.replaceChildren(...s.hands[i].map((k) => {
    const b = face(k, 'button'), can = turn && all.some((a) => a.k === k); b.type = 'button'; b.classList.toggle('can', can);
    if (turn && act === k && !on) { b.classList.add('on'); on = true; } b.setAttribute('aria-pressed', turn && act === k);
    b.onpointerenter = () => s.win === -1 && tell(k); b.onpointerleave = idle;
    b.onclick = () => { if (!turn) return; if (!can) return say('今は使えない'); act = act === k ? 0 : k; at = null; tap = false; hands(); idle(); draw(); };
    return b;
  }));
}
function idle() { if (s.win === -1) act ? tell(act) : say(''); }

function commit(a) {
  const i = s.side; RIM.play(s, a); if (a.k === 1) s.walls[s.walls.length - 1].own = i; if (CARD[a.k]) used = [a.k, i]; turn();
  if (!window.se) return;
  if (a.k !== 9) se(['move', 'wall', 'draw'][a.k] || 'use', a.k === 1 ? 0.15 : 0);
  if (s.win === 0 || s.win === 1) se(s.win && !TWO ? 'lose' : 'win', 0.3);
}
function turn() {
  clearTimeout(timer); act = 0; at = null; tap = false; all = RIM.legal(s); say(''); hands(); draw();
  if (s.win !== -1) return;
  if (s.side === 1 && !TWO) timer = setTimeout(reply, 700);
  else if (all[0].k === 9) { say('動ける手がないのでパス'); timer = setTimeout(() => commit(all[0]), 1200); }
}
function reply() { if (s.side === 1 && s.win === -1) commit(RIM.cpu(s, rnd)); }
function fresh(seed) { const n = typeof seed === 'number' ? seed : Math.floor(Math.random() * 4294967296); rnd = RIM.rng(n ^ 0x9e3779b9); s = RIM.game(n, RIM.rule); used = null; turn(); }

const same = (a, b) => a === b || (a && b && a.k === b.k && a.q === b.q && a.v === b.v), B = $('board');
B.addEventListener('pointermove', (e) => { touch = e.pointerType === 'touch'; if (touch) return; const a = aim(e); if (!same(a, at)) { at = a; draw(); } });
B.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; });
B.addEventListener('pointerleave', () => { if (!touch && at) { at = null; draw(); } });
B.addEventListener('click', (e) => {
  const a = aim(e); if (!a) return;
  if (a.no) { at = a; draw(); return; }
  // 指ではカーソルがないので、1回目で見せて、同じ所の2回目で決める
  if (touch && [1, 3, 4, 7, 8].includes(a.k) && !(tap && same(a, at))) { at = a; tap = true; say('もう一度押すと決まる'); draw(); return; }
  commit(a);
});
$('pile').addEventListener('click', () => { if (canDraw()) commit(all.find((k) => k.k === 2)); else if (mine()) say(s.hands[s.side].length >= 5 ? '手札は5枚まで' : '続けて引けない'); });
$('reset').addEventListener('click', fresh); $('more').addEventListener('click', fresh);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && act) { act = 0; at = null; hands(); idle(); draw(); } });

function fit() {
  const W = document.documentElement.clientWidth, H = document.documentElement.clientHeight, wide = W > H * 1.05, k = wide ? Math.min(W / 780, H / 460) : Math.min(W / 390, H / 690), st = $('stage'), w = wide ? W / k : 390;
  st.classList.toggle('wide', wide); st.style.width = w + 'px'; st.style.height = H / k + 'px'; st.style.transform = 'translateX(' + (W - w * k) / 2 + 'px) scale(' + k + ')';
  st.style.setProperty('--x', (w - 390) / 2 + 'px'); st.style.setProperty('--y', (wide ? H / k / 2 - 430 : (H / k - 110) / 2 - 430) + 'px');
}
const R = $('rule');
$('help').addEventListener('click', () => R.showModal());
R.addEventListener('click', (e) => { if (e.target === R) R.close(); });
$('cards').append(...Object.keys(CARD).map((k, i) => { const li = document.createElement('li'), d = document.createElement('div'); d.innerHTML = '<b>' + CARD[k][0] + '</b><small>' + RIM.rule.counts[k - 3] + '枚</small><br>' + CARD[k][1]; li.append(face(+k), d); return li; }));
if (TWO) { $('stage').classList.add('two'); const p = $('rule').querySelector('p'); p.textContent = p.textContent.replace('あなたは赤です。', '赤が先に動きます。'); }
addEventListener('resize', fit); fit(); fresh();
addEventListener('load', () => Object.keys(GEO.board).forEach((n) => { new Image().src = 'img/b' + n + '.webp?v=82170227'; }));
