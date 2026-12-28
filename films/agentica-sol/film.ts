import { film, ramp, type Actor } from '../../engine/index.ts'
import { pointer } from '../../engine/pointer.ts'
import timing from './beats.json' with { type: 'json' }

const ink = '#0d0d0d'
const paper = '#f4f5f8'
const ice = '#cee5ff'
const b = (n: number) => n * 15 / 32
const cutIn = b(4)
const send = b(8)
const change = b(12)
const inkIn = b(15)
const thumb = b(17)
const exhibit = b(20)
const finish = b(26)

function eased(t: number, from: number, to: number) {
  const u = ramp(from, to)(t)
  return u*u*(3-2*u)
}

function out(t: number, from: number, to: number) {
  return 1 - (1-ramp(from,to)(t))**4
}

const grain = `
vec4 paint(vec4 base, vec2 uv, vec2 p, float t) {
  float n = hash21(p*2.) + noise2(p*.48) - 1.;
  return vec4(base.rgb+n*.055, base.a);
}`

const vinyl = `
vec4 paint(vec4 base, vec2 uv, vec2 p, float t) {
  vec2 pos = uv*2.-1.;
  float r = length(pos);
  float a = atan(pos.y,pos.x)-.46+.095*sin(t*2.2);
  float spec = pow(abs(cos(a)),28.)*.8 + .09*pow(abs(cos(a+.7)),9.);
  spec += .48*pow(abs(cos(a-1.67)),12.);
  float groove = sin(r*1590.) * (1.-smoothstep(.002,.006,fwidth(r)));
  float track = smoothstep(.92,.995,fract(r*6.));
  float v = .06 + (.44+groove*.12+track*.18)*spec + groove*.026 + .045*noise2(vec2(r*184.,.1));
  v += .12*smoothstep(.978,.997,r);
  return vec4(vec3(.005,.009,.018)+vec3(.77,.84,1.)*v,1.);
}`

const eclipse = `
vec4 paint(vec4 base, vec2 uv, vec2 p, float t) {
  vec2 at = (uv-vec2(.495,.554))*2.;
  float grain = hash21(floor(p*.8))-.5;
  float haze = noise2(p*.42)-.5;
  float dust = noise2(p*.032)-.5;
  float r = length(at);
  float angle = atan(at.y,at.x);
  vec3 paper = vec3(.998,.938,.812);
  vec3 ember = vec3(1.,.272,.012);
  vec3 lava = vec3(.64,.085,.012);
  vec3 dark = vec3(.05,.037,.034);
  float raw = r + .005*haze + .003*dust;
  float light = .5+.5*cos(angle+2.32);
  float halo = exp(-max(0.,raw-.529)*(1.6+7.*light));
  float ink = .194*grain+.124*haze+.072*dust;
  vec3 c = mix(ember,paper,clamp(.18+raw*.9+.35*at.y - 1.42*halo + ink,0.,1.));
  c = mix(c,lava,pow(halo,1.3)*.74);
  float edge = (raw-.545)*7.5 + light*1.13 + ink;
  vec3 body = mix(dark,ember,smoothstep(.01,1.1,edge));
  body = mix(body,paper,smoothstep(1.01,1.1,edge));
  c = mix(c,body,1.-smoothstep(.543,.548,raw));
  float ring = abs(length(vec2((at.x*.897-at.y*.442), (at.x*.442+at.y*.897)*4.1))-.928);
  float line = max(fwidth(ring),.001);
  c = mix(c,paper,(1.-smoothstep(.008,.008+line,ring))*step(-.1,at.y+.49*at.x));
  c += (.084*grain+.024*haze+.023*dust);
  return vec4(c,1.);
}`

export default film({
  title: 'agentica / Orbit', duration: 15, fps: 60, seed: 'sol-orbit', ground: paper,
  character: { arrive: .34, bounce: 0, front: .35, irregular: 0, mass: 0, phase: 0, ambient: 0 },
  fonts: { sans: 'hostgrotesk', serif: 'newsreader-italic', cover: 'archivo' },
  mode: 'montage', density: 4, beats: timing.beats, grid: 'grid.json',
  cuts: [cutIn, send, change, inkIn, thumb, exhibit, finish],
}, w => {
  const [width,height] = w.frame
  const wide = width > height
  const labelSize = w.pick(1,.86,.77)
  const ui = w.pick(4.83,2.86,2.9)
  const layer = (from: number,to: number) => w.group({opacity:0}).set({opacity:1},from).set({opacity:0},to)
  const image = (id:string,parent:Actor,wid:number,h:number,x=0,y=0,name=id) =>
    w.shape({id:name,parent,w:wid,h,x,y,image:'assets/'+id+'.png'})
  const macro = layer(0,cutIn)
  const disc = w.group({parent:macro,scale:labelSize})
  disc.add({
    scale:t=>.32*(1-out(t,-.07,.61))+.12*(1-ramp(0,cutIn)(t))+9*ramp(1.54,cutIn)(t)**4,
    rz:t=>-60*(1-out(t,-.09,.77))+9*(t-1)-26*ramp(1.45,cutIn)(t)**3,
    x:t=>220*(1-out(t,-.1,.65)),y:t=>-190*(1-out(t,-.09,.67)),
  })
  w.shape({id:'record',parent:disc,w:3370,h:3370,radius:1685,shader:vinyl})
  w.shape({parent:disc,w:1340,h:1340,radius:670,fill:ice,shader:grain})
  const text = w.text('Text',{parent:disc,font:'sans',size:356,wght:700,tracking:-.019,y:-178,color:ink})
  const agent = w.text('your agent.',{id:'agent',parent:disc,font:'serif',size:219,wght:490,tracking:-.031,y:167,color:ink})
  text.add({y:t=>-77*eased(t,1.57,cutIn)})
  text.glyphs.add({x:(t,e)=>-146*(1-out(t,-.08+.022*e.i,.55+.022*e.i)),opacity:(t,e)=>-1+out(t,-.16+.032*e.i,.19+.02*e.i)})
  agent.glyphs.add({y:(t,e)=>160*(1-out(t,.27+.032*e.i,.87+.032*e.i)),opacity:(t,e)=>-1+out(t,.27+.032*e.i,.5+.032*e.i)})
  w.shape({parent:disc,w:37,h:37,radius:19,fill:ink,order:5})
    .add({scale:t=>2.63*ramp(1.54,cutIn)(t)**3,sy:t=>.13*ramp(1.54,cutIn)(t)**4})
  w.shape({parent:disc,w:27,h:27,radius:13.5,fill:'#ffffff',order:6})
    .add({scale:t=>-1+3.63*ramp(1.54,cutIn)(t)**4,sy:t=>.13*ramp(1.54,cutIn)(t)**4})
  for(const y of [-391,372]){
    w.shape({parent:disc,y,w:810,h:2,fill:ink}).add({sx:t=>-1+out(t,.14,.76)})
  }
  for(const x of [-44,0,44]){
    w.shape({parent:disc,x,y:-460,w:28,h:28,radius:14,fill:ink}).add({scale:t=>-1+out(t,.3+x*.002,.62+x*.002)})
  }
  w.text('33 1/3',{parent:disc,y:443,font:'sans',size:38,wght:570,tracking:.01,color:ink})

  const input = layer(cutIn,send)
  const orbitX = 47.4
  const composer = w.group({parent:input})
  const typing = (t:number) => out(t,cutIn+.035,2.67)
  const push = (t:number) => eased(t,2.94,3.51)
  composer.add({
    scale:t=>-1+ui*(1+.065*(1-eased(t,cutIn,2.95))+w.pick(14.2,13.1,12.2)*(1-typing(t))**2+1.93*push(t)),
    rz:t=>-7*(1-typing(t))+5.5*push(t),
    x:t=>-composer.num('scale',t)*(orbitX*(1-typing(t))+141*push(t)),
    y:t=>-124*push(t)+353*(1-typing(t))**3
  })
  image('composer',composer,434,144)
  const depressed = (t:number)=>eased(t,3.57,3.64)-eased(t,3.707,3.79)
  image('send',composer,40,40,145,0,'submit').add({scale:t=>-.14*depressed(t)})
  const positions = [54.24,61.48,71.73,75.16,82.22]
  const taps = [1.875,2.075,2.196,2.289,2.38]
  function atCaret(t:number) {
    return positions[taps.findLastIndex(time=>time<=Math.max(cutIn,t))]
  }
  w.shape({parent:composer,w:1,h:23,y:1,fill:'#ffffff'})
    .add({x:t=>(86+atCaret(t))/2,w:t=>85-atCaret(t)}).set({opacity:0},2.38)
  w.shape({parent:composer,y:1,w:1.1,h:19,radius:.55,fill:'#3777e6'}).add({x:t=>atCaret(t)+1.24}).set({opacity:0},2.88)
  taps.forEach((time,i)=>w.cue(time,'keyboard-letter-soft',{gain:-9+i%3}))

  const arrow=pointer(w,{id:'send',kind:'arrow',size:21,parent:composer,elev:1.7,fill:'#101116',pressure:depressed})
  arrow.add({
    opacity:t=>-1+out(t,3.18,3.39),x:t=>148-76*(1-eased(t,3.07,3.57)),y:t=>5+147*(1-out(t,3.12,3.59)),
    rz:t=>-4-12*(1-eased(t,3.18,3.56))
  })

  const chat = layer(send,change)
  const thread = w.group({parent:chat})
  const message = image('request',thread,234,48,52,-50)
  const read = image('read',thread,82,12,116,-15)
  const blue = image('idea',thread,130,48,-103,39)
  message.add({scale:t=>-.48+.48*out(t,send,4.07),y:t=>118*(1-out(t,send,4.1))})
  read.add({opacity:t=>-1+eased(t,4.02,4.19),y:t=>-4*(1-out(t,4.02,4.26))})
  blue.add({opacity:t=>-1+out(t,4.53,4.65),scale:t=>-.52+.52*out(t,4.53,4.91),x:t=>-40*(1-out(t,4.53,4.91)),y:t=>22*(1-out(t,4.53,4.91))})
  const cross = (t:number)=>eased(t,4.33,4.94)
  thread.add({
    scale:t=>-1+ui*(1.28+w.pick(.41,.43,.4)*cross(t)+w.pick(.56,.32,.26)*eased(t,4.78,5.47)),
    x:t=>ui*(-64+w.pick(239,227,220)*cross(t)+w.pick(56,36,29)*eased(t,4.83,5.51)),
    y:t=>ui*(64-144*cross(t)+481*ramp(5.41,5.69)(t)**4)
  })

  w.all(message,read).add({y:t=>-w.pick(40,153,96)*eased(t,4.37,4.87)})
  const interrupt=layer(change,inkIn)
  const work=image('work',interrupt,200,140)
  work.add({
    scale:t=>-1+ui*(1.56+1.73*(1-out(t,change,5.99))-.56*eased(t,6.05,6.42)),
    y:t=>-588*(1-out(t,change,6.04))-w.pick(216,227,201)*eased(t,6.02,6.4)-512*eased(t,6.62,7.02)
  })
  const edit=image('orange',interrupt,160,48)
  const zoomEdit=(t:number)=>eased(t,6.62,7.074)
  const editScale=(t:number)=>ui*(1.4+w.pick(2.2,1.86,1.6)*zoomEdit(t))
  edit.add({
    scale:t=>-1+editScale(t)*(.49+.51*out(t,6.11,6.5)),
    y:t=>w.pick(145,167,115)+660*(1-out(t,6.1,6.51))-120*zoomEdit(t),
    x:t=>201*(1-out(t,6.11,6.57))-24*editScale(t)*zoomEdit(t),
    rz:t=>-4*zoomEdit(t),opacity:t=>-1+out(t,6.11,6.2)
  })

  const changeInk=layer(inkIn,thumb)
  w.shape({parent:changeInk,w:width+8,h:height+8,fill:'#ff5319',shader:grain})
  const hue=w.text('orange.',{id:'color',parent:changeInk,font:'serif',wght:480,color:ink,size:398,tracking:-.015})
  hue.add({scale:t=>-1+w.pick(1.285,.696,.668)*(1.04-.04*out(t,inkIn,7.4)+3*eased(t,7.68,8.05)),rz:t=>-6-10*ramp(inkIn,thumb)(t)})
  hue.glyphs.add({y:(t,e)=>93*Math.sin(e.u*5.3+(t-inkIn)*7),x:(t,e)=>12+178*(1-out(t,inkIn-.02+e.u*.11,7.42+e.u*.11))})

  function artwork(parent:Actor,id:string) {
    const art = w.shape({parent,id,w:800,h:800,shader:eclipse})
    w.text('Orbit',{parent:art,font:'cover',size:216,align:'left',x:-363,y:-278,wght:760,wdth:95,tracking:-.045,color:ink})
    w.text('STEREO',{parent:art,font:'sans',size:18,align:'right',x:359,y:-340,wght:690,tracking:.065,color:ink})
    w.text('33 1/3 RPM',{parent:art,font:'sans',size:18,align:'right',x:359,y:-315,wght:540,tracking:.025,color:ink})
    w.shape({parent:art,w:718,h:2,y:-177,fill:ink})
    for(let i=0;i<7;i++){
      w.shape({parent:art,w:64,h:35,radius:18,stroke:ink,strokeWidth:2.4,fill:'#ffffff00',x:-325+i*10,y:335,rz:-61})
    }
    w.text('SOL   001',{parent:art,font:'sans',size:18,align:'right',x:359,y:344,wght:660,tracking:.075,color:ink})
    return art
  }
  const delivery=layer(thumb,exhibit)
  const response=w.group({parent:delivery})
  const card=w.group({parent:response,id:'cover',x:-68,y:58,scale:.25})
  const received=artwork(card,'thumbnail')
  received.set({radius:80},0)
  image('orange',response,160,48,88,-125,'sentEdit')
  image('read',response,82,12,118,-89,'secondRead')
  const reading=(t:number)=>out(t,thumb,8.49)
  response.add({
    scale:t=>-1+ui*(w.pick(.65,1.015,.856)+w.pick(.44,.142,.26)*(1-reading(t))+.029*(t-thumb)+w.pick(.014,.036,.056)*eased(t,8.93,9.35)),
    x:t=>ui*(w.pick(16,1,2)-w.pick(16,10,12)*(1-reading(t))+w.pick(32,3,1)*eased(t,8.58,9.22)),
    y:t=>ui*(w.pick(14,-28,-2)+83*(1-reading(t))-w.pick(2,48,5)*eased(t,8.54,9.21))
  })
  card.add({
    scale:t=>-.226*(1-out(t,thumb,8.42))-.009*(eased(t,9.215,9.29)-eased(t,9.35,9.46)),
    opacity:t=>-1+out(t,thumb,8.11),y:t=>80*(1-out(t,thumb,8.42)),x:t=>-39*(1-out(t,thumb,8.42))
  })
  pointer(w,{id:'open',parent:response,kind:'arrow',size:25,fill:'#121213',elev:1.7,pressure:t=>eased(t,9.21,9.28)-eased(t,9.34,9.42)})
    .add({opacity:t=>-1+out(t,8.77,8.97),x:t=>-26+184*(1-eased(t,8.67,9.2)),y:t=>74+340*(1-out(t,8.695,9.25)),rz:t=>-9*(1-eased(t,8.69,9.23))})

  const gallery = layer(exhibit,finish)
  w.shape({parent:gallery,w:width+8,h:height+8,fill:'#ff5014',shader:grain})
  const pack = w.group({parent:gallery})
  const reveal=(t:number)=>out(t,exhibit-.006,10.52)
  const sleeve=w.group({parent:pack})
  const pull = (t:number)=>eased(t,10.35,11.34)
  const close = (t:number)=>ramp(11.69,finish)(t)**3
  const split=w.pick(321,308,250)
  const dx=wide?split:0
  const dy=wide?0:split
  pack.add({
    scale:t=>-1+w.pick(1.11,1.07,1.04)+(wide?2.6:2.3)*(1-reveal(t))-w.pick(.104,.093,.351)*pull(t)+1.64*close(t),
    x:t=>-83*(1-reveal(t))-14*pull(t)-dx*close(t)*2.64,
    y:t=>-24*(1-reveal(t))-dy*close(t)*2.65,
    rz:t=>-29*(1-reveal(t))+2.5*(1-pull(t))-7*pull(t)+15*close(t),
  })
  const plate = w.group({parent:pack,order:-1})
  plate.add({x:t=>dx*pull(t),y:t=>dy*pull(t),scale:t=>-.12+.11*pull(t)})
  const album = w.shape({id:'disc',parent:plate,w:800,h:800,radius:400,shader:vinyl,elev:37,shade:'#311008aa'})
  const label=w.group({parent:album})
  label.add({rz:t=>202*(t-11.32)+205*close(t)})
  w.shape({parent:label,w:258,h:258,radius:129,fill:'#ff5007',shader:grain})
  w.shape({parent:label,w:238,h:238,radius:119,strokeWidth:2,stroke:ink,fill:'#ffffff00'})
  w.text('Orbit',{parent:label,font:'cover',size:48,wght:820,tracking:-.065,y:-62,color:ink})
  w.text('SOL   001',{parent:label,font:'sans',size:16,wght:690,tracking:.08,y:74,color:ink})
  w.shape({parent:label,w:20,h:20,radius:10,fill:ink}).add({scale:t=>31*close(t)**2})
  sleeve.add({x:t=>-dx*pull(t)-1350*close(t)*(wide?1:0),y:t=>-dy*pull(t)-1350*close(t)*(wide?0:1),rz:t=>5*pull(t)-13*close(t)})
  const art=artwork(sleeve,'art')
  art.set({elev:54,shade:'#301108b5'},exhibit)
  w.shape({parent:sleeve,w:2,h:800,x:-397,fill:'#ffffff76'})
  w.shape({parent:sleeve,w:2,h:800,x:398,fill:'#0d0d0d3c'})
  w.shape({parent:sleeve,w:800,h:2,y:-399,fill:'#fffffff0'})

  const end=layer(finish,16)
  const logo=w.group({parent:end,id:'logo'})
  const arrive=(t:number)=>out(t,finish,13.09)
  const settle=(t:number)=>eased(t,12.99,13.56)
  const sign=labelSize*w.pick(1.16,1.2,1.1)
  logo.add({
    scale:t=>-1+sign*(1.35+1.25*(1-arrive(t))-.64*settle(t)),
    x:t=>wide?-603*settle(t):0,
    y:t=>wide?-55*settle(t):-185*settle(t),
  })
  w.shape({parent:logo,w:390,h:285,radius:142.5,fill:ice,scale:.03}).add({scale:t=>.97*out(t,12.58,13.13)})
  for(let i=-1;i<=1;i++){
    const dot=w.shape({id:'dot'+(i+1),parent:logo,w:57,h:57,radius:28.5,fill:ink})
    dot.add({
      x:t=>i*(75+155*(1-arrive(t))),
      y:t=>Math.sin(4.2*(t-finish)+i*1.3)*90*(1-arrive(t))-24*Math.sin(Math.PI*eased(t,12.84+i*.10,13.37+i*.10)),
      scale:t=>(i===0?14.7:.65)*(1-out(t,finish,12.98)),
    })
  }
  const brand=w.text('agentica',{id:'brand',parent:end,font:'sans',size:w.pick(297,241,236),color:ink,x:wide?184:0,y:wide?-63:56,wght:640,tracking:-.035})
  brand.glyphs.add({
    opacity:(t,e)=>-1+out(t,13.25+e.i*.044,13.40+e.i*.044),
    x:(t,e)=>165*(1-out(t,13.23+e.i*.044,13.77+e.i*.044)),
    blur:(t,e)=>19*(1-out(t,13.24+e.i*.044,13.60+e.i*.044))
  })
  const line=w.text('Your personal agent.',{parent:end,font:'serif',size:w.pick(90,84,77),color:ink,y:wide?165:245,wght:430,tracking:-.018})
  line.glyphs.add({
    opacity:(t,e)=>-1+out(t,13.65+e.i*.013,13.98+e.i*.013),
    y:(t,e)=>35*(1-out(t,13.65+e.i*.013,14.08+e.i*.013))
  })

  w.camera.set({grain:.019,shutter:.43},0)
  w.cue(.1,'whoosh-medium-soft',{gain:-9})
  w.cue(.46,'click-clip-soft',{gain:-11})
  w.cue(.59,'click-clip-soft',{gain:-12})
  w.cue(1.81,'whoosh-fast-medium',{gain:-8})
  w.cue(cutIn,'impact-deep-soft',{gain:-7})
  w.cue(2.95,'swish-soft',{gain:-8})
  w.cue(3.6,'click-mouse-firm',{gain:-3})
  w.cue(send,'notification-message-out-soft',{gain:-4})
  w.cue(4.54,'notification-message-in-soft',{gain:-6})
  w.cue(5.61,'whoosh-fast-soft',{gain:-7})
  w.cue(6.12,'pop-small-in',{gain:-5})
  w.cue(6.95,'whoosh-medium-soft',{gain:-7})
  w.cue(inkIn,'impact-deep-firm',{gain:-6})
  w.cue(thumb,'notification-message-in-clear',{gain:-6})
  w.cue(9.22,'click-mouse-medium',{gain:-4})
  w.cue(exhibit,'bass-sub-drop-short',{gain:-7})
  w.cue(9.48,'whoosh-medium-medium',{gain:-7})
  w.cue(10.52,'foley-paper-slide',{gain:-3})
  w.cue(11.87,'move-spin',{gain:-9})
  w.cue(finish,'impact-deep-soft',{gain:-4})
  w.cue(13.02,'pop-small-in',{gain:-5})
  w.cue(13.29,'swish-soft',{gain:-8})
})
