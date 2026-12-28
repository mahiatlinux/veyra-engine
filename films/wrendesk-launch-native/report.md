# wrendesk | First light

60.000 seconds at 60 fps. Each of the three layouts spans 3,600 frames. The 20 wide stills follow the times in `beats.json`. Use `stills/15.png` for the beach and Ask button, or `stills/4.png` for the product name.

A visitor has one question at 11:47 pm. We follow the school's answer from a note to the live widget, then ride the board into morning. The green wing becomes foam. The Sunset chip becomes the sun, then colours the Ask button and the visitor's message. The dark teal of the opening returns under the address.

## Product evidence

I rebuilt the controls as live type and shapes from the local wrendesk source. I checked the five setup screens, theme and component styles, dashboard appearance page, hue wheel and presets, widget code and landing page copy. I used the built-in tone samples, including the oat milk line. The business, domain, page counts, one lesson, Reef, helper ID and conversation are examples. The animation compresses setup and skips processing, navigation, business fields, the actual paste and the save. No accounts, live replies or customer records were used.

## Review

I checked full-size reads, wide strips every 0.2 seconds, tall and square layouts, beat boundaries and the Playful handoff every 0.033 seconds. I adjusted the shot around Add note, the turn into Sunset, spacing above the composer and the stop on Send. Across 100 ms intervals in wide, at least 4% of pixels changed in 88% of intervals, 12% in 59% and 25% in 28%.

The proof still reports 42 errors in wide, 16 in tall and 25 in square. The separate full checks give 29, 9 and 17 errors respectively, all for reading time, text density or overlap. They found no abrupt frame changes. The four overlapping impressions of Playful at the drop are deliberate. Some setup controls, sample lines, code and secondary text move too quickly to read in full. The checker also flags the onset of typing in two fields. I kept the faster edit and repeated the lesson time in large type and again in the answer. The full checks and sampled images are in `work/`.

## Credits

The wren artwork and logo come from the supplied wrendesk project. The sea, wake, sky, board and foam are procedural. Manrope, Anybody, Shrikhand, Newsreader Italic, Sofia Sans Extra Condensed and Geist Mono use the SIL Open Font License. The local Manrope licence and the MIT notice for Iconoir are in `assets/`. The other font records are in the project's `assets/fonts.json`.

The project's Stable Audio 3 Medium model generated the original instrumental locally with seed 307 under the Stability AI Community License. Its measured grid is 132 bpm. The main type break hits at 29.09 seconds and the bird lands on the 55.79 second accent. All 72 effects cues use the Wyzowl CC0 sound kit. The music is 60 seconds of stereo audio at 48 kHz. Final encoding and mix measurements are handled separately.

## Final export and timing

I timed gpt-6.3-astra at xhigh from the start of its independent session until the director handed over the edit. This took 29m 46s, including product study, artwork, music, local previews and review. The directors worked concurrently on the same machine.

The wide file was written after 36m 27s. The three renders finished after 43m 45s, including handoff, any wait for the shared GPU and the checks between exports. Active export time was 11m 54s with stage setup and initial audio mixing, including 11m 44s for rendering and encoding. The levels below refer to the final PCM mix before AAC encoding. All three files decoded to 3,600 consecutive frames at 60 fps with 60 seconds of 48 kHz stereo audio.

| Format | Render and encode | Frames per second | LUFS | dBTP |
| --- | ---: | ---: | ---: | ---: |
| 16:9 | 291.2 s | 12.4 | -14.1 | -2.6 |
| 9:16 | 281.6 s | 12.8 | -14.1 | -2.6 |
| 1:1 | 131.4 s | 27.4 | -14.1 | -2.6 |

## Director usage

The director session recorded 358,156 uncached input tokens, 15,220,510 cached input tokens and 53,028 output tokens. The estimate is 276.86 credits using the [standard Codex rate card](https://help.openai.com/en/articles/12642688-chatgpt-rate-card-for-plus-pro-and-business), equivalent to US$11.07 at [standard API rates](https://developers.openai.com/api/docs/pricing/). Of 125 measured requests, 0 exceeded 272,000 input tokens. These are estimates for the director alone. The actual account charge was unavailable. The figures exclude parent coordination and local compute costs.

An interrupted first wide encode was discarded. Elapsed time includes it. Active rendering above covers the three successful files. The decoded AAC tracks each measured -14.1 LUFS and -2.3 dBTP.
