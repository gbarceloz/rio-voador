// O céu da cidade: nuvens de volume, a silhueta dos prédios e o rio que ninguém vê. A mesma cena vira a tempestade.
import * as THREE from 'three';
import { U, RUIDO, OLHAR, telaCheia, olharDe, atualizarOlhar, passe, alvo, degrau } from './comum.js';
import { palavra, fontePronta } from './palavras.js';

const COMUNS = /* glsl */`${RUIDO}${OLHAR}
uniform vec3 uSol; uniform float uCobre,uEscuro,uClarao,uDeriva; uniform vec3 uOnde;
vec3 abobada(vec3 d){ float h=clamp(d.y,0.,1.), s=max(0.,dot(d,uSol)); // verde-escuro no alto, ouro no horizonte; na tempestade, chumbo
  vec3 a=mix(vec3(.40,.225,.058),vec3(.022,.066,.046),smoothstep(-.02,.30,h)); a=mix(a,vec3(.004,.022,.020),smoothstep(.16,.8,h));
  a+=vec3(1.,.52,.14)*(pow(s,9.)*.20+pow(s,70.)*.6);
  vec3 b=mix(vec3(.040,.064,.094),vec3(.007,.014,.027),smoothstep(0.,.6,h)); return mix(a,b,uEscuro); }`;
const NUVENS = /* glsl */`${COMUNS}
uniform float uPassos,uQuadro; const float BASE=1.3;
float topo(){ return mix(3.1,4.6,uEscuro); }
float denso(vec3 p,bool fino){ float h=(p.y-BASE)/(topo()-BASE); if(h<0.||h>1.) return 0.; vec3 q=p+vec3(uDeriva,0.,uDeriva*.35);
  float g=texture(uRuido,q*.021+vec3(.2,0.,.6)).a, b=texture(uRuido,q*vec3(.105,.15,.105)).r*1.25+(texture(uRuido,q*.24+.4).r-.3)*.42;
  float cob=uCobre+(g-.5)*1.1; float perfil=smoothstep(0.,.10,h)*smoothstep(1.,mix(.25,.6,uEscuro),h);
  float d=b*(.35+.65*perfil)-(1.-cob)+(perfil-1.)*.35; if(d<=0.) return 0.;
  if(fino){ vec3 f=texture(uRuido,q*.42+vec3(0.,uTempo*.006,0.)).rgb; d-=(1.-f.g)*.30*(1.-d)+(1.-texture(uRuido,q*1.25).g)*.11; }
  return clamp(d*2.4,0.,1.); }
void main(){ vec3 d=olhar(); if(d.y<.015){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
  float t0=BASE/d.y,t1=topo()/d.y; float longe=mix(26.,20.,uEscuro); if(t0>longe){ gl_FragColor=vec4(0.,0.,0.,1.); return; } t1=min(t1,t0+mix(7.,9.,uEscuro));
  float n=uPassos,dt=(t1-t0)/n,t=t0+dt*fract(acaso(gl_FragCoord.xy)+uQuadro*.618), T=1.; vec3 L=vec3(0.);
  float c=dot(d,uSol), fase=mix(.22,1.,pow(max(c,0.),3.))+pow(max(c,0.),24.)*2.2; vec3 solCor=mix(vec3(1.55,.86,.30),vec3(.030,.045,.066),uEscuro);
  vec3 cimaCor=mix(vec3(.085,.135,.088),vec3(.040,.060,.088),uEscuro), baixoCor=mix(vec3(.022,.040,.028),vec3(.006,.010,.017),uEscuro);
  for(float i=0.;i<n;i++){ if(T<.02) break; vec3 p=d*t; float s=denso(p,true);
    if(s>.004){ float h=(p.y-BASE)/(topo()-BASE), o=0.; for(float j=1.;j<=4.;j++) o+=denso(p+uSol*.16*j*j*.55,j<2.); o*=.62;
      float luz=exp(-o*2.2)*.75+exp(-o*.45)*.25, po=1.-exp(-s*5.); vec3 e=solCor*luz*fase*(.35+.65*po)+mix(baixoCor,cimaCor,h*h*.7+h*.3)*(1.-.35*s);
      vec3 q=p-uOnde; e+=uClarao*vec3(.75,.85,1.25)*exp(-dot(q,q)*.30)*1.15;
      float a=1.-exp(-s*dt*mix(3.4,3.0,uEscuro)); float bruma=exp(-t*.055); L+=T*a*mix(abobada(d),e,bruma); T*=1.-a; }
    t+=dt; }
  float some=smoothstep(longe,longe*.55,t0); gl_FragColor=vec4(L*some,mix(1.,T,some)); }`;
const JUNTA = /* glsl */`${COMUNS}
uniform sampler2D uNuvens; uniform float uRio,uChuva,uCidade,uNoite,uAspecto,uSemente; uniform vec2 uPonto; uniform vec3 uRaio; uniform sampler2D uPalavra; uniform vec4 uOndeP; uniform vec3 uCorP;
// O rio lá em cima: fios de água puxados pelo vento, num leito que serpenteia
vec3 rio(vec3 d){ if(d.y<.05) return vec3(0.); vec2 p=d.xz/d.y*4.6; float ao=p.y+p.x*.22, at=p.x-p.y*.22-sin(ao*.16+1.)*3.2-1.4; float leito=exp(-at*at*.05);
  float f=0.,z=uTempo*.02; for(float i=1.;i<4.;i++){ vec3 q=vec3(at*.13*i+sin(ao*.3*i)*.03,ao*.018*i-uTempo*.030/i,z+i*.31); f+=pow(texture(uRuido,q).r*1.5,3.2)/i; }
  float brilho=pow(texture(uRuido,vec3(at*.9,ao*.10-uTempo*.075,.5)).b,9.)*5.; return (vec3(1.,.56,.15)*f*f*.30+vec3(1.,.60,.18)*f*.10+vec3(1.,.84,.50)*brilho*.10)*leito*smoothstep(.05,.3,d.y)*exp(-length(p)*.035); }
float predio(float x,float esc,float alt,float s){ float c=floor(x*esc); vec2 r=acaso2(vec2(c,s)); float f=fract(x*esc), larg=.62+.36*r.y; if(f>larg) return alt*.10; float h=alt*(.18+.82*pow(r.x,2.2)); if(r.y>.72) h+=alt*.05*step(.42,f)*step(f,.50); return h; }
void main(){ vec3 d=olhar(); vec4 n=texture2D(uNuvens,vUv); vec3 c=abobada(d); if(uRio>0.) c+=rio(d)*uRio; c=c*n.a+n.rgb;
  float disco=smoothstep(.9994,.99975,dot(d,uSol)); c+=vec3(1.6,1.1,.5)*3.*disco*n.a*(1.-uEscuro);
  float letra=0.; // a palavra: letras do tamanho do céu, com as nuvens passando na frente
  if(uOndeP.w>0.){ vec2 q=vec2((atan(d.x,-d.z)-uOndeP.x)/uOndeP.z,(asin(clamp(d.y,-1.,1.))-uOndeP.y)/(uOndeP.z*.3125)); if(abs(q.x)<.5&&abs(q.y)<.5){ float a=smoothstep(.35,.65,texture2D(uPalavra,q+.5).r); float nu=smoothstep(.10,.55,dot(n.rgb,vec3(.33))/max(1.-n.a+.15,.15))*smoothstep(.75,.2,n.a); letra=a*(1.-nu*.8)*uOndeP.w; c=mix(c,uCorP*(.9+.5*q.y),letra); } }
  // raio: um galho de luz que anda aos trancos do céu até o chão
  if(uRaio.z>.0){ vec2 az=vec2(atan(d.x,-d.z)-uRaio.x,d.y); float y=az.y*7.,k=(texture(uRuido,vec3(y*.11,uRaio.y,.3)).a-.5)*.42+(texture(uRuido,vec3(y*.47,uRaio.y,.7)).a-.5)*.13+(acaso(vec2(floor(y*13.),uRaio.y))-.5)*.006;
    float e=abs(az.x-k), alto=smoothstep(.52,.40,az.y); float g=abs(az.x-k-(.30-az.y)*(.35+.25*sin(y*3.+uRaio.y*9.))*.9)+step(.30,az.y)*9.+step(az.y,.13)*9.;
    c+=vec3(.72,.82,1.25)*uRaio.z*alto*(smoothstep(.0028,.0006,e)*7.+.0035/(e+.006)*.18+smoothstep(.0018,.0004,g)*3.); }
  // chuva ao longe e fios de chuva perto
  if(uChuva>0.){ float az=atan(d.x,-d.z); float v=texture(uRuido,vec3(az*.8+uTempo*.004,d.y*.12+uTempo*.05,.2)).a; c=mix(c,vec3(.022,.034,.052)*(1.+uClarao*2.5),uChuva*smoothstep(.34,.02,d.y)*smoothstep(.35,.7,v)*.85);
    float g=0.; for(float i=0.;i<4.;i++){ float e=34.+i*26.; vec2 p=vec2((vUv.x+vUv.y*(.05+.02*i))*uAspecto*e,vUv.y*(2.2+i*.8)+uTempo*(5.2+i*.7)); vec2 r=acaso2(vec2(floor(p.x),i*7.)); p.y+=r.x*13.; float k=acaso(vec2(floor(p.x),floor(p.y)+i*31.)); g+=smoothstep(.10,.0,abs(fract(p.x)-.5))*smoothstep(0.,.25,fract(p.y))*smoothstep(.75,.45,fract(p.y))*step(k,.42*uChuva)*(.5-.07*i); }
    c+=vec3(.30,.38,.50)*g*uChuva*(.16+uClarao*.6); }
  // a cidade: três fileiras de prédios, cada vez mais perto e mais escuras
  if(uCidade>0.){ float az=atan(d.x,-d.z), el=asin(clamp(d.y,-1.,1.));
    for(float i=0.;i<3.;i++){ float esc=mix(44.,17.,i/2.), a=mix(.052,.108,i/2.)*uCidade, x=az+i*3.1+uSemente, h=predio(x,esc,a,i+uSemente)-mix(.0,.052,i/2.); float dentro=smoothstep(.0011,-.0011,el-h);
      vec3 cor=mix(mix(vec3(.095,.078,.026),vec3(.004,.012,.010),(i+1.)/3.),mix(vec3(.018,.028,.042),vec3(.002,.004,.007),(i+1.)/3.),uEscuro); cor+=uClarao*vec3(.006,.009,.016)*(1.-i*.4);
      vec2 j=vec2(x*esc*mix(7.,9.,i/2.),(el+1.)*mix(330.,210.,i/2.)); vec2 jr=acaso2(floor(j)+i*41.), jf=fract(j); float acesa=step(jr.x,.20*uNoite*smoothstep(-.16,.02,el))*step(.22,jf.x)*step(jf.x,.78)*step(.25,jf.y)*step(jf.y,.72)*smoothstep(h-.002,h-.007,el);
      cor+=mix(vec3(1.,.66,.26),vec3(.85,.9,1.),step(.86,jr.y))*acesa*(.10+.55*jr.y)*(.5+.25*i); c=mix(c,cor,dentro); letra*=1.-dentro; } }
  gl_FragColor=vec4(c,1.-letra); }`;

export class Ceu {
  constructor({ leve }) {
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 10); this.leve = leve;
    const n = (value) => ({ value });
    const c = { ...U, ...olharDe(), uSol: n(new THREE.Vector3(0.40, 0.17, -0.85).normalize()), uCobre: n(0.5), uEscuro: n(0), uClarao: n(0), uDeriva: n(0), uOnde: n(new THREE.Vector3(1, 2, -5)) };
    this.nuvens = telaCheia(NUVENS, { ...c, uPassos: n(leve ? 26 : 44), uQuadro: n(0) });
    this.junta = telaCheia(JUNTA, { ...c, uNuvens: n(null), uRio: n(1), uChuva: n(0), uCidade: n(1), uNoite: n(1), uAspecto: n(1), uSemente: n(1), uPalavra: n(null), uOndeP: n(new THREE.Vector4(0, 0.3, 1, 0)), uCorP: n(new THREE.Vector3(1, 1, 1)), uPonto: n(new THREE.Vector2()), uRaio: n(new THREE.Vector3()) });
    this.u = this.junta.material.uniforms; this.v = this.nuvens.material.uniforms; this.cobertura = 0.5; this.proximo = 0; this.raio = -9; this.sorte = 3; this.ultimo = 0;
  }
  medir(l, a) { this.fumaca?.dispose(); const e = this.leve ? 0.36 : 0.5; this.fumaca = alvo(l * e, a * e); this.u.uAspecto.value = l / a; }
  /** cada cidade ganha a sua silhueta */
  cidade(c) { let s = 0; for (const l of c.nome) s = (s * 31 + l.charCodeAt(0)) % 9973; this.u.uSemente.value = s / 100; const vez = (this.vezNome = (this.vezNome ?? 0) + 1); fontePronta().then(() => { if (vez === this.vezNome) this.nome = palavra(c.nome, this.nome); }); this.chuva ??= fontePronta().then(() => { this.chuva = palavra('chuva'); }); }

  tomada(id, p, o, t) {
    const u = this.u, cam = this.camera, forte = id === 'tempestade'; let olha, vira;
    if (forte) {
      const f = degrau(0, 0.42, p); u.uEscuro.value = 0.62 + 0.38 * f; u.uCobre.value = 0.72 + 0.26 * f; u.uChuva.value = degrau(0.5, 0.72, p); u.uRio.value = 0; u.uNoite.value = 0.6 + 0.4 * f;
      olha = 0.36 - 0.03 * f; vira = 0.25 + p * 0.12; o.exposicao = 1.25; o.tom.set(0.92, 1, 1.12); o.nevoa.set(0.07, 0.1, 0.15); o.brilho = 0.6;
      o.molhado = degrau(0.66, 0.86, p);
    } else {
      u.uEscuro.value = 0; u.uCobre.value = 0.40 + this.cobertura * 0.30; u.uChuva.value = 0; u.uRio.value = 1; u.uNoite.value = 0.8;
      olha = 0.40 + p * 0.62; vira = -0.05 + p * 0.10; o.exposicao = 1.12; o.tom.set(1, 1, 0.98); o.nevoa.set(0.34, 0.30, 0.15); o.brilho = 0.55;
    }
    const alto = cam.aspect < 0.8, w = u.uOndeP.value, tex = forte ? this.chuva : this.nome; // largura da palavra em ângulo: cabe sempre na tela
    if (tex?.isTexture) { u.uPalavra.value = tex; const meia = Math.atan(Math.tan(((alto ? 74 : 58) * Math.PI) / 360) * cam.aspect), larg = Math.min(1.75, meia * 2 * (alto ? 0.94 : 0.90)); w.set(vira, (forte ? 0.40 : 0.30 + larg * 0.13) + (alto ? (forte ? 0.12 : 0.40) : 0) + (forte ? 0 : p * 0.10), larg, forte ? degrau(0.06, 0.2, p) * (1 - degrau(0.5, 0.6, p)) : 1); if (forte) u.uCorP.value.set(0.55, 0.66, 0.95).multiplyScalar(0.7 + this.ultimo * 0.9); else u.uCorP.value.set(1.0, 0.78, 0.42); } else w.w = 0;
    cam.rotation.set(olha + (cam.aspect < 0.8 ? 0.10 : 0) + o.mouse.y * 0.02, -vira - o.mouse.x * 0.03, 0, 'YXZ'); cam.fov = cam.aspect < 0.8 ? 74 : 58; cam.updateProjectionMatrix();
    u.uDeriva.value = t * (forte ? 0.05 : 0.018);
    // relâmpagos: o primeiro clareia por dentro da nuvem, um em cada dois desce até o chão
    let c = 0; const desc = u.uRaio.value;
    if (forte && p > 0.16 && !o.parado) {
      if (t > this.proximo) { this.raio = t; this.sorte = (this.sorte * 7.13 + 1.7) % 10; this.proximo = t + 2.6 + this.sorte * 0.42; u.uOnde.value.set(Math.sin(this.sorte * 5) * 2.4, 2.1, -4.6 - (this.sorte % 2)); desc.set(-vira + Math.sin(this.sorte * 5) * 0.35 + 0.35, this.sorte, 0); o.trovao?.(this.sorte); o.cair?.(this.sorte); }
      const d = t - this.raio; c = d < 0.9 ? Math.exp(-d * 9) + 0.8 * Math.exp(-Math.abs(d - 0.16) * 26) : 0; desc.z = 0; o.raio = this.sorte % 2 > 0.55 && d < 0.5 ? Math.min(1, c) : 0;
    } else { desc.z = forte && o.parado && p > 0.3 && p < 0.45 ? 0.8 : 0; c = desc.z * 0.7; desc.x = -vira + 0.35; desc.y = 4; }
    this.ultimo = c; u.uClarao.value = c; o.clarao = c * 0.6;
  }
  desenhar(r, destino) {
    atualizarOlhar(this.u, this.camera); this.v.uQuadro.value = (this.v.uQuadro.value + 1) % 64;
    passe(r, this.nuvens, this.fumaca); this.u.uNuvens.value = this.fumaca.texture; passe(r, this.junta, destino);
  }
}
