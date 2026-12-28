import { film, keystrokes } from '../../engine/index.ts'
import { pointer } from '../../engine/pointer.ts'
import plan from './beats.json' with { type: 'json' }

const ink = '#101214'
const paper = '#f7f7f6'
const sunset = '#d8574b'
const ui = 'assets/wren.png'
const brand = 'assets/brand.png'
const display = { font:'type', wght:565, tracking:-.049, color:ink }
const small = { font:'detail', wght:490, tracking:-.036, color:paper }
const avatarInk = `vec4 paint(vec4 c, vec2 uv, vec2 p,float t) {
  vec3 base=texture(uImage,uCrop.xy+vec2(.5,.23)*uCrop.zw).rgb;
  return vec4(mix(base,vec3(1.),smoothstep(.55,.82,c.g)*step(length(uv-.5),.37)),1.);
}`
const mark = `vec4 paint(vec4 c, vec2 uv, vec2 p, float t) {
  float a=smoothstep(.107,.32,c.g);
  return vec4(c.rgb,a);
}`

export default film({
  title:'wrendesk, Storm Shell', duration:15, fps:60, seed:'raincheck', ground:paper, grid:'grid.json',
  fonts:{ type:'monasans', shop:'bigshoulders', detail:'geistmono', input:'instrumentsans' },
  character:{ arrive:.39, bounce:0, front:.48, irregular:.1, mass:.3, phase:.38, ambient:0 },
  mode:'continuous', density:5, ...plan
}, w => {
  const [width,height] = w.frame
  const tall = height>width
  const wide = width>height
  const cam = w.camera
  const base = tall ? -78 : 0
  const choose = w.beat(6)
  const open = w.beat(12)
  const sendAt = w.beat(17)
  cam.set({grain:.018,shutter:.42},0)
    .to({ground:ink},{at:1.68,time:.216,front:.13})
    .set({ground:paper},8.42)
    .to({ground:'#14181a'},{at:13.02,time:.17,front:.21})
  const titles = w.group({scale:w.pick(1,.574,.603),y:base,x:w.pick(52,31,31)})
    .to({x:0},{at:1.62,time:.42}).set({opacity:0},3.76)
  const your = w.text('Your',{...display,id:'your',parent:titles,align:'right',x:-216,y:-8,size:292})
    .to({x:-151,y:-242},{at:1.606,time:.48,front:.15})
    .to({color:paper},{at:1.68,time:.203,front:.13})
  const site = w.text('site.',{...display,id:'site',parent:titles,align:'left',x:209,y:-8,size:292})
    .set({opacity:0},1.94)
  your.glyphs.set({x:e=>-517-300*e.u,y:e=>42-88*e.u,blur:23},0)
    .to({x:0,y:0,blur:0},{at:e=>.081+Math.abs(e.x)*.00014,time:.55,front:.14})
  site.glyphs.set({x:e=>680+e.u*181,y:e=>41-78*e.u,blur:21},0)
    .to({x:0,y:0,blur:0},{at:e=>.119+e.u*.116,time:.48,front:.21})
    .to({y:-630,rx:54,blur:27,opacity:0},{at:e=>1.515+e.u*.105,time:.31,front:.14})
  const reel=w.group({parent:titles,order:3})
  const aperture=w.shape({parent:reel,w:width/titles.num('scale',0)*1.31,h:height/titles.num('scale',0)*1.34,hidden:true})
    .to({w:346,h:516,radius:7},{at:.064,time:.472,front:.12})
    .to({w:172,h:172,radius:86},{at:1.49,time:.443,front:.09})
  const cut=w.shape({id:'cloth',parent:reel,clip:aperture,w:1,h:1,image:'assets/seam.png',imgZoom:1.22})
  cut.add({w:t=>aperture.num('w',t),h:t=>aperture.num('h',t)},1,'mul')
    .to({imgZoom:1},{at:.018,time:1.04})
  const stock=w.group({parent:reel,clip:aperture,opacity:0}).to({opacity:1},{at:.519,time:.085})
  w.shape({parent:stock,image:'assets/peak.png',w:370,h:534,y:267})
  w.shape({parent:stock,image:'assets/storm.png',w:370,h:550,y:812,imgX:.774})
  stock.set({y:481},0)
    .to({y:-263},{at:.655,time:.308,front:.326})
    .to({y:-810},{at:1.073,time:.342,front:.442})
  reel.to({x:-23,y:-230,ry:-86},{at:1.538,time:.365,front:.095})
    .to({opacity:0},{at:1.677,time:.11})
  cam.set({zoom:1.12,rz:-3.3},0)
    .to({zoom:.925,rz:0},{at:.029,time:.85,front:.31})
    .to({zoom:1.043},{at:.737,time:1.42,front:.16})
    .to({zoom:1},{at:1.635,time:.77,front:.15})
  const style = w.text('style.',{...display,id:'style',parent:titles,align:'left',x:109,size:286,tracking:-.032,y:-242,color:'#82a4ff'})
  style.glyphs.set({opacity:0,rx:-64,y:285,blur:9},0)
    .to({y:0,opacity:1,rx:0,blur:0},{at:e=>1.692+e.u*.142+.019*e.rnd(),time:.399,front:.39})
    .to({color:sunset},{at:e=>choose+.02+.125*(1-e.u),time:.183})
  const avatar=w.shape({id:'avatar',parent:titles,image:'assets/avatar.png',shader:avatarInk,w:180,h:180,x:-23,y:-230,radius:90,opacity:0,ry:86})
    .to({opacity:1,ry:0},{at:1.681,time:.4,front:.24})
    .to({scale:1.12},{at:choose,time:.14}).to({scale:1},{at:choose+.09,time:.25})
  w.shape({image:ui,region:[42,36,84,84],shader:avatarInk,parent:avatar,w:180,radius:90,opacity:0}).to({opacity:1},{at:choose,time:.114})
  const ty=base+height*(tall ? .095 : .143)
  const ts=w.pick(.92,.663,.65)
  const tray=w.group({y:ty,scale:ts})
    .set({opacity:0},3.79)
  const chips=['sage','indigo','sunset','ocean','plum','slate'].map((id,i)=>{
    const j=i%3
    const r=i>2 ? 1 : 0
    const region=[j*484,168*r,j===1?461:459,144]
    const y=168*(r-.5)
    const chip=w.shape({id,parent:tray,image:'assets/indigo.png',region,x:484*(j-1),y:y+240,rx:56,radius:55,smooth:0,opacity:0})
      .to({y,rx:0,opacity:1},{at:1.76+.13*r+Math.abs(j-.8)*.072,time:.46,front:.193})
    if(i===1 || i===2) w.shape({parent:chip,image:'assets/sunset.png',region,radius:55,smooth:0,opacity:0}).to({opacity:1},{at:choose,time:.107})
    return chip
  })
  const cursor=pointer(w,{parent:tray,id:'choose',kind:'arrow',fill:'#ffffff',stroke:'#101114',size:116,x:805,y:524,rz:-24,elev:8,order:3,opacity:0})
  cursor.to({opacity:1,x:351,y:-22,rz:-9},{at:2.043,time:.499,front:.06})
    .to({x:445,y:-67,rz:0},{at:2.409,time:.427,front:.16})
    .to({pressure:1},{at:choose-.047,time:.074})
    .to({pressure:0,x:683,y:305,rz:-13,opacity:0},{at:choose+.09,time:.49,front:.072})
  chips[2].to({scale:.941},{at:choose-.041,time:.07})
    .to({scale:1.057},{at:choose+.041,time:.211,bounce:.139})
  const sx=317*ts
  const sy=ty-84*ts
  cam.to({zoom:1.015,y:20},{at:2.18,time:.745,front:.23})
    .to({zoom:w.pick(3.13,2.27,2.31),x:sx+(wide ? 61 : 5),y:sy,rz:-3.5},{at:2.996,time:.429,front:.098})
  const shop=w.group({opacity:0,order:-2}).to({opacity:1},{at:3.411,time:.18}).set({opacity:0},8.65)
  const opening=w.shape({hidden:true,x:sx,y:sy,w:29,h:29,radius:12})
    .to({x:0,y:0,w:width*1.5,h:height*1.5,radius:0},{at:3.488,time:.929,front:.009})
  const jacket=w.shape({parent:shop,id:'jacket',clip:opening,image:'assets/storm.png',w:width,h:height,imgX:tall ? .77 : .644,imgZoom:1.21,shader:`
    float wet(vec2 p,vec2 grid, float speed,float tilt,float radius) {
      vec2 at=turn(-tilt)*p;
      at.y-=speed*uTime;
      vec2 tile=floor(at/grid);
      vec2 st=fract(at/grid);
      vec2 seed=hash22(tile);
      vec2 d=st-(.5+(seed-.5)*vec2(.88,.39));
      float side=abs(d.x)*grid.x;
      float streak=1.-smoothstep(.008,.295,abs(d.y));
      return step(.4,seed.x)*streak*(1.-smoothstep(0.,radius,side))*seed.y;
    }
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t) {
      float rain=.47*wet(p,vec2(22.,109.),1172.,.321,1.76)
        +.31*wet(p-711.,vec2(13.,64.),743.,.29,1.32)
        +.28*wet(p+177.,vec2(77.,237.),2089.,.385,5.15);
      vec3 alpine=c.rgb*(1.-.265*(1.-smoothstep(0.,.19,uv.y)));
      return vec4(mix(alpine,vec3(.9,.945,1.),rain),1.);
    }`})
  const ax=w.pick(678,286,294)
  const ay=w.pick(352,407,374)
  const ask=w.shape({id:'ask',image:ui,region:[534,1326,330,138],w:71*ts,h:71*ts,radius:36*ts,smooth:0,x:sx,y:sy,fill:sunset,img:0,opacity:0})
    .set({opacity:1},3.28125)
    .to({w:361,h:151,radius:53,elev:12},{at:3.297,time:.411,front:.212})
    .to({img:1},{at:3.409,time:.218,front:.25})
    .to({x:ax,y:ay},{at:3.625,time:.628,front:.023})
  cam.to({zoom:1,rz:0,x:0,y:0},{at:3.6,time:.572,front:.205})
  titles.to({y:base-height*1.36},{at:3.212,time:.421,front:.162})
  chips.forEach((chip,i)=>{
    if(i===2) chip.to({scale:.23,opacity:0},{at:3.331,time:.159,front:.45})
    else chip.to({y:i<3?-height*1.8:height*1.83,rz:6*(i-3)},{at:3.226+.027*Math.abs(2-i),time:.33,front:.15})
  })
  jacket.to({imgZoom:1},{at:3.575,time:2.438,front:.15})
    .to({scale:1.42,blur:1.7},{at:4.987,time:.579,front:.071})
    .to({scale:1.22,blur:3.5},{at:5.886,time:1.624,front:.176})
    .to({scale:1.35,blur:1.8},{at:7.382,time:.716,front:.215})
  const nav=w.group({parent:shop,y:-height*.574,opacity:0}).to({y:-height*.425,opacity:1},{at:3.93,time:.53,front:.187}).to({y:-height*.71,opacity:0},{at:5.143,time:.34,front:.117})
  w.text('ASCENT',{...small,parent:nav,font:'type',wght:790,align:'left',x:-width*.45,size:48,tracking:-.063})
  w.text(wide?'SHELLS      LAYERS      EQUIPMENT':'BAG  (0)',{...small,parent:nav,size:26,x:width*.45,align:'right'})
  w.shape({parent:nav,w:width*.9,h:1,fill:'#ffffff9a',y:53})
  const item=w.group({parent:shop,y:w.pick(14,225,10),x:-width*.451,scale:w.pick(.9,.88,.72),opacity:0})
    .to({opacity:1},{at:3.829,time:.46,front:.12})
    .to({x:-width*1.2,opacity:0},{at:5.08,time:.429,front:.08})
  w.text('WOMEN  /  SHELLS',{...small,parent:item,y:-241,align:'left',size:27})
  const storm=w.text('STORM\nSHELL',{parent:item,id:'storm',size:242,font:'shop',wght:816,align:'left',color:paper,tracking:-.022,leading:.856})
  storm.glyphs.set({y:182,rx:67,opacity:0},0)
    .to({y:0,rx:0,opacity:1},{at:e=>3.768+.122*e.line+.094*e.x/640,time:.542,front:.302})
  w.text('01  /  03',{...small,parent:item,y:254,align:'left',size:27})
  w.shape({parent:item,h:2,w:315,fill:'#ffffff60',x:319,y:255})
  w.shape({parent:item,h:3,w:30,fill:paper,x:162,ax:0,y:255}).to({w:105},{at:3.936,time:1.13,front:.25})
  pointer(w,{id:'arrow',kind:'arrow',size:102,fill:ink,elev:12,x:ax+294,y:ay+543,order:9,rz:23,opacity:0})
    .to({x:ax+69,y:ay+21,rz:-4,opacity:1},{at:4.854,time:.703,front:.132})
    .to({pressure:1},{at:open-.057,time:.089})
    .to({pressure:0,x:ax+160,y:ay+186,opacity:0},{at:open+.073,time:.249})
  ask.to({scale:.923,elev:3},{at:open-.051,time:.085})
    .to({scale:1.031,elev:19},{at:open+.032,time:.14})
    .to({opacity:0},{at:open+.069,time:.1})
  cam.moveTo(ask,{at:5.013,by:5.512,fill:w.pick(.578,.65,.644)})
  const ds=w.pick(1.14,.769,.769)
  const deck=w.group({x:ax,y:ay,scale:.313,opacity:0,ry:-16,rz:3,rx:13})
    .to({opacity:1},{at:open+.048,time:.148,front:.16})
    .to({x:0,y:base,scale:ds,ry:9,rx:0,rz:-4},{at:open+.054,time:.64,front:.094})
    .to({ry:0,rz:0},{at:6.265,time:1.144,front:.092})
    .set({opacity:0},9.648)
  cam.to({zoom:1.36,x:-182*ds,y:base+26},{at:open+.054,time:.64,front:.085})
    .to({zoom:1,x:0,y:0},{at:6.35,time:1.011,front:.074})
    .to({zoom:w.pick(2.31,2.08,2),x:319*ds,y:base+53*ds,rz:4.2},{at:7.417,time:.434,front:.114})
    .to({zoom:1,x:0,y:0,rz:0},{at:sendAt+.052,time:.499,front:.17})
  const box=w.shape({parent:deck,w:1170,h:505,radius:115,smooth:0,elev:28})
    .to({y:816,rx:-44,blur:9},{at:sendAt+.058,time:.29,front:.113})
    .to({opacity:0},{at:sendAt+.07,time:.125,front:.169})
  w.shape({parent:box,image:ui,region:[0,0,864,154],y:-148,w:1170,clip:box,shader:`vec4 paint(vec4 c,vec2 uv,vec2 p,float t){return vec4(c.rgb,1.-smoothstep(.795,.995,uv.y));}`})

  const field=w.shape({parent:deck,w:1062,h:160,y:38,radius:80,fill:'#eff0f1',order:1})
    .to({w:820,y:102,scale:wide ? .7 : .88,elev:18},{at:sendAt+.084,time:.429,front:.09})
    .to({fill:sunset},{at:sendAt+.083,time:.129,front:.155})
    .to({y:-344,scale:wide ? .56 : .79},{at:8.664,time:.493,front:.117})
    .to({y:-1120,opacity:0,blur:24},{at:9.347,time:.255,front:.09})
  const words='Is it waterproof?'
  const question=w.text(words,{parent:field,id:'question',font:'input',size:94,wght:510,tracking:-.036,color:ink,align:'left',x:-452,y:-8,typed:0})
  question.to({x:-question.size(0)[0]/2},{at:sendAt+.084,time:.271,front:.09})
    .to({color:paper},{at:sendAt+.105,time:.053,front:.125})
  const taps=keystrokes(words,6.118,.065,'stitch')
  const caret=w.shape({parent:field,w:5,h:91,radius:2,fill:sunset,x:-446,y:-6})
  caret.add({x:t=>question.caret(t)[0]}).set({opacity:0},0).set({opacity:1},taps[0])
    .to({sy:0,opacity:0},{at:7.276,time:.116,front:.18})
  const placeholder=w.shape({parent:field,image:ui,region:[79,1096,323,68],w:464,x:-224})
  placeholder.set({opacity:0},taps[0])
  question.set({opacity:0},0).to({opacity:1},{at:taps[0],time:.054,front:.053})
  taps.forEach((at,i)=>{
    question.set({typed:i+1},at)
    w.cue(at,words[i]===' '?'keyboard-space-soft':i%4===0?'keyboard-letter-medium':'keyboard-letter-soft',{gain:-6})
  })
  w.shape({parent:field,id:'send',image:ui,region:[720,1080,96,96],x:450,w:128,radius:64,uniforms:{engaged:0},shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
      return vec4(mix(c.rgb,mix(vec3(.847,.341,.298),vec3(1.),smoothstep(.75,.98,c.g)),engaged),1.);
    }`})
    .to({engaged:1},{at:taps[0],time:.174})
    .to({scale:.857},{at:sendAt-.046,time:.078})
    .to({scale:1.059},{at:sendAt+.042,time:.168})
    .to({y:-62,scale:.1,opacity:0},{at:sendAt+.096,time:.188,front:.163})
  w.shape({parent:box,image:ui,region:[233,1201,397,65],y:180,w:505})
  pointer(w,{parent:field,id:'press',kind:'arrow',size:112,x:641,y:274,opacity:0,order:4,fill:ink,elev:10,rz:12})
    .to({opacity:1,x:466,y:21,rz:-2},{at:7.35,time:.614,front:.137})
    .to({pressure:1},{at:sendAt-.051,time:.081})
    .to({pressure:0,opacity:0,x:531,y:236,rz:-9},{at:sendAt+.077,time:.26,front:.087})

  w.shape({id:'peak',order:-1,opacity:0,image:'assets/peak.png',w:width*1.26,h:height*1.26,y:height*1.21,imgZoom:1.21,shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
      float fog=fbm(p*vec2(.004,.009)+t*vec2(1.04,.19));
      float low=smoothstep(.28,.76,uv.y);
      float mist=low*smoothstep(.37,.93,fog);
      return vec4(mix(c.rgb*(1.-.82*low),vec3(.71,.742,.78),mist*.6),1.);
    }`})
    .to({opacity:1},{at:7.86,time:.102})
    .to({y:0},{at:sendAt+.015,time:.546,front:.163})
    .to({imgZoom:1,y:-55},{at:8.445,time:1.65,front:.111})
    .to({bright:-.128},{at:9.345,time:.365,front:.14})
    .set({opacity:0},10.197)
  const reply=w.group({opacity:0}).set({opacity:1},8.575).set({opacity:0},12.358)
  const fold=w.shape({hidden:true,w:width*1.92,h:1,x:0,y:0,rz:-24})
    .to({h:height*1.83},{at:9.693,time:.569,front:.086})
  const detail=w.shape({id:'detail',parent:reply,clip:fold,image:'assets/seam.png',w:width,h:height,imgZoom:1.272,shader:`
    vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
      return vec4(c.rgb*(.571+.194*smoothstep(.27,.6,length(uv-.5))),c.a);
    }`})
    .set({opacity:0,imgX:.365},0).to({opacity:1},{at:9.686,time:.201})
    .to({imgZoom:1.014,imgX:.739},{at:9.698,time:2.64,front:.19})
  cam.to({zoom:1.118,y:base*.16},{at:9.362,time:2.307,front:.134})
    .to({zoom:1.235},{at:11.205,time:.522,front:.055})
    .to({zoom:1,y:0},{at:11.576,time:.705,front:.258})
  const answer=w.group({parent:reply,y:base,scale:w.pick(1,.687,.69)})
    .to({scale:w.pick(.88,.609,.614),y:base+30},{at:9.785,time:.66,front:.169})
    .to({y:base-174,blur:24,opacity:0,scale:1.27},{at:11.366,time:.277,front:.052})
  w.shape({parent:answer,image:ui,region:[42,36,84,84],shader:avatarInk,w:140,radius:70,y:352,x:-171,scale:.06,opacity:0})
    .to({opacity:1,scale:.829,y:156},{at:8.706,time:.442,front:.157})
    .to({x:-418,y:-118,scale:1},{at:9.295,time:.478,front:.197})
  for(let i=0;i<3;i++){
    const dot=w.shape({parent:answer,w:25,h:25,radius:13,fill:paper,x:6+60*i,y:152,scale:.12,opacity:0})
    const start=8.784+.099*i
    dot.to({y:129,scale:1,opacity:1},{at:start,time:.168})
      .to({y:158},{at:start+.107,time:.266,front:.087})
      .to({y:-110-i*37,scale:.02,opacity:0},{at:9.279+.02*i,time:.233,front:.13})
  }
  const yes=w.text('Yes.',{...display,id:'yes',parent:answer,size:420,color:paper,y:-112,x:88})
  yes.glyphs.set({y:289,opacity:0,rx:-44,blur:17},0)
    .to({y:0,opacity:1,rx:0,blur:0},{at:e=>9.336+.164*e.u,time:e=>.412+.053*e.u,front:.351})
  const rest=w.text('Every seam is sealed.',{...display,id:'reply',parent:answer,size:108,color:paper,y:164,tracking:-.045})
  rest.glyphs.set({opacity:0,y:66,blur:9},0)
    .to({opacity:1,y:0,blur:0},{at:e=>9.819+.103*e.word+.088*e.u,time:.357,front:.258})
  detail.to({imgZoom:1.49},{at:11.358,time:.561,front:.069})
    .to({x:width*1.18},{at:12.131,time:.59,front:.086})
  const last=w.group({y:base,scale:w.pick(1,.577,.617),order:-3,opacity:0})
    .to({opacity:1},{at:11.391,time:.145,front:.076}).set({opacity:0},13.331)
  const answers=w.text('Your answers.',{...display,parent:last,id:'answers',size:243,scale:6.74,tracking:-.074})
    .to({scale:1,tracking:-.049},{at:11.426,time:.519,front:.22})
    .to({scale:.894},{at:11.991,time:1.274,front:.208})
  const sheet=w.shape({w:width*1.21,h:height*1.21,fill:paper,matte:answers,matteMode:'inverse',order:2,opacity:0})
  sheet.to({opacity:1},{at:11.429,time:.226,front:.076})
    .to({opacity:0},{at:12.406,time:.111})
  answers.glyphs.to({x:e=>e.word===0?-180:180},{at:e=>12.66+.028*(1-Math.abs(e.x+190)/965),time:.313,front:.212})
    .to({x:e=>e.word===0?-1664:1701,blur:20,opacity:0},{at:e=>12.91+.081*(1-Math.abs(e.x+190)/965),time:.353,front:.078})
  const logo=w.group({id:'brand',y:base,scale:w.pick(1,.93,.93)})
  w.shape({parent:logo,id:'bird',image:brand,shader:mark,region:[0,0,112,112],w:172,x:w.pick(-182,-108,-117),scale:.097,opacity:0})
    .to({scale:1.013,opacity:1},{at:12.791,time:.325,front:.192})
    .to({x:0,scale:1.21},{at:12.941,time:.473,front:.151})
    .to({x:-264,scale:1,y:-42},{at:13.256,time:.584,front:.116})
  const name=w.shape({parent:logo,image:brand,shader:mark,region:[112,0,344,112],w:528,x:265,y:-42,blur:16,opacity:0})
  name.to({x:86,blur:0,opacity:1},{at:13.351,time:.564,front:.152})
  const strap=w.text('AI support for your site',{...display,tracking:-.035,wght:460,parent:logo,color:'#dce4df',size:53,y:108})
  strap.glyphs.set({opacity:0,y:38,blur:6},0)
    .to({opacity:1,y:0,blur:0},{at:e=>13.505+.06*e.word+.032*e.u,time:.41,front:.279})
  w.cue(.105,'foley-fabric-slide')
  w.cue(.347,'impact-deep-soft',{gain:-3})
  w.cue(.736,'swipe-fast-soft')
  w.cue(1.17,'swipe-medium-soft',{gain:-2})
  w.cue(1.659,'zip-out-medium',{gain:-3})
  w.cue(1.876,'foley-card-slide',{gain:-2})
  w.cue(2.461,'click-hover-medium')
  w.cue(choose,'click-mouse-firm')
  w.cue(3.154,'whoosh-fast-medium')
  w.cue(3.492,'click-snap-soft')
  w.cue(3.707,'cinematic-thunder-big',{gain:-7})
  w.cue(4.044,'impact-light-soft',{gain:-2})
  w.cue(5.266,'move-zoom-in',{gain:-6})
  w.cue(open,'click-button-firm')
  w.cue(5.813,'swish-medium',{gain:-3})
  w.cue(7.648,'reverse-whoosh-short-soft',{gain:-2})
  w.cue(sendAt,'click-mouse-medium')
  w.cue(8.165,'notification-message-out-soft')
  w.cue(8.334,'whoosh-slow-soft',{gain:-4})
  w.cue(8.886,'data-tick',{gain:-2})
  w.cue(9.087,'data-tick',{gain:-6})
  w.cue(9.415,'notification-message-in-clear')
  w.cue(9.819,'foley-fabric-touch')
  w.cue(10.135,'swipe-fast-soft',{gain:-4})
  w.cue(11.518,'whoosh-medium-medium',{gain:-2})
  w.cue(12.273,'zip-out-soft')
  w.cue(12.86,'foley-glass-slide',{gain:-3})
  w.cue(13.125,'impact-deep-soft',{gain:-5})
  w.cue(13.585,'sting-airy-short',{gain:-3})
})
