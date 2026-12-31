// Junta tudo: o mundo é gravado em duas tintas, como uma xilogravura, e só a água mostra as cores de verdade.
// A gota, os pingos no vidro e o último mergulho são janelas para a cena em cor real.
import * as THREE from 'three';
import { U, RUIDO, telaCheia, passe, alvo } from './comum.js';

const DESCE = /* glsl */`uniform sampler2D uA; uniform vec2 uPx; uniform float uCorte; varying vec2 vUv;
void main(){ vec3 c=texture2D(uA,vUv).rgb*.25; vec4 o=vec4(-1.,-1.,1.,1.)*uPx.xyxy;
 c+=(texture2D(uA,vUv+o.xy).rgb+texture2D(uA,vUv+o.zy).rgb+texture2D(uA,vUv+o.xw).rgb+texture2D(uA,vUv+o.zw).rgb)*.1875;
 c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); if(uCorte>0.) c*=max(l-uCorte,0.)/max(l,.0001); gl_FragColor=vec4(c,1.); }`;
const SOBE = /* glsl */`uniform sampler2D uA; uniform vec2 uPx; uniform float uF; varying vec2 vUv;
void main(){ vec4 o=vec4(-1.,-1.,1.,1.)*uPx.xyxy; vec3 c=texture2D(uA,vUv).rgb*.25;
 c+=(texture2D(uA,vUv+vec2(o.x,0.)).rgb+texture2D(uA,vUv+vec2(o.z,0.)).rgb+texture2D(uA,vUv+vec2(0.,o.y)).rgb+texture2D(uA,vUv+vec2(0.,o.w)).rgb)*.125;
 c+=(texture2D(uA,vUv+o.xy).rgb+texture2D(uA,vUv+o.zy).rgb+texture2D(uA,vUv+o.xw).rgb+texture2D(uA,vUv+o.zw).rgb)*.0625; gl_FragColor=vec4(c*uF,1.); }`;

const FINAL = /* glsl */`${RUIDO}
uniform sampler2D uA,uB,uLuz,uAr,uGotaT,uQ0,uQ1;
uniform float uK,uAspecto,uMolhado,uClarao,uBrilho,uExp,uGrao,uTransi,uUnid,uSeq,uQf,uAbre,uCalmaF,uGotaA; uniform vec2 uTrama,uGrava,uPasso; uniform vec3 uTom,uTinta[2],uPapel[2],uCorLuz[2]; uniform vec4 uNiv,uGota,uCalma; varying vec2 vUv;
const vec3 LUMA=vec3(.30,.56,.14);

// ---------- a passagem de um capítulo ao outro: um campo que cresce; onde é positivo, o novo já chegou
float campo(vec2 v,float k){ vec2 p=vec2(v.x*uAspecto,v.y);
  if(uTransi<.5){ float o=sin(p.x*5.2+uTempo*1.6)*.030+sin(p.x*11.7-uTempo*2.3)*.013+sin(p.x*2.1+uTempo*.7)*.05; return k*1.24-.12+o*sin(k*3.1416)-v.y; } // maré
  if(uTransi<1.5){ vec2 c=vec2(uGota.x*.5+uAspecto*.5,uGota.y*.5+.5); float a=atan(p.y-c.y,p.x-c.x), d=length(p-c); return k*k*(uAspecto+.9)-d*(1.+.05*sin(a*7.+uTempo)+.035*sin(a*13.-uTempo*1.7)); } // a gota se abre
  if(uTransi<2.5){ float n=floor(max(9.,uAspecto*17.)), c=floor(v.x*n), r=acaso(vec2(c,3.)), q=smoothstep(r*.46,r*.46+.54,k); return q*1.04-.02-v.y; } // troncos que sobem
  if(uTransi<3.5){ float r=0.,e=1.,f=2.3; for(int i=0;i<5;i++){ r+=abs(fract(p.x*f+float(i)*.37)-.5)*e; e*=.48; f*=2.13; } return k*1.62-.44+(r-.42)*.62*sin(k*3.1416*.5+.6)-v.y; } // serra
  if(uTransi<4.5){ float n=texture(uRuido,vec3(p*.62+vec2(uTempo*.02,0.),k*.25)).a*.7+texture(uRuido,vec3(p*1.7,.4)).r*.42; return k*1.5-.25-n*.9-(1.-v.y)*.25+.12; } // nuvem que fecha
  return -1.; }

// ---------- cor real: exposição, curva de filme e gama
vec3 revelar(vec3 c,vec2 uv){ c+=texture2D(uLuz,uv).rgb*uBrilho*(1.-uMolhado*.8)*(1.-uSeq); c+=uClarao*vec3(.035,.045,.07); vec2 q=uv-.5; c*=1.-dot(q,q)*.7; c=max(c*uExp*uTom,0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 impacto(vec2 uv){ vec2 q=(uv-.5)*vec2(min(1.,uAspecto/1.778),min(1.,1.778/uAspecto))+.5; float a=mix(texture2D(uQ0,q).r,texture2D(uQ1,q).r,uQf); return a*a*vec3(.50,.66,.95)*1.5; }
vec4 cena4(vec2 uv,float m){ uv=clamp(uv,.001,.999); if(m>.5) return texture2D(uB,uv); if(uSeq>0.) return vec4(impacto(uv),1.); return texture2D(uA,uv); }
vec3 cena(vec2 uv,float m){ return cena4(uv,m).rgb; }

// ---------- a gravura: transforma claro e escuro em traço. p em pontos da tela, t de 0 (tinta) a 1 (papel)
float corte(float s,float t){ float a=clamp(fwidth(s)*.75,.02,.5); return smoothstep(s-a,s+a,t*(1.+a*2.)-a*.5); }
float traco(float x,float t){ return corte(.5+.5*cos(x*6.2832),t); }
float gravar(vec2 p,float t,float tipo,float e){ vec2 q=p/e;
  if(tipo<.5){ q=mat2(.927,-.375,.375,.927)*q; return corte(.5+.25*(cos(q.x*6.2832)+cos(q.y*6.2832)),t); }
  float n=texture(uRuido,vec3(p*.0011,.35)).a-.5;
  if(tipo<1.5) return traco(q.y+sin(p.x*.018+uTempo*.5)*.55+sin(p.x*.047-uTempo*.3)*.22+n*9.,t);
  if(tipo<2.5) return traco(q.x+sin(p.y*.021)*.35+n*11.,t);
  if(tipo<3.5) return traco(q.y*.94+q.x*.34+n*20.+sin(p.x*.006-uTempo*.22)*2.2,t);
  if(tipo<4.5){ float a=traco((q.x+q.y)*.7071+n*2.,clamp(t*1.75,0.,1.)), b=traco((q.x-q.y)*.7071+n*2.,clamp(t*1.75-.75,0.,1.)); return max(a,b); }
  float x=q.x+q.y*.20, c=floor(x), f=acaso(vec2(c,7.)); float g=fract(p.y*(.0045+.003*f)+uTempo*(1.1+f)+f*9.); return traco(x,t*(.62+.62*smoothstep(.0,.25,g)*smoothstep(1.,.55,g))); }

// ---------- pingos no vidro
vec3 paradas(vec2 p,float t,float q){ vec2 c=floor(p),f=fract(p)-.5; vec2 r=acaso2(c); float fase=fract(r.x*17.3+t*(.03+.05*r.y)), vida=smoothstep(0.,.06,fase)*smoothstep(1.,.55,fase);
  vec2 o=(acaso2(c+floor(r.x*17.3+t*(.03+.05*r.y))*7.1+3.7)-.5)*.6; float tam=(.09+.26*r.y*r.y)*vida*step(r.x,q); vec2 d=f-o; d.y*=.86; float m=tam<.004?0.:smoothstep(tam,tam*.72,length(d)); return vec3(d/max(tam,.001)*m,m); }
vec3 correndo(vec2 uv,float t,float q){ vec2 g=vec2(9.,1.6); float col=floor(uv.x*g.x), s=acaso(vec2(col,4.)); vec2 p=vec2(uv.x*g.x,uv.y*g.y+t*(.10+.16*s)+s*9.); vec2 c=vec2(col,floor(p.y)),f=vec2(fract(p.x)-.5,fract(p.y)); vec2 r=acaso2(c+11.);
  if(r.x>q) return vec3(0.); float y=fract(t*(.12+.1*r.y)+r.x*5.); y=1.-(y+sin(y*18.+r.y*6.)*.022);
  float x=(r.y-.5)*.55+sin(uv.y*23.+r.x*20.)*.06; vec2 d=vec2(f.x-x,(f.y-y)*g.x/g.y*.62); float tam=.17+.10*r.x, m=smoothstep(tam,tam*.7,length(d));
  float rastro=smoothstep(y,1.,f.y)*step(y,f.y), fio=smoothstep(.08,.03,abs(f.x-x))*step(y,f.y)*(1.-rastro);
  return vec3(d/tam*m+vec2((f.x-x)*5.*fio,0.),max(m,fio)); }

void main(){ vec2 uv=vUv, n=vec2(0.); float agua=0.; vec4 ar=texture2D(uAr,vUv); vec2 vel=(ar.rg-.498)*2.; vel*=smoothstep(.004,.03,length(vel));
  if(uMolhado>.001){ vec2 p=vec2(vUv.x*uAspecto,vUv.y); vec3 a=paradas(p*7.,uTempo,uMolhado*.85)+paradas(p*17.+3.,uTempo*1.3,uMolhado*.7)*.8,b=correndo(p,uTempo,uMolhado*.62),c=correndo(p*1.7+5.3,uTempo*1.2,uMolhado*.5); n=a.xy+b.xy+c.xy; agua=clamp(a.z+b.z+c.z,0.,1.); uv-=n*vec2(.10/uAspecto,.10); }
  uv-=vel*vec2(.020/uAspecto,.020);
  float m=0.,fio=0.; if(uK>0.){ float f=campo(vUv,uK); m=step(0.,f); fio=(1.-smoothstep(0.,fwidth(f)*uUnid*3.2,abs(f)))*step(.004,uK)*step(uK,.996)*step(uTransi,4.5); }
  int l=m>.5?1:0; vec4 c0=cena4(uv,m); float letra=smoothstep(.62,.38,c0.a); vec3 real=revelar(c0.rgb,uv), cor=real; float g=mix(uGrava.x,uGrava.y,m);
  if(g>0.){ vec2 nv=m>.5?uNiv.zw:uNiv.xy, p=gl_FragCoord.xy/uUnid; float t=clamp((dot(real,LUMA)-nv.x)/(nv.y-nv.x),0.,1.); t=mix(t,t*t*(3.-2.*t),.65);
    t=t*.94+ar.b*.30*(1.-t); vec2 c=(vUv-uCalma.xy)/uCalma.zw; c*=c; float calma=1.-smoothstep(.92,1.62,sqrt(sqrt(dot(c*c,vec2(1.))))); t*=1.-calma*uCalmaF; // o traço afina atrás do texto
    vec2 s=vec2(vUv.x*2.-1.,vUv.y*2.-1.)*vec2(uAspecto,1.)-uGota.xy; float r=max(uGota.z,.001); if(uGotaA>0.){ vec2 k=(s-vec2(.10,-.22)*r)/r; t+=uGotaA*(.42*exp(-pow(length(k)-.86,2.)*26.)-.30*exp(-dot(k,k)*1.1))*(1.-calma*.8); }
    p+=vel*vec2(46.)+vec2(0.,ar.b*3.); float e=m>.5?uPasso.y:uPasso.x, tipo=m>.5?uTrama.y:uTrama.x, a=gravar(p,clamp(t,0.,1.),tipo,e);
    float t2=smoothstep(.60,1.05,mix(dot(texture2D(uLuz,uv+.0016).rgb,LUMA)*uExp*.9+t*.62,t*1.04,uSeq))*(1.-calma*uCalmaF); // segunda chapa, um tico fora do lugar, como em impressão de verdade
    vec3 tinta=mix(uTinta[l],uPapel[l],a); vec2 w=mat2(.788,.616,-.616,.788)*(p+1.3)/(e*.92); tinta=mix(tinta,uCorLuz[l],corte(.5+.25*(cos(w.x*6.2832)+cos(w.y*6.2832)),t2)*step(.01,t2));
    tinta=mix(tinta,uCorLuz[l],letra*(1.-calma*uCalmaF*.9)); tinta*=1.+(texture(uRuido,vec3(p*.021,.7)).g-.5)*.10*a; tinta+=uClarao*.10*uPapel[l]; cor=mix(real,tinta,g*(1.-agua)); }
  if(agua>0.){ float b=agua*pow(clamp(length(n),0.,1.),3.); cor*=1.-b*.55*smoothstep(-.9,.7,n.y); cor+=agua*pow(max(0.,dot(normalize(vec3(-n,.6)),normalize(vec3(-.35,.75,.55)))),40.)*vec3(.9,1.,1.1)*(.45+uClarao); }
  cor=mix(cor,uCorLuz[1],fio);

  // ---------- a gota: por fora é vidro, por dentro o mundo tem cor
  if(uGotaA>0.){ vec2 s=(vUv*2.-1.)*vec2(uAspecto,1.)-uGota.xy, q=s/(uGota.z*1.75)*.5+.5; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){ vec4 t=texture2D(uGotaT,q); if(t.a>.003){ vec3 k=t.rgb/t.a; vec2 d=k.xy*2.-1.; float z=clamp(k.z,0.,1.), b=1.-z; vec2 as=vec2(1./uAspecto,1.);
        float mb=uTransi>4.5&&uK>0.?1.:step(.5,uK); vec2 gc=uGota.xy*as*.5+.5, u=gc+(vec2(.5)-gc)*.45-d*(.30+.22*b*b)*vec2(min(1.,1.5/uAspecto),1.); // de cabeça para baixo e em miniatura, como toda gota
        if(uTransi>4.5) u=mix(u,vUv,smoothstep(.10,.62,uK)); vec2 o=d*b*b*.10*as*(1.-uK*step(4.5,uTransi)); u+=vel*.02;
        vec3 c=vec3(revelar(cena(u+o*.35,mb),u).r,revelar(cena(u,mb),u).g,revelar(cena(u-o*.35,mb),u).b); c=c*1.10+.012; vec3 nn=normalize(vec3(d,max(z,.05)));
        float fr=pow(b,2.6); c=mix(c,c*.35,smoothstep(.55,.93,b)*smoothstep(.25,-.7,-d.y)*.9); c+=mix(uPapel[l],vec3(1.),.35)*fr*(.20+.60*smoothstep(-.3,.9,-d.y)); // contraluz na barriga da gota
        float vivo=1.-uK*step(4.5,uTransi); c+=vivo*vec3(1.)*(smoothstep(.955,.985,dot(nn,normalize(vec3(-.42,.62,.66))))+.45*smoothstep(.985,.996,dot(nn,normalize(vec3(.46,-.50,.73))))); c+=vivo*vec3(1.)*.22*smoothstep(.80,.97,dot(nn,normalize(vec3(-.30,.72,.62))));
        cor=mix(cor,c,smoothstep(.25,.75,t.a)*uGotaA); } } }

  if(uAbre<1.){ vec2 p=(vUv*2.-1.)*vec2(uAspecto,1.)-uGota.xy; float a=atan(p.y,p.x), d=length(p)*(1.+.05*sin(a*6.+uTempo*2.)+.03*sin(a*11.-uTempo*3.)), r=uAbre*uAbre*(uAspecto+1.9); float f=r-d; cor=mix(uTinta[0],cor,step(0.,f)); cor=mix(cor,uCorLuz[0],smoothstep(.035,.0,abs(f))*(1.-uAbre)); cor=mix(cor,uPapel[0],smoothstep(.010,.0,abs(f-.09))*(1.-uAbre)); }
  cor+=(acaso(gl_FragCoord.xy+fract(uTempo)*61.)-.5)*uGrao; gl_FragColor=vec4(cor,1.); }`;

export class Compositor {
  constructor(render) {
    this.r = render; const t = () => ({ value: null }), n = (v) => ({ value: v }), v2 = (a = 0, b = 0) => n(new THREE.Vector2(a, b)), cores = () => n([new THREE.Color(), new THREE.Color()]);
    this.desce = telaCheia(DESCE, { uA: t(), uPx: v2(), uCorte: n(0) });
    this.sobe = telaCheia(SOBE, { uA: t(), uPx: v2(), uF: n(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fim = telaCheia(FINAL, { ...U, uA: t(), uB: t(), uLuz: t(), uAr: t(), uGotaT: t(), uQ0: t(), uQ1: t(), uK: n(0), uAspecto: n(1), uMolhado: n(0), uClarao: n(0), uBrilho: n(0.5), uExp: n(1), uGrao: n(0.02), uTransi: n(0), uUnid: n(1), uSeq: n(0), uQf: n(0), uAbre: n(1), uCalmaF: n(0), uGotaA: n(0),
      uTrama: v2(), uGrava: v2(1, 1), uPasso: v2(6, 6), uTom: n(new THREE.Color(1, 1, 1)), uTinta: cores(), uPapel: cores(), uCorLuz: cores(), uNiv: n(new THREE.Vector4(0, 1, 0, 1)), uGota: n(new THREE.Vector4(0, 0, 0.3, 0)), uCalma: n(new THREE.Vector4(0, 0, 1, 1)) });
    this.u = this.fim.material.uniforms; this.mips = [];
  }
  /** l, a: tamanho das cenas. A tela final é desenhada inteira; o traço da gravura fica nítido mesmo com a cena menor. */
  medir(l, a, amostras) {
    for (const x of [this.a, this.b, ...this.mips]) x?.dispose();
    this.a = alvo(l, a, { depthBuffer: true, samples: amostras }); this.b = alvo(l, a, { depthBuffer: true, samples: amostras });
    this.mips = [2, 4, 8, 16, 32].map((d) => alvo(l / d, a / d)); this.u.uAspecto.value = l / a;
  }
  desenhar(k, corte = 1) {
    const { r, u, desce, sobe, mips } = this, d = desce.material.uniforms, s = sobe.material.uniforms; r.autoClear = true;
    let de = k > 0.5 ? this.b : this.a;
    mips.forEach((m, i) => { d.uA.value = de.texture; d.uPx.value.set(1 / de.width, 1 / de.height); d.uCorte.value = i ? 0 : corte; passe(r, desce, m); de = m; });
    r.autoClear = false; s.uF.value = 0.85;
    for (let i = mips.length - 2; i >= 1; i--) { s.uA.value = mips[i + 1].texture; s.uPx.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); passe(r, sobe, mips[i]); }
    r.autoClear = true;
    u.uA.value = this.a.texture; u.uB.value = this.b.texture; u.uLuz.value = mips[1].texture; u.uK.value = k;
    passe(r, this.fim, null);
  }
}
