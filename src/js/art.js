/* ---------------------------------------------------------- scene drawings
   Each scene's outlines are drawn once on a canvas, then lit by the shader.
   Red = far buildings, green = near shapes, blue = things that glow. */
const art = (() => {
  const W = 1600, H = 900, R = '#f00', G = '#0f0';
  const sheet = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    return g;
  };
  const poly = (g, pts, col) => {
    g.fillStyle = col; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath(); g.fill();
  };

  /* a stepped basalt hill with a flat top */
  function mesa(g, col, x, y, w, spread, seed) {
    const r = rng(seed);
    let lx = x - w / 2, rx = x + w / 2, yy = y;
    const left = [[lx, y]], right = [[rx, y]];
    while (yy < H + 60) {
      yy += 26 + r() * 46; lx -= r() * 7; rx += r() * 7;
      left.push([lx, yy]); right.push([rx, yy]);
      yy += 8 + r() * 20; lx -= spread * (.5 + r() * .9); rx += spread * (.5 + r() * .9);
      left.push([lx, yy]); right.push([rx, yy]);
    }
    poly(g, [...left.reverse(), ...right], col);
  }
  function merlons(g, col, x0, x1, y, s = 11) {
    g.fillStyle = col;
    const n = Math.max(1, Math.round((x1 - x0) / (s * 1.55))), st = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * st + st * .16, w = st * .68;
      g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x, y - s * .65);
      g.quadraticCurveTo(x, y - s * 1.1, x + w / 2, y - s * 1.45);
      g.quadraticCurveTo(x + w, y - s * 1.1, x + w, y - s * .65);
      g.lineTo(x + w, y + 1); g.fill();
    }
  }
  function wall(g, col, x0, x1, y, h, s = 11) { g.fillStyle = col; g.fillRect(x0, y, x1 - x0, h); merlons(g, col, x0, x1, y, s); }
  function bastion(g, col, x, y, r, h, s = 11) {
    poly(g, [[x - r, y], [x + r, y], [x + r * 1.22, y + h], [x - r * 1.22, y + h]], col);
    merlons(g, col, x - r, x + r, y, s);
  }
  function banner(g, x, t, k, a) {
    g.fillStyle = `rgba(0,0,255,${a})`; g.beginPath(); g.moveTo(x, t);
    g.quadraticCurveTo(x + 18 * k, t - 5 * k, x + 46 * k, t + 5 * k);
    g.lineTo(x + 27 * k, t + 12 * k); g.lineTo(x + 42 * k, t + 25 * k);
    g.quadraticCurveTo(x + 18 * k, t + 18 * k, x, t + 24 * k); g.fill();
  }
  function flag(g, x, y, h, k = 1, col = R) {
    g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.stroke();
    banner(g, x, y - h + 2, k, .62);
  }
  function lamp(g, x, y, r = 3, a = 1) { g.fillStyle = `rgba(0,0,255,${a})`; g.beginPath(); g.ellipse(x, y, r, r * 1.5, 0, 0, 7); g.fill(); }
  function arch(g, x, y, w, h, a = .5) {
    g.fillStyle = `rgba(0,0,255,${a})`; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h * .55);
    g.quadraticCurveTo(x - w / 2, y - h * .85, x, y - h);
    g.quadraticCurveTo(x + w / 2, y - h * .85, x + w / 2, y - h * .55);
    g.lineTo(x + w / 2, y); g.fill();
  }
  function tree(g, col, x, y, s, r) {
    g.strokeStyle = col; g.lineCap = 'round';
    const limb = (x0, y0, a, l, w, d) => {
      const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
      g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      if (d === 0) {
        g.fillStyle = col;
        for (let i = 0; i < 9; i++) {
          g.beginPath();
          g.ellipse(x1 + (r() - .5) * s * .34, y1 + (r() - .5) * s * .22, s * .05 + r() * s * .06, s * .03 + r() * s * .04, r() * 3, 0, 7);
          g.fill();
        }
        return;
      }
      const n = 2 + (r() > .5 ? 1 : 0);
      for (let i = 0; i < n; i++) limb(x1, y1, a + (r() - .5) * 1.5, l * (.62 + r() * .22), w * .66, d - 1);
    };
    limb(x, y, -Math.PI / 2 + (r() - .5) * .2, s * .34, s * .055, 4);
    g.lineCap = 'butt';
  }
  function grass(g, y, seed, hgt = 34) {
    const r = rng(seed); g.strokeStyle = G; g.lineWidth = 2;
    for (let x = -10; x < W + 10; x += 3) {
      const h = hgt * (.3 + r());
      g.beginPath(); g.moveTo(x, y + 12);
      g.quadraticCurveTo(x + (r() - .5) * 12, y - h * .5, x + (r() - .2) * 24, y - h); g.stroke();
    }
  }
  const ground = (g, pts) => poly(g, [...pts, [W + 20, H + 20], [-20, H + 20]], G);
  function dome(g, col, x, y, r) {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - r * .82, y);
    g.bezierCurveTo(x - r * 1.35, y - r * .75, x - r * .55, y - r * 1.25, x, y - r * 1.75);
    g.bezierCurveTo(x + r * .55, y - r * 1.25, x + r * 1.35, y - r * .75, x + r * .82, y); g.fill();
    g.fillRect(x - 1.5, y - r * 2.1, 3, r * .5); g.fillRect(x - r, y - 2, r * 2, r * .22);
  }
  function kiosk(g, col, x, y, s) {
    g.fillStyle = col;
    for (const k of [-.8, -.3, .3, .8]) g.fillRect(x + k * s - 2, y - s, 4, s);
    g.fillRect(x - s * 1.15, y - s * 1.08, s * 2.3, s * .14);
    dome(g, col, x, y - s, s * .8);
  }
  function ship(g, x, y, s) {
    g.fillStyle = G; g.beginPath(); g.moveTo(x - s, y - s * .28);
    g.quadraticCurveTo(x - s * .8, y + s * .2, x - s * .3, y + s * .2); g.lineTo(x + s * .65, y + s * .2);
    g.quadraticCurveTo(x + s * 1.05, y + s * .08, x + s * 1.35, y - s * .42);
    g.quadraticCurveTo(x + s * .6, y - s * .06, x, y - s * .06); g.closePath(); g.fill();
    g.strokeStyle = G;
    for (const [mx, mh] of [[-.25, 1.5], [.5, 1.25]]) {
      g.lineWidth = s * .04; g.beginPath(); g.moveTo(x + mx * s, y); g.lineTo(x + mx * s + s * .06, y - mh * s); g.stroke();
      g.beginPath(); g.moveTo(x + (mx - .52) * s, y - s * .36);
      g.quadraticCurveTo(x + (mx + .5) * s, y - s * .4, x + (mx + .62) * s, y - s * .3);
      g.quadraticCurveTo(x + (mx + .6) * s, y - mh * s * .7, x + (mx + .16) * s, y - mh * s * 1.12);
      g.quadraticCurveTo(x + (mx - .05) * s, y - mh * s * .6, x + (mx - .52) * s, y - s * .36); g.fill();
    }
    flag(g, x - s * .19, y - s * 1.48, s * .22, s / 90, G);
  }
  function man(g, x, y, s, spear) {
    g.fillStyle = G;
    g.beginPath(); g.ellipse(x, y - s * .92, s * .1, s * .12, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x, y - s, s * .14, s * .07, -.2, 0, 7); g.fill();
    poly(g, [[x - s * .17, y - s * .8], [x + s * .17, y - s * .8], [x + s * .21, y - s * .3], [x + s * .13, y], [x - s * .13, y], [x - s * .21, y - s * .3]], G);
    if (spear) {
      g.strokeStyle = G; g.lineWidth = s * .035; g.beginPath(); g.moveTo(x + s * .24, y); g.lineTo(x + s * .26, y - s * 1.6); g.stroke();
      poly(g, [[x + s * .2, y - s * 1.58], [x + s * .32, y - s * 1.58], [x + s * .26, y - s * 1.85]], G);
    }
  }
  function palm(g, x, y) {
    g.strokeStyle = R; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 40, x + 12, y - 54); g.stroke();
    for (let k = 0; k < 7; k++) {
      const c = Math.cos(k * .9), s = Math.sin(k * .9);
      g.beginPath(); g.moveTo(x + 12, y - 54); g.quadraticCurveTo(x + 12 + c * 14, y - 68 + s * 10, x + 12 + c * 24, y - 52 + s * 14); g.stroke();
    }
  }

  const draw = [
    function home(g) {
      ground(g, [[-20, 862], [300, 846], [760, 866], [1100, 850], [1620, 870]]);
      grass(g, 862, 4, 26);
    },
    function shivneri(g) {
      mesa(g, R, 640, 372, 350, 30, 11); wall(g, R, 468, 812, 350, 40);
      for (const x of [468, 590, 715, 812]) bastion(g, R, x, 334, 22, 60);
      g.fillStyle = R; g.fillRect(612, 292, 66, 60); poly(g, [[598, 294], [645, 258], [692, 294]], R);
      arch(g, 645, 350, 20, 34, 1); lamp(g, 629, 316, 4); lamp(g, 661, 316, 4);
      wall(g, R, 520, 780, 452, 30, 9); bastion(g, R, 560, 440, 16, 50, 9); arch(g, 700, 482, 22, 34, .45);
      const r = rng(3);
      ground(g, [[-20, 760], [180, 792], [420, 838], [820, 852], [1200, 826], [1620, 780]]);
      grass(g, 835, 9); tree(g, G, 70, 800, 330, r); tree(g, G, 1560, 800, 200, r);
    },
    function torna(g) {
      mesa(g, R, 230, 486, 170, 26, 4); wall(g, R, 150, 312, 470, 22, 8); flag(g, 232, 470, 78, 1);
      mesa(g, R, 985, 452, 190, 24, 14); wall(g, R, 895, 1078, 436, 22, 8); flag(g, 985, 436, 84, 1.1);
      mesa(g, R, 610, 330, 260, 30, 23); wall(g, R, 480, 742, 312, 36);
      for (const x of [480, 610, 742]) bastion(g, R, x, 298, 24, 64);
      arch(g, 548, 348, 26, 40, .6); flag(g, 612, 296, 136, 2.1);
      const r = rng(8);
      ground(g, [[-20, 820], [260, 800], [620, 846], [1000, 838], [1620, 792]]);
      grass(g, 832, 2); tree(g, G, 40, 812, 290, r);
      for (let i = 0; i < 9; i++) man(g, 560 + i * 46 + r() * 14, 846 + r() * 8, 46 + r() * 8, i % 2);
    },
    function pratapgad(g) {
      mesa(g, R, 560, 356, 230, 44, 31); wall(g, R, 446, 680, 336, 34);
      for (const x of [446, 530, 610, 680]) bastion(g, R, x, 320, 22, 70);
      bastion(g, R, 380, 424, 24, 70); bastion(g, R, 748, 418, 22, 70); wall(g, R, 380, 748, 446, 26, 9);
      flag(g, 568, 324, 96, 1.4);
      for (const x of [470, 540, 640]) lamp(g, x, 326, 3);
      const r = rng(17);
      ground(g, [[-20, 742], [240, 800], [600, 836], [980, 836], [1620, 752]]);
      poly(g, [[712, 836], [726, 764], [780, 726], [834, 764], [848, 836]], G); /* the meeting tent */
      g.fillStyle = G; g.fillRect(778, 700, 4, 30); arch(g, 780, 836, 34, 66, .85);
      for (const [x, s] of [[-10, 430], [110, 320], [236, 240], [330, 180], [1600, 170]]) tree(g, G, x, 830, s, r);
      grass(g, 840, 6, 44);
    },
    function agra(g) {
      const y = 520;
      wall(g, R, -20, 1620, y, 160, 15);
      for (let x = 40; x < 1620; x += 210) { bastion(g, R, x, y - 34, 48, 210, 15); kiosk(g, R, x, y - 48, 24); }
      wall(g, R, 500, 800, 396, 130, 12); dome(g, R, 650, 396, 78); dome(g, R, 540, 396, 34); dome(g, R, 760, 396, 34);
      for (const [x, s] of [[440, 34], [862, 34], [1180, 30], [190, 30]]) kiosk(g, R, x, 472, s);
      arch(g, 650, 520, 62, 104, .5);
      for (const x of [534, 568, 732, 766]) arch(g, x, 480, 16, 38, .5);
      for (let x = 40; x < 1620; x += 70) lamp(g, x + 12, y + 40, 2.6, .85);
      ground(g, [[-20, 800], [300, 818], [700, 830], [1200, 818], [1620, 806]]);
      grass(g, 826, 12, 26);
      for (const [x, s] of [[600, 92], [900, 78]]) { /* two men carry a big basket on a pole */
        man(g, x, 834, s); man(g, x + s * 2.1, 834, s);
        g.strokeStyle = G; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 20, 834 - s * .8); g.lineTo(x + s * 2.35, 834 - s * .8); g.stroke();
        g.lineWidth = 2; g.beginPath(); g.moveTo(x + s, 834 - s * .8); g.lineTo(x + s * .72, 834 - s * .48); g.moveTo(x + s, 834 - s * .8); g.lineTo(x + s * 1.35, 834 - s * .48); g.stroke();
        g.fillStyle = G; g.beginPath(); g.ellipse(x + s * 1.04, 834 - s * .3, s * .42, s * .26, 0, 0, 7); g.fill();
        lamp(g, x + s * 2.42, 834 - s * .62, 5);
      }
    },
    function sinhagad(g) {
      const r = rng(41), pts = [[-20, 300], [640, 300], [700, 306]];
      let x = 704, y = 306;
      while (y < 900) { x += (r() - .42) * 26; y += 26 + r() * 30; pts.push([x, y]); if (r() > .72) { x += 14; pts.push([x, y + 3]); } }
      pts.push([x, 920], [-20, 920]); poly(g, pts, R);
      wall(g, R, -20, 690, 272, 40, 13);
      for (const bx of [60, 260, 470, 672]) bastion(g, R, bx, 250, 34, 84, 13);
      flag(g, 474, 250, 108, 1.6);
      for (const lx of [60, 160, 260, 366, 470, 570, 672]) lamp(g, lx, 238, 4.5);
      for (const [rx, e] of [[712, 830], [756, 760]]) { /* ropes and climbers */
        g.strokeStyle = R; g.lineWidth = 2.5; g.beginPath(); g.moveTo(rx - 24, 296); g.quadraticCurveTo(rx + 34, 420, rx + 30, e); g.stroke();
        for (let k = 0; k < 4; k++) {
          const t = .2 + k * .2, cx = rx + 12 + 18 * Math.sin(t * 3), cy = 300 + (e - 300) * t;
          g.fillStyle = R; g.beginPath(); g.ellipse(cx, cy, 9, 17, .25, 0, 7); g.fill();
          g.beginPath(); g.arc(cx + 5, cy - 21, 7, 0, 7); g.fill();
          g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy - 8); g.lineTo(cx + 7, cy - 34); g.moveTo(cx - 2, cy + 12); g.lineTo(cx - 12, cy + 30); g.stroke();
        }
      }
      ground(g, [[-20, 828], [400, 850], [1000, 852], [1620, 806]]);
      grass(g, 846, 22, 36); tree(g, G, 1540, 820, 300, r);
    },
    function sindhudurg(g) {
      poly(g, [[250, 560], [300, 528], [420, 520], [900, 518], [1010, 532], [1070, 560]], R);
      wall(g, R, 300, 1020, 470, 70, 13);
      for (const x of [300, 392, 480, 600, 700, 800, 910, 1020]) bastion(g, R, x, 446, 34, 104, 13);
      g.fillStyle = R; g.fillRect(560, 408, 120, 70); poly(g, [[544, 410], [620, 372], [696, 410]], R);
      arch(g, 620, 540, 30, 48, .6); flag(g, 620, 376, 92, 1.7);
      for (const x of [392, 480, 700, 800]) lamp(g, x, 436, 3);
      for (const x of [430, 500, 760, 840, 890, 350]) palm(g, x, 470);
      ship(g, 820, 752, 92); ship(g, 470, 650, 46); ship(g, 1010, 624, 28);
    },
    function raigad(g) {
      mesa(g, R, 620, 430, 720, 34, 52); wall(g, R, 262, 980, 412, 36);
      for (const x of [262, 400, 840, 980]) bastion(g, R, x, 396, 26, 64);
      g.fillStyle = R; g.fillRect(548, 268, 46, 150); g.fillRect(646, 268, 46, 150); g.fillRect(536, 246, 168, 46);
      merlons(g, R, 536, 704, 246, 13); arch(g, 620, 418, 52, 118, .95);
      /* the royal umbrella that gives a Chhatrapati his title */
      g.fillStyle = R; g.fillRect(617, 150, 6, 100); g.beginPath(); g.moveTo(556, 178); g.quadraticCurveTo(574, 126, 620, 120); g.quadraticCurveTo(666, 126, 684, 178); g.fill();
      for (let i = 0; i <= 8; i++) lamp(g, 560 + i * 15, 183, 3.4, .8);
      lamp(g, 620, 112, 5);
      for (const [x, h] of [[300, 110], [430, 140], [500, 120], [740, 120], [812, 140], [940, 110]]) flag(g, x, 400, h, 1.5);
      const r = rng(77);
      ground(g, [[-20, 808], [400, 824], [900, 832], [1620, 806]]);
      for (let i = 0; i < 64; i++) man(g, -10 + i * 26 + r() * 14, 852 + r() * 22, 62 + r() * 18, r() > .55);
      for (const x of [190, 700, 900, 1320, 1500]) { g.strokeStyle = G; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 850); g.lineTo(x, 660); g.stroke(); banner(g, x, 662, 1.9, .5); }
    },
    function legacy(g) {
      [[120, 560, 120], [290, 500, 130], [452, 452, 120], [640, 408, 190], [846, 450, 130], [1010, 498, 120], [1180, 548, 130], [1390, 590, 120]].forEach(([x, y, w], i) => {
        mesa(g, R, x, y, w, 24, 60 + i); wall(g, R, x - w / 2, x + w / 2, y - 14, 22, 8);
        for (const k of [-.4, .4]) { bastion(g, R, x + w * k, y - 24, 12, 40, 7); lamp(g, x + w * k, y - 36, 4); }
        flag(g, x, y - 14, i === 3 ? 120 : 66, i === 3 ? 1.8 : 1);
      });
      /* the eight-sided royal seal in the sky */
      for (const [rad, lw, a] of [[150, 5, .5], [128, 2, .35]]) {
        g.strokeStyle = `rgba(0,0,255,${a})`; g.lineWidth = lw; g.beginPath();
        for (let i = 0; i < 9; i++) { const t = Math.PI / 8 + i * Math.PI / 4; g.lineTo(690 + Math.cos(t) * rad, 232 + Math.sin(t) * rad); }
        g.stroke();
      }
      ground(g, [[-20, 830], [500, 846], [1000, 842], [1620, 816]]);
      grass(g, 842, 31); tree(g, G, 30, 826, 250, rng(88));
    },
  ];
  return draw.map((fn) => () => { const g = sheet(); fn(g); return g.canvas; });
})();
