# orbit-router

A small local router for voice and text commands. It decides, for each sentence, whether the computer can just do it (open an app, change the volume, open a site, control the music, answer a sum) or whether the sentence needs an assistant. Nothing is sent to the cloud, and **it works with no model file at all**.

Extracted from [Orbit](https://github.com/Desknik) (the overlay's "instant commands") so it can be tried, measured and reused on its own.

```
sentence ──► rules ──► (optional) mmBERT-small int8 ──► argument checks ──► OS action
                │                    │                        │
                └── no match ────────┴── low confidence ──────┴── anything doubtful ──► "leave it to the assistant"
```

- **Rules first.** A sentence with an opening verb and one clear target, or a volume/media phrase, is decided in about a millisecond.
- **The model is optional.** A fine-tuned [mmBERT-small](https://huggingface.co/jhu-clsp/mmBERT-small) (MIT), int8 ONNX, ~170 MB, runs on CPU and picks up phrasings the rules miss ("bota um som mais baixo").
- **The model never acts alone.** It only proposes an intent. The app name, the volume or the site is read again from your words by plain code, must exist, and must not be on the denylist (password managers, system settings, security prompts). When anything is doubtful the sentence is returned as *not handled*.
- **Closed set of actions.** Each command below has its own strict parser and a fixed OS call. Nothing runs a string a person or a model wrote, and nothing deletes, sends or quits anything.

## Try it

```bash
git clone https://github.com/Desknik/orbit-router && cd orbit-router
npm install
npm run cli -- --dry-run "open calculator"       # says what it would do, changes nothing
npm run cli -- --dry-run --lang pt-BR "abre o github"
npm run cli -- "volume em 40"                    # really sets the volume
npm run cli -- repl                              # type commands one after another
```

Example sentences (English and Portuguese; the rules and the model understand both):

| You say | What happens |
|---|---|
| `open Figma` / `abre o Figma` | opens the app (asks "which one?" when two match) |
| `volume 40` / `volume em 40` / `volume up` / `mute` | sets, nudges or mutes the volume |
| `play` / `pause` / `next song` / `próxima música` | controls Spotify or Music |
| `open github` / `abre o youtube` | opens a known site in the browser |
| `12% of 250` / `1 + 1` | answered locally, no model |
| `dark mode` / `ativa o modo escuro` / `alterna o modo escuro` | switches the appearance |
| `lock the screen` / `bloqueia a tela` | locks the session |
| `take a screenshot` / `tira um print` | starts the system's screenshot tool (region to clipboard) |
| `minimize the window` / `tela cheia` | minimizes / toggles full screen of the front window (macOS) |
| `open the downloads folder` / `abre a pasta documentos` | opens a known folder |
| `search cats on youtube` / `pesquisa gatos no youtube` | opens the search (only when the engine is named: Google, YouTube, Maps) |
| `what time is it` / `que dia é hoje` | answered from the clock |
| `standby` / `modo espera` / `desliga o orbit` | nothing runs; the outcome says `assistant: standby|stop` so the host app decides |
| `tell me a story` | not handled: returned for an assistant |

Every run prints the time it took and why a sentence was left out (`abstain`, `no-app`, `invalid-args`, `denied`…).

### With the model

```bash
npm run cli -- model download      # fetches the pinned files from this repo's release (size + sha256 checked)
npm run cli -- repl                # now "rules + model"
```

Or point at a folder you trained yourself: `--model <dir>` / `ORBIT_ROUTER_MODEL_DIR`. The folder needs `onnx/model_int8.onnx` and `tokenizer.json`.

First call with the model loads it (~0.5 s); after that a classification is a few milliseconds.

## Use it as a library

```ts
import { OrbitRouter, formatResultLine } from './src'

const router = new OrbitRouter({ modelDir: null })       // rules only
const outcome = await router.route('abre a calculadora')
if (outcome.handled) console.log(formatResultLine(outcome.line, 'pt-BR'))
```

Ports and adapters: `IntentRouter` (rules, mmBERT, cascade) and `SystemActions` (macOS, Windows, Linux). Any adapter must pass the conformance suites in `src/testing`. macOS is the verified platform; the Windows and Linux adapters are only tested against a fake OS.

## Where the ideas come from

- [jevtronics](https://github.com/v1shay/jevtronics): the notch assistant. Its architecture note is the model for the rules here: a closed registry of typed tools, arguments taken from the user's words or a finite candidate list (never invented), hard confirmation tiers for anything with side effects, and *no model call for direct commands*.
- [wfzyx/von](https://github.com/wfzyx/von): a calibrated, non-autoregressive decision model. Same idea (one forward pass, calibrated probability, abstain), much bigger (395M, ~3 GB, archived) than what fits an 8 GB laptop, hence the small encoder here.
- [shhivv/arc-cua](https://github.com/shhivv/arc-cua) and the Linux port [ormus-jev-cua-linux](https://github.com/Ormus-Solutions/ormus-jev-cua-linux): planner and executor separated by a typed contract; the planner never executes, the executor never invents text.

## Status and honest limits

- The data the model was fine-tuned and evaluated on is synthetic text (no real audio), written by one author; treat the accuracy figures as a smoke test, not a benchmark. Measured on an Apple M5: ~94% on the held-out set, ~5–8 ms warm, ~730–850 MB resident.
- The commands in the table are **rules only**: the model has twelve labels and none of the new ones, so a rephrasing the rules do not know goes to the assistant until the model is retrained with them. Four of the twelve act today (app, site, media, volume); the rest are always passed on.
- Verified on macOS: parsers, argument vectors (against a fake exec) and AppleScript syntax. Dark mode and window control need the Automation / Accessibility grant for the terminal or host app. On macOS "lock the screen" puts the display to sleep, which locks only if the Mac asks for a password right away. Windows and Linux adapters are only tested against a fake exec (Linux: GNOME tools; window control is macOS-only for now).
- A search without a named engine ("search the weather") is a question, so it is left to the assistant instead of opening a tab.
- Next: brightness, timers, quitting apps and anything that sends or deletes need a confirmation tier before they can run, and a retrain so the model can propose the new intents.

## License

GPL-3.0-or-later, the same as Orbit. The model weights are derived from mmBERT-small (MIT).
