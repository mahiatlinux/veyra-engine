import { film, type Actor } from '../../engine/index.ts'
import { curve, ease, envelope } from '../../engine/motion/signals.ts'
import { enter, bend, followPath } from '../../engine/letters.ts'
import { pointer } from '../../engine/pointer.ts'
import beats from './beats.json' with { type: 'json' }

const ink = '#0a1037'
const jet = '#0d0d0d'
const blue = '#2533ed'
const sky = '#a9d5ff'
const paper = '#f4f5f8'
const white = '#ffffff'
const lemon = '#e8ff4d'
const coral = '#ff5245'
const lilac = '#c7b5ff'
const received = '#e9e9ec'
const sent = '#d0e4fc'
const tint = '#c4e0fc'
const subtle = '#6f7177'
const apps = ['gmail', 'google-calendar', 'google-drive', 'google-tasks']

const threads = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 q = turn(angle) * ((uv-.5)*3.);
  if(mod(phase,7.)>4.35) return vec4(mix(c.rgb,uFill2.rgb,.06*(1.+sin(t*5.+q.y*4.))),1.);
  float u = t*1.55+phase;
  float d = q.y+.21*sin(q.x*2.9+u) + .16*sin(q.x*5.3-u*.51);
  float lane = abs(d-.74-.29*cos(phase)) * (7.+2.*cos(phase));
  float wire = fract(lane);
  float lip = smoothstep(.0,.07,wire)*(1.-smoothstep(.1,.95,wire));
  float beam = .5+.5*cos(u*3.1+q.x*4.+lane*1.1);
  float thread = smoothstep(.0,.009,lane)*(1.-smoothstep(4.,4.03,lane));
  float roll = mix(.08,.84,lip*beam)*thread;
  float gloss = exp(-16.*wire)*thread*.5;
  vec3 dye = mix(c.rgb,uFill2.rgb,roll)+vec3(gloss*beam);
  return vec4(dye,1.);
}`

const cuts=[3.53,8.817,15.877,19.412,29.997,35.294,42.353,49.412,52.941]

export default film({
  title:'Keep going', duration:60, fps:60, seed:'sol-cable', ground:blue,
  character:{arrive:.29,bounce:.08,front:.45,irregular:.1,mass:.28,phase:.35,ambient:0},
  fonts:{ui:'./assets/Inter.ttf',loud:'googlesansflex',aside:'newsreader-italic'},
  images:Object.fromEntries(apps.map(id=>[id,'assets/'+id+'.png'])),
  grid:'grid.json', mode:'montage', density:7, beats, cuts
}, w=>{
  w.camera.set({shutter:.38,shutterBoost:.7,grain:.024,fov:21},0)
  const Z=w.pick(1.43,.84,.84)
  const Y=w.pick(1,1.58,1.12)
  const [width,height]=w.frame
  function zoom(...knots:Parameters<typeof curve>){
    const size=curve(...knots)
    return (t:number)=>size(t)-1
  }
  const cue=(t:number,sound:string,gain=-8,rate=1)=>w.cue(t,sound,{gain,rate})
  const live=(a:Actor,from:number,to:number)=>{
    a.set({opacity:0},-1).set({opacity:1},from).set({opacity:0},to)
    return a
  }
  const stage=(i:number,fill:string,fill2:string,angle:number)=>{
    const {from,to,name}=beats[i]
    const hard=i===0 || cuts.includes(from)
    const plane=live(w.group({id:name}),hard?from:from-.24,to+.3)
    const bg=w.shape({parent:plane,w:width*1.06,h:height*1.06,fill,fill2,shader:threads,uniforms:{angle,phase:i*2.3}})
    bg.add({angle:curve([from-.18,-.74],[from,.05],[to-.35,.38],[to+.14,1.19])})
    if(!hard){
      const across=i===3 || i===5 || i===8 || i===14 || i===18
      const sense=[3,8,13,18].includes(i)?-1:1
      const edge=(across?width:height)*sense
      plane.add({[across?'x':'y']:curve([from-.24,edge*1.11,0],[from-.075,edge*.45],[from+.056,0,0])})
    }
    return w.group({parent:plane,scale:Z})
  }
  const headline=(parent:Actor,copy:string,y:number,max:number,color:string,weight=810)=>{
    const line=w.text(copy,{parent,y,font:'loud',size:240,color,wght:weight,opsz:104,wdth:110,ROND:35,tracking:-.031})
    return line.set({scale:max/line.size(0)[0]},0)
  }
  const script=(parent:Actor,copy:string,y:number,max:number,color:string)=>{
    const line=w.text(copy,{parent,y,font:'aside',size:260,color,wght:510,opsz:72,tracking:-.031})
    return line.set({scale:max/line.size(0)[0]},0)
  }
  const label=(parent:Actor,copy:string,x:number,y:number,size=18,wght=400,color=jet,align='center')=>
    w.text(copy,{parent,x,y,size,wght,color,font:'ui',opsz:Math.max(14,size),tracking:-.013,align})
  const box=(parent:Actor,x:number,y:number,wid:number,h:number,radius:number,fill:string)=>
    w.shape({parent,x,y,w:wid,h,radius,fill})
  function icon(parent:Actor,x:number,y:number,size:number){
    const logo=w.group({parent,x,y,scale:size/26})
    box(logo,0,0,26,19,9.5,'#cee5ff')
    for(const dx of [-5,0,5]) box(logo,dx,0,3.8,3.8,1.9,jet)
    return logo
  }
  function bubble(parent:Actor,copy:string,me=false){
    const root=w.group({parent})
    const type=label(root,copy,0,0).set({order:1},0)
    const width=type.size(0)[0]+32
    const shell=box(root,0,0,width,45,22,me?sent:received)
    if(me) shell.set({stroke:'#1012180d',strokeWidth:.5},0)
    return {root,type}
  }
  function trail(parent:Actor,at:number,by:number,bend:number,stroke:string,strokeWidth:number,angle:number){
    const path=Array.from({length:94},(_,i):[number,number]=>{
      const u=i/93
      return [u*3200-1600,Math.sin(u*Math.PI*2)*bend]
    })
    const line=w.shape({parent,points:[path],open:true,fill:'#00000000',stroke,strokeWidth,rz:angle,trimTo:0})
    return line.add({trimTo:ease(at,by,.78),trimFrom:ease(at+.21,by+.37,1.12)})
  }
  function input(parent:Actor,copy:string,n:number,fillAt:number,fire:number){
    const form=w.group({parent})
    box(form,0,0,n,48,24,white).set({elev:6,shade:'#10183928',stroke:'#1012180c',strokeWidth:.5},0)
    const plus=w.group({parent:form,x:-n/2+24})
    for(const rz of [0,90]) box(plus,0,0,14.5,1.6,.8,jet).set({rz},0)
    const send=box(form,n/2-24,0,38,38,19,tint)
    const pen=label(form,copy,51-n/2,.5,18,400,jet,'left').set({tracking:-.016},0)
    pen.glyphs.stagger(e=>e.word*.107+e.u*.077,{y:curve([fillAt,16,0],[fillAt+.14,0,0]),opacity:curve([fillAt,-1,0],[fillAt+.08,0,0])})
    const tail=pen.size(0)[0]
    box(form,51-n/2+tail+.8,0,1.5,22,.5,'#3777e6').add({opacity:t=>envelope(fillAt+.31,fillAt+.44,fire)(t)-1})
    const gate=w.shape({parent:send,w:38,h:38,radius:19,hidden:true})
    const arrow=w.group({parent:send,clip:gate})
    w.shape({parent:arrow,points:[[[0,8.1],[0,-7.85]],[[-6.77,-1.08],[0,-7.85],[6.77,-1.08]]],open:true,stroke:jet,strokeWidth:2.17,fill:'#00000000'})
    send.add({scale:()=>-.14},envelope(fire-.108,fire,fire+.16))
    arrow.add({y:curve([fire,0,0],[fire+.17,-38])})
    cue(fillAt,'keyboard-typing-quick-short',-13,1.05)
    cue(fire,'click-button-firm',-4)
    cue(fire+.07,'notification-message-out-soft',-8)
    return {form,pen}
  }
  function typing(parent:Actor,at:number){
    const capsule=box(parent,0,0,70,45,22.5,received)
    for(let i=0;i<3;i++){
      const dot=box(capsule,16*(i-1),0,9,9,4.5,'#b6b8bd')
      const hit=at+.13*i
      dot.add({y:()=>-3.3},envelope(hit-.09,hit,hit+.17))
      dot.to({fill:'#65676b'},{at:hit-.12,time:.12}).to({fill:'#b6b8bd'},{at:hit,time:.17})
    }
    return capsule
  }
  function tap(parent:Actor,id:string,x:number,y:number,at:number){
    const tip=pointer(w,{parent,id,kind:'arrow',size:27,fill:blue,stroke:white,elev:2,order:3})
    live(tip,at-.48,at+.38)
    tip.add({x:curve([at-.48,x+88],[at-.19,x+15],[at-.066,x,0],[at+.087,x,0],[at+.38,x-21]),
      y:curve([at-.48,y+151],[at-.2,y+17],[at-.066,y,0],[at+.087,y,0],[at+.38,y+117]),
      pressure:envelope(at-.067,at,at+.083)})
    cue(at,'click-mouse-medium',-5)
  }
  function app(parent:Actor,i:number,x:number,y:number){
    const tile=box(parent,x,y,32,32,9,white).set({stroke:'#00000024',strokeWidth:.5},0)
    w.shape({parent:tile,w:20,h:20,image:apps[i]})
  }

  const opening=stage(0,blue,sky,-.4)
  const word=w.group({parent:opening})
  word.add({scale:zoom([0,1.03],[.16,.89],[.73,1],[1.19,.98],[1.46,1.12],[1.76,4.8]),rz:curve([0,-12],[.36,1],[.91,-4],[1.35,0],[1.77,28]),y:curve([0,22],[.34,-40],[.72,81*Y],[1.31,101*Y],[1.75,1620])})
  const name=headline(word,'agentica',0,915,white,790).set({x:137},0)
  name.glyphs.stagger(.037,{y:curve([0,34],[.153,-27],[.39,0,0]),rx:curve([0,-56],[.33,0,0])})
  icon(word,-458,4,224).add({rz:curve([0,-100],[.21,7],[.57,-2],[1.07,0],[1.52,-33])})
  const opener=script(opening,'Just text',-151*Y,717,lemon)
  enter(opener,'roll',.398,.275,.159,1)
  opener.add({x:curve([.44,-180],[.728,-32],[1.31,7],[1.43,77],[1.67,1360]),rz:curve([.66,9],[1.1,-4],[1.49,-10])})
  trail(opening,1.08,1.75,-234,sky,116,-12)
  cue(.102,'impact-light-hard')
  cue(.61,'zip-in-hard')
  cue(1.261,'whoosh-fast-medium')

  const send=stage(1,paper,sky,1)
  const {form:compose}=input(send,'Clear my Friday.',280,1.716,3.085)
  compose.add({scale:zoom([1.53,14],[1.79,4.25],[2.015,4.1],[2.47,4.14],[2.63,4.23],[2.87,6.85],[3.14,7.5],[3.38,15],[3.57,32]),x:curve([1.6,420],[1.812,34],[2.04,10],[2.627,-3],[2.93,-792],[3.13,-846],[3.39,-1710],[3.57,-3712]),y:curve([1.59,350],[1.99,33],[2.34,-4],[2.68,-31],[3.092,0],[3.53,60]),rz:curve([1.52,27],[1.88,-4],[2.49,-7],[2.95,0,0]),ry:curve([1.56,54],[1.86,-7],[2.52,2],[2.9,0,0])})
  tap(compose,'launch',115,0,3.08)
  cue(2.55,'move-zoom-in',-13,1.07)
  const reply=stage(2,sky,white,0)
  const {root:onit}=bubble(reply,'On it.')
  live(onit,3.831,5.61)
  onit.add({scale:zoom([3.82,4.2],[3.96,5.09],[4.15,4.05],[4.98,3.91],[5.35,4.22]),x:curve([3.835,31],[4.117,-177],[4.92,-233],[5.03,-257],[5.42,-946]),y:curve([3.837,5],[4.136,144*Y],[5,169*Y],[5.48,383*Y]),rz:curve([3.831,5],[4.122,-6],[5.17,-12])})
  live(typing(reply,3.61),3.53,3.834).add({scale:zoom([3.53,19],[3.68,9.4],[3.828,5.4]),rz:curve([3.53,-11],[3.711,3],[3.827,5])})
  const single=headline(reply,'One chat.',-81*Y,1048,ink)
  single.glyphs.stagger(e=>.129*e.u,{y:curve([3.871,-886],[4.241,-172],[4.43,0,0],[4.94,0,0],[5.32,-560])})
  single.add({x:curve([4.095,129],[4.433,18],[4.9,-16],[5.04,-44],[5.35,-427])})
  cue(3.832,'notification-message-in-clear',-6)
  cue(4.39,'swipe-fast-soft',-6)

  const lanes=stage(3,lemon,white,-.65)
  const turn=w.group({parent:lanes})
  turn.add({rz:curve([5.12,36],[5.58,-5],[6.27,-.8],[6.84,-8],[7.14,-4],[8.12,2],[8.84,8]),scale:zoom([5.19,.74],[5.64,1.05],[6.24,.91],[6.74,.89],[7.44,1],[8.53,.91],[8.82,1.04])})
  const across=headline(turn,'Across',-112*Y,876,blue)
  const reach=script(turn,'your apps.',124*Y,1005,ink)
  across.glyphs.stagger(.027,{x:curve([5.03,1520],[5.47,70],[6.18,0],[6.438,-55],[6.677,-1770])})
  reach.glyphs.stagger(e=>.134*(1-e.u),{x:curve([5.17,-1540],[5.61,-39],[6.17,24],[6.397,95],[6.667,1673])})
  const arc=Array.from({length:80},(_,i):[number,number]=>[(i-39.5)*48,190*Math.sin((i-39.5)*.1)])
  const fan=w.group({parent:lanes,order:-1})
  for(const [i,color] of [sky,ink,blue].entries()){
    const at=6.34+.075*i
    const strip=trail(fan,at,7.25,126,color,13,0)
    strip.set({y:-237-27*i},0)
    const lower=trail(fan,7.4+.08*i,8.16,-124,color,16,-6)
    lower.set({y:217+29*i},0)
  }
  trail(lanes,8.41,9.04,-130,sky,318,20)
  for(const [i,copy] of ['Email','Files','Tasks','Calendar'].entries()){
    const t=[6.97,7.41,7.849,8.307][i]
    const racer=headline(turn,copy,0,i===3?1170:911,[blue,ink,blue,coral][i])
    live(racer,t-.283,t+.46)
    followPath(racer,arc,curve([t-.283,1.28],[t-.158,.506],[t,.5],[t+.142,.494],[t+(i===3?.432:.267),-.2]),curve([t-.274,.86],[t-.158,.07],[t,.04],[t+.156,.07],[t+(i===3?.429:.28),.88]))
    racer.add({y:curve([t-.274,459],[t-.153,11],[t,-2],[t+.152,-11],[t+(i===3?.431:.281),-471])})
    cue(t,'swish-soft',-10,.94+.04*i)
  }
  cue(5.28,'impact-medium-firm',-8)
  cue(6.51,'reverse-whoosh-short-soft',-7)

  function lineIcon(parent:Actor,x:number,y:number,points:[number,number][][],size:number,color:string,weight:number){
    return w.shape({parent,x,y,points,scale:size/24,open:true,stroke:color,strokeWidth:weight,fill:'#00000000'})
  }
  const link=stage(4,ink,sky,.76)
  const wheel=w.group({parent:link})
  wheel.add({y:curve([8.817,321],[9.05,145],[9.51,103],[9.77,43],[10.28,-12],[10.6,-102],[11.13,-151],[11.422,-328],[12.16,-365],[12.41,-421]),
    rz:curve([8.817,-24],[9.13,-6],[9.61,-3],[9.83,-3],[10.31,0],[10.62,5],[11.16,2],[11.38,0],[12.059,2],[12.39,-24]),
    x:curve([8.817,73],[9.19,-38],[9.96,-7],[10.88,43],[11.41,18],[12.085,-4],[12.32,-208])})
  const connected=['Gmail','Google Calendar','Google Drive','Google Tasks']
  connected.forEach((name,i)=>{
    const t=9.245+i*.812
    const row=box(wheel,0,(i-1)*184,326,56,0,white)
    row.set({scale:3.31,radius:13,elev:7,shade:'#0a1d740f'},0)
    row.add({x:curve([t-.628,1339],[t-.298,39],[t+.251,23],[t+.625,-1165]),rz:curve([t-.49,12],[t-.1,0],[t+.29,1],[t+.57,-13]),ry:curve([t-.61,66],[t-.291,4],[t+.261,0],[t+.66,-65])})
    app(row,i,-135,0)
    label(row,name,-107,-9,15,400,jet,'left').set({tracking:-.011},0)
    label(row,'Connected',-107,10,13,400,'#2fae66','left')
    lineIcon(row,143,0,[[[-2.5,-6],[3.5,0],[-2.5,6]]],16,'#9a9ca3',1.8)
    cue(t-.16,'foley-card-slide',-12,.91+.035*i)
  })
  trail(link,11.86,12.44,-181,blue,278,-8)
  cue(8.813,'mechanical-latch-heavy',-8)
  cue(11.87,'swipe-medium-firm',-7)

  const rights=stage(5,blue,sky,-1)
  const limits=headline(rights,'You set',-105*Y,853,white)
  const limits2=script(rights,'the limits.',91*Y,915,lemon)
  limits.glyphs.stagger(.033,{x:curve([12.071,-1612],[12.57,-26],[13.21,-12],[13.35,31],[13.63,1763])})
  limits2.add({y:curve([12.26,327],[12.63,58],[13.04,0],[13.38,-21],[13.69,-1292*Y])})
  bend(limits2,{at:12.79,span:.64,height:.43,travel:7})
  const controls=w.group({parent:rights})
  const pane=box(controls,0,0,348,42,0,white)
  const title=label(pane,'Send and delete',-162,0,14.5,400,jet,'left')
  lineIcon(pane,-151+title.size(0)[0],0,[[[-2.5,-6],[3.5,0],[-2.5,6]]],14,'#9a9ca3',2)
  box(pane,77,0,169,34,10,'#f3f3f4')
  const knob=box(pane,22,0,55,30,8,white).set({stroke:'#10121812',strokeWidth:.5,elev:1,shade:'#1012181a'},0)
  knob.add({x:curve([14.5,0,0],[14.68,57],[14.91,55,0])}).add({sx:()=>.18},envelope(14.49,14.597,14.88))
  for(const [j,option] of ['Allow','Ask','Off'].entries()){
    const key=label(pane,option,22+55*j,0,14,400,j===0?jet:subtle)
    if(j<2) key.to({color:j===1?jet:subtle},{at:14.5,time:.13})
  }
  controls.add({scale:zoom([13.27,.97],[13.633,3.04],[14.116,3.11],[14.41,6.22],[14.84,6.69],[15.12,3.13],[15.766,3.3],[15.98,4.59]),
    x:curve([13.27,-1745],[13.62,-31],[14.15,-12],[14.41,-464],[14.85,-538],[15.14,-28],[15.74,13],[15.99,421]),
    y:curve([13.22,598*Y],[13.61,119*Y],[14.15,91*Y],[14.43,-22],[14.89,11],[15.186,30],[15.79,-48],[15.96,-253]),
    rz:curve([13.22,18],[13.62,-4],[14.12,-3],[14.63,-2],[15.25,4],[15.81,7],[15.99,33]),
    rx:curve([13.3,54],[13.62,7],[14.25,0,0],[14.98,-2],[15.79,9],[15.97,-41])})
  tap(pane,'permission',77,1,14.49)
  cue(12.347,'impact-heavy-soft')
  cue(13.79,'move-zoom-in',-9)
  cue(14.55,'click-toggle-on-medium')
  cue(15.21,'digital-blip-subtle')

  const confirm=stage(6,lilac,white,0)
  const before=w.group({parent:confirm})
  const permission=headline(before,'Before it',-133*Y,986,ink)
  const verb=script(before,'sends',103*Y,833,blue)
  enter(permission,'fold',15.87,.37,.12,-1)
  verb.glyphs.stagger(e=>.22*(1-e.u),{y:curve([16.01,660],[16.34,-13],[16.66,0,0]),ry:curve([16.02,-76],[16.46,0,0])})
  before.add({rz:curve([15.86,17],[16.22,4],[16.9,-5],[17.46,-7],[17.88,2]),scale:zoom([15.86,1.38],[16.27,.91],[16.74,1],[17.09,.94],[17.47,.76],[17.78,.64]),y:curve([16.03,74],[16.54,-21],[16.88,10],[17.35,-350*Y],[17.73,-665*Y],[18.96,-931*Y],[19.4,-1091])})
  function ask(parent:Actor){
    const panel=box(parent,0,0,328,186,22,received)
    app(panel,0,-132,-61)
    label(panel,'Gmail',-106,-71,15,500,jet,'left')
    label(panel,'Email Ana',-106,-51,13,400,subtle,'left')
    label(panel,'Send message',-148,-21,16.5,400,jet,'left')
    label(panel,'To: ana@example.com',-148,5,13.5,400,subtle,'left')
    const allow=box(panel,-76,47,144,38,19,tint)
    label(allow,'Allow',0,0,14.5,500)
    box(panel,76,47,144,38,19,'#dddde0')
    label(panel,'Don’t allow',76,47,14.5,500)
    label(panel,'Always allow',0,77,13.5,400,subtle)
    return {panel,allow}
  }
  const {panel:permit}=ask(confirm)
  permit.add({scale:zoom([16.71,.22],[17.2,2.25],[17.52,2.69],[18.14,2.96],[18.85,3.09],[19.24,4.18],[19.42,6.37]),
    y:curve([16.72,1420],[17.081,531*Y],[17.38,241*Y],[17.69,38*Y],[18.84,-23*Y],[19.28,-91],[19.42,-377]),
    x:curve([16.77,-521],[17.36,-21],[17.74,17],[18.85,-14],[19.25,196],[19.43,498]),
    rz:curve([16.9,-22],[17.38,6],[17.69,0],[19.04,0,0],[19.22,0],[19.45,-3]),ry:curve([16.94,59],[17.42,-12],[17.81,2],[18.83,0],[19.46,-5])})
  pointer(w,{parent:permit,id:'hesitate',kind:'arrow',size:26,fill:ink,stroke:white,elev:2})
    .add({x:curve([17.76,97],[18.18,-10],[18.65,-34],[19.1,-65],[19.26,-75],[19.42,34]),y:curve([17.76,240],[18.18,104],[18.62,86],[19.1,58],[19.23,53],[19.42,156])})
  cue(16,'swish-hard')
  cue(17.49,'notification-attention-soft',-9)
  cue(18.83,'reverse-whoosh-short-soft',-9)

  const stop=stage(7,coral,lemon,-1)
  const wait=script(stop,'Wait.',25,963,white)
  wait.add({rz:curve([19.41,-15],[19.76,2],[20.29,-5],[20.6,-6],[21.24,17]),x:curve([19.42,-162],[19.82,-33],[20.65,-22],[21.23,-1410]),tracking:curve([19.412,-.12],[19.68,.016],[20.24,.035],[20.91,-.03])})
  wait.glyphs.stagger(.036,{y:curve([19.41,182],[19.56,-43],[19.86,0,0],[20.65,18],[21.08,-191]),rx:curve([19.41,51],[19.77,0,0],[20.89,0,0],[21.18,-73])})
  trail(stop,20.32,21.1,-150,lemon,19,-13)
  cue(19.424,'mechanical-switch-light')
  cue(20.61,'writing-pen-tick',-12)

  const doubt=stage(8,ink,blue,-1.25)
  const turnBack=w.group({parent:doubt})
  const changed=headline(turnBack,'Changed',-132*Y,995,sky)
  enter(changed,'fan',21.005,.39,.22,-1)
  const mind=script(turnBack,'your mind?',134*Y,1045,lemon)
  mind.glyphs.stagger(.021,{rz:curve([21.26,-155],[21.53,10],[21.78,0,0]),x:curve([21.26,600],[21.58,0,0])})
  turnBack.add({scale:zoom([21,1.12],[21.23,.82],[21.78,.95],[22.41,1],[22.68,.95],[22.94,.72]),rz:curve([21,6],[21.52,-5],[22.42,2],[22.83,-10]),x:curve([21,-433],[21.4,-45],[22.02,26],[22.49,-17],[22.91,-1144]),y:curve([21.22,67],[21.72,-27],[22.49,0],[22.91,-710])})
  cue(21.27,'move-spin',-13)
  cue(22.49,'reverse-whoosh-short-strong',-11)

  function busy(parent:Actor,copy:string){
    const pill=box(parent,0,0,106,51,20,'#fdfdfe').set({elev:1.5,shade:'#1012181f'},0)
    label(pill,'agentica',0,-7,18,500).set({tracking:-.01},0)
    const status=label(pill,copy,0,12,13.5,400,subtle).set({tracking:-.006},0)
    return {pill,status}
  }
  const second=stage(9,paper,sky,.1)
  const action=w.group({parent:second})
  const {pill,status}=busy(action,'Working')
  pill.add({y:curve([22.72,-36],[23.025,-54*Y],[23.44,-56*Y],[24.16,-70*Y],[24.75,-64*Y],[25.8,-89*Y])})
  status.glyphs.stagger(.08,{y:t=>-.85*Math.sin(t*9),opacity:t=>-.25-.23*Math.cos(t*9)})
  const keep='Keep my run.'
  const draft=input(action,keep,252,23.44,24.704)
  const prompt=draft.form.set({y:50*Y},0)
  live(prompt,23.28,24.863)
  draft.pen.set({opacity:0},24.78)
  prompt.add({x:curve([23.37,-391],[23.76,-8],[24.27,2],[24.65,12],[24.85,44]),rz:curve([23.44,-8],[23.95,1],[24.37,0,0])})
  const {root:message,type:sentText}=bubble(action,keep,true)
  const carry=w.transfer(draft.pen,sentText,{id:'thread',w:draft.pen.size(0)[0],h:draft.pen.size(0)[1],at:24.78,by:25.04,arc:[29,-62,32]})
  const shell=box(carry,0,0,sentText.size(0)[0]+32,45,22,sent)
  shell.add({opacity:t=>ease(24.794,24.89)(t)-1})
  label(carry,keep,0,0)
  live(carry,24.78,25.04)
  live(message,25.04,26.75)
  message.add({x:curve([24.82,-48],[24.978,21],[25.52,29],[26.01,37]),y:curve([24.82,49*Y],[25.079,3*Y],[25.48,-3*Y],[26.29,-10*Y]),scale:zoom([24.79,1.012],[24.951,1.005],[25.07,1],[25.28,.99],[25.84,1])})
  live(label(message,'Delivered',61,37,12.5,400,'#9a9ca3','right').set({tracking:-.006},0).say(25.34,'Read 5:12 PM'),25.05,26.64)
  action.add({scale:zoom([22.75,15.1],[23.033,9.01],[23.45,8.78],[23.683,4.072],[23.881,4.113],[24.52,4.37],[24.81,4.69],[25.09,5.55],[25.28,5.82],[25.946,6.21],[26.24,10.97],[26.54,21]),
    x:curve([22.75,201],[23.048,5],[23.83,31],[24.39,-48],[24.78,-75],[25.18,-133],[25.42,-171],[25.922,-187],[26.15,-723],[26.49,-1571]),
    y:curve([22.74,592*Y],[23.047,492*Y],[23.42,474*Y],[23.71,-96*Y],[23.91,-159*Y],[24.54,-192*Y],[24.81,-214*Y],[25.1,-131*Y],[25.28,-103*Y],[25.94,-132*Y],[26.23,-175*Y],[26.58,11]),
    rz:curve([22.71,28],[23.036,2],[23.431,.2],[24.25,-1],[24.68,3],[25.35,-1],[25.98,1],[26.53,23])})
  cue(22.937,'impact-heavy-hard',-6)
  cue(23.41,'swipe-fast-soft')
  cue(25.46,'click-snap-medium')
  cue(25.94,'move-spin',-12)

  const steer=stage(10,blue,coral,1)
  const track=live(w.group({parent:steer}),26.15,28.031)
  const headlineA=headline(track,'Change',-134*Y,891,white)
  const headlineB=script(track,'course.',123*Y,917,lemon)
  headlineA.glyphs.stagger(e=>.087*(1-e.u),{y:curve([26.17,719],[26.6,28],[26.87,0],[27.51,-7],[27.77,-1122*Y])})
  headlineB.glyphs.stagger(.024,{x:curve([26.47,1312],[26.84,-64],[27.06,-4],[27.71,-17],[28.18,1513]),rz:curve([26.46,70],[27.07,0,0],[27.74,0],[28.21,66])})
  track.add({rz:curve([26.27,-25],[26.74,6],[27.26,-4],[27.72,-6],[28.13,-67]),scale:zoom([26.31,.66],[26.79,.88],[27.439,.999],[27.55,1.002],[28.08,1.3])})
  const ribbon=trail(steer,27.38,28.45,-157,lemon,128,-13)
  ribbon.add({strokeWidth:curve([27.83,0],[28.19,475],[28.36,78],[28.49,-127])})
  const res=busy(steer,'Thinking')
  res.status.say(28.65,'Working')
  res.status.glyphs.stagger(.04,{y:curve([28.43,0,0],[28.55,-8],[28.73,0,0]),opacity:curve([28.49,0],[28.61,-1],[28.76,0])})
  res.pill.add({scale:zoom([27.62,1.4],[28.05,5.6],[28.26,8.91],[28.49,8.29],[28.85,8.13],[29.16,7.76],[29.97,9.3]),
    x:curve([27.74,-1728],[28.11,-406],[28.28,11],[28.59,26],[28.98,9],[29.56,-19],[30,-368]),
    y:curve([27.68,1042],[28.05,489*Y],[28.32,-3],[28.74,1],[28.92,-42],[29.214,-1273],[29.97,-2126]),
    rz:curve([27.82,-37],[28.29,6],[28.64,-2],[29.68,3],[30,19])})
  const {panel:decide,allow}=ask(steer)
  live(decide,28.692,30)
  decide.add({scale:zoom([28.58,.82],[29.037,3],[29.56,3.09],[29.867,5.78],[30.09,18.66]),
    x:curve([28.66,4],[29.051,0],[29.539,19],[29.84,404],[30.02,1124]),y:curve([28.66,2893],[29.013,17],[29.566,-11],[29.82,-197],[30.01,-682]),
    rz:curve([28.63,14],[29.008,0],[29.77,0],[30.03,-8])})
  tap(decide,'approve',-74,49,29.678)
  allow.add({scale:()=>-.06},envelope(29.62,29.688,29.83))
  cue(26.465,'impact-medium-hard')
  cue(27.75,'whoosh-medium-hard')
  cue(28.285,'digital-process-subtle',-13)
  cue(29.06,'riser-1s-strong',-15)

  const results=stage(11,sky,blue,.7)
  const replies=w.group({parent:results})
  const montage=['Run kept.','Review moved.','Lunch moved.','Ana knows.']
  const accents=[29.997,30.79,31.548,32.314]
  for(const [i,copy] of montage.entries()){
    const t=accents[i]
    const {root:answer}=bubble(replies,copy)
    answer.set({x:0,y:i*137*Y,scale:2.57},0)
    live(answer,t-.07,33.89)
    answer.add({scale:()=>-1.82},t=>1-ease(t-.067,t+.131,.58)(t))
    answer.add({y:curve([t-.08,45],[t+.094,0,0]),x:curve([t-.08,-72],[t+.118,0,0])})
    cue(t+.02,i%2===0?'notification-message-in-clear':'notification-message-in-soft',-9)
  }
  replies.add({scale:zoom([29.997,3.03],[30.13,2.66],[30.54,2.64],[30.83,2.24],[31.4,2.18],[31.62,2.32],[32.14,2.34],[32.416,2.45],[33.013,2.46],[33.32,1.18],[33.66,.62]),
    y:curve([29.996,63],[30.11,6],[30.56,-15],[30.868,-277*Y],[31.398,-302*Y],[31.617,-614*Y],[32.168,-651*Y],[32.415,-1002*Y],[32.998,-1006*Y],[33.21,-249*Y],[33.35,-240*Y],[33.61,-1231*Y]),
    x:curve([30,85],[30.19,-19],[30.534,-52],[30.87,22],[31.4,53],[31.66,-30],[32.16,-42],[32.42,26],[33,20],[33.24,-4],[33.66,-236]),
    rz:curve([30,10],[30.15,2],[30.57,-3],[30.87,0],[31.4,3],[31.68,-1],[32.15,-3],[32.42,.5,0],[33.016,0,0],[33.28,6],[33.69,-32])})
  trail(results,33.036,33.61,245,white,95,15)
  cue(30,'impact-deep-firm',-8)
  cue(32.8,'swipe-medium-soft',-7)

  const friday=stage(12,lemon,sky,-.7)
  const free=script(friday,'Friday',-114*Y,823,blue)
  const mine=headline(friday,'is yours.',113*Y,986,ink)
  free.add({rz:curve([33.26,-54],[33.68,-8],[34.23,-3],[35.01,3],[35.35,27]),x:curve([33.21,-1081],[33.61,48],[34.24,-61],[34.77,-86],[35.31,1041])})
  bend(free,{at:33.72,span:.56,height:.27,travel:-5})
  enter(mine,'roll',33.59,.39,.22,-1)
  mine.add({rz:curve([33.62,9],[34.17,-3],[34.78,-6],[35.32,-27]),x:curve([33.59,237],[34.32,42],[34.73,65],[35.31,-1112])})
  cue(33.42,'notification-success-pluck')
  cue(34.78,'reverse-whoosh-medium-soft')

  const files=stage(13,ink,lilac,1.42)
  const request=headline(files,'Ask for',-217*Y,729,white)
  const picture=script(files,'a file.',-11*Y,564,lemon)
  const {root:fileAsk}=bubble(files,'Chart my week.',true)
  request.add({x:curve([35.28,-245],[35.49,-25],[36.24,42],[36.63,-29],[36.97,-1536]),rz:curve([35.29,17],[35.64,-4],[36.35,0],[37.04,-26])})
  picture.add({rz:curve([35.31,-44],[35.75,4],[36.38,-9],[36.87,-27]),x:curve([35.3,1546],[35.68,91],[35.92,0],[36.37,-51],[36.89,1490])})
  fileAsk.add({x:curve([35.55,1439],[35.865,27],[36.18,13],[36.93,-9],[37.213,-137],[37.565,-2214]),y:curve([35.55,517],[35.913,214*Y],[36.694,217*Y],[37.08,-3],[37.239,-91],[37.56,-1102*Y]),scale:zoom([35.57,3.4],[35.91,3.84],[36.68,4.08],[37.07,6.17],[37.26,6.28],[37.71,5.14],[38.11,3]),rz:curve([35.6,16],[35.91,5],[36.69,3],[37.19,-6],[37.621,23])})
  cue(35.293,'whoosh-fast-hard')
  cue(35.976,'notification-message-out-soft')
  function fileIcon(parent:Actor,ext:string){
    const mark=w.group({parent,w:36,h:44})
    w.shape({parent:mark,points:[[[-18,-17],[-17,-20],[-13,-22],[5,-22],[18,-9],[18,17],[16,20],[13,22],[-13,22],[-16,20],[-18,17 ]]],fill:ext==='PDF'?'#e7344a':'#5b7cfa'})
    w.shape({parent:mark,points:[[[5,-22],[18,-9],[10,-9],[7,-10],[5,-14]]],fill:'#ffffff8c'})
    label(mark,ext,0,10,10.5,700,white).set({tracking:.02,opsz:14},0)
    return mark
  }
  for(const [i,ext] of ['CSV','PDF','PNG'].entries()){
    const t=[37.446,37.932,38.365][i]
    const slip=fileIcon(files,ext)
    live(slip,t-.28,38.824)
    slip.add({scale:zoom([t-.32,26],[t-.078,13.9],[t+.159,14.3],[t+.41,18.37]),
      x:curve([t-.314,1664],[t-.095,62],[t+.168,54],[t+.413,-1951]),
      y:curve([t-.327,-1132],[t-.098,-17],[t+.164,5],[t+.412,1403]),
      rz:curve([t-.346,39],[t-.079,11],[t+.169,9],[t+.443,-31]),ry:curve([t-.312,-79],[t-.079,-9],[t+.152,0],[t+.444,79])})
    cue(t-.085,'foley-paper-slide',-7,.94+i*.05)
  }
  const preview=stage(14,paper,lemon,0)
  const badge=box(preview,0,0,370,271,26,received)
  const thumb=box(badge,0,-33.5,356,190,20,blue).set({stroke:'#1012180e',strokeWidth:.5},0)
  const foot=w.group({parent:badge,y:98.5})
  fileIcon(foot,'PNG').set({x:-147},0)
  label(foot,'Week.png',-114,-11,17.5,500,jet,'left')
  label(foot,'Image · 112 KB',-114,11,15,400,subtle,'left')
  for(const x of [145,151,157]) box(foot,x,0,3.8,3.8,1.9,subtle)
  badge.set({scale:2.76},0)
  badge.add({x:curve([38.57,2042],[39,11],[39.51,0],[40.08,-12],[40.77,-27],[41.5,11],[42.36,34]),
    y:curve([38.58,-1407],[38.94,-17*Y],[39.44,2*Y],[39.966,7],[40.31,-7],[40.85,-11],[41.59,-21],[42.28,176]),
    rz:curve([38.64,8],[39.086,1],[39.67,-2],[40.27,0,0],[41.75,0,0],[42.4,19]),
    scale:curve([38.67,13.76],[39.04,-.395],[39.89,-.293],[40.05,-.182],[40.36,.195],[40.87,.312],[41.69,.362],[42.37,4.8])})
  badge.set({shade:'#12186826'},0).add({elev:curve([40.031,0,0],[40.364,4],[41.59,6],[42.38,2])})
  const header=label(thumb,'Friday',-149,-57,27,610,white,'left')
  const stat=label(thumb,'0 meetings',147,-55,19,500,lemon,'right')
  for(let i=0;i<5;i++){
    const x=-145+i*72.5
    const bars=[54,32,38,66,2]
    box(thumb,x,54-bars[i]/2,55,bars[i],2,i===4?lemon:sky)
    label(thumb,['Mon','Tue','Wed','Thu','Fri'][i],x,69,13,400,white)
  }
  header.glyphs.stagger(.029,{y:curve([40.67,0,0],[40.979,-5],[41.23,0,0])})
  stat.add({scale:()=>.15},envelope(41.06,41.25,41.63))
  tap(badge,'chart',22,10,40.035)
  foot.add({opacity:t=>-ease(40.03,40.225)(t)})
  badge.add({h:curve([40,0,0],[40.402,-68,0])})
  thumb.add({y:curve([40,0,0],[40.402,33.5,0])})
  cue(38.811,'notification-message-in-clear')
  cue(40.18,'move-zoom-in',-7)
  cue(41.15,'data-number-land')
  trail(preview,41.7,42.44,-195,lemon,54,20)
  cue(42.05,'click-snap-firm',-9)

  const monday=stage(15,coral,ink,1)
  const repeat=w.group({parent:monday})
  const every=script(repeat,'Every',-128*Y,798,white)
  const day=headline(repeat,'Monday.',121*Y,983,lemon)
  const hoops=Array.from({length:180},(_,i):[number,number]=>{
    const a=i/179*Math.PI*2
    return [(i-89.5)*21,490*Math.sin(2*a)]
  })
  followPath(every,hoops,curve([42.36,-.05],[42.61,.37],[43.04,.49],[43.55,.51],[44.03,.83]),curve([42.36,1],[42.94,.11],[43.51,0],[44,1]))
  day.glyphs.stagger(.038,{rx:curve([42.421,86],[42.71,-5],[43.08,0,0],[43.61,-12],[44,-56]),z:curve([42.48,-640],[42.98,0],[43.49,22],[44,360]),y:curve([42.39,610],[42.77,14],[43.2,0,0],[43.54,0],[44,942])})
  repeat.add({scale:zoom([42.34,.87],[42.84,.98],[43.55,1],[44.22,1.05]),rz:curve([42.32,8],[42.83,-8],[43.54,-3],[44.19,-12])})
  cue(42.353,'impact-heavy-hard')
  cue(43.59,'whoosh-fast-medium')
  const clock=live(w.group({parent:monday}),43.88,46.13)
  for(let i=0;i<60;i++){
    const needle=w.group({parent:clock,rz:i*6})
    const mark=box(needle,0,-296,5,i%5===0?43:12,2,white)
    mark.add({y:curve([43.77,-361],[44.16,0,0],[44.64,-27],[45.7,0])})
    mark.add({scale:()=>1.3},envelope(43.88+i*.024,44.1+i*.024,44.41+i*.024))
  }
  const signal=headline(clock,'8:56',-19,484,white)
  signal.say(44.37,'8:57').say(44.64,'8:58').say(44.84,'8:59').say(45,'9:00')
  signal.add({sx:curve([44.28,0],[44.57,-.19],[44.9,-.12],[45.04,.03],[45.64,-.04])})
  const hand=w.group({parent:clock})
  box(hand,0,-231,11,153,5,lemon)
  hand.add({rz:curve([43.79,-150],[44.09,0],[44.36,90],[44.64,180],[44.84,270],[45,360],[45.29,361],[45.97,600])})
  clock.add({y:curve([43.86,-1292],[44.046,-64],[44.25,0],[45,-9],[45.37,6],[45.92,1413]),
    rz:curve([43.62,-73],[44.17,-9],[44.86,5],[45.21,0],[45.95,72]),scale:zoom([43.72,1.91],[44.15,.96],[44.51,.87],[44.984,1.02],[45.32,1.09],[45.77,1.98])})
  cue(44.076,'time-clock-fast',-11)
  cue(45.02,'tone-ding-mid',-6)
  cue(45.549,'move-spin',-12)

  const schedule=stage(16,sky,white,1.4)
  const job=box(schedule,0,0,425,56,16,white)
  const clockFace=w.group({parent:job,x:-191})
  box(clockFace,0,0,13.125,13.125,6.56,white).set({stroke:subtle,strokeWidth:1.4},0)
  lineIcon(clockFace,0,0,[[[0,-4.5],[0,0],[3,2]]],18,subtle,1.6)
  label(job,'Weekly chart',-172,-11,15,400,jet,'left')
  label(job,'every monday at 09:00 · tomorrow 9:00 AM',-172,10,13,400,subtle,'left')
  for(const [i,path] of ([[[[-4,-6.5],[-4,6.5],[6,0],[-4,-6.5]]],[[[-3.75,-6.5],[-3.75,6.5]],[[3.75,-6.5],[3.75,6.5]]],[[[-4.5,-4.5],[4.5,4.5]],[[4.5,-4.5],[-4.5,4.5]]]] as [number,number][][][]).entries()) lineIcon(job,122+i*32,0,path,16,subtle,1.9)
  job.add({x:curve([45.66,2786],[45.89,1304],[46.21,1134],[46.54,1051],[46.97,217],[47.22,23],[47.54,0],[48.08,-18],[48.82,2],[49.17,-76],[49.48,-817]),
    y:curve([45.66,1227],[45.96,55],[46.38,23],[46.96,-29],[47.38,-76*Y],[47.61,-146*Y],[48.47,-136*Y],[48.99,-137*Y],[49.48,-482*Y]),
    rz:curve([45.72,34],[46.22,-2],[46.87,4],[47.11,-2],[47.21,-1],[47.38,0],[48.87,0],[49.42,31]),
    scale:zoom([45.72,13.3],[46.17,9.6],[46.43,8.4],[46.87,5.33],[47.19,2.56],[47.49,2.49],[48.2,2.53],[48.85,2.64],[49.46,5.26])})
  const unasked=headline(schedule,'Schedule it.',102*Y,1034,blue,805)
  unasked.glyphs.stagger(e=>.35*Math.abs(e.u-.5),{x:curve([47.09,-622],[47.64,49],[48.16,0],[48.87,31],[49.27,1662]),y:curve([47.09,800],[47.56,57],[47.84,6],[48.76,-11],[49.33,-597]),rz:curve([47,-50],[47.51,0,0],[49.11,0],[49.47,38])})
  unasked.add({rz:curve([47.18,-16],[47.84,-6],[48.88,-2],[49.37,21])})
  cue(46.05,'notification-alert-soft',-9)
  cue(47.48,'move-spring',-9)
  cue(48.99,'reverse-whoosh-short-strong')

  const returnTrip=stage(17,lemon,sky,.7)
  const trailRoot=w.group({parent:returnTrip})
  const loop='Same thread.'
  const trackline=headline(trailRoot,loop,0,1022,blue)
  const strand=Array.from({length:152},(_,i):[number,number]=>{
    const u=i/151-.5
    return [u*3100,191*Math.sin(u*11)]
  })
  followPath(trackline,strand,curve([49.4,1.05],[49.72,.535],[50.21,.489],[50.49,.082],[51.1,-.8]),curve([49.41,1],[49.85,.11],[50.27,.22],[50.75,1]))
  trailRoot.add({scale:zoom([49.41,1.46],[49.75,1],[50.18,.95],[50.57,.82],[51.23,1.18]),rz:curve([49.4,16],[49.91,-9],[50.48,-22],[50.98,-94],[51.45,-146])})
  cue(49.412,'impact-heavy-firm')
  cue(50.26,'move-spin',-11)
  const helix=Array.from({length:59},(_,i):[number,number]=>[i*64-1856,114*Math.sin((i-29)*.37)])
  w.shape({parent:trailRoot,points:[helix],open:true,fill:'#00000000',stroke:blue,strokeWidth:18,y:199,trimTo:0}).add({trimTo:ease(49.61,50.68),trimFrom:ease(50.47,50.99)})
  const reel=w.group({parent:returnTrip})
  reel.add({y:curve([50.31,1408],[50.87,139],[51.16,-2],[51.67,-12],[52.071,-479*Y],[52.684,-492*Y],[52.941,-1962*Y]),rz:curve([50.26,-28],[50.93,-2],[51.69,-1],[52.15,2],[52.61,1],[52.931,-23]),
    scale:zoom([50.29,.57],[50.94,.98],[51.68,.97],[52.09,1.02],[52.61,.99],[52.94,1.29])})
  const texts=['Clear my Friday.','Keep my run.','Run kept.','Chart my week.','Here’s your chart.','Every Monday.','Scheduled.']
  for(const [i,copy] of texts.entries()){
    const mine=[0,1,3,5].includes(i)
    const t=[50.7,50.761,50.881,51.909,51.942,52.015,52.077][i]
    const {root:plane}=bubble(reel,copy,mine)
    live(plane,t-.51,Math.min(52.943,t+1.055))
    plane.set({x:mine?166:-166,y:(i-1)*159*Y,scale:3.2},0)
    plane.add({x:curve([t-.423,mine?1102:-1102],[t,11],[t+.87,mine?-9:18],[t+1.25,mine?-214:214]),ry:curve([t-.39,mine?73:-73],[t,0],[t+.9,mine?-5:5],[t+1.031,mine?-71:71]),z:curve([t-.49,-1350],[t,28],[t+.87,0],[t+1.036,-1248])})
    cue(t,'foley-card-touch',-11,.91+i*.027)
  }
  trail(returnTrip,52.21,53.19,-102,blue,76,-37)
  cue(52.49,'whoosh-fast-hard',-8)

  const grab=stage(18,ink,sky,-.56)
  const scroll=w.group({parent:grab})
  const copy=['Your','apps.','Your','call.']
  const colors=[sky,white,lemon,lemon]
  for(let i=0;i<copy.length;i++){
    const item=i===1 || i===3 ? script(scroll,copy[i],291*i*Y,625,colors[i]) : headline(scroll,copy[i],291*i*Y,805,colors[i])
    const hit=i<2?53.12:54.797
    live(item,hit-.32,hit+2.1)
    if(i<2) item.glyphs.stagger(e=>(i===1?-e.u:e.u)*.083,{x:curve([52.89,i===1?-1556:1556],[53.29,0,0],[54.18,0,0],[54.68,i===1?1708:-1546])})
    else item.glyphs.stagger(e=>.124*Math.abs(e.u-.42),{y:curve([54.22,430],[54.69,-27],[54.93,0,0]),rz:curve([54.2,-106],[54.61,8],[54.95,0,0],[56,0,0],[56.33,-36])})
  }
  scroll.add({y:curve([52.938,-294],[53.36,-152*Y],[54.02,-139*Y],[54.31,-171*Y],[54.67,-620*Y],[55.2,-727*Y],[55.83,-748*Y],[56.23,-714*Y],[56.62,-202*Y]),
    scale:zoom([52.94,1.26],[53.16,.94],[53.64,1.021],[54.16,1.054],[54.67,.93],[55.23,1],[55.98,1.12],[56.64,.35]),
    rz:curve([52.92,-21],[53.22,-7],[53.92,2],[54.31,7],[54.76,3],[55.33,-2],[56.083,-4],[56.53,-32])})
  const marks=trail(grab,55.43,56.31,-137,sky,31,3)
  marks.add({y:curve([55.48,422],[55.96,408],[56.35,385])})
  cue(52.943,'impact-deep-hard',-6)
  cue(53.76,'writing-marker-tick',-10)
  cue(54.71,'impact-medium-firm',-8)
  cue(55.65,'writing-marker-draw',-11)

  const sunset=stage(19,blue,sky,1.11)
  const logo=w.group({parent:sunset})
  const pad=box(logo,0,0,26,19,9.5,'#cee5ff')
  const last=headline(sunset,'agentica',155*Y,1025,white,760)
  last.add({rz:curve([56.57,13],[57.39,-6],[57.97,-2],[58.85,0,0],[60,-2]),y:curve([56.59,862],[57.07,426],[57.76,-1],[58.16,-14],[59.57,-37],[60,-49]),tracking:curve([57.48,.087],[58.21,-.006],[58.59,.01],[59.28,0,0])})
  last.glyphs.stagger(e=>.244*(1-e.u),{y:curve([57.11,507],[57.55,23],[57.79,0,0],[58.2,0,0],[58.43,-34],[58.71,0,0]),rz:curve([57.11,67],[57.57,-5],[57.88,0,0])})
  for(const i of [-1,0,1]){
    const spot=box(pad,i*5,0,3.8,3.8,1.9,jet)
    const t=56.58+.209*(i+1)
    spot.add({x:curve([t-.35,30],[t-.083,6],[t+.083,-1],[t+.32,0,0]),y:curve([t-.26,-73],[t+.012,1.6],[t+.172,-2],[t+.41,0,0],[58.03,0],[58.201,-2],[58.47,0,0],[59.21,0,0],[59.34+.065*i,-2.3],[59.58+.065*i,0,0]),scale:zoom([t-.24,5.5],[t+.01,.71],[t+.13,1.17],[t+.33,1])})
    cue(t,'tone-step-'+(i+2),-10)
  }
  logo.add({scale:zoom([56.24,88],[56.482,63],[56.71,40],[57.04,33.2],[57.43,15.2],[57.76,10.4],[58.28,11.91],[58.76,12.36],[59.25,10.86],[59.54,11.47],[60,11.75]),
    y:curve([56.24,-2534],[56.443,-327],[56.67,-3],[57.11,26],[57.69,-148*Y],[58.24,-176*Y],[59.19,-161*Y],[59.86,-182*Y],[60,-180*Y]),rz:curve([56.24,-68],[56.491,-27],[56.78,-7],[57.13,10],[57.61,1],[58.06,-4],[58.51,4],[59.14,-3],[59.91,0,0])})
  cue(56.471,'impact-light-firm')
  cue(57.43,'move-zoom-out',-11)
  cue(58.231,'sting-bright-short',-10)
  cue(59.39,'notification-message-in-soft',-11)
})
