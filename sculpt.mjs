// Sculpts the 3D figure from plain maths and saves it as src/assets/figure.bin
// Run it with: npm i meshoptimizer && node sculpt.mjs
// x: the figure's left is +x.  y: up.  z: forward.  Units are metres.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;

const { abs, sin, cos, sqrt, min, max, hypot, atan2, PI, floor, exp } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = hypot(a, b, c), k1 = hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
/* capsule with a different radius at each end; also returns how far along in capT */
let capT = 0;
const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  capT = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
  return hypot(x - ax - dx * capT, y - ay - dy * capT, z - az - dz * capT) - mix(r1, r2, capT);
};
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => {
  const i = floor(x), j = floor(y), k = floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const q = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(q(0, 0, 0), q(1, 0, 0), u), mix(q(0, 1, 0), q(1, 1, 0), u), v), mix(mix(q(0, 0, 1), q(1, 0, 1), u), mix(q(0, 1, 1), q(1, 1, 1), u), v), w);
};

/* ---------------------------------------------------------------- meshing */
const parts = [];
const MAT = { skin: 0, hair: 1, white: 2, iris: 3, cloth: 4, saffron: 5, gold: 6, red: 7, pearl: 8, steel: 9, stone: 10, glow: 11, leather: 12, ruby: 13, turban: 14, maroon: 15 };
function add(name, mat, v, f, n, opt = {}) { parts.push({ name, mat: MAT[mat], v, f, n, ...opt }); }

/* surface nets on a sparse grid, then slide every point onto the true surface */
function carve(name, mat, d, [x0, y0, z0, x1, y1, z1], h, { keep = 1, err = .004, iso = 0 } = {}) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, B = 8;
  const F = new Float32Array(nx * ny * nz).fill(1e3), id = (i, j, k) => i + nx * (j + ny * k);
  const val = (i, j, k) => { const q = id(i, j, k); if (F[q] === 1e3) F[q] = d(x0 + i * h, y0 + j * h, z0 + k * h) - iso; return F[q]; };
  const V = [], N = [], cell = new Map(), list = [];
  for (let bk = 0; bk < nz - 1; bk += B) for (let bj = 0; bj < ny - 1; bj += B) for (let bi = 0; bi < nx - 1; bi += B) {
    if (abs(d(x0 + (bi + B / 2) * h, y0 + (bj + B / 2) * h, z0 + (bk + B / 2) * h)) > B * h * 1.7) continue;
    for (let k = bk; k < min(bk + B, nz - 1); k++) for (let j = bj; j < min(bj + B, ny - 1); j++) for (let i = bi; i < min(bi + B, nx - 1); i++) {
      let m = 0; const c = [];
      for (let q = 0; q < 8; q++) { c[q] = val(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2)); if (c[q] < 0) m |= 1 << q; }
      if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
        const b = a | bit; if (b === a || (c[a] < 0) === (c[b] < 0)) continue;
        const t = c[a] / (c[a] - c[b]);
        sx += (a & 1) + (bit === 1 ? t : 0); sy += (a >> 1 & 1) + (bit === 2 ? t : 0); sz += (a >> 2) + (bit === 4 ? t : 0); n++;
      }
      let px = x0 + (i + sx / n) * h, py = y0 + (j + sy / n) * h, pz = z0 + (k + sz / n) * h;
      const e = h * .2; let gx, gy, gz;
      for (let it = 0; it < 3; it++) {
        gx = d(px + e, py, pz) - d(px - e, py, pz); gy = d(px, py + e, pz) - d(px, py - e, pz); gz = d(px, py, pz + e) - d(px, py, pz - e);
        const l = hypot(gx, gy, gz) || 1, w = clamp((d(px, py, pz) - iso) / (l / (2 * e)), -h * .4, h * .4); gx /= l; gy /= l; gz /= l;
        if (it < 2) { px -= gx * w; py -= gy * w; pz -= gz * w; }
      }
      cell.set(id(i, j, k), V.length / 3); V.push(px, py, pz); N.push(gx, gy, gz); list.push(i, j, k);
    }
  }
  const I = [], quad = (a, b, c, e, flip) => { if ([a, b, c, e].some((q) => q === undefined)) return; flip ? I.push(a, c, b, a, e, c) : I.push(a, b, c, a, c, e); };
  for (let q = 0; q < list.length; q += 3) {
    const i = list[q], j = list[q + 1], k = list[q + 2]; if (!i || !j || !k) continue;
    const s = val(i, j, k) < 0, g = (a, b, c) => cell.get(id(a, b, c));
    if (s !== val(i + 1, j, k) < 0) quad(g(i, j - 1, k - 1), g(i, j, k - 1), g(i, j, k), g(i, j - 1, k), !s);
    if (s !== val(i, j + 1, k) < 0) quad(g(i - 1, j, k - 1), g(i - 1, j, k), g(i, j, k), g(i, j, k - 1), !s);
    if (s !== val(i, j, k + 1) < 0) quad(g(i - 1, j - 1, k), g(i, j - 1, k), g(i, j, k), g(i - 1, j, k), !s);
  }
  let f = new Uint32Array(I), v = new Float32Array(V), n = new Float32Array(N);
  if (keep < 1) {
    const [r] = MeshoptSimplifier.simplifyWithAttributes(f, v, 3, n, 3, [.35, .35, .35], null, floor(f.length * keep / 3) * 3, err, ['ErrorAbsolute']); f = r;
  }
  add(name, mat, v, f, n); console.log(name.padEnd(12), I.length / 3, '->', f.length / 3);
}
/* normals from the triangles */
function smooth(v, f) {
  const n = new Float32Array(v.length);
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3], ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
function grid(name, mat, nu, nv, fn, { wrap = false, flip = false, two = false, opt = {} } = {}) {
  const v = [], f = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, e = c + 1; flip ? f.push(a, b, c, b, e, c) : f.push(a, c, b, b, c, e); }
  const V = new Float32Array(v), I = new Uint32Array(f), n = smooth(V, I);
  if (wrap) for (let j = 0; j <= nv; j++) { const a = j * (nu + 1) * 3, b = a + nu * 3; for (let k = 0; k < 3; k++) n[a + k] = n[b + k] = n[a + k] + n[b + k]; const l = hypot(n[a], n[a + 1], n[a + 2]) || 1; for (let k = 0; k < 3; k++) { n[a + k] /= l; n[b + k] /= l; } }
  add(name, mat, V, I, n, { two, ...opt });
}
/* a tube along a list of points, radius r(t) */
function tube(name, mat, pts, r, seg = 10, rows = pts.length * 4, flat = 1) {
  const P = (t) => { // smooth curve through the points
    const s = t * (pts.length - 1), i = min(pts.length - 2, floor(s)), u = s - i, p = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(pts.length - 1, i + 2)]];
    return [0, 1, 2].map((k) => .5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * u + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * u * u + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * u * u * u));
  };
  grid(name, mat, seg, rows, (u, t) => {
    const a = P(max(0, t - .01)), b = P(min(1, t + .01)), c = P(t), T = b.map((q, k) => q - a[k]), l = hypot(...T) || 1; T.forEach((_, k) => { T[k] /= l; });
    const up = abs(T[1]) > .9 ? [0, 0, 1] : [0, 1, 0];
    let X = [up[1] * T[2] - up[2] * T[1], up[2] * T[0] - up[0] * T[2], up[0] * T[1] - up[1] * T[0]]; const m = hypot(...X); X = X.map((q) => q / m);
    const Y = [T[1] * X[2] - T[2] * X[1], T[2] * X[0] - T[0] * X[2], T[0] * X[1] - T[1] * X[0]], R = r(t), A = u * 2 * PI;
    return c.map((q, k) => q + X[k] * cos(A) * R + Y[k] * sin(A) * R * flat);
  }, { wrap: true, flip: true });
}
function ball(mat, x, y, z, r, n = 8) {
  grid('ball', mat, n, floor(n * .7), (u, w) => { const a = u * 2 * PI, b = w * PI; return [x + r * sin(b) * cos(a), y + r * cos(b), z + r * sin(b) * sin(a)]; }, { wrap: true, flip: true });
}
/* turn a profile around an axis */
function lathe(name, mat, prof, o, dir, seg = 48, shape = () => 1) {
  const l = hypot(...dir), D = dir.map((q) => q / l), up = abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
  let X = [up[1] * D[2] - up[2] * D[1], up[2] * D[0] - up[0] * D[2], up[0] * D[1] - up[1] * D[0]]; const m = hypot(...X); X = X.map((q) => q / m);
  const Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]];
  grid(name, mat, seg, prof.length - 1, (u, w) => {
    const [r, h] = prof[Math.round(w * (prof.length - 1))], a = u * 2 * PI, R = r * shape(a, h);
    return o.map((q, k) => q + D[k] * h + (X[k] * cos(a) + Y[k] * sin(a)) * R);
  }, { wrap: true, flip: true });
}

/* ------------------------------------------------------------------- head */
const HY = 1.615;
const skull = (x, y, z) => {
  const ax = abs(x);
  let d = ell(x, y, z, 0, .035, -.018, .079, .095, .1);
  d = smin(d, ell(x, y, z, 0, -.028, .022, .0625, .082, .068), .035);
  d = smin(d, cap(ax, y, z, .053, -.036, -.006, .020, -.094, .054, .014), .036);
  d = smin(d, ell(x, y, z, 0, -.1, .067, .022, .0165, .019), .022);
  return d;
};
const faceOnly = (x, y, z) => {
  const ax = abs(x);
  let d = skull(x, y, z);
  d = smin(d, ell(ax, y, z, .036, -.050, .046, .027, .036, .029), .03);         // full cheeks
  d = smin(d, ell(ax, y, z, .045, -.014, .060, .021, .015, .019), .030);      // cheekbones
  d = smin(d, cap(ax, y, z, .010, .0305, .0875, .046, .0335, .068, .0085, .0075), .020); // brow
  d = smax(d, -ell(ax, y, z, .0315, .0105, .104, .0205, .0115, .0225), .016); // eye sockets
  d = smin(d, cap(x, y, z, 0, .026, .086, 0, -.002, .1065, .0078, .0096), .015); // nose
  d = smin(d, cap(x, y, z, 0, -.002, .1065, 0, -.0285, .1175, .0090, .0096), .008);
  d = smin(d, ell(ax, y, z, .0122, -.0300, .1025, .0082, .0078, .0115), .008);
  d = smax(d, -ell(ax, y, z, .0066, -.0380, .107, .0032, .0040, .006), .003);
  d = smin(d, ell(x, y, z, 0, -.062, .077, .03, .025, .022), .022);
  d = smin(d, ell(x, y, z, 0, -.0592, .0982, .0215, .0060, .0080), .007);
  d = smin(d, ell(x, y, z, 0, -.0702, .0962, .0175, .0070, .0092), .007);
  d = smax(d, -ell(x, y, z, 0, -.0642, .106, .0215, .0012, .012), .0028);
  return d;
};
const EX = .0312, EY = .0102, EZ = .0738, ER = .0146;
const lids = (x, y, z) => {
  const ax = abs(x) - EX, yy = y - EY, zz = z - EZ, s = hypot(ax, yy, zz) - (ER + .0019);
  const arc = .0046 - ax * ax * 20 + ax * .04, low = -.0052 + ax * ax * 15;
  return min(smax(s, arc - yy, .0012), smax(s, yy - low, .0012));
};
const ear = (x, y, z) => {
  const ax = abs(x);
  let d = ell(ax, y, z, .0815, .000, -.012, .010, .033, .019);
  d = smax(d, -ell(ax, y, z, .092, .004, -.010, .010, .02, .0105), .006);
  return smin(d, ell(ax, y, z, .080, -.030, -.004, .0085, .011, .009), .008);
};
const neck = (x, y, z) => smin(cap(x, y, z, 0, -.06, -.018, 0, -.23, -.03, .054, .062), cap(abs(x), y, z, .05, -.05, -.02, .016, -.2, .03, .014, .012), .03);
carve('head', 'skin', (x, Y, z) => {
  const y = Y - HY;
  let d = smin(faceOnly(x, y, z), lids(x, y, z), .0035);
  d = smin(d, ear(x, y, z), .008);
  return smin(d, neck(x, y, z), .022);
}, [-.11, HY - .25, -.14, .11, HY + .10, .14], .0016, { keep: .15, err: .0007 });
for (const s of [-1, 1]) {
  grid('eye', 'white', 24, 16, (u, w) => { const a = u * 2 * PI, b = w * PI * .5; return [s * EX + ER * sin(b) * cos(a), HY + EY + ER * sin(b) * sin(a), EZ + ER * cos(b)]; }, { wrap: true, flip: false });
  const gx = s * -.02, gy = -.02, disc = (mat, r, out) => grid('iris', mat, 20, 5, (u, w) => { const a = u * 2 * PI, b = w * r, R = ER + out; return [s * EX + R * (sin(b) * cos(a) + gx), HY + EY + R * (sin(b) * sin(a) + gy), EZ + R * cos(b)]; }, { wrap: true, flip: false });
  disc('iris', .47, .0003); disc('hair', .20, .0006);
  ball('white', s * EX - .0026, HY + EY + .0042, EZ + ER + .0006, .0011, 6);
}
/* wavy hair below the turban, strand by strand */
carve('hair', 'hair', (x, Y, z) => {
  const y = Y - HY, a = atan2(x, -z);
  let d = ell(x, y, z, 0, .0, -.034, .081, .06, .084);
  d = smin(d, ell(x, y, z, 0, -.045, -.07, .062, .05, .035), .03);
  d = smax(d, z + .006, .01);
  const ax = abs(x);
  d = smin(d, ell(ax, y, z, .068, -.052, -.046, .027, .05, .036), .03);                       // curls behind the ears
  d += .0034 * sin(ax * 190 + 4 * sin(y * 95 + z * 60)) * ss(.02, -.03, y);
  let t = smax(skull(x, y, z) - .0042, max(y - .075, -.024 - y + .0 * z), .006);               // temples and sideburns
  t = smax(t, z - mix(.026, .046, ss(-.01, .05, y)) , .006); t = smax(t, -.04 - z, .006); t = smax(t, .052 - ax, .004);
  d = min(d, t + .0007 * sin(y * 700 + z * 260));
  return d + .0012 * sin(a * 58 + 3 * sin(y * 60));
}, [-.1, HY - .11, -.14, .1, HY + .07, .06], .0021, { keep: .12, err: .0012 });
for (let i = 0; i < 110; i++) {
  const r = (k) => hash(i * 1.37 + k, k * 7.1, 3.3), side = i % 2 ? 1 : -1, a = .18 + 1.28 * r(1) ** .8, ang = side * (PI - a * 1.25), R0 = .078 + .008 * r(2), len = .075 + .04 * r(3), curl = .011 + .013 * r(4), ph = r(5) * 6.28, y0 = .02 - .03 * r(6), pts = [];
  for (let q = 0; q <= 7; q++) { const t = q / 7, w = R0 + .016 * sin(t * 2.2) + curl * t * cos(ph + t * 7.5), b = ang + side * curl * 7 * t * sin(ph + t * 7.5); pts.push([sin(b) * w * 1.0, HY + y0 - t * len, -.03 + cos(b) * w * 1.02]); }
  tube('lock', 'hair', pts, (t) => .0064 * (1 - t * .86) * (.6 + .4 * ss(0, .15, t)), 5, 20);
}
/* tilak: the curved mark on the forehead */
carve('tilak', 'red', (x, Y, z) => {
  const y = Y - HY, arc = max(abs(hypot(x * 1.15, y - .0565) - .0095) - .0013 - .0012 * ss(.056, .047, y), y - .0605 + abs(x) * -.2);
  return max(arc, abs(faceOnly(x, y, z) - .0002) - .0009);
}, [-.02, HY + .035, .06, .02, HY + .075, .105], .0007, { keep: .25, err: .0003 });

/* ----------------------------------------------------------------- turban */
const edgeY = (x, z) => mix(-.006, .0805 - 14.5 * x * x, ss(-.01, .065, z));
const turbanCore = (x, y, z) => {
  let d = ell(x, y, z, 0, .105, -.022, .121, .082, .128);
  return smin(d, ell(x, y, z, .004, .155, -.03, .078, .052, .086), .06);
};
carve('turban', 'turban', (x, Y, z) => {
  const y = Y - HY; let d = turbanCore(x, y, z);
  const q1 = .74 * x - .62 * y - .30 * z, q2 = -.74 * x - .62 * y - .30 * z, W = .0265;
  const fold = (q) => { const f = q / W - floor(q / W); return 1 - abs(2 * f - 1) ** 2.4; };
  const over = ss(-.004, .004, x + (y - .12) * .45);
  d -= .0085 * mix(fold(q1), fold(q2), over) + .0035 * (1 - over);
  return smax(d, edgeY(x, z) - y, .012) * .78;
}, [-.15, HY - .02, -.175, .15, HY + .235, .13], .0022, { keep: .15, err: .001 });
/* the pleated fan on top */
grid('fan', 'turban', 72, 14, (u, t) => {
  const a = (u - .5) * 1.75 + .30, r = .018 + .078 * t, pl = .0062 * (abs(((u * 12) % 1) * 2 - 1) - .5) * (.4 + t);
  return [.026 + sin(a) * r, HY + .186 + cos(a) * r, -.012 - .012 * t + pl + .006 * sin(a * 2)];
}, { two: true });
ball('turban', .026, HY + .196, -.012, .019, 14);
/* earrings */
for (const s of [-1, 1]) {
  const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 2 * PI; pts.push([s * (.087), HY - .046 + cos(a) * .0125, -.004 + sin(a) * .0125]); }
  tube('earring', 'gold', pts, () => .0016, 6, 40); ball('pearl', s * .087, HY - .0655, -.004, .0088, 14); ball('gold', s * .087, HY - .056, -.004, .0035, 8);
}

/* ------------------------------------------------------------- torso, arms */
const R = { S: [-.192, 1.405, -.015], E: [-.395, 1.30, .05], W: [-.425, 1.535, .145] };
const L = { S: [.192, 1.405, -.015], E: [.345, 1.165, -.04], W: [.385, 1.185, .165] };
const chest = (x, y, z) => {
  const ax = abs(x);
  let d = ell(x, y, z, 0, 1.31, -.008, .168, .145, .112);
  d = smin(d, ell(x, y, z, 0, 1.12, 0, .146, .17, .108), .07);
  d = smin(d, cap(ax, y, z, .06, 1.432, -.018, .186, 1.404, -.016, .058, .064), .05);
  d = smin(d, cap(ax, y, z, .035, 1.505, -.028, .13, 1.44, -.02, .042, .04), .04);
  d = smin(d, ell(ax, y, z, .074, 1.335, .062, .072, .058, .042), .045);
  return d;
};
const arm = (x, y, z, A, up, fore) => {
  let d = cap(x, y, z, ...A.S, ...A.E, .065, .05); const t1 = capT;
  d -= up * .0032 * sin(t1 * 26 + (x + z) * 40) * ss(.35, .95, t1);
  let e = cap(x, y, z, ...A.E, ...A.W, .051, .037); const t2 = capT;
  e -= fore * .0026 * sin(t2 * 34 + (x - z) * 50) * (1 - ss(.3, .9, t2) * .5);
  return smin(d, e, .028);
};
const coat = (x, y, z) => {
  let d = chest(x, y, z);
  d = smin(d, arm(x, y, z, R, 1, 1), .045); d = smin(d, arm(x, y, z, L, 1, 1), .045);
  /* soft creases pulled towards the shoulders and waist */
  const ax = abs(x), w = ss(1.2, 1.04, y), q = sin((y * 1.2 + ax * 1.6) * 62 + 4 * noise(x * 9, y * 9, z * 9));
  d -= .0028 * q * (w + .55 * ss(.09, .19, ax) * ss(1.2, 1.36, y)) * ss(.26, .2, ax);
  d += .0016 * ss(.006, .0, abs(x + .055 - (1.44 - y) * .22)) * ss(1.04, 1.1, y) * ss(0, .03, z); // the front overlap
  return smax(d, min(y - (1.492 + .035 * ss(.03, -.06, z)), .115 - hypot(x, z + .02)), .01);
};
carve('coat', 'cloth', coat, [-.52, .98, -.18, .46, 1.56, .25], .0036, { keep: .1, err: .0018 });
/* gold edging: collar, front overlap, cuffs */
carve('trim', 'leather', (x, y, z) => {
  const c = coat(x, y, z), shell = abs(c - .001) - .0046;
  const seam = abs(x + .055 - (1.44 - y) * .22) - .0085; let band = max(seam, -z, y - 1.5, 1.05 - y);
  const cuff = (A) => { const dx = A.W[0] - A.E[0], dy = A.W[1] - A.E[1], dz = A.W[2] - A.E[2], l = dx * dx + dy * dy + dz * dz, t = ((x - A.E[0]) * dx + (y - A.E[1]) * dy + (z - A.E[2]) * dz) / l, d = cap(x, y, z, ...A.E, ...A.W, .051, .037); return max(abs(t - .955) - .06, d - .02); };
  band = min(band, cuff(R), cuff(L));
  return smax(shell, band, .002);
}, [-.52, 1.03, -.18, .46, 1.54, .25], .0026, { keep: .12, err: .001 });
const drapeAt = () => 9;
const reach = (X, y, dir) => { const x = y < 1.2 ? min(X, mix(.122, .174, ss(1.02, 1.2, y))) : X; let z = .34; for (let i = 0; i < 140; i++) { const a = atan2(x, dir * z * 1.12), d = min(chest(x, y, dir * z), coat(x, y, dir * z), y < 1.06 ? (hypot(x, z * 1.12) - skR(max(y, .45), a)) * .7 : 9, hypot(x / .165, z / .136) > 0 && abs(y - 1.03) < .06 ? (hypot(x / .172, z / .142) - 1) * .14 : 9); if (d < .0006) break; z -= max(.0007, d * .55); if (z < .02) return .02; } return z; };
const over = (x, ph, dir) => { let r = .22; const c = cos(ph), n = sin(ph) * dir; for (let i = 0; i < 160; i++) { const d = min(coat(x, 1.40 + r * c, -.018 + r * n), chest(x, 1.40 + r * c, -.018 + r * n)); if (d < .0006) break; r -= max(.0006, d * .6); if (r < .02) break; } return r + .017; };
/* straight in from the front, so the sleeve cannot poke through */
const over2 = (x, y, dir) => { let z = .19; for (let i = 0; i < 200 && z > .02; i++) { const d = coat(x, y, dir * z); if (d < .0006) return z; z -= max(.0006, d * .5); } return 0; };
const shelaPt = (u, t, lift) => {
  const x = .060 + u * .112, fold = .0046 * sin(u * 19 + 1.2) + .0020 * sin(u * 41), s = t * 2 - 1, k = abs(s), dir = s < 0 ? 1 : -1;
  if (k < .16) { const ph = k / .16 * PI / 2, r = over(x, ph, dir) + fold; return [x, 1.40 + r * cos(ph), -.018 + dir * r * sin(ph)]; }
  const y = 1.40 - (k - .16) / .84 * (dir > 0 ? .80 : .72), z0 = reach(x, y, dir), z1 = y < 1.0 ? reach(x, 1.0, dir) + (1 - y) * .10 : 0;
  const top = over(x, PI / 2, dir) - .018 * dir, zz = y > 1.07 ? over2(x, y, dir) : 0, low = max(z0, z1, zz) + .017 + .008 * ss(1.1, .8, y), z = max(mix(top, low, ss(1.40, 1.34, y)), max(z0, zz) + .015);
  return [x + .004 * sin(y * 22) * ss(1.4, 1.3, y), y, dir * (z + fold + lift)];
};
const shelaTodo = () => grid('shela', 'maroon', 40, 150, (u, t) => shelaPt(u, t, 0), { two: true });
/* sash around the waist */
carve('sash', 'leather', (x, y, z) => {
  const grow = .022 * ss(1.04, .97, y), k = hypot(x / (.160 + grow), z / (.131 + grow)), a = atan2(x, z), dr = (k - 1) * .14, yy = y - 1.028 - .008 * sin(a);
  const f = (yy + .006 * sin(a * 3)) / .0185, fr = f - floor(f);
  return smax(dr - .011 - .0055 * (1 - abs(2 * fr - 1) ** 2.6), abs(yy) - .05, .012) * .75;
}, [-.22, .95, -.19, .22, 1.1, .19], .0026, { keep: .12, err: .0014 });
lathe('buckle', 'gold', [[0, .014], [.018, .0125], [.024, .008], [.034, .0065], [.040, .002], [.038, -.01]], [0, 1.03, .158], [0, .05, 1], 8, () => 1);
lathe('buckle', 'ruby', [[0, .02], [.007, .018], [.012, .011]], [0, 1.03, .158], [0, .05, 1], 24);

/* long flared skirt of the coat */
const skR = (y, a) => { const t = clamp((1.03 - y) / .60); const fl = .144 + .189 * t ** 1.2; return fl + (.004 + .022 * t) * sin(a * 24 + .9 * sin(a * 3) + t * .5) * .62 + .012 * t * sin(a * 2 + 1.1); };
carve('skirt', 'cloth', (x, y, z) => {
  const a = atan2(x, z * 1.12), d = (hypot(x, z * 1.12) - skR(y, a)) * .72;
  const inside = (hypot(x, z * 1.12) - skR(y, a) + .012) * .72;
  return smax(smax(d, -max(inside, y - .55), .004), abs(y - .735) - .305 + .005 * sin(a * 24 + .9 * sin(a * 3)), .006);
}, [-.40, .41, -.36, .40, 1.06, .36], .0048, { keep: .1, err: .0022 });
carve('hem', 'gold', (x, y, z) => {
  const a = atan2(x, z * 1.12), d = (hypot(x, z * 1.12) - skR(y, a) - .002) * .72, hy = .432;
  return smax(abs(d) - .0065, min(abs(y - hy - .026) - .019, abs(y - hy - .066) - .007), .003);
}, [-.41, .41, -.37, .41, .52, .37], .0036, { keep: .1, err: .0018 });

shelaTodo();
/* legs and shoes */
for (const [s, fz, ang] of [[-1, -.045, .28], [1, .06, -.22]]) {
  const kx = s * .098, ax = s * .112;
  carve('leg', 'cloth', (x, y, z) => { let d = cap(x, y, z, kx, .54, fz * .4, ax, .075, fz, .072, .041); return d - .0009 * sin(capT * 60 + x * 25 + 2 * noise(x * 20, y * 20, z * 20)) * ss(.2, .6, capT); }, [ax - .11, .05, fz - .13, ax + .11, .6, fz + .13], .004, { keep: .22, err: .0018 });
  const c = cos(ang * s * s), sn = sin(ang);
  carve('shoe', 'leather', (x, y, z) => {
    const X = (x - ax) * cos(ang) - (z - fz) * sn, Z = (x - ax) * sn + (z - fz) * cos(ang);
    let d = ell(X, y, Z, 0, .034, .05, .043, .034, .115); d = smin(d, ell(X, y, Z, 0, .052, -.015, .044, .042, .052), .03);
    d = smin(d, cap(X, y, Z, 0, .03, .14, 0, .052, .182, .022, .011), .02); d = smin(d, cap(X, y, Z, 0, .052, .182, 0, .085, .172, .011, .005), .012);
    return smax(smax(d, -y, .004), y - .078, .006);
  }, [ax - .14, -.005, fz - .13, ax + .14, .11, fz + .24], .0034, { keep: .22, err: .0014 });
}

/* -------------------------------------------------------- hands and sword */
const HI = { o: [-.425, 1.585, .170], d: [-.30, .93, .06] }; { const l = hypot(...HI.d); HI.d = HI.d.map((q) => q / l); }
const hp = (t, o = [0, 0, 0]) => HI.o.map((q, k) => q + HI.d[k] * t + o[k]);
const fist = (name, A, o, d, box, sx) => {
  const P = (t, q = [0, 0, 0]) => o.map((v, k) => v + d[k] * t + q[k] * (k === 0 ? sx : 1));
  carve(name, 'skin', (x, y, z) => {
    const c = P(0); let e = cap(x, y, z, ...A.W, ...(sx > 0 ? [A.W[0] + .002, A.W[1] + .03, A.W[2] + .012] : [A.W[0], A.W[1], A.W[2] + .03]), .028, .030);
    e = smin(e, ell(x, y, z, c[0] + .012 * sx, c[1] - .002, c[2] - .014, .027, .042, .027), .022);
    for (let i = 0; i < 4; i++) { const p = P(-.033 + i * .0212), n = []; for (let q = 0; q <= 5; q++) { const a = -1.9 + q * .95; n.push([p[0] + sx * cos(a) * .0238, p[1] - .002 * q, p[2] - sin(a) * .0238 + .002]); } let f = 9; const r = [.0104, .0108, .0106, .0094][i]; for (let q = 0; q < 5; q++) f = min(f, cap(x, y, z, ...n[q], ...n[q + 1], r + (q === 1 || q === 3 ? .0009 : 0), r)); e = smin(e, f, .0045); }
    const t0 = P(.02, [.026, 0, -.008]), t1 = P(.054, [.014, 0, .018]), t2 = P(.056, [-.012, 0, .024]);
    e = smin(e, cap(x, y, z, ...t0, ...t1, .0135, .0112), .012); return smin(e, cap(x, y, z, ...t1, ...t2, .0112, .0088), .007);
  }, box, .0018, { keep: .22, err: .0009 });
};
fist('handR', R, HI.o, HI.d, [-.50, 1.49, .08, -.35, 1.68, .24], 1);
fist('handL', L, [.392, 1.205, .232], [0, 1, 0], [.31, 1.12, .12, .47, 1.30, .30], -1);
/* talwar: handle, guard, pommel, curved blade */
tube('grip', 'leather', [hp(-.062), hp(-.02), hp(.02), hp(.066)], (t) => .0125 + .0035 * sin(PI * t) + .0008 * sin(t * 60), 14, 40);
lathe('pommel', 'gold', [[0, -.030], [.008, -.026], [.010, -.018], [.034, -.012], [.040, -.006], [.034, 0], [.013, .006], [.012, .012]], hp(-.066), HI.d, 40);
lathe('collar', 'gold', [[.012, -.012], [.019, -.006], [.022, .002], [.017, .012], [.012, .016]], hp(.07), HI.d, 32);
const side = [-.86, -.27, -.42]; { const k = side[0] * HI.d[0] + side[1] * HI.d[1] + side[2] * HI.d[2]; for (let i = 0; i < 3; i++) side[i] -= k * HI.d[i]; const l = hypot(...side); for (let i = 0; i < 3; i++) side[i] /= l; }
const at = (t, s) => HI.o.map((q, k) => q + HI.d[k] * t + side[k] * s);
tube('guard', 'gold', [at(.078, -.062), at(.072, -.03), at(.074, 0), at(.072, .03), at(.078, .062)], (t) => .0062 + .004 * abs(2 * t - 1) ** 4, 12, 30);
tube('knuckle', 'gold', [at(.074, -.05), at(.04, -.062), at(-.01, -.058), at(-.05, -.036), at(-.066, -.010)], (t) => .0042, 10, 30);
{
  const nrm = [HI.d[1] * side[2] - HI.d[2] * side[1], HI.d[2] * side[0] - HI.d[0] * side[2], HI.d[0] * side[1] - HI.d[1] * side[0]], LEN = .86;
  const ring = [[-1, 0], [-.45, .9], [0, 1], [.4, .72], [1, 0], [.4, -.72], [0, -1], [-.45, -.9], [-1, 0]];
  grid('blade', 'steel', 8, 70, (u, t) => {
    const [a, b] = ring[Math.round(u * 8)], w = .0235 * (1 + .42 * sin(PI * clamp(t * 1.05)) ** 2 * t) * (t > .86 ? sqrt(max(0, 1 - ((t - .86) / .14) ** 2)) * .98 + .02 : 1) + .003 * ss(.7, .86, t) * ss(1, .88, t), bend = .27 * t * t - .03 * t, off = t > .86 ? .012 * ((t - .86) / .14) ** 2 : 0;
    const groove = 1 - .5 * exp(-((a + .35) ** 2) * 40) * ss(.85, .7, t);
    return HI.o.map((q, k) => q + HI.d[k] * (.084 + t * LEN - bend * .12) + side[k] * (bend + off + a * w) + nrm[k] * b * .0042 * (1 - .55 * t) * groove);
  }, { wrap: true, flip: false, opt: { sharp: true } });
}
/* the saffron flag on its pole, in the left hand */
{
  const px = .392, pz = .232;
  tube('pole', 'leather', [[px, .0, pz], [px, 1, pz], [px, 2, pz], [px, 2.50, pz]], () => .0105, 12, 40);
  lathe('finial', 'gold', [[0, .20], [.004, .185], [.010, .16], [.013, .15], [.011, .145], [.022, .13], [.034, .105], [.040, .085], [.034, .065], [.020, .052], [.027, .046], [.027, .040], [.018, .032], [.030, .020], [.030, .012], [.014, .0], [.013, -.04], [.018, -.045], [.018, -.055], [.011, -.06]], [px, 2.50, pz], [0, 1, 0], 32, (a, h) => 1 + (h > .06 && h < .13 ? .09 * abs(cos(a * 4)) : 0));
  for (const y of [1.06, 1.36, 2.44, 1.80]) lathe('ring', 'gold', [[.0105, -.014], [.0165, -.008], [.0165, .008], [.0105, .014]], [px, y, pz], [0, 1, 0], 20);
  grid('flag', 'saffron', 64, 34, (u, t) => {
    const len = .98 * (1 - .40 * (1 - abs(2 * t - 1)) ** 1 * ss(.35, 1, u) ), L = u * len, y = 2.43 - t * .60 - L * .16 + (t - .5) * L * -.10, w = .055 * u ** .8 * sin(u * 8.5 + t * 1.4);
    return [px + L * .42 + w * .90, y, pz - L * .88 + w * .42];
  }, { two: true, opt: { wave: (i) => ((i % 65) / 64) } });
}
/* ------------------------------------------------------ necklaces, cape */
const surf = (x, y, off) => { let z = .26; for (let i = 0; i < 90; i++) { const d = min(coat(x, y, z) , chest(x, y, z)) - off; if (d < .0005) break; z -= max(.0006, d * .6); } return z; };
for (const [drop, half, r, mat, n] of [[.055, .058, .0042, 'gold', 34], [.085, .063, .0052, 'ruby', 34], [.125, .068, .0056, 'ruby', 40], [.150, .072, .0040, 'gold', 52], [.185, .076, .0062, 'ruby', 46], [.225, .080, .0066, 'ruby', 50], [.262, .086, .0086, 'pearl', 42], [.305, .092, .0094, 'pearl', 46]]) {
  for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, x = t * half * (1 - .10 * t * t), y = 1.487 - drop * (1 - abs(t) ** 2.3) - .004, big = mat === 'pearl' ? r * (.78 + .30 * (1 - abs(t))) : r * (.86 + .28 * hash(i, n, 1)), alt = mat === 'ruby' && i % 5 === 2 ? 'gold' : mat; ball(alt, x, y, surf(x, y, big + .0015), big, mat === 'pearl' ? 9 : 7); }
}
if (0) { const y = 1.482 - .285, z = surf(0, y, .012); lathe('pendant', 'gold', [[0, .010], [.012, .009], [.017, .005], [.026, .003], [.028, -.004]], [0, y, z], [0, .1, 1], 8); lathe('pendant', 'saffron', [[0, .016], [.006, .014], [.011, .008]], [0, y, z], [0, .1, 1], 20); }
/* ------------------------------------------------- plinth: eight sides, like the royal seal */
const oct = (a) => cos(PI / 8) / cos((((a + PI / 8) % (PI / 4)) + PI / 4) % (PI / 4) - PI / 8);
const step = (r, y1, y0, mat, b = .012) => lathe('plinth', mat, [[0, y1], [r - b, y1], [r - b, y1], [r, y1 - b], [r, y1 - b], [r, y0]], [0, 0, 0], [0, 1, 0], 128, oct);
step(.40, 0, -.07, 'stone'); step(.415, -.07, -.082, 'glow', .001); step(.47, -.082, -.17, 'stone'); step(.485, -.17, -.182, 'gold', .002); step(.56, -.182, -.36, 'stone'); step(.572, -.36, -.372, 'glow', .001); step(.66, -.372, -.62, 'stone');

/* ------------------------------------------------------------ shadowing */
const all = parts; let vox = new Map(); const G = .011, key = (x, y, z) => floor(x / G) + 512 + (floor(y / G) + 512) * 1024 + (floor(z / G) + 512) * 1048576;
for (const p of all) { if (p.wave) continue; for (let i = 0; i < p.f.length; i += 3) { const [a, b, c] = [p.f[i] * 3, p.f[i + 1] * 3, p.f[i + 2] * 3], L = max(hypot(p.v[a] - p.v[b], p.v[a + 1] - p.v[b + 1], p.v[a + 2] - p.v[b + 2]), hypot(p.v[a] - p.v[c], p.v[a + 1] - p.v[c + 1], p.v[a + 2] - p.v[c + 2])), n = max(1, Math.ceil(L / G)); for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) { const s = u / n, t = w / n, r = 1 - s - t; vox.set(key(p.v[a] * r + p.v[b] * s + p.v[c] * t, p.v[a + 1] * r + p.v[b + 1] * s + p.v[c + 1] * t, p.v[a + 2] * r + p.v[b + 2] * s + p.v[c + 2] * t), 1); } } }
const dirs = []; for (let i = 0; i < 64; i++) { const y = 1 - (i + .5) / 32, r = sqrt(1 - y * y), a = i * 2.39996; dirs.push([cos(a) * r, y, sin(a) * r]); }
const ao = (x, y, z, nx, ny, nz) => { let s = 0, w = 0; for (const [a, b, c] of dirs) { const k = a * nx + b * ny + c * nz; if (k < .12) continue; w += k; let open = 1; for (let t = .026; t < .30; t *= 1.22) if (vox.has(key(x + nx * .012 + a * t, y + ny * .012 + b * t, z + nz * .012 + c * t))) { open = clamp(t / .30) ** .7 * .9; break; } s += k * open; } return s / w; };

/* ----------------------------------------------------------------- saving */
const VB = [], IB = []; let base = 0, tris = 0;
for (const p of all) {
  const used = new Map(), f = p.f, out = []; for (const i of f) { if (!used.has(i)) used.set(i, used.size); out.push(used.get(i)); }
  const order = [...used.keys()];
  for (const i of order) { const a = i * 3, n = [p.n[a], p.n[a + 1], p.n[a + 2]]; VB.push([p.v[a], p.v[a + 1], p.v[a + 2], ...n, p.wave ? p.wave(i) : p.two ? .85 : ao(p.v[a], p.v[a + 1], p.v[a + 2], ...n), p.mat + (p.wave ? 32 : 0)]); }
  for (const i of out) IB.push(i + base); base += order.length; tris += out.length / 3;
}
let idx = new Uint32Array(IB); const [remap, count] = MeshoptEncoder.reorderMesh(idx, true, true);
const pos = new Int16Array(count * 3), nor = new Int8Array(count * 3), aoB = new Uint8Array(count), mat = new Uint8Array(count), SC = 32767 / 3;
for (let i = 0; i < VB.length; i++) { const j = remap[i]; if (j === 0xffffffff) continue; const q = VB[i]; for (let k = 0; k < 3; k++) { pos[j * 3 + k] = Math.round((q[k] - (k === 1 ? 1 : 0)) * SC); nor[j * 3 + k] = Math.round(clamp(q[3 + k], -1, 1) * 127); } aoB[j] = Math.round(clamp(q[6]) * 255); mat[j] = q[7]; }
/* indices as the distance back from the newest vertex: tiny numbers, small file */
let hi = 0; const code = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) { code[i] = hi - idx[i]; if (idx[i] === hi) hi++; }
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength), planes = (a, size) => { const b = bytes(a), n = b.length / size, o = Buffer.alloc(b.length); for (let s = 0; s < size; s++) for (let i = 0; i < n; i++) o[s * n + i] = b[i * size + s]; return o; };
/* store differences between neighbours, split by byte, so gzip can squeeze them */
const dPos = new Int16Array(pos.length), dNor = new Int8Array(nor.length); for (let i = 0; i < pos.length; i++) { dPos[i] = i < 3 ? pos[i] : pos[i] - pos[i - 3]; dNor[i] = i < 3 ? nor[i] : nor[i] - nor[i - 3]; }
const head = new Uint32Array([count, idx.length]);
const raw = Buffer.concat([bytes(head), planes(dPos, 6), planes(dNor, 3), bytes(aoB), bytes(mat), planes(code, 4)]), gz = gzipSync(raw, { level: 9 });
writeFileSync(new URL('src/assets/figure.bin', import.meta.url), gz);
console.log('points', count, 'triangles', tris, 'file', (gz.length / 1024).toFixed(0) + ' KB');
