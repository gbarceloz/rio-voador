// A floresta por dentro: árvores do Blender repetidas aos milhares, e a água que sobe das folhas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, RUIDO, OLHAR, telaCheia, olharDe, atualizarOlhar, momentos, degrau } from './comum.js';
import { tufos, gotinhas } from './vapor.js';
import { placa } from './palavras.js';

const AR = /* glsl */`vec3 ceuMata(vec3 d,vec3 s){ float h=d.y, c=max(0.,dot(d,s)); vec3 a=mix(vec3(.150,.122,.040),vec3(.026,.068,.040),smoothstep(-.05,.20,h)); a=mix(a,vec3(.008,.036,.030),smoothstep(.12,.7,h)); a*=mix(.30,1.,smoothstep(-.8,.8,dot(normalize(d.xz+1e-4),normalize(s.xz)))); return a+vec3(1.05,.56,.15)*(pow(c,8.)*.26+pow(c,60.)*.9); }
  // névoa mais grossa perto do chão da copa, dourada contra o Sol
  vec3 nevoar(vec3 c,vec3 p,vec3 cam,vec3 s,float dens){ vec3 v=p-cam; float d=length(v); v/=d; float hm=(p.y+cam.y)*.5, k=1.-exp(-d*dens*mix(1.15,.42,smoothstep(18.,75.,hm))); vec3 n=ceuMata(vec3(v.x,max(v.y,-.02)*.6,v.z),s); n*=mix(vec3(.20,.34,.24),vec3(1.),smoothstep(5.,36.,hm)); return mix(c,n,k); }`;
const CAMINHO = [[0, { x: 0, y: 63, z: 86, i: -0.10, g: 0 }], [0.20, { x: 1, y: 45, z: 48, i: -0.30, g: 0.05 }], [0.40, { x: 0.5, y: 13, z: 16, i: -0.10, g: 0.02 }], [0.52, { x: 0, y: 3.4, z: 5, i: 0.02, g: 0 }], [0.66, { x: 0.2, y: 5.2, z: 1.5, i: 0.42, g: -0.06 }], [0.82, { x: 0, y: 30, z: -1, i: 0.44, g: -0.03 }], [1, { x: 0, y: 84, z: -6, i: -0.10, g: 0 }]];

export class Floresta {
  constructor({ leve }) {
    this.leve = leve; this.cena = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(56, 1, 0.12, 2400);
    const sol = this.sol = new THREE.Vector3(0.34, 0.33, -0.88).normalize(); this.uSol = { value: sol }; this.uDens = { value: 0.012 };
    this.uFundo = { ...U, ...olharDe(), uSol: this.uSol };
    this.cena.add(telaCheia(/* glsl */`${RUIDO}${OLHAR}${AR} uniform vec3 uSol; void main(){ vec3 d=olhar(); vec3 c=ceuMata(d,uSol); if(d.y>.01){ vec2 p=d.xz/(d.y+.12); float n=texture(uRuido,vec3(p*.10+uTempo*.002,.2)).r*1.3; c=mix(c,vec3(.15,.13,.060)+vec3(1.,.48,.12)*pow(max(0.,dot(d,uSol)),4.),smoothstep(.45,1.05,n)*smoothstep(.01,.2,d.y)*.7); } gl_FragColor=vec4(c,1.); }`, this.uFundo, { fundo: true }));
    this.palavra = placa('mata', 46, { cor: [0.95, 0.85, 0.40] }); this.cena.add(this.palavra); this.pronta = this.montar();
  }
  material({ cartao = false, brilho = 0, copa = false } = {}) {
    return new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { ...U, uSol: this.uSol, uDens: this.uDens, uDentro: this.uDentro ??= { value: 0 }, uTrans: { value: brilho } }, alphaToCoverage: cartao, defines: { ...(cartao && { CARTAO: 1 }), ...(copa && { COPA: 1 }) },
      vertexShader: /* glsl */`${RUIDO} varying vec3 vN,vP,vC; varying float vR; varying vec2 vU; void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 p=m*vec4(position,1.); float s=color.b, f=dot(m[3].xz,vec2(.13,.21)); p.xz+=vec2(sin(uTempo*.9+f+p.y*.15),cos(uTempo*.7+f*1.3))*s*.22; p.y+=sin(uTempo*2.3+p.x*1.7+p.z)*s*.035;
        vP=p.xyz; vN=normalize(mat3(m)*normal); vC=color.rgb; vR=acaso(m[3].xz*.731); vU=uv; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: /* glsl */`${RUIDO}${AR} uniform vec3 uSol; uniform float uDens,uTrans; varying vec3 vN,vP,vC; varying float vR; varying vec2 vU;
        // raminho com folíolos dos dois lados; de longe o recorte some e vira uma folha só
        float raminho(vec2 u){ float x=abs(u.x-.5)*2., y=u.y, w=y*6.5-x*1.5+(u.x>.5?.5:0.), cheia=sqrt(max(0.,sin(3.1416*clamp(y*.93+.04,0.,1.)))); float f=abs(fract(w)-.5), larg=.47*sqrt(max(0.,sin(3.1416*clamp(x/max(cheia,.05)*.92+.06,0.,1.)))); float a=max(smoothstep(0.,.10,larg-f)*step(x,cheia),smoothstep(.07,.03,x)*step(y,.96)); float longe=smoothstep(.25,.8,fwidth(w)); return mix(a,step(x,cheia*.8),longe); }
        void main(){ float alfa=1.;
        #ifdef CARTAO
          if(vC.g>.5){ alfa=raminho(vU); if(alfa<.35) discard; }
        #endif
 vec3 n=normalize(gl_FrontFacing?vN:-vN), v=normalize(cameraPosition-vP); float h0=1., ao=vC.r, folha=vC.g, l=dot(n,uSol), alto=smoothstep(2.,30.,vP.y);
          vec3 verde=mix(vec3(.010,.040,.013),vec3(.038,.075,.014),vR); verde=mix(verde,vec3(.12,.085,.018),step(.94,vR)*.8); float man=texture(uRuido,vP*.09).a; verde*=.7+man*.65;
        #ifdef COPA
          vec4 r0=texture(uRuido,vP*.16), r1=texture(uRuido,vP*.055+.3); n=normalize(n+(vec3(r0.b,r1.g,r0.g)-.48)*1.5); verde*=.25+1.7*r0.b*r1.g+.25*r0.g; ao*=.35+.9*r0.g; h0=.0;
        #endif
 vec3 pau=mix(vec3(.030,.024,.016),vec3(.080,.066,.045),texture(uRuido,vP*vec3(.35,.06,.35)).a);
          vec3 cor=mix(pau,verde,folha); float manchas=smoothstep(.44,.66,texture(uRuido,vec3(vP.xz-uSol.xz/uSol.y*vP.y,0.)*.052+uTempo*.0012).a); float sombra=mix(manchas*.55,1.,smoothstep(16.,34.,vP.y))*mix(.35,1.,ao);
          vec3 luz=vec3(3.1,2.15,.95)*sombra*(max(l,0.)*.85+.15*max(0.,l*.5+.5)); luz+=vec3(.30,.46,.33)*ao*(.25+.75*alto)*(.6+.4*n.y)*1.15;
          vec3 c=cor*luz; float tr=pow(max(0.,dot(-v,uSol)),4.)*max(0.,-l*.6+.4); c+=folha*vec3(.26,.27,.028)*tr*sombra*1.7; vec3 h=normalize(v+uSol); c+=vec3(1.,.8,.45)*pow(max(dot(n,h),0.),24.)*folha*sombra*.22*h0;
          c=nevoar(c,vP,cameraPosition,uSol,uDens); if(uTrans>0.){ float x=abs(vU.x-.5)*2., veia=smoothstep(.06,.0,abs(fract(vU.y*13.-x*2.3)-.5)*.5)*.35+smoothstep(.05,.015,x)*.8; c+=vec3(.30,.40,.045)*uTrans*(1.-veia*.65)*(.55+.45*man); }
          gl_FragColor=vec4(c,alfa); }` });
  }
  async montar() {
    const { scene } = await new GLTFLoader().loadAsync('./modelos/floresta.glb'), geo = {}; scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
    let s = 5; const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647, leve = this.leve, mat = this.material(), cartao = this.material({ cartao: true }), copa = this.material({ copa: true }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    // distância até o caminho da câmera, para nenhum tronco entrar na lente
    const trilha = Array.from({ length: 60 }, (_, i) => momentos(CAMINHO, 0.1 + i / 66)), folga = (x, z, y0, y1) => { let d = 99; for (const t of trilha) if (t.y > y0 && t.y < y1) d = Math.min(d, Math.hypot(t.x - x, t.z - z)); return d; };
    const por = (nome, lista) => { const m = new THREE.InstancedMesh(geo[nome], nome === 'folha' ? this.material({ brilho: 0.55 }) : ['gigante', 'alta', 'media', 'cipo'].includes(nome) ? cartao : nome.startsWith('copa') ? copa : mat, lista.length); lista.forEach(([x, y, z, k, inc = 0], i) => { e.set(inc * Math.sin(i), acaso() * 6.283, inc * Math.cos(i * 1.7)); M.compose(P.set(x, y, z), q.setFromEuler(e), S.setScalar(k)); m.setMatrixAt(i, M); }); m.frustumCulled = false; this.cena.add(m); return m; };
    const espalhar = (n, raio, sep, livre, y0, y1, ja = []) => { const l = []; for (let i = 0; i < n * 40 && l.length < n; i++) { const a = acaso() * 6.283, r = Math.sqrt(acaso()) * raio, x = Math.sin(a) * r, z = Math.cos(a) * r - 12; if (folga(x, z, y0, y1) < livre || [...ja, ...l].some((o) => Math.hypot(o[0] - x, o[1] - z) < sep)) continue; l.push([x, z]); } return l; };
    const gig = espalhar(leve ? 5 : 9, 78, 24, 17, 0, 99), alt = espalhar(leve ? 22 : 52, 80, 8.5, 6.5, 0, 34, gig), med = espalhar(leve ? 26 : 62, 58, 5.2, 4.6, 0, 20, [...gig, ...alt]);
    por('gigante', gig.map(([x, z]) => [x, 0, z, 0.9 + acaso() * 0.25])); por('alta', alt.map(([x, z]) => [x, 0, z, 0.82 + acaso() * 0.4])); por('media', med.map(([x, z]) => [x, 0, z, 0.75 + acaso() * 0.5]));
    por('palmeira', espalhar(leve ? 16 : 38, 42, 3.4, 3, 0, 13, med).map(([x, z]) => [x, 0, z, 0.6 + acaso() * 0.6]));
    por('samambaia', espalhar(leve ? 90 : 240, 26, 0.7, 1.5, 0, 6).map(([x, z]) => [x, 0.12, z, 0.6 + acaso() * 1.1])); por('moita', espalhar(leve ? 90 : 220, 48, 1.1, 1.9, 0, 6).map(([x, z]) => [x, -0.1, z, 0.6 + acaso() * 1.3]));
    por('cipo', espalhar(leve ? 12 : 30, 26, 2.2, 2, 0, 20).map(([x, z]) => [x, 1 + acaso() * 3, z, 0.7 + acaso() * 0.4]));
    // o tapete de copas até o horizonte
    for (const nome of ['copa1', 'copa2']) por(nome, Array.from({ length: leve ? 1100 : 2600 }, () => { const a = acaso() * 6.283, r = 62 + acaso() ** 1.7 * 900, k = 1 + acaso() * 0.8 + r * 0.0016; return [Math.sin(a) * r, 19 + acaso() * 8 + (acaso() > 0.94 ? 7 : 0), Math.cos(a) * r - 12, k, 0.12]; }));
    const base = new THREE.Mesh(new THREE.RingGeometry(66, 2300, 64), new THREE.ShaderMaterial({ uniforms: { uSol: this.uSol, uDens: this.uDens }, vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `${AR} uniform vec3 uSol; uniform float uDens; varying vec3 vP; void main(){ gl_FragColor=vec4(nevoar(vec3(.012,.034,.012),vP,cameraPosition,uSol,uDens),1.); }` }));
    base.rotation.x = -Math.PI / 2; base.position.y = 17; this.cena.add(base);
    const chao = new THREE.Mesh(new THREE.CircleGeometry(100, 48), new THREE.ShaderMaterial({ uniforms: { ...U, uSol: this.uSol, uDens: this.uDens }, vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `${RUIDO}${AR} uniform vec3 uSol; uniform float uDens; varying vec3 vP; void main(){ float n=texture(uRuido,vec3(vP.xz*.13,.1)).g, m=texture(uRuido,vec3(vP.xz*.6,.6)).b, z=smoothstep(.44,.66,texture(uRuido,vec3(vP.xz,0.)*.052+uTempo*.0012).a); vec3 c=mix(vec3(.030,.022,.011),vec3(.085,.056,.022),n*m*1.5)*(.35+z*2.6); gl_FragColor=vec4(nevoar(c,vP,cameraPosition,uSol,uDens),1.); }` }));
    chao.rotation.x = -Math.PI / 2; this.cena.add(chao);

    // parede de mata ao fundo, para o céu não aparecer por baixo das copas
    const fundo = new THREE.Mesh(new THREE.CylinderGeometry(84, 84, 26, 48, 1, true).translate(0, 11, -12), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, uSol: this.uSol, uDens: this.uDens }, vertexShader: 'varying vec3 vP; varying vec2 vU; void main(){ vP=position; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `${RUIDO}${AR} uniform vec3 uSol; uniform float uDens; varying vec3 vP; varying vec2 vU; void main(){ float t=texture(uRuido,vec3(vU.x*38.,vU.y*.15,.3)).b, f=texture(uRuido,vec3(vU.x*16.,vU.y*1.6,.7)).r; vec3 c=mix(vec3(.004,.012,.005),vec3(.020,.045,.014),f*vU.y*2.)*(.4+t); if(vP.y>18.+f*7.) discard; gl_FragColor=vec4(nevoar(c,vP,cameraPosition,uSol,uDens),1.); }` })); fundo.frustumCulled = false; this.cena.add(fundo);

    // raios de luz que atravessam a copa
    const nr = leve ? 12 : 26, gr = new THREE.PlaneGeometry(1, 1); gr.translate(0, 0.5, 0); this.raios = new THREE.InstancedMesh(gr, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uSol: this.uSol, uAlfa: { value: 0 } },
      vertexShader: 'uniform vec3 uSol; varying vec2 vU; varying float vI,vD; void main(){ vec3 b=instanceMatrix[3].xyz; vec3 lado=normalize(cross(uSol,b+uSol*14.-cameraPosition)); float l=instanceMatrix[0][0]; vec3 p=b+uSol*position.y*52.+lado*position.x*l*(1.-position.y*.4); vU=position.xy; vI=fract(b.x*3.71+b.z*1.37); vD=length(p-cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `${RUIDO} uniform float uAlfa; varying vec2 vU; varying float vI,vD; void main(){ float x=vU.x*2., n=texture(uRuido,vec3(vU.x*.5+vI*5.,vU.y*.25-uTempo*.006,vI+uTempo*.008)).a; float a=pow(1.-x*x,2.)*smoothstep(0.,.18,vU.y)*smoothstep(1.,.5,vU.y)*smoothstep(.3,.75,n)*(.45+.55*sin(uTempo*.3+vI*20.))*smoothstep(2.,9.,vD); gl_FragColor=vec4(vec3(1.,.72,.30)*a*uAlfa,1.); }` }), nr);
    for (let i = 0; i < nr; i++) { const a = acaso() * 6.283, r = 3 + acaso() * 30; M.makeScale(1.2 + acaso() * 3.6, 1, 1).setPosition(Math.sin(a) * r - 4, 0, -Math.abs(Math.cos(a) * r) + 4); this.raios.setMatrixAt(i, M); } this.raios.frustumCulled = false; this.raios.renderOrder = 4; this.cena.add(this.raios);

    this.nevoa = tufos(leve ? 130 : 330, { area: [90, 16, 90], sobe: 34, tamanho: [2.5, 7.5], base: 6 }); this.nevoa.material.uniforms.uCor.value.set(0.30, 0.25, 0.11);
    this.gotas = gotinhas(leve ? 4200 : 15000, { area: [34, 6, 34], sobe: 60, largura: 0.0048, comprimento: 0.17 }); this.gotas.material.uniforms.uCor.value.set(1.5, 1.25, 0.75); this.gotas.material.uniforms.uSol.value = this.sol; this.cena.add(this.nevoa, this.gotas);

    // a folha em primeiro plano, com gotas que se soltam para cima
    this.folhas = por('folha', [[0, 0, 0, 1]]); const fm = this.folhas; fm.geometry.computeBoundingBox(); this.folha = new THREE.Group(); this.cena.remove(fm); fm.setMatrixAt(0, new THREE.Matrix4()); this.folha.add(fm);
    const uv = fm.geometry.attributes.position, pg = [], lado = new THREE.Vector3(); for (let i = 0; i < 700 && pg.length < 46; i++) { const k = (acaso() * uv.count) | 0; lado.fromBufferAttribute(uv, k); if (pg.every((o) => o.distanceTo(lado) > 0.028)) pg.push(lado.clone()); }
    const gb = new THREE.InstancedBufferGeometry().copy(new THREE.SphereGeometry(1, 20, 14)); gb.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(pg.flatMap((o) => [o.x, o.y, o.z, acaso()])), 4)); gb.instanceCount = pg.length;
    const contas = new THREE.Mesh(gb, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, uSol: this.uSol }, vertexShader: /* glsl */`uniform float uTempo; attribute vec4 aO; varying vec3 vN,vP; varying float vA; void main(){ float v=fract(aO.w*7.3+uTempo*(.05+.07*aO.w)), solta=smoothstep(.62,1.,v), r=(.0045+.0085*aO.w)*smoothstep(0.,.4,v)*(1.-solta*.45); vec3 e=vec3(1.,mix(.62,1.25,smoothstep(.55,.7,v)),1.); vec4 p=modelMatrix*vec4(aO.xyz,1.); p.xyz+=position*r*e; p.y+=r*.35+solta*solta*1.1; vP=p.xyz; vN=normalize(position/e); vA=1.-smoothstep(.9,1.,v); gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `${AR} uniform vec3 uSol; varying vec3 vN,vP; varying float vA; void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vP); float f=pow(1.-max(dot(n,v),0.),3.); vec3 t=ceuMata(normalize(refract(-v,n,.75)*vec3(1.,-1.,1.)),uSol), r=ceuMata(reflect(-v,n),uSol); vec3 c=mix(t*.45+vec3(.03,.06,.02),r*1.1,f)+vec3(5.,3.8,2.)*pow(max(dot(reflect(-v,n),uSol),0.),180.); gl_FragColor=vec4(c,vA*(.42+.58*f)); }` })); contas.frustumCulled = false; contas.renderOrder = 3; this.folha.add(contas); this.cena.add(this.folha);
  }
  tomada(id, p, o, t) {
    const c = this.camera, m = momentos(CAMINHO, p), emBaixo = degrau(0.26, 0.45, p) * (1 - degrau(0.78, 0.95, p));
    c.position.set(m.x + Math.sin(t * 0.3) * 0.05, m.y, m.z); c.rotation.set(m.i + o.mouse.y * 0.04, m.g - o.mouse.x * 0.08, 0, 'YXZ'); c.fov = c.aspect < 0.8 ? 72 : 56; c.updateProjectionMatrix();
    const larga = c.aspect < 0.8 ? 0.5 : 1; this.palavra.scale.setScalar(larga); this.palavra.position.set(-18 * larga, 42 + 7 * degrau(0, 0.16, p) - (1 - larga) * 6, -52); this.palavra.visible = p < 0.34 || p > 0.86;
    this.uDens.value = 0.0058 + 0.0075 * emBaixo + 0.004 * degrau(0.9, 1, p);
    if (this.gotas) {
      const g = this.gotas.material.uniforms, s = degrau(0.42, 0.62, p); g.uAlfa.value = s * 0.9; g.uQuanto.value = 0.15 + 0.85 * degrau(0.45, 0.75, p); g.uVel.value.set(0, 2.2 + 5 * degrau(0.55, 0.85, p), 0); g.uCentro.value.copy(c.position).setZ(c.position.z - 9);
      const n = this.nevoa.material.uniforms; n.uAlfa.value = 0.12 + 0.16 * degrau(0.6, 0.95, p); n.uCentro.value.set(c.position.x, 0, c.position.z - 34); n.uVel.value.set(0.5, 1.6 + 2 * s, 0.3); this.raios.material.uniforms.uAlfa.value = 0.11 * emBaixo;
      const lado = c.aspect < 0.8 ? 0.02 : 0.30; this.folha.position.set(0.06 + lado, 3.22, 4.22); this.folha.rotation.set(0.34 + Math.sin(t * 0.8) * 0.03, 0.95, 0.16 + Math.sin(t * 0.6) * 0.025); this.folha.scale.setScalar(0.78); this.folha.visible = p > 0.36 && p < 0.7;
    }
    o.exposicao = 1.15; o.tom.set(1, 1, 0.95); o.nevoa.set(0.36, 0.34, 0.17); o.brilho = 0.42;
  }
  desenhar(r, destino) { atualizarOlhar(this.uFundo, this.camera); r.setRenderTarget(destino); r.render(this.cena, this.camera); }
}
