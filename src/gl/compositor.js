// Junta tudo: as cenas se desfazem em névoa uma na outra, a luz forte vaza, e a chuva molha o vidro da tela.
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
uniform sampler2D uA,uB,uLuz,uTurvo; uniform float uK,uAspecto,uMolhado,uPrimeira,uClarao,uBrilho,uExp,uVinheta,uGrao; uniform vec3 uNevoa,uTom; varying vec2 vUv;
vec3 cena(vec2 uv){ if(uK<=0.) return texture2D(uA,uv).rgb;
  // a névoa entra por manchas, cobre tudo e abre na cena seguinte
  float n=texture(uRuido,vec3(uv*vec2(uAspecto,1.)*.55+vec2(uTempo*.012,-uK*.35),uTempo*.01)).a*.65+texture(uRuido,vec3(uv*vec2(uAspecto,1.)*1.7,uTempo*.02+.4)).r*.6;
  float k=smoothstep(0.,1.,clamp(uK*1.9-.45+(n-.6)*.9,0.,1.)), v=pow(max(0.,1.-abs(k*2.-1.)),.7);
  vec2 d=(uv-.5)*(.05*v);
  vec3 a=texture2D(uA,uv-d*uK).rgb,b=texture2D(uB,uv+d*(1.-uK)).rgb;
  return mix(mix(a,b,k),uNevoa*(.55+n*.75),v*.72); }
// Gotas: cada quadradinho do vidro sorteia uma gota, com nascimento, tamanho e fim. Devolve a inclinação da água.
vec3 paradas(vec2 p,float t,float q){ vec2 c=floor(p),f=fract(p)-.5; vec2 r=acaso2(c); float fase=fract(r.x*17.3+t*(.03+.05*r.y)), vida=smoothstep(0.,.06,fase)*smoothstep(1.,.55,fase);
  vec2 o=(acaso2(c+floor(r.x*17.3+t*(.03+.05*r.y))*7.1+3.7)-.5)*.6; float tam=(.09+.26*r.y*r.y)*vida*step(r.x,q); vec2 d=f-o; d.y*=.86; float m=tam<.004?0.:smoothstep(tam,tam*.45,length(d)); return vec3(d/max(tam,.001)*m,m); }
vec3 correndo(vec2 uv,float t,float q){ vec2 g=vec2(9.,1.6); float col=floor(uv.x*g.x), s=acaso(vec2(col,4.)); vec2 p=vec2(uv.x*g.x,uv.y*g.y+t*(.10+.16*s)+s*9.); vec2 c=vec2(col,floor(p.y)),f=vec2(fract(p.x)-.5,fract(p.y)); vec2 r=acaso2(c+11.);
  if(r.x>q) return vec3(0.); float y=fract(t*(.12+.1*r.y)+r.x*5.); y=1.-(y+sin(y*18.+r.y*6.)*.022); // escorre aos trancos
  float x=(r.y-.5)*.55+sin(uv.y*23.+r.x*20.)*.06; vec2 d=vec2(f.x-x,(f.y-y)*g.x/g.y*.62); float tam=.15+.09*r.x, m=smoothstep(tam,tam*.4,length(d));
  float rastro=smoothstep(y,1.,f.y)*step(y,f.y); float fio=smoothstep(.07,.0,abs(f.x-x))*step(y,f.y)*(1.-rastro)*.6; // e deixa um rastro limpo
  return vec3(d/tam*m+vec2((f.x-x)*5.*fio,0.),max(m,fio)); }
void main(){ vec2 uv=vUv; float turvo=0.,agua=0.; vec2 n=vec2(0.);
  if(uMolhado>.001){ vec2 p=vec2(vUv.x*uAspecto,vUv.y); vec3 a=paradas(p*9.,uTempo,uMolhado*.8)+paradas(p*21.+3.,uTempo*1.3,uMolhado*.75)*.7,b=correndo(p,uTempo,uMolhado*.62),c=correndo(p*1.7+5.3,uTempo*1.2,uMolhado*.5);
    n=a.xy+b.xy+c.xy; agua=clamp(a.z+b.z+c.z,0.,1.); turvo=uMolhado*(1.-agua)*.9; }
  float lente=0.; vec2 dentro=vec2(0.);
  if(uPrimeira>0.&&uPrimeira<1.){ // a primeira gota: bate, espalha respingos e escorre. Por dentro ela mostra a cidade de cabeça para baixo, como gota de verdade
    float t=uPrimeira, bate=smoothstep(0.,.07,t), desce=max(0.,t-.34); vec2 c=vec2(uAspecto*.56+.016*sin(desce*21.),.58-desce*desce*2.3-desce*.12), p=vec2(vUv.x*uAspecto,vUv.y), d=p-c; float ang=atan(d.y,d.x), foi=smoothstep(.5,1.,t);
    float raio=.078*bate*(1.+.075*sin(ang*2.+.9)+.045*sin(ang*3.+2.6)+.30*exp(-t*24.)*(sin(ang*8.+1.)+.6*sin(ang*13.)))*(1.-.35*foi); vec2 e=d; e.y*=e.y>0.?mix(1.,.62,smoothstep(.34,.6,t)):1.; float l=length(e)/max(raio,.001), m=smoothstep(1.,.93,l);
    lente=m; dentro=c/vec2(uAspecto,1.)-e*(1.6+2.6*l*l)*vec2(1.15/uAspecto,1.15); vec2 g=e/max(raio,.001)*l; float w=m;
    for(int k=0;k<9;k++){ vec2 r=acaso2(vec2(float(k),7.)); float a=float(k)*.698+r.x*.5, z=(.004+.013*r.y*r.y)*smoothstep(0.,.05,t); vec2 o=vec2(uAspecto*.56,.58)+vec2(cos(a),sin(a)*.9)*(.10+.11*r.x)*smoothstep(0.,.09,t), q=p-o; float u=length(q)/z, x=smoothstep(1.,.8,u)*(1.-w); g=mix(g,q/z*u,x); w=max(w,x); if(x>.01){ lente=max(lente,x); dentro=mix(dentro,o/vec2(uAspecto,1.)-q*7./vec2(uAspecto,1.),x); } }
    float fio=desce>0.&&p.y>c.y&&p.y<.58?smoothstep(.030,.012,abs(p.x-uAspecto*.56-.016*sin((.58-p.y)*30.)))*(1.-w)*.5:0.; n=mix(n,g,w); n.x+=(p.x-c.x)*9.*fio; agua=max(agua,max(w,fio)); turvo*=1.-max(w,fio); }
  uv=mix(uv-n*vec2(.085/uAspecto,.085),dentro,lente); uv=clamp(uv,.002,.998);
  vec3 cor=cena(uv); if(turvo>.001) cor=mix(cor,texture2D(uTurvo,uv).rgb,turvo);
  cor+=texture2D(uLuz,uv).rgb*uBrilho*(1.-uMolhado*.9);
  float borda=agua*pow(clamp(length(n),0.,1.),3.); cor*=1.-borda*mix(.45,.72*smoothstep(-.9,.7,n.y),lente); cor+=lente*pow(clamp(length(n),0.,1.),5.)*max(0.,-n.y)*vec3(.20,.27,.36); cor+=agua*pow(max(0.,dot(normalize(vec3(-n,.6)),normalize(vec3(-.35,.75,.55)))),40.)*vec3(.9,1.,1.1)*(.35+uClarao);
  cor+=uClarao*vec3(.035,.045,.07);
  vec2 q=vUv-.5; cor*=1.-dot(q,q)*uVinheta; cor*=uExp*uTom;
  cor=max(cor,0.); cor=(cor*(2.51*cor+.03))/(cor*(2.43*cor+.59)+.14); // curva de filme
  cor=mix(cor*12.92,1.055*pow(max(cor,1e-5),vec3(1./2.4))-.055,step(.0031308,cor));
  cor+=(acaso(gl_FragCoord.xy+fract(uTempo)*61.)-.5)*uGrao; gl_FragColor=vec4(cor,1.); }`;

export class Compositor {
  constructor(render) {
    this.r = render; const t = () => ({ value: null }), n = (v) => ({ value: v });
    this.desce = telaCheia(DESCE, { uA: t(), uPx: n(new THREE.Vector2()), uCorte: n(0) });
    this.sobe = telaCheia(SOBE, { uA: t(), uPx: n(new THREE.Vector2()), uF: n(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fim = telaCheia(FINAL, { ...U, uA: t(), uB: t(), uLuz: t(), uTurvo: t(), uK: n(0), uAspecto: n(1), uMolhado: n(0), uPrimeira: n(0), uClarao: n(0), uBrilho: n(0.5), uExp: n(1), uVinheta: n(0.7), uGrao: n(0.02), uNevoa: n(new THREE.Color()), uTom: n(new THREE.Color(1, 1, 1)) });
    this.u = this.fim.material.uniforms; this.mips = [];
  }
  medir(l, a, amostras) {
    for (const x of [this.a, this.b, ...this.mips]) x?.dispose();
    this.a = alvo(l, a, { depthBuffer: true, samples: amostras }); this.b = alvo(l, a, { depthBuffer: true, samples: amostras });
    this.mips = [2, 4, 8, 16, 32, 64].map((d) => alvo(l / d, a / d)); this.u.uAspecto.value = l / a;
  }
  desenhar(k, corte = 1) {
    const { r, u, desce, sobe, mips } = this, d = desce.material.uniforms, s = sobe.material.uniforms; r.autoClear = true;
    let de = k > 0.5 ? this.b : this.a;
    mips.forEach((m, i) => { d.uA.value = de.texture; d.uPx.value.set(1 / de.width, 1 / de.height); d.uCorte.value = i ? 0 : u.uMolhado.value > 0.001 ? 0 : corte; passe(r, desce, m); de = m; });
    // com o vidro molhado, o desfoque precisa da imagem inteira, não só da luz forte
    r.autoClear = false;
    for (let i = mips.length - 2; i >= 1; i--) { s.uA.value = mips[i + 1].texture; s.uPx.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); s.uF.value = u.uMolhado.value > 0.001 ? 0.0 : 0.85; if (s.uF.value) passe(r, sobe, mips[i]); }
    r.autoClear = true;
    u.uA.value = this.a.texture; u.uB.value = this.b.texture; u.uLuz.value = mips[u.uMolhado.value > 0.001 ? 4 : 1].texture; u.uTurvo.value = mips[2].texture; u.uK.value = k;
    passe(r, this.fim, null);
  }
}
