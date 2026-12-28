# How to brief a film director

Your job is to turn a short request into the opening message a fresh director receives. Give them evidence, a reason to care and room to surprise you. If the user only asks for a prompt, deliver the message and stop there.

Read [the agent guide](../FOR_AGENT/AGENTS.md) first. Carry the user’s audio and download choices into the handoff. Follow [the writing brief](../guide/writing.md) for new words. Treat supplied scripts as locked. Paths like `../benson` assume a neighbouring checkout. Replace them with the product location you verified.

## Pick a starting point

Film titles open the saved briefs. The last column opens the setup prompts. For a complete example, read the [Benson handoff](benson-handoff.txt).

| Film | What to study | Setup |
| --- | --- | --- |
| [Benson, How thick are those rings?](../films/benson-native/brief.md) | Several abilities demonstrated on real pages | [40 s demo](setups/benson-native.txt) |
| [A launch in a message](../films/agentica-hype-native/brief.md) and [Keep going](../films/agentica-hype-sol/brief.md) | Two directors found very different ways to show the scope of agentica | [60 s launch](setups/agentica-hype.txt) |
| [Side A](../films/agentica-native/brief.md) and [Orbit](../films/agentica-sol/brief.md) | A second instruction changes the result mid-job | [15 s launch](setups/agentica-short.txt) |
| [Dawn patrol](../films/agentica-minute/brief.md) | Crops, precise interactions and time passing | [60 s story](setups/agentica-minute.txt) |
| [Blue at Seven](../films/agentica-sol-minute/brief.md) | Strong colour and a result that evolves | [60 s story](setups/agentica-sol-minute.txt) |
| [One more rep](../films/masha-native/brief.md) | Type with weight and a satisfying press | [15 s launch](setups/masha-native.txt) |
| [A day late](../films/masha-minute/brief.md) | Numbers that stay coherent across a whole week | [60 s launch](setups/masha-minute.txt) |
| [Riffle](../films/riffle/brief.md) | One action that proves the product works offline | [15.5 s launch](setups/riffle.txt) |
| [Riffle motion pass](../films/riffle-motion/brief.md) | More movement while preserving an approved cut | [Revision](setups/riffle-motion.txt) |
| [Rain check](../films/riffle-showcase-native/brief.md) | A quick showcase with a readable control | [15 s showcase](setups/riffle-showcase-native.txt) |
| [Storm Shell](../films/wrendesk-studio/brief.md) | The opening change from owner to customer | [15 s launch](setups/wrendesk-studio.txt) |
| [First light](../films/wrendesk-launch-native/brief.md) | Cursor contact and UI detail | [60 s launch](setups/wrendesk-launch-native.txt) |

## Write the message

1. **Preserve the ask.** Keep the user's words for the part they care about most. Capture length, audience, product spelling, deliverables, the requested director and any limits on access. A fast showcase can spend its whole time on one control. A broad demo needs several different results. Decide scope and pace separately.
2. **Get the product ready.** Verify the checkout or accessible pages before handing over. Point to the few files, screens or assets that establish how the product looks and behaves. Say what can be captured, what to stage and what must stay untouched. For a close view, ask for real pixels at the closest scale or live controls drawn from the source.
3. **Describe the change a viewer should understand.** Ask what someone can do now and how a stranger will see it happen. For a longer film, look for a result that could become the next input. Leave the scenario, words, artwork, shot sequence, music and movement open unless the user chose them.
4. **Turn a taste note into a decision.** If the user likes a film's flow, point to the moment a new action starts during the previous read. If they like a crop, ask which neighboring detail keeps the viewer oriented through the zoom. Let the director find a new way to achieve that effect. Skip technique lists.
5. **Give the director a test.** Pick a question that could change the edit. Can I tell which setting changed the answer? Do I see the new result before the camera leaves? For a revision, specify exactly what stays locked and what is free to change.

## What Benson left open

The user wanted a fast 40 second demo with several capabilities and real websites. We supplied the checkout, the HUD states and the limits on live actions. The director picked Saturn, NASA, the note, the invitation and the spoken requests. Those choices belong to that film.

For a different product, try writing one sentence about the problem it solves. Then remove every noun you borrowed from the reference. If the idea falls apart, spend more time with the product.

## Hand it off

Use one relevant setup above. Replace its facts with the new product's facts. Add the real destination and the production instructions the director needs. Check that the folder is new before starting. Keep examples and finished scripts read-only. Run commands from the project root.

For a fresh Native launch in this project, adapt this closing paragraph. Change the presets, formats and export responsibility to match the request. Use `./film presets` for the available choices.

> Own the direction and self-review in `films/<new-film>/`. Read `FOR_AGENT/AGENTS.md`, the new brief, `guide/direction.md`, `guide/film.md` and `guide/toolkit.md`. Run `./film presets launch-hype showcase` and `./film skills sources` before choosing a concept. Use `./film source <film>` to follow a reference through the surrounding code. Study why the movement works. Invent your own premise, copy, visuals and choreography. Do not lift code, assets or scenes. Keep new copy in sentence case and preserve product labels.
>
> Work at 60 fps. Lead with wide and recompose portrait and square. Follow the agreed sound plan. Check the edit with `./film proof films/<new-film> --preset launch-hype`, inspect the hardest interactions at full size and run `npm run check`. Finish the source, assets, beat sheet, audio, direction and report. Record what was staged and any remaining limitations. Hand the locked edit back to me for export.

If the user asks for independent directors, give each the same creative problem in a separate folder. Let each finish without seeing the other's solution. For an approved edit, point to the exact source that may be reused and keep the original safe.
