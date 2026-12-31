// O Atlântico de manhã: o Sol esquenta a água, o vapor sobe e o vento leva embora.
import * as THREE from 'three';
import { U, RUIDO, OLHAR, telaCheia, olharDe, atualizarOlhar, momentos, degrau } from './comum.js';
import { tufos, gotinhas } from './vapor.js';
import { placa } from './palavras.js';

const CEU = /* glsl */`vec3 ceuMar(vec3 d,vec3 s){ float h=max(d.y,0.), c=max(0.,dot(d,s)); vec3 a=mix(vec3(.50,.27,.068),vec3(.060,.125,.075),smoothstep(0.,.17,h)); a=mix(a,vec3(.005,.030,.028),smoothstep(.08,.55,h)); a*=mix(.40,1.,smoothstep(-.6,.9,dot(normalize(d.xz+1e-4),normalize(s.xz)))); return a+vec3(1.1,.52,.12)*(pow(c,10.)*.26+pow(c,120.)*.9); }`;
const ONDAS = [[0.10, 1, 62, 0.52], [-0.35, 1, 37, 0.34], [0.5, 1, 23, 0.21], [-0.7, 1, 13.5, 0.12], [0.95, 1, 8.2, 0.075], [0.2, 1, 5.1, 0.045]];

export class Oceano {
  constructor({ leve }) {
    this.cena = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(52, 1, 0.2, 9000);
    const sol = this.sol = new THREE.Vector3(0.12, 0.085, -1).normalize(), uSol = { value: sol };
    this.uFundo = { ...U, ...olharDe(), uSol };
    this.cena.add(telaCheia(/* glsl */`${RUIDO}${OLHAR}${CEU} uniform vec3 uSol; void main(){ vec3 d=olhar(); vec3 c=ceuMar(d,uSol);
      if(d.y>.004){ vec2 p=d.xz/(d.y+.05); float n=texture(uRuido,vec3(p*vec2(.055,.16)+uTempo*.0015,.3)).r*1.2+texture(uRuido,vec3(p*vec2(.2,.5),.8)).g*.35; float k=smoothstep(.62,1.15,n)*smoothstep(.004,.09,d.y); float s=max(0.,dot(d,uSol)); c=mix(c,vec3(.12,.11,.055)+vec3(1.2,.60,.17)*pow(s,6.),k*.75); }
      c+=vec3(3.4,2.2,.9)*smoothstep(.99945,.9997,dot(d,uSol)); gl_FragColor=vec4(c,1.); }`, this.uFundo, { fundo: true }));

    const aneis = leve ? 190 : 330, seg = leve ? 120 : 230, pos = new Float32Array(aneis * (seg + 1) * 3), idx = [];
    for (let i = 0; i < aneis; i++) for (let j = 0; j <= seg; j++) { const r = 1.2 * Math.exp((i / (aneis - 1)) * Math.log(5200)), a = (j / seg - 0.5) * 2.5; pos.set([Math.sin(a) * r, 0, -Math.cos(a) * r], (i * (seg + 1) + j) * 3); if (i && j) { const k = i * (seg + 1) + j; idx.push(k, k - seg - 1, k - 1, k - 1, k - seg - 1, k - seg - 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const ondas = ONDAS.map(([x, z, L, A]) => { const n = Math.hypot(x, z), k = (2 * Math.PI) / L; return `onda(p,n,q,vec2(${(x / n).toFixed(4)},${(z / n).toFixed(4)}),${k.toFixed(4)},${A.toFixed(3)},${Math.sqrt(9.81 * k).toFixed(4)},d);`; }).join('\n');
    this.mar = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uSol, uCentro: { value: new THREE.Vector2() } }, side: THREE.DoubleSide,
      vertexShader: /* glsl */`${RUIDO} uniform vec2 uCentro; varying vec3 vP,vN; varying float vA;
        void onda(inout vec3 p,inout vec3 n,vec2 q,vec2 dir,float k,float A,float w,float d){ A*=smoothstep(200./k*.6,0.,d*.16)*1.; float f=dot(dir,q)*k-uTempo*w*.8, s=sin(f), c=cos(f); p.xz+=dir*c*A*.75; p.y+=s*A; n.xz-=dir*k*A*c; n.y-=k*A*s*.5; }
        void main(){ vec2 q=position.xz+uCentro; vec3 p=vec3(q.x,0.,q.y), n=vec3(0.,1.,0.); float d=length(position.xz); ${ondas} vP=p; vN=n; vA=p.y; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`${RUIDO}${CEU} uniform vec3 uSol; varying vec3 vP,vN; varying float vA;
        vec2 miudo(vec2 p,float e){ vec3 q=vec3(p*e+uTempo*.03,uTempo*.045); float h=.012; float a=texture(uRuido,q).a; return vec2(texture(uRuido,q+vec3(h,0.,0.)).a-a,texture(uRuido,q+vec3(0.,h,0.)).a-a)/h; }
        void main(){ vec3 v=cameraPosition-vP; float d=length(v); v/=d; vec3 n=normalize(vN); float f=exp(-d*.0035);
          vec2 r=miudo(vP.xz,.021)*.075+miudo(vP.zx+7.,.083)*.055*exp(-d*.012)+miudo(vP.xz+3.,.27)*.028*exp(-d*.04); n=normalize(vec3(n.x+r.x,n.y,n.z+r.y)); n=normalize(mix(vec3(0.,1.,0.),n,.25+.75*f));
          float ndv=max(dot(n,v),.02), fr=.02+.98*pow(1.-ndv,5.); fr=mix(fr,min(fr,.55),1.-f); vec3 R=reflect(-v,n); R.y=abs(R.y)*.92+.03; vec3 ceu=ceuMar(normalize(R),uSol);
          vec3 fundo=vec3(.002,.017,.015)+vec3(.030,.085,.034)*smoothstep(-.2,1.2,vA)*pow(max(0.,dot(-v,uSol)),3.)*1.8;
          vec3 h=normalize(v+uSol); float asp=mix(.0035,.02,1.-f), nh=max(dot(n,h),0.), D=asp/(3.14*pow(nh*nh*(asp-1.)+1.,2.)); vec3 c=mix(fundo,ceu,fr)+vec3(1.5,.78,.24)*min(D*.09,9.)*(.3+.7*fr);
          float cr=smoothstep(.62,1.35,vA+texture(uRuido,vec3(vP.xz*.12,uTempo*.02)).g*.55)*exp(-d*.02); c+=vec3(.34,.27,.13)*cr*smoothstep(.55,.8,texture(uRuido,vec3(vP.xz*.5,.3)).b)*.5;
          vec3 b=ceuMar(normalize(vec3(-v.x,.015,-v.z)),uSol); c=mix(b,c,exp(-d*.00085)); gl_FragColor=vec4(c,1.); }` }));
    this.mar.frustumCulled = false; this.cena.add(this.mar);
    this.nevoa = tufos(leve ? 170 : 420, { area: [150, 1.5, 190], sobe: 24, tamanho: [3, 9], estica: 1.25, base: -0.5 }); this.gotas = gotinhas(leve ? 1800 : 5200, { area: [80, 1, 80], sobe: 26, largura: 0.012, comprimento: 0.09, base: -0.3 });
    this.gotas.material.uniforms.uSol.value = sol; this.nevoa.material.uniforms.uCor.value.set(0.62, 0.37, 0.12); this.gotas.material.uniforms.uCor.value.set(1.8, 1.25, 0.6);
    this.palavra = placa('mar', 30, { cor: [1.0, 0.8, 0.45] }); this.cena.add(this.palavra, this.nevoa, this.gotas);
  }
  tomada(id, p, o, t) {
    const c = this.camera, m = momentos([[0, { y: 2.6, z: 0, i: 0.05 }], [0.45, { y: 5.5, z: -26, i: 0.03 }], [1, { y: 17, z: -70, i: 0.12 }]], p), s = degrau(0.02, 0.5, p), v = degrau(0.45, 1, p);
    c.position.set(Math.sin(t * 0.21) * 0.25, m.y + Math.sin(t * 0.5) * 0.18, m.z); c.rotation.set(m.i + o.mouse.y * 0.02, -0.1 - o.mouse.x * 0.04 + p * 0.12, Math.sin(t * 0.33) * 0.006, 'YXZ'); c.fov = c.aspect < 0.8 ? 66 : 52; c.updateProjectionMatrix();
    // a palavra nasce de dentro d'água e volta a afundar
    const larga = c.aspect < 0.8 ? 0.42 : 1; this.palavra.scale.setScalar(larga); this.palavra.position.set(-13 * larga + (c.aspect < 0.8 ? 4 : 0), (-19 + 33 * degrau(0.0, 0.30, p) - 34 * degrau(0.52, 0.86, p)) * larga + Math.sin(t * 0.8) * 0.7, m.z - 74); this.palavra.rotation.set(0, 0.10, Math.sin(t * 0.6) * 0.014);
    this.mar.material.uniforms.uCentro.value.set(c.position.x, c.position.z);
    for (const x of [this.nevoa, this.gotas]) { const u = x.material.uniforms; u.uCentro.value.copy(c.position).setZ(c.position.z - (x === this.nevoa ? 78 : 30)); u.uVel.value.set(0.4 + v * 0.8, 1.1 + s * 1.2, 1.2 + v * 2.2); }
    this.nevoa.material.uniforms.uAlfa.value = 0.05 + 0.34 * s; this.gotas.material.uniforms.uAlfa.value = s * 0.9;
    o.exposicao = 1.05; o.tom.set(1, 1, 0.97); o.nevoa.set(0.40, 0.33, 0.15); o.brilho = 0.45;
  }
  desenhar(r, destino) { atualizarOlhar(this.uFundo, this.camera); r.setRenderTarget(destino); r.render(this.cena, this.camera); }
}
