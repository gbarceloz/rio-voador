// A América do Sul em relevo real, com o rio feito das correntes de ar verdadeiras das últimas 48 horas.
// 1 unidade = 100 km. A Terra é redonda aqui também; só a altura é exagerada, para o olho entender.
import * as THREE from 'three';
import { U, RUIDO, OLHAR, telaCheia, olharDe, atualizarOlhar, momentos, degrau, limitar, mistura } from './comum.js';
import { placa } from './palavras.js';

const R = 63.71, RAD = Math.PI / 180, EXAG = 15, MONTE = 9;
const OESTE = -84, LESTE = -31, NORTE = 13, SUL = -40;
export function lugar(lon, lat, km = 0, v = new THREE.Vector3()) { const a = lon * RAD, b = lat * RAD, r = R + (km * EXAG) / 100; return v.set(r * Math.cos(b) * Math.sin(a), r * Math.sin(b), r * Math.cos(b) * Math.cos(a)); }
const ESFERA = /* glsl */`const float R=63.71; vec3 rumo(vec2 ll){ vec2 a=ll*.0174532925; return vec3(cos(a.y)*sin(a.x),sin(a.y),cos(a.y)*cos(a.x)); } vec3 lugar(vec2 ll,float km){ return rumo(ll)*(R+km*${(EXAG / 100).toFixed(3)}); }`;
const LUZ = /* glsl */`uniform vec3 uSol; uniform float uFrio,uLonge; const float R0=63.71; vec3 arDoMapa(vec3 v){ float rc=length(cameraPosition), h=dot(v,cameraPosition/rc)+sqrt(max(0.,1.-63.71*63.71/(rc*rc))), c=max(0.,dot(v,uSol)); h*=1.+max(0.,rc-R0)*.16; vec3 q=mix(vec3(.185,.125,.040),vec3(.018,.044,.032),smoothstep(-.02,.11,h)); q=mix(q,vec3(.002,.011,.010),smoothstep(.06,.42,h)); q+=vec3(.9,.5,.14)*pow(c,5.)*.22; vec3 f=mix(vec3(.030,.058,.100),vec3(.002,.005,.012),smoothstep(-.02,.20,h)); return mix(q,f,uFrio); }
  vec3 bruma(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); return mix(c,arDoMapa(v/d),(1.-exp(-pow(d/uLonge,2.2)))*.96); }`;

const ROTEIRO = {
  rio: [[0, { lon: -50, lat: -3.5, d: 4.6, az: 282, inc: 17, f: 0 }], [0.45, { lon: -57, lat: -4.5, d: 7.5, az: 272, inc: 23, f: 1 }], [1, { lon: -64, lat: -7, d: 8.6, az: 262, inc: 27, f: 1 }]],
  andes: [[0, { lon: -67.5, lat: -9.5, d: 7.2, az: 250, inc: 21, f: 1 }], [0.34, { lon: -68.5, lat: -14, d: 6.2, az: 215, inc: 20, f: 1 }], [0.68, { lon: -63.5, lat: -18.5, d: 7.2, az: 165, inc: 24, f: 1 }], [1, null]],
};

export class Mapa {
  constructor({ leve }) {
    this.leve = leve; this.cena = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(46, 1, 0.05, 400);
    const v = (value) => ({ value }); this.luz = { uSol: v(new THREE.Vector3()), uFrio: v(0), uLonge: v(22) };
    this.uFundo = { ...U, ...olharDe(), ...this.luz };
    this.cena.add(telaCheia(`${RUIDO}${OLHAR}${LUZ} void main(){ vec3 d=olhar(); gl_FragColor=vec4(arDoMapa(d),1.); }`, this.uFundo, { fundo: true }));
    const tex = (n, cor) => new Promise((ok, erro) => new THREE.TextureLoader().load(`./texturas/${n}.webp`, (t) => { if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ok(t); }, undefined, erro));
    this.pronta = Promise.all([tex('solo', true), tex('relevo')]).then(([solo, relevo]) => this.terreno(solo, relevo));
    this.pRio = placa('rio', 2.5, { cor: [1.0, 0.72, 0.34] }); this.pAndes = placa('andes', 2.7, { cor: [0.95, 0.74, 0.56] }); this.cena.add(this.pRio, this.pAndes);
    this.cidadeAtual = { lon: -46.6, lat: -23.5 }; this.revela = 0;
    // alfinete da cidade
    this.marca = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uP: v(new THREE.Vector3()), uA: v(0), uTam: v(0.3), uFrio: this.luz.uFrio }, vertexShader: 'uniform vec3 uP; uniform float uTam; varying vec2 vP; void main(){ vP=position.xy; vec3 n=normalize(uP), x=normalize(cross(vec3(0.,1.,0.),n)), y=cross(n,x); gl_Position=projectionMatrix*viewMatrix*vec4(uP+(x*position.x+y*position.y)*uTam,1.); }',
      fragmentShader: 'uniform float uTempo,uA,uFrio; varying vec2 vP; void main(){ float r=length(vP), o=fract(uTempo*.35); float a=smoothstep(.12,.07,r)*1.6+smoothstep(.05,.0,abs(r-.2))*.9+smoothstep(.05,.0,abs(r-.2-o*.75))*(1.-o)*.8; gl_FragColor=vec4(mix(vec3(1.,.82,.45),vec3(.85,.94,1.),uFrio)*a*uA,1.); }' }));
    this.marca.frustumCulled = false; this.marca.renderOrder = 9; this.cena.add(this.marca);
  }

  terreno(solo, relevo) {
    const n = this.leve ? 300 : 620, g = new THREE.PlaneGeometry(1, 1, n, n), u = { ...U, ...this.luz, uSolo: { value: solo }, uRelevo: { value: relevo } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: /* glsl */`${ESFERA} uniform sampler2D uRelevo; varying vec2 vU; varying vec3 vP; varying float vH; void main(){ vU=vec2(uv.x,1.-uv.y); vec2 ll=vec2(mix(${OESTE}.,${LESTE}.,vU.x),mix(${NORTE}.,${SUL}.,vU.y)); float r=textureLod(uRelevo,vU,2.2).r*255.; vH=r<8.?0.:pow(max(r-10.,0.)/245.,2.)*6.4; vP=rumo(ll)*(R+vH*${(MONTE / 100).toFixed(3)}); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: /* glsl */`${RUIDO}${ESFERA}${LUZ} uniform sampler2D uSolo,uRelevo; varying vec2 vU; varying vec3 vP; varying float vH;
        void main(){ vec3 cima=normalize(vP), leste=normalize(cross(vec3(0.,1.,0.),cima)), norte=cross(cima,leste), v=normalize(cameraPosition-vP); vec4 t=texture2D(uRelevo,vU); float mar=smoothstep(.034,.018,t.r);
          vec2 s=(t.gb*255.-128.)/127.; s=sign(s)*s*s*.12*${MONTE.toFixed(1)}*.8; vec3 n=normalize(cima-leste*s.x-norte*s.y);
          vec3 c=texture2D(uSolo,vU).rgb; float cinza=dot(c,vec3(.3,.6,.1)); c=mix(vec3(cinza),c,1.05); c=mix(pow(c,vec3(1.18))*vec3(.44,.50,.36),mix(vec3(cinza),c,.45)*vec3(.34,.50,.76),uFrio);
          float l=max(dot(n,uSol),0.), neve=smoothstep(4.7,5.6,vH+n.y*.3)*.75; c=mix(c,vec3(.62),neve);
          vec3 sol=mix(vec3(2.7,1.70,.72),vec3(.80,1.02,1.40),uFrio), ceu=mix(vec3(.10,.17,.12),vec3(.10,.15,.22),uFrio); vec3 cor=c*(sol*l+ceu*(.65+.35*dot(n,cima)));
          if(mar>0.){ vec3 a=mix(vec3(.004,.030,.030),vec3(.006,.020,.036),uFrio); vec2 o=(texture(uRuido,vec3(vU*46.,uTempo*.02)).ag-.5)*.10; vec3 nm=normalize(cima+leste*o.x+norte*o.y), h=normalize(v+uSol); float fr=.02+.6*pow(1.-max(dot(cima,v),0.),5.); a=mix(a,arDoMapa(reflect(-v,nm)),fr)+sol*pow(max(dot(nm,h),0.),90.)*.55; cor=mix(cor,a,mar); }
          vec2 b=min(vU,1.-vU)*53.; float borda=smoothstep(0.,3.2,min(b.x,b.y)); cor=mix(mix(vec3(.004,.028,.028),vec3(.006,.018,.032),uFrio),cor,borda); gl_FragColor=vec4(bruma(cor,vP),1.); }` }));
    m.frustumCulled = false; this.cena.add(m);
    // o resto do oceano, até a curva da Terra
    const e = new THREE.Mesh(new THREE.SphereGeometry(R - 0.12, 128, 96), new THREE.ShaderMaterial({ uniforms: { ...U, ...this.luz }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `${LUZ} varying vec3 vP; void main(){ gl_FragColor=vec4(bruma(mix(vec3(.004,.028,.028),vec3(.006,.018,.032),uFrio),vP),1.); }` })); this.cena.add(e);
  }

  /** O rio: cada fita é uma corrente de ar calculada, com a altura e a umidade reais. */
  correntes({ dados, n, passos }) {
    const t = new THREE.DataTexture(dados, passos, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const u = this.uRio = { ...U, ...this.luz, uDados: { value: t }, uFluxo: { value: 1 }, uAlfa: { value: 1 }, uPx: { value: 0.001 } };
    const LER = /* glsl */`uniform highp sampler2D uDados; vec4 ler(int i,float s){ float x=clamp(s,0.,1.)*${passos - 1}.; int a=int(floor(x)), b=min(a+1,${passos - 1}); return mix(texelFetch(uDados,ivec2(a,i),0),texelFetch(uDados,ivec2(b,i),0),fract(x)); }
      vec3 corDoRio(float lat,float q,float f){ vec3 ouro=mix(vec3(1.,.40,.055),vec3(1.,.62,.17),q), prata=mix(vec3(.12,.36,.66),vec3(.42,.70,1.),q); return mix(ouro,prata,clamp(smoothstep(-13.,-24.,lat)*.8+f*.75,0.,1.)); }`;
    const fita = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let s = 0; s < passos; s++) { pos.push(s / (passos - 1), -1, 0, s / (passos - 1), 1, 0); if (s) { const k = s * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } }
    fita.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fita.setIndex(idx); fita.instanceCount = n;
    this.fitas = new THREE.Mesh(fita, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
      vertexShader: /* glsl */`${RUIDO}${ESFERA}${LER} uniform float uFluxo,uFrio,uLonge,uPx; varying vec2 vS; varying vec3 vC; varying float vA; void main(){ int i=gl_InstanceID; float s=position.x; vec4 a=ler(i,s), b=ler(i,min(1.,s+.035)), z=ler(i,max(0.,s-.035)); vec3 r=acaso3(float(i)+3.); float km=a.z*.001*mix(.25,1.,uFluxo)+r.x*.16;
        vec3 p=lugar(a.xy,km), q=lugar(b.xy,b.z*.001+r.x*.16)-lugar(z.xy,z.z*.001+r.x*.16), v=cameraPosition-p; float d=length(v); vec3 lado=normalize(cross(normalize(q+vec3(1e-5)),v/d)); float um=smoothstep(4.,15.,a.w), larg=max((.012+.050*r.y*r.y)*(.5+um),d*uPx); p+=lado*position.y*larg;
        float cab=fract(uTempo*(.030+.022*r.z)+r.x*7.), x=cab*1.5-.25-s, cometa=smoothstep(-.02,.03,x)*exp(-max(x,0.)*6.5); vA=(.035+cometa*.62)*um*smoothstep(0.,.10,s)*smoothstep(1.,.90,s)*uFluxo*exp(-pow(d/uLonge*.85,2.))*smoothstep(.35,1.3,d)*min(1.,(.012+.03*r.y)*(.5+um)/(d*uPx)+.25); vS=vec2(s,position.y); vC=corDoRio(a.y,um,uFrio)*(1.+cometa*1.2); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'uniform float uAlfa; varying vec2 vS; varying vec3 vC; varying float vA; void main(){ float x=clamp(1.-abs(vS.y),0.,1.); gl_FragColor=vec4(max(vC,0.)*(x*x*.55+pow(x,6.)*.5)*max(vA,0.)*uAlfa,1.); }' }));
    this.fitas.frustumCulled = false; this.fitas.renderOrder = 6;
    // névoa que dá corpo ao rio e, antes dele, sobe da mata
    const q = new THREE.InstancedBufferGeometry(); q.setIndex([0, 1, 2, 2, 1, 3]); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); q.instanceCount = this.leve ? 1300 : 3600;
    this.corpo = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
      vertexShader: /* glsl */`${RUIDO}${ESFERA}${LER} uniform float uFluxo,uFrio,uLonge; varying vec2 vP; varying vec3 vC,vR; varying float vA; void main(){ vec3 r=acaso3(float(gl_InstanceID)+17.), z=acaso3(float(gl_InstanceID)*1.9+5.); int i=int(r.x*${n}.); float s=fract(z.x+uTempo*(.012+.006*z.y)*uFluxo); vec4 a=ler(i,s); a.xy+=(z.yz-.5)*.7; float um=smoothstep(6.,16.,a.w);
        vec3 p=lugar(a.xy,a.z*.001*mix(.35,.95,uFluxo)+.35); vec4 q=viewMatrix*vec4(p,1.); float t=(.45+.75*r.y)*mix(.85,1.,uFluxo); q.xy+=position.xy*vec2(1.3,.62)*t; float d=-q.z; vP=position.xy; vR=r; vA=um*smoothstep(0.,.14,s)*smoothstep(1.,.86,s)*smoothstep(.6,2.4,d)*exp(-pow(d/uLonge*.95,2.))*mix(.26,.15,uFluxo); vC=mix(vec3(.50,.40,.20),corDoRio(a.y,.75,uFrio)*.55,uFluxo); gl_Position=projectionMatrix*q; vec4 z2=projectionMatrix*vec4(q.xy,min(q.z+t*1.4,-.2),1.); gl_Position.z=z2.z/z2.w*gl_Position.w; }`,
      fragmentShader: /* glsl */`${RUIDO} uniform float uAlfa; varying vec2 vP; varying vec3 vC,vR; varying float vA; void main(){ float r=length(vP); if(r>1.) discard; float n=texture(uRuido,vec3(vP*.30+vR.xy*9.,vR.z+uTempo*.015)).a*.7+texture(uRuido,vec3(vP*.7+vR.yz*5.,uTempo*.02)).r*.7; gl_FragColor=vec4(vC,pow(max(0.,1.-r*r),1.6)*smoothstep(.22,1.05,n)*vA*uAlfa); }` }));
    this.corpo.frustumCulled = false; this.corpo.renderOrder = 5; this.cena.add(this.corpo, this.fitas);
  }

  /** A cidade escolhida e os 60 caminhos do ar dela. */
  cidade(c, pontos, resumo) {
    this.cidadeAtual = c; this.marca.material.uniforms.uP.value.copy(lugar(c.lon, c.lat, 0.25)); const N = pontos.length / 363; this.pontos = pontos; this.meio = resumo.meio; this.horas = resumo.horasDoMeio;
    const d = new Float32Array(121 * N * 4); let o = 180, l = -180, s = 90, n = -90; for (let i = 0; i < N * 121; i++) { d.set([pontos[i * 3], pontos[i * 3 + 1], pontos[i * 3 + 2], 1], i * 4); if (i % 6 === 0) { const x = limitar(pontos[i * 3], -80, -20), y = limitar(pontos[i * 3 + 1], -42, 10); o = Math.min(o, x); l = Math.max(l, x); s = Math.min(s, y); n = Math.max(n, y); } }
    this.quadroDosCaminhos = { lon: (o + l) / 2, lat: (s + n) / 2, larg: Math.max(9, (l - o) * Math.cos(((s + n) / 2) * RAD)), alt: Math.max(9, n - s) };
    const t = new THREE.DataTexture(d, 121, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
    if (this.trilhas) { const u = this.trilhas.material.uniforms.uDados; u.value.dispose(); u.value = t; this.trilhas.geometry.instanceCount = N; return; }
    const g = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let k = 0; k <= 120; k++) { pos.push(k, -1, 0, k, 1, 0); if (k) { const a = k * 2; idx.push(a - 2, a - 1, a, a, a - 1, a + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = N;
    this.trilhas = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uDados: { value: t }, uAte: { value: 0 }, uAlfa: { value: 1 }, uPx: { value: 0.001 } },
      vertexShader: /* glsl */`${ESFERA} uniform highp sampler2D uDados; uniform float uAte,uPx; varying float vS,vA,vI; vec3 pt(int k){ vec4 a=texelFetch(uDados,ivec2(clamp(k,0,120),gl_InstanceID),0); return lugar(a.xy,44.331*(1.-pow(a.z/1013.25,.1903))*.5+.25); }
        void main(){ int k=int(position.x+.5); vec3 p=pt(k), q=pt(k+1)-pt(k-1), v=cameraPosition-p; float d=length(v); p+=normalize(cross(length(q)<1e-5?vec3(0.,1.,0.):normalize(q),v/d))*position.y*d*uPx*1.5; vS=position.y; vI=position.x; float igual=length(q)<1e-5?0.:1.; vA=igual*smoothstep(uAte,uAte-6.,position.x); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`uniform float uTempo,uAlfa; varying float vS,vA,vI; void main(){ float x=clamp(1.-abs(vS),0.,1.); vec3 c=mix(vec3(.62,.84,1.),vec3(1.,.70,.24),smoothstep(12.,96.,vI)); float pulso=pow(.5+.5*cos((vI/24.+uTempo*.32)*6.2832),14.); gl_FragColor=vec4(c*x*x*max(vA,0.)*uAlfa*(.13+pulso*.42),1.); }` }));
    this.trilhas.frustumCulled = false; this.trilhas.renderOrder = 8; this.cena.add(this.trilhas);
  }

  /** posição na tela (0 a 1) do ar da cidade `h` horas atrás, para os rótulos do mapa */
  naTela(h, i = this.meio, v = new THREE.Vector3()) {
    if (!this.pontos) return null; const k = (i * 121 + h) * 3, p = this.pontos; lugar(p[k], p[k + 1], 0.5, v); const longe = v.clone().sub(this.camera.position).dot(v) > 0; v.project(this.camera); return { x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, some: longe || v.z > 1 || h > this.horas };
  }

  apontar({ lon, lat, d, az, inc, x = 0, y = 0 }) {
    const c = this.camera, alvo = lugar(lon, lat, 0.4), cima = alvo.clone().normalize(), leste = new THREE.Vector3(0, 1, 0).cross(cima).normalize(), norte = cima.clone().cross(leste), a = az * RAD, i = inc * RAD;
    const frente = norte.multiplyScalar(Math.cos(a)).addScaledVector(leste, Math.sin(a)); c.position.copy(alvo).addScaledVector(frente, -d * Math.cos(i)).addScaledVector(cima, d * Math.sin(i)); c.up.copy(inc > 80 ? frente : cima); c.lookAt(alvo);
    if (x || y) c.setViewOffset(1000 * c.aspect, 1000, -x * 1000 * c.aspect, y * 1000, 1000 * c.aspect, 1000); else c.clearViewOffset();
  }
  tomada(id, p, o, t) {
    const c = this.camera, u = this.luz, alto = c.aspect < 0.8, cid = this.cidadeAtual; c.fov = alto ? 62 : 46; let k, frio = 0, longe = 24, alfa = 1, trilhas = 0, marca = 0;
    if (id === 'rio') { k = momentos(ROTEIRO.rio, p); }
    else if (id === 'andes') {
      ROTEIRO.andes[3][1] = { lon: cid.lon, lat: cid.lat, d: 4.6, az: 150, inc: 30, f: 1 }; k = momentos(ROTEIRO.andes, p); frio = degrau(0.35, 1, p) * 0.85; marca = degrau(0.72, 0.9, p);
    } else { // resposta e fim: o mapa visto de cima, com os 60 caminhos
      const q = this.quadroDosCaminhos ?? { lon: -52, lat: -15, larg: 26, alt: 26 }, abre = 2 * Math.tan((c.fov * RAD) / 2), util = alto ? 0.86 : 0.50; k = { lon: q.lon, lat: q.lat - (alto ? 0 : 1), d: Math.max((q.alt * 1.12) / abre / (alto ? 0.5 : 0.80), (q.larg * 1.12) / abre / c.aspect / util) * 1.11 + 2, az: Math.sin(t * 0.05) * 3, inc: 72, f: 1, x: alto ? 0 : 0.235, y: alto ? 0.235 : 0 };
      frio = 0.85; longe = 90; alfa = 0.16; trilhas = 1; marca = 1;
    }
    this.pRio.visible = id === 'rio'; this.pAndes.visible = id === 'andes' && p < 0.62; const e = alto ? 0.5 : 1; // de pé no horizonte, viradas para a câmera
    if (this.pRio.visible) this.erguer(this.pRio, -64.5, -3.4, 0.55 * e + 0.55 * degrau(0.1, 0.4, p) - 2.4 * (1 - degrau(0.04, 0.34, p)) - 2.6 * degrau(0.62, 0.86, p), e); if (this.pAndes.visible) this.erguer(this.pAndes, -75.5, -13.6, 1.15 * e - 2.2 * (1 - degrau(0, 0.18, p)) - 2.4 * degrau(0.40, 0.60, p), e);
    k.az += o.mouse.x * 2.5; k.inc += o.mouse.y * 1.5; if (id !== 'resposta') k.d *= alto ? 1.15 : 1; this.apontar(k); c.updateProjectionMatrix();
    // o Sol entra pelo leste e acende a face da montanha onde o rio bate
    const cima = lugar(k.lon, k.lat).normalize(), leste = new THREE.Vector3(0, 1, 0).cross(cima).normalize(); u.uSol.value.copy(leste).multiplyScalar(0.80).addScaledVector(cima, id === 'resposta' ? 0.62 : 0.40).addScaledVector(new THREE.Vector3(0, 1, 0), 0.22).normalize();
    u.uFrio.value = frio; u.uLonge.value = longe; const px = (2 * Math.tan((c.fov * RAD) / 2)) / o.altura;
    if (this.uRio) { this.uRio.uFluxo.value = limitar(k.f); this.uRio.uAlfa.value = alfa; this.uRio.uPx.value = px * 0.7; }
    if (this.trilhas) { this.trilhas.visible = trilhas > 0; const x = this.trilhas.material.uniforms; x.uAte.value = o.parado ? 130 : this.revela; x.uPx.value = px; }
    const m = this.marca.material.uniforms; m.uA.value = marca; m.uTam.value = c.position.distanceTo(m.uP.value) * 0.045;
    o.exposicao = mistura(1.12, 1.2, frio); o.tom.set(1, 1, 1); o.nevoa.set(mistura(0.36, 0.07, frio), mistura(0.32, 0.10, frio), mistura(0.15, 0.15, frio)); o.brilho = 0.42;
  }
  erguer(m, lon, lat, sobe, escala) { const c = this.camera, cima = lugar(lon, lat).normalize(); lugar(lon, lat, 0, m.position).addScaledVector(cima, sobe); m.up.copy(cima); m.lookAt(c.position); m.scale.setScalar(escala); }
  desenhar(r, destino) { atualizarOlhar(this.uFundo, this.camera); r.setRenderTarget(destino); r.render(this.cena, this.camera); }
}
