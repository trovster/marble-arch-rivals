import { WebGLRenderer, Scene, PerspectiveCamera, BoxGeometry, Mesh, MeshNormalMaterial } from 'three'

export class Game {
  constructor(canvas: HTMLCanvasElement) {
    const renderer = new WebGLRenderer({canvas, antialias:true})
    const scene = new Scene(), camera = new PerspectiveCamera(48,1,.01,50)
    renderer.setClearColor(0xa8201a)
    camera.position.set(.3,.4,.6)
    camera.lookAt(0,0,0)
    const track = new Mesh(new BoxGeometry(.4,.04,2),new MeshNormalMaterial())
    scene.add(track)
    const fit = () => {
      const w=canvas.clientWidth,h=canvas.clientHeight
      if (!w || !h) return
      renderer.setSize(w,h,false)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
    }
    new ResizeObserver(fit).observe(canvas)
    fit()
  }
}
