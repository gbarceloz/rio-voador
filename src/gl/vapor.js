// Vapor: tufos de névoa e gotinhas que sobem. Tudo na placa de vídeo: a posição é uma conta do tempo, sem guardar nada.
import * as THREE from 'three';
import { U, RUIDO } from './comum.js';

const quadro = () => { const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); return g; };

export function tufos(n, { area, sobe, tamanho, estica = 1.5, base = 0 }) {
  const g = quadro(); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uCentro: { value: new THREE.Vector3() }, uCor: { value: new THREE.Color() }, uAlfa: { value: 1 }, uVel: { value: new THREE.Vector3(0, 1, 0) }, uPerto: { value: 6 } },
    vertexShader: /* glsl */`${RUIDO} uniform vec3 uCentro,uVel; uniform float uPerto; varying vec2 vP; varying float vA; varying vec3 vR;
      const vec3 AREA=vec3(${area.map((v) => v.toFixed(2)).join()}); void main(){ vec3 r=acaso3(float(gl_InstanceID)+1.), s=acaso3(float(gl_InstanceID)*1.7+91.); float v=fract(s.x+uTempo*uVel.y*(.6+.8*s.y)/${sobe.toFixed(2)});
      vec3 p=vec3((r.x-.5)*AREA.x,${base.toFixed(2)}+r.y*AREA.y+v*${sobe.toFixed(2)},(r.z-.5)*AREA.z); p.xz+=uVel.xz*uTempo; p.xz=mod(p.xz-uCentro.xz+AREA.xz*.5,AREA.xz)-AREA.xz*.5+uCentro.xz; p.x+=sin(v*9.+s.z*20.)*.4;
      float t=mix(${tamanho[0].toFixed(2)},${tamanho[1].toFixed(2)},s.z)*(.5+v*.9); vec4 q=viewMatrix*vec4(p,1.); q.xy+=position.xy*vec2(1.,${estica.toFixed(2)})*t; float d=-q.z;
      vP=position.xy; vR=r; vec2 b=abs(p.xz-uCentro.xz)/(AREA.xz*.5); vA=smoothstep(0.,.18,v)*smoothstep(1.,.5,v)*smoothstep(uPerto*.35,uPerto*1.6,d)*smoothstep(1.,.7,max(b.x,b.y)); gl_Position=projectionMatrix*q; }`,
    fragmentShader: /* glsl */`${RUIDO} uniform vec3 uCor; uniform float uAlfa; varying vec2 vP; varying float vA; varying vec3 vR; void main(){ float r=length(vP); if(r>1.) discard; float n=texture(uRuido,vec3(vP*.22+vR.xy*7.,vR.z+uTempo*.012)).a*.6+texture(uRuido,vec3(vP*.55+vR.yz*5.,vR.x+uTempo*.02)).r*.75; float a=smoothstep(1.,.1,r)*smoothstep(.42,.85,n)*vA*uAlfa; gl_FragColor=vec4(uCor,a); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/** Gotinhas ou fios de água subindo: a chuva ao contrário. */
export function gotinhas(n, { area, sobe, largura, comprimento, base = 0 }) {
  const g = quadro(); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uCentro: { value: new THREE.Vector3() }, uCor: { value: new THREE.Color() }, uAlfa: { value: 1 }, uVel: { value: new THREE.Vector3(0, 1, 0) }, uQuanto: { value: 1 }, uSol: { value: new THREE.Vector3(0, 0, -1) } },
    vertexShader: /* glsl */`${RUIDO} uniform vec3 uCentro,uVel; uniform float uQuanto; varying vec2 vP; varying float vA; varying vec3 vD;
      const vec3 AREA=vec3(${area.map((v) => v.toFixed(2)).join()}); void main(){ vec3 r=acaso3(float(gl_InstanceID)+7.), s=acaso3(float(gl_InstanceID)*1.3+51.); float v=fract(s.x+uTempo*uVel.y*(.5+s.y)/${sobe.toFixed(2)}); v=v*v*.55+v*.45;
      vec3 p=vec3((r.x-.5)*AREA.x,${base.toFixed(2)}+r.y*AREA.y+v*${sobe.toFixed(2)},(r.z-.5)*AREA.z); p.xz+=uVel.xz*uTempo; p.xz=mod(p.xz-uCentro.xz+AREA.xz*.5,AREA.xz)-AREA.xz*.5+uCentro.xz; p.x+=sin(v*14.+s.z*20.)*.10; p.z+=cos(v*11.+s.z*30.)*.10;
      vec4 q=viewMatrix*vec4(p,1.); float d=-q.z; vec2 cima=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xy+vec2(1e-4,0.)); float l=max(${largura.toFixed(4)}*(.5+s.z),d*.0009), c=mix(l,${comprimento.toFixed(3)}*(.4+s.y),length((viewMatrix*vec4(0.,1.,0.,0.)).xy)); q.xy+=cima*position.y*c+vec2(cima.y,-cima.x)*position.x*l;
      vP=position.xy; vD=p-cameraPosition; vA=smoothstep(0.,.08,v)*smoothstep(1.,.6,v)*smoothstep(.4,1.8,d)*smoothstep(AREA.z*.5,AREA.z*.2,d)*step(s.z,uQuanto); gl_Position=projectionMatrix*q; }`,
    fragmentShader: /* glsl */`uniform vec3 uCor,uSol; uniform float uAlfa; varying vec2 vP; varying float vA; varying vec3 vD; void main(){ float a=max(0.,1.-vP.x*vP.x)*smoothstep(1.,-.2,abs(vP.y))*vA*uAlfa; float s=max(0.,dot(normalize(vD),uSol)); gl_FragColor=vec4(uCor*a*(.35+pow(s,5.)*2.2),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}
