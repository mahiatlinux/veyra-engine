import { existsSync, readFileSync } from 'node:fs'
import { typography } from './direction.ts'

const studies: { lesson: string }[] = JSON.parse(readFileSync(new URL('../guide/edits.json', import.meta.url), 'utf8'))
if (!studies.length || studies.some(s => typeof s.lesson !== 'string' || !s.lesson.trim())) throw new Error('Each study needs a lesson')

const sources = [
  {
    film: 'agentica-hype-native',
    moment: 'A launch in a message, 8.76 to 12.34 s. The change of brief arrives while the headline is still coming in. The reply floods the frame with the colour the user requested. It belongs to the next design before we see the design.',
    spans: [['pink.shell.set({ x: 115', 5], ['row.glyphs.stagger(e => .21', 5], ['const flood = w.shape({ parent: talk', 2], ['c.set({ ground: blush }, 12.34)', 1]],
  },
  {
    film: 'agentica-hype-sol',
    moment: 'Keep going, 17.76 to 21.24 s. The pointer backs out of a decision just as the interruption hits. The word takes over the gesture. The viewer feels the change of mind before the next message explains it.',
    spans: [["id:'hesitate'", 2], ['const wait=script(stop', 5]],
  },
  {
    film: 'agentica-native',
    moment: 'Side A, 2.28 to 3.25 s. The pointer and button share a pressure curve. The click and busy state have their own timing. Compare 10.53 to 12.65 s. Now the camera moves from the control to a choice to its result. Each new target takes over as the last lets go.',
    spans: [
      ['const engage = move(2.675', 2], ['const busy = (t: number) => move(2.894', 3], ['const arrive = move(2.278', 10],
      ['const zoom = move(10.527', 7], ['w.camera.add({', 6],
    ],
  },
] as const

export function filmSource(film: string) {
  if (!sources.some(source => source.film === film)) throw new Error('Unknown source. See ./film skills sources.')
  return readFileSync(new URL(`../films/${film}/film.ts`, import.meta.url), 'utf8')
}

function sourcePassages() {
  return sources.map(({ film, moment, spans }) => {
    const lines = filmSource(film).split('\n')
    const wide = `films/${film}/out/16x9.mp4`
    const parts = [moment, `films/${film}/film.ts`]
    if (existsSync(new URL('../' + wide, import.meta.url))) parts.push(wide)
    for (const [anchor, count] of spans) {
      const first = lines.findIndex(line => line.includes(anchor))
      if (first < 0 || first + count > lines.length) throw new Error(`Missing passage in ${film} at ${anchor}`)
      parts.push(`Lines ${first + 1}-${first + count}`, ...lines.slice(first, first + count))
    }
    return parts.join('\n')
  }).join('\n\n')
}

const skills: Record<string, { principle: string; practice: string }> = {
  scope: {
    principle: 'Let the brief set the scope. For a full launch, show distinct capabilities through visible results that build on each other. For a focused brief, stay with the requested interaction.',
    practice: `Read the brief for what the viewer should understand by the end. Find evidence for each promised ability in the product. Pick a situation where those abilities matter together, or cut between different uses connected by a real detail. Carry the same values through changes. An edit to the source might update a preview, then turn up in an exported file. Only show that chain if the product supports it.
Give different results different reveals. One can happen under the pointer. Another might fill the frame or change the meaning of an earlier line. If the work happens offscreen, show its effect and return to the real UI for proof. Keep invented imagery distinct from the interface.
Match the pace separately. A fast launch can show a lot by cutting the wait between decisions. Leave a label steady while the result starts moving. For an explanation, give the viewer time to connect the two. On review, which abilities can someone describe from what they saw? Which were only named?`,
  },
  rebuild: {
    principle: 'Build the UI at its native dimensions. Keep real type, marks, neighbours and small states. Move the parts that change independently.',
    practice: `Trace one interaction through the source or real screens. Note dimensions, insets, baselines, icon paths, weights, dividers and disabled, focused and completed states. Check which states can coexist. Work in CSS pixels or device units. In a close crop keep just enough of the next row, frame or navigation to locate the action. Match alignment with line.size(t), including the widths of units and prefixes. Measure again when a value changes.
Use captureComponent for real components with cleanly separated controls. Reconstruct moving parts as live layers if the camera needs to go closer. For tiny marks or custom type, pack transparent sprites at the largest projected density. For an atlas tile [left,top,width,height] at d pixels per app unit use region:[left,top,width,height], w:width/d, h:height/d. Check the resting frame at full output size for softness and wrong weights.
For a compact action, measure the label and its neighbours before placing the backing. With a centred label on a sized button, the following keeps a trailing icon on its own rail. Set pad, gap and iconWidth from the component.
const width=label.size(0)[0]+gap+iconWidth+2*pad
button.set({w:width},0)
label.set({x:-(iconWidth+gap)/2},0)
icon.set({x:(width-iconWidth)/2-pad},0)
If the control keeps its width across states, measure the longest variant first. Retain the real icon, border contrast, cap height and label weight. Use a masked inner surface for scrolling. Keep the raised parent outside that mask.`,
  },
  framing: {
    principle: 'Move the point of attention inside the UI. Mix quick changes of distance with travel through the next action. Keep the critical read sharp.',
    practice: `Import viewport from engine/ui.ts. Pick points in the same coordinates as the app. Parent the UI to content. The chosen point sits on frame even during a tilt. Move frame to place that point away from centre. Use zoom close to output width divided by the desired crop width. Retarget for each format with w.pick.
const {frame,content}=viewport(w,{id:'detail',x:curve([0,0],[.45,84],[.92,126,0]),y:32,zoom:curve([0,2],[.58,4],[1,3.7])})
frame.add({ry:curve([0,16],[.6,0,0]),y:-50})
Let the UI action lead a pan, follow a moving control or arrive early to make room for a result. Bring perspective close to square for the read. Try w.camera.moveTo when the entire scene should follow. Watch the crop edge on all layouts.`,
  },
  camera: {
    principle: 'A pan, orbit, push, pullback, roll, whip or change in perspective can reveal different parts of the same action.',
    practice: `Place related elements in a space bigger than the frame. After animating them, w.camera.route({at:0,on:detail,fill:1.6},{at:.55,on:line,fill:.8,anchor:[.4,.3],roll:-6},{at:1.24,on:whole,fill:.9}) passes through their positions. Optional stop:true. Each target needs a size. A view can also follow a moving suffix with on:line.glyphs.filter(e=>e.word===1) or frame several parts with on:w.all(label,control). Only a single part can take a region. For a single move try w.camera.moveTo. A region can isolate a corner of a moving window. An early pan can leave room for the hand, a late one can chase it.
For parallax, separate foreground, subject and distance in z. Translate across them or swing a parent rig around a pivot. Try a shallow turn into a face-on read, a fly-through under the type, or a still lens with the world moving past it. Zoom changes magnification. Moving in space changes the relationship between planes. Adjust fov to change perspective. Reframe the action for each aspect with w.pick.`,
  },
  focus: {
    principle: 'Shutter trails moving edges. Focus and aperture shift attention in depth. Local blur can soften just a word, layer or gesture.',
    practice: `For directional motion blur, animate shutter or shutterBoost on w.camera. They apply to the camera exposure. A fast object can streak across a stationary, readable label. A fast camera can streak the label too. An exact cut in the header separates exposures.
For a change of focus between two planes with a fixed camera at z zero, try a foreground at z 150 and a rear surface at z zero.
w.camera.set({aperture:24,focus:150},0).glide({focus:0},{at:.48,by:.83})
For independent softness on one subject, animate its blur. A word might resolve as it passes the viewer, stay sharp for the read and soften again as it leaves.
word.set({blur:14},0).glide({blur:0},{at:.08,by:.31}).glide({blur:9},{at:.93,by:1.12})
For a fixed reading band over a travelling list, lines.add({blur:(t,e)=>Math.min(14,Math.max(0,Math.abs(w.project(e.part.place(t),t)[1])-90)*.05)}) uses projected distance from the screen centre. Use a group of visible lines. A fixed camera also allows local coordinates.
Blur on a parent reaches its children. A sibling can stay crisp. Try reversing the emphasis, offsetting focus from motion, or keeping the whole shot sharp.`,
  },
  timing: {
    principle: 'Default to bold, distinct gestures across the whole film. Push the lead action further than feels safe. Follow a quieter brief or a deliberate pattern when called for.',
    practice: `Watch consecutive actions in silhouette. If they trace the same path, decide whether the repetition is part of the idea. Try exaggerating the distance, speed contrast, shape change or recoil of the leading gesture. Let quieter layers follow through. Pass the lead among type, objects, camera, interface, surroundings and the cut itself.
Import sweep from engine/motion/signals.ts. sweep(line.glyphs,[[0,{x:1400,ry:55}],[.35,{x:50,ry:0}],[.91,{x:-36}],[1.2,{x:-1560,ry:-60}]],e=>.12*e.u) layers a path per part. Use scale, sx, sy, zoom and opacity as multipliers, everything else as offsets. Values can depend on e. A glide can hit a precise time with bias and an arc. A spring can retarget mid-flight. Try layering a smaller recoil, weight shift or change of angle with .add and envelope.
One movement might accelerate while another coasts. Delay children by distance from a contact, reverse the order, scatter the timing with a seeded hash or move as a single mass. Vary the pauses as well. A rest in one layer leaves room for work in another. An actor clock can change local speed. A world clock also affects physics and music pitch.`,
  },
  type: {
    principle: `${typography} Give each display phrase its own emphatic movement unless the brief or a recurring motif calls for restraint or repetition.`,
    practice: `Import arrange from engine/letters.ts. For two words, arrange(line,[{x:-300,y:90,rz:6},{x:180,y:-90,scale:1.4,z:90}],envelope(.1,.6,1.2),.04) repositions each around its own centre in line coordinates. A signal blends from the original layout at 0 to the new one at 1. Shape the delay by word, line, position or distance with line.glyphs.stagger. An entire sentence can travel while a word slips behind the foreground. For motion within a moving line, const pull=line.track('x').inertia({at:0,time:.28,bounce:.36}) then line.glyphs.add({x:(t,e)=>e.u*pull(t)}). The tail yields as the line changes speed. Reorder the response by word, distance or reading direction.
For emphasis, widen the spacing as a word accelerates or let its weight increase on impact. For a moving edit, rewrite can exchange just the changing phrase. For a spatial change, line.outlines supplies contours, line.cells can carry live artwork and followPath moves shaped text along a route. A stroke or its leading point can suggest a letter before it forms. A surrounding shape can grow with the actual visible advance, using line.caret(t). Check spacing at the actual size after each change of copy.`,
  },
  click: {
    principle: 'Land the tip before the click, compress at contact and keep it attached through release. Show the product response while the camera still has it.',
    practice: `Import pointer and press from engine/pointer.ts. Parent the pointer to an unclipped ancestor. A size around half the button height is a starting point. Use the actual hotspot, an exposed part of a label or the edge of a small icon. Offset is local to the target. Leave the important text readable.
const tip=pointer(w,{id:'mouse',parent:content,kind:'arrow',size:24,x:164,y:92,order:20,elev:2})
const hit=press(button,{tip,from:.32,at:.8,offset:[9,4],arc:{y:-13},sound:'click-mouse-firm',gain:-5})
label.say(hit.at+.04,'Saved')
tip.glide({x:220,y:80},{at:hit.end,by:1.25})
Try letting the camera cover most of the distance while the cursor waits just short of its goal. Keep a familiar edge in the crop. Let the tip finish the approach. Use .glide for entry, rotation, fade or exit. Reuse the same pointer for a second target. Start its approach after the first release. Vary arc, bias and travel to match the distance. Pressure drives the pointer and the target at once. Set scale:1 if the app only changes colour or swaps state.`,
  },
  touch: {
    principle: 'On touch screens put the response on the touched surface. A contact can be a change of weight, light, selection or silhouette.',
    practice: `Import press from engine/pointer.ts. Omit tip. Keep the icon legible. Match the actual platform feedback. A quiet tint or local ripple can show a finger without covering the action.
const hit=press(chip,{at:1.2,attack:.055,release:.16,scale:.97,sound:'click-tap-medium',gain:-6})
highlight.set({opacity:0},0).add({opacity:.32},hit.pressure)
An active thumb can grow instead of shrinking. Use scale:1.06 with hold for the time it stays down. Let the next surface start opening while the contact relaxes. A ripple should inherit the control plane, then disappear. Repeating a ring on every tap soon competes with the app.`,
  },
  state: {
    principle: 'One change should drive all dependent states. Match the handle, fill, selected label, count and consequence to the same value.',
    practice: `Draw endpoints in local app units. Drive continuous parts with the same signal. Snap discrete labels to actual detents. For a drag, animate the handle and let press track it. Keep the tip on the handle through the last detent.
const value=curve([1,0,0],[1.32,.7],[1.69,1,0])
thumb.add({x:t=>240*value(t)})
fill.add({w:t=>240*value(t),x:t=>120*value(t)})
press(thumb,{tip,from:.53,at:1,hold:.69,scale:1.04,arc:{y:14}})
Here the handle and fill start at the same left edge. For a centred fill start with w:0. Drive a rotary control with sine and cosine of one angle. A selected list row may also affect a total, pluralisation or submit state. A status change should survive the cut.`,
  },
  input: {
    principle: 'Show focus before entry. Tie the caret to glyph advances and carry the same value from field to result.',
    practice: `Import typeIn from engine/ui.ts. Use a fixed string, one line object and a separate placeholder. Match the font and padding. Size the surrounding field to include the real clear, send or search control.
field.glide({strokeWidth:1},{at:.25,by:.34})
placeholder.glide({opacity:0},{at:.29,by:.35})
const caret=typeIn(line,{at:.36,by:.86,until:1.1,color:brandColor,bias:.82})
caret.set({w:1.2},0)
Use short entry bursts. A paste or a chosen suggestion may need one state swap instead. Keep focus, enabled controls, validation and the final submitted value consistent. Use .caret(t) and a custom typed signal for irregular edits.`,
  },
  handoff: {
    principle: 'Mix camera travel, zoom, flying type and local action freely. Give each its own timing. A shared edge, colour or direction can connect them.',
    practice: `Define both endpoints before the handoff. For a moving plane, w.transfer follows the local crop at either end. Its child sits centred. Set visibility on originals and traveller so only one owns the image at a time. Check a frame either side of both joins.
A word might fly past the lens as the camera dives into a control. Let the letters keep turning after the button comes into focus. Or hold the camera and send the product through the type. A drag can become a wipe. A cut can follow the same eye position without carrying an object. Combine, reverse or skip any of these moves to suit the moment.`,
  },
  edit: {
    principle: 'Cut on action, shape, colour, sound or gaze. A foreground pass, matte, split, wipe or morph can hide the join or make it the point.',
    practice: `Try a hard change of scale while the eye stays put, a jump ahead on the same trajectory, parallel actions intercut on a sound, a graphic match across unrelated spaces, or a continuous take. A sudden stop after speed can be as emphatic as an impact. Header cuts mark the instant to stop samples crossing between shots. They do not switch the artwork.
For a travelling edge, wipe can skew, bow or turn as it passes. Parent one line to edge.layer and another to edge.opposite. A single boundary now reveals one as it cuts the other. Its phase can start local movement at the crossing. For a reveal through type, use a hidden matte with alpha, inverse or luma. Try moving the mask against its contents. A split screen can move a boundary to give the result more room. When the edit accelerates, try narrowing the distance the eye has to search. Keep a cut clean when that serves the idea.`,
  },
  form: {
    principle: 'Draw, trim, extrude, fragment, recombine or melt silhouettes. Repetition can grow into a wave, trail, field or pattern.',
    practice: `A path can draw itself with trimTo and retreat with trimFrom. Try separate clocks for its ends. The head can meet a number as the tail clears room for the next line. For a count, a fixed alignment lets digits change width. Let supporting marks arrive on a different clock. Match outlines with alike before a morph. A control, a letter and an icon might share just one corner or an entire silhouette. cut can split a contour along a bent edge. A separate matte on each piece can preserve the print as it breaks apart.
Try melt on nearby shapes for a liquid join. Letters, shadows or fine details can live on a separate layer. For many small elements, vary scale, delay, colour and trajectory with seeded hash, wave or noise. A shared field can make particles converge, repel, trail a moving tip or settle into a solid mark.`,
  },
  depth: {
    principle: 'A response can spread from a control to its enclosing surface. Overlap planes at different speeds or pass focus between them.',
    practice: `Try keeping the button still as its response travels outward. A wider view can reveal a changed perimeter, selection or backing layer. For a persistent state, let light travel along a real edge. Import trace from engine/mark.ts and roundedOutline from engine/path.ts.
const rim=trace(panel,{path:roundedOutline(380,212,18,10),phase:curve([1,.18],[1.55,.74],[2.1,1.2]),span:.16,width:1.5,color:brandColor})
rim.set({opacity:0},0).glide({opacity:1},{at:.99,by:1.1}).glide({opacity:0},{at:1.85,by:2.12})
Match the contour to the subject. Phase is signed turns along the path, span is a fraction of the perimeter. A short segment can lead a wider softer one. Adapt the idea to a dial, thumbnail or letter. Trace takes a closed path of 3 to 159 points without a repeated endpoint.
For two planes, split the input and output in depth, give them different velocities, then turn the new plane face on. Reveal its boundary before detail comes into focus. Try bringing a single stroke of a departing headline forward to form the control instead. Use the relationship that explains the change.`,
  },
  physics: {
    principle: 'A catch, fall, collision, bounce, spin or pile-up can give type, objects and transitions different weights.',
    practice: `For timed contacts import flight from engine/motion/signals.ts. flight(body,[[.6,-360,-220],[1,0,0],[1.2,130,0]],4200) adds [local time,x,y] offsets under gravity in px/s squared. Give a group a fourth argument e=>.12*e.u to throw it in parts. For a soft body try const load=body.track('y').inertia({at:.6,time:.32,bounce:.5}). This measures signed displacement relative to the drive. Brake a downward fall and load goes positive. A shader can bend the rim by load(t), a soft contact can spread the base as the top catches up. Share it with another layer for a reaction. Inspect a turn where the force changes direction.
Try w.room for gravity and collisions. room.hard makes a surface. room.drop releases a shape, solid or group of letters with its current velocity. Vary grip, air, weight, spin and bounce. A flat drop stays in the screen plane. A loose object can return to a designed pose as its loose value approaches zero.
After motion is set, room.hits gives time, force and position for a secondary reaction. A neighbouring label might jump, an impression might spread or a sound might answer only the strongest hit. A drawn arc with a delayed turn may suit a more graphic move.`,
  },
  material: {
    principle: 'Look for details particular to the work. What becomes visible as the light passes or the angle changes?',
    practice: `Start with the work someone would actually make or handle here. A distinctive cut, a pattern that tightens around a bend or a small line of type that follows an edge might suggest the whole composition.
In shape paint, return rakingLight(c,p,.35,beam,520.,.035,.06) for a grazing light on grain. Angle in radians, offset and positive width in local px, texture and light gain. Animate a beam uniform with the passing subject. Move the light independently of the material. A shared surface can extend outside the crop.
Choose what each detail belongs to. Ink follows the surface, a reflection responds to the view and the shadow falls across what lies beneath. A single curve can drive the edge, its print and the part it hides. For flat work the same idea can live in spacing, a change of stroke weight or the way two colours meet.
Try an extruded contour, turned profile, slab, disc or sphere with a live graphic on its face. Move a light across a bevel, rotate a rough surface under a broad panel or let the floor catch the shadow and reflection. Metal, coat, roughness and glow change how the same form reads. A flat shape with lit enabled can also catch light as it turns.
For glass, vary tilt, profile, softness and refraction over real detail. For print, try stain in a shape shader so the grain moves with the ink. Gradients, blend modes, a custom shader or a group treatment can change a surface with the action. Try tinting light with a colour already in the frame. Exposure, bloom, fringe, saturation, grain and vignette can be animated or left alone.`,
  },
  footage: {
    principle: 'Mix live controls, sharp captures, cutouts, footage, reels and drawn elements at the scale the shot needs.',
    practice: `A recording can establish an interaction. A matching crop of live layers can carry a closer move. Anchor the join on a real edge, value or pointer. Try a still punched into the action, a scrolling strip, a reel with live cells or a series of quick inserts at different scales. A cutout can pass behind a control and in front of the headline.
Use a timeMap on play to speed through travel, hold a frame or align contact with a beat. A separate recorded pointer can follow the same source time. Check pixel density, the crop edge and pointer ownership through the join. Reframe the footage at its original proportions.`,
  },
  sound: {
    principle: 'Motion can lead, meet or answer a beat, drop, sound cue or silence. Rhythm can change within a single move.',
    practice: `Try building a phrase across bars, cutting on an offbeat, anticipating a drop or leaving the downbeat bare. w.beat and w.bar give times. Check w.hits or w.drops for events inside the passage before using w.hit or w.drop. A measured accent can catch the peak of a gesture, its landing or the instant an entry begins.
Let an incoming sound start over the previous picture or let a tail connect a cut. A press, slide, collision or release can get its own cue via w.cue with an actor, gain and rate. A near-silent passage can make a small interface sound carry. A busy score may already supply the impact.`,
  },
  finish: {
    principle: 'Match surface, shadow and contrast to the source. Check the silhouette and material of invented objects as carefully as the UI.',
    practice: `Look halfway through the reveal, then at the closest read. Does the detail still belong there when the angle changes? Keep elevation on the outer shape. Clip only its contents. Preserve the faint separator, inset and weight differences that distinguish controls. Avoid stacking shadows on every nested part. Pull an accent out of a real state and let it change role as the scene changes.
For a hero prop, inspect the outline alone, then the proportions, thickness, attachment points, highlights and contact shadows during a turn. If the object fails close up, improve its geometry, use a suitable supplied asset or choose a stronger visual idea. Check for clipped shadows and halos on both light and dark ground.`,
  },
  sources: {
    principle: 'Study these original films for timing and cause. The brief leads. Do not copy them.',
    get practice() {
      return `Start with what someone wants from this product. What changes on screen because of it? If an invented object needs a story of its own, ask what it helps the viewer understand.
Read these passages for how attention moves. Invent your own idea, copy, artwork, composition, rhythm and choreography. Never paste or import another film's code or assets, recreate its shots or reskin its sequence. If swapping the names back would give you the original scene, rethink it.

${sourcePassages()}`
    },
  },
  studies: {
    principle: 'Short observations about movement, attention and editing. Adapt them to the brief.',
    practice: ['Observations from different films. Draw on any that fit. These have no order.', ...studies.map(s => s.lesson)].join('\n'),
  },
}

const index = Object.entries(skills).map(([name, skill]) => name + ' | ' + skill.principle).join('\n')

export function readSkills(names: string[]) {
  if (!names.length) return index
  return [...new Set(names)].map(name => {
    if (!Object.hasOwn(skills, name)) throw new Error(`Unknown skill "${name}". Choose from ${Object.keys(skills).join(', ')}.`)
    return [name, skills[name].principle, skills[name].practice].join('\n')
  }).join('\n\n')
}
