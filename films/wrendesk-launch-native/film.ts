import { film, hash, type Actor, type Beat, type Text } from '../../engine/index.ts'
import { curve, ease, envelope } from '../../engine/motion/signals.ts'
import { fromOklab, mixColor, toHex } from '../../engine/motion/color.ts'
import { pointer } from '../../engine/pointer.ts'

const night = '#061f23'
const ink = '#1a231f'
const muted = '#7a827b'
const sand = '#f1eee5'
const salt = '#fff8e8'
const white = '#ffffff'
const mint = '#69e1af'
const peach = '#ffb784'
const coral = '#ff775c'
const teal = '#096e64'
const foam = mixColor(mint, salt, .66)
const tint = mixColor(mint, night, .56)
const noon = '#e3f4dc'
const chatGrey = '#f0f1f3'
const chatMuted = '#737b75'
const swatch = (h: number, c: number, l: number) => toHex(fromOklab([l, c * Math.cos(h * Math.PI / 180), c * Math.sin(h * Math.PI / 180), 1]))
const green = swatch(150,.13,.58)
const sunset = swatch(28,.16,.62)
const host = 'daybreak.surf'
const question = 'Can I surf before work?'
const answer = 'Yes! North Pier at 6 am. Back by 8.'
const greeting = 'Hi, I’m Reef. Ready to surf?'
const note = 'First lesson at North Pier at 6 am. Back by 8.'
const beats: Beat[] = [
  {name:'Last light',from:0,to:1.7,idea:'Find the hour over black water.',words:'11:47 pm',focus:['clock'],carries:[]},
  {name:'Night swimmer',from:1.7,to:4.45,idea:'A board slices through the question.',words:question,focus:['surf','work'],carries:['sea','longboard']},
  {name:'Closed',from:4.45,to:7.23,idea:'The sign goes dark. One wing still catches the light.',words:'Shop closed. Site awake.',focus:['closed','awake'],carries:['sea','wing']},
  {name:'Meet wrendesk',from:7.23,to:9.03,idea:'Follow the bird into the product name.',words:'wrendesk. An AI helper for your site.',focus:['brand','helper'],carries:['wing']},
  {name:'The address',from:9.03,to:11.68,idea:'Follow a domain from the site field to the primary action.',words:'Read my site',focus:['domain','read'],carries:['address']},
  {name:'Pick',from:11.68,to:15.39,idea:'Six found. Omit the archive. Learn the other five.',words:'Pick what it learns',focus:['found','archive','learn'],carries:['read','total']},
  {name:'Beyond the site',from:15.39,to:18.03,idea:'Bring in a detail beyond the public pages.',words:'Missing a detail? Write a note',focus:['missing','tabs'],carries:['missing']},
  {name:'The lesson',from:18.03,to:21.8,idea:'Set a place and a time. Commit the note.',words:note,focus:['lesson','add'],carries:['tabs','paper']},
  {name:'Before dawn',from:21.8,to:23.56,idea:'The hour climbs out of the note.',words:'6 am',focus:['six'],carries:['six','add']},
  {name:'A name',from:23.56,to:26.55,idea:'Introduce the instructor’s helper.',words:greeting,focus:['name','opening'],carries:['identity']},
  {name:'A voice',from:26.55,to:30.8,idea:'Send the chosen tone out into the water on the drop.',words:'How it sounds. Playful',focus:['tone','playful'],carries:['tone']},
  {name:'Embed',from:30.8,to:34.48,idea:'Copy the script into the site. Publish.',words:'Your code. Before </body>. Publish',focus:['copy','body','publish'],carries:['code']},
  {name:'Published',from:34.48,to:36.27,idea:'The tick comes loose from the published state.',words:'Reef is live',focus:['live'],carries:['published']},
  {name:'Sunset',from:36.27,to:39.99,idea:'Drag the hue control. Pick Sunset for the beach.',words:'Sunset',focus:['wheel','sunset'],carries:['wheel']},
  {name:'Daybreak',from:39.99,to:43.57,idea:'The selected colour lights up the launcher on the site.',words:'Daybreak Surf School. Ask',focus:['daybreak','ask'],carries:['sun','sea']},
  {name:'Reef',from:43.57,to:47.23,idea:'Catch Reef’s opening and type the visitor’s question.',words:question,focus:['hello','draft','send'],carries:['panel']},
  {name:'Up',from:47.23,to:49.04,idea:'Ride the message up. Dots surface underneath.',words:question,focus:['bubble','dots'],carries:['panel','send']},
  {name:'First answer',from:49.04,to:51.6,idea:'The note comes back in Reef’s words.',words:answer,focus:['reply'],carries:['panel','dots']},
  {name:'First light',from:51.6,to:55.79,idea:'Run the board through the answer and into daylight.',words:'See you at six.',focus:['meet','dawn'],carries:['sea','dawn']},
  {name:'Signature',from:55.79,to:60,idea:'Clear a place for the bird and the address.',words:'wrendesk. wrendesk.com',focus:['wordmark','url'],carries:['bird','sea'],hold:true},
]

const water = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float px = max(1.,fwidth(p.y));
  float u = p.x + ride;
  float v = p.y - lineY + sin(.006*u-t*1.4)*4. + sin(.013*u+t*1.6)*2. + 6.*(noise2(vec2(u*.025,t))-.5);
  if(v< -px) return vec4(0.);
  float d = 1./(1.+max(0.,v)*.009);
  vec2 q = vec2(u*.015*d, d*58.);
  float a = noise2(q + vec2(-t*.6,t*1.4));
  float b = noise2(q*vec2(2.6,3.)+vec2(t,t*3.)+a*2.);
  float m = noise2(q*vec2(5.,7.)-vec2(t,t*3.)+b*2.);
  float ripple = a*.51 + b*.32 + m*.17;
  float track = exp(-abs((p.x-lampX)*.005)*(.38+d)) * d;
  float beam = smoothstep(.58,.68,ripple+track*.21);
  float crest = smoothstep(.47,.5,ripple)*.38 + smoothstep(.65,.68,ripple)*.38;
  float glow = clamp(.05 + .47*d + crest*.64 + (.5-ripple)*.23,0.,1.);
  vec3 pool = mix(vec3(.005,.074,.102),vec3(.04,.40,.34),glow);
  vec3 flash = mix(vec3(.47,1.,.78),vec3(1.,.73,.40),heat);
  pool += flash*min(1.,beam*(.09+track*2.1) + track*.25 + smoothstep(.755,.78,ripple)*.26);
  return vec4(pool*mix(.69,1.28,heat), smoothstep(-px,px,v));
}`

const sky = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 q = p*.001;
  float low = clamp(1.+(p.y-lineY)*.0019,0.,1.);
  float ray = exp(-length((p-vec2(lampX,lineY))*vec2(.0016,.0022)));
  float wind = noise2(q*vec2(2.8,8.)+vec2(t*.11,0.))-.5;
  float stripe = noise2(q*vec2(4.,32.)+wind+vec2(t*.17,0.))-.5;
  vec3 air = mix(c.rgb,mix(vec3(.085,.42,.37),vec3(1.,.49,.31),heat),low*.9);
  air += (wind+.33*stripe)*.057 + ray*mix(vec3(.13,.31,.26),vec3(.64,.44,.15),heat);
  vec2 dust = p*.052;
  float star = smoothstep(.938,1.,hash21(floor(dust)));
  float tip = 1.-smoothstep(.007,.072,length(fract(dust)-.5));
  air += tip * star * (1.-heat)*.85;
  return vec4(mix(c.rgb,air,coast),1.);
}`

const boardPaint = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 q=uv*2.-1.;
  float w=pow(max(.00001,1.-pow(abs(q.x),2.6)),.63);
  float r=abs(q.y)/w;
  float e=clamp(fwidth(r),.002,.25);
  float rim=smoothstep(.69,1.,r);
  vec3 dye=mix(c.rgb,vec3(.97,.935,.74),smoothstep(.024,.03,abs(q.y)));
  dye=mix(dye,c.rgb,smoothstep(.63,.65,r));
  float band=abs(fract((q.x+.051*q.y)*14.)-.5);
  if(q.x<-.48 && q.x>-.69) dye=mix(dye,vec3(.04,.23,.21),smoothstep(.09,.12,band));
  dye=mix(dye,vec3(.16,.13,.08),1.-smoothstep(.003,.009,abs(q.y)));
  float groove=noise2(p*vec2(.018,.46));
  float lacquer=exp(-pow(abs((q.x+q.y*.28-sin(t*5.))*.9),2.)*14.);
  float bevel=pow(max(0.,1.-abs(r-.875)),32.);
  dye=dye*(1.-rim*.45-q.y*.09)+bevel*vec3(.38)+lacquer*.24+groove*.051;
  return vec4(dye,1.-smoothstep(1.-e,1.+e,r));
}`

const bead = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float sheen=.22*(1.-smoothstep(-.15,.51,uv.y))+.10*smoothstep(.77,1.,uv.y);
  return vec4(mix(c.rgb,vec3(1.),sheen),c.a);
}`

export default film({
  title:'wrendesk | First light',duration:60,fps:60,seed:'north-pier-6',ground:night,
  character:{arrive:.32,bounce:.07,front:.54,irregular:.08,mass:.24,phase:.8,ambient:.4},
  fonts:{book:'./assets/manrope-500.ttf',semi:'./assets/manrope-600.ttf',bold:'./assets/manrope-700.ttf',heavy:'./assets/manrope-800.ttf',
    wide:'anybody',wave:'shrikhand',italic:'newsreader-italic',tall:'sofiasansextracondensed',mono:'geistmono'},
  mode:'continuous',density:5,grid:'grid.json',beats,
},w=>{
  const [W,H] = w.frame
  const wide = W > H
  const Y = w.pick(0,-85,0)
  const U = w.pick(1,.557,.556)
  const D = w.pick(1,.84,.74)
  const lens = w.camera
  lens.set({shutter:.31,shutterBoost:.74,grain:.042,vignette:.076,bloom:.063,fringe:.32,y:-Y},0)
  const bg = w.shape({id:'air',order:-100,w:W*1.55,h:H*1.55,fill:night,shader:sky,uniforms:{coast:1,lineY:0,lampX:0,heat:0}})
  const sea = w.shape({id:'sea',order:-81,w:W*1.55,h:H*1.55,shader:water,uniforms:{lineY:0,lampX:0,heat:0,ride:0}})
  const submerge = H*.8
  const horizon = curve([0,8],[.38,208],[1.18,186],[1.81,240],[2.14,135],[2.54,358],[3.65,317],[4.55,220],[5.2,296],[6.4,115],[7.7,327],[8.62,398],[9.34,submerge,0],[28.4,submerge,0],[29.04,298],[29.49,181],[30.52,333],[31.12,submerge,0],[39.63,submerge,0],[39.94,193],[40.4,58],[41.63,105],[43.14,298],[46.84,330],[49.2,155],[50.78,282],[51.67,76],[52.08,-104],[52.74,212],[54.19,267],[55.1,70],[55.89,246],[57.2,433],[58.27,submerge,0])
  const light = curve([0,W*.26],[4.43,W*-.32],[6.41,0],[8.1,W*.34],[38.75,0],[40.32,W*.2],[43.53,W*-.16],[51.07,W*.14],[52.22,0],[54.5,W*-.018],[56.06,0])
  const daylight = curve([0,0],[3.82,.22],[5.29,0],[28.83,0],[29.87,.54],[37.29,.04],[39.3,1],[54.63,1],[56.39,0])
  w.all(bg,sea).add({lineY:horizon,lampX:light,heat:daylight})
  bg.add({coast:curve([8.59,0],[9.54,-1],[28.48,-1],[29.09,0],[30.58,0],[31.16,-1],[39.4,-1],[40,0],[55.65,0],[58,-1])})
  sea.add({ride:curve([0,-390],[1.12,28],[1.68,140],[2.69,1500],[4.56,2830],[7.91,3090],[9.29,4650],[28.2,4420],[30.92,1750],[39.23,-840],[41.54,430],[45.3,910],[50.1,2200],[52.73,3520],[54.2,5300],[58.12,6040])})
  function interval(a:Actor,from:number,to:number,span=.08) {
    const appear = ease(from,from+span), leave = ease(to-span,to)
    a.add({opacity:t=>appear(t)*(1-leave(t))},1,"mul")
  }
  function ui(parent:Actor,copy:string,x:number,y:number,size:number,font='book',color=ink,align='left',id?:string) {
    return w.text(copy,{parent,id,x,y:y-.3,font,size,color,align})
  }
  function card(parent:Actor,x:number,y:number,width:number,height:number,id:string,fill=white){
    return w.shape({id,parent,x,y,w:width,h:height,radius:24,fill,elev:10,shade:'#08241d40',stroke:'#1a231f13',strokeWidth:1})
  }
  function fit(a:Text,width:number) {
    a.set({scale:width/a.size(0)[0]},0)
    return a
  }
  function line(parent:Actor,xy:number[][],stroke:string,strokeWidth:number){
    return w.shape({parent,points:[xy],open:true,stroke,strokeWidth})
  }
  function type(a:Text,from:number,to:number,hide:number,color=green){
    const n = a.cells.length
    const start = ease(from,to,.88)
    a.set({typed:0},0).add({typed:t=>Math.floor(n*start(t))})
    const caret = w.shape({parent:a,w:1.1,h:a.fontSize*1.17,fill:color})
    caret.add({x:t=>a.caret(t)[0]+.8,y:t=>a.caret(t)[1]})
    interval(caret,from-.12,hide,.03)
  }
  function tap(parent:Actor,target:Actor,at:number,dx:number,dy:number,offset:[number,number]=[0,3],size=29){
    const hand = pointer(w,{kind:'arrow',id:target.id+'Tip',size,parent,order:60,fill:'#132b29',strokeWidth:1.65,elev:3,pressure:envelope(at-.08,at,at+.125),rz:9})
    hand.set({x:dx,y:dy},0).reach(target,{at:at-.46,by:at-.08,until:at+.095,offset,arc:{y:-12},bias:.8})
      .glide({rz:0},{at:at-.43,by:at-.05}).glide({y:dy+13,x:dx+42,rz:-16},{at:at+.125,by:at+.47})
    interval(hand,at-.47,at+.35,.13)
    target.add({scale:.954},envelope(at-.064,at,at+.157),'mul')
    w.cue(at,'click-mouse-firm',{on:target,gain:-4})
  }
  const longboard = w.group({id:'longboard',w:1280,h:277,order:8})
  w.shape({parent:longboard,w:1230,h:760,x:-913,shader:`
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float d=1.-uv.x;
  float width=97.+d*356.;
  float edge=abs(p.y+sin(5.*d+t*5.)*d*51.)/width;
  float longWave=noise2(vec2(d*12.-t*9.,p.y*.026));
  float wash=noise2(vec2(d*21.-t*13.,p.y*.083)+longWave*1.2);
  float foam=noise2(p*vec2(.072,.184)+vec2(84.*t,0.));
  float bubble=wash*.54+foam*.28+longWave*.18;
  float ribbon=smoothstep(.51,.57,bubble-abs(edge-.47)*.46+.13);
  float spray=smoothstep(.71,.79,bubble)*.85;
  float mask=smoothstep(.005,.24,d)*(1.-smoothstep(.34,1.,d))*(1.-smoothstep(.73,1.,abs(p.y)/380.));
  return vec4(mix(vec3(.33,.86,.65),vec3(1.,.98,.83),smoothstep(.48,.76,bubble)),mask*max(ribbon,spray));
}`})
  const rail=w.shape({parent:longboard,w:1280,h:277,shader:boardPaint,fill:coral,order:2})
  function track(a:Actor,zoom:(t:number)=>number,xx:(t:number)=>number,yy:(t:number)=>number) {
    a.set({scale:0},0).add({scale:zoom,x:t=>-xx(t)*zoom(t),y:t=>-yy(t)*zoom(t)})
  }

  function swell(id:string,order:number,top:string,bottom:string,lean:number){
    return w.shape({id,order,w:W*1.48,h:H*2.1,fill:top,fill2:bottom,gradMix:1,gradAngle:73,gradFrom:.465,gradTo:.78,uniforms:{lean,phase:hash(id)*12},shader:`
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float s=t*2.8+phase;
  float h=p.x*.003;
  float roll=p.y-(162.*sin(h+s)+69.*sin(2.*h+s*1.3)-p.x*lean);
  float n=noise2(vec2(p.x*.016,s*.56))*24.+noise2(vec2(p.x*.076,s*.83))*12.;
  float tail=uBox.w*.742 - p.y + sin(1.8*h-s*.8)*86. + .063*p.x - n;
  float edge=min(roll-n,tail);
  float band=sin(edge*.35)*.5+.5;
  float d=max(1.,fwidth(edge));
  if(edge< -d) return vec4(0.);
  vec3 cream=mix(c.rgb,vec3(1.,.975,.812),.59);
  float wake=1.-smoothstep(6.,90.,edge+n*.85);
  c.rgb=mix(c.rgb,cream,wake*(.48+.52*band));
  return vec4(c.rgb,smoothstep(-d,d,edge));
}`})
  }
  function wash(at:number,fill:string,time=.37){bg.to({fill},{at,time,bounce:0})}
  wash(8.69,tint)
  wash(9.28,foam,.6)
  wash(11.03,mint,.42)
  wash(12.12,teal,.69)
  wash(14.51,night,.55)
  wash(15.67,tint,.72)
  wash(16.85,noon)
  wash(18,peach,1.2)
  wash(20.22,coral,1.18)
  wash(21.44,'#f9c985')
  wash(23.44,foam,.68)
  wash(25.9,mint,.5)
  wash(27.7,teal)
  wash(28.8,night)
  wash(30.64,'#16473c',.73)
  wash(32.38,night,.41)
  wash(33.61,tint,.65)
  wash(34.4,mint,.64)
  wash(35.73,foam,.88)
  wash(38.42,peach,.64)
  wash(39.67,night,.67)
  wash(55.72,'#10302e',1)
  wash(57.37,night,.65)

  const rides = [
    [1.27,-1,541,.4,-24,-22,0],[1.74,-.25,235,1.09,-9,48,1],[2.26,.266,187,1.11,-7,-6,1],
    [2.93,.92,455,.8,7,-24,1],[3.57,.93,418,.64,153,-65,1],[4.34,.18,325,1,183,-44,1],
    [4.83,-.59,-236,1.62,217,18,1],[5.08,-1.36,-814,1.83,222,30,0],
    [28.41,-1,795,.75,-31,18,0],[29.08,-.1,262,1.22,-12,53,1],[29.54,.34,301,.97,5,61,1],
    [30.16,.8,285,1.04,0,35,1],[31.14,1.6,-652,1.8,-53,32,0],
    [39.8,-.78,416,.36,-12,30,0],[40.73,-.3,297,.45,4,53,1],[41.32,-.09,257,.46,-3,47,1],[41.71,.24,184,.59,-12,44,1],
    [42.19,1.01,-207,.91,-36,48,0],
    [51.34,-1,753,1.52,-30,-12,0],[51.87,-.14,171,1.3,-22,-24,1],[52.35,.19,-86,.82,-5,-58,1],
    [52.86,.49,128,.56,14,-48,1],[53.27,.69,239,.7,154,-49,1],[53.9,.27,322,.88,185,-34,1],
    [54.52,-.27,338,1.26,188,-19,1],[55.19,-.72,31,2.23,218,9,1],[55.72,-1.78,-743,3,245,62,0]
  ]
  longboard.set({opacity:0,scale:0},0)
  for(const [i,key] of ['x','y','scale','rz','rx','opacity'].entries())
    longboard.add({[key]:curve(...rides.map((p):[number,number]=>[p[0],p[i+1]*(i===0?W:1)]))})
  rail.to({fill:mint},{at:6,time:.28}).to({fill:coral},{at:34,time:.28})
  longboard.set({order:6},0).set({order:9},4.04)

  const breaker=swell('foam',5,mint,teal,.14)
  breaker.add({y:curve([0,225],[.41,407],[1.59,601],[1.97,171],[2.25,336],[2.94,514],[3.69,601],[4.32,685],[4.67,-86],[4.98,-H*.28],[5.37,-H*.97])})
  interval(breaker,-1,5.45,.11)
  const rip=swell('rip',7,foam,mint,.097)
  rip.add({y:curve([0,504],[.59,617],[1.69,708],[2.23,463],[2.88,741],[3.45,660],[4,668],[4.64,213],[4.88,-49],[5.18,-H*.24],[5.58,-H*.97])})
  interval(rip,-1,5.54,.15)
  const moon = w.shape({id:'moon',order:-90,w:375,h:375,radius:188,fill:mint,fill2:salt,gradMix:1,gradAngle:-90})
  moon.add({scale:curve([0,-.22],[.4,-.69],[1.69,-.72],[4.87,-.42],[5.81,0]),x:light,y:curve([0,24],[.87,196],[1.66,201],[2.79,528],[4.48,445],[5.03,123],[5.76,264],[6.44,365])})
  interval(moon,-1,6.47)
  const clockface=w.group({id:'hour',order:-2})
  interval(clockface,-1,2.15,.2)
  const clock=fit(w.text('11:47',{id:'clock',font:'wide',wdth:79,wght:810,tracking:-.003,parent:clockface,size:470,color:salt}),W*.629)
  const meridian=w.text('pm',{id:'pm',font:'italic',size:146*D,parent:clockface,color:salt,wght:410,opsz:72,tracking:-.04})
  clock.set({x:-W*.09},0)
  meridian.set({x:W*.326,y:53*D},0)
  clockface.add({scale:curve([0,1.15],[.29,-.02],[.57,0],[1.32,.05],[1.64,.12],[2.04,.7]),y:curve([0,-117],[.49,-103],[1.43,-96],[1.75,-214],[2.15,-930]),rz:curve([0,-8],[.32,1],[1.64,-2],[2.07,-13])})
  clock.glyphs.stagger(e=>.14*e.u,{y:curve([-.1,230],[.24,0,0],[1.47,0,0],[1.87,-608]),rx:curve([-.12,-54],[.3,0,0],[1.4,0,0],[1.94,88]),sy:curve([-.07,-.4],[.28,0,0])})
  meridian.add({x:curve([0,438],[.49,0,0]),opacity:curve([0,-1],[.35,0,0])})
  clockface.add({scale:.047},envelope(.79,.917,1.19))
  w.cue(.09,'swish-medium',{gain:-8}).cue(.87,'time-stopwatch',{gain:-13}).cue(1.59,'props-splash',{gain:-9})

  const splash=w.group({id:'splash',order:3})
  interval(splash,1.41,4.98,.22)
  const can=fit(w.text('Can I',{parent:splash,id:'can',font:'italic',size:260,opsz:58,wght:435,tracking:-.053,color:salt,y:-338*D}),W*w.pick(.235,.396,.344))
  can.glyphs.stagger(.043,{x:curve([1.47,W*.77],[1.92,0,0]),rz:curve([1.47,29],[2.06,0,0]),y:curve([1.71,143],[2,0,0],[3.85,0,0],[4.34,-840])})
  const surf=fit(w.text('surf',{parent:splash,id:'surf',font:'wave',size:460,tracking:-.007,color:foam}),W*.69)
  const work=fit(w.text('before work?',{id:'work',parent:splash,font:'wide',wdth:117,wght:780,size:132,color:salt,tracking:-.047,y:255*D}),W*w.pick(.586,.815,.77))
  surf.glyphs.stagger(e=>e.u*.24,{y:curve([1.86,690],[2.32,-53],[2.61,-22],[3.18,-88],[3.77,-49],[4.18,-106],[4.59,-830]),rz:curve([1.87,-39],[2.29,9],[2.54,-6],[3.39,2],[4.11,-8],[4.59,42]),sy:curve([1.92,-.72],[2.3,.2],[2.58,0,0],[4.2,0,0],[4.58,.62])})
  work.glyphs.stagger(e=>.15*e.u+.068*e.word,{x:curve([2.59,-W],[2.98,0,0]),y:curve([2.67,130],[2.98,0,0],[4.14,0,0],[4.71,-682]),rx:curve([2.61,76],[2.98,0,0])})
  splash.add({scale:curve([1.51,-.24],[2.1,.16],[2.59,.18],[3.08,-.035],[3.99,.009],[4.54,.135]),rz:curve([1.7,8],[2.34,-6],[3.03,-2],[3.92,-4],[4.58,-17]),y:curve([1.48,358],[1.96,219],[2.56,106],[3.02,-8],[3.91,-14],[4.58,-133])})
  w.cue(2.24,'impact-medium-soft',{gain:-6}).cue(2.78,'swipe-medium-firm',{gain:-6}).cue(4.32,'whoosh-medium-medium',{gain:-8})
  const closed=fit(w.text('Shop closed.',{id:'closed',font:'tall',wght:840,size:350,color:night,tracking:-.007,order:10}),W*.77)
  interval(closed,4.62,6.03,.12)
  closed.glyphs.stagger(e=>.19*e.u,{rx:curve([4.58,-90],[4.95,0,0],[5.43,0,0],[5.78,90]),opacity:curve([4.58,-1],[4.87,0,0],[5.43,0,0],[5.73,-1]),y:curve([4.53,413],[4.95,-23],[5.37,-44],[5.81,-303])})
  closed.add({rz:curve([4.54,7],[4.92,-2],[5.69,1])})
  closed.to({color:salt},{at:5.43,time:.16})
  const awake=fit(w.text('Site awake.',{id:'awake',font:'wide',size:182,wght:735,wdth:108,tracking:-.045,color:mint,order:6}),W*.742)
  interval(awake,5.42,7.61,.18)
  awake.glyphs.stagger(e=>.256*Math.abs(e.u-.5)*2,{y:curve([5.43,516],[5.95,-41],[6.26,-5],[6.86,-8],[7.26,843]),sy:curve([5.64,-.46],[5.99,.16],[6.24,0,0],[6.76,0,0],[7.26,.65]),opacity:curve([5.54,-1],[5.81,0,0])})
  awake.add({tracking:curve([5.58,.091],[6.23,0],[6.71,-.004],[7.3,.13])})
  w.cue(5.44,'click-rocker-firm',{gain:-6}).cue(5.69,'reverse-whoosh-short-soft',{gain:-8})
  const wing=w.shape({id:'wing',image:'assets/flying-wren.webp',w:532,h:495,order:7})
  interval(wing,5.81,9.63,.18)
  wing.add({x:curve([5.85,-W*.64],[6.49,-W*.27],[6.98,21],[7.44,0],[8.62,0],[9.1,W*.207],[9.49,W*.84]),y:curve([5.8,503],[6.42,214],[6.84,-29],[7.39,-257*D],[8.6,-229*D],[9.09,-379],[9.49,-842]),scale:curve([5.91,-.86],[6.49,-.63],[6.97,.22],[7.44,-.54],[8.57,-.57],[9.26,.43]),rz:curve([5.88,37],[6.59,13],[7.19,-8],[7.6,0,0],[8.5,0,0],[9.46,41])})
  const brand=fit(w.text('wrendesk',{id:'brand',font:'heavy',size:229,tracking:-.025,color:salt,y:0}),W*w.pick(.567,.85,.756))
  interval(brand,6.93,9.49,.19)
  brand.glyphs.stagger(e=>.229*e.u,{y:curve([6.86,552],[7.26,-18],[7.51,0,0],[8.64,0,0],[9.1,-775]),rx:curve([6.98,-61],[7.44,0,0],[8.66,0,0],[9.18,60])})
  const helper=fit(w.text('An AI helper for your site.',{id:'helper',font:'italic',size:92,wght:490,opsz:52,tracking:-.026,color:mint,y:205*D}),W*w.pick(.5,.81,.72))
  interval(helper,7.26,9.49,.16)
  helper.glyphs.stagger(e=>.044*e.word,{x:curve([7.22,-741],[7.67,0,0],[8.65,0,0],[9.19,734]),y:curve([7.13,89],[7.64,0,0],[8.79,0,0],[9.21,-808])})
  w.cue(6.67,'foley-fabric-slide',{gain:-5}).cue(7.29,'shimmer-short-soft',{gain:-10}).cue(8.68,'zip-out-soft',{gain:-5})

  function button(parent:Actor,id:string,words:string,x:number,y:number,width:number){
    const b=w.shape({parent,id,w:width,h:48,radius:24,x,y,fill:green,shader:bead,elev:1.6,shade:'#16503449',stroke:'#ffffff31',strokeWidth:1})
    ui(b,words,0,0,15,'bold',white,'center')
    return b
  }
  function action(parent:Actor,id:string,back:string,words:string,x:number,y:number,width:number){
    const prev = back.length>7?128:83
    const dock=w.shape({parent,x,y,w:width+prev+24,h:64,radius:32,fill:'#ffffffe9',elev:6,shade:'#08241d52',stroke:'#ffffffd9',strokeWidth:1})
    const cancel=w.shape({parent:dock,x:-width/2-4,w:prev,h:48,radius:24,elev:2,shade:'#08241d24'})
    ui(cancel,back,0,0,15,'bold',ink,'center')
    return button(dock,id,words,prev/2+4,0,width)
  }
  function tick(parent:Actor,color=white){
    return line(parent,[[-4.08,.58],[-1.75,2.92],[4.08,-2.92]],color,1.75)
  }
  function burst(target:Actor,at:number,dye:string,direction:number){
    const inkFlow=w.group({melt:62,order:4})
    interval(inkFlow,at,at+.94,.11)
    const [x,y]=target.place(at)
    const center=W*.35*direction
    for (let i=0;i<7;i++) {
      const lag=i*.034
      const radius=84+hash('suds',i)*149
      const bead=w.shape({parent:inkFlow,w:radius,h:radius,radius:radius/2,fill:dye})
      bead.add({x:curve([at,x],[at+.23+lag,x+direction*(260+340*hash(i))],[at+.52+lag,center-(i-3)*268*direction],[at+.96+lag,-W*direction]),
        y:curve([at,y],[at+.25+lag,y-(i-3)*134],[at+.62+lag,105+(i-3)*146],[at+1+lag,H*.74]),
        sx:curve([at,-.82],[at+.21+lag,1.5],[at+.36+lag,1.97],[at+.85,-.36]),
        sy:curve([at,-.94],[at+.31+lag,.74],[at+.66+lag,-.13],[at+1,-.76]),
        rz:curve([at,16*direction],[at+.37+lag,-18*direction],[at+.91,36*direction])})
    }
  }
  const shallows=w.shape({order:-67,w:W*1.45,h:H*1.55,uniforms:{drift:0},shader:`
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float h=p.x+p.y*.53+drift;
  float tilt=p.y-.27*p.x;
  vec2 q=vec2(h,tilt)*.0017;
  float noise=noise2(q+vec2(0.,t*.3))-.5;
  float r=length(q*vec2(.8,1.15))+noise*.21;
  float k=sin(r*7.-t*1.68);
  float shade=smoothstep(.23,.91,k);
  float ring=1.-smoothstep(.0,.052,abs(k-.55));
  float edge=1.-smoothstep(.0,.04,abs(k));
  return vec4(vec3(.94,1.,.78),.089*shade+.167*ring+.1*edge);
}`})
  shallows.add({drift:curve([9,-1250],[10.46,-790],[11.59,0],[13,468],[15.27,1390],[17.03,300],[20.51,-232],[22.4,-1380],[24,-633],[26.86,-290],[29.24,900],[31.55,547],[33,-210],[34.57,-690],[36.8,-230],[39.3,1366])})
  interval(shallows,8.71,39.72,.6)
  shallows.add({opacity:-1},envelope(28.3,29.16,31.21))

  const address=w.group({id:'address',order:8})
  interval(address,8.68,12.07,.19)
  const site=card(address,0,0,392,148,'site')
  ui(site,'Website address',-178,-45,13,'semi',muted)
  const input = w.shape({parent:site,w:356,h:56,radius:16,fill:sand,stroke:green,strokeWidth:.5})
  const protocol=ui(input,'https://',-162,0,18,'bold','#a3a89f')
  const domain=ui(input,host,-158+protocol.size(0)[0],0,18,'bold',ink,'left','domain')
  type(domain,9.42,10.32,11.26)
  ui(site,'It takes a minute or two for a small site.',-178,46,13,'semi',muted)
  const read=action(address,'read','Do it later','Read my site',0,127,141)
  read.set({opacity:.4},0).glide({opacity:1},{at:9.47,by:9.58})
  read.parent!.add({y:curve([9.07,179],[9.69,0,0],[11.39,0,0],[12.08,-86]),x:curve([9.17,-56],[10.45,-54],[11,0,0])})
  track(address,curve([8.72,1.7],[9.29,4.67*U],[9.79,5.31*U],[10.47,5.43*U],[10.84,4.17*U],[11.14,5.38*U],[11.44,5.64*U],[11.75,4.6*U],[12.07,2.1]),curve([8.68,194],[9.49,-49],[10.48,-59],[10.96,0],[11.37,10],[11.93,182]),curve([8.68,-538],[9.24,4],[9.63,11],[10.36,0],[10.96,88],[11.33,120],[11.52,133],[11.98,409]))
  address.add({rx:curve([8.71,-26],[9.64,-3],[10.52,0],[10.93,-5],[11.32,0],[12.04,35]),ry:curve([8.74,31],[9.56,-6],[10.53,0],[11.27,5],[12.04,24]),rz:curve([8.7,18],[9.66,-2],[10.55,-1],[11.4,1],[11.95,14])})
  tap(address,read,11.35,201,209,[15,6])
  burst(read,11.41,green,1)
  w.cue(9.1,'foley-card-slide',{gain:-6}).cue(9.45,'keyboard-typing-quick-short',{gain:-6}).cue(10.55,'swipe-fast-soft',{gain:-6}).cue(11.47,'transform-morph',{gain:-8})

  const reading=w.group({id:'reading',order:10})
  interval(reading,11.42,15.72,.16)
  const found=card(reading,0,0,380,111,'found',ink)
  const total=ui(found,'1',-170,-12,44,'heavy',white,'left','total')
  total.set({tracking:-.03},0)
  const count=ui(found,'page found',-170,27,14,'semi','#b3bcb5')
  const seconds=ui(found,'11.2s',170,0,14,'bold','#b3bcb5','right')
  for (let i=2;i<=6;i++){
    const at=11.53+i*.105
    total.say(at,String(i)).add({sy:.12},envelope(at-.05,at,at+.046))
    seconds.say(at,(11.2+6.48*(i-1)).toFixed(1)+'s')
    if(i===2) count.say(at,'pages found')
  }
  const pick=ui(reading,'Pick what it learns',0,-99,30,'heavy',salt,'center')
  pick.set({tracking:-.017},0).add({x:curve([11.97,-433],[12.4,0,0])})
  const pages = card(reading,0,250,380,365,'pages')
  const namesOfPages=['Home','Lessons','Hire','Hours','Team','Archive']
  const marks=namesOfPages.map((name,i)=>{
    const y=(i-2.5)*61
    const row=w.group({parent:pages,y,id:'page'+name})
    if(i>0) w.shape({parent:pages,w:380,h:1,y:y-30.5,fill:'#e6e2d6'})
    const disc=w.shape({parent:row,x:-162,w:24,h:24,radius:12,fill:green})
    const on=tick(disc)
    ui(row,name,-136,-10,15,'semi',ink,'left',name.toLowerCase())
    ui(row,host+'/'+(i===0?'':name.toLowerCase()),-136,11,13,'book',muted)
    ui(row,[321,442,195,87,410,307][i]+' words',174,0,13,'book',muted,'right')
    const start=11.92+i*.069
    row.add({y:curve([start,40],[start+.39,0,0]),opacity:curve([start,-1],[start+.32,0,0])})
    disc.add({scale:curve([start,-.96],[start+.24,.14],[start+.36,0,0])})
    return {disc,on}
  })
  const archive=marks[5]
  archive.disc.to({fill:sand},{at:13.64,time:.15})
  archive.on.glide({opacity:0,scale:.22},{at:13.63,by:13.78})
  const learn=action(reading,'learn','Change site','Learn 6 pages',0,486,149)
  const learnText=learn.children[0] as Text
  learnText.say(13.68,'Learn 5 pages')
  track(reading,curve([11.39,3.8],[11.83,5.06*U],[12.15,3.84*U],[12.57,3.77*U],[12.87,3.14*U],[13.38,5.86*U],[13.81,5.94*U],[14.13,4.84*U],[14.69,4.94*U],[15.13,3.66*U],[15.62,1.86]),curve([11.41,-67],[11.85,-68],[12.13,-2],[12.93,0],[13.37,-54],[13.8,-58],[14.14,1],[14.65,4],[15.19,167],[15.63,461]),curve([11.42,-301],[11.9,-9],[12.17,-25],[12.59,-23],[13.06,267],[13.38,393],[13.79,397],[14.14,439],[14.67,445],[15.69,722]))
  reading.add({rx:curve([11.45,-22],[12.28,-2],[12.96,13],[13.57,-2],[14.5,0],[15.57,21]),ry:curve([11.46,-9],[12.47,0],[13.57,4],[14.38,-2],[15.51,-27]),rz:curve([11.42,-8],[12.47,1],[13.62,-1],[14.51,0],[15.58,-16])})
  const p=pointer(w,{id:'choose',kind:'arrow',size:27,parent:reading,elev:3,order:22,x:33,y:327,fill:night})
  interval(p,13,14.98,.16)
  p.reach(archive.disc,{at:13.06,by:13.54,until:13.73,offset:[2,3],arc:{y:-27}})
    .reach(learn,{at:13.73,by:14.44,until:14.64,offset:[31,4],arc:{y:19},bias:.74})
    .glide({x:151,y:582,rz:-21},{at:14.65,by:15.03})
  p.add({pressure:envelope(13.56,13.64,13.74)}).add({pressure:envelope(14.46,14.54,14.64)})
  archive.disc.add({scale:-.14},envelope(13.56,13.64,13.79))
  learn.add({scale:-.054},envelope(14.46,14.54,14.7))
  learnText.glide({opacity:0},{at:14.62,by:14.68})
  const starting=ui(learn,'Starting',0,0,15,'bold',white,'center')
  interval(starting,14.65,15.9)
  w.cue(11.81,'data-countup-short',{gain:-13}).cue(12.68,'swipe-medium-firm',{gain:-8}).cue(13.64,'click-toggle-off-firm',{gain:-5}).cue(14.54,'click-button-firm',{gain:-4}).cue(14.76,'whoosh-fast-medium',{gain:-10})

  const missing=w.group({id:'missing',order:8,rz:-5})
  interval(missing,14.79,17.36,.24)
  const miss=fit(w.text('Missing',{parent:missing,font:'wide',size:244,wght:810,wdth:132,color:salt,y:-143*D,tracking:-.052}),W*.795)
  const detail=fit(w.text('a detail?',{parent:missing,font:'italic',wght:535,size:269,opsz:72,tracking:-.058,color:mint,y:117*D}),W*.574)
  miss.glyphs.stagger(e=>.21*e.u,{x:curve([14.88,W],[15.48,0,0],[16.33,0,0],[16.91,-W]),rz:curve([14.9,48],[15.44,0,0])})
  detail.glyphs.stagger(e=>.17*(1-e.u),{y:curve([15.22,708],[15.81,0,0],[16.27,0,0],[16.76,-662]),ry:curve([15.31,62],[15.82,0,0],[16.27,0,0],[16.81,-77])})
  missing.add({scale:curve([15.18,-.22],[15.71,.07],[16.38,0],[17.1,.33]),rz:curve([15.09,-13],[15.73,1],[16.37,5],[16.86,11])})
  w.cue(15.41,'pop-large-out',{gain:-11}).cue(16.62,'foley-paper-slide',{gain:-6})

  const writing=w.group({id:'writing',order:11})
  interval(writing,16.29,22.09,.26)
  const tabs=w.shape({parent:writing,id:'tabs',y:0,w:263,h:48,fill:sand,radius:24,elev:4,shade:'#0c322545'})
  const selection=w.shape({parent:tabs,x:-64.5,w:126,h:40,radius:20,fill:green})
  const uploadLabel=ui(tabs,'Upload a file',-64.5,0,14,'bold',white,'center')
  const noteLabel=ui(tabs,'Write a note',64.5,0,14,'bold',muted,'center')
  selection.glide({x:64.5,sx:1},{at:17.72,by:18.05,bias:.64,arc:{sx:.35}})
  uploadLabel.to({color:muted},{at:17.73,time:.12})
  noteLabel.to({color:white},{at:17.81,time:.12})
  const upload=card(writing,0,157,426,240,'upload')
  const arrowDisc=w.shape({parent:upload,w:64,h:64,radius:32,y:-41,fill:sand})
  const up=w.group({parent:arrowDisc,scale:26/24})
  line(up,[[0,4],[0,-8]],ink,2)
  line(up,[[-3.5,-4.5],[0,-8],[3.5,-4.5]],ink,2)
  line(up,[[-6,8],[6,8]],ink,2)
  ui(upload,'Drop files here, or browse',0,21,18,'bold',ink,'center')
  ui(upload,'PDF, Word, .md, or .txt, up to 10 MB each',0,52,15,'book',muted,'center')
  upload.glide({x:-651,rz:-16,ry:44},{at:17.76,by:18.29,bias:.85})
  interval(upload,16.53,18.4,.2)
  const paper=card(writing,0,223,426,372,'paper')
  paper.glide({x:0,ry:0,rz:0},{at:17.73,by:18.38,bias:.62}).set({elev:9},0)
  paper.set({x:524,ry:-34,rz:13},0)
  interval(paper,17.72,22.21,.14)
  function field(parent:Actor,label:string,x:number,y:number,width:number,height:number){
    ui(parent,label,x-width/2,y-height/2-17,13,'semi',muted)
    return w.shape({parent,x,y,w:width,h:height,radius:16,fill:sand,stroke:green,strokeWidth:0})
  }
  const title=field(paper,'Title',0,-118,390,44)
  const lessonTitle=ui(title,'First lesson',-179,0,15)
  type(lessonTitle,18.17,18.74,18.86)
  title.glide({strokeWidth:.5},{at:18.07,by:18.24}).glide({strokeWidth:0},{at:18.83,by:18.96})
  const textarea=field(paper,'Note',0,6,390,122)
  textarea.glide({strokeWidth:.5},{at:18.86,by:19.01})
  const lesson=ui(textarea,note,-179,-37,15,'book',ink,'left','lesson')
  type(lesson,18.89,19.91,21.38)
  ui(paper,'Your helper sees every note on every reply, so keep it to',-195,86,13,'semi',muted)
  ui(paper,'facts it must get right.',-195,105,13,'semi',muted)
  const add=button(paper,'add','Add note',131,145,106)
  add.set({h:40,radius:20,opacity:.4,x:142},0)
  add.children[0].set({scale:14/15},0)
  add.glide({opacity:1},{at:19.08,by:19.25})
  track(writing,curve([16.47,1.6],[16.94,3.64*U],[17.23,5.06*U],[17.69,5.22*U],[18.26,4.28*U],[18.75,4.52*U],[19.28,4.55*U],[20.57,4.73*U],[20.78,3.91*U],[21.13,7.14*U],[21.46,7.26*U],[21.73,5.72*U],[22.14,3.55]),curve([16.44,-94],[17.07,0],[17.69,11],[18.3,-28],[18.72,-53],[19.23,-12],[20.58,-11],[20.88,66],[21.15,135],[21.49,141],[22.1,238]),curve([16.34,-359],[16.94,81],[17.24,29],[17.68,21],[18.06,32],[18.62,76],[19.26,168],[20.63,175],[20.93,330],[21.16,368],[21.49,371],[21.64,397],[22.14,668]))
  writing.add({rx:curve([16.5,-42],[17.18,-7],[17.71,0],[18.21,8],[19.02,-2],[20.33,-1],[21.33,2],[22,29]),ry:curve([16.44,-24],[17.08,4],[17.65,2],[18.34,-8],[19.01,-4],[20.28,0],[21.58,5],[22.04,7]),rz:curve([16.34,-18],[17.16,0],[18.08,1],[19.51,-1],[21.34,1],[22.09,14])})
  tap(tabs,noteLabel,17.72,165,97,[9,4])
  tap(paper,add,21.36,245,190,[17,5])
  burst(add,21.44,mint,-1)
  w.cue(17.83,'swish-medium',{gain:-7}).cue(18.2,'keyboard-typing-quick-short',{gain:-9}).cue(18.91,'keyboard-typing-quick-medium',{gain:-8}).cue(21.49,'notification-success-pluck',{gain:-7})

  const six=w.group({id:'six',order:12})
  interval(six,21.47,24,.18)
  const sixType=fit(w.text('6 am',{id:'lessonTime',parent:six,font:'wave',size:516,tracking:-.042,color:night}),W*.72)
  sixType.glyphs.stagger(e=>.27*e.u,{y:curve([21.46,716],[21.92,-91],[22.3,-47],[23.16,-81],[23.83,-1098]),rz:curve([21.44,57],[22.07,-8],[22.44,0],[23.3,-3],[23.69,38]),sy:curve([21.64,.47],[22.11,-.08],[22.34,0,0])})
  six.add({scale:curve([21.47,-.31],[22.05,.09],[22.86,-.06],[23.34,.02],[23.91,1.23]),rz:curve([21.6,-16],[22.34,-4],[23.19,-1],[23.9,21])})
  sixType.cells[0].set({x:-22},0)
  const early=swell('morning',13,foam,mint,-.087)
  early.add({y:curve([21.5,H*.8],[21.92,391],[22.48,325],[23.16,409],[23.51,122],[23.95,-H*.45],[24.32,-H*1.1])})
  interval(early,21.49,24.26,.22)
  w.cue(21.81,'impact-deep-soft',{gain:-7}).cue(22.77,'reverse-whoosh-medium-soft',{gain:-11})

  const profile=w.group({id:'profile',order:15})
  interval(profile,23.3,29.39,.22)
  const identity=card(profile,0,0,412,276,'identity')
  const helperName=field(identity,"Helper's name",0,-71,376,44)
  const reef=ui(helperName,'Reef',-172,0,15,'book',ink,'left','name')
  type(reef,24.09,24.57,24.82)
  helperName.set({strokeWidth:.5},0).glide({strokeWidth:0},{at:24.79,by:24.91})
  const lineOne=field(identity,'Opening line',0,32,376,73)
  const opening=ui(lineOne,greeting,-172,-12,15,'book',ink,'left','opening')
  type(opening,24.99,25.71,26.52)
  lineOne.glide({strokeWidth:.5},{at:24.91,by:25.03})
  ui(identity,'The first thing people see when they open the chat.',-188,87,13,'semi',muted)
  const tonesCard=card(profile,0,286,412,273,'tone')
  interval(tonesCard,26.1,29.46,.25)
  ui(tonesCard,'How it sounds',-188,-106,16,'bold')
  const samples=['"Hey there! So glad you stopped by."','"Yes, open until 6pm today."','"Oat milk? Oh, we\'ve got oat milk."']
  const selected=mixColor(white,green,.113)
  const grey='#f1f2f2'
  const choices=['Warm','Clear','Playful'].map((name,i)=>{
    const row=w.shape({parent:tonesCard,w:376,h:66,radius:18,y:-62+i*74,fill:i===0?selected:grey})
    const label=ui(row,name,-172,-10,15,'bold')
    ui(row,samples[i],-172,12,13,'book','#616967')
    const dot=w.shape({parent:row,x:160,w:24,h:24,radius:12,fill:i===0?green:'#d9dddd'})
    const check=tick(dot)
    if(i>0) check.set({opacity:0},0)
    const stagger=26.39+i*.071
    row.add({x:curve([stagger,-364],[stagger+.56,0,0])})
    return {row,dot,check,label}
  })
  const chosen=choices[2]
  choices[0].row.to({fill:grey},{at:28.19,time:.13})
  choices[0].dot.to({fill:'#d9dddd'},{at:28.19,time:.13})
  choices[0].check.glide({opacity:0},{at:28.16,by:28.29})
  chosen.row.to({fill:selected},{at:28.17,time:.12})
  chosen.dot.to({fill:green},{at:28.17,time:.12})
  chosen.check.glide({opacity:1,trimTo:1},{at:28.18,by:28.41}).set({trimTo:0},0)
  tap(tonesCard,chosen.dot,28.18,82,162,[2,3])
  track(profile,curve([23.39,1],[23.92,4.46*U],[24.17,6.21*U],[24.76,6.38*U],[25.24,5.2*U],[26.23,5.07*U],[26.49,4.29*U],[26.95,3.56*U],[27.46,3.44*U],[27.9,4.07*U],[28.49,4.2*U],[29.19,1.83*U]),
    curve([23.31,-359],[23.89,-58],[24.17,-109],[24.79,-108],[25.24,-58],[26.22,-44],[26.71,0],[27.45,-4],[28.23,5],[28.51,12],[29.34,-483]),
    curve([23.45,-467],[23.91,-60],[24.17,-77],[24.74,-73],[25.24,9],[26.23,12],[26.52,72],[26.97,259],[27.53,268],[27.95,337],[28.47,341],[28.63,381],[29.26,774]))
  profile.add({ry:curve([23.42,30],[24.09,-3],[24.71,0],[25.61,5],[26.28,0],[27.29,-4],[28.14,1],[29.31,-29]),rz:curve([23.45,15],[24.09,-3],[24.91,0],[26.46,1],[27.34,-1],[28.28,0],[29.24,-27])})
  w.cue(23.62,'swipe-medium-firm',{gain:-7}).cue(24.14,'keyboard-letter-soft',{gain:-5}).cue(24.48,'keyboard-letter-medium',{gain:-7}).cue(25.04,'keyboard-typing-quick-short',{gain:-7}).cue(26.54,'foley-card-slide',{gain:-7})

  const hit=w.drop(28.8,29.4)
  const playType=w.group({id:'playType',order:20})
  interval(playType,28.46,31.31,.16)
  const traveling=fit(w.text('Playful',{id:'playful',parent:playType,font:'wave',tracking:-.028,color:salt,size:326}),W*.81)
  const bridge=w.transfer(chosen.label,traveling,{w:chosen.label.size(0)[0],h:chosen.label.size(0)[1],at:hit-.58,by:hit-.01,bias:.83,arc:[-21,-43,65]})
  bridge.set({order:21},0)
  interval(bridge,28.5,29.03,.09)
  const copy=ui(bridge,'Playful',0,0,15,'bold',ink,'center')
  copy.to({color:mint},{at:28.58,time:.11})
  chosen.label.glide({opacity:0},{at:28.52,by:28.65})
  traveling.glyphs.stagger(e=>.127*e.u,{y:curve([hit-.38,254],[hit,-8],[hit+.48,0],[hit+1.17,-28],[hit+1.79,-712]),
    opacity:curve([hit-.31,-1],[hit-.032,0,0]),rz:curve([hit-.47,-47],[hit,9],[hit+.36,-3],[hit+1.12,0],[hit+1.75,-55]),rx:curve([hit-.32,-67],[hit,0,0])})
  for(let i=0;i<3;i++){
    const echo=fit(w.text('Playful',{parent:playType,order:-1-i,font:'wave',size:326,tracking:-.028,color:[mint,tint,teal][i],outline:i===0?0:.009}),W*.81)
    const lag=.082*(i+1)
    echo.glyphs.stagger(e=>.127*e.u+lag,{y:curve([hit-.36,318],[hit,34+i*28],[hit+.63,0],[hit+1.15,-20],[hit+1.8,-730]),
      rz:curve([hit-.43,-48],[hit,9],[hit+.34,-3],[hit+1.12,0],[hit+1.79,-55]),opacity:curve([hit-.3,-1],[hit,0,0],[hit+.49,0,0],[hit+.87,-1])})
  }
  playType.add({rz:curve([28.65,6],[29.21,-9],[30.01,-3],[30.57,7],[31,17]),y:curve([28.49,43],[29.16,-103],[29.99,-83],[30.62,-121],[31.25,-781]),scale:curve([28.58,-.45],[29.16,.04],[29.84,-.04],[30.67,.11])})
  const spray=swell('spray',21,mint,teal,-.12)
  interval(spray,28.68,31.56,.26)
  spray.add({y:curve([28.76,H*.77],[29.27,383],[29.92,573],[30.58,414],[30.98,-H*.17],[31.39,-H*.85])})
  w.cue(28.42,'reverse-whoosh-medium-strong',{gain:-10}).cue(hit,'impact-deep-firm',{gain:-7}).cue(30.34,'props-splash',{gain:-9})

  const embed=w.group({id:'embed',order:22})
  interval(embed,30.41,33.06,.18)
  const code=card(embed,0,0,632,159,'code')
  ui(code,'Your code',-298,-50,16,'bold')
  const email=w.shape({parent:code,x:155,y:-45,w:96,h:32,radius:16,elev:3,shade:'#0d30262e'})
  ui(email,'Email it',-13,0,13,'bold')
  w.shape({parent:email,w:12.5,h:9,x:-26,fill:'#ffffff00',stroke:ink,strokeWidth:1.3,radius:1.5})
  line(email,[[-29,-1.9],[-26,.3],[-23,-1.9]],ink,1.3)
  const copyBtn=w.shape({parent:code,id:'copy',x:254.5,y:-45,w:87,h:32,radius:16,elev:3,shade:'#0d30262e'})
  const pasteLabel=ui(copyBtn,'Copy',9,0,13,'bold',ink,'center')
  const papers=w.group({parent:copyBtn,x:-19,scale:.625})
  w.shape({parent:papers,w:11,h:11,x:2.5,y:2.5,stroke:ink,strokeWidth:2.2,fill:'#ffffff00',radius:1})
  line(papers,[[3,-3],[3,-8],[-8,-8],[-8,3],[-3,3]],ink,2.2)
  const done=tick(copyBtn,green)
  done.set({x:-24,trimTo:0},0).glide({trimTo:1},{at:31.92,by:32.07})
  papers.glide({opacity:0,ry:88},{at:31.82,by:31.94})
  pasteLabel.say(31.91,'Copied')
  const pre=w.shape({parent:code,y:21,w:596,h:75,radius:18,fill:sand})
  const tag=swatch(280,.16,.62)
  const attr=swatch(65,.14,.62)
  const script=w.text('<script async src="https://widget.wrendesk.com/wrendesk.js"',{parent:pre,x:-282,y:-10.5,align:'left',font:'mono',size:13,color:green})
  const dataset=w.text('        data-helper="00000000-0000-4000-8000-000000000006"></script>',{parent:pre,x:-282,y:10.5,align:'left',font:'mono',size:13,color:green})
  script.cells.forEach((c,i)=>c.set({color:i<7?tag:i<14?ink:i<17?attr:i===17?muted:green},0))
  dataset.cells.forEach((c,i)=>c.set({color:i<19?attr:i===19?muted:i<58?green:i===58||i===67?muted:tag},0))
  track(embed,curve([30.43,1.1],[30.97,2.86*U],[31.33,2.88*U],[31.64,7.02*U],[32.13,7.17*U],[32.37,4.39*U],[32.82,2.65*U],[33.11,1.47]),curve([30.41,429],[30.98,-8],[31.33,1],[31.65,200],[32.12,209],[32.56,40],[33.18,-160]),curve([30.45,-487],[31,0,0],[31.34,0,0],[31.65,-41],[32.13,-43],[32.4,38],[33,451]))
  embed.add({rz:curve([30.43,17],[31.23,1],[31.86,0],[32.76,-11]),ry:curve([30.49,18],[31.47,-6],[31.88,0],[32.27,-4],[32.95,-28])})
  tap(code,copyBtn,31.82,355,25,[19,3],23)
  const install=w.group({id:'install',order:23})
  interval(install,32.04,34.22,.2)
  const before=w.text('Paste before',{parent:install,font:'italic',opsz:62,wght:500,size:93*D,color:salt,y:-167*D})
  const body=fit(w.text('</body>',{parent:install,id:'body',font:'mono',size:218,wght:790,color:mint,tracking:-.075}),W*.71)
  before.glyphs.stagger(e=>.152*e.u,{x:curve([32.14,-W],[32.64,0,0],[33.46,0,0],[34.02,W])})
  body.glyphs.stagger(e=>.16*e.u,{y:curve([32.16,862],[32.7,23],[33.42,25],[33.86,-857]),ry:curve([32.24,-84],[32.74,0,0],[33.49,0,0],[33.9,79])})
  install.add({scale:curve([32.25,-.37],[32.84,.042],[33.47,-.035],[33.99,.19]),y:curve([32.34,514],[32.77,-2],[33.37,-32],[33.91,-505])})
  const publishHolder=w.group({id:'publishHolder',order:25})
  interval(publishHolder,33.36,35.17,.14)
  const publish=action(publishHolder,'publish','Back','Publish',0,0,107)
  track(publishHolder,curve([33.41,3],[33.91,7.15*U],[34.39,7.46*U],[34.64,7.42*U],[35.15,3.11*U]),curve([33.39,147],[33.91,0],[34.46,1],[35.19,-85]),curve([33.41,-240],[33.94,0,0],[34.41,3],[34.74,-9],[35.18,-460]))
  publishHolder.add({rz:curve([33.51,29],[34.07,-3],[34.54,0],[35.13,18])})
  tap(publishHolder,publish,34.54,161,79,[17,6],22)
  burst(publish,34.62,foam,-1)
  const posted=w.group({id:'posted',order:24})
  interval(posted,34.53,36.43,.19)
  const published=card(posted,0,0,424,93,'published',ink)
  const disc=w.shape({parent:published,x:-170,w:44,h:44,radius:22,fill:'#375148'})
  tick(disc).set({scale:1.57,trimTo:0},0).glide({trimTo:1},{at:34.97,by:35.21})
  ui(published,'Published',-132,-12,18,'bold',white)
  ui(published,'Add the code below to daybreak.surf to finish.',-132,13,15,'book','#b3bcb5').set({sx:.926},0)
  const live=ui(posted,'Reef is live',-208,-95,36,'heavy',ink,'left','live')
  live.set({tracking:-.014},0)
  track(posted,curve([34.57,2.1],[35,3.86*U],[35.72,3.98*U],[35.99,5.39*U],[36.37,11*U]),curve([34.61,-58],[35.1,0],[35.72,-1],[36.1,-152],[36.45,-210]),curve([34.61,297],[35.15,-32],[35.71,-28],[36.08,-4],[36.48,210]))
  posted.add({rz:curve([34.61,-21],[35.21,-2],[35.71,0],[36.4,-44])})
  w.cue(30.74,'foley-card-slide',{gain:-7}).cue(31.33,'zip-in-soft',{gain:-9}).cue(31.98,'notification-success-pluck',{gain:-10}).cue(32.51,'digital-blip-subtle',{gain:-9}).cue(33.67,'swish-soft',{gain:-8}).cue(34.86,'notification-success-bubble',{gain:-8}).cue(35.71,'move-spin',{gain:-11})

  const mix = w.group({id:'appearance',order:12})
  interval(mix,35.88,39.58,.19)
  const angle = curve([37.05,145,0],[37.4,198],[37.93,289],[38.16,313,0],[39.09,313,0],[39.27,388,0])
  const reach = curve([35.88,2.8],[36.45,5.52],[37.11,5.19],[37.81,4.95],[38.37,wide?2.89:2.64],[38.88,wide?4.78:3.48],[39.19,wide?4.93:3.52],[39.89,3.5])
  track(mix,reach,curve([35.88,4],[36.39,-12],[37,0],[37.94,4],[38.49,wide?156:262],[38.9,348],[39.22,356],[39.88,592]),curve([35.88,324],[36.43,-5],[37.32,-4],[37.82,-6],[38.5,2],[38.9,-26],[39.21,-27],[39.89,-87]))
  mix.add({ry:curve([35.9,44],[36.6,0],[37.82,-7],[38.34,2],[38.9,0],[39.96,-22]),rz:curve([35.9,17],[36.72,-3],[38.09,2],[38.82,0],[39.96,15])})
  const plate = card(mix,193,39,592,282,'picker')
  ui(mix,'Color',-98,-130,17,'bold')
  const wheel = w.shape({parent:plate,id:'wheel',x:-193,y:-39,w:168,h:168,radius:84,shader:`
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float a=atan(p.x,-p.y);
  float k=0.785398;
  float lo=floor(a/k)*k;
  vec2 rg=mix(vec2(cos(lo),sin(lo)),vec2(cos(lo+k),sin(lo+k)),fract(a/k));
  return vec4(unoklab(vec3(.66,rg*.14)),1.);
}`})
  w.shape({parent:wheel,w:116,h:116,radius:58})
  const centre = w.shape({parent:wheel,w:84,h:84,radius:42,fill:swatch(145,.13,.58),shader:bead})
  const pip = w.shape({parent:wheel,id:'pip',w:32,h:32,radius:16,elev:3,shade:'#00000047',stroke:white,strokeWidth:5,fill:swatch(145,.13,.58)})
  pip.add({x:t=>71*Math.sin(angle(t)*Math.PI/180),y:t=>-71*Math.cos(angle(t)*Math.PI/180)})
  const matching=[pip,centre]
  const drag=pointer(w,{id:'turn',parent:mix,order:5,kind:'arrow',size:28,elev:3,fill:night})
  drag.set({x:144,y:170},0).reach(pip,{at:36.5,by:36.97,until:38.22,offset:[1,1],arc:{x:-11}})
  drag.add({pressure:t=>ease(36.98,37.05)(t)-ease(38.19,38.29)(t)})
  const names = ['Sage','Indigo','Sunset','Ocean','Plum','Slate']
  const tones = [swatch(145,.1,.58),swatch(264,.16,.55),sunset,swatch(210,.13,.55),swatch(320,.12,.55),swatch(230,.04,.5)]
  const chips=names.map((name,i)=>{
    const x = 162.5 + 125 * (i%3)
    const y = i<3?-28:28
    const chip=w.shape({parent:plate,w:117,h:48,x:x-193,y:y-39,fill:sand,radius:18})
    ui(chip,name,-12.5,0,14,'bold')
    return w.shape({parent:chip,x:-34.5,w:24,h:24,radius:12,id:name.toLowerCase(),fill:tones[i],shader:bead})
  })
  for(let i=0;i<3;i++){
    const left = -84+i*189
    ui(mix,['Hue','Saturation','Brightness'][i],left,115,13,'semi',muted)
    const bar = w.shape({parent:mix,x:left+86.5,y:145,w:173,h:14,radius:7,uniforms:{kind:i,hue:0},shader:`
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  float a=radians(kind==0.?360.*uv.x:hue);
  float l=kind==2. ? .42+.3*uv.x : kind==0. ? .66 : .58;
  float chroma=kind==1. ? .02+.2*uv.x : .13;
  return vec4(unoklab(vec3(l,vec2(cos(a),sin(a))*chroma)),1.);
}`})
    bar.add({hue:angle})
    const knob=w.shape({parent:bar,w:28,h:28,radius:14,elev:3,shade:'#00000040',stroke:white,strokeWidth:5,fill:swatch(145,.13,.58)})
    knob.add({x:t=>145*((i===0?angle(t)%360/360:i===1 ? .55 : .533)-.5)})
    matching.push(knob)
    knob.to({x:[0,21.75,19.33][i]},{at:39.09,time:.12})
  }
  const inSync=w.all(...matching)
  for(let i=1;i<=66;i++){
    const when=37.05+i/60
    inSync.set({fill:swatch(angle(when),.13,.58)},when)
  }
  inSync.to({fill:sunset},{at:39.09,time:.16})
  drag.reach(chips[2],{at:38.23,by:38.95,until:39.21,offset:[0,4],arc:{y:44},bias:1.38}).glide({x:420,y:153},{at:39.22,by:39.71})
  drag.add({pressure:envelope(39.02,39.09,39.21)})
  interval(drag,36.47,39.44,.12)
  chips[2].parent!.to({fill:mixColor(white,green,.123)},{at:39.09,time:.12}).add({scale:-.025},envelope(39.01,39.09,39.21))
  w.cue(37.05,'click-mouse-medium',{gain:-5}).cue(37.12,'foley-glass-slide',{gain:-9}).cue(38.22,'click-mouse-soft',{gain:-7}).cue(39.09,'click-button-firm',{gain:-4})
  const sunAnchor = w.group({id:'sunAnchor',w:520,h:520})
  sunAnchor.add({x:light,y:t=>Math.min(horizon(t),196)+74})
  const flare = w.transfer(chips[2],sunAnchor,{id:'sun-path',w:24,h:24,at:39.21,by:40.05,arc:[-122,-180,140],bias:.8})
  flare.set({order:15},0).set({order:-90},39.61)
  interval(flare,39.19,46.8,.065)
  const sun=w.shape({parent:flare,id:'sun',w:24,h:24,radius:12,fill:sunset,fill2:coral,gradMix:1})
  sun.add({scale:curve([39.21,0,0],[39.43,3.57],[39.54,3.75],[39.77,.63],[39.99,-.12],[41.5,-.29],[42.45,-.46],[44.7,-.72],[46.8,-.99]),sx:envelope(39.14,39.42,39.81)})
  sun.to({fill:'#fff4ba',fill2:'#ff995d'},{at:39.37,time:.34})
  w.cue(39.27,'transform-inflate',{gain:-8})

  const shop = w.group({id:'shop',order:-85})
  interval(shop,39.64,42.42,.28)
  const daybreak = fit(w.text('Daybreak',{id:'daybreak',font:'wave',size:280,parent:shop,y:-124*D,tracking:-.054,color:salt}),W*.863)
  const studio = w.text('Surf School',{id:'school',font:'wide',wdth:130,wght:790,size:63*D,tracking:-.04,parent:shop,y:89*D,color:night})
  daybreak.glyphs.stagger(e=>e.u*.37,{y:curve([39.54,607],[40,-14],[40.22,0,0],[41.43,18],[41.98,-812]),rz:curve([39.52,-31],[40.08,0,0]),sy:curve([39.6,.54],[40.12,0,0])})
  interval(studio,40.035,42,.12)
  studio.add({y:curve([39.8,315],[40.49,0,0],[41.44,-8],[41.97,273],[42.11,621])})
  shop.add({y:curve([39.66,-17],[40.64,-137],[41.61,-149]),rz:curve([39.9,-6],[40.6,-2],[41.75,2]),scale:curve([39.5,-.25],[40.22,0],[41.65,.029])})
  const ask = w.group({id:'ask',order:9})
  interval(ask,40.59,44.02,.22)
  const launcher=w.shape({parent:ask,w:95,h:46,radius:23,fill:sunset,shader:bead,stroke:'#ffffff45',strokeWidth:1,elev:7,shade:'#0a141873'})
  const askText=ui(ask,'Ask',-14,0,16,'bold',white,'center')
  askText.set({tracking:-.015},0)
  const chat = w.group({parent:ask,x:21,scale:22/24})
  const rim:[number,number][] = []
  for(let i=0;i<=45;i++){
    const a=2.67+i*5.64/45
    rim.push([Math.cos(a)*8,Math.sin(a)*8])
  }
  line(chat,[...rim,[-8,8],rim[0]],white,2)
  line(chat,[[-3,-1],[1.5,-1]],white,2)
  line(chat,[[-3,2],[-.5,2]],white,2)
  const cross = w.group({parent:ask,scale:.2,rz:-90})
  line(cross,[[-5,-5],[5,5]],white,1.8)
  line(cross,[[5,-5],[-5,5]],white,1.8)
  interval(cross,42.8,44.14)
  cross.glide({rz:0,scale:1},{at:42.8,by:43.11,bias:.66})
  ask.add({x:curve([40.59,W*.6],[41.23,W*.36],[41.68,W*.336],[42.19,18],[42.73,-9],[43.19,W*.263],[43.88,W*.48]),y:curve([40.62,H*.5],[41.22,H*.203],[41.65,H*.195],[42.19,6],[42.73,-7],[43.31,H*.44],[44,H*.88]),scale:curve([40.65,-.77],[41.23,wide?1.88:1.47],[41.76,wide?2.11:1.73],[42.21,9*D],[42.73,10*D],[43.25,1.1],[43.9,.17])})
  launcher.glide({w:46},{at:42.8,by:43.11,bias:.56})
  chat.glide({x:0,scale:.2,rz:90,opacity:0},{at:42.8,by:43.07,bias:.58})
  askText.glide({opacity:0,x:0,blur:3},{at:42.75,by:42.96})
  tap(ask,launcher,42.72,70,65,[15,5],23)
  w.cue(41.78,'move-zoom-in',{gain:-10}).cue(42.81,'pop-medium-in',{gain:-7})

  const window = w.group({id:'window',order:10})
  interval(window,42.79,51.99,.19)
  const dist = curve([42.75,.22],[43.24,w.pick(1.41,2.29,1.48)],[43.54,w.pick(1.55,2.36,1.62)],[43.91,w.pick(4.34,2.78,2.73)],[44.63,w.pick(4.42,2.88,2.77)],[45.03,w.pick(3.59,2.39,2.23)],[45.41,w.pick(4.67,2.66,2.61)],[46.53,w.pick(4.98,2.82,2.78)],[47.02,8.41*D],[47.29,8.89*D],[47.69,w.pick(3.2,2.34,2.48)],[48.27,w.pick(4.13,2.83,2.78)],[48.87,w.pick(4.53,2.83,2.79)],[49.52,w.pick(4.68,2.81,2.77)],[51.03,w.pick(4.78,2.88,2.87)],[51.4,w.pick(6.55,3.91,3.82)],[51.99,11.65])
  const px = curve([42.75,-195],[43.36,0,0],[43.98,-17],[44.65,-12],[45.11,0],[45.46,-6],[46.57,-1],[47.1,147],[47.32,146],[47.71,22],[48.33,0],[48.95,0],[49.55,-1],[51.06,-2],[51.91,-72])
  const py = curve([42.78,-875],[43.26,2],[43.56,-18],[43.93,-169],[44.64,-176],[44.95,12],[45.42,218],[46.4,225],[47.13,220],[47.32,219],[47.45,185],[47.86,-129],[48.42,-160],[48.99,-166],[49.89,-163],[51.04,-165],[51.42,-102],[52.06,21])
  track(window,dist,px,py)
  window.add({rx:curve([42.79,-36],[43.41,-3],[44.35,0],[45.01,9],[45.45,0],[47.2,0],[47.63,-14],[48.34,0],[51.27,0],[51.98,-42]),ry:curve([42.77,20],[43.03,11],[43.53,3],[44.68,0],[45.33,-6],[46.32,0],[46.82,-8],[47.22,0],[47.99,4],[48.85,0],[51.97,-8])})
  const panel = w.shape({id:'panel',parent:window,w:380,h:570,radius:30,fill:white,elev:17,shade:'#09222652',stroke:'#1a231f15',strokeWidth:1})
  const welcome = w.group({parent:panel})
  interval(welcome,42.67,47.5,.16)
  w.shape({parent:welcome,w:380,h:570,radius:30,shader:`
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 a=(uv-vec2(.8,.04))*vec2(1.,1.9);
  vec2 b=(uv-vec2(.08,.16))*vec2(1.18,2.19);
  return vec4(.84,.25,.19,.1*max(0.,1.-length(a)/.7)+.05*max(0.,1.-length(b)/.7));
}`})
  const logo=w.shape({parent:panel,x:-154,y:-251,w:36,h:36,radius:18,fill:sunset,shader:bead})
  ui(logo,'R',0,0,15,'heavy',white,'center')
  ui(panel,'Reef',-126,-251,16,'bold').set({tracking:-.02},0)
  const lightSwitch=w.group({parent:panel,x:123,y:-251})
  w.shape({parent:lightSwitch,w:5.7,h:5.7,fill:'#ffffff00',radius:3,stroke:chatMuted,strokeWidth:1.3})
  for(let i=0;i<8;i++) line(lightSwitch,[[0,-7],[0,-5.4]],chatMuted,1.4).set({rz:i*45},0)
  const close=w.group({parent:panel,x:159,y:-251})
  line(close,[[-4.25,-4.25],[4.25,4.25]],chatMuted,1.42)
  line(close,[[-4.25,4.25],[4.25,-4.25]],chatMuted,1.42)
  const eraser=w.group({parent:panel,x:87,y:-251,scale:17/24})
  line(eraser,[[8,8],[-5,8],[-9,4],[-9.5,2.5],[-9,1],[-.2,-8],[1.3,-8.7],[2.8,-8],[8,-3],[8.4,-1.5],[8,0],[0,8]],chatMuted,2)
  interval(eraser,47.34,52)
  const hello=ui(welcome,'Hi, I’m Reef.',-168,-189,27,'bold',ink,'left','hello')
  const beckon=ui(welcome,'Ready to surf?',-168,-157.7,27,'bold')
  w.all(hello,beckon).set({tracking:-.035},0).add({y:curve([42.86,20],[43.44,0,0])})
  const prompts=['What can you help me with?','How does this work?','Tell me what you offer']
  prompts.forEach((q,i)=>{
    const row=w.shape({parent:welcome,w:344,h:48,radius:20,y:43+i*56,fill:chatGrey})
    ui(row,q,-154,0,14.5,'semi')
    const arrow=w.group({parent:row,x:148.5,scale:15/24})
    line(arrow,[[-7,0],[7,0]],chatMuted,2.2)
    line(arrow,[[1,-7],[8,0],[1,7]],chatMuted,2.2)
    row.add({y:curve([42.98+.047*i,11],[43.54+.047*i,0,0])})
  })
  const composer = w.shape({parent:panel,id:'composer',w:352,h:50,radius:25,fill:chatGrey,stroke:sunset,strokeWidth:0,y:218})
  const footer=w.group({parent:panel,y:261})
  w.shape({parent:footer,x:-68,w:20,h:20,image:'assets/wrendesk-logo-nobg.png'})
  ui(footer,'Powered by',-53,0,12,'book',chatMuted)
  ui(footer,'wrendesk',17,0,12,'bold','#4f5851')
  const placeholder=ui(composer,'Ask a question...',-157,0,15,'book',chatMuted)
  const draft=ui(composer,question,-157,0,15,'book',ink,'left','draft')
  type(draft,45.38,46.27,47.29,sunset)
  const send=w.shape({id:'send',parent:composer,x:151,w:40,h:40,radius:20,fill:sunset,shader:bead})
  line(send,[[0,5.25],[0,-5.25]],white,1.8)
  line(send,[[-5.25,0],[0,-5.25],[5.25,0]],white,1.8)
  send.set({opacity:.35,scale:.92},0).glide({opacity:1,scale:1},{at:45.43,by:45.62}).glide({opacity:.35,scale:.92},{at:47.33,by:47.53})
  composer.glide({strokeWidth:.5},{at:45.14,by:45.26})
  placeholder.glide({opacity:0},{at:45.4,by:45.46}).glide({opacity:1},{at:47.32,by:47.46})
  draft.glide({opacity:0},{at:47.31,by:47.38})
  tap(composer,send,47.27,219,80,[2,6],26)
  w.cue(44.68,'swipe-fast-soft',{gain:-7}).cue(45.45,'keyboard-typing-quick-short',{gain:-7}).cue(47.38,'notification-message-out-soft',{gain:-6})
  const bubble=w.shape({id:'bubble',parent:panel,x:78,y:-187,w:192,h:43,radius:21,corners:[1,1,.333,1],fill:sunset})
  const sent=ui(bubble,question,0,0,15,'book',white,'center')
  sent.set({tracking:-.005},0)
  const bw=sent.size(0)[0]+30
  bubble.set({w:bw,x:174-bw/2},0)
  const lift=w.transfer(draft,sent,{id:'lift',w:sent.size(0)[0],h:sent.size(0)[1],at:47.35,by:47.92,arc:[100,-72,35],bias:1.11})
  lift.set({order:15},0)
  const flying=w.shape({parent:lift,w:bw,h:43,fill:sunset,radius:21,corners:[1,1,.333,1]})
  ui(flying,question,0,0,15,'book',white,'center').set({tracking:-.005},0)
  interval(lift,47.31,47.98,.053)
  interval(bubble,47.87,52,.043)
  const dots=w.shape({id:'dots',parent:panel,w:61,h:43,x:-143.5,y:-134,radius:21,corners:[1,1,1,.333],fill:chatGrey})
  interval(dots,48,51.85,.139)
  dots.add({y:curve([48,16],[48.37,0,0])})
  const typeGroup=w.group({parent:dots})
  interval(typeGroup,47.9,49.22,.14)
  for(let i=0;i<3;i++){
    const dot=w.shape({parent:typeGroup,x:12*(i-1),w:7,h:7,radius:3.5,fill:chatMuted})
    dot.add({y:t=>-6*envelope(48.08+i*.14,48.35+i*.14,48.64+i*.14)(t),opacity:t=>-.6+.6*envelope(48.08+i*.14,48.35+i*.14,48.64+i*.14)(t)})
  }
  const reply=ui(dots,answer,0,0,15,'book',ink,'center','reply')
  reply.set({tracking:-.005},0)
  const replyWidth=reply.size(0)[0]+30
  dots.glide({x:-174+replyWidth/2,w:replyWidth},{at:49.04,by:49.55,bias:.65})
  reply.set({typed:0},0).add({typed:t=>Math.floor(ease(49.15,49.66)(t)*answer.length)})
  interval(reply,49.15,51.89,.14)
  const foot=w.group({parent:panel,x:-158,y:-92})
  interval(foot,49.66,51.96,.17)
  for (let i=0;i<2;i++){
    const thumb=w.group({parent:foot,scale:.625,rz:i*180,x:i*30})
    line(thumb,[[2,-3],[2,-7],[1,-9],[0,-9.8],[-1,-10],[-5,-1],[-5,10],[6.28,10],[7.68,9.45],[8.28,8.3],[9.66,-.7],[9.2,-2],[7.66,-3],[2,-3]],chatMuted,1.8)
    line(thumb,[[-5,10],[-5,-1]],chatMuted,1.8)
  }
  ui(foot,'11:47 pm',51,0,12,'book',chatMuted)
  const under=swell('under',14,mint,tint,.24)
  interval(under,50.99,52.64,.14)
  under.add({y:curve([50.99,H*.8],[51.42,247],[51.83,-H*.41],[52.31,-H*.96],[52.66,-H*1.34])})
  const current=swell('current',16,foam,teal,-.15)
  interval(current,51.27,52.81,.12)
  current.add({y:curve([51.24,H*.77],[51.69,163],[52.17,-H*.32],[52.55,-H*.87],[52.94,-H*1.4])})
  const dawn=w.shape({id:'dawn',w:520,h:520,order:-90,radius:260,fill:'#fff5bd',fill2:'#ff9970',gradAngle:90,gradMix:1})
  interval(dawn,50.99,56.61,.23)
  dawn.add({x:light,y:curve([51.17,397],[52.09,162],[52.76,25],[53.71,-52],[54.52,-78],[55.43,143],[56.44,460]),scale:curve([51.35,.04],[52.8,1.75],[53.44,1.94],[54.61,2.17],[55.43,.26],[56.31,-.85])})
  const hour=fit(w.text('6:00',{id:'firstLight',font:'wide',wdth:78,wght:830,size:417,color:night,tracking:.002,order:17}),W*.696)
  interval(hour,51.26,52.99,.16)
  hour.glyphs.stagger(e=>.073*e.u,{rx:curve([51.32,-84],[51.69,0,0],[52.29,0,0],[52.69,86]),y:curve([51.28,960],[51.79,0,0],[52.28,-47],[52.89,-967])})
  hour.add({scale:curve([51.32,-.53],[51.92,.08],[52.23,-.035],[52.87,.91]),rz:curve([51.5,6],[51.92,-1],[52.46,1],[52.94,-8])})
  const meet=w.group({id:'meet',order:2})
  interval(meet,52.23,55.52,.19)
  const see=fit(w.text('See you at',{parent:meet,font:'italic',color:night,opsz:52,wght:552,size:162,tracking:-.039,y:-381*D}),W*w.pick(.38,.61,.568))
  const sixAtSea=fit(w.text('six.',{id:'sixAtSea',parent:meet,font:'wave',color:night,size:518,tracking:-.012}),W*w.pick(.535,.76,.68))
  see.glyphs.stagger(e=>e.word*.085,{x:curve([52.36,-W],[52.86,0,0],[54.48,0,0],[55.19,W*1.14]),ry:curve([52.41,-75],[52.99,0,0])})
  sixAtSea.glyphs.stagger(e=>e.u*.177,{y:curve([52.61,678],[53.05,-9],[53.63,0],[54.48,-16],[54.83,-123],[55.29,-883]),rz:curve([52.64,-43],[53.18,6],[53.65,0,0],[54.5,0,0],[55.43,36]),sy:curve([52.66,.53],[53.31,-.06],[53.56,0,0])})
  meet.add({rz:curve([52.54,10],[53.23,-5],[54.23,-2],[55.3,-21]),scale:curve([52.46,-.24],[53.16,.063],[54.18,-.035],[55.18,.35])})
  const curl=swell('curl',10,foam,tint,.17)
  interval(curl,52.49,56.97,.18)
  curl.add({y:curve([52.49,H*.89],[52.96,611],[53.44,515],[54.19,547],[54.87,374],[55.35,178],[55.81,281],[56.37,617],[56.92,H*.86])})
  const last=swell('slip',12,teal,night,-.17)
  last.add({y:curve([53.84,H*.91],[54.62,633],[55.04,291],[55.37,-78],[55.73,159],[56.4,583],[56.97,H*.88])})
  interval(last,53.89,57.04,.19)
  const bird=w.shape({id:'bird',image:'assets/flying-wren.webp',w:646,h:602,order:24})
  interval(bird,54.77,60.5,.21)
  bird.add({x:curve([54.75,-W*.67],[55.35,-W*.177],[55.79,32],[56.17,0,0]),y:curve([54.77,H*.68],[55.38,218],[55.79,-29],[56.16,-13],[56.53,-226*D],[57.17,-265*D],[58.31,-250*D],[60.02,-254*D]),scale:curve([54.78,-.79],[55.18,-.58],[55.79,.043],[56.15,-.037],[56.61,-.62],[57.23,-.654],[58.17,-.671],[60,-.664]),rz:curve([54.98,41],[55.65,14],[55.9,-6],[56.44,0,0])})
  const wordmark=fit(w.text('wrendesk',{id:'wordmark',font:'heavy',size:259,tracking:-.025,color:white,order:22}),W*w.pick(.6,.86,.8))
  interval(wordmark,55.94,60.5,.3)
  wordmark.glyphs.stagger(e=>Math.abs(.5-e.u)*.42,{y:curve([56.03,469],[56.53,-8],[56.82,0,0],[57.28,-28],[58.08,0,0]),rx:curve([56.05,-78],[56.63,0,0])})
  const url=fit(w.text('wrendesk.com',{id:'url',font:'bold',size:64,tracking:-.03,color:mint,y:203*D,order:22}),W*w.pick(.245,.48,.415))
  interval(url,56.76,60.5,.23)
  url.glyphs.stagger(e=>e.u*.248,{opacity:curve([56.9,-1],[57.34,0,0]),y:curve([56.81,141],[57.31,-18],[57.75,0,0]),rz:curve([56.83,41],[57.56,0,0])})
  lens.add({zoom:curve([0,.015],[2.21,.031],[4.52,.008],[6.82,.035],[7.57,-.006],[8.6,.037],[9.29,0,0],[28.39,0,0],[29.04,.058],[30.74,0,0],[38.96,0,0],[39.69,.055],[41.37,0,0],[51.11,0,0],[52.54,.043],[54.23,.013],[55.79,.086],[56.47,0,0],[57.22,.049],[58.18,-.012],[60,.016])})
  w.cue(51.23,'whoosh-medium-soft',{gain:-5}).cue(51.77,'time-stopwatch',{gain:-12}).cue(52.48,'swish-hard',{gain:-7}).cue(52.9,'props-splash',{gain:-8}).cue(54.71,'riser-1s-soft',{gain:-9}).cue(55.34,'foley-fabric-slide',{gain:-5}).cue(55.79,'impact-heavy-soft',{gain:-7}).cue(56.49,'sting-warm-short',{gain:-10}).cue(57.4,'notification-success-pluck',{gain:-12})

  w.cue(48.18,'pop-small-bubble',{gain:-10}).cue(49.09,'notification-message-in-clear',{gain:-6})
})
