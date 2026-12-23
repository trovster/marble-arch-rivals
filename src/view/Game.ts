import {Race} from '../sim/Race.ts'
import {Stage,tracks} from './Stage.ts'
import {slug} from '../marbles.ts'

export class Game{
  stage:Stage
  constructor(canvas:HTMLCanvasElement){
    const o=new URLSearchParams(location.search)
    const stage=this.stage=new Stage(canvas)
    if(o.has("atlas")){stage.atlas();return}
    stage.load(Math.max(0,tracks.map(slug).indexOf(o.get('track')??'')))
    const race=new Race(stage.track,Number(o.get('marbles'))||18,7)
    if(!o.has('at')){
      stage.title(0,o.has('icon'))
      stage.showcase(o.has('icon'))
      return
    }
    stage.begin(race.marbles.map(m=>m.id),race)
    while(!race.ended&&race.time<Number(o.get('at')))stage.advance(race)
    stage.cameras.view=o.has('wide')?2:0
    stage.play(race,0,0)
  }
}
