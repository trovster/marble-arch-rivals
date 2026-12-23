import { WebGLRenderer,Scene, Mesh, MeshLambertMaterial, DirectionalLight, HemisphereLight, SphereGeometry, Vector3, Quaternion, Color } from 'three'
import { Track, REAL } from '../sim/Track.ts'
import { TRACKS } from '../sim/Tracks.ts'
import { Race } from '../sim/Race.ts'
import { Cameras } from './Cameras.ts'
import { buildTrack } from './TrackView.ts'

export class Game {
  constructor(canvas: HTMLCanvasElement) {
    const options=new URLSearchParams(location.search)
    const renderer = new WebGLRenderer({canvas, antialias:true})
    const scene = new Scene(), cameras=new Cameras(), camera=cameras.camera
    renderer.setClearColor(0xa8201a)
    const light=new DirectionalLight(0xffedcb,2.5)
    light.position.set(-.8,1,-.5)
    const name=Object.keys(TRACKS).find(n=>n.toLowerCase().replaceAll(' ','-')===options.get('track'))??'Park Lane'
    const t=new Track(TRACKS[name])
    scene.add(buildTrack(t),new HemisphereLight(0xffffff,0xb7bed7,1.6),light)
    const field=Number(options.get('marbles'))||12
    const race=new Race(t,field,7)
    const balls=race.marbles.map((m,i)=>{
      const g=new SphereGeometry(REAL.r,20,14)
      const mat=new MeshLambertMaterial({color:new Color().setHSL(i/field,.9,.55)})
      g.addGroup(0,20*6*5,0); g.addGroup(20*6*5,20*6*2,1); g.addGroup(20*6*7,20*6*6,0)
      const ball=new Mesh(g,[mat,new MeshLambertMaterial({color:0xffedcb})])
      scene.add(ball)
      return {ball,m,prev:new Vector3()}
    })
    const fit = () => {
      const w=canvas.clientWidth,h=canvas.clientHeight
      if (!w || !h) return
      renderer.setPixelRatio(Math.min(devicePixelRatio,2))
      renderer.setSize(w,h,false)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
    }
    new ResizeObserver(fit).observe(canvas)
    fit()
    const axis=new Vector3(),spin=new Quaternion()
    let last=performance.now(),owed=0
    const draw=(now:number)=>{
      const dt=Math.min(.1,(now-last)*.001)
      last=now
      owed+=dt*REAL.hz
      while(owed>=1){
        for(const {m,prev} of balls)prev.set(m.x,m.y,m.z)
        race.step()
        for(const {ball,m} of balls){
          axis.set(m.wx,m.wy,m.wz)
          const angle=axis.length()/REAL.hz
          ball.quaternion.premultiply(spin.setFromAxisAngle(axis.normalize(),angle))
        }
        owed--
      }
      for(const {ball,m,prev} of balls){
        ball.position.lerpVectors(prev,m,owed)
        ball.visible=m.on
      }
      cameras.follow(t,race.standings[0].s,dt)
      renderer.render(scene,camera)
    }
    renderer.setAnimationLoop(draw)
  }
}
