import { PerspectiveCamera,Vector3 } from 'three'
import type { Track } from '../sim/Track.ts'
import { point } from './TrackView.ts'

export class Cameras {
  camera=new PerspectiveCamera(54,1,.008,80)
  private at=0
  follow(t:Track,s:number,dt:number){
    const c=this.camera,narrow=Math.max(0,1-c.aspect)
    this.at = this.at ? this.at+(s-this.at)*(1-Math.exp(-22*dt)):s
    const back=this.at-.32-.19*narrow, front=this.at+.13+.12*narrow
    const target=new Vector3(...point(t,front,0,.02))
    c.position.set(...point(t,back,0,.245+.215*narrow))
    c.lookAt(target)
  }
}
