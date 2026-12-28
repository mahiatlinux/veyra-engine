# Making it

Start with [the agent guide](../FOR_AGENT/AGENTS.md) and keep the decisions already made. If the user asks for a preset, run `./film presets` to see the choices and `./film presets launch-hype showcase` with the requested names for direction and review questions. The first preset leads. An explicit brief overrides it. Use the requested length. Choose and combine controls from the toolkit or write your own. Develop your own composition. Keep private reference footage out of the film and the model session.

- Inspect the material. Before sketching, study the three source passages. If they are missing from the brief, run `./film skills sources`. Follow the timing through a longer stretch with `./film source <film>`, using the folder name from the list. The originals are for study only. Invent the premise and movement for this brief. Never reuse a scene, code or asset from those films.
- Try distinct ideas in the sketches. Before animating, plan where the eye goes, what persists, where to cut and when to rest. Block the hardest passage first. Use [the writing brief](writing.md) for new copy. Keep a supplied script verbatim. Make launch text outside the UI part of the action. For a hype launch, read the speed and type controls in the toolkit. Build movement across the boundaries in the beat sheet.
- For the full film, write `direction.md` in the film folder. In half a page cover the idea, the limits of the supplied evidence, assumptions, type, palette, materials, rhythm, sound and three things to avoid. In the film header give each beat its time, idea and any words. Use actual actor IDs in `focus` and `carries`. Leave `carries` empty across a clean cut.
- Block a change with its lead-in and follow-through. Check where the eye goes when the first subject leaves. Inspect full-size stills at the closest UI reads. Divide the width of the detail on screen by its width in the app. Capture at least that many pixels per app unit. Inspect a strip of the whole film at 0.2 s intervals with sound off. Check when your eye moves and why. Trace the leading action in successive shots. If the same motion keeps returning, check whether the idea depends on that rhythm. Try a more daring path, shape or change of speed where the action feels tentative. Look for accidental resets, repeated layouts and idle motion filling time. Keep intentional holds.
- Inspect the trickiest change at 0.033 s intervals. Check sharpness, doubled edges and letter spacing. For interactions, check the timing of contact, response and sound together. Recheck just the changed stretch. Run `check` and look at the tall and square strips too. Reframe with `w.pick` so the action stays legible.

Use `./film skills` for the index and ask for details by name. Try `./film skills scope` for product coverage, `./film skills framing touch state` for an interaction or `./film skills camera focus type sound` for motion across layers. Every technique is optional. Combine them freely, change their timing or invent a different approach. The brief leads.

## Sound

Record the user's choice in `sound.json`. The `effects` value sets cue gain in dB.

For a supplied track, put the approved passage in `assets/`. Use `{"track":"assets/theme.wav","bpm":120,"effects":0}` with the track's tempo. Playback starts at the first sample. The file must cover the cut. A new track made with the user's chosen music tool works the same way.

For the optional local generator, use a prompt such as `{"prompt":"Instrumental, brushed snare and upright bass, dry room","bpm":108,"seeds":[19],"effects":0}`. Start with one seed. Each seed costs a take.

For either track, run `./film music <folder> <seconds>` and use the measured beats in `grid.json`. Read the timing again with `./film rhythm <folder>`.

For effects alone, set `{"track":null,"effects":0}`, skip music preparation and omit `grid` from the film header. Cue local WAVs or sounds from the approved library. For silence, leave out the cues too.

## Review and capture

Run commands from the project root. Open the pictures they print.

- Start review with `./film proof <folder>`. Pass the chosen presets. For example, `./film proof <folder> --preset launch-hype` points to a stretch where fast and slow layers stop overlapping. Check the pictures there. Footage and shader motion can escape the tracker. Keep a good read. One browser checks all layouts and shows the wide transitions. In proof-transitions, read across each cut or beat boundary between columns 3 and 4. In proof-contacts, column 3 is peak pressure. Check the approach, contact, release and resulting state. Compare rows for repeated entrances. Follow the sampled wide colours across shots and back to the brief. Check apparent jumps in the pictures. The swatches include the subject, UI and effects. A deliberate break can be the point of a cut. Look at the 100 ms change measurements. Long quiet stretches can hide under moving particles, tiny keystrokes or a slow zoom. Check whether they earn their time. Use the measurements to find places to watch, never to set a quota. Check soft-screen times at full size. A fast smear may be intentional. A fuzzy label at rest needs a denser capture or live type. Pass times after the folder to compare exact poses across layouts. Read the pictures. Keep the final full checks.
- `./film still <folder> 0.6 1.24 2.8` writes a full-size PNG for each time in one browser. Pass as many times as you need.
- `./film strip <folder> <from> <to> --step 0.1 --columns 6 --scale 0.25`
- `./film map <folder> <from> <to> --step 1 --columns 4` traces the camera and outlines its view in pink.
- `./film check <folder>` reports legibility, collisions, motion and jumps, with a table every 100 ms. Use it to find accidents. It cannot judge the idea.
- `--format 9:16` or `--format 1:1` on still, strip and check. In portrait keep essential text clear of the top 220 and bottom 380 px for app overlays.
- `./film sounds click paper` lists matching cue IDs. `./film sounds all` lists every cue.
- `./film ingest <folder> <file> ...` imports supplied files. Use `--app <url>` for a public page. Inspect the preview in `work/sources.png`.
- `./film see <folder> <address> "<step>" ... --size 1440x900` shows the signed-in app after the steps. Parts are numbered in pink and controls lettered in blue, with coordinates. Append one step and look again. Use `--device "iPhone 15"` for a phone.
- Steps use window coordinates. Pass each as one argument, e.g. `"wait 0.5"`, `"move 640 300"`, `"click"`, `"click 640 300"`, `"drag 900 300"`, `"type some words"`, `"key Enter"`, `"scroll 400"`.
- `./film grab <folder> <number> <name>` imports a numbered part of the last `see` as live layers. Use 0 for the whole window. For a small detail use `--layers --sharp 6` and keep the browser window small. Layer density defaults to 3. Use `--layers` for exact product pixels with independently movable controls. Check the layer IDs before animating.
- `./film record <folder> <name> <address> "<step>" ... --size 1440x900 --sharp 2` records the steps and reports timing, press frames and changes. Add `--clear` to keep the app's own corners on a transparent page.
- `./film footage <folder> <name> <file>` imports a supplied recording as lossless PNG frames. Budget disk space for the decoded frames. Append `<from> <to>` in seconds for a section.
- `./film watch <folder> <name> <from> <to> --step 0.1 --columns 4` shows a strip with a pink dot for a recorded pointer.
- Use read-only interactions on the real account and keep private content out of frame. The browser lists blocked requests. If a view fails to load after a step, try starting at its own address.
- `./film find <folder> "<words>"` searches free pictures by subject. Leave out brands and people.
- `./film take <folder> "<words>" <number> <name>` saves the result. Use `--cut object` or `--cut sky` for cutouts.
