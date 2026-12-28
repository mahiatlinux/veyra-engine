# veyra-engine

Open this folder in Codex, Claude Code or another coding agent and ask for a film. The agent reads your app’s source and directs the edit.

| [Benson](films/benson-native/report.md) · 40 s | [agentica](films/agentica-hype-native/report.md) · 60 s | [Riffle](films/riffle-motion/report.md) · 15.5 s |
| :---: | :---: | :---: |
| ![Benson finds the thickness of Saturn’s rings on NASA’s website and adds the answer to a note.](assets/benson.webp) | ![A message saying “Go pink” fills the screen with the colour of a new soda label.](assets/agentica.webp) | ![Riffle loses signal and answers an Italian translation question on the phone.](assets/riffle.webp) |
| [Prompt](prompts/setups/benson-native.txt) · [Source](films/benson-native/film.ts) | [Prompt](prompts/setups/agentica-hype.txt) · [Source](films/agentica-hype-native/film.ts) | [Prompt](prompts/setups/riffle.txt) · [Source](films/riffle-motion/film.ts) |

We compressed these square previews so the README loads quickly. The full exports are much sharper. Benson and agentica are excerpts here, while Riffle plays in full.

## How the Benson demo started

> Make a fast 40-second demo for Benson in `../benson`. Use real webpages. Show me how one request leads to the next and where I get control back. Leave the app uninstalled.

Watch the black bar as the NASA page slides away. The answer is still there when the speaker says “Add that to my notes.”

Congrats to [Kenvero](https://github.com/kenveroworks) on [Benson](https://github.com/kenveroworks/benson), their open-source voice assistant. We loved how it handles messages. In the full film, “Make it nine” changes the time on a stargazing invite. Benson waits for your approval before sending it.

## First run

Start with [the agent guide](FOR_AGENT/AGENTS.md) or pick a [sample brief](prompts/README.md). With Node.js 24 or newer, run `node tools/setup.ts` to see what’s installed and how big each missing download is. The check changes nothing.

The agent asks about sound and gets a separate yes for each download. A fresh checkout needs `npm ci --ignore-scripts` for the project packages. Rendering uses headless Chromium. FFmpeg encodes the final video. The [setup table](FOR_AGENT/AGENTS.md#first-conversation) lists each install command.

A supplied track works without the music generator. You can use effects alone or go silent. Extra fonts and background removal are optional. There’s no local writing model to set up.

## Inside a film

A film lives in `films/<name>/`. The agent writes the action in `film.ts` and records the sound choice in `sound.json`. The same edit can have different framing in wide, portrait and square. A wide export lands at `films/<name>/out/16x9.mp4`.

Study [Side A](films/agentica-native/film.ts) for the few frames between a press and the reply. The [direction guide](guide/direction.md) explains what to look for. The [toolkit](guide/toolkit.md) covers motion and type.

The repository includes source studies and their assets. New film folders, browser sessions and exports stay local. The examples omit rendered soundtracks. See [production](guide/film.md) for audio preparation and review.

## Development

Run `./film --help` for capture and rendering tools. Use `npm run check` for TypeScript and `npm test` for the full suite. The tests use Chromium, FFmpeg, the extra fonts and the effects library.

## License

The engine is [MIT licensed](LICENSE). Third-party assets retain their own terms. Launch Sans ships with its [OFL notice](assets/fonts/launchsans.OFL.txt).
