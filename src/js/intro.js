/* -------------------------------------------------------------- the opening
   0.2  swords rush in         0.95 tips clash        1.04 blades cross
   1.45 blades become a flag   2.1  portrait appears  3.25 flag is cut in two
   4.1  halves fall shut       4.72 they meet         4.92 cloth burns away
   5.85 home page                                                            */
const T = { clash: .95, cross: 1.04, morph: 1.45, face: 2.0, cut: 3.25, fall: 4.08, shut: 4.72, burn: 4.92, end: 5.85 };
const CUES = [[.12, 'whoosh'], [T.clash, 'clang'], [T.cross + .02, 'scrape'], [1.7, 'cloth'], [T.cut, 'slash'], [T.fall, 'cloth'], [T.shut, 'boom'], [T.burn, 'fire']];
/* the middle line of the sword picture, from handle to tip */
const SPINE = [.40, .42, .37, .42, .40, .379, .356, .363, .396, .467, .579, .743, .965];

const NOISE = `
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+vec2(7.3,3.1);a*=.5;}return s;}
`;
const FLAG_GLSL = `
uniform float uT,uAsp,uW,uAmp; uniform vec4 uF; uniform vec2 uShake;
vec3 flagP(vec2 uv){
 float notch=.34*(1.-abs(2.*uv.y-1.)); float u=uv.x*(1.-notch);
 float y=(.5-uv.y)*mix(1.,.84,u), w=pow(max(u,0.),.75)*uAmp, ph=u*7.2-uT*5.4+uv.y*1.4;
 float z=w*(.19*sin(ph)+.075*sin(ph*2.1+uv.y*4.+1.)+.035*sin(u*15.-uT*8.5+uv.y*6.));
 float x=u-.035*w*(1.+sin(ph+1.2)); y+=w*.035*sin(ph+.9)-.05*u*u;
 return vec3(uF.x+x*uF.z*uW,uF.y-uF.w*.5+y*uF.w,z);
}
vec2 persp(vec3 P){return P.xy/max(1.-P.z*.42,.12);}
vec4 toClip(vec2 p){return vec4((p+uShake)/vec2(uAsp,1.),0.,1.);}
`;
const CLOTH_VS = FLAG_GLSL + `
layout(location=0) in vec2 g; uniform float uSide,uK,uTh,uRip,uForm; uniform vec4 uLA,uLB; out vec2 vF; out vec3 vN; out float vA;
vec3 P(vec2 q){
 float a=q.x; vec2 uv=vec2(uSide<0.?a*.5:1.-a*.5,q.y);
 vec3 f=flagP(uv); float h=mix(.46,-.12,q.y);
 vec2 ab=mix(uLA.xy+uLA.zw*h,uLB.xy+uLB.zw*mix(.46,-.46,q.y),uv.x); float bow=sin(uv.x*3.1416);
 f=mix(vec3(ab.x,ab.y-.10*bow*(q.y-.3),.10*bow*sin(uv.x*9.-uT*9.+q.y*3.)),f,uForm);
 float th=uTh+.22*sin(uTh)*sin(q.y*4.+a*3.-uT*5.)-.35*a*a*sin(uTh*2.)*.5;
 float wv=.05*sin(a*13.+q.y*2.+uT*2.2)+.03*sin(a*27.-q.y*5.-uT*3.);
 vec3 c=vec3(uSide*(uAsp*1.06-a*uAsp*1.062*cos(th)),(1.-2.*q.y)*1.16,a*uAsp*sin(th)*.85+wv*(1.-a*.6)+uRip*.16*sin(a*15.-uT*17.)*a);
 float k=clamp(uK*1.35-a*.18-.17*q.y,0.,1.); k=k*k*(3.-2.*k);
 return mix(f,c,k);
}
void main(){
 vec3 p=P(g),dx=P(g+vec2(.012,0.))-p,dy=P(g+vec2(0.,.012))-p; vec3 cr=cross(dx,dy); vN=dot(cr,cr)>1e-16?normalize(cr):vec3(0.,0.,1.);
 vF=vec2(uSide<0.?g.x*.5:1.-g.x*.5,g.y); vA=g.x; gl_Position=toClip(persp(p));
}`;
const CLOTH_FS = NOISE + `
in vec2 vF; in vec3 vN; in float vA; uniform float uT,uK,uCutG,uLight; out vec4 o;
void main(){
 vec3 N=vN/max(length(vN),1e-4); if(N.z<0.)N=-N;
 float df=dot(N,normalize(vec3(-.5,.55,.7))), w=.5+.5*df;
 vec3 c=mix(vec3(.17,.022,.0),vec3(1.02,.385,.05),smoothstep(.30,.97,w));
 c+=vec3(1.,.62,.22)*pow(max(dot(N,normalize(vec3(-.25,.35,.95))),0.),26.)*.34;
 c*=.95+.05*sin(vF.x*1500.)*sin(vF.y*1100.); c*=.86+.22*n2(vF*vec2(7.,5.))+.08*n2(vF*vec2(60.,260.));
 float ed=min(min(vF.y,1.-vF.y),(1.-vF.x)*1.4); float tk=1.-smoothstep(0.,.45,uK), tr=(smoothstep(.030,.022,ed)+smoothstep(.004,.0,abs(ed-.042))*.8)*tk;
 c=mix(c,vec3(1.,.74,.32)*(.35+.9*w),clamp(tr,0.,1.));
 float seam=smoothstep(.975,.99,vA)*uK; c=mix(c,vec3(1.,.74,.32)*(.4+.9*w),seam*.85);
 c+=vec3(1.6,.95,.35)*exp(-(1.-vA)*34.)*uCutG;
 c*=uLight; if(!(c.r+c.g+c.b<60.))c=vec3(.9,.34,.04); o=vec4(c,1.);
}`;
const SWORD_VS = FLAG_GLSL + `
layout(location=0) in vec2 g; uniform vec2 uC; uniform float uAng,uL,uWd,uFlip,uMorph,uEdge,uSp[13]; out vec2 vU; out float vS;
float sp(float v){float x=v*12.; int i=int(min(floor(x),11.)); return mix(uSp[i],uSp[i+1],x-float(i));}
void main(){
 vec2 d=vec2(cos(uAng),sin(uAng)),n=vec2(-d.y,d.x); float s=sp(g.y);
 vec2 p=uC+d*(g.y-.5)*uL+n*uFlip*uWd*mix(g.x-.5,(g.x-s)*.42,uMorph);
 vec2 e=persp(flagP(vec2(1.,1.-g.y)))+vec2((g.x-s)*.09,0.);
 vU=g; vS=s; gl_Position=toClip(mix(p,e,uEdge));
}`;
const SWORD_FS = `
in vec2 vU; in float vS; uniform sampler2D uTex; uniform float uHeat,uAlpha,uPole,uGlint; out vec4 o;
void main(){
 vec4 t=texture(uTex,vU); vec3 c=t.rgb*t.rgb*1.5+t.rgb*.25; float a=t.a;
 c+=t.a*exp(-pow((vU.y-uGlint)*7.,2.))*vec3(1.2,.95,.55);
 c=mix(c,vec3(1.9,.72,.12)*a,uHeat);
 float x=(vU.x-vS)/.16, tip=smoothstep(1.,.955,vU.y), kn=.95*exp(-pow((vU.y-.945)*70.,2.)); float hw=mix(.06,.62,tip)+kn;
 float m=smoothstep(hw,hw-.16,abs(x)); float sh=sqrt(max(1.-x*x/(hw*hw),0.));
 vec3 pc=mix(vec3(.10,.05,.015),vec3(.95,.66,.27),pow(sh,1.4))+vec3(1.,.85,.5)*pow(sh,14.)*.35; pc*=.8+.2*step(.06,fract(vU.y*16.));
 pc=mix(pc,vec3(2.1,1.05,.3),uHeat);
 c=mix(c,pc*m,uPole); a=mix(a,m,uPole); o=vec4(c,a)*uAlpha;
}`;
const FULL_VS = 'out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}';
const BACK_FS = NOISE + `
in vec2 v; uniform sampler2D uTex; uniform float uT,uAsp,uFace,uGlow; uniform vec2 uGp,uShake; uniform vec4 uBox; out vec4 o;
void main(){
 vec2 p=(v*2.-1.)*vec2(uAsp,1.)-uShake;
 float sm=fbm(p*1.5+vec2(uT*.12,-uT*.1)); vec3 c=vec3(.006,.0045,.0035)+vec3(.05,.02,.006)*sm*smoothstep(1.4,.1,length(p));
 c+=vec3(.75,.25,.03)*uGlow*exp(-length(p-uGp)*1.9)*(.5+.7*sm);
 vec2 u=(p-uBox.xy)/uBox.zw+.5; u.y=1.-u.y;
 if(uFace>0.&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){
  vec3 t=texture(uTex,u).rgb; vec3 g=t*t*2.4+t*.9; float l=dot(g,vec3(.35,.5,.15)); g=mix(vec3(l)*vec3(1.08,.98,.86),g,.62);
  float n=fbm(u*vec2(4.,7.)+vec2(uT*.25,uT*.4)); g*=.6+.8*n;
  float rv=smoothstep(0.,.35,uFace*1.4-(1.-u.y)*.25-n*.55);
  float ed=smoothstep(0.,.14,u.x)*smoothstep(1.,.84,u.x)*smoothstep(0.,.1,u.y)*smoothstep(1.,.86,u.y);
  float el=smoothstep(1.,.2,length((u-vec2(.60,.42))/vec2(.40,.46))); c*=1.-.9*el*uFace; c+=min(g,vec3(.85))*rv*ed*.62;
 }
 o=vec4(c,1.);
}`;
const PART_VS = `
layout(location=0) in vec2 c; layout(location=1) in vec4 s; layout(location=2) in float k;
uniform float uT,uAsp; uniform vec2 uX,uShake; uniform vec4 uF; out vec2 vC; out vec4 vK;
const float PI2=6.28318;
vec3 at(float t){ // x, y, remaining life
 if(k<.5){float y=fract(s.x+t*.06*(.4+s.y))*2.4-1.2; return vec3((s.z*2.-1.)*uAsp*1.1+sin(t*.8+s.w*30.)*.06,y,.35*smoothstep(0.,.5,t)*(.4+.6*sin(t*4.+s.w*60.)*.5+.3));}
 float tb,life; vec2 p,d; float a;
 if(k<1.5){tb=${T.clash};life=.35+.75*s.y;a=s.z*PI2;d=vec2(cos(a),sin(a)*.85+.2)*mix(.5,4.6,s.w*s.w);p=uX;}
 else if(k<2.5){tb=${T.cross}+.4*s.x;life=.25+.45*s.y;a=1.57+(s.z-.5)*2.6;d=vec2(cos(a),sin(a))*mix(.5,2.6,s.w);p=uX;}
 else if(k<3.5){tb=${T.shut};life=.35+.6*s.y;p=vec2(0.,s.z*2.2-1.1);d=vec2((s.x<.5?-1.:1.)*mix(.2,2.8,s.w),(s.y-.5)*1.1);}
 else if(k<4.5){tb=${T.burn}-.05+.85*s.x;life=.5+.5*s.y;p=vec2((s.w<.5?-1.:1.)*uAsp*clamp(s.x*1.1-.05+.12*(s.y-.5),0.,1.),s.z*2.2-1.1);d=vec2((s.y-.5)*.5,.35+.9*s.y);}
 else{tb=1.65+.8*s.x;life=.4+.6*s.y;p=vec2(uF.x+uF.z*s.x,uF.y-uF.w*s.z);d=vec2(.5+s.y,(s.w-.4)*1.2);}
 float q=t-tb; if(q<0.||q>life)return vec3(9.,9.,0.);
 float dr=k<1.5?2.2:3.; p+=d*(1.-exp(-dr*q))/dr; if(k<2.5)p.y-=.95*q*q; if(k>3.5&&k<4.5)p.x+=.05*sin(q*9.+s.x*40.);
 return vec3(p,(1.-q/life)*(k<2.5?smoothstep(0.,.06,q):1.));
}
void main(){
 vec3 b=at(uT),a=at(uT-.016); if(a.z<=0.||a.x>8.||abs(a.y-b.y)>.5)a=b; vec2 m=b.xy-a.xy; float l=length(m); vec2 d=l>1e-4?m/l:vec2(1,0),n=vec2(-d.y,d.x);
 float w=(k<.5?.0045:.0062)*(.5+s.y)*(k<1.5&&k>.5?1.15:1.); float ln=max(w,l*1.05);
 vec2 p=(a.xy+b.xy)*.5+d*c.x*ln+n*c.y*w; vC=c; vK=vec4(b.z,k,s.y,s.w); gl_Position=b.z<=0.?vec4(9.,9.,0.,1.):vec4((p+uShake)/vec2(uAsp,1.),0.,1.);
}`;
const PART_FS = `
in vec2 vC; in vec4 vK; out vec4 o;
void main(){float r=length(vC); float a=smoothstep(1.,.1,r)*vK.x; vec3 c=mix(vec3(1.,.22,.02),vec3(1.5,.95,.42),vK.x*vK.x); c=mix(c,vec3(2.4,2.,1.4),smoothstep(.8,1.,vK.x)*step(.5,vK.y)); o=vec4(c*a*1.7,0.);}`;
const BLUR_FS = `
in vec2 v; uniform sampler2D uTex; uniform vec2 uD; uniform float uCutoff; out vec4 o;
void main(){vec3 s=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){float g=exp(-float(i*i)/10.); vec3 c=texture(uTex,v+uD*float(i)).rgb; if(!(c.r+c.g+c.b<200.))c=vec3(0.); s+=max(c-uCutoff,0.)*g; w+=g;} o=vec4(s/w,1.);}`;
const POST_FS = NOISE + `
in vec2 v; uniform sampler2D uTex,uB1,uB2; uniform float uAsp,uT,uBurn,uFlash,uCA,uZoom; uniform vec4 uS1,uS2; uniform vec3 uCut; out vec4 o;
vec2 shock(vec2 p,vec4 s){vec2 q=p-s.xy; float d=length(q)+1e-4, f=exp(-(d-s.z*2.9)*(d-s.z*2.9)/.029)*s.w*exp(-s.z*3.2); return q/d*f;}
void main(){
 vec2 p=(v*2.-1.)*vec2(uAsp,1.); vec2 q=p; q-=shock(p,uS1); q-=shock(p,uS2);
 vec2 u=q/vec2(uAsp,1.)*.5+.5; vec2 ca=(u-.5)*uCA;
 vec3 c=vec3(0.); for(int i=0;i<5;i++){float f=float(i)/4.; vec2 z=(u-.5)*(1.-uZoom*f)+.5; c+=vec3(texture(uTex,z+ca).r,texture(uTex,z).g,texture(uTex,z-ca).b);} c/=5.;
 c+=texture(uB1,u).rgb*.75+texture(uB2,u).rgb*.85;
 c+=vec3(1.,.78,.45)*uFlash*(.07+1.5*exp(-length(p-uS1.xy)*2.1));
 float cx=abs(p.x-uCut.x); if(uCut.y>.001)c+=vec3(1.5,1.,.5)*uCut.y*(smoothstep(.008,0.,cx)*2.2+exp(-cx*16.)*.8)*smoothstep(uCut.z,uCut.z-.35,abs(p.y));
 c*=.66+.34*pow(clamp(16.*v.x*v.y*(1.-v.x)*(1.-v.y),0.,1.),.3);
 c=pow(clamp(c,0.,1.),vec3(.625)); c=mix(c,c*c*(3.-2.*c),.42); c+=(h2(gl_FragCoord.xy+fract(uT)*91.)-.5)*.035;
 float a=1.; vec3 fire=vec3(0.);
 if(uBurn>0.){
  float n=fbm(p*2.5+vec2(0.,-uT*.5)); float e=abs(p.x)/uAsp*.9+.12*abs(p.y)+(n-.5)*(.12+.62*smoothstep(0.,.5,abs(p.x)/uAsp))-(uBurn*1.56-.07);
  a=smoothstep(0.,.012,e); c*=mix(vec3(.10,.02,.0),vec3(1.),smoothstep(.0,.15,e));
  float hot=exp(-max(e,0.)*42.)*a+exp(min(e,0.)*30.)*(1.-a)*.55; fire=vec3(1.4,.52,.08)*hot+vec3(1.,.9,.6)*exp(-abs(e)*130.);
  fire*=smoothstep(1.02,.86,uBurn)*smoothstep(0.,.05,uBurn);
 }
 o=vec4(clamp(c,0.,1.)*a+fire,a);
}`;

function makeIntro(canvas, imgs, on) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const fmt = hdr ? gl.RGBA16F : gl.RGBA8, type = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const P = {
    cloth: program(gl, CLOTH_VS, CLOTH_FS), sword: program(gl, SWORD_VS, SWORD_FS), back: program(gl, FULL_VS, BACK_FS),
    part: program(gl, PART_VS, PART_FS), blur: program(gl, FULL_VS, BLUR_FS), post: program(gl, FULL_VS, POST_FS),
  };
  const tSword = texture(gl, imgs.sword), tDark = texture(gl, imgs.dark);

  function grid(nx, ny) {
    const v = [], ix = [];
    for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) v.push(x / nx, y / ny);
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const a = y * (nx + 1) + x, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    return { vao, n: ix.length };
  }
  const gCloth = grid(84, 56), gSword = grid(10, 72), empty = gl.createVertexArray();
  const parts = (() => {
    const r = rng(1674), d = [];
    for (const [kind, n] of [[0, 170], [1, 320], [2, 200], [3, 240], [4, 420], [5, 130]]) for (let i = 0; i < n; i++) d.push(r(), r(), r(), r(), kind);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(2, 1);
    return { vao, n: d.length / 5 };
  })();

  /* off-screen pictures: smooth-edged scene, then two blurred glow layers */
  let W = 0, H = 0, ms, mrb, scene, g1a, g1b, g2a, g2b;
  const target = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, gl.RGBA, type, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h };
  };
  const drop = (o) => { if (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); } };
  function resize() {
    const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(2, Math.round(canvas.clientWidth * k)), h = Math.max(2, Math.round(canvas.clientHeight * k));
    if (w === W && h === H) return;
    W = canvas.width = w; H = canvas.height = h;
    [scene, g1a, g1b, g2a, g2b].forEach(drop); if (ms) { gl.deleteFramebuffer(ms); gl.deleteRenderbuffer(mrb); }
    scene = target(W, H);
    const q = (n) => [Math.max(2, W / n | 0), Math.max(2, H / n | 0)];
    g1a = target(...q(4)); g1b = target(...q(4)); g2a = target(...q(10)); g2b = target(...q(10));
    ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    mrb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, mrb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), fmt, W, H);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, mrb);
  }

  const spAt = (v) => { const x = clamp(v) * 12, i = Math.min(11, Math.floor(x)); return mix(SPINE[i], SPINE[i + 1], x - i); };
  const rad = Math.PI / 180;

  /* where a sword is at time t. side -1 = left, +1 = right */
  function pose(side, t, asp, ly) {
    const L0 = ly.L, wd = L0 * 350 / 1958, flip = -side, m = t >= T.morph ? T.morph : t;
    const e = ramp(m, .16, T.clash), go = .14 * e + .86 * E.in3(e);
    const c = ramp(m, T.cross, 1.42), ce = E.out3(c), tau = Math.max(0, m - T.cross);
    const bounce = m > T.cross ? 5 * Math.exp(-7 * tau) * Math.sin(26 * tau) : 0;
    const phi = mix(mix(6, 25, go), 53, ce) + bounce, vc = mix(1, .62, ce);
    const kx = side * (1 - go) * (asp + .12), ky = ly.x[1] - (1 - go) * .34;
    const ang = (side < 0 ? phi : 180 - phi) * rad, d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
    const off = (spAt(vc) - .5) * wd * flip;
    let C = [kx - d[0] * (vc - .5) * L0 - n[0] * off, ky - d[1] * (vc - .5) * L0 - n[1] * off], A = ang, L = L0;
    if (t > T.morph) {
      const k = E.io3(ramp(t, T.morph, 2.3)), F = ly.flag;
      A = mix(ang, 90 * rad, k);
      const to = side < 0 ? [F[0], F[1] + .13 - ly.pole / 2] : [F[0] + F[2] * .9, F[1] - F[3] / 2];
      C = [mix(C[0], to[0], k), mix(C[1], to[1], k)];
      L = mix(L0, side < 0 ? ly.pole : F[3] * 1.2, k);
    }
    return { C, A, L, wd: wd * (t > T.morph ? mix(1, 1.15, ramp(t, T.morph, 2.2)) : 1), flip };
  }
  function layout(asp, t) {
    const tall = asp < 1, W1 = tall ? asp * 1.42 : Math.min(1.34, asp * .78), H1 = tall ? .62 : .88;
    const e = E.io3(ramp(t, 2.35, 3.2));
    const top = mix(tall ? .34 : .50, tall ? .74 : .62, e), x = mix(-W1 * .46, -asp * .86, e);
    return {
      L: tall ? Math.min(1.5, asp * 2.35) : Math.min(1.62, asp * .95), x: [0, tall ? .06 : .10], flag: [x, top, W1, H1], pole: 2.5,
      face: tall ? [.02, -.34, .78, 1.64] : [Math.min(.62, asp * .36), .0, 1.0, 2.1],
    };
  }

  const bindT = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  const use = (prog) => { gl.useProgram(prog.p); return prog.u; };
  const tri = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  function frame(t, burn) {
    resize();
    const asp = W / H, ly = layout(asp, t), F = ly.flag;
    const since = (a) => (t > a ? t - a : 99);
    const jolt = .022 * Math.exp(-7 * since(T.clash)) + .008 * Math.exp(-5 * since(T.cut)) + .034 * Math.exp(-7 * since(T.shut));
    const shake = [Math.sin(t * 83) * jolt, Math.cos(t * 97) * jolt];
    const k = E.io2(ramp(t, T.cut + .1, 4.02));
    const th = (1 - E.in2(ramp(t, T.fall, T.shut))) * 55 * rad + (t > T.shut ? 4 * rad * Math.exp(-11 * (t - T.shut)) * Math.abs(Math.sin((t - T.shut) * 22)) : 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
    let u = use(P.back); bindT(0, tDark);
    gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uT, t); gl.uniform1f(u.uAsp, asp); gl.uniform2fv(u.uShake, shake);
    const zoom = mix(.94, 1.06, ramp(t, T.face, T.shut));
    gl.uniform1f(u.uFace, E.io2(ramp(t, T.face, 3.1)));
    gl.uniform4f(u.uBox, ly.face[0], ly.face[1], ly.face[2] * zoom, ly.face[3] * zoom);
    gl.uniform1f(u.uGlow, .5 * Math.exp(-3 * since(T.clash)) + .34 * ramp(t, 1.6, 2.4) * (1 - ramp(t, 3.3, 4)));
    gl.uniform2f(u.uGp, t < 1.5 ? 0 : F[0] + F[2] * .45, t < 1.5 ? ly.x[1] : F[1] - F[3] * .5);
    tri();

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const flagU = (uu) => { gl.uniform1f(uu.uT, t); gl.uniform1f(uu.uAsp, asp); gl.uniform4fv(uu.uF, F); gl.uniform1f(uu.uW, mix(.55, 1, E.back(ramp(t, 1.6, 2.45)))); gl.uniform1f(uu.uAmp, ramp(t, 1.6, 2.4)); gl.uniform2fv(uu.uShake, shake); };

    /* swords: the left one becomes the pole, the right one the flag's edge */
    u = use(P.sword); flagU(u); bindT(0, tSword); gl.uniform1i(u.uTex, 0); gl.uniform1fv(u.uSp, SPINE); gl.bindVertexArray(gSword.vao);
    const heat = ramp(t, 1.42, 1.72) * (1 - ramp(t, 1.95, 2.45)) + .9 * Math.exp(-13 * since(T.clash)), swap = E.io2(ramp(t, 1.62, 1.86));
    const form = E.io3(ramp(t, 1.55, 2.3));
    const drawSword = (side, tt, alpha) => {
      const s = pose(side, tt, asp, ly), left = side < 0;
      gl.uniform2fv(u.uC, s.C); gl.uniform1f(u.uAng, s.A); gl.uniform1f(u.uL, s.L); gl.uniform1f(u.uWd, s.wd); gl.uniform1f(u.uFlip, s.flip);
      gl.uniform1f(u.uMorph, left ? E.io3(ramp(tt, 1.5, 2.15)) : 0); gl.uniform1f(u.uPole, left ? swap : 0);
      gl.uniform1f(u.uEdge, left ? 0 : form);
      gl.uniform1f(u.uHeat, clamp(heat)); gl.uniform1f(u.uGlint, mix(-.3, 1.4, ramp(t, left ? .3 : .36, 1.0)) + (t > 1.1 ? mix(0, -1.9, ramp(t, 1.1, 1.5)) : 0));
      gl.uniform1f(u.uAlpha, alpha * (left ? 1 - ramp(t, T.cut + .05, 3.6) : 1 - ramp(t, 2.1, 2.4)));
      gl.drawElements(gl.TRIANGLES, gSword.n, gl.UNSIGNED_SHORT, 0);
    };
    if (t < T.cut + .4) {
      drawSword(-1, t, 1);
      if (t < T.clash) for (let i = 6; i > 0; i--) for (const sd of [-1, 1]) drawSword(sd, Math.max(.16, t - i * .011), .16 * ramp(t, .3, .8) * (1 - i / 8));
    }
    if (t > 1.5 && !(t > T.burn && burn >= 1)) {
      u = use(P.cloth); flagU(u); gl.bindVertexArray(gCloth.vao);
      gl.uniform1f(u.uK, k); gl.uniform1f(u.uTh, th); gl.uniform1f(u.uRip, t > T.shut ? Math.exp(-5 * (t - T.shut)) : 0);
      gl.uniform1f(u.uCutG, (t > T.cut ? Math.exp(-2.2 * (t - T.cut)) : 0) + 1.3 * Math.exp(-5 * since(T.shut)) * (t > T.shut ? 1 : 0));
      gl.uniform1f(u.uLight, ramp(t, 1.5, 1.72)); gl.uniform1f(u.uForm, form);
      const A = pose(-1, t, asp, ly), B = pose(1, t, asp, ly), seg = (o) => [o.C[0], o.C[1], Math.cos(o.A) * o.L, Math.sin(o.A) * o.L];
      gl.uniform4fv(u.uLA, seg(A)); gl.uniform4fv(u.uLB, seg(B));
      for (const s of [-1, 1]) { gl.uniform1f(u.uSide, s); gl.drawElements(gl.TRIANGLES, gCloth.n, gl.UNSIGNED_SHORT, 0); }
    }
    if (t < 2.45) { u = use(P.sword); bindT(0, tSword); gl.bindVertexArray(gSword.vao); drawSword(1, t, 1); }

    gl.blendFunc(gl.ONE, gl.ONE);
    u = use(P.part); gl.uniform1f(u.uT, t); gl.uniform1f(u.uAsp, asp); gl.uniform2fv(u.uX, ly.x); gl.uniform4fv(u.uF, F); gl.uniform2fv(u.uShake, shake);
    gl.bindVertexArray(parts.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, parts.n);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    u = use(P.blur); gl.uniform1i(u.uTex, 0);
    const pass = (src, dst, x, y, cut) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bindT(0, src.t); gl.uniform2f(u.uD, x / dst.w, y / dst.h); gl.uniform1f(u.uCutoff, cut); tri(); };
    pass(scene, g1a, 1, 0, .85); pass(g1a, g1b, 0, 1, 0); pass(g1b, g2a, 1.2, 0, 0); pass(g2a, g2b, 0, 1.2, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    u = use(P.post); bindT(0, scene.t); bindT(1, g1b.t); bindT(2, g2b.t); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uB1, 1); gl.uniform1i(u.uB2, 2);
    gl.uniform1f(u.uAsp, asp); gl.uniform1f(u.uT, t); gl.uniform1f(u.uBurn, burn);
    gl.uniform1f(u.uFlash, .72 * Math.exp(-13 * since(T.clash)) + .22 * Math.exp(-9 * since(T.shut)));
    gl.uniform1f(u.uCA, .011 * Math.exp(-6 * since(T.clash)) + .008 * Math.exp(-6 * since(T.shut)) + .0012);
    gl.uniform1f(u.uZoom, .07 * Math.exp(-8 * since(T.clash)) + .05 * Math.exp(-8 * since(T.shut)));
    gl.uniform4f(u.uS1, ly.x[0], ly.x[1], since(T.clash), .16); gl.uniform4f(u.uS2, 0, 0, since(T.shut), .10);
    const cutX = F[0] + F[2] * .46, a = t > T.cut - .06 && t < T.cut + .4 ? Math.sin(ramp(t, T.cut - .06, T.cut + .4) * Math.PI) : 0, b = t > T.shut ? Math.exp(-13 * (t - T.shut)) : 0;
    gl.uniform3f(u.uCut, b > .01 ? 0 : cutX, Math.max(a, b * .9), 1.6);
    tri();
  }

  let raf = 0, t = 0, last = 0, burnAt = T.burn, burnLen = T.end - T.burn, cue = 0, burning = false, done = true;
  function tick(now) {
    /* cap each step so a slow first frame never skips the action */
    t += Math.min(.04, Math.max(0, (now - last) / 1000)); last = now;
    const c = window.__introT; if (c !== undefined) t = c;
    while (cue < CUES.length && CUES[cue][0] <= t) { if (t - CUES[cue][0] < .2) sound.play(CUES[cue][1]); cue++; }
    const burn = t < burnAt ? 0 : ramp(t, burnAt, burnAt + burnLen);
    if (burn > 0 && !burning) { burning = true; on.burn(); }
    frame(t, burn);
    if (burn >= 1) { done = true; on.done(); return; }
    raf = requestAnimationFrame(tick);
  }
  return {
    play() { cancelAnimationFrame(raf); t = 0; cue = 0; burnAt = T.burn; burnLen = T.end - T.burn; burning = done = false; frame(0, 0); last = performance.now(); raf = requestAnimationFrame(tick); },
    skip() { if (done || burning) return; burnAt = t; burnLen = .55; cue = CUES.length; },
  };
}
