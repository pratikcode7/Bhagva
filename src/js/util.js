/* ---------------------------------------------------------------- helpers */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  in2: (t) => t * t,
  in3: (t) => t * t * t,
  out3: (t) => 1 - (1 - t) ** 3,
  out5: (t) => 1 - (1 - t) ** 5,
  io3: (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  io2: (t) => (t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  back: (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2,
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
/* a small seeded random, so the drawings look the same every time */
const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(p, i).name.replace('[0]', '');
    u[name] = gl.getUniformLocation(p, name);
  }
  return { p, u };
}
function texture(gl, src, premul = true) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/* ------------------------------------------------------------------ sound
   Sword and cloth effects, made on the fly. The music is in main.js. */
const sound = (() => {
  let ac, out, noise, on = false;
  const start = () => {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  const env = (peak, a, d) => {
    const g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    g.connect(out);
    return g;
  };
  const tone = (f, peak, d, type = 'sine', to) => {
    const o = ac.createOscillator(), g = env(peak, .004, d), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    o.connect(g); o.start(); o.stop(t + d + .1);
  };
  const hiss = (f0, f1, peak, a, d, q = 1) => {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = env(peak, a, d), t = ac.currentTime;
    s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    s.connect(b); b.connect(g); s.start(); s.stop(t + a + d + .1);
  };
  const kit = {
    whoosh: () => hiss(240, 1900, .5, .5, .25, .8),
    clang: () => {
      [1180, 1767, 2541, 3390, 4830, 6120].forEach((f, i) => tone(f * (1 + Math.random() * .01), .2 / (1 + i * .5), 1.3 - i * .15));
      hiss(5200, 2600, .5, .003, .16); tone(150, .5, .25, 'sine', 60);
    },
    scrape: () => hiss(3000, 7600, .22, .05, .38, 6),
    cloth: () => hiss(420, 1100, .5, .18, .5, .7),
    slash: () => { hiss(900, 6200, .42, .05, .22, 1.4); tone(2300, .05, .5); tone(3480, .035, .6); },
    boom: () => { tone(110, .95, .9, 'sine', 34); hiss(500, 90, .6, .004, .35, .6); },
    fire: () => hiss(700, 2600, .3, .2, .8, .5),
    coin: () => { tone(1568, .1, .25, 'triangle'); setTimeout(() => tone(2349, .1, .4, 'triangle'), 80); },
    tick: () => tone(1900, .05, .07, 'triangle'),
  };
  return {
    get on() { return on; },
    set(v) {
      try { if (v && !ac) start(); on = v; if (ac) ac[on ? 'resume' : 'suspend'](); } catch { on = false; }
    },
    /* effects sit quietly under the music */
    level(v) { if (out) out.gain.value = v; },
    play(n) { if (on && ac) kit[n](); },
  };
})();
