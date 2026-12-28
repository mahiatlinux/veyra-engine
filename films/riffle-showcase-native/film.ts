import { contoursOf, film, type Actor } from '../../engine/index.ts'
import { curve, ease, envelope } from '../../engine/motion/signals.ts'
import { mixColor } from '../../engine/motion/color.ts'
import { glass } from '../../engine/glass.ts'
import atlas from './assets/native.json' with { type: 'json' }

const blue = '#3d86f7'
const ink = '#f5f5f5'
const grey = '#9e9e9e'
const night = '#030303'
const pearl = mixColor('#ffffff', blue, .095)

const water = `
vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 q = turn(.33-.17*day)*(p*0.001+vec2(dx,dy));
  q.y *= 1.31;
  float wave = .037*sin(q.y*5.+t*1.8)+.018*sin(q.x*6.-t*.8);
  float r = length(q)+wave;
  float a = 23.*r-6.8*t+3.1*sin(7.*r-2.5*t);
  float s = (.55*sin(a)+.27*sin(a*1.88-1.2*t)+.14*sin(a*3.2))*.65;
  vec2 slope = normalize(q+vec2(.00001))*s+vec2(wave,sin(q.x*3.+t)*.1);
  vec3 n = normalize(vec3(slope,1.));
  vec3 h = reflect(vec3(0.,0.,-1.),n);
  float gleam = smoothstep(.3,.85,dot(h,normalize(vec3(.8,-.3,.55))));
  float deep = smoothstep(-1.2,.6,h.y*.88+q.y+q.x*.22);
  float key = .042/(.052+abs(h.x-.45*h.y-.56));
  float flash = .032/(.04+abs(h.y+.24*h.x+.65));
  vec3 cool = mix(vec3(.012,.045,.21),vec3(.067,.37,.94),deep);
  cool += vec3(.11,.32,.34)*gleam + vec3(.25,.46,.55)*pow(key,1.4)+vec3(.26,.52,.74)*pow(flash,1.4);
  vec3 pale = mix(vec3(.5,.71,.98),vec3(.935,.973,1.),.42*deep+.53);
  pale += .07*gleam+.12*key+.25*flash;
  return vec4(mix(cool,pale,day),1.);
}`

const frame = `
vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  float a = p.y*.023+p.x*.009+sin(t*1.84);
  float f = sin(a)+.36*cos(a*2.18);
  float light = .08+.6*smoothstep(-1.,1.,f)+.42*exp(-7.*abs(f-.45));
  return vec4(light*vec3(.84,.91,1.),1.);
}`

export default film({
  title:'Rain check', duration:15, fps:60, seed:'rain-check', ground:'#092479',
  character:{arrive:.24, bounce:.025, front:.52, irregular:.08, mass:.34, phase:.7, ambient:.2},
  fonts:{headline:'anybody'}, grid:'grid.json', mode:'continuous', density:5,
  beats:[
    {name:'Blackout',from:0,to:1.56,idea:'Drop the last bars of reception into the phone.',words:'No signal?',focus:['question','bars'],carries:[]},
    {name:'Forecast',from:1.56,to:2.69,idea:'Chase the real rain suggestion past the split mark.',words:'Write a haiku about rain',focus:['idea','homeMark'],carries:['phone']},
    {name:'Draft',from:2.69,to:4.25,idea:'The suggestion slips into the open composer. Press the model name.',words:'Smart Instant',focus:['draft','smartName'],carries:['idea']},
    {name:'Dial',from:4.25,to:5.91,idea:'Lift the tuner free of the display and drag through all six stops.',words:'Think harder.',focus:['think','thumb','level'],carries:['phone']},
    {name:'Upstroke',from:5.91,to:7.16,idea:'Catch the change back in the composer. Send the line up the screen.',words:'Smart Max',focus:['send'],carries:['rail']},
    {name:'Meter',from:7.16,to:9.85,idea:'A haiku streams in on the offbeats.',words:'Rain taps on the glass. The city turns into drums. My shoes join the band.',focus:['bubble','poem'],carries:['bubble','phone']},
    {name:'Copy',from:9.85,to:10.74,idea:'One touch puts the verse on the clipboard.',words:'',focus:['check'],carries:['phone']},
    {name:'Local',from:10.74,to:12.31,idea:'Back out to the whole handset between two words.',words:'AI chat.',focus:['phone','ai','chat'],carries:['phone']},
    {name:'Here',from:12.31,to:13.48,idea:'The phone folds into punctuation.',words:'All on your phone.',focus:['allOn','yourPhone'],carries:['phone']},
    {name:'Split',from:13.48,to:15,idea:'One drop shears into the native mark.',words:'riffle',focus:['signature','wordmark'],carries:['period'],hold:true}
  ]
}, w => {
  const [W,H] = w.frame
  const tall = w.pick(false,true,false)
  const k = W / 1920
  const lift = tall ? -90 : 0
  w.camera.set({shutter:.31, shutterBoost:.51, grain:.032, fov:34},0)
  w.camera.add({shutterBoost:-.28},envelope(4.17,4.35,4.7))
  w.camera.add({shutterBoost:-.3},envelope(5.73,5.95,6.25))
  const sea = w.shape({id:'rain',order:-2,w:W+4,h:H+4,shader:water,uniforms:{dx:0,dy:0,day:0}})
  sea.add({
    dx:curve([0,-.16],[.9,.06],[1.7,.03],[3.6,.25],[4.59,-.5],[5.8,.05],[6.54,.48],[7.22,-.34],[10.29,.28],[11.3,0],[12.94,-.4],[13.9,.09],[15,.01]),
    dy:curve([0,.38],[1.35,-.18],[2.53,.06],[3.52,-.57],[5.73,-.25],[7.25,.55],[10.32,-.15],[11.22,.1],[12.75,-.17],[14.6,.02]),
    day:curve([1.21,0,0],[1.77,.95],[3.7,.82],[4.6,0],[5.75,.07],[6.42,.85],[7.2,.9],[9.7,.48],[10.7,.9],[11.3,0],[13.3,0],[13.79,1,0])
  })
  function art(id:string, key:keyof typeof atlas, parent:Actor, x:number, y:number, color=ink, scale=1) {
    const [left,top,width,height,pixels]=atlas[key]
    return w.shape({id,parent,x,y,image:'assets/native.png',region:[left,top,width,height],w:width/pixels,h:height/pixels,scale,duo:1,duoA:color,duoB:color})
  }
  function mark(id:string, parent:Actor,x:number,y:number,size:number,fill:string) {
    const g=w.group({id,parent,x,y,w:size,h:size})
    for (const sign of [-1,1]){
      const path=sign<0?'M1.11 47A40 40 0 0 1 80.89 47Z':'M19.11 53A40 40 0 0 0 98.89 53Z'
      w.shape({parent:g,x:.09*size*sign,y:.215*size*sign,w:.798*size,h:.37*size,points:contoursOf(path,.7978*size,146),fill})
    }
    return g
  }
  function headline(id:string, words:string, width:number, y:number, weight:number, wdth:number) {
    const line=w.text(words,{id,font:'headline',size:230,y:y+lift,color:ink,wght:weight,wdth,tracking:wdth < 72 ? .005 : -.026})
    line.set({scale:width/line.size(0)[0]},0)
    return line
  }
  const question=headline('question','No signal?',W*.84,tall?60:82,835,tall?71:95)
  question.glyphs.stagger(e=>.22*e.u,{
    y:curve([-.16,-580],[.04,-67],[.17,0,0]),
    rx:curve([-.15,-68],[.17,0,0]),
    x:curve([-.2,-240],[.17,0,0])
  })
  question.glyphs.stagger(e=>.14*(1-e.u),{
    y:curve([1,0,0],[1.17,42],[1.42,1200]),
    rz:curve([.99,0,0],[1.35,-24]),
    blur:curve([1.12,0,0],[1.37,11])
  })
  question.glyphs.add({wdth:8,sy:-.11},(t,e)=>envelope(.57,.74,.95)(t-.16*e.u))
  question.add({opacity:curve([1.21,0,0],[1.42,-1,0])})
  const bars=w.group({id:'bars',y:lift,melt:0})
  bars.add({melt:curve([.91,0,0],[1.23,74],[1.57,0,0])})
  for(let i=0;i<4;i++){
    const start=.54+.117*(3-i)
    const h=48+34*i
    w.shape({parent:bars,w:43,h,radius:22,fill:ink,x:(i-1.5)*59,y:-163-h/2})
      .add({
        y:curve([-.2+i*.022,-380],[.12+i*.035,0,0],[start,0,0],[start+.24,h/2-22],[1.41,163+h/2,0]),
        h:curve([start,0,0],[start+.24,44-h,0]),
        x:curve([.94,0,0],[1.43,(1.5-i)*59,0]),
        scale:curve([1.19,0,0],[1.5,5],[1.55,4])
      }).to({fill:night},{at:1.22,time:.12}).glide({opacity:0},{at:1.43,by:1.56})
  }

  const rig=w.group({id:'rig',y:lift,scale:0})
  const device=w.group({id:'phone',parent:rig,w:390,h:844})
  const display=w.group({parent:device,x:-195,y:-422})
  const close=w.pick(1,.675,.675)
  const z=curve(
    [1.24,.055,0],[1.48,.56],[1.79,w.pick(1.06,1.43,.98)],[1.95,w.pick(1.12,1.56,1.04)],
    [2.19,3.4*close],[2.48,7.08*close],[2.7,7.42*close],[3.02,2.46*close],[3.35,4.17*k],[3.62,4.39*k],
    [3.94,7.91*close],[4.24,8.1*close],[4.64,4.64*k],[5.19,4.07*k],[5.73,4.4*k],[5.98,4.12*k],
    [6.21,4.05*k],[6.45,8.31*close],[6.61,9.37*close],[6.92,2.73*close],[7.19,tall?3.32:6.65*close],[7.42,tall?3.47:6.57*close],
    [7.68,6.64*close],[8.35,6.25*close],[9.22,5.63*close],[9.78,5.46*close],[10.18,w.pick(16.2,4.28,4.5)],[10.42,w.pick(16.5,4.5,4.6)],
    [10.74,3.91*close],[11.09,w.pick(1.06,.925,.91)],[11.56,w.pick(.95,.854,.83)],[11.97,w.pick(1.09,.95,.9)],
    [12.51,.62*k],[12.92,.41*k],[13.46,.12*k])
  rig.add({
    scale:z,
    rz:curve([1.31,-47,0],[1.8,-7],[2.37,1.4],[2.64,0],[2.98,-9.5],[3.45,-1.5],[3.97,2],[4.6,-4],[5.55,1.3],[6.04,-6],[6.62,2.5],[6.86,11],[7.3,-2],[7.92,.3],[9.21,-.6],[9.77,.6],[10.22,-3.5],[10.77,9],[11.23,2],[11.87,-4],[12.5,12]),
    ry:curve([1.35,62,0],[1.8,-15],[2.58,2],[3,-14],[3.44,6],[4.15,1],[4.73,-7],[5.79,4],[6.63,-8],[6.95,18],[7.52,-4],[8.5,2],[9.68,0],[10.44,6],[10.89,-24],[11.44,7],[12,-9],[12.56,65]),
    rx:curve([1.42,22,0],[2.56,-2],[3.03,24],[3.45,6],[4,1],[4.72,-7],[5.55,3],[6.68,10],[7.02,-16],[7.61,1],[9.79,0],[10.86,-23],[11.55,4],[12.37,12])
  }).set({opacity:0},0).glide({opacity:1},{at:1.4,by:1.53})
  const aimX=curve([1.77,195,0],[2.57,195],[3.34,186],[3.59,173],[4,126],[4.24,122],[4.7,195],[5.77,195],[6.2,205],[6.53,347],[6.65,350],[6.87,211],[7.25,tall?225:255],[7.44,223],[7.69,127],[8.37,117],[9.4,136],[9.72,136],[10.12,w.pick(45,114,113)],[10.37,w.pick(41,111,113)],[11.16,195,0])
  const aimY=curve([1.78,422,0],[2.17,250],[2.5,303],[2.68,313],[3.04,528],[3.37,699],[3.93,710],[4.2,713],[4.72,670-126/(4.64*k)],[5.79,670-126/(4.64*k)],[6.2,693],[6.6,720],[6.96,362],[7.18,164],[7.45,170],[7.89,208],[8.35,231],[8.97,248],[9.37,239],[9.72,238],[10.18,w.pick(316,262,273)],[10.45,w.pick(316,263,272)],[11.05,422,0])
  device.add({x:t=>195-aimX(t),y:t=>422-aimY(t)})
  const casework=w.group({parent:display,x:195,y:422})
  casework.add({
    y:curve([4.25,0,0],[4.71,486,0],[5.8,486,0],[6.17,0,0]),
    scale:curve([4.22,0,0],[4.71,-.64,0],[5.79,-.64,0],[6.18,0,0]),
    rx:curve([4.19,0,0],[4.72,61,0],[5.78,61,0],[6.19,0,0]),
    opacity:curve([4.31,0,0],[4.61,-1,0],[5.82,-1,0],[6.1,0,0])
  })
  const front=w.group({parent:casework,x:-195,y:-422})
  w.shape({parent:casework,w:407,h:861,radius:46,fill:'#192032',elev:31,shade:'#00163a60',order:-5,z:-10})
  w.shape({parent:casework,w:405,h:859,radius:45,shader:frame,order:-4,z:-2})
  w.shape({parent:casework,w:401,h:855,radius:44,fill:'#07070b',stroke:'#05070a',strokeWidth:2.5,order:-3})
  w.shape({parent:casework,w:390,h:844,radius:39,fill:night,order:-2})
  const reflection=w.shape({parent:casework,w:390,h:844,radius:39,order:4,shader:`
  vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
    float u = uv.x-.84*uv.y + pass;
    float band = smoothstep(-.005,.02,u)*(1.-smoothstep(.01,.39,u));
    float strip = .45*smoothstep(.59,.61,u)*(1.-smoothstep(.61,.84,u));
    float rim = .042*exp(-15.*min(uv.x,1.-uv.x));
    return vec4(.54,.71,1.,rim+(band+strip)*.073);
  }`,uniforms:{pass:0}})
  reflection.add({pass:curve([1.5,-.63],[2.06,.38],[2.56,-.26],[3.24,.81],[4.51,-.4],[6.1,-.08],[6.84,.63],[7.9,-.29],[9.87,-.38],[10.34,.26],[11.25,-.1],[12.46,.96])})
  w.shape({parent:front,x:195,y:15,w:11,h:11,radius:6,fill:'#111218',stroke:'#262932',strokeWidth:.65})
  w.shape({parent:front,x:195,y:833,w:118,h:4.4,radius:2.2,fill:'#dfdfe2'})
  const home=w.group({parent:front})
  home.glide({opacity:0},{at:6.66,by:6.9})
  mark('headerMark',home,32.5,56,25,ink)
  art('brand','name',home,78.6,56)
  for(const side of [-1,1]){
    const x=330.75+24.25*side
    w.shape({parent:home,x,y:56,w:46,h:44,radius:22,corners:side<0?[1,.36,.36,1]:[.36,1,1,.36],fill:'#1c1c1c'})
    if(side<0) art('search','search',home,x,56)
    else art('private','secret',home,x,56)
  }
  mark('homeMark',home,195,253,88,'#343434').glide({opacity:0},{at:2.78,by:3.17})
  const nav=w.group({parent:home,x:195,y:786})
  w.shape({parent:nav,w:288,h:48,radius:24,fill:'#101012',stroke:'#252528',strokeWidth:.55})
  w.shape({parent:nav,w:72,h:48,radius:24,x:-108,fill:'#262628',stroke:'#ffffff15',strokeWidth:.65})
  mark('navMark',nav,-108,0,23,ink)
  art('chats','chats',nav,-36,0)
  art('models','library',nav,36,0)
  art('settings','sliders',nav,108,0)
  const deck=w.group({id:'deck',parent:front,x:195,y:700})
  deck.glide({opacity:0},{at:4.25,by:4.41}).glide({opacity:1},{at:5.91,by:6.12}).glide({y:762},{at:6.7,by:7.14})
  w.shape({parent:deck,w:374,h:100,radius:26,fill:'#1a1a1b',smooth:0,stroke:'#ffffff17',strokeWidth:.6})
  art('plus','plus',deck,-161,24)
  art('ask','ask',deck,-118,-22,grey).glide({opacity:0},{at:2.86,by:3.05}).glide({opacity:1},{at:6.7,by:6.97})
  const name=w.group({parent:deck,x:-129,y:24,scale:.75})
  art('smartName','smart',name,32.55,0)
  art('instantName','instant',name,109.9,0,grey).set({opacity:0},5.9)
  art('maxName','max',name,95.7,0,grey).set({opacity:0},0).set({opacity:1},5.9)
  name.add({scale:-.042,y:1.3},envelope(4.1,4.25,4.38))
  const send=w.group({id:'send',parent:deck,x:161,y:24})
  send.add({scale:-.14},envelope(6.47,6.6,6.8))
  w.shape({parent:send,w:40,h:40,radius:20,scale:.9,fill:'#292929'})
    .to({scale:1,fill:ink},{at:3.07,time:.14}).to({scale:.9,fill:'#292929'},{at:9.28,time:.15})
  art('arrow','send',send,0,0,'#5c5c5e').to({duoA:'#0a0a0a',duoB:'#0a0a0a'},{at:3.07,time:.15})
    .glide({y:-19,opacity:0},{at:6.6,by:6.76}).set({y:16,duoA:'#5c5c5e',duoB:'#5c5c5e'},9.32).glide({y:0,opacity:1},{at:9.32,by:9.57})
  w.shape({parent:send,w:11,h:11,radius:2.5,opacity:0,fill:night}).glide({opacity:1},{at:6.76,by:6.82}).set({opacity:0},9.32)

  const source=w.group({parent:home,x:195,y:335,w:200,h:25})
  const slot=w.group({parent:deck,x:-70,y:-22,w:188,h:23.5})
  const falling=w.transfer(source,slot,{id:'rainfall',w:200,h:25,at:2.705,by:3.34,arc:[-70,-34,92]})
  falling.set({order:2},0)
  const idea=art('idea','idea',falling,0,0,grey)
  idea.add({scale:-.035},envelope(2.58,2.69,2.87)).to({duoA:ink,duoB:ink},{at:2.75,time:.15}).glide({opacity:0},{at:3.23,by:3.33})
  const bubble=w.group({id:'bubble',parent:front,w:208,h:44,x:270,y:132})
  w.shape({parent:bubble,w:208,h:44,radius:22,fill:'#1f1f1f',scale:.58,opacity:0})
    .glide({opacity:1,scale:1},{at:7.04,by:7.16,bias:.88})
  const flight=w.transfer(slot,bubble,{id:'flight',w:188,h:23.5,toRegion:[14,10.75,180,22.5],at:6.67,by:7.16,arc:[94,-24,100]})
  flight.set({order:2},0).add({opacity:curve([4.23,0,0],[4.39,-1,0],[6.01,-1,0],[6.17,0,0])})
  art('draft','draft',flight,0,0).set({opacity:0},0).glide({opacity:1},{at:3.23,by:3.33}).glide({opacity:0},{at:7.16,by:7.22})
  art('sent','sent',bubble,0,0).set({opacity:0},0).glide({opacity:1},{at:7.16,by:7.22})

  const tuner=w.group({parent:display,x:195,y:678,opacity:0,scale:.74})
  tuner.glide({opacity:1,scale:1},{at:4.28,by:4.67,bias:.82}).glide({opacity:0,scale:.78},{at:5.82,by:6.08})
  const level=w.group({id:'level',parent:tuner,y:-36})
  const pill=w.shape({parent:level,w:126,h:48,radius:24,fill:night,elev:6,shade:'#0205115b'})
  const step=curve([4.81,0,0],[5.15,1.7],[5.36,3.4],[5.59,4.72],[5.72,5,0])
  const stops=['instant','light','medium','high','extra','max'] as const
  const stopAt=(t:number)=>Math.round(step(Math.round(t*60)/60))
  const offset=(t:number)=>atlas[stops[stopAt(t)]][2]/24
  pill.add({w:t=>2*offset(t)})
  art('model','smart',level,-18,0).add({x:t=>-offset(t)})
  stops.forEach((key,i)=>{
    art('setting'+i,key,level,23.5,0,grey).add({opacity:t=>stopAt(t)===i?0:-1})
  })
  art('expand','chevron',level,42,0,grey).add({x:offset})
  w.shape({parent:tuner,x:143,y:-36,w:44,h:44,radius:22,fill:night})
  art('reset','reset',tuner,143,-36,'#5c5c5e').to({duoA:ink,duoB:ink},{at:5,time:.06})
  const track=w.group({parent:tuner,y:27})
  w.shape({id:'rail',parent:track,w:334,h:70,radius:35,fill:'#333335',stroke:'#56565c',strokeWidth:.65,elev:9,shade:'#040c2d75'})
  const slide=(t:number)=>52.4*step(t)
  const mask=w.shape({parent:track,w:310,h:48,radius:24,hidden:true})
  w.shape({parent:track,w:310,h:48,radius:24,x:-262,fill:blue,clip:mask}).add({x:slide})
  for(let i=0;i<6;i++){
    const x=-131+52.4*i
    w.shape({parent:track,x,w:12,h:12,radius:6,fill:'#6b6b6e'}).add({opacity:t=>stopAt(t)>=i?-1:0})
    w.shape({parent:track,x,w:12,h:12,radius:6,fill:'#ffffff80'}).add({opacity:t=>stopAt(t)>=i?0:-1})
  }
  const thumb=w.shape({id:'thumb',parent:track,x:-131,w:40,h:40,radius:20,fill:'#ffffff'})
  thumb.add({x:slide,scale:curve([4.68,0,0],[4.84,.06,0],[5.63,.06,0],[5.89,0,0])})
  const think=headline('think','Think harder.',W*.66,tall?-235:-283,785,tall?80:92)
  think.glyphs.stagger(e=>.18*e.u+.14*e.word,{
    y:curve([4.19,-410,0],[4.54,0,0]),rx:curve([4.19,76],[4.53,0,0]),
    opacity:curve([4.29,-1,0],[4.48,0,0])
  })
  think.glyphs.add({sy:.19,y:-18},(t,e)=>envelope(4.7,4.9,5.18)(t-.73*e.u))
  think.glyphs.stagger(e=>.14*e.u,{x:curve([5.58,0,0],[5.93,740]),opacity:curve([5.64,0,0],[5.87,-1,0])})

  const header=w.group({parent:front,x:195,y:56,opacity:0})
  header.glide({opacity:1},{at:6.85,by:7.17})
  for (const [x,width] of [[-161,44],[0,217],[161,44]]) w.shape({parent:header,x,w:width,h:44,radius:22,fill:'#1d1d1d'})
  art('thread','title',header,0,0)
  art('back','back',header,-161,0)
  art('compose','compose',header,161,0)
  const poem=w.group({id:'poem',parent:front,x:16,y:184,w:208,h:145,opacity:0})
  poem.glide({opacity:1},{at:7.12,by:7.33})
  art('thinking','thinking',poem,31.8,0,grey).glide({opacity:0,y:-4},{at:7.685,by:7.78})
  art('thought','thought',poem,56.8,4,grey).set({opacity:0},0).glide({opacity:1,y:0},{at:7.74,by:7.835})
  art('fold','chevron',poem,76,0,'#737373',.94).glide({x:125},{at:7.74,by:7.85})
  const verses=['first','second','last'] as const
  verses.forEach((key,i)=>{
    const y=37+i*25.5
    const width=atlas[key][2]/atlas[key][4]
    const x=width/2-1.6
    const at=[7.81,8.345,8.89][i]
    w.shape({id:'verse'+i,parent:poem,x,y,image:'assets/native.png',region:atlas[key].slice(0,4),w:width,h:atlas[key][3]/atlas[key][4],duo:1,duoA:ink,duoB:ink,
      uniforms:{head:0},shader:`
        vec4 paint(vec4 c,vec2 uv,vec2 p,float t) {
          return vec4(c.rgb,c.a*(1.-smoothstep(head-.2,head,uv.x)));
        }`
    }).glide({head:1.2},{at,by:at+.434,bias:.9})
  })
  const actions=w.group({parent:poem,x:10,y:126,opacity:0})
  actions.glide({opacity:1,y:119},{at:9.29,by:9.53})
  art('refresh','refresh',actions,36,0,'#737373')
  const copy=art('copy','copy',actions,0,0,'#737373')
  copy.add({scale:-.18},envelope(10.02,10.18,10.34)).set({opacity:0},10.175)
  art('check','check',actions,0,0,'#737373').set({opacity:0},0).glide({opacity:1},{at:10.17,by:10.214})
    .set({scale:.8},10.18).glide({scale:1},{at:10.18,by:10.34}).set({opacity:0},11.58)
  copy.set({opacity:1},11.58)
  function ripple(parent:Actor, x:number, y:number, at:number, r:number) {
    const wave=w.group({parent,x,y,order:3})
    for (let i=0;i<2;i++){
      const start=at+i*.048
      const end=start+.395-i*.06
      const radius=r*(1-i*.24)
      const reach=ease(start-.03,end,.55)
      const strength=envelope(start-.037,start+.03,end)
      w.shape({parent:wave,w:60,h:60,radius:30,stroke:i===0?blue:pearl,strokeWidth:i===0?1.3:.6,fill:'#277aff0b',opacity:0})
        .add({opacity:t=>.72*strength(t),scale:t=>radius/30*(.3+.7*reach(t))-1})
    }
  }
  ripple(home,267,335,2.69,40)
  ripple(deck,-63,24,4.25,41)
  ripple(send,0,0,6.6,43)
  ripple(actions,0,0,10.18,22)

  for (const [i,at] of [1.79,2.08,7.83,8.39,8.95,10.98,11.13].entries()){
    const edge=[-.319,.346,.439,-.484,.432,.13,-.17][i]
    const size=[149,97,61,88,132,103,154][i]*k
    const left=edge<0
    const sign=left?-1:1
    const rain=glass(w,{id:'drop'+i,radius:size,night:i<2?.84:.16,lean:.3*sign,phase:1.4*i,profile:2.5,depth:.79,refraction:.77,softness:.85,tiltX:.1,tiltY:.05,order:i>=5?-1:1,fill:pearl})
    rain.add({
      opacity:curve([at-.49,-1,0],[at-.21,0,0],[at+.19,0,0],[at+.42,-1,0]),
      x:curve([at-.51,W*edge+sign*99],[at,W*edge],[at+.5,W*edge-sign*53]),
      y:curve([at-.51,-.78*H],[at,-.053*H],[at+.25,.23*H],[at+.47,.72*H]),
      tiltY:curve([at-.42,-1.15],[at+.42,1.1]),
      sy:curve([at-.46,.35],[at,.02],[at+.42,.27])
    })
  }
  const ai=headline('ai','AI',W*w.pick(.229,.31,.20),tall?-525:0,815,124)
  const chat=headline('chat','chat.',W*w.pick(.291,.49,.266),tall?520:0,807,tall?91:68)
  ai.set({x:tall?0:-W*.301},0)
  chat.set({x:tall?0:W*.311},0)
  for(const [i,line] of [ai,chat].entries()){
    line.glyphs.stagger(e=>i*.18+.09*e.u,{
      x:curve([10.48,(i?-1:1)*-750,0],[10.97,0,0]),
      ry:curve([10.49,80],[11.09,0,0]),
      opacity:curve([10.62,-1,0],[10.93,0,0]),
      y:curve([11.71,0,0],[12.12,i?880:-880])
    })
    line.glide({opacity:0},{at:11.93,by:12.25})
  }
  const all=headline('allOn','All on',W*.48,-147,860,113)
  const phone=headline('yourPhone','your phone',W*.785,117,835,89)
  const endX=W*.393
  const endY=117+53*k
  rig.add({x:curve([11.83,0,0],[12.54,endX,0],[13,endX,0],[13.62,-181*k,0]),
    y:curve([11.83,0,0],[12.57,endY,0],[12.98,endY,0],[13.62,0,0])})
  rig.glide({opacity:0},{at:12.46,by:12.69})
  for(const [i,line] of [all,phone].entries()){
    line.glyphs.stagger(e=>.08*i+.22*e.u,{
      x:curve([11.81,-1050],[12.2,0,0],[13,0,0],[13.39,-1170]),
      rz:curve([11.81,-23],[12.31,0,0]),
      opacity:curve([11.79,-1,0],[12.12,0,0],[12.97,0,0],[13.32,-1,0])
    })
  }
  phone.set({x:-W*.031},0)
  const signatureScale=k*w.pick(1,1.35,1.25)
  const period=w.group({id:'period',y:lift,melt:0,order:3})
  period.add({x:curve([12.42,endX,0],[13.06,endX,0],[13.56,-246*signatureScale,0]),
    y:curve([12.42,endY,0],[12.95,endY,0],[13.24,-226*k],[13.56,0,0]),
    melt:curve([12.48,0,0],[13.26,66*k],[13.55,0,0])})
  for (const i of [-1,0,1]){
    const diameter=64*k
    w.shape({parent:period,w:diameter,h:diameter,fill:ink,radius:diameter/2,opacity:0})
      .glide({opacity:1},{at:12.47,by:12.68}).glide({opacity:0},{at:13.53,by:13.6})
      .add({x:72*i*k,y:41*i*k},envelope(13.08,13.27,13.48))
      .add({scale:3.07*signatureScale/k-1},envelope(13.26,13.55,13.8))
      .to({fill:night},{at:13.36,time:.13})
  }
  const signature=w.group({id:'signature',y:lift,scale:signatureScale})
  const emblem=mark('emblem',signature,-246,0,229,night)
  emblem.set({opacity:0},0).glide({opacity:1},{at:13.52,by:13.59})
  emblem.family().add({x:(t,e)=>(1-2*e.u)*33*envelope(13.56,13.665,13.88)(t)})
  art('wordmark','name',signature,371,0,night,9.1).set({opacity:0},0)
    .glide({opacity:1,x:131},{at:13.57,by:13.92,bias:.68})
  signature.add({rz:curve([13.57,0],[13.66,-5],[13.87,0,0]),scale:.04},envelope(13.57,13.72,14.31))
  w.cue(.342,'props-drip',{gain:-8}).cue(.672,'click-rocker-soft',{gain:-10})
    .cue(1.17,'swipe-medium-firm',{gain:-7}).cue(1.792,'impact-deep-soft',{gain:-8})
    .cue(2.69,'click-tap-medium',{gain:-5}).cue(2.85,'whoosh-fast-medium',{gain:-11})
    .cue(3.35,'foley-glass-touch',{gain:-7}).cue(4.25,'click-button-soft',{gain:-4})
    .cue(4.48,'transform-grow',{gain:-12}).cue(4.81,'foley-glass-slide',{gain:-8})
  for (let i=0;i<5;i++){
    let t=4.81
    while(step(t)<i+.5)t+=.001
    w.cue(t,'click-toggle-soft',{rate:.91+i*.056,gain:-9})
  }
  w.cue(5.712,'impact-light-firm',{gain:-10}).cue(5.92,'swipe-fast-soft',{gain:-7})
    .cue(6.6,'click-tap-firm',{gain:-4}).cue(6.78,'zip-out-soft',{gain:-9})
    .cue(w.beat(16),'pop-small-out',{gain:-10}).cue(7.832,'props-drip',{gain:-12})
    .cue(8.392,'props-drip',{gain:-12,rate:1.07}).cue(w.beat(20),'props-drip',{gain:-10,rate:1.14})
    .cue(10.18,'click-snap-medium',{gain:-6}).cue(10.55,'reverse-whoosh-short-soft',{gain:-9})
    .cue(11.08,'impact-deep-soft',{gain:-8}).cue(11.97,'swish-hard',{gain:-10})
    .cue(12.54,'pop-medium-bubble',{gain:-8}).cue(13.24,'foley-glass-slide',{gain:-9})
    .cue(13.77,'props-drip',{gain:-6,rate:.9})
})
