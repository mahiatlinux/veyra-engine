import { film, hash, ramp, type Actor, type Beat, type World } from '../../engine/index.ts'
import { pointer } from '../../engine/pointer.ts'

const paper = '#f4f5f8'
const ink = '#0d0d0d'
const sky = '#cee5ff'
const blue = '#173cb7'
const night = '#090c15'
const white = '#ffffff'
const [sans, italic, mono] = ['sans', 'italic', 'mono']

const scenes: Beat[] = [
  { name: 'Question', from: 0, to: 3.5, idea: 'The three typing dots turn into a verb and its punctuation.', words: 'What if you could text your computer?', focus: ['text'], carries: [] },
  { name: 'Contact', from: 3.5, to: 6.35, idea: 'The brand mark breaks apart to reveal the actual name pill.', words: 'agentica. Your personal AI agent.', focus: ['brand'], carries: ['mark'] },
  { name: 'Request', from: 6.35, to: 10, idea: 'The chat box rises beneath the words. Pan with the first sentence to Send.', words: 'Code me a flower.', focus: ['draw'], carries: ['agent'] },
  { name: 'Read', from: 10, to: 12, idea: 'Rack back through the receipt to the activity under the name.', words: 'Working. write file · flower.js', focus: ['code'], carries: ['working'] },
  { name: 'At home', from: 12, to: 15, idea: 'The file underneath the name opens a petal function into fourteen traced petals.', words: 'Runs on your computer.', focus: ['local'], carries: ['code'] },
  { name: 'Revisions', from: 15, to: 18.833, idea: 'Interrupt the work and change the count.', words: 'Make that a hundred. A hundred it is.', focus: ['more'], carries: [] },
  { name: 'Familiar', from: 18.833, to: 21.92, idea: 'A second revision goes back to a detail in Memory.', words: 'In my usual color. My favorite color is blue.', focus: ['settings'], carries: ['interruptFirst'] },
  { name: 'Ink', from: 21.92, to: 24, idea: 'A short reply bleeds to every corner.', words: 'Your favorite blue.', focus: ['answer'], carries: [] },
  { name: 'Bloom', from: 24, to: 27, idea: 'Code opens one petal at a time. Inspect the fine lines.', words: '', focus: ['specimen'], carries: ['indigo'] },
  { name: 'Count', from: 27, to: 30.8, idea: 'Back away until the whole hundred can fit.', words: '100', focus: ['field'], carries: ['specimen'] },
  { name: 'Another ask', from: 30.8, to: 34.5, idea: 'Follow the chat image up out of the way to ask for a recurring job.', words: 'Send me one every morning.', focus: ['daily'], carries: ['output'] },
  { name: 'Choice', from: 34.5, to: 39, idea: 'Move along the approval card to a single press.', words: 'You decide. Schedule. Allow.', focus: ['question'], carries: ['repeat'] },
  { name: 'Schedule', from: 39, to: 42, idea: 'The new job appears beneath the name.', words: 'Every morning at seven.', focus: ['panel'], carries: ['booked'] },
  { name: 'Time', from: 42, to: 46.5, idea: 'Move through the clock face from late night to morning.', words: 'One chat. On your computer. On your phone.', focus: ['desktop'], carries: [] },
  { name: 'Sunrise', from: 46.5, to: 51, idea: 'The dark chat lights up at 7 AM with the first delivery.', words: 'Morning!', focus: ['morning'], carries: ['digits'] },
  { name: 'Garden', from: 51, to: 56, idea: 'The flower grows through the photograph edge into the opening words.', words: 'Text your computer.', focus: ['garden'], carries: ['morning'] },
  { name: 'Signature', from: 56, to: 60, idea: 'Three blooms become the three dots of the supplied icon.', words: 'agentica. Your personal AI agent.', focus: ['signature'], carries: ['garden'], hold: true },
]

export default film({
  title: 'Blue at Seven', duration: 60, fps: 60, seed: 'seven-21', ground: paper,
  character: { arrive: .46, bounce: .04, front: .27, irregular: .08, mass: .22, phase: .8, ambient: .44 },
  fonts: { sans: 'launchsans500', italic: 'newsreader-italic', mono: 'geistmono' },
  grid: 'grid.json', mode: 'montage', density: 5, beats: scenes,
  cuts: [15, 29.667, 42, 44.28333333333333],
}, build)

function build(w: World) {
  const [width] = w.frame
  const p = (wide: number, tall: number, square: number) => w.pick(wide, tall, square)
  const narrow = width === 1080

  const lineScale = p(1, .71, .655)
  const uiScale = p(4.6, 2.78, 2.68)
  const bias = p(0, -65, 0)
  const timing = (at: number, time = .42, bounce = 0, front = .19) => ({ at, time, bounce, front })
  const show = (from: number, to: number, id: string) => w.group({ id, opacity: 0, y: bias }).set({ opacity: 1 }, from).set({ opacity: 0 }, to)
  const title = (parent: Actor, id: string, words: string, size: number, y = 0, font = sans, color = ink) => {
    const type = { italic: { wght: 430, opsz: 58 }, mono: { wght: 500 }, sans: {} }[font]
    return w.text(words, { id, parent, font, color, size, y, tracking: font===mono?-.025:font===italic?-.028:-.05, ...type })
  }
  const assets = {
    empty:[430,86], stop:[430,86], draw:[430,86], lots:[430,86], shade:[430,86], daily:[430,86],
    request:[180,46], receipt:[85,12], working:[124,59], first:[163,47], code:[300,211], more:[205,46], yes:[154,47],
    color:[174,46], answer:[180,47], settings:[430,780], repeat:[267,46], question:[288,230], result:[288,172],
    booked:[229,46], panel:[300,219], waiting:[160,59], mobile:[430,780], desktop:[1180,750],phone:[390,710],output:[392,736],
  }
  type Asset = keyof typeof assets
  function ui(parent: Actor, id: string, name: Asset, x = 0, y = 0, radius = 0, region?: [number, number, number, number]) {
    const [a, b] = assets[name]
    const [left, top, sw, sh] = region === undefined ? [0, 0, a, b] : region
    const factor = ['mobile','desktop','phone'].includes(name)?3:name==='output'?5:6
    return w.shape({ id, parent, image: 'assets/' + name + '.png', x, y, w: sw, h: sh, radius, region: [left*factor, top*factor, sw*factor, sh*factor] })
  }
  const dot = (parent: Actor, diameter: number, color: string, x = 0, y = 0) =>
    w.shape({ parent, x, y, w: diameter, h: diameter, radius: diameter/2, fill: color })
  function wheel(parent: Actor, id: string, k: number, size: number, x = 0, y = 0) {
    return w.shape({ id, parent, x, y, w: size, h: size, image: 'assets/' + k + '.webp' })
  }
  function cue(at: number, name: string, gain = -6, rate = 1) {
    w.cue(at, name, { gain, rate })
  }
  function click(parent: Actor, id: string, x: number, y: number, start: number, at: number, size: number) {
    const hand = pointer(w, { id, kind: 'arrow', size, parent, x: x + 2.4*size, y: y + 2.8*size, rz: 14, opacity: 0 })
    hand.set({ opacity: 1 }, start)
      .to({ x, y, rz: 0 }, timing(start, at-start-.04, 0, .05))
      .to({ pressure: 1 }, timing(at-.045,.055))
      .to({ pressure: 0 }, timing(at+.075,.1))
      .to({ x: x+.45*size, y:y+1.6*size, rz:-10 }, timing(at+.135,.41))
      .to({ opacity:0 }, timing(at+.235,.2))
    cue(at, 'click-mouse-firm', -3)
    return hand
  }
  w.camera.set({ grain:.016, shutter:.38 }, 0)

  const seed = show(0, 6.87, 'seed')
  const mark = w.group({ id: 'mark', parent: seed, scale: lineScale })
  const bubble = w.shape({ parent:mark, w:600, h:438, radius:219, fill:sky, scale:2.4,sx:.94 })
  bubble.to({ scale:.96, sx:1 },timing(0,.51,.07))
    .to({ scale:.29, x:-p(510,0,0), y:p(0,-204,-204), opacity:0 },timing(.36,.23))
    .to({ x:0,y:0,opacity:1,scale:1.13 },timing(1.385,.282))
    .to({ x:p(-573,0,0),y:p(0,-194,-206),scale:.9 },timing(1.88,.47))
    .to({ x:0,y:0,scale:14 },timing(3.17,.56,0,.01))
    .to({ scale:.45, fill:sky },timing(3.64,.69))
    .to({ x:-433,scale:.39 },timing(4.07,.57))
    .to({ x:0, scale:8, fill:paper },timing(5.28,.41))
  for(let i=0;i<3;i++){
    const k=i-1
    const pip=dot(mark,88,ink,k*115)
    pip.set({ y:44, x:k*124,opacity:1,scale:1.02 },0).to({ y:0,opacity:1,scale:.83 },timing(i*.066,.26,.16))
      .to({ y:-356+90*i,x:430*k+250,scale:.33,opacity:0 },timing(.38+.038*i,.24))
      .set({ opacity:1, x:k*50,y:340,scale:.42 },3.47)
      .to({ x:k*52, y:0,scale:.45 },timing(3.48+i*.045,.51,.07))
      .to({ x:-433+k*45,scale:.39 },timing(4.07+i*.013,.55))
      .to({ y:-2110,rz:-30,scale:1 },timing(5.245+i*.03,.4))
    cue(.07+i*.072,'pop-small-in',-6,1+i*.1)
  }
  const ask = w.group({parent:mark})
  const what=title(ask,'what','What if',212,-111)
  what.glyphs.set({ y:220, rz:20, blur:10, opacity:0 },0).to({ y:0,rz:0,blur:0,opacity:1 },{ at:e=>.415+e.u*.112,time:.244 })
    .to({ x:-2080,blur:6,rz:e=>e.rnd(2)*16 },{ at:e=>1.254+e.u*.075,time:.32,front:.12 })
  const could=title(ask,'could','you could',244,97,italic)
  could.glyphs.set({y:171,rz:12,opacity:0},0).to({y:0,rz:0,opacity:1},{at:e=>.625+e.u*.104,time:.255,front:.23})
     .to({ y:-370, opacity:0, scale:.85 },{ at:e=>1.31+e.u*.055,time:.21 })
  const text=title(mark,'text','text',270,-20)
  text.set({scale:.17,opacity:0},0).to({scale:1,opacity:1},timing(1.41,.31,.065))
    .to({x:p(-560,0,0),y:p(-16,-210,-221),scale:.75},timing(1.88,.47))
    .to({y:-2180},timing(3.2,.46))
  const computer=title(mark,'computer','your computer?',198,p(-4,87,87),italic)
  computer.set({x:p(288,0,0),scale:p(.866,.83,.83)},0)
  computer.glyphs.set({ opacity:0,y:160,rz:-11 },0)
    .to({ opacity:1,y:0,rz:0 },{at:e=>1.95+e.u*.22,time:.39,bounce:.045})
    .to({ opacity:0,y:e=>-480+e.u*220,rz:15 },{at:e=>3.08+e.u*.15,time:.28})
  mark.set({scale:lineScale*.83},0).to({scale:lineScale},timing(.08,1.16)).to({scale:lineScale*1.052},timing(1.85,2.69,0,.152))
    .to({scale:lineScale*1.02},timing(3.34,.69))
  const intro = w.group({parent:seed,scale:lineScale})
  const brand=title(intro,'brand','agentica',237,-16)
  brand.set({x:191},0)
  brand.glyphs.set({ x:312, y:117, scale:.37, opacity:0, blur:13 },0)
    .to({ x:0,y:0,scale:1,opacity:1,blur:0 },{at:e=>3.98+e.u*.13,time:.38,bounce:.03})
  intro.to({scale:lineScale*1.1},timing(4.14,1.35)).to({scale:.19,y:-1710,opacity:0},timing(5.26,.36))
  const personal=w.group({parent:seed,scale:lineScale})
  const your=title(personal,'personal','Your personal',180,-88)
  const ai=title(personal,'agent','AI agent.',224,104,italic)
  your.glyphs.set({opacity:0,y:120},0).to({opacity:1,y:0},{ at:e=>5.35+e.u*.15,time:.38 })
  ai.glyphs.set({opacity:0,y:160,rz:25},0).to({opacity:1,y:0,rz:0},{ at:e=>5.54+e.u*.14,time:.41 })
  personal.to({scale:lineScale*1.16,rz:-2},timing(5.37,1.46))
  personal.to({y:-1860,scale:lineScale*.82},timing(6.325,.61,0,.032))
  cue(.49,'swipe-fast-soft')
  cue(1,'writing-pen-tick')
  cue(1.5,'pop-medium-bubble')
  cue(2,'swipe-medium-soft')
  cue(3.43,'move-zoom-in',-4)
  cue(3.93,'transform-shrink')
  cue(4.27,'click-button-firm')
  cue(5.38,'whoosh-fast-soft')


  function composer(parent: Actor, name: 'draw'|'lots'|'shade'|'daily', stops: number[], start: number, send: number) {
    const form = w.group({ parent, id: name+'Form', w:430, h:86 })
    const idle=name==='lots'?'stop':'empty'
    const base=ui(form,name+'Blank',idle,0,7)
    base.set({opacity:0},start)
    const field=ui(form,name,name,0,7)
    field.set({opacity:0},0).set({opacity:1},start)
    const cover=w.shape({parent:form,w:252,h:28,x:-129,y:-.4,ax:0,fill:white})
    const cursor=w.shape({parent:form,w:1.85,h:21,fill:'#3777e6',radius:.8})
    cover.set({opacity:0},0).set({opacity:1},start)
    cursor.set({opacity:0,x:-129},0).set({opacity:1},start)
    for(const [i,stop] of stops.entries()){
      const at=start+(send-start-.48)*(i+hash(name,i)*.33)/(stops.length-.68)
      cover.set({x:stop-192,w:315-stop},at)
      cursor.set({x:stop-192},at)
      cue(at,'keyboard-letter-soft',-11,1+hash(name,i)*.068)
    }
    cover.set({opacity:0},send)
    cursor.set({opacity:0},send)
    const press=ui(form,name+'Press',name,154,0,19,[350,17,38,38])
    press.set({opacity:0},0).set({opacity:1},send-.11)
      .to({ scale:.92, bright:-.10 },timing(send-.07,.08)).to({ scale:1, bright:0 },timing(send+.06,.11))
    click(form,name+'Pointer',154,-1,send-.62,send,23)
    cue(send+.15,'notification-message-out-soft',-4)
    base.set({opacity:1},send+.07)
    field.set({opacity:0},send+.07)
    press.set({opacity:0},send+.07)
  }
  const request=show(6.25,12.6,'compose')
  const push = w.group({parent:request,scale:uiScale,y:p(832,1320,740),rx:10,rz:2.1,ry:-2,opacity:0})
  push.to({ y:0,rx:0,rz:0,ry:0,opacity:1,scale:uiScale*1.07 },timing(6.259,.535,0,.11))
    .to({ scale:uiScale*1.357,x:p(65,56,58)*uiScale },timing(6.86,.64))
    .to({scale:uiScale,x:0},timing(7.54,.83))
    .to({scale:p(9,6,6),x:-154*p(9,6,6),ry:0,y:0},timing(8.63,.33,0,.03))
    .to({scale:uiScale, x:0, ry:0,y:2070},timing(9.06,.58,0,.025))
  composer(push,'draw',[76,96.9,107.5,128,138,151.9,166.1,176.4,190.1,200.1,211.6],6.94,9)
  const thread=w.group({parent:request,order:1,scale:p(6.8,4.9,4.05),x:-64,y:320,rz:-6,opacity:0})
  thread.to({x:8, y:-62, rz:0,opacity:1},timing(9.1,.42,.015,.04))
  ui(thread,'request','request',0,0,22)
  ui(thread,'receipt','receipt',41,35,0).set({opacity:0, y:29},0)
    .to({opacity:1,y:35},timing(9.62,.28))
  thread.to({scale:p(5.02,3.27,3.12),x:p(314,193,161),y:p(14,-79,-30)},timing(9.86,.51))
    .to({y:-1140,scale:2},timing(10.57,.46,0,.04))
  const activity=w.group({parent:request,scale:p(5.27,3.12,3.07),x:p(-362,-196,-188),y:548,opacity:0})
  ui(activity,'first','first',0,0,21)
  activity.to({opacity:1,y:p(271,239,191)},timing(9.945,.47,.055))
    .to({y:-2080},timing(10.64,.48))
  const pill=w.group({parent:request,order:2,scale:p(4,3.2,3.1),y:-1920})
    .to({y:p(-269,-394,-268)},timing(9.87,.48))
    .to({y:-88,scale:p(9.2,7.05,6.24)},timing(10.63,.46))
    .to({scale:3.9,y:-1730},timing(11.18,.5))
  ui(pill,'working','working',0,0,19)
  click(pill,'showWork',21,4,10.58,11,18)
  const inspected=w.group({parent:request,x:63,y:2770,scale:p(3.86,2.88,2.47),rx:-12})
  ui(inspected,'code','code',0,0,22).to({y:-36},timing(11.763,.64,0,.05))
  inspected.to({x:0,y:42,rx:0},timing(11.1,.45))
    .to({scale:p(7.23,4.43,3.94), x:p(341,148,145),y:365},timing(11.49,.79))
    .to({y:-2264,rz:-7},timing(12.01,.46,0,.025))
  cue(6.48,'foley-card-slide')
  cue(8.64,'swish-medium')
  cue(9.52,'pop-small-bubble')
  cue(9.74,'click-tap-soft')
  cue(10.18,'notification-message-in-soft')
  cue(11.23,'foley-glass-touch')


  const machine=show(11.98,15,'machine')
  const trace=w.group({parent:machine,scale:lineScale})
  w.shape({ parent:machine,order:-5,w:3600,h:2700,fill:ink,y:2185 }).to({y:0},timing(11.966,.441,0,.025))
  const code=w.group({parent:trace,id:'program',scale:3.86,rz:3,y:1410})
  code.to({y:0,scale:1,rz:0},timing(12.033,.39,0,.07))
    .to({scale:.75,rz:-29},timing(12.89,.66))
    .to({scale:1.63,rz:67},timing(14.51,.75,0,.03))
  const call=w.text('bloom(14)',{id:'invoke',parent:code,font:mono,size:152,color:sky,tracking:-.036,wght:430,typed:0})
  call.add({typed:t=>Math.ceil(9*ramp(12.08,12.36)(t))})
  call.to({x:785,y:0,opacity:0,rz:194},timing(12.83,.51,0,.013))
  for(let i=0;i<14;i++){
    const arm=w.group({parent:code,rz:i*360/14})
    for(let k=0;k<3;k++){
      const petal:[number,number][]=Array.from({length:110},(_,q)=>{
        const a=Math.PI*q/54.5
        const r=628+286*Math.cos(a)+k*55
        return [r,Math.sin(a)*(170+Math.cos(a)*125+k*39)]
      })
      const rib=w.shape({parent:arm,points:[petal],open:true,stroke:sky,strokeWidth:3.5-k*.51,opacity:0,trimTo:0})
      rib.to({opacity:.78,trimTo:1},timing(12.49+k*.066+i*.026,.88))
        .to({opacity:.40,rz:k*10+3,x:234},timing(12.89+i*.019,1.44))
        .to({x:1585,opacity:0,rz:39},timing(14.41+k*.053,.67,0,.012))
    }
  }
  const deck=w.group({parent:trace,y:-810})
  const local=title(deck,'local','Runs on',203,-106,sans,white)
  const own=title(deck,'own','your computer.',216,110,italic,sky)
  deck.set({scale:p(1,1.01,1)},0).to({y:0},timing(12.67,.54)).to({scale:1.09},timing(13.1,1.69))
  local.glyphs.set({rz:10,y:-120},0).to({rz:0,y:0},{at:e=>12.68+e.u*.12,time:.33})
  own.glyphs.set({opacity:0,scale:.66,y:80},0) .to({y:0,scale:1,opacity:1},{at:e=>12.95+e.u*.22,time:.5})
  deck.to({scale:1.61,y:2320,rz:-6},timing(14.65,.58,0,.05))
  cue(12.12,'digital-process-subtle')
  cue(12.81,'click-clip-soft')
  cue(13.06,'impact-light-soft')
  cue(14.86,'swish-medium')
  const change=show(15,22,'revision')
  const chat=w.group({parent:change,id:'chat',scale:p(4.06,2.51,2.61)})
  const typed=w.group({parent:chat,x:34,y:p(89,63,75),scale:p(1.06,.995,.964),rz:2})
    .to({ x:0,scale:1.06,rz:0,y:15 },timing(15,.61))
    .to({ x:-17,scale:p(1.13,1.07,1.13) },timing(15.64,.8))
    .to({ x:0,scale:1,y:197 },timing(16.69,.44))
    .to({ y:1140 },timing(16.885,.53))
  composer(typed,'lots',[79,99,108.6,128,144,158.4,172.6,182.3,202.7,209,219,235.4],15.04,16.86)
  const discussion=w.group({parent:chat,y:245, x:0, opacity:0,scale:1.17}).to({opacity:1,y:-100,scale:1},timing(16.945,.42,.055))
  ui(discussion,'more','more',p(57,36,47),0,22)
  ui(discussion,'read2','receipt',p(108,95,99),34)
    .set({opacity:0},0).to({opacity:1},timing(17.38,.17))
  const busy=w.group({parent:chat,y:p(-79,-187,-118),scale:p(1.29,1.32,1.05)})
    .to({y:p(-241,-211,-239)},timing(16.75,.58))
  ui(busy,'busy','working',0,0,26)
  const yes=ui(chat,'yes','yes',p(-91,-57,-68),-64,22)
    .set({opacity:0,scale:.75},0)
    .to({opacity:1,scale:1,y:-13},timing(17.68,.39,.05))
  chat.to({scale:p(4.01,3.15,2.85),y:p(5,96,18)},timing(17.46,1.2))
  const revise=title(chat,'interrupt','Mid-task.',48,97,italic,blue)
  revise.glyphs.set({opacity:0,x:63},0).to({x:0,opacity:1},{at:e=>17.89+e.u*.14,time:.42})
  const talk=title(chat,'interruptFirst','Change course.',39,43)
  talk.glyphs.set({opacity:0,y:38},0).to({opacity:1,y:0},{at:e=>17.64+e.u*.13,time:.48})
  w.all(revise,talk).to({x:-486,rz:8},timing(18.79,.44))
  w.all(discussion,yes,busy).to({y:-740},timing(18.74,.56))
  const usual=w.group({parent:chat,y:422,ry:-3,opacity:0})
  composer(usual,'shade',[68.1,77.5,98,108,123,141,154.2,169,183.1,193.8,205],18.97,20.035)
  usual.to({ y:0,scale:1.034,ry:0,opacity:1 },timing(18.78,.478,0,.09)).to({y:920},timing(20.04,.47))
  chat.to({y:0,scale:p(4.43,2.65,2.59)},timing(18.84,.44))
  ui(chat,'color','color',0,0,22)
    .set({opacity:0,scale:.74,y:95},0)
    .to({opacity:1,scale:1,y:-32},timing(20.094,.29,.03))
  chat.to({y:-1410},timing(20.376,.57))
  const memory=w.group({parent:change,y:3754,scale:uiScale,rx:13})
    .to({y:p(1067,566,524),rx:0,scale:p(4.16,2.32,2.39)},timing(20.43,.41))
    .to({y:p(1424,846,816),scale:p(8,4.68,4.51),x:p(649,387,360)},timing(20.93,.86))
  ui(memory,'settings','settings',0,0)
  const reveal=w.shape({parent:memory,w:.001,h:21,x:-52,y:-182.5,ax:0,hidden:true})
    .to({w:29},timing(21.27,.33))
  w.shape({id:'selection',parent:memory,image:'assets/selected.png',region:[978,1182,174,126],x:-37.5,y:-182.5,w:29,h:21,clip:reveal})
  cue(21.48,'writing-marker-tick',-8)
  memory.to({x:p(5230,3991,3461),rz:7},timing(21.865,.417,0,.018))
  cue(15.25,'mechanical-switch-light')
  cue(17.36,'pop-small-in')
  cue(17.89,'notification-message-in-clear')
  cue(18.89,'foley-paper-slide')
  cue(20.51,'swipe-medium-soft')
  cue(21.07,'digital-scan-subtle')


  const tint=show(21.82,29.667,'hue')
  const river=w.group({parent:tint,scale:lineScale})
  const reply=w.group({parent:river,x:p(-216,-149,-128),ry:-5,scale:4.62,rz:-8,opacity:0,blur:8})
    .to({ x:0,scale:7.26,rz:0,ry:0,opacity:1,blur:0 },timing(21.89,.55))
    .to({ scale:8.02 },timing(22.19,1.45))
    .to({ x:-2020,rz:-8 },timing(23.07,.386,0,.055))
  ui(reply,'answer','answer',0,0,22).set({x:31,y:12},0).to({x:0,y:0},timing(21.84,.81))
  const blueFlood=w.group({parent:tint,id:'indigo',x:3320,rz:8})
  w.shape({parent:blueFlood,w:2820,h:2900,fill:blue,x:0})
  blueFlood.to({x:0,rz:0},timing(23.075,.394,0,.1))
  const inkWord=title(blueFlood,'pigment','blue',p(694,491,461),16,italic,white)
  inkWord.glyphs.set({ x:360,y:280,opacity:0,rz:22 },0)
    .to({x:0,y:0,opacity:1,rz:0},{at:e=>23.055+e.u*.071,time:.266,bounce:.05})
  inkWord.to({scale:2,opacity:0,rz:-12},timing(23.886,.307,0,.03))
  const proof=show(23.76,29.667,'field')
  const lot=w.group({parent:proof,scale:.01})
  const stem=`
    vec4 paint(vec4 col, vec2 uv, vec2 p, float t) {
      vec2 point=uv-.5;
      float radial=length(point);
      float bud=1.-smoothstep(.0,1.,openness);
      float edge=smoothstep(.008,.48,radial);
      float fold=bud*(.56+.64*edge+.04*cos(14.*atan(point.y,point.x)));
      float c=cos(fold),s=sin(fold);
      vec2 sampleUV=.5+mat2(c,s,-s,c)*point*(1.+bud*edge*2.);
      vec4 petal=textureGrad(uImage,clamp(sampleUV,.0,1.),dFdx(sampleUV),dFdy(sampleUV));
      float bounds=step(max(abs(sampleUV.x-.5),abs(sampleUV.y-.5)),.499);
      return vec4(petal.rgb/max(.001,petal.a),petal.a*bounds);
    }`
  const hero=4
  const cell=p(194,162,168)
  const grid=w.group({parent:lot,scale:4.28,rz:-7,x:cell*2.14,y:cell*2.14})
  for(let i=0;i<100;i++){
    const dx=i%10-hero
    const dy=Math.floor(i/10)-hero
    const main=dx===0&&dy===0
    const k=main ? 0 : (i*31+Math.floor(i/10)*21)%9
    const size=main?cell:cell*(.87+hash(i)*.16)
    const id=main?'specimen':'flower'+i
    const distance=Math.hypot(dx,dy)
    const wait=26.64+distance*.19+hash(i)*.125
    const x=dx*cell
    const y=dy*cell
    if(main) {
      const flower=w.shape({id,parent:grid,w:cell,h:cell,scale:.01,rz:-93,image:'assets/0.webp',shader:stem,uniforms:{openness:0}})
      flower.to({scale:1.2,rz:0},timing(23.76,.66,.045,.01))
        .to({openness:1,rz:32},timing(24.02,1.14,.04))
        .to({scale:1.32,rz:63},timing(24.97,2.17))
        .to({scale:.99},timing(26.42,1.36))
      continue
    }
    const angle=hash(i,9)*170-85
    const drift=angle+hash(i,24)*45+5
    const bloom=wheel(grid,id,k,size,x,y)
    bloom.set({scale:.001,opacity:0,rz:angle-65},0)
      .to({scale:1,rz:angle,opacity:1},timing(wait,.55,.11,.058))
      .to({rz:drift},timing(wait+.41,3.98))
  }
  grid.to({x:0,y:0,rz:0,scale:p(4.56,6.9,4.86)},timing(23.74,.54))
    .to({scale:p(15.3,13.2,12.86),rz:48},timing(24.86,.57,0,.025))
    .to({scale:p(7.18,7.66,7.11),rz:111,x:p(49,69,43),y:2},timing(25.28,1.37))
    .to({scale:2.24,rz:44,x:0,y:0},timing(26.5,.8,0,.06))
    .to({scale:p(.51,.56,.542),x:-cell*.26,y:-cell*.26,rz:0},timing(27.01,1.34,0,.08))
    .to({scale:p(.493,.539,.523),x:-cell*.25,y:-cell*.25},timing(28.54,1.68))

  lot.to({scale:p(1.4,1.03,1.05)},timing(23.895,.39,0,.07)).to({scale:1,x:p(-311,0,0)},timing(26.88,.69))
  w.shape({parent:proof,order:-2,w:2600,h:2860,fill:blue,opacity:0})
    .to({fill:night,opacity:1},timing(24.1,.57))
  const numerals=title(proof,'quantity','100',p(371,176,183),0,italic,white)
    .set({x:p(577,0,0),y:p(0,649,0)},0)
  numerals.glyphs.set({opacity:0,y:90,scale:.3},0)
    .to({opacity:p(1,1,0),y:0,scale:1},{at:e=>28.38+e.u*.085,time:.44})
    .to({opacity:0,y:-250},{at:e=>29.57+e.u*.085,time:.29})
  const print=show(29.667,31.4,'print')
  const result=w.group({parent:print,id:'sheet',scale:5.61,x:p(-311,0,0)})
  w.shape({parent:print,w:2400,h:2600,fill:paper})
  result.set({order:1},0)
  ui(result,'output','output',80,-55,0,[0,0,392,562])
  result.to({scale:p(3.48,2.71,2.63),x:p(-129,-209,-201),y:p(125,109,103)},timing(29.74,.64,0,.072))
    .to({scale:p(3.98,2.81,2.75),x:p(-101,-188,-193),y:p(171,151,153)},timing(30.15,.92))
    .to({x:0,y:-2404,rz:-3},timing(30.71,.67,0,.038))
  cue(22.14,'notification-message-in-clear')
  cue(23.32,'swipe-fast-firm')
  cue(23.96,'impact-deep-soft',-4)
  cue(24.02,'shimmer-medium-soft',-2)
  cue(25,'move-zoom-in')
  cue(25.5,'foley-fabric-slide',-4)
  cue(26.49,'move-zoom-out')
  for(let i=0;i<15;i++) cue(26.8+i*.09,'pop-small-bubble',-15,.93+hash(i)*.14)
  cue(28.52,'data-number-land',-6)
  cue(30.86,'whoosh-fast-medium')


  const stream=show(30.51,42,'stream')
  const origin=w.group({parent:stream,scale:lineScale,order:2})
  const wish=w.group({parent:stream,scale:p(3.91,2.41,2.41),y:76})
  composer(wish,'daily',[74,93,104,124.3,134,149.5,169.2,183.6,203.1,219.5,240,257,270.5,280.5,296.9],31.05,33.48)
  wish.set({scale:p(6.9,4.04,3.7),x:340,ry:7,rz:7.5,opacity:0,y:1511},0).to({x:0,y:0,scale:p(4.68,2.75,2.68),ry:0,rz:0,opacity:1},timing(30.69,.59,0,.059))
    .to({scale:p(5.12,3.48,3.29),x:p(-11,-34,-37)},timing(31.78,1.12))
    .to({x:p(-562,-415,-394),scale:p(7.38,5.33,4.61),ry:-2},timing(33.04,.55))
    .to({y:2090,x:-65},timing(33.55,.53))
  const tasked=w.group({parent:stream,x:163,scale:p(5.21,3.31,3.1),opacity:0,y:375})
  ui(tasked,'repeat','repeat',0,0,22)
  tasked.to({x:0,y:-12,opacity:1},timing(33.55,.42,.042,.04))
    .to({y:p(-334,-653,-642),x:p(208,57,31),scale:p(3.61,2.91,2.65)},timing(34.28,.38))
    .to({y:-1771},timing(35.65,.51))
  const vote=w.group({parent:stream,y:1800,x:p(-396,-602,-422),scale:p(3.04,3.06,2.57)})
  ui(vote,'question','question',0,0,29)
    .set({opacity:0},38.6)
  vote.to({y:p(134,169,151),x:p(-381,-28,-46)},timing(34.4,.54,.024))
    .to({y:p(0,124,29),x:p(0,0,0),scale:p(4.09,3.43,3.22)},timing(35.91,.58))
    .to({scale:p(4.78,3.51,3.31),x:p(55,22,19),y:p(-36,73,53)},timing(36.42,1.99))
    .to({scale:p(8.81,5.17,4.41),x:p(517,284,241),y:p(-221,-202,-205)},timing(37.83,.78))
    .to({scale:p(4.14,3.21,2.84),x:p(-121,-35,-35),y:p(-111,-117,-91)},timing(38.61,.51,.025))
    .to({ y:-2020 },timing(39.77,.68))
  const decide=title(origin,'decide','You decide.',p(151,224,196),p(-75,-551,-542),italic,blue)
    .set({x:p(520,0,0)},0)
  decide.glyphs.set({opacity:0,y:194,rz:-14},0).to({y:0,opacity:1,rz:0},{at:e=>34.74+e.u*.12,time:.43})
     .to({opacity:0,y:-560},{at:e=>35.658+e.u*.08,time:.24})
  ui(origin,'needs','waiting',p(526,0,0),p(158,-334,-274),26)
    .set({scale:p(3.79,3.04,2.56),opacity:0},0).to({opacity:1},timing(34.91,.36))
    .to({x:0,y:-1734},timing(35.71,.47))
  ui(vote,'confirmation','result',0,-29,28)
    .set({opacity:0,scale:.98},0).set({opacity:1},38.6).to({scale:1},timing(38.6,.27,.055))
  ui(vote,'allow','question',-62,38.67,19,[24,134.667,116,38])
    .set({opacity:0},0) .set({opacity:1},38.4)
    .to({scale:.93,bright:-.15},timing(38.44,.075))
    .set({opacity:0},38.6)
  click(vote,'agree',-62,38.67,37.79,38.5,21)
  ui(stream,'booked','booked',p(-264,-124,-117),360,22)
    .set({scale:p(4.14,3.21,2.84),opacity:0,y:860},0)
    .to({opacity:1,y:p(211,237,167)},timing(38.94,.51))
    .to({x:0,scale:p(6.33,4.09,3.66),y:0},timing(39.47,.494))
    .to({scale:p(6.92,4.17,3.79),x:-54},timing(39.94,1.12,0,.075))
    .to({y:-1480},timing(40.586,.49))
  ui(stream,'panel','panel',0,1970,23)
    .set({scale:p(3.62,3.02,2.74),rx:7},0)
    .to({y:0,scale:p(4.09,3.19,2.89),rx:0},timing(40.56,.55,0,.03))
    .to({scale:p(5.34,3.23,3.08),x:p(21,31,27),y:8},timing(41.18,1.03))
  cue(31.23,'foley-fabric-touch')
  cue(34.58,'pop-medium-in')
  cue(35,'notification-alert-soft',-6)
  cue(35.86,'mechanical-latch-light')
  cue(37.52,'swipe-medium-soft')
  cue(38.6,'notification-success-soft',-3)
  cue(39.5,'pop-medium-in')
  cue(40.92,'foley-card-slide')


  const link=show(42,47.35,'handoff')
  w.shape({parent:link,w:3200,h:3200,fill:ink})
  const shared=w.group({parent:link,x:p(-559,0,0),y:p(-76,-526,-351)})
  const one=title(shared,'one','One',p(219,148,143),p(-67,0,0),sans,sky)
  const same=title(shared,'same','chat.',p(233,174,155),p(130,0,0),italic,white)
  if(narrow){
    one.set({x:p(0,-211,-193)},0)
    same.set({x:p(0,207,175)},0)
  }
  one.glyphs.set({y:-79,scale:.68,opacity:0},0) .to({y:0,scale:1,opacity:1},{at:e=>42.01+e.u*.11,time:.39})
  same.glyphs.set({ry:105,opacity:0},0).to({ry:0,opacity:1},{at:e=>42.28+e.u*.12,time:.42})
  shared.to({x:p(-567,0,0),scale:1.08},timing(42.48,1.04)).to({y:-1980},timing(43.46,.58,0,.05))
  const pc=w.group({parent:link,x:p(1330,0,0),y:p(1130,1470,1220),ry:-9,scale:p(1.92,1.24,1.34)})
  w.shape({parent:pc,w:1193,h:763,fill:'#7f8186',stroke:ink,strokeWidth:5,radius:21})
  ui(pc,'desktop','desktop',0,0,13)
  pc.to({x:p(442,0,0),y:p(0,37,63),scale:p(.753,.779,.754),ry:-2},timing(41.98,.81,0,.025))
    .to({scale:p(.781,.808,.784),ry:0},timing(42.59,1.06))
    .to({scale:p(2.69,2.11,1.88),x:p(-297,-243,-194),y:p(620,525,475)},timing(43.54,.56,0,.042))
    .to({scale:p(3.4,2.6,2.51),x:p(-360,-285,-273),y:p(784,622,571)},timing(43.97,.62))
    .to({scale:1.2,y:-1660,x:0},timing(44.27,.43))
  const pocket=w.group({parent:link,x:p(153,117,102),y:3240,scale:p(3.75,3.41,3.07),ry:4})
    .to({y:p(802,922,681),x:p(-200,-194,-166),scale:p(3.83,3.29,2.89),ry:0},timing(44.29,.38))
    .to({x:p(-418,0,0),y:p(0,-235,-132),scale:p(1.24,1.395,.839),ry:0},timing(44.73,.71,0,.07))
    .to({y:1772,rz:5},timing(46.03,.57))
  w.shape({parent:pocket,w:402,h:722,fill:'#050608',stroke:'#42444b',strokeWidth:2.2,radius:51})
  ui(pocket,'phone','phone',0,0,46)
  const device=w.group({parent:link,x:p(366,0,0),y:p(-34,625,335),scale:lineScale})
  const pcCopy=title(device,'pc','From PC',p(187,218,194),p(-92,-134,-108),sans,sky)
  const toPhone=title(device,'toPhone','to phone.',p(217,276,237),p(96,111,96),italic,white)
  pcCopy.glyphs.set({opacity:0,y:93},0).to({opacity:1,y:0},{at:e=>45.1+e.u*.13,time:.35})
  toPhone.glyphs.set({opacity:0,x:101},0).to({opacity:1,x:0},{at:e=>45.23+e.u*.17,time:.41})
  device.to({scale:lineScale*1.068},timing(45.17,1.11))
    .to({y:1891,x:0},timing(46.02,.55))
  const wait=show(45.97,51.5,'watch')
  w.shape({parent:wait,w:2450,h:2500,opacity:0,fill:night,fill2:'#3651ac',gradMix:1,gradAngle:70})
    .to({opacity:1},timing(46.15,.68))
    .to({fill:'#172967',fill2:'#ff9767',gradAngle:87,gradFrom:.23,gradTo:1.2},timing(46.71,1.52))
    .to({fill:'#4f93ed',fill2:'#ffc682',gradFrom:.28,gradTo:.77},timing(47.64,1.54))
  const time=show(46,49.42,'clock')
  const dial=w.group({parent:time,scale:lineScale*.56,opacity:0,y:-1710,rz:-30})
    .to({opacity:1,scale:lineScale,y:0,rz:0},timing(46.03,.57))
    .to({scale:lineScale*1.12},timing(46.82,1.64))
    .to({scale:lineScale*.82,y:p(-562,-647,-522)},timing(48.49,.6,0,.055))
  const digits=w.text(t=>{
    const past=11*60+41+Math.round(439*ramp(46.73,48.06)(t)**1.35)
    const hours=Math.floor(past/60)%12
    const mins=String(past%60).padStart(2,'0')
    return String(hours===0?12:hours)+':'+mins
  },{parent:dial,id:'digits',font:mono,size:372,color:white,tracking:-.104,wght:425,slots:5})
  const am=title(dial,'ampm','PM',118,87,italic,white)
  am.say(46.86,'AM')
  am.add({x:t=>digits.size(t)[0]/2+119})
  digits.set({x:-104},0)
  am.set({x:-104},0)
  const rim=w.group({parent:time,rz:0})
  const orbit=p(792,521,487)
  rim.add({rz:t=>ramp(46.59,48.51)(t)*170})
  for(let n=0;n<60;n++){
    const rad=Math.PI*n/30
    const bar=w.shape({parent:rim,radius:8,w:n%5===0?8:4,h:n%5===0?59:24,fill:white,x:Math.sin(rad)*orbit,y:-Math.cos(rad)*orbit,rz:6*n})
    bar.set({opacity:0},0).to({opacity:n%5===0?1:.54},timing(46.05+n*.008,.34))
      .to({opacity:0,x:Math.sin(rad)*orbit*2.68,y:-Math.cos(rad)*orbit*2.68},timing(48.32+(n%5)*.034,.49))
  }
  const amLight=dot(time,804,'#ffe2a9',0,1640).set({order:-1},0)
  amLight.to({y:612,scale:.741},timing(47.37,1.24,0,.09))
    .to({y:0,scale:3.85},timing(48.512,.71,0,.04))
  dial.to({opacity:0},timing(48.49,.183))
  const delivery=show(48.64,52.1,'delivery')
  const dawn=w.group({parent:delivery,x:p(311,301,186),y:3830,scale:p(5.11,4.12,3.4)})
    .to({y:p(889,813,627),x:p(483,347,277)},timing(48.835,.494,0,.098))
    .to({x:p(531,439,368),y:p(1021,845,671),scale:p(5.33,4.58,3.82)},timing(49.43,.69))
    .to({scale:p(4.965,4.64,3.88),x:p(491.535,459.36,384.12),y:p(660.345,617.12,516.04)},timing(50.32,.67))
  ui(dawn,'morning','mobile',0,0,28)
  w.shape({parent:delivery,w:2600,h:2600,order:-4,fill:ink,opacity:0}).to({opacity:1},timing(49,.34))
  cue(42.22,'whoosh-fast-soft')
  cue(43.81,'move-zoom-in')
  cue(44.48,'swipe-fast-soft')
  cue(45.05,'foley-fabric-slide')
  cue(46.44,'click-toggle-soft')
  cue(47.5,'time-clock-fast',-9)
  cue(48.06,'tone-ding-high',-3)
  cue(48.86,'foley-glass-slide')
  cue(49.54,'notification-message-in-soft')


  const garden=show(50,60,'garden')
  const album=w.group({parent:garden,id:'anthology',order:2,x:0,y:0,scale:p(1,.93,.88)})
  w.shape({parent:garden,order:-3,w:2600,h:2650,fill:'#000000',opacity:0})
    .to({opacity:1},timing(50.83,.38))
    .to({fill:paper},timing(55.63,.62,0,.056))
  const fresh=wheel(album,'gift',0,p(993,998,882))
  fresh.set({opacity:0},0)
    .to({opacity:1},timing(50.83,.32))
    .to({scale:1.15,rz:-36},timing(51.22,.81))
    .to({scale:.04,rz:132,opacity:0},timing(52,.47))
  const tomorrow=wheel(album,'thursday',3,1280)
  tomorrow.set({opacity:0,scale:.38,rz:-69},0)
    .to({opacity:1,scale:1,rz:43},timing(51.94,.47))
    .to({opacity:0,scale:.28,rz:147},timing(52.45,.54))
  const week=wheel(album,'friday',7,1185)
  week.set({opacity:0,scale:.38,rz:-90},0)
    .to({opacity:1,scale:1.3,rz:49},timing(52.45,.45))
    .to({opacity:0,scale:2,rz:101},timing(52.88,.47))
  const canopy=w.group({parent:garden,id:'canopy',scale:lineScale,rz:-5})
  const swathe=w.group({parent:garden,order:-1})
  for(let i=0;i<16;i++){
    const theta=(2*Math.PI*i)/16+.021
    const x=Math.cos(theta)*p(1147,839,811)
    const y=Math.sin(theta)*p(790,1182,761)
    const diameter=654+hash(i,'vol')*259
    const petal=wheel(swathe,'edge'+i,i%9,diameter,x,y)
    const release=52.52+Math.sin(theta)*.21+.34
    petal.set({scale:.01,rz:75*i-146,opacity:0},0)
      .to({opacity:1,rz:i*75,scale:1},timing(release,.82,.073,.093))
      .to({rz:i*75+27,scale:1.056},timing(release+.67,2.54))
      .to({x:x*2.24,y:y*2.24,rz:i*75+103},timing(55.66+hash('vanish',i)*.29,.56,0,.045))
  }
  swathe.set({order:0,scale:.61},0).to({scale:1},timing(52.83,.67)).to({scale:1.033},timing(54,2.24))
  const message=title(canopy,'message','Text your',222,-129,sans,white)
  const again=title(canopy,'again','computer.',277,122,italic,sky)
  message.glyphs.set({scale:.25,y:165,rz:51,opacity:0},0)
    .to({scale:1,y:0,rz:0,opacity:1},{at:e=>53.05+e.u*.24,time:.55,bounce:.07})
  again.glyphs.set({x:e=>e.i*151-518,rz:-54,opacity:0,y:114},0)
    .to({x:0,y:0,rz:0,opacity:1},{at:e=>53.39+e.u*.22,time:.56})
  canopy.set({scale:lineScale*.91},0)
    .to({scale:lineScale,rz:0},timing(53.06,1.22))
    .to({scale:lineScale*1.09},timing(54,1.8))
  w.all(again,message).to({opacity:0,y:e=>e.y*5},timing(55.38,.53,0,.03))
  const closing=w.group({parent:garden,scale:p(.92,.848,.801)})
  const balls=w.group({parent:closing,id:'endDots',scale:2})
  w.shape({parent:balls,w:260,h:190,radius:95,fill:sky,scale:.1,opacity:0})
    .to({scale:1,opacity:1},timing(56.31,.49,.05))
  for(let j=-1;j<=1;j++){
    const at=55.22+(j+1)*.104
    const seedling=w.group({parent:balls,x:j*268,y:1409+j*159,scale:3.7,rz:-59})
      .to({y:0,scale:1.83,rz:0},timing(at,.53,.08))
      .to({x:j*50,y:0,scale:1,rz:65},timing(56.07+.04*j,.52,.055))
    wheel(seedling,'core'+(j+1),j+1,110)
      .to({scale:.36},timing(56.12+.033*j,.37))
    dot(seedling,38,ink).set({scale:0},0).to({scale:1.18},timing(56.2+.031*j,.28)).to({scale:1},timing(56.41+.031*j,.28))
    cue(55.53+j*.11,'pop-small-bubble',-7)
  }
  balls.to({x:p(-586,0,0), y:p(-36,-259,-203),scale:p(1.02,1.08,.88)},timing(56.75,.67))
  const sign=title(closing,'signature','agentica',p(296,279,251),p(-68,19,11))
  sign.set({x:p(156,0,0)},0)
  sign.glyphs.set({x:135,opacity:0,blur:14,y:-37},0)
    .to({x:0,opacity:1,y:0,blur:0},{ at:e=>56.72+e.u*.21,time:.57,bounce:.032 })
  const descriptor=title(closing,'lockup','Your personal AI agent.',p(97,100,101),p(178,235,219),italic)
  descriptor.glyphs.set({y:79,opacity:0},0)
    .to({y:0,opacity:1},{at:e=>57.28+e.u*.17,time:.61})
  closing.to({scale:p(1.013,.899,.83)},timing(56.89,3.75,0,.05))
  cue(51.17,'shimmer-short-bright')
  cue(52,'mechanical-shutter-light',-3)
  cue(52.5,'mechanical-shutter-light',-4)
  cue(53,'mechanical-shutter-heavy',-6)
  cue(53.41,'shimmer-medium-soft')
  cue(55.85,'move-zoom-out')
  cue(56.47,'pop-medium-in')
  cue(57.05,'sting-minimal-short',-4)

}
