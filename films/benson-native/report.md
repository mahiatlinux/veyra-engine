# Benson | How thick are those rings?

A 40.000 second Native demo with 2,400 frames at 60 fps. The wide, portrait and square layouts share 20 beats and a single soundtrack. Each has its own framing, type sizes and final lockup.

The speaker asks Benson about Saturn. A line from NASA becomes a short answer, then a note. Guide mode hands the pointer to the speaker to highlight that line. The speaker asks for a stargazing invitation, changes eight to nine and leaves the draft waiting for approval.

## Captures and staging

- [Benson source](https://github.com/kenveroworks/benson/tree/be447fecfbcec51b4668223d851f4966e7f483f7) supplied the icon in `docs/logo.svg`, the reference in `docs/hud-states.png`, the README and the guide. The mark, bar, cursor, callouts and approval card were drawn from the Swift views in `Sources/Jarvis/UI`, principally BensonMark, StatusPillController, HUDOverlayController, GuideModeController and ConfirmCard. The closing README is a 5x browser capture of the [repository](https://github.com/kenveroworks/benson).
- [NASA Planets](https://science.nasa.gov/solar-system/planets/), [Saturn](https://science.nasa.gov/saturn/) and [Saturn Facts](https://science.nasa.gov/saturn/facts/) supplied real pages, menus and article text. The measurement is the typical vertical height of the main rings. The NASA page credits the Saturn image to NASA/JPL-Caltech/Space Science Institute. The underline is editorial.
- The [Tiptap Simple Editor](https://template.tiptap.dev/preview/templates/simple) ran in an isolated browser. I disconnected it from the network before typing the fictional note. Its text, selection, palette and yellow highlighting are actual editor states. I used the measured letter widths to time the caret.
- The demonstration compresses time. I assumed a Mac-style desktop, an open browser and note, and a fictional contact called Sam. I staged the requests, answers, transitions, cursor paths and a cropped Messages input. The blue pointer belongs to Benson. The black pointer represents the speaker in Guide mode. Benson was never installed or launched. The film makes no measurement of response speed. No message was sent and no account changed.

## Picture and sound

I studied the action and response at 8.76 to 12.34 seconds in `agentica-hype-native`, the overlapping movement at 17.76 to 21.24 in `agentica-hype-sol` and the handoffs at 2.28 to 3.25 and 10.53 to 12.65 in `agentica-native`. The cues here follow the clicks and the speaker. The listening rings, trajectory of the marker, question and answer were built for Benson. No reference footage, scripts or music were reused.

The film uses the project’s OFL fonts Archivo and Newsreader Italic. TikTok Sans stands in for the system face. The local Stable Audio 3 workflow generated the original score with seed 851. The measured grid is 136 BPM. Sound generated the speaker’s requests. The [Wyzowl SFX Kit](https://github.com/wyzowl/sfx-kit/tree/92780e7ab0cdfb557497a988089c47f46e8c7412) supplied the CC0 effects. I listened through the 40 second test mix, measured at -14.1 LUFS integrated and -2.6 dB true peak.

## Review before export

All three layout proofs and the TypeScript check passed. In 100 ms samples, at least 4% of the wide frame changed in 93% of steps. At least 12% changed in 67%. I checked all seven pointer contacts and reviewed the opening, the time correction and the logo handoff in strips. I pulled the opening back to show the mark immediately, removed stray letters from portrait, changed the highlight from blue to yellow to distinguish it from the text selection, and delayed the move away from yellow until after the press.

Four warnings remain in wide. During brief pushes near 4.03, 6.82, 7.90 and 9.87 seconds, the outer parts of the 3x NASA captures enlarge by up to 1.93x. The menu, Facts tab, Rings link and measurement use separate 5x captures. I checked all four at full resolution. The detailed check also flags six instantaneous state changes for menu, hover, selection, palette, applied colour and return of the bar controls. These are deliberate responses to the pointer or keyboard.

The fast README pass gives the icon and heading priority. Some secondary text is too small to read on phones. The repeated black bar makes the presentation more uniform than the reference passages. The camera and pointer take more of the motion in the article and guide.

## Export verification

One Native director, Astra 6.3 xhigh, handled the idea, motion, captures, original soundtrack, voice direction and self-review. Export started 21m 59s after the brief. Wide finished after 24m 41s. All three masters were written after 27m 46s. GPU memory was limited, so a single render worker processed each layout in turn at the usual final quality.

Decoded each H.264 export and checked all 2,400 video timestamps at 60 fps. Each starts at zero and runs for 40.000 seconds. Each AAC stereo track runs 40.000 seconds at 48 kHz. Measured audio levels after encoding.

| Layout | Render and encode | Size | LUFS | dBTP |
| --- | ---: | ---: | ---: | ---: |
| 16:9 | 156.4 s | 110.8 MB | -14.1 | -2.5 |
| 9:16 | 109.5 s | 116.0 MB | -14.1 | -2.2 |
| 1:1 | 72.2 s | 68.3 MB | -14.1 | -2.2 |
