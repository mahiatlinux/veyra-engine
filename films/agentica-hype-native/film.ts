import { followPath } from '../../engine/letters.ts'
import { film, contoursOf, type Actor, type World, type Beat } from '../../engine/index.ts'
import { curve, ease, envelope } from '../../engine/motion/signals.ts'
import { pointer } from '../../engine/pointer.ts'

const paper = '#f4f5f8'
const ink = '#0d0d0d'
const blue = '#1737eb'
const blush = '#ffb9d2'
const green = '#10462d'
const grey = '#6f7177'
const accent = '#c4e0fc'
const tint = '#3777e6'
const white = '#ffffff'
const out = '#d0e4fc'
const soft = '#e9e9ec'
const shadow = { elev: 6, shade: '#10121823', stroke: '#1012180d', strokeWidth: .5 }
const pop = { font: 'display', opsz: 80, wght: 710, tracking: -.023, color: blue }
const curl = { font: 'serif', opsz: 70, wght: 500, tracking: -.015, color: blue }

const sheet: [number, string, string, string, string[], string[]][] = [
  [0, 'Hello', 'A name caught between flying slices.', 'Meet agentica', ['brand', 'meet'], []],
  [1.76, 'Agent', 'Pull apart the type. Leave room for the fruit.', 'Your creative agent.', ['creative', 'agent'], ['brand']],
  [3.53, 'Art', 'Follow the hero slice into the attachment.', 'Bring your art.', ['art', 'picture'], ['slice']],
  [5.29, 'Brief', 'Strike the blue arrow at the end of the line.', 'Make a label for Pulp.', ['brief', 'send'], ['picture', 'input']],
  [7.06, 'Read', 'Ride the message up. The reply springs out of three dots.', 'On it.', ['sent', 'reply'], ['send']],
  [8.81, 'Interrupt', 'Steer the job while the pill is open.', 'Change course. Go pink.', ['change', 'pink', 'status'], ['reply']],
  [10.59, 'Answer', 'Let the answer flood the paper.', 'Mid-flight. Pink it is.', ['flight', 'answer'], ['pink']],
  [12.34, 'Proof', 'Move from the colour to a print to its actual size in the thread.', 'See the proof.', ['proof', 'proofName'], []],
  [15.87, 'Closer', 'The preview bounds release the print.', 'Up close.', ['close', 'print'], ['proof']],
  [17.65, 'More', 'Multiply a single file by asking in the same conversation.', 'Two more flavours.', ['more'], ['print']],
  [19.41, 'Collection', 'Stack the previews and move through them.', 'One thread.', ['thread', 'limeFile', 'rubyFile'], ['more']],
  [22.93, 'Range', 'Fan the files out into a side by side comparison.', 'Three flavours.', ['range', 'wrap1'], []],
  [24.71, 'Commission', 'Compress the range into a new request.', 'Build the site.', ['build'], ['wrap1']],
  [26.46, 'Code', 'A text file with a live first-page preview.', 'From code', ['code', 'html'], []],
  [29.99, 'Page', 'The heading in the code fills the finished page.', 'to launch.', ['site', 'launch'], []],
  [33.53, 'Pause', 'Catch a second line as it unfolds.', 'Your call. Needs your okay', ['call', 'okay'], ['site']],
  [37.06, 'Approval', 'Read the path. Approve one write.', 'Allow. Just once.', ['ask', 'allow', 'permit'], ['okay']],
  [40.59, 'Later', 'Spin the approval mark into the reminder dial.', 'Set a reminder. 9 am', ['remind', 'dial'], ['permit']],
  [44.12, 'Date', 'Tuck time into a message and send it.', 'Send proofs tomorrow at 9.', ['schedule', 'chip'], ['dial']],
  [47.65, 'Run', 'Run back through the creative deliverables.', 'A label. A line. A site.', ['lineup', 'ad'], []],
  [51.18, 'Launch', 'Commit the print to the tins. Bring them together.', 'Your next launch', ['next', 'can1'], ['ad']],
  [54.71, 'Origin', 'Recall the blue button at the scale of the fruit.', 'starts with', ['starts', 'button'], ['can1']],
  [56.47, 'Message', 'Empty the composer for the next idea.', 'a message.', ['message', 'empty'], ['button']],
  [58.23, 'Signature', 'Return to the contact, carried by the same fruit.', 'agentica', ['sign'], ['empty']],
]
const beats: Beat[] = sheet.map(([from, name, idea, words, focus, carries], i) => ({
  from, to: i === sheet.length - 1 ? 60 : sheet[i + 1][0], name, idea, words, focus, carries,
}))

const flesh = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
  vec2 v=2.*uv-1.;
  float n=noise2(v*13.)-.5;
  float f=noise2(v*61.)-.5;
  float d=noise2(v*245.)-.5;
  float r=length(v)+.017*n+.009*f+.003*d;
  float a=atan(v.y+.032,v.x-.019)+.024*n+.009*f+.002*d;
  float blades=1.75;
  float j=blades*a+.07*sin(3.*a)+.08*cos(5.*a);
  float g=(.5-abs(fract(j)-.5))*r;
  float pith=max(.066-r,.012-g)+.011*f+.013*d;
  float line=.869-.03*cos(6.283*j)+.004*cos(a*23.)-r;
  vec2 xy=vec2((a+.62*sin(r*2.+a)*.03)*37.,r*10.)+n*.52+f*.1;
  vec2 pulp=cells(xy);
  vec2 pulp2=cells(xy*1.64);
  float grain=hash21(floor(uv*1450.))-.5;
  float s=pulp.x+.45*pulp2.x+.2*f;
  float l=.56+n*.32+f*.25+d*.16+pulp.y*.29+pulp2.y*.19-.46*s+.08*r;
  vec3 deep=c.rgb*vec3(.89,.32,.19);
  vec3 meat=mix(deep,c.rgb*1.38,clamp(l,.0,1.));
  meat+=vec3(.45,.53,.24)*max(0.,l-.36);
  meat+=.43*smoothstep(.69,.94,s)*pulp.y+.48*smoothstep(.56,.85,d+s*.36)*pulp2.y;
  vec3 cream=vec3(1.,.975,.802)+.14*f+.16*d;
  float edge=max(pith,-line+.025*f);
  meat=mix(meat,cream,.86*smoothstep(-.009,.009,edge));
  float peel=r+.004*n+.008*d+.004*f;
  vec3 skin=c.rgb*(.95+.17*f+.21*d+.08*grain)+vec3(.0,.14,.015);
  meat=mix(meat,skin,smoothstep(.931,.966,peel));
  meat*=1.-.23*smoothstep(.98,1.008,peel);
  return vec4(clamp(meat+.063*grain,0.,1.),1.);
}`
const fruits = ['#fa6503', '#87bc05', '#ff4241']
const names = ['Orange', 'Lime', 'Grapefruit']
const stock = [blush, '#e3f967', '#ff7844']
const inks = ['#2334cc', green, '#7c0f43']
const tooth = 'vec4 paint(vec4 c,vec2 uv,vec2 p,float t){return stain(c,uv*1100.,.052);}'
const metal = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
 float x=uv.x;
 float k=.2+.43*smoothstep(.0,.25,x)+.24*cos(24.*x)+.14*cos(35.*x)+.15*sin(66.*x);
 float spec=.4*cos(uv.y*6.283)+.18*sin(uv.y*12.);
 float gray=clamp(k+spec+.05*hash21(uv*vec2(290.,30.)),.21,1.);
 return vec4(vec3(.92,.95,1.)*gray,1.);
}`
const gloss = `
vec4 paint(vec4 c,vec2 uv,vec2 p,float t){
 float x=uv.x;
 float y=uv.y;
 float l=.24*exp(-100.*pow(abs(x-.25+.068*cos(1.35*t)),2.))+.115*exp(-1200.*pow(abs(x-.153),2.))+.28*exp(-240.*pow(abs(x-.952),2.));
 float dark=.24*exp(-32.*pow(abs(x-.82),2.))+.25*exp(-70.*x*x)+.19*smoothstep(.96,1.,x);
 dark+=.16*(1.-smoothstep(.0,.026,y))+.3*smoothstep(.962,1.,y);
 vec2 q=uv*vec2(18.,39.);
 vec2 h=hash22(floor(q));
 vec2 k=fract(q)-.22-.56*h;
 k.y*=.83;
 float r=length(k);
 float wet=smoothstep(.62,.91,h.y)*(1.-smoothstep(.128,.189,r));
 dark+=wet*.14;
 l+=wet*(.65*exp(-365.*dot(k+.058,k+.058))+.65*smoothstep(.03,.12,k.y));
 float v=l+dark+.055*(hash21(uv*1340.)-.5);
 return vec4(vec3(l/max(.001,v)),clamp(v,0.,.97));
}`

export default film({
  title: 'A launch in a message', duration: 60, fps: 60, seed: 'blood-orange-7', ground: paper,
  character: { arrive: .25, bounce: .08, front: .58, irregular: .1, mass: .35, phase: .8, ambient: .5 },
  fonts: { ui: './assets/inter.ttf', display: 'googlesansflex', serif: 'newsreader-italic', pulp: 'shrikhand', code: './assets/DejaVuSansMono.ttf' },
  grid: 'grid.json', mode: 'montage', density: 5, beats, cuts: [12.34, 22.93, 26.46, 29.99, 47.65],
}, build)

function build(w: World) {
  const [W, H] = w.frame
  const pick = w.pick.bind(w)
  const S = W / 1920
  w.camera.set({ shutter: .4, shutterBoost: .85, grain: .026, y: pick(0, 66, 0) }, 0)
  const ui = (parent: Actor, s: string, size: number, weight = 408, tracking = -.013, color = ink) =>
    w.text(s, { parent, font: 'ui', size, wght: weight, opsz: size, tracking, color })
  function orange(parent: Actor, size: number, flavor: number, id?: string) {
    return w.shape({ parent, id, w: size, h: size, radius: size / 2, smooth: 0, shader: flesh, fill: fruits[flavor] })
  }
  function can(parent: Actor, i: number) {
    const tin = w.group({ parent, id: 'can' + i })
    w.shape({ parent: tin, w: 376, h: 801, radius: 57, fill: stock[i], elev: 41, shade: '#1b0c2d46' })
    for (const h of [-1, 1]) {
      w.shape({ parent: tin, y: h * 401, w: 315, h: 19, radius: 8, shader: metal })
      w.shape({ parent: tin, y: h * 387, w: 320, h: 19, radius: 6, fill: stock[i], fill2: '#613a3a', gradAngle: h * 90, gradMix: .24 })
    }
    const plate = w.shape({ parent: tin, w: 376, h: 795, radius: 53, fill: stock[i] })
    const wrap = w.group({ parent: tin, clip: plate })
    orange(wrap, 459, i).set({ x: 19, y: 183, sx: .92, rz: i * 66 }, 0)
    w.text('Sparkling citrus', { parent: wrap, y: -310, font: 'display', wght: 580, size: 28, tracking: -.035, color: inks[i] })
    w.text('Pulp', { parent: wrap, y: -166, font: 'pulp', size: 164, tracking: -.07, color: inks[i], rz: -10, sy: 1.14 })
    const badge = w.shape({ parent: wrap, y: 146, rz: -10, w: 237, h: 67, radius: 34, fill: stock[i] })
    w.text(names[i], { parent: badge, size: 43, font: 'display', wght: 730, tracking: -.045, color: inks[i] })
    w.shape({ parent: wrap, w: 376, h: 795, shader: gloss })
    return tin
  }
  function phase(from: number, to: number) {
    return w.group({ opacity: 0 }).set({ opacity: 1 }, from).set({ opacity: 0 }, to)
  }
  function contact(parent: Actor, id: string, label: string) {
    const box = w.shape({ id, parent, ...shadow, h: 40, radius: 20, fill: '#ffffffea' })
    const title = ui(box, 'agentica', 18, 508, -.01)
    const state = ui(box, label, 13.5, 408, -.006, grey).set({ y: 11.5, opacity: 0 }, 0)
    const width = title.size(0)[0] + 36
    const open = Math.max(width + 4, state.size(0)[0] + 40)
    box.set({ w: width }, 0)
    function expand(at: number) {
      box.glide({ w: open, h: 51 }, { at, by: at + .29 })
      title.glide({ y: -7.5 }, { at, by: at + .29 })
      state.glide({ opacity: 1 }, { at: at + .11, by: at + .32 })
    }
    return { box, expand }
  }
  function message(parent: Actor, id: string, words: string, mine: boolean) {
    const shell = w.shape({ id, parent, h: 45.1, radius: 22, fill: mine ? out : soft, stroke: '#1012180d', strokeWidth: mine ? .5 : 0 })
    const line = ui(shell, words, 18)
    const width = line.size(0)[0] + 32
    shell.set({ w: width }, 0)
    return { shell, line, width }
  }
  function composer(parent: Actor, width: number, id: string, words: string, sendId: string) {
    const box = w.shape({ parent, id, ...shadow, elev: 9, w: width, h: 48, radius: 24 })
    const plus = w.shape({ parent: box, x: 24 - width / 2, points: [[[-6.46, 0], [6.46, 0]], [[0, -6.46], [0, 6.46]]], open: true, stroke: ink, strokeWidth: 1.58 })
    const line = w.text(words, { parent: box, font: 'ui', size: 18, wght: 408, opsz: 18, tracking: -.016, align: 'left', x: 51 - width / 2, y: -.25, color: ink })
    const send = w.shape({ parent: box, id: sendId, x: width / 2 - 24, w: 38, h: 38, radius: 19, fill: accent, stroke: '#1012180d', strokeWidth: .5 })
    const arrow = w.shape({ parent: send, clip: send, points: [[[0, 8.125], [0, -7.85]], [[-6.77, -1.08], [0, -7.85], [6.77, -1.08]]], open: true, stroke: ink, strokeWidth: 2.167 })
    function launch(at: number) {
      send.add({ scale: -.14 }, envelope(at - .12, at, at + .19))
      arrow.glide({ y: -22, opacity: 0 }, { at, by: at + .19 }).set({ y: 18 }, at + .195)
        .glide({ y: 0, opacity: 1 }, { at: at + .2, by: at + .5 })
      w.cue(at, 'click-button-medium', { on: send, gain: -5 })
    }
    return { box, plus, line, send, arrow, launch }
  }
  function label(parent: Actor, i: number, id: string) {
    const wrap = w.shape({ parent, id, w: 466, h: 190, fill: stock[i], shader: tooth })
    const page = w.group({ parent: wrap, clip: wrap })
    const fruit = orange(page, 242, i).set({ x: 133, y: 29, rz: 89 * i }, 0)
    const logo = w.text('Pulp', { parent: page, font: 'pulp', size: 105, color: inks[i], x: -101, y: -16, tracking: -.065, rz: -10 })
    w.text(names[i] + ' soda', { parent: page, font: 'display', wght: 680, size: 18, tracking: -.03, color: inks[i], x: -103, y: 62 })
    return { wrap, fruit, logo }
  }
  function pdf(parent: Actor, i: number, id: string) {
    const card = w.shape({ parent, id, w: 480, h: 273, radius: 26, ...shadow, fill: '#ffffff99' })
    const clip = w.shape({ parent: card, w: 466, h: 190, y: -34.5, radius: 20, stroke: '#1012180f', strokeWidth: .5 })
    const area = w.group({ parent: card, y: -34.5, clip })
    const art = label(area, i, id + 'Label')
    const icon = w.shape({ parent: card, x: -202, y: 97.5, points: contoursOf('M5.5 0H23l13 13v25.5a5.5 5.5 0 0 1-5.5 5.5h-25A5.5 5.5 0 0 1 0 38.5v-33A5.5 5.5 0 0 1 5.5 0Z', 36, 68), fill: '#e7344a' })
    w.shape({ parent: icon, x: 11.5, y: -15.5, points: contoursOf('M23 0l13 13h-8a5 5 0 0 1-5-5Z', 13, 22), fill: '#ffffff8c' })
    ui(icon, 'PDF', 10.5, 708, .02, white).set({ y: 9.66 }, 0)
    w.text('Pulp-' + names[i] + '.pdf', { id: id + 'Name', parent: card, x: -169, y: 87, font: 'ui', size: 17.5, wght: 508, opsz: 17.5, tracking: -.016, align: 'left', color: ink })
    w.text('PDF · ' + (1.6 + i * .1).toFixed(1) + ' MB', { parent: card, x: -169, y: 109.5, font: 'ui', size: 15, wght: 408, opsz: 15, align: 'left', color: grey })
    for (const x of [204, 210, 216]) w.shape({ parent: card, x, y: 87.5, w: 3.8, h: 3.8, radius: 1.9, fill: '#9a9ca3' })
    return { card, art, clip }
  }
  const first = phase(0, 4.41)
  const cover = w.group({ parent: first })
  const hero = contact(cover, 'brand', 'Working')
  const meet = w.text('Meet', { id: 'meet', parent: cover, ...curl, size: 239, y: -272 })
  hero.box.set({ scale: 10.7, y: 80 }, 0)
  const idea = w.group({ parent: first })
  const creative = w.text('creative', { id: 'creative', parent: idea, ...curl, size: 367 })
  const agent = w.text('agent.', { id: 'agent', parent: idea, ...pop, size: 309, y: 302 })
  const your = w.text('Your', { parent: idea, ...pop, size: 206, y: -307 })
  const opener = w.group({ parent: first })
  const slice = orange(opener, 640, 0, 'slice')
  const attach = phase(3.24, 8)
  const art = w.text('Bring your art.', { parent: attach, ...pop, id: 'art', size: 196 })
  const input = composer(attach, 340, 'input', 'Drop to add', 'send')
  const picture = w.shape({ parent: input.box, id: 'picture', x: -138, y: -66, w: 64, h: 64, radius: 14, ...shadow })
  const brief = w.text('Make a label for Pulp.', { parent: input.box, id: 'brief', x: -119, y: -.25, font: 'ui', wght: 408, opsz: 18, size: 18, tracking: -.016, align: 'left', color: ink })
  const chipX = w.shape({ parent: picture, x: 18, y: -18, w: 22, h: 22, radius: 11, fill: '#00000080', order: 2 })
  w.shape({ parent: chipX, points: [[[-3.33, -3.33], [3.33, 3.33]], [[3.33, -3.33], [-3.33, 3.33]]], open: true, strokeWidth: 1.33, stroke: white })
  const talk = phase(6.86, 12.34)
  const chat = w.group({ parent: talk })
  const sent = message(chat, 'sent', 'Make a label for Pulp.', true)
  const reply = message(chat, 'reply', 'On it.', false)
  const busy = contact(chat, 'status', 'Working')
  const pink = message(chat, 'pink', 'Go pink.', true)
  const answer = message(chat, 'answer', 'Pink it is.', false)
  const change = w.text('Change', { id: 'change', parent: talk, ...pop, size: 283 })
  const course = w.text('course.', { parent: talk, ...curl, size: 355 })
  const flight = w.text('Mid-flight.', { id: 'flight', parent: talk, ...pop, size: 325 })
  const packageShot = phase(12.34, 22.93)
  const proof = pdf(packageShot, 0, 'proof')
  const title = w.text('See the proof.', { parent: packageShot, ...curl, size: 210 })
  const print = label(packageShot, 0, 'print')
  const close = w.text('Up close.', { parent: packageShot, ...pop, size: 240, id: 'close' })
  const more = message(packageShot, 'more', 'Two more flavours.', true)
  const thread = w.text('One thread.', { parent: packageShot, ...pop, size: 213, id: 'thread' })
  const lime = pdf(packageShot, 1, 'limeFile')
  const ruby = pdf(packageShot, 2, 'rubyFile')
  const compare = phase(22.93, 26.46)
  const wraps = names.map((_, i) => label(compare, i, 'wrap' + i))
  const range = w.text('flavours.', { parent: compare, ...curl, size: 219, id: 'range' })
  const buildSite = message(compare, 'build', 'Build the site.', true)
  const coding = phase(26.46, 29.99)
  const code = w.text('From code', { parent: coding, color: white, font: 'code', tracking: -.067, size: 241, id: 'code' })
  const html = w.shape({ parent: coding, w: 466, h: 190, radius: 20, ...shadow, id: 'html' })
  const online = phase(29.99, 35.25)
  const site = w.shape({ parent: online, w: 1080, h: 690, fill: '#fff8e9', id: 'site', elev: 25, shade: '#10121832' })
  const web = w.group({ parent: site, clip: site })
  const launch = w.text('to launch.', { parent: online, ...curl, size: 245, id: 'launch' })
  const approval = phase(33.14, 41.6)
  const call = w.text('Your call.', { parent: approval, ...pop, size: 315, id: 'call' })
  const okay = contact(approval, 'okay', 'Needs your okay')
  const ask = w.shape({ parent: approval, id: 'ask', w: 272, h: 185.77, radius: 22, fill: soft })
  const request = w.group({ parent: ask })
  const icon = w.shape({ parent: request, x: -104, y: -59.5, w: 32, h: 32, radius: 9, fill: '#1012180d' })
  w.shape({ parent: icon, points: contoursOf('M4.75 19.25h4l9.6-9.6a2.83 2.83 0 0 0-4-4l-9.6 9.6Z', 10.22, 44), fill: '#00000000', stroke: ink, strokeWidth: 1.27 })
  for (const [s, y, size, weight, x] of [['Write a file', -67.5, 15, 508, -78], ['changes something', -49.5, 13, 408, -78], ['Pulp/index.html', -18.5, 16.5, 408, -120]] as const)
    w.text(s, { parent: request, x, y, size, font: 'ui', opsz: size, tracking: -.011, wght: weight, color: size === 13 ? grey : ink, align: 'left' })
  const allow = w.shape({ parent: ask, id: 'allow', w: 116, h: 38, x: -62, y: 27.5, radius: 19, fill: accent, stroke: '#1012180d', strokeWidth: .5 })
  ui(allow, 'Allow', 14.5, 508, -.01)
  const deny = w.shape({ parent: ask, w: 116, h: 38, x: 62, y: 27.5, radius: 19, fill: '#1012180d' })
  ui(deny, 'Don’t allow', 14.5, 508, -.01)
  const always = ui(ask, 'Always allow', 13.5, 408, -.011, grey).set({ y: 69.5 }, 0)
  const permit = w.group({ parent: ask, id: 'permit', x: -113, y: 42 })
  const tick = w.shape({ parent: permit, points: [[[-3.65, .29], [-1.32, 2.63], [3.65, -2.63]]], open: true, stroke: tint, strokeWidth: 1.4 })
  ui(permit, 'Allowed', 13.5, 408, -.011, grey).set({ x: 38 }, 0)
  const later = phase(40.27, 47.65)
  const dial = w.group({ parent: later, id: 'dial' })
  const remind = w.text('Set a reminder.', { parent: later, ...curl, size: 231, id: 'remind' })
  const schedule = composer(later, 356, 'schedule', 'Send proofs tomorrow at 9.', 'scheduleArrow')
  const chip = w.shape({ parent: schedule.box, x: -106, y: -52, w: 144, h: 36, radius: 18, fill: out, id: 'chip' })
  const finish = phase(47.65, 55.6)
  const ad = w.group({ parent: finish, id: 'ad' })
  const lineup = w.text('A label.', { parent: ad, ...pop, size: 268, id: 'lineup' })
  const next = w.text('Your next launch', { parent: finish, ...pop, size: 191, id: 'next' })
  const cans = w.group({ parent: finish })
  const tins = [0, 2, 1].map(i => {
    return can(cans, i).set({ x: (i - 1) * 425, rz: (i - 1) * 13, y: 85 * Math.abs(i - 1) }, 0)
  })
  const end = phase(54.5, 60)
  const starts = w.text('starts with', { parent: end, ...curl, size: 283, id: 'starts' })
  const empty = composer(end, 342, 'empty', 'Message agentica', 'button')
  const msg = w.text('a message.', { parent: end, ...pop, size: 253, id: 'message' })
  const sign = contact(end, 'sign', 'Working')

  const U = pick(1, .7, .7)
  const K = pick(1, 1.28, 1)
  const side = pick(1, 0, 0)
  const c = w.camera
  const pageProps = { font: 'display', wght: 550, color: green, tracking: -.02 }
  function home(parent: Actor) {
    const mast = w.text('Pulp', { parent, x: -439, y: -285, font: 'pulp', size: 55, color: green, tracking: -.07 })
    w.text('Flavours', { parent, x: 231, y: -285, ...pageProps, size: 20 })
    w.text('Our story', { parent, x: 384, y: -285, ...pageProps, size: 20 })
    const rule = w.shape({ parent, w: 977, h: 1.5, y: -241, fill: green })
    w.text('Freshly', { parent, x: -280, y: -80, ...pop, size: 127, color: green })
    const h2 = w.text('squeezed.', { parent, x: -240, y: 40, ...curl, size: 129, color: green })
    const cta = w.shape({ parent, x: -360, y: 185, w: 234, h: 60, radius: 30, fill: green })
    w.text('Pick a flavour', { parent: cta, ...pageProps, color: white, size: 24 })
    const stack = [0, 1, 2].map((i) => orange(parent, 435, i).set({ x: 292, y: 40 }, 0))
    return { mast, rule, h2, cta, stack }
  }
  const roll = label(ad, 0, 'miniature')
  const reel = w.shape({ parent: ad, w: 1080, h: 690, fill: '#fff8e9', elev: 36, shade: '#4c291f57' })
  const splash = home(w.group({ parent: reel, clip: reel }))
  const slogan = w.text('Freshly squeezed.', { parent: ad, ...curl, size: 192, color: green })
  c.set({ ground: blush }, 47.65).to({ ground: '#ffffed' }, { at: 48.51, time: .19 })
    .to({ ground: '#bddbfe' }, { at: 49.59, time: .27 }).to({ ground: paper }, { at: 50.9, time: .41 })
  lineup.set({ scale: S, y: -300 }, 0).add({ y: curve([47.65, 220], [47.97, 0], [48.32, -41], [48.55, -62], [49.02, 10], [49.4, 9], [49.83, -45], [50.36, -76], [50.88, -1210]) })
    .say(48.58, 'A line.').say(49.62, 'A site.')
  lineup.glyphs.stagger(e => .14 * e.u, {
    rx: curve([47.65, -75], [48.01, 0, 0], [48.38, 0, 0], [48.51, 90], [48.78, 0, 0], [49.38, 0, 0], [49.56, -90], [49.83, 0, 0]),
  })
  roll.wrap.set({ opacity: 0 }, 48.77).set({ scale: 0, elev: 11, shade: '#43260848' }, 0).add({
    scale: curve([47.65, 11], [47.88, 3.04 * S], [48.38, 2.97 * S], [48.85, 2.3 * S]),
    y: curve([47.65, 595], [47.92, 98], [48.35, 110], [48.76, -1590]),
    rz: curve([47.65, 23], [47.96, -3], [48.34, -5], [48.77, -20]),
  })
  slogan.set({ scale: S, y: 90 }, 0)
  slogan.glyphs.stagger(e => .33 * e.u, {
    x: curve([48.24, 2400], [48.64, 16], [48.96, -16], [49.28, -31], [49.68, -2290]),
    y: curve([48.24, -214], [48.72, 0, 0], [49.3, 0, 0], [49.74, 300]), rz: curve([48.24, -71], [48.74, 0, 0]),
  })
  reel.set({ scale: 0, y: 131 }, 0).add({
    x: curve([49.28, 2050], [49.73, 16], [50.26, 0, 0], [50.73, -100], [51.3, -3900]),
    ry: curve([49.31, -64], [49.81, 3], [50.38, 1], [50.97, 28]), rz: curve([49.4, -14], [50.22, 0], [50.94, 12]),
    scale: curve([49.85, .85], [50.32, .91], [50.63, 1.38], [50.89, 2.6], [51.4, 4]),
  })
  reel.add({ scale: pick(1, .8, .78) }, 1, 'mul')
  splash.stack.forEach((item, i) => item.set({ scale: 0 }, 0).to({ scale: 1 }, { at: 49.44 + i * .23, time: .29 }).add({ rz: curve([49.5, -83], [50.94, 64]) }))
  const pack = pick(.796, .732, .68)
  cans.set({ scale: 0 }, 0).add({
    scale: curve([50.45, 3.6], [50.91, 1.42], [51.17, .97], [51.59, pack], [51.99, pack * .87], [52.91, pack], [53.56, pack * .93], [54.17, 1.15], [54.7, .79], [55.29, .58]),
    x: curve([50.47, 2490], [51.22, 0, 0], [52.97, 0, 0], [53.52, -44], [54.23, 48], [55, -5]),
    y: curve([50.6, 304], [51.21, -4], [51.66, 102], [52.23, 90], [52.9, 56], [53.47, 1], [54.1, 20], [54.69, 76]),
    rz: curve([50.61, 31], [51.29, -6], [51.9, 1], [52.69, -1], [53.14, 0], [53.73, -9], [54.3, 11], [54.91, 36]),
    rx: curve([50.74, 28], [51.43, -6], [52.17, 0], [53.28, 2], [54.42, -14]),
  })
  tins.forEach((tin, j) => {
    const i = [0, 2, 1][j]
    const dir = i - 1
    const a = [51.04, 51.34, 50.57][j]
    const b = [54.01, 54.16, 54.31][j]
    tin.add({
      y: curve([a, dir === -1 ? 1560 : -1710], [a + .42, dir * -43], [a + .94, 0], [52.44, -21 * dir], [52.97, 14 * dir], [53.4, 5], [b, 0], [b + .54, dir === 1 ? 2600 : -2400]),
      x: curve([a, -394 * dir], [a + .48, -92 * dir], [52.16, 68 * dir], [52.84, 0], [53.48, -92 * dir], [b, -75 * dir], [b + .58, 1607 * dir]),
      rz: curve([a, -65 * dir], [a + .5, -11 * dir], [52.24, dir * 8], [52.91, 0], [53.5, -11 * dir], [b + .54, dir * 48 - 30]),
    })
  })
  next.set({ opacity: 0 }, 0).set({ opacity: 1 }, 51.09).set({ scale: S * .931, y: -383 }, 0)
  next.glyphs.stagger(e => .197 * e.word + e.u * .09, {
    y: curve([51.14, -840], [51.61, 0, 0], [52.99, 0, 0], [53.43, -1310]),
    rx: curve([51.14, 100], [51.58, 0, 0], [53.01, 0, 0], [53.38, -96]),
  })
  for (const [i, x] of [-1, 1].entries()) {
    const fruit = orange(finish, 700, i * 2).set({ order: -2 }, 0)
    fruit.add({
      x: curve([52.67, x * 1510], [53.18, x * 866 * S], [53.63, x * 774 * S], [54.16, x * 819 * S], [54.88, x * 1610]),
      y: curve([52.77, x * -981], [53.51, x * -284], [54.03, x * 130], [54.73, x * 1350]),
      rz: curve([52.7, x * -95], [54.8, x * 156]), ry: curve([52.8, x * 57], [53.74, x * -23], [54.89, x * -69]),
    })
  }
  c.to({ ground: '#fcf8e8' }, { at: 52.9, time: .4 }).to({ ground: paper }, { at: 54.24, time: .42 })
  starts.set({ scale: S, y: -226 }, 0)
  starts.glyphs.stagger(e => .38 * e.u, {
    x: curve([54.56, -2220], [54.92, -42], [55.29, 0], [55.67, 26], [56.19, 2000]),
    rz: curve([54.56, -111], [55.12, 0, 0], [55.63, 0, 0], [56.18, 82]),
    y: curve([54.56, 224], [55.16, 0, 0], [55.6, 0, 0], [56.17, 450]),
  })
  const exitScale = curve([54.5, 25], [54.92, 8.6], [55.29, 4.35 * S], [55.74, 4.72 * S], [56.06, 5 * S], [56.53, 4.14 * S], [57.37, 4.85 * S], [57.88, 3.86 * S], [58.34, 6.5])
  const shift = curve([54.5, 152], [54.83, 142], [55.25, 0, 0], [57.55, 0, 0], [57.92, -28], [58.23, 0])
  empty.box.set({ scale: 0 }, 0).add({
    scale: exitScale, x: t => -shift(t) * exitScale(t), y: curve([54.5, 690], [54.8, 121], [55.37, 178], [55.87, 107], [56.34, 248], [57.29, 111], [57.91, 143], [58.51, 1530]),
    rz: curve([54.55, 0], [55.08, 9], [55.7, -1], [56.3, 2], [57.03, 0, 0], [57.68, 0, 0], [58.38, 8]),
  })
  empty.line.set({ color: '#9fa1a8' }, 0)
  empty.send.to({ fill: '#e9e9eb', scale: .9 }, { at: 55.31, time: .28 })
  empty.arrow.to({ stroke: '#b0b2b8' }, { at: 55.31, time: .28 })
  msg.set({ scale: S, y: -194 }, 0).add({ tracking: curve([56.12, .15], [56.61, .02], [57.34, 0, 0]) })
  msg.glyphs.stagger(e => .19 * Math.abs(e.u - .35), {
    scale: curve([55.87, -1, 0], [56.37, .06], [56.64, 0, 0], [57.37, 0, 0], [57.98, -1, 0]),
    y: curve([55.94, 404], [56.27, 64], [56.48, 0, 0], [57.42, 0, 0], [58.08, -793]),
    rz: curve([56, -23], [56.52, 0, 0]),
  })
  sign.box.set({ scale: 0 }, 0).add({
    scale: curve([57.9, 0], [58.22, 7.29 * U], [58.48, 12.3 * U], [58.87, 11.1 * U], [59.67, 12.14 * U], [59.94, 12.14 * U, 0]),
    y: curve([57.9, -260], [58.27, -31], [58.5, 13], [58.94, 0, 0]),
    rz: curve([57.94, -12], [58.31, 3], [58.96, 0, 0]),
  })
  for (let i = 0; i < 4; i++) {
    const fruit = orange(end, [675, 420, 716, 431][i], [0, 2, 1, 0][i]).set({ order: -1 }, 0)
    const x = i < 2 ? -1 : 1
    const y = i % 2 ? 1 : -1
    const a = 57.93 + .118 * i
    fruit.add({
      x: curve([a, 0], [a + .51, x * (W / 2 - 166)], [59.7, x * (W / 2 + 50)], [60, x * (W / 2 + 172)]),
      y: curve([a, y * 1470], [a + .54, y * 482 * K], [59.57, y * 435 * K], [60, y * 479 * K]),
      rz: curve([a, 143], [a + .5, 58], [60, -51]), rx: curve([a, 72], [a + .48, -24], [60, 23]),
    })
  }
  w.cue(47.65, 'foley-paper-touch', { gain: -8 })
  w.cue(48.41, 'swish-soft', { gain: -8 })
  w.cue(49.53, 'foley-card-slide', { gain: -8 })
  w.cue(50.58, 'reverse-whoosh-short-soft', { gain: -8 })
  w.cue(51.17, 'impact-medium-firm', { gain: -6 })
  w.cue(51.82, 'foley-glass-touch', { gain: -8 })
  w.cue(53.27, 'move-zoom-in', { gain: -13 })
  w.cue(54.51, 'whoosh-fast-hard', { gain: -10 })
  w.cue(55.32, 'click-toggle-off-soft', { gain: -8 })
  w.cue(56.42, 'pop-medium-in', { gain: -8 })
  w.cue(57.8, 'reverse-whoosh-short-soft', { gain: -8 })
  w.cue(58.29, 'notification-message-in-soft', { gain: -8 })

  c.set({ ground: '#fff7e8' }, 0).to({ ground: paper }, { at: 1.25, time: .41 })
  cover.set({ scale: pick(1, .71, .64), order: 1 }, 0)
  hero.box.set({ scale: 0 }, 0).add({
    scale: curve([0, 19], [.23, 10.42], [.44, 11.48], [.87, 10.34], [1.23, 11.1], [1.54, 6.7], [1.89, 3.4]),
    y: curve([0, -22], [.32, 28], [.74, 126], [1.19, 102], [1.42, 120], [2, 1480]),
    rz: curve([0, -12], [.44, 3], [1.04, -1], [1.34, -3], [1.8, 17]),
    ry: curve([0, 19], [.44, -6], [.96, 3], [1.76, 44]),
  }).set({ opacity: 0 }, 1.86)
  meet.set({ rz: -6, x: pick(-38, -8, 8) }, 0).add({ y: curve([.1, -130], [.75, -12], [1.18, -51]), rz: curve([.21, 11], [1.26, 0]) })
  meet.glyphs.stagger(.051, {
    y: curve([.02, -760], [.39, 25], [.56, 0, 0], [1.02, 0, 0], [1.48, -1170]),
    rz: curve([.05, 77], [.47, 0, 0], [1.03, 0, 0], [1.41, -49]),
  })
  for (const [i, [x, y, size]] of [[-1, -1, 704], [-1, 1, 616], [1, -1, 515]].entries()) {
    const fruit = orange(first, size * pick(1, .87, .71), [1, 0, 2][i]).set({ order: -1, elev: 27, shade: '#442b1f27' }, 0)
    const offset = i * .06
    fruit.add({
      x: curve([0, x * W * .37], [.35, x * W * .5], [.76, x * W * .423], [1.24 + offset, x * W * .407], [1.85 + offset, x * 1780]),
      y: curve([0, y * 143], [.46, y * 454 * K], [.86, y * 394 * K], [1.3, y * 362 * K], [1.95, y * -788]),
      rz: curve([0, y * 92], [.73, y * 14], [1.3, -y * 27], [1.93, y * -189]),
      rx: curve([0, 29], [.53, x * -23], [1.37, x * 14], [1.88, -60]),
      ry: curve([0, 40 * x], [.7, -11], [1.25, 12], [1.79, x * 73]),
    })
  }
  idea.set({ scale: pick(1, .78, .75) }, 0).add({
    x: curve([1.41, 0], [1.96, -51], [2.67, 0], [3.29, 122]), rz: curve([1.4, -17], [2.14, 3], [2.75, -2], [3.55, -18]),
  })
  your.glyphs.stagger(.033, { x: curve([1.15, 2510], [1.67, 46], [2.06, 0], [2.71, -58], [3.33, -2500]) })
  creative.set({ y: -30 }, 0).add({ tracking: curve([1.5, .27], [2.08, .021], [2.59, 0, 0]) })
  creative.glyphs.stagger(e => .35 * e.u, {
    x: curve([1.34, -2580], [1.87, -33], [2.17, 0, 0], [2.65, 0, 0], [3.22, 2330]),
    y: curve([1.38, 482], [1.81, -46], [2.13, 0, 0], [2.63, 0, 0], [3.35, -270]),
    rz: curve([1.34, -63], [1.78, 9], [2.14, 0, 0], [2.76, 0, 0], [3.29, 76]),
  })
  agent.glyphs.stagger(e => .19 * (1 - e.u), { y: curve([1.68, 1980], [2.19, -22], [2.31, 0, 0], [2.67, 0, 0], [3.28, 1340]), rx: curve([1.63, -107], [2.28, 0, 0]) })
  opener.set({ order: 2 }, 0)
  slice.set({ scale: 0, shade: '#7845123e', elev: 16 }, 0).add({
    x: curve([0, .47 * W], [.49, .396 * W], [1.22, .43 * W], [1.61, .52 * W], [2.17, .373 * W], [2.64, .35 * W], [2.98, .28 * W], [3.53, -26], [3.91, 0, 0]),
    y: curve([0, 597], [.48, 287 * K], [1.11, 406 * K], [1.63, -49], [2.26, -353 * K], [2.62, -315 * K], [3.33, 86], [3.81, 43], [4.4, 105]),
    scale: curve([0, 1.6], [.45, .82 * U], [1.21, 1.31 * U], [1.65, .73 * U], [2.21, .47 * U], [2.65, .45 * U], [3.05, 1.31], [3.4, 3.93], [3.73, 1.29], [4.17, .8 * U]),
    rz: curve([0, -82], [.53, 17], [1.11, 39], [1.76, 223], [2.65, 241], [3.48, 431], [4.29, 531]),
    ry: curve([0, -37], [.73, 13], [1.4, -19], [1.72, -72], [2.55, -4], [3.1, 30], [3.47, 0], [4, -14]),
  })
  slice.set({ opacity: 0 }, 3.69)
  const fitted = w.transfer(slice, picture, { w: 64, h: 64, at: 4.13, by: 4.89, arc: [-26, -90, 176] })
  fitted.set({ opacity: 0, order: 4 }, 0).set({ opacity: 1 }, 3.69).set({ opacity: 0 }, 4.9)
  orange(fitted, 64, 0).add({ rz: curve([4.13, 0], [4.88, 145, 0]), scale: curve([4.25, 0, 0], [4.88, -.13, 0]) })
  art.set({ scale: S, y: -334 }, 0).set({ opacity: 0 }, 5.48).add({ wdth: curve([3.78, -17], [4.45, 4], [4.96, 12]) })
  art.glyphs.stagger(e => .24 * e.u, {
    y: curve([3.38, -969], [3.92, 0, 0], [4.58, 0, 0], [5.19, -1030]),
    rz: curve([3.42, -19], [3.99, 0, 0], [4.67, 0, 0], [5.21, 28]),
  })
  const moveIn = curve([4.01, 3.5 * S], [4.74, 3.93 * S], [5.31, 4.83 * S], [5.52, 4.85 * S], [6.08, 4.7 * S], [6.41, 4.88 * S], [6.84, 10.48 * U], [7.13, 6.67 * U], [7.5, 3.5 * S])
  const pan = curve([4.48, 0], [5.12, 2], [5.69, -16], [6.11, -4], [6.36, 7], [6.76, 144], [6.93, 146], [7.38, 28])
  input.box.set({ scale: 0 }, 0).add({
    scale: moveIn, x: t => -pan(t) * moveIn(t),
    y: curve([4.02, 1370], [4.47, 386], [4.76, 295], [5.36, 167], [5.76, 124], [6.14, 139], [6.58, 6], [6.92, 2], [7.42, 1483]),
    rz: curve([4.15, 19], [4.87, -6], [5.47, 1], [6.23, -1], [6.85, 2], [7.36, -16]),
    ry: curve([4.15, -19], [4.85, -4], [5.54, 5], [6.14, 1], [7.02, -8]),
  }).set({ stroke: tint, strokeWidth: 2 }, 4.12).set({ stroke: '#1012180d', strokeWidth: .5 }, 4.89)
  picture.set({ opacity: 0, scale: .7 }, 0).glide({ opacity: 1, scale: 1 }, { at: 4.68, by: 4.89 })
  orange(picture, 55.68, 0).set({ rz: 145, opacity: 0 }, 0).set({ opacity: 1 }, 4.9)
  input.send.set({ fill: '#e9e9eb', scale: .9 }, 0).to({ fill: accent, scale: 1 }, { at: 4.88, time: .17 })
  input.line.set({ color: '#9fa1a8' }, 0).say(4.89, 'Message agentica').set({ opacity: 0 }, 5.26)
  input.arrow.set({ stroke: '#b0b2b8' }, 0).to({ stroke: ink }, { at: 4.88, time: .17 })
  input.plus.add({ rz: 90 }, ease(4.32, 4.94))
  brief.set({ typed: 0 }, 0)
  const caret = w.shape({ parent: input.box, w: 1.5, h: 22, fill: tint, opacity: 0 })
  caret.set({ opacity: 1 }, 5.26).set({ opacity: 0 }, 6.26)
  const key = curve([5.26, 0], [5.37, 4], [5.6, 12], [5.84, 17], [5.98, 22])
  brief.add({ typed: t => Math.floor(key(t)) })
  caret.add({ x: t => -118 + brief.caret(t)[0] })
  const press = pointer(w, { kind: 'arrow', id: 'fire', order: 3, parent: input.box, size: 22, elev: 2, x: 188, y: 141, opacity: 0, pressure: envelope(6.71, 6.83, 6.95) })
  press.glide({ opacity: 1 }, { at: 6.24, by: 6.43 }).reach(input.send, { at: 6.28, by: 6.7, until: 6.86, offset: [4, 5], arc: { x: -16 } })
    .glide({ opacity: 0, x: 168, y: 49 }, { at: 6.87, by: 7.11 })
  input.launch(6.84)
  w.cue(0, 'impact-light-firm', { gain: -8 })
  w.cue(.41, 'swish-soft', { gain: -8 })
  w.cue(1.31, 'whoosh-fast-medium', { gain: -8 })
  w.cue(1.78, 'foley-paper-slide', { gain: -8 })
  w.cue(2.64, 'reverse-whoosh-medium-strong', { gain: -8 })
  w.cue(3.36, 'props-splash', { gain: -14 })
  w.cue(4.29, 'swipe-fast-soft', { gain: -8 })
  w.cue(4.89, 'pop-small-in', { gain: -8 })
  w.cue(5.25, 'keyboard-typing-quick-short', { gain: -11 })
  w.cue(6.43, 'zip-in-soft', { gain: -8 })

  const receipt = w.text('Delivered', { parent: sent.shell, font: 'ui', size: 12.5, wght: 408, tracking: -.006, color: '#9a9ca3', align: 'right', x: sent.width / 2 - 8, y: 35, opacity: 0 })
  receipt.glide({ opacity: 1 }, { at: 7.17, by: 7.33 }).say(7.54, 'Read 9:12 AM')
  chat.set({ scale: 0 }, 0).add({
    scale: curve([6.86, 2.4 * S], [7.2, 6.32 * S], [7.93, 6.14 * S], [8.23, 5.42 * U], [8.42, 5.08 * U], [8.83, 5.27 * U], [9.18, 5 * U], [9.42, 3.42 * U], [10.08, 4 * U], [10.58, 6.9 * U], [11.08, 4.84 * U], [11.54, 5.21 * U], [12.34, 8.67 * U]),
    x: curve([6.86, -640], [7.23, -106 * S], [7.97, -69 * S], [8.37, 126 * U], [8.8, 52], [9.19, 174 * side], [9.46, 433 * side], [10.02, 474 * side], [10.58, 92 * side], [11.11, 173 * S], [11.54, 273 * S], [12.34, 324 * S]),
    y: curve([6.86, 190], [7.18, -111], [7.99, -168], [8.32, -204], [8.57, 12], [8.86, 428 * U], [9.25, 339 * U], [9.64, pick(81, 277, 185)], [10.28, pick(43, 290, 170)], [10.69, -40], [11.13, -183], [11.6, -254], [12.34, -612 * U]),
    rz: curve([6.86, 9], [7.23, -1], [7.95, 0], [8.35, -3], [8.83, 2], [9.54, -2], [10.05, 3], [10.62, -5], [11.26, 1], [12.34, 17]),
  })
  sent.shell.set({ opacity: 0, y: 98, scale: .24, x: 104 }, 0).glide({ opacity: 1, scale: 1, y: 0, x: 14 }, { at: 6.89, by: 7.2, bias: .69, arc: { y: -15 } })
    .glide({ x: 172, y: 171, opacity: 0 }, { at: 8.35, by: 8.85 })
  busy.box.set({ y: -178, opacity: 0 }, 0).glide({ opacity: 1, y: -81 }, { at: 8.19, by: 8.73 })
    .glide({ y: -41 }, { at: 9.24, by: 9.67 }).glide({ y: -178 }, { at: 10.23, by: 10.79 })
  busy.expand(8.51)
  busy.box.glide({ opacity: 0 }, { at: 10.47, by: 10.71 })
  reply.shell.set({ w: 70, x: -86, y: 76, scale: 0 }, 0).glide({ scale: 1 }, { at: 7.7, by: 8.05, arc: { scale: .084 } })
    .glide({ w: reply.width, x: -121 + reply.width / 2 }, { at: 8.02, by: 8.3 })
    .glide({ x: -243, y: 113, opacity: 0 }, { at: 8.55, by: 9.15 })
  reply.line.set({ scale: .65, opacity: 0 }, 0).glide({ scale: 1, opacity: 1 }, { at: 8.08, by: 8.28 })
  for (let i = 0; i < 3; i++) {
    const dot = w.shape({ parent: reply.shell, x: (i - 1) * 16, w: 9, h: 9, radius: 4.5, fill: '#b6b8bd', y: 2 })
    const at = 7.74 + i * .06
    dot.add({ y: -5 }, envelope(at, at + .13, at + .27)).to({ fill: grey }, { at, time: .1 })
      .glide({ scale: 0 }, { at: 8, by: 8.13 })
  }
  pink.shell.set({ x: 115, y: 89, scale: 0 }, 0)
    .glide({ x: 9, y: 34, scale: 1 }, { at: 9.21, by: 9.65, arc: { y: -26, scale: .075 } })
    .glide({ x: 31, y: 13 }, { at: 10, by: 10.55 })
    .glide({ x: 243, y: -102 }, { at: 10.76, by: 11.24 })
  answer.shell.set({ x: -114, y: 133, scale: 0 }, 0).glide({ scale: 1, x: -43, y: 82 }, { at: 10.71, by: 11.14, arc: { x: 19, scale: .068 } })
  for (const [i, row] of [change, course].entries()) {
    row.set({ scale: pick(.80, .8, .59), x: -398 * side, y: pick(-192, -381, -265) + i * pick(245, 238, 179) }, 0)
    row.glyphs.stagger(e => .21 * (1 - e.u) + i * .12, {
      x: curve([8.76, -1760], [9.26, -54], [9.72, 0, 0], [10, 13], [10.48, -2070]),
      rz: curve([8.76, i ? -93 : 83], [9.29, 0, 0], [10.08, 0, 0], [10.5, -52]),
      y: curve([8.77, i ? 550 : -380], [9.26, 0], [9.96, -28], [10.51, i ? 586 : -501]),
    })
  }
  flight.set({ opacity: 0 }, 0).set({ opacity: 1 }, 10.3).set({ scale: S, color: blue, y: -252 }, 0).add({ y: curve([10.65, -50], [11.17, -23], [11.69, 22], [12.41, -90]) })
  flight.glyphs.stagger(e => .22 * e.u, {
    y: curve([10.32, -1080], [10.82, 0, 0], [11.54, 0, 0], [12.12, -1020]),
    x: curve([10.4, 1130], [10.86, 0, 0], [11.62, 0, 0], [12.32, -1628]),
    rx: curve([10.4, -86], [10.92, 0, 0]), rz: curve([10.46, -44], [10.89, 0, 0]),
  })
  const flood = w.shape({ parent: talk, order: -1, x: -62, y: 198, w: 100, h: 100, radius: 50, fill: blush, scale: 0 })
  flood.glide({ scale: 32 }, { at: 11.33, by: 12.28, bias: 1.53 })
  w.cue(7.19, 'notification-message-out-soft', { gain: -8 })
  w.cue(7.54, 'data-tick', { gain: -8 })
  w.cue(8.08, 'pop-medium-in', { gain: -8 })
  w.cue(8.68, 'swish-medium', { gain: -8 })
  w.cue(9.35, 'notification-message-out-soft', { gain: -8 })
  w.cue(10.35, 'swipe-medium-soft', { gain: -8 })
  w.cue(10.93, 'notification-message-in-soft', { gain: -8 })
  w.cue(11.66, 'reverse-whoosh-short-strong', { gain: -8 })

  c.set({ ground: blush }, 12.34).to({ ground: paper }, { at: 12.85, time: .46 })
  const proofSize = pick(2.38, 1.91, 1.87)
  const detail = curve([12.34, 10.1 * U], [12.9, 5.36 * U], [13.33, 2.8 * U], [13.67, proofSize], [14.29, proofSize * .953], [14.48, proofSize], [14.99, 5.04 * S], [15.21, 4.93 * S], [15.63, proofSize * 1.28], [15.87, proofSize * 1.26, 0])
  const level = curve([12.34, 352 * U], [12.86, 211 * U], [13.31, 175], [13.77, 124], [14.29, 90], [14.53, 117], [14.98, -283 * S], [15.23, -237 * S], [15.61, 62], [15.87, 74, 0])
  proof.card.set({ scale: 0 }, 0).add({
    scale: detail, y: level,
    x: curve([12.34, 994 * U], [12.67, 612 * U], [12.99, 21], [13.28, -56], [13.65, 0], [14.37, 49], [14.99, 506 * S], [15.19, 489 * S], [15.62, 14], [15.87, 0, 0]),
    rz: curve([12.34, 10], [12.87, -1], [13.33, -7], [13.74, 2], [14.52, -2], [14.99, 4], [15.61, -.6], [15.87, 0, 0]),
    ry: curve([12.34, -5], [12.99, 7], [13.55, -9], [14.3, 3], [15.16, 8], [15.65, -.8], [15.87, 0, 0]),
  }).glide({ opacity: 0 }, { at: 15.87, by: 16.01 })
  proof.art.fruit.add({ rz: -182 }, ease(12.34, 13.4, .83))
  proof.art.logo.glyphs.stagger(.06, { y: curve([12.34, -29], [12.62, 6], [13.05, 0, 0]), rx: curve([12.34, -53], [12.66, 11], [12.94, 0, 0]) })
  title.set({ scale: pick(1, .7, .7), y: -359 }, 0).add({ rz: curve([13.06, -9], [13.8, -3], [14.65, 3]) })
  title.glyphs.stagger(e => .24 * e.u, {
    x: curve([12.94, -2260], [13.45, -56], [13.83, 0], [14.18, 22], [14.7, 2350]),
    ry: curve([13.12, 77], [13.61, 0, 0], [14.19, 0, 0], [14.65, -76]),
  })
  const open = pointer(w, { parent: proof.card, kind: 'arrow', id: 'view', order: 3, x: 300, y: 161, size: 26, elev: 2.1, pressure: envelope(15.57, 15.72, 15.84), opacity: 0 })
  open.glide({ opacity: 1 }, { at: 15.04, by: 15.35 }).reach(proof.clip, { at: 15, by: 15.54, until: 15.76, offset: [81, 13], arc: { y: -31 } })
    .glide({ opacity: 0 }, { at: 15.77, by: 15.87 })
  const previewPress = envelope(15.58, 15.72, 15.85)
  w.all(proof.clip, proof.art.wrap).add({ scale: -.015 }, previewPress)
  print.wrap.set({ opacity: 0, scale: 0, elev: 7, shade: '#37080830' }, 0).set({ opacity: 1 }, 15.87)
    .set({ opacity: 0 }, 19.59).add({
      scale: curve([15.87, detail(15.87)], [16.14, 4.62 * S], [16.48, 3.36 * S], [16.83, 3.31 * S], [17.14, 4.52 * S], [17.33, 6.35 * U], [17.92, 2.24 * U], [18.42, 1.78 * U], [18.97, 1.93 * U], [19.61, 1.2 * U]),
      y: curve([15.87, level(15.87) - 34.5 * detail(15.87)], [16.21, 192], [16.68, 167], [16.94, 126], [17.39, 9], [17.79, -239], [18.38, -218], [18.78, -241], [19.58, -1390]),
      x: curve([15.87, 0], [16.16, -123 * S], [16.55, 5], [16.87, 31], [17.34, -812 * U], [17.98, -146 * S], [18.44, -91 * S], [18.93, -61 * S], [19.58, 104 * S]),
      rz: curve([15.87, 0], [16.24, 2.84], [16.77, -2], [17.39, -11], [18.05, -4], [18.91, -8], [19.52, 4]),
    })
  print.wrap.set({ radius: 20 }, 15.87).glide({ radius: 0 }, { at: 15.87, by: 16.2 })
  print.fruit.add({ rz: curve([15.87, -182], [16.31, -203], [16.86, -226], [17.67, -452], [18.62, -473]) })
  close.set({ scale: S, y: -362, color: white }, 0)
  c.to({ ground: blue }, { at: 15.83, time: .19 }).to({ ground: paper }, { at: 17.27, time: .35 })
  close.add({ wdth: curve([16.14, -32], [16.47, 32], [16.77, 39], [17.17, 49]) })
  close.glyphs.stagger(e => .21 * e.u, {
    scale: curve([15.81, -1, 0], [16.19, .02], [16.37, 0, 0], [16.75, 0, 0], [17.3, 1.49]),
    y: curve([15.85, -608], [16.32, 0, 0], [16.73, 0, 0], [17.22, -999]),
    rx: curve([15.87, -93], [16.29, 0, 0]),
  })
  more.shell.set({ scale: 0 }, 0).add({
    scale: curve([17.37, 0], [17.99, 7.7 * S], [18.31, 6.6 * S], [18.65, 6.89 * S], [19.1, 5.7 * S], [19.53, 3.64 * S], [20, 2.33 * S]),
    y: curve([17.37, 1010], [18, 219], [18.54, 170], [18.97, 158], [19.42, -215], [20.06, -1340]),
    x: curve([17.38, W * .54], [18.06, 60 * S], [18.61, 0], [19.49, 315 * S], [20.12, 30 * S]),
    rz: curve([17.5, -17], [18.18, 2], [18.63, -.5], [19.5, 3]),
  })
  thread.set({ scale: S, y: -333 }, 0).add({
    y: curve([19.1, 1550], [19.92, 1007], [20.41, 795], [20.93, 10], [21.26, -40], [21.62, -16], [22.24, 27], [22.78, -824]),
    rz: curve([19.5, -12], [20.31, -2], [21.16, 4], [21.89, -2]),
  })
  thread.glyphs.stagger(e => .32 * e.u, {
    y: curve([19.53, 148], [20.22, -93], [20.65, 0, 0], [21.06, -18], [21.63, 1], [22.22, 0, 0], [22.71, -428]),
  })
  const files = [lime.card, ruby.card]
  files.forEach((card, i) => {
    const dir = 2 * i - 1
    const a = .647 * i
    card.set({ scale: 0 }, 0).add({
      scale: curve([18.91 + a, 1.6 * U], [19.45 + a, 3.29 * S], [19.98 + a, 2.66 * S], [20.81 + i * .14, 1.53 * U], [21.56, 1.58 * S], [22.08, 1.76 * S], [22.62, 3.3 * U], [22.93, 6.2 * U]),
      x: curve([18.98 + a, -240 * S], [19.52 + a, -98 * S], [20.12 + a, -52 * S], [20.97 + i * .22, dir * 425 * S], [21.58, dir * 447 * S], [22.02, dir * 466 * S], [22.93, dir * 1144 * S]),
      y: curve([18.95 + a, 1430], [19.55 + a, 34], [19.93 + a, -136], [20.31 + a * .66, i ? 2 : -572], [20.83 + i * .24, 135 - 82 * dir], [21.46, 82 - 81 * dir], [22.12, 55 + 17 * dir], [22.93, i ? -489 : 673]),
      rz: curve([18.95 + a, 11 * dir], [19.59 + a, dir * -3], [20.59 + i * .27, 3 * dir], [21.04, dir * 10], [21.28, dir * 2], [21.93, dir * -1], [22.39, dir * 6], [22.93, 69]),
      ry: curve([19 + a, -22], [19.62 + a, 4], [20.91, dir * 26], [21.52, dir * -12], [22.12, dir * -2], [22.93, dir * -36]),
    })
  })
  c.to({ ground: '#ffe5ae' }, { at: 20.77, time: .47 })
  w.cue(12.34, 'impact-deep-firm', { gain: -8 })
  w.cue(13.13, 'foley-card-slide', { gain: -8 })
  w.cue(14.61, 'move-zoom-in', { gain: -12 })
  w.cue(15.72, 'click-mouse-medium', { gain: -5 })
  w.cue(15.87, 'appear-flip-quick', { gain: -10 })
  w.cue(16.86, 'swipe-medium-soft', { gain: -8 })
  w.cue(17.98, 'notification-message-out-soft', { gain: -8 })
  w.cue(19.28, 'foley-card-slide', { gain: -8 })
  w.cue(19.96, 'foley-paper-slide', { gain: -8 })
  w.cue(20.82, 'move-spin', { gain: -12 })
  w.cue(22.41, 'reverse-whoosh-short-strong', { gain: -8 })

  c.set({ ground: '#fff9ec' }, 22.93).to({ ground: paper }, { at: 24.52, time: .44 })
  const three = w.text('Three', { parent: compare, ...pop, size: 224 })
  for (const [i, line] of [three, range].entries()) {
    line.set({ x: -473 * side, y: pick(-115, -546, -407) + i * pick(213, 163, 118), scale: pick(1, .88, .67) }, 0)
      .add({ x: curve([22.93, -1040], [23.27, -55], [23.89, 1], [24.31, 20], [24.89, -2234]) })
    line.glyphs.stagger(e => .24 * e.u + i * .16, {
      rx: curve([22.83, 106], [23.19, -7], [23.56, 0, 0], [24.22, 0, 0], [24.63, 90]),
      y: curve([22.93, -260], [23.27, 10], [23.53, 0, 0], [24.18, 0, 0], [24.8, -460]),
    })
  }
  wraps.forEach(({ wrap, fruit }, i) => {
    const a = .17 * i
    const j = i - 1
    const b = pick(1.54, 1.32, 1)
    const x = pick(461, 0, 0)
    const y = pick(0, 135, 143) + j * pick(329, 280, 211)
    wrap.set({ scale: 0, elev: 9, shade: '#26081832' }, 0)
    wrap.add({
      scale: curve([22.93, 5.61 * U], [23.22 + a, b * 1.06], [23.82, b], [24.3, b * .94], [24.91 + a, b * .59], [25.49, 1.12 * U], [26.31, 1.76 * U]),
      rz: curve([22.93, -43 + i * 20], [23.29 + a, 5], [23.81, -2], [24.28, pick(-5, -4, -3)], [24.92 + a, j * 13], [25.61, j * 15], [26.46, 54 + j * 14]),
      x: curve([22.93, 1710 * i], [23.29 + a, x + 108 - i * 78], [23.86, x + 37 * j], [24.28, x + 49 * j], [24.86 + a, j * 468 * S], [25.49, j * 488 * S], [26.31 + a, -1656 + j * 560 * S]),
      y: curve([22.93, j * H], [23.27 + a, y], [23.85, y + 13], [24.3, y - 20], [24.94 + a, -246 + Math.abs(j) * 52], [25.52, -227 + Math.abs(j) * 52], [26.43, -1310]),
    })
    fruit.add({ rz: curve([22.93, -119], [23.66, -28], [24.42, -1], [25.13, 68], [26.46, 153]) })
  })
  buildSite.shell.set({ scale: 0 }, 0).add({
    scale: curve([24.45, 0], [24.99, 7.72 * S], [25.38, 7.08 * S], [25.72, 7.55 * S], [26.27, 8.7 * S], [26.46, 14.89 * S]),
    y: curve([24.45, 921], [25.09, 181], [25.47, 153], [25.84, 190], [26.2, 15], [26.46, -19]),
    x: curve([24.64, W * .35], [25.13, 26], [25.73, 0], [26.06, -31], [26.46, -308 * S]),
    rz: curve([24.56, 33], [25.12, -2], [25.68, 1], [26.06, -2], [26.46, 10]),
  })
  c.set({ ground: '#102fb4' }, 26.46)
  const lines = [
    '<!doctype html>',
    '<html lang="en">',
    '<title>Pulp</title>',
    '<link rel="stylesheet" href="pulp.css">',
    '<main>',
    '  <nav>Pulp</nav>',
    '  <h1>Freshly squeezed.</h1>',
    '  <a href="#fruit">Pick a flavour</a>',
    '  <img src="orange.png" alt="Sliced orange">',
    '</main>',
  ]
  const section = w.group({ parent: html, clip: html })
  const rows = lines.map((s, i) => w.text(s, { parent: section, x: -211, y: -68.5 + i * 17.05, font: 'code', size: 11, color: '#2b2d31', align: 'left' }))
  w.shape({ parent: section, w: 466, h: 76, y: 57, fill: '#ffffff00', fill2: white, gradMix: 1, gradAngle: 90 })
  html.set({ scale: 0 }, 0).add({
    scale: curve([26.46, 12.24 * S], [26.77, 9.2 * S], [27.16, 5.68 * S], [27.54, 3.46 * S], [28.14, 3.12 * S], [28.49, 3.57 * S], [28.94, 6.69 * S], [29.36, 9.43 * S], [29.67, 10.84 * S], [29.99, 23.1 * S]),
    x: curve([26.46, 1842 * S], [26.8, 1384 * S], [27.48, 144 * S], [27.93, 16 * S], [28.36, -6 * S], [28.9, 645 * S], [29.19, 1112 * S], [29.51, 1237 * S], [29.99, 2884 * S]),
    y: curve([26.46, 730 * S], [26.89, 480 * S], [27.45, 178], [28.12, 142], [28.49, 103], [28.94, -148 * S], [29.46, -321 * S], [29.99, -796 * S]),
    rz: curve([26.46, 21], [26.76, 5], [27.28, -3], [27.95, 0], [28.34, 2], [28.94, -3], [29.47, -.5], [29.99, 0]),
    ry: curve([26.46, -7], [27.54, 6], [28.32, -2], [29.22, 1], [29.99, 0]),
  })
  w.all(...rows).stagger(.066, { x: curve([26.27, 162], [26.72, 0, 0]), y: curve([26.49, 6], [27.05, 0, 0]) })
  code.set({ y: -330, scale: S }, 0).add({
    rz: curve([26.84, 12], [27.61, -3], [28.43, 0], [29.02, -9]),
    tracking: curve([26.88, .14], [27.53, .01], [28.21, 0, 0], [28.87, .16]),
  })
  code.glyphs.stagger(e => .18 * e.u, {
    y: curve([26.73, -903], [27.31, 0, 0], [28.18, 0, 0], [28.84, -1120]),
    rz: curve([26.87, -41], [27.41, 0, 0], [28.33, 0, 0], [28.84, 42]),
  })
  const selected = w.shape({ parent: section, x: -171.2, y: 33.8, ax: 0, w: 0, h: 16.8, fill: '#a0c8ff73', order: -1 })
  selected.glide({ w: 112.6 }, { at: 28.63, by: 29.42, bias: .83 })
  const main = home(web)
  c.set({ ground: '#d2ebfd' }, 29.99).to({ ground: paper }, { at: 33.31, time: .53 })
  site.set({ scale: 0 }, 0).add({
    scale: curve([29.99, 3.59 * S], [30.38, 1.96 * S], [30.78, 1.46 * S], [31.23, 1.35 * S], [31.68, 1.03 * U], [32.22, .95 * U], [32.69, 1.02 * U], [33.06, 1.21 * U], [33.56, 1.33 * U], [34.23, .58 * U]),
    x: curve([29.99, 899 * S], [30.34, 385 * S], [30.86, -23 * S], [31.23, -51 * S], [31.9, 11 * S], [32.69, 41 * S], [33.4, 2], [34.21, -813 * S]),
    y: curve([29.99, 41], [30.58, 88], [31.12, -64], [31.68, 114], [32.36, 128], [32.72, 93], [33.29, 19], [33.91, -943], [34.76, -1462]),
    rz: curve([29.99, 0], [30.3, -2], [30.95, 2], [31.67, -4], [32.46, 1], [33.06, 3], [34.26, -27]),
    ry: curve([29.99, -9], [30.61, 8], [31.25, -3], [31.88, 4], [32.27, 0], [33.57, -26]),
  })
  main.mast.glyphs.stagger(.05, { y: curve([30.09, -172], [30.54, 0, 0]) })
  main.rule.set({ sx: 0 }, 0).glide({ sx: 1 }, { at: 30.13, by: 30.79 })
  main.h2.glyphs.stagger(.017, { x: curve([29.85, 588], [30.28, 0, 0]), rx: curve([29.79, -73], [30.37, 0, 0]) })
  main.cta.set({ scale: 0 }, 0).to({ scale: 1 }, { at: 30.4, time: .29 })
  for (const [i, item] of main.stack.entries()) {
    const a = [29.88, 30.86, 31.77][i]
    const b = [30.85, 31.77, 33.14][i]
    item.add({
      y: curve([a, 744], [a + .4, 4], [b, -22], [b + .49, -701]),
      rz: curve([a, 113], [a + .54, 8], [b, -5], [b + .51, -141]),
      rx: curve([a, 74], [a + .35, -11], [b, 0], [b + .55, -63]),
    })
  }
  launch.set({ y: -361, scale: pick(1, .82, .76) }, 0)
  launch.glyphs.stagger(e => .34 * (1 - e.u), {
    y: curve([30.99, -802], [31.55, -5], [32.02, 4], [32.54, 8], [33.06, -906]),
    x: curve([31, 904], [31.43, 78], [31.98, 0], [32.54, -12], [33.12, -604]),
    rz: curve([31.06, -91], [31.56, 0, 0], [32.4, 0, 0], [33.19, 86]),
  })
  w.cue(22.93, 'impact-light-hard', { gain: -8 })
  w.cue(23.27, 'foley-paper-touch', { gain: -8 })
  w.cue(23.49, 'foley-card-touch', { gain: -8 })
  w.cue(24.49, 'swipe-medium-soft', { gain: -8 })
  w.cue(25.03, 'notification-message-out-soft', { gain: -8 })
  w.cue(26.02, 'zip-out-medium', { gain: -8 })
  w.cue(26.46, 'keyboard-return-firm', { gain: -8 })
  w.cue(26.8, 'keyboard-typing-quick-short', { gain: -13 })
  w.cue(28.56, 'swipe-fast-soft', { gain: -8 })
  w.cue(29.55, 'reverse-whoosh-short-strong', { gain: -8 })
  w.cue(29.99, 'impact-medium-hard', { gain: -7 })
  w.cue(30.87, 'swish-soft', { gain: -8 })
  w.cue(31.76, 'swish-medium', { gain: -8 })
  w.cue(32.94, 'whoosh-medium-soft', { gain: -8 })

  call.set({ y: 136, scale: S, color: blue }, 0).add({
    y: curve([33.44, 272], [34.03, 42], [34.55, -108], [34.86, -24], [35.25, 138], [35.69, 187], [36.4, 316]),
    wdth: curve([33.55, -32], [34.32, 12], [34.95, 4], [35.41, -14], [36, 16]),
    rz: curve([33.6, -11], [34.35, 1], [34.94, -3], [35.54, 2], [36.14, 0]),
  })
  call.glyphs.stagger(e => .31 * e.u, {
    y: curve([33.1, 1400], [33.73, 0, 0], [35.28, 0, 0], [35.96, 1560]),
    rz: curve([33.21, 96], [33.93, 0, 0], [35.46, 0, 0], [36.07, 88]),
  })
  const callScale = curve([33.76, 0, 0], [34.29, 4.49 * U], [34.86, 6.71 * U], [35.27, 7.2 * U], [35.87, 9.41 * U], [36.15, 8.83 * U], [36.58, 4.68 * U], [37.18, 3.42 * U])
  okay.box.set({ scale: 0 }, 0).add({
    scale: callScale,
    y: curve([33.76, -932], [34.32, -307], [34.62, -341], [35.16, -161], [35.89, -8], [36.14, 11], [36.86, -390], [37.35, -1047]),
    rz: curve([33.94, 21], [34.63, -2], [35.23, 1.5], [35.97, 0], [36.95, -5]),
    ry: curve([34.19, 16], [34.81, -8], [35.84, 2], [36.45, 0]),
  })
  okay.expand(34.79)
  const trackAsk = curve([36.1, 2.81 * U], [36.78, 3.1 * U], [37.16, 4.56 * U], [37.59, 5.07 * U], [38.32, 8.8 * U], [38.92, 7.46 * U], [39.16, 6.1 * U], [39.62, 6.33 * U], [40.01, 10.55 * U], [40.3, 18 * U], [40.78, 32])
  const permittedAt = 38.79
  ask.set({ scale: 0 }, 0).add({
    scale: trackAsk,
    x: curve([36.14, -547 * S], [36.79, -54 * S], [37.21, 0], [37.69, 31 * U], [38.27, 487 * U], [38.75, 439 * U], [39.17, 283 * U], [39.63, 322 * U], [40.03, 1005 * U], [40.38, 2097 * U], [40.79, 3590]),
    y: curve([36.15, 1570], [36.86, 137], [37.26, 47], [37.68, 90], [38.36, -127], [38.84, -218 * U], [39.18, -278 * U], [39.67, -310 * U], [40.03, -439 * U], [40.25, -670 * U], [40.78, -1335]),
    rz: curve([36.16, -11], [36.79, 2], [37.38, -1], [37.86, 3], [38.34, -4], [38.86, -2], [39.28, 1], [39.84, 0], [40.78, -21]),
    ry: curve([36.15, 45], [36.94, -8], [37.52, 3], [37.98, -4], [38.76, 1], [39.5, 0]),
  }).glide({ h: 131 }, { at: permittedAt, by: 39.07 })
  request.add({ y: 27.39 }, ease(permittedAt, 39.07))
  allow.add({ scale: -.05 }, envelope(38.62, 38.74, 38.82))
    .to({ fill: '#b4d7fb' }, { at: 38.32, time: .21 })
  w.all(allow, deny, always).glide({ opacity: 0, scale: .86 }, { at: permittedAt, by: 38.94 })
  const hand = pointer(w, { parent: ask, kind: 'arrow', id: 'confirm', order: 3, size: 23, x: 162, y: 107, elev: 2, opacity: 0, pressure: envelope(38.61, 38.72, 38.8) })
  hand.glide({ opacity: 1 }, { at: 37.55, by: 37.84 }).reach(allow, { at: 37.63, by: 38.36, until: 38.8, offset: [4, 4], arc: { y: -34 } })
    .glide({ opacity: 0, x: 4, y: 118 }, { at: 38.8, by: 39.24 })
  permit.set({ opacity: 0 }, 0).glide({ opacity: 1 }, { at: 38.9, by: 39.11 })
  tick.set({ trimTo: 0 }, 0).glide({ trimTo: 1 }, { at: 38.93, by: 39.22 })
  const once = w.text('Just once.', { parent: approval, ...curl, size: 265, color: blue, scale: S, y: 287 })
  once.set({ opacity: 0 }, 0).set({ opacity: 1 }, 38.77)
  once.glyphs.stagger(.025, {
    y: curve([38.8, 1270], [39.33, 32], [39.77, -7], [40.54, 403]),
    x: curve([38.8, -701], [39.32, -18], [39.71, 6], [40.38, 2317]),
  })
  c.to({ ground: '#e2effd' }, { at: 38.81, time: .45 }).to({ ground: '#fff8de' }, { at: 40.28, time: .48 })
  approval.glide({ opacity: 0 }, { at: 40.27, by: 40.65 })
  const dialFruit = orange(dial, 794, 0).set({ elev: 29, shade: '#8845213d' }, 0)
  const marks = w.group({ parent: dial })
  const hands = w.group({ parent: dial })
  w.shape({ parent: marks, w: 653, h: 653, radius: 326.5, fill: '#fffbed' })
  const numbers = Array.from({ length: 12 }, (_, i) => {
    const angle = Math.PI * i / 6
    return w.text(String(i === 0 ? 12 : i), { parent: marks, ...pop, size: 64, color: blue, x: Math.sin(angle) * 252, y: -Math.cos(angle) * 252 })
  })
  w.all(...numbers).stagger(.026, { scale: curve([40.35, -1, 0], [40.7, .15], [40.88, 0, 0]) })
  const hour = w.shape({ parent: hands, w: 32, h: 181, radius: 16, ay: .925, fill: blue })
  const minute = w.shape({ parent: hands, w: 24, h: 225, radius: 12, ay: .94, fill: blue })
  w.shape({ parent: hands, w: 49, h: 49, radius: 25, fill: blue })
  w.shape({ parent: hands, w: 17, h: 17, radius: 8.5, fill: '#ff6625' })
  const wind = curve([40.16, -47], [40.84, 17], [41.5, 88], [42.27, 219], [42.63, 257], [42.9, 270, 0])
  hour.add({ rz: wind })
  minute.add({ rz: t => 12 * wind(t) })
  dialFruit.add({ rz: t => -wind(t) * .8 })
  dial.set({ scale: 0 }, 0).add({
    scale: curve([40.26, 0, 0], [40.68, 1.28], [41.14, 1.1], [41.6, .79 * U], [42.31, .79 * U], [42.84, .77 * U], [43.23, .91 * U], [43.82, pick(1.22, .88, .6)], [44.28, .589 * U], [44.76, .18 * U], [45.09, 0, 0]),
    y: curve([40.29, 96], [40.9, -4], [41.29, -69], [41.76, -163], [42.59, -129], [43.1, -147], [43.74, pick(-31, -134, -31)], [44.37, -227], [44.8, -194]),
    x: curve([40.31, -37], [41.24, -18], [41.88, 38], [42.68, 4], [43.34, pick(-344, 0, -201)], [43.84, pick(-482, 0, -278)], [44.78, -536 * S]),
    ry: curve([40.32, -53], [40.96, 17], [41.48, -16], [41.98, 3], [42.88, 0], [43.43, -18], [44.08, 6], [44.93, -10]),
  })
  remind.set({ y: pick(334, 248, 248), scale: pick(1, .684, .71) }, 0)
  const arc = Array.from({ length: 101 }, (_, i): [number, number] => {
    const a = (i - 50) * .026
    return [818 * Math.sin(a), 818 * (Math.cos(a) - 1)]
  })
  followPath(remind, arc, curve([41.3, .65], [42.17, .51], [42.68, .48], [43.1, .34]), envelope(41.19, 42.39, 43.37, .57, 1.72))
  remind.glyphs.stagger(e => .47 * e.u, {
    x: curve([41, 2408], [41.56, 14], [42.12, 0, 0], [42.62, 0, 0], [43.27, -2141]),
    y: curve([41.13, -514], [41.66, 0, 0], [42.55, 0, 0], [43.23, 284]),
    rz: curve([41.06, -79], [41.6, 0, 0], [42.58, 0, 0], [43.26, 46]),
  })
  const nine = w.text('9 am', { parent: later, ...pop, x: pick(481, 0, 256), y: pick(4, 389, 19), size: 378, scale: pick(.92, .84, .51) })
  nine.glyphs.stagger(e => .16 * e.u, {
    scale: curve([43, -1, 0], [43.41, .05], [43.6, 0, 0], [43.99, 0, 0], [44.54, -1, 0]),
    y: curve([43.06, 70], [43.53, 0, 0], [43.98, 0, 0], [44.61, -964]),
  })
  c.to({ ground: paper }, { at: 43.91, time: .51 })
  const bell = w.shape({ parent: chip, x: -51, points: contoursOf('M6.25 10.75a5.75 5.75 0 0 1 11.5 0v4.5l1.75 2.5H4.5l1.75-2.5Z', 11.25, 37), y: -1.05, fill: '#00000000', strokeWidth: 1.35, stroke: ink })
  w.shape({ parent: bell, y: 6.99, points: [[[-1.5, -.1], [-.9, .58], [0, .86], [.9, .58], [1.5, -.1]]], open: true, stroke: ink, strokeWidth: 1.35 })
  ui(chip, 'Reminder', 14, 508, -.012).set({ x: -2 }, 0)
  w.shape({ parent: chip, x: 54, points: [[[-3.33, -3.33], [3.33, 3.33]], [[3.33, -3.33], [-3.33, 3.33]]], open: true, strokeWidth: 1.33, stroke: '#0d0d0d99' })
  schedule.box.set({ scale: 0 }, 0).add({
    scale: curve([44.12, 3.2 * S], [44.61, 4.09 * S], [45.03, 4.78 * S], [45.46, 4.61 * S], [45.96, 4.92 * S], [46.14, 4.88 * S], [46.57, 8.13 * U], [46.8, 7.14 * U], [47.64, 2.5 * S]),
    x: curve([44.29, 55], [44.87, 49 * S], [45.06, 49 * S], [45.58, 0], [46.08, -37 * S], [46.57, -1204 * U], [46.84, -944 * U], [47.64, -280 * S]),
    y: curve([44.04, 1377], [44.62, 216], [45.24, 144], [45.69, 131], [46.13, 182], [46.57, 64], [46.84, 301], [47.33, 1318]),
    rz: curve([44.24, -12], [44.92, 4], [45.58, -1], [46.11, -3], [46.71, 3], [47.06, 0], [47.65, -12]),
  })
  chip.set({ opacity: 0, scale: .86 }, 0).glide({ scale: 1, opacity: 1 }, { at: 44.74, by: 45.02 })
  bell.add({ rz: curve([44.85, 27], [45.01, -17], [45.14, 9], [45.29, 0, 0]) })
  const reminderText = curve([44.61, 0], [44.98, 11], [45.56, 27])
  schedule.line.set({ typed: 0 }, 0).add({ typed: t => Math.floor(reminderText(t)) })
  schedule.launch(46.6)
  const scheduled = message(later, 'scheduled', 'Reminder set.', false)
  scheduled.shell.set({ scale: 0, y: 753, x: -316 * S }, 0)
    .glide({ scale: 8.81 * S, y: -32, x: 0 }, { at: 46.61, by: 46.98, arc: { y: -26 } })
    .glide({ y: -69, scale: 9.53 * S, x: 18 }, { at: 46.98, by: 47.65 })
  w.cue(33.64, 'zip-in-soft', { gain: -8 })
  w.cue(34.9, 'pop-small-in', { gain: -8 })
  w.cue(35.72, 'notification-attention-soft', { gain: -11 })
  w.cue(36.44, 'foley-fabric-slide', { gain: -8 })
  w.cue(37.85, 'swish-soft', { gain: -8 })
  w.cue(38.74, 'click-mouse-firm', { gain: -4 })
  w.cue(39.12, 'notification-success-pluck', { gain: -8 })
  w.cue(40.16, 'move-spin', { gain: -11 })
  w.cue(41.48, 'mechanical-ratchet-light', { gain: -14 })
  w.cue(42.9, 'mechanical-latch-light', { gain: -8 })
  w.cue(43.31, 'tone-ding-high', { gain: -11 })
  w.cue(44.77, 'click-button-soft', { gain: -8 })
  w.cue(45.04, 'keyboard-typing-quick-short', { gain: -8 })
  w.cue(46.12, 'swipe-fast-soft', { gain: -8 })
  w.cue(46.92, 'notification-message-in-soft', { gain: -11 })
}
