import { film, keystrokes, ramp, type Actor, type World } from '../../engine/index.ts'
import { pointer } from '../../engine/pointer.ts'
import beats from './beats.json' with { type: 'json' }

const sun = `
vec3 horizon(vec2 q){
  float warm = daylight;
  vec3 edge = mix(vec3(.23,.48,.72),vec3(1.,.55,.26),warm);
  vec3 dome = mix(vec3(.016,.063,.218),vec3(.17,.34,.66),warm);
  vec3 air = mix(dome,edge,exp(-max(0.,q.y)*5.4));
  float d = distance(q,vec2(solarX,solarY));
  air += vec3(.7,.53,.31)*exp(-d*6.5)*warm;
  air += vec3(.43,.63,.88)*exp(-d*8.)*(1.-warm);
  return air;
}
`
const air =
  sun +
  `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 q = vec2(p.x,level-p.y)/focal;
  vec3 sky = horizon(q);
  vec2 clouds = vec2(q.x*2.7+wind*.017, q.y*23.);
  float veil = smoothstep(.32,.76,fbm(clouds+fbm(clouds*.42)));
  sky = mix(sky, sky*vec3(.96,.84,.92)+vec3(.11,.07,.08),veil*.78);
  float d = distance(q,vec2(solarX,solarY));
  sky += vec3(1.,1.,.92)*(.55+(1.-smoothstep(.047,.048,d))) * exp(-max(0.,d-.047)*57.);
  vec2 point=turn(wind*.017)*vec2(q.x,q.y-.47)*53.;
  vec2 off=hash22(floor(point))*.8+.1;
  float star=exp(-dot(fract(point)-off,fract(point)-off)*490.);
  sky += star*pow(off.y,3.)*smoothstep(.15,.6,q.y)*(1.-daylight);
  return vec4(sky,1.);
}
`
const sea =
  sun +
  `
float surface(vec2 q,float s){
  return .38*sin(q.y*.72+s+q.x*.11+.33*sin(q.x*.69+s*.4))
   +.16*sin(q.y*1.31+s*1.27-q.x*.42)
   +.079*sin(q.x*1.38+q.y*2.8+s*2.17)
   +.054*sin(q.y*4.02+s*2.3-q.x*.66);
}
vec2 ripples(vec2 q,float s,float reach){
  vec2 total=vec2(0.);
  vec2 direction=vec2(.64,.768);
  float a=.145;
  float f=5.4;
  for(int k=0;k<14;k++){
    float v = dot(q,direction)*f+s*sqrt(f)*1.21;
    float slope = cos(v)*exp(sin(v)-1.);
    total += a*slope*direction*min(1.,32./(reach*sqrt(f)));
    q += direction*slope*.92/f;
    direction=mat2(-.903,.4297,-.4297,-.903)*direction;
    f*=1.58;
    a*=.936;
  }
  return total;
}
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 q = vec2(p.x, level-p.y)/focal;
  if(q.y>0.)return vec4(0.);
  float s=wind;
  vec2 dir=vec2(q.x,1.);
  vec2 here=vec2(s*.14,s*.37);
  float reach=max(-q.y,.0001);
  float near=(altitude-.68)/reach, far=(altitude+.68)/reach;

  float span=(far-near)/22.;
  far=near;
  for(int j=0;j<22;j++){
    far+=span;
    if(altitude-reach*far<surface(here+dir*far,s)) break;
  }
  near=far-span;
  for(int i=0;i<10;i++){
    float m=mix(near,far,.5);
    if(altitude-reach*m>surface(here+dir*m,s)) near=m;
    else far=m;
  }
  vec2 site=here+dir*near;
  float height=surface(site,s);
  vec2 slope=vec2(surface(site+vec2(.014,0),s),surface(site+vec2(0,.014),s))-height;
  slope=slope/.014+ripples(site,s,near);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 view=normalize(vec3(q,1.));
  vec3 ray=reflect(view,n);
  vec3 light=normalize(vec3(solarX,solarY,1.));
  float fresnel=pow(1.-clamp(dot(-view,n),0.,1.),4.);
  float rim=pow(max(0.,dot(ray,light)),74.);
  float shine=pow(max(0.,dot(ray,light)),1790.);
  vec3 depth=mix(vec3(.005,.027,.09),vec3(.03,.14,.23),daylight);
  vec3 ocean=depth+vec3(.015,.099,.123)*max(0.,height+.19);
  vec3 reflected=horizon(ray.xy);
  ocean=mix(ocean,reflected, (.24+.69*fresnel)*smoothstep(-.08,.19,ray.y));
  ocean+=mix(vec3(.36,.63,.92),vec3(1.,.61,.28),daylight)*(.86*rim+3.7*shine);
  ocean=mix(ocean,horizon(vec2(q.x,0.))*.76,1.-exp(-near*.004));
  float shade=smoothstep(51.,53.,t)*smoothstep(27.,96.,p.y-level);
  ocean=mix(ocean,.54*ocean/(.51+ocean),shade);
  return vec4(ocean,1.);
}
`

const pixels = {
  surf: [452, 80],
  send: [38, 38],
  hover: [38, 38],
  blank: [452, 80],
  busy: [367, 80],
  calendar: [367, 80],
  time: [339, 80],
  start: [339, 46],
  delivered: [64, 18],
  read: [94, 18],
  add: [225, 46],
  agree: [237, 46],
  sleep: [282, 46],
  answer: [133, 46],
  stamp: [94, 17],
  forecast: [186, 46],
  meeting: [205, 46],
  length: [199, 46],
  drive: [255, 46],
  water: [221, 46],
  working: [145, 77],
  wait: [165, 77],
  okay: [178, 77],
  thinking: [145, 77],
  poll: [336, 311],
  voted: [336, 311],
  submit: [68, 37],
  schedule: [272, 213],
  permit: [116, 39],
  allowed: [272, 155],
}

function ease(from: number, to: number, t: number) {
  const k = ramp(from, to)(t)
  return k * k * (3 - 2 * k)
}

function write(w: World, field: Actor, message: string, ends: number[], from: number, to: number, day: boolean) {
  const marks = keystrokes(message, 0, 1, message)
  const x = -field.num('w', 0) / 2 + 67
  const ink = day ? '#ffffff' : '#1c1c1e'
  const mask = w.shape({ parent: field, ax: 0, w: ends.at(-1)! + 3, h: 27, fill: ink })
  const pen = w.shape({ parent: field, w: 1.65, h: 21, fill: day ? '#3777e6' : '#6ea8ff', radius: 0.6, x, opacity: 0 })
  for (const [i, end] of ends.entries()) {
    const t = from + (marks[i] * (to - from)) / marks.at(-1)!
    mask.set({ x: x + end, w: ends.at(-1)! + 3 - end }, t)
    pen.set({ x: x + end + 0.4, opacity: 1 }, t)
    if (message[i] === ' ') w.cue(t, 'keyboard-space-soft', { gain: -9.5, on: pen, rate: 0.948 })
    else if (i % 2 === 0)
      w.cue(t, i % 3 === 0 ? 'keyboard-letter-firm' : 'keyboard-letter-soft', {
        gain: -10.5 + (i % 5) * 0.45,
        on: pen,
        rate: 0.94 + (i % 7) * 0.019,
      })
  }
  mask.set({ x }, 0).set({ opacity: 0 }, to)
  pen.to({ opacity: 0 }, { at: to + 0.23, time: 0.14 })
}

export default film(
  {
    title: 'Dawn patrol',
    duration: 60,
    fps: 60,
    seed: 'piha-six',
    ground: '#030407',
    character: { arrive: 0.44, bounce: 0.02, front: 0.44, irregular: 0.095, mass: 0.4, phase: 0.5, ambient: 0.5 },
    fonts: { news: 'librecasloncondensed-italic', text: 'zalandosans', clock: 'bigshoulders' },
    grid: 'grid.json',
    mode: 'continuous',
    density: 4,
    beats,
    cuts: [7.502, 11.33, 15.46, 19.69, 21.57, 28.185, 48.78],
  },
  (w) => {
    const [W, H] = w.frame
    const white = '#fbfbfa',
      pale = '#cee5ff',
      dark = '#0d0d0d',
      blue = '#215ab0'
    const field = (key: keyof typeof pixels, parent: Actor, props: Record<string, number | string> = {}) => {
      const [width, height] = pixels[key]
      return w.shape({ id: key, image: 'assets/' + key + '.png', w: width, h: height, parent, ...props })
    }
    const shadow = `
 vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 d=min(uv,1.-uv);
  c.a*=smoothstep(0.,.15,d.y)*smoothstep(0.,.033,d.x);
  return c;
 }`
    const dispatch = (
      key: 'start' | 'add' | 'length',
      input: Actor,
      parent: Actor,
      fromX: number,
      fromY: number,
      x: number,
      y: number,
      t: number
    ) => {
      input.set({ opacity: 0 }, t)
      const bubble = w.group({ id: key + '-sent', parent, opacity: 0, x: fromX, y: fromY })
      bubble.set({ opacity: 1 }, t).to({ x, y }, { at: t, time: 0.52, front: 0.085 })
      w.shape({
        parent: bubble,
        w: pixels[key][0] + 80,
        h: 47,
        radius: 24,
        fill: key === 'length' ? white : '#1c1c1e',
        x: -fromX,
        smooth: 0,
      })
        .to({ x: 0, w: pixels[key][0] - 5, h: 41 }, { at: t, time: 0.24, front: 0 })
        .to({ opacity: 0 }, { at: t + 0.12, time: 0.11 })
      field(key, bubble)
      return bubble
    }
    const horizon = w.group({ id: 'pacific', isolate: true })
    const uniforms = { daylight: 0, level: 0, focal: 1570, solarX: 0, solarY: 0, wind: 0, altitude: 0.89 }
    const sky = w.shape({ id: 'sky', parent: horizon, w: W + 8, h: H + 8, shader: air, uniforms })
    const tide = w.shape({ id: 'tide', parent: horizon, w: W + 8, h: H + 8, shader: sea, uniforms, order: 2 })
    const seaView = w.all(sky, tide)
    seaView.add({
      wind: (t) => t * 0.9 + ease(3.09, 3.9, t) * 1.85 + ease(33.4, 39.4, t) * 6,
      level: (t) =>
        w.pick(277, 300, 182) -
        ease(-0.1, 1.1, t) * 85 +
        ease(2.2, 3.5, t) * 120 -
        720 * ease(3.25, 4.3, t) +
        790 * ease(30, 33, t) -
        480 * ease(34.6, 39.4, t) +
        w.pick(284, 328, 366) * ease(49, 53, t) -
        w.pick(203, 810, 91) * (ease(5, 6.5, t) - ease(11.7, 13, t)),
      solarY: (t) =>
        0.044 -
        0.16 * ease(0.18, 0.92, t) +
        0.14 * ease(2.15, 2.93, t) -
        0.36 * ease(29, 33, t) +
        0.39 * ease(36, 40.5, t) +
        0.23 * (ease(5.2, 7.1, t) - ease(10.7, 12.5, t)),
      solarX: (t) =>
        w.pick(0.26, 0.17, 0.17) * (1 - ease(0.8, 3.6, t)) + w.pick(0.47, 0.334, 0.325) * (ease(34, 39, t) - ease(40, 44, t)),
      daylight: (t) => ease(36.8, 41, t),
      focal: (t) => 680 * (1 - ease(-0.28, 0.85, t)) + 530 * ease(2.3, 3.85, t) - 700 * ease(33, 39, t),
    })
    horizon
      .to({ opacity: 0 }, { at: 3.36, time: 1.1 })
      .set({ opacity: 0 }, 4.25)
      .to({ opacity: 0.58 }, { at: 6.19, time: 1.12, front: 0 })
      .to({ opacity: 0 }, { at: 11.14, time: 0.73, front: 0.1 })
      .set({ opacity: 0 }, 12)
      .to({ opacity: 0.61 }, { at: 30.38, time: 3.4, front: 0 })
      .to({ opacity: 1 }, { at: 37.94, time: 2 })
      .set({ opacity: 0 }, 40.79)
      .set({ opacity: 1 }, 41.69)
      .set({ opacity: 0 }, 44.92)
      .set({ opacity: 1 }, 52.32)
      .set({ opacity: 0 }, 57.39)
    w.camera
      .set({ grain: 0.039, bloom: 0.057, fringe: 0.14, vignette: 0.1, shutter: 0.54 }, 0)
      .to({ grain: 0.012, bloom: 0, vignette: 0 }, { at: 3.45, time: 0.72 })
      .to({ grain: 0.04, bloom: 0.064, vignette: 0.12 }, { at: 31.23, time: 2.1 })
      .to({ grain: 0.014, bloom: 0, vignette: 0 }, { at: 39.4, time: 1 })
      .to({ grain: 0.043, bloom: 0.058, vignette: 0.08 }, { at: 51.75, time: 1.27 })
    const opening = w.group({ id: 'question', parent: horizon, order: 1, y: w.pick(-166, -210, -174) })
    const what = w.text('What if', {
      id: 'what',
      parent: opening,
      font: 'text',
      wght: 565,
      tracking: -0.052,
      size: w.pick(212, 185, 169),
      color: white,
    })
    what.glyphs
      .set({ opacity: 0, y: (e) => 135 + 62 * e.u, blur: 12, rx: 45 }, 0)
      .to({ opacity: 1, y: 0, blur: 0, rx: 0 }, { at: (e) => 0.017 + e.u * 0.19, time: 0.5 })
    what
      .set({ scale: 1.75 }, 0)
      .to({ scale: 1 }, { at: 0.01, time: 0.84, front: 0.19 })
      .to({ y: w.pick(-171, -175, -127), scale: 0.5 }, { at: 0.62, time: 0.43, front: 0.2 })
    const surf = w.text('the surf', {
      id: 'surf-type',
      parent: opening,
      font: 'news',
      wght: 490,
      tracking: -0.008,
      size: w.pick(373, 264, 246),
      color: white,
      y: w.pick(68, 76, 54),
    })
    surf.glyphs
      .set({ y: (e) => 792 - 133 * e.u, rz: (e) => -8 * Math.sin(e.u * 2), blur: 4 }, 0)
      .to({ y: 0, rz: 0, blur: 0 }, { at: (e) => 0.665 + e.u * 0.23, time: 0.63, front: 0.1 })
    opening.add({ scale: (t) => 0.064 * ease(1, 1.94, t) })
    opening.to({ y: -H * 0.72, scale: 0.57, blur: 7 }, { at: 2.18, time: 0.55, front: 0.11 })
    const icon = w.group({ order: 3, id: 'mark', scale: 0, opacity: 0, y: w.pick(379, 465, 376) })
    const shell = w.shape({ id: 'icon', parent: icon, w: 1040, h: 236, radius: 118, smooth: 0, fill: pale })
    const texted = w.text('texted you?', {
      id: 'texted',
      parent: icon,
      font: 'text',
      size: 161,
      wght: 524,
      tracking: -0.056,
      color: dark,
      y: -6,
    })
    icon
      .set({ scale: 0.09, opacity: 1 }, 1.87)
      .to({ scale: w.pick(0.88, 0.76, 0.7), y: w.pick(348, 349, 324) }, { at: 1.87, time: 0.43, bounce: 0.145 })
      .to({ y: w.pick(-28, -67, -24), scale: w.pick(1.12, 0.88, 0.87) }, { at: 2.22, time: w.pick(0.71, 0.55, 0.71), front: 0.045 })
      .to({ scale: w.pick(0.72, 0.62, 0.61) }, { at: 3.36, time: 0.49 })
    shell.to({ w: 327.58, radius: 120 }, { at: 3.25, time: 0.61, front: 0.06 })
    texted.glyphs.to({ y: -35, blur: 13, opacity: 0 }, { at: (e) => 3.06 + 0.18 * e.u, time: 0.29 })
    const dots = [-1, 0, 1].map((k, i) => {
      const dot = w.shape({
        id: 'dark-dot' + i,
        parent: icon,
        w: 47.88,
        h: 47.88,
        radius: 24,
        x: k * 63,
        scale: 0,
        fill: dark,
      })
      return dot.to({ scale: 1 }, { at: 3.32 + i * 0.095, time: 0.32, bounce: 0.24 })
    })
    const brand = w.text('agentica', {
      id: 'brand',
      font: 'text',
      wght: 594,
      size: w.pick(187, 176, 142),
      tracking: -0.052,
      color: white,
      x: w.pick(128, 0, 84),
      y: w.pick(-30, 6, -34),
      opacity: 0,
    })
    brand.set({ opacity: 1 }, 4.04)
    brand.glyphs
      .set({ x: (e) => -125 - 72 * e.u, y: 22, opacity: 0, blur: 23 }, 0)
      .to({ x: 0, y: 0, blur: 0, opacity: 1 }, { at: (e) => 4.1 + 0.27 * e.u, time: 0.46, front: 0.16 })
    icon.to(
      { x: w.pick(-376, 0, -296), y: w.pick(-13, -214, -21), scale: w.pick(0.66, 0.67, 0.5) },
      { at: 4.04, time: 0.57, front: 0.13 }
    )
    const line = w.text('Your personal agent', {
      id: 'line',
      font: 'text',
      tracking: -0.045,
      size: w.pick(67, 64, 53),
      wght: 400,
      color: pale,
      y: w.pick(167, 197, 132),
    })
    line.glyphs
      .set({ opacity: 0, y: 36 }, 0)
      .to({ opacity: 1, y: 0 }, { at: (e) => 4.99 + 0.172 * e.word + 0.05 * e.u, time: 0.51 })
    line.to({ y: w.pick(196, 232, 150) }, { at: 5.5, time: 1.8, front: 0.05 })
    line.glyphs.to({ opacity: 0, y: 61, blur: 21 }, { at: (e) => 6.23 + 0.16 * e.u, time: 0.41 })
    brand.glyphs.to({ opacity: 0, y: -117, blur: 23 }, { at: (e) => 6.43 - e.u * 0.18, time: 0.48 })
    icon.to({ x: 0, y: 0, scale: w.pick(1.56, 1.07, 1.13) }, { at: 6.31, time: 0.49, front: 0 })
    shell.to({ w: 820, h: 92, radius: 46, fill: '#1c1c1e' }, { at: 6.51, time: 0.53, front: 0.12 })
    for (const [i, dot] of dots.entries())
      dot.to({ x: [-357, -298, 360][i], scale: i === 1 ? 0 : 0.45, opacity: 0 }, { at: 6.5, time: 0.46, front: 0 })
    icon.to({ opacity: 0 }, { at: 6.88, time: 0.41 })
    w.cue(0, 'assets/swell.wav', { gain: -5 })
      .cue(37.61, 'assets/swell.wav', { gain: -3, rate: 0.92 })
      .cue(52.05, 'assets/swell.wav', { gain: -3, rate: 0.84 })
    w.cue(0.24, 'reverse-whoosh-short-soft', { gain: -10 }).cue(0.94, 'swipe-slow-soft', { gain: -5 })
    w.cue(1.91, 'pop-medium-in').cue(2.43, 'whoosh-medium-soft', { gain: -6 })
    w.cue(3.48, 'transform-shrink', { gain: -7 }).cue(3.57, 'pop-small-bubble', { gain: -4 })
    w.cue(4.21, 'swish-medium', { gain: -5 }).cue(5.37, 'foley-fabric-slide', { gain: -6 })
    w.cue(6.63, 'swipe-medium-soft', { gain: -4 })

    const lens = w.group({ order: 2, id: 'distance', scale: w.pick(3.04, 2.08, 2.2), y: w.pick(0, -49, -13) })
    const thread = w.group({ id: 'night', parent: lens })
    const dock = w.group({ id: 'dock', parent: thread, opacity: 0 })
    dock.to({ opacity: 1 }, { at: 6.79, time: 0.5, front: 0.06 })
    const blank = field('blank', dock, { shader: shadow })
    lens
      .to({ scale: w.pick(9.35, 6.5, 6.67) }, { at: 7.15, time: 0.57, front: 0.06 })
      .to({ scale: w.pick(6.6, 4.4, 4.7) }, { at: 7.84, time: 1.25, front: 0.05 })
      .to({ scale: w.pick(3.73, 2.29, 2.25) }, { at: 8.69, time: 0.78, front: 0.1 })
      .to({ scale: w.pick(4.04, 2.34, 2.42) }, { at: 9.52, time: 1.1, front: 0 })
      .to({ scale: w.pick(11.72, 10.55, 9.76) }, { at: 10.52, time: 0.55, front: 0.06 })
      .to({ scale: w.pick(3.5, 2.38, 2.36) }, { at: 11.26, time: 0.63, front: 0.22 })
      .to({ scale: w.pick(7.25, 5.52, 4.86) }, { at: 12.03, time: 0.58, front: 0.05 })
      .to({ scale: w.pick(3.2, 2.31, 2.3) }, { at: 12.89, time: 0.61, front: 0.22 })
    thread
      .to({ x: 122, ry: -8, rz: -1.8 }, { at: 7.11, time: 0.47, front: 0.19 })
      .to({ x: 61 }, { at: 7.99, time: 1.15, front: 0.035 })
      .to({ x: 0, ry: 0, rz: 0 }, { at: 8.63, time: 0.73, front: 0.11 })
      .to({ x: -167 }, { at: 10.38, time: 0.53, front: 0.04 })
      .to({ x: -26, y: 50 }, { at: 11.25, time: 0.72, front: 0.22 })
      .to({ x: -120, y: 30 }, { at: 11.93, time: 0.68, front: 0.04 })
      .to({ x: 0, y: 19 }, { at: 12.91, time: 0.47, front: 0.19 })
    const waterline = field('surf', dock, { shader: shadow, opacity: 0 })
    waterline.set({ opacity: 1 }, 7.502)
    blank.set({ opacity: 0 }, 7.502)
    write(
      w,
      waterline,
      'Check the surf at Piha every morning.',
      [
        12.8, 23, 33.1, 42.9, 52.3, 57, 62.5, 72.7, 82.7, 87.4, 96.4, 106.6, 113.1, 119.3, 123.9, 133.6, 139.1, 143.7, 154.8,
        158.8, 169, 178.6, 183.3, 192.9, 202.2, 212.3, 218.8, 228.4, 233.1, 248.4, 258.7, 265.2, 275.4, 279.4, 289.5, 300.1,
        304.8,
      ],
      7.502,
      9.89,
      false
    )
    const arrow = pointer(w, {
      id: 'arrow',
      parent: thread,
      kind: 'arrow',
      size: 24,
      elev: 3,
      strokeWidth: 1.34,
      fill: '#0d0d0d',
      x: 244,
      y: 134,
      opacity: 0,
      order: 9,
    })
    arrow
      .to({ x: 199, y: 28, opacity: 1, rz: -9 }, { at: 10.18, time: 0.65, front: 0.1 })
      .to({ x: 189, y: 2, rz: 0 }, { at: 10.66, time: 0.43, front: 0.04 })
      .to({ pressure: 1 }, { at: 11.08, time: 0.12 })
      .to({ pressure: 0 }, { at: 11.25, time: 0.16 })
      .to({ x: 260, y: 141, opacity: 0 }, { at: 11.32, time: 0.39, front: 0 })
    const send = field('send', dock, { x: 186, radius: 19, opacity: 0 })
    const hover = field('hover', dock, { x: 186, radius: 19, opacity: 0 })
    const under = w.shape({ parent: dock, x: 186, w: 40, h: 40, radius: 20, fill: '#1c1c1e', opacity: 0, order: -1 })
    under.set({ opacity: 1, order: 1 }, 10.76)
    send.set({ opacity: 1, order: 2 }, 10.76)
    hover.set({ order: 3 }, 10.76).to({ opacity: 1 }, { at: 10.79, time: 0.26 })
    w.all(send, hover).to({ scale: 0.86 }, { at: 11.08, time: 0.135 }).to({ scale: 1 }, { at: 11.25, time: 0.15 })
    const sent = dispatch('start', dock, thread, -6.5, 0, 33, -65, 11.33)
    const delivered = field('delivered', sent, { x: 133, y: 43, opacity: 0 })
    delivered.to({ opacity: 1, y: 36 }, { at: 11.54, time: 0.22 }).to({ opacity: 0 }, { at: 12.13, time: 0.15 })
    field('read', sent, { x: 118, y: 32, opacity: 0 }).to({ opacity: 1, y: 36 }, { at: 12.18, time: 0.27 })
    w.cue(7.38, 'whoosh-medium-soft', { gain: -6 }).cue(8.98, 'reverse-whoosh-short-soft', { gain: -7 })
    w.cue(10.64, 'whoosh-fast-medium', { gain: -3 }).cue(11.115, 'click-mouse-firm', { on: arrow })
    w.cue(11.25, 'notification-message-out-soft').cue(12.2, 'click-clip-soft', { gain: -2 })

    const contact = w.group({ id: 'status', parent: thread, y: -182, opacity: 0 })
    const thinking = field('thinking', contact)
    const wait = field('wait', contact, { opacity: 0 })
    contact.to({ opacity: 1, y: -137 }, { at: 12.83, time: 0.47, front: 0.07 })
    sent.to({ y: -88, scale: 0.83, blur: 5, opacity: 0 }, { at: 13.29, time: 0.52, front: 0.09 })
    thinking.to({ opacity: 0 }, { at: 13.34, time: 0.21 })
    wait.to({ opacity: 1 }, { at: 13.36, time: 0.27 })
    contact.to({ y: w.pick(-252, -185, -242) }, { at: 13.32, time: 0.5 })
    const choice = w.group({ id: 'question-card', parent: thread, x: -12, y: 236, scale: 0.87, opacity: 0, rx: -9, rz: 4.7 })
    choice.to({ y: 8, rx: 0, rz: 0, x: 0, scale: 1, opacity: 1 }, { at: 13.36, time: 0.64, front: 0.14 })
    const poll = field('poll', choice)
    field('voted', choice, { opacity: 0 }).set({ opacity: 1 }, 15.46)
    poll.set({ opacity: 0 }, 15.46)
    lens
      .to({ scale: w.pick(4.85, 3.12, 3.04) }, { at: 13.39, time: 0.69, front: 0.07 })
      .to({ scale: w.pick(8.19, 4.04, 5.85) }, { at: 14.42, time: 0.75, front: 0.055 })
      .to({ scale: w.pick(3.21, 2.88, 2.7) }, { at: 15.71, time: 0.71, front: 0.1 })
      .to({ scale: w.pick(6.63, 5.5, 4.86) }, { at: 16.66, time: 0.69, front: 0.09 })
    thread
      .to({ x: w.pick(17, 0, 0), y: w.pick(65, -4, 0) }, { at: 13.39, time: 0.66, front: 0.03 })
      .to({ x: w.pick(84, 17, 45), y: w.pick(23, 9, 1) }, { at: 14.44, time: 0.84, front: 0.15 })
      .to({ x: 2, y: -18 }, { at: 15.77, time: 0.6, front: 0.065 })
      .to({ x: w.pick(74, 68, 64), y: w.pick(-89, -106, -118) }, { at: 16.63, time: 0.57, front: 0.18 })
    arrow
      .set({ x: 172, y: 151, scale: 1.12 }, 13.51)
      .to({ x: -17, y: -76, rz: -6, opacity: 1 }, { at: 14.095, time: 0.84, front: 0.06 })
      .to({ x: -90, y: -41 }, { at: 14.61, time: 0.68, front: 0 })
      .to({ x: -115, y: -23, rz: 0 }, { at: 14.973, time: 0.38, front: 0.05 })
      .to({ pressure: 1 }, { at: 15.34, time: 0.11 })
      .to({ pressure: 0 }, { at: 15.46, time: 0.13 })
      .to({ x: -42, y: 35, rz: 9 }, { at: 15.87, time: 0.97, front: 0 })
      .to({ x: -87, y: 125, rz: -3 }, { at: 16.34, time: 0.8, front: 0.05 })
      .to({ x: -88, y: 122, rz: 0 }, { at: 16.95, time: 0.48 })
      .to({ pressure: 1 }, { at: 17.64, time: 0.125 })
      .to({ pressure: 0 }, { at: 17.82, time: 0.15 })
      .to({ y: 232, opacity: 0 }, { at: 17.87, time: 0.42 })
    w.shape({ parent: choice, x: -117, y: -32, w: 17, h: 17, radius: 9, fill: blue, opacity: 0 })
      .to({ opacity: 0.48 }, { at: 15.34, time: 0.09 })
      .to({ opacity: 0 }, { at: 15.46, time: 0.16 })
    w.shape({ parent: choice, x: -102, y: 107, w: 69, h: 38, radius: 19, fill: '#1b1b1d', opacity: 0, order: 1 }).set(
      { opacity: 1 },
      16.87
    )
    field('submit', choice, { x: -102, y: 107, radius: 19, opacity: 0, order: 2 })
      .set({ opacity: 1 }, 16.87)
      .to({ scale: 0.95 }, { at: 17.64, time: 0.12 })
      .to({ scale: 1 }, { at: 17.82, time: 0.15 })
    w.cue(13.23, 'swipe-fast-soft').cue(13.63, 'pop-large-in', { gain: -3 }).cue(14.68, 'swish-soft', { gain: -5 })
    w.cue(15.36, 'click-mouse-soft', { on: arrow }).cue(15.46, 'click-toggle-on-medium', { on: arrow })
    w.cue(16.82, 'swipe-medium-soft', { gain: -5 }).cue(17.69, 'click-button-firm', { on: arrow })
    choice.to({ opacity: 0, y: 218, scale: 0.8 }, { at: 17.86, time: 0.45, front: 0.08 })
    thread.to({ x: 0, y: 0 }, { at: 17.83, time: 0.69, front: 0.14 })
    lens.to({ scale: w.pick(9.31, 6.32, 6.2) }, { at: 18.04, time: 0.65, front: 0.04 })
    contact.to({ y: 0 }, { at: 17.8, time: 0.68, front: 0.15 })
    wait.to({ opacity: 0 }, { at: 17.81, time: 0.26 })
    const working = field('working', contact, { opacity: 0 })
    working.to({ opacity: 1 }, { at: 17.93, time: 0.26 })
    contact.to({ y: w.pick(-68, -82, -72), scale: 0.89 }, { at: 18.94, time: 0.72, front: 0.045 })
    lens.to({ scale: w.pick(4.35, 2.76, 2.69) }, { at: 18.92, time: 0.79, front: 0.07 })
    const running = w.group({ id: 'second-dock', parent: thread, y: 179, opacity: 0 })
    running.to({ y: 39, opacity: 1 }, { at: 19.12, time: 0.54, front: 0.1 })
    field('busy', running, { shader: shadow }).set({ opacity: 0 }, 19.69)
    const calendar = field('calendar', running, { shader: shadow, opacity: 0 }).set({ opacity: 1 }, 19.69)
    write(
      w,
      calendar,
      'Check my calendar too.',
      [
        12.8, 23, 33.1, 42.9, 52.3, 57, 72, 81.6, 86.3, 96.2, 105.9, 109.8, 119.8, 130, 140.6, 150.3, 156.5, 161.2, 166.5,
        176.9, 187.2, 191.8,
      ],
      19.69,
      21.11,
      false
    )
    lens.to({ scale: w.pick(4.73, 2.87, 2.93) }, { at: 19.89, time: 2.44, front: 0.035 })
    contact.to({ y: -79, scale: 1 }, { at: 21.52, time: 0.61 })
    const edit = dispatch('add', running, thread, -21, 39, 76, 3, 21.57)
    w.cue(18.24, 'transform-morph', { gain: -6 }).cue(19.28, 'swipe-slow-soft', { gain: -4 })
    w.cue(21.56, 'keyboard-return-medium').cue(21.7, 'notification-message-out-soft', { gain: -1 })
    const skyDust = w.shape({
      id: 'stars',
      w: W + 4,
      h: H + 4,
      opacity: 0,
      order: 1,
      uniforms: { angle: 0, streak: 0 },
      shader: `
 float embers(vec2 q,float density,float size){
   vec2 grid=q*density;
   vec2 i=floor(grid);
   vec2 p=fract(grid)-.5;
   vec2 n=hash22(i);
   p-=(n-.5)*.66;
   float fade=max(.04,n.y*n.y*n.y);
   return exp(-dot(p,p)*size/((fade+.5)*.47))*fade;
 }
 vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
   vec2 q = p/960.;
   q.y+=.08;
   vec2 r=turn(angle)*q;
   float veil=fbm(r*2.2+fbm(r*4.5-.044*t));
   vec3 tint=mix(vec3(.12,.35,.76),vec3(.66,.79,.95),veil*veil);
   float cloud=pow(veil,3.)*smoothstep(.21,.93,length(r));
   float stars=embers(r,27.,512.)+embers(r,8.7,1204.);
   vec2 coord = vec2(atan(r.y,r.x)*63.66198,length(r)*225.);
   vec2 n=hash22(floor(coord.yx+vec2(112.,45.)));
   float x=fract(coord.x)-.5,y=fract(coord.y)-.5;
   float lines = exp(-y*y*26.-x*x*14.)*pow(n.x,31.);
   return vec4(tint*(stars+.77*cloud+lines*streak*smoothstep(.12,.66,coord.y/225.)),1.);
 }`,
    })
    skyDust
      .add({
        angle: (t) => 0.019 * t + 1.21 * ease(17.5, 18.92, t) + 0.55 * ease(23.9, 25.7, t) + 3.9 * ease(33, 39, t),
        streak: (t) => ease(17.6, 18.21, t) - ease(18.4, 19.14, t) + ease(32.95, 34.22, t) - ease(37, 39.15, t),
      })
      .to({ opacity: 0.98 }, { at: 17.72, time: 1.36, front: 0 })
      .to({ opacity: 0.55 }, { at: 18.62, time: 1.8 })
      .to({ opacity: 0.26 }, { at: 24.5, time: 1.77 })
      .to({ opacity: 1 }, { at: 29.06, time: 2.15, front: 0 })
      .to({ opacity: 0 }, { at: 37.23, time: 3, front: 0 })
      .set({ opacity: 0 }, 40.1)

    lens.to({ scale: w.pick(4.48, 2.79, 2.71) }, { at: 22.7, time: 2.28, front: 0.035 })
    const exchange = w.group({ id: 'messages', parent: thread })
    edit.to({ y: -13 }, { at: 22.17, time: 0.51 }).to({ y: -44, opacity: 0, blur: 8 }, { at: 24.19, time: 0.58, front: 0.04 })
    contact.to({ y: -80 }, { at: 22.17, time: 0.45 })
    lens.to({ scale: w.pick(4.15, 2.63, 2.58) }, { at: 22.1, time: 0.71, front: 0.05 })
    thread.to({ x: 5, y: 8 }, { at: 22.11, time: 0.74, front: 0.07 })
    const reply = w.group({ id: 'reply', parent: exchange, x: -159, y: 74, scale: 0.55, opacity: 0 })
    reply.to({ x: -147, y: 55, opacity: 1, scale: 1 }, { at: 22.11, time: 0.33, bounce: 0.2 })
    const replySkin = w.shape({ id: 'reply-skin', parent: reply, w: 70, h: 45, radius: 23, fill: '#262629', smooth: 0 })
    replySkin.to({ w: 237, x: 83.5 }, { at: 22.65, time: 0.48, front: 0.07 }).to({ opacity: 0 }, { at: 22.97, time: 0.19 })
    for (let i = 0; i < 3; i++) {
      w.shape({ id: 'waiting-dot' + i, parent: reply, w: 9, h: 9, radius: 4.5, fill: '#55585f', x: (i - 1) * 16 })
        .to({ y: -4, fill: '#c8cad0' }, { at: 22.14 + i * 0.113, time: 0.21, front: 0 })
        .to({ y: 2, opacity: 0 }, { at: 22.44 + i * 0.111, time: 0.22, front: 0.07 })
    }
    field('agree', reply, { x: 83.5, opacity: 0 }).to({ opacity: 1 }, { at: 22.84, time: 0.41, front: 0.06 })
    exchange.to({ opacity: 0, y: -24, blur: 7 }, { at: 24.2, time: 0.51 })
    thread.to({ y: 76, x: 0 }, { at: 24.19, time: 0.65, front: 0.08 })
    lens.to({ scale: w.pick(8.3, 5.7, 5.8) }, { at: 24.26, time: 0.74, front: 0.06 })
    working.to({ opacity: 0 }, { at: 24.18, time: 0.3 })
    const okay = field('okay', contact, { opacity: 0 })
    okay.to({ opacity: 1 }, { at: 24.31, time: 0.32 })
    w.cue(22.15, 'pop-small-in', { gain: -3 }).cue(22.79, 'notification-message-in-soft')
    w.cue(24.41, 'swipe-medium-soft').cue(24.6, 'notification-attention-soft', { gain: -2 })

    const approval = w.group({ id: 'approval', parent: thread, y: 206, opacity: 0, x: -24, rz: -3, rx: 6 })
    approval.to({ x: 0, y: 55, opacity: 1, rx: 0, rz: 0 }, { at: 25.52, time: 0.66, front: 0.1 })
    contact.to({ y: -91 }, { at: 25.56, time: 0.64 })
    lens.to({ scale: w.pick(3.38, 3.33, 3.06) }, { at: 25.56, time: 0.73, front: 0.12 })
    thread.to({ y: -21 }, { at: 25.54, time: 0.7, front: 0.11 })
    const schedule = field('schedule', approval)
    const confirm = w.group({ parent: approval, id: 'confirm', opacity: 0, x: -62, y: 39 })
    w.shape({ parent: confirm, w: 117, h: 40, radius: 20, fill: '#262629' })
    const permit = field('permit', confirm, { radius: 19 })
    lens.to({ scale: w.pick(7.18, 3.89, 3.82) }, { at: 26.82, time: 0.85, front: 0 })
    contact.to({ y: w.pick(-91, -91, -167) }, { at: 26.71, time: 0.73, front: 0.05 })
    thread.to({ x: w.pick(8, 4, 5), y: w.pick(-85, -58, -55) }, { at: 26.71, time: 0.92, front: 0.04 })
    arrow
      .set({ x: 228, y: 131, scale: 1, opacity: 0, rz: 9 }, 25.4)
      .to({ x: 69, y: 88, opacity: 1, rz: -9 }, { at: 26.81, time: 0.85, front: 0.08 })
      .to({ x: -35, y: 101, rz: 0 }, { at: 27.34, time: 0.68, front: 0.05 })
      .to({ pressure: 1 }, { at: 28.02, time: 0.11 })
      .to({ pressure: 0 }, { at: 28.16, time: 0.12 })
      .to({ x: 33, y: 228, opacity: 0 }, { at: 28.23, time: 0.61, front: 0.045 })
    confirm.to({ opacity: 1 }, { at: 27.675, time: 0.18 })
    permit.to({ scale: 0.95 }, { at: 28.02, time: 0.12 }).to({ scale: 1 }, { at: 28.16, time: 0.12 })
    confirm.to({ opacity: 0 }, { at: 28.17, time: 0.14 })
    schedule.set({ opacity: 0 }, 28.185)
    const allowed = field('allowed', approval, { opacity: 0, y: -29 })
    allowed.set({ opacity: 1 }, 28.185)
    lens.to({ scale: w.pick(4.71, 3.23, 3.09) }, { at: 28.27, time: 0.69, front: 0.08 })
    thread.to({ x: 0, y: -26 }, { at: 28.27, time: 0.7, front: 0.12 })
    okay.to({ opacity: 0 }, { at: 28.22, time: 0.32 })

    contact.to({ y: -145, opacity: 0 }, { at: 28.21, time: 0.46, front: 0.08 })
    approval
      .to({ y: -22, scale: 0.72 }, { at: 29.49, time: 0.66, front: 0.05 })
      .to({ y: -176, blur: 12, opacity: 0 }, { at: 30.22, time: 0.79, front: 0.09 })
    thread.to({ y: 4 }, { at: 29.41, time: 0.6, front: 0.01 })
    const sleep = field('sleep', thread, { x: -55, y: 161, scale: 0.58, opacity: 0 })
    sleep
      .to({ x: 0, y: 63, scale: 1, opacity: 1 }, { at: 29.87, time: 0.54, front: 0.14 })
      .to({ y: -1 }, { at: 30.43, time: 0.82, front: 0.025 })
      .to({ blur: 8, y: -72, scale: 0.81, opacity: 0 }, { at: 31.74, time: 0.86, front: 0 })
    lens.to({ scale: w.pick(5.21, 3.22, 3.21) }, { at: 30.02, time: 2.4, front: 0.08 })
    w.cue(25.85, 'whoosh-medium-soft', { gain: -3 }).cue(27.38, 'foley-fabric-slide', { gain: -6 })
    w.cue(28.07, 'click-button-medium', { on: arrow }).cue(28.19, 'notification-success-pluck', { gain: -2 })
    w.cue(29.91, 'notification-message-in-soft').cue(31.91, 'reverse-whoosh-long-soft', { gain: -1 })
    const celestial = w.group({ id: 'night-sky', order: 3 })
    const moon = w.shape({
      id: 'moon',
      parent: celestial,
      w: 140,
      h: 140,
      radius: 70,
      scale: 0.21,
      opacity: 0,
      y: 216,
      shader: `
 vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 v=2.*uv-1.;
  float z=sqrt(max(0.,1.-dot(v,v)));
  float surface=fbm(v*3.5+fbm(v*9.5))*.68+fbm(v*18.)*.32;
  float gain=1.-.45*smoothstep(.33,.69,surface);
  float light=smoothstep(-.13,.63,dot(vec3(v,z),vec3(-.7,-.42,.54)));
  return vec4(mix(vec3(.05,.075,.19),vec3(.91,.94,1.),light)*gain,1.);
 }`,
    })
    moon
      .to({ opacity: 1, y: 0, scale: 1.11 }, { at: 31.79, time: 0.89, front: 0.02 })
      .to({ y: w.pick(-58, -110, -70), scale: w.pick(0.32, 0.26, 0.26) }, { at: 32.76, time: 0.7, front: 0.05 })
    const clock = w.group({ id: 'clock', parent: celestial, y: w.pick(0, -78, -26), scale: w.pick(0.95, 0.69, 0.67) })
    const midnight = 32.823
    const clockFace = { parent: clock, font: 'clock', size: 440, wght: 537, tracking: -0.026, color: white }
    const hours = w.text('10', { ...clockFace, id: 'hours', align: 'right', x: -77 })
    const minutes = w.text('14', { ...clockFace, id: 'minutes', align: 'left', x: 77 })
    const suffix = w.text('PM', {
      id: 'suffix',
      parent: clock,
      font: 'text',
      wght: 532,
      size: 58,
      color: pale,
      tracking: -0.04,
      y: 288,
    })
    w.shape({ id: 'tick', parent: clock, y: 87, w: 48, h: 48, radius: 24, fill: pale, opacity: 0 }).to(
      { opacity: 1 },
      { at: 32.93, time: 0.3 }
    )
    hours.glyphs
      .set({ opacity: 0, x: 113, y: 146, blur: 33 }, 0)
      .to({ opacity: 1, x: 0, y: 0, blur: 0 }, { at: (e) => midnight + (0.11 - 0.11 * e.u), time: 0.57, front: 0.15 })
    minutes.glyphs
      .set({ opacity: 0, x: -124, y: -141, blur: 35 }, 0)
      .to({ opacity: 1, x: 0, y: 0, blur: 0 }, { at: (e) => midnight + 0.12 * e.u, time: 0.54, front: 0.16 })
    suffix.set({ opacity: 0 }, 0).to({ opacity: 1 }, { at: 33.15, time: 0.4 })
    const ticks = [33.78, 34.6, 35.17, 35.64, 36.1, 36.57, 37.14, 37.82, 38.46, 39.39]
    for (const [i, t] of ticks.entries()) {
      const time = ['11:05', '12:10', '01:25', '02:30', '03:36', '04:41', '05:52', '05:58', '05:59', '06:00'][i]
      const [h, m] = time.split(':')
      if (i === 1) suffix.say(t, 'AM')
      if (i !== 7 && i !== 8) {
        hours.say(t, h)
        hours.glyphs
          .to({ y: -80, opacity: 0, blur: 22 }, { at: t - 0.115, time: 0.126, front: 0 })
          .set({ y: 116, blur: 13 }, t)
          .to({ y: 0, opacity: 1, blur: 0 }, { at: (e) => t + e.i * 0.024, time: 0.238, front: 0.14 })
      }
      minutes.say(t, m)
      minutes.glyphs
        .to({ y: (e) => -96 - e.i * 24, opacity: 0, blur: 26 }, { at: t - 0.113, time: 0.119, front: 0 })
        .set({ y: 129, blur: 15 }, t)
        .to({ y: 0, opacity: 1, blur: 0 }, { at: (e) => t + 0.026 * e.i, time: 0.221, front: 0.14 })
      w.cue(t, i === 9 ? 'impact-deep-firm' : 'mechanical-switch-light', { gain: i === 9 ? -3 : -5 })
    }
    clock.add({ scale: (t) => 0.11 * ease(33.32, 35.63, t) + 0.115 * ease(35.72, 37.13, t) - 0.26 * ease(37.55, 38.94, t) })
    celestial.to({ y: w.pick(-122, -158, -96) }, { at: 37.78, time: 1.83, front: 0 })
    celestial.to({ opacity: 0, scale: 0.3, y: -4, blur: 12 }, { at: 39.96, time: 0.55, front: 0.07 })
    w.cue(33.21, 'boom-hit-soft', { gain: -5 }).cue(37.36, 'reverse-whoosh-long-strong', { gain: -7 })

    const dawn = w.group({ id: 'dawn', order: 4 })
    const dayGround = '#f4f5f8'
    const glare = w.shape({
      id: 'glare',
      parent: dawn,
      w: 180,
      h: 180,
      radius: 90,
      fill: dayGround,
      scale: 0.1,
      opacity: 0,
      x: w.pick(640, 437, 420),
      y: -150,
    })
    glare.to({ opacity: 1, scale: 21, x: 0, y: 0 }, { at: 40.014, time: 0.73, front: 0 }).set({ opacity: 0 }, 42.18)
    const day = w.group({ id: 'sand', parent: dawn, opacity: 0 })
    const slices = 7
    for (let i = 0; i < slices; i++) {
      const width = W / slices
      const k = i - 3
      const strip = w.shape({ id: 'wake' + i, parent: day, x: width * k, w: width + 0.84, h: H + 4, fill: dayGround })
      strip.to({ y: (i % 2 === 0 ? -1 : 1) * (H + 16) }, { at: 42.16 + 0.062 * (3 - Math.abs(k)), time: 0.69, front: 0.04 })
    }
    day.set({ opacity: 1 }, 41.14)
    const chat = w.group({ id: 'day-chat', parent: dawn, scale: w.pick(9.77, 8.1, 7.3), y: w.pick(-45, -135, -70) })
    const stamp = field('stamp', chat, { opacity: 0, scale: 0.37, blur: 8 })
    stamp.to({ opacity: 1, scale: 1, blur: 0 }, { at: 40.247, time: 0.58, front: 0.06 })
    chat.to({ scale: w.pick(6.99, 4.16, 4.62), y: w.pick(-88, -189, -88) }, { at: 40.86, time: 0.65, front: 0.08 })
    stamp
      .to({ y: -37 }, { at: 40.98, time: 0.43, front: 0.04 })
      .to({ opacity: 0, blur: 5, y: -67 }, { at: 42.025, time: 0.52, front: 0 })
    const result = w.group({ id: 'weather', parent: chat, x: -43, y: 68, opacity: 0, scale: 0.54 })
    result.to({ x: 0, y: 13, opacity: 1, scale: 1 }, { at: 41.18, time: 0.54, bounce: 0.14, front: 0.19 })
    field('answer', result)
    const forecast = field('forecast', result, { x: 11, y: 64, opacity: 0, scale: 0.73 })
    forecast.to({ opacity: 1, x: 26.5, y: 54, scale: 1 }, { at: 42.17, time: 0.41, front: 0.14 })
    chat.to({ scale: w.pick(5.41, 4.02, 4.26), y: w.pick(-164, -274, -178) }, { at: 42.08, time: 0.72, front: 0.11 })
    result
      .to({ x: -27 }, { at: 42.09, time: 0.6, front: 0.06 })
      .to({ x: w.pick(-48, -27, -27), y: -12 }, { at: 43.7, time: 0.71, front: 0.08 })
    const meeting = field('meeting', result, { x: 33, y: 173, opacity: 0, scale: 0.67 })
    meeting.to({ x: 36, y: 108, opacity: 1, scale: 1 }, { at: 44.32, time: 0.49, front: 0.085 })
    const paper = w.shape({ id: 'paper', parent: dawn, w: W + 4, h: H + 120, fill: dayGround, y: H + 160, order: -1 })
    paper.to({ y: 0 }, { at: 43.96, time: 0.89, front: 0.015 })
    chat.to({ scale: w.pick(4.12, 3.55, 3.58), y: w.pick(-169, -236, -171) }, { at: 44.07, time: 0.84, front: 0.125 })
    chat.to({ scale: w.pick(5.58, 4.43, 4.42), y: w.pick(-379, -407, -323) }, { at: 45.21, time: 0.81, front: 0.06 })
    result.to({ x: -36 }, { at: 45.22, time: 0.77, front: 0.08 })
    result.to({ blur: 10, y: -171, opacity: 0 }, { at: 46.41, time: 0.63, front: 0 })
    w.cue(40.19, 'whoosh-fast-medium').cue(40.42, 'shimmer-short-soft', { gain: -7 })
    w.cue(41.25, 'notification-message-in-clear', { gain: -1 })
    w.cue(42.31, 'swipe-fast-firm', { gain: -2 }).cue(42.37, 'pop-medium-bubble', { gain: -6 })
    w.cue(44.39, 'notification-message-in-soft', { gain: -2 })
    w.cue(45.45, 'whoosh-fast-soft', { gain: -6 })

    const last = w.group({
      id: 'question-view',
      parent: dawn,
      scale: w.pick(6.5, 4.61, 4.67),
      y: W > H ? 244 : 208,
      rz: 3,
      ry: 8,
    })
    const time = field('time', last, { shader: shadow, opacity: 0, y: w.pick(193, 250, 193) })
    time.set({ opacity: 1 }, 46.21).to({ y: 0 }, { at: 46.21, time: 0.72, front: 0.04 })
    last.to({ scale: w.pick(4.96, 2.94, 3), rz: 0, ry: 0, y: w.pick(0, -67, -28) }, { at: 46.71, time: 0.88, front: 0.21 })
    write(
      w,
      time,
      'How long can I surf?',
      [
        13, 22.9, 37.1, 41.8, 45.7, 56, 66.2, 76.8, 81.4, 91.4, 101, 111.2, 115.8, 120.2, 124.9, 133.9, 144.1, 150.6, 156.8,
        165.8,
      ],
      46.894,
      48.33,
      true
    )
    const length = dispatch('length', time, last, -20, 0, 42, -43, 48.78)
    last.to(
      { scale: w.pick(4.84, 3.06, 2.97), x: w.pick(-23, -12, -9), y: w.pick(15, -59, -9) },
      { at: 48.65, time: 1.02, front: 0.085 }
    )
    const drive = field('drive', last, { x: -62, y: 81, opacity: 0, scale: 0.64 })
    drive.to({ x: -26, y: 25, opacity: 1, scale: 1 }, { at: 49.73, time: 0.57, front: 0.16 })
    last.to({ scale: w.pick(4.57, 3.11, 3), y: w.pick(-38, -115, -62) }, { at: 49.72, time: 1.85, front: 0.04 })
    length.to({ y: -107, opacity: 0, blur: 6 }, { at: 51.3, time: 0.6, front: 0.08 })
    drive
      .to({ y: -39 }, { at: 51.29, time: 0.54, front: 0.05 })
      .to({ y: -87, opacity: 0, blur: 6 }, { at: 52.56, time: 0.55, front: 0.1 })
    const water = field('water', last, { x: -49, y: 75, opacity: 0, scale: 0.62 })
    water.to({ x: -43, y: 15, scale: 1, opacity: 1 }, { at: 51.48, time: 0.51, front: 0.13 })
    last.to(
      { x: w.pick(203, 145, 137), scale: w.pick(5.59, 3.86, 3.6), y: w.pick(-44, -150, -66) },
      { at: 51.8, time: 1.26, front: 0.07 }
    )
    water.to({ y: -6, blur: 12, opacity: 0, scale: 1.56 }, { at: 52.79, time: 0.5, front: 0 })
    paper.to({ y: -H - 150 }, { at: 52.58, time: 0.91, front: 0 })
    w.cue(46.7, 'swish-soft').cue(48.78, 'keyboard-return-medium')
    w.cue(48.92, 'notification-message-out-soft', { gain: -1 })
    w.cue(49.83, 'pop-medium-in', { gain: -1 }).cue(51.55, 'notification-message-in-clear', { gain: -1 })

    const freedom = w.text('Two hours', {
      id: 'freedom',
      parent: horizon,
      order: 1,
      y: w.pick(-197, -254, -138),
      font: 'news',
      size: w.pick(363, 215, 206),
      wght: 492,
      tracking: -0.01,
      color: dark,
    })
    freedom.glyphs
      .set({ opacity: 0, y: (e) => 634 + 169 * e.u, rz: 9, blur: 7 }, 0)
      .to({ opacity: 1, y: 0, rz: 0, blur: 0 }, { at: (e) => 52.895 + 0.27 * e.u, time: 0.81, front: 0.11 })
    freedom.add({ scale: (t) => 0.065 * ease(53.5, 55.49, t) })
    const salt = w.text('in the water.', {
      id: 'salt',
      parent: horizon,
      order: 3,
      font: 'text',
      size: w.pick(119, 111, 91),
      wght: 537,
      tracking: -0.044,
      color: white,
      y: w.pick(323, 384, 303),
    })
    salt.glyphs
      .set({ opacity: 0, y: (e) => 126 + 80 * e.u, blur: 12 }, 0)
      .to({ opacity: 1, y: 0, blur: 0 }, { at: (e) => 53.53 + e.word * 0.18 + e.u * 0.18, time: 0.63, front: 0.085 })
    freedom.glyphs.to(
      { y: (e) => 490 + 204 * e.u, rz: 7, blur: 6 },
      { at: (e) => 55.44 + 0.26 * e.u, time: 0.76, front: 0.021 }
    )
    salt.glyphs.to(
      { y: (e) => 260 + 145 * e.u, opacity: 0, blur: 12 },
      { at: (e) => 55.57 + 0.237 * e.u, time: 0.53, front: 0.09 }
    )
    w.cue(52.85, 'whoosh-slow-medium', { gain: -2 }).cue(53.34, 'impact-heavy-soft', { gain: -4 })
    w.cue(54.18, 'swipe-medium-soft', { gain: -5 }).cue(55.96, 'swipe-slow-firm', { gain: -5 })

    const signature = w.text('agentica', {
      id: 'signature',
      order: 4,
      font: 'text',
      size: w.pick(202, 210, 152),
      wght: 594,
      tracking: -0.052,
      color: dark,
      x: w.pick(133, 0, 96),
      y: w.pick(-26, 74, -34),
    })
    signature.glyphs
      .set({ opacity: 0, x: -75, y: 20, blur: 22 }, 0)
      .to({ opacity: 1, x: 0, y: 0, blur: 0 }, { at: (e) => 57.16 + e.u * 0.31, time: 0.61, front: 0.11 })
    const flash = w.shape({
      id: 'sunrise',
      order: 2,
      w: 170,
      h: 170,
      radius: 85,
      fill: white,
      y: w.pick(112, 156, 62),
      scale: 0.55,
      opacity: 0,
    })
    flash.to({ opacity: 1, scale: 20, y: 0 }, { at: 56.026, time: 0.94, front: 0.035 })
    icon
      .set({ opacity: 1, scale: 0.2, x: 0, y: w.pick(112, 156, 62) }, 56.24)
      .to({ y: w.pick(-17, -142, -22), scale: 0.88 }, { at: 56.29, time: 0.67, front: 0.033 })
      .set({ order: 5 }, 57.05)
      .to({ x: w.pick(-417, 0, -319), scale: w.pick(0.734, 0.73, 0.54) }, { at: 57.06, time: 0.66, front: 0.063 })
    shell.set({ w: 236, h: 236, radius: 118, fill: pale }, 56.22).to({ w: 323 }, { at: 56.67, time: 0.48 })
    for (const [i, d] of dots.entries()) {
      d.set({ x: 0, opacity: 1, scale: 0 }, 56.21).to(
        { scale: 1, x: 62.1 * (i - 1) },
        { at: 56.47 + i * 0.111, time: 0.42, bounce: 0.12 }
      )
    }
    w.camera
      .to({ bloom: 0, vignette: 0, fringe: 0, grain: 0.009 }, { at: 56.3, time: 0.75 })
      .to({ zoom: 1.053 }, { at: 57.51, time: 4.01, front: 0 })
    w.cue(56.28, 'boom-hit-soft', { gain: -4 }).cue(56.69, 'pop-small-bubble', { gain: -4 })
    w.cue(57.23, 'swish-soft', { gain: -3 })
  }
)
