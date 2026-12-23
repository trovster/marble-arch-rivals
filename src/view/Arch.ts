import { DoubleSide, Mesh, MeshLambertMaterial } from 'three'
import { Mesher,ring,type Point } from './Mesher.ts'

const cream='#fff0cf', stone='#e9d6b3', ivory='#fffbeb', sand='#d3ba99', shadow='#ad9274', gold='#ffb02e'
export const masonry=(batch:Mesher)=>{
 const mesh=new Mesh(batch.geometry(),new MeshLambertMaterial({vertexColors:true,side:DoubleSide}))
 mesh.castShadow=mesh.receiveShadow=true
 return mesh
}

// Local origin is the centre of the roadway. The central opening clears both rails.
export function arch(){
 const m=new Mesher()
 const ledge=(x:number,y:number,w:number,h:number,d:number,col:string)=>m.box(x,y,0,w,h,d,col)
 function opening(x:number,r:number,spring:number,border:number){
   const n=r>.1?20:12
   const p=(i:number,rad:number,z:number):Point=>[x+rad*Math.cos(i*Math.PI/n),spring+rad*Math.sin(i*Math.PI/n),z]
   for(let i=0;i<n;i++){
     const a=p(i,r,-.082), b=p(i+1,r,-.082)
     m.quad(a,b,p(i+1,r,.082),p(i,r,.082), i%2?sand:stone)
     for(const side of [-1,1]){
       const z=.082*side, a=p(i,r,z),b=p(i+1,r,z)
       m.quad(a,b,[b[0],.41,z],[a[0],.41,z],stone)
       const depth=(.096+(i===n/2||i===n/2-1?.006:0))*side
       m.quad(p(i,r,depth),p(i+1,r,depth),p(i+1,r+border,depth),p(i,r+border,depth),i%2?ivory:cream)
       m.quad(a,b,p(i+1,r,depth),p(i,r,depth),sand)
       m.quad(p(i,r+border,z),p(i+1,r+border,z),p(i+1,r+border,depth),p(i,r+border,depth),sand)
     }
   }
   ledge(x,spring+r-.016,border*.85,border+.023,.211,cream)
 }
 opening(0,.225,.137,.037)
 for(const side of [-1,1]){
   opening(side*.401,.083,.126,.021)
   ledge(side*.2715,-.046,.093,.456,.164,stone)
   ledge(side*.522,-.046,.076,.456,.164,stone)
   ledge(side*.392,.218,.292,.17,.169,cream)
   for(const [x,w] of [[.2715,.093],[.522,.076]]){
     for(let i=0;i<8;i++)ledge(x*side,i*.049,w+.001,.047,.172,cream)
     ledge(x*side,-.044,w+.034,.067,.234,sand)
     ledge(x*side,.018,w+.026,.016,.225,ivory)
     ledge(x*side,.124,w+.012,.012,.186,ivory)
     for(const z of [-.112,.112]){
       const cyl=(y:number,r:number,h:number,colour:string,top=r)=>{
         const lo=ring(side*x,y,z,r,12),hi=ring(side*x,y+h,z,top,12)
         m.band(lo,hi,()=>colour)
         m.cap(hi,colour)
       }
       m.box(side*x,.028,z,.072,.032,.072,stone)
       cyl(.06,.039,.012,ivory);cyl(.072,.033,.008,sand)
       cyl(.08,.03,.274,ivory,.024)
       cyl(.35,.027,.013,sand,.036);cyl(.363,.037,.011,ivory)
       m.box(side*x,.374,z,.077,.017,.077,cream)
       m.box(side*x,.392,z,.081,.045,.08,stone)
     }
   }
   // Recessed relief panels and bronze wreaths.
   ledge(.401*side,.276,.143,.091,.176,sand)
   ledge(.401*side,.283,.13,.077,.181,cream)
   for(const z of [-.097,.097]){
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6
      m.box(.401*side+.028*Math.cos(a),.314+.026*Math.sin(a),z,.014,.014,.016,j%2?gold:'#d88021',a)
    }
   }
 }
 ledge(0,.387,1.142,.016,.257,sand)
 ledge(0,.403,1.157,.014,.283,ivory)
 ledge(0,.417,1.126,.029,.24,stone)
 for(let i=-21;i<=21;i++)ledge(i*.026,.44,.015,.015,.268,cream)
 ledge(0,.453,1.17,.016,.297,ivory)
 ledge(0,.469,1.138,.012,.255,shadow)
 ledge(0,.481,1.102,.056,.218,stone)
 for(let i=-5;i<=5;i++){
    ledge(i*.1,.483,.097,.052,.224,cream)
    ledge(i*.1,.491,.08,.036,.227,stone)
 }
 ledge(0,.537,1.14,.012,.26,ivory)
 ledge(0,.549,1.115,.012,.245,cream)
 const mesh=masonry(m)
 mesh.position.set(0,-.094,-.62)
 return mesh
}

export function startGate(){
 const m=new Mesher()
 m.box(0,0,0,.398,.034,.007,'#192438')
 for(let i=0;i<12;i++){
   const x=i*.033-.1815
   m.box(x,.005,0,.0325,.024,.008,i%2?'#ffbd18':'#ec3323')
 }
 m.box(0,.034,0,.399,.004,.01,cream)
 const mesh=masonry(m)
 mesh.position.set(0,-.111,-.73)
 return mesh
}
