// 따라 하기 (처음 한 번): 서브 → 받아치기 → 세게 치기.  틀은 js/coach.js
import { Coach, at, disc, clamp } from './coach.js';
import { COURT } from './config.js';

export const KEY = 'tt.learned';
const { W, GROUND, BALL_R, NET_X, GRAVITY } = COURT;

export function startLearn(G, opts) {
  const touch = G.touchMode, people = G.players.filter((p) => !p.cpu), b = G.ball;
  let who = people[0], live = false, need = 0, from = null, age = 0; // live = 공이 떠서 기다리는 중
  const net = (s) => (s === 0 ? 1 : -1);
  // 공을 내 앞에 띄움. fly = 네트 쪽에서 날아와서 멈춤
  const put = (i, power, fly) => {
    who = people[i % people.length]; need = power; live = true; age = 0; G.server = who.side; G.state = 'learn';
    Object.assign(b, { visible: true, vx: 0, vy: 0, trail: [], lastHitter: -1, power: 0, bounces: [0, 0], netHit: false, spin: 0 });
    from = fly ? { x: NET_X + net(who.side) * 260, y: 250 } : null;
  };
  // 맞지 않은 동안은 떠서 기다리고, 맞으면 진짜처럼 날아감
  G.learnStep = (dt) => {
    age += dt;
    if (!live) { if (b.visible) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += GRAVITY * dt; b.rot += b.spin * dt; if (b.y > GROUND - BALL_R && b.vy > 0) { b.y = GROUND - BALL_R; b.vy *= -b.e; } if (b.x < -60 || b.x > W + 60) b.visible = false; } return; }
    const to = G._serveSpot(who.side), k = from ? clamp(age / 1.3) : 1, e = 1 - (1 - k) ** 2;
    b.x = from ? from.x + (to.x - from.x) * e : to.x; b.y = (from ? from.y + (to.y - from.y) * e - Math.sin(k * Math.PI) * 90 : to.y) + Math.sin(G.time * 3) * 8; b.rot += dt * (from && k < 1 ? 9 : 1.5);
    if (k < 1 || age < 0.7) { for (const rk of who.rackets) rk.lx = null; return; }
    for (const rk of G._activeRackets(who)) {
      if (!rk.on) { rk.lx = null; continue; }
      const ax = rk.lx ?? rk.px, ay = rk.ly ?? rk.py, vx = rk.x - ax, vy = rk.y - ay; rk.lx = rk.x; rk.ly = rk.y; // 지난번 본 자리부터 지금까지 쓸고 지나간 길
      const L = vx * vx + vy * vy, t = L ? clamp(((b.x - ax) * vx + (b.y - ay) * vy) / L) : 0;
      if (Math.hypot(ax + vx * t - b.x, ay + vy * t - b.y) > rk.r + BALL_R) continue;
      const power = G._power(who, rk);
      if (power < need) { if (G.time - (G._soft || -9) > 1.2) { G._soft = G.time; G._pop('더 세게!', b.x, b.y - 60, '#fff', 40); } return; }
      hit(Math.max(power, need ? 0.8 : 0)); return;
    }
  };
  const hit = (power) => { live = false; G._doHit(who.side, power); G.state = 'learn'; };
  const done = () => !live, help = () => hit(need ? 0.8 : 0.3);
  // 손가락은 라켓 손잡이라서 공보다 조금 아래를 누름
  const finger = (swing) => () => {
    const n = net(who.side), v = G.view, r = 54 * (who.type === 'kid' ? 1.4 : 1) * 1.25, l = Math.hypot(0.45, 1), fx = b.x - n * 0.45 / l * r, fy = b.y + r / l, to = (x, y) => [(x * v.s + v.x) / G.VW, (y * v.s + v.y) / G.VH];
    const [x, y] = to(swing ? fx - n * 90 : fx, swing ? fy + 120 : fy), [x2, y2] = to(fx + n * 60, fy - 60);
    return swing ? { x, y, x2, y2 } : { x, y };
  };
  const swing = (hard) => (q) => { const n = net(who.side), a = hard ? 0.55 : 0.5, b2 = hard ? 0.72 : 0.95, hand = n > 0 ? 'R' : 'L'; return { [hand]: at(q, 0.1, [n * 60, 40], a, [n * (hard ? 30 : 56), hard ? -84 : 50], b2, [n * 88, -8], 1.35, [n * 88, -8], 1.8, [n * 60, 40]), look: n * 0.8, lean: hard ? at(q, a, -n * 0.1, b2, n * 0.14, 1.8, 0) : 0, face: q > b2 && q < 1.5 ? 'open' : 'smile', shirt: who.color, hold: { [hand]: racket } }; };
  const racket = (c) => { c.beginPath(); c.moveTo(4, 0); c.lineTo(26, 0); c.lineWidth = 9; c.strokeStyle = '#8a5a2b'; c.stroke(); disc(c, 46, 0, 23, '#ffe9a8', 6); };
  const ball = (hard) => (c, q) => { const n = net(who.side), t0 = hard ? 0.68 : 0.8, k = q < t0 ? 0 : (q - t0) * (hard ? 640 : 300); disc(c, 145 + n * (96 + k), 118 + (q < t0 ? Math.sin(q * 6) * 4 : -k * 0.25), 12, '#d8f24a', 5); };
  const step = (o) => ({ side: 'R', done, help, finger: touch && finger(o.hard), kid: touch ? null : swing(o.hard), prop: ball(o.hard), loop: o.hard ? 1.9 : undefined, ...o });
  const steps = [
    step({ id: touch ? 'serve-touch' : 'serve', say: touch ? '공을 톡 눌러요!' : '떠 있는 공을 손으로 톡 쳐요!', enter() { put(0, 0); this.side = who.side ? 'L' : 'R'; } }),
    step({ id: 'back', say: '공이 오면 받아쳐요!', enter() { put(1, 0, true); this.side = who.side ? 'L' : 'R'; } }),
    step({ id: touch ? 'hard-touch' : 'hard', say: touch ? '세게 쓸어 치면 스매시!' : '팔을 세게 휘두르면 스매시!', hard: true, enter() { put(people.length > 1 ? 2 : 0, touch ? 0.25 : 0.4); this.side = who.side ? 'L' : 'R'; } }),
  ];
  return G.coach = new Coach({ ...opts, key: KEY, input: touch ? 'touch' : 'camera', here: () => who.present, steps });
}
