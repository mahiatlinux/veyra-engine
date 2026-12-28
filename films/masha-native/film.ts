import { film, ramp, type Actor } from '../../engine/index.ts'
import { accent } from '../../engine/motion/signals.ts'
import grid from './grid.json' with { type: 'json' }

const b = (n: number) => n * grid.beats[1]
const ink = '#0A0A0C'
const blue = '#3B82F6'
const cobalt = '#1546F2'
const paper = '#F5F2E7'
const white = '#F5F5F7'
const muted = '#9A9CA6'
const inset = '#1F2025'
const clear = '#00000000'

export default film({
  title: 'Masha - One more rep', duration: 15, fps: 60, seed: 'steel-87', ground: paper,
  character: { arrive: .36, bounce: .13, front: .47, irregular: .16, mass: .38, phase: 1, ambient: .3 },
  fonts: { press: 'bigshoulders', track: 'anybody', logo: 'specialgothicexpandedone', data: './assets/manrope800.ttf', ui: './assets/manrope600.ttf' },
  grid: 'grid.json', mode: 'montage', density: 5,
  cuts: [b(1), b(2), b(3.5), b(12), b(21), b(25), b(28)],
  beats: [
    {name:'Chalk',from:0,to:b(3.5),idea:'Read the weight plate as a letter',words:'ONE MORE REP.',focus:['one','more','rep'],carries:[]},
    {name:'Increment',from:b(3.5),to:b(6.5),idea:'Tap the plus once',words:'Reps 8 9',focus:['count','plus'],carries:[]},
    {name:'Log',from:b(6.5),to:b(9.5),idea:'Check off the set',words:'Bench Press 60 9',focus:['exercise','tick'],carries:['count']},
    {name:'Record',from:b(9.5),to:b(12),idea:'Get a live record',words:'PR',focus:['pr'],carries:['tick']},
    {name:'Medal',from:b(12),to:b(16),idea:'Turn the plate into a medal',words:'PERSONAL BEST',focus:['best','plate'],carries:[]},
    {name:'Drink',from:b(16),to:b(21),idea:'Top up during rest',words:'1,500 ml + 500 ml Goal reached',focus:['amount','added'],carries:['surface']},
    {name:'Clock',from:b(21),to:b(25),idea:'Run out the rest',words:'Rest over',focus:['digits','rest'],carries:[]},
    {name:'Encore',from:b(25),to:b(28),idea:'Go back for another set',words:'AGAIN.',focus:['again'],carries:[]},
    {name:'Brand',from:b(28),to:15,idea:'Name the logbook',words:'Masha Your gym logbook',focus:['brand','mark'],carries:[],hold:true}
  ]
}, w => {
  const [width,height] = w.frame
  const wide = width > height
  const tall = height > width
  const camera = w.camera
  camera.set({ shutter:.76, grain:.036, fov:26 },0)
  const headline = {font:'press',size:780,wght:900,opsz:72,tracking:-.035,color:ink}
  const ratio = w.pick(1,.59,.58)
  const opener = w.group({scale:ratio}).set({opacity:0},b(3.5))
  const one = w.text('NE',{id:'one',parent:opener,...headline,x:326})
  const more = w.group({parent:opener,opacity:0}).set({opacity:1},b(1)).set({opacity:0},b(2))
  const m = w.text('M',{parent:more,...headline,x:-635})
  const re = w.text('RE',{id:'more',parent:more,...headline,x:524})
  one.set({opacity:0},b(1))
  const rep = w.text('REP.',{id:'rep',parent:opener,...headline,size:1020,color:paper,opacity:0}).set({opacity:1},b(2))
  const face = w.shape({id:'stamp',hidden:true,w:640,h:640,fill:'#1547D7',shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t) {
      float r = length(p);
      float light = dot(normalize(p),vec2(-.67,-.74));
      float ridges = smoothstep(295.,298.,r)-smoothstep(300.,303.,r)
                    -smoothstep(264.,269.,r)+smoothstep(269.,275.,r)
                    +smoothstep(120.,125.,r)-smoothstep(125.,130.,r);
      c.rgb += .27*light*ridges + .068*(hash21(floor(p*2.))-.5) + .055*light;
      return c;
    }`})
  for(const side of [0,180]){
    const press = w.group({parent:face,rz:side})
    for(const [i,letter] of [...'MASHA'].entries()){
      const around = w.group({parent:press,rz:(i-2)*20.5})
      w.text(letter,{parent:around,y:-200,font:'logo',size:66,color:white})
    }
    w.text('20',{parent:press,x:200,y:-15,font:'data',size:80,color:white,tracking:-.05})
    w.text('KG',{parent:press,x:200,y:37,font:'data',size:30,color:white})
  }
  const plate = w.solid({id:'plate',geometry:{type:'disc',r:320,depth:98,bevel:14},front:face,back:face,color:'#1647E7',rough:.44,coat:.18,order:4})
  for(const [r,d,col,metal] of [[106,104,'#252A32',.65],[93,110,'#C6CEDC',.86],[59,113,'#08090C',.2]] as const){
    w.solid({parent:plate,geometry:{type:'disc',r,depth:d,bevel:4},color:col,metal,rough:.26})
  }
  plate.set({x:-367*ratio,scale:ratio,rz:-65,ry:-68},0)
    .set({x:-63*ratio,scale:ratio*.91,rz:22,ry:33},b(1)).set({opacity:0},b(2))
    .set({opacity:1,x:0,scale:2.45,rz:-35,ry:26},b(12)).set({opacity:0},b(16))
  camera.set({ground:cobalt},b(2)).set({ground:ink},b(3.5))
  const log = w.group({opacity:0}).set({opacity:1},b(3.5)).set({opacity:0},b(12))
  const table = w.group({parent:log})
  const data = {font:'data',color:white,size:21}
  const label = {font:'ui',color:muted,size:13}
  const card = w.shape({parent:table,w:356,h:350,radius:26,fill:'#141417',stroke:'#303137',strokeWidth:.6,y:54})
  w.text('Bench Press',{parent:table,id:'exercise',...data,size:22,x:-158,y:-88,align:'left',tracking:-.035})
  w.text('3 × 8 · 60 kg · rest 1 min',{parent:table,...label,x:-158,y:-60,align:'left'})
  for (const [i,text] of ['Set','Last','kg','Reps'].entries()) w.text(text,{parent:table,...label,size:12,x:[-140,-87,-8,64][i],y:-24})
  const row = w.shape({parent:table,w:326,h:56,radius:18,fill:inset,y:15})
  const done = b(9)
  const plusAt = b(5.5)
  const check = (parent:Actor,stroke:string,scale:number) => w.shape({parent,points:[[[-7,.5],[-2.2,5.3],[7,-4.5]]],open:true,stroke,strokeWidth:3,scale})
  w.text('1',{parent:row,...label,size:15,x:-140}).set({opacity:0},done)
  w.text('60×8',{parent:row,...label,x:-87})
  const weight = w.text('60',{parent:row,...data,x:-8})
  const logged = w.text('8',{parent:row,...data,x:64}).say(plusAt,'9')
  const tick = w.shape({parent:row,id:'tick',x:134,w:44,h:44,radius:22,fill:'#26272D',stroke:'#42434B',strokeWidth:.6})
  const line = check(tick,'#777983',.84)
  const badge = w.shape({parent:row,id:'badge',x:78,w:25,h:16,radius:6,fill:blue,opacity:0}).set({opacity:1},done)
  w.text('PR',{parent:badge,id:'pr',...data,size:10,tracking:.025})
  const edit = w.group({parent:table,x:84,y:101})
  for(const [i,text] of ['Weight · kg','Reps'].entries()){
    const field = w.group({parent:edit,x:i===0?-156:0})
    const width = i===0?158:136
    w.text(text,{parent:field,...label,x:-width/2,y:-41,align:'left'})
    w.shape({parent:field,w:width,h:48,radius:24,fill:inset})
    for(const sense of [-1,1]){
      const target = i===1 && sense===1
      const button = w.shape({id:target?'plus':'step'+i+sense,parent:field,w:40,h:40,x:sense*(width/2-24),radius:20,fill:'#2B2C32',fill2:'#1E1F22',gradMix:1,stroke:'#46474D',strokeWidth:.55})
      w.shape({parent:button,w:12,h:1.7,fill:white,radius:.85})
      if(sense===1)w.shape({parent:button,w:1.7,h:12,fill:white,radius:.85})
      if(target)accent(button,{at:plusAt,span:.12,by:{scale:-.18}})
    }
  }
  const count = w.text('8',{id:'count',parent:edit,...data}).say(plusAt,'9')
  w.text('60',{parent:edit,...data,x:-156})
  const rpe = w.group({parent:edit,x:-194,y:53})
  w.text('RPE',{parent:rpe,...label})
  for (let i=0;i<5;i++){
    const cell = w.shape({parent:rpe,x:48+i*44,w:36,h:30,radius:15,fill:inset})
    w.text(String(6+i),{parent:cell,...label})
  }
  const framing = w.pick(4.35,2.71,2.68)
  camera.set({x:84,y:95,zoom:w.pick(23,14,14),rz:-15},b(3.5))
    .to({x:84,y:84,rz:-3,zoom:w.pick(11.42,6.8,6.8)},{at:b(3.5),time:.43,bounce:0})
    .to({x:92,y:84,rz:3,zoom:w.pick(11.75,6.9,7.4)},{at:b(4.4),time:.72,front:.1})
    .to({x:76,y:86,rz:0,zoom:w.pick(11.7,6.8,6.8)},{at:plusAt,time:.27})
    .moveTo(card,{at:b(5.94),by:b(6.8),fill:w.pick(1.055,.91,.92)})
    .to({x:0,y:16,zoom:framing,rz:-1.2},{at:b(7.82),time:.28,front:.1,bounce:0})
    .to({x:76,y:10,zoom:w.pick(9.2,6.4,6.3),rz:1.7},{at:b(8.13),time:.45,front:.09,bounce:0})
    .to({x:97,y:15,zoom:w.pick(12.4,8.6,8.4),rz:0},{at:done,time:.44})
    .moveTo(badge,{at:b(9.72),by:b(10.68),fill:w.pick(.64,.76,.7)})
    .to({zoom:w.pick(47,40,34),rz:-5},{at:b(10.68),time:.88,bounce:0,front:.12})
    .to({zoom:164,rz:17},{at:b(11.6),time:.58,bounce:0,front:0})
  camera.set({rz:0},b(12))
  logged.set({x:50,color:muted},done)
  tick.set({fill:blue},done)
  line.set({stroke:white},done)
  const poster = w.group({opacity:0}).set({opacity:1},b(12)).set({opacity:0},b(15.84))
  camera.set({x:0,y:0,zoom:1,ground:paper},b(12))
  const top = w.text('PERSONAL',{id:'personal',parent:poster,...headline,size:600,sy:w.pick(1,1.2,.84),y:w.pick(-250,-395,-230)})
  const best = w.text('BEST',{id:'best',parent:poster,...headline,size:600,sy:w.pick(1,1.2,.84),y:w.pick(250,395,230),color:cobalt})
  top.set({sx:width*.96/top.size(0)[0]},0)
  best.set({sx:width*.96/best.size(0)[0]},0)
  const water = w.group({opacity:0,order:7}).set({opacity:1},b(15)).set({opacity:0},b(21))
  const add = b(18.5)
  const surface = w.shape({id:'surface',parent:water,w:3600,h:3500,fill:'#1F56D6',uniforms:{amplitude:42},shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t) {
      float a = p.x/205.-t*4.;
      float d = p.x/270.+t*2.4;
      float front = p.y+amplitude*(sin(a)*.82+.18*sin(2.*a+1.1));
      float rear = p.y+amplitude*(.8*sin(d)+.24*sin(2.*d+4.)+.7);
      c.rgb = mix(vec3(.078,.188,.443),c.rgb,smoothstep(-1.,1.,front));
      c.a = smoothstep(-1.,1.,max(front,rear));
      return c;
    }`})
  surface.set({y:height*.83,rz:-16,amplitude:110},0)
    .to({y:-height*.29,rz:6,amplitude:54},{at:b(15.18),time:.65,front:.13,bounce:.27})
    .to({y:-height*.215,rz:-5,amplitude:33},{at:b(16.95),time:.87,bounce:.38})
    .to({y:-height*.42,rz:3,amplitude:51},{at:add,time:.58,bounce:.31})
    .to({rz:-3,amplitude:26},{at:b(19.4),time:.5})
  camera.to({ground:ink},{at:b(15.47),time:.24,front:.24})
  const meter = w.group({parent:water,scale:w.pick(3.65,2.85,2.75),y:tall?-90:0})
  const total = w.text('1,500',{parent:meter,id:'amount',...data,size:82,x:-23,y:-54,tracking:-.055}).say(add,'2,000')
  w.text('ml',{parent:meter,...data,size:24,x:106,y:-38})
  w.text('of 2,000 ml',{parent:meter,...label,size:16,color:'#C7D1E8',y:7})
  const goal = w.shape({parent:meter,w:135,h:36,radius:18,y:46,fill:'#FFFFFF1A',stroke:'#FFFFFF40',strokeWidth:.5}).set({fill:blue},add)
  w.text('500 ml to go',{parent:goal,...data,size:14}).say(add,'Goal reached')
  const glasses = w.group({parent:meter,y:tall?173:109})
  for (let i=0;i<3;i++){
    const cup = w.shape({id:i===1?'added':'glass'+i,parent:glasses,x:112*(i-1),w:104,h:58,radius:29,fill:'#FFFFFF28',stroke:'#FFFFFF50',strokeWidth:.65})
    w.text('+ '+[250,500,750][i]+' ml',{parent:cup,...data,size:16})
    if(i===1)accent(cup,{at:add,span:.15,by:{scale:-.15}})
  }
  const clock = w.group({opacity:0,scale:w.pick(.91,1.15,.92)}).set({opacity:1},b(21)).set({opacity:0},b(25))
  camera.set({ground:ink},b(21))
  const left = ramp(b(21.1),b(23.5))
  const seconds = (t:number) => Math.ceil(60*(1-left(t))**1.42)
  const ring = w.shape({parent:clock,w:860,h:860,radius:430,fill:blue,uniforms:{progress:0},shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t) {
      float a = atan(p.x,-p.y)/6.283185;
      float sweep = fract(a);
      c.rgb = mix(c.rgb,vec3(.122,.125,.145),step(progress,sweep));
      c.a = smoothstep(386.,388.,length(p));
      return c;
    }`}).add({progress:t=>seconds(t)===0?1:(1-left(t))**1.42})
  camera.set({shutter:.24},b(21)).set({shutter:.79},b(23.5))
  const digits = w.text(t=>seconds(t)===60?'1:00':'0:'+String(seconds(t)).padStart(2,'0'),{parent:clock,id:'digits',...data,slots:4,size:246,y:-43,tracking:-.06}).set({color:blue},b(23.5))
  const rest = w.text('of 1:00',{parent:clock,id:'rest',...label,size:46,y:120}).say(b(23.5),'Rest over')
  camera.set({ground:cobalt},b(25))
  const encore = w.group({opacity:0}).set({opacity:1},b(25)).set({opacity:0},b(28))
  const repeat = {parent:encore,font:'track',wght:900,wdth:90,tracking:-.023,size:400,color:paper}
  const again = w.text('AGAIN.',{id:'again',...repeat})
  again.set({sx:width*.86/again.size(0)[0]},0)
  camera.set({ground:ink},b(28))
  const sign = w.group({opacity:0,scale:w.pick(1,.64,.62),y:tall?-60:0}).set({opacity:1},b(28))
  const icon = w.shape({parent:sign,id:'mark',image:'assets/icon.png',w:tall?615:328,h:tall?615:328,x:tall?0:-487,y:tall?-367:-40})
  const name = w.text('Masha',{parent:sign,id:'brand',font:'logo',size:tall?304:215,color:white,tracking:-.045,x:tall?0:155,y:tall?92:-44})
  const tagline = w.text('Your gym logbook',{parent:sign,font:'ui',size:tall?80:61,color:'#BCBEC8',tracking:-.025,y:tall?351:145})
  camera.set({zoom:1.56,rz:8},0).to({zoom:1,rz:0},{at:0,time:.26,bounce:.06})
    .to({zoom:.92},{at:b(.8),time:.38,bounce:0})
    .set({zoom:1,rz:0},b(2))
  plate.to({ry:-5,rz:0},{at:0,time:.52,front:.24})
    .to({ry:33,rz:22},{at:b(.82),time:.2})
    .to({ry:8,rz:88},{at:b(1),time:.9,front:.13})
  one.glyphs.set({x:e=>90+e.u*110,blur:10},0).to({x:0,blur:0},{at:e=>.04*e.u,time:.26})
  m.set({x:-807},b(1)).to({x:-635},{at:b(1),time:.18})
  re.glyphs.set({ry:61},b(1)).to({ry:0},{at:e=>b(1)+.03*e.u,time:.23})
  rep.glyphs.set({sy:.28,y:350},b(2)).to({sy:1,y:0},{at:e=>b(2)+.105*e.u,time:.29,bounce:.22})
  rep.to({scale:.84},{at:b(2.47),time:.62,front:.23})
  const dot = rep.glyphs.elements()[3].part
  dot.to({scale:6,y:-1570,x:301},{at:b(3.01),time:.78,front:.015,bounce:0})
  rep.to({x:-554*ratio,y:-279*ratio,rz:-8},{at:b(3),time:.5,front:.08})
  camera.to({zoom:1.58},{at:b(3.12),time:.45,front:.1})
  const logTap = w.shape({parent:log,x:147,y:167,w:16,h:16,radius:8,fill:'#FFFFFFA8',stroke:white,strokeWidth:1,elev:3,opacity:0,order:2})
  logTap.to({x:128,y:101,opacity:1},{at:b(4.82),time:.34,front:.04,bounce:0})
    .to({opacity:0,y:138},{at:plusAt+.11,time:.28,front:0})
    .set({x:169,y:74,scale:1.48},b(7.88))
    .to({x:134,y:15,opacity:1},{at:b(8.22),time:.36,bounce:.03,front:0})
    .to({opacity:0,x:162,y:35},{at:done+.07,time:.25})
  for(const [time,x,y] of [[plusAt,128,101],[done,134,15]]){
    accent(logTap,{at:time,span:.095,by:{scale:-.32,elev:-3}})
    w.shape({parent:log,x,y,w:22,h:22,radius:11,fill:clear,stroke:white,strokeWidth:1.2,opacity:0})
      .set({opacity:.84},time).to({scale:3.9,opacity:0,strokeWidth:.18},{at:time,time:.43,front:.11})
  }
  accent(count,{at:plusAt+.072,span:.07,by:{scale:.56,y:-5}})
  count.set({color:blue},plusAt).to({color:white},{at:b(6),time:.35})
  table.set({ry:9,rx:-4},0).to({ry:0,rx:0},{at:b(4.3),time:.55})
  table.to({ry:-5},{at:b(6.13),time:.26}).to({ry:0},{at:b(6.52),time:.34})
  check(row,blue,.8).set({x:-140,opacity:0},0).set({opacity:1},done)
  weight.to({color:muted},{at:done,time:.27})
  row.to({fill:'#141417'},{at:done,time:.25})
  edit.to({y:171,opacity:0},{at:done,time:.32})
  accent(tick,{at:done,span:.092,by:{scale:-.22}})
  line.set({scale:.25,trimTo:.06},done).to({scale:.84,trimTo:1},{at:done,time:.24,bounce:.33})
  badge.set({scale:.4,rz:20},done).to({scale:1,rz:0},{at:done,time:.34,bounce:.34})
    .to({scale:1.43,rz:-7,elev:4},{at:b(9.77),time:.45})
    .to({rz:3},{at:b(10.79),time:.52,front:.05})

  plate.to({scale:w.pick(.79,.99,.68),rz:42,ry:88},{at:b(12),time:.54,front:.31,bounce:.02})
    .to({ry:149,rz:81,scale:tall?.77:.41},{at:b(13.19),time:.67,front:.03})
    .to({scale:1.4,ry:181,rz:145,y:-90},{at:b(14.29),time:.61,front:.02})
    .to({y:height,ry:217,rz:219},{at:b(15.04),time:.65,front:.015,bounce:0})
  top.glyphs.set({y:-650},0).to({y:0},{at:e=>b(12.1)+.19*(1-e.u),time:.36,bounce:.19})
  best.glyphs.set({y:740},0).to({y:0},{at:e=>b(12.32)+.23*e.u,time:.3,bounce:.17})
  poster.to({scale:.83,rz:-4},{at:b(12.64),time:.87,front:.08})
    .to({y:-height*1.1,scale:.54,rz:9},{at:b(14.91),time:.59,front:0})
  meter.set({y:height,ry:25,rz:-11},0).to({y:tall?-90:0,ry:0,rz:0},{at:b(15.64),time:.46,front:.22})
  glasses.to({y:tall?128:99},{at:b(16.5),time:.49,front:.03}).to({y:tall?400:280},{at:add+.08,time:.46,front:0})
  camera.to({zoom:wide?1.15:1.06,y:wide?62:20},{at:b(17.22),time:.54,front:.04})
    .to({zoom:w.pick(1.49,1.19,1.26),y:tall?-120:-85},{at:add,time:.52,front:.03})
    .to({zoom:3.55,y:tall?-212:-175},{at:b(20.38),time:.68,front:0})
  w.shape({parent:glasses,x:0,y:40,w:20,h:20,radius:10,fill:'#FFFFFFAB',stroke:white,strokeWidth:1.2,opacity:0})
    .to({y:0,opacity:1},{at:add-.26,time:.24,bounce:0}).to({scale:3,opacity:0},{at:add,time:.36})
  total.glyphs.kick({y:e=>-550+e.rnd()*220},e=>add+.038*e.u)
  goal.set({scale:.74},add).to({scale:1},{at:add+.06,time:.4,bounce:.4})
  camera.set({zoom:2.77,y:-52,rz:-6},b(21))
    .to({zoom:1,y:tall?70:0,rz:0},{at:b(21),time:.51,front:.23,bounce:.05})
    .to({zoom:1.28},{at:b(22.47),time:.68,front:.07})
    .to({zoom:1},{at:b(23.5),time:.36,bounce:.28})
    .to({zoom:3.6,y:112},{at:b(24.55),time:.49,front:0})
  digits.set({scale:.8},b(23.5)).to({scale:1},{at:b(23.5),time:.26,bounce:.32})
  rest.to({scale:1.35,color:white},{at:b(23.5),time:.35})
  ring.set({scale:1.42},b(23.5)).to({scale:1},{at:b(23.5),time:.48})
  camera.set({y:0,rz:0,zoom:1},b(25))
  again.glyphs.set({ry:e=>e.u*88,rx:-75,y:e=>504*(e.u-.5)},0).to({ry:0,rx:0,y:0},{at:e=>b(25)+.14*e.u,time:.31})
  const rows=tall?3:2
  for(let i=-rows;i<=rows;i++){
    if(i===0)continue
    const echo = w.text('AGAIN.',{...repeat,outline:.011,sy:.86,sx:again.num('sx',0),opacity:0})
    echo.set({opacity:1,y:Math.sign(i)*(height*.61+140*Math.abs(i))},b(25.84+Math.abs(i)*.184)).to({y:i*341},{at:b(25.84+Math.abs(i)*.184),time:.38,front:.43})
  }
  encore.to({rz:-7,scale:1.07},{at:b(26.28),time:.72,front:.1})
    .to({scale:3.46,rz:-23},{at:b(27.53),time:.6,front:.02})
  icon.set({rz:-140,x:tall?0:-620,y:tall?-820:-343,scale:2.4},0)
    .to({x:tall?0:-487,y:tall?-367:-40,rz:0,scale:1},{at:b(28),time:.55,bounce:.2})
  name.glyphs.set({scale:.3,y:e=>-380*(1-e.u*.85),ry:81,opacity:0},0)
    .to({scale:1,opacity:1,y:0,ry:0},{at:e=>b(28.1)+.17*e.u,time:.39,bounce:.19})
  tagline.set({opacity:0,blur:9,y:270},0).to({y:tall?351:145,opacity:1,blur:0},{at:b(28.79),time:.58})

  for(const [at,sound,gain] of [
    [0,'impact-heavy-firm',-1],[.94,'mechanical-latch-heavy',-3],[2,'impact-deep-hard',0],[3.45,'swish-hard',-3],
    [5.5,'click-tap-firm',3],[5.62,'data-number-land',-6],[6.49,'whoosh-medium-medium',-3],[8.65,'zip-in-soft',-4],
    [9,'click-latch-medium',2],[9.14,'notification-success-pluck',1],[10.24,'swipe-fast-firm',-1],[11.94,'reverse-whoosh-short-strong',-2],
    [12,'cinematic-metal-big',-4],[12.89,'impact-light-hard',0],[14.81,'swish-medium',-2],[15.37,'props-splash',2],
    [18.5,'props-drip',2],[18.93,'notification-success-bubble',-3],[21,'swipe-fast-firm',-3],[21.25,'time-clock-fast',-5],
    [23.5,'tone-ding-high',1],[25,'impact-heavy-hard',0],[26,'mechanical-ratchet-light',-2],[27.85,'whoosh-fast-hard',-2],
    [28.48,'mechanical-lock-heavy',1],[28.86,'sting-minimal-short',-6]
  ] as const)w.cue(b(at),sound,{gain})
})
