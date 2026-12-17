# Wavedeck

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Claude Code 2.1.289+](https://img.shields.io/badge/Claude%20Code-2.1.289%2B%20mod-d97757.svg)](https://claude.com/blog/claude-code-mods)

**A quiet live dashboard beside your Claude Code chat**: context and limits, agents, permission checks, git, tests and the computer, plus Codex and Unity where you use them. A thin light glides along its frame while Claude works.

<p align="center">
  <img src="docs/media/wide.png" alt="Wavedeck in a wide pane: the session, agents, Codex, Unity, the computer and the log" width="820">
</p>

Wavedeck is a fork of [Flightdeck](https://github.com/scasella/claude-flightdeck) by Stephen Casella. It keeps Flightdeck's careful collection of session events and draws a new pane on top.

## Install

Inside Claude Code (2.1.289 or later):

```
/plugin marketplace add ImpGangBoss/wavedeck
/plugin install wavedeck@wavedeck
/reload-plugins
/wavedeck
```

Git, tests and the computer need **Python 3.9 or newer** on the PATH; only its standard library is used. Without it the rest of the pane works as usual.

Use Wavedeck instead of Flightdeck, not next to it: both watch the same events.

## What you see

| Section | Shows |
| --- | --- |
| **Wavedeck** | context, the 5-hour and 7-day limits with the time of their reset, cost; model, project, branch, what is not committed or pushed, access mode; how many calls were allowed, wait for you or were denied |
| **Claude agents** | each agent's task, when it worked, how long and with how many tokens |
| **Codex** | its limits and its runs in this project, where Codex CLI is in use |
| **Unity** | the editor's state, script errors and the last test run, in a Unity project |
| **Tests** | the last `dotnet test` run |
| **Computer** | RAM, commit or swap, processor, graphics card, free disk space, the hungriest programs |
| **Log** | prompts, edits, agents, errors and denied calls |

What needs you stands at the top: a failed test, a compiler error, a limit or memory about to run out.

- **Colours say whose a number is:** violet Claude, teal Codex, blue the computer. Yellow is high, or a limit used faster than time goes; red is from 90% or failed; green runs or passed.
- **A row with ▸ opens** (a narrow pane has no room for the sign). Press it, or focus the pane with `ctrl+x tab` and use `tab` and `enter`. Rows without ▸ already say everything.
- **`? legend`** at the bottom explains every sign.

The pane fits its window: two panels from 125 columns, two columns where both fit, down to one lean column. In a low window the least important sections leave first and what runs stays. Without fullscreen it is a summary of at most 8 rows above the prompt.

<p align="center">
  <img src="docs/media/docked.png" alt="Wavedeck beside the chat" width="290">
  <img src="docs/media/light.png" alt="The same pane in the light palette" width="290">
  <img src="docs/media/narrow.png" alt="The pane in a narrow window" width="230">
</p>

## Commands

| Command | Does |
| --- | --- |
| `/wavedeck` | opens the pane |
| `/wavedeck close` | closes it |
| `/wavedeck reset` | starts agents, checks, log and counts again |

## Options

In `/config`, or in your user `settings.json` under `pluginConfigs["wavedeck@wavedeck"].options`.

| Option | Default | Meaning |
| --- | --- | --- |
| `icons` | `plain` | `nerd` draws [Nerd Font](https://www.nerdfonts.com) icons; your terminal's font must have them |
| `palette` | `dark` | `light` for a light terminal background |
| `motion` | `while-active` | `off` draws everything still |
| `paneColumns` | `66` | the width asked for beside the chat, 40 or more; Claude Code gives at most 45% of the window |
| `openOnStart` | `true` | opens the pane when a session starts |
| `statusLine` | `true` | context, agents, the advisor and denied calls in the status line |
| `architectPattern` | `advisor\|architect` | agents whose name matches count as your advisor |
| `architectLabel` | `ADVISOR` | the advisor's name |
| `matchDescriptions` | `false` | looks for the pattern in agents' descriptions too |
| `moments` | `true` | says in the log why the advisor was asked |
| `codexLogs` | empty | only for your own launcher of `codex exec`: the folder in the project where it keeps the output as `<name>/*.log`; those runs get their names, also when they ran in another folder |

## Platforms

| | Windows | macOS | Linux |
| --- | --- | --- | --- |
| Session, agents, checks, log | yes | yes | yes |
| Git, tests, Codex | yes | yes | yes |
| RAM, processor, disks, programs | yes | yes | yes |
| Commit or swap | commit | swap | swap |
| Graphics card | NVIDIA | no | NVIDIA |

Wavedeck is made and used on Windows. On macOS and Linux its readers are covered by automated tests only, so reports from there are welcome.

## What it can reach

Wavedeck only watches. Every hook passes its event on unchanged: it never denies, rewrites or delays a tool call, a prompt or an agent. It calls no model and sends nothing over the network.

| It reads | For |
| --- | --- |
| tool calls, permission checks, agents and their answers, the start of your prompts | the pane and its log |
| context, cost and limits, as Claude Code reports them | the bars |
| `git` in the project, without taking its locks | branch, changes, commits to push |
| memory, processor, disks, the names of running programs | Computer |
| `~/.codex` session files, and the folder in `codexLogs` if you set it | Codex limits and runs |
| a Unity project's test results and log (`Logs/Editor.log` in the project before the editor's own), and the [Unity MCP](https://github.com/CoplayDev/unity-mcp) bridge on this computer, if it runs | Unity |

While the pane is on screen, a Python script reads the computer every three seconds; it stops when the pane is closed. Credentials are masked before anything is kept. Session data ends with the session; only the last `dotnet test` result of a project is kept for the next one.

## Good to know

- **Context** is measured against the window Claude Code compacts in, as `/context` shows it, which can be smaller than the model's. The details of the row name the point of compaction.
- **A limit past its reset** shows 0% and `reset` until the next reading.
- **`(estimated)` compactions:** under a Team or Enterprise login Claude Code does not tell mods about compactions, so Wavedeck counts them from the emptied context. The access mode may be missing there for the same reason.
- **The advisor's server-side advice is encrypted**, so the pane shows when it was asked, not what it said.

## Troubleshooting

- **No pane:** check that `claude --version` is 2.1.289 or later, then run `/reload-plugins` and `/wavedeck`. Below 144 columns Claude Code does not open a pane by itself; the command does.
- **Boxes instead of icons:** your font has no Nerd Font icons. Set `icons` to `plain`.
- **A drawing error:** the transcript has a line that starts with `wavedeck:`. Please open an issue with it.

## Develop

```sh
claude --plugin-dir .
claude plugin validate .
claude plugin test .
python tests/readers.py
python tests/codex_reading.py
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE). Flightdeck © Stephen Casella, Wavedeck © Vitalii Boiko.
