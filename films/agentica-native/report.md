# agentica, Side A

A 15 second film at 60 fps. Ask agentica for a record cover, change the brief while the job is running and react to the image that comes back. The record on the opening frame slips out of the new sleeve, then becomes one of the three dots in agentica's icon.

## Source and staging

I rendered the supplied React components with fictional props in an isolated Chromium page. The controls, status, receipts, messages and reactions are from the light theme. I separated the layers for motion, rebuilt the send button around its arrow and animated the typing indicator and final mark. The cursor, movement and spacing are directed for each frame.

Orbit is a fictional release. I wrote shaders for the record, label, lunar print and blue transition. The film assumes a configured agent can make and return an image. The messages, art, timestamps and speed are staged. No live agent, account, private data or change to the product.

## Edit and sound

I studied the silent edits for how they alternate long reads and short changes of scale. The largest changes here come as the vinyl clears the chat, the second thought sweeps in and the print fills the frame. The status stays up through the change of brief. In portrait the record comes out vertically and the signoff stacks. The square version offsets the record diagonally.

The local music run produced eight bars of house at 128 bpm, seed 70134. The sends fall on beats 6 and 14 counting from zero. The two reaction clicks land on 23 and 25. I replaced the first keyboard sounds with three original dry key strikes and lowered the paper sounds after listening to the mix. Sources and model details are in credits.json.

## Review before export

I checked full-resolution poses, motion strips, 100 ms activity tables and decoded drafts. I adjusted the opening label, recaptured small controls at higher density, separated idle and active states in the reaction menu and opened the left margin of the square sleeve. The stills folder has all 13 wide poses plus four each for portrait and square. For the wide thumbnail use 9.82 s.

| Format | Decoded frames | Duration | Draft mix | True peak | Check findings |
| --- | ---: | ---: | ---: | ---: | ---: |
| 16:9 | 900 | 15.00 s | -14.0 LUFS | -1.1 dBTP | 0 |
| 9:16 | 900 | 15.00 s | -14.0 LUFS | -1.1 dBTP | 0 |
| 1:1 | 900 | 15.00 s | -14.0 LUFS | -1.1 dBTP | 0 |

All three half-size drafts decode at 60 fps with 48 kHz stereo sound. TypeScript passed strict checks. Every boundary carries a subject. The receipt and catalog details are secondary and small on phones. The fast pushes deliberately crop the edges of the composer, artwork and emoji row. The final mark holds still. Full-resolution video export is a separate step.
