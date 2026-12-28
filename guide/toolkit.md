# The engine

Write `film.ts`. Import the functions you need. From a sketch the engine path starts with `../../../../engine/`.

```ts
import { film } from '../../engine/index.ts'

export default film({
  title: 'Name', duration: 14, fps: 60, seed: 'name-1', ground: '#f4ece0',
  character: { arrive: 0.42, bounce: 0.12, front: 0.5, irregular: 0.22, mass: 0.4, phase: 1, ambient: 0.6 },
  fonts: { loud: 'font-id', ui: 'font-id' },
  mode: 'continuous', density: 5,
  beats: [{ name, from, to, idea, words, focus, carries, hold }],
}, build)
```

`build(w, cast, takes)` creates the actors and their motion. Each beat has a name, start and end seconds, idea, words, focus IDs, carried IDs and optional hold flag. `character` sets the base arrival time, overshoot, initial speed, variation, weight and lag. The check uses `density` for expected overlap, `mode: 'continuous'` for connected action, `'montage'` for intentional cuts and `hold: true` for a beat with a deliberate rest. Leave out `grid` for a silent sketch. With music, `w.beat(n)` and `w.bar(n)` give seconds and accept fractions.

Use `w.frame` for [width, height] in pixels and `w.pick(wide, tall, square)` for changes of composition. The origin is the centre, y goes down, z comes towards the viewer. Colours are '#rrggbb' or '#rrggbbaa'. IDs are unique.

Import `mixColor` from `../../engine/motion/color.ts` for related colours. `mixColor(paper, ink, .16)` moves 16% of the way from paper to ink in Oklab and interpolates opacity. Derive a tint from an actual product colour or move a background toward the next shot. Set these colours once. The engine animates colour tracks in the same space.

## Actors

- Actors share x, y, z, scale, sx, sy, rx, ry, rz (degrees), opacity, blur, ax and ay (anchor from 0 to 1). `order` controls stacking, z changes size and focus. `parent` gives local coordinates and inherited transforms, blur and opacity. `free: 1` switches to world properties wx, wy, wz, wscale, wrx, wry, wrz.
- `const carry = w.transfer(from, to, { w: 260, h: 64, at: 1, by: 1.4, fromRegion: [34, 92, 130, 32], arc: [10, -70, 140] })` returns a group. Centre a 260 x 64 layer in it. It follows the first plane up to 1s and the second from 1.4s, even as they turn or change size. Both need dimensions while in use. Optional `fromRegion` and `toRegion` use top-left layout units. Optional `bias` shapes timing. The arc offsets the midpoint in world x,y,z. Animate the children freely. The group maps both axes, so match aspect ratios to avoid stretching type. Set visibility yourself.
- `w.group({ id })` holds children. `w.all(a, b)` selects existing actors to animate together. A `clip` actor limits drawing to its box. Use a `hidden: true` actor as a `matte` for a shaped window. Choose matteMode 'alpha', 'luma' or 'inverse'. Blend modes include 'add', 'multiply', 'screen', 'difference', 'exclusion' and 'overlay'.
- `w.shape({ id, w, h, radius, fill })` also takes corners [1,1,0,1], fill2 with gradMix, gradAngle and gradRound, stroke, strokeWidth, elev (shadow height) and shade. `points: [[[x, y], ...], ...]` defines contours, up to 320 points total. Use open, trimFrom and trimTo for lines.
- `w.text('words', { id, font, size, color, align, wrap, leading, tracking, outline, wght, wdth })` takes the axes the font supports. A function of t can replace the string if you give `slots` for the longest text. For fixed copy, `.say(t, 'new words')` changes it in place. Use `typed` for the visible count, `.caret(t)` for position and `keystrokes(text, start, perLetter, seed)` for times.
- `line.size(t)` measures the text. `line.glyphs` groups its visible letters without spaces, each with its own transforms, opacity, blur, color and variable axes. `line.glyphs.elements()[k].part` selects one. `line.outlines()` gives { x, y, w, h, points } per letter.
- To put moving art into a word, take `const slot = line.cells[0].set({opacity:0},0)` and give the art `parent:slot`. Its pose follows that letter through layout, tilt and travel. The letter keeps its advance. Set art size from slot.seat.w and .h. The art has its own opacity and blur. Use a stable character index.
- `w.camera` has x, y, z, zoom, rx, ry, rz, fov, ground, grain, bloom, vignette, fringe, exposure and saturation. `shutter` controls motion blur from crisp at 0 through normal at 0.5 to a long streak at 2. `focus` sets the sharp z plane. `aperture` runs from all sharp at 0 to shallow at 80.

## Motion

- Think beyond the crop. A sized actor can sit any distance from the last. After setting their motion, `w.camera.route({at:0,on:a,fill:1.5},{at:.6,on:b,fill:.7,roll:6},{at:1.4,on:c,fill:.85,anchor:[.3,.4]})` sets position, roll and zoom at those instants. The first view is a cut. Inside the route add `stop:true` on a view to brake there. It samples anchors when called. Layer tilt, focus, exposure or temporary offsets over the route. For a moving word, set on to `line.glyphs.filter(e=>e.word===1)`. For several live targets, use `w.all(label,control)`. w.frameOn and moveTo accept the same selection. Only a single part can take a crop region.
- Import `sweep` from `../../engine/motion/signals.ts`. `sweep(line.glyphs, [[0,{x:900,ry:40}],[.34,{x:40,ry:0}],[.9,{x:-50}],[1.1,{x:-950,ry:-55}]], e=>.13*e.u)` layers continuous curves on a part or group. Local seconds. Delay can be seconds per part or a function of e. Give each property at least two points. A value may be a function of e. Scale, sx, sy, opacity and zoom multiply. Others add. Each offset holds outside its span.
- Import `flight` from `../../engine/motion/signals.ts`. `flight(line.glyphs, [[1,-900,-220],[1.45,0,0],[1.64,60,0]], 4600, e=>.15*e.u)` adds arcs between timed contacts [local second, x offset, y offset]. Horizontal speed is constant between contacts. Gravity in px/s squared points down when positive. Both offsets and gravity accept functions of e. Delay and end holds work like sweep. Put a point where something changes the velocity. Put a smooth bend on sweep instead.
- `const lag = body.track('y').inertia({at:1,time:.32,bounce:.5})` follows that local channel with a spring. It gives signed displacement in the same units from rest at 1s. Acceleration leaves it behind, braking sends it ahead. Time governs settling, bounce lies between -1 and 1. Use it on another channel or child in the same clock. For a catch from above, try `const spread = (t:number)=>Math.exp(.28*Math.tanh(lag(t)/45))` then `body.add({sx:spread,sy:t=>1/spread(t)},1,'mul')`. Or feed lag into a surface, a loose end, a reflection or only the trailing letters.
- Import `arrange` from `../../engine/letters.ts`. `arrange(line,[{x:-270,y:-80},{x:120,y:60,rz:8,scale:1.3,z:55}],envelope(.1,.6,1.3),.04)` gives each word of a two-word phrase a centre relative to the original layout. The signal blends from 0 to 1. The last number delays each word in seconds. Other glyph offsets remain live.
- In a shape shader, `return rakingLight(c,p,.3,beam,520.,.04,.06);` moves a light across fine grain. Arguments after p give the angle in radians, light offset and positive width in local px, texture and gain. Animate a beam uniform or scale t. The texture stays on the surface.

- `w.camera.set({shutter:.38,shutterBoost:.82},0)` extends exposure with projected movement. The boost rises smoothly from zero at 4 px per frame to its full amount at 32 px. Both values are in frames. Fast glyphs, a rotating plane and a camera push can leave a visible streak. A stationary label stays still. Animate either amount and declare hard cuts so the exposure stays inside each shot.
- `w.camera.moveTo(button, { at: 1.64, by: 2, fill: 0.8 })` lands on the button at 2s. Set up its motion first. The camera pans early on a push in, then closes the distance. It holds the landing until retargeted. An extra additive signal can still move it. Fill is the fraction of the limiting frame dimension. Go above 1 to crop. Use a sized actor.
- `w.camera.moveTo(panel,{at:1.45,by:2,fill:.62,region:[340,18,44,44],anchor:[.58,.44],roll:-4,bias:.7})` frames a moving detail. The optional region uses layout units from the actor's top left before scale. Anchor places its projected bounds in frame fractions. The same options work on `w.frameOn(panel,t,fill,{region,anchor,roll})`. Inspect `w.corners(panel,t,region)`. Let the panel leave the frame when the control needs the space.
- For an instant jump, list `cuts: [2, 3.5]` in the header and switch the camera or actors at those times, for example `w.camera.set(w.frameOn(button, 2, 1.3), 2)`. Cuts are increasing seconds inside the film. They keep shutter samples on the right side of a jump. They do not move the camera or replace actors.

- `a.to({ x: 300 }, { at: 2, time: 0.4, bounce: 0.1, front: 0.5 })` sets a goal. Retarget in flight to preserve speed. A spring reaches 90% of its travel at `by`. Use `at` to specify departure. Higher front leaves faster. `a.set({ x: 300 }, t)` jumps. `a.kick({ y: -900 }, t)` adds velocity.
- For exact timing, `a.glide({x:210,y:0,blur:0},{at:1,by:1.4,bias:.65,arc:{y:-72}})` arrives at rest on the frame. Arc adds an offset halfway along the move. Bias below 1 moves earlier, above 1 later. Accepts numeric properties, live targets and per-element functions. Try `line.glyphs.glide({y:0,ry:0},{at:e=>.14*e.u,by:e=>.39+.14*e.u,arc:{y:e=>60*(e.u-.5)}})`.
- A hand, label or other actor can `tip.reach(knob,{at:1,by:1.36,until:1.8,arc:{y:-30},offset:[4,0]})`. It arrives at a local spot on a moving target, stays in contact through until, then holds in its own parent. Animate pressure and response separately. Position accents on the tip displace contact.
- Group values and times can be functions of e. Use e.i, e.n, e.u (0 to 1), e.x, e.y, e.w, e.h, e.word, e.line, e.char, e.rnd('salt'), e.dist(other, t). Select with `.filter` and reorder with `.sort`. Read `a.num('x', t)` and `a.place(t)` for a value and a world position. Compare `w.project(a.place(t), t)` for two actors at contact to match their screen coordinates even at different depths. Use `live(t => ...)` for a moving goal.
- `a.add({ y: (t, e) => ... }, weight, 'add')` layers a signal over the track. Weight can vary with t and e. Modes also include 'mul', 'min' and 'max'. Use noise, wave, pulse, hash and `ramp(from, to)(t)` (linear 0 to 1) from index.ts.
- Import `curve` from `../../engine/motion/signals.ts`. `const pass=curve([1,-720,0],[1.24,-180],[1.32,260],[1.6,910,0])` crosses each [second,value] without braking at each one. An optional third number specifies velocity in units per second. Use 0 for a soft stop. The value holds outside the range. Apply with `a.add({x:pass})`, including on the camera. Scale time, reverse it or combine it with another signal.
- `line.glyphs.stagger(e=>e.word*.07,{y:curve([.2,240],[.43,0,0]),rx:curve([.2,-85],[.5,0,0])})` adds independent offsets with one delay per word. Numeric delay is seconds per part. Functions can use `e.x`, `e.line`, distance to the point of impact or any order. Works on any group. Change the axis, trajectory, order and material as words change jobs. Try a delayed exit through another plane while a camera move is still accelerating.
- Import `ease` from `../../engine/motion/signals.ts`. One progress curve can drive several actions. `const pull=ease(.42,1.1,.7)` goes from 0 to 1. Try `lid.add({x:-130,rz:-6},pull)` and `base.add({x:170},pull)` while the parent finishes a turn. Stack signals with separate intervals to anticipate contact or continue after it.
- `envelope(start,peak,end,attack,release)` from the same module rises smoothly from 0 to 1 then returns to 0. The last two arguments vary each half like `ease` and default to 1. Reuse a single curve for several properties. For example, `const press=envelope(0,.08,.29,1.4,.7)` and `line.glyphs.add({y:24,rx:-21,blur:3},(t,e)=>press(t-1-.08*e.word))`. Replace `.08*e.word` with `.32*Math.abs(e.u-.5)` for centre out, `.12*(1-e.u)` for reverse travel or `.06*e.rnd(1)` to scatter the timing. Drive a control, a crop or the shutter from the same curve at a separate time.
- Before creating actors, `w.time = w.clock(t => speed)` changes global playback including physics and audio pitch. Speed must stay positive. Supply enough music for that pace. An actor's own `clock` governs its children and sounds cued on it. Schedule at, by, beats and cues in viewer seconds. Signals and dynamic text read local time.

Keep the lifted surface above the neighboring rows with order. Put a low-alpha shadow such as `shade:'#0c143037'` on the outer plate. Clip the picture inside it. A clip cuts through the shadow of the clipped actor too. Inspect all four edges during the strongest zoom.

## Timing to music

Use `grid:'grid.json'` in the header. `w.beat(3.5)` and `w.bar(2)` give seconds from zero-based indices. `w.hits` and `w.drops` give chronological {t,strength} pairs in viewer seconds. The latter are candidates where an attack coincides with a jump in bar energy. Listen for the change. Some tracks have no distinct drops. In a window with events, `w.hit(from,to)` or `w.drop(from,to)` returns the strongest time, including from and excluding to. An empty window throws.

```ts
const land = w.drop(7,11)
w.camera.moveTo(answer,{at:land-.44,by:land,fill:.68,bias:.72})
w.camera.glide({shutter:.32},{at:land-.44,by:land,arc:{shutter:.54}})
w.cue(land,'foley-card-slide',{on:answer,gain:-8})
```

Choose the event to emphasize. Let the motion start before a hit, the subject settle on it and a secondary detail keep moving. Leave space on a strong transient if the track already supplies the sound.

## Optional controls

Import from these modules directly. Use the parts that fit the film or write your own motion.

- `../../engine/pointer.ts` gives `const hand = pointer(w, { id: 'click', kind: 'hand', size: 170, x: 68, y: 40, elev: 12 })`. Choose hand or arrow. Size is height in px. Set fill, stroke and strokeWidth to suit the scene. Position, rotation and scaling pivot on the fingertip or arrow point. `hand.to({ pressure: 1 }, { by: 2, time: .09 }).to({ pressure: 0 }, { at: 2.3, time: .12 })` compresses the pointer and its shadow. Drive both the tip and the grabbed object from the same path during a drag. Animate the control's response separately.

- `../../engine/letters.ts` provides `enter(line, style, start, duration, spread, sense)` for a 'fall', 'fold', 'roll' or 'fan' in seconds with sense 1 or -1. `bend(line, { at, span, height, travel })` sends a curve down the baseline, rotating each letter with its tangent. Height is in em, travel in radians per span. The line settles back into its shaped spacing. Use `followPath(line, points, t => position, t => weight)` for a drawn route. Points are local [x,y] pixels along a single line. Position 0 to 1 moves the text anchor along the route by distance. Weight 1 follows the curve and weight 0 returns to the original type. Let the last letters settle before the read.
- `../../engine/rewrite.ts` fits a replacement inside a moving window. `rewrite(w, { prefix: 'Mix ', from: 'one', to: 'three', suffix: ' tracks', font: 'display', size: 126, tracking: -0.03, at: 1, time: 0.32 })`. Include the spaces. Set parent, color, accent, direction ('up' or 'down'), axes and emphasis (incoming axes) as needed. Move .root, follow .focus.place(t) or animate the glyph groups .held, .incoming and .outgoing.
- From `../../engine/ui.ts`, `const {root,gate,strip,cells}=reel(w,{frames:['assets/a.png','assets/b.png'],w:320,h:520,radius:12})`. Slide with `strip.glide({index:1},{at:.5,by:.8})`. Turn root, change cells[0].imgZoom via .to, or `gate.glide({w:160,h:160,radius:80},{at:.7,by:1.1})`. Use horizontal:true for sideways travel. Pass a count for frames to parent your own actors to cells[i].
- `../../engine/wipe.ts` exposes one background and its actors together. `const edge = wipe(w, { progress: ramp(2, 2.35), angle: 0, profile: [0, 120, 0] })`. Use `parent: edge.layer` for incoming content and `parent: edge.opposite` when the outgoing content should withdraw at the same boundary. Angle in degrees clockwise from right can be a signal. The profile gives signed lead in px across travel, top to bottom at zero degrees. Optional relief(t) scales the lead from 0 to 1. For a local response use `edge.phase(t, x, y, before, after)` with centred screen coordinates and pickup and follow-through distances in px. `edge.distance(t, x, y)` is positive behind the edge.
- `../../engine/motion/signals.ts` provides `lift(t, at, span)`, peaking at 1 at contact and returning 0 outside at plus or minus span. `accent(w.camera, { at, span, by: { shutter: 0.3 } })` adds a temporary change to numeric properties of any part.
- `../../engine/mark.ts` provides `mark(w, parent, { from, to, bend, width, color, draw, erase })`. Endpoints are local [x, y], bend and width are px, draw and erase take timings such as { at, time }. `underline(line, { word, color, draw, erase, time, bend, width }, false)` fits actual ink. Here word starts at 0, draw and erase are seconds, bend and width are in em.
- From the same module, `trace(panel,{path:roundedOutline(380,212,18,10),phase:t=>t,span:.16,width:1.5,color:brandColor})` moves a stroke along a closed path of 3 to 159 local points. Omit the repeated endpoint. Phase counts laps and span is the fraction lit. Animate the returned shape to change intensity or width. See `./film skills depth` for ways to carry an action across layers.
- `../../engine/glass.ts` provides a lit surface. `glass(w, { id, radius, night: 0, lean: 0, phase: 0, profile: 3, depth: 0.8, refraction: 0.7, softness: 1, tiltX: 0, tiltY: 0 })` accepts actor properties and optional fill tint. Animate night towards 1 for dark material.

## Form, weight and light

`alike(a, b, ...)` matches contours for `shape.morph(points, timing)`. Feed it letter points, `[roundedOutline(w, h, radius)]` or `contoursOf(svgPath, width, 200)`. Split a ring with `cut(outline, { x, y, angle, bow, wave })`. Preserve a print across fragments with a matte per part. A group's `melt` sets the distance in px where its shapes merge. Small details disappear. Leave text and shadows outside.

`w.solid({ geometry, color, metal, rough, coat, glow, emissive, front, back })` takes geometry { type: 'slab', w, h, depth, radius, bevel }, { type: 'disc', r, depth, bevel }, { type: 'extrude', points, depth, bevel }, { type: 'lathe', profile } or { type: 'sphere', r }. Use a hidden shape and its children as a live face. Solids of equal order shade each other. `w.lighting` controls key, panels and ambient. For a floor use a wide shape at rx 90. Set casts on the subject, catches, shade and mirrors on the floor. `lit: 1` lights flat shapes as they turn.

`const room = w.room({ gravity: 3600 })` creates a physics world. `room.hard(things, { bounce, grip })` makes colliders. `room.drop(things, { at, bounce, grip, weight, air, push: { x, y, z }, spin: { x, y, z }, flat })` releases shapes, solids or letters with their current velocity. Flat constrains motion to the screen plane. Animate loose to 0 to take control again. After writing motion use `room.hits(thing)` for { t, force, x, y, z }.

For GLSL use `treat` on a group with `vec4 treat(vec4 c, vec2 uv, float t)` and `source(uv)`, or `shader` on a shape with `vec4 paint(vec4 c, vec2 uv, vec2 p, float t)`. Helpers include noise2, fbm, cells, hash21, hash22 and turn. In paint, `return stain(c,p,.08);` adds fine flecks, paper tooth and uneven ink attached to local coordinates. Scale p to change their size. Keep controls and fine type clear. Add animated properties with `uniforms: { amount: 0 }`.

## Product layers and footage

Use `./film skills` for the index or pass names for just those examples. In film.ts import `viewport` and `typeIn` from `../../engine/ui.ts`, `pointer` and `press` from `../../engine/pointer.ts`. All four are available in a score's build body.

- `viewport(w,{id,x,y,zoom,parent})` returns `{frame,content}`. Parent is optional. x, y and zoom are numbers or signals. Put the app under content. Its local point [x,y] stays on the frame origin through changes of zoom, tilt and roll. Position the frame separately. This keeps other layers on their own paths.
- `press(target,{at,tip,from,offset,arc,bias,attack,hold,release,scale,sound,gain})` needs only the target and at, the moment of full pressure. Without a tip it is a touch. A pointer approaches from its current position starting at from and reaches the target at at minus attack. The default approach takes .38 s. Attack .08 s, hold 0 s and release .14 s are adjustable. The default scale multiplier is .955. Set it to 1 for a tint or icon change alone. The tip tracks a live local offset through release. Use the returned `{land,at,lift,end,pressure}` for timing and other responses. Schedule the next reach at end or later. Supply a sound ID for a cue at contact. Make the actual app state change yourself.
- `typeIn(line,{at,by,until,color,bias})` reveals fixed text between at and by. The returned caret follows the measured advances until the given time. Optional bias shapes the speed. Handle field focus, placeholder and validation separately.


When you have a local Playwright harness, mount real components offline with fictional state. Choose deviceScaleFactor for the tightest crop. From a film's work folder import `captureComponent` from `../../../tools/ingest/layers.ts`. After layout settles use `await captureComponent(page,dir,'composer','form.composer',{parts:{send:'.send'},padding:4})` with dir pointing to the film. This saves pieces/composer.json with a transparent back and named controls, laid out in CSS pixels. Parts are distinct descendant CSS selectors. Include room for shadows. Capture each state under a new id. Verify the join on the intended ground. Use a small viewport for high density.

Keep the real pixels of a control with `w.shape({image:'assets/panel.png', region:[x,y,width,height], radius:12})`. Measure from the top left of the original image. Set one display dimension to keep proportions. To place type behind a photographed object, draw the base image, then the words, then the foreground cutout as siblings with increasing order. For a rectangular control, match the region, radius and position to its source. For an irregular silhouette, use a transparent foreground or an inverse matte. Let enough of the word clear the edge to read.

Import `place` and `play` from index.ts. The header lists paths relative to the film. Sketches share recordings but need their own pieces.

```ts
film({ ...header, pieces: ['pieces/stats.json'], takes: ['recordings/tour'] }, (w, cast, takes) => {
  place(w, cast.stats, { id: 'stats', y: -120, scale: 1.4 })
  const tour = play(w, takes.tour, { id: 'tour', part: [176, 633, 534, 430], radius: 6, scale: 2 })
  tour.screen.add({ frame: t => 60 * (t - 2) })
  tour.crop([0, 0, 1440, 1080], { at: 4, time: 0.7 })
  tour.root.to({ scale: 1 }, { at: 4, time: 0.7 })
})
```

For a 180 unit button that fills 1080 pixels, capture the button at 6x or higher. Use `--layers --sharp 6` on a grab, or `--sharp 6` on a small recording window. Both accept densities up to 20. The final image must fit the GPU texture limit.

For live UI use `./film see films/your-film https://example.com` and pick a panel number. `./film grab films/your-film 2 panel --layers` preserves the actual letterforms and separates visible buttons and links from a backing image called `back`. Check the returned list. The center of a control stays at the center of its original box, including when its shadow extends further on one side. Set the scale from the pixel dimensions in the JSON. The pieces include the surrounding design, so a control can lift without leaving a copy underneath. Use a standard grab when you need to rewrite a label or sample hover states.

For a piece assigned to `stats`, `stats.root` moves the piece. `stats.parts` selects all layers. Read `pieces/stats.json` for IDs and states. Use `stats.part(id)`, `stats.text(id)` and `stats.become(state, timing)`. To move between a recording and layers, match the same frame, position, dimensions and contents before lifting individual parts.

`part` is [x, y, w, h] in window coordinates. `crop` changes the visible region while the UI stays put. Match a card's bounds and radius or use `--clear` and a little space around its actual corners. For large close-ups raise `--sharp` from 2 to 3 or 4 or capture a smaller window. A take has 60 frames per second. Animate `tour.screen`'s frame to retime. Ask `tour.when(frame)` for a cue time after scheduling playback.

To fit a real interaction to the edit, give `play` a `timeMap` of [film seconds, source seconds] pairs. For example `[[1, 0.2], [1.4, 1.1], [1.8, 1.1], [2, 1.2]]` reaches 1.1 s in the source at 1.4 s in the film, holds until 1.8 s, then resumes. The source clock passes through every anchor, smooths speed changes and stays at the endpoints outside the range. Film times increase. Source time may run backwards. Use `part` with the map for an inset. In a score these fields are `region` and `timeMap` on a take actor. A region uses the recording's window units, including on dense recordings.

Only `record` supplies a separate pointer. `tour.pointer(t)` gives [x, y] from the initial crop centre, so parent a pointer actor to tour.root. `tour.pressed(t)` reports button state. Imported footage already includes whatever pointer was visible.

## Pictures and sound

Use `image: 'assets/logo.png'` on a shape. A grab also saves `pieces/<name>.png`. Keep source proportions and brand colours. Choose the crop with imgZoom, imgX, imgY. A cutout with `elev` casts a shadow from the image alpha. Alpha in `shade` controls strength. Custom shader transparency needs its own shadow. Filters include gray, contrast, bright, invert, mosaic and duo with duoA and duoB. Use stock when it adds something specific. Avoid recognisable people and third-party brands.

`w.cue(t, 'sound-id', { on: thing, gain: -3 })` places a sound at a precise instant. Omit the options to use defaults. Gain is in dB relative to the mix. For a product sound you have rights to use, put a WAV file in the film’s assets folder. Use a simple filename with letters, digits, underscores or hyphens. `w.cue(t, 'assets/shutter.wav')` starts it at contact.

For the optional effects library, search by sound with `./film sounds click` or list every cue with `./film sounds all`.

## Fonts

Use the IDs in [the font catalogue](../assets/fonts.json). The checkout includes `launchsans450`, `launchsans500` and `launchsans550`. Check the files in `assets/fonts/` before using another ID. For a supplied font, use a relative path like `./assets/brand.ttf`.
