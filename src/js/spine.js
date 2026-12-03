/* ------------------------------------------------------------ the 3D spine
   A sculpted figure stands where the story turns. It rotates as you scroll,
   and the chapter panels wind down around it, in front and behind. */
const FIGURE = '%%figure.bin%%';

async function loadFigure() {
  const raw = Uint8Array.from(atob(FIGURE), (c) => c.charCodeAt(0));
  const buf = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [n, m] = new Uint32Array(buf, 0, 2);
  let o = 8;
  const join = (count, size) => {
    const s = new Uint8Array(buf, o, count * size), d = new Uint8Array(count * size);
    for (let k = 0; k < size; k++) for (let i = 0; i < count; i++) d[i * size + k] = s[k * count + i];
    o += count * size; return d;
  };
  const pos = new Int16Array(join(n, 6).buffer), nor = new Int8Array(join(n, 3).buffer);
  for (let i = 3; i < n * 3; i++) { pos[i] += pos[i - 3]; nor[i] += nor[i - 3]; }
  const ao = new Uint8Array(buf, o, n); o += n;
  const mat = new Uint8Array(buf, o, n); o += n;
  const idx = new Uint32Array(join(m, 4).buffer);
  for (let i = 0, hi = 0; i < m; i++) { const v = hi - idx[i]; idx[i] = v; if (v === hi) hi++; }
  return { pos, nor, ao, mat, idx };
}

const SPINE_CAM = `uniform vec4 uEye; uniform vec4 uProj; // eye xyz, time; focal x, focal y, shift x, shift y
vec4 proj(vec3 w){vec3 v=w-uEye.xyz;float d=-v.z;return vec4(uProj.x*v.x+uProj.z*d,uProj.y*v.y+uProj.w*d,d*1.0105-.2,d);}`;
const SPINE_NOISE = `float h1(float n){return fract(sin(n)*43758.5453);} float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.3;a*=.5;}return s;}`;

const FIG_VS = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aO; layout(location=3) in float aM;
${SPINE_CAM}
uniform float uYaw,uWind; out vec3 vN,vP,vL,vNl; out float vO,vW; flat out int vM;
void main(){
 vec3 q=aP*(3./32767.)+vec3(0,1,0), n=aN; int m=int(aM+.5);
 vW=0.; if(m>=32){m-=32; float w=aO; vW=w; float a=uEye.w*3.1-w*8.5; vec3 sd=vec3(.90,0.,.42); q+=sd*w*(.055*sin(a+q.y*3.)+.03*sin(a*1.7+q.y*7.)+.06*uWind*sin(a*1.3)); q.y+=w*.035*sin(a*.8); n=normalize(n+w*vec3(-.42,0.,.88)*.30*cos(a+q.y*3.));}
 vL=q; float c=cos(uYaw),s=sin(uYaw); mat3 r=mat3(c,0,-s,0,1,0,s,0,c);
 vP=r*q; vN=r*n; vNl=n; vO=int(aM+.5)>=32?.9:aO; vM=m; gl_Position=proj(vP);
}`;
const FIG_FS = `in vec3 vN,vP,vL,vNl; in float vO,vW; uniform sampler2D uFace; flat in int vM; out vec4 o;
uniform vec4 uEye; uniform vec3 uSun,uHor; uniform float uPulse,uFade;
${SPINE_NOISE}
const vec3 ALB[16]=vec3[16](vec3(.335,.150,.070),vec3(.012,.011,.009),vec3(.52,.46,.40),vec3(.030,.018,.008),vec3(.60,.465,.275),vec3(.86,.165,.012),vec3(.83,.52,.17),vec3(.20,.018,.010),vec3(.86,.80,.70),vec3(.66,.64,.62),vec3(.045,.038,.034),vec3(1.,.45,.08),vec3(.115,.046,.022),vec3(.035,.20,.205),vec3(.40,.045,.010),vec3(.185,.010,.012));
const vec2 MR[16]=vec2[16](vec2(0.,.42),vec2(0.,.42),vec2(0.,.12),vec2(0.,.08),vec2(0.,.62),vec2(.18,.46),vec2(1.,.26),vec2(.1,.5),vec2(.25,.16),vec2(1.,.14),vec2(.35,.42),vec2(0.,.5),vec2(.1,.36),vec2(.05,.22),vec2(.05,.55),vec2(.06,.55));
/* the light around the figure: a soft key, two tall strips behind, a warm floor */
vec3 env(vec3 d,float r){
 float k=mix(34.,3.,sqrt(r));
 vec3 c=mix(uHor*.16,uHor*.42,smoothstep(-.5,.1,d.y))*smoothstep(1.2,-.2,d.y)+vec3(.050,.036,.024);
 c+=vec3(1.,.88,.70)*1.9*exp(k*(dot(d,normalize(vec3(-.62,.52,.62)))-1.));
 c+=vec3(1.,.46,.12)*2.1*exp(k*.55*(abs(dot(d,normalize(vec3(.94,.10,-.42))))-1.))*step(0.,d.x)*smoothstep(-1.,.2,d.y+.6);
 c+=uSun*1.5*exp(k*.5*(dot(d,normalize(vec3(-.80,.28,-.55)))-1.));
 c+=vec3(1.,.36,.06)*.28*smoothstep(-.2,-1.,d.y);
 return c;
}
void main(){
 vec3 n=normalize(vN), e=normalize(uEye.xyz-vP); if(!gl_FrontFacing)n=-n;
 int m=vM; vec3 alb=ALB[m]; float metal=MR[m].x, rough=MR[m].y, ao=vO;
 float lb=length(vL.xz);
 // small surface detail: woven cloth, gold thread, worn leather, carved stone
 if(m==4){float w=sin(vL.y*620.)*sin(atan(vL.x,vL.z)*lb*620.); alb*=.90+.04*w+.2*fbm(vL.xy*vec2(14.,5.)+vL.z*6.);}
 if(m==5){alb*=.86+.28*fbm(vL.xy*vec2(26.,9.));}
 if(m==14){float y=vL.y-1.615; float q1=.74*vL.x-.62*y-.30*vL.z,q2=-.74*vL.x-.62*y-.30*vL.z; float q=(mix(q1,q2,smoothstep(-.004,.004,vL.x+(y-.12)*.45)))/.0265; float k=fract(q), id=floor(q); float fan=step(.195,y)*step(abs(vL.z+.012),.05);
  float g=smoothstep(.74,.79,k)*smoothstep(.95,.90,k)*step(.5,fract(id*.5+.25))+smoothstep(.10,.13,k)*smoothstep(.20,.17,k)*.8; vec3 pa=normalize(vec3(mix(.74,-.74,smoothstep(-.004,.004,vL.x+(y-.12)*.45)),-.62,-.30)); g*=smoothstep(.93,.80,abs(dot(normalize(vNl),pa))); g*=(1.-fan)*(.55+.6*fbm(vec2(q*3.,vL.x*40.))); alb=mix(alb*(.75+.5*fbm(vec2(vL.x*30.+vL.z*22.,q*7.))),vec3(.62,.36,.10),clamp(g,0.,1.)); metal=mix(metal,.75,clamp(g,0.,1.)); rough=mix(rough,.36,clamp(g,0.,1.)); alb*=.93+.1*sin(q*150.);}
 if(m==15){float u=(vL.x-.060)/.112; alb*=.8+.4*fbm(vL.xy*vec2(30.,8.)); float bd=smoothstep(.0,.02,u)*smoothstep(.27,.25,u)+smoothstep(.90,.92,u); vec2 c=vec2((u-.135)*9.,fract(vL.y*34.)-.5); float orn=smoothstep(.10,.05,abs(length(c*vec2(1.,1.15))-.34))+smoothstep(.14,.08,length(c))+smoothstep(.035,.02,abs(u-.02))+smoothstep(.02,.012,abs(u-.245)); bd=clamp(bd,0.,1.); alb=mix(alb,mix(vec3(.15,.055,.026),vec3(.70,.40,.13),clamp(orn,0.,1.)),bd); metal=mix(metal,.85*clamp(orn,0.,1.),bd); rough=mix(rough,.34,bd*clamp(orn,0.,1.)); alb=mix(alb,vec3(.6,.33,.1),smoothstep(.03,.0,abs(vL.y-.63))*.7*step(0.,vL.z));}
 if(m==0){vec2 fu=vec2(vL.x/.144+.5,(vL.y-1.615+.130)/.210); float fm=smoothstep(.0,.35,vNl.z)*step(0.,fu.y)*step(fu.y,1.)*step(0.,fu.x)*step(fu.x,1.)*step(.02,vL.z); vec3 ft=texture(uFace,vec2(fu.x,1.-fu.y)).rgb*1.7; ft=pow(ft,vec3(1.75,1.85,1.9)); float brow=smoothstep(.010,.018,vL.y-1.625); ft=mix(ft,ft*smoothstep(.02,.62,ft.g),brow*step(vL.y-1.625,.034)); alb*=mix(vec3(1.),ft,fm); alb*=.95+.10*n2(vL.xy*900.); alb=mix(alb,alb*vec3(1.0,.58,.52),smoothstep(.0135,.006,abs(vL.y-1.550))*smoothstep(.027,.015,abs(vL.x))*step(.08,vL.z)*.75);
  float ex=abs(vL.x)-.0312, ey=vL.y-1.6252; float lash=smoothstep(.0026,.0006,abs(ey-(.0046-ex*ex*20.+ex*.04)))*smoothstep(.0185,.013,abs(ex)); alb*=1.-.86*lash*step(.07,vL.z);
  alb*=1.-.30*smoothstep(.018,.006,length(vec2(ex,ey)*vec2(.8,1.25)))*step(.07,vL.z);}
 if(m==10){float q=fbm(vL.xy*9.+vL.z*7.); alb*=.6+.9*q; rough=mix(.3,.62,q);}
 if(m==12&&lb<.2&&vL.y>.97&&vL.y<1.09){float a=atan(vL.x,vL.z)*13.; vec2 f=fract(vec2(a,(vL.y-.98)*22.))-.5; float g=smoothstep(.30,.24,length(f))-smoothstep(.17,.12,length(f)); alb=mix(alb,ALB[6],g*.75);metal=mix(metal,1.,g*.75);}
 if(m==12){float c=length(vL.xy); alb*=.75+.6*fbm(vL.xy*34.+vL.z*20.);}
 if(m==9){n=normalize(n+.02*sin(vL.y*900.)*vec3(1,0,0)); }
 float nv=clamp(dot(n,e),0.,1.), f5=pow(1.-nv,5.);
 vec3 L=normalize(vec3(-.55,.60,.75)); float nl=dot(n,L), wrap=m==0?.32:m==5||m==4?.16:0.;
 vec3 dif=vec3(1.,.88,.74)*.98*max((nl+wrap)/(1.+wrap),0.);
 vec3 B=normalize(vec3(.85,.28,-.55)); dif+=vec3(1.,.40,.10)*.85*max((dot(n,B)+wrap)/(1.+wrap),0.);
 dif+=mix(uHor*.12,vec3(.060,.052,.050),n.y*.5+.5)+uHor*.14*max(-n.y,0.);
 vec3 F0=mix(vec3(.04),alb,metal), F=F0+(max(vec3(1.-rough),F0)-F0)*f5;
 vec3 R=reflect(-e,n), sp=env(R,rough);
 // gold and steel pick up a thin oil-film shift of colour
 if(metal>.6){vec3 ir=.5+.5*cos(6.283*(nv*1.15+vec3(.0,.12,.27))); sp*=mix(vec3(1.),vec3(1.10,.92,.72)+ir*vec3(.35,.22,.12),.6);}
 vec3 col=alb*(1.-metal*.72)*dif*mix(.16,1.,ao)+sp*F*mix(.22,1.,ao*ao);
 if(m==0)col+=alb*vec3(1.,.30,.14)*.42*pow(clamp(1.-abs(nl),0.,1.),3.)*ao;             // skin glow at the light's edge
 if(m==5)col+=vec3(1.,.24,.02)*.20*max(dot(-n,B),0.)+vec3(1.,.26,.02)*.05*ao;            // cloth lets light through
 // rim light, strongest on the side turned away
 float rim=pow(1.-nv,3.2); col+=(uSun*.30+vec3(1.,.42,.10)*.42)*rim*(.30+1.0*smoothstep(-.1,.8,dot(n,B)))*mix(.35,1.,ao)*(1.+2.6*uPulse);
 if(m==11)col=vec3(1.,.42,.07)*(2.1+2.4*uPulse);
 if(m==9)col+=vec3(1.,.62,.24)*uPulse*1.6*(.4+rim);
 if(m==3)col+=vec3(1.)*pow(max(dot(R,L),0.),60.);
 col=mix(col,uHor*.10,smoothstep(.0,-.62,vL.y)*.82);
 o=vec4(col*uFade,1.);
}`;

const SKY_FS = `uniform sampler2D uSeal; uniform vec2 uRes,uSunP; uniform vec3 uTop,uHor,uSun; uniform float uT,uTurn,uPulse,uSunR,uLift; out vec4 o;
${SPINE_NOISE}
float rid(float x){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*(1.-abs(2.*n2(vec2(x,3.7))-1.));x=x*2.07+7.3;a*=.48;}return s;}
void main(){
 float asp=uRes.x/uRes.y; vec2 p=(gl_FragCoord.xy/uRes*2.-1.)*vec2(asp,1.), s=uSunP*vec2(asp,1.), d=p-s; float r=length(d), px=2./uRes.y;
 vec3 hot=mix(uSun,vec3(1.,.34,.06),.72);
 vec3 c=mix(uHor*.13,uTop*.26+.0015,smoothstep(-1.1,.75,p.y-uLift));
 vec2 dr=d/max(r,.001); float ray=n2(dr*4.+uT*.05)*n2(dr*11.-uT*.06+20.); c+=hot*.24*ray*exp(-r*1.15)*(1.+uPulse);
 c+=hot*.075*exp(-r*r*1.5)+uHor*.06*exp(-r*.9);
 // the Rajmudra: an eight-sided gold seal
 vec2 ad=abs(d); float oc=max(max(ad.x,ad.y),(ad.x+ad.y)*.70711)/uSunR; float plate=smoothstep(1.+px*2.,1.-px*2.,oc);
 vec2 on=(ad.x+ad.y)*.70711>max(ad.x,ad.y)?sign(d)*.707:(ad.x>ad.y?vec2(sign(d.x),0.):vec2(0.,sign(d.y))); float lit=dot(on,vec2(-.45,.89));
 float slope=smoothstep(.985,1.,oc)-smoothstep(.925,.905,oc)*step(.885,oc)+ (smoothstep(.81,.80,oc)-smoothstep(.775,.765,oc))*-.8+(smoothstep(.735,.725,oc)-smoothstep(.70,.69,oc))*.8;
 vec2 tu=d/uSunR*.80+.5; float tx=texture(uSeal,vec2(tu.x,1.-tu.y)).r, t2=texture(uSeal,vec2(tu.x+.006,1.-tu.y+.007)).r; float ins=step(oc,.69);
 float gr=fbm(d*14.)*.5+fbm(d*60.)*.28; vec3 gold=mix(vec3(.30,.085,.012),vec3(1.,.46,.10),clamp(.40+.30*lit*slope*1.6+gr*.55-.25,0.,1.));
 vec3 pc=gold*mix(.34,.72,smoothstep(.87,.90,oc)); pc*=1.-.55*smoothstep(.03,.0,abs(oc-.875))-.4*smoothstep(.02,.0,abs(oc-.75)); pc+=vec3(1.,.55,.16)*max(lit*slope,0.)*.5;
 pc=mix(pc,vec3(1.,.56,.17)*.95,ins*tx*.82); pc+=vec3(1.,.66,.28)*ins*clamp(tx-t2,0.,1.)*.75; pc*=1.-.65*ins*clamp(t2-tx,0.,1.);
 pc+=hot*.55*exp(-length(d/uSunR-vec2(.30,.42))*5.5); pc*=.62+.38*smoothstep(-1.1,.7,d.y/uSunR);
 c=mix(c,pc*(.80+uPulse*.6),plate*.97); c+=vec3(1.,.50,.10)*exp(-max(oc-1.,0.)*9.)*(1.-plate)*(.50+uPulse*1.4)+vec3(1.,.72,.35)*exp(-abs(oc-1.)*46.)*(.55+uPulse);
 // a ring that flies outwards when a new chapter begins
 float rr=uSunR+(1.-uPulse)*2.2; c+=vec3(1.,.6,.22)*exp(-abs(r-rr)*30.)*uPulse*uPulse*1.5;
 for(int k=0;k<3;k++){float f=float(k),x=p.x*(.9-.18*f)+uTurn*(.22+.20*f)+f*9.3; float h=-.50-.19*f+uLift*(.5+.22*f)+(rid(x*.8)-.5)*(.50-.05*f); float t=h-p.y; vec3 hc=mix(uHor*.085,uTop*.10+.0025,f/2.); float sh=smoothstep(-px,px,t); c=mix(c,hc+uHor*.07*exp(-t*5.),sh*.96);}
 c=mix(c,uHor*.055,smoothstep(-.2,-1.1,p.y)*(.35+.65*fbm(vec2(p.x*1.4+uT*.05+uTurn*.3,p.y*2.3)))*.8);
 o=vec4(c*vec3(1.08,.90,.80),1.);
}`;

const EMB_VS = `${SPINE_CAM}
uniform float uFlow,uPx,uN; out float vA;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
 float i=float(gl_VertexID), a=h(i*1.7)*6.283+uEye.w*(.10+.18*h(i*3.1))+uFlow*.8, r=.42+1.9*pow(h(i*5.3),.7), sp=.10+.25*h(i*7.7);
 float y=mod(h(i*9.1)*3.6+uEye.w*sp+uFlow*.9,3.6)-1.8;
 vec3 w=vec3(sin(a)*r+.06*sin(uEye.w*1.7+i),uEye.y+y,cos(a)*r); gl_Position=proj(w);
 vA=(.35+.65*h(i*2.3))*smoothstep(1.8,1.2,abs(y))*(.6+.4*sin(uEye.w*(2.+3.*h(i))+i*9.))*smoothstep(.5,1.2,gl_Position.w);
 gl_PointSize=clamp(uPx*(.004+.013*pow(h(i*4.4),6.))/gl_Position.w,1.,uPx*.02);
}`;
const EMB_FS = `in float vA; out vec4 o; void main(){float d=length(gl_PointCoord-.5); float g=smoothstep(.5,.0,d); o=vec4(vec3(1.,.50,.14)*g*g*vA*3.2,0.);}`;

const PAN_VS = `${SPINE_CAM}
uniform vec3 uPos; uniform vec3 uSize; uniform float uTurn; out vec2 vUv; out vec3 vW,vNn;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vUv=c; vec2 q=(c-.5)*uSize.xy; float b=(c.x-.5)*(c.x-.5)*uSize.z; float s=sin(uTurn),k=cos(uTurn); vec3 l=vec3(q,-b); vW=uPos+vec3(l.x*k+l.z*s,l.y,-l.x*s+l.z*k); vNn=vec3(s,0,k); gl_Position=proj(vW);}`;
const PAN_FS = `in vec2 vUv; in vec3 vW,vNn; out vec4 o;
uniform vec4 uEye; uniform vec2 uRes; uniform vec3 uSize,uSun; uniform float uFront,uOff,uLayer,uShow,uVel; uniform sampler2D uScene; uniform highp sampler2DArray uArt,uTitle;
${SPINE_NOISE}
void main(){
 vec2 sz=uSize.xy, p=(vUv-.5)*sz; float cut=min(sz.x,sz.y)*.085;
 // same cut corners as the cards on the page
 vec2 q=abs(p)-sz*.5; float box=max(q.x,q.y); float cc=(dot(p,vec2(.7071))-(dot(sz*.5,vec2(.7071))-cut*.7071)); float c2=(dot(-p,vec2(.7071))-(dot(sz*.5,vec2(.7071))-cut*.7071)); float d=max(box,max(cc,c2));
 float aa=fwidth(d); float mask=smoothstep(aa,-aa,d); if(mask<.01)discard;
 vec3 e=normalize(uEye.xyz-vW), n=normalize(vNn); bool back=dot(n,e)<0.; vec2 uv=vUv; if(back){uv.x=1.-uv.x;n=-n;}
 float nv=clamp(dot(n,e),0.,1.), edge=exp(d*26./max(sz.y,.2));
 // frosted glass: the figure shows through, bent and blurred
 vec2 su=gl_FragCoord.xy/uRes; vec2 bend=-normalize(p/sz+1e-4)*edge*.05+(vec2(n2(vUv*vec2(40.,24.)),n2(vUv*vec2(40.,24.)+9.))-.5)*.016; vec3 b=vec3(0); float w=0.;
 for(int i=0;i<8;i++){float a=float(i)*2.4; float r=.006+.0035*float(i); b+=textureLod(uScene,su+bend+vec2(cos(a),sin(a))*r*vec2(uRes.y/uRes.x,1.),3.).rgb;w+=1.;} b/=w; b=min(b,vec3(1.6));
 // the chapter's picture inside the glass
 float far=1.-uFront; float asp=sz.x/sz.y, ta=1.6; vec2 tu=uv-.5; if(asp>ta)tu.y*=ta/asp; else tu.x*=asp/ta; tu=tu*mix(.90,1.,uFront)+.5; tu.y=1.-tu.y;
 float slice=floor(uv.y*22.); float gl=far*(.5+.5*uVel)*.035*(h1(slice+floor(uEye.w*7.))-.5)*step(.55,h1(slice*3.1+floor(uEye.w*5.)));
 vec3 art=vec3(texture(uArt,vec3(tu+vec2(gl+.004*far,0),uLayer)).r,texture(uArt,vec3(tu+vec2(gl,0),uLayer)).g,texture(uArt,vec3(tu+vec2(gl-.004*far,0),uLayer)).b); art*=art;
 vec3 tint=mix(vec3(.20,.085,.02),vec3(.05,.032,.022),uv.x);
 vec3 side=art*.92+b*.34+tint*.16;
 // front panel: darker, so the words on it are easy to read
 float scrim=mix(.10,.34,smoothstep(.30,1.,uv.x)*smoothstep(.25,1.,uv.y));
 vec3 fr=mix(vec3(.020,.0135,.0095),art,scrim*.36)+b*.045+tint*.05; fr=min(fr*.62,vec3(.034,.020,.011));
 vec3 col=mix(side,fr,uFront);
 // the title breaks into slices while the panel is turning
 vec2 t=uv; t.y=(t.y-.5)*(sz.y/sz.x)*2.5+.5; float g2=far*.16*(h1(slice+3.)-.5)*smoothstep(.15,.9,abs(uOff)); float tr=texture(uTitle,vec3(t.x+g2+.008*far,1.-t.y,uLayer)).r,tg=texture(uTitle,vec3(t.x+g2,1.-t.y,uLayer)).r,tb=texture(uTitle,vec3(t.x+g2-.008*far,1.-t.y,uLayer)).r;
 if(t.y>0.&&t.y<1.&&!back)col=mix(col,vec3(.98,.88,.74),vec3(tr,tg,tb)*(1.-uFront)*.96);
 // edges, sheen
 float sheen=exp(-pow((uv.x-uv.y*.35-.5+uOff*1.3+(uEye.x)*1.4)*5.,2.)); col+=vec3(1.,.72,.42)*sheen*.05*mix(.16,2.,far);
 col+=mix(vec3(.62,.36,.12),vec3(1.,.42,.10),far)*edge*(.075+.34*pow(1.-nv,2.))*mix(.42,1.,far);
 float line=smoothstep(aa*2.4,aa*.6,abs(d+aa*1.2)); col+=vec3(1.,.66,.28)*line*.55;
 float al=mix(.90,.985,uFront)*mask*uShow;
 o=vec4(col*al,al);
}`;

const FIN_FS = `uniform sampler2D uTex; uniform vec2 uRes; uniform float uT,uS,uAng,uVel,uOn; uniform int uDir; out vec4 o;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float io(float t){return t<.5?8.*t*t*t*t:1.-pow(-2.*t+2.,4.)/2.;}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
 float asp=uRes.x/uRes.y; vec2 p=(gl_FragCoord.xy/uRes*2.-1.)*vec2(asp,1.); float al=1.,gain=1.,edge=0.; vec2 q=p;
 if(uS<1.){ // the same sword cut as the opening scene, so the two line up
  float sh=exp(-uS*9.)*smoothstep(0.,.1,uS); vec2 pp=p+vec2(sin(uS*95.),cos(uS*81.))*.012*sh; vec2 n=vec2(cos(uAng),sin(uAng)),tg=vec2(-n.y,n.x); float d=dot(pp,n),sl=clamp((uS-.14)/.86,0.,1.),off=io(sl)*(asp+1.15),ad=abs(d)-off;
  if(uDir>0){al=ad>0.?0.:1.; float k=1.-pow(1.-sl,3.); q=pp*mix(.80,1.,k); gain=1.+1.1*(1.-k); edge=exp(ad*16.)*.8*smoothstep(1.,.5,sl)*al;}
  else{al=ad>0.?1.:0.; q=pp-sign(d)*(n*off+tg*off*.42); gain=1.-.55*sl; edge=exp(-ad*26.)*smoothstep(0.,.05,sl)*al;
   float L=asp+1.6,head=mix(-L,L,smoothstep(0.,.17,uS)),s=dot(pp,tg); edge+=smoothstep(.02,0.,abs(d))*2.*step(s,head)*smoothstep(.42,.10,uS)*al;}
 }
 vec2 uv=q/vec2(asp,1.)*.5+.5, c=uv-.5; float ab=.0012+.010*uVel;
 vec3 col=vec3(textureLod(uTex,uv+c*ab,0.).r,textureLod(uTex,uv,0.).g,textureLod(uTex,uv-c*ab,0.).b);
 vec3 bl=vec3(0); for(int i=2;i<7;i++){float l=float(i); vec2 j=exp2(l)*.5/uRes; vec3 s=(textureLod(uTex,uv+j,l).rgb+textureLod(uTex,uv-j,l).rgb+textureLod(uTex,uv+vec2(j.x,-j.y),l).rgb+textureLod(uTex,uv+vec2(-j.x,j.y),l).rgb)*.25; bl+=max(s-.55,0.)/(1.+max(s-.55,0.)*.4);}
 col+=bl*vec3(.15,.095,.055);
 col=col*gain+vec3(1.,.62,.22)*edge*1.15;
 vec2 v=gl_FragCoord.xy/uRes; col*=.60+.40*pow(clamp(16.*v.x*v.y*(1.-v.x)*(1.-v.y),0.,1.),.30);
 col=pow(aces(col*1.12),vec3(1./2.2)); col+=(h2(gl_FragCoord.xy+fract(uT)*91.)-.5)*.026;
 o=vec4(col*al,al);
}`;

/* where the camera looks in each chapter: height, distance, and how far the figure has turned (degrees) */
const VIEW = [[1.50, 3.05, -24], [1.46, 3.0, -80], [1.38, 3.2, -168], [1.40, 3.15, -262], [1.34, 3.7, -322], [1.38, 3.35, -382], [1.60, 2.6, -736], [1.10, 5.3, -1086]];
const lerpView = (c, k) => { const t = clamp(c, 0, 7), i = Math.min(6, Math.floor(t)), u = t - i, e = k === 2 ? u : u * u * (3 - 2 * u); return mix(VIEW[i][k], VIEW[i + 1][k], e); };

function makeSpine(canvas, fig, face, seal) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  if (!half) return null;
  const FS3 = 'void main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}';
  const P = { sky: program(gl, FS3, SKY_FS), fig: program(gl, FIG_VS, FIG_FS), emb: program(gl, EMB_VS, EMB_FS), pan: program(gl, PAN_VS, PAN_FS), fin: program(gl, FS3, FIN_FS) };
  const empty = gl.createVertexArray(), vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  [[fig.pos, 3, gl.SHORT, false], [fig.nor, 3, gl.BYTE, true], [fig.ao, 1, gl.UNSIGNED_BYTE, true], [fig.mat, 1, gl.UNSIGNED_BYTE, false]].forEach(([a, n, t, norm], i) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, 0, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, fig.idx, gl.STATIC_DRAW);
  const count = fig.idx.length;
  gl.activeTexture(gl.TEXTURE3); const sealT = texture(gl, seal); gl.activeTexture(gl.TEXTURE4); const faceT = texture(gl, face);

  /* pictures and titles for the panels */
  const array = (w, h) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h, 8);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE);
    return t;
  };
  gl.activeTexture(gl.TEXTURE1); const art = array(960, 600);
  gl.activeTexture(gl.TEXTURE2); const title = array(1024, 410);
  const put = (unit, tex, i, w, h, src) => { gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); };

  /* drawing targets */
  const T = { w: 0, h: 0 };
  const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  function size(w, h) {
    if (T.w === w && T.h === h) return;
    for (const k of ['c', 'd']) if (T[k]) gl.deleteRenderbuffer(T[k]);
    for (const k of ['a', 'b']) if (T[k]) { gl.deleteTexture(T[k].t); gl.deleteFramebuffer(T[k].f); }
    if (T.f) gl.deleteFramebuffer(T.f);
    T.w = w; T.h = h; T.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
    T.c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, T.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, T.c);
    T.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, T.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.d);
    for (const k of ['a', 'b']) {
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA16F, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); T[k] = { t, f };
    }
  }
  const resolve = (to) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f);
    gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, to.t); gl.generateMipmap(gl.TEXTURE_2D);
  };

  const FOC = 1 / Math.tan(16 * Math.PI / 180), STEP = 62 * Math.PI / 180;
  const rgb = SCENES.map((s) => ({ top: hex(s.top), hor: hex(s.hor), sun: hex(s.sun) }));
  const blend = (k, c) => { const t = clamp(c, 0, 7), i = Math.min(6, Math.floor(t)), u = t - i; return rgb[i + 1][k].map((v, q) => mix(v, rgb[i + 2][k][q], u)); };
  const st = { c: 0, vel: 0, pulse: 0, s: 1, ang: .5, dir: 1, mx: 0, my: 0, pw: 496, ph: 330, cx: 300, cy: 560, on: false };
  let scale = 1, slow = 0, last = 0, lost = false, ready = new Array(8).fill(0);
  canvas.addEventListener('webglcontextlost', () => { lost = true; });
  let cam = null;
  const project = (x, y, z, w, h) => { const d = cam.ez - z; return [(((cam.fx * (x - cam.ex)) / d + cam.sx) * .5 + .5) * w, (.5 - ((cam.fy * (y - cam.ey)) / d + cam.sy) * .5) * h]; };

  return {
    st,
    setArt(i, src) { put(gl.TEXTURE1, art, i, 960, 600, src); ready[i] = 1; },
    setTitle(i, src) { put(gl.TEXTURE2, title, i, 1024, 410, src); },
    ready: (i) => ready[i],
    /* the four corners of the front panel in page pixels, for the text on it */
    corners: null,
    draw(t, w, h, dpr) {
      if (lost) return;
      const dt = t - last;
      if (last && dt > .025 && dt < .2) { if (++slow > 20 && scale > .55) { scale *= .85; slow = 0; } } else slow = Math.max(0, slow - .5);
      last = t;
      const k = Math.min(dpr, 1.5) * scale, cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      size(cw, ch);

      /* camera */
      const c = st.c, asp = w / h, mob = w < 720, dist = lerpView(c, 1) * (mob ? 1.3 : 1) + (asp < 1 ? .2 : 0), vy = lerpView(c, 0);
      const fy = FOC, fx = FOC / asp, ex = st.mx * .16, ey = vy + st.my * .07;
      const wide = clamp((c - 6.2) / .8), ax = mob ? 0 : mix(.27, .34, wide), ay = mob ? .30 : mix(.02, -.06, wide);
      cam = { ex, ey, ez: dist, fx, fy, sx: ax + (fx * ex) / dist, sy: ay + (fy * (ey - vy)) / dist };
      const eye = [ex, ey, dist, t % 1000], pr = [fx, fy, cam.sx, cam.sy];
      const top = blend('top', c), hor = blend('hor', c), sun = blend('sun', c);
      const use = (p) => { gl.useProgram(p.p); const u = p.u; if (u.uEye) gl.uniform4fv(u.uEye, eye); if (u.uProj) gl.uniform4fv(u.uProj, pr); if (u.uRes) gl.uniform2f(u.uRes, cw, ch); if (u.uTop) gl.uniform3fv(u.uTop, top); if (u.uHor) gl.uniform3fv(u.uHor, hor); if (u.uSun) gl.uniform3fv(u.uSun, sun); if (u.uPulse) gl.uniform1f(u.uPulse, st.pulse); if (u.uT) gl.uniform1f(u.uT, t % 1000); if (u.uVel) gl.uniform1f(u.uVel, st.vel); return u; };
      const yaw = lerpView(c, 2) * Math.PI / 180 + (c - clamp(c, 0, 7)) * -1.1 + Math.sin(t * .35) * .03;

      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, cw, ch);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.bindVertexArray(empty);
      let u = use(P.sky);
      const head = project(0, vy + (mob ? .12 : .16), -.2, 2, 2);
      gl.uniform2f(u.uSunP, head[0] - 1, 1 - head[1]); gl.uniform1f(u.uTurn, c * .55); gl.uniform1f(u.uSunR, (mob ? .43 : .72) * mix(1, .86, wide)); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, sealT); gl.uniform1i(u.uSeal, 3); gl.uniform1f(u.uLift, (vy - 1.3) * -.35 + ay * .3 - .06);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      u = use(P.fig); gl.uniform1f(u.uYaw, yaw); gl.uniform1f(u.uWind, st.vel); gl.uniform1f(u.uFade, 1); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, faceT); gl.uniform1i(u.uFace, 4);
      gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);

      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(empty); u = use(P.emb); gl.uniform1f(u.uFlow, c); gl.uniform1f(u.uPx, ch); gl.drawArrays(gl.POINTS, 0, 420);

      /* panels, far ones first */
      resolve(T.a);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      u = use(P.pan);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.a.t); gl.uniform1i(u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, art); gl.uniform1i(u.uArt, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, title); gl.uniform1i(u.uTitle, 2);
      const zp = 1.12, D = dist - zp, unit = (2 * D) / (FOC * h), pw = st.pw * unit, ph = st.ph * unit;
      const xp = ex + (((2 * st.cx) / w - 1 - cam.sx) * D) / fx, yp = ey + ((1 - (2 * st.cy) / h - cam.sy) * D) / fy;
      const rad = Math.hypot(xp, zp), a0 = Math.atan2(xp, zp), rise = (mob ? .30 : .37) * (2 * D) / FOC, list = [];
      for (let i = 0; i < 8; i++) { const o = i - c; if (Math.abs(o) > 3.4) continue; const a = a0 + o * STEP * (o > 0 ? 1 : 1.06); list.push({ i, o, a, x: rad * Math.sin(a), y: yp - o * rise, z: rad * Math.cos(a), turn: o * STEP * .92 }); }
      list.sort((p, q) => p.z - q.z);
      this.corners = null;
      for (const p of list) {
        const ao = Math.abs(p.o), front = 1 - clamp((ao - .05) / .33), f = front * front * (3 - 2 * front);
        gl.uniform3f(u.uPos, p.x, p.y, p.z); gl.uniform3f(u.uSize, pw, ph, .10 * (1 - f) / Math.max(pw, .2)); gl.uniform1f(u.uTurn, p.turn);
        gl.uniform1f(u.uFront, f); gl.uniform1f(u.uOff, p.o); gl.uniform1f(u.uLayer, p.i); gl.uniform1f(u.uShow, ready[p.i] * clamp((3.3 - ao) * 1.6));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (ao < .5) { const s = Math.sin(p.turn), q = Math.cos(p.turn), at = (a, b) => project(p.x + a * pw * .5 * q, p.y + b * ph * .5, p.z - a * pw * .5 * s, w, h); this.corners = { i: p.i, f, pts: [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)] }; }
      }

      resolve(T.b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      u = use(P.fin); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.b.t); gl.uniform1i(u.uTex, 0);
      gl.uniform1f(u.uS, st.s); gl.uniform1f(u.uAng, st.ang); gl.uniform1i(u.uDir, st.dir);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/* CSS transform that lays a w x h box onto four points on screen */
function onto(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, k = 0;
  if (Math.abs(dx3) + Math.abs(dy3) > .01) { const det = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / det; k = (dx1 * dy3 - dx3 * dy1) / det; }
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map((v) => +v.toFixed(7)).join(',')})`;
}
/* the big words on a panel while it turns */
function titleCard(text, meta) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 410;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = text.toUpperCase().split(' '); let lines = [text.toUpperCase()];
  g.font = '700 150px Teko, "Arial Narrow", Impact, sans-serif';
  if (g.measureText(lines[0]).width > 860) { let best = 1e9, cut = 1; for (let i = 1; i < words.length; i++) { const m = Math.max(g.measureText(words.slice(0, i).join(' ')).width, g.measureText(words.slice(i).join(' ')).width); if (m < best) { best = m; cut = i; } } lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]; }
  const px = Math.min(150, 150 * 880 / Math.max(...lines.map((l) => g.measureText(l).width)));
  g.font = `500 44px Teko, sans-serif`; g.fillText(meta.toUpperCase(), 512, 205 - lines.length * px * .46 - 20);
  g.font = `700 ${px}px Teko, "Arial Narrow", Impact, sans-serif`; lines.forEach((l, i) => g.fillText(l, 512, 225 + (i - (lines.length - 1) / 2) * px * .86));
  return c;
}
/* the words of the royal seal, cut into the gold */
function sealText() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['प्रतिपच्चं', 'द्रलेखेव वर्धिष्णुर्वि', 'श्ववंदिता शाहसू', 'नोः शिवस्यैषा मुद्रा', 'भद्राय राजते'].forEach((l, i) => {
    const wide = [430, 700, 700, 700, 520][i]; g.font = '800 118px Mukta, "Nirmala UI", sans-serif';
    g.save(); g.translate(512, 512 + (i - 2) * 142); const k = Math.min(1.12, wide / g.measureText(l).width); g.scale(k, Math.max(k, .86)); g.fillText(l, 0, 8); g.restore();
  });
  return c;
}
