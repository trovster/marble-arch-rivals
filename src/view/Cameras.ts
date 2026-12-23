import { Box3, PerspectiveCamera,Vector3 } from 'three'
import type { Track } from '../sim/Track.ts'
import { point } from './TrackView.ts'

export const views=['Yours','Leader','Track'] as const
export class Cameras {
  camera=new PerspectiveCamera(54,1,.009,80)
  at=0
  focus=new Vector3()
  view=0
  private whole=new Box3()
  private ceilings:{s:number,x:number,y:number,z:number}[]=[]
  setup(t:Track){
    this.whole.makeEmpty()
    this.ceilings=[]
    for(let s=0;s<t.length;s+=.1){
      const [x,y,z]=point(t,s,0)
      this.whole.expandByPoint(new Vector3(x,y,z))
      this.ceilings.push({x,y,z,s})
    }
    this.whole.expandByScalar(.4)
    this.at=0
  }
  hero(icon=false){
    const c=this.camera
    c.clearViewOffset()
    c.fov=icon?26:38
    const portrait=c.aspect<.95
    this.focus.set(0,icon?.164:.108,-.84)
    if(icon)c.position.set(0,.205,-3.12)
    else c.position.set(-.47,.37,-(portrait?3.20:Math.max(2.105,1.30+1.05/c.aspect)))
    c.lookAt(this.focus)
    if(!icon)c.setViewOffset(c.aspect*1000,1000,portrait?0:-c.aspect*196,portrait?165:24,c.aspect*1000,1000)
    c.updateProjectionMatrix()
  }
  overview(){
    const c=this.camera, size=this.whole.getSize(new Vector3())
    c.clearViewOffset()
    this.whole.getCenter(this.focus)
    c.fov=30
    const turn=(size.x>size.z)!==(c.aspect>1)
    const back=new Vector3(turn?.92:.06,1,turn?.06:.92).normalize()
    const centre=this.focus.clone(),bounds=this.whole
    let distance=20
    c.updateProjectionMatrix()
    for(let j=0;j<6;j++){
      c.position.copy(centre).addScaledVector(back,distance); c.lookAt(centre);c.updateMatrixWorld()
      const seen=new Box3()
      for(let i=0;i<8;i++)
        seen.expandByPoint(new Vector3(i&1?bounds.max.x:bounds.min.x,i&2?bounds.max.y:bounds.min.y,i&4?bounds.max.z:bounds.min.z).project(c))
      const span=seen.getSize(new Vector3()),mid=seen.getCenter(new Vector3())
      const half=distance*Math.tan(Math.PI/12)
      centre.addScaledVector(new Vector3().setFromMatrixColumn(c.matrixWorld,0),mid.x*half*c.aspect)
      centre.addScaledVector(new Vector3().setFromMatrixColumn(c.matrixWorld,1),mid.y*half)
      distance*=Math.max(span.x/1.04,span.y/.84)*.5
    }
  }
  follow(t:Track,s:number,dt:number){
    const c=this.camera,narrow=Math.max(0,1-c.aspect)
    c.clearViewOffset();c.fov=54+10*narrow;c.updateProjectionMatrix()
    this.at=this.at?this.at+(s-this.at)*(1-Math.exp(-24*dt)):s
    const back=this.at-.365-.28*narrow,front=this.at+.105+.12*narrow
    this.focus.set(...point(t,front,0,.02))
    c.position.set(...point(t,Math.max(back,0),0,.265+.225*narrow))
    if(back<0)c.position.z-=back
    // The gate is behind the camera after launch. Pass through the middle arch.
    let ceiling=t.height(.62)+.32+Math.max(0,Math.abs(back-.62)-.15)*.64
    for(const p of this.ceilings){
      if(p.s>back-1 || p.y<c.position.y-.15)continue
      const distance=Math.abs(p.x-c.position.x)+Math.abs(p.z-c.position.z)
      ceiling=Math.min(ceiling,p.y-.10+Math.max(0,distance-.55)*.56)
    }
    c.position.y=Math.min(c.position.y,Math.max(this.focus.y+.13,ceiling))
    c.lookAt(this.focus)
  }
}
