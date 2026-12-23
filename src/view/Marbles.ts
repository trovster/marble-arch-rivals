import {
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import { marbles } from '../marbles.ts'
import { REAL } from '../sim/Track.ts'
import type { Ball } from '../sim/Physics.ts'

// The spherical boundary is in object space. The eye ray bends there, then crosses
// three thin, curved vanes suspended inside the glass. No second scene render.
const varyings = `
varying vec3 local, normalW, eye, viewLocal;
varying vec3 a,b,c;
varying float kind;
`
const vertexShader =
  varyings +
  `
attribute vec3 bodyColour, stripe, trim;
attribute float styleId;
void main(){
  vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
  local=position;
  normalW=mat3(instanceMatrix)*normal;
  eye=cameraPosition-world.xyz;
  viewLocal=eye*mat3(instanceMatrix);
  a=bodyColour;b=stripe;c=trim;kind=styleId;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`
const fragmentShader =
  varyings +
  `
float edge(float x,float w){return 1.-smoothstep(w-.012,w+.012,abs(x));}
float hash(vec3 p){return fract(sin(dot(p,vec3(34.,160.,43.)))*32354.13);}
void main(){
  vec3 p=normalize(local), n=normalize(normalW), v=normalize(eye);
  vec3 r=reflect(-v,n);
  float facing=max(0.,dot(n,v)), rim=pow(1.-facing,2.);
  float light=dot(n,normalize(vec3(-.65,.82,-.42)));
  float opacity=1.;
  vec3 col=a;
  float phi=atan(p.z,p.x);
  if(kind<.5){
    vec3 ray=refract(-normalize(viewLocal),p,.665);
    float travel=-2.*dot(p,ray);
    vec3 glass=mix(a*.42,a*1.17,.5+.5*sin(6.*facing+2.*n.y));
    col=glass;
    float cover=0.;
    for(int i=0;i<3;i++){
      float theta=float(i)*2.0944+.45;
      vec3 axis=vec3(cos(theta),0.,sin(theta));
      vec3 right=vec3(axis.z,0.,-axis.x);
      float denom=dot(ray,axis);
      float t=(.15-dot(p,axis))/(abs(denom)<.001?.001:denom);
      vec3 q=p+ray*clamp(t,0.,travel);
      float u=dot(q,right)-.26*sin(q.y*3.6);
      float fit=1.-smoothstep(.88,.94,length(q));
      float mask=edge(u,.315-.23*q.y*q.y)*fit;
      vec3 pigment=mix(i==1?c:b,i==1?b:c,edge(u+.17,.042));
      pigment*=.9+.25*cos(6.*u+q.y*1.4);
      col=mix(col,pigment,mask);
      cover=max(cover,mask);
    }
    col+=a*(.38*pow(1.-abs(facing-.37),9.));
    opacity=mix(.61,1.,max(cover,rim));
  }else if(kind<1.5){
    float s=sin(phi*3.+p.y*7.+2.*p.x);
    col=mix(a,b,smoothstep(-.06,.06,s));
    col=mix(col,c,edge(s-.51,.22));
  }else if(kind<2.5){
    vec3 q=p*2.55;
    col=mix(a,mix(b,c,step(.66,hash(floor(q)))),edge(length(fract(q)-.5),.358));
  }else if(kind<4.5){
    float wave=kind>3.5?.19*abs(fract(phi*1.27)*2.-1.):0.;
    float f=fract((p.y+wave)*2.15);
    col=mix(a,b,edge(f-.26,.215));
    col=mix(col,c,edge(f-.61,.073));
  }else if(kind<5.5){
    col=mix(a,mix(b,c,hash(floor(p*13.))),smoothstep(.52,.65,hash(floor(p*13.))));
  }
  col*=.8+.29*light+.14*n.y;
  col*=1.-.47*rim;
  col+=vec3(.85,.92,1.)*(.09+.18*rim)*smoothstep(.02,.32,r.y);
  col+=vec3(.75,.86,1.)*(.16*pow(max(0.,-r.y),5.)+.35*pow(1.-facing,5.));
  // Two soft boxes and a small hard catchlight reflected in the polish.
  vec3 key=normalize(vec3(-.48,.83,-.32));
  float glint=max(0.,dot(r,key));
  col+=vec3(1.,.97,.9)*(.4*pow(glint,12.)+.94*smoothstep(.956,.975,glint));
  col+=vec3(.86,.96,1.)*(.85*smoothstep(.99,.996,dot(r,normalize(vec3(.04,.86,-.52))))+
        .46*pow(max(0.,dot(r,normalize(vec3(.85,.34,.42)))),46.));
  col+=vec3(1.,.91,.69)*.4*edge(r.y+.58,.032)*smoothstep(-.65,.9,r.x);
  gl_FragColor=vec4(col,max(opacity,smoothstep(.89,1.,glint)));
}
`

export class Marbles {
  mesh: InstancedMesh<SphereGeometry, ShaderMaterial>
  private matrix = new Matrix4()
  private scale = new Vector3()
  private axis = new Vector3()
  private delta = new Quaternion()
  poses = Array.from({ length: 18 }, () => ({ prev: new Vector3(), pos: new Vector3(), spin: new Quaternion() }))
  constructor(detail = 24) {
    const g = new SphereGeometry(1, detail, Math.round(detail * 0.66))
    this.mesh = new InstancedMesh(g, new ShaderMaterial({ vertexShader, fragmentShader, transparent: true }), 18)
    this.mesh.castShadow = true
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.set([0])
  }
  set(ids: number[]) {
    const g = this.mesh.geometry
    this.mesh.count = ids.length
    for (const [index, name] of ['bodyColour', 'stripe', 'trim'].entries()) {
      const data = ids.flatMap((id) => new Color(String(marbles[id][index + 2])).convertLinearToSRGB().toArray())
      g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(data), 3))
    }
    g.setAttribute('styleId', new InstancedBufferAttribute(new Float32Array(ids.map((id) => marbles[id][1])), 1))
    this.poses.forEach((p) => p.spin.identity())
  }
  step(m: Ball) {
    const w = this.axis.set(m.wx, m.wy, m.wz),
      angle = w.length() / REAL.hz
    this.poses[m.id].spin.premultiply(this.delta.setFromAxisAngle(w.normalize(), angle))
  }
  place(id: number, radius = REAL.r) {
    const { pos, spin } = this.poses[id]
    this.mesh.setMatrixAt(id, this.matrix.compose(pos, spin, this.scale.setScalar(radius)))
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
