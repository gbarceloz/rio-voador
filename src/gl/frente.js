// O que voa na frente da gravura, movido pelas camadas em C++: a casca da gota, o enxame, as fitas do vento e o raio.
// Medida comum: a tela tem altura 2 (de -1 a 1) e largura 2 vezes o aspecto.
import * as THREE from 'three';
import { U, alvo } from './comum.js';
import { Gota, Ar, Enxame, Fitas, Relogio, raio } from '../nucleo.js';

const TESTE = /* glsl */`uniform vec4 uCalma; uniform float uCalmaF,uAspecto; float calma(vec2 p){ vec2 c=(vec2(p.x/uAspecto,p.y)*.5+.5-uCalma.xy)/uCalma.zw; c*=c; return 1.-uCalmaF*(1.-smoothstep(.85,1.5,sqrt(sqrt(dot(c*c,vec2(1.)))))); }
uniform sampler2D uGotaT; uniform vec4 uGota; uniform float uGotaA; float atras(vec2 p){ if(uGotaA<=0.) return 0.; vec2 q=(p-uGota.xy)/(uGota.z*1.75)*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 0.; return smoothstep(.3,.7,texture2D(uGotaT,q).a)*uGotaA; }`;
const mat = (o) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, ...o });

export class Frente {
  constructor({ leve, larg }) {
    this.leve = leve; this.relogio = new Relogio(); this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const v = (value) => ({ value });
    this.c = { uGotaT: v(null), uGota: v(new THREE.Vector4(0, 0, 0.3, 0)), uGotaA: v(0), uAspecto: v(1.6), uUnid: v(1), uTinta: v(new THREE.Color()), uPapel: v(new THREE.Color()), uCorLuz: v(new THREE.Color()), uPasso: v(6), uCalma: v(new THREE.Vector4(0, 0, 1, 1)), uCalmaF: v(0) };
    // a casca: normais e recorte, num quadrado só dela
    this.gota = new Gota(); const g = new THREE.BufferGeometry(), b = this.bGota = new THREE.InterleavedBuffer(new Float32Array(this.gota.dados.length), 6); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setIndex(new THREE.BufferAttribute(this.gota.faces, 1));
    this.casca = new THREE.Scene(); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vN; void main(){ vN=normal; gl_Position=vec4(position.xy/1.75,0.,1.); }', fragmentShader: 'varying vec3 vN; void main(){ vec3 n=normalize(vN); gl_FragColor=vec4(n.xy*.5+.5,n.z,1.); }' })); m.frustumCulled = false; this.casca.add(m);
    this.alvoGota = alvo(leve ? 384 : 640, leve ? 384 : 640, { type: THREE.UnsignedByteType, samples: 4 }); this.c.uGotaT.value = this.alvoGota.texture;
    // o ar
    this.ar = new Ar(); this.tAr = new THREE.DataTexture(new Uint8Array(160 * 96 * 4).fill(127), 160, 96, THREE.RGBAFormat); this.tAr.minFilter = this.tAr.magFilter = THREE.LinearFilter; this.tAr.needsUpdate = true;
    this.cena = new THREE.Scene();
    // as fitas: dois pontos de textura por nó
    this.nf = leve ? 5 : 8; this.fitas = new Fitas(this.nf, larg); this.tFitas = new THREE.DataTexture(new Float32Array(this.fitas.dados.length), 112, this.nf, THREE.RGBAFormat, THREE.FloatType); this.tFitas.needsUpdate = true;
    const pos = [], idx = []; for (let f = 0; f < this.nf; f++) for (let i = 0; i < 56; i++) { const k = (f * 56 + i) * 2; pos.push(i, -1, f, i, 1, f); if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gf.setIndex(idx);
    this.uFitas = { ...U, ...this.c, uDados: v(this.tFitas), uAlfa: v(0) };
    this.mFitas = new THREE.Mesh(gf, mat({ side: THREE.DoubleSide, uniforms: this.uFitas, vertexShader: /* glsl */`uniform highp sampler2D uDados; uniform float uAspecto; varying vec2 vP; varying vec4 vS; varying float vZ,vF,vG; void main(){ ivec2 k=ivec2(int(position.x)*2,int(position.z)); vec4 a=texelFetch(uDados,k,0), b=texelFetch(uDados,k+ivec2(1,0),0); vec2 p=(a.xy+vec2(a.w,b.x)*position.y*b.y)*(1.+a.z*.12); vP=p; vZ=a.z; vF=position.z; vG=b.y/(.35+.65*abs(b.z)); vS=vec4(position.y,b.z,b.w,b.y); gl_Position=vec4(p.x/uAspecto,p.y,0.,1.); }`,
      fragmentShader: /* glsl */`${TESTE} uniform float uAlfa,uUnid,uPasso; uniform vec3 uTinta,uPapel,uCorLuz; varying vec2 vP; varying vec4 vS; varying float vZ,vF,vG; void main(){ float px=length(vec2(dFdx(vS.x),dFdy(vS.x))), lado=smoothstep(1.,1.-px*1.5,abs(vS.x));
        float luz=clamp(.52+.40*vS.y*(vS.y>0.?1.:.7)+.30*vS.x*vS.y,0.,1.), fios=max(1.,floor(vG*900./(uPasso*1.0))), s=.5+.5*cos((vS.x*.5+.5)*fios*6.2832), a=clamp(fwidth(s)*.7,.03,.5); float c=smoothstep(s-a,s+a,luz*(1.+a)); vec3 cor=mix(uTinta,mix(uPapel,uCorLuz,step(.5,fract(vF*.5+.25))*step(1.5,mod(vF,3.))),c);
        float pontas=smoothstep(0.,.10,vS.z)*smoothstep(1.,.86,vS.z), corta=step(vS.z,clamp((uAlfa-fract(vF*.618+.08))*7.,0.,1.)*1.02); float al=lado*pontas*corta*(vZ<.12?1.-atras(vP):1.)*calma(vP); if(al<.01) discard; gl_FragColor=vec4(cor,al); }` })); this.mFitas.frustumCulled = false; this.mFitas.renderOrder = 1; this.cena.add(this.mFitas);
    // o enxame
    const n = this.n = leve ? 7000 : 20_000; this.enxame = new Enxame(n); const ge = new THREE.BufferGeometry(); this.bEnx = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.bEnx.setUsage(THREE.DynamicDrawUsage); ge.setAttribute('position', this.bEnx);
    this.uEnx = { ...U, ...this.c, uAlfa: v(0), uOrdem: v(0) };
    this.mEnx = new THREE.Points(ge, mat({ uniforms: this.uEnx, vertexShader: /* glsl */`uniform float uAspecto,uUnid,uAlfa,uOrdem; varying float vA,vR; varying vec2 vP; varying float vZ; void main(){ float r=fract(float(gl_VertexID)*.61803), q=fract(float(gl_VertexID)*.7548); vec3 p=position.xyz; vec2 s=p.xy*(1.+p.z*.16*(1.-uOrdem)); vP=s; vZ=p.z; vR=q; vA=step(r,uAlfa); float perto=smoothstep(.985,1.,q)*(1.-uOrdem); gl_PointSize=vA*uUnid*mix(mix(1.3,3.3,r*r*r)*(1.+p.z*.5),mix(1.9,3.3,q),uOrdem)*(1.+perto*4.); gl_Position=vec4(s.x/uAspecto,s.y,0.,1.); }`,
      fragmentShader: /* glsl */`${TESTE} uniform vec3 uPapel,uCorLuz; varying float vA,vR,vZ; varying vec2 vP; void main(){ vec2 d=gl_PointCoord-.5; float l=length(d)*2., a=smoothstep(1.,.55,l)*vA; if(vZ<.05) a*=1.-atras(vP); a*=calma(vP); if(a<.02) discard; gl_FragColor=vec4(mix(uPapel,uCorLuz,step(.62,vR)),a); }` })); this.mEnx.frustumCulled = false; this.mEnx.renderOrder = 2; this.cena.add(this.mEnx);
    // o raio
    const gr = new THREE.InstancedBufferGeometry(); gr.setIndex([0, 1, 2, 2, 1, 3]); gr.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3)); this.bRaio = new THREE.InstancedInterleavedBuffer(new Float32Array(1400 * 6), 6); gr.setAttribute('aS', new THREE.InterleavedBufferAttribute(this.bRaio, 4, 0)); gr.setAttribute('aF', new THREE.InterleavedBufferAttribute(this.bRaio, 2, 4)); gr.instanceCount = 0;
    this.uRaio = { ...this.c, uAlfa: v(0) }; this.mRaio = new THREE.Mesh(gr, mat({ side: THREE.DoubleSide, uniforms: this.uRaio, vertexShader: 'attribute vec4 aS; attribute vec2 aF; uniform float uAspecto,uAlfa; varying float vY; void main(){ vec2 d=aS.zw-aS.xy, n=normalize(vec2(-d.y,d.x)); vec2 p=mix(aS.xy-d*.06,aS.zw+d*.06,position.x)+n*position.y*(.0016+.011*aF.x*aF.x)*(.35+.65*uAlfa); vY=position.y; gl_Position=vec4(p.x/uAspecto,p.y,0.,1.); }', fragmentShader: 'uniform vec3 uCorLuz; uniform float uAlfa; varying float vY; void main(){ gl_FragColor=vec4(uCorLuz,smoothstep(0.,.12,uAlfa)); }' })); this.mRaio.frustumCulled = false; this.mRaio.renderOrder = 0; this.cena.add(this.mRaio);
  }
  medir(aspecto, unid) { this.c.uAspecto.value = aspecto; this.c.uUnid.value = unid; }
  cair(semente, x) { const s = raio(x, 1.15, x + Math.sin(semente * 9) * 0.35, -0.42, (semente * 1e5) | 0); this.bRaio.array.set(s); this.bRaio.needsUpdate = true; this.mRaio.geometry.instanceCount = s.length / 6; }
  /** e: estado do quadro (vento, cursor, alvo da gota). Só física; nada é desenhado aqui. */
  andar(dt, t, e) {
    const n = this.relogio.passos(dt); if (n) {
      this.gota.andar(n, e.gx / e.r0, e.gy / e.r0, e.fx, e.fy, e.mola, t); this.bGota.array.set(this.gota.dados); this.bGota.needsUpdate = true;
      if (e.enxame > 0.004) { this.enxame.andar(n, t, e); this.bEnx.array.set(this.enxame.dados); this.bEnx.needsUpdate = true; }
      if (e.fitas > 0.004) { this.fitas.andar(n, t, e.forca, e.inclina, e.cx, e.cy, e.sopro); this.tFitas.image.data.set(this.fitas.dados); this.tFitas.needsUpdate = true; }
      this.ar.andar(n / 120, e.vento * 6, t); this.tAr.image.data.set(this.ar.dados); this.tAr.needsUpdate = true;
    }
    this.uFitas.uAlfa.value = e.fitas; this.uEnx.uAlfa.value = e.enxame; this.uEnx.uOrdem.value = e.ordem; this.mFitas.visible = e.fitas > 0.004; this.mEnx.visible = e.enxame > 0.004; this.uRaio.uAlfa.value = e.raio; this.mRaio.visible = e.raio > 0.02;
  }
  desenharGota(r) { r.setRenderTarget(this.alvoGota); r.setClearColor(0x000000, 0); r.clear(); r.render(this.casca, this.camera); }
  desenhar(r) { if (!(this.mFitas.visible || this.mEnx.visible || this.mRaio.visible)) return; r.autoClear = false; r.setRenderTarget(null); r.render(this.cena, this.camera); r.autoClear = true; }
}
