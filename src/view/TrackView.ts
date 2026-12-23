import { DoubleSide, Group, Mesh, MeshLambertMaterial } from 'three'
import { type Track,stations } from '../sim/Track.ts'
import { Mesher, ring, type Point } from './Mesher.ts'

export function point(t:Track,s:number,d:number,h=0):Point{
  const c=t.line(s)
  return [c.x+c.nx*d,t.height(s,d)+h,c.z+c.nz*d]
}

export function buildTrack(t:Track){
  const root=new Group(), road=new Mesher()
  const at=stations(t)
  for(let i=1;i<at.length;i++){
    const p=(d:number,h=0)=>point(t,at[i-1],d,h), q=(d:number,h=0)=>point(t,at[i],d,h)
    road.quad(p(-.2),p(.2),q(.2),q(-.2),'#48526a')
    for(const d of [-.2,.2])road.quad(p(d),q(d),q(d,.045),p(d,.045),'#e3e0cb')
  }
  for(const b of t.bumpers){
    const top=ring(b.x,t.height(b.s)+.09,b.z,b.r,16)
    road.band(ring(b.x,t.height(b.s)-.015,b.z,b.r,16),top,()=>'#292939')
    road.cap(top,'#f5ae21')
  }
  root.add(new Mesh(road.geometry(),new MeshLambertMaterial({vertexColors:true,side:DoubleSide})))
  return root
}
