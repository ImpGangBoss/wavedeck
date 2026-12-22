# Contributing

Issues and pull requests are welcome.

## Before a pull request

```sh
claude plugin validate .
claude plugin test .
npx -p typescript tsc -p .
python tests/readers.py
python tests/codex_reading.py
python tests/session.py   # macOS and Linux: a real session draws the pane
```

All must pass. The type check needs `.claude-plugin/types/`, which Claude Code writes the first time it loads the mod with `claude --plugin-dir .`.

A change you can see redraws the README's pictures: `python tools/media/make.py` draws the scenes of `tools/media/scenes.tsx.in`
through the test kit into `docs/media`. It needs Claude Code 2.1.352 or later, Chrome, Pillow, fontTools and JetBrains Mono Nerd Font.
`python tools/media/demo.py` draws the README's `demo-desktop.gif` and `demo-terminal.gif` the same way, from the session in `tools/media/demo.tsx.in`. `python tools/media/preview.py` draws `demo.gif` from the same session: the first picture of the README, which the mod galleries show on their cards.
The cards of the desktop app are laid out by rules written down in `tools/media/desktop.py`: check a change to them in the app too.

## Releasing

Set the version in `.claude-plugin/plugin.json`, add a `## <version>` section to CHANGELOG.md, and push a tag `v<version>`
on that commit. The release workflow runs all checks and publishes the release with that section as its notes.

## Ground rules

- **Real data only.** Every number on the pane comes from a session event or a reading of this computer. If something is estimated, the pane says so.
- **Watch, don't act.** Hooks pass their events on unchanged; nothing is denied, rewritten or delayed.
- **A source may be missing.** No Codex, no Gemini, no git, no NVIDIA card, another system: its rows are gone and the rest still draws.
- **A press must tell something new.** A row whose details only repeat it is no button.
- **Pure functions in `hooks/core.ts` and `hooks/view.ts`, with tests.** `collect.ts` wires events to state, `register.tsx` draws.
- **Both sets of signs.** A new sign needs a plain form and a Nerd Font form of the same width.
- **Narrow panes.** Check a change at 24, 40, 62, 100 and 160 columns.
- **Two drawings, one source.** An item says what it has to say once, as a `face`; the terminal draws its `row` in cells, the desktop app its card (`hooks/cards/`).
  On the desktop app a button holds exactly one Box.
- **No secrets in state.** Anything stored from a tool input goes through `redact()` first.

## Code

- **Names carry the meaning.** Words of the pane and the domain (`isOverPace`, `rowsLeft`), no one-letter names outside a two-line callback. A name that needs a comment is the wrong name.
- **A comment says why, never what:** an engine rule, a trap, a decision that looks odd. Most functions have none. Try a better name or a smaller piece first.
- **One function, one job, one level of detail.** Split where a part has a name of its own; do not cut a readable function into fragments that only make sense together.
- **Simple outside, complete inside.** A module offers few functions and hides how it works; no export without a user.
- **Early returns** instead of nesting, no flag arguments that switch between two behaviours, no nested ternaries.
- **Said once.** A number with a meaning has a name; a rule lives in one place.
- **Nothing for later.** No unused options, layers or parameters, no commented-out code.
- **Lines up to 140 characters**, one statement on a line.
- **A test reads like its sentence:** given, when, then; its name says the behaviour.

Sources: [What to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html) (Google), [A Philosophy of Software Design vs Clean Code](https://github.com/johnousterhout/aposd-vs-clean-code) (Ousterhout and Martin).

The collection of session events comes from [Flightdeck](https://github.com/scasella/claude-flightdeck); fixes there are worth merging.
