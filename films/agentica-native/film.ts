import { film, keystrokes, ramp, type Actor, type World } from '../../engine/index.ts'
import { pointer } from '../../engine/pointer.ts'
import { accent, lift } from '../../engine/motion/signals.ts'
import beats from './beats.json' with { type: 'json' }

const ink = '#0d0d0d'
const blue = '#cee5ff'
const paper = '#f4f5f8'
const vinyl = `
float ridge(float r, float at, float width){
  return exp(-abs(r-at)/width);
}
vec4 paint(vec4 c, vec2 uv, vec2 p, float t){
  float r=length(p);
  float phi=atan(p.y,p.x);
  float angle=phi+spin;
  float a=sin(angle+.85+.03*sin(t*1.2));
  float b=sin(angle-.56-.11*cos(t*1.6));
  float flare=.27*exp(-8.*abs(a))+.16*exp(-a*a*20.)+.42*exp(-abs(b)*19.)+.08*exp(-b*b*6.);
  float k=abs(sin(angle+.16));
  float light=.04+flare+.115*exp(-48.*k)+.14*pow(abs(sin(2.*angle-1.)),6.);
  float px=max(.15,fwidth(r));
  float tracks=1.;
  for(int i=0;i<4;i++) tracks-=.74*ridge(r,277.+float(i)*53.,1.15);
  float edge=1.-smoothstep(479.,481.,r);
  float zone=smoothstep(221.,223.,r)*edge;
  float g=.16*cos(r*3.57+.37*sin(15.*phi))*exp(-.68*px*px);
  g+=.16*(hash21(vec2(floor(r*.98),0.))-.5)/max(1.,px);
  g+=.064*(noise2(vec2(r*.47,cos(phi)*30.))-.5);
  float ringing=.22*ridge(r,207.,.67)+.32*ridge(r,220.,.63)+.25*ridge(r,481.,1.1)+.14*ridge(r,487.,.5)+.23*ridge(r,496.,1.3);
  float reflections=light*(.40+.60*zone*tracks+g*zone*3.7)+ringing;
  vec3 col=vec3(.018,.021,.03)+vec3(.79,.88,1.)*reflections;
  col*=1.-.83*ridge(r,167.,.7);
  col+=.31*ridge(r,169.,1.2);
  float n=hash21(floor(p*2.))-.5;
  col+=vec3(.025*n);
  if (r<=167.){
    float label=step(r,166.);
    vec3 pigment=vec3(.81,.90,1.)+.07*n+.023*(noise2(p*.21)-.5)+.045*sin(angle+.42)*r/166.;
    pigment+=.054*ridge(r,62.+sin(angle),1.3)-.09*ridge(r,62.-sin(angle),1.3);
    pigment-=.1*ridge(r,166.,1.8);
    float rule=step(86.,abs(p.x))*step(abs(p.x),140.);
    pigment*=1.-.8*rule*(1.-smoothstep(.66-.33*px,.66+.33*px,abs(abs(p.y)-1.45)));
    col=mix(col,pigment,label);
    col=mix(col,vec3(.03+.055*cos(angle-.4)),1.-smoothstep(10.,12.,r));
  }
  return vec4(col,1.);
}`

const print = `
float mountain(vec2 p){
  float sum=0.;
  float amp=.5;
  for(int i=0;i<8;i++){
    float v=noise2(p);
    sum+=amp*(1.-abs(v*2.-1.));
    p=mat2(1.83,1.01,-1.01,1.83)*p;
    amp*=.57;
  }
  return sum;
}
vec4 paint(vec4 c, vec2 uv, vec2 p, float t){
  vec2 q=uv*2.-1.;
  vec2 xy=q-vec2(-.12,.31+orbit);
  float r=length(xy);
  float grain=hash21(floor(p*1.5))-.5;
  float puff=fbm(q*2.53+4.7);
  float sky=.064+.26*uv.y+.035*puff+.036*grain+.13*exp(-abs(r-.48)*7.);
  sky+=.78*step(.9987,hash21(floor(p*.62)));
  float brightness=sky;
  if (r<.48){
    vec3 n=vec3(xy/.48,sqrt(1.-r*r/(.48*.48)));
    float dust=fbm(n.xy*12.+n.z*.7);
    dust+=.74*fbm(n.xy*38.+dust+.05*n.z);
    dust+=.45*fbm(n.xy*89.+dust+.2*n.z);
    float land=.45*dust+.26*noise2(n.xy*5.+dust);
    float front=dot(n,vec3(.61,-.82,.06));
    float phase=clamp(front*.91+.22,0.,1.);
    brightness=.117+.077*grain+phase*(.47+.65*land)+.114*pow(1.-n.z,5.);
  }
  vec2 ring=turn(.27)*xy;
  float path=length(ring*vec2(1.,5.3));
  float band=abs(path-.827);
  float width=fwidth(path)*.5;
  if (ring.y>0.||r>.48) brightness+=.7*(1.-smoothstep(.0014,.0017+width,band));

  if(uv.y>.58){
    float s=q.x;
    float line=mountain(vec2(s*2.,2.06));
    float cliff=.887+.046*s-.164*(line-.65);
    if(uv.y>cliff){
      float detail=mountain(vec2(s*8.+line*.6,q.y*1.47+2.));
      float striae=fbm(vec2(s*26.+line*4.7,q.y*5.1));
      brightness=.09+.045*grain+.15*striae+.17*detail-.40*(uv.y-cliff);
    }
    float peak=.783+.171*abs(s-.65)-.132*(line-.53);
    if(uv.y>peak){
      float g=(q.y-.3)*.7+s+.26*noise2(q*2.);
      float scar=mountain(vec2(g*5.34,q.y*2.83));
      float snow=fbm(vec2(g*17.+scar*2.75,q.y*6.));
      float lit=clamp(1.8*(scar-.45)+.65*snow,0.,1.);
      float shade=1.-smoothstep(.01,.28,uv.y-peak);
      brightness=.019+.52*pow(lit,3.)*shade+.136*grain+.062*scar;
    }
    float edge=.934+.068*s-.077*(line-.5);
    if(uv.y>edge){
      float sand=mountain(q*vec2(13.,5.)+7.);
      brightness=.011+.117*sand+.061*grain;
    }
  }
  vec3 a=vec3(.009,.029,.156);
  vec3 b=vec3(.03,.259,.935);
  vec3 d=vec3(.962,.979,1.);
  vec3 rgb=mix(mix(a,b,smoothstep(0.,.37,brightness)),d,smoothstep(.33,1.,brightness));
  rgb+=.048*grain;
  float seam=min(500.-abs(p.x),500.-abs(p.y));
  rgb+=.085*exp(-abs(seam-2.5)*.5)-.075*exp(-abs(seam-7.)*.28);
  return vec4(rgb,1.);
}`

function lp(w: World, parent: Actor) {
  const disc = w.shape({ id: 'record', parent, w: 1000, h: 1000, radius: 500, shader: vinyl, uniforms: { spin: 0 }, elev: 18 })
  w.text('agentica', { id: 'imprint', parent: disc, font: 'face', wght: 665, wdth: 96, tracking: -0.047, color: ink, y: -59, size: 61 })
  const curve = w.text('PERSONAL AGENT', { id: 'ring', parent: disc, font: 'face', wght: 610, tracking: 0.271, color: ink, size: 13 })
  const theta = (x: number) => x / 135
  curve.glyphs.set({ x: (e) => 135 * Math.sin(theta(e.x)) - e.x, y: (e) => 135 * Math.cos(theta(e.x)), rz: (e) => (-theta(e.x) * 180) / Math.PI }, 0)
  const dots = w.group({ parent: disc, y: 58 })
  for (const x of [-1, 0, 1]) w.shape({ parent: dots, x: x * 20, w: 14, h: 14, radius: 7, fill: ink })
  return disc
}

function art(w: World, parent: Actor) {
  const card = w.shape({ id: 'sleeve', parent, w: 1000, h: 1000, shader: print, uniforms: { orbit: 0 }, elev: 32, shade: '#010e30' })
  const title = w.text('Orbit', { id: 'orbit', parent: card, font: 'cut', wght: 493, opsz: 80, tracking: -0.064, size: 395, color: '#f7f6ef', y: -238, x: -18 })
  const type = { parent: card, font: 'face', size: 20, tracking: 0.11, color: '#ffffff', wght: 605 }
  w.text('STEREO', { ...type, align: 'left', x: -451, y: 450 })
  w.text('OR - 001', { ...type, align: 'right', x: 451, y: 450 })
  return { card, title }
}

function move(from: number, to: number, bias = 1) {
  const time = ramp(from, to)
  return (t: number) => {
    const s = time(t)
    const a = s / (bias + (1 - bias) * s)
    return a * a * (3 - 2 * a)
  }
}

function compose(w: World, chat: Actor) {
  const field = w.group({ id: 'composer', parent: chat })
  w.shape({ id: 'dock', parent: field, w: 430, h: 138, image: 'assets/dock.png' })
  const placeholder = w.shape({ id: 'placeholder', parent: field, x: -28, w: 184, h: 26, image: 'assets/placeholder.png' })
  const disabled = w.shape({ id: 'disabled', parent: field, x: 146, w: 38, h: 38, image: 'assets/disabled.png' })
  const send = w.shape({ id: 'send', parent: field, w: 38, h: 38, radius: 19, x: 146, fill: '#c4e0fc', stroke: '#1012180d', strokeWidth: 0.5 })
  const arrow = w.shape({ id: 'arrow', parent: send, w: 26, h: 26, image: 'assets/arrow.png', clip: send })
  const stop = w.shape({ id: 'stop', parent: send, w: 38, h: 38, image: 'assets/stop.png' })
  const mouse = pointer(w, { id: 'cursor', parent: field, kind: 'arrow', size: 25.4, strokeWidth: 1.3, fill: ink, elev: 2.1, x: 207, y: 121, opacity: 0 })
  const press = w.beat(6)
  const enter = w.beat(14)
  const launch = move(0.824, 1.224, 0.546)
  const lower = move(press, 3.39, 0.76)
  const clear = move(4.19, 4.57, 1.8)
  const rise = move(5.32, 5.89, 0.64)
  const release = move(enter, 7.11, 0.73)
  const exit = move(7.199, 7.57, 1.6)
  const sendLaunch = move(press, press + 0.198, 0.76)
  const returnLaunch = move(enter, enter + 0.153, 0.84)
  field.add({
    opacity: (t) => launch(t) - 1 - clear(t) + rise(t) - exit(t),
    y: (t) => 57 * (1 - launch(t)) + 85 * lower(t) + 314 * clear(t) - 365 * rise(t) + 42 * release(t) + 329 * exit(t),
    ry: (t) => -25 * (1 - launch(t)) + 5.6 * lift(t, 1.48, 0.95) - 11 * lift(t, 2.68, 0.44) + 18 * lift(t, 5.6, 0.55),
    rz: (t) => -23 * (1 - launch(t)) + 3.1 * lift(t, 1.95, 0.85) + 6.3 * lift(t, 5.57, 0.48),
    scale: (t) => -0.87 * (1 - launch(t)) - 0.16 * lower(t) + 0.18 * rise(t) - 0.2 * release(t),
    blur: (t) => 7 * (1 - launch(t)) + 1.8 * lift(t, 3.58, 0.58) + 5 * clear(t) - 5 * rise(t),
  })
  const type = (name: string, copy: string, width: number, lengths: number[], from: number, to: number, at: number) => {
    const marks = keystrokes(copy, from, 1, name)
    const times = marks.map((m) => Math.round(60 * (from + ((m - from) * (to - from)) / (marks.at(-1)! - from))) / 60)
    const count = (t: number) => times.findLastIndex((a) => a <= Math.round(t * 60) / 60)
    const extent = (t: number) => (count(t) < 0 ? 0 : lengths[count(t)])
    const keys = w.group({ parent: field, opacity: 0 })
    keys.to({ opacity: 1 }, { at: from - 0.016, time: 0.065, front: 0 }).to({ opacity: 0 }, { at: at - 0.013, time: 0.033, front: 0.42 })
    const clip = w.shape({ parent: keys, hidden: true, h: 27, w: 0, x: -120, ax: 0 })
    clip.add({ w: extent })
    w.shape({ id: name, parent: keys, x: -120 + width / 2, w: width, h: 26, image: 'assets/' + name + '.png', clip })
    const caret = w.shape({ id: name + '-caret', parent: keys, x: -119.12, y: 0.54, w: 1.13, h: 21.5, radius: 0.56, fill: '#3777e6' })
    caret.add({ x: extent })
    for (const [i, hit] of times.entries()) {
      if (i > 0 && hit - times[i - 1] < 0.028) continue
      w.cue(hit, copy[i] === ' ' ? 'assets/space.wav' : 'assets/key.wav', {
        on: caret,
        gain: i % 4 === 0 ? -6.5 : -8.5,
        rate: 1 + Math.sin(i * 1.4) * 0.103,
      })
    }
  }
  type(
    'title',
    'Cover art for Orbit',
    166,
    [13.84, 24, 34.32, 44.4, 50.6, 55, 65, 71.56, 77.64, 81.73, 88.4, 98.7, 105.5, 110, 123.8, 130.6, 141.24, 144.6, 151.1],
    1.05,
    1.87,
    press,
  )
  type('request', 'Make it blue.', 118, [16.54, 26.42, 36.3, 46, 50.5, 54, 60, 64.88, 75.63, 79.24, 89, 99, 103.13], 5.745, 6.255, enter)
  const composing = move(0.99, 1.12)
  const changing = move(5.69, 5.803)
  const engage = move(2.675, 2.782)
  const restore = move(2.811, 2.955)
  const second = move(6.465, 6.558)
  const idle = (t: number) => 1 - composing(t) + sendLaunch(t) - changing(t) + returnLaunch(t)
  placeholder.add({ opacity: (t) => -move(1.003, 1.047)(t) + move(3, 3.207)(t) - move(5.667, 5.733)(t) + move(6.745, 6.938)(t) })
  disabled.add({ opacity: (t) => -composing(t) })
  const busy = (t: number) => move(2.894, 2.956)(t) - move(5.67, 5.74)(t) + move(6.613, 6.711)(t)
  stop.add({ opacity: (t) => busy(t) - 1 })
  send.add({ opacity: (t) => composing(t) - 1, scale: (t) => -0.1 * idle(t) - 0.14 * (engage(t) - restore(t) + second(t) - returnLaunch(t)) })
  send
    .to({ fill: '#b4d7fb' }, { at: 2.603, time: 0.106 })
    .to({ fill: ink }, { at: 2.853, time: 0.123, front: 0 })
    .to({ fill: '#c4e0fc' }, { at: 5.667, time: 0.131 })
    .to({ fill: ink }, { at: 6.6, time: 0.078 })
  arrow.add({
    y: (t) => -22 * (sendLaunch(t) - clear(t) + returnLaunch(t)),
    opacity: (t) => -move(press, press + 0.086)(t) + changing(t) - move(enter, enter + 0.059)(t),
  })
  mouse.to({ opacity: 1 }, { at: 2.302, time: 0.112 })
  const arrive = move(2.278, 2.7, 0.82)
  const leave = move(2.853, 3.254, 1.24)
  mouse.add({
    x: (t) => -57 * arrive(t) - 35 * lift(t, 2.437, 0.162) + 103 * leave(t),
    y: (t) => -117 * arrive(t) + 137 * leave(t),
    pressure: (t) => engage(t) - restore(t),
    rz: (t) => 8 * lift(t, 2.482, 0.27),
  })
  mouse.to({ opacity: 0 }, { at: 2.943, time: 0.12, front: 0.12 })
  w.cue(2.703, 'click-mouse-firm', { gain: 4, on: send })
  w.cue(enter, 'assets/return.wav', { gain: 0, on: send })
  w.cue(0.961, 'foley-card-slide', { gain: -2 })
  w.cue(press, 'swipe-fast-soft', { gain: 2 })
}

function transcript(w: World, chat: Actor) {
  const first = w.group({ parent: chat, order: 2 })
  const follow = w.group({ parent: chat, order: 2 })
  const outgoing = w.group({ parent: follow })
  const press = w.beat(6)
  const enter = w.beat(14)
  const flight = move(press, 3.338, 0.71)
  const reply = move(3.589, 3.933, 0.92)
  const clear = move(4.145, 4.622, 0.86)
  const blueFlight = move(enter, 7.009, 0.742)
  const response = move(7.152, 7.569, 0.74)
  const deep = move(7.699, 8.326, 1.54)
  const sent = w.shape({ id: 'sent', parent: first, image: 'assets/sent.png', w: 180, h: 46, opacity: 0 })
  sent.add({
    x: (t) => -42 + 107 * flight(t) + 18 * lift(t, 3.11, 0.19),
    y: (t) => -67 * flight(t) - 37 * reply(t),
    scale: (t) => 0.157 * lift(t, 3.013, 0.239),
    opacity: move(press, press + 0.081),
    rz: (t) => -5 * lift(t, 3.028, 0.208),
  })
  first.add({ y: (t) => 302 * clear(t), blur: (t) => 8 * clear(t), opacity: (t) => -move(4.214, 4.442)(t) })
  const blueMsg = w.shape({ id: 'blue', parent: outgoing, image: 'assets/blue.png', w: 136, h: 47, opacity: 0 })
  blueMsg.add({
    x: (t) => -68 + 140 * blueFlight(t),
    y: (t) => 34 - 64 * blueFlight(t) - 24 * response(t),
    opacity: move(enter, enter + 0.086),
    rz: (t) => 3 * lift(t, 6.723, 0.18),
    scale: (t) => 0.15 * lift(t, 6.743, 0.195),
  })
  const read = (parent: Actor, name: string, x: number, y: number, at: number) => {
    const receipt = w.group({ parent, x, y, opacity: 0 })
    const got = w.shape({ id: name + 'delivered', parent: receipt, w: 60, h: 14, x: 12, image: 'assets/delivered.png' })
    const read = w.shape({ id: name + 'read', parent: receipt, w: 84, h: 14, image: 'assets/read.png', opacity: 0, y: -4 })
    const rise = move(at - 0.03, at + 0.116, 0.8)
    const swap = move(at + 0.124, at + 0.17)
    receipt.add({ y: (t) => -5 + 5 * rise(t), opacity: rise })
    got.add({ opacity: (t) => -swap(t) })
    read.add({ y: (t) => 4 * move(at + 0.165, at + 0.31)(t), opacity: move(at + 0.166, at + 0.281) })
    return receipt
  }
  read(first, '', 107, -34, 3.241).add({ y: (t) => -37 * reply(t) })
  read(outgoing, 'change-', 92, 4, 6.932).add({ y: (t) => -24 * response(t) })
  const answer = (parent: Actor, name: string, x: number, y: number, width: number, from: number, to: number) => {
    const answer = w.group({ parent, x, y, opacity: 0 })
    const show = move(from, from + 0.15, 0.52)
    const open = move(to, to + 0.16, 0.7)
    const dots = w.shape({ parent: answer, w: 70, h: 45, radius: 22.5, fill: '#e9e9ec' })
    answer.add({ x: (t) => -9 * (1 - show(t)), y: (t) => 13 * (1 - show(t)), scale: (t) => -0.46 * (1 - show(t)), opacity: show })
    dots.add({ w: (t) => (width - 70) * open(t), x: (t) => (width / 2 - 35) * open(t), opacity: (t) => -move(to + 0.072, to + 0.169)(t) })
    for (let i = -1; i <= 1; i++) {
      const phase = (t: number) => lift(t, from + 0.18 + i * 0.123, 0.294)
      const dot = w.shape({ parent: dots, x: 16 * i, y: 2, w: 9, h: 9, radius: 4.5, fill: '#b6b8bd' })
      dot.add({ y: (t) => -5 * phase(t), opacity: (t) => -move(to - 0.015, to + 0.049)(t) })
      dot.to({ fill: '#65676b' }, { at: from + 0.04 + i * 0.117, time: 0.24 })
    }
    const line = w.shape({ id: name, parent: answer, x: width / 2 - 35, w: width, h: 46, image: 'assets/' + name + '.png', opacity: 0 })
    line.add({ opacity: open, y: (t) => 4 * (1 - open(t)), blur: (t) => 2 * (1 - open(t)) })
    w.cue(to + 0.047, 'notification-message-in-soft', { on: line, gain: -3 })
  }
  answer(first, 'reply', -101, -20, 75, 3.425, 3.767)
  outgoing.add({ opacity: (t) => -move(7.231, 7.507)(t), blur: (t) => 6 * move(7.17, 7.43)(t), y: (t) => -126 * move(7.189, 7.63)(t) })
  answer(follow, 'yes', -102, 31, 105, 7.031, 7.281)
  const busy = w.shape({ id: 'working', parent: chat, image: 'assets/working.png', w: 175, h: 119, order: 1, opacity: 0 })
  const work = move(3.847, 4.356, 0.717)
  const lead = move(4.222, 4.685, 0.728)
  const tuck = move(5.48, 6.06, 0.73)
  busy.add({
    y: (t) => -221 + 73 * work(t) + w.pick(101, 41, 38) * lead(t) + w.pick(14, 43, 35) * tuck(t) - 68 * blueFlight(t),
    opacity: (t) => work(t) - move(7.233, 7.474)(t),
    scale: (t) => -0.17 * (1 - work(t)) + 0.32 * lead(t) - 0.28 * tuck(t),
    blur: (t) => 5 * (1 - work(t)) + 0.44 * lift(t, 6.202, 0.7) + 3 * deep(t),
  })
  follow.add({ opacity: (t) => -move(8.057, 8.32)(t), y: (t) => -7 * deep(t) })
  w.cue(3.16, 'notification-message-out-soft', { on: sent, gain: -4 })
  w.cue(6.828, 'notification-message-out-soft', { on: blueMsg, gain: -4 })
}

function interrupt(w: World) {
  const wave = w.shape({
    w: 3900,
    h: 3900,
    radius: 1950,
    fill: '#062ecc',
    order: -1,
    opacity: 0,
    uniforms: { turns: 0 },
    shader: `
  vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
    vec2 q=p+vec2(1130.,710.);
    float radius=length(q);
    float f=.42+.28*sin(atan(q.y,q.x)*4.+turns);
    float s=sin(radius*.773+.065*sin(radius*.87));
    float n=hash21(floor(p*1.15))-.5;
    return vec4(c.rgb+vec3(.04,.16,.29)*(f+s*.081+sin(radius*.028)*.06)+n*.055,1.);
  }`,
  })
  const sweep = move(4.234, 4.745, 0.758)
  const fade = move(5.84, 6.79, 1.15)
  wave.add({
    y: (t) => 3217 * (1 - sweep(t)) - 3404 * fade(t),
    x: (t) => 1458 * (1 - sweep(t)) + 329 * fade(t),
    turns: (t) => 0.86 * t,
    opacity: (t) => ramp(4.235, 4.26)(t) - ramp(6.76, 6.81)(t),
  })
  const line = w.group({ id: 'aside', y: w.pick(131, 44, 71), scale: w.pick(1.22, 1.15, 1), opacity: 0 })
  const top = w.text('One more', { id: 'one', parent: line, font: 'face', size: 201, tracking: -0.041, wght: 537, wdth: 92, color: '#ffffff' })
  const last = w.text('thing.', { id: 'thing', parent: line, font: 'cut', size: 249, wght: 522, opsz: 83, tracking: -0.064, color: blue })
  const split = w.pick(false, true, true)
  const span = top.size(0)[0] + last.size(0)[0] + 44
  top.set({ x: split ? 0 : (top.size(0)[0] - span) / 2, y: split ? -78 : 0 }, 0)
  last.set({ x: split ? -14 : (span - last.size(0)[0]) / 2, y: split ? 109 : -4 }, 0)
  const enter = move(4.345, 4.827, 0.57)
  const leave = move(5.382, 5.848, 1.05)
  line.add({
    opacity: (t) => move(4.346, 4.49)(t) - move(5.56, 5.72)(t),
    scale: (t) => 0.4 * (1 - enter(t)) - 0.062 * enter(t) + 0.86 * leave(t),
    y: (t) => 167 * (1 - enter(t)) - 302 * leave(t),
  })
  top.glyphs
    .set({ x: (e) => (e.u - 0.5) * 99, y: (e) => -194 + 85 * e.u, blur: 28, opacity: 0, rz: (e) => 11 * e.u }, 0)
    .to({ x: 0, y: 0, blur: 0, opacity: 1, rz: 0 }, { at: (e) => 4.356 + 0.137 * e.u, time: 0.347, front: 0.24 })
    .to({ x: (e) => -360 + 109 * e.u, y: -153, blur: 34, opacity: 0 }, { at: (e) => 5.356 + 0.13 * e.u, time: 0.303, front: 0.13 })
  last.glyphs
    .set({ rz: 26, ry: 48, x: (e) => 182 + 165 * e.u, y: (e) => 242 - 105 * e.u, blur: 18, opacity: 0 }, 0)
    .to({ rz: 0, ry: 0, x: 0, y: 0, blur: 0, opacity: 1 }, { at: (e) => 4.53 + 0.126 * e.u, time: 0.371, front: 0.33 })
    .to({ x: 380, y: -76, blur: 19, opacity: 0 }, { at: (e) => 5.383 + 0.122 * (1 - e.u), time: 0.293, front: 0.04 })
  w.cue(4.488, 'swish-medium', { gain: -1 })
  w.cue(5.568, 'zip-out-soft', { gain: -2 })
}

function delivery(w: World, deck: Actor, disc: Actor, chatScale: number) {
  const unit = w.pick(3.03, 3.175, 2.862)
  const size = w.pick(0.822, 0.91, 0.622)
  const right = w.pick(363, 27, 174)
  const left = w.pick(-279, -14, -153)
  const high = w.pick(0, -392, -104)
  const low = w.pick(0, 164, 68)
  const uncover = move(7.923, 8.39, 0.9)
  const view = move(8.071, 8.856, 0.9)
  const pull = move(8.747, 9.575, 0.61)
  const pop = move(9.117, 9.797, 0.641)
  const fold = move(10.03, 10.623, 0.78)
  const returnLP = move(10.012, 10.454, 1.05)
  const depart = move(12.133, 12.733, 1.38)
  const spill = move(12.141, 12.753, 0.732)
  const fan = move(12.461, 13.146, 0.75)
  const jacketSize = w.pick(2.18, 1.85, 1.55)
  const iris = { w: 3580, h: 3580, radius: 1790, x: -51 * chatScale, y: 36 * chatScale, scale: 0.001 }
  const mask = w.shape({ ...iris, hidden: true })
  const rim = w.shape({ ...iris, id: 'rim', order: 2, fill: '#092c79', opacity: 0 })
  rim.add({
    scale: (t) => 1.019 * uncover(t),
    x: (t) => 51 * chatScale * uncover(t),
    y: (t) => -36 * chatScale * uncover(t),
    opacity: (t) => move(7.911, 7.935)(t) - move(8.23, 8.36)(t),
  })
  mask.add({ scale: uncover, x: (t) => 51 * chatScale * uncover(t), y: (t) => -36 * chatScale * uncover(t) })
  const packageArt = w.group({ id: 'cover', order: 3, clip: mask, opacity: 0 })
  packageArt.to({ opacity: 1 }, { at: 7.903, time: 0.081, front: 0 }).set({ opacity: 0 }, 12.82)
  packageArt.add({
    x: (t) => 225 * (1 - view(t)) + left * pop(t) + (-32 * unit - left) * fold(t) - 1993 * depart(t),
    y: (t) => -478 * (1 - view(t)) + 310 * (view(t) - pull(t)) + low * pop(t) - low * fold(t) + 284 * depart(t),
    ry: (t) => -8.1 * lift(t, 9.152, 0.497) + 11.4 * lift(t, 10.217, 0.402) - 34 * depart(t),
    rz: (t) => -34 * (1 - view(t)) - 6.1 * pull(t) + 6.1 * fold(t) - 27 * depart(t),
    scale: (t) => 3.26 + (jacketSize - 4.26) * view(t) + (size - jacketSize) * pull(t) + (0.2 * unit - size) * fold(t) + 0.51 * depart(t),
  })
  const { card, title } = art(w, packageArt)
  card.add({ radius: (t) => 100 * fold(t) - 98 * depart(t), orbit: (t) => 0.133 * (1 - view(t)), elev: (t) => -32 * fold(t) + 39 * depart(t) })
  title.glyphs
    .set({ rz: (e) => -32 + 28 * e.u, y: (e) => -360 - 182 * e.u, x: (e) => -111 + 157 * e.u, blur: 33 }, 0)
    .to({ rz: 0, x: 0, y: 0, blur: 0 }, { at: (e) => 8.299 + 0.165 * e.u, time: 0.477, front: 0.194 })
  const swoop = (t: number) => pop(t) - returnLP(t)
  const prop = w.pick(0.821, 0.877, 0.627)
  deck.add(
    {
      scale: (t) => prop - 1 + (0.19 * unit - prop) * fold(t) + (0.94 - 0.19 * unit) * spill(t) - 0.774 * fan(t),
      x: (t) => left * pull(t) + (right - left) * swoop(t) + (-32 * unit - left) * fold(t) + 32 * unit * spill(t),
      y: (t) => low * pull(t) + (high - low) * swoop(t) - low * fold(t) + 114 * lift(t, 12.341, 0.28),
      rz: (t) => -89 + 91 * pop(t) + 42 * (t - 9.625) - 163 * move(10.545, 12.154)(t) + 111 * spill(t) + 83 * fan(t),
      rx: (t) => -16 * lift(t, 12.421, 0.334),
      opacity: (t) => -1 + move(9.021, 9.314)(t) - move(10.276, 10.499)(t) + move(12.098, 12.164)(t) - move(12.991, 13.202)(t),
    },
    (t) => (t >= 7 ? 1 : 0),
  )
  disc.add({ elev: (t) => -18 * move(12.51, 12.984)(t) })
  disc.family().add({ opacity: (t) => -move(12.413, 12.641)(t) })
  w.cue(8.092, 'reverse-whoosh-medium-soft', { gain: 0 })
  w.cue(8.361, 'impact-deep-soft', { gain: 2 })
  w.cue(8.879, 'swipe-medium-soft', { gain: 0 })
  w.cue(9.136, 'foley-paper-slide', { on: disc, gain: -3 })
  w.cue(9.578, 'foley-card-touch', { on: card, gain: 3 })
  w.cue(10.053, 'foley-card-slide', { gain: -2 })
  w.cue(12.156, 'foley-paper-slide', { gain: -3 })
  w.cue(12.509, 'whoosh-fast-soft', { gain: -2 })
  react(w, unit, card)
}

function react(w: World, unit: number, card: Actor) {
  const host = w.group({ id: 'thread', scale: unit, order: 4, opacity: 0 })
  const lead = w.shape({ parent: host, x: -79.5, y: -131, w: 105, h: 46, image: 'assets/yes.png', opacity: 0 })
  const actions = w.shape({ id: 'actions', parent: host, x: 105, w: 62, h: 31, image: 'assets/actions.png', opacity: 0 })
  const active = w.shape({ id: 'active', parent: host, x: 105, w: 62, h: 31, image: 'assets/active.png', opacity: 0 })
  const badge = w.shape({ id: 'badge', parent: card, x: 380, y: 380, w: 280, h: 285, image: 'assets/badge.png', opacity: 0 })
  const menu = w.group({ id: 'menu', parent: host, x: -132, y: 106, opacity: 0 })
  w.shape({ id: 'picker', parent: menu, x: 143, y: 23, w: 378, h: 139, image: 'assets/picker.png' })
  const heart = w.shape({ id: 'heart', parent: menu, x: 63, y: 23, w: 38, h: 39, image: 'assets/heart.png' })
  const cursor = pointer(w, { id: 'react', parent: host, order: 1, kind: 'arrow', size: 24, strokeWidth: 1.34, fill: ink, elev: 2, opacity: 0 })
  const on = w.beat(23)
  const choose = w.beat(25)
  const aim = move(10.31, 10.751, 1.082)
  const tap = move(on - 0.067, on + 0.031)
  const letGo = move(on + 0.077, on + 0.173)
  const reach = move(10.93, 11.586, 1.042)
  const hit = move(choose - 0.105, choose)
  const up = move(choose + 0.059, choose + 0.174)
  const tail = move(choose + 0.084, 12.229, 1.4)
  const show = move(10.899, 11.166, 0.535)
  const close = move(choose + 0.054, choose + 0.194, 1.04)
  const pin = move(choose + 0.077, choose + 0.346, 0.651)
  const zoom = move(10.527, 10.962, 1.18)
  const pan = move(10.961, 11.608, 0.748)
  const look = move(11.826, 12.178, 0.853)
  const release = move(12.128, 12.647)
  const target = (t: number) => zoom(t) - pan(t)
  const land = (t: number) => pan(t) - look(t)
  const done = (t: number) => look(t) - release(t)
  host.add({ opacity: (t) => move(10.187, 10.506)(t) - move(12.183, 12.397)(t) })
  lead.add({ opacity: (t) => move(10.221, 10.478)(t) - move(10.666, 10.863)(t), y: (t) => -64 * (1 - move(10.198, 10.58)(t)) })
  const button = move(10.487, 10.612)
  const selected = move(on - 0.04, on + 0.041)
  const hide = move(11.059, 11.354)
  actions.add({ opacity: (t) => button(t) - selected(t) })
  active.add({ opacity: (t) => selected(t) - hide(t) })
  menu.add({ opacity: (t) => show(t) - close(t), scale: (t) => -0.153 * (1 - show(t)) - 0.13 * close(t), y: (t) => -5 * (1 - show(t)) - 4 * close(t) })
  heart.add({ scale: (t) => 0.25 * move(11.448, 11.601)(t) - 0.195 * hit(t) })
  badge.add({ opacity: pin, scale: (t) => -0.44 * (1 - pin(t)) + 0.071 * lift(t, 11.994, 0.131) })
  cursor.add({
    x: (t) => -42 + 134 * aim(t) - 155 * reach(t) + 24 * lift(t, 11.17, 0.27) + 44 * tail(t),
    y: (t) => 135 - 132 * aim(t) + 133 * reach(t) + 27 * lift(t, 11.19, 0.287) + 138 * tail(t),
    rz: (t) => 5 - 13 * lift(t, 11.301, 0.361) + 13 * tail(t),
    pressure: (t) => tap(t) - letGo(t) + hit(t) - up(t),
    opacity: (t) => move(10.391, 10.491)(t) - move(11.936, 12.171)(t),
  })
  w.camera.add({
    x: (t) => unit * (62 * target(t) - 36 * land(t) + 35 * done(t)),
    y: (t) => unit * (24 * target(t) + 120 * land(t) + 67 * done(t) - 20 * lift(t, 10.445, 0.314)) + w.pick(0, 77, 0) * (zoom(t) - release(t)),
    rz: (t) => 2.9 * target(t) - 4.6 * land(t) + 6.11 * done(t),
    zoom: (t) => w.pick(0.95, 0.801, 0.739) * target(t) + w.pick(1.26, 1.632, 1.227) * land(t) + 0.553 * done(t),
  })
  w.cue(on, 'click-mouse-medium', { on: cursor, gain: 3 })
  w.cue(on + 0.126, 'click-hover-soft', { on: active, gain: 1 })
  w.cue(choose, 'click-clip-soft', { on: heart, gain: 2 })
  w.cue(choose + 0.115, 'pop-small-in', { on: badge, gain: -1 })
}

function logo(w: World) {
  const stage = w.group({ id: 'imprint-end', order: -2, opacity: 0 })
  const fan = move(12.461, 13.146, 0.75)
  stage.add({ opacity: move(12.48, 12.627), rz: (t) => -32 * (1 - fan(t)) })
  const brand = w.group({ id: 'brand', parent: stage })
  const capsule = w.shape({ id: 'mark', parent: brand, w: 1135.79, h: 830, radius: 415, fill: blue, order: -1, opacity: 0 })
  const flat = move(12.991, 13.202)
  const round = move(12.789, 13.353, 0.629)
  const settle = move(13.164, 13.83, 0.763)
  const size = w.pick(0.251, 0.226, 0.187)
  const gap = w.pick(-434, 0, -311)
  const row = w.pick(-42, -272, -33)
  capsule.add({ opacity: round, scale: (t) => -0.81 * (1 - round(t)), sx: (t) => 0.412 * (1 - round(t)) })
  brand.add({ scale: (t) => -(1 - size) * settle(t), x: (t) => gap * settle(t), y: (t) => row * settle(t) })
  for (const side of [-1, 0, 1]) {
    const shape = w.shape({ parent: brand, w: 166, h: 166, radius: 83, fill: ink })
    shape.add({
      x: (t) => side * (218.421 * fan(t) + 154 * lift(t, 12.798, 0.375)),
      y: (t) => -side * 133 * lift(t, 12.704, 0.367),
      scale: (t) => 2.81 * (1 - fan(t)),
      opacity: (t) => (side === 0 ? move(12.79, 12.923)(t) - 1 : 0),
    })
    if (side !== 0) {
      const token = w.shape({ parent: shape, w: 1000, h: 1000, radius: 500, scale: 0.166, shader: vinyl, uniforms: { spin: 0 } })
      token.add({ rz: (t) => side * 90 * (t - 13), spin: (t) => side * t, opacity: (t) => -flat(t) })
    }
  }
  const signature = w.group({ order: 2, scale: w.pick(1, 0.858, 0.684), x: w.pick(158, 0, 114), y: w.pick(-44, -4, -33) })
  const name = w.text('agentica', { id: 'name', parent: signature, font: 'face', size: 217, wght: 665, wdth: 96, tracking: -0.047, color: ink })
  const line = w.text('Your personal agent', {
    id: 'agent',
    parent: signature,
    font: 'face',
    size: w.pick(65, 73, 70),
    wght: 465,
    tracking: -0.03,
    color: '#39434f',
    y: 211,
    x: w.pick(-158, 0, -166),
  })
  name.glyphs
    .set({ x: (e) => 184 + 53 * e.u, blur: 23, ry: 54, opacity: 0 }, 0)
    .to({ x: 0, ry: 0, blur: 0, opacity: 1 }, { at: (e) => 13.541 + 0.171 * e.u, time: 0.431, front: 0.24 })
  line.glyphs
    .set({ y: (e) => 59 + 18 * e.u, blur: 13, opacity: 0 }, 0)
    .to({ y: 0, blur: 0, opacity: 1 }, { at: (e) => 13.754 + 0.175 * e.u, time: 0.382, front: 0.189 })
  w.cue(12.762, 'mechanical-slider-light', { gain: -4 })
  w.cue(13.115, 'impact-light-soft', { gain: 1 })
  w.cue(13.421, 'swish-soft', { gain: -3 })
}

export default film(
  {
    title: 'agentica, Side A',
    duration: 15,
    fps: 60,
    seed: 'side-a',
    ground: paper,
    character: { arrive: 0.37, bounce: 0.008, front: 0.57, irregular: 0.106, mass: 0.21, phase: 0.4, ambient: 0.56 },
    fonts: { face: 'monasans', cut: 'playfair-italic' },
    grid: 'grid.json',
    mode: 'continuous',
    density: 4,
    beats,
  },
  (w) => {
    w.camera.set({ grain: 0.022, shutter: 0.438 }, 0)
    const unit = w.pick(4.34, 2.785, 2.664)
    const push = move(2.23, 2.741, 0.85)
    const retreat = move(2.84, 3.44, 0.65)
    const tight = move(3.076, 3.72, 0.711)
    const back = move(3.883, 4.35, 1.2)
    const adjust = move(5.408, 5.994, 0.76)
    const relax = move(6.33, 6.887, 0.76)
    const read = move(6.754, 7.12)
    const listen = move(7.17, 7.682, 0.87)
    const plunge = move(7.738, 8.42, 1.64)
    const close = (t: number) => push(t) - retreat(t)
    const dip = (t: number) => tight(t) - back(t)
    const edit = (t: number) => adjust(t) - relax(t)
    const base = (t: number) => listen(t) - plunge(t)
    const rate = w.pick(2.23, 3.31, 3.37)
    w.camera.add({
      x: (t) =>
        unit * (144 * (1 - 1 / (1 + rate * close(t))) * (1 + 1 / rate) + 9 * dip(t) - w.pick(10, 0, 1.5) * edit(t) + 13 * (read(t) - listen(t)) - 81 * base(t)),
      y: (t) => unit * (-61 * dip(t) + 25 * edit(t) - 29 * (read(t) - listen(t)) + 26 * base(t)) + w.pick(0, 73, 0) * (1 - plunge(t)),
      zoom: (t) =>
        0.056 * lift(t, 5.359, 1.08) + rate * close(t) + 0.24 * dip(t) + w.pick(0.08, 0.014, 0.055) * edit(t) + 0.196 * (read(t) - listen(t)) + 0.928 * base(t),
      rz: (t) => 6 * close(t) - 3.3 * dip(t) + 2 * (read(t) - listen(t)) - 4.3 * base(t),
    })
    accent(w.camera, { at: 2.495, span: 0.19, by: { shutter: 0.22 } })
    const chat = w.group({ scale: unit, order: 2 })
    compose(w, chat)
    transcript(w, chat)
    interrupt(w)
    const deck = w.group({ id: 'turntable', order: -1 })
    const disc = lp(w, deck)
    const approach = move(-0.1, 0.382, 0.618)
    const groove = move(0.863, 1.62, 0.574)
    const pull = move(2.741, 3.343, 0.981)
    const settling = move(1.43, 2.625)
    deck.add(
      {
        scale: (t) => 3.93 - 2.14 * approach(t) + w.pick(3.84, 4.01, 3.1) * groove(t) - 0.31 * settling(t),
        y: (t) => 109 - 110 * approach(t) - w.pick(1650, 1848, 1399) * groove(t) + 120 * settling(t) - 3120 * pull(t),
        x: (t) => 170 * (1 - approach(t)) - w.pick(1097, 555, 930) * groove(t) + 180 * settling(t) + 1311 * pull(t),
        rz: (t) => -58 + 41 * approach(t) + 14 * t + 134 * groove(t) + 137 * settling(t),
        rx: (t) => 13 * (1 - approach(t)) - 5 * groove(t),
        opacity: (t) => -move(3.04, 3.29)(t),
      },
      (t) => (t < 7 ? 1 : 0),
    )
    disc.add({ spin: (t) => (deck.num('rz', t) * Math.PI) / 180 + 0.376 * t })
    delivery(w, deck, disc, unit)
    logo(w)
  },
)
