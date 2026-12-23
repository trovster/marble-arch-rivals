import { DoubleSide, Group, Mesh, MeshPhongMaterial,MeshLambertMaterial } from 'three'
import type { Track } from '../sim/Track.ts'
import { Mesher, ring, type Point } from './Mesher.ts'
import { arch,masonry,startGate } from './Arch.ts'
import { stencils,tarmac } from './Paint.ts'

export const palettes=[
 ['#69b6d8','#ffc539'], ['#87c8b0','#24bfd3'],['#9b8aca','#f787b0'],['#ed9b6d','#ffd12b'],['#5372a9','#ff6339']
]
export function point(t:Track,s:number,d:number,h=0):Point{
 const c=t.line(s)
 return [c.x+c.nx*d,t.height(s,d)+h,c.z+c.nz*d]
}

export function buildTrack(t:Track,clip:string){
 const root=new Group(), rails=new Mesher(), glass=new Mesher(), details=new Mesher(), rubber=new Mesher()
 const navy='#20293e',cream='#fff4d6',red='#fa392e'
 for(let i=0;i<t.length*100;i+=5){
    const s=i/100,end=Math.min(t.length,(i+5)/100)
    const p=(d:number,h=0)=>point(t,s,d,h), q=(d:number,h=0)=>point(t,end,d,h)
    const band=(m:Mesher,d:number,h:number,x:number,y:number,c:string)=>m.quad(p(d,h),p(x,y),q(x,y),q(d,h),c)
    const high=t.P.wall,top=t.wallHeight(s)
    band(rails,-.204,-.027,.204,-.027,navy)
    const bend=Math.abs(t.line(s).k)>.01
    for(const side of [-1,1]){
      const a=.2*side, b=.217*side
      const stripe=bend?(Math.floor(i/15)%2?cream:red):'#c7cfdd'
      band(rails,a,-.004,a,high,'#313b52')
      band(rails,b,-.027,b,high,'#2a3346')
      band(rails,a,high,b,high,stripe)
      band(details,a-side*.0004,high*.51,a-side*.0004,high*.83,stripe)
      band(glass,a,high,a,top,'#c3faff')
      if(i%40===0){
        band(details,a-side*.001,0,a-side*.001,high+.003,clip)
        band(details,a-side*.001,high+.003,b+side*.002,high+.003,clip)
        band(details,b+side*.002,-.029,b+side*.002,high+.003,clip)
        band(details,a-side*.002,.017,a-side*.002,.023,navy)
        band(details,.155*side,-.03,a,-.03,'#657389')
      }
    }
    if(i%40===0)band(details,-.19,-.03,.19,-.03,'#475064')
 }
 for(const b of t.bumpers){
   const y=t.height(b.s,b.d)
   const circle=(h:number,scale=1)=>ring(b.x,y+h,b.z,b.r*scale,12)
   let prev=circle(-.02)
   for(const [h,col,scale] of [[.02,navy,1],[.034,cream,1],[.056,navy,1],[.071,cream,1],[.086,navy,1],[.11,'#ff9f10',1],[.118,'#ffd53d',.86]] as const){
      const next=circle(h,scale)
      rubber.band(prev,next,()=>col)
      prev=next
   }
   rubber.cap(prev,'#ffde48')
   rubber.cap(circle(.1182,.41),'#f7a21b')
 }
 const finish=t.length-1
 for(let i=0;i<16;i++)for(let j=0;j<3;j++){
    const at=(x:number,y:number)=>point(t,finish+y*.025,-.2+x*.025,.001)
    details.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),(i+j)%2?cream:'#171827')
 }
 const gate=startGate()
 const accents=new Mesh(details.geometry(),new MeshLambertMaterial({vertexColors:true,side:DoubleSide}))
 accents.receiveShadow=true
 const screens=new Mesh(glass.geometry(),new MeshPhongMaterial({side:DoubleSide,color:0x9de7ff,opacity:.105,transparent:true,depthWrite:false,shininess:60}))
 screens.renderOrder=2
 root.add(arch(),gate,tarmac(t),stencils(t),masonry(rails),accents,masonry(rubber),screens)
 return {root,gate,posts:root.children[6],paint:root.children[3],screens}
}
