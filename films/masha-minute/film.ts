import { film, ramp, type Actor, type World } from '../../engine/index.ts'
import { pointer } from '../../engine/pointer.ts'
import { accent } from '../../engine/motion/signals.ts'
import { bend, enter } from '../../engine/letters.ts'

const ink = '#0a0a0c'
const frost = '#f3f5fa'
const blue = '#3b82f6'
const cobalt = '#1f56d6'
const red = '#f0564a'
const cuts = [3.75, 15, 30, 37.5, 52.5]

export default film({
  title: 'Masha | A day late', duration: 60, fps: 60, seed: 'saturday-16', ground: ink,
  character: { arrive: .51, bounce: .045, front: .43, irregular: .13, mass: .22, phase: .32, ambient: .4 },
  fonts: { name: './assets/manrope.ttf', loud: 'anybody', italic: 'brygada1918-italic' },
  images: { brand: 'assets/brand.png' },
  grid: 'grid.json', mode: 'continuous', density: 4, cuts, accents: [blue, red, cobalt],
  beats: [
    { name:'Yesterday', from:0, to:3.75, idea:'A missed Friday breaks the run of checks.', words:'Missed leg day?', focus:['missed','legday','fri'], carries:[] },
    { name:'Launch', from:3.75, to:7.5, idea:'The date turns into the launcher icon.', words:'Meet Masha. Your workout log for Android.', focus:['tile','masha'], carries:[] },
    { name:'Plan', from:7.5, to:9.375, idea:'The split opens like a fan. Legs was on Friday.', words:'Push / Pull / Legs', focus:['before2'], carries:['tile'] },
    { name:'Choose', from:9.375, to:12.1875, idea:'Choose Legs in the Shift week sheet.', words:'Pick today’s workout. The rest of the week moves with it.', focus:['picker'], carries:['before2'] },
    { name:'Saturday', from:12.1875, to:15, idea:'The three days move one day later. Legs turns blue.', words:'Saturday it is.', focus:['after2','today'], carries:['picker'] },
    { name:'Memory', from:15, to:18.75, idea:'Put the previous weight beside the new one.', words:'Last time. 60 kg. This time. 62.5 kg.', focus:['then','weight','now'], carries:[] },
    { name:'Targets', from:18.75, to:21.5625, idea:'Resolve the change into the suggested targets.', words:'Today’s targets', focus:['targets'], carries:['weight'] },
    { name:'Slide', from:21.5625, to:24.375, idea:'Move back up to the start control. Pull it all the way.', words:'Slide to start', focus:['start','thumb'], carries:['hero'] },
    { name:'Record', from:24.375, to:28.125, idea:'The table already has the target. One tap earns a PR.', words:'Front Squat', focus:['lift0','set0'], carries:['thumb'] },
    { name:'Rest', from:28.125, to:30, idea:'The tick expands into two minutes of rest.', words:'of 2:00', focus:['clock'], carries:['set0'] },
    { name:'Break', from:30, to:32.8125, idea:'A wave carries the type up with it.', words:'Water break.', focus:['water','break'], carries:[] },
    { name:'Drink', from:32.8125, to:35.625, idea:'Add 500 ml to the daily count.', words:'1,500 ml of 2,500 ml', focus:['add','drank'], carries:['tank'] },
    { name:'Bell', from:35.625, to:37.5, idea:'The last two seconds before the chime.', words:'Rest over', focus:['alarm'], carries:['tank'] },
    { name:'Working sets', from:37.5, to:43.125, idea:'Count eight more sets as the rests disappear.', words:'Front Squat, Leg Press, Leg Curl. 9/9 sets.', focus:['count','lift0','lift1','lift2'], carries:[] },
    { name:'Save', from:43.125, to:45, idea:'Follow the last set into the summary and confirm.', words:'Finish workout', focus:['save'], carries:['lift2'] },
    { name:'Fire', from:45, to:48.75, idea:'A check becomes a flame. The streak is safe.', words:'8-week streak', focus:['fire','streak'], carries:['save'] },
    { name:'Logbook', from:48.75, to:52.5, idea:'One personal record fits into sixteen weeks of training.', words:'Heaviest weight. Consistency.', focus:['record','heat'], carries:['record'] },
    { name:'The same week', from:52.5, to:56.25, idea:'Friday is still red. Saturday completes the week.', words:'Missed a day. Kept the streak.', focus:['day','kept','sat'], carries:[] },
    { name:'Sign off', from:56.25, to:60, idea:'Saturday rolls into the tile.', words:'Masha. Your workout log for Android.', focus:['tile','masha'], carries:['sat'], hold:true },
  ],
}, build)

function build(w: World) {
  const [W,H] = w.frame
  const p = w.pick.bind(w)
  const b = w.beat.bind(w)
  const cam = w.camera
  const base = p(0, 75, 0)
  const span = (id:string, from:number, until:number, order=0) =>
    w.group({id,opacity:0,order}).set({opacity:1},from).set({opacity:0},until)
  const ui = (parent:Actor,id:string,picture:string,box:number[],x=0,y=0,order=0) => {
    const [,,width,height] = box
    return w.shape({id,parent,x,y,order,w:width,h:height,image:'assets/'+picture+'.png',region:box.map(q=>q*5)})
  }
  const click = (parent:Actor,id:string,size:number,x:number,y:number) =>
    pointer(w,{id,parent,size,x,y,kind:'arrow',stroke:'#151820',fill:'#ffffff',strokeWidth:size*.046,elev:size*.13,order:30})
  const smooth = (t:number,a:number,z:number) => {
    const u=ramp(a,z)(t)
    return u*u*(3-2*u)
  }
  cam.set({y:base,grain:.033,shutter:.45,fov:p(26,40,26)},0)

  const silk = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t){
    vec2 d=fract((p+vec2(8.,7.))/18.)-.5;
    float holes=1.-smoothstep(.028,.08,length(d));
    float light=dot(p,vec2(.00042,.00029))+.06*t;
    float window=1.-smoothstep(.09,.35,abs(fract(light)-.5));
    return vec4(c.rgb-holes*.075-window*.022+noise2(p*.009)*.009,c.a);
  }`
  const yesterday = span('yesterday',0,3.75)
  const pills=Array.from({length:7},(_,i)=>{
    const day = ui(yesterday,i===4?'fri':'date'+i,'week0',[55.71*i,0,49.72,66],(i-4)*477,0)
    day.set({scale:8.4,rz:i%2?4:-6},0).to({rz:0},{at:i*.193,time:.4})
    if(i===4)day.to({scale:p(6.5,5.4,5.1),x:p(-630,0,0),y:p(0,-359,-303),rz:-12,ry:8},{at:1.65,time:.79,front:.18})
      .to({rz:0,ry:0,x:0,y:0,scale:6},{at:3.37,time:.46,front:.05})
    else day.to({x:(i-4)*920,y:((i%3)-1)*1222,ry:-52,opacity:0},{at:1.36+.04*i,time:.53,front:.1})
    return day
  })
  cam.set({x:-1960,zoom:1.09,rz:-13,aperture:10},0)
    .to({x:-1010,rz:-5,zoom:.93},{at:.11,time:.57,front:.06})
    .to({x:0,zoom:1.22,rz:3},{at:.58,time:.66,front:.04})
    .to({zoom:p(.78,.59,.67),rz:0},{at:1.18,time:.69,front:.07})
    .to({zoom:1,aperture:0},{at:1.69,time:.76})
    .to({zoom:1.05},{at:2.28,time:1.73,front:.04})
  const question=w.group({parent:yesterday,x:p(201,0,0),y:p(0,153,123)})
  const missed=w.text('MISSED',{parent:question,id:'missed',font:'loud',wght:865,wdth:102,tracking:-.047,size:p(294,215,219),y:p(-122,-86,-80),color:frost})
  const legs=w.text('leg day?',{parent:question,id:'legday',font:'italic',wght:530,size:p(275,213,207),y:p(109,96,90),tracking:-.036,color:red})
  missed.glyphs.set({y:e=>120+82*e.u,rx:80,blur:14,opacity:0},0)
    .to({y:0,rx:0,blur:0,opacity:1},{at:e=>1.67+.29*e.u,time:.58,front:.25})
    .to({opacity:0,y:-445,rz:e=>e.rnd(3)*24},{at:e=>3.31+.16*e.u,time:.39,front:.03})
  enter(legs,'fan',2.08,.46,.17,1)
  legs.glyphs.to({opacity:0,y:403,rz:e=>e.rnd(1)*32},{at:e=>3.42-.1*e.u,time:.41,front:.03})
  w.cue(.1,'click-toggle-soft',{on:pills[0]}).cue(.51,'click-toggle-medium',{on:pills[2]})
    .cue(.92,'impact-deep-firm',{gain:1}).cue(1.66,'swish-medium').cue(2.26,'foley-paper-slide').cue(3.57,'move-spin',{gain:-5})

  const brand=w.group({id:'identity',order:12,opacity:0})
  brand.set({opacity:1},3.75).set({opacity:0},7.95).set({opacity:1},55.92)
  const ground=w.shape({id:'paper',parent:brand,w:3350,h:3350,fill:frost,shader:silk})
  ground.set({opacity:0},7.95)
  cam.set({x:0,zoom:1,ground:frost},3.75)
  const lock=w.group({parent:brand,id:'lock'})
  const tile=w.solid({id:'tile',opacity:0,parent:lock,geometry:{type:'slab',w:332,h:332,depth:54,radius:82,bevel:8},color:'#262831',metal:.69,rough:.28,coat:.25,glow:.92,front:'brand',back:'brand',order:3})
  const shade=w.shape({parent:lock,w:300,h:300,y:28,radius:68,fill:'#08192c61',blur:44,order:1})
  shade.add({x:t=>tile.num('x',t)+12,y:t=>tile.num('y',t),scale:t=>tile.num('scale',t)-1,rz:t=>tile.num('rz',t),sx:t=>-.81*(1-Math.abs(Math.cos(tile.num('ry',t)*Math.PI/180)))})
  const logo=w.text('Masha',{id:'masha',parent:lock,font:'name',size:p(248,236,216),tracking:-.071,color:ink,x:p(187,0,0),y:p(-37,136,108),order:2})
  const caption=w.text('Your workout log for Android.',{id:'logline',parent:lock,font:'name',size:p(49,44,42),tracking:-.034,color:'#434956',x:p(180,0,0),y:p(139,321,270),order:2})
  const icon={x:p(-425,0,0),y:p(0,-196,-159),scale:p(.98,.93,.80),ry:-8,rx:5,rz:-4}
  tile.set({opacity:1,ry:-87,rx:15,rz:14,scale:1.55},3.75)
    .to({ry:10,rx:-5,rz:-5,scale:1.12},{at:3.75,time:.72,front:.24})
    .to(icon,{at:4.39,time:.94,front:.11})
    .to({rx:0,ry:0,rz:0},{at:5.4,time:2.3,front:.06})
    .to({ry:73,rx:16,x:p(-1580,-940,-930),y:-509,rz:-54,scale:1.83},{at:6.93,time:.92,front:.05})
    .set({opacity:0},7.95)
  const meet=w.text('Meet',{id:'meet',font:'italic',size:p(193,169,144),wght:560,color:ink,tracking:-.028,parent:lock,y:p(0,112,89),x:p(90,0,0)})
  enter(meet,'fold',4.41,.48,.18,1)
  meet.to({y:p(-176,-12,-3),scale:.58,opacity:0,blur:9},{at:5.12,time:.49,front:.04})
  logo.glyphs.set({y:131,rx:-55,opacity:0,blur:18},0).to({y:0,rx:0,blur:0,opacity:1},{at:e=>5.11+e.u*.21,time:.61,front:.17})
  caption.glyphs.set({opacity:0,y:27},0).to({opacity:1,y:0},{at:e=>5.65+e.u*.47+e.rnd(2)*.04,time:.36})
  logo.to({x:W*.96,y:-311,rz:13,blur:13,opacity:0},{at:6.99,time:.67,front:.03})
  caption.to({y:H*.66,blur:8,opacity:0},{at:7.03,time:.55,front:.06})
  cam.to({zoom:1.095},{at:4.69,time:3.2,front:.02})
    .to({zoom:1},{at:7.2,time:.55})
  w.cue(3.77,'impact-medium-hard',{gain:-3}).cue(4.62,'foley-card-slide').cue(5.29,'zip-in-soft',{gain:-2})
    .cue(5.62,'click-snap-soft',{gain:-3}).cue(7.18,'whoosh-medium-hard',{gain:-2})

  const split=span('split',6.83,15,13)
  const table=w.group({parent:split,id:'table'})
  const dayDistance=p(559,305,328)
  const compact=p(false,true,false)
  for(let i=0;i<3;i++){
    const side=i-1
    const pos={x:compact?side*109:side*dayDistance,y:compact?side*376:side*37,scale:p(2.95,2.32,1.72),rz:compact?-4:side*3}
    const day=ui(table,'before'+i,'day0'+i,[0,0,176,156])
    day.set({opacity:0,x:side*92,y:1170,ry:54,rz:-22,scale:4,blur:14},0)
      .to({...pos,ry:-8,opacity:1,blur:0},{at:6.98+i*.133,time:.82,front:.1})
      .to({ry:1,rz:0},{at:7.95,time:1.3,front:.07})
      .to({ry:-88,x:pos.x-112,blur:5},{at:11.96+i*.115,time:.36,front:.02})
      .set({opacity:0},12.42+i*.115)
    const after=ui(table,'after'+i,'day1'+i,[0,0,176,156])
    after.set({opacity:0,x:pos.x-112,y:pos.y,ry:88,scale:pos.scale,blur:8},0)
      .set({opacity:1},12.36+i*.115)
      .to({...pos,ry:0,blur:0},{at:12.4+i*.115,time:.44,front:.18})
      .to(i===2?{x:0,y:p(-80,-135,-101),ry:0,rz:-5,scale:p(3.42,3.74,3.22)}:{x:-W*(1.46-.27*i),y:-633,ry:44,rz:-30,opacity:0},{at:13.02+.047*i,time:.65,front:.04})
      .to({scale:5,rz:0,y:-768,opacity:0},{at:14.73,time:.49,front:.02})
    for(const card of [day,after])card.set({elev:19,shade:'#1b2a504d'},0)
    w.cue(7.3+i*.135,'foley-card-touch',{gain:-2}).cue(12.4+i*.115,'appear-flip-quick',{gain:-3})
  }
  table.to({x:p(-327,-60,-266),y:p(-33,-210,-17),scale:p(1.26,1.24,1.49)},{at:8.11,time:.95,front:.04})
    .to({x:0,y:0,scale:1.08,rz:-8,blur:16,opacity:.32},{at:9.04,time:.69,front:.12})
    .to({scale:1,rz:0,blur:0,opacity:1},{at:12.12,time:.89,front:.08})
    .to({scale:1.074,y:-29},{at:13.62,time:1.8,front:.038})
  const picker=ui(split,'picker','shift',[0,0,400,321])
  picker.set({scale:p(2.69,2.36,2.29),y:1600,rx:-26,rz:6,elev:28,shade:'#0d172a84',blur:11},0)
    .to({y:0,rx:1,rz:0,blur:0},{at:9.01,time:.69,front:.23})
    .to({scale:p(2.91,2.49,2.42),y:-33},{at:9.75,time:1.65,front:.04})
    .to({y:p(-540,-122,-304),x:p(62,7,136),scale:p(4.55,2.55,3.35),ry:p(4,-3,1),rz:-2},{at:10.65,time:.95,front:.05})
    .to({rx:25,opacity:0,blur:21,y:1840,rz:13},{at:12.24,time:.56,front:.04})
  const choice=click(picker,'choice',34,145,335)
  choice.to({x:-26,y:107,rz:-14},{at:10.67,time:1.21,front:.17})
    .to({pressure:1},{by:b(26),time:.12})
    .to({pressure:0},{at:12.24,time:.13})
  accent(picker,{at:b(26),span:.129,by:{scale:-.127}})
  const tap=w.shape({parent:picker,x:0,y:111,w:367,h:66,radius:22,corners:[0,0,1,1],fill:'#ffffff38',opacity:0})
  accent(tap,{at:b(26),span:.138,by:{opacity:1}})
  const today=w.text('Saturday it is.',{id:'today',parent:split,font:'italic',color:ink,wght:630,tracking:-.032,size:p(140,134,118),y:p(312,331,291)})
  enter(today,'fold',13.46,.53,.31,1)
  today.glyphs.to({y:390,opacity:0},{at:e=>14.69+.18*e.u,time:.39,front:.02})
  w.cue(9.15,'swipe-medium-firm').cue(10.94,'move-zoom-in',{gain:-4}).cue(b(26),'click-button-firm',{on:choice})
    .cue(13.39,'swish-soft').cue(13.55,'click-clip-medium')

  cam.set({ground:cobalt},15).to({ground:ink},{at:18.1,time:.69,front:.03})
  const memory=span('memory',15,19.27,3)
  const size=p(456,288,287)
  const last=w.text('Last time',{id:'then',parent:memory,font:'italic',size:size*.345,wght:540,color:frost,y:-size*.615,tracking:-.027})
  const now=w.text('This time',{id:'now',parent:memory,font:'italic',size:size*.345,wght:540,color:frost,y:-size*.615,tracking:-.027})
  const value=w.text('62.5',{id:'weight',parent:memory,font:'loud',wght:820,wdth:96,color:frost,size,tracking:-.026})
  const was=w.text('60',{id:'prev',parent:memory,font:'loud',wght:820,wdth:96,color:frost,size,tracking:-.026})
  const unit=w.text('kg',{id:'kilos',parent:memory,font:'name',size:size*.371,color:frost,tracking:-.063,y:size*.172})
  const exercise=w.text('FRONT SQUAT',{id:'exercise',parent:memory,font:'name',size:p(47,38,38),color:'#bbcfff',y:size*.703,tracking:.12})
  const handoff=(was.size(0)[0]-value.size(0)[0])/2
  const offset=(unit.size(0)[0]+size*.07)/2
  const unitX=(value.size(0)[0]+size*.07)/2
  was.set({x:-offset},0)
  value.set({x:-offset},0)
  unit.set({x:unitX+handoff},0).to({x:unitX},{at:16.44,time:.57,front:.07})
  enter(last,'roll',15,.45,.24,1)
  last.glyphs.to({y:-174,opacity:0,blur:19},{at:e=>16.43+e.u*.09,time:.34,front:.05})
  enter(now,'fold',16.62,.57,.17,-1)
  const zero=was.glyphs.elements()[1].part
  const six=was.glyphs.elements()[0].part
  zero.to({y:-size*1.04,opacity:0,rx:76,blur:29},{at:16.57,time:.51,front:.09})
  six.to({x:handoff},{at:16.44,time:.57,front:.07}).set({opacity:0},17.34)
  value.glyphs.elements()[0].part.set({opacity:0},0).set({opacity:1},17.34)
  value.glyphs.filter(e=>e.i>0).set({opacity:0,blur:31,y:size*.91,rx:-67},0)
    .to({opacity:1,blur:0,y:0,rx:0},{at:e=>16.59+.13*e.u,time:.47,front:.18})
  memory.set({scale:2.31,rz:-5,blur:27},15)
    .to({scale:1,rz:0,blur:0},{at:15,time:.58,front:.46})
    .to({scale:1.092},{at:15.71,time:1.37,front:.025})
    .to({scale:1},{at:16.59,time:.67})
    .to({scale:1.058},{at:17.08,time:1.65,front:.04})
    .to({x:p(-370,-244,-223),y:-121,scale:.16,rz:-6,opacity:0},{at:18.16,time:.68,front:.022})
  exercise.glyphs.set({opacity:0},0).to({opacity:1},{at:e=>15.37+e.u*.26,time:.23})
  w.cue(15,'impact-heavy-firm').cue(16.57,'mechanical-slider-light').cue(16.9,'data-number-land').cue(18.45,'whoosh-fast-medium')
  const dashboard = span('dashboard',18.15,24.6)
  const arm = w.group({parent:dashboard,id:'arm',scale:p(3.45,2.46,2.34)})
  const hero = ui(arm,'hero','hero',[0,16,384,148],0,-160)
  const track = w.shape({parent:arm,id:'start',x:0,y:-126,w:352,h:48,radius:24,fill:'#2650a0'})
  const progress = w.shape({parent:arm,id:'progress',x:-172,ax:0,y:-126,w:40,h:40,radius:20,fill:blue})
  const slide = ui(arm,'slide','swipe',[0,0,120,21],24,-126)
  const thumb = w.shape({parent:arm,id:'thumb',x:-152,y:-126,w:40,h:40,radius:20,fill:'#ffffff',fill2:'#dbe6fa',gradMix:1,gradAngle:64,elev:4,shade:'#02051488'})
  ui(thumb,'chevron','arrow',[0,0,18,18])
  const title = ui(arm,'targetLabel','targets',[0,20,384,36],0,-48)
  const targets = ui(arm,'targets','targets',[0,59,384,199],0,72.5)
  const grab = click(arm,'slideTip',36,-152,-126)

  const log = span('log',23.92,43.65,4)
  log.set({opacity:0},28.32).set({opacity:1},37.5)
  const page = w.group({id:'page',parent:log,scale:p(3.27,2.42,2.19)})
  const stack = [0,1,2].map(i=>{
    const sheet = w.group({id:'sheet'+i,parent:page,y:i*383})
    const lift=ui(sheet,'lift'+i,'lift'+i+0,[0,0,384,371])
    const done = ui(sheet,'complete'+i,'lift'+i+1,[0,0,384,371],0,0,3)
    const tasks = [0,1].map(j=>ui(sheet,'set'+(3*i+j),'lift'+i+1,[9,140+57*j,366,56],0,-17.5+57*j,2))
    return {sheet,lift,done,tasks}
  })
  const press = click(page,'setTip',41,158,-17)

  arm.set({ry:-17,rx:12,rz:-5,x:p(530,300,350),y:250,scale:3,blur:20},18.15)
    .to({ry:-7,rx:4,rz:-1,x:0,y:p(-183,34,-83),scale:p(3.46,2.44,2.32),blur:0},{at:18.24,time:.75,front:.17})
    .to({ry:1,rx:-2,rz:.4},{at:19.1,time:2.6,front:.08})
    .to({y:p(115,110,65),rx:0,ry:0,rz:0,scale:p(2.32,2.52,2.13)},{at:20.6,time:.83,front:.04})
    .to({y:p(520,321,308),scale:p(4.18,2.58,2.48)},{at:21.58,time:.69,front:.1})
    .to({ry:p(3.5,1.5,2),rz:-2,rx:-3},{at:22.8,time:1,front:.06})
    .to({x:-370,ry:19,rz:-8,y:628,blur:8,opacity:0},{at:24.015,time:.47,front:.02})
  hero.set({opacity:0},0).to({opacity:1},{at:18.34,time:.38})
  for(const a of [track,thumb,slide,progress])a.set({opacity:0},0).to({opacity:1},{at:18.4,time:.32})
  title.set({x:-140,opacity:0},0).to({x:0,opacity:1},{at:18.33,time:.59})
  targets.set({x:92,scale:1.08,opacity:0},0).to({x:0,scale:1,opacity:1},{at:18.27,time:.8})
  const drag = (t:number) => smooth(t,b(49.1),b(50.9))
  progress.add({w:t=>304*(drag(t)-smooth(t,23.88,24.17)),x:t=>304*smooth(t,23.88,24.17),scale:t=>-.01*drag(t),opacity:t=>-smooth(t,23.84,24)})
  thumb.add({x:t=>304*drag(t)})
    .to({scale:1.12,fill:blue,fill2:'#92c1ff'},{at:b(49),time:.25})
    .to({scale:1.33,fill:'#eaf5ff',fill2:'#ffffff'},{at:b(51),time:.19})
  slide.to({opacity:0,x:65},{at:23.22,time:.46})
  grab.set({x:-24,y:200,opacity:0,rz:29},0)
    .to({x:-152,y:-126,opacity:1,rz:6},{at:b(47.15),time:.65,front:.08})
    .set({x:-152,y:-126},22.91)
    .to({pressure:1},{at:22.91,time:.11})
    .to({rz:-9},{at:23.06,time:.67})
    .to({pressure:0},{at:23.87,time:.1})
    .to({x:-60,y:-32,opacity:0},{at:23.95,time:.28})
    .add({x:t=>304*drag(t)})
  cam.to({x:p(-58,-21,-14),zoom:1.053},{at:22.1,time:.96,front:.03})
    .to({x:p(24,2,5),zoom:p(1.019,1.01,1.018)},{at:23.1,time:1,front:.025})
    .to({x:0,zoom:1},{at:24,time:.76})
  const shine=w.shape({id:'light',parent:dashboard,w:4220,h:4220,x:p(611,379,373),y:0,opacity:0,order:40,
    fill:'#dff2ff',uniforms:{pulseRadius:0},shader:`vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
      float delta=length(p)-pulseRadius;
      float sheen=1.-smoothstep(-23.,298.,abs(delta));
      return vec4(mix(vec3(.22,.42,.86),c.rgb,sheen),(.36+sheen*.64)*(1.-smoothstep(12.,610.,delta)));
    }`})
  shine.to({pulseRadius:2018,opacity:.84},{at:23.93,time:.62,front:.035})
    .to({opacity:0},{at:24.16,time:.4,front:.08})
  w.cue(b(49),'click-tap-medium',{on:thumb})
  w.cue(23.49,'swipe-medium-soft',{gain:1})
  w.cue(23.89,'mechanical-latch-light',{on:thumb,gain:-2})
  w.cue(24.1,'whoosh-fast-soft')

  const ticks = [b(57),b(81.5),b(83),b(84.9),b(85.7),b(86.5),b(88.4),b(89.1),b(89.8)]
  page.set({opacity:0,scale:.5,x:p(590,370,334),y:-90,ry:-39,rz:7,blur:21},0)
    .to({opacity:1,scale:p(2.49,2.44,2.22),x:0,y:0,ry:5,rz:0,blur:0},{at:24.01,time:.67,front:.1})
    .to({ry:-3,rx:-2,y:120,scale:p(3.3,2.56,2.5)},{at:24.8,time:1.42,front:.08})
    .to({ry:0,rx:0,x:p(-447,-279,-273),y:p(-14,57,42),scale:p(6.72,4.03,3.96)},{at:26.04,time:.6,front:.06})
    .to({x:p(-551,-305,-299),scale:p(7.06,4.22,4.13)},{at:26.96,time:.86,front:.1})
    .to({y:122,x:p(-880,-711,-683),blur:17,opacity:0},{at:27.72,time:.48,front:.14})
    .set({ry:0,rx:-3,x:p(397,0,0),y:p(0,177,103),scale:p(2.24,2.29,1.86),blur:0,opacity:1},37.5)
    .to({ry:-3,rx:1,x:p(407,-9,-6),y:p(-4,194,104),scale:p(2.42,2.38,1.91)},{at:37.55,time:1.26,front:.08})
    .to({x:p(399,12,0),ry:4,rx:3,y:p(5,176,108),scale:p(2.29,2.28,1.89)},{at:39.02,time:.86,front:.04})
    .to({x:p(415,-7,-8),ry:-2,rx:-3,y:p(-3,197,108),scale:p(2.34,2.34,1.91)},{at:40.86,time:.62,front:.06})
    .to({y:-800,rx:19,scale:1.8,blur:18,opacity:0},{at:42.7,time:.83,front:.04})
  press.set({opacity:0,x:198,y:134,rz:18},0).to({x:158,y:-17.5,rz:0,opacity:1},{at:25.66,time:.73,front:.07})
    .to({scale:.68},{at:25.99,time:.7})
    .to({x:198,y:34,rz:13,opacity:0},{at:26.87,time:.39})
    .set({x:100,y:225,scale:1,rz:10,opacity:1},37.5)
  const spread = (index:number) => ({x:p(0,-464,-508)*index,y:p(383,0,0)*index})
  for(const [i,{sheet,lift}] of stack.entries()){
    lift.set({elev:25,shade:'#13255270'},37.5)
    sheet.set(spread(i),37.5)
      .add({opacity:t=>-smooth(Math.hypot(sheet.num('y',t),sheet.num('x',t)),158,366)},t=>Number(t>=37.5))
  }
  for(const [i,{sheet,done,tasks}] of stack.entries()){
    const finish=ticks[3*i+2]
    done.set({opacity:0},0).set({opacity:1},finish)
    tasks.forEach((task,j)=>{
      const hit=ticks[3*i+j]
      task.set({opacity:0},0).set({opacity:1},hit).set({opacity:0},finish)
      const check=ui(sheet,'check'+(3*i+j),'lift'+i+1,[327,146+57*j,46,46],158,-16.5+57*j,4)
      check.set({opacity:0},0).set({opacity:1},hit).set({opacity:0},hit+.33)
      accent(check,{at:hit+.094,span:.094,by:{scale:.14}})
    })
    accent(sheet,{at:finish,span:.17,by:{scale:-.018}})
    if(i>0){
      const shift=ticks[3*i-1]+.134
      stack.forEach(({sheet:layer},index)=>layer.to(spread(index-i),{at:shift,time:.475,front:.14}))
      w.cue(shift+.12,'swipe-fast-firm',{gain:-3})
    }
  }
  ticks.forEach((hit,i)=>{
    const row=i%3
    if(i>0)press.to({x:158,y:-17.5+57*row,rz:row*5-4},{by:hit-.066,time:row===0?.59:.29,front:.25})
    press.to({pressure:1},{by:hit,time:.08}).to({pressure:0},{at:hit+.07,time:.12})
    w.cue(hit,i%3===2?'click-toggle-on-firm':'click-button-firm',{on:press,gain:1})
  })
  press.to({y:236,x:204,opacity:0},{at:42.33,time:.4})
  w.cue(26.86,'notification-success-pluck',{gain:-4})
  const rally=span('rally',37.5,45.4,1)
  const paper=w.shape({parent:rally,w:3030,h:3030,fill:frost,shader:silk})
  paper.to({opacity:0},{at:45.06,time:.34,front:.07})
  const tally=w.group({parent:rally,id:'tally',x:p(-528,0,0),y:p(-43,-511,-414),scale:p(1,.645,.42)})
  const count=w.text('1',{id:'count',font:'loud',wght:859,wdth:102,size:480,tracking:-.044,color:cobalt,x:-117,parent:tally})
  const of=w.text('/9',{id:'nine',font:'loud',wght:398,wdth:96,size:263,tracking:.009,color:ink,x:191,y:74,parent:tally})
  const sets=w.text('SETS',{id:'sets',font:'name',size:58,color:ink,tracking:.18,y:241,parent:tally})
  for(let i=1;i<9;i++){
    count.say(ticks[i],String(i+1))
    accent(count,{at:ticks[i]-.033,span:.103,by:{sy:-.28,blur:6,y:41}})
    accent(of,{at:ticks[i]+.037,span:.106,by:{x:12}})
  }
  sets.glyphs.to({opacity:0,y:-81},{at:e=>42.46+e.u*.12,time:.27,front:.065})
  tally.to({scale:p(1.075,.69,.45),x:p(-516,0,0)},{at:37.64,time:5.11,front:.02})
    .to({y:-1555,rx:23,scale:.4,opacity:0},{at:42.61,time:.77,front:.04})
  const badges=[0,1,2].map((i)=>ui(targets,'badge'+i,'targets',[i?297:308,78+66*i,i?73:60,29],i?141.5:146,-66+66*i,3))
  badges.forEach((badge,i)=>{
    const time=b(41+i*.72)
    badge.set({opacity:0},0).set({opacity:1},time-.14).set({opacity:0},time+.14)
    accent(badge,{at:time,span:.14,by:{scale:.19}})
    w.cue(time,'data-tick',{gain:-1,on:badge})
  })

  const timerScale=p(2.18,2.69,2.16)
  const face = span('restTimer',27.55,37.5,5)
  face.set({opacity:0},30).set({opacity:1},35.19)
  const clock=w.group({parent:face,id:'clock',scale:timerScale,y:-146})
  const ring=w.shape({parent:clock,id:'rim',w:334,h:334,fill:blue,uniforms:{remaining:1},shader:`vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
    float d=length(p);
    float a=atan(p.x,-p.y)/6.28318531;
    float u=fract(a);
    vec2 head=vec2(sin(remaining*6.28318531),-cos(remaining*6.28318531))*157.;
    float tool=min(length(p-head),length(p-vec2(0,-157)));
    float full=max(step(u,remaining),1.-smoothstep(7.66,8.34,tool));
    return vec4(mix(vec3(.1216,.1255,.145),c.rgb,full),1.-smoothstep(7.64,8.36,abs(d-157.)));
  }`})
  ring.add({remaining:t=>t<30?-ramp(27.7,30)(t)*.018:t<36.75?-.982-.018*ramp(35.22,36.75)(t):0})
  const frames=['200','159','158','002','001','000']
  const changes=[27.65,28.41,29.41,35.21,35.8,36.75,37.5]
  for(const [i,frame] of frames.entries()){
    const label=ui(clock,i===5?'alarm':'time'+i,'timer'+frame,[0,0,240,141])
    label.set({opacity:0},0).set({opacity:1},changes[i]).set({opacity:0},changes[i+1])
  }
  const rest=ui(clock,'rest','rest',[0,0,296,88],0,233)
  rest.set({opacity:0,y:421},0).to({opacity:1,y:233},{at:27.99,time:.56})
    .set({opacity:0},30)
  clock.set({x:p(476,347,327),scale:1.03,y:-5,rz:-13,ry:-56,blur:18,opacity:0},0)
    .to({x:0,scale:timerScale,y:p(-125,-159,-125),rz:0,ry:2,blur:0,opacity:1},{at:27.61,time:.77,front:.12})
    .to({ry:0,scale:timerScale*1.046},{at:28.46,time:1.1,front:.03})
    .to({scale:timerScale*3.6,y:130,rz:13},{at:29.69,time:.71,front:.04})
    .set({x:0,y:178,scale:6.34,ry:-14,rz:-7,blur:9,opacity:0},35.19)
    .to({y:0,scale:timerScale*1.2,ry:0,rz:0,blur:0,opacity:1},{at:35.22,time:.67,front:.15})
    .to({scale:timerScale*1.056},{at:36.2,time:.7,front:.04})
    .to({scale:timerScale*1.32},{at:36.78,time:.97,front:.05})
  w.cue(27.85,'transform-grow',{gain:-2}).cue(28.41,'time-stopwatch',{gain:-4}).cue(29.41,'click-clip-soft')
  w.cue(35.76,'click-clip-firm').cue(36.75,'assets/chime.wav',{gain:4})
  accent(cam,{at:36.85,span:.13,by:{bloom:.17}})

  const liquid=span('liquid',30,35.95,2)
  const tank=w.shape({parent:liquid,id:'tank',w:W+120,h:H+196,uniforms:{level:.52,sloshing:1},shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
      float q=t-30.;
      float a=p.x*.005;
      float d=p.y-((.5-level)*${H}.);
      float h=44.*sin(q*5.33+.52*a)+24.*sin(1.5*a+q*4.25)+16.*cos(a*2.5-q*2.4);
      float j=40.*cos(.66*a-q*4.16)-38.;
      float x=smoothstep(-1.,1.,d-h*sloshing);
      float y=smoothstep(-1.,1.,d-j*sloshing);
      vec3 water=mix(vec3(.039,.039,.047),vec3(.078,.188,.443),y);
      return vec4(mix(water,vec3(.1216,.3373,.8392),x),1.);
    }`})
  tank.set({level:.14,sloshing:2.1},30).to({level:.68,sloshing:.93},{at:30.06,time:1.3,front:.028})
    .to({level:.404,sloshing:.41},{at:31.39,time:1.29,front:.03})
    .to({level:.576,sloshing:1.43},{at:33.75,time:.98,front:.08})
    .to({sloshing:.46},{at:34.19,time:1.4,front:.04})
    .to({level:-.22},{at:35.06,time:.68,front:.07})
  const water=w.text('WATER',{id:'water',parent:liquid,font:'loud',size:p(346,210,211),wdth:110,wght:855,color:frost,tracking:-.047,y:p(-94,-84,-78)})
  const pause=w.text('break.',{id:'break',parent:liquid,font:'italic',size:p(310,238,226),tracking:-.028,color:'#bbd6ff',y:p(169,122,125),wght:540})
  water.glyphs.set({opacity:0,y:416,blur:13,rx:76},30)
    .to({opacity:1,y:0,blur:0,rx:0},{at:e=>30+.17*e.u,time:.53,front:.39})
    .to({opacity:0,y:-658,blur:19},{at:e=>31.68+e.u*.17,time:.61,front:.05})
  bend(water,{at:30.64,span:.97,height:.105,travel:3.2})
  enter(pause,'roll',30.44,.54,.23,1)
  bend(pause,{at:31.47,span:.72,height:.15,travel:2.81})
  pause.glyphs.to({y:-513,opacity:0},{at:e=>31.77+e.u*.2,time:.49,front:.03})
  const hydrate=w.group({parent:liquid,id:'hydrate'})
  const prev=ui(hydrate,'beforeDrink','water1000',[0,0,384,177],0,-58)
  const drank=ui(hydrate,'drank','water1500',[0,0,384,177],0,-58)
  const add=ui(hydrate,'add','add',[0,0,384,58],0,101)
  const sip=click(hydrate,'sip',37,31,233)
  hydrate.set({y:1440,scale:1.84,rx:-22,blur:10},0)
    .to({y:0,scale:p(3.04,2.41,2.42),rx:0,blur:0},{at:31.84,time:.82,front:.13})
    .to({x:p(-160,-51,-41),y:24,scale:p(3.42,2.74,2.69),ry:-6,rz:-2},{at:32.71,time:.9,front:.05})
    .to({x:0,y:16,scale:p(3.18,2.57,2.56),ry:0,rz:0},{at:33.82,time:.99,front:.06})
    .to({x:0,y:827,rx:35,opacity:0,blur:18},{at:35.03,time:.53,front:.05})
  sip.to({x:135,y:103,rz:-8},{at:32.59,time:.84,front:.15})
    .to({pressure:1},{by:33.75,time:.11}).to({pressure:0},{at:33.83,time:.1})
    .to({x:167,y:216,rz:-13,opacity:0},{at:33.92,time:.42})
  accent(add,{at:33.75,span:.139,by:{scale:-.027}})
  prev.to({opacity:0,blur:5,y:-81},{at:33.75,time:.28,front:.08})
  drank.set({opacity:0,y:-28,blur:5},0).to({opacity:1,y:-58,blur:0},{at:33.83,time:.39,front:.13})
  w.cue(29.97,'props-splash',{gain:-3}).cue(31.94,'swish-medium')
    .cue(33.75,'click-tap-firm',{on:sip}).cue(33.89,'pop-large-bubble').cue(34.28,'props-drip',{gain:-1}).cue(35.24,'swipe-medium-soft')

  const done=span('done',42.44,45.75,6)
  const save=ui(done,'save','finish',[0,0,400,241])
  save.set({y:1510,rx:-31,rz:8,scale:p(3.42,2.36,2.33),blur:12,elev:21,shade:'#0d172a66'},0)
    .to({y:0,rx:-1,rz:0,blur:0},{at:42.51,time:.83,front:.17})
    .to({y:p(-372,-168,-159),scale:p(4.36,2.53,2.49),rx:2},{at:43.82,time:1.1,front:.04})
    .to({y:-1261,rx:20,opacity:0,blur:9},{at:45.12,time:.55,front:.04})
  const confirm=click(save,'confirm',36,137,434)
  confirm.to({x:49,y:81,rz:-4},{at:43.58,time:1.09,front:.15})
    .to({pressure:1},{by:45,time:.13})
    .to({pressure:0,y:134,opacity:0},{at:45.09,time:.23})
  accent(save,{at:45,span:.121,by:{scale:-.138}})
  const finishGlow=w.shape({parent:save,w:367,h:60,radius:30,fill:'#b9dbff89',y:75,opacity:0})
  accent(finishGlow,{at:45,span:.119,by:{opacity:.67}})
  w.cue(42.66,'swipe-slow-firm',{gain:-2}).cue(45,'click-latch-firm').cue(45.18,'impact-heavy-soft')

  const victory=span('victory',45,51.35,9)
  const end=w.group({id:'end',parent:victory,scale:p(2.95,2.54,2.45)})
  const seal=w.group({parent:end,id:'seal',scale:2.6,opacity:0})
  const circle=Array.from({length:123},(_,i)=>[85*Math.sin(i*Math.PI/61),-85*Math.cos(i*Math.PI/61)])
  const ringOut=w.shape({parent:seal,w:174,h:174,points:[circle],open:true,stroke:blue,strokeWidth:8,trimTo:0})
  const check=w.shape({parent:seal,w:114,h:93,points:[[[-43,2],[-13,31],[46,-31]]],open:true,stroke:blue,strokeWidth:10,trimTo:0})
  seal.to({opacity:1,scale:1.09},{at:45.215,time:.51,front:.14})
    .to({scale:.57,opacity:0,blur:8},{at:46.14,time:.43,front:.25})
  ringOut.to({trimTo:1},{at:45.2,time:.68,front:.08})
  check.to({trimTo:1},{at:45.51,time:.37,front:.2})
  const fire=ui(end,'fire','flame',[0,0,150,150])
  fire.set({scale:.24,opacity:0},0).to({scale:1.32,opacity:1},{at:46.16,time:.65,bounce:.46,front:.13})
    .to({y:-61,scale:.94},{at:46.81,time:.81,front:.07})
  const sparks=w.group({parent:end})
  for(let i=0;i<10;i++){
    const angle=i*Math.PI/5+.3
    const r=105+i%3*18
    const at=46.15+i*.03
    w.shape({parent:sparks,w:8,h:8,radius:4,fill:i%2?blue:'#93c5fd',opacity:0})
      .to({opacity:1,x:r*Math.cos(angle),y:r*Math.sin(angle)},{at,time:.74,front:.21})
      .to({opacity:0,scale:.5},{at:at+.29,time:.53})
  }
  const streak=ui(end,'streak','streak',[0,0,384,84],0,117)
  streak.set({opacity:0,blur:9},0).to({opacity:1,y:71,blur:0},{at:46.83,time:.74,front:.13})
  const record=ui(end,'record','record',[0,0,384,96],0,298)
  record.set({opacity:0,rx:31,scale:1.46,blur:12},0)
    .to({opacity:1,y:172,rx:0,scale:1,blur:0},{at:48.16,time:.81,front:.1})
  end.to({y:p(-123,-109,-102),scale:p(2.43,2.3,2.25)},{at:48.07,time:.77,front:.09})
    .to({y:p(-549,-221,-186),scale:p(4.05,2.58,2.51),ry:-4,rz:1},{at:48.83,time:.91,front:.07})
    .to({y:-1711,ry:4,rz:-2,blur:6,opacity:0},{at:50.27,time:.72,front:.04})
  w.cue(45.62,'writing-marker-tick',{gain:-4}).cue(46.24,'appear-burst',{gain:-4})
    .cue(46.95,'notification-success-warm',{gain:-5}).cue(48.47,'impact-light-firm').cue(49.09,'data-tick')
  const progressView=span('progressView',50,52.5)
  const heat=w.shape({parent:progressView,id:'heat',image:'assets/heat.png',region:[0,100,1920,1320],w:384,h:264,
    shader:`vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
      float head=clamp((t-50.73)*.83,0.,1.)*440.-213.;
      float highlight=1.-smoothstep(4.,58.,abs(p.x-head));
      return vec4(mix(c.rgb,vec3(.71,.86,1.),smoothstep(.16,.54,c.b-c.r)*highlight),c.a);
    }`})
  heat.set({y:1433,rx:-19,scale:p(3.43,2.44,2.38),blur:13},0)
    .to({y:-10,rx:3,blur:0},{at:50.22,time:.73,front:.13})
    .to({ry:-3,rx:0,scale:p(3.69,2.59,2.54)},{at:50.92,time:1.45,front:.04})
    .to({x:-W*.52,y:-H*.3,scale:8.42,ry:1},{at:52.26,time:.57,front:.07})
  w.cue(50.37,'whoosh-fast-soft').cue(51.01,'data-chart-reveal',{gain:-4}).cue(52.37,'zip-in-medium',{gain:-1})

  const resolve=span('resolve',52.5,56.86,10)
  const width=p(3.67,2.47,2.41)
  const line=w.group({parent:resolve,id:'line',scale:width})
  const dates=Array.from({length:7},(_,i)=>{
    const x=(i-3)*55.71
    const chip=ui(line,i===5?'sat':'result'+i,'week1',[i*55.71,0,49.72,66],x)
    chip.set({scale:.42,opacity:0,ry:-82,y:75},0)
      .to({scale:1,opacity:1,ry:0,y:0},{at:52.5+i*.062,time:.45,front:.26})
      .to(i===5?{x:0,y:0,rz:10,ry:70,scale:1.7}:{opacity:0,x:x-348,rz:-23,ry:57,y:-35},{at:55.7+i*.064,time:.53,front:.035})
    return chip
  })
  const day=w.text('Missed a day.',{id:'day',parent:resolve,font:'name',size:p(134,104,102),tracking:-.064,color:frost,y:p(-276,-234,-218)})
  enter(day,'fold',52.49,.61,.33,1)
  const kept=w.text('Kept the streak.',{id:'kept',parent:resolve,font:'italic',size:p(183,129,126),wght:560,tracking:-.032,color:blue,y:p(257,193,181)})
  kept.glyphs.set({y:128,blur:14,opacity:0},0)
    .to({y:0,blur:0,opacity:1},{at:e=>53.75+.44*e.u+e.rnd(4)*.043,time:.61,front:.17})
  bend(kept,{at:54.12,span:.59,height:.11,travel:3.2})
  day.to({y:-H*.73,blur:12},{at:55.75,time:.54,front:.04})
  kept.to({y:H*.74,blur:16},{at:55.89,time:.57,front:.04})
  accent(dates[5],{at:54.02,span:.32,by:{scale:.21}})
  w.cue(52.72,'mechanical-ratchet-light',{gain:-2}).cue(54.02,'click-toggle-on-firm',{on:dates[5]})
    .cue(54.4,'shimmer-short-soft',{gain:-5}).cue(56.12,'whoosh-medium-medium')

  cam.set({ground:ink},52.5)
    .to({zoom:1.069},{at:53.2,time:4.42,front:.04})
    .to({zoom:1},{at:56.37,time:1.22,front:.05})
  ground.set({w:3350,h:3350,radius:1450,opacity:1,scale:.004},56.18)
    .to({radius:0,scale:1},{at:56.18,time:.73,front:.12})
  shade.set({opacity:0},55.9).to({opacity:1},{at:56.25,time:.56})
  tile.set({x:0,y:0,ry:-88,rz:9,rx:0,opacity:1,scale:.81},56.22)
    .to({ry:13,rz:-7,rx:-9,scale:1.34},{at:56.23,time:.71,front:.17})
    .to(icon,{at:56.97,time:.84,front:.1})
    .to({ry:0,rx:0,rz:0},{at:57.93,time:1.85,front:.05})
  logo.set({x:p(187,0,0),y:p(-37,136,108),blur:0,rz:0,opacity:1},56.01)
  logo.glyphs.set({x:e=>-222*(1-e.u),rx:87,blur:14,opacity:0},56.01)
    .to({x:0,rx:0,blur:0,opacity:1},{at:e=>57.14+.21*e.u,time:.64,front:.12})
  caption.set({x:p(180,0,0),y:p(168,365,323),blur:2},56.15)
    .to({y:p(139,321,270),blur:0,opacity:1},{at:57.77,time:.67,front:.18})
  w.cue(56.38,'mechanical-lock-light').cue(57.3,'sting-minimal-short',{gain:-5})
}
