import { film, type Actor, type World } from '../../engine/index.ts'
import { curve, ease, envelope, sweep } from '../../engine/motion/signals.ts'
import { viewport, typeIn } from '../../engine/ui.ts'
import { pointer, press } from '../../engine/pointer.ts'
import { mark } from '../../engine/mark.ts'

const white = '#ffffff'
const black = '#000000'
const sky = '#63b3ff'
const ice = '#bbe6ff'
const blue = '#0552d6'
const navy = '#04173f'
const gold = '#ffc05c'
const system = { font: 'ui', opsz: 16, wght: 610, tracking: -.012, color: white }

const grooves = `
vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  vec2 q = turn(axis) * (p - vec2(cx, cy));
  q.y *= tilt;
  float r = length(q);
  float angle = atan(q.y, q.x);
  float u = .0036 * r + .14 * sin(2. * angle - t * .38) - phase;
  float band = fract(u);
  float gleam = .5 + .5 * cos(angle * 2. - .58 * t);
  float light = .14 + .57 * pow(gleam, 2.) + .29 * sin(angle + t * .7);
  float lip = exp(-19. * band) * light + .45 * pow(band, 8.);
  float etched = .028 * cos(band * 68. + 2. * angle) * light;
  float bed = smoothstep(.08, .7, band) * .16;
  float falloff = smoothstep(60., 750., r);
  vec3 reflected = mix(vec3(.28,.69,1.),vec3(1.,.68,.24),warm);
  vec3 mid = mix(c.rgb,reflected,.06+.09*light);
  vec3 color = mix(c.rgb,mid + reflected * (bed+etched+.42*lip),falloff);
  return vec4(color,c.a);
}`

function inkLoop(w: World, parent: Actor, width: number, height: number, at: number, out: number) {
  const path = Array.from({length: 92}, (_, i): [number, number] => {
    const a = i * .075 - 1.2
    return [Math.cos(a) * (width/2 + 1.1 * Math.sin(3.7*a)), Math.sin(a) * height/2 + 1.1*Math.cos(2.8*a)]
  })
  const trace = w.shape({parent, points: [path], open: true, trimTo: 0, strokeWidth: 2.7, stroke: sky, radius: 1.3})
  trace.glide({trimTo: 1}, {at, by: at+.29, bias: .8})
    .glide({trimFrom: 1}, {at: out, by: out+.16})
    .add({scale: .065, opacity: -.36}, envelope(at+.12, at+.58, at+1.15))
}

function guide(w: World, parent: Actor, step: number, label: string, x: number, y: number, at: number, out: number) {
  const item = w.group({id: 'step'+step, parent, x, y, order: 9, w: 158, h: 129, opacity: 0})
  item.glide({opacity: 1}, {at, by: at+.07}).glide({opacity: 0}, {at: out, by: out+.13})
  inkLoop(w, item, 58, 49, at, out)
  w.shape({parent: item, points: [[[0,47],[-1,31],[-5,35],[0,26],[6,35],[1,31],[2,47]]], fill: sky})
    .set({sy: 0}, 0).glide({sy: 1}, {at, by: at+.24})
  const badge = w.shape({parent: item, y: 65, w: 154, h: 31, fill: black, radius: 14, elev: 4, shade: '#10142866'})
  badge.set({scale: .5, y: 99}, 0).glide({scale: 1, y: 65}, {at, by: at+.29, bias:.72})
  w.text(step+'/2', {parent: badge, ...system, color: sky, size: 12, wght: 700, x: -52})
  w.text('·', {parent: badge, ...system, color: '#808080', size: 12, x: -34})
  w.text(label, {parent: badge, ...system, size: 13, wght: 480, x: -24, align: 'left'})
}

function confirm(w: World, parent: Actor, at: number, until: number, text: string, id: string) {
  const card = w.shape({parent, id, w: 264, h: 121, y: 86, fill: black, radius: 18, stroke: '#ffffff19', strokeWidth: .85, elev: 7, shade: '#00071f56', opacity: 0})
  card.set({scale: .78, y: 27, rx: -33}, 0)
    .glide({opacity: 1, scale: 1, y: 86, rx: 0}, {at, by: at+.31, bias: .64, arc: {rx: 6}})
    .glide({opacity: 0, scale: .96, y: 76}, {at: until, by: until+.16})
  w.text('How does that look?', {parent: card, ...system, x: -116, y: -40, align: 'left', size: 13.8, wght: 498})
  const inset = w.shape({parent: card, w: 232, h: 35, y: -5, fill: '#171717', radius: 13})
  const draft = w.text(text, {parent: inset, ...system, color: '#ebebeb', align: 'left', x: -105, size: 13, wght: 415})
  if (draft.size(at)[0] > 210) throw new Error('Message must fit the confirmation')
  w.text('Sam', {parent: card, ...system, color: '#888888', x: -116, y: 35, align: 'left', size: 11, wght: 435})
  for (const [x, width, title, fill] of [[-1, 70, 'Not now', '#242424'], [86, 58, 'Send', '#0a6eed']] as const) {
    const button = w.shape({parent: card, x, y: 35, w: width, h: 26, radius: 13, fill})
    if (title === 'Send') button.set({opacity: .6}, 0).glide({opacity: 1}, {at: at+.52, by: at+.64})
    w.text(title, {parent: button, ...system, size: 12})
  }
}

export default film({
  title: 'Benson | How thick are those rings?', duration: 40, fps: 60, seed: 'voice-in-orbit', ground: navy,
  character: {arrive: .29, bounce: .057, front: .63, irregular: .14, mass: .27, phase: .85, ambient: .3},
  fonts: {face: 'archivo', italic: 'newsreader-italic', ui: 'tiktoksans'},
  grid: 'grid.json', mode: 'continuous', density: 5, cuts: [4.8,7.16,8.52],
  beats: [
    {name:'Wake',from:0,to:1.42,idea:'Back away from the moving voice rings until the bar resolves.',words:'Benson,',focus:['mark','wake'],carries:[]},
    {name:'Locate',from:1.42,to:3.53,idea:'A request pulls the NASA page into view. Aim at the menu.',words:'find Saturn.',focus:['planet','pill'],carries:['pill']},
    {name:'Choose',from:3.53,to:5.29,idea:'Track the pointer past Earth and Jupiter to Saturn.',words:'',focus:['agent','all'],carries:['planets','agent']},
    {name:'Question',from:5.29,to:7.16,idea:'Look from the rings to Facts while the question is still in flight.',words:'How thick are those rings?',focus:['thick','saturn'],carries:['saturn']},
    {name:'Read',from:7.16,to:10.59,idea:'Follow the next click into the article and mark the line that answers it.',words:'',focus:['rings','detail'],carries:[]},
    {name:'Answer',from:10.59,to:12.35,idea:'Benson pulls a measurement out of the page.',words:'About 10 meters thick.',focus:['answer'],carries:['pill','detail']},
    {name:'Across',from:12.35,to:14.12,idea:'The reply stays ahead of the first corner of the notebook.',words:'Add that to my notes.',focus:['notes','answer'],carries:['answer']},
    {name:'Write',from:14.12,to:17.23,idea:'Click into the open editor and follow each word into the note.',words:'The main rings are only about 10 meters thick.',focus:['written','caret'],carries:['notebook']},
    {name:'Teach',from:17.23,to:19.41,idea:'Turn a selected phrase into a question for the guide.',words:'Show me how to highlight it.',focus:['teach','high'],carries:['notebook']},
    {name:'Point',from:19.41,to:21.18,idea:'The user takes the pointer. Follow the first badge to the pen.',words:'Open Highlight',focus:['step1','person'],carries:['notebook']},
    {name:'Shade',from:21.18,to:22.94,idea:'Find yellow inside the palette.',words:'Choose yellow',focus:['step2','palette'],carries:['person','notebook']},
    {name:'Result',from:22.94,to:24.71,idea:'Return to the new yellow passage and see the guide complete.',words:'All guide steps complete.',focus:['yellow','finished'],carries:['notebook']},
    {name:'Invite',from:24.71,to:26.47,idea:'The highlighter opens a band of blue for a new request.',words:'Invite Sam to stargaze.',focus:['invite','stars'],carries:['pill']},
    {name:'Compose',from:26.47,to:28.23,idea:'Open Messages and type to Sam.',words:'Stargazing at 8?',focus:['message'],carries:['pill']},
    {name:'Permission',from:28.23,to:30,idea:'Benson turns amber and holds the draft for review.',words:'How does that look?',focus:['question'],carries:['pill']},
    {name:'Edit',from:30,to:31.76,idea:'Say a new time and see the draft change.',words:'Make it nine.',focus:['nine','message'],carries:['pill']},
    {name:'Check',from:31.76,to:33.53,idea:'See the revised draft and the request for approval together.',words:'Stargazing at 9?',focus:['revised'],carries:['pill']},
    {name:'Control',from:33.53,to:35.29,idea:'Keep Send untouched as the decision goes back to the speaker.',words:'You decide when to send.',focus:['decide','send'],carries:['revised']},
    {name:'Source',from:35.29,to:37.06,idea:'The real README supplies the three platforms and the app icon.',words:'Open source.',focus:['source','open'],carries:['source']},
    {name:'Home',from:37.06,to:40,idea:'Lift the mark from the README. End where the voice began.',words:'Benson     usebenson.com',focus:['icon','name','url'],carries:['icon'],hold:true},
  ],
}, w => {
  const [W,H] = w.frame
  const p = w.pick.bind(w)
  const tall = p(false,true,false)
  const S = W/1920
  w.camera.set({shutter: .36, shutterBoost: .61, grain: .018},0)
  const bg = w.shape({w: W+8, h: H+8, order: -50, fill: '#053cbc', shader: grooves,
    uniforms: {cx: 0, cy: 0, axis: 0, tilt: 0, phase: 0, warm: 0}})
  bg.add({
    cx: curve([0,70],[1.46,-690*S],[3.2,871*S],[6.64,-245],[10,281],[12.8,-590*S],[15.7,610*S],[19,-321],[22.8,120],[24.7,-450*S],[26,831*S],[29,-372],[31.3,608*S],[34.6,-441],[37.6,192],[40,0]),
    cy: curve([0,78],[1.49,213],[4,-150],[6.64,238],[10,492],[13,-215],[19,302],[23,90],[25,-322],[27,60],[30.2,193],[34,-386],[37,0]),
    phase: curve([0,0],[2,1.93],[7,2.78],[10.58,4.48],[12.21,5.16],[14.38,7.91],[19.4,9.14],[23.1,10.38],[25.27,12.94],[29.65,14.1],[31.8,15.98],[35.5,17.1],[37.5,19.8],[40,20.17]),
    axis: curve([0,0],[5.2,.75],[8,2],[12,-.34],[16,1.2],[20,2.19],[24.8,1.14],[29,-.35],[34,.31],[37,1.59]),
    tilt: curve([0,1],[3.2,1.33],[6,2.93],[12,1.07],[18,2.11],[22,1.12],[25,2.95],[29.5,1.15],[32,1.44],[35,2.5],[39,1]),
    warm: t=>ease(27.87,28.42)(t)-ease(30.34,31.04)(t)+ease(31.65,32.22)(t)-ease(34.58,35.23)(t),
  })
  for(const [at,fill] of [[1.82,navy],[10.39,'#0e54d5'],[14.05,navy],[17.03,'#0159df'],[19.02,navy],[24.26,'#034cdb'],[26.33,'#06112f'],[27.95,'#622406'],[30.05,'#062a87'],[31.53,'#602303'],[34.83,navy]] as const) bg.to({fill},{at,time:.45})
  const display = (id: string, copy: string, width: number, color: string, italic = false) => {
    const face = italic ? {font:'italic', wght:580, opsz:66, tracking:-.031} : {font:'face', wght:694, wdth:101, tracking:-.042}
    const line = w.text(copy,{id, ...face, size:200, color, order: 14})
    return line.set({scale: width/line.size(0)[0]},0)
  }
  const capture = (host: Actor, name: string, x:number, y:number, width:number, height:number) =>
    w.shape({id:name,parent:host,x:x+width/2,y:y+height/2,w:width,h:height,image:'assets/'+name+'.png'})
  const hud = w.group({id:'hud',order:30,scale:0})
  const body = w.shape({id:'pill',parent:hud,w:264,h:38,radius:19,fill:black,stroke:'#ffffff22',strokeWidth:.83,elev:6,shade:'#0206174a'})
  const emblem = w.group({id:'mark',parent:hud,x:-113,w:30,h:30,order:4,scale:30/26})
  const disk = w.shape({parent:emblem,w:26,h:26,radius:13,fill:blue})
  const bands = w.group({parent:emblem,clip:disk,x:-4.4,y:-4.4})
  const rings = [17.5,12,7].map((r,i)=>w.shape({parent:bands,w:r*2,h:r*2,radius:r,fill:['#0f74f5','#3a9bff','#7cc2ff'][i]}))
  const arrow = w.shape({parent:bands,points:[[[0,0],[11.6,4.18],[6.44,6.44],[4.18,11.6]]],fill:white,stroke:white,strokeWidth:1.5,radius:.75})
  const stop = w.shape({parent:body,x:112.5,w:20,h:20,radius:10,fill:'#efefef'})
  w.shape({parent:stop,w:7,h:7,radius:2,fill:'#14171f'})
  const status = w.text('Listening',{id:'status',...system,parent:body,size:12.5,align:'left',x:-89})
  const states = [[2.45,'Thinking'],[2.95,'Clicking'],[4.84,'Opening'],[5.39,'Listening'],[6.82,'Thinking'],[7.03,'Clicking'],[8.54,'Reading'],[10.11,'Thinking'],[12.29,'Listening'],[13.56,'Thinking'],[14.26,'Clicking'],[14.92,'Typing'],[17.12,'Listening'],[18.87,'Thinking'],[19.36,'Guide 1/2'],[20.98,'Guide 2/2'],[22.83,'Working'],[24.49,'Listening'],[26.06,'Opening Messages'],[26.83,'Typing'],[28.15,'Waiting for you'],[30,'Listening'],[30.87,'Typing'],[31.74,'Waiting for you']] as const
  for (const [at,copy] of states) {
    status.say(at,copy)
    status.add({opacity:-.87},envelope(at-.065,at,at+.1))
    status.add({y:-1.35},envelope(at-.09,at-.01,at+.14))
  }
  for(const [i,layer] of [disk,...rings].entries()) {
    const original = layer.rests.fill as string
    const amber = ['#d97400','#f58f0a','#ffa62b','#ffc05c'][i]
    layer.to({fill:amber},{at:28.11,time:.2}).to({fill:original},{at:30,time:.2}).to({fill:amber},{at:31.7,time:.2})
  }
  for (const [i,ring] of rings.entries()) {
    for(const [at,len] of [[0,2.46],[5.33,1.54],[12.22,1.36],[17.17,1.62],[24.47,1.6],[29.92,.99]]) {
      ring.add({scale:t=>(.65*Math.sin(t*23+i*.8)+.35*Math.sin(t*37))*(.1+.11*i)},envelope(at,at+len*.43,at+len))
    }
    for (const at of [28.12,31.72]) ring.add({opacity:-.58},envelope(at,at+.51+i*.23,at+1.82))
  }
  for(const at of [3.53,4.63,7.06,8.41,14.8,26.58,31.21]) {
    arrow.add({x:1.38,y:1.38},envelope(at-.29,at-.13,at))
    arrow.add({x:-1.5,y:-1.5,scale:-.07},envelope(at-.085,at,at+.15))
  }
  const span = p(1,.72,.71)
  const top = p(-387,-585,-398)
  hud.add({
    scale: curve([0,5.7*span],[1,4.09*span],[1.37,4.21*span],[1.97,3.43*span],[2.31,3.51*span],[2.97,2.36*span],[3.53,2.75*span],[4.2,2.31*span],[4.71,2.72*span],[5.47,2.38*span],[6.65,2.85*span],[7.63,2.35*span],[8.55,2.75*span],[9.4,2.56*span],[10.16,2.77*span],[10.75,5.2*span],[11.99,5*span],[12.77,3.36*span],[13.63,3.68*span],[14.38,2.95*span],[15.81,2.72*span],[16.96,2.89*span],[17.6,3.14*span],[18.56,3.06*span],[19.68,2.49*span],[22.4,2.8*span],[23.4,3.38*span],[24.13,3.36*span],[24.89,3.83*span],[25.78,3.62*span],[26.53,3.79*span],[27.2,3.02*span],[27.86,3.12*span],[28.34,p(4.03,3.46,3.42)],[29.66,p(3.95,3.4,3.39)],[30.26,3.52*span],[30.91,3.67*span],[31.24,3*span],[31.95,p(3.97,3.43,3.39)],[33.37,p(4.04,3.5,3.39)],[34.11,2.33*span],[34.76,2.48*span],[35.33,1]),
    x: curve([0,220*S],[.84,-12],[1.35,9],[1.98,-52*S],[2.38,0],[3.24,-376*S],[3.85,0],[4.47,-74*S],[5.43,0],[6.79,48*S],[7.41,0],[9.31,47*S],[10.77,0],[12.12,-13],[12.78,0],[13.6,23],[14.61,0],[16.9,0],[18.9,-47*S],[19.67,0],[22.69,0],[23.36,22],[24.34,-18],[25.26,0],[27.55,32],[28.46,0],[29.69,-22],[30.4,0],[31.24,39],[32.35,0],[33.5,0],[34.2,0],[34.69,0],[35.25,810]),
    y: curve([0,31],[1,p(236,145,147)],[1.38,194],[1.94,top+69],[2.37,top+56],[2.99,top],[3.76,top+19],[4.47,top-13],[5.38,top],[6.85,top-26],[7.59,top],[8.46,top+47],[9.38,top],[10.16,top+8],[10.78,-206],[12,-183],[12.8,top+14],[13.52,top],[14.49,top-44],[15.29,top-51],[15.88,top-41],[17.19,top],[18.64,top-15],[19.61,top],[22.8,top],[23.31,top+35],[24.11,top+39],[24.97,top+32],[26.07,top+65],[26.42,-136],[27.03,-292],[27.9,-301],[28.38,-258*span],[29.75,-249*span],[30.36,top],[31.22,-227],[31.96,-271*span],[33.31,-265*span],[34.13,p(130,176,111)],[34.65,145],[35.3,1240]),
    rz: curve([0,-18],[.93,-2],[1.4,1],[1.81,7],[2.4,-3],[3.45,0],[4.33,2],[5.4,-1],[7.1,0],[9.3,1],[10.42,-6],[10.91,.6],[11.95,-1],[12.63,2],[14.7,0],[17,-1.3],[18.4,1],[19.33,0],[22.68,0],[23.34,-1.75],[24.71,5.5],[25.2,-1.2],[26.35,-3],[27.44,1],[28.49,0],[29.9,-1],[30.4,3],[31.24,-2],[32,0],[33.45,.65],[34.26,-2],[34.77,2],[35.23,27]),
  }).set({opacity:0},35.33)
  body.set({opacity:0},0).glide({opacity:1},{at:.39,by:.67})
  emblem.add({scale:curve([0,13/span],[.28,6.7/span],[.49,2.8],[.79,0,0]),x:curve([0,99],[.25,97],[.58,5],[.76,0,0]),y:curve([0,26],[.24,12],[.61,-7],[.81,0,0])})
  const wake=display('wake','Benson,',.81*W,white)
  wake.add({y:curve([.1,-242],[.76,-115],[1.22,-132],[1.65,-883]),rz:curve([.09,13],[.73,-3],[1.26,-1],[1.73,17])})
  sweep(wake.glyphs,[[.18,{x:e=>-e.x,y:-580,scale:.23,ry:61}],[.52,{x:e=>-.08*e.x,y:44,scale:1.06,ry:0}],[.82,{x:0,y:0,scale:1,ry:0}],[1.17,{x:0,y:0,scale:1,ry:0}],[1.59,{x:e=>e.x*.58,y:-917,scale:1.4,ry:-57}]],e=>e.u*.18)
  const find=display('find','find',p(604,560,406),white)
  const planet=display('planet','Saturn.',p(1010,947,804),ice,true)
  find.set({x:p(-547,0,0),y:p(-21,-142,-155)},0)
  planet.set({x:p(339,0,0),y:p(17,184,104)},0)
  sweep(find.glyphs,[[1.28,{rx:72,y:778,rz:-49}],[1.67,{rx:0,y:-12,rz:0}],[1.95,{y:8,rz:0}],[2.28,{y:0,rz:0}],[2.68,{rx:-60,y:-970,rz:34}]],e=>.09*e.u)
  sweep(planet.glyphs,[[1.44,{x:1382,y:-357,rz:37}],[1.86,{x:-37,y:e=>16*Math.sin(e.u*4),rz:-4}],[2.15,{x:0,y:0,rz:0}],[2.39,{x:5,y:0,rz:0,opacity:1}],[2.8,{x:-873,y:-709,rz:-39,opacity:0}]],e=>.16*e.u)
  wake.set({opacity:0},1.85)
  find.set({opacity:0},0).set({opacity:1},1.27).set({opacity:0},2.8)
  planet.set({opacity:0},0).set({opacity:1},1.43).set({opacity:0},2.98)
  const web=viewport(w,{id:'browse',
    x:curve([2.01,616],[2.72,599],[2.96,615],[3.4,801],[3.73,822],[4.34,807],[4.7,812],[4.8,715],[5.21,p(634,428,510)],[5.72,p(665,492,530)],[6.44,652],[7.05,476],[7.38,530],[8.31,727],[8.52,730],[8.78,522],[9.01,502],[9.53,373],[10.26,448],[11.22,539],[12.2,490],[13.18,1051]),
    y:curve([2.1,80],[2.74,363],[2.96,414],[3.46,209],[3.81,265],[4.48,447],[4.69,439],[4.8,485],[5.26,404],[5.7,403],[6.36,489],[7.06,194],[7.32,216],[7.52,305],[8.38,395,0],[8.52,419],[8.79,366],[9,417],[9.39,532],[9.99,626],[10.38,640],[11,606],[12,611],[13.14,164]),
    zoom:curve([2.04,.3],[2.73,p(1.08,.76,.72)],[2.96,p(1.14,.84,.81)],[3.48,3.74*span],[3.88,2.91*span],[4.46,4.21*span],[4.71,4.25*span],[4.8,2.83*span],[5.15,p(1.38,1,.89)],[5.46,p(1.3,1.1,.96)],[5.95,p(1.26,.9,.85)],[6.41,p(1.21,.87,.86)],[7,4.05*span],[7.22,3.7*span],[7.58,2.12*span],[8.24,4.54*span],[8.5,4.48*span],[8.8,2.03*span],[9.06,1.91*span],[9.63,2.31*span],[10.07,4.2*span],[10.41,4.51*span],[10.93,2.82*span],[12.19,2.68*span],[13,1.4*span])})
  web.frame.set({opacity:0},0).set({opacity:1},2.03).set({opacity:0},13.19)
  web.frame.add({
    y:curve([2.03,1265],[2.54,566],[2.85,66],[3.47,0],[4.68,18],[5.34,68],[5.65,66],[6.07,0],[7.14,0],[8.4,0],[8.55,-75],[9.24,31],[10.34,48],[11.27,90],[12.16,94],[13.18,1677]),
    rx:curve([2.04,53],[2.73,12],[3.45,0],[4.42,1],[4.79,-16],[5.18,0],[6.39,6],[7.04,0],[7.54,4],[8.36,0],[9.16,-4],[10.34,0],[13.18,36]),
    rz:curve([2.04,17],[2.8,2],[3.38,-2],[3.69,-.7],[4.06,4],[4.53,-1.4],[4.8,-11],[5.34,0],[6.33,-3],[7.06,1],[7.62,-4],[8.38,0],[8.6,4],[9.36,0],[10.14,-1.5],[10.92,3.5],[12.19,2.6],[13.1,26]),
    ry:curve([2.1,15],[2.96,-4],[3.46,0],[4.21,5],[4.61,0],[4.79,-15],[5.29,0],[6.33,5],[7.09,0],[7.48,6],[8.39,0],[9.3,-7],[9.99,0],[12.11,6],[13,27])
  })
  const sites = web.content
  const page = w.shape({parent:sites,x:644,y:410,w:1288,h:820,radius:20,fill:black,elev:31,shade:'#00062684'})
  const inside=w.group({parent:sites,clip:page})
  const paper=w.group({parent:inside})
  const solar=w.group({parent:paper}).set({opacity:0},4.8)
  capture(solar,'planets',0,0,1304,820)
  capture(solar,'choice',690,153,209,63).set({opacity:0},3.57)
  const menu=capture(solar,'all',714,143,325,505).set({opacity:0},0)
  menu.set({opacity:1},3.57)
  capture(solar,'hover',744,405,244,44).set({opacity:0},0).set({opacity:1},4.52)
  const saturn=capture(paper,'saturn',0,0,1304,820).set({opacity:0},0).set({opacity:1},4.8).set({opacity:0},7.16)
  capture(paper,'tab',301,145,377,70).set({opacity:0},0).set({opacity:1},4.8).set({opacity:0},7.16)
  const wash=w.shape({parent:paper,x:650,y:410,w:1304,h:820,fill:'#00102c',opacity:0})
  wash.add({opacity:.74},envelope(5.39,5.98,6.95))
  capture(paper,'facts',0,0,1304,696).set({opacity:0},0).set({opacity:1},7.16)
  capture(paper,'links',630,234,472,274).set({opacity:0},0).set({opacity:1},7.16)
  const article = w.group({parent:inside,opacity:0})
  article.set({opacity:1},8.52)
  capture(article,'rings',0,0,1304,820)
  capture(article,'detail',200,570,730,163)
  paper.set({opacity:0},8.52)
  const pointerFor = (sites: Actor, id: string, x: number, y: number) => {
    const pen = w.group({id,parent:sites,w:21,h:26,x,y,order:6,opacity:0,uniforms:{pressure:0}})
    const aura = w.shape({parent:pen,x:9,y:11,w:30,h:30,radius:15,fill:'#47c7ff55',blur:7})
    const nib = w.shape({parent:pen,w:21,h:26,ax:0,ay:0,points:[[[.52,.52],[.52,20.8],[5.88,15.81],[9.66,24.13],[12.81,22.67],[9.03,14.56],[16.17,14.56]]],fill:'#57ccff',fill2:'#2485fa',gradMix:1,gradAngle:52,stroke:white,strokeWidth:1.8,elev:2,shade:'#00000061',radius:.9})
    nib.add({scale:-.1},t=>pen.num('pressure',t))
    aura.add({scale:.26},t=>pen.num('pressure',t))
    const agentClick=(id:string,x:number,y:number,from:number,at:number,arcX:number,arcY:number)=>{
      const target=w.group({parent:sites,x,y,id,w:22,h:14})
      press(target,{tip:pen,from,at,arc:{x:arcX,y:arcY},attack:.054,hold:.035,release:.09,scale:1,sound:'click-mouse-firm',gain:-2.6})
      w.shape({parent:target,w:30,h:30,radius:15,fill:'#00000000',stroke:'#5cd1ff',strokeWidth:2.2,opacity:0,scale:.2})
        .set({opacity:.9},at-.044).glide({opacity:0,scale:1.4},{at:at-.044,by:at+.296,bias:.76})
    }
    return {pen,agentClick}
  }
  const {pen,agentClick}=pointerFor(sites,'agent',1061,542)
  pen.glide({opacity:1},{at:2.83,by:3.01}).glide({opacity:0},{at:5.12,by:5.33})
    .glide({opacity:1},{at:6.43,by:6.78}).glide({opacity:0},{at:8.6,by:8.82})
  agentClick('menu',814,194,2.85,w.beat(8),-88,-31)
  agentClick('select',808,427,3.76,w.beat(10.5),48,39)
  pen.glide({x:764,y:517},{at:4.78,by:5.32})
  agentClick('factsTab',481,194,6.38,w.beat(16),-93,-2)
  agentClick('anchor',715,396,7.33,w.beat(19),-31,66)
  const thick=display('thick','How thick',p(1202,886,847),white)
  const those=display('those','are those rings?',p(1417,946,914),ice,true)
  thick.set({y:p(-97,-119,-92)},0)
  those.set({y:p(173,156,121)},0)
  sweep(thick.glyphs,[[5.26,{sy:.06,opacity:0,y:98}],[5.5,{sy:1.21,opacity:1,y:-6}],[5.76,{sy:1,y:0,opacity:1}],[6.35,{sy:1.018,y:-8,opacity:1}],[6.73,{sy:.05,y:-241,opacity:0}]],e=>.15*e.u)
  sweep(those.glyphs,[[5.55,{x:e=>e.x*.56,y:e=>e.x*.68,rz:-46,scale:.01}],[5.98,{x:0,y:e=>12*Math.sin(e.u*5),rz:0,scale:1}],[6.39,{x:0,y:0,rz:0,scale:1}],[6.8,{x:865,y:e=>-503-e.x*.4,rz:57,scale:.01}]],e=>.21*e.u)
  saturn.add({blur:4},envelope(5.4,6.01,6.9))
  mark(w,article,{from:[397,666],to:[481,666],bend:2,width:3.4,color:sky,draw:{at:9.79,time:.25},erase:{at:12.16,time:.23}})

  const reply=(id:string,copy:string,at:number,until:number)=>{
    const block=w.shape({parent:hud,id,y:43,w:264,h:35,fill:black,radius:17,stroke:'#ffffff17',strokeWidth:.85,elev:6,shade:'#04133150',opacity:0})
    block.set({y:16,scale:.82},0).glide({y:43,scale:1,opacity:1},{at,by:at+.23,bias:.7})
      .glide({scale:.71,opacity:0,y:0},{at:until,by:until+.24})
    const words=w.text(copy,{parent:block,...system,wght:505,align:'left',x:-118,size:13.8,typed:0})
    words.add({typed:t=>Math.floor(copy.length*ease(at+.05,at+.61,.76)(t))})
  }
  reply('answer','About 10 meters thick.',10.47,13.44)
  const add=display('add','Add that',p(1184,851,780),white)
  const notes=display('notes','to my notes.',p(1303,964,918),ice,true)
  add.set({y:p(34,-82,22)},0)
  notes.set({y:p(311,228,237)},0)
  sweep(add.glyphs,[[12.18,{x:e=>.3*e.x,y:816,rx:-81}],[12.57,{x:0,y:-19,rx:6}],[12.93,{y:0,rx:0}],[13.32,{y:8,rx:0}],[13.94,{y:-1215,rx:68}]],e=>.17*e.u)
  sweep(notes.glyphs,[[12.45,{x:-1999,y:170,rz:19}],[12.96,{x:14,y:0,rz:-2}],[13.38,{x:0,y:-12,rz:0}],[13.97,{x:407,y:-1468,rz:e=>-31*e.u}]],e=>.15*(1-e.u))
  for(const line of [add,notes]) line.set({opacity:0},0).set({opacity:1},12.14).set({opacity:0},14.17)
  const edit=viewport(w,{id:'edit',
    x:curve([13.27,632],[14.23,405],[14.73,286],[15.07,243],[15.55,286],[16.29,345],[16.8,325],[17.32,329],[18.72,326],[19.55,442],[20.68,421],[21.36,466],[22.8,482,0],[23.25,344],[23.47,319],[24.19,323],[25.35,491]),
    y:curve([13.27,33],[14.16,138],[14.78,144],[15.36,152],[16.28,155],[17.28,116],[19.1,94],[19.71,42],[20.76,44],[21.59,67],[22.63,71],[23.37,151],[23.98,144],[24.62,160],[25.25,299]),
    zoom:curve([13.33,.83],[14.18,2.03*span],[14.74,3.65*span],[15.21,4*span],[16.21,4.62*span],[16.94,3.62*span],[17.49,2.57*span],[18.7,2.5*span],[19.56,4.23*span],[20.6,4.74*span],[21.22,3.95*span],[22.76,4.03*span,0],[23.21,3.11*span],[23.75,3.44*span],[24.19,3.46*span],[24.87,2.85*span])})
  edit.frame.set({opacity:0},0).set({opacity:1},13.28).set({opacity:0},25.13)
    .add({
      y:curve([13.28,1427],[14.13,91],[14.58,18],[15.42,24],[16.98,66],[17.72,p(635,520,471)],[18.77,p(617,507,463)],[19.54,4],[20.5,38],[21.7,10],[22.63,-18],[23.48,84],[24.22,113],[25.09,2023]),
      rz:curve([13.25,-24],[14.19,1],[14.65,-2],[15,0],[15.88,2],[16.66,-1.3],[17.27,1.9],[18.09,-3],[18.69,-2.2],[19.64,.3],[20.8,-1],[21.38,3],[22.32,-1],[22.96,0],[23.81,-1.6],[24.38,4],[24.99,21]),
      ry:curve([13.24,-30],[14.35,-5],[14.8,0],[15.24,-7.6],[15.93,-3],[16.55,4],[17.38,0],[18.76,-4],[19.53,0],[21.38,-4],[22.36,0],[23.86,4],[25.1,41]),
      rx:curve([13.17,-44],[14.19,4],[14.8,0],[16,1],[17.22,5],[18.73,10],[19.67,0],[22.5,0],[24.14,3],[25.06,9])
    })
  const editor=edit.content
  const sheet=w.shape({parent:editor,x:434,y:196,w:868,h:392,radius:13,fill:white,elev:28,shade:'#00062672'})
  capture(w.group({parent:editor,clip:sheet}),'notebook',0,0,868,392)
  const focus=pointerFor(editor,'insert',440,67)
  focus.pen.glide({opacity:1},{at:14.04,by:14.28})
  focus.agentClick('start',162,162,14.19,w.beat(33.5),15,44)
  focus.pen.glide({opacity:0,x:97,y:231},{at:14.94,by:15.26})
  const advance=[0,9.8,18.7,27.6,32,45.3,54.3,57.8,66.7,71.1,76.5,80,88.9,97.8,105.8,110.3,119.2,124.5,133.4,137.8,146.7,155.6,159.2,167.2,171.6,180.5,189.4,198.3,207.2,211.7,216.1,225,233.9,238.4,251.7,260.6,265,273.9,279.3,287.3,291.7,296.2,305,308.6,316.6,324.6,329]
  const index=curve([14.95,0],[15.21,9],[15.42,14],[15.76,27],[16.04,34],[16.37,46])
  const typed=(t:number)=>advance[Math.floor(index(t))]
  const shown=w.shape({parent:editor,x:155,y:162,ax:0,h:32,w:3,hidden:true}).add({w:typed})
  capture(w.group({parent:editor,clip:shown}),'written',155,146,340,32)
  w.shape({id:'caret',parent:editor,x:158.5,y:162,w:1.3,h:18,fill:'#16171d',opacity:0})
    .add({x:typed}).set({opacity:1},14.83).set({opacity:0},16.74).set({opacity:1},17.01).set({opacity:0},17.28)
  const selection=capture(editor,'selection',155,146,340,32).set({opacity:0},0).set({opacity:1},17.28)
  const palette=capture(editor,'palette',282,0,290,145).set({opacity:0},0)
  palette.set({opacity:1},20.995).set({opacity:0},22.82)
  selection.set({opacity:0},22.82)
  const applied=capture(editor,'yellow',155,146,340,32).set({opacity:0},0).set({opacity:1},22.82)
  const teach=display('teach','Show me how',W*.743,white)
  teach.set({y:p(-178,-182,-152)},0)
  const high=display('high','to highlight it.',W*.706,navy,true)
  high.set({y:p(79,68,41),rz:-1.6},0)
  const stroke=w.shape({y:p(102,83,56),x:-W*.433,w:W*.866,h:p(293,186,172),fill:'#fff6a8',ax:0,sx:0,order:13,rz:-1.6})
  stroke.glide({sx:1},{at:17.76,by:18.25,bias:.77}).glide({x:W*.62,sx:.3},{at:18.82,by:19.31})
  sweep(teach.glyphs,[[17.14,{y:-268,x:e=>e.x*.26,opacity:0,rx:-87}],[17.49,{y:21,x:0,opacity:1,rx:2}],[17.77,{y:0,rx:0}],[18.69,{y:-4,rx:0,opacity:1}],[19.09,{y:-323,rx:83,opacity:0}]],e=>e.word*.064+.045*e.u)
  sweep(high.glyphs,[[17.74,{ry:61,opacity:0,x:-137}],[17.94,{ry:0,opacity:1,x:0}],[18.78,{x:0,ry:0,opacity:1}],[19.16,{x:444,ry:56,opacity:0}]],e=>.31*e.u)
  for (const layer of [stop,emblem,status]) layer.set({opacity:0},19.36).set({opacity:1},22.83)
  const controls=w.group({parent:body,opacity:0})
  controls.set({opacity:1},19.36).set({opacity:0},22.83)
  w.text('Step 1/2',{parent:controls,...system,size:12.5,color:sky,x:-62}).say(21,'Step 2/2')
  for(const [label,x,fill,color] of [['Next',8,white,black],['Done',68,'#242424',white]] as const) {
    const key=w.shape({parent:controls,x,w:52,h:22,radius:11,fill})
    w.text(label,{parent:key,...system,size:11.5,color})
  }
  guide(w,editor,1,'Open Highlight',436,21.5,19.34,20.94)
  guide(w,editor,2,'Choose yellow',483.6,64.6,21.09,22.78)
  const person=pointer(w,{kind:'arrow',id:'person',parent:editor,x:311,y:157,size:23,fill:'#101113',stroke:white,strokeWidth:1.26,elev:2,order:11,opacity:0})
  person.glide({opacity:1},{at:19.78,by:19.95})
  const pickColor=w.group({id:'chooseYellow',parent:editor,w:26,h:26,x:483.6,y:64.6})
  const openPen=w.group({id:'penTool',parent:editor,w:28,h:28,x:436,y:21.5})
  press(openPen,{tip:person,from:19.86,at:w.beat(47.5),offset:[2,2],arc:{x:63,y:11},hold:.02,release:.105,scale:1,sound:'click-mouse-medium',gain:-1})
  press(pickColor,{tip:person,from:21.8,at:w.beat(51.6),offset:[1,1],arc:{x:23,y:-12},hold:.02,release:.102,scale:1,sound:'click-mouse-medium',gain:-1})
  person.glide({x:495,y:121,opacity:0},{at:22.93,by:23.42})
  reply('finished','All guide steps complete.',22.98,24.21)
  const ray = w.shape({parent:applied,order:2,w:336,h:21,radius:2,fill:'#ffdf64',opacity:0})
  ray.glide({opacity:.97,h:45,w:532,rz:-8},{at:24.07,by:24.34})
    .glide({w:2073,h:60,rz:47,opacity:0},{at:24.34,by:24.83})
  const invite=display('invite','Invite Sam',.664*W,white)
  const stars=display('stars','to stargaze.',.77*W,ice,true)
  invite.add({y:curve([24.24,137],[24.92,p(-73,-117,-87)],[25.87,-75],[26.49,-980]),rz:curve([24.33,-23],[24.92,-2],[25.83,1.5],[26.43,31])})
  sweep(invite.glyphs,[[24.31,{x:e=>-.95*e.x,scale:.01,rz:86,opacity:0}],[24.85,{x:e=>.04*e.x,scale:1.04,rz:-4,opacity:1}],[25.22,{x:0,scale:1,rz:0}],[25.87,{x:0,scale:1,rz:0,opacity:1}],[26.44,{x:e=>e.x*.9,scale:.5,rz:48,opacity:0}]],e=>.18*e.u)
  stars.set({y:p(226,173,131)},0)
  sweep(stars.glyphs,[[24.82,{x:e=>e.x*.41,y:e=>e.x*-.93,rz:-75,opacity:0}],[25.37,{x:0,y:-24,rz:0,opacity:1}],[25.79,{y:0,rz:0}],[26.01,{y:5,opacity:1}],[26.6,{y:798,rz:-97,opacity:0}]],e=>.21*(1-e.u))
  const mail=w.group({id:'messages',scale:0,opacity:0})
  mail.glide({opacity:1},{at:26.16,by:26.48}).set({opacity:0},33.7)
  mail.add({
    scale:curve([26.13,1.7*span],[26.64,3.62*span],[27.08,3.98*span],[27.72,4.53*span],[28.09,4.38*span],[28.47,3.05*span],[29.91,3.21*span],[30.4,2.85*span],[31.24,5.31*span],[31.6,5.44*span],[32.08,3.64*span],[33.57,3.11*span]),
    y:curve([26.11,1028],[26.66,279],[27.08,133],[27.48,123],[27.8,72],[28.07,63],[28.63,395],[29.78,409],[30.41,526],[31.22,73],[31.64,68],[32.09,396],[33.27,457],[33.7,932]),
    x:curve([26.22,-742],[26.67,-4],[27.07,87*S],[27.44,62*S],[27.83,50*S],[28.59,0],[30.52,0],[31.26,265*S],[31.59,252*S],[31.94,-24],[33.6,0]),
    rz:curve([26.12,-22],[26.68,3],[27.11,-1],[27.92,0],[28.66,-7],[29.6,-4],[30.59,7],[31.14,-1],[31.65,0],[32.36,4],[33.65,19]),
    blur:curve([27.94,0],[28.42,17],[30.53,23],[31.08,0],[31.66,0],[32.22,17],[33.45,36]),
  })
  const field=w.shape({parent:mail,w:351,h:40,radius:20,fill:white,stroke:'#e6ecfa',strokeWidth:1.1,elev:4,shade:'#00000030'})
  const plus=w.shape({parent:field,w:32,h:32,x:-198,radius:16,fill:'#eff3fd'})
  w.shape({parent:plus,w:14,h:1.6,radius:.8,fill:'#4d5161'})
  w.shape({parent:plus,w:1.6,h:14,radius:.8,fill:'#4d5161'})
  const sendArrow=w.shape({parent:field,x:155,w:28,h:28,radius:14,fill:'#c5cad1'})
  w.shape({parent:sendArrow,points:[[[0,6],[0,-6]],[[-5,-1],[0,-6],[5,-1]]],open:true,stroke:white,strokeWidth:2.1,radius:1})
  sendArrow.to({fill:'#1988fa'},{at:26.89,time:.13})
  const who=w.text('Sam',{parent:mail,...system,size:16,y:-45})
  who.glide({opacity:0},{at:27.7,by:28.14})
  const msg=w.text('Stargazing at 8?',{parent:field,id:'message',...system,wght:436,size:16,color:'#101316',x:-158,align:'left'})
  typeIn(msg,{at:26.84,by:27.66,until:28.05,color:'#007aff'})
  const x8=msg.size(28)[0]-174
  const replacement=w.shape({parent:field,order:-1,x:x8+3,y:1,w:11,h:20,fill:'#bedaff',opacity:0})
  replacement.set({opacity:1},31.08).set({opacity:0},31.39)
  msg.say(31.39,'Stargazing at 9?')
  confirm(w,hud,28.13,29.98,'Stargazing at 8?','question')
  confirm(w,hud,31.69,34.92,'Stargazing at 9?','revised')
  const change=display('change','Make it',W*.494,white)
  change.set({y:p(-97,-154,-106)},0)
  const nine=display('nine','nine.',p(881,807,726),gold,true)
  nine.set({y:p(192,182,139)},0)
  sweep(change.glyphs,[[29.76,{y:288,rx:86,opacity:0}],[30.09,{y:-18,rx:0,opacity:1}],[30.64,{y:0,rx:0,opacity:1}],[30.99,{y:-266,rx:-70,opacity:0}]],e=>.13*e.u)
  sweep(nine.glyphs,[[29.99,{x:e=>-.9*e.x,scale:2.2,rz:108,opacity:0}],[30.39,{x:0,scale:.94,rz:-9,opacity:1}],[30.62,{y:0,scale:1,rz:0,opacity:1}],[31.03,{x:-55,y:-86,scale:.09,rz:15,opacity:0}]],e=>.13*e.u)
  const decide=display('decide','You decide',W*.688,white)
  const send=display('send','when to send.',W*.675,gold,true)
  decide.set({y:p(-317,-423,-304)},0)
  send.set({y:p(-83,-151,-121)},0)
  sweep(decide.glyphs,[[33.41,{x:e=>-.98*e.x,y:116,scale:.06,opacity:0}],[33.88,{x:e=>.025*e.x,y:0,scale:1,opacity:1}],[34.61,{x:0,y:8,scale:1,opacity:1}],[35.25,{x:e=>e.x*1.17,y:-735,scale:1.49,opacity:0}]],e=>.19*Math.abs(.5-e.u))
  sweep(send.glyphs,[[33.54,{ry:65,y:165,opacity:0}],[33.99,{ry:0,y:0,opacity:1}],[34.78,{ry:0,y:0,opacity:1}],[35.22,{ry:-48,y:381,opacity:0}]],e=>.17*e.u)
  const repo=w.group({order:18,opacity:0,scale:0})
  const readme=capture(repo,'source',-454,-140,908,454).set({radius:12,elev:22,shade:'#030c2970'},0)
  repo.set({opacity:1},34.79).add({
    x:curve([34.79,-1922],[35.49,-21],[36.08,0],[36.45,0],[37.32,130]),
    scale:curve([34.79,.42],[35.49,p(1.49,1.08,1.02)],[36.11,p(1.53,1.11,1.04)],[36.44,p(1.57,1.13,1.07)],[37.27,4.8]),
    y:curve([34.79,956],[35.49,2],[36.12,0],[36.5,-9],[37.39,189]),
    rz:curve([34.79,-17],[35.49,2],[36.45,-1.3],[37.26,17]),
    ry:curve([34.79,-43],[35.53,6],[36.01,-2],[36.45,0],[37.31,41])
  })
  const open=display('open','Open source.',p(1197,937,865),white)
  open.set({y:p(-392,-433,-349)},0)
  sweep(open.glyphs,[[34.96,{x:-1341,rz:7,opacity:0}],[35.47,{x:30,rz:0,opacity:1}],[35.98,{x:0,y:0,rz:0,opacity:1}],[36.55,{x:74,y:-720,rz:64,opacity:0}]],e=>.17*(1-e.u))
  const sign=w.group({id:'brand',order:43,opacity:0})
  sign.glide({opacity:1},{at:36.19,by:36.28})
  const icon=w.shape({id:'icon',parent:sign,w:96,h:96,image:'assets/logo.png'})
  sign.add({scale:curve([36.28,p(.56,.12,.06),.1],[36.64,5.8],[37.06,8.65],[37.48,p(2.94,3.8,2.85)],[37.84,p(3.05,3.92,2.94)],[38.82,p(2.92,3.82,2.84)],[40,p(2.85,3.75,2.78)]),
    x:curve([36.3,0],[36.7,52],[37.05,0],[37.7,p(-574,0,0)],[40,p(-570,0,0)]),
    y:curve([36.3,-5],[36.88,19],[37.18,-24],[37.63,p(-52,-302,-252)],[40,p(-51,-292,-237)]),
    rz:curve([36.3,-1],[36.77,16],[37.41,-5],[37.93,0,0]),ry:curve([36.3,0],[36.91,-21],[37.47,4],[37.89,0,0])})
  readme.glide({opacity:0,blur:19},{at:36.39,by:36.96})
  icon.set({elev:0},0).glide({elev:7},{at:36.49,by:36.91}).set({shade:'#03226c57'},0)
  const card=w.shape({order:41,w:W+12,h:H+12,fill:'#f4f9ff',opacity:0})
  card.glide({opacity:1},{at:36.61,by:37.1})
  const name=display('name','Benson',p(986,921,841),navy)
  name.set({order:44,x:p(175,0,0),y:p(-51,98,68)},0)
  sweep(name.glyphs,[[37.04,{x:e=>tall?0:-e.x-330,y:tall?-421:0,scale:.22,ry:57,opacity:0}],[37.56,{x:18,y:-7,scale:1.03,ry:0,opacity:1}],[37.91,{x:0,y:0,scale:1,ry:0,opacity:1}]],e=>e.u*.24)
  const url=w.text('usebenson.com',{id:'url',order:44,...system,size:p(68,62,54),wght:520,tracking:-.033,color:blue,y:p(208,322,312)})
  sweep(url.glyphs,[[37.94,{y:51,opacity:0,blur:9}],[38.24,{y:0,opacity:1,blur:0}]],e=>.25*e.u)
  for(const [start,file] of [[.27,'benson'],[1.4,'find'],[5.24,'ask'],[12.22,'notes'],[17.19,'show'],[24.48,'invite'],[29.93,'nine']] as const)
    w.cue(start,'assets/'+file+'.wav',{gain:7})
  for(const [t,sound,gain] of [
    [0,'move-zoom-out',-6],[.51,'impact-light-firm',-10],[.82,'digital-blip-subtle',-8],[1.35,'swish-medium',-9],[1.97,'foley-glass-touch',-11],
    [2.41,'swipe-fast-firm',-7],[2.87,'foley-card-touch',-6],[3.14,'move-zoom-in',-13],[3.64,'mechanical-slider-light',-11],[4.31,'swish-soft',-9],
    [4.89,'impact-deep-firm',-6],[5.32,'reverse-whoosh-short-soft',-12],[6.47,'zip-in-soft',-10],[7.56,'swipe-fast-soft',-8],[8.63,'foley-paper-slide',-7],
    [9.36,'move-zoom-in',-14],[9.93,'writing-pen-draw',-6],[10.59,'pop-medium-in',-4],[11.08,'digital-process-subtle',-12],[12.21,'swish-soft',-9],
    [13.47,'reverse-whoosh-short-strong',-8],[14.12,'foley-paper-touch',-5],[14.96,'keyboard-typing-quick-medium',-6],[16.24,'keyboard-letter-soft',-7],
    [17.28,'click-snap-soft',-8],[17.99,'writing-highlighter',-9],[19.1,'swipe-fast-soft',-7],[19.48,'tone-step-1',-9],[19.61,'writing-marker-draw',-13],
    [21.16,'tone-step-2',-9],[21.37,'writing-marker-tick',-9],[22.96,'notification-success-pluck',-7],[23.83,'reverse-whoosh-short-strong',-8],[24.56,'swipe-fast-firm',-8],
    [25.42,'shimmer-short-soft',-13],[26.39,'zip-in-medium',-8],[26.84,'keyboard-typing-quick-short',-5],[27.76,'keyboard-space-soft',-6],
    [28.25,'notification-attention-soft',-6],[29.82,'click-toggle-off-soft',-7],[30.31,'swish-soft',-11],[31.09,'keyboard-letter-soft',-6],[31.39,'keyboard-letter-firm',-4],
    [31.77,'pop-small-in',-4],[32.33,'digital-blip-subtle',-9],[33.51,'foley-glass-slide',-7],[33.99,'click-latch-soft',-9],[34.99,'swish-medium',-6],
    [35.49,'foley-card-touch',-6],[36.4,'reverse-whoosh-medium-soft',-5],[37.09,'impact-light-firm',-5],[37.65,'click-snap-medium',-7],[38.16,'notification-success-warm',-8],
  ] as const) w.cue(t,sound,{gain})
})
