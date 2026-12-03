/* ------------------------------------------------------------ scene moods */
const hex = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 1.6);
/* s: sun [x, y, radius, glow]     r: hills [height, size, seed, steps]
   m: [sea level, stars, fog, rays]
   f: figure [who, height, x, bottom], who = 0 portrait, 1 dark profile, 2 rider
   l: figure [light, colour, rim light, unused] */
const SCENES = [
  { top: '#090706', hor: '#4a1c07', sun: '#ff8a24', fog: '#23100a', s: [.40, .10, .70, .30], r: [-.62, .3, 3, .3], m: [-9, .15, .5, .16], f: [0, 1.77, .41, -1.02], l: [1.06, 1.05, .9, 0] },
  { top: '#0b0a0c', hor: '#8a3d12', sun: '#ffb469', fog: '#3a1c10', s: [.10, -.16, .10, .55], r: [-.12, .5, 1.7, .55], m: [-9, .9, .75, .1], f: [1, 1.88, .55, -1.0], l: [1.9, .9, 0, 0] },
  { top: '#3a1a08', hor: '#f0942c', sun: '#ffd08a', fog: '#a8561c', s: [.22, .10, .26, .5], r: [-.08, .5, 9.2, .6], m: [-9, 0, .8, .25], f: [2, 1.76, .56, -1.04], l: [.95, .9, .8, 0] },
  { top: '#080605', hor: '#6a1c07', sun: '#ff5a1c', fog: '#33100a', s: [.12, .34, .30, .4], r: [-.05, .55, 4.4, .5], m: [-9, .1, 1, 0], f: [0, 1.74, .52, -1.02], l: [.8, .75, 1.1, 0] },
  { top: '#080807', hor: '#54401f', sun: '#f5ecdd', fog: '#2a2012', s: [.28, .62, .13, .28], r: [-.5, .16, 6.1, 0], m: [-9, 1, 1.1, 0], f: [1, 1.88, .58, -1.0], l: [2, .55, 0, 0] },
  { top: '#060606', hor: '#33241a', sun: '#f3e4c8', fog: '#1c1511', s: [.30, .50, .34, .22], r: [-.30, .5, 12.5, .6], m: [-9, .8, .8, 0], f: [0, 1.74, .54, -1.02], l: [.72, .6, 1.1, 0] },
  { top: '#2a1409', hor: '#e07a20', sun: '#ffd9a0', fog: '#8a4316', s: [.26, -.02, .30, .5], r: [-.16, .22, 15.2, .2], m: [-.22, 0, .6, .12], f: [2, 1.76, .57, -1.04], l: [.86, .85, .9, 0] },
  { top: '#7a300a', hor: '#ffb04a', sun: '#ffe9bd', fog: '#d0741e', s: [.30, .16, .46, .7], r: [-.2, .4, 18.8, .6], m: [-9, 0, .7, .75], f: [0, 1.78, .50, -1.04], l: [1.12, 1.05, 1.1, 0] },
  { top: '#0b0808', hor: '#c65a12', sun: '#ffb25c', fog: '#5a260c', s: [.34, -.02, .30, .5], r: [-.22, .42, 22.1, .6], m: [-9, .8, .8, .3], f: [2, 1.78, .56, -1.05], l: [.92, .95, 1.1, 0] },
];

const WORLD_FS = `
uniform vec2 uRes,uM; uniform float uT,uS,uAng,uDolly,uHero,uFig; uniform int uA,uB;
uniform sampler2D uSA,uSB,uP,uD,uH,uN;
uniform vec3 cTop[9],cHor[9],cSun[9],cFog[9]; uniform vec4 pS[9],pR[9],pM[9],pF[9],pL[9];
out vec4 o;
float px;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(float x){int i=int(floor(x));float f=fract(x);f=f*f*(3.-2.*f);return mix(texelFetch(uN,ivec2(i&255,7),0).r,texelFetch(uN,ivec2((i+1)&255,7),0).r,f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/256.,0.).r;}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+vec2(7.3,3.1);a*=.5;}return s;}
float rid(float x){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*(1.-abs(2.*n1(x)-1.));x=x*2.07+7.3;a*=.48;}return s;}
float terr(float h,float k){float t=h*11.,f=fract(t);return mix(h,(floor(t)+smoothstep(.5,.9,f))/11.,k);}
vec4 tx(int id,vec2 uv,vec2 d){vec2 gx=vec2(d.x,0),gy=vec2(0,d.y);
 if(id==0)return textureGrad(uP,uv,gx,gy); if(id==1)return textureGrad(uD,uv,gx,gy); return textureGrad(uH,uv,gx,gy);}
vec3 sil(bool A,vec2 uv,float d){vec2 gx=vec2(d,0),gy=vec2(0,d); return A?textureGrad(uSA,uv,gx,gy).rgb:textureGrad(uSB,uv,gx,gy).rgb;}

vec3 scene(int c,bool A,vec2 p,float asp,float zoom,float dol){
 vec3 top=cTop[c],hor=cHor[c],sun=cSun[c],fog=cFog[c]; vec4 S=pS[c],Rg=pR[c],M=pM[c],F=pF[c],L=pL[c];
 float mob=smoothstep(1.25,.75,asp);
 p=(p-vec2(.1,0.))*zoom+vec2(.1,0.);
 float R=S.z*mix(1.,.62,mob)*(c==0?mix(.55,1.,uHero):1.);
 vec2 sp=vec2(mix(S.x*asp,S.x*asp*.35+.02,mob),S.y+mob*(c==0?.28:.24))+uM*.012;
 if(c==0)sp.y+=mix(-.5,0.,uHero);
 float gy=clamp((p.y+.35)/1.35,0.,1.); vec3 col=mix(hor,top,pow(gy,.55));
 vec2 q=p-sp; float d=length(q);
 col+=sun*S.w*(.55*exp(-d*1.5)+.35*exp(-d*4.));
 // stars
 if(M.y>0.){vec2 g=p*46.; vec2 id=floor(g); float r=h2(id); vec2 f=fract(g)-.5-(vec2(h2(id+3.),h2(id+9.))-.5)*.6;
  col+=vec3(1.,.93,.8)*step(.9,r)*M.y*smoothstep(.13,0.,length(f))*(.4+.6*sin(uT*1.6+r*90.))*smoothstep(-.1,.6,p.y);}
 // light rays
 if(M.w>0.){float a=atan(q.y,q.x); float ry=n1(a*5.+uT*.05)*n1(a*11.-uT*.07)+.35*n1(a*23.+uT*.04); col+=sun*ry*M.w*exp(-d*.9)*smoothstep(R*.7,R*1.5,d);}
 // sun or moon
 float disc=smoothstep(px*1.5,-px*1.5,d-R);
 vec3 dc=mix(sun*vec3(.62,.30,.16),sun*1.12,smoothstep(-1.,.55,q.y/R)); if(c==4||c==5)dc=sun*(.82+.18*fbm(q*9./max(R,.1)));
 float cl=fbm(vec2(p.x*.9+uT*.012+S.x*9.,p.y*4.4)); float veil=smoothstep(.5,.78,cl);
 dc=mix(dc,mix(hor,fog,.5),veil*.55*(c==0?.5:1.));
 col=mix(col,dc,disc);
 col=mix(col,mix(hor,sun,.35)*(.55+.5*exp(-d*1.2)),veil*.34*smoothstep(1.,0.,abs(p.y-.12))*(1.-disc));
 // drawing positions
 float tw=max(1.,asp/1.7778); vec2 sc=vec2(1.7778*tw,tw); float fx=mix(0.,c==0?0.:-.36,mob);
 vec2 uvm=vec2((p.x+fx+uM.x*.018)/sc.x*.5+.5,.5-(p.y+uM.y*.008)/sc.y*.5);
 vec2 uvf=vec2((p.x+fx*.5+uM.x*.055)/sc.x*.5+.5,.5-(p.y+uM.y*.02-dol*.03)/sc.y*.5); uvf=(uvf-vec2(.5,1.))/mix(1.,1.1,dol)+vec2(.5,1.);
 float tg=px/(2.*sc.y); vec3 sm=sil(A,uvm,tg), sf=sil(A,uvf,tg); vec2 ld=normalize(sp-p+1e-4)*vec2(1,-1)*.0042;
 vec2 ga=vec2(.010,.006),gb=vec2(.004,.017); float glow=A?(textureLod(uSA,uvm+ga,4.).b+textureLod(uSA,uvm-ga,4.).b+textureLod(uSA,uvm+gb,4.).b+textureLod(uSA,uvm-gb,4.).b):(textureLod(uSB,uvm+ga,4.).b+textureLod(uSB,uvm-ga,4.).b+textureLod(uSB,uvm+gb,4.).b+textureLod(uSB,uvm-gb,4.).b); glow*=.25;
 float flick=.82+.18*n1(uT*7.+floor(uvm.x*40.)*5.);
 // hills, far to near
 for(int i=0;i<4;i++){
  float fi=float(i)/3.; float x=p.x+uM.x*(.01+.03*fi)+dol*.02*fi+fi*3.1;
  float base=mix(Rg.x,-.86,fi), amp=Rg.y*mix(.75,.5,fi);
  float hh=base+amp*(terr(rid(x*mix(1.25,.8,fi)+Rg.z+fi*31.),Rg.w)-.5);
  if(!(M.x>-5.&&i>0)){
   float a=smoothstep(px,-px,p.y-hh); float dep=hh-p.y;
   vec3 lc=mix(mix(fog,hor,.45),vec3(.012,.009,.007),mix(.22,.97,pow(fi,.7)));
   float mist=fbm(vec2(p.x*1.6-uT*.03*(1.+fi)+fi*9.,p.y*3.4+fi*4.));
   lc=mix(lc,mix(fog,hor,.3),M.z*smoothstep(.02,.6,dep)*(1.-fi*.75)*(.45+.75*mist));
   lc+=sun*exp(-max(dep,0.)*70.)*exp(-length(vec2(p.x-sp.x,(hh-sp.y)*.7))*1.5)*.42*(1.-.5*fi);
   col=mix(col,lc,a);
  }
  if(i==1){
   float r2=sil(A,uvm+ld,tg).r; vec3 bc=mix(vec3(.016,.011,.008),mix(fog,hor,.35),.10+M.z*.55*smoothstep(.15,-.55,p.y)*(.5+.6*fbm(vec2(p.x*2.-uT*.04,p.y*3.))));
   bc+=sun*clamp(sm.r-r2,0.,1.)*(.35+.9*exp(-length(p-sp)*1.1));
   col=mix(col,bc,sm.r);
   col+=vec3(1.,.42,.09)*sm.b*1.25*flick+vec3(1.,.36,.06)*glow*1.5*flick;
  }
 }
 // sea
 if(M.x>-5.&&p.y<M.x){float dy=M.x-p.y; float pz=1./(dy+.06); vec2 w=vec2(p.x*pz*1.2,pz*3.+uT*.35);
  float wv=n2(w*vec2(2.,3.))*.6+n2(w*vec2(5.,7.)+uT*.3)*.4; vec3 sea=mix(hor*.75,top*.35,smoothstep(0.,.75,dy));
  sea+=sun*.10*smoothstep(.62,.9,wv); float gl=exp(-pow(abs(p.x-sp.x)/(.14+dy*.45),2.))*smoothstep(.5,.75,wv); sea+=sun*gl*1.1;
  sea*=.82+.3*wv; float rf=sil(A,vec2(uvm.x+(wv-.5)*.012,.5-(2.*M.x-p.y)/sc.y*.5),tg).r; sea=mix(sea,sea*.28,rf*smoothstep(.34,0.,dy)); col=mix(col,sea,smoothstep(0.,px*2.,dy));}
 // figure
 int who=int(F.x+.5); float ar=who==0?.905:(who==1?.475:.6116);
 float fh=min(F.y,2.*asp*mix(.62,c==0?.88:(who==1?.58:(who==2?.90:1.0)),mob)/ar); float fw=fh*ar;
 vec2 fo=vec2(mix(F.z*asp,who==2?-.02:.03,mob)-fw*.5, mix(F.w,c==0?-.15:(who==2?-.74:(who==1?-.38:-.36)),mob));
 if(who==2)fo.x=asp-fw+.07;
 if(c==0)fo.y+=mix(-.16,0.,uHero)-.11*mob*smoothstep(.49,.56,asp);
 fo+=uM*vec2(.030,.012); if(!A)fo.x+=(1.-uFig)*.10;
 vec2 uv=(p-fo)/vec2(fw,fh); uv.y=1.-uv.y;
 uv.x+=.0016*sin(uT*1.1+uv.y*5.)*smoothstep(.45,1.,uv.y); uv.y+=.0012*sin(uT*1.3);
 vec2 dg=vec2(px/fw,px/fh);
 if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
  vec4 t=tx(who,uv,dg); float edge=smoothstep(0.,.012,uv.x)*smoothstep(1.,.988,uv.x);
  if(who==1){vec3 g=t.rgb*t.rgb*L.x*2.6+t.rgb*L.x*.35; g=mix(vec3(dot(g,vec3(.33))),g,L.y); g*=.75+.5*fbm(uv*vec2(5.,9.)+vec2(uT*.12,uT*.2));
   float sh=smoothstep(0.,.3,uv.x)*smoothstep(1.,.75,uv.x)*smoothstep(0.,.1,uv.y)*smoothstep(1.,.82,uv.y);
   float ell=smoothstep(1.,.25,length((uv-vec2(.60,.42))/vec2(.40,.44))); col*=1.-.86*ell; col+=g*sh;}
  else{
   float foot=smoothstep(1.,who==2?.93:.80,uv.y); float a=t.a*edge*foot;
   vec3 f=t.rgb*foot*edge; f=mix(f,f*f*1.5,.35); float lu=dot(f,vec3(.3,.55,.15)); f=mix(vec3(lu),f,L.y); vec3 amb=normalize(hor+.12)*1.732; f*=L.x*mix(vec3(1.),amb,.38);
   vec2 rd=normalize(sp-p+1e-4)*vec2(1,-1)*vec2(.010/ar,.010); float ra=t.a-tx(who,uv+rd,dg).a; float rb=t.a-tx(who,uv+rd*2.4,dg*2.).a;
   f+=sun*(clamp(ra,0.,1.)*.75+clamp(rb,0.,1.)*.28)*L.z*foot*edge;
   f=mix(f,mix(fog,hor,.3)*.5*a,M.z*.55*smoothstep(.45,1.,uv.y));
   col=col*(1.-a)+f;
  }
 }
 // near shapes
 float g2=sil(A,uvf+ld*1.4,tg).g; vec3 nc=vec3(.010,.007,.005)+sun*clamp(sf.g-g2,0.,1.)*.30*exp(-abs(p.x-sp.x)*.9); col=mix(col,nc,sf.g);
 col+=vec3(1.,.42,.09)*sf.b*smoothstep(.0,-.25,p.y)*.8*flick;
 // drifting mist and sparks
 col=mix(col,mix(fog,hor,.25)*.6,M.z*.30*smoothstep(-.35,-1.,p.y)*fbm(vec2(p.x*1.3+uT*.06,p.y*2.5)));
 for(int k=0;k<3;k++){float s=mix(5.,13.,float(k)/2.); vec2 g=p*s+vec2(sin(uT*.4+float(k))*.5,-uT*(.35+.25*float(k))); vec2 id=floor(g); float r=h2(id+float(k)*17.);
  vec2 f=fract(g)-.5-.35*vec2(sin(uT*1.1+r*40.),cos(uT*.9+r*60.)); col+=vec3(1.,.5,.14)*step(.86,r)*smoothstep(.07,0.,length(f))*(.48+.32*sin(uT*3.+r*70.))*smoothstep(1.1,-.6,p.y);}
 return col;
}
float io(float t){return t<.5?8.*t*t*t*t:1.-pow(-2.*t+2.,4.)/2.;}
void main(){
 float asp=uRes.x/uRes.y; px=2./uRes.y; vec2 p=(gl_FragCoord.xy/uRes*2.-1.)*vec2(asp,1.);
 float edge=0.,blade=0.,gain=1.,zoom=1.-.045*uDolly,dol=uDolly; int c=uB; bool old=false; vec2 q=p;
 if(uS<1.){
  float sh=exp(-uS*9.)*smoothstep(0.,.1,uS); vec2 pp=p+vec2(sin(uS*95.),cos(uS*81.))*.012*sh;
  vec2 n=vec2(cos(uAng),sin(uAng)), tg=vec2(-n.y,n.x); float d=dot(pp,n);
  float sl=clamp((uS-.14)/.86,0.,1.), off=io(sl)*(asp+1.15), ad=abs(d)-off;
  if(ad>0.){old=true; c=uA; q=pp-sign(d)*(n*off+tg*off*.42); gain=1.-.55*sl; edge=exp(-ad*26.)*smoothstep(0.,.05,sl);}
  else{float k=1.-pow(1.-sl,3.); q=pp; zoom=mix(.82,1.,k); dol=0.; gain=1.+1.1*(1.-k); edge=exp(ad*16.)*.8*smoothstep(1.,.5,sl);}
  // the blade flash that runs ahead of the cut
  float s=dot(pp,tg), L=asp+1.6, head=mix(-L,L,smoothstep(0.,.17,uS));
  float tail=smoothstep(1.5,0.,head-s)*step(s,head); float fade=smoothstep(.42,.10,uS);
  blade=(smoothstep(.012,0.,abs(d))*2.4+exp(-abs(d)*22.)*.8)*(tail*smoothstep(.24,.12,uS)+fade*step(s,head)*.5);
  blade+=exp(-length(vec2(d*3.,s-head))*7.)*3.*step(uS,.17);
 }
 vec3 col=scene(c,old,q,asp,zoom,dol)*gain;
 col+=vec3(1.,.62,.22)*edge*1.15+vec3(1.,.86,.58)*blade;
 vec2 v=gl_FragCoord.xy/uRes; col*=.62+.38*pow(clamp(16.*v.x*v.y*(1.-v.x)*(1.-v.y),0.,1.),.28);
 col=pow(clamp(col,0.,1.),vec3(.625)); col=mix(col,col*col*(3.-2.*col),.38);
 col+=(h2(gl_FragCoord.xy+fract(uT)*91.)-.5)*.034;
 o=vec4(col,1.);
}`;

function makeWorld(canvas, imgs) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const { p, u } = program(gl, 'void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}', WORLD_FS);
  gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
  const flat = (k, colour) => new Float32Array(SCENES.flatMap((s) => (colour ? hex(s[k]) : s[k])));
  for (const [n, k] of [['cTop', 'top'], ['cHor', 'hor'], ['cSun', 'sun'], ['cFog', 'fog']]) gl.uniform3fv(u[n], flat(k, true));
  for (const [n, k] of [['pS', 's'], ['pR', 'r'], ['pM', 'm'], ['pF', 'f'], ['pL', 'l']]) gl.uniform4fv(u[n], flat(k));
  const figs = [imgs.portrait, imgs.dark, imgs.horse].map((im) => texture(gl, im));
  ['uSA', 'uSB', 'uP', 'uD', 'uH', 'uN'].forEach((n, i) => gl.uniform1i(u[n], i));
  figs.forEach((t, i) => { gl.activeTexture(gl.TEXTURE2 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
  const grain = new Uint8Array(65536), r = rng(1630);
  for (let i = 0; i < grain.length; i++) grain[i] = r() * 256;
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, grain);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  const sils = [];
  const sil = (i) => { gl.activeTexture(gl.TEXTURE0); return (sils[i] ||= texture(gl, art[i](), false)); };
  let scale = 1, slow = 0, last = 0, lost = false;
  canvas.addEventListener('webglcontextlost', () => { lost = true; });
  const st = { a: 0, b: 0, s: 1, ang: .5, dolly: 0, hero: 0, fig: 1, mx: 0, my: 0 };
  return {
    st,
    warm: (i) => sil(i),
    draw(t, w, h, dpr) {
      if (lost) return;
      /* drop the resolution a little on slow machines */
      const dt = t - last;
      if (last && dt > .024 && dt < .2) { if (++slow > 24 && scale > .5) { scale *= .82; slow = 0; } } else slow = Math.max(0, slow - .5);
      last = t;
      const k = Math.min(dpr, 1.5) * scale, cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch);
      const ta = sil(st.a), tb = sil(st.b);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb);
      gl.uniform2f(u.uRes, cw, ch); gl.uniform2f(u.uM, st.mx, st.my); gl.uniform1f(u.uT, t);
      gl.uniform1i(u.uA, st.a); gl.uniform1i(u.uB, st.b);
      gl.uniform1f(u.uS, st.s); gl.uniform1f(u.uAng, st.ang); gl.uniform1f(u.uDolly, st.dolly);
      gl.uniform1f(u.uHero, st.hero); gl.uniform1f(u.uFig, st.fig);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /* a picture of one scene, used inside the 3D panels */
    shot(i, w, h) {
      const keep = { ...st }, l = last;
      Object.assign(st, { a: i, b: i, s: 1, hero: 1, fig: 1, dolly: 0, mx: 0, my: 0 });
      last = 0; this.draw(4, w, h, 1); Object.assign(st, keep); last = l;
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0, w, h);
      return c;
    },
    /* one still picture, used when motion is turned off */
    still(i, target) {
      const r = target.getBoundingClientRect(), k = Math.min(devicePixelRatio, 1.5);
      if (r.width < 2 || r.height < 2) return;
      target.width = Math.round(r.width * k); target.height = Math.round(r.height * k);
      Object.assign(st, { a: i, b: i, s: 1, hero: 1, fig: 1, dolly: 0, mx: 0, my: 0 });
      last = 0; this.draw(4, r.width, r.height, devicePixelRatio);
      target.getContext('2d').drawImage(canvas, 0, 0, target.width, target.height);
    },
  };
}
