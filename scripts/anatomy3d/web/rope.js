// A heavy rope for the 3D view (battle ropes): a chain of points moved by position-based dynamics, which is Verlet with
// the velocities kept, so a step may be any length. Gravity, air drag, links of fixed length, a floor the rope lies on
// and drags along, the first point driven by a hand and the last pinned to an anchor. Millimetres and seconds, like
// drive.js. Plain maths without three.js, so Node can test it; a point is anything with x, y and z.
const G0 = 9810; // mm/s²
const STEP = 1 / 240; // longest sub-step, s
const JUMP = 150; // a hand that moves further than this in one step was put somewhere else, not moved there (mm)

export function makeRope({ links = 28, radius = 16, floor = 0, iters = 16, drag = 0.8, friction = 30, gravity = G0 } = {}) {
  const G = gravity;
  const n = links, N = n + 1, P = new Float64Array(N * 3), V = new Float64Array(N * 3), Q = new Float64Array(N * 3);
  const low = floor + radius, hand = { x: 0, y: 0, z: 0 };
  let l0 = 1;
  const pin = (i, q) => { P[i * 3] = q.x; P[i * 3 + 1] = q.y; P[i * 3 + 2] = q.z; };

  // one sub-step of hs seconds with the hand at a and the anchor at b; damp = air drag per second, g = gravity
  function sub(hs, a, b, damp, g) {
    const d = Math.exp(-damp * hs), f = Math.exp(-friction * hs), gv = g * hs;
    for (let j = 3; j < n * 3; j += 3) {
      Q[j] = P[j]; Q[j + 1] = P[j + 1]; Q[j + 2] = P[j + 2];
      V[j] *= d; V[j + 1] *= d; V[j + 2] = V[j + 2] * d - gv;
      P[j] += V[j] * hs; P[j + 1] += V[j + 1] * hs; P[j + 2] += V[j + 2] * hs;
    }
    pin(0, a); pin(n, b);
    // every link back to its length (the pinned ends do not move), sweeping both ways in turn; the floor holds it up
    for (let it = 0; it < iters; it++) {
      for (let k = 0; k < n; k++) {
        const i = it & 1 ? n - 1 - k : k, wi = i === 0 ? 0 : 1, wj = i + 1 === n ? 0 : 1, w = wi + wj;
        if (!w) continue;
        const ia = i * 3, ib = ia + 3, x = P[ib] - P[ia], y = P[ib + 1] - P[ia + 1], z = P[ib + 2] - P[ia + 2], len = Math.sqrt(x * x + y * y + z * z);
        if (len < 1e-9) continue;
        const c = (len - l0) / (len * w);
        P[ia] += wi * c * x; P[ia + 1] += wi * c * y; P[ia + 2] += wi * c * z;
        P[ib] -= wj * c * x; P[ib + 1] -= wj * c * y; P[ib + 2] -= wj * c * z;
      }
      for (let j = 5; j < n * 3; j += 3) if (P[j] < low) P[j] = low;
    }
    // the new velocities; a point on the floor stops falling and its sliding is braked hard
    for (let j = 3; j < n * 3; j += 3) {
      V[j] = (P[j] - Q[j]) / hs; V[j + 1] = (P[j + 1] - Q[j + 1]) / hs; V[j + 2] = (P[j + 2] - Q[j + 2]) / hs;
      if (P[j + 2] <= low + 0.5) { V[j] *= f; V[j + 1] *= f; if (V[j + 2] < 0) V[j + 2] = 0; }
    }
  }

  const rope = {
    P, links: n,
    get length() { return l0 * n; },
    // lay the rope, `len` long, from the hand a to the anchor b: straight down to the floor where it has to touch
    // down to use up its length, then along the floor (it is not at rest yet: settle it)
    lay(a, b, len) {
      l0 = len / n;
      const dx = b.x - a.x, dy = b.y - a.y, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D;
      const h = Math.max(0, a.z - low), hb = Math.max(0, b.z - low), slack = len - D;
      // where it touches down: sqrt(h² + x²) + (D - x) = len
      const x = slack > 1e-6 && slack < h ? Math.min(D, (h * h - slack * slack) / (2 * slack)) : 0;
      const L1 = Math.hypot(x, h), L2 = Math.hypot(D - x, hb), k = (L1 + L2) / len;
      for (let i = 0; i <= n; i++) {
        const s = i * l0 * k, j = i * 3;
        if (s <= L1) { const u = L1 ? s / L1 : 0; P[j] = a.x + ux * x * u; P[j + 1] = a.y + uy * x * u; P[j + 2] = a.z + (low - a.z) * u; }
        else { const u = L2 ? (s - L1) / L2 : 1; P[j] = a.x + ux * (x + (D - x) * u); P[j + 1] = a.y + uy * (x + (D - x) * u); P[j + 2] = low + (b.z - low) * u; }
      }
      V.fill(0);
    },
    // move on by dt seconds while the hand goes from a0 to a1 (in even steps, so a quick hand stays smooth). dt is
    // capped, so a frame that comes late (a tab in the background) is only a short step; 0 or less changes nothing.
    step(dt, a0, a1, b) {
      if (!(dt > 0)) return;
      if (Math.hypot(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z) > JUMP) { rope.settle(a1, b); return; }
      const t = Math.min(dt, 0.1), K = Math.ceil(t / STEP), hs = t / K;
      for (let k = 1; k <= K; k++) {
        const u = k / K;
        hand.x = a0.x + (a1.x - a0.x) * u; hand.y = a0.y + (a1.y - a0.y) * u; hand.z = a0.z + (a1.z - a0.z) * u;
        sub(hs, hand, b, drag, G);
      }
    },
    // let the rope come to rest for `secs` with the hand held at a (a still picture, or after the hand was moved). The
    // shape it rests in does not depend on how strong gravity is, so it falls at full gravity against heavy drag.
    // 1.5 s brings every point within about 7 mm of rest even after the hand moved 0.4 m (about 3 ms of work).
    settle(a, b, secs = 1.5) {
      V.fill(0);
      for (let k = Math.round(secs / STEP); k > 0; k--) sub(STEP, a, b, 10, G0);
      V.fill(0);
    },
    ok() { for (let i = 0; i < P.length; i++) if (!Number.isFinite(P[i])) return false; return true; },
  };
  return rope;
}
