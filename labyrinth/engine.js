// 決まりとCPU。マスは y*9+x、壁 {v,x,y,o} は交点(x+1,y+1)を中心に長さ2。赤=0(上へ) 青=1(下へ)
const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], WALLS = typeof process !== 'undefined' && process.env.WALLS ? +process.env.WALLS : 10;
const goal = (i) => (i ? 8 : 0), rowOf = (q) => q / 9 | 0, mid = (q) => [q % 9 + .5, rowOf(q) + .5];
const keyOf = (w) => w.v + '' + w.x + w.y;
const grid = (ws) => {
  const b = new Uint8Array(81), put = (x, y, d) => { b[y * 9 + x] |= 1 << d; b[(y + D[d][1]) * 9 + x + D[d][0]] |= 1 << ((d + 2) % 4); };
  for (const w of ws) if (w.v) { put(w.x, w.y, 1); put(w.x, w.y + 1, 1); } else { put(w.x, w.y, 2); put(w.x + 1, w.y, 2); }
  return b;
};
const step = (b, q, d) => { const x = q % 9 + D[d][0], y = rowOf(q) + D[d][1]; return b[q] >> d & 1 || x < 0 || y < 0 || x > 8 || y > 8 ? -1 : y * 9 + x; };
const field = (b, row) => {
  const f = new Int16Array(81).fill(99), Q = [];
  for (let x = 0; x < 9; x++) { f[row * 9 + x] = 0; Q.push(row * 9 + x); }
  for (let i = 0; i < Q.length; i++) for (let d = 0; d < 4; d++) { const z = step(b, Q[i], d); if (z >= 0 && f[z] === 99) { f[z] = f[Q[i]] + 1; Q.push(z); } }
  return f;
};
const clash = (ws, w) => ws.some((k) => (k.x === w.x && k.y === w.y) || (k.v === w.v && (w.v ? k.x === w.x && Math.abs(k.y - w.y) === 1 : k.y === w.y && Math.abs(k.x - w.x) === 1)));
const movesOf = (b, p, o) => {
  const out = [];
  for (let d = 0; d < 4; d++) {
    const z = step(b, p, d); if (z < 0) continue;
    if (z !== o) { out.push(z); continue; }
    const f = step(b, z, d);
    if (f >= 0) out.push(f); else for (const e of [(d + 1) % 4, (d + 3) % 4]) { const g = step(b, z, e); if (g >= 0) out.push(g); }
  }
  return out;
};
// 2点の間に壁がないか。壁の端どうしが接する所を線が通るときは、両側に壁があればふさがっている
const clear = (ws, [x0, y0], [x1, y1], skip) => {
  const ends = new Map();
  for (const w of ws) {
    if (w === skip) continue;
    const c = w.v ? w.x + 1 : w.y + 1, a = w.v ? x0 : y0, b = w.v ? x1 : y1; if ((a - c) * (b - c) >= 0) continue;
    const t = (c - a) / (b - a), s = w.v ? y0 + (y1 - y0) * t : x0 + (x1 - x0) * t, m = w.v ? w.y : w.x, E = 1e-6;
    if (s < m - E || s > m + 2 + E) continue; if (s > m + E && s < m + 2 - E) return false;
    const n = s < m + 1 ? 1 : -1, side = Math.sign(w.v ? (x1 - x0) * n : -(y1 - y0) * n), k = w.v ? `${c},${Math.round(s)}` : `${Math.round(s)},${c}`;
    if (ends.has(k) && ends.get(k) !== side) return false; ends.set(k, side);
  }
  return true;
};
// q からゴールまでの最短の道をふさぐ壁の候補
const cuts = (b, f, q) => {
  const C = new Map();
  while (f[q] > 0 && f[q] < 99) {
    let d = 0, z = -1; for (; d < 4; d++) { z = step(b, q, d); if (z >= 0 && f[z] === f[q] - 1) break; }
    const x = q % 9, y = rowOf(q);
    for (const k of [0, 1]) { const w = d % 2 ? { v: 1, x: d === 1 ? x : x - 1, y: y - k } : { v: 0, x: x - k, y: d === 2 ? y : y - 1 }; if (w.x >= 0 && w.y >= 0 && w.x < 8 && w.y < 8) C.set(keyOf(w), w); }
    q = z;
  }
  return C;
};
// 駒の後ろ2マスから見た左右の範囲。すぐ隣は向きに関係なく分かる
const facing = (q, d) => {
  const [mx, my] = mid(q), [fx, fy] = D[d], cx = mx - fx * 2, cy = my - fy * 2;
  return ([x, y]) => { if (Math.hypot(x - mx, y - my) < 1.3) return true; const a = (x - cx) * fx + (y - cy) * fy; return a > 0 && Math.abs((x - cx) * -fy + (y - cy) * fx) <= a * 1.11; };
};

class Game {
  constructor(rnd = Math.random) {
    Object.assign(this, { rnd, p: [76, 4], ws: [], left: [WALLS, WALLS], dir: [0, 2], turned: false, turn: 0, n: 0, win: -1, know: [[], []], bad: [new Map(), new Map()], est: [new Set([4]), new Set([76])] });
    this.look(0); this.look(1);
  }
  sees(i, q, ok = facing(this.p[i], this.dir[i])) { const e = mid(q); return ok(e) && clear(this.ws, mid(this.p[i]), e); }
  seesWall(i, w, ok = facing(this.p[i], this.dir[i])) { return [.2, .5, 1, 1.5, 1.8].some((t) => { const e = w.v ? [w.x + 1, w.y + t] : [w.x + t, w.y + 1]; return ok(e) && clear(this.ws, mid(this.p[i]), e, w); }); }
  // 見えたものを覚える。ok は向いている範囲。相手が見えたら true
  look(i, ok = facing(this.p[i], this.dir[i])) {
    const me = this.p[i], op = this.p[1 - i], K = this.know[i], E = this.est[i];
    for (const w of this.ws) if (!K.includes(w) && this.seesWall(i, w, ok)) { K.push(w); this.bad[i].delete(keyOf(w)); }
    if (this.sees(i, op, ok)) { this.est[i] = new Set([op]); return true; }
    const free = (q) => q !== me && rowOf(q) !== goal(1 - i) && !this.sees(i, q, ok);
    for (const q of [...E]) if (!free(q)) E.delete(q);
    if (!E.size) for (let q = 0; q < 81; q++) if (free(q)) E.add(q);
    return false;
  }
  moves(i) { return movesOf(grid(this.ws), this.p[i], this.p[1 - i]); }
  // 知っている範囲で置けない理由。置けそうなら ''
  why(i, w, seen) {
    if (!this.left[i]) return 'none';
    if (this.bad[i].has(keyOf(w)) || clash(this.know[i], w)) return 'clash';
    const b = grid([...this.know[i], w]);
    return field(b, goal(i))[this.p[i]] > 90 || (seen && field(b, goal(1 - i))[this.p[1 - i]] > 90) ? 'block' : '';
  }
  // 向きを変えるのは1番に1回、左(-1)か右(1)へ90度
  face(s) { if (this.win >= 0 || this.turned) return false; this.dir[this.turn] = (this.dir[this.turn] + s + 4) % 4; this.turned = true; return true; }
  pass() { this.turn = 1 - this.turn; this.n++; this.turned = false; }
  move(q) {
    const i = this.turn, j = 1 - i; if (this.win >= 0 || !this.moves(i).includes(q)) return null;
    this.p[i] = q; if (rowOf(q) === goal(i)) this.win = i;
    const b = grid(this.know[j]), e = new Set(this.est[j]);
    for (const s of this.est[j]) for (let d = 0; d < 4; d++) { const z = step(b, s, d); if (z < 0) continue; if (z !== this.p[j]) e.add(z); else for (let k = 0; k < 4; k++) { const f = step(b, z, k); if (f >= 0) e.add(f); } }
    e.delete(this.p[j]); this.est[j] = e; this.pass(); return { move: q };
  }
  wall(w) {
    const i = this.turn; if (this.win >= 0 || !this.left[i]) return null;
    w = { v: w.v, x: w.x, y: w.y, o: i };
    let hit = clash(this.ws, w) ? 'clash' : '';
    if (!hit) { const b = grid([...this.ws, w]); if (field(b, 0)[this.p[0]] > 90 || field(b, 8)[this.p[1]] > 90) hit = 'block'; }
    if (hit) { if (hit === 'clash') this.bad[i].set(keyOf(w), w); this.pass(); return { hit, w }; }
    this.ws.push(w); this.know[i].push(w); this.left[i]--; this.pass(); return { wall: w };
  }
  // CPUの向き。相手がいそうな所が多く見える方を優先し、次に進む方も少し重く見る
  aim(i, level = 1) {
    this.look(i);
    if (!level) { // 簡単は、たまに気まぐれに向くだけ。見た壁もときどき忘れる
      this.know[i] = this.know[i].filter((w) => w.o === i || this.seesWall(i, w) || this.rnd() > .15);
      if (this.rnd() < .2) this.face(this.rnd() < .5 ? -1 : 1); return;
    }
    const b = grid(this.know[i]), mf = field(b, goal(i)), of = field(b, goal(1 - i)), me = this.p[i], E = [...this.est[i]].map((q) => [q, 2 ** -of[q]]), sum = E.reduce((a, e) => a + e[1], 0);
    let best = 0, top = -1;
    for (const s of [0, -1, 1]) { const d = (this.dir[i] + s + 4) % 4, ok = facing(me, d), z = step(b, me, d); let v = (s ? 0 : .05) + (z >= 0 && mf[z] < mf[me] ? .35 : 0); for (const [q, w] of E) if (ok(mid(q)) && clear(this.know[i], mid(me), mid(q))) v += w / sum; if (v > top + 1e-9) { top = v; best = s; } }
    if (best) this.face(best); return best;
  }
  // CPU。自分が見たものと、相手がいそうな場所だけから選ぶ。level 0=簡単 1=普通 2=難しい
  think(i, blocked = new Set(), level = 1) {
    const j = 1 - i, R = this.rnd, me = this.p[i], see = this.look(i), b = grid(this.know[i]), mf = field(b, goal(i)), of = field(b, goal(j));
    if (level === 2) return this.deep(i, blocked, see, b, mf, of);
    let sum = 0, o = -1; const c = [...this.est[i]].map((q) => { const w = 2 ** -of[q]; sum += w; return [q, w]; });
    let r = R() * sum; for (const [q, w] of c) { o = q; if ((r -= w) <= 0) break; }
    const blur = level ? .5 : 3.2, val = (a, d) => d - a - (d <= 1 ? 50 : 0) - (d <= a && d <= 3 ? 2 : 0); let best = null, top = -999;
    for (const q of this.moves(i)) { const v = mf[q] === 0 ? 999 : val(mf[q], of[o]) + .4 + R() * blur; if (v > top) { top = v; best = { q }; } }
    if (this.left[i] && top < 999) for (const [k, w] of cuts(b, of, o)) {
      if (blocked.has(k) || this.why(i, w, see)) continue;
      const e = grid([...this.know[i], w]), a = field(e, goal(i))[me], d = field(e, goal(j))[o]; if (d > 90) continue;
      const v = val(a, d) - .3 + R() * blur; if (v > top) { top = v; best = { w }; }
    }
    return best;
  }
  // 相手の次の一手まで読む。見えないときは、いそうな場所をいくつか想定して平均する
  deep(i, blocked, see, b, mf, of) {
    const j = 1 - i, R = this.rnd, me = this.p[i], K = this.know[i], L = this.left;
    const spots = [...this.est[i]].map((q) => [q, 2 ** -of[q]]).sort((a, b) => b[1] - a[1]).slice(0, 5), sum = spots.reduce((a, s) => a + s[1], 0);
    // a=自分の残り d=相手の残り l,m=残りの壁。次は自分の番
    const val = (a, d, l, m) => {
      if (d <= 0) return -60; if (a <= 1) return 50;
      const gap = d - a + .6; return gap + (l - m) * .8 + (!l && !m ? Math.sign(gap) * 20 : 0); // 壁が尽きれば残りの歩数だけで決まる
    };
    const reply = (ws, g, fm, fo, p, o, l) => {
      if (fm[p] === 0) return 60; let low = 999;
      for (const q of movesOf(g, o, p)) low = Math.min(low, val(fm[p], fo[q], l, L[j]));
      if (L[j] && low > -60) for (const w of cuts(g, fm, p).values()) { if (clash(ws, w)) continue; const e = grid([...ws, w]), a = field(e, goal(i))[p], d = field(e, goal(j))[o]; if (a > 90 || d > 90) continue; low = Math.min(low, val(a, d, l, L[j] - 1)); }
      return low;
    };
    let best = null, top = -1e9; const weigh = (a, f) => { let v = R() * .15; for (const [o, w] of spots) v += f(o) * w / sum; if (v > top) { top = v; best = a; } };
    for (const q of this.moves(i)) { if (rowOf(q) === goal(i)) return { q }; weigh({ q }, (o) => (o === q ? 0 : reply(K, b, mf, of, q, o, L[i]))); }
    if (L[i]) {
      const C = new Map(); for (const [o] of spots) for (const [k, w] of cuts(b, of, o)) C.set(k, w);
      for (const [k, w] of C) { if (blocked.has(k) || this.why(i, w, see)) continue; const ws = [...K, w], e = grid(ws), fm = field(e, goal(i)), fo = field(e, goal(j)); weigh({ w }, (o) => (fo[o] > 90 ? -5 : reply(ws, e, fm, fo, me, o, L[i] - 1))); }
    }
    return best;
  }
}
if (typeof module !== 'undefined') module.exports = { Game, grid, field, movesOf, clash, clear, goal, rowOf, mid, keyOf, step, WALLS };
